import 'server-only';
import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/**
 * 비밀번호 해시 — scrypt, 저장 형식 `scrypt$<salt hex>$<hash hex>`
 * 계산에 수십 ms가 걸리므로 요청 처리 중에는 비동기(scrypt)로 — 계산하는 동안 서버가 다른 요청을 계속 받게.
 * 동기 버전(hashPasswordSync)은 서버 시작 때 한 번만 쓰는 곳(최초 관리자 생성·더미 해시)용
 */
const KEYLEN = 64;
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

const format = (salt: Buffer, hash: Buffer) => `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(16);
  return format(salt, await scryptAsync(plain, salt, KEYLEN));
}

export function hashPasswordSync(plain: string): string {
  const salt = randomBytes(16);
  return format(salt, scryptSync(plain, salt, KEYLEN));
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const [algo, saltHex, hashHex] = stored.split('$');
  if (algo !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(plain, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, actual);
}

/** 쿠키·메일 링크에 쓰는 무작위 토큰과, DB에 저장할 그 해시 */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** 계정이 없을 때도 같은 시간이 걸리도록 비교용으로 쓰는 더미 해시 */
export const DUMMY_HASH = hashPasswordSync(randomBytes(16).toString('hex'));
