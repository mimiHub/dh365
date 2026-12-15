import 'server-only';
import { PRODUCT_LABELS, type BoardKey, type InquiryDetail, type InquiryListItem, type InquiryStatus, type ProductKey } from '@/lib/inquiry/rules';
import { getDb } from './db';
import { DUMMY_HASH, verifyPassword } from './password';
import { countSince, record, unrecord } from './rateLimit';
import { sanitizeAnswerHtml } from './richText';

/**
 * 견적·설계문의 읽기.
 * - 목록·비밀번호 화면에는 개인정보 없이 (제목 자동 생성, 글쓴이 가운데 가림)
 * - 글 내용은 비밀번호를 서버에서 확인한 뒤에만 돌려줌 (관리자로 로그인했으면 비밀번호 없이 — readInquiryAsAdmin)
 */

export interface Row {
  id: number;
  status: InquiryStatus;
  name: string;
  phone: string;
  email: string | null;
  sido: string;
  sigungu: string | null;
  products: string;
  width: string | null;
  height: string | null;
  qty: number | null;
  message: string;
  password_hash: string;
  answer: string | null;
  answered_at: number | null;
}

const BOARD_NOUN: Record<BoardKey, string> = { quote: '견적문의', design: '설계문의' };

export const productNames = (json: string): string[] => {
  try {
    return (JSON.parse(json) as string[]).filter((p): p is ProductKey => typeof p === 'string' && Object.prototype.hasOwnProperty.call(PRODUCT_LABELS, p)).map((p) => PRODUCT_LABELS[p]);
  } catch {
    return [];
  }
};

/** 연락처 표시 — 저장: 010-12345678 → 표시: 010-1234-5678 */
export const formatPhone = (phone: string) => phone.replace(/^(\d+)-(\d{3,4})(\d{4})$/, '$1-$2-$3');

/** 설치 규격 표시 — '폭 4,000 × 높이 3,500mm · 2개소' (없으면 빈 문자열) */
export function formatSize(r: Pick<Row, 'width' | 'height' | 'qty'>): string {
  const wh = [r.width && `폭 ${Number(r.width).toLocaleString()}`, r.height && `높이 ${Number(r.height).toLocaleString()}`].filter(Boolean).join(' × ');
  return [wh && `${wh}mm`, r.qty && `${r.qty}개소`].filter(Boolean).join(' · ');
}

/** 제목 자동 생성 — 작성 화면에 제목 칸이 없어 제품·지역으로 만듦. 예: '스크린방화셔터 외 1건 견적문의 (경기도 과천시)' */
export function inquiryTitle(board: BoardKey, row: Pick<Row, 'products' | 'sido' | 'sigungu'>): string {
  const names = productNames(row.products);
  const product = names.length ? `${names[0]}${names.length > 1 ? ` 외 ${names.length - 1}건` : ''} ` : '';
  const region = [row.sido, row.sigungu].filter(Boolean).join(' ');
  return `${product}${BOARD_NOUN[board]}${region ? ` (${region})` : ''}`;
}

