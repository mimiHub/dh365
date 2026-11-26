import { redirect } from 'next/navigation';
import { ADMIN_LIBRARY_PATH } from '@/lib/library/rules';
import { adminGetLibrary } from '@/lib/server/library';
import { requireAdmin } from '@/lib/server/session';
import { AdminLibraryEditPage } from '@/views/admin/library/AdminLibraryEditPage';

export const dynamic = 'force-dynamic';

/** 자료 수정 — 상세의 [수정]에서 들어옴 (기존 내용을 불러옴) */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetLibrary(Number(id)) : null;
  if (!item) redirect(ADMIN_LIBRARY_PATH);
  return <AdminLibraryEditPage item={item} category={item.category} user={admin.login_id} />;
}
