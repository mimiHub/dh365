'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, cx, type IconName } from '../ui';
import s from './Toast.module.css';

type Tone = 'success' | 'danger' | 'info';
const ICON: Record<Tone, IconName> = { info: 'info', success: 'check', danger: 'alert' };
/** 자동으로 사라지기까지(ms) — 오류는 읽을 시간을 더 줌. 마우스를 올려 두면 멈춤 */
const DURATION: Record<Tone, number> = { success: 3000, info: 4000, danger: 7000 };
const STACK_ID = 'admin-toasts';

/** 화면 하단 가운데의 토스트 자리 — 처음 쓸 때 body에 하나 만들어 모든 토스트가 함께 씀(여러 개면 위로 쌓임) */
function stack() {
  let el = document.getElementById(STACK_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = STACK_ID;
    el.className = s.stack;
    document.body.appendChild(el);
  }
  return el;
}

/**
 * 관리자 토스트 알림 — 저장·변경 완료, 실패 안내를 화면 하단 가운데에 잠깐 띄웠다가 사라짐. 레이아웃을 밀지 않음.
 * 보여 줄 때 렌더하고, 닫히면(✕ 또는 시간이 지나면) onClose가 불림 → 부모가 상태를 지워 없앰.
 * danger는 role="alert"(바로 읽어 줌), 나머지는 role="status"
 */
export function Toast({ tone = 'success', children, onClose }: { tone?: Tone; children: ReactNode; onClose: () => void }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [paused, setPaused] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => setHost(stack()), []);

  // 같은 자리에 다른 안내를 띄우려면 부모가 key를 바꿔 새로 그리게 함(예: key={message}) — 그래야 시간을 처음부터 셈
  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => close.current(), DURATION[tone]);
    return () => window.clearTimeout(t);
  }, [tone, paused]);

  if (!host) return null;
  return createPortal(
    <div className={cx(s.toast, s[tone])} role={tone === 'danger' ? 'alert' : 'status'} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <span className={s.icon}>
        <Icon name={ICON[tone]} size={16} strokeWidth={2.4} />
      </span>
      <div className={s.body}>{children}</div>
      <button type="button" className={s.close} aria-label="알림 닫기" onClick={() => close.current()}>
        <Icon name="close" size={14} />
      </button>
    </div>,
    host,
  );
}
