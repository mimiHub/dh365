import { NextResponse } from 'next/server';
import { issueCaptcha } from '@/lib/server/captcha';
import { take } from '@/lib/server/rateLimit';
import { ipKey, isSameOrigin } from '@/lib/server/request';

export const dynamic = 'force-dynamic';

/** 캡차 발급 — GET /api/quote/captcha → { id, image } (IP당 10분에 30번까지) */
export async function GET(req: Request) {
  // 브라우저가 같은 사이트에서 부르면 Sec-Fetch-Site: same-origin. 다른 사이트에서 이미지·스크립트로 끌어다 쓰는 것 차단
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && !isSameOrigin(req.headers)) return NextResponse.json({ message: '잘못된 요청입니다.' }, { status: 403 });
  if (!take(`captcha:${ipKey(req.headers)}`, 10 * 60 * 1000, 30)) {
    return NextResponse.json({ message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' }, { status: 429 });
  }
  return NextResponse.json(issueCaptcha(), { headers: { 'Cache-Control': 'no-store' } });
}
