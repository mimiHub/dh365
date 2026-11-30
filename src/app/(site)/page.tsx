import { listPublicCases } from '@/lib/server/cases';
import { latestPublicNotices } from '@/lib/server/notice';
import { Home } from '@/views/Home';

// '대한방화 소식'에 DB 공지 최신 3건, 시공사례(숨김 제외·관리자 순서) — 관리자가 등록·숨김하면 바로 반영되도록 요청마다 렌더
export const dynamic = 'force-dynamic';

export default function Page() {
  const notices = latestPublicNotices(3).map(({ id, title, createdAt, summary }) => ({ id, title, createdAt, summary }));
  const cases = listPublicCases().map(({ id, category, title, images }) => ({ id, category, title, cover: images[0]?.src }));
  return <Home notices={notices} cases={cases} />;
}
