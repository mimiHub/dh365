import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { getLibraryFile } from '@/lib/server/library';
import { getAdmin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * 자료실 첨부 내려받기 — GET /library/files/:id (누구나). 숨김 글의 첨부는 관리자만.
 * 파일은 공개 폴더 밖에 있어 이 경로로만 열 수 있다. 항상 내려받기(attachment)로 보내고,
 * 형식은 DB에 저장한 값으로 고정(nosniff), 스크립트 실행 금지(CSP sandbox — next.config.ts에서도 지정)
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fileId = /^\d{1,9}$/.test(id) ? Number(id) : 0;
  let file = fileId ? getLibraryFile(fileId) : null;
  if (!file && fileId && (await getAdmin())) file = getLibraryFile(fileId, { allowHidden: true });

  let size: number;
  try {
    if (!file) throw new Error('not found');
    size = statSync(file.abs).size;
  } catch {
    return new Response('파일을 찾을 수 없습니다.', { status: 404 });
  }

  // 한글 파일명: filename*=UTF-8''… (RFC 5987), 옛 브라우저용 filename은 영문 대체
  const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const stream = Readable.toWeb(createReadStream(file.abs)) as ReadableStream;
  return new Response(stream, {
    headers: {
      'Content-Type': file.mime,
      'Content-Length': String(size),
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
    },
  });
}
