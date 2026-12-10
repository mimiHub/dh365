import { COMPANY } from '../../data/site';
import { useScrolled } from '../../hooks/useScrolled';
import { useStopAtFooter } from '../../hooks/useStopAtFooter';
import { SmartLink, cx } from '../ui';
import s from './QuickMenu.module.css';

/**
 * 우측 고정 도크 — 퀵메뉴 박스(견적상담·견적문의·TOP). 히어로를 지나면 등장.
 * 페이지 맨 아래에서는 푸터가 화면에 들어온 만큼 도크를 같이 들어 올려 푸터 내용을 가리지 않게 함.
 */
export function QuickMenu() {
  const show = useScrolled(400);
  const lift = useStopAtFooter();
  return (
    <div className={s.dock} style={{ ['--dock-lift' as string]: `${lift}px` }}>
      <aside className={cx(s.quick, show && s.show)} aria-label="빠른 메뉴" inert={!show}>
        {/* 번호 대신 전화 아이콘 — 누르면 대표번호로 전화 (2026-12-10) */}
        <a href={`tel:${COMPANY.tel}`} className={s.call} aria-label={`견적상담 전화 ${COMPANY.tel}`} title={COMPANY.tel}>
          <span className={s.callLabel}>견적상담</span>
          <svg className={s.callIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
          </svg>
        </a>
        <SmartLink href="/quote/write" className={s.btn}>견적문의</SmartLink>
        <a href="#top" className={cx(s.btn, s.top)}>TOP</a>
      </aside>
    </div>
  );
}
