import type { Metadata } from 'next';

export const metadata: Metadata = { robots: { index: false } };

/**
 * 일시 장애 화면 확인용 — 일부러 오류를 내서 app/(site)/error.tsx가 보이게 함.
 * 컴포넌트 카탈로그의 StatusPage '실제 페이지 보기' 버튼에서 연결
 */
export default function Page(): never {
  throw new Error('error-preview: 일시 장애 화면 확인용 오류');
}
