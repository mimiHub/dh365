import 'server-only';
import type Database from 'better-sqlite3';

/** 자료실 테이블·기존 글 이관 — db.ts가 DB를 처음 열 때 부름 (db.ts를 불러오지 않아 서로 물고 물리지 않음) */

export const LIBRARY_SCHEMA = `
  -- 자료실 글 (category: spec 시방서·도면 / press 보도자료 / law 관련법규 / video 동영상자료, hidden: 고객 화면에서 숨김)
  CREATE TABLE IF NOT EXISTS library_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL CHECK (category IN ('spec', 'press', 'law', 'video')),
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL DEFAULT '',
    hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    views INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS library_posts_order ON library_posts (category, created_at DESC, id DESC);
  -- 첨부 — 실제 파일은 공개 폴더 밖(UPLOAD_DIR/library)에 무작위 이름으로 저장
  CREATE TABLE IF NOT EXISTS library_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES library_posts(id) ON DELETE CASCADE,
    original_name TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS library_files_post ON library_files (post_id, id);
  -- 보도자료 신문기사 링크 (sort: 화면 순서)
  CREATE TABLE IF NOT EXISTS library_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES library_posts(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    sort INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS library_links_post ON library_links (post_id, sort);
  -- 보도자료 본문 이미지 — 편집 중에 먼저 올리고(post_id 없음) 글을 저장할 때 글에 연결.
  -- 글에 연결되지 않은 채 하루가 지난 이미지는 다음 업로드 때 지움. 글을 지우면 연결된 이미지 기록·파일도 지움
  CREATE TABLE IF NOT EXISTS library_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER REFERENCES library_posts(id) ON DELETE SET NULL,
    stored_path TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS library_images_post ON library_images (post_id);
`;

/**
 * 기존 홈페이지(dh365.co.kr) 자료실 — 시방서·일람표 및 설계도면 12건 (2026.11 기준, 번호·조회수 원본 그대로).
 * 본문·첨부는 옮기지 못해 비어 있음 → 관리자가 [수정]에서 파일을 올림.
 * 보도자료·관련법규·동영상자료는 원본 글 목록을 확보하지 못해 비어 있음
 */
const LEGACY: { id: number; title: string; views: number }[] = [
  { id: 12, title: '투시형 철재방화셔터 상세도', views: 730 },
  { id: 11, title: '방화셔터(스크린) 설치상세도 및 셔터 일람표 참고도면', views: 1967 },
  { id: 10, title: '방화셔터 설치를 위한 가이드레일 설치 개념도', views: 1142 },
  { id: 9, title: '방화셔터 배관배선 구분도', views: 540 },
  { id: 8, title: '방화셔터 인정서', views: 576 },
  { id: 7, title: '연동제어기 결선 상세도', views: 583 },
  { id: 6, title: '독씰(DOCK SEAL) 시방서 및 상세도', views: 280 },
  { id: 5, title: '독레벨러(DOCK LEVELER) 시방서 및 상세도', views: 298 },
  { id: 4, title: '오버헤드도어 시방서 및 상세도', views: 471 },
  { id: 3, title: '무기둥스크린방화셔터 시방서 및 상세도', views: 993 },
  { id: 2, title: '철재방화셔터 시방서 및 상세도[2022]', views: 1290 },
  { id: 1, title: '스크린방화셔터 시방서 및 상세도[2022]', views: 1142 },
];

/** db.ts가 부름 — 이미 테이블이 있었으면 기존 글을 다시 넣지 않음 (관리자가 다 지워도 다시 채우지 않게) */
export function createLibraryTables(db: Database.Database) {
  const existed = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'library_posts'").get();
  db.exec(LIBRARY_SCHEMA);
  if (existed) return;
  // 원본 등록일을 모르므로 이관한 날짜로 넣되, 번호가 클수록 최근 글이 되게 1초씩 차이를 둠
  const now = Date.now();
  const insert = db.prepare("INSERT INTO library_posts (id, category, title, body, hidden, views, created_at, updated_at) VALUES (?, 'spec', ?, '', 0, ?, ?, ?)");
  db.transaction(() => {
    for (const p of LEGACY) {
      const at = now - (100 - p.id) * 1000;
      insert.run(p.id, p.title, p.views, at, at);
    }
  })();
}
