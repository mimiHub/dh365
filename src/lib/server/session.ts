import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, type AdminRow } from './db';
import { newToken, sha256 } from './password';

/**
 * 관리자 세션 — 쿠키에는 무작위 토큰, DB에는 그 해시만 저장.
 * 로그아웃·비밀번호 변경 시 DB 행을 지우면 바로 무효.
 */
/**
 * Secure 쿠키(HTTPS 전용)는 운영이면서 APP_URL이 http://가 아닐 때만.
 * 임시: 인증서 발급 전 운영(APP_URL=http://IP)에서는 브라우저가 Secure 쿠키를 저장하지 않아 로그인이 안 되므로 끔.
 * 인증서 발급 후 APP_URL을 https://로 바꾸고 재시작하면 자동으로 다시 켜짐 (docs/deploy-cafe24.md)
 */
const SECURE = process.env.NODE_ENV === 'production' && !(process.env.APP_URL ?? '').startsWith('http://');
/**
 * 운영에서는 __Host- 접두사 — 브라우저가 'HTTPS에서, Secure·Path=/·Domain 없이' 만든 쿠키만 이 이름으로 받아 줌
 * → 하위 도메인이나 HTTP 페이지에서 같은 이름의 쿠키를 심어 덮어쓰는 공격 차단.
 * 개발(http://localhost)에서는 Secure를 못 쓰므로 접두사 없이
 */
const COOKIE = SECURE ? '__Host-dh_admin' : 'dh_admin';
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
    secure: SECURE,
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
  // delete()는 Secure 없이 지우라고 보내 __Host- 쿠키는 브라우저가 무시함 → 만들 때와 같은 속성으로 만료시킴
  jar.set(COOKIE, '', { httpOnly: true, secure: SECURE, sameSite: 'lax', path: '/', maxAge: 0 });
}

export function destroyAllSessions(adminId: number) {
  getDb().prepare('DELETE FROM sessions WHERE admin_id = ?').run(adminId);
}
