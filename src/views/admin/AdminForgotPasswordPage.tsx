'use client';

import { useActionState } from 'react';
import { Link } from '@/lib/router';
import { Alert, Field, TextInput } from '@/components/admin';
import { requestPasswordReset, type ActionState } from './actions';
import { AuthCard } from './AuthCard';
import s from './AdminAuth.module.css';

const IDLE: ActionState = { status: 'idle' };

export function AdminForgotPasswordPage() {
  const [state, submit, pending] = useActionState(requestPasswordReset, IDLE);

  return (
    <AuthCard title="비밀번호 찾기" desc="아이디를 입력하면 등록된 이메일로 비밀번호 재설정 링크를 보내 드립니다.">
      {state.status !== 'idle' && state.message && (
        <div className={s.notice}>
          <Alert tone={state.status === 'success' ? 'success' : 'danger'}>{state.message}</Alert>
        </div>
      )}
      <form action={submit} className={s.form}>
        <Field label="아이디" required>
          <TextInput name="id" autoComplete="username" defaultValue={state.id} key={state.id} autoFocus />
        </Field>
        <button type="submit" className={`dh-btn dh-btn-solid ${s.submit}`} disabled={pending}>
          {pending ? '보내는 중…' : '재설정 링크 보내기'}
        </button>
      </form>
      <div className={s.links}>
        <Link to="/admin/login" className={s.linkBtn}>
          로그인으로 돌아가기
        </Link>
      </div>
    </AuthCard>
  );
}
