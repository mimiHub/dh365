import { notFound } from 'next/navigation';
import { openPublicNotice } from '@/lib/server/notice';
import { NoticeDetailPage } from '@/views/notice/NoticeDetailPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// 열 때마다 조회수 +1 — 요청마다 렌더
export const dynamic = 'force-dynamic';

// 글 제목을 읽으면 조회수가 오르므로(openPublicNotice) 메타데이터는 공통 제목만 — canonical은 글 주소
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({ title: '공지사항', description: '(주)대한방화 공지사항.', path: `/notice/${encodeURIComponent(id)}` });
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 없는 글·숨긴 글은 404
  const found = /^\d{1,9}$/.test(id) ? openPublicNotice(Number(id)) : null;
  if (!found) notFound();
  return <NoticeDetailPage item={found.item} newer={found.newer} older={found.older} />;
}
