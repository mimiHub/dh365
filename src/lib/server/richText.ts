import 'server-only';
import sanitizeHtml from 'sanitize-html';

/**
 * 답변 에디터 HTML 정리 — 허용 목록(whitelist)에 있는 태그·속성만 남김 (docs/security-guide.md).
 * 저장할 때 한 번, 고객 화면에 보여 주기 직전에 한 번 더 거름
 * (관리자 계정이 탈취되거나 DB가 직접 수정되어도 스크립트가 고객 화면에서 실행되지 않게).
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a'],
  // target·rel은 아래 transformTags가 직접 붙이는 값 (속성 검사는 변환 뒤에 함)
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  // 링크는 http·https·메일·전화만 (javascript:, data: 등 차단)
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  // 링크는 항상 새 창 + 열린 페이지가 이 사이트 창을 조작하지 못하게 (입력된 target·rel은 버림)
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...(attribs.href ? { href: attribs.href } : {}), target: '_blank', rel: 'noopener noreferrer nofollow' },
    }),
  },
};

export const MAX_ANSWER_HTML = 50_000;

export function sanitizeAnswerHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS).trim();
}

/** 자료실 본문 이미지 주소 — 이 사이트가 저장한 이미지(/library/images/번호)만 */
export const LIBRARY_IMAGE_SRC = /^\/library\/images\/(\d{1,9})$/;

/**
 * 자료실 본문 정리 — 답변 에디터와 같은 허용 목록 + 이 사이트에 올린 본문 이미지(<img>)만 추가로 허용.
 * 바깥 주소·data: 이미지는 버림 (추적 이미지·외부 콘텐츠 삽입 차단)
 */
const LIBRARY_OPTIONS: sanitizeHtml.IOptions = {
  ...OPTIONS,
  allowedTags: [...(OPTIONS.allowedTags as string[]), 'img'],
  allowedAttributes: { ...(OPTIONS.allowedAttributes as Record<string, string[]>), img: ['src', 'alt'] },
  allowedSchemesByTag: { img: [] },
  exclusiveFilter: (frame) => frame.tag === 'img' && !LIBRARY_IMAGE_SRC.test(frame.attribs.src ?? ''),
};

export function sanitizeLibraryHtml(html: string): string {
  return sanitizeHtml(html, LIBRARY_OPTIONS).trim();
}

/** 본문에 들어 있는 이미지 번호 */
export function libraryImageIds(html: string): number[] {
  const ids = new Set<number>();
  for (const m of html.matchAll(/<img[^>]*\ssrc="\/library\/images\/(\d{1,9})"/g)) ids.add(Number(m[1]));
  return [...ids];
}

/** 태그를 뺀 글자 — 빈 답변인지 확인할 때 */
export function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, ' ').trim();
}
