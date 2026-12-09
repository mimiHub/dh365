'use server';

import { headers } from 'next/headers';
import { BOARD_KEYS, LIMITS, type BoardKey } from '@/lib/inquiry/rules';
import { openInquiry, type OpenResult } from '@/lib/server/inquiryRead';
import { ipKey } from '@/lib/server/request';

/**
 * 비밀글 열기 — 비밀번호를 서버에서 확인하고, 맞을 때만 글 내용을 돌려줌.
 * Server Action은 Next가 Origin을 확인하므로(CSRF 방지) 따로 검사하지 않음.
 * 입력은 화면에서 온 값이라도 다시 확인 (게시판·번호·비밀번호 길이)
 */
export async function openInquiryAction(board: BoardKey, id: number, password: unknown): Promise<OpenResult> {
  if (!BOARD_KEYS.includes(board) || !Number.isSafeInteger(id) || typeof password !== 'string') {
    return { ok: false, message: '잘못된 요청입니다.' };
  }
  if (!password) return { ok: false, message: '비밀번호를 입력해 주세요.' };
  if (password.length > LIMITS.passwordMax) return { ok: false, message: '비밀번호가 일치하지 않습니다. 다시 입력해 주세요.' };
  try {
    return await openInquiry(board, id, password, ipKey(await headers()));
  } catch (err) {
    console.error('[inquiry] open failed', err);
    return { ok: false, message: '일시적인 오류로 글을 열지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  }
}
