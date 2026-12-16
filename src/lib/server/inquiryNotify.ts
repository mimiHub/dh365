import 'server-only';
import { COMPANY } from '@/data/site';
import { LIMITS, PRODUCT_LABELS, sanitizeText, type BoardKey } from '@/lib/inquiry/rules';
import { sendMail } from './mail';

/**
 * 새 견적·설계문의 알림 메일 — 고객이 글을 남기면 회사 메일(기본 dh365@dh365.co.kr)로 보냄 (견적 2026-12-04, 설계 2026-12-15 고객 요청)
 * 받는 주소는 .env의 INQUIRY_NOTIFY_TO로 바꿀 수 있음. 실제 발송은 SMTP_* 설정이 있어야 하고, 없으면 서버 콘솔에 출력(mail.ts)
 * 제목: "[대한방화] 알루미늄셔터 견적문의(대전광역시/유성구) — 이름", 본문에 이메일·문의 내용 포함 (2026-12-16 관리자 요청)
 * 첨부·비밀번호는 메일에 넣지 않음 — 첨부는 관리자 화면에서 확인. 메일은 일반 텍스트라 고객 입력이 HTML로 실행되지 않음
 */
export async function notifyNewInquiry({ board, id, fd, origin }: { board: BoardKey; id: number; fd: FormData; origin: string }) {
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === 'string' ? sanitizeText(v, { max: 100 }) : '';
  };
  const rawMessage = fd.get('message');
  const message = typeof rawMessage === 'string' ? sanitizeText(rawMessage, { multiline: true, max: LIMITS.message }) : '';
  const products = fd
    .getAll('products')
    .map((p) => (typeof p === 'string' && p in PRODUCT_LABELS ? PRODUCT_LABELS[p as keyof typeof PRODUCT_LABELS] : ''))
    .filter(Boolean)
    .join(', ');
  const size = [str('width') && `폭 ${str('width')}`, str('height') && `높이 ${str('height')}`, str('qty') && `수량 ${str('qty')}`].filter(Boolean).join(' / ');
  const email = str('email');
  const label = board === 'quote' ? '견적문의' : '설계문의';
  const region = [str('sido'), str('sigungu')].filter(Boolean);
  const subject = `[대한방화] ${products ? `${products} ` : ''}${label}${region.length ? `(${region.join('/')})` : ''} — ${str('name')}`;
  const hasFiles = [...fd.getAll('files'), ...fd.getAll('video')].some((f) => typeof f !== 'string' && f.size > 0);
  const adminUrl = `${process.env.SITE_URL || process.env.APP_URL || origin}/admin/${board}/${id}`;

  await sendMail({
    to: process.env.INQUIRY_NOTIFY_TO || COMPANY.email,
    subject,
    text: [
      `홈페이지에 새 ${label}가 등록되었습니다.`,
      '',
      `이름: ${str('name')}`,
      `연락처: ${str('phonePrefix')}-${str('phone').replace(/\D/g, '')}`,
      email ? `이메일: ${email}` : null,
      `지역: ${region.join(' ')}`,
      `제품: ${products}`,
      size ? `규격: ${size}` : null,
      '',
      '[문의 내용]',
      message,
      '',
      hasFiles ? `첨부 파일은 관리자 화면에서 확인해 주세요: ${adminUrl}` : `관리자 화면에서 보기: ${adminUrl}`,
    ]
      .filter((line) => line !== null)
      .join('\n'),
  });
}
