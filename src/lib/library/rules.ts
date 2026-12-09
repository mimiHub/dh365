// 자료실 — 브라우저(관리자 편집 화면·고객 화면)와 서버가 함께 쓰는 규칙·모양.
// 브라우저 검사는 편의용이고 실제 차단은 서버(src/lib/server/library.ts)에서 다시 한다 (docs/security-guide.md)

/* ── 분류 ── */

export type LibraryKey = 'spec' | 'press' | 'law' | 'video';

/**
 * 분류(탭) — 원본 사이트(dh365.co.kr)와 같은 4개, '전체'는 없음.
 * 분류마다 편집 화면에 보이는 칸이 다름:
 * - spec·law : 본문(기본 편집기) + 첨부
 * - press    : 본문(이미지 넣기 가능) + 신문기사 링크 + 첨부
 * - video    : 동영상 주소 + 설명 본문
 */
export const LIBRARY_CATEGORIES: { key: LibraryKey; name: string; desc: string }[] = [
  { key: 'spec', name: '시방서·일람표 및 설계도면', desc: '설계·감리에 필요한 시방서와 상세도, 인정서를 내려받으세요.' },
  { key: 'press', name: '보도자료', desc: '대한방화 관련 보도자료입니다.' },
  { key: 'law', name: '관련법규', desc: '방화셔터 설치와 관련된 법규·기준 자료입니다.' },
  { key: 'video', name: '동영상자료', desc: '제품 작동과 시공 현장 영상입니다.' },
];

export const isLibraryKey = (v: unknown): v is LibraryKey => typeof v === 'string' && LIBRARY_CATEGORIES.some((c) => c.key === v);
export const libraryCategory = (key: LibraryKey) => LIBRARY_CATEGORIES.find((c) => c.key === key)!;

/** 분류별로 쓰는 칸 */
export const LIBRARY_FEATURES: Record<LibraryKey, { files: boolean; images: boolean; links: boolean; video: boolean }> = {
  spec: { files: true, images: false, links: false, video: false },
  law: { files: true, images: false, links: false, video: false },
  press: { files: true, images: true, links: true, video: false },
  video: { files: false, images: false, links: false, video: true },
};

/* ── 입력 한도 ── */

export const LIBRARY_LIMITS = {
  title: 100,
  linkTitle: 150,
  url: 500,
} as const;

export const LIBRARY_MAX_FILES = 10;
export const LIBRARY_MAX_FILE_MB = 5;
/** 요청 전체 크기 상한 — 첨부 10개 + 본문 여유분 */
export const LIBRARY_MAX_BODY_BYTES = (LIBRARY_MAX_FILES * LIBRARY_MAX_FILE_MB + 2) * 1024 * 1024;

export const LIBRARY_MAX_LINKS = 20;

/** 보도자료 본문 이미지 */
export const LIBRARY_MAX_IMAGES = 20;
export const LIBRARY_MAX_IMAGE_MB = 5;
export const LIBRARY_IMAGE_ACCEPT = '.jpg,.jpeg,.png';
export const LIBRARY_IMAGE_LABEL = 'JPG, PNG';

/* ── 첨부 형식 (허용 목록) ── */

/**
 * 확장자별 내려받을 때의 형식(mime)과 파일 앞부분 서명 종류.
 * sig: pdf(%PDF) / ole(옛 오피스·HWP 공통 컨테이너) / zip(새 오피스·HWPX·ZIP 공통) / jpg / png / dwg(AC10xx) / dxf(텍스트·이진 DXF)
 */
export type LibrarySig = 'pdf' | 'ole' | 'zip' | 'jpg' | 'png' | 'dwg' | 'dxf';

