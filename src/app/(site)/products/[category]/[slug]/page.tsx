import { ProductPage } from '@/views/ProductPage';
import type { Metadata } from 'next';
import { productMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ category: string; slug: string }> }): Promise<Metadata> {
  const { category, slug } = await params;
  return productMeta(category, slug);
}

export default function Page() {
  return <ProductPage />;
}
