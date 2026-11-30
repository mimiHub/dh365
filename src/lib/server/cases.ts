import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sanitizeText } from '@/lib/inquiry/rules';
import { CASE_LIMITS, CASE_MAX_IMAGES, caseImagePath, isCaseKey, precheckCaseImage, type CaseItem, type CaseKey } from '@/lib/cases/rules';
import { getDb } from './db';
import { uploadRoot } from './inquiry';
import { safeUploadPath } from './inquiryAdmin';
import { checkDocSignature, removeStored } from './notice';

/**
 * 시공사례 — 고객 화면용(숨김 제외)과 관리자용(전체) 읽기, 관리자 저장·삭제·순서 변경, 사진 검사·저장.
 * 관리자 함수(admin*)는 호출하는 쪽(page.tsx·Server Action·Route Handler)에서 반드시 관리자 로그인을 확인한 뒤 부른다.
 */

/* ── 읽기 ── */

interface Row {
  id: number;
  category: CaseKey;
  title: string;
  hidden: 0 | 1;
  sort: number;
  created_at: number;
}

/** 목록 순서 — 관리자가 정한 순서(sort 작은 것부터), 같으면 최근 등록 먼저 */
const ORDER = 'ORDER BY sort, id DESC';

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

/** 사례마다 사진 목록을 붙임 (쿼리 한 번) */
function withImages(rows: Row[]): CaseItem[] {
  if (!rows.length) return [];
  const imgs = getDb()
    .prepare(`SELECT id, case_id FROM case_images WHERE case_id IN (${rows.map(() => '?').join(',')}) ORDER BY case_id, sort, id`)
    .all(...rows.map((r) => r.id)) as { id: number; case_id: number }[];
  const byCase = new Map<number, { id: number; src: string }[]>();
  for (const i of imgs) {
    const list = byCase.get(i.case_id) ?? [];
    list.push({ id: i.id, src: caseImagePath(i.id) });
    byCase.set(i.case_id, list);
  }
  return rows.map((r) => ({ id: r.id, category: r.category, title: r.title, hidden: !!r.hidden, images: byCase.get(r.id) ?? [], createdAt: r.created_at }));
}

/** 고객 목록 — 숨김 제외, 관리자가 정한 순서. 사진이 없는 사례는 빼지 않음(카드에 자리표시) */
export function listPublicCases(): CaseItem[] {
  return withImages(getDb().prepare(`SELECT * FROM case_posts WHERE hidden = 0 ${ORDER}`).all() as Row[]);
}

/** 사진 — 숨김 사례의 사진과 아직 사례에 연결되지 않은(편집 중) 사진은 관리자만 */
export function getCaseImage(imageId: number, { allowHidden = false } = {}): { abs: string; mime: string; isPublic: boolean } | null {
  if (!validId(imageId)) return null;
  const f = getDb()
    .prepare('SELECT i.stored_path, i.mime, p.hidden FROM case_images i LEFT JOIN case_posts p ON p.id = i.case_id WHERE i.id = ?')
    .get(imageId) as { stored_path: string; mime: string; hidden: 0 | 1 | null } | undefined;
  if (!f) return null;
  const isPublic = f.hidden === 0;
  if (!isPublic && !allowHidden) return null;
  const abs = safeUploadPath(f.stored_path);
  return abs ? { abs, mime: f.mime, isPublic } : null;
}

/* ── 관리자 ── */

export function adminListCases(): CaseItem[] {
  return withImages(getDb().prepare(`SELECT * FROM case_posts ${ORDER}`).all() as Row[]);
}

export function adminGetCase(id: number): CaseItem | null {
  if (!validId(id)) return null;
  const r = getDb().prepare('SELECT * FROM case_posts WHERE id = ?').get(id) as Row | undefined;
  return r ? withImages([r])[0] : null;
}

/** 노출 토글 — 바뀐 사례가 없으면 false */
export function adminSetCaseHidden(id: number, hidden: boolean): boolean {
  if (!validId(id)) return false;
  const { changes } = getDb().prepare('UPDATE case_posts SET hidden = ?, updated_at = ? WHERE id = ?').run(hidden ? 1 : 0, Date.now(), id);
  return changes > 0;
}