export const LIBRARY_FILE_RULES: Record<string, { mime: string; sig: LibrarySig }> = {
  pdf: { mime: 'application/pdf', sig: 'pdf' },
  dwg: { mime: 'application/acad', sig: 'dwg' },
  dxf: { mime: 'application/dxf', sig: 'dxf' },
  hwp: { mime: 'application/x-hwp', sig: 'ole' },
  hwpx: { mime: 'application/hwp+zip', sig: 'zip' },
  doc: { mime: 'application/msword', sig: 'ole' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', sig: 'zip' },
  xls: { mime: 'application/vnd.ms-excel', sig: 'ole' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', sig: 'zip' },
  ppt: { mime: 'application/vnd.ms-powerpoint', sig: 'ole' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', sig: 'zip' },
  zip: { mime: 'application/zip', sig: 'zip' },
  jpg: { mime: 'image/jpeg', sig: 'jpg' },
  jpeg: { mime: 'image/jpeg', sig: 'jpg' },
  png: { mime: 'image/png', sig: 'png' },
};

export const LIBRARY_FILE_LABEL = 'PDF, DWG, DXF, HWP(X), DOC(X), XLS(X), PPT(X), ZIP, JPG, PNG';
/** <input type="file" accept> 값 */
export const LIBRARY_ACCEPT = Object.keys(LIBRARY_FILE_RULES)
  .map((e) => `.${e}`)
  .join(',');

export const fileExt = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

/** 브라우저 1차 검사 — 확장자·용량만. 문제가 있으면 안내 문구 */
export function precheckLibraryFile(name: string, size: number): string | null {
  // 자기 속성만 — 'in'·[]는 객체 기본 속성(constructor, __proto__)까지 찾아 '파일.constructor'가 통과하므로
  if (!Object.prototype.hasOwnProperty.call(LIBRARY_FILE_RULES, fileExt(name))) return `${LIBRARY_FILE_LABEL} 파일만 첨부할 수 있습니다.`;
  if (size <= 0) return '빈 파일은 첨부할 수 없습니다.';
  if (size > LIBRARY_MAX_FILE_MB * 1024 * 1024) return `${LIBRARY_MAX_FILE_MB}MB 이하의 파일만 첨부할 수 있습니다.`;
  return null;
}

/** 본문 이미지 1차 검사 */
export function precheckLibraryImage(name: string, size: number): string | null {
  if (!['jpg', 'jpeg', 'png'].includes(fileExt(name))) return `${LIBRARY_IMAGE_LABEL} 이미지만 넣을 수 있습니다.`;
  if (size <= 0) return '빈 파일은 넣을 수 없습니다.';
  if (size > LIBRARY_MAX_IMAGE_MB * 1024 * 1024) return `${LIBRARY_MAX_IMAGE_MB}MB 이하의 이미지만 넣을 수 있습니다.`;
  return null;
}

/* ── 링크·동영상 주소 ── */

/** http(s) 주소인지 — 신문기사 링크·동영상 주소 공통 (javascript:, data: 등 차단) */
export function isHttpUrl(raw: string): boolean {
  if (raw.length > LIBRARY_LIMITS.url || /\s/.test(raw)) return false;
  try {
    const u = new URL(raw);
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** 'www.example.com/…'처럼 앞이 빠진 주소는 https://를 붙여 줌 */
export const normalizeUrl = (raw: string) => {
  const t = raw.trim();
  return t && !/^[a-z][a-z0-9+.-]*:/i.test(t) ? `https://${t}` : t;
};

/**
 * 동영상 주소 → 페이지 안에서 재생할 주소. 유튜브·비메오만 (그 밖의 사이트는 null → '영상 보러 가기' 링크로만).
 * 재생 주소는 저장된 값을 그대로 쓰지 않고 영상 번호만 뽑아 정해진 형식으로 새로 만든다.
 */
export function videoEmbed(raw: string): { provider: 'youtube' | 'vimeo'; src: string } | null {
  if (!isHttpUrl(raw)) return null;
  const u = new URL(raw);
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  const YT_ID = /^[A-Za-z0-9_-]{11}$/;
  let yt: string | null = null;
  if (host === 'youtu.be') yt = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') yt = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/]+)/);
      yt = m ? m[2] : null;
    }
  }
  if (yt && YT_ID.test(yt)) return { provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/${yt}` };

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/^\/(?:video\/)?(\d{1,12})(?:\/([0-9a-f]{6,20}))?\/?$/);
    // 비공개 링크 영상은 주소 뒤의 해시(h)까지 있어야 재생됨
    if (m) return { provider: 'vimeo', src: `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ''}` };
  }
  return null;
}

/* ── 서버 → 화면으로 내려 주는 모양 ── */

export interface LibraryListItem {
  id: number;
  category: LibraryKey;
  title: string;
  /** 숨김 — 고객 화면에 보이지 않음 (관리자 목록에만 내려 줌) */
  hidden: boolean;
  views: number;
  files: number;
  createdAt: number;
  /** 화면에 보이는 번호 — 분류(탭)마다 가장 오래된 글이 1번 (DB id와 별개) */
  no: number;
}

export interface LibraryFileInfo {
  id: number;
  name: string;
  size: number;
}

export interface LibraryNewsLink {
  title: string;
  url: string;
}

export interface LibraryDetail extends LibraryListItem {
  /** 정리된 HTML (허용 태그만 — sanitizeLibraryHtml을 거친 값) */
  html: string;
  attachments: LibraryFileInfo[];
  links: LibraryNewsLink[];
  /** 동영상 주소 (동영상자료만) */
  videoUrl: string;
  updatedAt: number;
}

export interface LibraryLink {
  id: number;
  title: string;
}

/** 관리자 저장 API 응답 */
export type LibrarySaveResult = { ok: true; id: number } | { ok: false; message: string };
/** 관리자 본문 이미지 올리기 응답 */
export type LibraryImageResult = { ok: true; id: number; src: string } | { ok: false; message: string };

/* ── 주소 ── */

export const libraryPath = (key: LibraryKey, id?: number) => `/library/${key}${id ? `/${id}` : ''}`;
export const libraryFilePath = (fileId: number) => `/library/files/${fileId}`;
export const libraryImagePath = (imageId: number) => `/library/images/${imageId}`;
export const ADMIN_LIBRARY_PATH = '/admin/library';
export const adminLibraryListPath = (key: LibraryKey) => `${ADMIN_LIBRARY_PATH}?cat=${key}`;
