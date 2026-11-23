'use client';

import { useTransition } from 'react';
import { AdminShell, PageHeader, Panel } from '@/components/admin';
import { logout } from './actions';
import { ADMIN_MENU } from './adminMenu';

export function AdminDashboardPage({ user }: { user: string }) {
  const [, start] = useTransition();
  return (
    <AdminShell menu={ADMIN_MENU} current="dashboard" user={user} onLogout={() => start(() => logout())}>
      <PageHeader title="대시보드" />
      <Panel>
        <p style={{ margin: 0, color: 'var(--ink-muted)' }}>준비 중입니다.</p>
      </Panel>
    </AdminShell>
  );
}
