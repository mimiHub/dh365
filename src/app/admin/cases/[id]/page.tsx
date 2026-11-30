import { redirect } from 'next/navigation';
import { ADMIN_CASES_PATH } from '@/lib/cases/rules';
import { adminGetCase } from '@/lib/server/cases';
import { requireAdmin } from '@/lib/server/session';
import { AdminCaseEditPage } from '@/views/admin/cases/AdminCaseEditPage';

export const dynamic = 'force-dynamic';

/** 시공사례 수정 — 목록에서 줄을 누르면 들어옴 (기존 내용·사진을 불러옴) */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const item = /^\d{1,9}$/.test(id) ? adminGetCase(Number(id)) : null;
  if (!item) redirect(ADMIN_CASES_PATH);
  return <AdminCaseEditPage item={item} user={admin.login_id} />;
}
