import type { Metadata } from 'next';
import type { ReactNode } from 'react';

/** 관리자 사이트 — 사용자 사이트 틀(SiteShell) 바깥, 검색엔진 수집 막음 */
export const metadata: Metadata = {
  title: '관리자 — 대한방화',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
