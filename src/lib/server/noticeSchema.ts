import 'server-only';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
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

/**
 * 기존 홈페이지(dh365.co.kr) 공지 — 원본 게시판에서 옮겨 온 제목·등록일·조회수·본문 (2026-12-08 원문 반영).
 * 번호는 원본 목록 번호 그대로, 7번은 광고성 답글이라 제외(원본의 광고 글 「브랜드마케팅…」도 제외).
 * files: public/images/notice의 사진을 첨부로 넣음 (원본은 본문 사진뿐인 글 — 공지 본문은 사진을 넣을 수 없어 첨부로)
 */
const LEGACY: { id: number; title: string; date: string; views: number; pinned?: boolean; body: string; files?: string[] }[] = [
  {
    id: 9,
    pinned: true,
    title: '방화셔터(스크린) 대형화(12m x 8.5m) 인정서 발급 안내',
    date: '2022-09-05T08:52:00+09:00',
    views: 1577,
    body: [
      '저희 SD이앤씨 시공팀에서는 공장과 협업하여 방화셔터 최대 사이즈를 기존 8m x 4m에서 최대 12m x 8.5m로 변경하여 인정 테스트를 완료했습니다.',
      '이렇게 사이즈를 상향할 수 있는 것은 철재 방화셔터는 안 되고, 스크린 방화셔터만 가능합니다.',
      '현재까지는 철재방화셔터의 경우 폭 8m 이상은 시공이 어려운 점을 감안하여 스크린방화셔터만 크기를 12m x 8.5m로 상향하여 테스트를 통과했으며, 25년 3월 인정서가 발급되었습니다.',
      '건축설계사에서는 이를 참조하셔서 설계에 반영하여 주시기 바랍니다.',
      '저희는 건축설계를 최대한 지원하고 있으므로 언제든지 메일로 관련 필요한 사항을 보내주시면 최대한 빠르게 답변 드리도록 하겠습니다.',
      '감사합니다.',
    ].join('\n\n'),
  },
  {
    id: 8,
    title: '대형방화셔터 인정서 발급 안내',
    date: '2026-05-28T08:15:00+09:00',
    views: 49,
    body: [
      '대형스크린방화셔터 인정서 발급 안내입니다.',
      '기존 8,000 x 4,000으로 한정되었으나 최근에는 대형스크린방화셔터를 인정하여 사이즈가 대폭 상향되었습니다.',
      '직선형 방화스크린셔터는 폭 12,000 x 높이 8,500, 라운드형의 경우 14,000 x 8,500까지 인정서 발급되었습니다.',
      '철재방화셔터는 기존 8,000 x 4,000으로 변동 없으므로 참조하여 주세요.',
      '감사합니다.',
    ].join('\n\n'),
  },
  {
    id: 6,
    title: '대표이사 과학기술정보통신부장관상 포상',
    date: '2025-03-01T11:30:00+09:00',
    views: 437,
    body: '대표이사 과학기술정보통신부장관상 포상 사진입니다. 첨부 파일에서 크게 보실 수 있습니다.',
    files: ['notice-award-1.jpg', 'notice-award-2.jpg', 'notice-award-3.jpg'],
  },
  {
    id: 5,
    title: '방화셔터(스크린) SIZE 12m x 8.5m 상향',
    date: '2023-10-06T13:46:00+09:00',
    views: 827,
    body: [
      '저희 SD이앤씨에서는 타공장과 협업하여 방화셔터 최대 사이즈를 기존 8m x 4m에서 최대 12m x 8.5m로 변경하여 인정 테스트를 완료했습니다.',
      '이렇게 사이즈를 상향할 수 있는 것은 철재 방화셔터는 안 되고, 스크린 방화셔터만 가능합니다.',
      '현재까지는 철재방화셔터의 경우 폭 8m 이상은 시공이 어려운 점을 감안하여 스크린방화셔터만 크기를 12m x 8.5m로 상향하여 테스트를 통과하였으며, 2025년 03월 인정서가 발급되었습니다.',
      '이제 물류센터나 기타 인테리어현장 등에서 대형스크린방화셔터 적용으로 한결 설계가 용이해 졌습니다.',
      '감사합니다.',
    ].join('\n\n'),
  },
  {
    id: 4,
    title: '방화셔터 인정 승인 관련',
    date: '2022-08-12T13:10:00+09:00',
    views: 398,
    body: [
      '안녕하세요.. 고객님',
      '제조사인 경동기업과 함께 당사에서는 방화셔터 인정 테스트를 완료한 상태이며, 인정 테스트는 문제 없이 통과되었습니다.\n하지만, 건설기술연구원에서 인정 승인서 발행이 늦어지고 있습니다.\n건설현장에서 방화셔터 인정제품으로 설치를 못하여 준공이 늦어지고 있는 현장이 너무 많습니다.\n또한, 인정서 발행이 되더라도 대기하고 있는 현장들이 많아서 물량을 감당할 수 있을지도 걱정이 됩니다.',
      '이런 어려운 상황에서 건설기술연구원에서도 조금만 더 긴급으로 처리해 주셨으면 하는 생각입니다.',
      '저희는 우선 철제방화셔터에 대해서는 8월 말 정도에 인증서가 발행될 예정이며,\n스크린방화셔터에 대해서는 올 연말에나 인증서가 발행될 예정입니다.\n하지만, 이마저도 예상이며, 건설기술연구원 사정에 의해 늦어질 수도 있습니다.\n우선 현장에는 9월부터 스크린은 적용이 어려우며, 철제방화셔터로 적용이 되어야할 것 같습니다.',
      '이점 참조하셔서 건설현장에서도 스크린으로 설계되어 있는 현장은 철제방화셔터로 변경하는 것을 고민하여 주시기 바랍니다.\n방화셔터 인정서 발행이 되면 최대한 고객님들의 요구에 맞출 수 있도록 최선을 다하겠습니다.',
      '감사합니다.',
    ].join('\n\n'),
  },
  {
    id: 3,
    title: '일체형 방화셔터 사용 전면 금지[시행 2020.1.30]',
    date: '2022-07-10T12:25:00+09:00',
    views: 183,
    body: [
      '자동방화셔터, 방화문 및 방화댐퍼의 기준\n[시행 2020.1.30] [국토교통부고시 제 2020-44호, 2020.1.30. 일부개정]\n국토교통부 (건축안전과) 044-201-4992',
      '최근 바뀌는 정부 정책에 따라 2022년 1월 30일부터는 일체형방화셔터(비상구 내장형) 전면 사용금지 됩니다.\n설계에 미리 반영되어야 합니다.',
      '파손이나 수리시 부품 단종으로 인하여 일체형방화셔터(비상구 내장형) 사용불가.',
    ].join('\n\n'),
  },
  {
    id: 2,
    title: "갑자기 내려온 방화셔터… 목 눌린 9살 '의식불명'",
    date: '2022-07-09T23:54:00+09:00',
    views: 189,
    body: [
      'MBC 뉴스 캡쳐입니다. (https://imnews.imbc.com/replay/2019/nwdesk/article/5522384_28802.html)',
      '에스디(SD)에서는 이런 사고를 방지하기 위해 방화셔터 동작 시 또는 장애물 걸렸을 경우 음성 안내 방송으로 더욱더 안전하게 이용할 수 있습니다.',
      '에스디에서 설치하는 방화셔터는 아래의 기능을 포함하여 더욱더 안전합니다.',
      '1. 셔터의 작동 및 동작을 음성으로 안내해 줍니다.',
      '2. 하부 장애물이 걸리면 셔터가 자동으로 5초 동안 올라가서 멈추고\n"장애물에 걸렸으니 장애물을 옮겨주세요"라고 안내방송이 나온다.',
      '3. 상부 안전리미트가 있어 셔터가 말아 올라가는 현상을 방지하고\n"상부 안전리미트에 걸렸으니 셔터를 내려주세요"라고 안내 방송이 나온다.',
      '4. 모터의 1차전원이 차단되어도\n"1차전원이 차단되었으니 1차전원을 확인해 주세요"라고 안내방송이 나온다.',
    ].join('\n\n'),
  },
  {
    id: 1,
    title: '방화셔터 인정제도 의무화',
    date: '2022-07-07T13:43:00+09:00',
    views: 180,
    body: [
      '★ 2021년 8월 이후 건축허가 신청 건축물의 방화셔터는 인정제품으로 설치 의무화\n건축법 52조 건축자재 품질인정 추가',
      '「건축물의 피난ㆍ방화구조 등의 기준에 관한 규칙」이 개정[국토교통부령 제641호(2019. 8. 6. 공표, 2021. 8. 7. 시행)]됨에 따라 방화문과 자동방화셔터의 품질관리를 위한 인정제도의 세부 기준을 마련',
    ].join('\n\n'),
  },
];

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** 평문 → 에디터 HTML (빈 줄 = 문단, 줄바꿈 = <br>) */
const textToHtml = (t: string) =>
  t
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