/** 삭제 — 사례와 사진 기록을 지우고 디스크의 파일도 지움. 없으면 false */
export function adminDeleteCase(id: number): boolean {
  if (!validId(id)) return false;
  const db = getDb();
  if (!db.prepare('SELECT 1 FROM case_posts WHERE id = ?').get(id)) return false;
  const images = db.prepare('SELECT stored_path FROM case_images WHERE case_id = ?').all(id) as { stored_path: string }[];
  db.transaction(() => {
    db.prepare('DELETE FROM case_images WHERE case_id = ?').run(id);
    db.prepare('DELETE FROM case_posts WHERE id = ?').run(id);
  })();
  removeStored(images.map((f) => f.stored_path));
  return true;
}

/**
 * 순서 변경 — 넘겨받은 사례들이 원래 차지하던 순서 자리(sort 값)를 새 순서대로 다시 나눠 줌.
 * 분류 탭 하나만 바꿔도 다른 분류 사례의 자리는 그대로 남는다. 모르는 번호·중복이 있으면 false
 */
export function adminReorderCases(ids: number[]): boolean {
  if (!ids.length || !ids.every(validId) || new Set(ids).size !== ids.length) return false;
  const db = getDb();
  const rows = db.prepare(`SELECT id, sort FROM case_posts WHERE id IN (${ids.map(() => '?').join(',')}) ${ORDER}`).all(...ids) as { id: number; sort: number }[];
  if (rows.length !== ids.length) return false;
  const now = Date.now();
  db.transaction(() => {
    // 같은 sort 값이 겹쳐 있던 경우(옛 데이터)에도 순서가 확실히 갈리도록 전체를 0,1,2…로 먼저 펴 둠
    const all = db.prepare(`SELECT id FROM case_posts ${ORDER}`).all() as { id: number }[];
    const set = db.prepare('UPDATE case_posts SET sort = ? WHERE id = ?');
    all.forEach((r, i) => set.run(i, r.id));
    const slots = new Map(all.map((r, i) => [r.id, i]));
    const positions = rows.map((r) => slots.get(r.id)!).sort((a, b) => a - b);
    const touch = db.prepare('UPDATE case_posts SET sort = ?, updated_at = ? WHERE id = ?');
    ids.forEach((id, i) => touch.run(positions[i], now, id));
  })();
  return true;
}

/* ── 사진 검사·올리기 ── */

/** 사진 검사 — JPG·PNG만 (파일 앞부분 서명·구조·숨긴 스크립트까지 확인) */
export function inspectCaseImage(name: string, bytes: Buffer): string | null {
  const pre = precheckCaseImage(name, bytes.length);
  if (pre) return pre;
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  return checkDocSignature(ext === 'png' ? 'png' : 'jpg', ext, bytes);
}

const ORPHAN_MS = 24 * 60 * 60 * 1000;

function monthDir(now: number) {
  const rel = path.join(/*turbopackIgnore: true*/ 'cases', 'images', new Date(now).toISOString().slice(0, 7));
  mkdirSync(path.join(/*turbopackIgnore: true*/ uploadRoot(), rel), { recursive: true, mode: 0o700 });
  return rel;
}

/** 편집 중에 사진을 먼저 저장 (사례에는 저장할 때 연결). inspectCaseImage를 통과한 파일만 */
export function adminAddCaseImage(name: string, bytes: Buffer): number {
  const db = getDb();
  const now = Date.now();
  // 사례에 연결되지 않은 채 하루가 지난 사진 정리 (편집하다 취소한 경우)
  const stale = db.prepare('SELECT id, stored_path FROM case_images WHERE case_id IS NULL AND created_at < ?').all(now - ORPHAN_MS) as { id: number; stored_path: string }[];
  if (stale.length) {
    const del = db.prepare('DELETE FROM case_images WHERE id = ? AND case_id IS NULL');
    db.transaction(() => stale.forEach((s) => del.run(s.id)))();
    removeStored(stale.map((s) => s.stored_path));
  }

  const png = name.toLowerCase().endsWith('.png');
  const rel = path.join(/*turbopackIgnore: true*/ monthDir(now), `${randomUUID()}.${png ? 'png' : 'jpg'}`);
  const abs = path.join(/*turbopackIgnore: true*/ uploadRoot(), rel);
  writeFileSync(abs, bytes, { mode: 0o600, flag: 'wx' });
  try {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO case_images (case_id, stored_path, mime, size, sort, created_at) VALUES (NULL, ?, ?, ?, 0, ?)')
      .run(rel, png ? 'image/png' : 'image/jpeg', bytes.length, now);
    return Number(lastInsertRowid);
  } catch (err) {
    unlinkSync(abs);
    throw err;
  }
}

