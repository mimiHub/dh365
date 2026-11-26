import { redirect } from 'next/navigation';
import { adminGetFaq } from '@/lib/server/faq';
import { requireAdmin } from '@/lib/server/session';
import { AdminFaqEditPage } from '@/views/admin/faq/AdminFaqEditPage';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetFaq(Number(id)) : null;
  if (!item) redirect('/admin/faq');
  return <AdminFaqEditPage item={item} user={admin.login_id} />;
}
