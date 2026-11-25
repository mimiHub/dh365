import { cx } from '../ui';
import s from './RichContent.module.css';

/**
 * 에디터로 쓴 글(HTML) 보여 주기 — 답변 등.
 * ⚠ html은 반드시 서버에서 sanitizeAnswerHtml()(허용 태그만 남김)을 거친 값만 넘긴다 (docs/security-guide.md).
 * 고객이 입력한 글은 이 컴포넌트를 쓰지 않고 평문으로 보여 준다.
 */
export function RichContent({ html, className }: { html: string; className?: string }) {
  return <div className={cx(s.rich, className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
