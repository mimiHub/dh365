import { redirect } from 'next/navigation';
import { adminGetInquiry } from '@/lib/server/inquiryAdmin';
import { requireAdmin } from '@/lib/server/session';
import { AdminInquiryDetailPage } from '@/views/admin/inquiry/AdminInquiryDetailPage';
import { ADMIN_BOARDS } from '@/views/admin/inquiry/boards';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  // 담당자가 처음 열면 '접수' → '확인중'
  const item = /^\d{1,9}$/.test(id) ? adminGetInquiry('design', Number(id), { markChecking: true }) : null;
  if (!item) redirect(ADMIN_BOARDS.design.path); // 없는(삭제된) 글이면 목록으로
  return <AdminInquiryDetailPage board={ADMIN_BOARDS.design} item={item} user={admin.login_id} />;
}
