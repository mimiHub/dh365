import type { FormEvent } from 'react';
import { Icon } from '../ui';
import s from './SearchBox.module.css';

/** 목록 오른쪽 위 검색칸 — 엔터 또는 돋보기 버튼으로 검색. 값은 비제어(defaultValue) */
export function SearchBox({ defaultValue, placeholder, onSearch, label = '검색어' }: { defaultValue?: string; placeholder?: string; onSearch: (q: string) => void; label?: string }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearch(String(new FormData(e.currentTarget).get('q') ?? '').trim());
  };
  return (
    <form className={s.box} role="search" onSubmit={submit}>
      <input name="q" type="search" className={s.input} defaultValue={defaultValue} placeholder={placeholder} maxLength={50} aria-label={label} />
      <button type="submit" className={s.btn} aria-label="검색">
        <Icon name="search" size={18} />
      </button>
    </form>
  );
}
