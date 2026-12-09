import { ORGANIZATION } from '../../data/about';
import { cx } from '../../components/ui';
import { useReveal } from '../../hooks/useReveal';
import s from './About.module.css';

/** 회사소개 > 조직도 — 대표이사 → 상무이사 → 본사·부산지사·광주지사 → 본부(하위 팀) · 지사는 팀만 */
export function Organization() {
  const ref = useReveal<HTMLElement>();
  const { head, staff, executives, sites, note } = ORGANIZATION;
  let order = 0; // 부서 카드 등장 순서 (사업장을 넘어 이어서 셈)
  return (
    <section ref={ref} className={cx('container', s.narrow, s.section, s.first)} aria-labelledby="org-title">
      <p className={cx('dh-eyebrow', 'reveal')}>ORGANIZATION</p>
      <h2 id="org-title" className={cx(s.h2, 'reveal')}>조직도</h2>

      {/* 나무 구조 = 목록 안의 목록 (스크린리더가 '사업장 3개 → 부서 …'로 읽음)
          등장 순서: 대표 → 상무 → 연결선 → 사업장 → 부서 카드 차례로 (tree가 보이면 CSS 지연으로 이어짐) */}
      <div className={cx(s.tree, 'reveal')}>
        <div className={s.head}>
          <span className={s.headRole}>{head.role}</span>
          <strong className={s.headName}>{head.name}</strong>
        </div>
        {/* 대표이사 직속 — 가운데 세로선 양옆으로 가지 */}
        <div className={s.staff}>
          {[staff.left, staff.right].map((side, si) => (
            <ul key={si} className={cx(s.staffSide, si === 0 ? s.staffLeft : s.staffRight)} aria-label="대표이사 직속">
              {side.map((x) => (
                <li key={x} className={s.staffBox}>
                  {x}
                </li>
              ))}
            </ul>
          ))}
        </div>
        {executives.map((e, i) => (
          <div key={e.role} className={s.exec} style={{ ['--e' as string]: i }}>
            <strong className={s.execRole}>{e.role}</strong>
            {e.name && <span className={s.execName}>{e.name}</span>}
          </div>
        ))}
        {/* 사업장 칸 폭 = 본부·팀 카드 수에 비례 (본사 5 : 지사 2 : 2) */}
        <ul className={s.sites} style={{ gridTemplateColumns: sites.map((x) => `${x.depts.length}fr`).join(' ') }} aria-label="사업장">
          {sites.map((site, si) => (
            <li key={site.name} className={s.site} style={{ ['--s' as string]: si }}>
              <div className={cx(s.siteHead, si === 0 && s.siteMain)}>
                <span className={s.siteEn}>{site.en}</span>
                <h3 className={s.siteName}>{site.name}</h3>
              </div>
              <ul className={s.units} style={{ ['--n' as string]: site.depts.length }} aria-label={`${site.name} 부서`}>
                {site.depts.map((d) => (
                  <li key={d.name} className={s.unit} style={{ ['--i' as string]: order++ }}>
                    <div className={s.unitCard}>
                      <h4 className={s.unitName}>{d.name}</h4>
                      {d.teams.length > 0 && (
                        <ul className={s.teams} aria-label={`${site.name} ${d.name} 팀`}>
                          {d.teams.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
      {note && <p className={cx(s.orgNote, 'reveal')}>※ {note}</p>}
    </section>
  );
}
