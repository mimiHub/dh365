import type { Metadata } from 'next';
import { COMPANY } from '@/data/site';
import { PRODUCT_CATEGORIES, getCategory, getProduct, productPath } from '@/data/products';
import { PRODUCT_GALLERY } from '@/views/product/galleryImages';

/**
 * 검색엔진 최적화(SEO) 공통 값 — 2026-12-09
 * - SITE_URL: 검색에 노출될 대표 주소(canonical·sitemap·OG 이미지 주소의 기준). 운영 서버 .env에 `SITE_URL=https://dh365.co.kr`
 *   없으면 https://dh365.co.kr. APP_URL로 대신하지 않는다 — 미리 만들어 두는 정적 화면(robots.txt·제품·회사소개 등)에
 *   빌드한 PC의 APP_URL(http://localhost…)이 굳어 운영에 올라가기 때문 (2026-12-10 운영에서 확인)
 * - Vercel(포트폴리오·검토용 사본)은 고객 사이트와 같은 내용이 중복 수집되지 않게 기본으로 검색 제외.
 *   Vercel에서도 수집을 원하면 환경변수 SEO_INDEX=1
 */
export const SITE_URL = (process.env.SITE_URL || 'https://dh365.co.kr').replace(/\/+$/, '');

export const SEO_INDEXABLE = process.env.SEO_INDEX === '1' || (!process.env.VERCEL && process.env.SEO_NOINDEX !== '1');

export const SITE_NAME = COMPANY.name;
export const DEFAULT_TITLE = '(주)대한방화 | 방화셔터 인정제품 설계·시공 전문';
export const DEFAULT_DESCRIPTION =
  '스크린방화셔터·철재방화셔터·복합방화셔터, 단열·내풍압셔터, 방범셔터, 스피드도어, 오버헤드도어 설계·제작·시공 전문 기업 (주)대한방화. 인정제품 시공과 견적 상담.';
export const KEYWORDS = ['대한방화', '방화셔터', '스크린방화셔터', '철재방화셔터', '복합방화셔터', '내풍압셔터', '단열셔터', '방범셔터', '스피드도어', '오버헤드도어', '방화셔터 시공', '방화셔터 견적'];

/** 공유 미리보기(카카오톡·페이스북 등) 기본 이미지 1200×630 [가안: 배너 사진을 잘라 만든 것 — 로고가 들어간 전용 이미지를 받으면 교체] */
export const DEFAULT_OG_IMAGE = { url: '/images/og-default.jpg', width: 1200, height: 630, alt: '(주)대한방화 셔터 시공' };

/** 페이지별 메타데이터 — 제목은 layout의 '%s | (주)대한방화' 틀에 끼워짐 */
export function pageMeta({ title, description, path, image }: { title: string; description?: string; path: string; image?: string }): Metadata {
  const desc = description || DEFAULT_DESCRIPTION;
  const images = image ? [{ url: image, alt: title }] : [DEFAULT_OG_IMAGE];
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${SITE_NAME}`, description: desc, url: path, images },
    twitter: { title: `${title} | ${SITE_NAME}`, description: desc, images: images.map((i) => i.url) },
  };
}

/** 검색 결과 설명은 150자 안팎에서 잘리므로 길면 문장 중간이 아닌 곳에서 줄임 */
const clip = (s: string, max = 150) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max)).replace(/[,·]$/, '')}…`);

/** 제품 페이지 메타데이터 — /products/[category]/[slug]. 잘못된·예전 주소는 화면에서 새 주소로 보내므로 canonical도 새 주소 */
export function productMeta(catKey: string, slug?: string): Metadata {
  const category = getCategory(catKey) ?? PRODUCT_CATEGORIES[0];
  const p = (slug && category.slugs.includes(slug) ? getProduct(slug) : undefined) ?? getProduct(category.slugs[0])!;
  const title = p.name === category.label ? p.name : `${p.name} — ${category.label}`;
  return pageMeta({ title, description: clip(`${p.summary.replace(/[.!?]?$/, '.')} ${p.intro}`), path: productPath(category, p.slug), image: PRODUCT_GALLERY[p.slug]?.[0]?.src });
}

/** 구조화 데이터(JSON-LD) — 회사 정보. 검색 결과의 회사 정보·지식 패널용 */
export function organizationJsonLd() {
  const office = COMPANY.offices[0];
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE_URL}/#organization`,
    name: COMPANY.name,
    alternateName: [COMPANY.nameEn, '대한방화'],
    url: SITE_URL,
    logo: `${SITE_URL}/images/logo.png`,
    image: `${SITE_URL}${DEFAULT_OG_IMAGE.url}`,
    description: DEFAULT_DESCRIPTION,
    telephone: COMPANY.tel,
    email: COMPANY.email,
    taxID: COMPANY.bizNo,
    address: { '@type': 'PostalAddress', streetAddress: office.address, addressCountry: 'KR' },
    areaServed: 'KR',
    contactPoint: [
      { '@type': 'ContactPoint', telephone: COMPANY.tel, contactType: 'customer service', areaServed: 'KR', availableLanguage: 'Korean' },
      { '@type': 'ContactPoint', telephone: COMPANY.tel2, contactType: 'customer service', areaServed: 'KR', availableLanguage: 'Korean' },
    ],
  };
}

/** <script type="application/ld+json">에 넣을 문자열 — '<'를 이스케이프해 </script> 끼어들기를 막음 */
export const jsonLdText = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
