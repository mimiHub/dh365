import { listPublicCases } from '@/lib/server/cases';
import { CasesPage } from '@/views/CasesPage';
import type { Metadata } from 'next';
import { caseCategoryName, isCaseKey } from '@/lib/cases/rules';
import { pageMeta } from '@/lib/seo';

// DB의 시공사례(숨김 제외)와 검색어·페이지(?q= &page=)를 요청마다 읽어 렌더 — 관리자 수정이 바로 반영됨
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  if (!isCaseKey(category)) return pageMeta({ title: '시공사례', path: '/cases' });
  const name = caseCategoryName(category);
  return pageMeta({ title: `${name} 시공사례`, description: `(주)대한방화 ${name} 시공사례 — 현장 사진과 설치 내용.`, path: `/cases/${category}` });
}

export default function Page() {
  return <CasesPage items={listPublicCases()} />;
}
