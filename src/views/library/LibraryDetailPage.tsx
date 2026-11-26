'use client';

// 히어로 사진: 문서 보관 서가 — 번호표와 손잡이가 보이게 세로 32% 지점 기준
const heroImg = '/images/library-hero.jpg';
import { useLocation } from '@/lib/router';
import { formatNoticeDate } from '@/lib/notice/rules';
import { libraryCategory, libraryPath, type LibraryDetail, type LibraryLink } from '@/lib/library/rules';
import { Button, cx } from '../../components/ui';
import { PostHeader, PostNav, StatusChip, SubHero } from '../../components/page';
import { LibraryContent } from './LibraryContent';
import s from './Library.module.css';

/**
 * 자료실 상세 — /library/:category/:id
 * 서버(page.tsx)가 숨기지 않은 글만 읽어(조회수 +1) 넘김. 내용은 분류에 맞게 LibraryContent가 보여 줌.
 * 이전·다음 글은 같은 분류 목록 순서(등록일 최신순)
 */
export function LibraryDetailPage({ item, newer, older }: { item: LibraryDetail; newer?: LibraryLink; older?: LibraryLink }) {
  const location = useLocation();
  const cat = libraryCategory(item.category);
  const backTo = (location.state as { from?: string } | null)?.from ?? libraryPath(cat.key);

  return (
    <>
      <SubHero image={heroImg} position="50% 32%" en="Library" title="자료실" sub={cat.name} />
      <div className={cx('container', s.detailBody)}>
        <article aria-labelledby="post-title">
          <PostHeader
            badges={<StatusChip done>{cat.name}</StatusChip>}
            no={item.id}
            title={item.title}
            meta={[formatNoticeDate(item.createdAt), `조회 ${item.views.toLocaleString()}`]}
          />

          <LibraryContent item={item} emptyText="자료를 준비 중입니다." />

          <PostNav
            label="이전·다음 자료"
            newer={newer && { to: libraryPath(cat.key, newer.id), title: newer.title }}
            older={older && { to: libraryPath(cat.key, older.id), title: older.title }}
            from={backTo}
          />

          <div className={s.actions}>
            <Button href={backTo} variant="secondary">목록으로</Button>
          </div>
        </article>
      </div>
    </>
  );
}
