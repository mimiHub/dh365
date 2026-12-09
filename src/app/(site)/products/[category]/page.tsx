import { ProductPage } from '@/views/ProductPage';
import type { Metadata } from 'next';
import { productMeta } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  return productMeta(category);
}

export default function Page() {
  return <ProductPage />;
}
