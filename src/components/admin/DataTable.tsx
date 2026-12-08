import { useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../ui';
import s from './DataTable.module.css';

type Key = string | number;

export interface DataColumn<T> {
  key: string;
  header: string;
  /** 고정 폭(px). 생략하면 남는 폭을 나눠 가짐 */
  width?: number;
  align?: 'left' | 'center' | 'right';
  render: (row: T) => ReactNode;
  /**
   * 모바일(767px 이하)에서 이 칸을 놓을 자리 — 모바일은 표 대신 가로 스크롤 없는 목록 줄로 보여 줌.
   * thumb 왼쪽 사진 · title 제목 줄 · meta 제목 아래 작은 글씨(기본값) · end 오른쪽(토글·상태) · hide 안 보임.
   * title이 하나도 없으면 hide가 아닌 첫 칸이 제목 줄.
   */
  mobile?: 'thumb' | 'title' | 'meta' | 'end' | 'hide';
  /** 모바일 meta에서 값 앞에 머리글을 붙임 (예: 조회 735) */
  mobileLabel?: boolean;
  /** 모바일에서만 다르게 그릴 때. null을 돌려주면 그 줄에서는 생략 */
  mobileRender?: (row: T) => ReactNode;
}

interface Props<T> {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => Key;
  /** 표 설명 (스크린리더) */
  caption: string;
  /**
   * 줄 선택 체크박스 — selected(선택된 key 목록)와 onSelectChange를 같이 넘기면 켜짐.
   * 선택 상태는 부모가 가짐(제어 컴포넌트) → 일괄 삭제·노출 변경 버튼이 같은 상태를 봄
   */
  selected?: Key[];
  onSelectChange?: (keys: Key[]) => void;
  /** 줄을 누르면 (상세·수정으로 이동 등). 줄 안 버튼·체크박스 클릭은 제외 */
  onRowClick?: (row: T) => void;
  /** 비었을 때 문구 */
  empty?: ReactNode;
  /** 줄 높이 — md 56px / sm 44px */
  density?: 'md' | 'sm';
  /**
   * 줄이 적어도 흰 표 영역을 화면 아래까지 늘림 — 페이지 스크롤이 생기지 않는 높이까지.
   * 표 아래 요소(페이지 번호 등)의 높이는 빼고 계산. 대시보드처럼 표가 여러 개면 끔(false)
   */
  fill?: boolean;
}

/**
 * 관리자 목록 표 — 열 정의만 바꿔 끼우면 배너·Q&A·문의 어떤 목록이든 같은 표로.
 * 모바일(767px 이하)에서는 가로 스크롤 대신 목록 줄로 압축: [체크][사진] 제목 / 작은 글씨 보조 정보 [토글·상태]. 칸별 자리는 column.mobile
 */
export function DataTable<T>({ columns, rows, rowKey, caption, selected, onSelectChange, onRowClick, empty = '데이터가 없습니다.', density = 'md', fill = false }: Props<T>) {
  const selectable = !!selected && !!onSelectChange;
  const keys = rows.map(rowKey);
  const picked = new Set(selected ?? []);
  const all = selectable && rows.length > 0 && keys.every((k) => picked.has(k));
  const some = selectable && keys.some((k) => picked.has(k)) && !all;

  // indeterminate(일부 선택 '−' 표시)는 HTML 속성이 없고 DOM 속성으로만 설정 가능 → ref로
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = some;
  }, [some]);

  // fill: 화면 높이 - 표 위쪽 위치 - 표 아래 남은 내용 높이 = 표가 차지할 최소 높이
  const boxRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!fill || !box) return;
    const calc = () => {
      box.style.minHeight = '';
      const r = box.getBoundingClientRect();
      const top = r.top + window.scrollY;
      // 표 아래 내용 높이 = 본문(main)의 마지막 요소 아래 끝 - 표 아래 끝 + 본문 아래 여백 (문서 높이는 내용이 짧으면 창 높이가 돼서 못 씀)
      const main = box.closest('main');
      const last = main?.lastElementChild;
      const below = main && last ? last.getBoundingClientRect().bottom - r.bottom + parseFloat(getComputedStyle(main).paddingBottom) : document.documentElement.scrollHeight - (r.bottom + window.scrollY);
      const want = Math.floor(window.innerHeight - top - below);
      if (want > r.height) box.style.minHeight = `${want}px`;
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, [fill, rows.length]);

  const toggleAll = () => onSelectChange?.(all ? (selected ?? []).filter((k) => !keys.includes(k)) : [...new Set([...(selected ?? []), ...keys])]);
  const toggle = (k: Key) => onSelectChange?.(picked.has(k) ? (selected ?? []).filter((x) => x !== k) : [...(selected ?? []), k]);

  // 모바일 목록 줄 — 칸 자리 나누기
  const slot = (c: DataColumn<T>) => c.mobile ?? 'meta';
  const titleCol = columns.find((c) => slot(c) === 'title') ?? columns.find((c) => slot(c) !== 'hide');
  const thumbCol = columns.find((c) => slot(c) === 'thumb');
  const endCols = columns.filter((c) => slot(c) === 'end');
  const metaCols = columns.filter((c) => c !== titleCol && slot(c) === 'meta');
  const cell = (c: DataColumn<T>, row: T) => (c.mobileRender ? c.mobileRender(row) : c.render(row));
  const rowClick = (row: T) => (onRowClick ? (e: MouseEvent) => !(e.target as HTMLElement).closest('a,button,input,label,select') && onRowClick(row) : undefined);

  return (
    <div ref={boxRef} className={s.box}>
      <ul className={cx(s.mList, onRowClick && s.clickable)} aria-label={caption}>
        {rows.length === 0 ? (
          <li className={s.mEmpty}>{empty}</li>
        ) : (
          rows.map((row) => {
            const k = rowKey(row);
            const on = picked.has(k);
            const metas = metaCols.map((c) => ({ c, v: cell(c, row) })).filter((m) => m.v !== null && m.v !== undefined && m.v !== '');
            return (
              <li key={k} className={cx(s.mRow, on && s.selected)} onClick={rowClick(row)}>
                {selectable && <input className={s.mCheck} type="checkbox" checked={on} onChange={() => toggle(k)} aria-label={`${k}번 선택`} />}
                {thumbCol && <div className={s.mThumb}>{cell(thumbCol, row)}</div>}
                <div className={s.mBody}>
                  {titleCol && <div className={s.mTitle}>{cell(titleCol, row)}</div>}
                  {metas.length > 0 && (
                    <ul className={s.mMeta}>
                      {metas.map(({ c, v }) => (
                        <li key={c.key}>
                          {c.mobileLabel && <span className={s.mLabel}>{c.header}</span>}
                          {v}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {endCols.length > 0 && (
                  <div className={s.mEnd}>
                    {endCols.map((c) => (
                      <span key={c.key}>{cell(c, row)}</span>
                    ))}
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>
      <div className={s.scroll}>
        <table className={cx(s.table, s[density], onRowClick && s.clickable)}>
          <caption className="sr-only">{caption}</caption>
          <colgroup>
            {selectable && <col style={{ width: 48 }} />}
            {columns.map((c) => (
              <col key={c.key} style={c.width ? { width: c.width } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className={s.check}>
                  <input ref={allRef} type="checkbox" checked={all} onChange={toggleAll} aria-label="이 페이지 전체 선택" disabled={!rows.length} />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} scope="col" className={s[c.align ?? 'left']}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className={s.empty}>
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const k = rowKey(row);
                const on = picked.has(k);
                return (
                  <tr
                    key={k}
                    className={cx(on && s.selected)}
                    // 줄 클릭은 마우스 편의. 키보드 사용자를 위해 줄 안에 실제 링크·버튼(제목 등)을 같이 두는 것이 원칙
                    onClick={rowClick(row)}
                  >
                    {selectable && (
                      <td className={s.check}>
                        <input type="checkbox" checked={on} onChange={() => toggle(k)} aria-label={`${k}번 선택`} />
                      </td>
                    )}
                    {columns.map((c) => (
                      <td key={c.key} className={s[c.align ?? 'left']}>
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
