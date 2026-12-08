'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, cx } from '@/components/ui';
import s from './DeleteButton.module.css';

/**
 * 관리자 '삭제' 버튼 — 큰 빨간 버튼 대신 휴지통 아이콘 + 글씨만 있는 작은 버튼.
 * 실수로 누르지 않게 크기를 줄이고, [취소]·[수정]과 떨어진 자리(버튼 줄 왼쪽 끝, 모바일은 버튼 줄 아래)에 둠.
 * 누르면 바로 지우지 말고 ConfirmDialog로 한 번 더 확인할 것.
 */
export function DeleteButton({ children = '삭제', className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode }) {
  return (
    <button type={type} className={cx(s.btn, className)} data-delete {...rest}>
      <Icon name="trash" size={14} />
      {children}
    </button>
  );
}
