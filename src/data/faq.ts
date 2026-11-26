// 자주 묻는 질문 — 글은 DB(faqs 테이블)에 있고 관리자 > FAQ 관리에서 편집. 여기는 분류·입력 규칙(브라우저·서버 공용)

export type FaqCategory = 'product' | 'inquiry' | 'service';

export const FAQ_CATEGORIES: { value: FaqCategory; label: string }[] = [
  { value: 'product', label: '제품' },
  { value: 'inquiry', label: '견적·문의' },
  { value: 'service', label: '시공·사후관리' },
];

export const isFaqCategory = (v: unknown): v is FaqCategory => FAQ_CATEGORIES.some((c) => c.value === v);
export const faqCategoryLabel = (c: FaqCategory) => FAQ_CATEGORIES.find((x) => x.value === c)?.label ?? '';

/** 사용자 화면용 — 숨긴 글은 서버에서 빼고 넘김 */
export interface FaqItem {
  id: number;
  category: FaqCategory;
  q: string;
  a: string; // 줄바꿈(\n) 그대로 표시
}

/** 관리자 화면용 */
export interface AdminFaqRow extends FaqItem {
  hidden: boolean;
  createdAt: number;
}

export const FAQ_MAX_QUESTION = 200;
export const FAQ_MAX_ANSWER = 5000;

export type FaqField = 'category' | 'question' | 'answer';
export type FaqErrors = Partial<Record<FaqField, string>>;

/** 입력 검사 — 브라우저는 편의용, 실제 차단은 서버(Server Action)에서 같은 함수로 */
export function validateFaq(v: { category: unknown; question: string; answer: string }): FaqErrors {
  const e: FaqErrors = {};
  if (!isFaqCategory(v.category)) e.category = '분류를 선택해 주세요.';
  if (!v.question.trim()) e.question = '제목을 입력해 주세요.';
  else if (v.question.length > FAQ_MAX_QUESTION) e.question = `제목은 ${FAQ_MAX_QUESTION}자 이내로 입력해 주세요.`;
  if (!v.answer.trim()) e.answer = '내용을 입력해 주세요.';
  else if (v.answer.length > FAQ_MAX_ANSWER) e.answer = `내용은 ${FAQ_MAX_ANSWER.toLocaleString()}자 이내로 입력해 주세요.`;
  return e;
}
