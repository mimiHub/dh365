import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sanitizeText } from '@/lib/inquiry/rules';
import {
  NOTICE_FILE_RULES,
  NOTICE_LIMITS,
  NOTICE_MAX_FILES,
  noticeExt,
  precheckNoticeFile,
  type NoticeDetail,
  type NoticeFileInfo,
  type NoticeLink,
  type NoticeListItem,
  type NoticeSig,
} from '@/lib/notice/rules';
import { getDb } from './db';
import { inspectImage, uploadRoot } from './inquiry';
import { safeUploadPath } from './inquiryAdmin';
import { MAX_ANSWER_HTML, htmlToText, sanitizeAnswerHtml } from './richText';

/**
 * 공지사항 — 고객 화면용(숨김 제외)과 관리자용(전체) 읽기, 관리자 저장·삭제.
 * 관리자 함수(admin*)는 호출하는 쪽(page.tsx·Server Action·Route Handler)에서 반드시 관리자 로그인을 확인한 뒤 부른다.
 */

/* ── 읽기 ── */

interface Row {
  id: number;
  title: string;
  body: string;
  pinned: 0 | 1;
  hidden: 0 | 1;
  views: number;
  files: number;
  created_at: number;
  updated_at: number;
}

const SELECT = `SELECT n.*, (SELECT COUNT(*) FROM notice_files f WHERE f.notice_id = n.id) AS files FROM notices n`;
/** 목록 순서 — 공지(고정) 먼저, 그다음 등록일 최신순 */
const ORDER = 'ORDER BY n.pinned DESC, n.created_at DESC, n.id DESC';

const toItem = (r: Row): NoticeListItem => ({
  id: r.id,
  title: r.title,
  pinned: !!r.pinned,
  hidden: !!r.hidden,
  views: r.views,
  files: r.files,
  createdAt: r.created_at,
});

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

function listRows(includeHidden: boolean): Row[] {
  return getDb()
    .prepare(`${SELECT} ${includeHidden ? '' : 'WHERE n.hidden = 0'} ${ORDER}`)
    .all() as Row[];
}

function detail(r: Row): NoticeDetail {
  const attachments = getDb().prepare('SELECT id, original_name AS name, size FROM notice_files WHERE notice_id = ? ORDER BY id').all(r.id) as NoticeFileInfo[];
  // 저장할 때 정리했어도 보여 주기 직전에 한 번 더 (DB가 직접 수정된 경우 대비)
  return { ...toItem(r), html: r.body ? sanitizeAnswerHtml(r.body) : '', attachments, updatedAt: r.updated_at };
}

/** 고객 목록 — 숨김 제외 */
export function listPublicNotices(): NoticeListItem[] {
  return listRows(false).map(toItem);
}

/** 메인 '대한방화 소식' — 목록 순서로 앞에서 n건 + 본문 첫 줄 요약 */
export function latestPublicNotices(n: number): (NoticeListItem & { summary: string })[] {
  const rows = getDb().prepare(`${SELECT} WHERE n.hidden = 0 ${ORDER} LIMIT ?`).all(n) as Row[];
  return rows.map((r) => ({ ...toItem(r), summary: htmlToText(r.body.replace(/<\/(p|h2|h3|li|blockquote)>|<br\s*\/?>/gi, '\n')).split('\n').find((l) => l.trim())?.trim() ?? '' }));
}

/**
 * 고객 상세 — 숨김 글은 없는 것으로 봄. 열 때마다 조회수 +1.
 * 이전·다음 글은 고객 목록과 같은 순서에서 찾음
 */
export function openPublicNotice(id: number): { item: NoticeDetail; newer?: NoticeLink; older?: NoticeLink } | null {
  if (!validId(id)) return null;
  const db = getDb();
  const { changes } = db.prepare('UPDATE notices SET views = views + 1 WHERE id = ? AND hidden = 0').run(id);
  if (!changes) return null;
  const list = db.prepare(`SELECT n.id, n.title FROM notices n WHERE n.hidden = 0 ${ORDER}`).all() as NoticeLink[];
  const idx = list.findIndex((it) => it.id === id);
  const r = db.prepare(`${SELECT} WHERE n.id = ?`).get(id) as Row | undefined;
  if (!r || idx < 0) return null;
  return { item: detail(r), newer: list[idx - 1], older: list[idx + 1] };
}

/** 첨부 내려받기 — 숨김 글의 첨부는 관리자만 (allowHidden) */
export function getNoticeFile(fileId: number, { allowHidden = false } = {}): { abs: string; name: string; mime: string } | null {
  if (!validId(fileId)) return null;
  const f = getDb()
    .prepare('SELECT f.stored_path, f.original_name, f.mime, n.hidden FROM notice_files f JOIN notices n ON n.id = f.notice_id WHERE f.id = ?')
    .get(fileId) as { stored_path: string; original_name: string; mime: string; hidden: 0 | 1 } | undefined;
  if (!f || (f.hidden && !allowHidden)) return null;
  const abs = safeUploadPath(f.stored_path);
  return abs ? { abs, name: f.original_name, mime: f.mime } : null;
}

