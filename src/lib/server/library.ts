import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sanitizeText } from '@/lib/inquiry/rules';
import {
  LIBRARY_FEATURES,
  LIBRARY_FILE_RULES,
  LIBRARY_LIMITS,
  LIBRARY_MAX_FILES,
  LIBRARY_MAX_IMAGES,
  LIBRARY_MAX_LINKS,
  fileExt,
  isHttpUrl,
  normalizeUrl,
  precheckLibraryFile,
  precheckLibraryImage,
  type LibraryDetail,
  type LibraryFileInfo,
  type LibraryKey,
  type LibraryLink,
  type LibraryListItem,
  type LibraryNewsLink,
} from '@/lib/library/rules';
import { getDb } from './db';
import { uploadRoot } from './inquiry';
import { safeUploadPath } from './inquiryAdmin';
import { BAD_FILE, checkDocSignature, removeStored, startsWith } from './notice';
import { LIBRARY_IMAGE_SRC, MAX_ANSWER_HTML, htmlToText, libraryImageIds, sanitizeLibraryHtml } from './richText';

/**
 * 자료실 — 고객 화면용(숨김 제외)과 관리자용(전체) 읽기, 관리자 저장·삭제, 첨부·본문 이미지 검사.
 * 관리자 함수(admin*)는 호출하는 쪽(page.tsx·Server Action·Route Handler)에서 반드시 관리자 로그인을 확인한 뒤 부른다.
 */

/* ── 읽기 ── */

interface Row {
  id: number;
  category: LibraryKey;
  title: string;
  body: string;
  video_url: string;
  hidden: 0 | 1;
  views: number;
  files: number;
  created_at: number;
  updated_at: number;
}

const SELECT = `SELECT p.*, (SELECT COUNT(*) FROM library_files f WHERE f.post_id = p.id) AS files FROM library_posts p`;
/** 목록 순서 — 등록일 최신순 */
const ORDER = 'ORDER BY p.created_at DESC, p.id DESC';

const toItem = (r: Row): LibraryListItem => ({
  id: r.id,
  category: r.category,
  title: r.title,
  hidden: !!r.hidden,
  views: r.views,
  files: r.files,
  createdAt: r.created_at,
  no: 0, // 목록·상세에서 분류별 번호로 채움 (numbered / openPublicLibrary)
});

/** 분류마다 번호 매기기 — rows는 최신순(ORDER)이라 가장 오래된 글이 1번 */
function numbered(rows: Row[]): LibraryListItem[] {
  const total: Record<string, number> = {};
  for (const r of rows) total[r.category] = (total[r.category] ?? 0) + 1;
  const seen: Record<string, number> = {};
  return rows.map((r) => {
    seen[r.category] = (seen[r.category] ?? 0) + 1;
    return { ...toItem(r), no: total[r.category] - seen[r.category] + 1 };
  });
}

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

function detail(r: Row): LibraryDetail {
  const db = getDb();
  const attachments = db.prepare('SELECT id, original_name AS name, size FROM library_files WHERE post_id = ? ORDER BY id').all(r.id) as LibraryFileInfo[];
  const links = db.prepare('SELECT title, url FROM library_links WHERE post_id = ? ORDER BY sort, id').all(r.id) as LibraryNewsLink[];
  return {
    ...toItem(r),
    // 저장할 때 정리했어도 보여 주기 직전에 한 번 더 (DB가 직접 수정된 경우 대비)
    html: r.body ? sanitizeLibraryHtml(r.body) : '',
    attachments,
    links: links.filter((l) => isHttpUrl(l.url)),
    videoUrl: isHttpUrl(r.video_url) ? r.video_url : '',
    updatedAt: r.updated_at,
  };
}

/** 고객 목록 — 한 분류, 숨김 제외 */
export function listPublicLibrary(category: LibraryKey): LibraryListItem[] {
  return numbered(getDb().prepare(`${SELECT} WHERE p.category = ? AND p.hidden = 0 ${ORDER}`).all(category) as Row[]);
}

/** 분류별 글 수 (숨김 제외) — 분류 패널 숫자 */
export function countPublicLibrary(): Record<LibraryKey, number> {
  const rows = getDb().prepare('SELECT category, COUNT(*) AS n FROM library_posts WHERE hidden = 0 GROUP BY category').all() as { category: LibraryKey; n: number }[];
  const out: Record<LibraryKey, number> = { spec: 0, press: 0, law: 0, video: 0 };
  for (const r of rows) out[r.category] = r.n;
  return out;
}

