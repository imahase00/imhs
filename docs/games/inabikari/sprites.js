// イナビカリ: 選手・人物の小さなドット（体は共通、髪型・色・体格を差し替える）
// 1体は 20×32 の枠に描き、足元が (10, 30)。輪郭線はあとから自動で付ける。

import { hash2 } from './px.js';

// 描くときは 20×32 の下書きに描き、目立たない行と列を間引いて 2割ほど小さくする（頭と体の比率はそのまま）
const DW = 20, DH = 32;
const DROP_X = new Set([3, 7, 12, 16]); // 左右対称に間引く（目の列 6・13 は残す）
const DROP_Y = new Set([6, 13, 17, 20, 25, 27]); // 額・あご・胴・脚
export const SW = DW - DROP_X.size + 2, SH = DH - DROP_Y.size + 1; // 18×27（輪郭線ぶんの余白つき）
export const FOOT = 30 - [...DROP_Y].filter((y) => y < 30).length + 1; // 足元の行

export const UNIFORM = {
  amaguri: { shirt: '#a4452a', dark: '#7a2e1c', trim: '#f4eee6', shorts: '#4a2418', socks: '#a4452a' },
  amaguriGK: { shirt: '#2f8a3e', dark: '#1f6229', trim: '#f4eee6', shorts: '#1c3a20', socks: '#2f8a3e' },
  zenno: { shirt: '#f2eef0', dark: '#c8c0cc', trim: '#d8a930', shorts: '#26242c', socks: '#f2eef0' },
  zennoGK: { shirt: '#26242c', dark: '#141218', trim: '#d8a930', shorts: '#26242c', socks: '#d8a930' },
  kasuzawa: { shirt: '#202a5a', dark: '#141a3c', trim: '#d8303a', shorts: '#202a5a', socks: '#d8303a' },
  semon: { shirt: '#64b4ea', dark: '#3e86c0', trim: '#ffffff', shorts: '#ffffff', socks: '#64b4ea' },
  shieyama: { shirt: '#7c2234', dark: '#561624', trim: '#ffffff', shorts: '#ffffff', socks: '#7c2234' },
  jingu: { shirt: '#f4f0ec', dark: '#cfc6c0', trim: '#e8502a', shorts: '#e8502a', socks: '#f4f0ec' },
  marunokame: { shirt: '#2c3a8c', dark: '#1c2664', trim: '#ffffff', shorts: '#ffffff', socks: '#2c3a8c' },
  kagetsu: { shirt: '#24202a', dark: '#141016', trim: '#ee6aa4', shorts: '#24202a', socks: '#ee6aa4' },
  edogawa: { shirt: '#1e9a92', dark: '#126c66', trim: '#ffffff', shorts: '#ffffff', socks: '#1e9a92' },
  suit: { shirt: '#232a4a', dark: '#161a32', trim: '#e8e8f0', shorts: '#232a4a', socks: '#232a4a', shoes: '#141418', tie: '#3a4a9a' },
  casual: { shirt: '#e8e2d4', dark: '#bdb4a2', trim: '#e8e2d4', shorts: '#3a4a6a', socks: '#e8e2d4' },
  // ミニゲームの1年生: 練習着の上に黄色いビブス
  bib: { shirt: '#e8cc2a', dark: '#b89a18', trim: '#a4452a', shorts: '#4a2418', socks: '#a4452a' },
  student: { shirt: '#20222e', dark: '#12131a', trim: '#e8e8ee', shorts: '#20222e', socks: '#20222e', shoes: '#2a1e18' },
};

const SKIN = { light: ['#f6d2ae', '#dca67e'], tan: ['#e6a874', '#bd7c4c'], dark: ['#9c623c', '#73442a'], pale: ['#eee0d6', '#c8b2a8'] };