/* ── 저장 ── */

export interface CaseInput {
  /** 없으면 새 사례 */
  id?: number;
  category: string;
  title: string;
  hidden: boolean;
  /** 화면 순서대로의 사진 번호 — 이미 이 사례에 있거나 편집 중에 새로 올린 사진만 인정 */
  imageIds: number[];
}

export type CaseSaveOutcome = { ok: true; id: number } | { ok: false; message: string };

/** 등록·수정 — 한 번에(트랜잭션). 빠진 기존 사진은 기록과 파일을 지움. 새 사례는 목록 맨 앞에 */
export function adminSaveCase(input: CaseInput): CaseSaveOutcome {
  const db = getDb();
  const now = Date.now();

  if (input.id !== undefined && !(validId(input.id) && db.prepare('SELECT 1 FROM case_posts WHERE id = ?').get(input.id))) {
    return { ok: false, message: '사례를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  }
  if (!isCaseKey(input.category)) return { ok: false, message: '분류를 선택해 주세요.' };
  const title = sanitizeText(input.title, { max: CASE_LIMITS.title });
  if (!title) return { ok: false, message: '현장명을 입력해 주세요.' };

  const asked = input.imageIds.filter(validId);
  if (new Set(asked).size !== asked.length || asked.length !== input.imageIds.length) return { ok: false, message: '잘못된 요청입니다.' };
  if (!asked.length) return { ok: false, message: '사진을 한 장 이상 올려 주세요.' };
  if (asked.length > CASE_MAX_IMAGES) return { ok: false, message: `사진은 ${CASE_MAX_IMAGES}장까지 올릴 수 있습니다.` };
  const usable = new Set(
    (db
      .prepare(`SELECT id FROM case_images WHERE id IN (${asked.map(() => '?').join(',')}) AND (case_id IS NULL OR case_id = ?)`)
      .all(...asked, input.id ?? -1) as { id: number }[]).map((r) => r.id),
  );
  if (asked.some((id) => !usable.has(id))) return { ok: false, message: '올린 지 오래된 사진이 있습니다. 해당 사진을 지우고 다시 올려 주세요.' };

  let dropped: { id: number; stored_path: string }[] = [];
  const id = db.transaction(() => {
    let caseId = input.id;
    if (caseId === undefined) {
      const { m } = db.prepare('SELECT MIN(sort) AS m FROM case_posts').get() as { m: number | null };
      const { lastInsertRowid } = db
        .prepare('INSERT INTO case_posts (category, title, hidden, sort, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(input.category, title, input.hidden ? 1 : 0, (m ?? 1) - 1, now, now);
      caseId = Number(lastInsertRowid);
    } else {
      db.prepare('UPDATE case_posts SET category = ?, title = ?, hidden = ?, updated_at = ? WHERE id = ?').run(input.category, title, input.hidden ? 1 : 0, now, caseId);
    }
    const link = db.prepare('UPDATE case_images SET case_id = ?, sort = ? WHERE id = ?');
    asked.forEach((imgId, i) => link.run(caseId, i, imgId));
    const keep = new Set(asked);
    dropped = (db.prepare('SELECT id, stored_path FROM case_images WHERE case_id = ?').all(caseId) as typeof dropped).filter((r) => !keep.has(r.id));
    const del = db.prepare('DELETE FROM case_images WHERE id = ?');
    for (const r of dropped) del.run(r.id);
    return caseId;
  })();
  removeStored(dropped.map((r) => r.stored_path));
  return { ok: true, id };
}