/**
 * 고객 상세 — 주소의 분류와 글의 분류가 같아야 함. 숨김 글은 없는 것으로 봄. 열 때마다 조회수 +1.
 * 이전·다음 글은 같은 분류의 고객 목록 순서에서 찾음
 */
export function openPublicLibrary(category: LibraryKey, id: number): { item: LibraryDetail; newer?: LibraryLink; older?: LibraryLink } | null {
  if (!validId(id)) return null;
  const db = getDb();
  const { changes } = db.prepare('UPDATE library_posts SET views = views + 1 WHERE id = ? AND category = ? AND hidden = 0').run(id, category);
  if (!changes) return null;
  const list = db.prepare(`SELECT p.id, p.title FROM library_posts p WHERE p.category = ? AND p.hidden = 0 ${ORDER}`).all(category) as LibraryLink[];
  const idx = list.findIndex((it) => it.id === id);
  const r = db.prepare(`${SELECT} WHERE p.id = ?`).get(id) as Row | undefined;
  if (!r || idx < 0) return null;
  return { item: { ...detail(r), no: list.length - idx }, newer: list[idx - 1], older: list[idx + 1] };
}

/** 첨부 내려받기 — 숨김 글의 첨부는 관리자만 (allowHidden) */
export function getLibraryFile(fileId: number, { allowHidden = false } = {}): { abs: string; name: string; mime: string } | null {
  if (!validId(fileId)) return null;
  const f = getDb()
    .prepare('SELECT f.stored_path, f.original_name, f.mime, p.hidden FROM library_files f JOIN library_posts p ON p.id = f.post_id WHERE f.id = ?')
    .get(fileId) as { stored_path: string; original_name: string; mime: string; hidden: 0 | 1 } | undefined;
  if (!f || (f.hidden && !allowHidden)) return null;
  const abs = safeUploadPath(f.stored_path);
  return abs ? { abs, name: f.original_name, mime: f.mime } : null;
}

/** 본문 이미지 — 숨김 글의 이미지와 아직 글에 연결되지 않은(편집 중) 이미지는 관리자만 */
export function getLibraryImage(imageId: number, { allowHidden = false } = {}): { abs: string; mime: string; isPublic: boolean } | null {
  if (!validId(imageId)) return null;
  const f = getDb()
    .prepare('SELECT i.stored_path, i.mime, p.hidden FROM library_images i LEFT JOIN library_posts p ON p.id = i.post_id WHERE i.id = ?')
    .get(imageId) as { stored_path: string; mime: string; hidden: 0 | 1 | null } | undefined;
  if (!f) return null;
  const isPublic = f.hidden === 0;
  if (!isPublic && !allowHidden) return null;
  const abs = safeUploadPath(f.stored_path);
  return abs ? { abs, mime: f.mime, isPublic } : null;
}

/* ── 관리자 ── */

export function adminListLibrary(): LibraryListItem[] {
  return numbered(getDb().prepare(`${SELECT} ${ORDER}`).all() as Row[]);
}

export function adminGetLibrary(id: number): LibraryDetail | null {
  if (!validId(id)) return null;
  const r = getDb().prepare(`${SELECT} WHERE p.id = ?`).get(id) as Row | undefined;
  return r ? detail(r) : null;
}

/** 숨김 토글 — 바뀐 글이 없으면 false */
export function adminSetLibraryHidden(id: number, on: boolean): boolean {
  const { changes } = getDb().prepare('UPDATE library_posts SET hidden = ?, updated_at = ? WHERE id = ?').run(on ? 1 : 0, Date.now(), id);
  return changes > 0;
}

/** 삭제 — 글·첨부·링크·본문 이미지 기록을 지우고 디스크의 파일도 지움. 없으면 false (지운 글의 분류를 돌려줌) */
export function adminDeleteLibrary(id: number): LibraryKey | false {
  const db = getDb();
  const post = db.prepare('SELECT category FROM library_posts WHERE id = ?').get(id) as { category: LibraryKey } | undefined;
  if (!post) return false;
  const files = db.prepare('SELECT stored_path FROM library_files WHERE post_id = ?').all(id) as { stored_path: string }[];
  const images = db.prepare('SELECT stored_path FROM library_images WHERE post_id = ?').all(id) as { stored_path: string }[];
  db.transaction(() => {
    db.prepare('DELETE FROM library_images WHERE post_id = ?').run(id);
    db.prepare('DELETE FROM library_posts WHERE id = ?').run(id); // library_files·library_links는 ON DELETE CASCADE
  })();
  removeStored([...files, ...images].map((f) => f.stored_path));
  return post.category;
}

