/**
 * 견적·설계문의 입력 규칙 — 브라우저(작성 화면)와 서버(/api/quote)가 같은 파일을 씀.
 * 브라우저 검사는 사용자 편의용이고, 실제 차단은 서버에서 다시 한다 (브라우저 검사는 우회할 수 있음).
 * 보안 기준: docs/security-guide.md
 */

/* ── 선택지 (서버는 이 목록에 없는 값을 거부) ── */

export const BOARD_KEYS = ['quote', 'design'] as const;
export type BoardKey = (typeof BOARD_KEYS)[number];

export const PRODUCT_LABELS = {
  screen: '스크린방화셔터',
  steel: '철재방화셔터',
  aluminum: '알루미늄셔터',
  'speed-door': '스피드도어',
  'overhead-door': '오버헤드도어',
  etc: '기타',
} as const;
export type ProductKey = keyof typeof PRODUCT_LABELS;

export const SIDO = ['서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시', '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도'];
export const PHONE_PREFIX = ['010', '011', '016', '017', '018', '019', '02', '031', '032', '033', '041', '042', '043', '044', '051', '052', '053', '054', '055', '061', '062', '063', '064', '070'];

/* ── 처리 상태 — DB inquiries.status와 같은 값 ── */

/** received 접수(글 등록) → checking 확인중(담당자가 관리자 화면에서 처음 열람) → answered 답변완료(답변 저장) */
export const INQUIRY_STATUS = ['received', 'checking', 'answered'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUS)[number];
export const INQUIRY_STATUS_LABEL: Record<InquiryStatus, string> = {
  received: '접수',
  checking: '확인중',
  answered: '답변완료',
};

/* ── 화면에 내려 주는 모양 (서버 → 브라우저) ── */

/** 목록 한 줄 — 개인정보 없이 (제목은 자동 생성, 글쓴이는 가운데 가림) */
export interface InquiryListItem {
  id: number;
  title: string;
  author: string;
  status: InquiryStatus;
  secret: boolean;
}

/** 비밀번호를 확인한 뒤에만 내려 주는 글 내용 */
export interface InquiryDetail {
  name: string;
  phone: string;
  email: string;
  region: string;
  products: string[];
  size: string;
  files: string[];
  video?: string;
  message: string;
  answer?: { body: string; at: number };
}

/* ── 길이·용량 제한 ── */

export const LIMITS = {
  name: 30,
  email: 100,
  sigungu: 30,
  size: 6, // 폭·높이 mm 자릿수
  qty: 9999,
  message: 2000,
  passwordMin: 4,
  passwordMax: 64,
  captcha: 8,
} as const;

export const MAX_FILES = 5;
export const MAX_FILE_MB = 5;
export const MAX_VIDEO_MB = 50;
/** 요청 전체 크기 상한 — 이미지 5개 + 동영상 1개 + 글 여유분 */
export const MAX_BODY_BYTES = (MAX_FILES * MAX_FILE_MB + MAX_VIDEO_MB + 2) * 1024 * 1024;

/* ── 첨부 파일 형식 — 확장자 + 파일 앞부분의 서명(매직 넘버)을 함께 확인 ── */

export type FileKind = 'jpg' | 'png' | 'gif' | 'mp4';

export const FILE_RULES: Record<FileKind, { exts: string[]; mime: string; slot: 'image' | 'video' }> = {
  jpg: { exts: ['jpg', 'jpeg'], mime: 'image/jpeg', slot: 'image' },
  png: { exts: ['png'], mime: 'image/png', slot: 'image' },
  gif: { exts: ['gif'], mime: 'image/gif', slot: 'image' },
  mp4: { exts: ['mp4'], mime: 'video/mp4', slot: 'video' },
};

/** <input type="file" accept> 값 */
export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif';
export const VIDEO_ACCEPT = '.mp4,video/mp4';

/** 서명 확인에 필요한 앞부분 바이트 수 */
export const SNIFF_BYTES = 16;

