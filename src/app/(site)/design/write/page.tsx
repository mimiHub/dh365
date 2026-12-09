import { QuoteWritePage } from '@/views/quote/QuoteWritePage';
import { BOARDS } from '@/views/quote/boards';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: '설계문의 작성', robots: { index: false, follow: false } };

export default function Page() {
  return <QuoteWritePage board={BOARDS.design} />;
}
