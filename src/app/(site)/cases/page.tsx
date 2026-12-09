import { listPublicCases } from '@/lib/server/cases';
import { CasesPage } from '@/views/CasesPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// DB의 시공사례(숨김 제외)와 검색어·페이지(?q= &page=)를 요청마다 읽어 렌더 — 관리자 수정이 바로 반영됨
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMeta({ title: '시공사례', description: '(주)대한방화의 방화셔터·내풍압셔터·방범셔터 시공사례 — 학교·공장·물류센터·주차장 현장.', path: '/cases' });

export default function Page() {
  return <CasesPage items={listPublicCases()} />;
}
