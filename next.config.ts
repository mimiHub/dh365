import type { NextConfig } from 'next';

/**
 * 보안 응답 헤더 — 모든 페이지에 붙음 (docs/security-guide.md)
 * CSP는 Next가 넣는 인라인 스크립트와 충돌하지 않는 항목만 우선 적용 (프레임 삽입·플러그인·base 태그 차단)
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' }, // 파일 형식 추측 금지 — 이미지로 올린 파일을 스크립트로 실행하지 않게
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // 다른 사이트가 iframe으로 감싸 클릭을 가로채는 것(클릭재킹) 차단
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // frame-src: 페이지 안에 넣을 수 있는 외부 화면 — 오시는 길 지도(구글), 자료실 동영상(유튜브·비메오)만
  {
    key: 'Content-Security-Policy',
    value:
      "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; " +
      "frame-src 'self' https://maps.google.com https://www.google.com https://www.youtube-nocookie.com https://player.vimeo.com",
  },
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
