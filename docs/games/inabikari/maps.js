// イナビカリ: 町のマップ（地面は1画素ずつ計算して境目を自然に、建物や木は置き物として描く）
// 1マス = 16 ドット。地面の記号と置き物の一覧でマップを決める。

import { hash2, noise2, dither, Px, textSprite } from './px.js';

export const T = 16;

// --- 地面 -------------------------------------------------------------
// natural: 境目をゆらがせる地面 / walk: 歩けるか
const GROUND = {
  '.': { name: '草地', natural: true, walk: true },
  ',': { name: '背の高い草', natural: true, walk: true },
  'd': { name: '校庭の土', natural: true, walk: true },
  'p': { name: '土の道', natural: true, walk: true },
  'a': { name: '砂利の河原', natural: true, walk: true },
  'n': { name: '砂場', natural: false, walk: true },
  'w': { name: '川', natural: true, walk: false },
  'S': { name: '土手の斜面', natural: false, walk: false },
  'r': { name: '車道', natural: false, walk: true },
  's': { name: '歩道', natural: false, walk: true },
  'b': { name: 'れんがの道', natural: false, walk: true },
  'c': { name: 'コンクリート', natural: false, walk: true },
  'f': { name: '木の床', natural: false, walk: true },
  'k': { name: '部室の床', natural: false, walk: true },
  'm': { name: '畳', natural: false, walk: true },
  'g': { name: '芝のピッチ', natural: false, walk: true },
  '#': { name: '壁', natural: false, walk: false },
  ' ': { name: '外', natural: false, walk: false },
};
const KEYS = Object.keys(GROUND);
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)]));
const PAL = {
  grass: C({ base: '#5cb84a', dark: '#46a040', deep: '#2f7a34', light: '#82d25e', rim: '#3a8a38' }),
  tall: C({ base: '#4a9c3c', dark: '#357a2e', light: '#6cbc4c', tip: '#9ad86a' }),
  dirt: C({ base: '#d9b27c', dark: '#c49a66', light: '#e9c895', pebble: '#a98258' }),
  path: C({ base: '#d8be8c', dark: '#c4a676', light: '#e8d2a2' }),
  sand: C({ base: '#cfc4a2', dark: '#b4a888', light: '#e2d8ba', stone: '#8e8a80', stone2: '#a8a49a' }),
  box: C({ base: '#ecd9a6', dark: '#d4bf8a', light: '#f8e8bc' }),
  water: C({ base: '#3d8ad6', dark: '#2c6fbe', deep: '#245aa2', light: '#7ebff0', foam: '#e6f4ff' }),
  slope: C({ base: '#4fa846', dark: '#3e8e3a', light: '#68be52', edge: '#2f7030' }),
  road: C({ base: '#5c5e68', dark: '#4e5058', light: '#6c6e78', line: '#ecebe4' }),
  walk: C({ base: '#bcb8ae', dark: '#a49f96', light: '#cecac1', curb: '#dedad2' }),
  brick: C({ base: '#b8705a', dark: '#9a5846', light: '#c8836a', mortar: '#8a4c3c' }),
  conc: C({ base: '#c6c2b8', dark: '#b0aca2', light: '#d6d2c8' }),
  wood: C({ base: '#c68c56', dark: '#a8703e', light: '#d8a06a', seam: '#8e5a30' }),
  club: C({ base: '#8c8e8a', dark: '#787a76', light: '#9c9e9a' }),
  tatami: C({ base: '#c9c27a', dark: '#b2aa62', light: '#d8d290', edge: '#4a6a3a' }),
  pitch: C({ base: '#4fae44', dark: '#45a03c', light: '#5cbc50' }),
  wall: C({ base: '#e8e0cc', dark: '#cfc6ae', top: '#5a4a3a', base2: '#a88c6a', light: '#f4eee0' }),
  out: C({ base: '#141218' }),
};

function texture(t, x, y) {
  const h = hash2(x, y, 7);
  switch (t) {
    case '.': {
      const P = PAL.grass;
      const n = noise2(x / 9, y / 9, 1);
      // 草の房（縦に2画素の明るい点と、その下の影）
      const tuft = hash2(Math.floor(x / 3), Math.floor(y / 4), 3);
      if (tuft > 0.86 && (x % 3) === 1 && (y % 4) === 1) return P.light;
      if (tuft > 0.86 && (x % 3) === 1 && (y % 4) === 2) return P.dark;
      if (n < 0.33 && dither(x, y, 0.5)) return P.dark;
      return h < 0.04 ? P.dark : P.base;
    }
    case ',': {
      const P = PAL.tall;
      // 斜めに伸びる葉を縞で表す
      const k = (x + Math.floor(y * 0.5) + Math.floor(hash2(x, 0, 2) * 6)) % 5;
      const v = (y + Math.floor(hash2(x, 1, 4) * 8)) % 7;
      if (v === 0 && k < 2) return P.tip;
      if (k === 0) return P.dark;
      if (k === 3 && v < 3) return P.light;
      return P.base;
    }
    case 'd': {
      const P = PAL.dirt;
      const n = noise2(x / 14, y / 14, 2);
      if (h < 0.025) return P.pebble;
      if (h > 0.975) return P.light;
      if (n < 0.35 && dither(x, y, 0.35)) return P.dark;
      return P.base;
    }
    case 'p': {
      const P = PAL.path;
      if (h < 0.03) return P.dark;
      if (h > 0.97) return P.light;
      return noise2(x / 10, y / 10, 5) < 0.3 && dither(x, y, 0.3) ? P.dark : P.base;
    }
    case 'a': {
      const P = PAL.sand;
      // 小石（2×2〜3×2）
      const cx = Math.floor(x / 4), cy = Math.floor(y / 3);
      const r = hash2(cx, cy, 9);
      if (r < 0.22) {
        const lx = x % 4, ly = y % 3;
        if (lx < 3 && ly < 2) return ly === 0 && lx < 2 ? P.stone2 : P.stone;
      }
      if (h < 0.08) return P.dark;
      return h > 0.94 ? P.light : P.base;
    }
    case 'n': { const P = PAL.box; return h < 0.06 ? P.dark : h > 0.95 ? P.light : P.base; }
    case 'w': {
      const P = PAL.water;
      const n = noise2(x / 26, y / 9, 4);
      // 流れのきらめき（横に短い線をまばらに）
      const gx = Math.floor((x + y * 3) / 7);
      if (y % 5 === 0 && hash2(gx, y, 2) > 0.82 && (x + y * 3) % 7 < 4) return P.light;
      if (n < 0.24) return P.dark;
      if (n < 0.34 && dither(x, y, 0.5)) return P.dark;
      return P.base;
    }
    case 'S': {
      const P = PAL.slope;
      // 斜面の刈り跡（斜めの縞）
      const k = (x + y * 2) % 10;
      if (k < 2) return P.dark;
      if (k === 5 && h > 0.5) return P.light;
      return h < 0.05 ? P.dark : P.base;
    }
    case 'r': { const P = PAL.road; return h < 0.07 ? P.dark : h > 0.95 ? P.light : P.base; }
    case 's': {
      const P = PAL.walk;
      const lx = x % 12, ly = y % 12;
      if (lx === 0 || ly === 0) return P.dark;
      if (lx === 1 || ly === 1) return P.light;
      return h < 0.03 ? P.dark : P.base;
    }
    case 'b': {
      const P = PAL.brick;
      const row = Math.floor(y / 5);
      const off = row % 2 ? 6 : 0;
      const lx = (x + off) % 12, ly = y % 5;
      if (ly === 4 || lx === 11) return P.mortar;
      if (ly === 0) return P.light;
      return hash2(Math.floor((x + off) / 12), row, 3) < 0.3 ? P.dark : P.base;
    }
    case 'c': {
      const P = PAL.conc;
      if (x % 32 === 0 || y % 32 === 0) return P.dark;
      return h < 0.05 ? P.dark : h > 0.96 ? P.light : P.base;
    }
    case 'f': {
      const P = PAL.wood;
      const ly = y % 8;
      const plank = Math.floor(y / 8);
      const lx = (x + Math.floor(hash2(plank, 0, 5) * 40)) % 40;
      if (ly === 7) return P.seam;
      if (lx === 0) return P.seam;
      if (ly === 0) return P.light;
      // 木目
      return Math.sin((x + plank * 13) * 0.35 + ly) > 0.85 ? P.dark : P.base;
    }
    case 'k': { const P = PAL.club; return (x % 16 === 0 || y % 16 === 0) ? P.dark : h < 0.05 ? P.dark : h > 0.95 ? P.light : P.base; }
    case 'm': {
      const P = PAL.tatami;
      const ly = y % 32, lx = x % 16;
      if (ly === 0 || ly === 1) return P.edge;
      return (lx + ly) % 3 === 0 ? P.dark : P.base;
    }
    case 'g': { const P = PAL.pitch; return Math.floor(y / 32) % 2 ? P.dark : P.base; }
    case '#': return PAL.wall.top;
    default: return PAL.out.base;
  }
}

