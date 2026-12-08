import { PlusIcon, Icon, SmartLink, cx, type IconName } from '../ui';
import s from './StatCard.module.css';

interface Props {
  label: string;
  value: number | string;
  unit?: string;
  icon?: IconName;
  /** 지난 기간 대비 — '+3', '-12%' */
  delta?: string;
  /**
   * 변화가 좋은 쪽인지 (색) — 숫자 부호만으로는 모름: 새 문의 +3은 좋은 일, 미답변 +3은 나쁜 일
   * - good : 블루 / bad : 레드 / neutral : 회색
   */
  tone?: 'good' | 'bad' | 'neutral';
  /** 누르면 이동할 주소 — 있으면 카드 전체가 링크 (예: 해당 상태로 거른 목록) */
  href?: string;
  /** 링크 이름(스크린리더) — 같은 이름의 카드가 여럿일 때 구분 (예: '견적문의 접수 3건 목록 보기') */
  linkLabel?: string;
}

/** 대시보드 숫자 카드 — [아이콘 · 이름] / 큰 숫자 / 변화량. href가 있으면 카드 전체가 링크 */
export function StatCard({ label, value, unit, icon, delta, tone = 'neutral', href, linkLabel }: Props) {
  const body = (
    <>
      <p className={s.label}>
        {icon && (
          <span className={s.icon}>
            <Icon name={icon} size={18} />
          </span>
        )}
        {label}
      </p>
      <p className={s.value}>
        {typeof value === 'number' ? value.toLocaleString('ko-KR') : value}
        {unit && <span className={s.unit}>{unit}</span>}
      </p>
      {delta && <p className={s.delta}><span className={s.since}>지난주 대비</span><span className={s[tone]}>{delta}</span></p>}
    </>
  );
  return href ? (
    <SmartLink href={href} className={cx(s.card, s.link)} aria-label={linkLabel}>
      {body}
      <span className={s.go} data-tip="더보기" aria-hidden="true">
        <PlusIcon />
      </span>
    </SmartLink>
  ) : (
    <div className={s.card}>{body}</div>
  );
}
