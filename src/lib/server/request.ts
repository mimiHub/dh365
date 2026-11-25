import 'server-only';
import { sha256 } from './password';

/**
 * 요청 정보 — 접속 IP와 출처(Origin) 확인. Route Handler는 req.headers, Server Action은 await headers()를 넘김.
 * 운영에서는 Nginx가 X-Real-IP를 실제 접속 IP로 덮어써서 넘김 (docs/deploy-cafe24.md).
 * 3000 포트는 외부에 열지 않으므로 이 헤더를 사용자가 위조할 수 없다.
 */
export function clientIp(h: Headers): string {
  return h.get('x-real-ip')?.trim() || 'local';
}

/** IP는 원문 대신 해시로만 저장 (개인정보 최소화) */
export const ipKey = (h: Headers) => sha256(`ip:${clientIp(h)}`).slice(0, 32);

/**
 * 같은 사이트 화면에서 보낸 요청인지 — 다른 사이트가 방문자 브라우저로 몰래 보내는 요청(CSRF) 차단.
 * ※ 봇은 헤더를 마음대로 넣을 수 있으므로 봇 차단 수단은 아님 (봇은 캡차·횟수 제한으로 막음)
 */
export function isSameOrigin(h: Headers): boolean {
  const origin = h.get('origin');
  if (!origin) return false;
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  if (process.env.APP_URL) return originUrl.origin === new URL(process.env.APP_URL).origin;
  if (process.env.NODE_ENV === 'production') return false; // 운영에서는 APP_URL 필수 — Host 헤더를 믿지 않음
  return originUrl.host === h.get('host');
}
