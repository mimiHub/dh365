import 'server-only';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { CASES_SEED } from './casesSeed';

/** 시공사례 테이블 — db.ts가 DB를 처음 열 때 부름 (db.ts를 불러오지 않아 서로 물고 물리지 않음) */

export const CASES_SCHEMA = `
  -- 시공사례 (category: 제품 분류 6개, hidden: 고객 화면에서 숨김, sort: 화면 순서 — 작을수록 앞)
  CREATE TABLE IF NOT EXISTS case_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL CHECK (category IN ('steel', 'screen', 'smoke', 'wired', 'wind', 'security')),
    title TEXT NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
    sort INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS case_posts_order ON case_posts (sort, id);
  -- 현장 사진 — 편집 중에 먼저 올리고(case_id 없음) 사례를 저장할 때 연결. sort: 사례 안 사진 순서(0이 대표 사진).
  -- 사례에 연결되지 않은 채 하루가 지난 사진은 다음 업로드 때 지움. 실제 파일은 공개 폴더 밖(UPLOAD_DIR/cases)에 무작위 이름으로 저장
  CREATE TABLE IF NOT EXISTS case_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER REFERENCES case_posts(id) ON DELETE SET NULL,
    stored_path TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS case_images_case ON case_images (case_id, sort);
  -- 한 번만 하는 작업(기존 데이터 이전 등)을 했는지 표시
  CREATE TABLE IF NOT EXISTS app_flags (
    key TEXT PRIMARY KEY,
    done_at INTEGER NOT NULL
  );
`;

const SEED_FLAG = 'cases-legacy-v1';

/** db.ts가 부름 — 테이블을 만들고, 이 DB에서 아직 안 했으면 기존 시공사례 27건을 넣음 */
export function createCasesTables(db: Database.Database) {
  db.exec(CASES_SCHEMA);
  if (db.prepare('SELECT 1 FROM app_flags WHERE key = ?').get(SEED_FLAG)) return;
  seedLegacyCases(db);
}

/**
 * 기존 시공사례 이전 — DB마다 한 번만 (app_flags 표시). 관리자가 사례를 다 지워도 다시 채우지 않는다.
 * 사진은 public/images에서 업로드 폴더(UPLOAD_DIR/cases/images/YYYY-MM)로 무작위 이름으로 복사.
 * 이 시점에 등록된 사례보다 뒤에 붙는다
 */
function seedLegacyCases(db: Database.Database) {
  // uploadRoot()(inquiry.ts)와 같은 규칙 — inquiry.ts는 db.ts를 불러오므로 여기서 직접 계산
  const root = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || 'data/uploads');
  const src = path.resolve(/*turbopackIgnore: true*/ 'public/images');
  const now = Date.now();
  const rel = path.join(/*turbopackIgnore: true*/ 'cases', 'images', new Date(now).toISOString().slice(0, 7));
  mkdirSync(path.join(/*turbopackIgnore: true*/ root, rel), { recursive: true, mode: 0o700 });

  // 파일을 먼저 복사하고, DB 저장이 실패하면 복사한 파일을 지움
  const copied: string[] = [];
  const rows = CASES_SEED.map((c) => ({
    ...c,
    files: c.images.flatMap((name) => {
      const from = path.join(/*turbopackIgnore: true*/ src, name);
      if (!existsSync(from)) {
        console.warn('[cases] seed image missing', name);
        return [];
      }
      const ext = name.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
      const to = path.join(/*turbopackIgnore: true*/ rel, `${randomUUID()}.${ext}`);
      const abs = path.join(/*turbopackIgnore: true*/ root, to);
      copyFileSync(from, abs);
      copied.push(abs);
      return [{ rel: to, mime: ext === 'png' ? 'image/png' : 'image/jpeg', size: statSync(abs).size }];
    }),
  }));

  try {
    db.transaction(() => {
      const { m } = db.prepare('SELECT MAX(sort) AS m FROM case_posts').get() as { m: number | null };
      const base = (m ?? -1) + 1;
      const post = db.prepare('INSERT INTO case_posts (category, title, hidden, sort, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?)');
      const img = db.prepare('INSERT INTO case_images (case_id, stored_path, mime, size, sort, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      rows.forEach((c, i) => {
        const at = now - i * 1000; // 위에 있던 사례일수록 최근 등록일
        const id = Number(post.run(c.category, c.title, base + i, at, at).lastInsertRowid);
        c.files.forEach((f, j) => img.run(id, f.rel, f.mime, f.size, j, at));
      });
      db.prepare('INSERT INTO app_flags (key, done_at) VALUES (?, ?)').run(SEED_FLAG, now);
    })();
  } catch (err) {
    for (const abs of copied) {
      try {
        unlinkSync(abs);
      } catch {
        /* 이미 없음 */
      }
    }
    throw err;
  }
}
