'use client';

import { useEffect, useState } from 'react';
import { Pagination } from '../ui';
import s from './AdminPagination.module.css';

/** 화면 정보를 모를 때(서버 렌더·모바일) 쓰는 한 페이지 행 수 */
export const ADMIN_PAGE_SIZE = 10;

// PC 표 한 줄 높이(60 + 선 1)와, 표 위아래에 붙는 것들(상단바·경로·툴바·분류 탭·표 머리·페이지 번호·여백)의 높이.
// 분류 탭이 있는 가장 높은 화면(시공사례·자료실) 기준이라, 어느 목록이든 같은 행 수가 나옴.
const ROW = 61;
const CHROME = 430;
const MOBILE = '(max-width: 767px)';

/**
 * 관리자 목록 한 페이지 행 수 — 모든 표가 같은 수로, 스크롤 없이 페이지 번호까지 한 화면에 보이게
 * 창 높이에 맞춰 정함(최소 5, 최대 20). 모바일은 목록형이라 10 고정.
 */
export function useAdminPageSize() {
  const [size, setSize] = useState(ADMIN_PAGE_SIZE);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE);
    const calc = () => setSize(mq.matches ? ADMIN_PAGE_SIZE : Math.min(20, Math.max(5, Math.floor((window.innerHeight - CHROME) / ROW))));
    calc();
    window.addEventListener('resize', calc);
    mq.addEventListener('change', calc);
    return () => {
      window.removeEventListener('resize', calc);
      mq.removeEventListener('change', calc);
    };
  }, []);
  return size;
}

/** 관리자 목록 표 아래 페이지 번호 — 한 페이지뿐이어도 늘 보이고, 표와 간격을 좁게 */
export function AdminPagination({ page, pages, onGo }: { page: number; pages: number; onGo: (n: number) => void }) {
  return <Pagination always className={s.pager} page={page} pages={pages} onGo={onGo} />;
}
