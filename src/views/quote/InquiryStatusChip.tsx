import { INQUIRY_STATUS_LABEL, type InquiryStatus } from '@/lib/inquiry/rules';
import { StatusChip } from '../../components/page';

/** 문의 처리 상태 칩 — 접수(회색) · 확인중(블루 테두리) · 답변완료(연블루). 목록·상세 공용 */
export function InquiryStatusChip({ status }: { status: InquiryStatus }) {
  return (
    <StatusChip progress={status === 'checking'} done={status === 'answered'}>
      {INQUIRY_STATUS_LABEL[status]}
    </StatusChip>
  );
}
