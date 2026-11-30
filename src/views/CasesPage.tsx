'use client';

import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Navigate, useParams } from '@/lib/router';
import { CASE_CATEGORIES, caseCategoryName, casesPath, type CaseItem } from '@/lib/cases/rules';
import { Icon, Media, Pagination, cx } from '../components/ui';
import { CategoryNav, EmptyState, ListHead, SearchBox, SubHero } from '../components/page';
import { useListQuery } from '../hooks/useListQuery';
import { Contact } from '../sections/Contact';
import s from './CasesPage.module.css';

const PAGE_SIZE = 12; // 3열·2열·1열 어느 쪽으로 나눠도 마지막 줄이 꽉 차는 수
const pad = (n: number) => String(n).padStart(2, '0');

/** 히어로 배경 모자이크 — 분류가 섞이도록 분류마다 돌아가며 대표 사진을 하나씩 골라 최대 8장 */
function heroTiles(items: CaseItem[]): string[] {
  const queues = CASE_CATEGORIES.map((c) => items.filter((it) => it.category === c.key && it.images[0]));
  const out: string[] = [];
  for (let round = 0; out.length < 8 && queues.some((q) => q.length > round); round++) {
    for (const q of queues) if (q[round] && out.length < 8) out.push(q[round].images[0].src);
  }
  return out;
}

/**
 * 시공사례 — /cases/:category?  (?q=검색어 &page=번호)
 * 사례 목록은 서버가 DB에서 읽어 넘겨 줌(숨김 제외, 관리자가 정한 순서). 관리자 > 시공사례에서 관리
 * 분류·검색어·페이지를 모두 주소에 담아 둠 → 새로고침·뒤로가기·링크 공유를 해도 같은 목록이 보임
 */