// 地面の記号の格子から、1画素ずつの地面を決める（自然な地面は境目をゆらがせる）
function groundPixels(grid, W, H) {
  const pw = W * T, ph = H * T;
  const out = new Uint8Array(pw * ph);
  const at = (cx, cy) => {
    cx = Math.max(0, Math.min(W - 1, cx)); cy = Math.max(0, Math.min(H - 1, cy));
    return grid[cy][cx];
  };
  const score = new Map();
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    let t = at(Math.floor(x / T), Math.floor(y / T));
    if (GROUND[t]?.natural) {
      // まわり4マスの中心からの距離で重みをつけ、ゆらぎを足していちばん強い地面にする（角が丸くなる）
      const fx = x / T - 0.5, fy = y / T - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      let tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      score.clear();
      const add = (k, w) => { if (GROUND[k]?.natural) score.set(k, (score.get(k) ?? 0) + w); };
      add(at(x0, y0), (1 - tx) * (1 - ty)); add(at(x0 + 1, y0), tx * (1 - ty));
      add(at(x0, y0 + 1), (1 - tx) * ty); add(at(x0 + 1, y0 + 1), tx * ty);
      if (score.size > 1) {
        let best = t, bv = -1;
        for (const [k, v] of score) {
          const n = (noise2(x / 5, y / 5, KEYS.indexOf(k) * 7) - 0.5) * 0.42 + (noise2(x / 2.2, y / 2.2, 40) - 0.5) * 0.12;
          if (v + n > bv) { bv = v + n; best = k; }
        }
        t = best;
      }
    }
    out[y * pw + x] = KEYS.indexOf(t);
  }
  return out;
}

// 境目の処理（ふち・影・しぶき）
function edges(G, pw, ph, x, y, t, col) {
  const g = (dx, dy) => {
    const xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= pw || yy >= ph) return t;
    return KEYS[G[yy * pw + xx]];
  };
  const up = g(0, -1), dn = g(0, 1), lf = g(-1, 0), rt = g(1, 0);
  const isGrass = (k) => k === '.' || k === ',';
  // 水: 岸のすぐ下は影、岸ぎわは白いしぶき
  if (t === 'w') {
    if (g(0, -1) !== 'w' || g(0, -2) !== 'w') return PAL.water.deep;
    if (g(0, -3) !== 'w' && dither(x, y, 0.5)) return PAL.water.deep;
    if (dn !== 'w' || lf !== 'w' || rt !== 'w') return PAL.water.foam;
    if ((g(0, 2) !== 'w' || g(2, 0) !== 'w' || g(-2, 0) !== 'w') && dither(x, y, 0.5)) return PAL.water.light;
    return col;
  }
  // 水に接する陸のふち（岸の土）
  if (t !== 'w' && (dn === 'w' || g(0, 2) === 'w')) return dn === 'w' ? [110, 92, 70] : [150, 126, 96];
  // 草のふち: 草でない地面に接するところは濃く、下側は影
  if (isGrass(t)) {
    if (!isGrass(dn) && dn !== 'S') return PAL.grass.rim;
    if (!isGrass(up) && up !== 'S' && up !== '#' && up !== ' ') return PAL.grass.light;
    if (!isGrass(lf) || !isGrass(rt)) return PAL.grass.rim;
  }
  // 草の下の地面に落ちる影
  if (!isGrass(t) && t !== 'S' && isGrass(up) && (t === 'd' || t === 'p' || t === 'a')) return mul(col, 0.82);
  // 土手の斜面: 上は明るい縁、下は濃い縁
  if (t === 'S') {
    if (up !== 'S') return PAL.slope.light;
    if (dn !== 'S') return PAL.slope.edge;
  }
  // 歩道の縁石（車道に接する側）
  if (t === 's' && (dn === 'r' || up === 'r' || lf === 'r' || rt === 'r')) return PAL.walk.curb;
  if (t === 'r' && (up === 's' || up === 'b')) return mul(col, 0.7);
  // 砂場の木枠
  if (t === 'n' && (up !== 'n' || dn !== 'n' || lf !== 'n' || rt !== 'n')) return [150, 104, 60];
  // 壁: 床に接する下の面は壁紙、そのほかは天井の黒っぽい帯
  return col;
}
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// --- 置き物 ------------------------------------------------------------
// 各置き物は draw(p, ox, oy, o) で描く。ox, oy はマスの左上の画素位置。
// block: 歩けないマス [x, y, w, h]（置き物の左上からの相対）
export const OBJ = {};

const tree = (kind) => ({
  w: 2, h: 3, block: [[0, 2, 2, 1]],
  draw(p, x, y, o) {
    const pal = kind === 'sakura'
      ? ['#8a3a5a', '#d86a96', '#f2a0c0', '#ffd6e6']
      : kind === 'pine' ? ['#1c4a2a', '#2c6a38', '#3e8a46', '#64ac5c'] : ['#1f5a2a', '#2f7a36', '#4aa042', '#7cc85a'];
    // 幹
    p.rect(x + 13, y + 30, 6, 16, '#5a3a24');
    p.rect(x + 13, y + 30, 2, 16, '#7a5232');
    p.rect(x + 17, y + 30, 2, 16, '#40281a');
    p.ellipse(x + 16, y + 46, 9, 2, 'rgba(20,40,20,0.35)');
    // 葉のかたまり（暗→明の順に重ねる）
    const blobs = [[16, 18, 15], [7, 24, 9], [25, 24, 9], [10, 12, 10], [22, 12, 10], [16, 7, 10]];
    for (const [bx, by, r] of blobs) p.circ(x + bx, y + by + 1, r + 1, '#1c1822');
    for (const [bx, by, r] of blobs) p.circ(x + bx, y + by, r, pal[0]);
    for (const [bx, by, r] of blobs) p.circ(x + bx - 1, y + by - 2, r - 2, pal[1]);
    for (const [bx, by, r] of blobs) p.circ(x + bx - 2, y + by - 4, r - 5, pal[2]);
    for (const [bx, by, r] of blobs) if (r > 9) p.circ(x + bx - 4, y + by - 6, 2, pal[3]);
    if (kind === 'sakura') for (let i = 0; i < 14; i++) {
      const a = hash2(o.x, o.y + i, 1), b = hash2(o.x + i, o.y, 2);
      p.rect(x + 3 + a * 26, y + 2 + b * 30, 2, 1, '#fff0f6');
    }
  },
});
OBJ.tree = tree('green');
OBJ.sakura = tree('sakura');
OBJ.pine = tree('pine');

OBJ.bush = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y) {
    p.ellipse(x + 8, y + 14, 8, 2, 'rgba(20,40,20,0.35)');
    p.circ(x + 8, y + 8, 8, '#1c1822');
    p.circ(x + 8, y + 8, 7, '#2f7a36');
    p.circ(x + 7, y + 6, 5, '#4aa042');
    p.rect(x + 4, y + 4, 2, 2, '#7cc85a');
  },
};

OBJ.flowerbed = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y, o) {
    p.rect(x, y + 3, 16, 13, '#7a5a3a');
    p.rect(x + 1, y + 4, 14, 10, '#5a3e26');
    p.rect(x, y + 3, 16, 1, '#b08a5a');
    for (let i = 0; i < 6; i++) {
      const fx = x + 2 + ((i * 5) % 12), fy = y + 5 + ((i * 3) % 7);
      const col = ['#f05a6a', '#f8d84a', '#ffffff', '#f08ac0'][(i + o.x) % 4];
      p.rect(fx, fy + 1, 1, 2, '#3e8a3a');
      p.rect(fx - 1, fy, 3, 1, col); p.rect(fx, fy - 1, 1, 3, col);
    }
  },
};

// 校舎（正面）。w マスの幅、3階建て
OBJ.school = {
  w: 22, h: 8, block: (o) => [[0, 3, o.w, 5]],
  draw(p, x, y, o) {
    const W = o.w * T;
    // 屋上のふち（上から見た屋根）
    p.rect(x, y, W, 10, '#8a8680');
    p.rect(x, y, W, 2, '#a8a49c');
    p.rect(x, y + 9, W, 1, '#4a4642');
    // 時計塔
    const cx = x + W / 2;
    p.rect(cx - 14, y - 14, 28, 24, '#e2dccb');
    p.rect(cx - 14, y - 16, 28, 3, '#8a8680');
    p.circ(cx, y - 2, 8, '#1c1822'); p.circ(cx, y - 2, 7, '#fbf8ee');
    p.rect(cx, y - 7, 1, 5, '#1c1822'); p.rect(cx, y - 2, 4, 1, '#1c1822');
    // 壁
    p.rect(x, y + 10, W, 104, '#ebe5d4');
    for (let i = 0; i < W; i += 2) p.rect(x + i, y + 10, 1, 104, i % 8 === 0 ? '#e2dcca' : '#ebe5d4');
    p.rect(x, y + 10, 3, 104, '#d2cab4'); p.rect(x + W - 3, y + 10, 3, 104, '#d2cab4');
    // 階の帯
    for (const fy of [42, 76]) { p.rect(x, y + fy, W, 3, '#c8c0aa'); p.rect(x, y + fy + 3, W, 1, '#a8a08a'); }
    // 窓（3段）
    for (let f = 0; f < 3; f++) for (let i = 0; i < o.w - 2; i++) {
      if (f === 2 && Math.abs(i - (o.w - 2) / 2 + 0.5) < 2) continue; // 玄関の上は空ける
      const wx = x + 10 + i * 16, wy = y + 16 + f * 34;
      p.rect(wx, wy, 13, 20, '#5a6a7a');
      p.rect(wx + 1, wy + 1, 11, 18, o.night ? '#f6d880' : '#8ec4e8');
      p.rect(wx + 1, wy + 1, 11, 6, o.night ? '#ffeaa8' : '#b8e0f8');
      p.rect(wx + 6, wy + 1, 1, 18, '#5a6a7a');
      p.rect(wx + 1, wy + 10, 11, 1, '#5a6a7a');
      p.rect(wx + 2, wy + 2, 2, 3, '#e8f6ff');
      p.rect(wx - 1, wy + 20, 15, 2, '#b8b09a');
    }
    // 玄関（ガラス戸と庇）
    const ex = cx - 28, ey = y + 80;
    p.rect(ex - 4, ey - 4, 64, 5, '#9a948a');
    p.rect(ex - 4, ey - 4, 64, 1, '#c8c2b6');
    p.rect(ex, ey + 1, 56, 33, '#3a4450');
    for (let i = 0; i < 4; i++) {
      p.rect(ex + 2 + i * 14, ey + 3, 12, 31, '#7fb0d0');
      p.rect(ex + 3 + i * 14, ey + 4, 4, 10, '#c8e4f4');
    }
    // 校名の板
    p.rect(cx - 46, y + 59, 92, 18, '#3a3026');
    p.rect(cx - 45, y + 60, 90, 16, '#efe6d0');
    const t = textSprite('甘栗中学校', 16, '#3a3026');
    p.c.drawImage(t, Math.round(cx - t.width / 2), y + 57);
    // 足もとの影
    p.rect(x, y + 114, W, 3, 'rgba(40,30,20,0.25)');
  },
};

