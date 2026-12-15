import 'server-only';
import { COMPANY } from '@/data/site';
import { PRODUCT_LABELS, sanitizeText, type BoardKey } from '@/lib/inquiry/rules';
import { sendMail } from './mail';

/**
 * 새 견적·설계문의 알림 메일 — 고객이 글을 남기면 회사 메일(기본 dh365@dh365.co.kr)로 보냄 (견적 2026-12-04, 설계 2026-12-15 고객 요청)
 * 받는 주소는 .env의 INQUIRY_NOTIFY_TO로 바꿀 수 있음. 실제 발송은 SMTP_* 설정이 있어야 하고, 없으면 서버 콘솔에 출력(mail.ts)
 * 문의 본문·첨부·비밀번호는 메일에 넣지 않음 — 관리자 화면에서 확인
 */
export async function notifyNewInquiry({ board, id, fd, origin }: { board: BoardKey; id: number; fd: FormData; origin: string }) {
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === 'string' ? sanitizeText(v, { max: 100 }) : '';
  };
  const products = fd
    .getAll('products')
    .map((p) => (typeof p === 'string' && p in PRODUCT_LABELS ? PRODUCT_LABELS[p as keyof typeof PRODUCT_LABELS] : ''))
    .filter(Boolean)
    .join(', ');
  const size = [str('width') && `폭 ${str('width')}`, str('height') && `높이 ${str('height')}`, str('qty') && `수량 ${str('qty')}`].filter(Boolean).join(' / ');
  const label = board === 'quote' ? '견적문의' : '설계문의';

  await sendMail({
    to: process.env.INQUIRY_NOTIFY_TO || COMPANY.email,
    subject: `[대한방화] 새 ${label}가 등록되었습니다 — ${str('name')}`,
    text: [
      `홈페이지에 새 ${label}가 등록되었습니다.`,
      '',
      `이름: ${str('name')}`,
      `연락처: ${str('phonePrefix')}-${str('phone').replace(/\D/g, '')}`,
      `지역: ${[str('sido'), str('sigungu')].filter(Boolean).join(' ')}`,
      `제품: ${products}`,
      size ? `규격: ${size}` : null,
      '',
      `내용과 첨부 파일은 관리자 화면에서 확인해 주세요: ${process.env.SITE_URL || process.env.APP_URL || origin}/admin/${board}/${id}`,
    ]
      .filter((line) => line !== null)
      .join('\n'),
  });
}
