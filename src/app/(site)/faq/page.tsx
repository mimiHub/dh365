import { listPublicFaqs } from '@/lib/server/faq';
import { FaqPage } from '@/views/FaqPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

// 관리자가 고친 FAQ(DB)를 바로 보여 주도록 요청마다 새로 읽음
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMeta({ title: '자주 묻는 질문', description: '방화셔터 인정·시공·유지보수와 견적에 관해 자주 묻는 질문 — (주)대한방화.', path: '/faq' });

export default function Page() {
  return <FaqPage items={listPublicFaqs()} />;
}
