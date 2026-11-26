'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ADMIN_NOTICE_PATH } from '@/lib/notice/rules';
import { adminDeleteNotice, adminSetNoticeFlag } from '@/lib/server/notice';
import { getAdmin } from '@/lib/server/session';

/**
 * 관리자 공지 처리 — Server Action은 주소만 알면 누구나 부를 수 있으므로 매번 로그인을 다시 확인한다.
 * (Next가 Origin을 확인해 다른 사이트에서 몰래 부르는 것은 막아 줌)
 */

export type NoticeActionResult = { ok: false; message: string } | { ok: true } | undefined;

const validId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

export async function deleteNoticeAction(id: number): Promise<NoticeActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id)) return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminDeleteNotice(id)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] notice delete failed', err);
    return { ok: false, message: '삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  redirect(`${ADMIN_NOTICE_PATH}?deleted=${id}`);
}

/** 숨김·공지 토글 — 상세 화면에서 바로 반영 */
export async function setNoticeFlagAction(id: number, flag: 'hidden' | 'pinned', on: boolean): Promise<NoticeActionResult> {
  if (!(await getAdmin())) redirect('/admin/login');
  if (!validId(id) || (flag !== 'hidden' && flag !== 'pinned') || typeof on !== 'boolean') return { ok: false, message: '잘못된 요청입니다.' };
  try {
    if (!adminSetNoticeFlag(id, flag, on)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.' };
  } catch (err) {
    console.error('[admin] notice flag failed', err);
    return { ok: false, message: '변경하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
  revalidatePath(`${ADMIN_NOTICE_PATH}/${id}`);
  return { ok: true };
}
