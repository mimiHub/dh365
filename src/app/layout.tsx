import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
// 순서가 곧 우선순위: 폰트 → 토큰 → 디자인 시스템 컴포넌트 → 프로젝트 전역
import 'pretendard/dist/web/variable/pretendardvariable.css';
import '@/design-system/tokens.css';
import '@/design-system/components.css';
import '@/styles/global.css';
import { DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE, DEFAULT_TITLE, KEYWORDS, SEO_INDEXABLE, SITE_NAME, SITE_URL } from '@/lib/seo';

// 검색엔진 기본값 — 페이지마다 title·description·canonical은 src/lib/seo.ts의 pageMeta()로 덮어씀
// 검색엔진 소유 확인 코드: 구글 서치콘솔·네이버 서치어드바이저에서 받은 값을 .env에 넣음 (값이 없으면 태그를 안 만듦)
const naverVerification = process.env.NAVER_SITE_VERIFICATION;
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s | ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: SITE_NAME,
  openGraph: { type: 'website', locale: 'ko_KR', siteName: SITE_NAME, title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, url: '/', images: [DEFAULT_OG_IMAGE] },
  twitter: { card: 'summary_large_image', title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
  robots: SEO_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
  formatDetection: { telephone: false },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: naverVerification ? { 'naver-site-verification': naverVerification } : undefined,
  },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
