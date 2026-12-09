import { NextResponse } from 'next/server';
import { LIBRARY_MAX_IMAGE_MB, libraryImagePath, type LibraryImageResult } from '@/lib/library/rules';
import { adminAddLibraryImage, inspectLibraryImage } from '@/lib/server/library';
import { isSameOrigin } from '@/lib/server/request';
import { UPLOAD_BUSY_MESSAGE, reserveUpload } from '@/lib/server/uploadGate';
import { getAdmin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const json = (body: LibraryImageResult, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message: string, status = 400) => json({ ok: false, message }, status);

/**
 * 보도자료 본문 이미지 올리기 — POST /api/admin/library/image (multipart/form-data, 칸: image, 관리자만)
 * 편집기에서 이미지를 고르면 바로 올리고 돌려받은 주소(/library/images/번호)를 본문에 넣는다.
 * 글을 저장할 때 본문에 남아 있는 이미지만 글에 연결된다
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return fail('잘못된 요청입니다.', 403);
  if (!(await getAdmin())) return fail('로그인이 필요합니다. 다시 로그인해 주세요.', 401);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) return fail('잘못된 요청입니다.', 415);
  const length = Number(req.headers.get('content-length'));
  if (!length) return fail('잘못된 요청입니다.', 411);
  if (length > (LIBRARY_MAX_IMAGE_MB + 1) * 1024 * 1024) return fail(`${LIBRARY_MAX_IMAGE_MB}MB 이하의 이미지만 넣을 수 있습니다.`, 413);

  // 큰 요청이 한꺼번에 몰려 메모리가 부족해지지 않게 — 본문을 읽기 전에 자리를 잡고, 끝나면 반드시 돌려줌
  const release = reserveUpload(length);
  if (!release) return fail(UPLOAD_BUSY_MESSAGE, 503);
  try {
    let entry: FormDataEntryValue | null;
    try {
      entry = (await req.formData()).get('image');
    } catch {
      return fail('잘못된 요청입니다.');
    }
    if (!entry || typeof entry === 'string') return fail('이미지를 선택해 주세요.');

    const bytes = Buffer.from(await entry.arrayBuffer());
    const error = inspectLibraryImage(entry.name, bytes);
    if (error) return fail(error);

    try {
      const id = adminAddLibraryImage(entry.name, bytes);
      return json({ ok: true, id, src: libraryImagePath(id) });
    } catch (err) {
      console.error('[library] image save failed', err);
      return fail('일시적인 오류로 이미지를 올리지 못했습니다. 잠시 후 다시 시도해 주세요.', 500);
    }
  } finally {
    release();
  }
}