// 部室棟（プレハブ）
OBJ.clubhouse = {
  w: 7, h: 4, block: (o) => [[0, 1, o.w, 3]],
  draw(p, x, y, o) {
    const W = o.w * T;
    p.rect(x, y, W, 14, '#4e6a8a');
    p.rect(x, y, W, 2, '#6e8aaa');
    for (let i = 0; i < W; i += 6) p.rect(x + i, y + 2, 1, 12, '#3e5a7a');
    p.rect(x - 2, y + 13, W + 4, 3, '#2e3a4a');
    p.rect(x, y + 16, W, 46, '#dcd6c6');
    for (let i = 0; i < W; i += 4) p.rect(x + i, y + 16, 1, 46, '#cec8b6');
    // 扉3つ
    for (let i = 0; i < 3; i++) {
      const dx = x + 8 + i * 36;
      p.rect(dx, y + 26, 22, 36, '#5a6672');
      p.rect(dx + 1, y + 27, 20, 35, '#8a96a2');
      p.rect(dx + 3, y + 30, 16, 10, '#b8d8ec');
      p.rect(dx + 16, y + 46, 3, 2, '#e8e0a0');
      p.rect(dx - 1, y + 18, 24, 6, '#efe9da');
      // サッカー部の扉にはボールの印
      if (i === 0) { p.circ(dx + 11, y + 21, 2, '#1c1a22'); p.rect(dx + 10, y + 20, 2, 2, '#f4f4f0'); }
      else p.rect(dx + 4, y + 20, 14, 2, '#b8b0a0');
    }
    p.rect(x, y + 62, W, 2, 'rgba(40,30,20,0.25)');
  },
};

// サッカーゴール（上から見た形）。dir: 'up' は上向き（ゴールの口が下）
OBJ.goal = {
  w: 5, h: 2, block: (o) => [[0, 0, o.w, 1]],
  draw(p, x, y, o) {
    const W = o.w * T, rusty = o.rusty;
    const post = rusty ? '#c8a088' : '#f4f4f0', postD = rusty ? '#8a5a40' : '#b8b8c0';
    if (o.flip) {
      // 手前のゴール: 枠の上に網が奥（下）へ広がる
      p.rect(x + 2, y + 16, W - 4, 14, 'rgba(255,255,255,0.18)');
      for (let i = 0; i < W - 4; i += 3) p.rect(x + 2 + i, y + 16, 1, 14, 'rgba(255,255,255,0.55)');
      for (let j = 0; j < 14; j += 3) p.rect(x + 2, y + 16 + j, W - 4, 1, 'rgba(255,255,255,0.55)');
      p.rect(x, y + 2, 3, 28, postD); p.rect(x + W - 3, y + 2, 3, 28, postD);
      p.rect(x, y + 2, 2, 27, post); p.rect(x + W - 3, y + 2, 2, 27, post);
      p.rect(x, y + 2, W, 3, postD); p.rect(x, y + 2, W, 2, post);
      p.rect(x, y + 30, W, 2, 'rgba(20,30,20,0.3)');
      return;
    }
    // 網
    p.rect(x + 2, y, W - 4, 16, 'rgba(255,255,255,0.18)');
    for (let i = 0; i < W - 4; i += 3) p.rect(x + 2 + i, y, 1, 16, 'rgba(255,255,255,0.55)');
    for (let j = 0; j < 16; j += 3) p.rect(x + 2, y + j, W - 4, 1, 'rgba(255,255,255,0.55)');
    if (rusty) for (let i = 0; i < 5; i++) p.rect(x + 6 + i * 13, y + 4 + (i % 3) * 3, 3, 2, 'rgba(60,40,30,0.5)');
    // 枠
    p.rect(x, y, 3, 22, postD); p.rect(x + W - 3, y, 3, 22, postD);
    p.rect(x, y, 2, 21, post); p.rect(x + W - 3, y, 2, 21, post);
    p.rect(x, y + 16, W, 3, postD); p.rect(x, y + 16, W, 2, post);
    if (rusty) for (let i = 0; i < W; i += 7) p.rect(x + i, y + 16, 2, 2, '#9a5a3a');
    p.rect(x, y + 21, W, 2, 'rgba(20,30,20,0.3)');
  },
};

// 金網のフェンス（横向き）
OBJ.fence = {
  w: 1, h: 1, block: (o) => [[0, 0, o.w, 1]],
  draw(p, x, y, o) {
    const W = o.w * T;
    p.rect(x, y + 2, W, 16, 'rgba(160,170,170,0.18)');
    for (let i = 0; i < W; i++) for (let j = 0; j < 16; j++) if ((i + j) % 4 === 0 || (i - j + 64) % 4 === 0) p.rect(x + i, y + 2 + j, 1, 1, 'rgba(190,200,200,0.75)');
    for (let i = 0; i <= W; i += 32) { p.rect(x + i, y - 2, 2, 22, '#7a8284'); p.rect(x + i, y - 2, 1, 22, '#aab2b4'); }
    p.rect(x, y + 1, W, 2, '#8a9294');
    p.rect(x, y + 1, W, 1, '#c2caca');
  },
};
// 金網のフェンス（縦向き）
OBJ.vfence = {
  w: 1, h: 1, block: (o) => [[0, 0, 1, o.h]],
  draw(p, x, y, o) {
    const H = o.h * T;
    p.rect(x + 6, y - 8, 4, H + 8, 'rgba(160,170,170,0.25)');
    for (let j = -8; j < H; j += 2) p.rect(x + 7, y + j, 2, 1, 'rgba(200,208,208,0.8)');
    for (let j = 0; j <= H; j += 32) { p.rect(x + 6, y + j - 12, 4, 14, '#7a8284'); p.rect(x + 6, y + j - 12, 1, 14, '#aab2b4'); }
  },
};
// 白い木の柵
OBJ.rail = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y, o) {
    const W = o.w * T;
    for (let i = 0; i <= W; i += 8) { p.rect(x + i, y + 2, 3, 12, '#5a4a3a'); p.rect(x + i, y + 2, 2, 11, '#f2eee4'); }
    p.rect(x, y + 5, W, 2, '#f2eee4'); p.rect(x, y + 7, W, 1, '#a89a88');
  },
};

// 校門
OBJ.gate = {
  w: 6, h: 2, block: [[0, 1, 1, 1], [5, 1, 1, 1]],
  draw(p, x, y, o) {
    for (const gx of [x, x + 80]) {
      p.rect(gx, y + 2, 16, 30, '#8e8678');
      p.rect(gx + 1, y + 2, 14, 28, '#b6ae9e');
      p.rect(gx, y, 16, 4, '#6e665a');
      p.rect(gx + 2, y + 6, 12, 1, '#d2cab8');
    }
    // 表札
    p.rect(x + 3, y + 10, 10, 18, '#efe6d0');
    p.rect(x + 3, y + 10, 10, 1, '#8e8678');
    // 開いた門扉（右に寄せてある）
    for (let i = 0; i < 20; i += 3) p.rect(x + 82 - 22 + i, y + 18, 1, 12, '#6a7276');
    p.rect(x + 60, y + 18, 22, 2, '#8a9296'); p.rect(x + 60, y + 28, 22, 2, '#8a9296');
  },
};

OBJ.bench = {
  w: 2, h: 1, block: [[0, 0, 2, 1]],
  draw(p, x, y) {
    p.rect(x + 2, y + 12, 28, 2, 'rgba(30,40,30,0.3)');
    p.rect(x + 3, y + 9, 2, 4, '#3a3a40'); p.rect(x + 27, y + 9, 2, 4, '#3a3a40');
    p.rect(x + 1, y + 3, 30, 7, '#7a4a2a');
    p.rect(x + 1, y + 3, 30, 2, '#a8683a'); p.rect(x + 1, y + 6, 30, 1, '#5a3420');
    p.rect(x + 1, y, 30, 3, '#8a5a34');
  },
};

