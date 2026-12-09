import { listPublicCases } from '@/lib/server/cases';
import { latestPublicNotices } from '@/lib/server/notice';
import type { Metadata } from 'next';
import { Home } from '@/views/Home';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, jsonLdText, organizationJsonLd } from '@/lib/seo';

// '대한방화 소식'에 DB 공지 최신 3건, 시공사례(숨김 제외·관리자 순서) — 관리자가 등록·숨김하면 바로 반영되도록 요청마다 렌더
export const dynamic = 'force-dynamic';

// 메인은 틀('%s | (주)대한방화') 없이 기본 제목 그대로
export const metadata: Metadata = { title: { absolute: DEFAULT_TITLE }, description: DEFAULT_DESCRIPTION, alternates: { canonical: '/' } };

export default function Page() {
  const notices = latestPublicNotices(3).map(({ id, title, createdAt, summary }) => ({ id, title, createdAt, summary }));
  const cases = listPublicCases().map(({ id, category, title, images }) => ({ id, category, title, cover: images[0]?.src }));
  return (
    <>
      {/* 구조화 데이터(회사 정보) — 고정된 회사 정보만 넣고 '<'를 이스케이프함. 고객 입력은 들어가지 않음
          (JSON-LD는 script 안에 그대로 써야 해서 Next.js 공식 방식대로 dangerouslySetInnerHTML 사용) */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(organizationJsonLd()) }} />
      <Home notices={notices} cases={cases} />
    </>
  );
}
