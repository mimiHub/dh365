'use client';

import { useEffect } from 'react';
import { ErrorPage } from '@/views/status/StatusPages';

/**
 * 사용자 사이트 화면에서 예기치 못한 오류가 나면 Next가 이 화면으로 바꿔 보여 줌 (머리·바닥은 그대로).
 * reset: 오류 난 화면을 다시 그려 봄
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorPage onRetry={reset} />;
}
