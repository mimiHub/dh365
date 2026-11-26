import { redirect } from 'next/navigation';
import { libraryPath } from '@/lib/library/rules';

// 원본 사이트처럼 '전체'가 없으므로 첫 분류로
export default function Page() {
  redirect(libraryPath('spec'));
}
