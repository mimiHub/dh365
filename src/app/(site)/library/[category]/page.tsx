import { redirect } from 'next/navigation';
import { isLibraryKey, libraryCategory, libraryPath } from '@/lib/library/rules';
import { countPublicLibrary, listPublicLibrary } from '@/lib/server/library';
import { LibraryPage } from '@/views/library/LibraryPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// DB 자료 목록(숨김 제외) + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const c = isLibraryKey(category) ? libraryCategory(category) : libraryCategory('spec');
  return pageMeta({ title: `${c.name} — 자료실`, description: `(주)대한방화 자료실 ${c.name}. ${c.desc}`, path: libraryPath(c.key) });
}

export default async function Page({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isLibraryKey(category)) redirect(libraryPath('spec'));
  return <LibraryPage category={category} items={listPublicLibrary(category)} counts={countPublicLibrary()} />;
}
