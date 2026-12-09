# 검색엔진 최적화(SEO) 가이드

> 최종 수정 2026-12-09

## 코드에 들어 있는 것

| 항목 | 위치 | 내용 |
| --- | --- | --- |
| 기본 제목·설명·키워드·공유 미리보기(OG) | `src/app/layout.tsx`, `src/lib/seo.ts` | 페이지 제목은 `페이지명 \| (주)대한방화` |
| 페이지별 제목·설명·canonical | 각 `src/app/(site)/**/page.tsx`의 `metadata`/`generateMetadata` | 제품 페이지는 `products.ts`의 summary·intro와 갤러리 첫 사진을 자동 사용 |
| robots.txt | `src/app/robots.ts` | `/admin`, `/api/`, 글쓰기·확인용 화면 제외 |
| sitemap.xml | `src/app/sitemap.ts` | 회사소개·제품·시공사례·자료실·공지(글 포함)·FAQ·문의 |
| 구조화 데이터(회사 정보) | `src/app/(site)/page.tsx` + `organizationJsonLd()` | LocalBusiness — 회사명·주소·전화·이메일·사업자번호 (`COMPANY` 값) |
| 검색 제외 | 관리자 전체, 견적·설계문의 작성·글 보기(비밀글), 점검·오류 화면 | `robots: noindex` |
| 공유 이미지 | `public/images/og-default.jpg` (1200×630) | **[가안]** 배너 사진을 잘라 만듦 → 로고가 들어간 전용 이미지를 받으면 교체 |

- 제품 설명(summary·intro)이 아직 **[가안]**이라 검색 결과 설명도 가안이다. 고객 확정 문구로 바뀌면 자동 반영된다.
- Vercel 사본(`VERCEL` 환경)은 고객 사이트와 중복 수집되지 않게 **검색 제외**(robots.txt 전체 차단 + noindex). 원하면 `SEO_INDEX=1`.
- 제품이 여럿인 분류 주소(`/products/fire`)는 첫 제품 화면과 같아서 canonical을 첫 제품 주소로 둔다.

## 운영 서버 환경 변수

```
SITE_URL=https://dh365.co.kr
GOOGLE_SITE_VERIFICATION=구글에서 받은 코드
NAVER_SITE_VERIFICATION=네이버에서 받은 코드
```

값을 바꾼 뒤 `npm run build` → `pm2 restart dh365`.

## 등록 순서 (도메인을 새 서버로 옮긴 뒤)

### 네이버 서치어드바이저
1. https://searchadvisor.naver.com → 웹마스터 도구 → 사이트 등록에 `https://dh365.co.kr` 입력
2. 소유 확인 → **HTML 태그** 선택 → `<meta name="naver-site-verification" content="값">`의 **content 값만** 복사 → `NAVER_SITE_VERIFICATION`에 넣고 재시작 → 확인 버튼
3. 요청 → 사이트맵 제출: `https://dh365.co.kr/sitemap.xml`
4. 검증 → robots.txt 확인, 웹 페이지 최적화 점검

### 구글 서치콘솔
1. https://search.google.com/search-console → 속성 추가 → **URL 접두어** `https://dh365.co.kr`
2. 확인 방법 **HTML 태그** → content 값만 → `GOOGLE_SITE_VERIFICATION` → 재시작 → 확인
3. Sitemaps → `sitemap.xml` 제출

### 그 밖에
- 네이버 스마트플레이스(지도·업체 정보)와 구글 비즈니스 프로필에 회사 정보(주소·전화·영업시간)를 등록하면 지역 검색에 함께 나온다. 회사 대표가 본인 인증해야 하므로 고객사에 요청.
- 옛 사이트 주소에서 새 주소로 바뀐 페이지가 있으면 301 리다이렉트를 걸어야 기존 검색 순위가 이어진다 (옛 주소 목록은 고객 사이트에서 확인 필요).
