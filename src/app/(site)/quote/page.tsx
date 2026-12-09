import { QuoteListPage } from '@/views/quote/QuoteListPage';
import { BOARDS } from '@/views/quote/boards';
import { listInquiries } from '@/lib/server/inquiryRead';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// DB 글 목록 + 검색어·페이지(?q= &page=) — 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMeta({ title: '견적문의', description: '방화셔터·내풍압셔터·방범셔터·스피드도어 견적문의 — (주)대한방화가 현장에 맞춰 상담해 드립니다.', path: '/quote' });

export default function Page() {
  return <QuoteListPage board={BOARDS.quote} items={listInquiries('quote')} />;
}
