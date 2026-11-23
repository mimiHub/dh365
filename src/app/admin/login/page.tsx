import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/server/session';
import { AdminLoginPage } from '@/views/admin/AdminLoginPage';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (await getAdmin()) redirect('/admin'); // 이미 로그인 상태
  return <AdminLoginPage />;
}
