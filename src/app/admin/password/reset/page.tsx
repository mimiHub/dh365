import { isResetTokenValid } from '@/lib/server/passwordReset';
import { AdminResetPasswordPage } from '@/views/admin/AdminResetPasswordPage';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const value = typeof token === 'string' ? token : '';
  return <AdminResetPasswordPage token={value} valid={isResetTokenValid(value)} />;
}
