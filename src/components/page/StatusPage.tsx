'use client';

import type { ReactNode } from 'react';
import { COMPANY } from '@/data/site';
import { STATUS, type StatusKind } from '@/data/status';
import { useNavigate } from '@/lib/router';
import { Button, Icon, cx } from '../ui';
import s from './StatusPage.module.css';

const TEL_HREF = `tel:${COMPANY.tel.replace(/-/g, '')}`;

interface Props {
  status: StatusKind;
  title?: string;
  message?: ReactNode;
  /** 문구 아래 회색 상자 — 점검 일시 등 */
  detail?: ReactNode;
  /** error의 '다시 시도' — error.tsx의 reset을 넘김 */
  onRetry?: () => void;
  /** 버튼 줄을 통째로 바꿀 때 */
  actions?: ReactNode;
}

/**
 * 상태 안내 페이지 — 404·일시 장애·서비스 점검. 팝업판은 StatusDialog (문구는 data/status.ts 공용)
 * 큰 숫자(404/500/503)는 셔터박스에서 내려오는 방화셔터 커튼 위에 표시
 */
export function StatusPage({ status, title, message, detail, onRetry, actions }: Props) {
  const p = STATUS[status];
  const navigate = useNavigate();

  // 바로 들어온 경우(이전 기록 없음)엔 뒤로 갈 곳이 없으니 메인으로
  const goBack = () => (window.history.length > 1 ? window.history.back() : navigate('/'));

  const defaultActions = {
    notFound: (
      <>
        <Button variant="secondary" onClick={goBack}>이전 페이지</Button>
        <Button variant="primary" href="/">메인으로</Button>
      </>
    ),
    error: (
      <>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            <Icon name="refresh" size={16} /> 다시 시도
          </Button>
        )}
        <Button variant="primary" href="/">메인으로</Button>
      </>
    ),
    maintenance: <Button variant="primary" href={TEL_HREF}>전화 문의</Button>,
  }[status];

  return (
    <section className={cx(s.page, s[status])} aria-labelledby="status-title">
      <div className={s.inner}>
        {/* 방화셔터 — 셔터박스 아래로 숫자가 적힌 커튼이 내려옴 (장식이라 스크린리더에서 숨김) */}
        <div className={s.shutter} aria-hidden="true">
          <span className={s.housing} />
          <div className={s.opening}>
            <div className={s.curtain}>
              <span className={s.code}>{p.httpCode}</span>
            </div>
          </div>
        </div>
        <p className={s.eyebrow}>
          <Icon name={p.icon} size={16} strokeWidth={2} />
          {p.eyebrow}
        </p>
        <h1 id="status-title" className={s.title}>{title ?? p.title}</h1>
        <p className={s.message}>{message ?? p.message}</p>
        {detail && <div className={s.detail}>{detail}</div>}
        <div className={s.actions}>{actions ?? defaultActions}</div>

        <dl className={s.contact}>
          <div>
            <dt>견적상담</dt>
            <dd><a href={TEL_HREF}>{COMPANY.tel}</a>, <a href={`tel:${COMPANY.tel2.replace(/-/g, '')}`}>{COMPANY.tel2}</a></dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd><a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
