import { listPublicNotices } from '@/lib/server/notice';
import { NoticePage } from '@/views/notice/NoticePage';

// DB 공지 목록(숨김 제외) + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export default function Page() {
  return <NoticePage items={listPublicNotices()} />;
}