// MP4의 ftyp 상자 브랜드 — 안드로이드 폰은 주로 isom·mp42. 'qt  '(아이폰 MOV)와 HEIC 사진(heic·mif1) 등은 제외
const MP4_BRANDS = new Set(['isom', 'iso2', 'iso3', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'mmp4', 'M4V ', 'MSNV', 'dash', '3gp4', '3gp5', '3gp6']);

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** 파일 앞부분 바이트로 실제 형식 판별 — 확장자만 바꾼 파일(예: 악성코드.exe → 사진.jpg)을 걸러냄 */
export function sniffKind(b: Uint8Array): FileKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'png';
  if (b.length >= 6 && /^GIF8[79]a$/.test(ascii(b, 0, 6))) return 'gif';
  if (b.length >= 12 && ascii(b, 4, 8) === 'ftyp' && MP4_BRANDS.has(ascii(b, 8, 12))) return 'mp4';
  return null;
}

export const extOf = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

/**
 * 파일 1개 검사 — 확장자 허용 목록, 용량, 실제 내용(서명)이 허용 형식인지.
 * 문제가 없으면 형식(FileKind), 있으면 사용자에게 보여 줄 문구
 */
export function checkFile(name: string, size: number, head: Uint8Array, slot: 'image' | 'video'): { kind: FileKind } | { error: string } {
  const ext = extOf(name);
  const byExt = (Object.keys(FILE_RULES) as FileKind[]).find((k) => FILE_RULES[k].slot === slot && FILE_RULES[k].exts.includes(ext));
  const label = slot === 'image' ? 'JPG, PNG, GIF 이미지' : 'MP4 동영상';
  if (!byExt) return { error: `${label}만 첨부할 수 있습니다.` };
  const maxMb = slot === 'image' ? MAX_FILE_MB : MAX_VIDEO_MB;
  if (size <= 0) return { error: '빈 파일은 첨부할 수 없습니다.' };
  if (size > maxMb * 1024 * 1024) return { error: `${maxMb}MB 이하의 파일만 첨부할 수 있습니다.` };
  // 실제 내용이 허용 형식이 아니면 거부. 허용 형식끼리 확장자만 다른 경우(PNG인데 .jpg)는 받되 실제 형식으로 저장
  const real = sniffKind(head);
  if (!real || FILE_RULES[real].slot !== slot) return { error: `파일 내용이 ${label} 형식이 아닙니다. 확장자를 바꾼 파일은 첨부할 수 없습니다.` };
  return { kind: real };
}

/* ── 새니타이저 — 고객이 입력한 글에서 스크립트·HTML 태그 제거 ── */

// 보이지 않는 문자: 제어 문자, 폭 없는 공백, 글자 방향을 뒤집는 문자(화면과 실제 내용을 다르게 보이게 하는 데 쓰임)
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;
// 내용까지 통째로 지울 위험 태그 (닫는 태그가 없으면 끝까지)
const DANGEROUS_BLOCK = /<\s*(script|style|iframe|frame|object|embed|applet|svg|math|template|noscript|xml)\b[\s\S]*?(?:<\s*\/\s*\1\s*>|$)/gi;
// 그 밖의 모든 태그·주석 (<b>, </div>, <img onerror=…>, <!-- -->, <?php …?>)
const ANY_TAG = /<\s*[/!?]?\s*[a-z][^<>]*>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>/gi;

/**
 * 평문 정리 — 저장 전에 서버에서 모든 입력칸에 적용.
 * 문의 글은 서식 없는 평문만 받으므로 HTML을 '허용 목록'으로 거르지 않고 태그를 전부 없앤다.
 * 화면에 보일 때는 React가 한 번 더 문자로 바꿔(이스케이프) 보여 주므로 남은 '<' 한 글자는 실행되지 않는다.
 */
