'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ADMIN_CASES_PATH } from '@/lib/cases/rules';
import { adminDeleteCase, adminReorderCases, adminSaveCase, adminSetCaseHidden, type CaseInput } from '@/lib/server/cases';
import { getAdmin } from '@/lib/server/session';

/**
 * 관리자 시공사례 처리 — Server Action은 주소만 알면 누구나 부를 수 있으므로 매번 로그인을 다시 확인한다.
 * (Next가 Origin을 확인해 다른 사이트에서 몰래 부르는 것은 막아 줌). 사진 파일은 /api/admin/cases/image로 먼저 올리고
 * 여기에는 사진 번호만 보내므로 Server Action 용량 제한(1MB)에 걸리지 않는다
 */

export type CaseActionResult = { ok: false; message: string } | { ok: true; id?: number } | undefined;

const validId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;
const isIdList = (v: unknown): v is number[] => Array.isArray(v) && v.length <= 1000 && v.every(validId);

/** 고객 화면(목록·메인)에 바로 반영 */
function refresh() {
  revalidatePath('/cases', 'layout');
  revalidatePath('/');
  revalidatePath(ADMIN_CASES_PATH, 'layout');
}

export async function saveCaseAction(input: CaseInput): Promise<CaseActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (
    !input ||
    (input.id !== undefined && !validId(input.id)) ||
    typeof input.category !== 'string' ||
    typeof input.title !== 'string' ||
    input.title.length > 1000 ||
    typeof input.hidden !== 'boolean' ||
    !isIdList(input.imageIds)
  ) {
    return { ok: false, message: '잘못된 요청입니다.' };
  }
  try {
    const res = adminSaveCase({ id: input.id, category: input.category, title: input.title, hidden: input.hidden, imageIds: input.imageIds });
    if (!res.ok) return res;
    refresh();
    return { ok: true, id: res.id };
  } catch (err) {
    console.error('[admin] case save failed', err);
    return { ok: false, message: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
}

export async function deleteCaseAction(id: number): Promise<CaseActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id)) return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminDeleteCase(id)) return { ok: false, message: '사례를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] case delete failed', err);
    return { ok: false, message: '삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  redirect(`${ADMIN_CASES_PATH}?deleted=${id}`);
}

/** 노출 토글 — 목록·편집 화면에서 바로 반영 */
export async function setCaseHiddenAction(id: number, hidden: boolean): Promise<CaseActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id) || typeof hidden !== 'boolean') return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminSetCaseHidden(id, hidden)) return { ok: false, message: '사례를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] case hidden failed', err);
    return { ok: false, message: '변경하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  return { ok: true };
}

/** 목록 순서 저장 — 화면에 보이던 사례 번호를 새 순서대로 */
export async function reorderCasesAction(ids: number[]): Promise<CaseActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!isIdList(ids) || !ids.length) return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminReorderCases(ids)) return { ok: false, message: '목록이 바뀌었습니다. 새로고침한 뒤 다시 시도해 주세요.' };
  } catch (err) {
    console.error('[admin] case reorder failed', err);
    return { ok: false, message: '순서를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  return { ok: true };
}
