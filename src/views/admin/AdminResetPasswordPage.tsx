'use client';

import { useActionState, useEffect, useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import { Alert, Field, TextInput } from '@/components/admin';
import { resetPassword, type ActionState } from './actions';
import { AuthCard } from './AuthCard';
import { MIN_PASSWORD } from './constants';
import s from './AdminAuth.module.css';

const IDLE: ActionState = { status: 'idle' };
const REDIRECT_MS = 2000;

/** token: 메일 링크의 ?token= / valid: 서버에서 미리 확인한 사용 가능 여부 */
export function AdminResetPasswordPage({ token, valid }: { token: string; valid: boolean }) {
  const [state, submit, pending] = useActionState(resetPassword, IDLE);
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const navigate = useNavigate();
  const done = state.status === 'success';

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => navigate('/admin/login', { replace: true }), REDIRECT_MS);
    return () => clearTimeout(t);
  }, [done, navigate]);

  if (!valid) {
    return (
      <AuthCard title="비밀번호 재설정">
        <div className={s.notice}>
          <Alert tone="danger">링크가 만료되었거나 이미 사용되었습니다. 비밀번호 찾기를 다시 진행해 주세요.</Alert>
        </div>
        <div className={s.links}>
          <Link to="/admin/password/forgot" className={s.linkBtn}>
            비밀번호 찾기
          </Link>
          <Link to="/admin/login" className={s.linkBtn}>
            로그인
          </Link>
        </div>
      </AuthCard>
    );
  }

  const tooShort = touched && pw.length > 0 && pw.length < MIN_PASSWORD;
  const mismatch = touched && confirm.length > 0 && pw !== confirm;
  const canSubmit = pw.length >= MIN_PASSWORD && pw === confirm && !pending && !done;

  return (
    <AuthCard title="비밀번호 재설정" desc="새로 사용할 비밀번호를 입력해 주세요.">
      {state.status !== 'idle' && state.message && (
        <div className={s.notice}>
          <Alert tone={done ? 'success' : 'danger'}>{state.message}</Alert>
        </div>
      )}
      <form
        action={submit}
        className={s.form}
        onSubmit={(e) => {
          setTouched(true);
          if (!canSubmit) e.preventDefault(); // 두 값이 같을 때만 변경 요청
        }}
      >
        <input type="hidden" name="token" value={token} />
        <Field label="신규 비밀번호" required help={`${MIN_PASSWORD}자 이상`} error={tooShort ? `${MIN_PASSWORD}자 이상 입력해 주세요.` : undefined}>
          <TextInput
            name="password"
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onBlur={() => setTouched(true)}
            disabled={done}
            autoFocus
          />
        </Field>
        <Field label="비밀번호 확인" required error={mismatch ? '비밀번호가 일치하지 않습니다.' : undefined}>
          <TextInput
            name="passwordConfirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onBlur={() => setTouched(true)}
            disabled={done}
          />
        </Field>
        <button type="submit" className={`dh-btn dh-btn-solid ${s.submit}`} disabled={!canSubmit}>
          {pending ? '변경 중…' : '비밀번호 변경'}
        </button>
      </form>
    </AuthCard>
  );
}
