import type { ReactNode } from 'react';
import { Button, Icon, type IconName } from '../ui';
import { Modal } from './Modal';
import s from './StatusDialog.module.css';

export type StatusKind = 'notFound' | 'error' | 'maintenance';

/** 상태별 기본값 — 아이콘·색·영문 eyebrow·제목·문구. 화면마다 title·message로 덮어쓸 수 있음 */
const PRESET: Record<StatusKind, { icon: IconName; code: string; title: string; message: string }> = {
  notFound: {
    icon: 'search',
    code: '404 Not Found',
    title: '페이지를 찾을 수 없습니다',
    message: '주소가 잘못 입력되었거나,\n페이지가 이동·삭제되었을 수 있습니다.',
  },
  error: {
    icon: 'alert',
    code: 'System Error',
    title: '일시 장애가 발생했습니다',
    message: '잠시 후 다시 시도해 주세요.\n문제가 계속되면 고객센터로 문의해 주세요.',
  },
  maintenance: {
    icon: 'wrench',
    code: 'Maintenance',
    title: '서비스 점검중입니다',
    message: '더 나은 서비스를 위해 점검을 진행하고 있습니다.\n이용에 불편을 드려 죄송합니다.',
  },
};

interface Props {
  open: boolean;
  onClose: () => void;
  status: StatusKind;
  title?: string;
  message?: ReactNode;
  /** 문구 아래 회색 상자 — 점검 일시, 오류 코드, 문의 전화 등 */
  detail?: ReactNode;
  /** error의 '다시 시도' 버튼 — 넘기면 나타남 */
  onRetry?: () => void;
  /** 아래 버튼을 통째로 바꿀 때 — 넘기면 상태별 기본 버튼 대신 씀 */
  actions?: ReactNode;
}

/**
 * 상태 안내 팝업 — 404·일시 장애·점검. Modal(align="center")을 조립한 것.
 * 기본 버튼: notFound 이전 페이지/메인으로 · error 닫기/다시 시도 · maintenance 확인
 */
export function StatusDialog({ open, onClose, status, title, message, detail, onRetry, actions }: Props) {
  const p = PRESET[status];

  const defaultActions = {
    notFound: (
      <>
        <Button variant="secondary" onClick={() => { onClose(); history.back(); }}>이전 페이지</Button>
        <Button variant="primary" href="/" onClick={onClose}>메인으로</Button>
      </>
    ),
    error: (
      <>
        <Button variant="secondary" onClick={onClose}>닫기</Button>
        {onRetry && (
          <Button variant="primary" onClick={onRetry}>
            <Icon name="refresh" size={16} /> 다시 시도
          </Button>
        )}
      </>
    ),
    maintenance: <Button variant="primary" onClick={onClose}>확인</Button>,
  }[status];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      align="center"
      title={title ?? p.title}
      icon={
        <span className={s.mark}>
          <span className={`${s.circle} ${s[status]}`}>
            <Icon name={p.icon} size={24} strokeWidth={1.8} />
          </span>
          <span className={`${s.eyebrow} ${s[status]}`}>{p.code}</span>
        </span>
      }
      footer={actions ?? defaultActions}
    >
      <p className={s.message}>{message ?? p.message}</p>
      {detail && <div className={s.detail}>{detail}</div>}
    </Modal>
  );
}
