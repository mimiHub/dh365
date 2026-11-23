'use client';

import { useActionState, useState, useTransition } from 'react';
import { Link } from '@/lib/router';
import { Alert, Field, TextInput } from '@/components/admin';
import { findId, login, type ActionState } from './actions';
import { AuthCard } from './AuthCard';
import s from './AdminAuth.module.css';

const IDLE: ActionState = { status: 'idle' };

export function AdminLoginPage() {
  const [state, submit, pending] = useActionState(login, IDLE);
  const [found, setFound] = useState<ActionState>(IDLE);
  const [finding, startFind] = useTransition();

  // 아이디 찾기 결과가 로그인 오류보다 나중에 생기면 그쪽을 보여 줌
  const notice = found.status !== 'idle' ? found : state;

  return (
    <AuthCard title="관리자 로그인">
      {notice.status !== 'idle' && notice.message && (
        <div className={s.notice}>
          <Alert tone={notice.status === 'success' ? 'success' : 'danger'}>{notice.message}</Alert>
        </div>
      )}
      <form action={submit} className={s.form} onSubmit={() => setFound(IDLE)}>
        <Field label="아이디" required>
          <TextInput name="id" autoComplete="username" defaultValue={state.id} key={state.id} autoFocus />
        </Field>
        <Field label="비밀번호" required>
          <TextInput name="password" type="password" autoComplete="current-password" />
        </Field>
        <button type="submit" className={`dh-btn dh-btn-solid ${s.submit}`} disabled={pending}>
          {pending ? '로그인 중…' : '로그인'}
        </button>
      </form>
      <div className={s.links}>
        <button
          type="button"
          className={s.linkBtn}
          disabled={finding}
          onClick={() => startFind(async () => setFound(await findId()))}
        >
          아이디 찾기
        </button>
        <Link to="/admin/password/forgot" className={s.linkBtn}>
          비밀번호 찾기
        </Link>
      </div>
    </AuthCard>
  );
}
