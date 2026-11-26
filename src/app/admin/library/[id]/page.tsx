import { redirect } from 'next/navigation';
import { ADMIN_LIBRARY_PATH } from '@/lib/library/rules';
import { adminGetLibrary } from '@/lib/server/library';
import { requireAdmin } from '@/lib/server/session';
import { AdminLibraryDetailPage } from '@/views/admin/library/AdminLibraryDetailPage';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetLibrary(Number(id)) : null;
  if (!item) redirect(ADMIN_LIBRARY_PATH); // 없는(삭제된) 글이면 목록으로
  return <AdminLibraryDetailPage item={item} user={admin.login_id} />;
}