// 人物の見た目（顔の絵に合わせる）
export const LOOKS = {
  yoneno: { hair: '#1c1a22', style: 'short', skin: 'tan', team: 'amaguriGK' },
  wakasugi: { hair: '#e8e6f2', style: 'oneeye', skin: 'light', team: 'amaguri' },
  kikuchi: { hair: '#7a4a2c', style: 'curly', skin: 'light', team: 'amaguri' },
  iwayama: { hair: '#4a4652', style: 'buzz', skin: 'light', team: 'amaguri', body: 'big' },
  dewa: { hair: '#b07a3a', style: 'spiky', skin: 'light', team: 'amaguri', body: 'small' },
  kagemura: { hair: '#16141c', style: 'long', skin: 'pale', team: 'amaguri' },
  kotouge: { hair: '#1c1a22', style: 'neat', skin: 'light', team: 'amaguri', acc: 'glasses' },
  kobayashi: { hair: '#8a4e2e', style: 'messy', skin: 'light', team: 'amaguri' },
  kurusu: { hair: '#c88a3a', style: 'swept', skin: 'light', team: 'amaguri' },
  noda: { hair: '#16141c', style: 'bowl', skin: 'light', team: 'amaguri' },
  kudo: { hair: '#1c1a22', style: 'slick', skin: 'light', team: 'amaguri' },
  wanaka: { hair: '#16141c', style: 'pony', skin: 'light', team: 'amaguri' },
  nehan: { hair: null, style: 'bald', skin: 'light', team: 'zennoGK' },
  nanzoin: { hair: '#262a5a', style: 'center', skin: 'light', team: 'zenno' },
  tsuhaguro: { hair: '#16141c', style: 'buzz', skin: 'dark', team: 'zenno', body: 'big' },
  sho: { hair: '#a8482a', style: 'spiky', skin: 'light', team: 'zenno' },
  nakano: { hair: '#7a4a2c', style: 'pomp', skin: 'light', team: 'kasuzawa' },
  hayashida: { hair: '#e0b44a', style: 'buzz', skin: 'light', team: 'kasuzawa' },
  tsuchiya: { hair: '#1c1a22', style: 'messy', skin: 'tan', team: 'semon', acc: 'towel' },
  kimura: { hair: '#1c1a22', style: 'short', skin: 'light', team: 'semon' },
  suzumura: { hair: '#1c1a22', style: 'long', skin: 'light', team: 'shieyama' },
  maehara: { hair: '#1c1a22', style: 'flat', skin: 'tan', team: 'shieyama', body: 'big' },
  koga: { hair: '#1c1a22', style: 'messy', skin: 'light', team: 'jingu' },
  nagatome: { hair: '#1c1a22', style: 'swept', skin: 'light', team: 'jingu' },
  mugino: { hair: '#e4e2ea', style: 'messy', skin: 'light', team: 'marunokame' },
  mizuhara: { hair: '#1c1a22', style: 'short', skin: 'light', team: 'marunokame' },
  tsuda: { hair: '#e8c45a', style: 'spiky', skin: 'light', team: 'kagetsu' },
  nishizawa: { hair: '#2a2228', style: 'messy', skin: 'light', team: 'kagetsu' },
  nanami: { hair: '#7a4a2c', style: 'neat', skin: 'light', team: 'edogawa' },
  kamishiro: { hair: '#16141c', style: 'long', skin: 'light', team: 'edogawa' },
  imhs: { hair: '#1c1a22', style: 'neat', skin: 'light', team: 'suit', adult: true },
};

// モブ（名前とセリフだけの選手）は髪型と色を乱数で
export function mobLook(team, i) {
  const styles = ['short', 'messy', 'neat', 'buzz', 'spiky', 'swept', 'flat'];
  const hairs = ['#1c1a22', '#2a2228', '#4a3022', '#1c1a22', '#6a4428'];
  const r = (k) => hash2(i, k, team.length);
  return { hair: hairs[Math.floor(r(1) * hairs.length)], style: styles[Math.floor(r(2) * styles.length)], skin: r(3) < 0.25 ? 'tan' : 'light', team };
}

// --- 体の部品 -------------------------------------------------------------
// 姿勢ごとの腕・脚の位置（正面）。値は [x, y, w, h] の四角
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