OBJ.vending = {
  w: 1, h: 2, block: [[0, 1, 1, 1]],
  draw(p, x, y, o) {
    const col = o.color ?? '#d83a3a';
    p.rect(x, y + 4, 16, 28, '#1c1822');
    p.rect(x + 1, y + 5, 14, 26, col);
    p.rect(x + 2, y + 7, 12, 10, '#e8f4fa');
    for (let i = 0; i < 4; i++) { p.rect(x + 3 + i * 3, y + 9, 2, 3, ['#f08a2a', '#3a8ad8', '#f2d84a', '#4aa84a'][i]); p.rect(x + 3 + i * 3, y + 13, 2, 3, ['#e8e8e8', '#d84a4a', '#7a4a2a', '#5ac8e8'][i]); }
    p.rect(x + 3, y + 22, 10, 4, '#2a2630');
    p.rect(x + 1, y + 5, 14, 1, '#ffffff');
    p.rect(x, y + 32, 16, 1, 'rgba(20,20,20,0.3)');
  },
};

OBJ.lamp = {
  w: 1, h: 3, block: [[0, 2, 1, 1]],
  draw(p, x, y, o) {
    p.rect(x + 7, y + 6, 2, 40, '#4a5056');
    p.rect(x + 7, y + 6, 1, 40, '#7a8086');
    p.rect(x + 3, y + 2, 10, 5, '#3a4046');
    p.rect(x + 4, y + 6, 8, 2, o.night ? '#fff6c8' : '#e8eef0');
    p.rect(x + 5, y + 46, 6, 2, '#3a4046');
  },
  light: [8, 10, 46],
};

OBJ.pole = {
  w: 1, h: 4, block: [[0, 3, 1, 1]],
  draw(p, x, y) {
    p.rect(x + 6, y, 4, 62, '#8a8274');
    p.rect(x + 6, y, 1, 62, '#b2aa9c');
    p.rect(x, y + 6, 16, 2, '#5a544a');
    p.rect(x + 1, y + 4, 2, 2, '#e8e4d8'); p.rect(x + 13, y + 4, 2, 2, '#e8e4d8');
    p.rect(x + 9, y + 20, 4, 8, '#6a6a6a');
  },
};

// 商店（正面）。kind: 八百屋・肉屋・駄菓子屋・本屋・喫茶
OBJ.shop = {
  w: 4, h: 4, block: (o) => [[0, 0, o.w, 3]],
  draw(p, x, y, o) {
    const W = o.w * T;
    const k = { yaoya: ['#3a9a4a', '#f4f0e0', '八百屋'], niku: ['#c83a3a', '#f4f0e0', 'かしわ'], dagashi: ['#e8a030', '#fff4d8', 'だがし'], hon: ['#3a5ab0', '#eef0f8', '本屋'], kissa: ['#6a4a3a', '#f0e4d0', '喫茶'] }[o.kind] ?? ['#888', '#eee', ''];
    // 屋根
    p.rect(x - 2, y, W + 4, 12, '#5a5a66');
    for (let i = 0; i < W + 4; i += 4) p.rect(x - 2 + i, y, 2, 12, '#6a6a76');
    p.rect(x - 2, y + 11, W + 4, 2, '#3a3a44');
    // 2階の壁と窓
    p.rect(x, y + 13, W, 16, '#e6dcc8');
    p.rect(x + 8, y + 15, 14, 10, '#6a7a8a'); p.rect(x + 9, y + 16, 12, 8, '#a8d0e8');
    p.rect(x + W - 22, y + 15, 14, 10, '#6a7a8a'); p.rect(x + W - 21, y + 16, 12, 8, '#a8d0e8');
    // 看板
    p.rect(x + 2, y + 18, W - 4, 18, '#3a3026');
    p.rect(x + 3, y + 19, W - 6, 16, k[1]);
    const t = textSprite(k[2], 16, '#2a2220');
    p.c.drawImage(t, Math.round(x + W / 2 - t.width / 2), y + 16);
    // 日よけ（しま）
    for (let i = 0; i < W; i += 8) { p.rect(x + i, y + 36, 4, 6, k[0]); p.rect(x + i + 4, y + 36, 4, 6, '#f4f0e8'); }
    for (let i = 0; i < W; i += 8) { p.rect(x + i, y + 42, 4, 2, k[0]); }
    // 店先
    p.rect(x, y + 44, W, 4, '#3a3430');
    if (o.kind === 'yaoya') for (let i = 0; i < 4; i++) {
      p.rect(x + 4 + i * 15, y + 40, 12, 7, '#a87a4a');
      const fr = ['#e83a2a', '#f2b030', '#4ab040', '#a84ab0'][i];
      for (let j = 0; j < 4; j++) p.rect(x + 5 + i * 15 + j * 3, y + 38 + (j % 2), 2, 2, fr);
    }
    if (o.kind === 'niku') { p.rect(x + 8, y + 39, W - 16, 8, '#d8e4ea'); p.rect(x + 10, y + 41, 8, 3, '#e8a868'); p.rect(x + 22, y + 41, 8, 3, '#d86a5a'); p.rect(x + 34, y + 41, 8, 3, '#e8c27a'); }
    if (o.kind === 'dagashi') for (let i = 0; i < 8; i++) p.rect(x + 4 + i * 7, y + 40, 5, 5, ['#f05a8a', '#5ac8f0', '#f8e04a', '#7ad86a'][i % 4]);
    if (o.kind === 'hon') { p.rect(x + 6, y + 39, W - 12, 8, '#7a5a3a'); for (let i = 0; i < 12; i++) p.rect(x + 8 + i * 4, y + 39, 3, 6, ['#d84a4a', '#4a6ad8', '#e8d84a', '#4aa84a'][i % 4]); }
    if (o.kind === 'kissa') { p.rect(x + W / 2 - 8, y + 38, 16, 10, '#5a3a2a'); p.rect(x + W / 2 - 6, y + 40, 12, 6, '#f8d890'); }
    p.rect(x, y + 48, W, 2, 'rgba(30,20,20,0.3)');
  },
};

// 家（瓦屋根）
OBJ.house = {
  w: 5, h: 5, block: (o) => [[0, 1, o.w, 4]],
  draw(p, x, y, o) {
    const W = o.w * T;
    const roof = o.roof ?? '#4a5a7a';
    const r2 = mixHex(roof, '#ffffff', 0.25), r3 = mixHex(roof, '#000000', 0.35);
    // 屋根（台形）
    p.poly([[x - 4, y + 30], [x + 10, y], [x + W - 10, y], [x + W + 4, y + 30]], r3);
    p.poly([[x - 2, y + 28], [x + 11, y + 2], [x + W - 11, y + 2], [x + W + 2, y + 28]], roof);
    for (let j = 4; j < 28; j += 4) p.rect(x + 10 - j * 0.45, y + j, W - 20 + j * 0.9, 1, r3);
    p.rect(x + 11, y + 2, W - 22, 2, r2);
    p.rect(x - 4, y + 30, W + 8, 2, '#2a2a32');
    // 壁
    p.rect(x, y + 32, W, 44, '#efe8d8');
    p.rect(x, y + 32, W, 2, '#cfc6b2');
    // 窓と戸
    p.rect(x + 8, y + 40, 18, 14, '#5a4a3a'); p.rect(x + 9, y + 41, 16, 12, o.night ? '#f6d880' : '#a8d0e8'); p.rect(x + 17, y + 41, 1, 12, '#5a4a3a');
    p.rect(x + W - 30, y + 46, 20, 30, '#6a4a32'); p.rect(x + W - 29, y + 47, 18, 29, '#8a6444');
    for (let i = 0; i < 18; i += 3) p.rect(x + W - 29 + i, y + 47, 1, 29, '#7a5638');
    p.rect(x + W - 14, y + 62, 2, 2, '#e8d070');
    if (o.name) {
      p.rect(x + W - 40, y + 50, 8, 12, '#d8c8a0');
      const t = textSprite(o.name, 8, '#3a2a1a');
      p.c.save(); p.c.translate(x + W - 40, y + 50); p.c.restore();
    }
    p.rect(x, y + 76, W, 3, 'rgba(30,20,20,0.3)');
  },
};

// 鉄橋（縦に川をまたぐ）
OBJ.bridge = {
  w: 3, h: 10, block: [],
  draw(p, x, y, o) {
    const H = o.h * T;
    // 橋脚
    for (let j = 40; j < H; j += 56) { p.rect(x + 10, y + j, 28, 10, '#8a8478'); p.rect(x + 10, y + j + 10, 28, 4, 'rgba(20,40,80,0.4)'); }
    // 橋桁
    p.rect(x + 4, y, 40, H, '#4a4e58');
    p.rect(x + 6, y, 36, H, '#6a6e78');
    // 線路
    p.rect(x + 14, y, 2, H, '#a8a8b0'); p.rect(x + 32, y, 2, H, '#a8a8b0');
    for (let j = 0; j < H; j += 6) p.rect(x + 10, y + j, 28, 2, '#5a4a3a');
    // トラス（赤い鉄骨）
    for (const sx of [x + 2, x + 42]) {
      p.rect(sx, y, 4, H, '#a83a2a'); p.rect(sx, y, 1, H, '#d86a4a');
      for (let j = 0; j < H; j += 24) { p.line(sx + 2, y + j, sx + 2, y + j + 24, '#8a2a1a', 2); }
    }
    for (let j = 0; j < H; j += 24) { p.line(x + 4, y + j, x + 44, y + j + 24, 'rgba(140,40,30,0.6)', 1); p.line(x + 44, y + j, x + 4, y + j + 24, 'rgba(140,40,30,0.6)', 1); }
    p.rect(x + 46, y, 3, H, 'rgba(20,40,80,0.35)');
  },
};

