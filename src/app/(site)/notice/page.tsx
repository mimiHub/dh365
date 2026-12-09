import { listPublicNotices } from '@/lib/server/notice';
import { NoticePage } from '@/views/notice/NoticePage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// DB 공지 목록(숨김 제외) + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMeta({ title: '공지사항', description: '(주)대한방화 소식과 공지사항.', path: '/notice' });

export default function Page() {
  return <NoticePage items={listPublicNotices()} />;
}