/* ── 관리자 ── */

export function adminListNotices(): NoticeListItem[] {
  return listRows(true).map(toItem);
}

export function adminGetNotice(id: number): NoticeDetail | null {
  if (!validId(id)) return null;
  const r = getDb().prepare(`${SELECT} WHERE n.id = ?`).get(id) as Row | undefined;
  return r ? detail(r) : null;
}

/** 숨김·공지 토글 — 바뀐 글이 없으면 false */
export function adminSetNoticeFlag(id: number, flag: 'hidden' | 'pinned', on: boolean): boolean {
  // 칸 이름은 위의 두 값 중 하나만 (SQL에 이어 붙이는 값은 허용 목록으로 제한)
  const col = flag === 'hidden' ? 'hidden' : 'pinned';
  const { changes } = getDb().prepare(`UPDATE notices SET ${col} = ?, updated_at = ? WHERE id = ?`).run(on ? 1 : 0, Date.now(), id);
  return changes > 0;
}

/** 삭제 — 글·첨부 기록을 지우고 디스크의 첨부 파일도 지움. 없으면 false */
export function adminDeleteNotice(id: number): boolean {
  const db = getDb();
  const files = db.prepare('SELECT stored_path FROM notice_files WHERE notice_id = ?').all(id) as { stored_path: string }[];
  const { changes } = db.prepare('DELETE FROM notices WHERE id = ?').run(id); // notice_files는 ON DELETE CASCADE
  if (!changes) return false;
  removeStored(files.map((f) => f.stored_path));
  return true;
}

export function removeStored(rels: string[]) {
  // DB에서 지운 뒤 파일 삭제 — 파일 삭제가 실패해도 글은 지워진 상태 (남은 파일은 로그로 확인)
  for (const rel of rels) {
    const abs = safeUploadPath(rel);
    try {
      if (abs) unlinkSync(abs);
    } catch (err) {
      console.error('[upload] file delete failed', rel, err);
    }
  }
}

/* ── 첨부 파일 서버 검사 ── */

const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
export const startsWith = (b: Buffer, sig: number[] | string) => (typeof sig === 'string' ? b.toString('latin1', 0, sig.length) === sig : sig.every((v, i) => b[i] === v));

/** ZIP 끝부분의 중앙 디렉터리 끝(EOCD) 기록이 있는지 — 앞부분만 ZIP처럼 꾸민 파일 거름 */
function hasZipEnd(b: Buffer): boolean {
  const from = Math.max(0, b.length - 65_557); // EOCD 22바이트 + 주석 최대 65,535
  return b.subarray(from).lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) >= 0;
}

/** 파일 앞부분 서명 + 확장자별 구조를 확인 — 문제가 없으면 null, 있으면 안내 문구 */
export function inspectNoticeFile(name: string, bytes: Buffer): string | null {
  const pre = precheckNoticeFile(name, bytes.length);
  if (pre) return pre;
  const ext = noticeExt(name);
  return checkDocSignature(NOTICE_FILE_RULES[ext].sig, ext, bytes);
}

/**
 * 문서·이미지 서명 확인 — 공지·자료실 첨부 공용. 문제가 없으면 null, 있으면 안내 문구
 * sig: pdf / ole(옛 오피스·HWP) / zip(새 오피스·HWPX·ZIP) / jpg / png
 */
export function checkDocSignature(sig: NoticeSig, ext: string, bytes: Buffer): string | null {
  const bad = BAD_FILE;
  switch (sig) {
    case 'pdf':
      if (!startsWith(bytes, '%PDF-') || !bytes.subarray(-2048).includes('%%EOF')) return bad;
      return null;
    case 'ole':
      // 복합 문서 머리(512바이트) + 바이트 순서 표시(FE FF)
      if (bytes.length < 512 || !startsWith(bytes, OLE) || bytes[28] !== 0xfe || bytes[29] !== 0xff) return bad;
      return null;
    case 'zip': {
      if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || !hasZipEnd(bytes)) return bad;
      // 오피스 문서는 [Content_Types].xml, HWPX는 mimetype 항목이 있어야 함 (ZIP 안의 파일 이름은 압축하지 않고 저장됨)
      if (['docx', 'xlsx', 'pptx'].includes(ext) && !bytes.includes('[Content_Types].xml')) return bad;
      if (ext === 'hwpx' && !bytes.includes('application/hwp+zip')) return bad;
      return null;
    }
    case 'jpg':
      if (!startsWith(bytes, [0xff, 0xd8, 0xff])) return bad;
      return inspectImage('jpg', bytes);
    case 'png':
      if (!startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return bad;
      return inspectImage('png', bytes);
  }
}

export const BAD_FILE = '파일 내용이 확장자와 맞지 않거나 손상된 파일입니다. 확장자를 바꾼 파일은 첨부할 수 없습니다.';

