import type { AdminMenuItem } from '@/components/admin';

/** 관리자 왼쪽 메뉴 — 관리 화면이 생길 때마다 여기에 추가 */
export const ADMIN_MENU: AdminMenuItem[] = [{ key: 'dashboard', label: '대시보드', icon: 'dashboard', href: '/admin' }];
