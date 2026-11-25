import { redirect } from 'next/navigation';
import { QuoteDetailPage } from '@/views/quote/QuoteDetailPage';
import { BOARDS } from '@/views/quote/boards';
import { getInquirySummary } from '@/lib/server/inquiryRead';

// 글 요약(제목·가린 글쓴이·상태)만 서버에서 읽어 넘김 — 글 내용은 비밀번호 확인 후 Server Action으로
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? getInquirySummary('design', Number(id)) : null;
  if (!item) redirect(BOARDS.design.path); // 없는 글이면 목록으로
  return <QuoteDetailPage board={BOARDS.design} item={item} />;
}
