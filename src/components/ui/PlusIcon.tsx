/**
 * 굵은 '+' 아이콘 — 링크(더보기) 표시용. 선 대신 채운 도형이라 작은 크기에서도 또렷하다.
 * 12×12 픽셀 격자(두께 2px)에 맞춰 그려서 size는 12의 배수로 쓰는 것이 가장 선명하다.
 */
export function PlusIcon({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M5 1h2v4h4v2H7v4H5V7H1V5h4z" />
    </svg>
  );
}
