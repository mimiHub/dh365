import type { ReactNode } from 'react';
import s from './PageHeader.module.css';

interface Props {
  /** 본문 소제목 — 글 제목 등 (페이지 제목은 AdminShell title로 위쪽 바에) */
  title?: ReactNode;
  desc?: ReactNode;
  /** 오른쪽 버튼 */
  actions?: ReactNode;
}

/**
 * 본문 머리 — [소제목 / 설명] ……… [버튼]
 * 화면 제목·위치는 AdminShell의 위쪽 바(title·crumb)가 맡으므로 여기엔 넣지 않음
 */
export function PageHeader({ title, desc, actions }: Props) {
  return (
    <div className={s.head}>
      <div className={s.text}>
        {title && <h2 className={s.title}>{title}</h2>}
        {desc && <div className={s.desc}>{desc}</div>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  );
}