/* ── 첨부·이미지 서버 검사 ── */

/** 첨부 검사 — 허용 확장자·용량 + 파일 앞부분 서명. 문제가 없으면 null, 있으면 안내 문구 */
export function inspectLibraryFile(name: string, bytes: Buffer): string | null {
  const pre = precheckLibraryFile(name, bytes.length);
  if (pre) return pre;
  const ext = fileExt(name);
  const { sig } = LIBRARY_FILE_RULES[ext];
  if (sig === 'dwg') {
    // AutoCAD 도면: 'AC10' + 버전 두 자리 (AC1012 ~ AC1032 …)
    return /^AC10\d\d/.test(bytes.toString('latin1', 0, 6)) ? null : BAD_FILE;
  }
  if (sig === 'dxf') return isDxf(bytes) ? null : BAD_FILE;
  return checkDocSignature(sig, ext, bytes);
}

/** DXF — 이진 DXF 머리글, 또는 텍스트 DXF('0' 줄 다음 'SECTION'). 텍스트 DXF에는 HTML·스크립트가 없어야 함 */
function isDxf(bytes: Buffer): boolean {
  if (startsWith(bytes, 'AutoCAD Binary DXF')) return true;
  const head = bytes.toString('latin1', 0, 4096).replace(/^﻿/, '');
  if (!/^\s*0\r?\n\s*SECTION\r?\n/.test(head) && !/^\s*999\r?\n/.test(head)) return false;
  return !/<\s*(script|html|iframe|svg)|<\?php|javascript:/i.test(bytes.toString('latin1'));
}

/** 본문 이미지 검사 — JPG·PNG만 (구조·숨긴 스크립트까지 확인) */
export function inspectLibraryImage(name: string, bytes: Buffer): string | null {
  const pre = precheckLibraryImage(name, bytes.length);
  if (pre) return pre;
  const ext = fileExt(name);
  return checkDocSignature(ext === 'png' ? 'png' : 'jpg', ext, bytes);
}

