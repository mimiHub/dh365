import { ARCHIVES } from '../data/site';
import { formatNoticeDate, noticePath } from '@/lib/notice/rules';
import { MoreLink, SmartLink, cx } from '../components/ui';
import { useReveal } from '../hooks/useReveal';
import s from './News.module.css';

/** 메인에 보여 줄 공지 — 서버(app/(site)/page.tsx)가 DB에서 숨김을 뺀 앞 3건(공지 먼저, 최신순)을 넘김 */
export interface NewsNotice {
  id: number;
  title: string;
  createdAt: number;
  /** 본문 첫 줄 */
  summary: string;
}

/** 소식·자료실 — Navy 섹션. 왼쪽 공지사항 리스트, 오른쪽 자료실 바로가기 2×2 */
export function News({ notices }: { notices: NewsNotice[] }) {
  const ref = useReveal<HTMLElement>();
  return (
    <section id="news" data-theme="dark" className={cx('section', s.news)} ref={ref} aria-labelledby="news-title">
      <div className="container">
        <p className="dh-eyebrow reveal">DH NEWS</p>
        <h2 id="news-title" className="dh-heading-title reveal">대한방화 소식</h2>

        <div className={s.cols}>
          <div className={cx(s.col, 'reveal')}>
            <div className={s.colHead}>
              <h3 className={s.colTitle}>공지사항</h3>
              <MoreLink href={noticePath()}>MORE</MoreLink>
            </div>
            <ul className={s.notices}>
              {notices.map((n) => (
                <li key={n.id}>
                  <SmartLink href={noticePath(n.id)} className={s.notice}>
                    <time className={s.date} dateTime={new Date(n.createdAt).toISOString().slice(0, 10)}>{formatNoticeDate(n.createdAt)}</time>
                    <span className={s.nTitle}>{n.title}</span>
                    {n.summary && <span className={s.summary}>{n.summary}</span>}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </div>

          <div className={cx(s.col, 'reveal')} style={{ ['--reveal-delay' as string]: '120ms' }}>
            <div className={s.colHead}>
              <h3 className={s.colTitle}>자료실</h3>
            </div>
            <ul className={s.archives}>
              {ARCHIVES.map((a) => (
                <li key={a.label}>
                  <SmartLink href={a.href} className={s.archive}>
                    <span className={s.aEn}>{a.en}</span>
                    <span className={s.aKo}>{a.label}</span>
                    <span className={s.aArrow} aria-hidden="true">→</span>
                  </SmartLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
