import 'server-only';
import { unlinkSync } from 'node:fs';
import path from 'node:path';
import type { AdminInquiry, AdminInquiryRow } from '@/lib/inquiry/adminTypes';
import { BOARD_KEYS, INQUIRY_STATUS, type BoardKey, type InquiryStatus } from '@/lib/inquiry/rules';
import { getDb } from './db';
import { uploadRoot } from './inquiry';
import { formatPhone, formatSize, inquiryTitle, productNames, type Row } from './inquiryRead';
import { MAX_ANSWER_HTML, htmlToText, sanitizeAnswerHtml } from './richText';

/**
 * 관리자용 견적·설계문의 — 호출하는 쪽(page.tsx·Server Action·Route Handler)에서 반드시 관리자 로그인을 확인한 뒤 부른다.
 */

type FullRow = Row & { created_at: number; files: number };

const toRow = (board: BoardKey, r: FullRow): AdminInquiryRow => ({
  id: r.id,
  title: inquiryTitle(board, r),
  name: r.name,
  phone: formatPhone(r.phone),
  status: r.status,
  files: r.files,
  createdAt: r.created_at,
});

/** 게시판·상태별 건수 — 대시보드용 */
export function adminCountInquiries(): Record<BoardKey, Record<InquiryStatus, number>> {
  const out = Object.fromEntries(BOARD_KEYS.map((b) => [b, Object.fromEntries(INQUIRY_STATUS.map((st) => [st, 0]))])) as Record<BoardKey, Record<InquiryStatus, number>>;
  const rows = getDb().prepare('SELECT board, status, COUNT(*) AS n FROM inquiries GROUP BY board, status').all() as { board: BoardKey; status: InquiryStatus; n: number }[];
  for (const r of rows) if (out[r.board] && r.status in out[r.board]) out[r.board][r.status] = r.n;
  return out;
}

/** 대시보드 요약 — 숫자 카드 4칸 + 최근 12개월 월별 문의 수 (한국 시간 기준) */
export interface DashboardStats {
  week: number;
  lastWeek: number;
  open: number;
  month: number;
  library: number;
  /** 오래된 달 → 이번 달, 12칸. label은 'YYYY.MM' */
  months: { label: string; quote: number; design: number }[];
}

const KST = 9 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function adminDashboardStats(now = Date.now()): DashboardStats {
  const db = getDb();
  const kst = new Date(now + KST);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  const monthStart = (back: number) => Date.UTC(y, m - back, 1) - KST; // 그 달 1일 0시(한국)
  const since = monthStart(11);
  const rows = db.prepare('SELECT board, created_at FROM inquiries WHERE created_at >= ? OR created_at >= ?').all(since, now - 14 * DAY) as { board: BoardKey; created_at: number }[];
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 11 + i, 1));
    return { label: `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`, quote: 0, design: 0, from: monthStart(11 - i), to: monthStart(10 - i) };
  });
  let week = 0;
  let lastWeek = 0;
  for (const r of rows) {
    if (r.created_at > now - 7 * DAY) week++;
    else if (r.created_at > now - 14 * DAY) lastWeek++;
    const slot = months.find((x) => r.created_at >= x.from && r.created_at < x.to);
    if (slot && (r.board === 'quote' || r.board === 'design')) slot[r.board]++;
  }
  const one = (sql: string, ...args: unknown[]) => (db.prepare(sql).get(...args) as { n: number }).n;
  return {
    week,
    lastWeek,
    open: one("SELECT COUNT(*) AS n FROM inquiries WHERE status IN ('received', 'checking')"),
    month: one('SELECT COUNT(*) AS n FROM inquiries WHERE created_at >= ?', monthStart(0)),
    library: one('SELECT COUNT(*) AS n FROM library_posts WHERE hidden = 0'),
    months: months.map(({ label, quote, design }) => ({ label, quote, design })),
  };
}

/** 목록 — 최신 글 먼저 (검색·상태 필터·페이지는 화면에서) */
export function adminListInquiries(board: BoardKey): AdminInquiryRow[] {
  const rows = getDb()
    .prepare(
      `SELECT i.*, (SELECT COUNT(*) FROM inquiry_files f WHERE f.inquiry_id = i.id) AS files
       FROM inquiries i WHERE i.board = ? ORDER BY i.id DESC`,
    )
    .all(board) as FullRow[];
  return rows.map((r) => toRow(board, r));
}

