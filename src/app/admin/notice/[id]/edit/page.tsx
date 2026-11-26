import { redirect } from 'next/navigation';
import { ADMIN_NOTICE_PATH } from '@/lib/notice/rules';
import { adminGetNotice } from '@/lib/server/notice';
import { requireAdmin } from '@/lib/server/session';
import { AdminNoticeEditPage } from '@/views/admin/notice/AdminNoticeEditPage';

export const dynamic = 'force-dynamic';

/** 공지 수정 — 상세의 [수정]에서 들어옴 (기존 내용을 불러옴) */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetNotice(Number(id)) : null;
  if (!item) redirect(ADMIN_NOTICE_PATH);
  return <AdminNoticeEditPage item={item} user={admin.login_id} />;
}
