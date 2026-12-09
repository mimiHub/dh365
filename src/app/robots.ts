import type { MetadataRoute } from 'next';
import { SEO_INDEXABLE, SITE_URL } from '@/lib/seo';

/** /robots.txt — 관리자·API·글쓰기·확인용 화면은 수집 제외. Vercel 사본은 전체 제외(src/lib/seo.ts 참고) */
export default function robots(): MetadataRoute.Robots {
  if (!SEO_INDEXABLE) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/components', '/error-preview', '/maintenance', '/quote/write', '/design/write'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
