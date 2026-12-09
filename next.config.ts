import type { NextConfig } from 'next';

/**
 * 보안 응답 헤더 — 모든 페이지에 붙음 (docs/security-guide.md)
 *
 * CSP — 허용 목록 방식. 스크립트·연결·이미지·폰트는 이 사이트에서만 받음:
 *  - XSS가 생겨도 바깥 스크립트를 불러오거나 빼낸 정보를 바깥 서버로 보내지(fetch·이미지 요청) 못하게
 *  - script-src의 'unsafe-inline'은 Next가 페이지에 직접 넣는 스크립트 때문에 필요.
 *    nonce 방식은 모든 페이지를 요청마다 새로 그려야 해서(정적 페이지 못 씀) 1코어 서버에 부담 → 쓰지 않음
 *  - 'unsafe-eval'은 개발 서버(코드 바로 반영)에서만
 *  - img-src data: — 견적문의 캡차 그림(data:image/svg+xml)
 *  - frame-src: 페이지 안에 넣을 수 있는 외부 화면 — 오시는 길 지도(구글), 자료실 동영상(유튜브·비메오)만
 *  - 바깥 스크립트·폰트·이미지를 새로 쓰게 되면 여기에 주소를 추가해야 함
 */
const isDev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "frame-src 'self' https://maps.google.com https://www.google.com https://www.youtube-nocookie.com https://player.vimeo.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' }, // 파일 형식 추측 금지 — 이미지로 올린 파일을 스크립트로 실행하지 않게
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // 다른 사이트가 iframe으로 감싸 클릭을 가로채는 것(클릭재킹) 차단
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Content-Security-Policy', value: csp },
];

const nextConfig: NextConfig = {
  // 배포용 — 서버에 node_modules 없이 올릴 수 있는 .next/standalone 생성 (docs/deploy-cafe24.md)
  output: 'standalone',
  // 빌드한 PC(Mac 등)와 서버(카페24 리눅스 x64)가 달라도 서버용 SQLite 바이너리가 같이 들어가도록
  outputFileTracingIncludes: {
    '/**': ['./node_modules/better-sqlite3/prebuilds/linux-x64.node'],
  },
  poweredByHeader: false, // 응답에 'X-Powered-By: Next.js'를 넣지 않음 (서버 정보 노출 최소화)
  async headers() {
    // 첨부 내려받기 — 공통 CSP가 라우트에서 넣은 값을 덮어쓰므로, 같은 키를 뒤에 다시 지정(뒤가 이김)해 스크립트 실행을 막음
    const fileCsp = [{ key: 'Content-Security-Policy', value: "default-src 'none'; img-src 'self'; media-src 'self'; sandbox" }];
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/notice/files/:id', headers: fileCsp },
      { source: '/admin/files/:id', headers: fileCsp },
      { source: '/library/files/:id', headers: fileCsp },
      { source: '/library/images/:id', headers: fileCsp },
      { source: '/cases/images/:id', headers: fileCsp },
    ];
  },
};

export default nextConfig;