// 土手の階段（コンクリート）
OBJ.stairs = {
  w: 2, h: 3, block: [], walk: true,
  draw(p, x, y, o) {
    const H = o.h * T;
    p.rect(x, y, 32, H, '#a8a49a');
    for (let j = 0; j < H; j += 5) { p.rect(x + 1, y + j, 30, 1, '#d2cec4'); p.rect(x + 1, y + j + 4, 30, 1, '#7a766e'); }
    p.rect(x, y, 2, H, '#7a766e'); p.rect(x + 30, y, 2, H, '#7a766e');
  },
};

// 葦（川べり）
OBJ.reeds = {
  w: 1, h: 1, block: [],
  draw(p, x, y, o) {
    for (let i = 0; i < 7; i++) {
      const rx = x + 1 + i * 2 + Math.floor(hash2(o.x, i, 3) * 2), h = 8 + Math.floor(hash2(o.y, i, 4) * 8);
      p.rect(rx, y + 16 - h, 1, h, i % 2 ? '#6a8a3a' : '#8aa84a');
      p.rect(rx, y + 16 - h - 2, 1, 3, '#a8885a');
    }
  },
};

// 公園のタイヤ（半分うまったもの）
OBJ.tires = {
  w: 4, h: 1, block: [[0, 0, 4, 1]],
  draw(p, x, y) {
    const cols = ['#e04a3a', '#f0c030', '#3a8ad8', '#4ab04a'];
    for (let i = 0; i < 4; i++) {
      const tx = x + 8 + i * 16;
      p.ellipse(tx, y + 13, 7, 2, 'rgba(30,30,20,0.3)');
      p.circ(tx, y + 8, 7, '#1c1822');
      p.circ(tx, y + 8, 6, cols[i]);
      p.circ(tx, y + 8, 3, '#1c1822');
      p.rect(tx - 5, y + 3, 3, 2, '#ffffff80');
      p.rect(tx - 7, y + 10, 15, 4, '#c8b48a');
    }
  },
};
// 木から吊るしたタイヤ（剛の特訓）
OBJ.hangtire = {
  w: 2, h: 3, block: [[0, 2, 2, 1]],
  draw(p, x, y) {
    // 木の枝（そばの木から伸びる）
    p.rect(x - 6, y + 4, 40, 4, '#5a3a24'); p.rect(x - 6, y + 4, 40, 1, '#7a5232');
    p.rect(x + 15, y + 8, 1, 18, '#c8b48a');
    p.circ(x + 16, y + 32, 8, '#1c1822'); p.circ(x + 16, y + 32, 7, '#2a2830'); p.circ(x + 16, y + 32, 4, '#1c1822');
    p.rect(x + 11, y + 26, 3, 2, '#5a5a62');
    // 足もとのすり減った土
    p.ellipse(x + 16, y + 44, 12, 3, '#c4a070');
  },
};
OBJ.swing = {
  w: 4, h: 3, block: [[0, 2, 4, 1]],
  draw(p, x, y) {
    p.rect(x + 2, y, 60, 4, '#d84a3a'); p.rect(x + 2, y, 60, 1, '#f07a6a');
    for (const px of [x + 2, x + 58]) { p.rect(px, y, 4, 44, '#d84a3a'); p.rect(px, y, 1, 44, '#f07a6a'); }
    for (const sx of [x + 18, x + 40]) {
      p.rect(sx, y + 4, 1, 28, '#8a8a92'); p.rect(sx + 7, y + 4, 1, 28, '#8a8a92');
      p.rect(sx - 1, y + 32, 10, 3, '#3a6ad8'); p.rect(sx - 1, y + 32, 10, 1, '#6a9af0');
      p.ellipse(sx + 4, y + 42, 7, 2, '#c4a070');
    }
  },
};
OBJ.slide = {
  w: 2, h: 4, block: [[0, 0, 2, 3]],
  draw(p, x, y) {
    p.rect(x + 2, y, 28, 18, '#3a8ad8'); p.rect(x + 4, y + 2, 24, 14, '#f0c030');
    p.rect(x + 2, y + 18, 4, 10, '#7a7a82'); p.rect(x + 26, y + 18, 4, 10, '#7a7a82');
    p.poly([[x + 8, y + 16], [x + 24, y + 16], [x + 26, y + 56], [x + 6, y + 56]], '#e04a3a');
    p.poly([[x + 10, y + 16], [x + 22, y + 16], [x + 23, y + 54], [x + 9, y + 54]], '#f2786a');
    p.rect(x + 12, y + 18, 8, 34, '#f8a090');
  },
};

OBJ.sign = {
  w: 1, h: 2, block: [[0, 1, 1, 1]],
  draw(p, x, y, o) {
    p.rect(x + 7, y + 10, 2, 20, '#6a5a4a');
    const t = textSprite(o.text ?? '', 16, '#3a3026');
    const w = t.width - 4;
    p.rect(x + 8 - w / 2 - 2, y - 2, w + 4, 20, '#3a3026'); p.rect(x + 8 - w / 2 - 1, y - 1, w + 2, 18, '#f0e8d4');
    p.c.drawImage(t, Math.round(x + 8 - t.width / 2), y - 3);
  },
};

// 横断歩道（車道の上）
OBJ.crosswalk = {
  w: 2, h: 4, block: [], walk: true, ground: true,
  draw(p, x, y, o) {
    const H = o.h * T;
    for (let j = 2; j < H - 1; j += 6) p.rect(x + 2, y + j, 28, 4, '#ecebe4');
  },
};
// 車道の中央線
OBJ.centerline = {
  w: 1, h: 1, block: [], walk: true, ground: true,
  draw(p, x, y, o) { for (let i = 0; i < o.w * T; i += 16) p.rect(x + i, y + 7, 10, 2, '#ecd04a'); },
};

// 白線（グラウンド・ピッチ）
OBJ.field = {
  w: 1, h: 1, block: [], walk: true, ground: true,
  draw(p, x, y, o) {
    const W = o.w * T, H = o.h * T, col = o.grass ? '#f4f6f0' : 'rgba(250,250,244,0.85)';
    const L = (a, b, w, h) => p.rect(x + a, y + b, w, h, col);
    L(0, 0, W, 2); L(0, H - 2, W, 2); L(0, 0, 2, H); L(W - 2, 0, 2, H);
    L(0, H / 2 - 1, W, 2);
    p.ring(x + W / 2, y + H / 2, Math.min(W, H) * 0.14, 2, col);
    const pw = W * 0.56, ph = H * 0.15;
    L((W - pw) / 2, 0, 2, ph); L((W + pw) / 2 - 2, 0, 2, ph); L((W - pw) / 2, ph, pw, 2);
    L((W - pw) / 2, H - ph, 2, ph); L((W + pw) / 2 - 2, H - ph, 2, ph); L((W - pw) / 2, H - ph - 2, pw, 2);
    const gw = W * 0.28, gh = H * 0.06;
    L((W - gw) / 2, 0, 2, gh); L((W + gw) / 2 - 2, 0, 2, gh); L((W - gw) / 2, gh, gw, 2);
    L((W - gw) / 2, H - gh, 2, gh); L((W + gw) / 2 - 2, H - gh, 2, gh); L((W - gw) / 2, H - gh - 2, gw, 2);
    p.rect(x + W / 2 - 1, y + H / 2 - 1, 3, 3, col);
  },
};

// 観客席（スタジアムの縁）
OBJ.stands = {
  w: 1, h: 1, block: (o) => [[0, 0, o.w, o.h]],
  draw(p, x, y, o) {
    const W = o.w * T, H = o.h * T;
    p.rect(x, y, W, H, '#4a4e5a');
    for (let j = 0; j < H; j += 8) {
      p.rect(x, y + j + 6, W, 2, '#6a6e7a');
      p.rect(x, y + j + 7, W, 1, '#3a3e48');
      for (let i = 1; i < W - 2; i += 4) {
        const r = hash2(Math.floor((x + i) / 4), Math.floor((y + j) / 8), 2);
        if (r < 0.8) {
          const col = ['#d8d8e0', '#2a2a3a', '#c84a4a', '#3a6ad8', '#f0c030', '#a4452a', '#4aa84a'][Math.floor(r * 8.7) % 7];
          p.rect(x + i, y + j + 1, 3, 2, ['#2a2026', '#4a3426', '#1c1a22', '#7a5a3a'][Math.floor(r * 13) % 4]);
          p.rect(x + i, y + j + 3, 3, 3, col);
          p.rect(x + i, y + j + 3, 3, 1, '#e8c4a0');
        }
      }
    }
  },
};