export function sanitizeText(input: string, { multiline = false, max }: { multiline?: boolean; max?: number } = {}): string {
  let s = input.normalize('NFC').replace(/\r\n?/g, '\n');
  if (!multiline) s = s.replace(/[\n\t]+/g, ' ');
  s = s.replace(INVISIBLE, '');
  // 태그를 지운 결과로 새 태그가 생기는 경우(<scr<script>ipt>)까지 없어질 때까지 반복
  for (let prev = ''; prev !== s; ) {
    prev = s;
    s = s.replace(DANGEROUS_BLOCK, '').replace(ANY_TAG, '');
  }
  s = multiline ? s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : s.replace(/\s{2,}/g, ' ').trim();
  return max ? s.slice(0, max) : s;
}

/* ── 입력값 검사 — 브라우저·서버 공용 ── */

export type Field = 'name' | 'phone' | 'email' | 'sido' | 'products' | 'size' | 'message' | 'password' | 'captcha' | 'agree';
export type Errors = Partial<Record<Field, string>>;
/** 화면 순서 — 첫 번째 오류 칸으로 포커스를 보낼 때 씀 */
export const FIELD_ORDER: Field[] = ['name', 'phone', 'email', 'sido', 'products', 'size', 'message', 'password', 'captcha', 'agree'];

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

export function validateInquiry(fd: FormData): Errors {
  const e: Errors = {};
  const raw = (k: string) => {
    const v = fd.get(k);
    return typeof v === 'string' ? v : '';
  };
  const str = (k: string) => raw(k).trim();

  const name = sanitizeText(raw('name'));
  if (!name) e.name = '업체명 또는 이름을 입력해 주세요.';
  else if (name.length > LIMITS.name) e.name = `${LIMITS.name}자 이내로 입력해 주세요.`;

  const phone = str('phone').replace(/-/g, '');
  if (!phone) e.phone = '연락처를 입력해 주세요.';
  else if (!/^\d{7,8}$/.test(phone) || !PHONE_PREFIX.includes(str('phonePrefix'))) e.phone = '앞자리를 뺀 숫자 7~8자리로 입력해 주세요.';

  const email = str('email');
  if (email && (email.length > LIMITS.email || !EMAIL.test(email))) e.email = '이메일 형식을 확인해 주세요.';

  if (!SIDO.includes(str('sido'))) e.sido = '설치 지역(시·도)을 선택해 주세요.';

  const products = fd.getAll('products');
  if (products.length === 0) e.products = '제품을 하나 이상 선택해 주세요.';
  else if (!products.every((p) => typeof p === 'string' && Object.prototype.hasOwnProperty.call(PRODUCT_LABELS, p))) e.products = '제품을 다시 선택해 주세요.';

  const sizeOk = (v: string) => v === '' || new RegExp(`^\\d{1,${LIMITS.size}}$`).test(v);
  const qty = str('qty');
  if (!sizeOk(str('width')) || !sizeOk(str('height')) || (qty !== '' && !(/^\d{1,4}$/.test(qty) && Number(qty) >= 1))) {
    e.size = '설치 규격은 숫자만 입력해 주세요.';
  }

  const message = sanitizeText(raw('message'), { multiline: true });
  if (!message) e.message = '문의 내용을 입력해 주세요.';
  else if (message.length > LIMITS.message) e.message = `${LIMITS.message.toLocaleString()}자 이내로 입력해 주세요.`;

  const pw = raw('password');
  if (pw.length < LIMITS.passwordMin) e.password = `비밀번호를 ${LIMITS.passwordMin}자 이상 입력해 주세요.`;
  else if (pw.length > LIMITS.passwordMax) e.password = `비밀번호는 ${LIMITS.passwordMax}자 이내로 입력해 주세요.`;

  const captcha = str('captcha');
  if (!captcha) e.captcha = '그림에 보이는 문자를 입력해 주세요.';
  else if (captcha.length > LIMITS.captcha) e.captcha = '그림에 보이는 문자를 다시 확인해 주세요.';

  if (!fd.get('agree')) e.agree = '개인정보 수집·이용에 동의해 주세요.';
  return e;
}

/** 서버 응답 형식 */
export type SubmitResult = { ok: true } | { ok: false; message: string; errors?: Errors; captchaExpired?: boolean };
