import { redirect } from 'next/navigation';
import { isLibraryKey, libraryPath } from '@/lib/library/rules';
import { countPublicLibrary, listPublicLibrary } from '@/lib/server/library';
import { LibraryPage } from '@/views/library/LibraryPage';

// DB 자료 목록(숨김 제외) + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isLibraryKey(category)) redirect(libraryPath('spec'));
  return <LibraryPage category={category} items={listPublicLibrary(category)} counts={countPublicLibrary()} />;
}