/** 원문 반영(2026-12-08)을 이 DB에서 했는지 — app_flags 표시 */
const CONTENT_FLAG = 'notice-legacy-content-v1';

/** db.ts가 부름 — 테이블이 없었으면 기존 공지를 넣고, 있었으면 이전에 넣은 빈 기존 공지에 원문을 한 번 채움 */
export function createNoticeTables(db: Database.Database) {
  const existed = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'notices'").get();
  db.exec(NOTICE_SCHEMA);
  db.exec('CREATE TABLE IF NOT EXISTS app_flags (key TEXT PRIMARY KEY, done_at INTEGER NOT NULL)');
  if (db.prepare('SELECT 1 FROM app_flags WHERE key = ?').get(CONTENT_FLAG)) return;
  if (existed) fillLegacyContent(db);
  else seedLegacy(db);
}

/** 사진 첨부를 업로드 폴더(UPLOAD_DIR/notice/YYYY-MM)로 무작위 이름으로 복사 — 실패하면 복사한 파일 목록을 돌려받아 지움 */
function copyLegacyFiles(names: string[], copied: string[]) {
  // uploadRoot()(inquiry.ts)와 같은 규칙 — inquiry.ts는 db.ts를 불러오므로 여기서 직접 계산
  const root = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || 'data/uploads');
  const src = path.resolve(/*turbopackIgnore: true*/ 'public/images/notice');
  const rel = path.join(/*turbopackIgnore: true*/ 'notice', new Date().toISOString().slice(0, 7));
  mkdirSync(path.join(/*turbopackIgnore: true*/ root, rel), { recursive: true, mode: 0o700 });
  return names.flatMap((name) => {
    const from = path.join(/*turbopackIgnore: true*/ src, name);
    if (!existsSync(from)) {
      console.warn('[notice] seed file missing', name);
      return [];
    }
    const to = path.join(/*turbopackIgnore: true*/ rel, `${randomUUID()}.jpg`);
    const abs = path.join(/*turbopackIgnore: true*/ root, to);
    copyFileSync(from, abs);
    copied.push(abs);
    return [{ name, rel: to, size: statSync(abs).size }];
  });
}

