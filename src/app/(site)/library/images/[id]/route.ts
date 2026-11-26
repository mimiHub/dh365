import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { getLibraryImage } from '@/lib/server/library';
import { getAdmin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * 보도자료 본문 이미지 — GET /library/images/:id (<img>로 보여 줌).
 * 숨김 글의 이미지와 아직 글에 연결되지 않은(편집 중) 이미지는 관리자만.
 * 형식은 서버가 검사해 저장한 값(JPG·PNG)으로 고정(nosniff), 스크립트 실행 금지(CSP sandbox)
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const imageId = /^\d{1,9}$/.test(id) ? Number(id) : 0;
  let img = imageId ? getLibraryImage(imageId) : null;
  if (!img && imageId && (await getAdmin())) img = getLibraryImage(imageId, { allowHidden: true });

  let size: number;
  try {
    if (!img) throw new Error('not found');
    size = statSync(img.abs).size;
  } catch {
    return new Response('이미지를 찾을 수 없습니다.', { status: 404 });
  }

  const stream = Readable.toWeb(createReadStream(img.abs)) as ReadableStream;
  return new Response(stream, {
    headers: {
      'Content-Type': img.mime,
      'Content-Length': String(size),
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      // 공개 이미지는 잠깐 캐시 (숨김으로 바꾸면 최대 10분 뒤 반영), 관리자 전용은 캐시 안 함
      'Cache-Control': img.isPublic ? 'public, max-age=600' : 'private, no-store',
    },
  });
}
