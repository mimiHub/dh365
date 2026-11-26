import { adminListFaqs } from '@/lib/server/faq';
import { requireAdmin } from '@/lib/server/session';
import { AdminFaqListPage } from '@/views/admin/faq/AdminFaqListPage';

// 로그인 쿠키·DB를 읽으므로 요청마다 렌더
export const dynamic = 'force-dynamic';

export default async function Page() {
  const admin = await requireAdmin(); // 로그인 안 했으면 /admin/login 으로
  return <AdminFaqListPage rows={adminListFaqs()} user={admin.login_id} />;
}
