'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '@/components/ui';
import { Select } from './Form';
import s from './CategoryTabs.module.css';

export interface CategoryTab<V extends string> {
  value: V;
  label: string;
  count?: number;
}

const GAP = 4; // .list gap(px)과 같게
const MOBILE = '(max-width: 767px)';

/**
 * 관리자 목록 표 바로 위에 붙는 폴더형 '분류' 탭.
 * - PC: 한 줄에 들어가는 만큼만 탭을 보이고, 넘치는 탭은 마지막 [더보기 ▾] 목록으로. 화면 폭이 바뀌면 다시 계산.
 *   선택된 탭은 숨은 탭이어도 항상 탭 줄에 보임(마지막 칸과 자리를 바꿈).
 * - 모바일: 탭 대신 「분류 | 전체 12 ⌄」 드롭다운 — 옆으로 밀어야 보이는 탭은 있는 줄 모르고 지나치기 쉬워서, 눌렀을 때 모든 분류가 한눈에 보이게.
 * - 포커스 테두리는 키보드로 옮길 때만 보임(마우스·터치로 누르면 안 보임).
 */
export function CategoryTabs<V extends string>({
  items,
  value,
  onChange,
  label,
  idPrefix,
  className,
}: {
  items: CategoryTab<V>[];
  value: V;
  onChange: (v: V) => void;
  label: string;
  idPrefix: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  const [kbd, setKbd] = useState(false);
  const [fit, setFit] = useState(items.length); // 한 줄에 보일 탭 수
  const [open, setOpen] = useState(false);
  const [fade, setFade] = useState({ l: false, r: false }); // 좁은 폭 가로 스크롤: 더 밀 수 있는 쪽만 끝 흐림

  const updateFade = () => {
    const el = listRef.current;
    if (!el) return;
    const l = el.scrollLeft > 1;
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setFade((f) => (f.l === l && f.r === r ? f : { l, r }));
  };

  // 선택된 탭이 가로 스크롤 밖(또는 끝 흐림 아래)에 걸치면 목록만 밀어서 다 보이게 — 페이지 세로 스크롤은 건드리지 않음
  const reveal = (v: string, smooth = true) => {
    const list = listRef.current;
    const tab = tabRefs.current.get(v);
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    const pad = 32; // 끝 흐림 폭만큼 여유
    const x = tab.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
    let left = list.scrollLeft;
    if (x - pad < left) left = x - pad;
    else if (x + tab.offsetWidth + pad > left + list.clientWidth) left = x + tab.offsetWidth + pad - list.clientWidth;
    list.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  };

  // 처음 그릴 때·선택이 바뀔 때·폭이 바뀔 때: 선택된 탭을 보이게 하고 끝 흐림 다시 계산
  useLayoutEffect(() => {
    reveal(value, false);
    updateFade();
    const el = listRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, items, fit]);

  // 한 줄에 몇 개 들어가는지 계산 — 숨김 측정 줄(전체 탭 + 더보기)의 실제 폭으로
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const measure = measureRef.current;
    if (!wrap || !measure) return;
    const mq = window.matchMedia(MOBILE);
    const calc = () => {
      if (mq.matches) return setFit(items.length);
      const widths = Array.from(measure.children, (el) => (el as HTMLElement).offsetWidth);
      const moreW = widths.pop() ?? 0;
      const avail = wrap.clientWidth;
      const total = widths.reduce((a, w) => a + w + GAP, -GAP);
      if (total <= avail) return setFit(items.length);
      let used = moreW;
      let n = 0;
      while (n < widths.length && used + GAP + widths[n] <= avail) used += GAP + widths[n++];
      setFit(Math.max(1, n));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(wrap);
    mq.addEventListener('change', calc);
    return () => {
      ro.disconnect();
      mq.removeEventListener('change', calc);
    };
  }, [items]);

  // 보일 탭 / 더보기로 들어갈 탭 — 선택된 탭이 넘친 쪽이면 마지막 보이는 칸과 자리를 바꿈
  const cur = items.findIndex((it) => it.value === value);
  let shown = items.slice(0, fit);
  let hidden = items.slice(fit);
  if (cur >= fit) {
    shown = [...items.slice(0, fit - 1), items[cur]];
    hidden = items.filter((_, i) => i >= fit - 1 && i !== cur);
  }

  // 더보기 목록: 바깥 클릭·Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof globalThis.KeyboardEvent ? e.key === 'Escape' : !moreRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  // 방향키로 옮긴 탭에 포커스 — 숨은 탭이었다면 다시 그려진 뒤에
  useEffect(() => {
    const v = focusNext.current;
    if (!v) return;
    focusNext.current = null;
    tabRefs.current.get(v)?.focus({ preventScroll: true });
    reveal(v);
  }, [value]);

  const pick = (v: V) => {
    setOpen(false);
    onChange(v);
    reveal(v);
  };

  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = items[(cur + d + items.length) % items.length].value;
    focusNext.current = next;
    onChange(next);
  };

  const body = (it: CategoryTab<V>) => (
    <>
      {it.label}
      {it.count !== undefined && <span className={s.count}>{it.count}</span>}
    </>
  );

  return (
    <>
      {/* 모바일 전용 드롭다운 — CSS로 폭에 따라 탭 줄과 바꿔 보여 줌 */}
      <div className={cx(s.mobileWrap, className)}>
        <Select aria-label={label} lead="분류" value={value} onChange={(e) => onChange(e.target.value as V)} options={items.map((it) => ({ value: it.value, label: it.label, count: it.count }))} />
      </div>
      <div ref={wrapRef} className={cx(s.wrap, className)} data-kbd={kbd || undefined} onPointerDown={() => setKbd(false)} onKeyUp={() => setKbd(true)}>
        <div ref={listRef} className={cx(s.list, fade.l && s.fadeL, fade.r && s.fadeR)} onScroll={updateFade} role="tablist" aria-label={label}>
          {shown.map((it) => {
            const on = it.value === value;
            return (
              <button
                key={it.value}
                ref={(el) => {
                  if (el) tabRefs.current.set(it.value, el);
                  else tabRefs.current.delete(it.value);
                }}
                type="button"
                role="tab"
                id={`${idPrefix}-tab-${it.value}`}
                aria-controls={`${idPrefix}-panel`}
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                className={cx(s.tab, on && s.on)}
                onClick={() => pick(it.value)}
                onKeyDown={onKey}
              >
                {body(it)}
              </button>
            );
          })}
        </div>

        {hidden.length > 0 && (
          <div ref={moreRef} className={s.moreWrap}>
            <button type="button" className={cx(s.tab, s.more)} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              더보기
              <span className={s.count}>{hidden.length}</span>
              <svg className={s.caret} width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3 4.5 6 7.5l3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {open && (
              <ul className={s.menu} aria-label={`${label} 더보기`}>
                {hidden.map((it) => (
                  <li key={it.value}>
                    <button type="button" className={s.menuItem} onClick={() => pick(it.value)}>
                      {body(it)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 폭 계산용 — 화면에 안 보이고 스크린리더도 읽지 않음 */}
        <div ref={measureRef} className={s.measure} aria-hidden="true">
          {items.map((it) => (
            <span key={it.value} className={cx(s.tab, it.value === value && s.on)}>
              {body(it)}
            </span>
          ))}
          <span className={cx(s.tab, s.more)}>
            더보기<span className={s.count}>{items.length}</span>
            <svg width="12" height="12" viewBox="0 0 12 12" />
          </span>
        </div>
      </div>
    </>
  );
}
