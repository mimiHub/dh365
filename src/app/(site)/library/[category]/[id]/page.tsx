import { notFound } from 'next/navigation';
import { isLibraryKey } from '@/lib/library/rules';
import { openPublicLibrary } from '@/lib/server/library';
import { LibraryDetailPage } from '@/views/library/LibraryDetailPage';

// 열 때마다 조회수 +1 — 요청마다 렌더
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ category: string; id: string }> }) {
  const { category, id } = await params;
  // 없는 글·숨긴 글·분류가 다른 주소는 404
  const found = isLibraryKey(category) && /^\d{1,9}$/.test(id) ? openPublicLibrary(category, Number(id)) : null;
  if (!found) notFound();
  return <LibraryDetailPage item={found.item} newer={found.newer} older={found.older} />;
}
