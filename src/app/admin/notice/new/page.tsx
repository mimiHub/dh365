import { requireAdmin } from '@/lib/server/session';
import { AdminNoticeEditPage } from '@/views/admin/notice/AdminNoticeEditPage';

export const dynamic = 'force-dynamic';

/** 공지 등록 — 목록의 [등록]에서 들어옴 (빈 편집 화면) */
export default async function Page() {
  const admin = await requireAdmin();
  return <AdminNoticeEditPage user={admin.login_id} />;
}
