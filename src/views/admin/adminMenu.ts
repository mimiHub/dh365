import type { AdminMenuItem } from '@/components/admin';

/** 관리자 왼쪽 메뉴 — 관리 화면이 생길 때마다 여기에 추가 */
export const ADMIN_MENU: AdminMenuItem[] = [
  { key: 'dashboard', label: '대시보드', icon: 'dashboard', href: '/admin' },
  { key: 'quote', label: '견적문의', icon: 'inbox', href: '/admin/quote' },
  { key: 'design', label: '설계문의', icon: 'file', href: '/admin/design' },
  { key: 'notice', label: '공지사항', icon: 'megaphone', href: '/admin/notice' },
  { key: 'cases', label: '시공사례', icon: 'image', href: '/admin/cases' },
  { key: 'library', label: '자료실', icon: 'folder', href: '/admin/library' },
  { key: 'faq', label: 'FAQ 관리', icon: 'help', href: '/admin/faq' },
];