/** 화면 표시용 파일명 — 경로 문자·제어 문자·태그 제거, 확장자는 소문자로 */
export function libraryDisplayName(name: string): string {
  const ext = fileExt(name);
  const base = sanitizeText(path.basename(name.replace(/\\/g, '/')))
    .replace(/[/\\:*?"<>|]/g, '_')
    .replace(/\.[^.]*$/, '')
    .slice(0, 80);
  return `${base || 'file'}.${ext}`;
}

/* ── 본문 이미지 올리기 ── */

const ORPHAN_MS = 24 * 60 * 60 * 1000;

function monthDir(kind: 'files' | 'images', now: number) {
  const rel = path.join(/*turbopackIgnore: true*/ 'library', kind, new Date(now).toISOString().slice(0, 7));
  mkdirSync(path.join(/*turbopackIgnore: true*/ uploadRoot(), rel), { recursive: true, mode: 0o700 });
  return rel;
}

/** 편집 중에 본문 이미지를 먼저 저장 (글에는 저장할 때 연결). inspectLibraryImage를 통과한 파일만 */
export function adminAddLibraryImage(name: string, bytes: Buffer): number {
  const db = getDb();
  const now = Date.now();
  // 글에 연결되지 않은 채 하루가 지난 이미지 정리 (편집하다 취소한 경우)
  const stale = db.prepare('SELECT id, stored_path FROM library_images WHERE post_id IS NULL AND created_at < ?').all(now - ORPHAN_MS) as { id: number; stored_path: string }[];
  if (stale.length) {
    const del = db.prepare('DELETE FROM library_images WHERE id = ? AND post_id IS NULL');
    db.transaction(() => stale.forEach((s) => del.run(s.id)))();
    removeStored(stale.map((s) => s.stored_path));
  }

  const ext = fileExt(name) === 'png' ? 'png' : 'jpg';
  const rel = path.join(/*turbopackIgnore: true*/ monthDir('images', now), `${randomUUID()}.${ext}`);
  const abs = path.join(/*turbopackIgnore: true*/ uploadRoot(), rel);
  writeFileSync(abs, bytes, { mode: 0o600, flag: 'wx' });
  try {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO library_images (post_id, stored_path, mime, size, created_at) VALUES (NULL, ?, ?, ?, ?)')
      .run(rel, ext === 'png' ? 'image/png' : 'image/jpeg', bytes.length, now);
    return Number(lastInsertRowid);
  } catch (err) {
    unlinkSync(abs);
    throw err;
  }
}

/* ── 저장 ── */

export interface LibraryFileUpload {
  name: string; // libraryDisplayName()으로 정리한 이름
  bytes: Buffer;
}

export interface LibraryInput {
  /** 없으면 새 글 */
  id?: number;
  /** 새 글일 때만 씀 — 등록한 뒤에는 분류를 바꾸지 않음 */
  category: LibraryKey;
  title: string;
  html: string;
  hidden: boolean;
  /** 보도자료 신문기사 링크 */
  links: LibraryNewsLink[];
  /** 동영상자료 주소 */
  videoUrl: string;
  /** 새로 올린 파일 (inspectLibraryFile을 통과한 것) */
  files: LibraryFileUpload[];
  /** 지울 기존 첨부 번호 */
  removeFileIds: number[];
}

export type LibrarySaveOutcome = { ok: true; id: number } | { ok: false; message: string; status?: number };

/** 등록·수정 — 파일을 먼저 디스크에 쓰고 DB는 한 번에(트랜잭션). 실패하면 새로 쓴 파일을 지움 */
export function adminSaveLibrary(input: LibraryInput): LibrarySaveOutcome {
  const db = getDb();
  const now = Date.now();

  // 분류 — 수정이면 DB에 있는 값 (보낸 값은 무시)
  let category = input.category;
  let currentFiles: { id: number; stored_path: string }[] = [];
  if (input.id !== undefined) {
    const post = db.prepare('SELECT category FROM library_posts WHERE id = ?').get(input.id) as { category: LibraryKey } | undefined;
    if (!post) return { ok: false, message: '글을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.', status: 404 };
    category = post.category;
    currentFiles = db.prepare('SELECT id, stored_path FROM library_files WHERE post_id = ?').all(input.id) as { id: number; stored_path: string }[];
  }
  const feat = LIBRARY_FEATURES[category];

  // 제목
  const title = sanitizeText(input.title, { max: LIBRARY_LIMITS.title });
  if (!title) return { ok: false, message: '제목을 입력해 주세요.' };

  // 본문 — 허용 태그만. 보도자료가 아니면 이미지 태그는 빼고, 보도자료면 올린 적 있는 이미지만 남김
  if (input.html.length > MAX_ANSWER_HTML) return { ok: false, message: '본문이 너무 깁니다. 내용을 줄여 주세요.' };
  let html = sanitizeLibraryHtml(input.html);
  let imageIds: number[] = [];
  if (feat.images) {
    const asked = libraryImageIds(html);
    const usable = new Set(
      asked.length
        ? (db
            .prepare(`SELECT id FROM library_images WHERE id IN (${asked.map(() => '?').join(',')}) AND (post_id IS NULL OR post_id = ?)`)
            .all(...asked, input.id ?? -1) as { id: number }[]).map((r) => r.id)
        : [],
    );
    imageIds = asked.filter((id) => usable.has(id));
    if (imageIds.length > LIBRARY_MAX_IMAGES) return { ok: false, message: `본문 이미지는 ${LIBRARY_MAX_IMAGES}개까지 넣을 수 있습니다.` };
    html = stripImages(html, (id) => usable.has(id));
  } else {
    html = stripImages(html, () => false);
  }
  const hasText = !!htmlToText(html) || imageIds.length > 0;

  // 신문기사 링크
  const links: LibraryNewsLink[] = [];
  if (feat.links) {
    if (input.links.length > LIBRARY_MAX_LINKS) return { ok: false, message: `신문기사 링크는 ${LIBRARY_MAX_LINKS}개까지 넣을 수 있습니다.` };
    for (const [i, l] of input.links.entries()) {
      const t = sanitizeText(l.title, { max: LIBRARY_LIMITS.linkTitle });
      const url = normalizeUrl(l.url);
      if (!t && !url) continue; // 둘 다 빈 줄은 건너뜀
      if (!t) return { ok: false, message: `${i + 1}번째 기사 링크의 제목을 입력해 주세요.` };
      if (!isHttpUrl(url)) return { ok: false, message: `${i + 1}번째 기사 링크 주소가 올바르지 않습니다. http:// 또는 https://로 시작하는 주소를 넣어 주세요.` };
      links.push({ title: t, url });
    }
  }

  // 동영상 주소
  let videoUrl = '';
  if (feat.video) {
    videoUrl = normalizeUrl(input.videoUrl);
    if (!videoUrl) return { ok: false, message: '동영상 주소를 입력해 주세요.' };
    if (!isHttpUrl(videoUrl)) return { ok: false, message: '동영상 주소가 올바르지 않습니다. http:// 또는 https://로 시작하는 주소를 넣어 주세요.' };
  }

  // 첨부
  const files = feat.files ? input.files : [];
  const removed = currentFiles.filter((f) => input.removeFileIds.includes(f.id) || !feat.files);
  const fileTotal = currentFiles.length - removed.length + files.length;
  if (fileTotal > LIBRARY_MAX_FILES) return { ok: false, message: `첨부 파일은 ${LIBRARY_MAX_FILES}개까지 올릴 수 있습니다.` };

  // 내용이 하나도 없는 글 막기
  if (category === 'press' && !hasText && !links.length && !fileTotal) return { ok: false, message: '본문이나 신문기사 링크, 첨부 파일 중 하나 이상을 넣어 주세요.' };
  if ((category === 'spec' || category === 'law') && !hasText && !fileTotal) return { ok: false, message: '본문을 입력하거나 첨부 파일을 올려 주세요.' };

  // 저장 이름은 무작위(UUID) + 허용 목록의 확장자. 올린 파일명은 경로에 쓰지 않음
  const written: { file: LibraryFileUpload; rel: string; abs: string }[] = [];
  try {
    if (files.length) {
      const dir = monthDir('files', now);
      for (const file of files) {
        const rel = path.join(/*turbopackIgnore: true*/ dir, `${randomUUID()}.${fileExt(file.name)}`);
        const abs = path.join(/*turbopackIgnore: true*/ uploadRoot(), rel);
        writeFileSync(abs, file.bytes, { mode: 0o600, flag: 'wx' });
        written.push({ file, rel, abs });
      }
    }

    let droppedImages: { id: number; stored_path: string }[] = [];
    const id = db.transaction(() => {
      let postId = input.id;
      if (postId === undefined) {
        const { lastInsertRowid } = db
          .prepare('INSERT INTO library_posts (category, title, body, video_url, hidden, views, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)')
          .run(category, title, html, videoUrl, input.hidden ? 1 : 0, now, now);
        postId = Number(lastInsertRowid);
      } else {
        db.prepare('UPDATE library_posts SET title = ?, body = ?, video_url = ?, hidden = ?, updated_at = ? WHERE id = ?').run(title, html, videoUrl, input.hidden ? 1 : 0, now, postId);
        const del = db.prepare('DELETE FROM library_files WHERE id = ? AND post_id = ?');
        for (const f of removed) del.run(f.id, postId);
        db.prepare('DELETE FROM library_links WHERE post_id = ?').run(postId);
      }
      const add = db.prepare('INSERT INTO library_files (post_id, original_name, stored_path, mime, size, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      for (const w of written) add.run(postId, w.file.name, w.rel, LIBRARY_FILE_RULES[fileExt(w.file.name)].mime, w.file.bytes.length, now);
      const link = db.prepare('INSERT INTO library_links (post_id, title, url, sort) VALUES (?, ?, ?, ?)');
      links.forEach((l, i) => link.run(postId, l.title, l.url, i));

      // 본문 이미지 — 본문에 남은 것은 이 글에 연결, 본문에서 빠진 기존 이미지는 지움
      const linkImg = db.prepare('UPDATE library_images SET post_id = ? WHERE id = ?');
      for (const imgId of imageIds) linkImg.run(postId, imgId);
      const keep = new Set(imageIds);
      droppedImages = (db.prepare('SELECT id, stored_path FROM library_images WHERE post_id = ?').all(postId) as typeof droppedImages).filter((r) => !keep.has(r.id));
      const delImg = db.prepare('DELETE FROM library_images WHERE id = ?');
      for (const r of droppedImages) delImg.run(r.id);
      return postId;
    })();

    removeStored([...removed, ...droppedImages].map((f) => f.stored_path));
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

/** 정리된 HTML에서 허용하지 않는 이미지 태그 제거 (sanitize 결과는 <img src="…" alt="…" /> 모양) */
function stripImages(html: string, keep: (id: number) => boolean): string {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = tag.match(/\ssrc="([^"]*)"/)?.[1] ?? '';
    const m = src.match(LIBRARY_IMAGE_SRC);
    return m && keep(Number(m[1])) ? tag : '';
  });
}
