import { usesInitialPassword } from '@/lib/server/db';
import { adminCountInquiries, adminDashboardStats } from '@/lib/server/inquiryAdmin';
import { requireAdmin } from '@/lib/server/session';
import { AdminDashboardPage } from '@/views/admin/AdminDashboardPage';

// 로그인 쿠키를 읽으므로 요청마다 렌더
export const dynamic = 'force-dynamic';

export default async function Page() {
  const admin = await requireAdmin(); // 로그인 안 했으면 /admin/login 으로
  return <AdminDashboardPage user={admin.login_id} counts={adminCountInquiries()} stats={adminDashboardStats()} initialPassword={usesInitialPassword(admin.id)} />;
}
