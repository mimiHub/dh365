import { NextResponse } from 'next/server';
import { sanitizeText } from '@/lib/inquiry/rules';
import { LIBRARY_MAX_BODY_BYTES, LIBRARY_MAX_FILES, LIBRARY_MAX_LINKS, isLibraryKey, type LibraryNewsLink, type LibrarySaveResult } from '@/lib/library/rules';
import { adminSaveLibrary, inspectLibraryFile, libraryDisplayName, type LibraryFileUpload } from '@/lib/server/library';
import { isSameOrigin } from '@/lib/server/request';
import { UPLOAD_BUSY_MESSAGE, reserveUpload } from '@/lib/server/uploadGate';
import { getAdmin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const json = (body: LibrarySaveResult, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message: string, status = 400) => json({ ok: false, message }, status);

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' ? v : '';
};

/**
 * 자료실 글 등록·수정 — POST /api/admin/library (multipart/form-data, 관리자만)
 * 첨부 용량이 Server Action 기본 상한(1MB)을 넘으므로 Route Handler로 받음 → Origin 확인·로그인 확인을 직접 한다.
 * 칸: id(수정할 때만) · category(새 글일 때만 씀) · title · html · hidden('1') · videoUrl
 *     · linkTitle / linkUrl(같은 순서로 여러 개) · files(새 첨부, 여러 개) · removeFiles(지울 첨부 번호, 여러 개)
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return fail('잘못된 요청입니다.', 403);
  if (!(await getAdmin())) return fail('로그인이 필요합니다. 다시 로그인해 주세요.', 401);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) return fail('잘못된 요청입니다.', 415);
  const length = Number(req.headers.get('content-length'));
  if (!length) return fail('잘못된 요청입니다.', 411);
  if (length > LIBRARY_MAX_BODY_BYTES) return fail('첨부 파일 용량이 너무 큽니다.', 413);

  // 큰 요청이 한꺼번에 몰려 메모리가 부족해지지 않게 — 본문을 읽기 전에 자리를 잡고, 끝나면 반드시 돌려줌
  const release = reserveUpload(length);
  if (!release) return fail(UPLOAD_BUSY_MESSAGE, 503);
  try {
    let fd: FormData;
    try {
      fd = await req.formData();
    } catch {
      return fail('잘못된 요청입니다.');
    }

    const rawId = str(fd, 'id');
    if (rawId && !/^\d{1,9}$/.test(rawId)) return fail('잘못된 요청입니다.');
    const category = str(fd, 'category');
    if (!rawId && !isLibraryKey(category)) return fail('분류를 선택해 주세요.');

    const removeFileIds: number[] = [];
    for (const v of fd.getAll('removeFiles')) {
      if (typeof v !== 'string' || !/^\d{1,9}$/.test(v)) return fail('잘못된 요청입니다.');
      removeFileIds.push(Number(v));
    }

    const titles = fd.getAll('linkTitle');
    const urls = fd.getAll('linkUrl');
    if (titles.length !== urls.length || titles.length > LIBRARY_MAX_LINKS) return fail('잘못된 요청입니다.');
    const links: LibraryNewsLink[] = [];
    for (let i = 0; i < titles.length; i++) {
      const t = titles[i];
      const u = urls[i];
      if (typeof t !== 'string' || typeof u !== 'string') return fail('잘못된 요청입니다.');
      links.push({ title: t, url: u });
    }

    // 첨부 — 브라우저 검사를 믿지 않고 내용을 직접 열어 다시 확인
    const entries = fd.getAll('files');
    if (entries.length > LIBRARY_MAX_FILES) return fail(`첨부 파일은 ${LIBRARY_MAX_FILES}개까지 올릴 수 있습니다.`);
    const files: LibraryFileUpload[] = [];
    for (const entry of entries) {
      if (typeof entry === 'string') return fail('잘못된 요청입니다.');
      const bytes = Buffer.from(await entry.arrayBuffer());
      const error = inspectLibraryFile(entry.name, bytes);
      if (error) return fail(`${sanitizeText(entry.name).slice(0, 80)}: ${error}`);
      files.push({ name: libraryDisplayName(entry.name), bytes });
    }

    try {
      const res = adminSaveLibrary({
        id: rawId ? Number(rawId) : undefined,
        category: isLibraryKey(category) ? category : 'spec',
        title: str(fd, 'title'),
        html: str(fd, 'html'),
        hidden: str(fd, 'hidden') === '1',
        videoUrl: str(fd, 'videoUrl'),
        links,
        files,
        removeFileIds,
      });
      return res.ok ? json(res) : fail(res.message, res.status ?? 400);
    } catch (err) {
      console.error('[library] save failed', err);
      return fail('일시적인 오류로 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.', 500);
    }
  } finally {
    release();
  }
}
