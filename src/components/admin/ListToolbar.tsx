import type { ReactNode } from 'react';
import s from './ListToolbar.module.css';

/**
 * 목록 위 한 줄 — [상태 탭(건수)] ……… [검색칸][등록 버튼]
 * 좁은 화면에서는 줄바꿈되어 탭 아래로 검색·버튼이 내려감
 */
export function ListToolbar({ children, end }: { children?: ReactNode; end?: ReactNode }) {
  return (
    <div className={s.bar}>
      <div className={s.start}>{children}</div>
      {end && <div className={s.end}>{end}</div>}
    </div>
  );
}
