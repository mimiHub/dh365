import { notFound } from 'next/navigation';
import { openPublicNotice } from '@/lib/server/notice';
import { NoticeDetailPage } from '@/views/notice/NoticeDetailPage';

// 열 때마다 조회수 +1 — 요청마다 렌더
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 없는 글·숨긴 글은 404
  const found = /^\d{1,9}$/.test(id) ? openPublicNotice(Number(id)) : null;
  if (!found) notFound();
  return <NoticeDetailPage item={found.item} newer={found.newer} older={found.older} />;
}
