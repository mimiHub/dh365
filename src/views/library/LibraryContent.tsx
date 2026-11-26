import { formatFileSize } from '@/lib/notice/rules';
import { libraryFilePath, videoEmbed, type LibraryDetail } from '@/lib/library/rules';
import { Button, Icon } from '../../components/ui';
import { AttachmentList, RichContent } from '../../components/page';
import s from './Library.module.css';

/**
 * 자료실 글 내용 — 분류에 맞게: 동영상 → 본문 → 관련 기사(보도자료) → 첨부.
 * 고객 상세(/library/:category/:id)와 관리자 상세(/admin/library/:id)가 같이 씀.
 * html은 서버에서 sanitizeLibraryHtml()을 거친 값, 링크·동영상 주소는 서버에서 http(s)인지 확인한 값
 */
export function LibraryContent({ item, emptyText }: { item: LibraryDetail; emptyText?: string }) {
  const embed = item.videoUrl ? videoEmbed(item.videoUrl) : null;
  const isEmpty = !item.videoUrl && !item.html && !item.links.length && !item.attachments.length;

  return (
    <>
      {item.videoUrl && (
        <section className={s.section} aria-label="동영상">
          {embed ? (
            <div className={s.video}>
              <iframe
                src={embed.src}
                title={`${item.title} — 동영상`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          ) : (
            // 유튜브·비메오가 아닌 영상은 페이지 안에 넣지 않고 원래 사이트로 연결
            <div className={s.videoLink}>
              <Icon name="video" size={28} />
              <p>이 영상은 외부 사이트에서 재생됩니다.</p>
              <Button href={item.videoUrl} variant="solid" target="_blank" rel="noopener noreferrer nofollow">
                영상 보러 가기 (새 창)
              </Button>
            </div>
          )}
        </section>
      )}

      {item.html && <RichContent html={item.html} className={s.text} />}

      {item.links.length > 0 && (
        <section className={s.section} aria-labelledby="news-links-title">
          <h3 id="news-links-title" className={s.sectionTitle}>관련 기사</h3>
          <ul className={s.links}>
            {item.links.map((l, i) => (
              <li key={i}>
                <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className={s.link}>
                  <span className={s.linkTitle}>{l.title}</span>
                  <span className={s.linkHost}>{hostOf(l.url)}</span>
                  <span className="sr-only">(새 창)</span>
                  <Icon name="right" size={16} className={s.linkArrow} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.attachments.length > 0 && (
        <section className={s.section} aria-labelledby="files-title">
          <h3 id="files-title" className={s.sectionTitle}>첨부파일</h3>
          <AttachmentList items={item.attachments.map((f) => ({ name: f.name, size: formatFileSize(f.size), href: libraryFilePath(f.id) }))} />
        </section>
      )}

      {isEmpty && emptyText && <p className={s.empty}>{emptyText}</p>}
    </>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
