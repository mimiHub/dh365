'use client';

// 히어로 사진: 문서 보관 서가 — 번호표와 손잡이가 보이게 세로 32% 지점 기준
const heroImg = '/images/library-hero.jpg';
import { formatNoticeDate } from '@/lib/notice/rules';
import { LIBRARY_CATEGORIES, libraryCategory, libraryPath, type LibraryKey, type LibraryListItem } from '@/lib/library/rules';
import { useListQuery } from '../../hooks/useListQuery';
import { Icon, Pagination, cx } from '../../components/ui';
import { BoardTable, CategoryNav, EmptyState, ListHead, SearchBox, SubHero } from '../../components/page';
import s from './Library.module.css';

const PAGE_SIZE = 10;

/**
 * 자료실 — /library/:category (?q= &page=)
 * 시공사례와 같은 조각(분류 패널·목록 머리·검색), 견적문의와 같은 게시판 표.
 * 원본 사이트처럼 '전체'는 없고 분류 4개 — /library는 첫 분류로.
 * 목록은 서버(page.tsx)가 DB에서 숨김을 뺀 이 분류의 글을 등록일 최신순으로 읽어 넘김
 */
export function LibraryPage({ category, items, counts }: { category: LibraryKey; items: LibraryListItem[]; counts: Record<LibraryKey, number> }) {
  const cat = libraryCategory(category);
  const nav = LIBRARY_CATEGORIES.map((c) => ({ key: c.key, name: c.name, to: libraryPath(c.key), count: counts[c.key] }));
  const lq = useListQuery({ items, pageSize: PAGE_SIZE, path: libraryPath(category) });

  return (
    <>
      <SubHero image={heroImg} position="50% 32%" en="Library" title="자료실" desc="시방서·상세도와 보도자료, 관련법규, 동영상 자료를 모았습니다." withNav />

      <div className={s.band}>
        <CategoryNav items={nav} current={category} label="자료실 분류" id="library-cats" />

        <div className={cx('container', s.body)}>
          <ListHead ref={lq.topRef} title={<em>{cat.name}</em>} total={lq.list.length} q={lq.q} page={lq.page} pages={lq.pages}>
            {/* key: 분류·검색어가 바뀌면 입력칸을 새로 그려 주소의 검색어와 맞춤 */}
            <SearchBox key={`${category}|${lq.q}`} id="library-q" label="자료 제목 검색" placeholder="자료 제목으로 검색" defaultValue={lq.q} onSearch={lq.search} />
          </ListHead>
          <p className={s.desc}>{cat.desc}</p>

          {lq.shown.length ? (
            <BoardTable
              caption={`${cat.name} 목록 — 번호, 제목, 등록일, 조회수`}
              rows={lq.shown}
              rowKey={(it) => it.id}
              motionKey={`${category}|${lq.q}|${lq.page}`}
              title={(it) => ({
                to: libraryPath(category, it.id),
                text: it.title,
                state: { from: lq.here },
                icon: <Icon name={category === 'video' ? 'video' : 'file'} size={15} />,
                after: it.files ? (
                  <span className={s.clip} aria-label={`첨부 ${it.files}개`}>
                    <Icon name="clip" size={14} />
                  </span>
                ) : undefined,
              })}
              columns={[
                { key: 'no', header: '번호', width: 96, cell: (it) => it.id, mobile: 'meta' },
                { key: 'title', header: '제목', cell: () => null },
                { key: 'date', header: '등록일', width: 130, cell: (it) => formatNoticeDate(it.createdAt), mobile: 'meta' },
                { key: 'views', header: '조회', width: 100, cell: (it) => it.views.toLocaleString(), mobile: 'meta' },
              ]}
            />
          ) : (
            <EmptyState noun="자료" q={lq.q} resetTo={libraryPath(category)} />
          )}

          <Pagination page={lq.page} pages={lq.pages} onGo={lq.goPage} />
        </div>
      </div>
    </>
  );
}
