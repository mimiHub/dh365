'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, type AdminRow } from '@/lib/server/db';
import { sendMail } from '@/lib/server/mail';
import { DUMMY_HASH, hashPassword, newToken, sha256, verifyPassword } from '@/lib/server/password';
import { createSession, destroyAllSessions, destroySession } from '@/lib/server/session';
import { MIN_PASSWORD } from './constants';

/** 화면(useActionState)에 돌려주는 결과 */
export interface ActionState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  /** 실패 후에도 입력한 아이디를 남겨 두기 위해 */
  id?: string;
}

const RESEND_MS = 60 * 1000; // 같은 메일 재요청 제한
const RESET_TTL_MS = 30 * 60 * 1000; // 재설정 링크 유효 시간

const text = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '');

/* ── 로그인 / 로그아웃 ── */

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form.get('id'));
  const pw = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
  if (!id || !pw) return { status: 'error', message: '아이디와 비밀번호를 입력해 주세요.', id };

  const admin = getDb().prepare('SELECT * FROM admins WHERE login_id = ?').get(id) as AdminRow | undefined;
  // 아이디가 없어도 같은 시간이 걸리게 더미 해시와 비교
  const ok = verifyPassword(pw, admin?.password_hash ?? DUMMY_HASH) && !!admin;
  if (!ok || !admin) return { status: 'error', message: '아이디 또는 비밀번호가 올바르지 않습니다.', id };

  await createSession(admin.id);
  redirect('/admin');
}

export async function logout() {
  await destroySession();
  redirect('/admin/login');
}

/* ── 아이디 찾기 — 처음 등록한 관리자의 이메일로 아이디 발송 ── */

export async function findId(): Promise<ActionState> {
  const db = getDb();
  const admin = db.prepare('SELECT * FROM admins ORDER BY id LIMIT 1').get() as (AdminRow & { find_id_sent_at: number | null }) | undefined;
  if (!admin) return { status: 'error', message: '등록된 관리자가 없습니다.' };
  if (admin.find_id_sent_at && Date.now() - admin.find_id_sent_at < RESEND_MS) {
    return { status: 'error', message: '잠시 후 다시 시도해 주세요.' };
  }
  db.prepare('UPDATE admins SET find_id_sent_at = ? WHERE id = ?').run(Date.now(), admin.id);
  await sendMail({
    to: admin.email,
    subject: '[대한방화 관리자] 아이디 안내',
    text: `대한방화 관리자 아이디는 "${admin.login_id}" 입니다.\n\n본인이 요청하지 않았다면 이 메일은 무시하셔도 됩니다.`,
  });
  return { status: 'success', message: '담당자 이메일로 아이디를 보냈습니다.' };
}

/* ── 비밀번호 찾기 — 아이디에 연결된 이메일로 재설정 링크 발송 ── */

async function baseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  // 운영에서는 Host 헤더를 믿지 않음 (링크 위조 방지) — APP_URL 필수
  if (process.env.NODE_ENV === 'production') throw new Error('.env에 APP_URL을 설정하세요.');
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
}

export async function requestPasswordReset(_: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form.get('id'));
  if (!id) return { status: 'error', message: '아이디를 입력해 주세요.', id };

  const db = getDb();
  const admin = db.prepare('SELECT * FROM admins WHERE login_id = ?').get(id) as (AdminRow & { reset_sent_at: number | null }) | undefined;
  if (!admin) return { status: 'error', message: '등록되지 않은 아이디입니다.', id };
  if (admin.reset_sent_at && Date.now() - admin.reset_sent_at < RESEND_MS) {
    return { status: 'error', message: '잠시 후 다시 시도해 주세요.', id };
  }

  const token = newToken();
  const now = Date.now();
  db.transaction(() => {
    // 이전에 보낸 링크는 무효로
    db.prepare('DELETE FROM password_resets WHERE admin_id = ? OR expires_at < ?').run(admin.id, now);
    db.prepare('INSERT INTO password_resets (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), admin.id, now + RESET_TTL_MS);
    db.prepare('UPDATE admins SET reset_sent_at = ? WHERE id = ?').run(now, admin.id);
  })();

  const link = `${await baseUrl()}/admin/password/reset?token=${token}`;
  await sendMail({
    to: admin.email,
    subject: '[대한방화 관리자] 비밀번호 재설정 안내',
    text: `아래 링크에서 새 비밀번호를 설정해 주세요. (30분 동안 한 번만 사용할 수 있습니다)\n\n${link}\n\n본인이 요청하지 않았다면 이 메일은 무시하셔도 됩니다.`,
  });
  return { status: 'success', message: '등록된 이메일로 비밀번호 재설정 링크를 보냈습니다.', id };
}

/* ── 비밀번호 재설정 ── */

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const token = text(form.get('token'));
  const pw = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
  const confirm = typeof form.get('passwordConfirm') === 'string' ? (form.get('passwordConfirm') as string) : '';

  if (pw.length < MIN_PASSWORD) return { status: 'error', message: `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.` };
  if (pw !== confirm) return { status: 'error', message: '비밀번호가 일치하지 않습니다.' };

  const db = getDb();
  const row = db
    .prepare('SELECT admin_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
    .get(sha256(token), Date.now()) as { admin_id: number } | undefined;
  if (!row) return { status: 'error', message: '링크가 만료되었거나 이미 사용되었습니다. 비밀번호 찾기를 다시 진행해 주세요.' };

  const now = Date.now();
  db.transaction(() => {
    db.prepare('UPDATE admins SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(pw), now, row.admin_id);
    db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').run(now, sha256(token));
    destroyAllSessions(row.admin_id);
  })();
  return { status: 'success', message: '변경되었습니다. 로그인 페이지로 이동합니다.' };
}
