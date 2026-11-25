import type { Metadata } from 'next';
import { MaintenancePage } from '@/views/status/StatusPages';

export const metadata: Metadata = { title: '서비스 점검중입니다 | (주)대한방화', robots: { index: false } };

export default function Page() {
  return <MaintenancePage />;
}