/**
 * 상세 — markChecking이면 '접수' 상태 글을 '확인중'으로 바꾼 뒤 돌려줌 (담당자가 처음 열람한 것으로 봄).
 * 이미 확인중·답변완료면 그대로
 */
export function adminGetInquiry(board: BoardKey, id: number, { markChecking = false } = {}): AdminInquiry | null {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const db = getDb();
  if (markChecking) {
    db.prepare("UPDATE inquiries SET status = 'checking', updated_at = ? WHERE board = ? AND id = ? AND status = 'received'").run(Date.now(), board, id);
  }
  const r = db
    .prepare(
      `SELECT i.*, (SELECT COUNT(*) FROM inquiry_files f WHERE f.inquiry_id = i.id) AS files
       FROM inquiries i WHERE i.board = ? AND i.id = ?`,
    )
    .get(board, id) as FullRow | undefined;
  if (!r) return null;
  const attachments = db.prepare('SELECT id, kind, original_name AS name, size FROM inquiry_files WHERE inquiry_id = ? ORDER BY id').all(id) as AdminInquiry['attachments'];
  return {
    ...toRow(board, r),
    board,
    email: r.email ?? '',
    region: [r.sido, r.sigungu].filter(Boolean).join(' '),
    products: productNames(r.products),
    size: formatSize(r),
    message: r.message,
    attachments,
    answer: r.answer ? sanitizeAnswerHtml(r.answer) : null,
    answeredAt: r.answered_at,
  };
}

/** 삭제 — 글·첨부 기록을 지우고 디스크의 첨부 파일도 지움. 없으면 false */
export function adminDeleteInquiry(board: BoardKey, id: number): boolean {
  const db = getDb();
  const files = db.prepare('SELECT f.stored_path FROM inquiry_files f JOIN inquiries i ON i.id = f.inquiry_id WHERE i.board = ? AND i.id = ?').all(board, id) as { stored_path: string }[];
  const { changes } = db.prepare('DELETE FROM inquiries WHERE board = ? AND id = ?').run(board, id); // inquiry_files는 ON DELETE CASCADE
  if (!changes) return false;
  // DB에서 지운 뒤 파일 삭제 — 파일 삭제가 실패해도 글은 지워진 상태 (남은 파일은 로그로 확인)
  for (const f of files) {
    const abs = safeUploadPath(f.stored_path);
    try {
      if (abs) unlinkSync(abs);
    } catch (err) {
      console.error('[inquiry] file delete failed', f.stored_path, err);
    }
  }
  return true;
}

export type AnswerResult = { ok: true } | { ok: false; message: string };

/** 답변 저장·수정 — 허용 태그만 남기고 저장, 상태는 답변완료 */
export function adminSaveAnswer(board: BoardKey, id: number, html: string): AnswerResult {
  if (html.length > MAX_ANSWER_HTML) return { ok: false, message: '답변이 너무 깁니다. 내용을 줄여 주세요.' };
  const clean = sanitizeAnswerHtml(html);
  if (!htmlToText(clean)) return { ok: false, message: '답변 내용을 입력해 주세요.' };
  const now = Date.now();
  const { changes } = getDb()
    .prepare("UPDATE inquiries SET answer = ?, answered_at = ?, status = 'answered', updated_at = ? WHERE board = ? AND id = ?")
    .run(clean, now, now, board, id);
  return changes ? { ok: true } : { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
}

/** 저장된 상대 경로 → 업로드 폴더 안의 절대 경로 (폴더 밖을 가리키면 null — 경로 조작 방지) */
export function safeUploadPath(rel: string): string | null {
  const root = uploadRoot();
  const abs = path.resolve(/*turbopackIgnore: true*/ root, rel);
  return abs.startsWith(root + path.sep) ? abs : null;
}

/** 첨부 파일 내려받기용 정보 */
export function adminGetFile(fileId: number): { abs: string; name: string; mime: string; kind: 'image' | 'video' } | null {
  if (!Number.isSafeInteger(fileId) || fileId < 1) return null;
  const f = getDb().prepare('SELECT stored_path, original_name, mime, kind FROM inquiry_files WHERE id = ?').get(fileId) as
    | { stored_path: string; original_name: string; mime: string; kind: 'image' | 'video' }
    | undefined;
  if (!f) return null;
  const abs = safeUploadPath(f.stored_path);
  return abs ? { abs, name: f.original_name, mime: f.mime, kind: f.kind } : null;
}