export function CasesPage({ items }: { items: CaseItem[] }) {
  const { category = '' } = useParams();
  const dialog = useRef<HTMLDialogElement>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [photo, setPhoto] = useState(0); // 열린 사례에서 보고 있는 사진 순번 (0부터)
  const known = CASE_CATEGORIES.find((c) => c.key === category);

  const categories = [
    { key: '', name: '전체', count: items.length },
    ...CASE_CATEGORIES.map((c) => ({ key: c.key, name: c.name, count: items.filter((it) => it.category === c.key).length })),
  ].map((c) => ({ ...c, to: casesPath(c.key) }));
  const tiles = heroTiles(items);

  // 목록은 state가 아니라 '주소에서 계산' — 검색·페이지 규칙은 useListQuery(자료실·견적문의와 공용)
  const inCategory = known ? items.filter((c) => c.category === known.key) : items;
  const lq = useListQuery({ items: inCategory, pageSize: PAGE_SIZE, path: casesPath(category) });
  const { q } = lq;

  // 없는 분류 주소 → 전체 (Hook 호출이 모두 끝난 뒤에 분기)
  if (category && !known) return <Navigate to="/cases" replace />;

  // ── 사진 보기: 네이티브 <dialog> ──
  // showModal()이 포커스 가두기·Esc 닫기·배경 비활성(inert)을 브라우저가 해 줌. 닫으면 열었던 카드로 포커스가 돌아감
  // 화살표·숫자는 '그 사례에 등록된 사진' 기준 — 이전·다음 사진, 지금 사진 순번 / 사진 수
  const current: CaseItem | undefined = items.find((c) => c.id === openId);
  const images = current?.images ?? [];
  const total = images.length;
  const open = (id: number) => {
    setOpenId(id);
    setPhoto(0); // 다른 사례를 열면 첫 사진부터
    dialog.current?.showModal();
  };
  const step = (d: 1 | -1) => {
    if (total < 2) return;
    setPhoto((i) => (i + d + total) % total); // 끝에서 다음 → 처음으로
  };
  const onDialogKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  };
  // 사진 바깥(어두운 배경)을 누르면 닫기 — 배경 클릭은 target이 dialog 자신
  const onDialogClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) dialog.current?.close();
  };

  const label = known?.name ?? '전체';

  return (
    <>
      <SubHero
        en="Projects"
        title="시공사례"
        desc="대한방화가 설계·시공한 현장을 제품별로 확인하세요."
        withNav
        // 사진 한 장 대신 실제 현장 사진 8장 모자이크
        bg={
          <div className={s.mosaic}>
            {tiles.map((src, i) => (
              <img key={i} src={src} alt="" style={{ animationDelay: `${i * 80}ms` }} />
            ))}
          </div>
        }
      />

      <div className={s.band}>
        <CategoryNav items={categories} current={category} label="시공사례 분류" id="case-cats" />

        <div className={cx('container', s.body)}>
          <ListHead ref={lq.topRef} title={<><em>{label}</em> 시공사례</>} total={lq.list.length} q={q}>
            {/* key: 분류·검색어가 바뀌면 입력칸을 새로 그려 주소의 검색어(defaultValue)와 맞춤 */}
            <SearchBox key={`${category}|${q}`} id="cases-q" label="현장명 검색" placeholder="현장명을 입력하세요" defaultValue={q} onSearch={lq.search} />
          </ListHead>

          {lq.shown.length ? (
            // key: 분류·검색·페이지가 바뀔 때마다 목록을 새로 그려 등장 모션이 다시 재생되게
            <ul key={`${category}|${q}|${lq.page}`} className={s.grid}>
              {lq.shown.map((c, i) => {
                const img = c.images[0]?.src;
                return (
                  <li key={c.id} style={{ animationDelay: `${i * 50}ms` }}>
                    <button type="button" className={s.card} onClick={() => open(c.id)} aria-haspopup="dialog">
                      <span className={s.thumb}>
                        <Media className={s.media} src={img} label="IMAGE — 현장 사진" />
                        <span className={s.zoom} aria-hidden="true">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                            <path d="M12 5v14M5 12h14" />
                          </svg>
                        </span>
                      </span>
                      <span className={s.meta}>
                        <span className={s.chip}>{caseCategoryName(c.category)}</span>
                        <strong className={s.title}>
                          <Marked text={c.title} q={q} />
                        </strong>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState noun="시공사례" q={q} resetTo={casesPath(category)} />
          )}

          <Pagination page={lq.page} pages={lq.pages} onGo={lq.goPage} />
        </div>
      </div>

      <dialog ref={dialog} className={s.viewer} aria-labelledby="case-viewer-title" onClose={() => setOpenId(null)} onClick={onDialogClick} onKeyDown={onDialogKey}>
        {current && (
          <div className={s.viewerInner}>
            <Media
              key={images[photo]?.id}
              className={s.viewerMedia}
              src={images[photo]?.src}
              alt={total > 1 ? `${current.title} — 사진 ${photo + 1}/${total}` : current.title}
              label="IMAGE — 현장 사진"
            />
            {/* 다음 사진을 미리 받아 둠 → 넘길 때 바로 보임 */}
            {total > 1 && <link rel="preload" as="image" href={images[(photo + 1) % total].src} />}
            <div className={s.viewerBar}>
              <div className={s.viewerText}>
                <span className={s.chip}>{caseCategoryName(current.category)}</span>
                <h2 id="case-viewer-title" className={s.viewerTitle}>{current.title}</h2>
              </div>
              <div className={s.viewerNav}>
                <span className={s.viewerCount} aria-live="polite" aria-label={`사진 ${photo + 1} / ${total}`}>
                  <strong>{pad(total ? photo + 1 : 0)}</strong> / {pad(total)}
                </span>
                <button type="button" className={s.round} onClick={() => step(-1)} disabled={total < 2} aria-label="이전 사진">
                  <Icon name="left" />
                </button>
                <button type="button" className={s.round} onClick={() => step(1)} disabled={total < 2} aria-label="다음 사진">
                  <Icon name="right" />
                </button>
              </div>
            </div>
            <button type="button" className={s.close} onClick={() => dialog.current?.close()} aria-label="닫기">
              <Icon name="close" size={22} />
            </button>
          </div>
        )}
      </dialog>

      <Contact />
    </>
  );
}

/** 검색어와 맞는 부분을 <mark>로 강조 (띄어쓰기 무시 검색이라, 띄어쓰기 없이 똑같이 들어 있을 때만 표시) */
function Marked({ text, q }: { text: string; q: string }) {
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}