// --- 室内 ---
OBJ.wallface = { // 壁の正面（床の上の部分）
  w: 1, h: 1, block: [[0, 0, 1, 1]], ground: true,
  draw(p, x, y, o) {
    const W = o.w * T, H = o.h * T;
    p.rect(x, y, W, H, o.color ?? '#efe6d2');
    for (let i = 0; i < W; i += 4) p.rect(x + i, y, 1, H, mixHex(o.color ?? '#efe6d2', '#000', 0.05));
    p.rect(x, y + H - 4, W, 4, o.base ?? '#a8865e'); p.rect(x, y + H - 4, W, 1, '#c8a67e');
    p.rect(x, y, W, 2, 'rgba(0,0,0,0.15)');
  },
};
OBJ.blackboard = {
  w: 6, h: 2, block: [],
  draw(p, x, y, o) {
    const W = o.w * T;
    p.rect(x, y + 2, W, 24, '#8a6a44'); p.rect(x + 2, y + 4, W - 4, 20, '#2f5a42');
    p.rect(x + 2, y + 4, W - 4, 2, '#3e7054');
    const t = textSprite(o.text ?? '', 16, '#e8efe8');
    p.c.drawImage(t, x + 10, y + 3);
    p.rect(x + 4, y + 26, W - 8, 2, '#6a5034'); p.rect(x + 20, y + 25, 4, 1, '#ffffff'); p.rect(x + 30, y + 25, 3, 1, '#f0c8d0');
  },
};
OBJ.window = {
  w: 2, h: 2, block: [],
  draw(p, x, y, o) {
    const W = o.w * T;
    p.rect(x, y + 2, W, 22, '#8a96a2'); p.rect(x + 2, y + 4, W - 4, 18, o.night ? '#2a3a6a' : '#a8d4f0');
    p.rect(x + 2, y + 4, W - 4, 6, o.night ? '#3a4a8a' : '#c8e6f8');
    p.rect(x + W / 2, y + 4, 1, 18, '#8a96a2');
    if (!o.night) p.rect(x + 4, y + 6, 3, 4, '#ffffff');
  },
};
OBJ.sidewin = {
  w: 1, h: 1, block: [],
  draw(p, x, y, o) {
    const H = o.h * T;
    p.rect(x + 3, y, 10, H, '#8a96a2');
    for (let j = 0; j < H; j += 24) {
      p.rect(x + 4, y + j + 1, 8, 22, o.night ? '#2a3a6a' : '#a8d4f0');
      p.rect(x + 4, y + j + 1, 3, 22, o.night ? '#3a4a8a' : '#d0ecfa');
    }
    // 窓から差しこむ光
    if (!o.night) for (let j = 0; j < H; j += 24) p.ditherRect(x + 16, y + j + 4, 24, 16, 0.25, '#fff6d8');
  },
};
OBJ.desk = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y) {
    p.rect(x + 2, y + 1, 12, 8, '#5a4a3a'); p.rect(x + 2, y + 1, 12, 7, '#d8b47a'); p.rect(x + 2, y + 1, 12, 1, '#ecd0a0');
    p.rect(x + 3, y + 9, 1, 3, '#6a6e74'); p.rect(x + 12, y + 9, 1, 3, '#6a6e74');
    p.rect(x + 4, y + 11, 8, 4, '#8a6a4a'); p.rect(x + 4, y + 11, 8, 1, '#b08a5a');
  },
};
OBJ.lectern = {
  w: 2, h: 1, block: [[0, 0, 2, 1]],
  draw(p, x, y) { p.rect(x + 2, y, 28, 14, '#6a4a2a'); p.rect(x + 3, y + 1, 26, 6, '#a8784a'); p.rect(x + 3, y + 1, 26, 1, '#c89a6a'); },
};
OBJ.lockers = {
  w: 4, h: 2, block: (o) => [[0, 1, o.w, 1]],
  draw(p, x, y, o) {
    const W = o.w * T;
    p.rect(x, y, W, 30, '#5a6670');
    for (let i = 0; i < W; i += 8) {
      p.rect(x + i + 1, y + 1, 6, 28, o.color ?? '#8aa0b0');
      p.rect(x + i + 1, y + 1, 6, 1, '#c0d0dc');
      p.rect(x + i + 2, y + 4, 4, 1, '#5a6670'); p.rect(x + i + 2, y + 6, 4, 1, '#5a6670');
      p.rect(x + i + 5, y + 15, 1, 3, '#e8e8e0');
    }
    p.rect(x, y + 30, W, 2, 'rgba(0,0,0,0.25)');
  },
};
OBJ.clubbench = {
  w: 4, h: 1, block: (o) => [[0, 0, o.w, 1]],
  draw(p, x, y, o) { const W = o.w * T; p.rect(x + 2, y + 4, W - 4, 7, '#6a4a2a'); p.rect(x + 2, y + 4, W - 4, 4, '#b07a44'); p.rect(x + 2, y + 4, W - 4, 1, '#d09a64'); },
};
OBJ.ballbasket = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y) {
    p.rect(x + 1, y + 4, 14, 11, '#4a4a52');
    for (let i = 0; i < 6; i++) { const bx = x + 3 + (i % 3) * 4, by = y + 2 + Math.floor(i / 3) * 4; p.rect(bx, by, 4, 4, '#1c1a22'); p.rect(bx, by, 3, 3, '#f2f2ee'); p.rect(bx + 1, by + 1, 1, 1, '#2a2830'); }
    for (let i = 0; i < 14; i += 3) p.rect(x + 1 + i, y + 8, 1, 7, '#6a6a72');
  },
};
OBJ.whiteboard = {
  w: 3, h: 2, block: [],
  draw(p, x, y) {
    p.rect(x + 2, y + 2, 44, 24, '#8a8e94'); p.rect(x + 3, y + 3, 42, 22, '#f6f6f2');
    p.ring(x + 24, y + 14, 5, 1, '#3a6ad8');
    for (const [a, b] of [[10, 8], [12, 18], [34, 8], [36, 18], [24, 6]]) { p.rect(x + a, y + b, 2, 1, '#d83a3a'); p.rect(x + a + 1, y + b - 1, 1, 3, '#d83a3a'); }
    p.line(x + 12, y + 18, x + 22, y + 12, '#1c1822');
  },
};
OBJ.bed = {
  w: 2, h: 3, block: [[0, 0, 2, 3]],
  draw(p, x, y) {
    p.rect(x + 1, y + 2, 30, 44, '#6a4a32'); p.rect(x + 3, y + 4, 26, 40, '#eae6dc');
    p.rect(x + 5, y + 6, 22, 8, '#ffffff');
    p.rect(x + 3, y + 16, 26, 28, '#3a6ad8'); p.rect(x + 3, y + 16, 26, 2, '#6a9af0');
    for (let j = 22; j < 44; j += 6) p.rect(x + 3, y + j, 26, 1, '#2a52b0');
  },
};
OBJ.studydesk = {
  w: 2, h: 2, block: [[0, 0, 2, 2]],
  draw(p, x, y) {
    p.rect(x + 1, y + 2, 30, 14, '#5a3e26'); p.rect(x + 2, y + 3, 28, 10, '#a87a4a');
    p.rect(x + 4, y + 4, 8, 6, '#f4f0e4'); p.rect(x + 22, y + 1, 4, 6, '#3a3a42'); p.rect(x + 20, y + 4, 8, 2, '#f8e8a0');
    p.rect(x + 10, y + 20, 12, 8, '#7a5a3a'); p.rect(x + 10, y + 20, 12, 2, '#9a7a52');
  },
};
OBJ.poster = {
  w: 1, h: 2, block: [],
  draw(p, x, y) {
    p.rect(x + 1, y + 2, 14, 20, '#f4f0e4'); p.rect(x + 2, y + 3, 12, 12, '#3a8a4a');
    p.rect(x + 5, y + 6, 6, 6, '#f8f8f4'); p.rect(x + 7, y + 8, 2, 2, '#1c1822'); p.rect(x + 3, y + 17, 10, 2, '#d83a3a');
  },
};
OBJ.shelf = {
  w: 2, h: 2, block: [[0, 1, 2, 1]],
  draw(p, x, y) {
    p.rect(x + 1, y + 2, 30, 30, '#6a4a2a'); p.rect(x + 3, y + 4, 26, 26, '#8a6a4a');
    for (let r = 0; r < 3; r++) { p.rect(x + 3, y + 12 + r * 9, 26, 2, '#5a3a22'); for (let i = 0; i < 8; i++) p.rect(x + 4 + i * 3, y + 5 + r * 9, 2, 7, ['#d84a4a', '#4a6ad8', '#e8d84a', '#4aa84a', '#a84ab0'][(i + r) % 5]); }
  },
};
OBJ.ball = {
  w: 1, h: 1, block: [],
  draw(p, x, y) { p.circ(x + 8, y + 10, 4, '#1c1a22'); p.circ(x + 8, y + 10, 3, '#f4f4f0'); p.rect(x + 7, y + 9, 2, 2, '#2a2830'); p.rect(x + 5, y + 14, 7, 1, 'rgba(0,0,0,0.25)'); },
};
OBJ.cone = {
  w: 1, h: 1, block: [],
  draw(p, x, y) { p.poly([[x + 8, y + 3], [x + 12, y + 13], [x + 4, y + 13]], '#f07a2a'); p.rect(x + 6, y + 8, 4, 2, '#ffffff'); p.rect(x + 3, y + 13, 10, 2, '#c85a1a'); },
};
OBJ.trophy = {
  w: 1, h: 1, block: [],
  draw(p, x, y) { p.rect(x + 5, y + 4, 6, 5, '#d8a930'); p.rect(x + 6, y + 9, 4, 3, '#b08820'); p.rect(x + 4, y + 12, 8, 2, '#6a4a2a'); p.rect(x + 6, y + 5, 1, 3, '#f8e080'); },
};
OBJ.mat = {
  w: 2, h: 1, block: [], ground: true, walk: true,
  draw(p, x, y, o) { p.rect(x + 2, y + 2, o.w * T - 4, 12, '#a84a3a'); p.rect(x + 4, y + 4, o.w * T - 8, 8, '#c86a54'); },
};
OBJ.door = {
  w: 2, h: 1, block: [], ground: true, walk: true,
  draw(p, x, y) { p.rect(x + 2, y, 28, 16, '#6a4a32'); p.rect(x + 4, y, 24, 14, '#8a6444'); p.rect(x + 4, y + 14, 24, 2, '#3a2a1a'); },
};
OBJ.trash = {
  w: 1, h: 1, block: [[0, 0, 1, 1]],
  draw(p, x, y) { p.rect(x + 3, y + 2, 10, 13, '#3a6a4a'); p.rect(x + 3, y + 2, 10, 2, '#5a8a6a'); p.rect(x + 2, y + 1, 12, 2, '#2a4a3a'); },
};

