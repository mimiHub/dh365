import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FILE_RULES, LIMITS, SNIFF_BYTES, checkFile, sanitizeText, type BoardKey, type FileKind } from '@/lib/inquiry/rules';
import { getDb } from './db';
import { hashPassword } from './password';

/**
 * 견적·설계문의 저장 — 입력값은 rules.ts의 validateInquiry를 통과한 뒤에만 여기로 옴.
 * 첨부 파일은 서버에서 다시 열어 구조까지 확인하고, 공개 폴더(public) 밖에 무작위 이름으로 저장한다.
 */

export interface UploadedFile {
  slot: 'image' | 'video';
  kind: FileKind;
  name: string; // 원래 파일명 (정리한 것, 화면 표시용)
  bytes: Buffer;
}

const MAX_IMAGE_SIDE = 20000;

/* ── 서버 심층 검사 — 서명(앞부분)만 맞춘 가짜 파일 걸러냄 ── */

/** 이미지 머리 부분에서 가로·세로를 읽음 — 구조가 깨졌으면 null */
function imageSize(kind: FileKind, b: Buffer): { w: number; h: number } | null {
  try {
    if (kind === 'png') {
      if (b.toString('latin1', 12, 16) !== 'IHDR') return null;
      return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    }
    if (kind === 'gif') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (kind === 'jpg') {
      // 마커를 따라가며 SOF(프레임 정보)를 찾음
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const m = b[i + 1];
        if (m === 0xff) { i += 1; continue; }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
        if (m === 0xd9 || m === 0xda) return null; // 프레임 정보 없이 끝/본문 시작
        const len = b.readUInt16BE(i + 2);
        if (len < 2) return null;
        if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
          return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
  } catch {
    /* 범위를 벗어난 읽기 = 깨진 파일 */
  }
  return null;
}

/** MP4 최상위 상자(box)를 끝까지 따라가 구조가 맞는지, 영상 정보(moov)가 있는지 */
function isValidMp4(b: Buffer): boolean {
  let i = 0;
  const seen = new Set<string>();
  while (i < b.length) {
    if (i + 8 > b.length) return false;
    let size = b.readUInt32BE(i);
    const type = b.toString('latin1', i + 4, i + 8);
    if (!/^[\x20-\x7e]{4}$/.test(type)) return false;
    if (size === 1) {
      if (i + 16 > b.length) return false;
      const big = b.readBigUInt64BE(i + 8);
      if (big > BigInt(b.length)) return false;
      size = Number(big);
    } else if (size === 0) {
      size = b.length - i; // 파일 끝까지
    }
    if (size < 8 || i + size > b.length) return false;
    seen.add(type);
    i += size;
  }
  return seen.has('ftyp') && seen.has('moov');
}

// 이미지 안에 숨긴 서버 스크립트·HTML (이미지+스크립트 겸용 파일).
// 압축된 이미지 데이터에 우연히 나올 수 있는 짧은 패턴(<?=, <% 등)은 정상 사진을 막으므로 쓰지 않음
const EMBEDDED_CODE = /<\?php|<script|<iframe|javascript:/i;

/** 이미지 구조 검사 — 가로·세로 정보가 정상인지, 숨긴 스크립트가 없는지. 문제가 있으면 안내 문구 (공지 첨부도 사용) */
export function inspectImage(kind: 'jpg' | 'png' | 'gif', bytes: Buffer): string | null {
  const size = imageSize(kind, bytes);
  if (!size || size.w < 1 || size.h < 1 || size.w > MAX_IMAGE_SIDE || size.h > MAX_IMAGE_SIDE) return '이미지 파일이 손상되었거나 열 수 없는 형식입니다.';
  if (EMBEDDED_CODE.test(bytes.toString('latin1'))) return '첨부할 수 없는 내용이 들어 있는 파일입니다.';
  return null;
}

/** 서버 최종 검사 — 문제 없으면 판별한 형식, 있으면 안내 문구 */
export function inspectFile(slot: 'image' | 'video', name: string, bytes: Buffer): { kind: FileKind } | { error: string } {
  const basic = checkFile(name, bytes.length, bytes.subarray(0, SNIFF_BYTES), slot);
  if ('error' in basic) return basic;
  if (slot === 'image') {
    const err = inspectImage(basic.kind as 'jpg' | 'png' | 'gif', bytes);
    if (err) return { error: err };
  } else if (!isValidMp4(bytes)) {
    return { error: '동영상 파일이 손상되었거나 MP4 형식이 아닙니다.' };
  }
  return basic;
}

/** 화면 표시용 파일명 — 경로 문자·제어 문자·태그 제거, 확장자는 실제 형식으로 */
export function safeDisplayName(name: string, kind: FileKind): string {
  const base = sanitizeText(path.basename(name.replace(/\\/g, '/')))
    .replace(/[/\\:*?"<>|]/g, '_')
    .replace(/\.[^.]*$/, '')
    .slice(0, 80);
  return `${base || 'file'}.${FILE_RULES[kind].exts[0]}`;
}

/* ── 저장 ── */

export function uploadRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || 'data/uploads');
}

export interface InquiryInput {
  board: BoardKey;
  fd: FormData;
  files: UploadedFile[];
  ipHash: string;
}

export async function saveInquiry({ board, fd, files, ipHash }: InquiryInput): Promise<number> {
  const str = (k: string) => {
    const v = fd.get(k);
    return typeof v === 'string' ? v : '';
  };
  // 비밀번호 해시는 비동기로 먼저 계산 (계산하는 동안 서버가 다른 요청을 받을 수 있게) — 아래 파일 쓰기·DB 저장은 기다림 없이 한 번에
  const passwordHash = await hashPassword(str('password'));
  const now = Date.now();
  const month = new Date(now).toISOString().slice(0, 7);
  const dir = path.join(/*turbopackIgnore: true*/ uploadRoot(), board, month);
  mkdirSync(dir, { recursive: true, mode: 0o700 });

  // 파일 먼저 디스크에 — 저장 이름은 무작위(UUID) + 서버가 판별한 확장자. 고객이 보낸 파일명은 경로에 쓰지 않음
  const written: { file: UploadedFile; rel: string; abs: string }[] = [];
  try {
    for (const file of files) {
      const rel = path.join(/*turbopackIgnore: true*/ board, month, `${randomUUID()}.${FILE_RULES[file.kind].exts[0]}`);
      const abs = path.join(/*turbopackIgnore: true*/ uploadRoot(), rel);
      writeFileSync(abs, file.bytes, { mode: 0o600, flag: 'wx' }); // wx: 같은 이름이 있으면 덮어쓰지 않고 실패
      written.push({ file, rel, abs });
    }

    const db = getDb();
    const insert = db.transaction(() => {
      const qty = str('qty').trim();
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO inquiries (board, status, name, phone, email, sido, sigungu, products, width, height, qty, message, password_hash, ip_hash, created_at, updated_at)
           VALUES (?, 'received', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          board,
          sanitizeText(str('name'), { max: LIMITS.name }),
          `${str('phonePrefix')}-${str('phone').replace(/\D/g, '')}`,
          str('email').trim() || null,
          str('sido'),
          sanitizeText(str('sigungu'), { max: LIMITS.sigungu }) || null,
          JSON.stringify(fd.getAll('products')),
          str('width').trim() || null,
          str('height').trim() || null,
          qty ? Number(qty) : null,
          sanitizeText(str('message'), { multiline: true, max: LIMITS.message }),
          passwordHash,
          ipHash,
          now,
          now,
        );
      const id = Number(lastInsertRowid);
      const addFile = db.prepare('INSERT INTO inquiry_files (inquiry_id, kind, original_name, stored_path, mime, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const w of written) addFile.run(id, w.file.slot, w.file.name, w.rel, FILE_RULES[w.file.kind].mime, w.file.bytes.length, now);
      return id;
    });
    return insert();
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
