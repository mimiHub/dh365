import 'server-only';
import { getDb } from './db';

/**
 * 요청 횟수 제한 — SQLite에 시각을 남기고 정해진 시간 안의 횟수를 셈 (서버 한 대 운영 전제).
 * take(): 한도 안이면 기록하고 true, 넘었으면 기록하지 않고 false
 */
export function take(key: string, windowMs: number, max: number): boolean {
  const db = getDb();
  const now = Date.now();
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM rate_events WHERE key = ? AND at > ?').get(key, now - windowMs) as { count: number };
  if (count >= max) return false;
  db.prepare('INSERT INTO rate_events (key, at) VALUES (?, ?)').run(key, now);
  return true;
}

/** 정해진 시간 안의 기록 수 */
export function countSince(key: string, windowMs: number): number {
  const row = getDb().prepare('SELECT COUNT(*) AS count FROM rate_events WHERE key = ? AND at > ?').get(key, Date.now() - windowMs) as { count: number };
  return row.count;
}

/** 마지막 기록 이후 지난 시간(ms) — 기록이 없으면 Infinity */
export function sinceLast(key: string): number {
  const row = getDb().prepare('SELECT MAX(at) AS at FROM rate_events WHERE key = ?').get(key) as { at: number | null };
  return row.at ? Date.now() - row.at : Infinity;
}

/** 기록 남기기 — 돌려준 번호로 unrecord() 하면 이 기록만 지움 */
export function record(key: string): number {
  return Number(getDb().prepare('INSERT INTO rate_events (key, at) VALUES (?, ?)').run(key, Date.now()).lastInsertRowid);
}

/**
 * record()로 남긴 기록 지우기.
 * 비밀번호 확인처럼 중간에 기다리는(await) 검사는 '시도'를 먼저 기록하고 성공하면 지움 —
 * 실패한 뒤에 기록하면 동시에 보낸 요청들이 모두 횟수 확인을 통과해 버림
 */
export function unrecord(ids: number[]) {
  const del = getDb().prepare('DELETE FROM rate_events WHERE rowid = ?');
  for (const id of ids) del.run(id);
}

/** 기록 지우기 — 로그인 성공 시 실패 횟수 초기화 등 */
export function clear(key: string) {
  getDb().prepare('DELETE FROM rate_events WHERE key = ?').run(key);
}

/** 하루 지난 기록 정리 */
export function pruneRateEvents() {
  getDb().prepare('DELETE FROM rate_events WHERE at < ?').run(Date.now() - 24 * 60 * 60 * 1000);
}
