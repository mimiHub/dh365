import { cx } from '../ui';
import s from './StatusTabs.module.css';

interface Tab {
  value: string;
  label: string;
  count: number;
}

/**
 * 목록 위 상태 탭 — [전체 14] [접수 5] [확인중 3] …  누르면 그 상태만 거름.
 * 제목 아래 요약 문장 대신 써서, 숫자를 보는 것과 거르는 것을 한 줄로 합침
 */
export function StatusTabs({ tabs, value, onChange, label = '상태별 보기' }: { tabs: Tab[]; value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div className={s.tabs} role="group" aria-label={label}>
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value || 'all'} type="button" className={cx(s.tab, on && s.on)} aria-pressed={on} onClick={() => onChange(t.value)}>
            {t.label}
            <span className={s.count}>{t.count.toLocaleString()}</span>
          </button>
        );
      })}
    </div>
  );
}
