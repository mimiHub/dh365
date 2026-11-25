import type { BoardKey, InquiryStatus } from './rules';

/** 관리자 화면에 내려 주는 문의 모양 (서버 → 관리자 브라우저). 관리자는 로그인했으므로 이름·연락처를 가리지 않음 */

export interface AdminInquiryRow {
  id: number;
  title: string;
  name: string;
  phone: string;
  status: InquiryStatus;
  files: number;
  createdAt: number;
}

export interface AdminInquiryFile {
  id: number;
  kind: 'image' | 'video';
  name: string;
  size: number;
}

export interface AdminInquiry extends AdminInquiryRow {
  board: BoardKey;
  email: string;
  region: string;
  products: string[];
  size: string;
  message: string;
  attachments: AdminInquiryFile[];
  /** 정리된 HTML (허용 태그만) */
  answer: string | null;
  answeredAt: number | null;
}
