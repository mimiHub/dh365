import type { Metadata } from 'next';
import { SiteShell } from '@/components/layout/SiteShell';
import { NotFoundPage } from '@/views/status/StatusPages';

export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다 | (주)대한방화' };

/** 없는 주소 — 머리·바닥이 있는 404 화면 */
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundPage />
    </SiteShell>
  );
}
