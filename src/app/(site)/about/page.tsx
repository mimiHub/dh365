import { AboutPage } from '@/views/about/AboutPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({ title: '회사소개', description: '방화셔터 인정제품 설계·시공 전문 기업 (주)대한방화 회사소개.', path: '/about/greeting' });

export default function Page() {
  return <AboutPage />;
}
