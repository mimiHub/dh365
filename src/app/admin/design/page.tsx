import { adminListInquiries } from '@/lib/server/inquiryAdmin';
import { requireAdmin } from '@/lib/server/session';
import { AdminInquiryListPage } from '@/views/admin/inquiry/AdminInquiryListPage';
import { ADMIN_BOARDS } from '@/views/admin/inquiry/boards';

// 로그인 쿠키·DB를 읽으므로 요청마다 렌더
export const dynamic = 'force-dynamic';

export default async function Page() {
  const admin = await requireAdmin(); // 로그인 안 했으면 /admin/login 으로
  return <AdminInquiryListPage board={ADMIN_BOARDS.design} rows={adminListInquiries('design')} user={admin.login_id} />;
}
