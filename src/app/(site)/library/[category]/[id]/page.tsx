import { notFound } from 'next/navigation';
import { openPublicLibrary } from '@/lib/server/library';
import { LibraryDetailPage } from '@/views/library/LibraryDetailPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { isLibraryKey, libraryCategory, libraryPath } from '@/lib/library/rules';

// 열 때마다 조회수 +1 — 요청마다 렌더
export const dynamic = 'force-dynamic';

// 글 제목을 읽으면 조회수가 오르므로 메타데이터는 분류 이름만
export async function generateMetadata({ params }: { params: Promise<{ category: string; id: string }> }): Promise<Metadata> {
  const { category, id } = await params;
  const c = isLibraryKey(category) ? libraryCategory(category) : libraryCategory('spec');
  return pageMeta({ title: `${c.name} — 자료실`, path: `${libraryPath(c.key)}/${encodeURIComponent(id)}` });
}

export default async function Page({ params }: { params: Promise<{ category: string; id: string }> }) {
  const { category, id } = await params;
  // 없는 글·숨긴 글·분류가 다른 주소는 404
  const found = isLibraryKey(category) && /^\d{1,9}$/.test(id) ? openPublicLibrary(category, Number(id)) : null;
  if (!found) notFound();
  return <LibraryDetailPage item={found.item} newer={found.newer} older={found.older} />;
}
