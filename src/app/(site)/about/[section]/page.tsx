import { AboutPage } from '@/views/about/AboutPage';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

const ABOUT_META: Record<string, { title: string; description: string }> = {
  greeting: { title: '인사말 — 회사소개', description: '방화셔터 인정제품 설계·시공 전문 기업 (주)대한방화 대표 인사말.' },
  organization: { title: '조직도 — 회사소개', description: '(주)대한방화 조직 구성 — 영업·설계·생산·시공·품질관리.' },
  location: { title: '오시는길 — 회사소개', description: '(주)대한방화 본사 위치와 연락처 — 경기도 과천시 관문로 92, 102동 814호(중앙동, 힐스테이트과천중앙).' },
};

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const m = ABOUT_META[section] ?? ABOUT_META.greeting;
  return pageMeta({ ...m, path: `/about/${ABOUT_META[section] ? section : 'greeting'}` });
}

export default function Page() {
  return <AboutPage />;
}
