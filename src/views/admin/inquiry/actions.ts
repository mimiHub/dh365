'use server';

import { redirect } from 'next/navigation';
import { BOARD_KEYS, type BoardKey } from '@/lib/inquiry/rules';
import { adminDeleteInquiry, adminSaveAnswer } from '@/lib/server/inquiryAdmin';
import { getAdmin } from '@/lib/server/session';
import { ADMIN_BOARDS } from './boards';

/**
 * 관리자 문의 처리 — Server Action은 주소만 알면 누구나 부를 수 있으므로 매번 로그인을 다시 확인한다.
 * (Next가 Origin을 확인해 다른 사이트에서 몰래 부르는 것은 막아 줌)
 */

export type ActionResult = { ok: false; message: string } | undefined;

const valid = (board: unknown, id: unknown): board is BoardKey => BOARD_KEYS.includes(board as BoardKey) && Number.isSafeInteger(id) && (id as number) > 0;

export async function deleteInquiryAction(board: BoardKey, id: number): Promise<ActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!valid(board, id)) return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminDeleteInquiry(board, id)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] inquiry delete failed', err);
    return { ok: false, message: '삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  redirect(`${ADMIN_BOARDS[board].path}?deleted=${id}`);
}

export async function saveAnswerAction(board: BoardKey, id: number, html: unknown): Promise<ActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!valid(board, id) || typeof html !== 'string') return { ok: false, message: '잘못된 요청입니다.' };
  let result;
  try {
    result = adminSaveAnswer(board, id, html);
  } catch (err) {
    console.error('[admin] answer save failed', err);
    return { ok: false, message: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  if (!result.ok) return result;
  redirect(`${ADMIN_BOARDS[board].path}/${id}?saved=1`);
}
