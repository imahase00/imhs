// イナビカリ: 上の画面（3割・見るだけ）。町では地図と目的、会話では顔と文章
import { Px, textSprite } from './px.js';
import { drawFace } from './fx.js';
import { CAST } from './story.js';

export const TOP_W = 240, TOP_H = 152;
const FG = '#f4f0e8', SUB = '#a8b0c4', ACC = '#ffd84a';

// 文字の大きさ 16 で、1行 n 文字ずつに分ける。行の頭に句読点や閉じかっこが来ないようにする
const NO_HEAD = '、。」』）！？ー…っゃゅょァィゥェォッャュョ';
export function wrap(text, n) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (ch === '\n') { out.push(line); line = ''; continue; }
    if ([...line].length >= n) {
      if (NO_HEAD.includes(ch)) { const a = [...line]; const last = a.pop(); out.push(a.join('')); line = last + ch; continue; }
      out.push(line); line = '';
    }
    line += ch;
  }
  if (line) out.push(line);
  return out;
}
const sprites = new Map();
function txt(s, size = 16, color = FG) {
  const k = `${size}|${color}|${s}`;
  if (!sprites.has(k)) { if (sprites.size > 400) sprites.clear(); sprites.set(k, textSprite(s, size, color, null)); }
  return sprites.get(k);
}
function put(ctx, s, x, y, size, color) { const t = txt(s, size, color); ctx.drawImage(t, Math.round(x), Math.round(y)); return t.width; }

// 地面の記号ごとの地図の色
const MAP_COL = { '.': '#4e7a3a', ',': '#3e6a30', d: '#a8865a', p: '#9a7a52', a: '#9a9284', n: '#d8c48a', w: '#3a6aa8', S: '#5a7a3a', r: '#55565e', s: '#9a96a0', b: '#a8644a', c: '#a4a4a8', f: '#9a6a3a', k: '#7a7a84', m: '#b8a868', g: '#3e8a3a', '#': '#2a2630', ' ': '#14161c' };

function frameBox(P, x, y, w, h) {
  P.rect(x, y, w, h, '#0e1018');
  P.rect(x + 1, y + 1, w - 2, h - 2, '#3a4258');
  P.rect(x + 2, y + 2, w - 4, h - 4, '#161a26');
}

/** 町を歩いているとき: 日付・場所・地図・目的 */
export function drawFieldTop(ctx, v) {
  const P = new Px(ctx);
  P.rect(0, 0, TOP_W, TOP_H, '#1a1e2a');
  // 見出し
  P.rect(0, 0, TOP_W, 22, '#262c3e');
  put(ctx, v.day ?? '', 6, 3, 16, ACC);
  const pw = txt(v.placeName ?? '').width;
  put(ctx, v.placeName ?? '', TOP_W - 26 - pw, 3, 16, FG);
  // 地図
  const M = v.M;
  const box = { x: 4, y: 26, w: 112, h: 122 };
  frameBox(P, box.x, box.y, box.w, box.h);
  if (M) {
    const c = Math.max(2, Math.floor(Math.min((box.w - 8) / M.W, (box.h - 8) / M.H)));
    const ox = box.x + Math.floor((box.w - M.W * c) / 2), oy = box.y + Math.floor((box.h - M.H * c) / 2);
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      const g = M.grid[y][x];
      let col = MAP_COL[g] ?? '#4e7a3a';
      if (!M.walk[y][x] && g !== 'w' && g !== ' ') col = '#2e2a34';
      P.rect(ox + x * c, oy + y * c, c, c, col);
    }
    const t = performance.now() / 1000;
    for (const a of v.actors ?? []) if (!a.hidden) P.rect(ox + a.x * c, oy + a.y * c, c, c, a.mark ? '#ff7ad0' : '#e8c8f0');
    if (v.star && Math.floor(t * 3) % 3 !== 0) {
      const [sx, sy] = v.star;
      const cx = ox + sx * c + c / 2, cy = oy + sy * c + c / 2;
      P.poly([[cx, cy - 5], [cx + 2, cy - 1], [cx + 5, cy], [cx + 2, cy + 1], [cx, cy + 5], [cx - 2, cy + 1], [cx - 5, cy], [cx - 2, cy - 1]], ACC);
    }
    const [hx, hy] = v.hero;
    if (Math.floor(t * 4) % 2 === 0) P.rect(ox + hx * c - 1, oy + hy * c - 1, c + 2, c + 2, '#ffffff');
    P.rect(ox + hx * c, oy + hy * c, c, c, '#e83a3a');
  }
  // 目的
  const gx = 122;
  P.poly([[gx, 31], [gx + 7, 36], [gx, 41]], ACC);
  put(ctx, '目的', gx + 12, 28, 16, ACC);
  let y = 50;
  for (const line of wrap(v.goal ?? '', 7).slice(0, 4)) { put(ctx, line, gx, y, 16, FG); y += 20; }
  if (v.count) put(ctx, `${v.count.label} ${v.count.n}/${v.count.of}`, gx, Math.max(y + 4, 112), 16, '#8ad0ff');
  if (v.toast) {
    P.rect(0, TOP_H - 26, TOP_W, 26, '#000000c0');
    put(ctx, v.toast, 8, TOP_H - 23, 16, ACC);
  }
}

/** 会話: 顔・名前・文章（文字送り） */
export function drawTalkTop(ctx, m) {
  const P = new Px(ctx);
  P.rect(0, 0, TOP_W, TOP_H, '#141824');
  const who = m.who ? CAST[m.who] : null;
  const face = m.face ?? who?.face;
  const think = m.kind === 'think', sys = m.kind === 'sys';
  let ty;
  if (face && !sys) {
    frameBox(P, 4, 4, 70, 70);
    drawFace(ctx, face, 7, 7, 1);
    P.rect(80, 8, 154, 24, '#262c3e');
    put(ctx, who?.name ?? '', 86, 11, 16, ACC);
    if (think) put(ctx, '（心の声）', 86, 40, 16, SUB);
    ty = 80;
  } else {
    P.rect(4, 4, 232, 24, sys ? '#3a3420' : '#262c3e');
    put(ctx, sys ? '説明' : (who?.name ?? ''), 10, 7, 16, ACC);
    ty = 34;
  }
  const lines = wrap(think ? `（${m.text}）` : m.text, 14);
  const shown = Math.floor(m.shown);
  let k = 0, y = ty;
  const color = think ? '#b8d8ff' : sys ? '#ffe8a0' : FG;
  for (const line of lines) {
    const a = [...line];
    const vis = a.slice(0, Math.max(0, shown - k)).join('');
    k += a.length;
    if (vis) put(ctx, vis, 8, y, 16, color);
    y += 22;
    if (y > TOP_H - 16) break;
  }
  if (m.done && Math.floor(performance.now() / 300) % 2 === 0) P.poly([[TOP_W - 18, TOP_H - 14], [TOP_W - 8, TOP_H - 14], [TOP_W - 13, TOP_H - 7]], ACC);
}

/** タイトル */
export function drawTitleTop(ctx) {
  const P = new Px(ctx);
  P.rect(0, 0, TOP_W, TOP_H, '#10121c');
  for (let i = 0; i < 40; i++) P.rect((i * 53) % TOP_W, (i * 29) % TOP_H, 1, 1, '#3a4260');
  const t = txt('イナビカリ', 32, ACC);
  ctx.drawImage(t, Math.round(TOP_W / 2 - t.width / 2), 44);
  const s = txt('超次元サッカーRPG', 16, FG);
  ctx.drawImage(s, Math.round(TOP_W / 2 - s.width / 2), 108);
}
