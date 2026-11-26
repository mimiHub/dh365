import { isLibraryKey } from '@/lib/library/rules';
import { requireAdmin } from '@/lib/server/session';
import { AdminLibraryEditPage } from '@/views/admin/library/AdminLibraryEditPage';

export const dynamic = 'force-dynamic';

/** 자료 등록 — 목록의 [등록]에서 들어옴 (?cat=보던 탭, 빈 편집 화면) */
export default async function Page({ searchParams }: { searchParams: Promise<{ cat?: string | string[] }> }) {
  const admin = await requireAdmin();
  const { cat } = await searchParams;
  return <AdminLibraryEditPage category={isLibraryKey(cat) ? cat : 'spec'} user={admin.login_id} />;
}
