// 시공사례 — 브라우저(관리자 편집 화면·고객 화면)와 서버가 함께 쓰는 규칙·모양.
// 브라우저 검사는 편의용이고 실제 차단은 서버(src/lib/server/cases.ts)에서 다시 한다 (docs/security-guide.md)

import { PRODUCTS } from '@/data/site';

/* ── 분류 (고정 6개 — 제품 분류와 같은 key) ── */

export type CaseKey = 'steel' | 'screen' | 'smoke' | 'wired' | 'wind' | 'security';

// 탭·메뉴 순서 (2026-12-16 고객 요청: 방범셔터 다음에 제연스크린·망입유리)
export const CASE_KEYS: CaseKey[] = ['steel', 'screen', 'wind', 'security', 'smoke', 'wired'];

/** 시공사례에서만 다르게 부르는 분류 이름 (2026-12-18 요청) */
const CASE_NAMES: Partial<Record<CaseKey, string>> = { wind: '단열/내풍압' };

/** 분류(탭) — 이름은 제품 소개(PRODUCTS)와 같은 이름, CASE_NAMES에 있으면 그 이름 */
export const CASE_CATEGORIES: { key: CaseKey; name: string }[] = CASE_KEYS.map((key) => ({ key, name: CASE_NAMES[key] ?? PRODUCTS.find((p) => p.key === key)?.name ?? key }));

export const isCaseKey = (v: unknown): v is CaseKey => typeof v === 'string' && (CASE_KEYS as string[]).includes(v);
export const caseCategoryName = (key: string) => CASE_CATEGORIES.find((c) => c.key === key)?.name ?? '';

/* ── 입력 한도 ── */

export const CASE_LIMITS = { title: 100 } as const;
export const CASE_MAX_IMAGES = 30;
export const CASE_MAX_IMAGE_MB = 5;
export const CASE_IMAGE_ACCEPT = '.jpg,.jpeg,.png';
export const CASE_IMAGE_LABEL = 'JPG, PNG';

const ext = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '');

/** 사진 1차 검사 — 확장자·용량만 */
export function precheckCaseImage(name: string, size: number): string | null {
  if (!['jpg', 'jpeg', 'png'].includes(ext(name))) return `${CASE_IMAGE_LABEL} 사진만 올릴 수 있습니다.`;
  if (size <= 0) return '빈 파일은 올릴 수 없습니다.';
  if (size > CASE_MAX_IMAGE_MB * 1024 * 1024) return `${CASE_MAX_IMAGE_MB}MB 이하의 사진만 올릴 수 있습니다.`;
  return null;
}

/* ── 서버 → 화면으로 내려 주는 모양 ── */

export interface CaseImage {
  id: number;
  src: string;
}

export interface CaseItem {
  id: number;
  category: CaseKey;
  /** 현장명 */
  title: string;
  /** 숨김 — 고객 화면에 보이지 않음 (관리자에게만 의미 있음) */
  hidden: boolean;
  /** 화면 순서대로 — 첫 장이 대표 사진(목록 카드) */
  images: CaseImage[];
  createdAt: number;
}

/** 관리자 사진 올리기 응답 */
export type CaseImageResult = { ok: true; id: number; src: string } | { ok: false; message: string };

/* ── 주소 ── */

export const casesPath = (key?: string) => (key ? `/cases/${key}` : '/cases');
export const caseImagePath = (imageId: number) => `/cases/images/${imageId}`;
export const ADMIN_CASES_PATH = '/admin/cases';
