import 'server-only';
import { isFaqCategory, type AdminFaqRow, type FaqCategory, type FaqItem } from '@/data/faq';
import { getDb } from './db';

/**
 * FAQ — 사용자 화면은 listPublicFaqs만 쓴다.
 * admin* 함수는 호출하는 쪽(page.tsx·Server Action)에서 반드시 관리자 로그인을 확인한 뒤 부른다.
 * 정렬: 등록일 최신순 (같으면 나중에 넣은 글 먼저)
 */

interface Row {
  id: number;
  category: string;
  question: string;
  answer: string;
  hidden: number;
  created_at: number;
}

const ORDER = 'ORDER BY created_at DESC, id DESC';
const cat = (c: string): FaqCategory => (isFaqCategory(c) ? c : 'product');
const toItem = (r: Row): FaqItem => ({ id: r.id, category: cat(r.category), q: r.question, a: r.answer });
const toAdmin = (r: Row): AdminFaqRow => ({ ...toItem(r), hidden: !!r.hidden, createdAt: r.created_at });
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

export function listPublicFaqs(): FaqItem[] {
  return (getDb().prepare(`SELECT * FROM faqs WHERE hidden = 0 ${ORDER}`).all() as Row[]).map(toItem);
}

export function adminListFaqs(): AdminFaqRow[] {
  return (getDb().prepare(`SELECT * FROM faqs ${ORDER}`).all() as Row[]).map(toAdmin);
}

export function adminGetFaq(id: number): AdminFaqRow | null {
  if (!validId(id)) return null;
  const r = getDb().prepare('SELECT * FROM faqs WHERE id = ?').get(id) as Row | undefined;
  return r ? toAdmin(r) : null;
}

/** 값은 Server Action에서 검사·정리(sanitizeText)를 마친 것만 */
export interface FaqInput {
  category: FaqCategory;
  question: string;
  answer: string;
}

/** 새 글은 공개 상태로 등록. 만든 id를 돌려줌 */
export function adminCreateFaq(v: FaqInput): number {
  const now = Date.now();
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO faqs (category, question, answer, hidden, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)')
    .run(v.category, v.question, v.answer, now, now);
  return Number(lastInsertRowid);
}

/** 수정 — 등록일은 그대로(순서 유지). 없으면 false */
export function adminUpdateFaq(id: number, v: FaqInput): boolean {
  if (!validId(id)) return false;
  return getDb().prepare('UPDATE faqs SET category = ?, question = ?, answer = ?, updated_at = ? WHERE id = ?').run(v.category, v.question, v.answer, Date.now(), id).changes > 0;
}

export function adminSetFaqHidden(id: number, hidden: boolean): boolean {
  if (!validId(id)) return false;
  return getDb().prepare('UPDATE faqs SET hidden = ?, updated_at = ? WHERE id = ?').run(hidden ? 1 : 0, Date.now(), id).changes > 0;
}

export function adminDeleteFaq(id: number): boolean {
  if (!validId(id)) return false;
  return getDb().prepare('DELETE FROM faqs WHERE id = ?').run(id).changes > 0;
}
