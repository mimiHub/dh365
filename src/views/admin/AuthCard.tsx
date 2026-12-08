import type { ReactNode } from 'react';
import { Link } from '@/lib/router';
import s from './AdminAuth.module.css';

/** 로그인·비밀번호 찾기·재설정 화면 공통 틀 */
export function AuthCard({ title, desc, children }: { title: string; desc?: ReactNode; children: ReactNode }) {
  return (
    <main className={s.page}>
      <div className={s.wrap}>
        <section className={s.card} aria-labelledby="admin-auth-title">
          <div className={s.brand}>
            <img src="/images/logo.png" alt="대한방화" className={s.logo} />
            <span className={s.brandTag}>ADMIN</span>
          </div>
          <h1 id="admin-auth-title" className={s.title}>
            {title}
          </h1>
          {desc && <p className={s.desc}>{desc}</p>}
          {children}
        </section>
        <Link to="/" className={s.back}>
          ← 대한방화 홈페이지로
        </Link>
      </div>
    </main>
  );
}
