'use client';

import { StatusPage } from '@/components/page';
import { MAINTENANCE_PERIOD } from '@/data/status';
import { useForceSolidHeader } from '@/components/layout/Header';

// 상태 페이지 화면 — app/not-found.tsx · app/(site)/error.tsx · app/(site)/maintenance/page.tsx가 불러씀

// 상태 화면엔 히어로가 없으므로 메인('/')에서 떠도 헤더는 흰 배경으로 (useForceSolidHeader)

export function NotFoundPage() {
  useForceSolidHeader();
  return <StatusPage status="notFound" />;
}

export function ErrorPage({ onRetry }: { onRetry: () => void }) {
  useForceSolidHeader();
  return <StatusPage status="error" onRetry={onRetry} />;
}

export function MaintenancePage() {
  useForceSolidHeader();
  return (
    <StatusPage
      status="maintenance"
      detail={MAINTENANCE_PERIOD ? <><strong>점검 일시</strong>{MAINTENANCE_PERIOD}</> : undefined}
    />
  );
}