function drawBody(c, L, dir, pose, f) {
  const u = UNIFORM[L.team] ?? UNIFORM.amaguri;
  const [sk, skd] = SKIN[L.skin] ?? SKIN.light;
  const big = L.body === 'big', small = L.body === 'small';
  const bw = big ? 10 : small ? 6 : 8; // 胴の幅
  const bx = 10 - bw / 2;
  const top = small ? 17 : 16; // 胴の上
  const hip = 23;
  const shoe = u.shoes ?? '#22202a';
  const side = dir === 'left' || dir === 'right';
  // 脚
  const legs = (lx, ly, lh, col = sk) => { rect(c, lx, ly, 2, lh, u.socks); rect(c, lx, ly, 2, 1, col); rect(c, lx, ly + lh, 3, 1, shoe); };
  const step = pose === 'walk' ? (f % 2 ? 1 : -1) : 0;
  if (pose === 'kick') {
    if (dir === 'up') { legs(bx + 1, hip + 1, 6); rect(c, bx + bw - 2, hip - 2, 3, 3, u.socks); rect(c, bx + bw - 1, hip - 4, 3, 2, shoe); }
    else { legs(bx + 1, hip + 1, 6); rect(c, bx + bw - 2, hip + 1, 2, 3, u.socks); rect(c, bx + bw - 1, hip + 3, 4, 2, shoe); }
  } else if (side) {
    const s = step;
    legs(9 - s, hip + 1, 6); legs(10 + s, hip + 1, 6);
  } else {
    legs(bx + 1, hip + 1 - (step > 0 ? 1 : 0), 6 + (step > 0 ? 1 : 0) - (step > 0 ? 1 : 0));
    legs(bx + bw - 3, hip + 1 - (step < 0 ? 1 : 0), 6);
  }
  // 半ズボン
  if (side) rect(c, 8, hip - 1, 5, 3, u.shorts);
  else rect(c, bx, hip - 1, bw, 3, u.shorts);
  // 胴
  if (side) {
    rect(c, 8, top, 5, hip - top, u.shirt);
    rect(c, dir === 'left' ? 8 : 12, top + 1, 1, hip - top - 1, u.dark);
  } else {
    rect(c, bx, top, bw, hip - top, u.shirt);
    rect(c, bx, top + 1, 1, hip - top - 1, u.dark);
    rect(c, bx + bw - 1, top + 1, 1, hip - top - 1, u.dark);
    if (dir === 'down') {
      rect(c, 8, top, 4, 1, u.trim);
      rect(c, 9, top + 1, 2, 1, u.trim);
      if (u.tie) rect(c, 9, top + 1, 2, 4, u.tie);
    } else rect(c, 8, top, 4, 1, u.trim);
  }
  // 腕
  const arm = (ax, ay, ah, hand = true) => { rect(c, ax, ay, 2, ah, u.shirt); if (hand) rect(c, ax, ay + ah, 2, 2, sk); };
  if (pose === 'catch' || pose === 'cheer') {
    rect(c, bx - 3, top - 5, 2, 6, u.shirt); rect(c, bx - 4, top - 7, 3, 2, pose === 'catch' && L.team.endsWith('GK') ? '#f0f0e8' : sk);
    rect(c, bx + bw + 1, top - 5, 2, 6, u.shirt); rect(c, bx + bw + 1, top - 7, 3, 2, pose === 'catch' && L.team.endsWith('GK') ? '#f0f0e8' : sk);
  } else if (pose === 'kick') {
    arm(bx - 3, top + 1, 3); arm(bx + bw + 1, top, 3);
  } else if (side) {
    const s = pose === 'walk' ? step : 0;
    arm(10 + s, top + 1, 4);
  } else {
    const s = pose === 'walk' ? step : 0;
    arm(bx - 2, top + 1 + Math.max(0, s), 4); arm(bx + bw, top + 1 + Math.max(0, -s), 4);
  }
  return { sk, skd };
}

