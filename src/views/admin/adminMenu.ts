import type { AdminMenuItem } from '@/components/admin';

/**
 * 관리자 왼쪽 메뉴 — 대시보드에 바로가기가 있으니 메뉴는 묶음(문의 관리·게시판 관리)으로 간단하게.
 * 관리 화면이 생기면 알맞은 묶음의 children에 추가
 */
export const ADMIN_MENU: AdminMenuItem[] = [
  { key: 'dashboard', label: '대시보드', icon: 'dashboard', href: '/admin' },
  {
    key: 'inquiry',
    label: '문의 관리',
    icon: 'inbox',
    children: [
      { key: 'quote', label: '견적문의', icon: 'inbox', href: '/admin/quote' },
      { key: 'design', label: '설계문의', icon: 'file', href: '/admin/design' },
    ],
  },
  {
    key: 'board',
    label: '게시판 관리',
    icon: 'megaphone',
    children: [
      { key: 'notice', label: '공지사항', icon: 'megaphone', href: '/admin/notice' },
      { key: 'cases', label: '시공사례', icon: 'image', href: '/admin/cases' },
      { key: 'library', label: '자료실', icon: 'folder', href: '/admin/library' },
      { key: 'faq', label: 'FAQ', icon: 'help', href: '/admin/faq' },
    ],
  },
];
