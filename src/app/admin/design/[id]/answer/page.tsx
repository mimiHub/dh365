import { redirect } from 'next/navigation';
import { adminGetInquiry } from '@/lib/server/inquiryAdmin';
import { requireAdmin } from '@/lib/server/session';
import { AdminAnswerPage } from '@/views/admin/inquiry/AdminAnswerPage';
import { ADMIN_BOARDS } from '@/views/admin/inquiry/boards';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  // 답변 화면으로 바로 들어와도 담당자가 글을 본 것이므로 '접수' → '확인중'
  const item = /^\d{1,9}$/.test(id) ? adminGetInquiry('design', Number(id), { markChecking: true }) : null;
  if (!item) redirect(ADMIN_BOARDS.design.path);
  return <AdminAnswerPage board={ADMIN_BOARDS.design} item={item} user={admin.login_id} />;
}
