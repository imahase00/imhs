// イナビカリ: 校門の一枚絵（校舎側から、校門の外の道を見る）。画像ファイルではなく、ここで描く
// back: 空・向かいの家並み・道（バスはこの上を走る） / front: 塀・門柱・桜（バスより手前）
import { textSprite } from './px.js';

const W = 240, H = 360;
export const GATE = { roadTop: 161, roadBottom: 214, gateL: 76, gateR: 164, wallTop: 196, yard: 236 };

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

export function makeGate() {
  const back = canvas(), front = canvas();
  const b = back.getContext('2d'), f = front.getContext('2d');
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const r = rng(11);

  // --- 空 ---
  ['#4f9cec', '#5aa6f0', '#68b0f2', '#78bcf4', '#8ac8f6', '#9cd2f6'].forEach((col, i) => R(b, 0, i * 20, W, 20, col));
  for (const [cx, cy, n] of [[46, 28, 5], [176, 18, 6], [128, 52, 4]]) {
    for (let i = 0; i < n; i++) { const w = 18 + r() * 16; R(b, cx + i * 9 - n * 5, cy - (i % 2) * 4, w, 8, '#ffffff'); R(b, cx + i * 9 - n * 5, cy + 6 - (i % 2) * 4, w, 3, '#e4eef8'); }
  }
  // 遠くの山と町
  for (let x = 0; x < W; x += 2) { const h = 10 + Math.sin(x / 23) * 5 + Math.sin(x / 9) * 2; R(b, x, 112 - h, 2, h + 8, '#8aaec4'); }
  for (let x = 0; x < W; x += 14) { const h = 6 + r() * 14; R(b, x, 116 - h, 12, h, '#9ab8cc'); }
  R(b, 0, 116, W, 36, '#a8bcc8'); // 家と家のすき間の奥（透けないように）
  // --- 向かいの家並み ---
  const walls = ['#ece2cc', '#dccaa8', '#cfd8de', '#f2e6d2', '#e0d4c0'], roofs = ['#4e5c82', '#8a4a3a', '#46584a', '#6a5a7a', '#5a4a3e'];
  for (let i = 0, x = -12; x < W; i++) {
    const w = 30 + Math.floor(r() * 12), top = 112 + Math.floor(r() * 10), base = 150;
    const wc = walls[i % walls.length], rc = roofs[(i * 3) % roofs.length];
    R(b, x, top, w, base - top, wc);
    R(b, x, top, w, 2, '#00000018');
    for (let k = 0; k < 9; k++) R(b, x - 3 + k, top - k, w + 6 - k * 2, 1, k % 3 ? rc : '#00000030');
    R(b, x - 3, top, w + 6, 1, '#00000040');
    for (let wx = x + 5; wx < x + w - 8; wx += 12) { R(b, wx, top + 8, 7, 7, '#3a4658'); R(b, wx + 1, top + 9, 2, 2, '#9ab0c8'); }
    R(b, x + w - 10, base - 14, 7, 14, '#6a5444');
    x += w + 4;
  }
  // 生け垣と電柱・電線
  R(b, 0, 146, W, 6, '#4a7a3a'); for (let x = 0; x < W; x += 3) R(b, x, 145 + (x % 2), 2, 2, '#5e9248');
  for (const px of [24, 204]) { R(b, px, 76, 3, 80, '#7a7068'); R(b, px - 8, 84, 19, 2, '#6a6058'); R(b, px + 3, 76, 1, 80, '#9a9088'); }
  for (const y of [86, 92]) for (let x = 0; x < W; x++) R(b, x, y + Math.round(Math.sin((x - 24) / 180 * Math.PI) * 3), 1, 1, '#2a2a30');
  // --- 歩道と道 ---
  R(b, 0, 152, W, 8, '#c8c4bc'); for (let x = 0; x < W; x += 16) R(b, x, 152, 1, 8, '#b0aca4');
  R(b, 0, 160, W, 1, '#e8e4dc');
  R(b, 0, 161, W, 53, '#55565e');
  for (let i = 0; i < 260; i++) R(b, r() * W, 161 + r() * 53, 1, 1, r() < 0.5 ? '#4a4b52' : '#62636a');
  for (let x = 4; x < W; x += 20) R(b, x, 186, 12, 2, '#eeeee6');
  R(b, 0, 213, W, 1, '#e8e4dc'); R(b, 0, 214, W, 12, '#c8c4bc'); for (let x = 8; x < W; x += 16) R(b, x, 214, 1, 12, '#b0aca4');
  // --- 校庭（土） ---
  R(b, 0, 226, W, H - 226, '#d8b088');
  for (let i = 0; i < 700; i++) R(b, r() * W, 226 + r() * (H - 226), 2, 1, ['#c8a078', '#e4c098', '#bc966e'][Math.floor(r() * 3)]);
  for (let i = 0; i < 40; i++) R(b, r() * W, 240 + r() * 120, 2, 2, '#f6c8d8');

  // --- 手前: 塀（ブロック）と開いた門扉、門柱、桜 ---
  const G = GATE;
  const wall = (x0, x1) => {
    R(f, x0, G.wallTop, x1 - x0, G.yard - G.wallTop, '#bdb8ae');
    for (let y = G.wallTop + 2; y < G.yard; y += 8) { R(f, x0, y, x1 - x0, 1, '#a8a298'); for (let x = x0 + ((y / 8) % 2 ? 0 : 8); x < x1; x += 16) R(f, x, y, 1, 8, '#a8a298'); }
    R(f, x0, G.wallTop - 3, x1 - x0, 4, '#dcd8d0'); R(f, x0, G.wallTop + 1, x1 - x0, 1, '#9a948a');
    R(f, x0, G.yard, x1 - x0, 3, '#b8906a');
  };
  wall(0, G.gateL - 16); wall(G.gateR + 16, W);
  // 開いて塀の前に寄せた門扉（鉄の柵）
  for (const [x0, x1] of [[18, G.gateL - 18], [G.gateR + 18, W - 18]]) {
    R(f, x0, G.wallTop + 4, x1 - x0, 2, '#4a4e56'); R(f, x0, G.yard - 6, x1 - x0, 2, '#4a4e56');
    for (let x = x0; x < x1; x += 4) R(f, x, G.wallTop + 4, 2, G.yard - G.wallTop - 4, '#5a5e66');
    R(f, x0, G.yard - 2, x1 - x0, 2, '#00000030');
  }
  // 門柱
  for (const x of [G.gateL - 16, G.gateR]) {
    R(f, x, 168, 16, G.yard - 168 + 2, '#c8bca8'); R(f, x, 168, 2, G.yard - 166, '#ddd2c0'); R(f, x + 14, 168, 2, G.yard - 166, '#9a8e7a');
    for (let y = 176; y < G.yard; y += 10) R(f, x, y, 16, 1, '#b0a490');
    R(f, x - 2, 164, 20, 5, '#d8ccb8'); R(f, x - 2, 168, 20, 1, '#9a8e7a');
  }
  // 校名の札
  const px = G.gateL - 14;
  R(f, px, 174, 12, 56, '#6a5a48'); R(f, px + 1, 175, 10, 54, '#ece4d0');
  [...'甘栗中学校'].forEach((ch, i) => { const t = textSprite(ch, 9, '#2a2018'); f.drawImage(t, Math.round(px + 6 - t.width / 2), 175 + i * 10); });
  // 桜（校庭の両すみ）
  const pink = ['#e898b0', '#f4b8cc', '#fcd8e4'];
  for (const [tx, dir] of [[8, 1], [232, -1]]) {
    R(f, tx - 4, 228, 9, 84, '#5a4030'); R(f, tx - 4, 228, 3, 84, '#7a5a44');
    R(f, tx, 250, dir * 22, 4, '#5a4030');
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = r() * 34;
      const cx = tx + dir * 6 + Math.cos(a) * d * 1.1, cy = 214 + Math.sin(a) * d * 0.8;
      f.fillStyle = pink[Math.floor(r() * 3)]; f.beginPath(); f.arc(Math.round(cx), Math.round(cy), 6 + r() * 5, 0, Math.PI * 2); f.fill();
    }
  }
  return { back, front };
}
