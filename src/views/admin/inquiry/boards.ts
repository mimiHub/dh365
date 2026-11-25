import type { BoardKey } from '@/lib/inquiry/rules';

/** 관리자 문의 게시판 — 견적문의·설계문의는 같은 화면을 쓰고 이름·주소만 다름 */
export interface AdminBoard {
  key: BoardKey;
  title: string;
  path: string; // 관리자 목록 주소
  sitePath: string; // 사용자 사이트 주소
}

export const ADMIN_BOARDS: Record<BoardKey, AdminBoard> = {
  quote: { key: 'quote', title: '견적문의', path: '/admin/quote', sitePath: '/quote' },
  design: { key: 'design', title: '설계문의', path: '/admin/design', sitePath: '/design' },
};

/** 날짜 표시 — 서버·브라우저의 시간대가 달라도 같은 글자가 나오게 한국 시간으로 고정 (화면 불일치 방지) */
const DATE = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const DATE_TIME = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
export const formatDate = (ms: number) => DATE.format(ms);
export const formatDateTime = (ms: number) => DATE_TIME.format(ms);

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
