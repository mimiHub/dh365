// 공지사항 — 브라우저(관리자 편집 화면)와 서버가 함께 쓰는 규칙·모양.
// 브라우저 검사는 편의용이고 실제 차단은 서버(src/lib/server/notice.ts)에서 다시 한다 (docs/security-guide.md)

export const NOTICE_LIMITS = {
  title: 100,
} as const;

export const NOTICE_MAX_FILES = 5;
export const NOTICE_MAX_FILE_MB = 5;
/** 요청 전체 크기 상한 — 첨부 5개 + 본문 여유분 */
export const NOTICE_MAX_BODY_BYTES = (NOTICE_MAX_FILES * NOTICE_MAX_FILE_MB + 2) * 1024 * 1024;

/**
 * 첨부 허용 형식 (허용 목록) — 확장자별 내려받을 때의 형식(mime)과 파일 앞부분 서명 종류.
 * sig: pdf(%PDF) / ole(옛 오피스·HWP 공통 컨테이너) / zip(새 오피스·HWPX·ZIP 공통) / jpg / png
 */
export type NoticeSig = 'pdf' | 'ole' | 'zip' | 'jpg' | 'png';

export const NOTICE_FILE_RULES: Record<string, { mime: string; sig: NoticeSig }> = {
  pdf: { mime: 'application/pdf', sig: 'pdf' },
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

export const NOTICE_FILE_LABEL = 'PDF, HWP(X), DOC(X), XLS(X), PPT(X), ZIP, JPG, PNG';
/** <input type="file" accept> 값 */
export const NOTICE_ACCEPT = Object.keys(NOTICE_FILE_RULES)
  .map((e) => `.${e}`)
  .join(',');

export const noticeExt = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

/** 브라우저 1차 검사 — 확장자·용량만. 문제가 있으면 안내 문구 */
export function precheckNoticeFile(name: string, size: number): string | null {
  // 자기 속성만 — 'in'·[]는 객체 기본 속성(constructor, __proto__)까지 찾아 '파일.constructor'가 통과하므로
  if (!Object.prototype.hasOwnProperty.call(NOTICE_FILE_RULES, noticeExt(name))) return `${NOTICE_FILE_LABEL} 파일만 첨부할 수 있습니다.`;
  if (size <= 0) return '빈 파일은 첨부할 수 없습니다.';
  if (size > NOTICE_MAX_FILE_MB * 1024 * 1024) return `${NOTICE_MAX_FILE_MB}MB 이하의 파일만 첨부할 수 있습니다.`;
  return null;
}

/* ── 서버 → 화면으로 내려 주는 모양 ── */

export interface NoticeListItem {
  id: number;
  title: string;
  /** 공지(상단 고정) */
  pinned: boolean;
  /** 숨김 — 고객 화면에 보이지 않음 (관리자 목록에만 내려 줌) */
  hidden: boolean;
  views: number;
  files: number;
  createdAt: number;
}

export interface NoticeFileInfo {
  id: number;
  name: string;
  size: number;
}

export interface NoticeDetail extends NoticeListItem {
  /** 정리된 HTML (허용 태그만 — sanitizeAnswerHtml을 거친 값) */
  html: string;
  attachments: NoticeFileInfo[];
  updatedAt: number;
}

export interface NoticeLink {
  id: number;
  title: string;
}

/** 관리자 저장 API 응답 */
export type NoticeSaveResult = { ok: true; id: number } | { ok: false; message: string };

/* ── 주소·표시 ── */

export const noticePath = (id?: number) => (id ? `/notice/${id}` : '/notice');
export const noticeFilePath = (fileId: number) => `/notice/files/${fileId}`;
export const ADMIN_NOTICE_PATH = '/admin/notice';

/** 날짜 — 서버·브라우저 시간대가 달라도 같은 글자가 나오게 한국 시간으로 고정 ('2026.11.26') */
const DATE = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const formatNoticeDate = (ms: number) =>
  DATE.formatToParts(ms)
    .filter((p) => p.type !== 'literal')
    .map((p) => p.value)
    .join('.');

export const formatFileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);
