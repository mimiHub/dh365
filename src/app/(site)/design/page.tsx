import { QuoteListPage } from '@/views/quote/QuoteListPage';
import { BOARDS } from '@/views/quote/boards';
import { listInquiries } from '@/lib/server/inquiryRead';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// DB 글 목록 + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMeta({ title: '설계문의', description: '방화셔터 설계·도면 검토 문의 — (주)대한방화.', path: '/design' });

export default function Page() {
  return <QuoteListPage board={BOARDS.design} items={listInquiries('design')} />;
}
