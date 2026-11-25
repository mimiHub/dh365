import { QuoteListPage } from '@/views/quote/QuoteListPage';
import { BOARDS } from '@/views/quote/boards';
import { listInquiries } from '@/lib/server/inquiryRead';

// DB 글 목록 + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export default function Page() {
  return <QuoteListPage board={BOARDS.design} items={listInquiries('design')} />;
}
