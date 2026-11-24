import 'server-only';
import { randomInt } from 'node:crypto';
import { getDb } from './db';
import { newToken, sha256 } from './password';

/**
 * 자체 이미지 캡차 — 일그러진 문자 그림을 보여 주고 따라 적게 해 봇의 자동 등록을 막음.
 * - 글자는 <text>가 아니라 선(path)으로 그림 → SVG 소스를 읽어도 문자를 알 수 없음
 * - 정답은 서버 DB에 해시로만 저장, 클라이언트에는 무작위 ID만 전달
 * - 한 번 확인하면(맞든 틀리든) 삭제 → 같은 캡차로 여러 번 시도 불가
 * - 발급 후 MIN_SOLVE_MS 안에 제출하면 거부 → 사람이 입력할 수 없는 속도의 자동 제출 차단
 */

const LENGTH = 5;
const TTL_MS = 10 * 60 * 1000; // 10분 안에 제출
export const MIN_SOLVE_MS = 3000; // 발급 후 3초 이내 제출은 봇으로 간주

// 헷갈리는 글자(0/O, 1/I/L, 5/S, 8/B, 2/Z, G/6 등) 제외
const ALPHABET = 'ACDEFHJKMNPRTUVWXY34679';

// 선 글꼴 — 가로 0~4, 세로 0~6 격자 위의 꺾은선 목록
type Stroke = [number, number][];
const GLYPHS: Record<string, Stroke[]> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[1, 3.6], [3, 3.6]]],
  C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 1], [3, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 4]], [[1.4, 2.9], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3.5], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  P: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  W: [[[0, 0], [1, 6], [2, 2], [3, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  '3': [[[0, 0], [4, 0], [2, 2.5], [3, 2.5], [4, 3.5], [4, 5], [3, 6], [1, 6], [0, 5]]],
  '4': [[[3, 6], [3, 0], [0, 4], [4, 4]]],
  '6': [[[3.5, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
  '7': [[[0, 0], [4, 0], [1.5, 6]]],
  '9': [[[4, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [0.5, 6]]],
};

const W = 180;
const H = 60;
const rand = (min: number, max: number) => min + (randomInt(0, 1_000_000) / 1_000_000) * (max - min);
const f = (n: number) => n.toFixed(1);
const INK = ['#1f2a44', '#2b3a67', '#3b2f5a', '#173d4f', '#442a2a'];

function randomText(): string {
  return Array.from({ length: LENGTH }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join('');
}

function noiseCurve(color: string, width: number): string {
  const p = () => `${f(rand(0, W))} ${f(rand(0, H))}`;
  return `<path d="M${f(rand(-10, 20))} ${f(rand(0, H))} C${p()} ${p()} ${f(rand(W - 20, W + 10))} ${f(rand(0, H))}" stroke="${color}" stroke-width="${f(width)}" fill="none"/>`;
}

export function renderCaptchaSvg(text: string): string {
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#f3f5f9"/>`];
  for (let i = 0; i < 5; i++) parts.push(noiseCurve(`hsl(${randomInt(0, 360)} 30% ${randomInt(60, 80)}%)`, rand(1, 2.2)));
  for (let i = 0; i < 40; i++) parts.push(`<circle cx="${f(rand(0, W))}" cy="${f(rand(0, H))}" r="${f(rand(0.6, 1.6))}" fill="hsl(${randomInt(0, 360)} 25% ${randomInt(45, 75)}%)"/>`);

  const step = (W - 24) / text.length;
  [...text].forEach((ch, i) => {
    const scale = rand(5.2, 6.6);
    const x = 12 + i * step + rand(-2, 4);
    const y = rand(6, H - 6 * scale - 6);
    const angle = rand(-22, 22);
    const skew = rand(-14, 14);
    const d = GLYPHS[ch]
      .map((stroke) => stroke.map(([px, py], j) => `${j ? 'L' : 'M'}${f(px + rand(-0.28, 0.28))} ${f(py + rand(-0.28, 0.28))}`).join(''))
      .join('');
    const ink = INK[randomInt(0, INK.length)];
    parts.push(
      `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)} ${f(2 * scale)} ${f(3 * scale)}) skewX(${f(skew)}) scale(${f(scale)})" d="${d}" stroke="${ink}" stroke-width="${(rand(2.4, 3.4) / scale).toFixed(3)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  });
  // 글자 위를 지나는 선 — 글자를 하나씩 잘라 읽는 것을 어렵게
  for (let i = 0; i < 2; i++) parts.push(noiseCurve(INK[randomInt(0, INK.length)], rand(1.2, 1.8)));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`;
}

const answerHash = (id: string, answer: string) => sha256(`captcha:${id}:${answer.trim().toUpperCase()}`);

/** 새 캡차 발급 — 클라이언트에는 ID와 그림만 */
export function issueCaptcha(): { id: string; image: string } {
  const db = getDb();
  const now = Date.now();
  db.prepare('DELETE FROM captchas WHERE expires_at < ?').run(now);
  const id = newToken();
  const text = randomText();
  db.prepare('INSERT INTO captchas (id_hash, answer_hash, created_at, expires_at) VALUES (?, ?, ?, ?)').run(sha256(id), answerHash(id, text), now, now + TTL_MS);
  const image = `data:image/svg+xml;base64,${Buffer.from(renderCaptchaSvg(text)).toString('base64')}`;
  return { id, image };
}

/** 캡차 확인 — 결과와 관계없이 즉시 삭제(1회용) */
export function verifyCaptcha(id: string, answer: string): 'ok' | 'wrong' | 'expired' | 'too-fast' {
  if (!id || !answer) return 'wrong';
  const db = getDb();
  const row = db.prepare('DELETE FROM captchas WHERE id_hash = ? RETURNING answer_hash, created_at, expires_at').get(sha256(id)) as
    | { answer_hash: string; created_at: number; expires_at: number }
    | undefined;
  const now = Date.now();
  if (!row || row.expires_at < now) return 'expired';
  if (now - row.created_at < MIN_SOLVE_MS) return 'too-fast';
  return row.answer_hash === answerHash(id, answer) ? 'ok' : 'wrong';
}