function drawHead(c, L, dir, sk, skd) {
  const y0 = 5; // 頭のてっぺん
  const side = dir === 'left' || dir === 'right';
  // 顔（11×11 くらいの丸み）
  const rows = [[4, 12], [3, 14], [2, 16], [2, 16], [2, 16], [2, 16], [2, 16], [3, 14], [4, 12], [6, 8]];
  rows.forEach(([a, b], i) => rect(c, a, y0 + i, b - a, 1, sk));
  rect(c, 8, y0 + 10, 4, 1, skd); // 首
  if (!side) { rect(c, 1, y0 + 5, 1, 2, sk); rect(c, 18, y0 + 5, 1, 2, sk); }
  if (dir === 'down') {
    for (const ex of [5, 13]) { rect(c, ex, y0 + 5, 2, 3, '#201a24'); rect(c, ex + (ex < 10 ? 1 : 0), y0 + 5, 1, 1, '#ffffff'); }
    rect(c, 3, y0 + 8, 2, 1, '#f0a090'); rect(c, 15, y0 + 8, 2, 1, '#f0a090');
    rect(c, 9, y0 + 9, 2, 1, skd);
    if (L.acc === 'glasses') { rect(c, 5, y0 + 5, 3, 1, '#2a2a3a'); rect(c, 12, y0 + 5, 3, 1, '#2a2a3a'); rect(c, 8, y0 + 6, 4, 1, '#2a2a3a'); }
  } else if (side) {
    const ex = dir === 'left' ? 5 : 14;
    rect(c, ex, y0 + 6, 1, 2, '#201a24');
  }
}

// 髪（正面・後ろ・横）。h は髪の色、hd は影
function drawHair(c, L, dir) {
  if (!L.hair) return;
  const h = L.hair;
  const hd = shade(h, 0.62), hl = shade(h, 1.35);
  const side = dir === 'left' || dir === 'right';
  const s = L.style;
  const y0 = 5;
  const R = (x, y, w, hh, col = h) => rect(c, x, y0 + y, w, hh, col);
  // 頭のてっぺん（共通の丸み）
  if (s !== 'buzz' && s !== 'flat') { R(5, -1, 10, 1); R(3, 0, 14, 1); R(2, 1, 16, 2); }
  switch (s) {
    case 'short': R(3, -2, 2, 1); R(8, -2, 3, 1); R(14, -2, 2, 1); R(1, 2, 2, 3); R(17, 2, 2, 3);
      if (dir === 'down') { R(3, 3, 14, 1); R(4, 4, 2, 1); R(9, 4, 2, 1); R(14, 4, 2, 1); }
      break;
    case 'oneeye': R(1, 2, 2, 6); R(17, 2, 2, 6); R(2, 3, 16, 1);
      if (dir === 'down') { R(3, 4, 7, 4); R(10, 4, 5, 1); R(14, 5, 3, 2); } else if (dir === 'up') R(2, 3, 16, 6);
      break;
    case 'curly': for (let x = 1; x < 19; x += 2) R(x, -2 + ((x / 2) % 2), 2, 2); R(0, 1, 3, 6); R(17, 1, 3, 6);
      if (dir === 'down') { R(3, 3, 14, 1); R(4, 4, 3, 1); R(9, 4, 2, 1); R(13, 4, 3, 1); }
      break;
    case 'buzz': R(4, -1, 12, 1, hd); R(3, 0, 14, 2, hd); R(2, 2, 16, 1, hd); break;
    case 'flat': R(3, -3, 14, 3); R(2, 0, 16, 2); R(2, 2, 2, 2); R(16, 2, 2, 2); break;
    case 'spiky': R(2, -4, 2, 3); R(6, -5, 2, 4); R(11, -5, 2, 4); R(15, -4, 2, 3); R(0, 0, 3, 2); R(17, 0, 3, 2); R(1, 2, 2, 3); R(17, 2, 2, 3);
      if (dir === 'down') { R(3, 3, 14, 1); R(5, 4, 2, 1); R(10, 4, 2, 1); }
      break;
    case 'long': R(1, 2, 3, 9); R(16, 2, 3, 9); R(2, 3, 16, 1);
      if (dir === 'down') { R(3, 4, 8, 5); R(12, 4, 3, 2); } else if (dir === 'up') R(2, 3, 16, 9);
      break;
    case 'neat': R(1, 2, 2, 4); R(17, 2, 2, 4); R(2, 3, 16, 1); if (dir === 'down') { R(3, 4, 6, 1); R(12, 4, 5, 1); } break;
    case 'messy': R(2, -2, 3, 1); R(7, -3, 3, 2); R(12, -2, 4, 1); R(0, 1, 3, 5); R(17, 1, 3, 5); R(2, 3, 16, 1);
      if (dir === 'down') { R(3, 4, 2, 2); R(7, 4, 3, 1); R(12, 4, 2, 2); R(15, 4, 2, 1); }
      break;
    case 'swept': R(4, -3, 10, 2); R(13, -2, 5, 2); R(1, 2, 2, 4); R(17, 1, 2, 5); R(2, 3, 16, 1); if (dir === 'down') { R(11, 4, 6, 1); R(14, 5, 3, 1); } break;
    case 'bowl': R(1, 2, 18, 3); R(1, 5, 3, 3); R(16, 5, 3, 3); if (dir === 'down') R(3, 5, 14, 1); break;
    case 'slick': R(4, -2, 12, 1); R(1, 2, 2, 3); R(17, 2, 2, 3); R(2, 3, 16, 1, hd); break;
    case 'pony': R(1, 2, 2, 5); R(17, 2, 2, 5); R(2, 3, 16, 1);
      if (dir === 'down') { R(3, 4, 4, 1); R(13, 4, 4, 1); } else if (dir === 'up') { R(2, 3, 16, 5); R(8, 8, 4, 7); }
      else { const bx = dir === 'left' ? 15 : 1; R(bx, 4, 4, 9); }
      break;
    case 'center': R(1, 2, 3, 6); R(16, 2, 3, 6); R(2, 3, 7, 2); R(11, 3, 7, 2); if (dir === 'down') { R(3, 5, 3, 1); R(14, 5, 3, 1); } break;
    case 'pomp': R(3, -4, 12, 3); R(12, -3, 5, 2); R(1, 2, 2, 4); R(17, 2, 2, 4); R(2, 3, 16, 1); break;
  }
  if (dir === 'up' && !['oneeye', 'long', 'pony'].includes(s)) R(2, 3, 16, s === 'buzz' ? 4 : 5, s === 'buzz' ? hd : h);
  if (side) {
    // 横向きは後頭部に髪を足す
    const back = dir === 'left' ? 12 : 2;
    R(back, 1, 6, s === 'long' ? 10 : s === 'buzz' ? 4 : 6, s === 'buzz' ? hd : h);
  }
  // つや
  if (s !== 'buzz' && s !== 'bald') { R(6, 0, 3, 1, hl); R(5, 1, 1, 1, hl); }
  if (L.acc === 'towel') { R(1, 1, 18, 2, '#f4f4f0'); R(2, 3, 16, 0, '#ddd'); }
}

