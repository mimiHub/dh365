import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, type AdminRow } from './db';
import { newToken, sha256 } from './password';

/**
 * 관리자 세션 — 서명된 쿠키 (2026-12-08 변경).
 * 쿠키 = `아이디·세션 버전·만료 시각` + HMAC 서명. 서버는 서명만 확인하면 되므로
 * 요청마다 다른 서버(Vercel 서버리스처럼 인스턴스마다 DB가 따로인 환경)가 받아도 로그인이 유지된다.
 *
 * - 서명 키: 환경 변수 SESSION_SECRET (32자 이상). 없으면 DB(app_secrets)에 한 번 만들어 둔 값을 씀
 *   → 서버 한 대(로컬·카페24)는 설정 없이 동작. 여러 인스턴스(Vercel)는 SESSION_SECRET이 꼭 있어야 함.
 * - 로그아웃: 쿠키 삭제 + 그 쿠키를 만료 전까지 revoked_sessions에 기록(같은 서버에서는 바로 무효).
 * - 비밀번호 변경: admins.session_version을 올려 그 전에 발급한 쿠키를 모두 무효.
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

interface Payload {
  l: string; // 아이디
  v: number; // 세션 버전
  e: number; // 만료 시각(ms)
  n: string; // 무작위 값 — 로그아웃 기록용으로 쿠키마다 다르게
}

let cachedKey: Buffer | null = null;

function secret(): Buffer {
  if (cachedKey) return cachedKey;
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 32) return (cachedKey = Buffer.from(env));
  if (process.env.VERCEL) console.warn('[세션] SESSION_SECRET이 없어 서버마다 서명 키가 달라집니다 — 페이지를 옮길 때 로그인이 풀릴 수 있어요.');
  const db = getDb();
  const row = db.prepare("SELECT value FROM app_secrets WHERE key = 'session'").get() as { value: string } | undefined;
  if (row) return (cachedKey = Buffer.from(row.value));
  const value = newToken();
  db.prepare("INSERT OR IGNORE INTO app_secrets (key, value) VALUES ('session', ?)").run(value);
  const saved = db.prepare("SELECT value FROM app_secrets WHERE key = 'session'").get() as { value: string };
  return (cachedKey = Buffer.from(saved.value));
}

const sign = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url');

function encode(p: Payload): string {
  const body = Buffer.from(JSON.stringify(p)).toString('base64url');
  return `${body}.${sign(body)}`;
}

function decode(token: string): Payload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString()) as Payload;
    if (typeof p.l !== 'string' || typeof p.v !== 'number' || typeof p.e !== 'number' || p.e <= Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}

export async function createSession(adminId: number) {
  const admin = getDb().prepare('SELECT login_id, session_version FROM admins WHERE id = ?').get(adminId) as { login_id: string; session_version: number } | undefined;
  if (!admin) throw new Error('관리자 계정을 찾을 수 없습니다.');
  const expires = Date.now() + TTL_MS;
  (await cookies()).set(COOKIE, encode({ l: admin.login_id, v: admin.session_version, e: expires, n: newToken().slice(0, 16) }), {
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
  const p = decode(token);
  if (!p) return null;
  const db = getDb();
  if (db.prepare('SELECT 1 FROM revoked_sessions WHERE token_hash = ?').get(sha256(token))) return null;
  const row = db.prepare('SELECT id, login_id, email FROM admins WHERE login_id = ? AND session_version = ?').get(p.l, p.v) as SessionAdmin | undefined;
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
  const p = token ? decode(token) : null;
  if (token && p) {
    const db = getDb();
    db.prepare('DELETE FROM revoked_sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT OR IGNORE INTO revoked_sessions (token_hash, expires_at) VALUES (?, ?)').run(sha256(token), p.e);
  }
  // delete()는 Secure 없이 지우라고 보내 __Host- 쿠키는 브라우저가 무시함 → 만들 때와 같은 속성으로 만료시킴
  jar.set(COOKIE, '', { httpOnly: true, secure: SECURE, sameSite: 'lax', path: '/', maxAge: 0 });
}

/** 비밀번호 변경 등 — 이 계정으로 발급한 모든 로그인 쿠키 무효 */
export function destroyAllSessions(adminId: number) {
  getDb().prepare('UPDATE admins SET session_version = session_version + 1 WHERE id = ?').run(adminId);
}
