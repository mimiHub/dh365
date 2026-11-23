import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, type AdminRow } from './db';
import { newToken, sha256 } from './password';

/**
 * 관리자 세션 — 쿠키에는 무작위 토큰, DB에는 그 해시만 저장.
 * 로그아웃·비밀번호 변경 시 DB 행을 지우면 바로 무효.
 */
const COOKIE = 'dh_admin';
const TTL_MS = 12 * 60 * 60 * 1000; // 12시간

export type SessionAdmin = Pick<AdminRow, 'id' | 'login_id' | 'email'>;

export async function createSession(adminId: number) {
  const token = newToken();
  const expires = Date.now() + TTL_MS;
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), adminId, expires);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(expires),
  });
}

export async function getAdmin(): Promise<SessionAdmin | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT a.id, a.login_id, a.email FROM sessions s JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha256(token), Date.now()) as SessionAdmin | undefined;
  return row ?? null;
}

/** 로그인 안 했으면 로그인 화면으로 */
export async function requireAdmin(): Promise<SessionAdmin> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  jar.delete(COOKIE);
}

export function destroyAllSessions(adminId: number) {
  getDb().prepare('DELETE FROM sessions WHERE admin_id = ?').run(adminId);
}
