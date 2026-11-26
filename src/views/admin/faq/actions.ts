'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { FAQ_MAX_ANSWER, FAQ_MAX_QUESTION, validateFaq, type FaqCategory, type FaqErrors } from '@/data/faq';
import { sanitizeText } from '@/lib/inquiry/rules';
import { adminCreateFaq, adminDeleteFaq, adminSetFaqHidden, adminUpdateFaq } from '@/lib/server/faq';
import { getAdmin } from '@/lib/server/session';

/**
 * FAQ 관리 — Server Action은 주소만 알면 누구나 부를 수 있으므로 매번 로그인을 다시 확인한다.
 * 화면이 보낸 값은 믿지 않고 여기서 다시 정리(sanitizeText)·검사(validateFaq)한다.
 */

export type FaqActionResult = { ok: false; message: string; errors?: FaqErrors } | undefined;

const LIST = '/admin/faq';
const validId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function refresh() {
  revalidatePath('/faq');
  revalidatePath(LIST);
}

/** 등록(id = null)·수정 — 성공하면 목록으로 */
export async function saveFaqAction(id: number | null, input: { category: unknown; question: unknown; answer: unknown }): Promise<FaqActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (id !== null && !validId(id)) return { ok: false, message: '잘못된 요청입니다.' };

  // 길이 검사는 정리 전 원문 기준 — 너무 긴 값은 잘라서 저장하지 않고 되돌려 보냄
  const rawQ = str(input.question);
  const rawA = str(input.answer);
  const question = sanitizeText(rawQ);
  const answer = sanitizeText(rawA, { multiline: true });
  const errors = validateFaq({ category: input.category, question: rawQ.length > FAQ_MAX_QUESTION ? rawQ : question, answer: rawA.length > FAQ_MAX_ANSWER ? rawA : answer });
  if (Object.keys(errors).length) return { ok: false, message: '입력 내용을 확인해 주세요.', errors };

  const value = { category: input.category as FaqCategory, question, answer };
  let savedId = id;
  try {
    if (id === null) savedId = adminCreateFaq(value);
    else if (!adminUpdateFaq(id, value)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] faq save failed', err);
    return { ok: false, message: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  redirect(`${LIST}?saved=${savedId}`);
}

export async function deleteFaqAction(id: number): Promise<FaqActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id)) return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminDeleteFaq(id)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] faq delete failed', err);
    return { ok: false, message: '삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  redirect(`${LIST}?deleted=1`);
}

/** 숨김 토글 — 목록에서 바로 저장 (redirect 없이 결과만) */
export async function setFaqHiddenAction(id: number, hidden: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id) || typeof hidden !== 'boolean') return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminSetFaqHidden(id, hidden)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] faq hide failed', err);
    return { ok: false, message: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  refresh();
  return { ok: true };
}
