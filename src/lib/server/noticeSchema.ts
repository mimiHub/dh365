import 'server-only';
import type Database from 'better-sqlite3';

/** 공지사항 테이블·기존 글 이관 — db.ts가 DB를 처음 열 때 부름 (db.ts를 불러오지 않아 서로 물고 물리지 않음) */

/* ── 테이블 ── */

export const NOTICE_SCHEMA = `
  -- 공지사항 (pinned: 목록 상단 고정, hidden: 고객 화면에서 숨김)
  CREATE TABLE IF NOT EXISTS notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
    hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    views INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS notices_order ON notices (pinned DESC, created_at DESC, id DESC);
  -- 공지 첨부 — 실제 파일은 공개 폴더 밖(UPLOAD_DIR/notice)에 무작위 이름으로 저장
  CREATE TABLE IF NOT EXISTS notice_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    notice_id INTEGER NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
    original_name TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS notice_files_notice ON notice_files (notice_id, id);
`;

/** 기존 홈페이지(dh365.co.kr) 공지 — notices 테이블을 처음 만들 때 한 번만 넣음 (번호는 원본 그대로, 7번은 광고성 답글이라 제외) */
const LEGACY: { id: number; title: string; views: number; pinned?: boolean; body?: string }[] = [
  {
    id: 9,
    pinned: true,
    title: '방화셔터(스크린) 대형화(12m x 8.5m) 인정서 발급 안내',
    views: 1576,
    body: '방화스크린셔터의 인정 사이즈를 기존 8,000 × 4,000mm에서 최대 12,000 × 8,500mm로 상향하여, 2025년 3월 인정서를 발급받았습니다.\n철재방화셔터는 기존 인정 사이즈를 유지합니다.\n\n대형 개구부 현장의 설계·견적 문의는 견적문의 게시판이나 대표번호로 연락 주세요.',
  },
  { id: 8, title: '대형방화셔터 인정서 발급 안내', views: 45 },
  { id: 6, title: '대표이사 과학기술정보통신부장관상 포상', views: 437 },
  { id: 5, title: '방화셔터(스크린) SIZE 12m x 8.5m 상향', views: 826 },
  { id: 4, title: '방화셔터 인정 승인 관련', views: 397 },
  { id: 3, title: '일체형 방화셔터 사용 전면 금지[시행 2020.1.30]', views: 182 },
  { id: 2, title: "갑자기 내려온 방화셔터… 목 눌린 9살 '의식불명'", views: 189 },
  { id: 1, title: '방화셔터 인정제도 의무화', views: 179 },
];

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** 평문 → 에디터 HTML (빈 줄 = 문단, 줄바꿈 = <br>) */
const textToHtml = (t: string) =>
  t
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** db.ts가 테이블을 만들기 직전에 부름 — 이미 테이블이 있었으면 아무것도 안 함 (관리자가 다 지워도 다시 채우지 않게) */
export function createNoticeTables(db: Database.Database) {
  const existed = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'notices'").get();
  db.exec(NOTICE_SCHEMA);
  if (existed) return;
  // 원본 등록일을 모르므로 이관한 날짜로 넣되, 번호가 클수록 최근 글이 되게 1초씩 차이를 둠
  const now = Date.now();
  const insert = db.prepare('INSERT INTO notices (id, title, body, pinned, hidden, views, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)');
  db.transaction(() => {
    for (const n of LEGACY) {
      const at = now - (100 - n.id) * 1000;
      insert.run(n.id, n.title, n.body ? textToHtml(n.body) : '', n.pinned ? 1 : 0, n.views, at, at);
    }
  })();
}