export function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// --- マップの定義 -------------------------------------------------------
// ground: 地面の記号（1文字 = 1マス）/ objs: [種類, x, y, {追加}] / spots: 人や出入口の印
export const MAPS = [
  {
    id: 'school', name: '甘栗中学校（校舎前・グラウンド）', tone: 'day',
    note: '校舎の前に IMHS が立つ。左下が部室棟。グラウンドは土で、白線とゴールつき。下の校門から通学路へ。',
    ground: [
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..............................',
      '..cccccccccccccccccccccccccc..',
      '..cccccccccccccccccccccccccc..',
      '..cccccccccccccccccccccccccc..',
      '..............................',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.ddddddddddddddddddddddddddd..',
      '.dddddddddddddddddddddddddddd.',
      '..........pppppppppp..........',
      '..........pppppppppp..........',
      '............pppppp............',
    ],
    objs: [
      ['school', 4, 1, { w: 22 }],
      ['sakura', 0, 5], ['sakura', 27, 5], ['sakura', 1, 9], ['sakura', 27, 9],
      ['flowerbed', 6, 8], ['flowerbed', 7, 8], ['flowerbed', 22, 8], ['flowerbed', 23, 8],
      ['field', 9, 13, { w: 18, h: 14 }],
      ['goal', 15, 12, { w: 6 }], ['goal', 15, 26, { w: 6, flip: true }],
      ['clubhouse', 1, 13, { w: 7 }],
      ['bench', 3, 19], ['bench', 3, 22], ['ballbasket', 6, 18],
      ['vfence', 0, 12, { h: 17 }], ['vfence', 29, 12, { h: 17 }],
      ['fence', 0, 28, { w: 10 }], ['fence', 20, 28, { w: 10 }],
      ['gate', 12, 28],
      ['tree', 0, 25], ['tree', 27, 25],
      ['sign', 22, 11, { text: '甘栗中' }],
    ],
    spots: [
      { x: 14, y: 9, label: 'IMHS', kind: 'npc', who: 'imhs' },
      { x: 15, y: 30, label: '通学路へ', kind: 'exit' },
      { x: 4, y: 16, label: '部室', kind: 'door' },
      { x: 15, y: 8, label: '教室へ', kind: 'door' },
    ],
    start: [15, 11],
  },
  {
    id: 'town', name: '通学路・商店街', tone: 'day',
    note: '上に商店街、下に住宅。左下が剛の家。左上は甘栗中へ、右は河川敷へ。',
    ground: [
      '................................',
      '................................',
      '................................',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      'ssssssssssssssssssssssssssssssss',
      'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
      'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
      'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
      'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
      'ssssssssssssssssssssssssssssssss',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '...pp..............pp...........',
      '...pp..............pp.......ppp.',
      '...pppppppppppppppppppppppppppp.',
      '................................',
      '................................',
    ],
    objs: [
      ['shop', 0, 0, { kind: 'yaoya', w: 4 }], ['shop', 5, 0, { kind: 'niku', w: 4 }], ['shop', 10, 0, { kind: 'dagashi', w: 4 }],
      ['shop', 18, 0, { kind: 'hon', w: 4 }], ['shop', 23, 0, { kind: 'kissa', w: 4 }],
      ['vending', 15, 2, { color: '#d83a3a' }], ['vending', 16, 2, { color: '#3a6ad8' }],
      ['centerline', 0, 7, { w: 32 }], ['centerline', 0, 8, { w: 0 }],
      ['crosswalk', 13, 6, { h: 4 }],
      ['pole', 3, 7], ['pole', 21, 7], ['lamp', 9, 2], ['lamp', 28, 2],
      ['house', 1, 11, { w: 5, roof: '#3a4a6a', name: '米野' }], ['house', 8, 11, { w: 5, roof: '#6a3a3a' }],
      ['house', 15, 11, { w: 5, roof: '#3a5a4a' }], ['house', 22, 11, { w: 5, roof: '#5a4a3a' }],
      ['tree', 28, 11], ['bush', 7, 16], ['bush', 14, 16], ['bush', 21, 16],
      ['sign', 30, 15, { text: '河川敷→' }],
    ],
    spots: [
      { x: 3, y: 16, label: '剛の家', kind: 'door' },
      { x: 0, y: 5, label: '甘栗中へ', kind: 'exit' },
      { x: 31, y: 18, label: '河川敷へ', kind: 'exit' },
    ],
    start: [4, 18],
  },
  {
    id: 'riverbank', name: '河川敷', tone: 'evening',
    note: '若杉と出会う場所。上が川と鉄橋、まんなかが土のサッカー広場（錆びたゴール）、下が土手。土手の階段から上の道へ。',
    ground: [
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'aaaawwwwwwwwwwwaaaaaaawwwwwwwwwwww',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      ',,,,,,aaaaaaaaaaaaaaaaaaaaa,,,,,,,',
      ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      ',,,,.....................,,,,,,,,,',
      ',,,..dddddddddddddddddddd...,,,,,,',
      ',,..ddddddddddddddddddddddd..,,,,,',
      ',,..ddddddddddddddddddddddd..,,,,,',
      ',,..ddddddddddddddddddddddd...,,,,',
      ',,..ddddddddddddddddddddddd....,,,',
      ',,,..dddddddddddddddddddddd....,,,',
      ',,,,...ddddddddddddddddddd.....,,,',
      '..................................',
      '..................................',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'pppppppppppppppppppppppppppppppppp',
      'pppppppppppppppppppppppppppppppppp',
      '..................................',
    ],
    objs: [
      ['bridge', 28, 0, { h: 20 }],
      ['reeds', 0, 7], ['reeds', 1, 8], ['reeds', 2, 7], ['reeds', 24, 7], ['reeds', 25, 8], ['reeds', 9, 6], ['reeds', 19, 6],
      ['goal', 11, 10, { w: 6, rusty: true }],
      ['stairs', 6, 20, { h: 3 }], ['stairs', 24, 20, { h: 3 }],
      ['bench', 2, 18], ['bench', 30, 18],
      ['sign', 28, 23, { text: '甘栗川' }],
      ['tree', 0, 22], ['pine', 32, 22],
    ],
    spots: [
      { x: 14, y: 14, label: '若杉', kind: 'npc', who: 'wakasugi' },
      { x: 0, y: 23, label: '通学路へ', kind: 'exit' },
    ],
    start: [7, 24],
  },
  {
    id: 'park', name: '公園（剛の特訓場所）', tone: 'night',
    note: '剛が毎日特訓する公園。右上の隅に吊るしたタイヤ。街灯がひとつ。夜のイベント（決勝前夜）もここ。',
    ground: [
      '..........................',
      '..........................',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppnnnnnppppppppppppppp.',
      '..pppnnnnnppppppppppppppp.',
      '..pppnnnnnppppppppppppppp.',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..pppppppppppppppppppppp..',
      '..........pppppp..........',
      '..........pppppp..........',
      '...........pppp...........',
    ],
    objs: [
      ['fence', 0, 0, { w: 26 }],
      ['vfence', 0, 1, { h: 14 }], ['vfence', 25, 1, { h: 14 }],
      ['tree', 19, 1], ['hangtire', 20, 3],
      ['tree', 1, 9], ['tree', 22, 10], ['pine', 1, 4],
      ['tires', 6, 9], ['swing', 13, 3], ['slide', 9, 1],
      ['lamp', 12, 10, { }], ['bench', 15, 12], ['trash', 18, 12],
      ['fence', 0, 15, { w: 10 }], ['fence', 16, 15, { w: 10 }],
    ],
    spots: [
      { x: 21, y: 6, label: '特訓', kind: 'npc' },
      { x: 13, y: 17, label: '通学路へ', kind: 'exit' },
    ],
    start: [13, 15],
  },
  {
    id: 'classroom', name: '2年の教室', tone: 'day',
    note: '若杉が転校してくる教室。前に黒板と教卓、左に窓。剛の席は窓ぎわ。',
    ground: [
      '                  ',
      ' ################ ',
      ' ################ ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' #ffffffffffffff# ',
      ' ########ff###### ',
      '                  ',
    ],
    objs: [
      ['wallface', 2, 1, { w: 14, h: 2 }],
      ['blackboard', 5, 1, { w: 8, text: '転校生' }],
      ['lectern', 8, 3], ['sidewin', 1, 3, { h: 8 }],
      ...[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ['desk', 3 + c * 2 + (c > 2 ? 1 : 0), 5 + r * 2])),
      ['lockers', 4, 11, { w: 4 }], ['lockers', 11, 11, { w: 4 }],
    ],
    spots: [
      { x: 3, y: 9, label: '剛の席', kind: 'npc' },
      { x: 9, y: 4, label: '若杉', kind: 'npc', who: 'wakasugi' },
      { x: 9, y: 12, label: '廊下へ', kind: 'exit' },
    ],
    start: [9, 11],
  },
  {
    id: 'clubroom', name: 'サッカー部の部室', tone: 'day',
    note: '狭い部室。ロッカー、ベンチ、ボールかご、作戦ボード。古いトロフィーがひとつ。',
    ground: [
      '              ',
      ' ############ ',
      ' ############ ',
      ' #kkkkkkkkkk# ',
      ' #kkkkkkkkkk# ',
      ' #kkkkkkkkkk# ',
      ' #kkkkkkkkkk# ',
      ' #kkkkkkkkkk# ',
      ' #kkkkkkkkkk# ',
      ' #####kk##### ',
      '              ',
    ],
    objs: [
      ['wallface', 2, 1, { w: 10, h: 2, color: '#d8d2c2', base: '#6a6e74' }],
      ['lockers', 2, 2, { w: 6 }], ['whiteboard', 8, 1],
      ['clubbench', 4, 5, { w: 5 }],
      ['ballbasket', 10, 3], ['cone', 3, 7], ['cone', 4, 7], ['ball', 10, 6], ['trophy', 11, 2],
    ],
    spots: [{ x: 6, y: 9, label: 'グラウンドへ', kind: 'exit' }],
    start: [6, 8],
  },
  {
    id: 'room', name: '剛の部屋', tone: 'night',
    note: '夜、剛が「あいつと組めば…」と考えながら眠る部屋。',
    ground: [
      '            ',
      ' ########## ',
      ' ########## ',
      ' #mmmmmmmm# ',
      ' #mmmmmmmm# ',
      ' #mmmmmmmm# ',
      ' #mmmmmmmm# ',
      ' ###mm##### ',
      '            ',
    ],
    objs: [
      ['wallface', 2, 1, { w: 8, h: 2, color: '#e8dcc0', base: '#8a6a44' }],
      ['window', 6, 1, { night: true }], ['poster', 3, 1], ['poster', 4, 1],
      ['bed', 7, 3], ['studydesk', 2, 3], ['shelf', 2, 5], ['ball', 5, 5],
    ],
    spots: [{ x: 4, y: 7, label: '廊下へ', kind: 'exit' }],
    start: [5, 6],
  },
  {
    id: 'stadium', name: '大会のスタジアム（ピッチ）', tone: 'day',
    note: '試合をするピッチ。縦に置き、甘栗中は上へ攻める。まわりは観客席。※試合画面の見え方は別に試作する',
    ground: (() => {
      const W = 30, H = 46, rows = [];
      for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) r += (x < 2 || x >= W - 2 || y < 2 || y >= H - 2) ? 'c' : 'g';
        rows.push(r);
      }
      return rows;
    })(),
    objs: [
      ['stands', 0, 0, { w: 30, h: 2 }], ['stands', 0, 44, { w: 30, h: 2 }],
      ['stands', 0, 2, { w: 2, h: 42 }], ['stands', 28, 2, { w: 2, h: 42 }],
      ['field', 3, 4, { w: 24, h: 38, grass: true }],
      ['goal', 12, 3, { w: 6 }], ['goal', 12, 41, { w: 6, flip: true }],
    ],
    spots: [],
    start: [15, 22],
  },
];

