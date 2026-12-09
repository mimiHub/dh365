'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { getDb, type AdminRow } from '@/lib/server/db';
import { sendMail } from '@/lib/server/mail';
import { DUMMY_HASH, hashPassword, newToken, sha256, verifyPassword } from '@/lib/server/password';
import { clear, countSince, pruneRateEvents, record, sinceLast, take, unrecord } from '@/lib/server/rateLimit';
import { ipKey } from '@/lib/server/request';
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
const MAIL_WINDOW_MS = 10 * 60 * 1000;
const MAIL_PER_IP = 5; // 아이디·비밀번호 찾기 — 같은 IP는 10분에 5번까지 (메일 폭탄 방지)
const TOO_MANY = '요청이 너무 많습니다. 10분 뒤 다시 시도해 주세요.';
const RESET_TTL_MS = 30 * 60 * 1000; // 재설정 링크 유효 시간

const text = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '');

/* ── 로그인 / 로그아웃 ── */

// 로그인 무차별 대입 방지 — 실패가 쌓이면 일정 시간 잠금 (docs/security-guide.md)
const LOGIN_WINDOW_MS = 10 * 60 * 1000; // 실패 횟수를 세는 기간
const LOGIN_LOCK_MS = 10 * 60 * 1000; // 잠금 시간 — 한도에 닿은 때부터
const LOGIN_FAIL_PER_IP = 5; // 같은 IP가 10분 동안 5번 틀리면 10분 잠금
const LOGIN_FAIL_PER_ID = 20; // IP를 돌려 써도 같은 아이디는 10분 동안 20번 틀리면 10분 잠금
const LOCKED_MESSAGE = '로그인에 여러 번 실패해 10분 동안 로그인할 수 없습니다. 잠시 후 다시 시도해 주세요.';

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const id = text(form.get('id'));
  const pw = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
  if (!id || !pw) return { status: 'error', message: '아이디와 비밀번호를 입력해 주세요.', id };
  if (id.length > 100 || pw.length > 200) return { status: 'error', message: '아이디 또는 비밀번호가 올바르지 않습니다.', id };

  const ip = ipKey(await headers());
  const idHash = sha256(`login-id:${id}`).slice(0, 32);
  const keys = {
    ipFail: `login-fail:ip:${ip}`,
    idFail: `login-fail:id:${idHash}`,
    ipLock: `login-lock:ip:${ip}`,
    idLock: `login-lock:id:${idHash}`,
  };
  const failures = (key: string) => countSince(key, LOGIN_WINDOW_MS);
  /** 한도에 닿았으면 잠금 기록을 남기고 실패 횟수는 비움(잠금이 풀리면 다시 5번부터) */
  const lockIfReached = (): boolean => {
    let locked = false;
    if (failures(keys.ipFail) >= LOGIN_FAIL_PER_IP) {
      record(keys.ipLock);
      clear(keys.ipFail);
      locked = true;
    }
    if (failures(keys.idFail) >= LOGIN_FAIL_PER_ID) {
      record(keys.idLock);
      clear(keys.idFail);
      locked = true;
    }
    if (locked) console.warn('[admin] login locked', { ip, idHash });
    return locked;
  };

  // ── 여기부터 비밀번호 확인(await) 전까지는 기다림 없이 한 번에 실행됨 → 동시에 보낸 요청끼리 끼어들 수 없음 ──
  // 잠금 확인은 비밀번호 해시 계산(scrypt)보다 먼저 — 잠긴 동안은 서버 부담 없이 바로 거절
  if (sinceLast(keys.ipLock) < LOGIN_LOCK_MS || sinceLast(keys.idLock) < LOGIN_LOCK_MS) {
    return { status: 'error', message: LOCKED_MESSAGE, id };
  }
  // 시도를 먼저 실패로 기록하고, 맞으면 지움 (계산이 끝난 뒤에 기록하면 동시에 보낸 요청이 모두 확인을 통과함)
  const attempt = [record(keys.ipFail), record(keys.idFail)];
  // 동시에 몰려 이미 한도를 넘은 시도는 계산하지 않고 잠금
  if (failures(keys.ipFail) > LOGIN_FAIL_PER_IP || failures(keys.idFail) > LOGIN_FAIL_PER_ID) {
    lockIfReached();
    return { status: 'error', message: LOCKED_MESSAGE, id };
  }

  const admin = getDb().prepare('SELECT * FROM admins WHERE login_id = ?').get(id) as AdminRow | undefined;
  // 아이디가 없어도 같은 시간이 걸리게 더미 해시와 비교
  const ok = (await verifyPassword(pw, admin?.password_hash ?? DUMMY_HASH)) && !!admin;
  if (!ok || !admin) {
    const locked = lockIfReached();
    pruneRateEvents();
    return { status: 'error', message: locked ? LOCKED_MESSAGE : '아이디 또는 비밀번호가 올바르지 않습니다.', id };
  }

  // 성공 — 이번 시도 기록을 지우고, 이 IP의 실패 기록도 초기화 (아이디 기준 기록은 다른 IP의 공격일 수 있어 남겨 둠)
  unrecord(attempt);
  clear(keys.ipFail);
  await createSession(admin.id);
  redirect('/admin');
}

