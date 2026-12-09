import { redirect } from 'next/navigation';
import { QuoteDetailPage } from '@/views/quote/QuoteDetailPage';
import { BOARDS } from '@/views/quote/boards';
import { getInquirySummary } from '@/lib/server/inquiryRead';
import type { Metadata } from 'next';

// 글 요약(제목·가린 글쓴이·상태)만 서버에서 읽어 넘김 — 글 내용은 비밀번호 확인 후 Server Action으로
export const dynamic = 'force-dynamic';

// 비밀글 — 검색 제외
export const metadata: Metadata = { title: '견적문의', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? getInquirySummary('quote', Number(id)) : null;
  if (!item) redirect(BOARDS.quote.path); // 없는 글이면 목록으로
  return <QuoteDetailPage board={BOARDS.quote} item={item} />;
}
