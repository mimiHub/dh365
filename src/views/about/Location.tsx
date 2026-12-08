import { COMPANY } from '../../data/site';
import { Icon, cx } from '../../components/ui';
import { InfoList } from '../../components/page';
import { useReveal } from '../../hooks/useReveal';
import s from './About.module.css';

/**
 * 구글 지도 — 퍼가기(embed) 주소. ?q=주소&output=embed 방식은 API 키 없이 동작
 * (키가 필요한 공식 Maps Embed API로 바꾸려면 src만 https://www.google.com/maps/embed/v1/place?key=…&q=… 로)
 */
const mapEmbed = (q: string) => `https://maps.google.com/maps?q=${encodeURIComponent(q)}&hl=ko&z=16&output=embed`;
const mapView = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapRoute = (q: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;

/** 회사소개 > 오시는길 — 본사 한 곳: 넓은 지도 + 주소 카드 (부산·광주지사는 2026-12-04 고객 요청으로 삭제) */
export function Location() {
  const ref = useReveal<HTMLElement>();
  const office = COMPANY.offices[0];

  return (
    <section ref={ref} className={cx('container', s.narrow, s.section, s.first)} aria-labelledby="loc-title">
      <p className={cx('dh-eyebrow', 'reveal')}>LOCATION</p>
      <h2 id="loc-title" className={cx(s.h2, 'reveal')}>오시는길</h2>

      <div className={cx(s.location, s.locationSingle)}>
        <div className={cx(s.map, s.fromLeft, 'reveal')}>
          {/* title = 스크린리더가 읽는 지도 이름 */}
          <iframe src={mapEmbed(office.mapQuery)} title={`${office.label} 위치 — 구글 지도`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
        </div>

        <div className={cx(s.office, s.officeMain, s.fromRight, 'reveal')}>
          <p className={s.officeName}>
            {office.label}
            <span className={s.officeTag}>HEAD OFFICE</span>
          </p>
          <p className={s.officeAddr}>{office.address}</p>
          <p className={s.mapLinks}>
            <a href={mapView(office.mapQuery)} target="_blank" rel="noopener noreferrer">
              구글 지도에서 보기<span className="sr-only"> — {office.label} (새 창)</span>
              <Icon name="right" size={14} />
            </a>
            <a href={mapRoute(office.mapQuery)} target="_blank" rel="noopener noreferrer">
              길찾기<span className="sr-only"> — {office.label} (새 창)</span>
              <Icon name="right" size={14} />
            </a>
          </p>
        </div>
      </div>

      <h3 className={s.h3}>연락처</h3>
      <InfoList
        cols={2}
        rows={[
          { label: '대표전화', value: <a href={`tel:${COMPANY.tel}`}>{COMPANY.tel}</a> },
          { label: '휴대전화', value: <a href={`tel:${COMPANY.mobile}`}>{COMPANY.mobile}</a> },
          { label: '이메일', value: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> },
          { label: '사업자번호', value: COMPANY.bizNo },
        ]}
      />
    </section>
  );
}
