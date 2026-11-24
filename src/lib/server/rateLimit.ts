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

export function record(key: string) {
  getDb().prepare('INSERT INTO rate_events (key, at) VALUES (?, ?)').run(key, Date.now());
}

/** 하루 지난 기록 정리 */
export function pruneRateEvents() {
  getDb().prepare('DELETE FROM rate_events WHERE at < ?').run(Date.now() - 24 * 60 * 60 * 1000);
}
