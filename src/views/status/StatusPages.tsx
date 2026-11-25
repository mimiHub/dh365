'use client';

import { StatusPage } from '@/components/page';
import { MAINTENANCE_PERIOD } from '@/data/status';

// 상태 페이지 화면 — app/not-found.tsx · app/(site)/error.tsx · app/(site)/maintenance/page.tsx가 불러씀

export function NotFoundPage() {
  return <StatusPage status="notFound" />;
}

export function ErrorPage({ onRetry }: { onRetry: () => void }) {
  return <StatusPage status="error" onRetry={onRetry} />;
}

export function MaintenancePage() {
  return (
    <StatusPage
      status="maintenance"
      detail={MAINTENANCE_PERIOD ? <><strong>점검 일시</strong>{MAINTENANCE_PERIOD}</> : undefined}
    />
  );
}