// 下書きの髪とユニフォームに陰影をつける: 上と左は明るく、下と右は暗く（光は左上から）
function shadeDraft(c, L, dir) {
  const img = c.getImageData(0, 0, DW, DH);
  const d = img.data;
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const same = (i, rgb) => d[i] === rgb[0] && d[i + 1] === rgb[1] && d[i + 2] === rgb[2] && d[i + 3] > 0;
  const set = (i, rgb) => { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; };
  const u = UNIFORM[L.team] ?? UNIFORM.amaguri;
  const targets = [];
  if (L.hair) targets.push([hx(L.hair), hx(shade(L.hair, 1.4)), hx(shade(L.hair, 0.62))]);
  targets.push([hx(u.shirt), hx(shade(u.shirt, 1.22)), hx(shade(u.shirt, 0.72))]);
  for (const [base, light, dark] of targets) {
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
      const i = (y * DW + x) * 4;
      if (!same(i, base)) continue;
      const up = y > 0 && same(((y - 1) * DW + x) * 4, base), dn = y < DH - 1 && same(((y + 1) * DW + x) * 4, base);
      const lf = x > 0 && same((y * DW + x - 1) * 4, base), rt = x < DW - 1 && same((y * DW + x + 1) * 4, base);
      // 光が当たる側の縁は明るく、反対側の縁は暗く
      if ((!up || (!lf && x < DW / 2)) && (x + y) % 3 !== 0) set(i, light);
      else if (!dn || (!rt && x > DW / 2)) set(i, dark);
    }
  }
  // 髪の毛束のすじ（明るい線を斜めに）
  if (L.hair && dir !== 'up') {
    const lt = hx(shade(L.hair, 1.4)), base = hx(L.hair);
    for (const [x, y] of [[6, 1], [7, 2], [12, 1], [13, 2]]) { const i = ((y + 5) * DW + x) * 4; if (same(i, base)) set(i, lt); }
  }
  c.putImageData(img, 0, 0);
}

