import 'server-only';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { hashPassword } from './password';

/**
 * 관리자 DB — SQLite 파일 하나 (기본 data/admin.db, ADMIN_DB_PATH로 변경).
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
  `);
  seed(db);
  return db;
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
