'use client';

import { useState, type DragEvent, type Key, type ReactNode } from 'react';
import { cx } from '../ui';
import s from './Sortable.module.css';

export interface SortableTools {
  index: number;
  /** 한 칸 앞(-1)·뒤(+1)로 — 키보드·터치용 이동 버튼에 연결 */
  move: (delta: -1 | 1) => void;
  isFirst: boolean;
  isLast: boolean;
}

interface Props<T> {
  items: T[];
  itemKey: (item: T) => Key;
  /** 새 순서 — 부모가 state를 바꿈 */
  onChange: (next: T[]) => void;
  renderItem: (item: T, tools: SortableTools) => ReactNode;
  /** grid: 사진 바둑판, list: 한 줄씩 */
  layout?: 'grid' | 'list';
  /** 목록 이름 (스크린리더) */
  label: string;
  /** 이동 후 읽어 줄 이름 — "「이름」 3번째로 이동" */
  itemName?: (item: T) => string;
  disabled?: boolean;
  className?: string;
}

/** 배열에서 from 자리 항목을 to 자리로 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/**
 * 드래그로 순서 바꾸기 — 라이브러리 없이 브라우저 기본 끌어다 놓기(HTML5 DnD).
 * 끌어다 놓기는 마우스 전용이라(터치·키보드에서는 동작 안 함) renderItem에 넘겨 주는 move()로 앞·뒤 이동 버튼을 같이 두어야 한다.
 * 이동하면 화면 밖 안내(aria-live)로 바뀐 자리를 읽어 줌
 */
export function Sortable<T>({ items, itemKey, onChange, renderItem, layout = 'list', label, itemName, disabled, className }: Props<T>) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [said, setSaid] = useState('');

  const commit = (a: number, b: number) => {
    const next = moveItem(items, a, b);
    if (next === items) return;
    onChange(next);
    if (itemName) setSaid(`「${itemName(items[a])}」 ${b + 1}번째로 이동했습니다.`);
  };

  const end = () => {
    setFrom(null);
    setOver(null);
  };

  return (
    <>
      <ul className={cx(s.list, layout === 'grid' ? s.grid : s.rows, className)} aria-label={label}>
        {items.map((item, i) => (
          <li
            key={itemKey(item)}
            className={cx(s.item, from === i && s.dragging, over === i && from !== null && from !== i && (from < i ? s.overAfter : s.overBefore))}
            draggable={!disabled}
            onDragStart={(e: DragEvent) => {
              setFrom(i);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(i)); // 파이어폭스는 값이 있어야 드래그가 시작됨
            }}
            onDragOver={(e: DragEvent) => {
              if (from === null) return; // 바깥에서 끌어온 파일 등은 무시
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (over !== i) setOver(i);
            }}
            onDrop={(e: DragEvent) => {
              if (from === null) return;
              e.preventDefault();
              commit(from, i);
              end();
            }}
            onDragEnd={end}
          >
            {renderItem(item, {
              index: i,
              move: (d) => commit(i, i + d),
              isFirst: i === 0,
              isLast: i === items.length - 1,
            })}
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </>
  );
}
