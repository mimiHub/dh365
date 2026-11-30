import { listPublicCases } from '@/lib/server/cases';
import { CasesPage } from '@/views/CasesPage';

// DB의 시공사례(숨김 제외)와 검색어·페이지(?q= &page=)를 요청마다 읽어 렌더 — 관리자 수정이 바로 반영됨
export const dynamic = 'force-dynamic';

export default function Page() {
  return <CasesPage items={listPublicCases()} />;
}
