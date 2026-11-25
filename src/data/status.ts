import type { IconName } from '@/components/ui';

export type StatusKind = 'notFound' | 'error' | 'maintenance';

/**
 * 상태 안내 문구 — 팝업(StatusDialog)과 페이지(StatusPage)가 같이 씀.
 * 문구 줄바꿈은 \n (화면에서 white-space: pre-line)
 */
export const STATUS: Record<StatusKind, { icon: IconName; httpCode: string; eyebrow: string; title: string; message: string }> = {
  notFound: {
    icon: 'search',
    httpCode: '404',
    eyebrow: '404 Not Found',
    title: '페이지를 찾을 수 없습니다',
    message: '주소가 잘못 입력되었거나,\n페이지가 이동·삭제되었을 수 있습니다.',
  },
  error: {
    icon: 'alert',
    httpCode: '500',
    eyebrow: 'System Error',
    title: '일시 장애가 발생했습니다',
    message: '잠시 후 다시 시도해 주세요.\n문제가 계속되면 고객센터로 문의해 주세요.',
  },
  maintenance: {
    icon: 'wrench',
    httpCode: '503',
    eyebrow: 'Maintenance',
    title: '서비스 점검중입니다',
    message: '더 나은 서비스를 위해 점검을 진행하고 있습니다.\n이용에 불편을 드려 죄송합니다.',
  },
};

/** 점검 페이지에 보일 점검 일시 — 점검 공지 때 여기만 바꿈 (비우면 상자 숨김) */
export const MAINTENANCE_PERIOD = '2026.12.01(화) 02:00 ~ 06:00';