/** 화면 표시용 파일명 — 경로 문자·제어 문자·태그 제거, 확장자는 소문자로 */
export function noticeDisplayName(name: string): string {
  const ext = noticeExt(name);
  const base = sanitizeText(path.basename(name.replace(/\\/g, '/')))
    .replace(/[/\\:*?"<>|]/g, '_')
    .replace(/\.[^.]*$/, '')
    .slice(0, 80);
  return `${base || 'file'}.${ext}`;
}

/* ── 저장 ── */

export interface NoticeFileUpload {
  name: string; // noticeDisplayName()으로 정리한 이름
  bytes: Buffer;
}

export interface NoticeInput {
  /** 없으면 새 글 */
  id?: number;
  title: string;
  html: string;
  pinned: boolean;
  hidden: boolean;
  /** 새로 올린 파일 (inspectNoticeFile을 통과한 것) */
  files: NoticeFileUpload[];
  /** 지울 기존 첨부 번호 */
  removeFileIds: number[];
}

export type NoticeSaveOutcome = { ok: true; id: number } | { ok: false; message: string; status?: number };

/** 제목·본문 검사 + 정리. 문제가 있으면 안내 문구 */
export function cleanNoticeFields(title: string, html: string): { title: string; html: string } | { error: string } {
  const t = sanitizeText(title, { max: NOTICE_LIMITS.title });
  if (!t) return { error: '제목을 입력해 주세요.' };
  if (html.length > MAX_ANSWER_HTML) return { error: '본문이 너무 깁니다. 내용을 줄여 주세요.' };
  const clean = sanitizeAnswerHtml(html);
  if (!htmlToText(clean)) return { error: '본문을 입력해 주세요.' };
  return { title: t, html: clean };
}

/** 등록·수정 — 파일을 먼저 디스크에 쓰고 DB는 한 번에(트랜잭션). 실패하면 새로 쓴 파일을 지움 */
export function adminSaveNotice(input: NoticeInput): NoticeSaveOutcome {
  const fields = cleanNoticeFields(input.title, input.html);
  if ('error' in fields) return { ok: false, message: fields.error };

  const db = getDb();
  const now = Date.now();
  let removed: { id: number; stored_path: string }[] = [];
  if (input.id !== undefined) {
    if (!db.prepare('SELECT 1 FROM notices WHERE id = ?').get(input.id)) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.', status: 404 };
    const current = db.prepare('SELECT id, stored_path FROM notice_files WHERE notice_id = ?').all(input.id) as { id: number; stored_path: string }[];
    removed = current.filter((f) => input.removeFileIds.includes(f.id));
    if (current.length - removed.length + input.files.length > NOTICE_MAX_FILES) return { ok: false, message: `첨부 파일은 ${NOTICE_MAX_FILES}개까지 올릴 수 있습니다.` };
  } else if (input.files.length > NOTICE_MAX_FILES) {
    return { ok: false, message: `첨부 파일은 ${NOTICE_MAX_FILES}개까지 올릴 수 있습니다.` };
  }

  const month = new Date(now).toISOString().slice(0, 7);
  const dir = path.join(/*turbopackIgnore: true*/ uploadRoot(), 'notice', month);
  mkdirSync(dir, { recursive: true, mode: 0o700 });

  // 저장 이름은 무작위(UUID) + 허용 목록의 확장자. 올린 파일명은 경로에 쓰지 않음
  const written: { file: NoticeFileUpload; rel: string; abs: string }[] = [];
  try {
    for (const file of input.files) {
      const rel = path.join(/*turbopackIgnore: true*/ 'notice', month, `${randomUUID()}.${noticeExt(file.name)}`);
      const abs = path.join(/*turbopackIgnore: true*/ uploadRoot(), rel);
      writeFileSync(abs, file.bytes, { mode: 0o600, flag: 'wx' });
      written.push({ file, rel, abs });
    }

    const id = db.transaction(() => {
      let noticeId = input.id;
      if (noticeId === undefined) {
        const { lastInsertRowid } = db
          .prepare('INSERT INTO notices (title, body, pinned, hidden, views, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
          .run(fields.title, fields.html, input.pinned ? 1 : 0, input.hidden ? 1 : 0, now, now);
        noticeId = Number(lastInsertRowid);
      } else {
        db.prepare('UPDATE notices SET title = ?, body = ?, pinned = ?, hidden = ?, updated_at = ? WHERE id = ?').run(
          fields.title,
          fields.html,
          input.pinned ? 1 : 0,
          input.hidden ? 1 : 0,
          now,
          noticeId,
        );
        const del = db.prepare('DELETE FROM notice_files WHERE id = ? AND notice_id = ?');
        for (const f of removed) del.run(f.id, noticeId);
      }
      const add = db.prepare('INSERT INTO notice_files (notice_id, original_name, stored_path, mime, size, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      for (const w of written) add.run(noticeId, w.file.name, w.rel, NOTICE_FILE_RULES[noticeExt(w.file.name)].mime, w.file.bytes.length, now);
      return noticeId;
    })();

    removeStored(removed.map((f) => f.stored_path));
    return { ok: true, id };
  } catch (err) {
    // DB 저장이 실패하면 이미 쓴 파일을 지워 주인 없는 파일이 남지 않게
    for (const w of written) {
      try {
        unlinkSync(w.abs);
      } catch {
        /* 이미 없음 */
      }
    }
    throw err;
  }
}