/** 글쓴이 가운데 가림 — 개인 이름·업체명을 구분할 수 없어 모두 가림. 홍길동 → 홍*동, 대한방화셔터 → 대***터 */
export function maskName(name: string): string {
  const chars = [...name.trim()];
  if (chars.length <= 1) return chars.join('') || '*';
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${'*'.repeat(Math.min(chars.length - 2, 3))}${chars[chars.length - 1]}`;
}

const toListItem = (board: BoardKey, r: Pick<Row, 'id' | 'status' | 'name' | 'products' | 'sido' | 'sigungu'>): InquiryListItem => ({
  id: r.id,
  title: inquiryTitle(board, r),
  author: maskName(r.name),
  status: r.status,
  secret: true, // 모든 문의는 비밀글
});

/** 목록 — 최신 글 먼저 */
export function listInquiries(board: BoardKey): InquiryListItem[] {
  const rows = getDb()
    .prepare('SELECT id, status, name, products, sido, sigungu FROM inquiries WHERE board = ? ORDER BY id DESC')
    .all(board) as Row[];
  return rows.map((r) => toListItem(board, r));
}

/** 비밀번호 화면용 요약 (제목·가린 글쓴이·상태) — 없으면 null */
export function getInquirySummary(board: BoardKey, id: number): InquiryListItem | null {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const r = getDb().prepare('SELECT id, status, name, products, sido, sigungu FROM inquiries WHERE board = ? AND id = ?').get(board, id) as Row | undefined;
  return r ? toListItem(board, r) : null;
}

// 비밀번호 무차별 대입 방지 — 비밀번호가 4자부터라 시도 횟수를 꼭 제한
const WINDOW_MS = 10 * 60 * 1000;
const FAIL_PER_IP_POST = 5; // 같은 IP가 같은 글에 10분 동안 5번 틀리면 잠금
const FAIL_PER_POST = 20; // 여러 IP를 돌려 써도 같은 글은 10분 동안 20번 틀리면 잠금
const FAIL_PER_IP = 30; // 같은 IP가 여러 글을 돌아가며 시도하는 것

export type OpenResult = { ok: true; detail: InquiryDetail } | { ok: false; message: string; locked?: boolean };

/** 비밀번호 확인 후 글 내용 */
export async function openInquiry(board: BoardKey, id: number, password: string, ipHash: string): Promise<OpenResult> {
  const keys = { ipPost: `inq-pw:${ipHash}:${board}:${id}`, post: `inq-pw:*:${board}:${id}`, ip: `inq-pw:${ipHash}` };
  const reached = (extra: number) =>
    countSince(keys.ipPost, WINDOW_MS) >= FAIL_PER_IP_POST + extra ||
    countSince(keys.post, WINDOW_MS) >= FAIL_PER_POST + extra ||
    countSince(keys.ip, WINDOW_MS) >= FAIL_PER_IP + extra;
  const LOCKED: OpenResult = { ok: false, locked: true, message: '비밀번호를 여러 번 틀려 잠시 확인할 수 없습니다. 10분 뒤 다시 시도해 주세요.' };

  // ── 비밀번호 확인(await) 전까지는 기다림 없이 한 번에 실행됨 → 동시에 보낸 요청끼리 끼어들 수 없음 ──
  if (reached(0)) return LOCKED;
  // 시도를 먼저 실패로 기록하고, 맞으면 지움 (계산이 끝난 뒤에 기록하면 동시에 보낸 요청이 모두 확인을 통과함)
  const attempt = [record(keys.ipPost), record(keys.post), record(keys.ip)];
  if (reached(1)) return LOCKED; // 동시에 몰려 이미 한도를 넘은 시도 — 이 시도는 실패로 남김

  const db = getDb();
  const r = Number.isSafeInteger(id) ? (db.prepare('SELECT * FROM inquiries WHERE board = ? AND id = ?').get(board, id) as Row | undefined) : undefined;
  // 글이 없어도 같은 시간이 걸리게 더미 해시와 비교 (응답 시간으로 글 존재 여부를 알 수 없게)
  const ok = (await verifyPassword(password, r?.password_hash ?? DUMMY_HASH)) && !!r;
  if (!ok || !r) return { ok: false, message: '비밀번호가 일치하지 않습니다. 다시 입력해 주세요.' };
  unrecord(attempt);

  return { ok: true, detail: toDetail(r) };
}

/** 글 행 → 화면에 보여 줄 내용 (첨부 이름·답변 포함) */
function toDetail(r: Row): InquiryDetail {
  const files = getDb().prepare('SELECT kind, original_name FROM inquiry_files WHERE inquiry_id = ? ORDER BY id').all(r.id) as { kind: 'image' | 'video'; original_name: string }[];
  return {
    name: r.name,
    phone: formatPhone(r.phone),
    email: r.email ?? '',
    region: [r.sido, r.sigungu].filter(Boolean).join(' '),
    products: productNames(r.products),
    size: formatSize(r),
    files: files.filter((f) => f.kind === 'image').map((f) => f.original_name),
    video: files.find((f) => f.kind === 'video')?.original_name,
    message: r.message,
    // 답변은 에디터 HTML — 보여 주기 직전에 허용 태그만 남기도록 한 번 더 거름
    answer: r.answer ? { body: sanitizeAnswerHtml(r.answer), at: r.answered_at ?? 0 } : undefined,
  };
}

/**
 * 비밀번호 없이 글 내용 — 관리자 전용.
 * 호출하는 쪽(page.tsx)이 getAdmin()으로 로그인을 확인한 뒤에만 부를 것. 없으면 null
 */
export function readInquiryAsAdmin(board: BoardKey, id: number): InquiryDetail | null {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const r = getDb().prepare('SELECT * FROM inquiries WHERE board = ? AND id = ?').get(board, id) as Row | undefined;
  return r ? toDetail(r) : null;
}
