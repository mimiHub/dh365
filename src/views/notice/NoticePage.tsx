'use client';

// 히어로 사진: 노트·만년필 — 'Notes' 글씨와 펜촉이 보이게 세로 62% 지점 기준
const heroImg = '/images/notice-hero.jpg';
import { noticePath, type NoticeListItem } from '@/lib/notice/rules';
import { useListQuery } from '../../hooks/useListQuery';
import { Icon, Pagination, cx } from '../../components/ui';
import { BoardTable, EmptyState, ListHead, SearchBox, StatusChip, SubHero } from '../../components/page';
import s from './Notice.module.css';

const PAGE_SIZE = 10;

/**
 * 공지사항 — /notice (?q= &page=)  고객센터
 * 자료실·견적문의와 같은 조각(목록 머리·검색·게시판 표·페이지). 다른 점은 표에 넘기는 props뿐:
 * - highlight: 고정 공지 줄 강조
 * - 번호 칸: 고정 공지는 '공지' 칩, 모바일에서도 이름 없이 칩만(mobile 함수)
 * - title.after: 첨부 파일 표시
 * 목록은 서버(page.tsx)가 DB에서 숨김을 뺀 글을 순서대로(공지 먼저, 등록일 최신순) 읽어 넘김
 */
export function NoticePage({ items }: { items: NoticeListItem[] }) {
  const lq = useListQuery({ items, pageSize: PAGE_SIZE, path: noticePath() });

  return (
    <>
      <SubHero en="Notice" title="공지사항" desc="대한방화의 인정 취득·제품·회사 소식을 알려 드립니다." image={heroImg} position="50% 62%" />

      <div className={cx('container', s.body)}>
        <ListHead ref={lq.topRef} title="공지사항" total={lq.list.length} q={lq.q} page={lq.page} pages={lq.pages}>
          <SearchBox key={lq.q} id="notice-q" label="공지 제목 검색" placeholder="제목으로 검색" defaultValue={lq.q} onSearch={lq.search} />
        </ListHead>

        {lq.shown.length ? (
          <BoardTable
            caption="공지사항 목록 — 번호, 제목, 조회수"
            rows={lq.shown}
            rowKey={(it) => it.id}
            motionKey={`${lq.q}|${lq.page}`}
            highlight={(it) => !!it.pinned}
            title={(it) => ({
              to: noticePath(it.id),
              text: it.title,
              state: { from: lq.here },
              icon: <Icon name="file" size={15} />,
              after: it.files ? (
                <span className={s.clip} aria-label={`첨부 ${it.files}개`}>
                  <Icon name="clip" size={14} />
                </span>
              ) : undefined,
            })}
            columns={[
              {
                key: 'no',
                header: '번호',
                width: 96,
                cell: (it) => (it.pinned ? <StatusChip solid>공지</StatusChip> : it.id),
                mobile: (it) => (it.pinned ? 'badge' : 'meta'),
              },
              { key: 'title', header: '제목', cell: () => null },
              { key: 'views', header: '조회', width: 120, cell: (it) => it.views.toLocaleString(), mobile: 'meta' },
            ]}
          />
        ) : (
          <EmptyState noun="공지" q={lq.q} resetTo={noticePath()} />
        )}

        <Pagination page={lq.page} pages={lq.pages} onGo={lq.goPage} />
      </div>
    </>
  );
}
