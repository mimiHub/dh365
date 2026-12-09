import type { MetadataRoute } from 'next';
import { PRODUCT_CATEGORIES, productPath } from '@/data/products';
import { CASE_KEYS, casesPath } from '@/lib/cases/rules';
import { LIBRARY_CATEGORIES, libraryPath } from '@/lib/library/rules';
import { listPublicNotices } from '@/lib/server/notice';
import { SITE_URL } from '@/lib/seo';

// 공지 글이 추가되면 바로 들어가도록 요청마다 만듦
export const dynamic = 'force-dynamic';

/** /sitemap.xml — 구글 서치콘솔·네이버 서치어드바이저에 이 주소를 제출 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] = 'monthly') => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });

  // 제품 상세 주소만 (제품이 여럿인 분류의 /products/분류 는 첫 제품과 같은 화면이라 넣지 않음 — canonical도 첫 제품 주소)
  const products = PRODUCT_CATEGORIES.flatMap((c) => c.slugs.map((s) => page(productPath(c, s), 0.9)));

  let notices: MetadataRoute.Sitemap = [];
  try {
    notices = listPublicNotices().map((n) => ({ url: `${SITE_URL}/notice/${n.id}`, lastModified: new Date(n.createdAt), changeFrequency: 'yearly' as const, priority: 0.5 }));
  } catch (err) {
    console.warn('[sitemap] 공지 목록을 읽지 못했습니다', err); // DB를 못 열어도 나머지 주소는 내보냄
  }

  return [
    page('/', 1, 'weekly'),
    page('/about/greeting', 0.7),
    page('/about/organization', 0.5),
    page('/about/location', 0.7),
    ...products,
    page(casesPath(), 0.8, 'weekly'),
    ...CASE_KEYS.map((k) => page(casesPath(k), 0.7, 'weekly')),
    ...LIBRARY_CATEGORIES.map((c) => page(libraryPath(c.key), 0.6, 'weekly')),
    page('/notice', 0.6, 'weekly'),
    ...notices,
    page('/faq', 0.6),
    page('/quote', 0.7),
    page('/design', 0.6),
  ];
}
