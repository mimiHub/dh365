import 'server-only';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { hashPassword } from './password';

/**
 * 사이트 DB(관리자·견적문의) — SQLite 파일 하나 (기본 data/admin.db, ADMIN_DB_PATH로 변경).
 * 처음 열 때 테이블을 만들고, 관리자 계정이 없으면 .env의 ADMIN_ID / ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD로 한 번 만든다.
 */

export interface AdminRow {
  id: number;
  login_id: string;
  email: string;
  password_hash: string;
}

const store = globalThis as typeof globalThis & { __dhAdminDb?: Database.Database };

function open(): Database.Database {
  const file = path.resolve(/*turbopackIgnore: true*/ process.env.ADMIN_DB_PATH || 'data/admin.db');
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      login_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      find_id_sent_at INTEGER,
      reset_sent_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    );

    -- 견적·설계문의 (status: received 접수 / checking 확인중 / answered 답변완료)
    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board TEXT NOT NULL CHECK (board IN ('quote', 'design')),
      status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'checking', 'answered')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      sido TEXT NOT NULL,
      sigungu TEXT,
      products TEXT NOT NULL,
      width TEXT,
      height TEXT,
      qty INTEGER,
      message TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      ip_hash TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS inquiries_board ON inquiries (board, id);
    -- 첨부 파일 — 실제 파일은 공개 폴더 밖(UPLOAD_DIR)에 무작위 이름으로 저장
    CREATE TABLE IF NOT EXISTS inquiry_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_id INTEGER NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
      original_name TEXT NOT NULL,
      stored_path TEXT NOT NULL,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    -- 캡차 — 정답은 해시로만, 한 번 쓰면 삭제
    CREATE TABLE IF NOT EXISTS captchas (
      id_hash TEXT PRIMARY KEY,
      answer_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    -- 요청 횟수 제한 기록 (key = 용도:IP 해시)
    CREATE TABLE IF NOT EXISTS rate_events (
      key TEXT NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS rate_events_key ON rate_events (key, at);
  `);
  migrate(db);
  seed(db);
  return db;
}

/** 이미 만들어진 테이블에 나중에 추가한 칸 — 없으면 추가 */
function migrate(db: Database.Database) {
  const cols = (table: string) => new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
  const inquiry = cols('inquiries');
  // 담당자 답변 (관리자 화면에서 저장 — 2026-11-25 추가)
  if (!inquiry.has('answer')) db.exec('ALTER TABLE inquiries ADD COLUMN answer TEXT');
  if (!inquiry.has('answered_at')) db.exec('ALTER TABLE inquiries ADD COLUMN answered_at INTEGER');
}

function seed(db: Database.Database) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number };
  if (count > 0) return;
  const { ADMIN_ID, ADMIN_EMAIL, ADMIN_INITIAL_PASSWORD } = process.env;
  if (!ADMIN_ID || !ADMIN_EMAIL || !ADMIN_INITIAL_PASSWORD) {
    throw new Error('관리자 계정이 없습니다. .env에 ADMIN_ID / ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD를 설정하세요 (.env.example 참고).');
  }
  const now = Date.now();
  db.prepare('INSERT INTO admins (login_id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(
    ADMIN_ID,
    ADMIN_EMAIL,
    hashPassword(ADMIN_INITIAL_PASSWORD),
    now,
    now,
  );
}

/** dev 서버의 코드 교체(HMR) 때 연결이 쌓이지 않도록 전역에 하나만 둠 */
export function getDb(): Database.Database {
  store.__dhAdminDb ??= open();
  return store.__dhAdminDb;
}
