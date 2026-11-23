import 'server-only';
import { getDb } from './db';
import { sha256 } from './password';

/** 재설정 링크의 토큰이 아직 쓸 수 있는지 (재설정 화면을 그리기 전에 확인) */
export function isResetTokenValid(token: string): boolean {
  if (!token) return false;
  const row = getDb()
    .prepare('SELECT 1 FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
    .get(sha256(token), Date.now());
  return !!row;
}
