import { NextResponse, after } from 'next/server';
import { BOARD_KEYS, MAX_BODY_BYTES, MAX_FILES, sanitizeText, validateInquiry, type BoardKey, type SubmitResult } from '@/lib/inquiry/rules';
import { verifyCaptcha } from '@/lib/server/captcha';
import { inspectFile, safeDisplayName, saveInquiry, type UploadedFile } from '@/lib/server/inquiry';
import { notifyNewInquiry } from '@/lib/server/inquiryNotify';
import { countSince, pruneRateEvents, record, sinceLast, take } from '@/lib/server/rateLimit';
import { ipKey, isSameOrigin } from '@/lib/server/request';
import { UPLOAD_BUSY_MESSAGE, reserveUpload } from '@/lib/server/uploadGate';

export const dynamic = 'force-dynamic';

const MINUTE = 60 * 1000;
const RETRY_GAP_MS = 30 * 1000; // 같은 IP의 등록 간격 최소 30초
const HOURLY_MAX = 5; // 같은 IP 1시간에 5건까지
const TRY_MAX = 20; // 실패 포함 시도는 10분에 20번까지

const json = (body: SubmitResult, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message: string, status = 400, extra: Partial<Extract<SubmitResult, { ok: false }>> = {}) => json({ ok: false, message, ...extra }, status);

/**
 * 견적·설계문의 등록 — POST /api/quote (multipart/form-data)
 * 검사 순서: 출처 → 형식·크기 → 횟수 제한 → 허니팟 → 입력값 → 캡차 → 첨부 파일 → 저장.
 * 오류 문구는 사용자에게 필요한 만큼만 알려 주고, 내부 사정(경로·DB 오류 등)은 서버 로그에만 남김
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return fail('잘못된 요청입니다.', 403);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) return fail('잘못된 요청입니다.', 415);
  const length = Number(req.headers.get('content-length'));
  if (!length) return fail('잘못된 요청입니다.', 411);
  if (length > MAX_BODY_BYTES) return fail('첨부 파일 용량이 너무 큽니다.', 413);

  const ip = ipKey(req.headers);
  if (!take(`quote-try:${ip}`, 10 * MINUTE, TRY_MAX)) return fail('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', 429);
  if (sinceLast(`quote-ok:${ip}`) < RETRY_GAP_MS || countSince(`quote-ok:${ip}`, 60 * MINUTE) >= HOURLY_MAX) {
    return fail('짧은 시간에 여러 번 등록할 수 없습니다. 잠시 후 다시 시도해 주세요.', 429);
  }

  // 큰 요청이 한꺼번에 몰려 메모리가 부족해지지 않게 — 본문을 읽기 전에 자리를 잡고, 끝나면 반드시 돌려줌
  const release = reserveUpload(length);
  if (!release) return fail(UPLOAD_BUSY_MESSAGE, 503);
  try {
    let fd: FormData;
    try {
      fd = await req.formData();
    } catch {
      return fail('잘못된 요청입니다.', 400);
    }

    // 허니팟 — 화면에 보이지 않는 칸. 사람은 비워 두고 봇은 채움 → 성공한 척 응답하고 저장하지 않음
    const trap = fd.get('website');
    if (typeof trap !== 'string' || trap !== '') {
      console.warn('[inquiry] honeypot', ip);
      return json({ ok: true });
    }

    const board = String(fd.get('board') ?? '') as BoardKey;
    if (!BOARD_KEYS.includes(board)) return fail('잘못된 요청입니다.', 400);

    const errors = validateInquiry(fd);
    if (Object.keys(errors).length) return fail('입력 내용을 확인해 주세요.', 400, { errors });

    const captcha = verifyCaptcha(String(fd.get('captchaId') ?? ''), String(fd.get('captcha') ?? ''));
    if (captcha !== 'ok') {
      const message = captcha === 'expired' ? '자동입력 방지 문자가 만료되었습니다. 새 문자를 입력해 주세요.' : '자동입력 방지 문자가 맞지 않습니다. 새 문자를 입력해 주세요.';
      return fail(message, 400, { errors: { captcha: message }, captchaExpired: true });
    }

    // 첨부 파일 — 브라우저 검사를 믿지 않고 내용을 직접 열어 다시 확인
    const images = fd.getAll('files');
    const videos = fd.getAll('video');
    if (images.length > MAX_FILES || videos.length > 1) return fail('첨부 파일 수를 확인해 주세요.', 400);
    const files: UploadedFile[] = [];
    for (const [slot, list] of [['image', images], ['video', videos]] as const) {
      for (const entry of list) {
        if (typeof entry === 'string') return fail('잘못된 요청입니다.', 400);
        const bytes = Buffer.from(await entry.arrayBuffer());
        const checked = inspectFile(slot, entry.name, bytes);
        if ('error' in checked) return fail(`${sanitizeText(entry.name).slice(0, 80)}: ${checked.error}`, 400);
        files.push({ slot, kind: checked.kind, name: safeDisplayName(entry.name, checked.kind), bytes });
      }
    }

    let id: number;
    try {
      id = await saveInquiry({ board, fd, files, ipHash: ip });
    } catch (err) {
      console.error('[inquiry] save failed', err);
      return fail('일시적인 오류로 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.', 500);
    }
    // 견적문의 알림 메일 — 응답을 보낸 뒤 발송(after)해서 고객이 메일 서버를 기다리지 않게. 실패해도 등록은 그대로
    if (board === 'quote') {
      const origin = new URL(req.url).origin;
      after(() => notifyNewInquiry({ board, id, fd, origin }).catch((err) => console.error('[inquiry] notify mail failed', err)));
    }
    record(`quote-ok:${ip}`);
    pruneRateEvents();
    return json({ ok: true });
  } finally {
    release();
  }
}
