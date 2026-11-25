import type { ReactNode } from 'react';
import { Button, Icon } from '../ui';
import { STATUS, type StatusKind } from '@/data/status';
import { Modal } from './Modal';
import s from './StatusDialog.module.css';

export type { StatusKind };

interface Props {
  open: boolean;
  onClose: () => void;
  status: StatusKind;
  /** 폭 — Modal과 같음. 기본 sm(420) */
  size?: 'sm' | 'md' | 'lg';
  /** 직접 지정하는 최대 폭 — 숫자는 px, 문자열은 CSS 값 */
  width?: number | string;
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
export function StatusDialog({ open, onClose, status, size = 'sm', width, title, message, detail, onRetry, actions }: Props) {
  const p = STATUS[status];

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
      size={size}
      width={width}
      align="center"
      title={title ?? p.title}
      icon={
        <span className={s.mark}>
          <span className={`${s.circle} ${s[status]}`}>
            <Icon name={p.icon} size={24} strokeWidth={1.8} />
          </span>
          <span className={`${s.eyebrow} ${s[status]}`}>{p.eyebrow}</span>
        </span>
      }
      footer={actions ?? defaultActions}
    >
      <p className={s.message}>{message ?? p.message}</p>
      {detail && <div className={s.detail}>{detail}</div>}
    </Modal>
  );
}
