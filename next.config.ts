import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 배포용 — 서버에 node_modules 없이 올릴 수 있는 .next/standalone 생성 (docs/deploy-cafe24.md)
  output: 'standalone',
  // 빌드한 PC(Mac 등)와 서버(카페24 리눅스 x64)가 달라도 서버용 SQLite 바이너리가 같이 들어가도록
  outputFileTracingIncludes: {
    '/**': ['./node_modules/better-sqlite3/prebuilds/linux-x64.node'],
  },
};

export default nextConfig;
