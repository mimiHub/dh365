import { redirect } from 'next/navigation';
import { QuoteDetailPage } from '@/views/quote/QuoteDetailPage';
import { BOARDS } from '@/views/quote/boards';
import { getInquirySummary, readInquiryAsAdmin } from '@/lib/server/inquiryRead';
import { getAdmin } from '@/lib/server/session';
import type { Metadata } from 'next';

// 글 요약(제목·가린 글쓴이·상태)만 서버에서 읽어 넘김 — 글 내용은 비밀번호 확인 후 Server Action으로
// 관리자로 로그인했으면 비밀번호 없이 글 내용까지 넘김 (로그인 확인은 요청마다 서버에서)
export const dynamic = 'force-dynamic';

// 비밀글 — 검색 제외
export const metadata: Metadata = { title: '설계문의', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? getInquirySummary('design', Number(id)) : null;
  if (!item) redirect(BOARDS.design.path); // 없는 글이면 목록으로
  const admin = await getAdmin();
  const detail = admin ? readInquiryAsAdmin('design', item.id) : null;
  return <QuoteDetailPage board={BOARDS.design} item={item} adminDetail={detail ?? undefined} />;
}
