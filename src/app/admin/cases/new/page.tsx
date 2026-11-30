import { requireAdmin } from '@/lib/server/session';
import { AdminCaseEditPage } from '@/views/admin/cases/AdminCaseEditPage';

export const dynamic = 'force-dynamic';

/** 시공사례 등록 — 목록의 [등록]에서 들어옴 (?cat=보던 탭이면 분류를 미리 골라 둠) */
export default async function Page({ searchParams }: { searchParams: Promise<{ cat?: string | string[] }> }) {
  const admin = await requireAdmin();
  const { cat } = await searchParams;
  return <AdminCaseEditPage category={typeof cat === 'string' ? cat : undefined} user={admin.login_id} />;
}
