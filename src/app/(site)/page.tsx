import { latestPublicNotices } from '@/lib/server/notice';
import { Home } from '@/views/Home';

// '대한방화 소식'에 DB 공지 최신 3건 — 관리자가 등록·숨김하면 바로 반영되도록 요청마다 렌더
export const dynamic = 'force-dynamic';

export default function Page() {
  const notices = latestPublicNotices(3).map(({ id, title, createdAt, summary }) => ({ id, title, createdAt, summary }));
  return <Home notices={notices} />;
}
