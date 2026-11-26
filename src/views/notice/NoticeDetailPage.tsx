'use client';

// 히어로 사진: 노트·만년필 — 'Notes' 글씨와 펜촉이 보이게 세로 62% 지점 기준
const heroImg = '/images/notice-hero.jpg';
import { useLocation } from '@/lib/router';
import { formatFileSize, formatNoticeDate, noticeFilePath, noticePath, type NoticeDetail, type NoticeLink } from '@/lib/notice/rules';
import { Button, cx } from '../../components/ui';
import { AttachmentList, PostHeader, PostNav, RichContent, StatusChip, SubHero } from '../../components/page';
import s from './Notice.module.css';

/**
 * 공지사항 상세 — /notice/:id
 * 서버(page.tsx)가 숨기지 않은 글만 읽어(조회수 +1) 넘김. 본문 HTML은 서버에서 허용 태그만 남긴 값.
 * 이전·다음 글은 목록과 같은 순서(공지 먼저, 등록일 최신순)
 */
export function NoticeDetailPage({ item, newer, older }: { item: NoticeDetail; newer?: NoticeLink; older?: NoticeLink }) {
  const location = useLocation();
  const backTo = (location.state as { from?: string } | null)?.from ?? noticePath();
  const meta = [formatNoticeDate(item.createdAt), `조회 ${item.views.toLocaleString()}`];

  return (
    <>
      <SubHero en="Notice" title="공지사항" sub="상세" image={heroImg} position="50% 62%" />
      <div className={cx('container', s.detailBody)}>
        <article aria-labelledby="post-title">
          <PostHeader
            badges={item.pinned ? <StatusChip solid>공지</StatusChip> : undefined}
            no={item.pinned ? undefined : item.id}
            title={item.title}
            meta={meta}
          />

          {item.html && <RichContent html={item.html} className={s.text} />}

          {item.attachments.length > 0 && (
            <div className={s.files}>
              <AttachmentList items={item.attachments.map((f) => ({ name: f.name, size: formatFileSize(f.size), href: noticeFilePath(f.id) }))} />
            </div>
          )}

          <PostNav
            label="이전·다음 공지"
            newer={newer && { to: noticePath(newer.id), title: newer.title }}
            older={older && { to: noticePath(older.id), title: older.title }}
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