function shade(col, k) {
  const n = parseInt(col.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

// 輪郭線を付ける（不透明な画素のまわりに濃い色）
function outline(cv, col = [28, 22, 34]) {
  const c = cv.getContext('2d');
  const img = c.getImageData(0, 0, cv.width, cv.height);
  const d = img.data, w = cv.width, h = cv.height;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (on(x, y)) continue;
    if (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1)) add.push(y * w + x);
  }
  for (const i of add) { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
  c.putImageData(img, 0, 0);
}

const cache = new Map();
// 1体ぶんのドット（キャンバス）。dir: down/up/left/right、pose: stand/walk/kick/catch/cheer
export function sprite(L, dir = 'down', pose = 'stand', f = 0) {
  const key = `${JSON.stringify(L)}|${dir}|${pose}|${f % 2}`;
  let cv = cache.get(key);
  if (cv) return cv;
  const draft = document.createElement('canvas');
  draft.width = DW; draft.height = DH;
  const c = draft.getContext('2d');
  const flip = dir === 'right';
  const d = flip ? 'left' : dir;
  if (flip) { c.translate(DW, 0); c.scale(-1, 1); }
  const { sk, skd } = drawBody(c, L, d, pose, f);
  drawHead(c, L, d, sk, skd);
  drawHair(c, L, d);
  shadeDraft(c, L, d);
  // 間引いて縮める
  cv = document.createElement('canvas');
  cv.width = SW; cv.height = SH;
  const o = cv.getContext('2d');
  let ny = 1;
  for (let y = 0; y < DH; y++) {
    if (DROP_Y.has(y)) continue;
    let nx = 1;
    for (let x = 0; x < DW; x++) {
      if (DROP_X.has(x)) continue;
      o.drawImage(draft, x, y, 1, 1, nx, ny, 1, 1);
      nx++;
    }
    ny++;
  }
  outline(cv);
  cache.set(key, cv);
  return cv;
}

// 足元 (x, y) を基準に描く。影つき
export function drawSprite(ctx, L, x, y, dir = 'down', pose = 'stand', f = 0, opts = {}) {
  const cv = sprite(L, dir, pose, f);
  const sx = Math.round(x - SW / 2), sy = Math.round(y - FOOT - (opts.lift ?? 0));
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(10,20,10,0.35)';
    ctx.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 2);
    ctx.fillRect(Math.round(x) - 4, Math.round(y), 8, 1);
  }
  if (opts.rot) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y) - 8);
    ctx.rotate(opts.rot);
    ctx.drawImage(cv, -SW / 2, -FOOT + 7);
    ctx.restore();
    return;
  }
  if (opts.alpha != null) { const a = ctx.globalAlpha; ctx.globalAlpha = opts.alpha; ctx.drawImage(cv, sx, sy); ctx.globalAlpha = a; }
  else ctx.drawImage(cv, sx, sy);
}

// ボール（6×6、回転で模様が動く）
export function drawBall(ctx, x, y, spin = 0, r = 3) {
  x = Math.round(x); y = Math.round(y);
  const c = ctx;
  c.fillStyle = '#1c1a22';
  c.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2); c.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
  c.fillStyle = '#f4f4f0';
  c.fillRect(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2);
  c.fillStyle = '#2a2830';
  const k = Math.floor(spin) % 4;
  const spots = [[0, 0], [1, -1], [0, 1], [-1, 0]];
  const [a, b] = spots[k];
  c.fillRect(x - 1 + a, y - 1 + b, 2, 2);
  c.fillStyle = '#c8c8cc';
  c.fillRect(x - r + 1, y + r - 2, r * 2 - 2, 1);
}
