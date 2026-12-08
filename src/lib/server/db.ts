import 'server-only';
import Database from 'better-sqlite3';
import { chmodSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createCasesTables } from './casesSchema';
import { createLibraryTables } from './librarySchema';
import { createNoticeTables } from './noticeSchema';
import { FAQ_SEED } from './faqSeed';
import { hashPasswordSync } from './password';

/**
 * 사이트 DB(관리자·견적문의·공지사항·FAQ·자료실·시공사례) — SQLite 파일 하나 (기본 data/admin.db, ADMIN_DB_PATH로 변경).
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
  // DB에는 고객 개인정보가 있으므로 서버의 다른 계정이 읽지 못하게 — 폴더 0700, 파일 0600
  // (SQLite는 -wal·-shm 파일을 DB 파일과 같은 권한으로 만듦. 폴더 권한은 새로 만들 때만 적용)
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new Database(file);
  try {
    chmodSync(file, 0o600);
  } catch (err) {
    console.warn('[db] 파일 권한을 바꾸지 못했습니다', err);
  }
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
  // 로그인 세션 버전 — 비밀번호를 바꾸면 1 올려서 그 전에 발급한 로그인 쿠키를 모두 무효로 (2026-12-08 추가)
  if (!cols('admins').has('session_version')) db.exec('ALTER TABLE admins ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0');
  // 로그아웃한 쿠키 목록(만료 전까지) · 서버 비밀값 (2026-12-08 추가)
  db.exec(`
    CREATE TABLE IF NOT EXISTS revoked_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_secrets (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

/**
 * FAQ (2026-11-26 추가) — 테이블이 없을 때만 만들고 기존 글(faqSeed)을 한 번 넣음.
 * 관리자가 글을 다 지워도 다시 채워지지 않도록 '테이블을 새로 만든 경우'에만 넣는다
 */
function createFaqs(db: Database.Database) {
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'faqs'").get()) return;
  db.transaction(() => {
    db.exec(`
      CREATE TABLE faqs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL CHECK (category IN ('product', 'inquiry', 'service')),
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        hidden INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX faqs_created ON faqs (created_at);
    `);
    // 목록이 등록일 최신순이므로 위에 있던 글일수록 늦은 시각 → 예전 화면 순서 그대로
    const now = Date.now();
    const insert = db.prepare('INSERT INTO faqs (category, question, answer, hidden, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
    FAQ_SEED.forEach((f, i) => {
      const at = now - i * 1000;
      insert.run(f.category, f.question, f.answer, f.hidden ? 1 : 0, at, at);
    });
  })();
}

/** 초기 비밀번호 최소 길이 — 관리자 비밀번호 규칙(MIN_PASSWORD, src/views/admin/constants.ts)과 같게 */
const MIN_INITIAL_PASSWORD = 8;
const EXAMPLE_PASSWORDS = ['change-me-please'];

function seed(db: Database.Database) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number };
  if (count > 0) return;
  const { ADMIN_ID, ADMIN_EMAIL, ADMIN_INITIAL_PASSWORD } = process.env;
  if (!ADMIN_ID || !ADMIN_EMAIL || !ADMIN_INITIAL_PASSWORD) {
    throw new Error('관리자 계정이 없습니다. .env에 ADMIN_ID / ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD를 설정하세요 (.env.example 참고).');
  }
  // 약한 초기 비밀번호로 관리자가 만들어지지 않게 — 짧거나 .env.example의 예시값 그대로면 시작하지 않음
  if (ADMIN_INITIAL_PASSWORD.length < MIN_INITIAL_PASSWORD || EXAMPLE_PASSWORDS.includes(ADMIN_INITIAL_PASSWORD)) {
    throw new Error(`.env의 ADMIN_INITIAL_PASSWORD를 예시값이 아닌 ${MIN_INITIAL_PASSWORD}자 이상의 추측하기 어려운 값으로 바꾸세요.`);
  }
  const now = Date.now();
  db.prepare('INSERT INTO admins (login_id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(
    ADMIN_ID,
    ADMIN_EMAIL,
    hashPasswordSync(ADMIN_INITIAL_PASSWORD),
    now,
    now,
  );
}

/** 이 파일이 (다시) 읽힌 뒤 칸·테이블 추가를 확인했는지 — dev에서 코드를 고치면 연결은 남고 이 값만 초기화됨 */
let schemaChecked = false;

/** 처음 만든 뒤 비밀번호를 한 번도 바꾸지 않았는지 — 비밀번호 재설정 때만 updated_at이 바뀜 */
export function usesInitialPassword(adminId: number): boolean {
  const row = getDb().prepare('SELECT updated_at = created_at AS same FROM admins WHERE id = ?').get(adminId) as { same: 0 | 1 } | undefined;
  return row?.same === 1;
}

/** dev 서버의 코드 교체(HMR) 때 연결이 쌓이지 않도록 전역에 하나만 둠 */
export function getDb(): Database.Database {
  store.__dhAdminDb ??= open();
  if (!schemaChecked) {
    migrate(store.__dhAdminDb);
    createFaqs(store.__dhAdminDb);
    createNoticeTables(store.__dhAdminDb); // 공지사항 (2026-11-26 추가)
    createLibraryTables(store.__dhAdminDb); // 자료실 (2026-11-26 추가)
    createCasesTables(store.__dhAdminDb); // 시공사례 (2026-11-30 추가)
    schemaChecked = true;
  }
  return store.__dhAdminDb;
}
