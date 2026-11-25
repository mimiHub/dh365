import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { adminGetFile } from '@/lib/server/inquiryAdmin';
import { getAdmin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * 문의 첨부 파일 — GET /admin/files/:id (관리자만). ?view=1 이면 이미지를 화면에 바로 보여 줌(미리보기), 아니면 내려받기.
 * 파일은 공개 폴더 밖에 있어 이 경로로만 열 수 있다. 업로드 때 형식을 검사했더라도 응답은 안전하게:
 * 형식은 DB에 저장한 값으로 고정(nosniff), 스크립트 실행 금지(CSP sandbox), 캐시 금지
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdmin())) return new Response('로그인이 필요합니다.', { status: 401 });
  const { id } = await params;
  const file = /^\d{1,9}$/.test(id) ? adminGetFile(Number(id)) : null;
  let size: number;
  try {
    if (!file) throw new Error('not found');
    size = statSync(file.abs).size;
  } catch {
    return new Response('파일을 찾을 수 없습니다.', { status: 404 });
  }

  const inline = new URL(req.url).searchParams.get('view') === '1' && file.kind === 'image';
  // 한글 파일명: filename*=UTF-8''… (RFC 5987), 옛 브라우저용 filename은 영문 대체
  const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const disposition = `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`;

  const stream = Readable.toWeb(createReadStream(file.abs)) as ReadableStream;
  return new Response(stream, {
    headers: {
      'Content-Type': file.mime,
      'Content-Length': String(size),
      'Content-Disposition': disposition,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; sandbox",
      'Cache-Control': 'private, no-store',
    },
  });
}
