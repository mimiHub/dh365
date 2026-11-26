import { requireAdmin } from '@/lib/server/session';
import { AdminFaqEditPage } from '@/views/admin/faq/AdminFaqEditPage';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const admin = await requireAdmin();
  return <AdminFaqEditPage item={null} user={admin.login_id} />;
}
