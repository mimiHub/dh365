import { listPublicFaqs } from '@/lib/server/faq';
import { FaqPage } from '@/views/FaqPage';

// 관리자가 고친 FAQ(DB)를 바로 보여 주도록 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export default function Page() {
  return <FaqPage items={listPublicFaqs()} />;
}