export async function logout() {
  await destroySession();
  redirect('/admin/login');
}

/* ── 아이디 찾기 — 처음 등록한 관리자의 이메일로 아이디 발송 ── */

export async function findId(): Promise<ActionState> {
  if (!take(`find-id:${ipKey(await headers())}`, MAIL_WINDOW_MS, MAIL_PER_IP)) return { status: 'error', message: TOO_MANY };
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

  if (!take(`pw-reset:${ipKey(await headers())}`, MAIL_WINDOW_MS, MAIL_PER_IP)) return { status: 'error', message: TOO_MANY, id };

  // 아이디가 있든 없든(또는 방금 보냈든) 같은 문구 — 응답으로 관리자 아이디를 알아낼 수 없게
  const SENT: ActionState = {
    status: 'success',
    message: '입력한 아이디가 등록되어 있으면, 등록된 이메일로 비밀번호 재설정 링크를 보냈습니다. 메일이 오지 않으면 아이디를 확인해 주세요.',
    id,
  };
  const base = await baseUrl();
  const db = getDb();
  const admin = db.prepare('SELECT * FROM admins WHERE login_id = ?').get(id) as (AdminRow & { reset_sent_at: number | null }) | undefined;
  if (!admin) return SENT;
  if (admin.reset_sent_at && Date.now() - admin.reset_sent_at < RESEND_MS) return SENT;

  const token = newToken();
  const now = Date.now();
  db.transaction(() => {
    // 이전에 보낸 링크는 무효로
    db.prepare('DELETE FROM password_resets WHERE admin_id = ? OR expires_at < ?').run(admin.id, now);
    db.prepare('INSERT INTO password_resets (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), admin.id, now + RESET_TTL_MS);
    db.prepare('UPDATE admins SET reset_sent_at = ? WHERE id = ?').run(now, admin.id);
  })();

  const link = `${base}/admin/password/reset?token=${token}`;
  // 메일은 응답을 보낸 뒤에 발송 — 발송 시간(수 초) 차이로 아이디가 있는지 알 수 없게. 실패는 서버 로그로
  after(async () => {
    try {
      await sendMail({
        to: admin.email,
        subject: '[대한방화 관리자] 비밀번호 재설정 안내',
        text: `아래 링크에서 새 비밀번호를 설정해 주세요. (30분 동안 한 번만 사용할 수 있습니다)\n\n${link}\n\n본인이 요청하지 않았다면 이 메일은 무시하셔도 됩니다.`,
      });
    } catch (err) {
      console.error('[admin] password reset mail failed', err);
    }
  });
  return SENT;
}

/* ── 비밀번호 재설정 ── */

export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const token = text(form.get('token'));
  const pw = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
  const confirm = typeof form.get('passwordConfirm') === 'string' ? (form.get('passwordConfirm') as string) : '';

  if (pw.length < MIN_PASSWORD) return { status: 'error', message: `비밀번호는 ${MIN_PASSWORD}자 이상이어야 합니다.` };
  if (pw.length > 200) return { status: 'error', message: '비밀번호는 200자 이내로 입력해 주세요.' };
  if (pw !== confirm) return { status: 'error', message: '비밀번호가 일치하지 않습니다.' };

  const EXPIRED = '링크가 만료되었거나 이미 사용되었습니다. 비밀번호 찾기를 다시 진행해 주세요.';
  const db = getDb();
  const tokenHash = sha256(token);
  // 해시 계산(서버 부담) 전에 링크가 유효한지 먼저 확인
  const row = db
    .prepare('SELECT admin_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
    .get(tokenHash, Date.now()) as { admin_id: number } | undefined;
  if (!row) return { status: 'error', message: EXPIRED };

  const passwordHash = await hashPassword(pw);
  const now = Date.now();
  // 계산하는 동안 같은 링크로 다른 요청이 먼저 끝났을 수 있음 → '아직 안 쓴 링크'일 때만 사용 처리(한 번만 성공)
  const changed = db.transaction(() => {
    const { changes } = db
      .prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
      .run(now, tokenHash, now);
    if (changes !== 1) return false;
    db.prepare('UPDATE admins SET password_hash = ?, updated_at = ? WHERE id = ?').run(passwordHash, now, row.admin_id);
    destroyAllSessions(row.admin_id);
    return true;
  })();
  if (!changed) return { status: 'error', message: EXPIRED };
  // 메일로 본인 확인을 마쳤으므로 아이디 기준 로그인 잠금은 풀어 줌 (IP 기준 잠금은 유지)
  const loginId = (db.prepare('SELECT login_id FROM admins WHERE id = ?').get(row.admin_id) as { login_id: string } | undefined)?.login_id;
  if (loginId) {
    const idHash = sha256(`login-id:${loginId}`).slice(0, 32);
    clear(`login-fail:id:${idHash}`);
    clear(`login-lock:id:${idHash}`);
  }
  return { status: 'success', message: '변경되었습니다. 로그인 페이지로 이동합니다.' };
}