// --- 描画 ---------------------------------------------------------------
export function buildMap(def) {
  const H = def.ground.length, W = Math.max(...def.ground.map((r) => r.length));
  const grid = def.ground.map((r) => r.padEnd(W, ' ').split(''));
  const pw = W * T, ph = H * T;
  const G = groundPixels(grid, W, H);
  const cv = document.createElement('canvas');
  cv.width = pw; cv.height = ph;
  const c = cv.getContext('2d');
  const img = c.createImageData(pw, ph);
  const d = img.data;
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const t = KEYS[G[y * pw + x]];
    let col = texture(t, x, y);
    col = edges(G, pw, ph, x, y, t, col);
    const i = (y * pw + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  // 壁の正面（床に接する壁は、下2マスぶんを壁紙として描く）
  const p = new Px(c);
  // 歩けるかどうか
  const walk = grid.map((r) => r.map((t) => !!GROUND[t]?.walk));
  const objs = def.objs.map(([type, x, y, extra = {}]) => {
    const O = OBJ[type];
    const o = { type, x, y, w: O.w, h: O.h, ...extra, night: def.tone === 'night' };
    const blocks = typeof O.block === 'function' ? O.block(o) : O.block ?? [];
    for (const [bx, by, ww, hh] of blocks) {
      for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) {
        const X = x + bx + i, Y = y + by + j;
        if (walk[Y]?.[X] != null) walk[Y][X] = false;
      }
    }
    if (O.walk) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (walk[y + j]?.[x + i] != null) walk[y + j][x + i] = true;
    return o;
  });
  // 地面に貼る置き物（白線・横断歩道・壁の正面）は先に描いて地面と一体にする
  for (const o of objs) if (OBJ[o.type].ground) OBJ[o.type].draw(p, o.x * T, o.y * T, o);
  // 残りは足元の y でならべて描く（人物と前後が入れ替わるので、層ごとに保持）
  const layers = objs.filter((o) => !OBJ[o.type].ground).map((o) => {
    const ext = 48;
    const lc = document.createElement('canvas');
    lc.width = o.w * T + ext * 2; lc.height = o.h * T + ext * 2;
    const lp = new Px(lc.getContext('2d'));
    OBJ[o.type].draw(lp, ext, ext, o);
    const foot = (o.y + o.h) * T;
    return { o, cv: lc, x: o.x * T - ext, y: o.y * T - ext, foot, light: OBJ[o.type].light };
  });
  return { def, W, H, pw, ph, ground: cv, layers, walk, grid };
}

export function groundName(t) { return GROUND[t]?.name ?? t; }

// 時間帯の色づけ（夕方・夜）と明かり
export function tone(ctx, m, w, h, ox, oy) {
  const t = m.def.tone;
  if (t === 'evening') {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#f8cfae'; ctx.fillRect(0, 0, w, h); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(70,24,0,0.10)'; ctx.fillRect(0, 0, w, h); ctx.restore();
  } else if (t === 'night') {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#4a5490'; ctx.fillRect(0, 0, w, h); ctx.restore();
    // 街灯の明かり（網点の円）
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const L of m.layers) if (L.light) {
      const cx = L.o.x * T + L.light[0] - ox, cy = L.o.y * T + L.light[2] - oy;
      for (let r = 44; r > 0; r -= 11) {
        ctx.fillStyle = 'rgba(255,220,140,0.07)';
        ctx.beginPath(); ctx.ellipse(Math.round(cx), Math.round(cy), r * 1.3, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,240,190,0.5)';
      ctx.fillRect(Math.round(L.o.x * T + 4 - ox), Math.round(L.o.y * T + 6 - oy), 8, 3);
    }
    ctx.restore();
  }
}

export function drawMap(ctx, m, ox, oy, w, h, actors = []) {
  ctx.drawImage(m.ground, -ox, -oy);
  const items = [...m.layers.map((L) => ({ foot: L.foot, draw: () => ctx.drawImage(L.cv, L.x - ox, L.y - oy) })), ...actors];
  items.sort((a, b) => a.foot - b.foot);
  for (const it of items) it.draw();
  tone(ctx, m, w, h, ox, oy);
}

// 歩ける場所の表示（緑の枠で囲む・歩けないマスは赤い斜線）
export function drawWalkOverlay(ctx, m, ox, oy) {
  const { W, H, walk } = m;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x * T - ox, Y = y * T - oy;
    if (!walk[y][x]) {
      ctx.fillStyle = 'rgba(230,40,60,0.28)';
      ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = 'rgba(255,80,90,0.45)';
      for (let i = 0; i < T; i += 4) ctx.fillRect(X + i, Y + (T - 1 - i), 2, 1);
    } else {
      ctx.fillStyle = 'rgba(60,240,120,0.12)';
      ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = '#3cf078';
      const n = (dx, dy) => walk[y + dy]?.[x + dx];
      if (!n(0, -1)) ctx.fillRect(X, Y, T, 2);
      if (!n(0, 1)) ctx.fillRect(X, Y + T - 2, T, 2);
      if (!n(-1, 0)) ctx.fillRect(X, Y, 2, T);
      if (!n(1, 0)) ctx.fillRect(X + T - 2, Y, 2, T);
    }
  }
}
