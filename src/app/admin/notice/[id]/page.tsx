import { redirect } from 'next/navigation';
import { ADMIN_NOTICE_PATH } from '@/lib/notice/rules';
import { adminGetNotice } from '@/lib/server/notice';
import { requireAdmin } from '@/lib/server/session';
import { AdminNoticeDetailPage } from '@/views/admin/notice/AdminNoticeDetailPage';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetNotice(Number(id)) : null;
  if (!item) redirect(ADMIN_NOTICE_PATH); // 없는(삭제된) 글이면 목록으로
  return <AdminNoticeDetailPage item={item} user={admin.login_id} />;
}