function removeCopied(copied: string[]) {
  for (const abs of copied) {
    try {
      unlinkSync(abs);
    } catch {
      /* 이미 없음 */
    }
  }
}

/** 새 DB — 기존 공지를 원문 그대로 넣음 */
function seedLegacy(db: Database.Database) {
  const copied: string[] = [];
  try {
    const rows = LEGACY.map((n) => ({ ...n, at: Date.parse(n.date), stored: copyLegacyFiles(n.files ?? [], copied) }));
    const insert = db.prepare('INSERT INTO notices (id, title, body, pinned, hidden, views, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)');
    const file = db.prepare("INSERT INTO notice_files (notice_id, original_name, stored_path, mime, size, created_at) VALUES (?, ?, ?, 'image/jpeg', ?, ?)");
    db.transaction(() => {
      for (const n of rows) {
        insert.run(n.id, n.title, textToHtml(n.body), n.pinned ? 1 : 0, n.views, n.at, n.at);
        for (const f of n.stored) file.run(n.id, f.name, f.rel, f.size, n.at);
      }
      db.prepare('INSERT INTO app_flags (key, done_at) VALUES (?, ?)').run(CONTENT_FLAG, Date.now());
    })();
  } catch (err) {
    removeCopied(copied);
    throw err;
  }
}

/**
 * 이미 있는 DB — 예전에 제목만 넣은 기존 공지에 원문(본문·등록일·조회수·사진 첨부)을 채움. DB마다 한 번만.
 * 관리자가 고친 글은 건드리지 않음: 같은 번호·같은 제목이고 본문이 비어 있거나 예전 자리 채움 문구인 글만(스위치만 바꾼 글은 포함).
 * 첨부는 하나도 없을 때만 넣음. 고정·숨김은 그대로
 */
function fillLegacyContent(db: Database.Database) {
  const copied: string[] = [];
  try {
    const find = db.prepare('SELECT id, title, body, views FROM notices WHERE id = ?');
    const hasFiles = db.prepare('SELECT 1 FROM notice_files WHERE notice_id = ? LIMIT 1');
    const targets = LEGACY.flatMap((n) => {
      const r = find.get(n.id) as { id: number; title: string; body: string; views: number } | undefined;
      const placeholder = !!r && (!r.body || r.body.startsWith('<p>방화스크린셔터의 인정 사이즈를 기존 8,000'));
      if (!r || r.title.replace(/\s+/g, ' ') !== n.title || !placeholder) return [];
      const stored = n.files && !hasFiles.get(n.id) ? copyLegacyFiles(n.files, copied) : [];
      return [{ n, r, stored, at: Date.parse(n.date) }];
    });
    const update = db.prepare('UPDATE notices SET body = ?, views = ?, created_at = ?, updated_at = ? WHERE id = ?');
    const file = db.prepare("INSERT INTO notice_files (notice_id, original_name, stored_path, mime, size, created_at) VALUES (?, ?, ?, 'image/jpeg', ?, ?)");
    db.transaction(() => {
      for (const { n, r, stored, at } of targets) {
        update.run(textToHtml(n.body), Math.max(r.views, n.views), at, at, n.id);
        for (const f of stored) file.run(n.id, f.name, f.rel, f.size, at);
      }
      db.prepare('INSERT INTO app_flags (key, done_at) VALUES (?, ?)').run(CONTENT_FLAG, Date.now());
    })();
  } catch (err) {
    removeCopied(copied);
    throw err;
  }
}
