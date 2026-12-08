// イナビカリ: 必殺技の演出（画像を使わず、ドットの図形・粒・光で描く）
// 画面は 上3：下7 の2画面。下の画面はピッチ、上の画面はカットインと試合の情報。
// 見せ場では、上下の画面をひと続きの空間として使う（龍が上の画面へ突き抜ける など）。

import { Px, rng, hash2, noise2, lerp, clamp, ease, seg, ramp, step, mix, textSprite } from './px.js';
import { drawSprite, drawBall, LOOKS, mobLook, UNIFORM } from './sprites.js';

export const FRAME = { W: 240, TOP: 152, GAP: 8, BOT: 360 };
const FH = FRAME.TOP + FRAME.GAP + FRAME.BOT; // 520
const BY = FRAME.TOP + FRAME.GAP; // 下の画面の上端 160
const PW = 240, PH = 720; // ピッチ（縦長）
const GOAL_T = 44, GOAL_B = 676; // ゴールライン

export const FACE_IDS = ['yoneno', 'wakasugi', 'kikuchi', 'iwayama', 'dewa', 'kagemura', 'kotouge', 'kobayashi', 'kurusu', 'noda', 'kudo', 'wanaka',
  'nehan', 'nanzoin', 'tsuhaguro', 'sho', 'nakano', 'hayashida', 'tsuchiya', 'kimura', 'suzumura', 'maehara', 'koga', 'nagatome',
  'mugino', 'mizuhara', 'tsuda', 'nishizawa', 'nanami', 'kamishiro', 'imhs', 'yoneno-shout', 'wakasugi-shout', 'nanzoin-grin', 'yoneno-cry', 'wakasugi-smile'];
const faces = new Image();
faces.src = globalThis.IB_FACES ?? 'img/faces.png';
export function drawFace(ctx, id, x, y, s = 2, flip = false) {
  const i = FACE_IDS.indexOf(id);
  if (i < 0 || !faces.complete) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flip) { ctx.translate(Math.round(x + 64 * s), Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(faces, (i % 6) * 64, Math.floor(i / 6) * 64, 64, 64, 0, 0, 64 * s, 64 * s); }
  else ctx.drawImage(faces, (i % 6) * 64, Math.floor(i / 6) * 64, 64, 64, Math.round(x), Math.round(y), 64 * s, 64 * s);
  ctx.restore();
}

const SCHOOL = { amaguri: '甘栗中', zenno: '全能学園', kasuzawa: '粕沢西中', semon: '勢門島中', shieyama: '志惠山中', jingu: '神宮中', marunokame: '丸ノ亀中', kagetsu: '花月中', edogawa: '江戸川青洲中' };
const NAMES = {
  yoneno: '米野 剛', wakasugi: '若杉 雅也', kikuchi: '菊池', iwayama: '岩山', kobayashi: '小林', kurusu: '来栖', kudo: '工藤', wanaka: '和中',
  nehan: '涅槃', nanzoin: '南蔵院 遥斗', tsuhaguro: '津波黒', sho: '庄', nakano: '仲野', hayashida: '林田', tsuchiya: '土屋', kimura: '木村',
  suzumura: '鈴村', maehara: '前原', koga: '古賀', nagatome: '永留', mugino: '麦野', mizuhara: '水原', tsuda: '津田', nishizawa: '西澤', nanami: '名波', kamishiro: '神代',
};

// --- 粒 ---------------------------------------------------------------
class Parts {
  constructor() { this.a = []; }
  add(o) { this.a.push({ vx: 0, vy: 0, g: 0, drag: 0, size: 1, life: 1, age: 0, add: false, ...o }); }
  step(dt) {
    for (const p of this.a) {
      p.age += dt;
      p.vy += p.g * dt;
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spin) p.rot = (p.rot ?? 0) + p.spin * dt;
    }
    this.a = this.a.filter((p) => p.age < p.life);
  }
  draw(P, layer = 'over') {
    for (const p of this.a) {
      if ((p.layer ?? 'over') !== layer) continue;
      const u = p.age / p.life;
      const col = p.ramp ? ramp(p.ramp, u) : p.col;
      const s = Math.max(1, Math.round(typeof p.size === 'function' ? p.size(u) : p.size));
      const draw = () => {
        if (p.kind === 'streak') {
          const L = p.len ?? 4;
          const sp = Math.hypot(p.vx, p.vy) || 1;
          P.line(p.x, p.y, p.x - (p.vx / sp) * L, p.y - (p.vy / sp) * L, col, s);
        } else if (p.kind === 'circ') P.circ(p.x, p.y, s, col);
        else if (p.kind === 'rock') rock(P, p.x, p.y, s, p.rot ?? 0, p.seed ?? 1, p.pal);
        else if (p.kind === 'petal') { P.rect(p.x, p.y, s + 1, s, col); P.rect(p.x + 1, p.y - 1, s - 1, 1, mix(col, '#ffffff', 0.4)); }
        else if (p.kind === 'heart') heart(P, p.x, p.y, s, col);
        else if (p.kind === 'text') { const t = textSprite(p.text, 16, col, '#1c1822'); P.c.drawImage(t, Math.round(p.x - t.width / 2), Math.round(p.y - t.height / 2)); }
        else P.rect(p.x - s / 2, p.y - s / 2, s, s, col);
      };
      if (p.add) P.glow(draw); else draw();
    }
  }
}

// --- 描きの部品 ---------------------------------------------------------
function rock(P, x, y, r, rot, seed, pal = ['#4a3a2a', '#7a6248', '#a8906c', '#cbb48c']) {
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const rr = r * (0.7 + hash2(seed, i, 3) * 0.45);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85]);
  }
  P.poly(pts.map(([a, b]) => [a, b + 1]), '#1c1822');
  P.poly(pts, pal[1]);
  P.poly(pts.map(([a, b]) => [lerp(a, x - r * 0.25, 0.4), lerp(b, y - r * 0.3, 0.4)]), pal[2]);
  if (r > 3) P.rect(x - r * 0.4, y - r * 0.5, Math.max(1, r * 0.3), 1, pal[3]);
}
function heart(P, x, y, s, col) {
  x = Math.round(x); y = Math.round(y);
  P.rect(x - s, y - s, s, s, col); P.rect(x + 1, y - s, s, s, col);
  P.rect(x - s, y, s * 2 + 1, s, col); P.rect(x - s + 1, y + s, s * 2 - 1, Math.max(1, s - 1), col); P.rect(x, y + s * 2 - 1, 1, 1, col);
}
// 稲妻（中点を左右にずらして折れ線にする）
function boltPts(x0, y0, x1, y1, seed, rough = 0.32, depth = 5) {
  let pts = [[x0, y0], [x1, y1]];
  const R = rng(seed);
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const L = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
      const off = (R() - 0.5) * L * rough;
      out.push([(ax + bx) / 2 + nx * off, (ay + by) / 2 + ny * off], [bx, by]);
    }
    pts = out;
  }
  return pts;
}
function bolt(P, x0, y0, x1, y1, seed, cols = ['#3a6aff', '#a8d0ff', '#ffffff'], w = 1, branches = 2) {
  const pts = boltPts(x0, y0, x1, y1, seed);
  P.glow(() => { for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cols[0], w + 2); });
  for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cols[1], w + 1);
  for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cols[2], w);
  const R = rng(seed * 7 + 3);
  for (let b = 0; b < branches; b++) {
    const i = Math.floor(R() * (pts.length - 2)) + 1;
    const [bx, by] = pts[i];
    const a = Math.atan2(y1 - y0, x1 - x0) + (R() - 0.5) * 2.2;
    const L = Math.hypot(x1 - x0, y1 - y0) * (0.15 + R() * 0.2);
    const bp = boltPts(bx, by, bx + Math.cos(a) * L, by + Math.sin(a) * L, seed + b * 13, 0.4, 3);
    for (let k = 0; k < bp.length - 1; k++) P.line(bp[k][0], bp[k][1], bp[k + 1][0], bp[k + 1][1], cols[1], 1);
  }
}
// 炎の舌（上へゆらめく）。基点 x,y、高さ h、幅 w
const FIRE = ['#ffffff', '#fff4a0', '#ffc83a', '#ff7a1a', '#e2361a', '#7a1a14'];
function flame(P, x, y, w, h, t, seed = 0, pal = FIRE) {
  // pal = [白, 淡い黄, 黄, 橙, 赤, 暗い赤]。外側（暗く大きい）から内側（明るく小さい）へ
  const layers = pal.length - 1;
  for (let i = 0; i < layers; i++) {
    const col = pal[layers - i];
    const s = 1 - i / layers;
    const hh = h * (0.3 + s * 0.7);
    const ww = w * (0.35 + s * 0.65);
    for (let j = 0; j < hh; j++) {
      const u = j / hh;
      const wob = Math.sin(t * 13 + j * 0.45 + seed) * (1.5 + u * 2.5) + (noise2(j * 0.3, t * 6, seed + i) - 0.5) * 3;
      // 先が細く分かれる炎の形
      const tongue = 0.75 + 0.25 * Math.sin(j * 0.5 - t * 18 + seed + i);
      const half = ww * (1 - u) ** 0.7 * 0.5 * tongue;
      if (half < 0.5) continue;
      P.rect(x - half + wob * u, y - j, half * 2, 1, col);
    }
  }
}
// 火の玉（進む向き vx,vy の反対へ炎が流れる）
function fireball(P, x, y, r, vx, vy, t, pal = FIRE) {
  const sp = Math.hypot(vx, vy) || 1, dx = -vx / sp, dy = -vy / sp;
  const nx = -dy, ny = dx;
  for (let i = 14; i >= 0; i--) {
    const u = i / 14;
    const wob = Math.sin(t * 20 + i * 1.3) * u * r * 0.6;
    const cx = x + dx * u * r * 4.2 + nx * wob, cy = y + dy * u * r * 4.2 + ny * wob;
    const rr = r * (1.25 - u * 0.95);
    P.circ(cx, cy, rr + 1, step(pal.slice(3), u));
    P.circ(cx, cy, rr, step(pal.slice(1, 5), u));
  }
  P.circ(x, y, r + 1, pal[3]);
  P.circ(x, y, r, pal[2]);
  P.circ(x, y, r * 0.6, pal[1]);
  P.circ(x - r * 0.25, y - r * 0.25, r * 0.3, pal[0]);
}
// 衝撃の輪（網点で薄くなる）
function shock(P, x, y, u, R, col = '#ffffff', ky = 0.5) {
  if (u <= 0 || u >= 1) return;
  const r = R * ease.out(u);
  const th = Math.max(1, Math.round(4 * (1 - u)));
  P.ring(x, y, r, th, col, r * ky);
}
// オーラ（体のまわりから立ちのぼる光）
function aura(P, x, y, t, cols, power = 1, seed = 0) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seed;
    const ox = Math.cos(a) * 9 * power, oy = Math.sin(a) * 4;
    const h = (10 + 8 * Math.sin(t * 9 + i * 1.7)) * power;
    const c1 = cols[0], c2 = cols[1];
    P.glow(() => {
      P.band(x + ox, y + oy, x + ox * 0.6 + Math.sin(t * 7 + i) * 3, y + oy - h - 14, 2 * power, 0, c1);
      P.band(x + ox * 0.8, y + oy, x + ox * 0.5, y + oy - h * 0.7 - 10, 1, 0, c2);
    });
  }
}

// --- ピッチ ---------------------------------------------------------------
// dirt: 学校の土のグラウンド（練習試合）
const pitchCvs = {};
function pitch(dirt = false) {
  if (pitchCvs[dirt]) return pitchCvs[dirt];
  const pitchCv = pitchCvs[dirt] = document.createElement('canvas');
  pitchCv.width = PW; pitchCv.height = PH;
  const P = new Px(pitchCv.getContext('2d'));
  for (let y = 0; y < PH; y += 1) {
    const band = Math.floor((y - GOAL_T) / 40) % 2;
    P.rect(0, y, PW, 1, dirt ? (band ? '#b08a5c' : '#b8925f') : band ? '#45a23c' : '#4fb046');
  }
  // 芝のきめ
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(hash2(i, 1, 9) * PW), y = Math.floor(hash2(i, 2, 9) * PH);
    P.rect(x, y, dirt ? 2 : 1, dirt ? 1 : 2, dirt ? (hash2(i, 3, 9) < 0.5 ? '#9a7650' : '#c8a274') : hash2(i, 3, 9) < 0.5 ? '#3c9434' : '#62c052');
  }
  const L = '#f4f6ee';
  const ln = (x, y, w, h) => P.rect(x, y, w, h, L);
  ln(10, GOAL_T, PW - 20, 2); ln(10, GOAL_B, PW - 20, 2); ln(10, GOAL_T, 2, GOAL_B - GOAL_T + 2); ln(PW - 12, GOAL_T, 2, GOAL_B - GOAL_T + 2);
  ln(10, (GOAL_T + GOAL_B) / 2, PW - 20, 2);
  P.ring(PW / 2, (GOAL_T + GOAL_B) / 2 + 1, 30, 2, L);
  for (const [y0, s] of [[GOAL_T, 1], [GOAL_B + 2, -1]]) {
    const bx = 50, bw = PW - 100, bh = 74;
    ln(bx, s > 0 ? y0 : y0 - bh, 2, bh); ln(bx + bw - 2, s > 0 ? y0 : y0 - bh, 2, bh); ln(bx, s > 0 ? y0 + bh : y0 - bh, bw, 2);
    const gx = 88, gw = PW - 176, gh = 26;
    ln(gx, s > 0 ? y0 : y0 - gh, 2, gh); ln(gx + gw - 2, s > 0 ? y0 : y0 - gh, 2, gh); ln(gx, s > 0 ? y0 + gh : y0 - gh, gw, 2);
    P.rect(PW / 2 - 1, y0 + s * 50, 3, 2, L);
    P.arc(PW / 2, y0 + s * 50, 26, s > 0 ? 0.55 : -2.59, s > 0 ? 2.59 : -0.55, 2, L);
  }
  // 外の芝と看板
  if (dirt) { // 学校はフェンス
    for (const y of [0, PH - 14]) { P.rect(0, y, PW, 14, '#5a9a48'); for (let i = 0; i < PW; i += 6) P.rect(i, y + 3, 1, 9, '#8a8e96'); P.rect(0, y + 3, PW, 1, '#a8acb4'); P.rect(0, y + 11, PW, 1, '#6a6e76'); }
  } else {
    P.rect(0, 0, PW, 14, '#2c3240');
    for (let i = 0; i < PW; i += 40) { P.rect(i + 2, 2, 36, 10, ['#d83a3a', '#3a6ad8', '#f0c030', '#4aa84a', '#e8e8e8', '#a84ab0'][(i / 40) % 6]); }
    P.rect(0, PH - 14, PW, 14, '#2c3240');
  }
  return pitchCv;
}
// ピッチの外の観客席（ピッチの上と下に続く）
let standsCv = null, groundsCv = null;
// 学校のまわり（芝と木）
function grounds() {
  if (groundsCv) return groundsCv;
  groundsCv = document.createElement('canvas');
  groundsCv.width = PW; groundsCv.height = 240;
  const P = new Px(groundsCv.getContext('2d'));
  P.rect(0, 0, PW, 240, '#5a9a48');
  for (let i = 0; i < 500; i++) P.rect(Math.floor(hash2(i, 4, 3) * PW), Math.floor(hash2(i, 5, 3) * 240), 1, 2, hash2(i, 6, 3) < 0.5 ? '#4a8a3c' : '#72b05a');
  for (let i = 0; i < 9; i++) { const x = 14 + i * 27 + hash2(i, 7, 3) * 8, y = 30 + hash2(i, 8, 3) * 150; P.circ(x, y + 4, 15, '#2a5a2a'); P.circ(x, y, 14, '#3a7a34'); P.circ(x - 4, y - 4, 7, '#4e9444'); }
  return groundsCv;
}
function stands() {
  if (standsCv) return standsCv;
  standsCv = document.createElement('canvas');
  standsCv.width = PW; standsCv.height = 240;
  const P = new Px(standsCv.getContext('2d'));
  P.rect(0, 0, PW, 240, '#3a3e4a');
  for (let j = 0; j < 240; j += 8) {
    P.rect(0, j + 6, PW, 2, '#5a5e6a'); P.rect(0, j + 7, PW, 1, '#2a2e38');
    for (let i = 1; i < PW - 2; i += 4) {
      const r = hash2(i, j, 5);
      if (r > 0.85) continue;
      P.rect(i, j + 1, 3, 2, ['#2a2026', '#4a3426', '#1c1a22', '#7a5a3a'][Math.floor(r * 13) % 4]);
      P.rect(i, j + 3, 3, 3, ['#d8d8e0', '#2a2a3a', '#c84a4a', '#3a6ad8', '#f0c030', '#a4452a', '#4aa84a'][Math.floor(r * 8.7) % 7]);
      P.rect(i, j + 3, 3, 1, '#e8c4a0');
    }
  }
  // 屋根の照明
  P.rect(0, 0, PW, 6, '#1c1e26');
  for (let i = 10; i < PW; i += 40) { P.rect(i, 1, 20, 4, '#f4f0d8'); P.rect(i, 1, 20, 1, '#ffffff'); }
  return standsCv;
}

// ゴール（上: 網が上 / 下: 網が下）。shake で網がゆれる
function goal(P, top, shake = 0) {
  const x0 = PW / 2 - 30, w = 60;
  if (top) {
    const y = GOAL_T;
    const bulge = shake;
    P.rect(x0 + 2, y - 18 - bulge, w - 4, 18 + bulge, 'rgba(255,255,255,0.15)');
    for (let i = 0; i < w - 4; i += 3) P.rect(x0 + 2 + i, y - 18 - bulge * Math.sin((i / (w - 4)) * Math.PI), 1, 18 + bulge * Math.sin((i / (w - 4)) * Math.PI), 'rgba(255,255,255,0.6)');
    for (let j = 0; j < 18; j += 3) P.rect(x0 + 2, y - 18 + j - bulge * (1 - j / 18), w - 4, 1, 'rgba(255,255,255,0.6)');
    P.rect(x0, y - 22, 3, 24, '#b8b8c0'); P.rect(x0 + w - 3, y - 22, 3, 24, '#b8b8c0');
    P.rect(x0, y - 22, 2, 23, '#ffffff'); P.rect(x0 + w - 3, y - 22, 2, 23, '#ffffff');
    P.rect(x0, y - 22, w, 3, '#b8b8c0'); P.rect(x0, y - 22, w, 2, '#ffffff');
  } else {
    const y = GOAL_B + 2;
    P.rect(x0 + 2, y, w - 4, 18 + shake, 'rgba(255,255,255,0.15)');
    for (let i = 0; i < w - 4; i += 3) P.rect(x0 + 2 + i, y, 1, 18 + shake * Math.sin((i / (w - 4)) * Math.PI), 'rgba(255,255,255,0.6)');
    for (let j = 0; j < 18; j += 3) P.rect(x0 + 2, y + j + shake * (j / 18), w - 4, 1, 'rgba(255,255,255,0.6)');
    P.rect(x0, y - 20, 3, 22, '#b8b8c0'); P.rect(x0 + w - 3, y - 20, 3, 22, '#b8b8c0');
    P.rect(x0, y - 20, 2, 21, '#ffffff'); P.rect(x0 + w - 3, y - 20, 2, 21, '#ffffff');
    P.rect(x0, y - 20, w, 3, '#b8b8c0'); P.rect(x0, y - 20, w, 2, '#ffffff');
  }
}

// --- 技の一覧 -------------------------------------------------------------
// kind: シュート / オフェンス / ディフェンス / キーパー
// side: home = 甘栗中（上へ攻める） / away = 相手（下へ攻める）
export const TECHS = [];
const add = (o) => TECHS.push(o);

// 甘栗中 ------------------------------------------------------------------
add(({ id: 'daichi', name: '大地の手', reading: 'だいちのて', user: 'yoneno', kind: 'キーパー', school: '甘栗中', side: 'home', theme: ['#3a2414', '#a8783e', '#f0d08a'],
  desc: '拳で地面を叩くと地割れが走り、岩の巨大な手がせり上がってボールをつかむ', shooter: 'mob', fx: fxDaichi }));
add(({ id: 'araburu', name: '荒振大地', reading: 'あらぶるだいち', user: 'yoneno', face: 'yoneno-shout', kind: 'キーパー', school: '甘栗中', side: 'home', theme: ['#2a1408', '#c86a2a', '#ffd890'],
  desc: '大地が裂けて岩盤が何重にもそびえ、稲光の中で岩の巨人の両手がボールを押し潰す（2画面にまたがる）', shooter: 'mob', big: true, fx: fxAraburu }));
add(({ id: 'entei', name: '炎帝', reading: 'えんてい', user: 'wakasugi', kind: 'シュート', school: '甘栗中', side: 'home', theme: ['#3a0a06', '#e2361a', '#ffd23f'],
  desc: '左足に炎が灯り、回転の渦が火柱になる。燃える火球が空気をゆがませて飛ぶ', fx: fxEntei }));
add(({ id: 'karyu', name: '火龍炎王', reading: 'かりゅうえんおう', user: 'wakasugi', face: 'wakasugi-shout', kind: 'シュート', school: '甘栗中', side: 'home', theme: ['#2a0404', '#ff4a1a', '#fff0a0'],
  desc: '背後に炎の龍が立ちのぼって咆哮し、ボールに巻きついて龍の頭ごとゴールへ突っこむ（2画面にまたがる）', big: true, fx: fxKaryu }));
add(({ id: 'fuma', name: '風磨陣', reading: 'ふうまじん', user: 'kikuchi', kind: 'ディフェンス', school: '甘栗中', side: 'home', theme: ['#0a2a2a', '#3ac8b0', '#d8fff4'],
  desc: '足元に円い風の紋が広がり、竜巻が相手を巻き上げてボールだけを抜き取る', fx: fxFuma }));
add(({ id: 'yama', name: '山ノ如史', reading: 'やまのごとし', user: 'iwayama', kind: 'ディフェンス', school: '甘栗中', side: 'home', theme: ['#1a2418', '#5a7a4a', '#d8e8c8'],
  desc: '背中に巨大な山の幻がそびえ、ぶつかった相手が山肌に弾き返される', fx: fxYama }));
add(({ id: 'kyoki', name: '狂気突破', reading: 'きょうきとっぱ', user: 'kobayashi', kind: 'オフェンス', school: '甘栗中', side: 'home', theme: ['#2a0a2a', '#d83ab0', '#ffe0ff'],
  desc: '予測不能なジグザグ走り。残像が何体も散らばり、相手は本物を見失う', fx: fxKyoki }));
add(({ id: 'tenpu', name: '天賦ノ才', reading: 'てんぷのさい', user: 'kurusu', kind: 'オフェンス', school: '甘栗中', side: 'home', theme: ['#2a2008', '#e8b830', '#fff8d0'],
  desc: '金色の光をまとい、流れるような連続フェイント。光の軌跡だけが残る', fx: fxTenpu }));
add(({ id: 'kiwami', name: '極', reading: 'きわみ', user: 'kudo', kind: 'シュート', school: '甘栗中', side: 'home', theme: ['#0a0a0a', '#c81a1a', '#ff8a6a'],
  desc: '背中に「極」の一文字が浮かび、黒と赤の衝撃波をまとった渾身の一撃', fx: fxKiwami }));
add(({ id: 'iai', name: '居合連斬', reading: 'いあいれんざん', user: 'wanaka', kind: 'シュート', school: '甘栗中', side: 'home', theme: ['#0a1020', '#5a7ab0', '#f0f4ff'],
  desc: '居合の構えから一瞬で何本もの斬撃が走り、斬られた空間ごとボールが飛ぶ', fx: fxIai }));
// 全能学園 ----------------------------------------------------------------
add(({ id: 'kaminoashiura', name: '神の足裏', reading: 'かみのあしうら', user: 'nehan', kind: 'キーパー', school: '全能学園', side: 'away', theme: ['#2a2008', '#e8c050', '#fffbe8'],
  desc: '背後に光輪が広がり、天から巨大な光の足裏が降りてきてボールを踏みとどめる（2画面にまたがる）', shooter: 'wakasugi', big: true, fx: fxAshiura }));
add(({ id: 'hachiju', name: '八十八ヶ砲', reading: 'はちじゅうはっかほう', user: 'nanzoin', face: 'nanzoin-grin', kind: 'シュート', school: '全能学園', side: 'away', theme: ['#14102a', '#7a5ad8', '#f0e8ff'],
  desc: 'ボールのまわりに88の光弾が輪になって集まり、一点へ収束して撃ち出される', fx: fxHachiju }));
add(({ id: 'bentana', name: '鞭多那', reading: 'べんたな', user: 'nanzoin', users: ['nanzoin', 'sho', 'tsuhaguro'], kind: 'シュート（3人技）', school: '全能学園', side: 'away', sy: 330, theme: ['#1a0a20', '#b03ad8', '#ffe8ff'],
  desc: '3人が三角形に跳んで光の線で結ばれ、鞭のようにしなる光がボールを何度も打ちこむ（2画面にまたがる）', big: true, fx: fxBentana }));
// 地区予選 ----------------------------------------------------------------
add(({ id: 'butchigiri', name: '仏恥義理', reading: 'ぶっちぎり', user: 'nakano', kind: 'シュート', school: '粕沢西中', side: 'away', theme: ['#1a0a10', '#e81a3a', '#ffd0d8'],
  desc: '爆音とともに赤いテールランプのような光の尾を引き、暴走族ばりに突っ走る', fx: fxButchigiri }));
add(({ id: 'airabuyu', name: '愛羅武勇', reading: 'あいらぶゆー', user: 'hayashida', kind: 'オフェンス', school: '粕沢西中', side: 'away', theme: ['#2a0a1a', '#f04aa0', '#ffe0f0'],
  desc: '特攻服の刺繍のような文字とハートが舞う派手なオーラで、強引に押し通る', fx: fxAirabuyu }));
add(({ id: 'okite', name: '島ノ掟', reading: 'しまのおきて', user: 'tsuchiya', kind: 'ディフェンス', school: '勢門島中', side: 'away', theme: ['#04203a', '#2a8ad8', '#e0f6ff'],
  desc: '足元から大波が立ち上がって壁になり、相手を押し流す', fx: fxOkite }));
add(({ id: 'tatari', name: '島ノ祟', reading: 'しまのたたり', user: 'kimura', kind: 'オフェンス', school: '勢門島中', side: 'away', theme: ['#0a1420', '#4a8ab0', '#d0f0ff'],
  desc: '青白い鬼火がまとわりつき、相手の足がすくんだ隙にのんびり抜ける', fx: fxTatari }));
add(({ id: 'gaou', name: '我王砲', reading: 'がおうほう', user: 'suzumura', kind: 'シュート', school: '志惠山中', side: 'away', theme: ['#1a1008', '#c89a2a', '#fff4c8'],
  desc: '頭上に王冠の光が浮かび、巨大な砲身の幻からボールが撃ち出される', fx: fxGaou }));
add(({ id: 'kinkotsu', name: '筋骨隆々', reading: 'きんこつりゅうりゅう', user: 'maehara', kind: 'ディフェンス', school: '志惠山中', side: 'away', theme: ['#2a0e06', '#d8603a', '#ffe0c8'],
  desc: '筋肉が膨れ上がって湯気が立ち、体当たりの衝撃波で吹き飛ばす', fx: fxKinkotsu }));
add(({ id: 'tenpen', name: '天変地異', reading: 'てんぺんちい', user: 'koga', kind: 'オフェンス', school: '神宮中', side: 'away', theme: ['#0a1018', '#6a8ab0', '#f0f4f8'],
  desc: '雷雨・吹雪・日照りと天気が目まぐるしく変わり、相手が翻弄されるうちに抜ける', fx: fxTenpen }));
add(({ id: 'fuuraijin', name: '風雷神', reading: 'ふうらいじん', user: 'nagatome', kind: 'シュート', school: '神宮中', side: 'away', theme: ['#06142a', '#3ab0e8', '#f0faff'],
  desc: '鎌鼬のような風の刃と稲妻をまとい、嵐のように突き進む', fx: fxFuuraijin }));
// 全国大会 ----------------------------------------------------------------
add(({ id: 'hakufun', name: '白粉塵', reading: 'はくふんじん', user: 'mugino', kind: 'ディフェンス', school: '丸ノ亀中', side: 'away', theme: ['#2a2a30', '#d8d8e0', '#ffffff'],
  desc: '真っ白な粉が爆発的に舞い上がって視界を奪い、そのすきにボールを奪う', fx: fxHakufun }));
add(({ id: 'kokufun', name: '黒粉塵', reading: 'こくふんじん', user: 'mizuhara', kind: 'ディフェンス', school: '丸ノ亀中', side: 'away', theme: ['#08080a', '#3a3a44', '#a8a8b8'],
  desc: '黒い粉塵が渦を巻いて相手を包み、動きを鈍らせる', fx: fxKokufun }));
add(({ id: 'goigoisu', name: '語意語彙巣', reading: 'ごいごいすー', user: 'tsuda', kind: 'ディフェンス', school: '花月中', side: 'away', theme: ['#1a0a1a', '#ee6aa4', '#fff0f8'],
  desc: '嫌味の言葉が文字になって次々に飛び、相手を言葉で押し潰す', fx: fxGoigoisu }));
add(({ id: 'umadesu', name: '宇馬出巣', reading: 'うーまです', user: 'nishizawa', kind: 'シュート', school: '花月中', side: 'away', theme: ['#1a0e08', '#b0603a', '#ffe8d0'],
  desc: '暴れ馬の幻とともに、相手を蹴散らしながら突っこむラフなシュート', fx: fxUmadesu }));
add(({ id: 'suiren', name: '睡蓮花', reading: 'すいれんか', user: 'nanami', kind: 'オフェンス', school: '江戸川青洲中', side: 'away', theme: ['#04201e', '#3ab0a0', '#ffe8f4'],
  desc: '足元の水面に睡蓮が次々に咲き広がり、花びらの間を滑るように抜ける', fx: fxSuiren }));
add(({ id: 'todoroki', name: '轟', reading: 'とどろき', user: 'kamishiro', kind: 'シュート', school: '江戸川青洲中', side: 'away', theme: ['#0a0a14', '#8a8ab8', '#ffffff'],
  desc: '雷鳴のような轟音と衝撃波。地面をえぐりながらまっすぐ突き抜ける', fx: fxTodoroki }));

for (const t of TECHS) t.userName = t.users ? t.users.map((u) => (NAMES[u] ?? u).split(' ')[0]).join('・') : NAMES[t.user] ?? t.user;

// --- 場面の組み立て -------------------------------------------------------
// 演出の時間（秒）: 0〜CUT はカットイン、そのあと技、END で止まり、少し待って繰り返す
const CUT = 1.15;

function lookOf(id, fallbackTeam) {
  if (LOOKS[id]) return LOOKS[id];
  return mobLook(fallbackTeam, 3);
}
function teamOf(t) { return LOOKS[t.user]?.team?.replace('GK', '') ?? 'amaguri'; }

// 場面の基本の配置を、技の種類ごとに作る
function setup(t, opts = {}) {
  const S = { opts, t: 0, parts: new Parts(), shake: 0, flash: 0, flashCol: '#ffffff', span: 0, actors: [], ball: { x: 0, y: 0, r: 3, spin: 0, show: true }, cam: 0, net: 0, dark: 0, tint: null, rnd: rng(7) };
  const home = t.side === 'home';
  const myTeam = teamOf(t);
  const foeTeam = home ? 'zenno' : 'amaguri';
  const U = (id, x, y, dir, extra = {}) => ({ L: lookOf(id, myTeam), x, y, dir, pose: 'stand', f: 0, ...extra });
  const F = (look, x, y, dir, extra = {}) => ({ L: look, x, y, dir, pose: 'stand', f: 0, ...extra });
  S.home = home;
  if (t.kind.startsWith('シュート')) {
    // 上へ攻める（甘栗中）/ 下へ攻める（相手）
    const sy = home ? 560 : (t.sy ?? 160), gy = home ? GOAL_T : GOAL_B;
    S.shooter = U(t.user, 120, sy, home ? 'up' : 'down');
    S.keeper = F(home ? LOOKS.nehan : LOOKS.yoneno, 120, home ? GOAL_T + 14 : GOAL_B - 2, home ? 'down' : 'up');
    S.def = [F(mobLook(foeTeam, 1), 84, sy + (home ? -110 : 110), home ? 'down' : 'up'), F(mobLook(foeTeam, 2), 158, sy + (home ? -150 : 150), home ? 'down' : 'up')];
    S.actors.push(S.shooter, S.keeper, ...S.def);
    if (t.users) {
      S.mates = t.users.slice(1).map((id, i) => U(id, i ? 160 : 80, sy + (home ? 20 : -20), home ? 'up' : 'down'));
      S.actors.push(...S.mates);
    }
    S.from = [120, sy - (home ? 8 : -8)];
    S.to = [120, home ? gy - 8 : gy + 10];
    S.cam0 = clamp(sy - 250 + (home ? 0 : -60), 0, PH - FRAME.BOT);
    S.goalTop = home;
  } else if (t.kind === 'キーパー') {
    const top = !home; // 相手のキーパーは上のゴール
    S.keeper = U(t.user, 120, top ? GOAL_T + 14 : GOAL_B - 2, top ? 'down' : 'up');
    const sh = opts.shooter ? LOOKS[opts.shooter] : t.shooter === 'wakasugi' ? LOOKS.wakasugi : mobLook(home ? 'zenno' : 'amaguri', 4);
    S.shooter = F(sh, 128, top ? 250 : 470, top ? 'up' : 'down');
    S.actors.push(S.keeper, S.shooter);
    S.from = [128, top ? 242 : 478];
    S.to = [120, top ? GOAL_T + 6 : GOAL_B - 14];
    if (t.id === 'daichi') S.to = [118, GOAL_B - 86];
    S.cam0 = top ? 0 : PH - FRAME.BOT;
    S.goalTop = top;
  } else {
    // オフェンス・ディフェンス: ボールを持つ側と止める側
    const offense = t.kind === 'オフェンス';
    const attackerHome = offense ? home : !home; // ボールを持っている側が甘栗中か
    const dirA = attackerHome ? 'up' : 'down';
    const ay = attackerHome ? 470 : 250, dy = attackerHome ? 370 : 350;
    const attacker = offense ? U(t.user, 120, ay, dirA) : F(attackerHome ? LOOKS.wakasugi : mobLook(home ? 'zenno' : 'amaguri', 5), 120, ay, dirA);
    const defender = offense ? F(attackerHome ? mobLook('zenno', 6) : LOOKS.kikuchi, 120, dy, attackerHome ? 'down' : 'up') : U(t.user, 120, dy, attackerHome ? 'down' : 'up');
    if (!offense && !attackerHome) { attacker.L = LOOKS.kurusu; }
    if (offense && !attackerHome) defender.L = LOOKS.iwayama;
    if (!offense && attackerHome === false) attacker.L = mobLook(home ? 'zenno' : 'amaguri', 5);
    S.attacker = attacker; S.defender = defender;
    S.actors.push(attacker, defender);
    S.adir = attackerHome ? -1 : 1;
    S.cam0 = clamp((ay + dy) / 2 - 190, 0, PH - FRAME.BOT);
  }
  S.cam = S.cam0;
  return S;
}

// --- 上の画面 ---------------------------------------------------------------
function topScreen(ctx, P, t, S, time) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, FRAME.W, FRAME.TOP); ctx.clip();
  const [d, m, l] = t.theme;
  const u = time / CUT;
  if (time < CUT + 0.25) {
    // カットイン: 斜めの集中線とテーマ色の帯
    P.rect(0, 0, FRAME.W, FRAME.TOP, d);
    const R = rng(Math.floor(time * 30) + 1);
    for (let i = 0; i < 26; i++) {
      const y = R() * FRAME.TOP, len = 40 + R() * 120, x = ((time * 900 + R() * 600) % 600) - 200;
      P.rect(FRAME.W - x - len, y, len, 1 + Math.floor(R() * 2), i % 3 ? m : l);
    }
    // 斜めの帯
    const k = ease.out(seg(time, 0, 0.3));
    P.poly([[0, 34], [FRAME.W * k, 18], [FRAME.W * k, 118], [0, 134]], m);
    P.poly([[0, 38], [FRAME.W * k, 22], [FRAME.W * k, 114], [0, 130]], mix(m, d, 0.35));
    // 顔（左側）。1人は大きく、3人技は少し小さく重ねる
    const users = t.users ?? [t.user];
    const multi = users.length > 1;
    // 3人技は三角形に並べる（上にリーダー、下に2人）。奥（上）から順に描く
    const TRI = [[16, -2], [-14, 72], [42, 72]];
    users.forEach((id, i) => {
      const s = multi ? 1.25 : 2;
      const x0 = multi ? TRI[i][0] : [...t.name].length > 4 ? -36 : -24; // 長い技名は顔を少し左へ
      const fx = lerp(-140, x0, ease.out(seg(time, 0.05 + i * 0.07, 0.4 + i * 0.07)));
      const fid = i === 0 && t.face ? t.face : id;
      drawFace(ctx, fid, fx, multi ? TRI[i][1] : FRAME.TOP - 64 * s, s);
    });
    // 技名（右側の決まった幅に1行で、入りきるぎりぎりの大きさ）
    const chars = [...t.name];
    const AREA_R = FRAME.W - 2, AREA_W = multi ? 126 : chars.length > 4 ? 150 : 138;
    const lines = [t.name];
    const nameImg = textSprite(t.name, 16, '#ffffff', '#1c1822');
    const sc = Math.min(3, Math.floor((AREA_W / nameImg.width) * 20) / 20);
    const lineH = 17 * sc;
    const blockH = lineH * lines.length + 40;
    void chars;
    const y0 = multi ? 26 : Math.max(2, Math.round((FRAME.TOP - blockH) / 2) - 4);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    lines.forEach((ln, i) => {
      const img = textSprite(ln, 16, '#ffffff', '#1c1822');
      const nx = lerp(FRAME.W + 20, AREA_R - img.width * sc, ease.back(seg(time, 0.22 + i * 0.06, 0.55 + i * 0.06)));
      ctx.drawImage(img, Math.round(nx), y0 + i * lineH, img.width * sc, img.height * sc);
    });
    ctx.restore();
    const ty = y0 + lineH * lines.length + 6;
    const rd = textSprite(t.reading, 16, l, '#1c1822');
    if (time > 0.5) ctx.drawImage(rd, Math.round(AREA_R - rd.width), ty);
    const un = textSprite(t.userName, 16, '#ffffff', '#1c1822');
    // 3人技は名前を上に出して、下の2人の顔にかからないようにする
    if (time > 0.6) ctx.drawImage(un, Math.round(AREA_R - un.width), multi ? 4 : ty + 18);
    // 白い閃光で入る
    if (time < 0.08) P.alpha(1 - time / 0.08, () => P.rect(0, 0, FRAME.W, FRAME.TOP, '#ffffff'));
    if (time > CUT) P.alpha(seg(time, CUT, CUT + 0.25), () => P.rect(0, 0, FRAME.W, FRAME.TOP, '#0c0e14'));
  } else {
    hud(ctx, P, t, S, time);
  }
  ctx.restore();
}
// 試合の情報（スコア・時間・ピッチの縮図・技名）
function hud(ctx, P, t, S, time) {
  P.rect(0, 0, FRAME.W, FRAME.TOP, '#10141e');
  for (let y = 0; y < FRAME.TOP; y += 2) P.rect(0, y, FRAME.W, 1, '#121826');
  const home = '甘栗中', away = t.school === '甘栗中' ? '全能学園' : t.school;
  P.rect(4, 4, 232, 24, '#1e2638'); P.rect(4, 4, 232, 1, '#3a4660');
  const a = textSprite(home, 16, '#ffffff'), b = textSprite(away.replace('中', '').slice(0, 4), 16, '#ffffff'), sc = textSprite(S.opts.score ?? '0-0', 16, '#ffd23f');
  ctx.drawImage(a, 6, 5); ctx.drawImage(sc, 6 + a.width, 5); ctx.drawImage(b, 6 + a.width + sc.width, 5);
  const tm = textSprite(S.opts.clock ?? '前半21分', 16, '#c8d0e0');
  ctx.drawImage(tm, 236 - tm.width, 5);
  // 縮図
  const mx = 8, my = 36, mw = 70, mh = 108;
  const pc = S.opts.dirt ? '#a8865a' : '#2f7a34';
  P.rect(mx - 2, my - 2, mw + 4, mh + 4, '#2a3348'); P.rect(mx, my, mw, mh, pc);
  P.rect(mx, my + mh / 2, mw, 1, '#7ac06a'); P.ring(mx + mw / 2, my + mh / 2, 8, 1, '#7ac06a');
  P.rect(mx + 22, my, 26, 6, '#7ac06a'); P.rect(mx + 23, my, 24, 5, pc); P.rect(mx + 22, my + mh - 6, 26, 6, '#7ac06a'); P.rect(mx + 23, my + mh - 5, 24, 5, pc);
  const k = mw / PW, kh = mh / PH;
  for (const A of S.actors) {
    const isHome = (A.L.team ?? '').startsWith('amaguri');
    P.rect(mx + A.x * k - 1, my + A.y * kh - 1, 3, 3, isHome ? '#ff7a4a' : '#e8e8f0');
  }
  if (S.ball.show) P.rect(mx + S.ball.x * k - 1, my + S.ball.y * kh - 1, 2, 2, '#ffd23f');
  // 見えている範囲
  P.ring(0, 0, 0, 1);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1;
  ctx.strokeRect(mx + 0.5, my + S.cam * kh + 0.5, mw - 1, Math.round(FRAME.BOT * kh) - 1);
  // 技名の帯
  P.rect(86, 36, 150, 50, t.theme[0]); P.rect(86, 36, 150, 2, t.theme[1]); P.rect(86, 84, 150, 2, t.theme[1]);
  const nm = textSprite(t.name, 16, '#ffffff', '#1c1822');
  const s2 = nm.width * 2 > 140 ? 1 : 2;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(nm, Math.round(160 - (nm.width * s2) / 2), 46 - (s2 === 1 ? -6 : 0), nm.width * s2, nm.height * s2);
  ctx.restore();
  const un = textSprite(t.userName, 16, '#c8d0e0');
  ctx.drawImage(un, Math.round(160 - un.width / 2), 92);
  const kd = textSprite(t.kind, 16, t.theme[2]);
  ctx.drawImage(kd, Math.round(160 - kd.width / 2), 114);
}

// --- 再生 -------------------------------------------------------------------
// opts（物語の試合）: user 打つ人を変える / shooter キーパー技でシュートを打つ人 / score・clock 上の画面の点数と時間 / dirt 土のグラウンド
export function playTech(t0, canvas, opts = {}) {
  const t = opts.user && opts.user !== t0.user ? { ...t0, user: opts.user, face: opts.face, userName: NAMES[opts.user] ?? opts.user } : t0;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const P = new Px(ctx);
  let S = setup(t, opts);
  let time = 0;
  const END = t.end ?? (t.big ? 5.4 : 4.4);
  const step = (dt) => {
    time += dt;
    if (time > END + 1.1) { time = 0; S = setup(t, opts); }
    S.t = time;
    S.parts.step(dt);
    S.shake = Math.max(0, S.shake - dt * 18);
    S.flash = Math.max(0, S.flash - dt * 3.5);
    S.span = 0; S.dark = 0; S.tint = null; S.net = Math.max(0, S.net - dt * 30);
    // 技ごとの動き（位置・ボール・粒の追加）
    t.fx(S, time - CUT, 'update', null, t);
    render(ctx, P, t, S, time);
  };
  return { step };
}

function render(ctx, P, t, S, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FRAME.W, FH);
  const sx = S.shake > 0 ? Math.round((Math.random() - 0.5) * S.shake) : 0;
  const sy = S.shake > 0 ? Math.round((Math.random() - 0.5) * S.shake) : 0;
  const cam = Math.round(S.cam);
  const local = time - CUT;
  // 下の画面（2画面にまたがるときは上の画面まで同じ空間を描く）
  ctx.save();
  if (S.span < 1) { ctx.beginPath(); ctx.rect(0, BY, FRAME.W, FRAME.BOT); ctx.clip(); }
  ctx.translate(sx, BY - cam + sy);
  const out = S.opts.dirt ? grounds() : stands();
  ctx.drawImage(out, 0, -240);
  ctx.save(); ctx.translate(0, PH + 240); ctx.scale(1, -1); ctx.drawImage(out, 0, 0); ctx.restore();
  ctx.drawImage(pitch(!!S.opts.dirt), 0, 0);
  // 上の画面ぶんのピッチの外（またがるとき）
  goal(P, true, S.goalTop ? S.net : 0);
  goal(P, false, !S.goalTop ? S.net : 0);
  if (S.dark) P.alpha(S.dark, () => P.rect(-10, cam - 200, PW + 20, FH + 400, '#06060c'));
  if (S.tint) P.alpha(S.tint[1], () => P.rect(-10, cam - 200, PW + 20, FH + 400, S.tint[0]));
  t.fx(S, local, 'under', P, t);
  S.parts.draw(P, 'under');
  const list = [...S.actors.filter((a) => !a.hide).map((a) => ({ y: a.y, d: () => drawSprite(ctx, a.L, a.x, a.y, a.dir, a.pose, a.f, { lift: a.lift ?? 0, rot: a.rot, alpha: a.alpha }) }))];
  if (S.ball.show) list.push({ y: S.ball.y + 2 + (S.ball.h ?? 0), d: () => { if (!t.hideBall) { ctx.fillStyle = 'rgba(10,30,10,0.35)'; ctx.fillRect(Math.round(S.ball.x) - 3, Math.round(S.ball.y + (S.ball.h ?? 0)) + 2, 6, 2); drawBall(ctx, S.ball.x, S.ball.y, S.ball.spin, S.ball.r); } } });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) it.d();
  t.fx(S, local, 'over', P, t);
  S.parts.draw(P, 'over');
  ctx.restore();
  // 上の画面
  if (S.span < 1) topScreen(ctx, P, t, S, time);
  else if (S.spanTop) { ctx.save(); ctx.translate(sx, sy); S.spanTop(ctx, P); ctx.restore(); }
  // 画面全体の光
  if (S.flash > 0) P.alpha(Math.min(1, S.flash), () => P.rect(0, 0, FRAME.W, FH, S.flashCol));
  // 2画面のあいだの枠
  P.rect(0, FRAME.TOP, FRAME.W, FRAME.GAP, '#24262e');
  P.rect(0, FRAME.TOP, FRAME.W, 1, '#3a3c46');
  P.rect(0, FRAME.TOP + FRAME.GAP - 1, FRAME.W, 1, '#14161c');
  P.rect(FRAME.W / 2 - 14, FRAME.TOP + 3, 28, 2, '#14161c');
  t.fx(S, local, 'screen', P, t);
}

// --- 共通の流れ ---------------------------------------------------------------
// シュート: 構え（0〜L）→ 蹴る → ボールがゴールへ（L〜I）→ 決まる
function shootFlow(S, u, L, I, opts = {}) {
  const sh = S.shooter;
  const [fx, fy] = S.from, [tx, ty] = S.to;
  if (u < L) {
    sh.pose = u > L - 0.18 ? 'kick' : 'stand';
    S.ball.x = fx; S.ball.y = fy; S.ball.spin += 0.2;
  } else if (u < I) {
    sh.pose = u < L + 0.25 ? 'kick' : 'stand';
    const k = (opts.ease ?? ease.in)(seg(u, L, I));
    const curve = opts.curve ?? 0;
    S.ball.x = lerp(fx, tx, k) + Math.sin(k * Math.PI) * curve;
    S.ball.y = lerp(fy, ty, k);
    S.ball.spin += 0.9;
  } else if (opts.stop) {
    S.ball.x = tx; S.ball.y = ty;
  } else {
    // ゴールに突き刺さる
    S.ball.x = tx; S.ball.y = ty + (S.goalTop ? -12 : 12) * ease.out(seg(u, I, I + 0.2));
    if (u - I < 0.05 && !S.scored) { S.scored = true; S.net = 10; S.shake = 8; }
  }
  // カメラ: 蹴る前はシューター、そのあとボールを追う
  const focus = u < L ? sh.y : S.ball.y;
  S.cam = lerp(S.cam, clamp(focus - FRAME.BOT * (S.goalTop ? 0.6 : 0.4), 0, PH - FRAME.BOT), u < L ? 0.08 : 0.25);
  const k = S.keeper;
  if (k && u > I - 0.25) { k.pose = opts.stop ? 'catch' : 'stand'; if (!opts.stop) k.x = lerp(120, 96, seg(u, I - 0.2, I)); }
}
// ボールを持って走る / 止める（オフェンス・ディフェンス）
function duelFlow(S, u, win) {
  const A = S.attacker, D = S.defender;
  const dir = S.adir;
  A.pose = 'walk'; A.f = Math.floor(S.t * 8);
  if (u < 0) { A.y += dir * 0.4; }
  S.ball.x = A.x + 1; S.ball.y = A.y + dir * 6 + 2;
  S.cam = lerp(S.cam, clamp((A.y + D.y) / 2 - FRAME.BOT / 2, 0, PH - FRAME.BOT), 0.1);
}

// ============================ 技ごとの演出 ============================

// 大地の手: 構え → 拳で地面を叩く → 地割れ → 岩の手がせり上がる → つかむ
function fxDaichi(S, u, layer, P) {
  const K = S.keeper, L = 0.2, I = 1.55;
  const hx = 120, hy = GOAL_B - 34; // 手の位置（キーパーの前）
  if (layer === 'update') {
    shootFlow(S, u, L, I, { stop: true, ease: (k) => k });
    if (u > I) { S.ball.x = hx - 2; S.ball.y = hy - 52 + Math.sin(S.t * 40) * Math.max(0, 1 - (u - I) * 3); }
    K.pose = u > 0.5 && u < 0.75 ? 'kick' : u > 0.75 ? 'catch' : 'stand';
    if (u > 0.55 && u < 0.6 && !S.hit) { S.hit = 1; S.shake = 10; S.flash = 0.35; S.flashCol = '#ffe8b0';
      for (let i = 0; i < 30; i++) { const a = -Math.PI * S.rnd(); S.parts.add({ x: K.x, y: K.y - 2, vx: Math.cos(a) * (40 + S.rnd() * 90), vy: Math.sin(a) * (30 + S.rnd() * 80), g: 220, life: 0.8, kind: 'rock', size: 1 + S.rnd() * 2.5, rot: S.rnd() * 6, spin: 8, seed: i }); } }
    if (u > 0.8 && u < 1.6 && S.rnd() < 0.6) S.parts.add({ x: hx + (S.rnd() - 0.5) * 60, y: hy + 6, vx: (S.rnd() - 0.5) * 40, vy: -20 - S.rnd() * 30, life: 0.9, ramp: ['#d8c4a0', '#a8906c', '#6a5a48'], size: (k) => 3 - k * 2, layer: 'over' });
    if (u > I && u < I + 0.05 && !S.caught) { S.caught = 1; S.shake = 12; S.flash = 0.5; for (let i = 0; i < 18; i++) { const a = S.rnd() * Math.PI * 2; S.parts.add({ x: hx, y: hy - 52, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, drag: 4, life: 0.5, kind: 'streak', len: 6, col: '#fff4c8', add: true }); } }
    return;
  }
  if (layer === 'under') {
    // 地割れ（拳から放射状に走る）
    const c = seg(u, 0.55, 0.9);
    if (c > 0) {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42;
        const len = 70 * ease.out(c) * (0.6 + hash2(i, 1, 1) * 0.5);
        const pts = boltPts(K.x, K.y, K.x + Math.cos(a) * len, K.y + Math.sin(a) * len * 0.7, i + 3, 0.35, 3);
        for (let k = 0; k < pts.length - 1; k++) { P.line(pts[k][0], pts[k][1] + 1, pts[k + 1][0], pts[k + 1][1] + 1, '#e8c890', 1); P.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], '#2a1a10', 2); }
      }
      P.ellipse(hx, hy + 8, 34 * ease.out(c), 8 * ease.out(c), '#5a3e26');
      P.ellipse(hx, hy + 8, 30 * ease.out(c), 6 * ease.out(c), '#3a2416');
    }
  }
  if (layer === 'under') {
    const r = ease.back(seg(u, 0.75, 1.15));
    if (r > 0) rockHand(P, hx, hy + 8, r, seg(u, I - 0.05, I + 0.25), S.t, 1);
  }
  if (layer === 'over' && u > I) {
    // つかんだ瞬間の金色の光
    P.glow(() => P.ditherCirc(hx, hy - 52, 24 * (1 - seg(u, I, I + 1)), 0.6, '#806020'));
  }
}
// 岩の手（rise: 0→1 で地面からせり上がる、grip: 0→1 で指を閉じる）。手のひらをシューターに向けて立つ
function rockHand(P, x, y, rise, grip, time, scale = 1) {
  const s = scale;
  const c = P.c;
  const pal = ['#1c120a', '#5a3e28', '#8a6a48', '#b89470', '#e0c49a'];
  const H = 96 * s * Math.min(1.06, rise); // 地面から指先まで
  c.save();
  c.beginPath(); c.rect(x - 90 * s, y - 220 * s, 180 * s, 220 * s); c.clip(); // 地面より下は見せない
  const base = y, palmTop = y - H + 44 * s; // 手のひらの上端（指の付け根）
  const W = 26 * s; // 手のひらの半分の幅
  // 手首と手のひら（下が細く、上が広い）
  const palm = [[x - W * 0.7, base + 2], [x - W, palmTop + 18 * s], [x - W * 0.96, palmTop], [x + W * 0.96, palmTop], [x + W, palmTop + 18 * s], [x + W * 0.7, base + 2]];
  P.poly(palm.map(([a, b]) => [a + (a < x ? -2 : 2), b]), pal[0]);
  P.poly(palm, pal[2]);
  // 手のひらの陰影（右側が影、中央がくぼむ）
  P.poly([[x + W * 0.25, base + 2], [x + W * 0.45, palmTop + 6], [x + W * 0.96, palmTop], [x + W, palmTop + 18 * s], [x + W * 0.7, base + 2]], pal[1]);
  P.ellipse(x - 2 * s, palmTop + 22 * s, W * 0.5, 12 * s, pal[1]);
  P.ellipse(x - 4 * s, palmTop + 20 * s, W * 0.36, 8 * s, pal[2]);
  P.rect(x - W * 0.8, palmTop + 2, W * 0.5, 2 * s, pal[4]);
  // 手のひらのしわ（岩の割れ目）
  P.line(x - W * 0.7, palmTop + 14 * s, x + W * 0.5, palmTop + 10 * s, pal[0]);
  P.line(x - W * 0.6, palmTop + 30 * s, x + W * 0.3, palmTop + 22 * s, pal[0]);
  P.line(x - W * 0.2, base - 4, x - W * 0.1, palmTop + 30 * s, pal[0]);
  // 指4本（中指・薬指が長い）。grip で先が手前へ曲がり短く見える
  const lens = [30, 36, 34, 26];
  for (let i = 0; i < 4; i++) {
    const fx = x - W * 0.75 + i * (W * 1.5 / 3);
    const len = lens[i] * s * (1 - grip * 0.55);
    const fw = 6 * s;
    const tipY = palmTop - len;
    P.rect(fx - fw / 2 - 1, tipY - 1, fw + 2, len + 4, pal[0]);
    P.rect(fx - fw / 2, tipY, fw, len + 3, pal[2]);
    P.rect(fx - fw / 2, tipY, fw * 0.4, len + 3, pal[3]);
    P.rect(fx + fw / 2 - 1.5 * s, tipY, 1.5 * s, len + 3, pal[1]);
    // 指先（丸み）と関節
    P.rect(fx - fw / 2 + 1, tipY - 2, fw - 2, 2, pal[0]);
    P.rect(fx - fw / 2 + 1, tipY - 1, fw - 2, 1, pal[3]);
    P.rect(fx - fw / 2, tipY + len * 0.45, fw, 1, pal[0]);
    if (grip > 0.3) { P.rect(fx - fw / 2, tipY, fw, 3 * s, pal[1]); P.rect(fx - fw / 2, tipY + 3 * s, fw, 1, pal[0]); } // 曲げた指先の影
  }
  // 親指（外側へ開き、grip で内へ）
  const tx0 = x - W * 0.95, ty0 = palmTop + 26 * s;
  const tx1 = lerp(x - W * 1.7, x - W * 0.6, grip), ty1 = lerp(palmTop - 2 * s, palmTop + 8 * s, grip);
  P.band(tx0, ty0, tx1, ty1, 6 * s, 4.5 * s, pal[0]);
  P.band(tx0, ty0, tx1, ty1, 5 * s, 3.5 * s, pal[2]);
  P.band(tx0, ty0 - 1, tx1, ty1 - 1, 2 * s, 1.5 * s, pal[3]);
  c.restore();
  // 地面との境: めくれた土と石
  P.ellipse(x, y + 2, W * 1.5, 6 * s, '#4a3222');
  P.ellipse(x, y + 1, W * 1.3, 4 * s, '#6a4a30');
  for (let i = 0; i < 12; i++) rock(P, x - W * 1.4 + i * W * 0.25, y + 2 + (i % 2) * 2, 2 + (i % 3), i, i + 5);
}

// 荒振大地: 岩盤が何重にもそびえ、岩の巨人の両手で押し潰す（2画面にまたがる）
function fxAraburu(S, u, layer, P) {
  const K = S.keeper, L = 0.15, I = 2.1;
  const hx = 120, hy = GOAL_B - 40;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { stop: true, ease: (k) => k * k });
    K.pose = u > 0.4 ? 'catch' : 'stand';
    // 岩盤がそびえる間はカメラを引いて上の画面までつなげる
    if (u > 0.7 && u < I + 0.9) { S.span = 1; S.cam = lerp(S.cam, PH - FRAME.BOT - 40, 0.1); }
    if (u > 0.45 && u < 0.5 && !S.hit) { S.hit = 1; S.shake = 14; S.flash = 0.5; S.flashCol = '#ffd890'; }
    if (u > 0.7 && u < 1.6 && S.rnd() < 0.8) { const x = 20 + S.rnd() * 200; S.parts.add({ x, y: hy + 20 + S.rnd() * 30, vx: (S.rnd() - 0.5) * 30, vy: -40 - S.rnd() * 60, life: 1.2, ramp: ['#e8d0a0', '#a8906c', '#5a4a38'], size: (k) => 4 - k * 3, layer: 'over' }); }
    if (u > I && !S.caught) { S.caught = 1; S.shake = 18; S.flash = 0.8; S.flashCol = '#ffffff'; for (let i = 0; i < 40; i++) { const a = S.rnd() * Math.PI * 2; S.parts.add({ x: hx, y: hy - 40, vx: Math.cos(a) * 160, vy: Math.sin(a) * 120, g: 160, life: 1, kind: 'rock', size: 1 + S.rnd() * 3, rot: 0, spin: 6, seed: i }); } }
    if (u > I) { S.ball.x = hx; S.ball.y = hy - 40; }
    S.spanTop = null;
    return;
  }
  if (layer === 'under') {
    // 地面が裂ける
    const c = seg(u, 0.45, 0.8);
    if (c > 0) for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.36;
      const len = 150 * ease.out(c) * (0.5 + hash2(i, 2, 1) * 0.6);
      const pts = boltPts(K.x, K.y, K.x + Math.cos(a) * len, K.y + Math.sin(a) * len * 0.8, i + 11, 0.3, 4);
      for (let k = 0; k < pts.length - 1; k++) { P.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], '#ff9a3a', 3); P.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], '#2a0a04', 1); }
    }
  }
  if (layer === 'over') {
    // 岩盤の列（奥から手前へ、時間差で突き上がる）
    const rows = [[hy - 150, 0.75, 0.8], [hy - 95, 0.85, 0.9], [hy - 45, 0.95, 1]];
    rows.forEach(([ry, t0, sc], ri) => {
      for (let i = 0; i < 6; i++) {
        const rx = 14 + i * 42 + (ri % 2) * 20;
        if (Math.abs(rx - hx) < 30 && ri === 2) continue;
        const r = ease.back(seg(u, t0 + i * 0.03, t0 + 0.25 + i * 0.03));
        if (r <= 0) continue;
        const h = (70 + hash2(i, ri, 4) * 80) * sc * r;
        pillar(P, rx, ry, 17 * sc, h, i + ri * 7);
      }
    });
    // 稲光
    if (u > 0.9 && u < 2.6 && Math.floor(S.t * 7) % 3 === 0) bolt(P, 20 + hash2(Math.floor(S.t * 7), 1, 1) * 200, hy - 330, hx + (hash2(Math.floor(S.t * 7), 2, 1) - 0.5) * 80, hy - 150, Math.floor(S.t * 7), ['#ff8a2a', '#ffe0a0', '#ffffff'], 1, 3);
    // 岩の巨人の両手（左右から挟む）
    const g = ease.inOut(seg(u, I - 0.4, I));
    const appear = ease.out(seg(u, 1.2, 1.7));
    if (appear > 0) {
      const off = lerp(110, 26, g);
      P.alpha(appear, () => {
        giantHand(P, hx - off, hy - 40, 1, S.t);
        giantHand(P, hx + off, hy - 40, -1, S.t);
      });
    }
    if (u > I) P.glow(() => { P.ditherCirc(hx, hy - 40, 40 * (1 - seg(u, I, I + 1.2)), 0.7, '#a05010'); shock(P, hx, hy - 40, seg(u, I, I + 0.6), 120, '#ffd890', 0.6); });
  }
}
function pillar(P, x, y, w, h, seed) {
  // 斜めに突き出た岩盤（鋭い頂、左が明るい面、右が影の面、溶岩のように光る割れ目）
  const pal = ['#14100e', '#3e3632', '#625650', '#8a7c72', '#b4a698'];
  const lean = (hash2(seed, 1, 2) - 0.5) * w * 1.2;
  const top = y - h, tx = x + lean;
  const L = [[x - w, y], [x - w * 0.9, y - h * 0.55], [tx - w * 0.25, top + 6], [tx, top]];
  const Rr = [[tx, top], [tx + w * 0.35, top + 10], [x + w * 0.95, y - h * 0.45], [x + w, y]];
  P.poly([...L, ...Rr].map(([a, b]) => [a + (a < tx ? -1 : 1), b - 1]), pal[0]);
  P.poly([[x - w, y], ...L.slice(1), [tx, top], [x + w * 0.1, y]], pal[3]);
  P.poly([[x + w * 0.1, y], [tx, top], ...Rr.slice(1)], pal[1]);
  P.poly([[x - w * 0.7, y], [x - w * 0.75, y - h * 0.5], [tx - w * 0.2, top + 10], [x - w * 0.2, y]], pal[4]);
  P.line(tx, top, x + w * 0.1, y, pal[0]);
  // 光る割れ目
  const crack = boltPts(tx - w * 0.3, top + 14, x - w * 0.2, y - 4, seed + 3, 0.35, 3);
  P.glow(() => { for (let k = 0; k < crack.length - 1; k++) P.line(crack[k][0], crack[k][1], crack[k + 1][0], crack[k + 1][1], '#c0400a', 2); });
  for (let k = 0; k < crack.length - 1; k++) P.line(crack[k][0], crack[k][1], crack[k + 1][0], crack[k + 1][1], '#ffd070', 1);
  // 根元の土と岩くず
  P.ellipse(x, y + 2, w * 1.4, 5, '#3a2a1a');
  rock(P, x - w * 1.1, y + 1, 3, seed, seed); rock(P, x + w * 1.1, y + 2, 2, seed + 1, seed + 2);
}
function giantHand(P, x, y, side, time) {
  const pal = ['#14100e', '#4e4440', '#766a62', '#a89a8e', '#ffd070'];
  // 手のひらを相手に向けた巨大な手（横向き）
  const s = side;
  P.poly([[x - s * 60, y - 46], [x - s * 6, y - 40], [x + s * 4, y - 20], [x + s * 4, y + 22], [x - s * 6, y + 40], [x - s * 60, y + 36]], pal[0]);
  P.poly([[x - s * 58, y - 43], [x - s * 8, y - 37], [x + s * 1, y - 19], [x + s * 1, y + 20], [x - s * 8, y + 37], [x - s * 58, y + 33]], pal[1]);
  P.poly([[x - s * 50, y - 34], [x - s * 12, y - 30], [x - s * 6, y - 12], [x - s * 6, y + 10], [x - s * 50, y + 10]], pal[2]);
  for (let i = 0; i < 4; i++) {
    const fy = y - 30 + i * 18;
    P.band(x - s * 4, fy, x + s * 22, fy + 2, 7, 6, pal[0]);
    P.band(x - s * 4, fy, x + s * 21, fy + 2, 6, 5, pal[2]);
    P.rect(x + s * 14 - 2, fy - 4, 4, 2, pal[3]);
  }
  P.glow(() => P.band(x - s * 50, y - 30, x - s * 10, y - 26, 1, 1, '#603010'));
  // 光るひび
  for (let i = 0; i < 4; i++) P.line(x - s * (50 - i * 10), y - 20 + i * 12, x - s * (40 - i * 8), y - 10 + i * 12, pal[4]);
}

// 炎帝: 左足に炎 → 回転の渦が火柱 → 火球
function fxEntei(S, u, layer, P) {
  const sh = S.shooter, L = 0.85, I = 1.6;
  if (layer === 'update') {
    shootFlow(S, u, L, I);
    if (u > 0 && u < L) {
      // 渦を巻いて上る火の粉
      for (let i = 0; i < 3; i++) { const a = S.t * 12 + i * 2.1; S.parts.add({ x: sh.x + Math.cos(a) * 14, y: sh.y - 4 + Math.sin(a) * 5, vx: -Math.sin(a) * 40, vy: -70 - S.rnd() * 60, life: 0.6, ramp: FIRE.slice(1), size: (k) => 3 - k * 2, add: true }); }
    }
    if (u > L && u < I) for (let i = 0; i < 4; i++) S.parts.add({ x: S.ball.x + (S.rnd() - 0.5) * 6, y: S.ball.y + 6, vx: (S.rnd() - 0.5) * 30, vy: 40 + S.rnd() * 40, life: 0.5, ramp: FIRE.slice(1), size: (k) => 3 - k * 2.4, add: true });
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 8; S.flash = 0.4; S.flashCol = '#ffb060'; }
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.6; boom(S, S.ball.x, S.ball.y, FIRE); }
    return;
  }
  if (layer === 'under' && u > 0 && u < L + 0.1) {
    // 足元の炎の輪
    const k = seg(u, 0, 0.3);
    P.glow(() => P.ring(sh.x, sh.y, 18 * k, 2, '#a02a0a', 6 * k));
  }
  if (layer === 'over') {
    if (u > 0.1 && u < L + 0.1) {
      // 火柱（回転の渦が立ちのぼる）
      const k = ease.out(seg(u, 0.15, 0.6));
      flame(P, sh.x + 3, sh.y + 2, 16 * k, 80 * k, S.t, 1);
      P.glow(() => { for (let i = 0; i < 5; i++) { const y = sh.y - i * 14 * k; P.arc(sh.x + 3, y, 10 * k - i, S.t * 14 + i, S.t * 14 + i + 2.2, 1, '#ff8a2a', 0.35); } });
      // 左足の炎
      flame(P, sh.x - 4, sh.y + 1, 6, 12, S.t, 3);
    }
    if (u > L && u < I + 0.05) {
      const vx = S.to[0] - S.from[0], vy = S.to[1] - S.from[1];
      // 熱のゆらぎ（ボールの後ろの空気をずらす）
      heatHaze(P.c, S, S.ball.x, S.ball.y + 30, 26, 46);
      fireball(P, S.ball.x, S.ball.y, 6, vx, vy, S.t);
    }
  }
}
function boom(S, x, y, pal, n = 40, spd = 160) {
  for (let i = 0; i < n; i++) {
    const a = S.rnd() * Math.PI * 2, v = spd * (0.3 + S.rnd());
    S.parts.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, drag: 3, life: 0.5 + S.rnd() * 0.5, ramp: pal, size: (k) => 4 - k * 3, add: true });
  }
  for (let i = 0; i < 12; i++) { const a = S.rnd() * Math.PI * 2; S.parts.add({ x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 160, drag: 2, life: 0.45, kind: 'streak', len: 8, col: pal[1], add: true }); }
}
// 熱のゆらぎ: 画面の一部を横にずらして空気のゆがみを出す
function heatHaze(c, S, x, y, w, h) {
  const m = c.getTransform();
  const X = Math.round(x - w / 2 + m.e), Y = Math.round(y - h / 2 + m.f);
  if (X < 0 || Y < 0 || X + w > FRAME.W || Y + h > FH) return;
  const img = c.getImageData(X, Y, w, h);
  const out = c.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const off = Math.round(Math.sin(S.t * 30 + j * 0.7) * 1.6 * (1 - Math.abs(j / h - 0.5) * 2));
    for (let i = 0; i < w; i++) {
      const si = Math.max(0, Math.min(w - 1, i + off));
      for (let k = 0; k < 4; k++) out.data[(j * w + i) * 4 + k] = img.data[(j * w + si) * 4 + k];
    }
  }
  c.putImageData(out, X, Y);
}

// 火龍炎王: 炎の龍が立ちのぼり（上の画面へ）、咆哮し、ボールに巻きついてゴールへ
function fxKaryu(S, u, layer, P) {
  const sh = S.shooter, L = 1.7, I = 2.6;
  if (layer === 'update') {
    shootFlow(S, u, L, I);
    if (u > 0.2 && u < L + 0.3) S.span = 1;
    if (u > 0.2 && u < L) S.cam = lerp(S.cam, clamp(sh.y - FRAME.BOT * 0.75, 0, PH - FRAME.BOT), 0.1);
    if (u > 1.0 && u < 1.05 && !S.roar) { S.roar = 1; S.shake = 14; S.flash = 0.35; S.flashCol = '#ff6a2a'; }
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 12; S.flash = 0.6; S.flashCol = '#fff0a0'; }
    if (u > 0.1 && u < I) for (let i = 0; i < 3; i++) S.parts.add({ x: sh.x + (S.rnd() - 0.5) * 50, y: sh.y - S.rnd() * 10, vx: (S.rnd() - 0.5) * 20, vy: -60 - S.rnd() * 90, life: 0.9, ramp: FIRE.slice(1), size: (k) => 2.5 - k * 2, add: true });
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.9; S.flashCol = '#fff4c0'; S.shake = 18; boom(S, S.ball.x, S.ball.y, FIRE, 70, 220); }
    return;
  }
  if (layer === 'over') {
    if (u > 0.15 && u < L + 0.05) {
      // 立ちのぼる龍: 体は胴の節を並べ、頭は上で吠える
      const k = ease.out(seg(u, 0.15, 1.0));
      const headY = sh.y - 70 - 240 * k;
      flame(P, sh.x, sh.y + 4, 44, 70, S.t, 2);
      dragon(P, (i, n) => {
        const v = i / n;
        const a = v * Math.PI * 3.2 - S.t * 3;
        const r = 34 * (1 - v * 0.55);
        return [sh.x + Math.cos(a) * r, lerp(sh.y + 6, headY, v) + Math.sin(a) * r * 0.25, Math.sin(a)];
      }, S.t, u > 0.95 && u < 1.5 ? 1 : 0.25, 1.7);
    }
    if (u > L && u < I + 0.05) {
      // 龍がボールに巻きついてゴールへ
      const bx = S.ball.x, by = S.ball.y;
      dragon(P, (i, n) => {
        const v = i / n;
        const tail = 1 - v;
        const a = tail * 9 + S.t * 16;
        return [bx + Math.cos(a) * 16 * tail, by + tail * 170, Math.sin(a)];
      }, S.t, 1, 1.5);
      fireball(P, bx, by, 7, 0, -1, S.t);
    }
  }
}
// 龍の体を描く（path(i,n) で節の位置、mouth は口の開き、dir は頭の向き 1=上 -1=上(突進)）
function dragon(P, path, time, mouth, hs = 1) {
  const n = 40;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(path(i, n));
  // 胴: 奥（z<0）の節を先に暗く、手前の節をあとで明るく描く（巻きついて見える）
  const seg2 = (i, front) => {
    const v = i / n;
    const z = pts[i][2] ?? 1;
    if ((z >= 0) !== front) return;
    const w = 3 + v * 11;
    const dark = front ? 0 : 1;
    P.band(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w + 1.5, w + 1.8, FIRE[5]);
    P.band(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, w + 0.3, dark ? FIRE[4] : FIRE[3]);
    P.band(pts[i][0] - w * 0.25, pts[i][1], pts[i + 1][0] - w * 0.25, pts[i + 1][1], w * 0.45, w * 0.5, dark ? FIRE[3] : FIRE[2]);
    // うろこ（腹の明るい段）
    if (i % 2 === 0 && front) P.rect(pts[i][0] - w * 0.4, pts[i][1], w * 0.6, 1, FIRE[1]);
  };
  for (let i = 0; i < n; i++) seg2(i, false);
  for (let i = 0; i < n; i++) seg2(i, true);
  // 背びれの炎
  for (let i = 6; i < n; i += 3) flame(P, pts[i][0] + 5, pts[i][1] + 2, 5 + (i / n) * 6, 10 + (i / n) * 10, time, i);
  // 頭
  const [hx, hy] = pts[n], [px, py] = pts[n - 3];
  const ang = Math.atan2(hy - py, hx - px);
  const ca = Math.cos(ang) * hs, sa = Math.sin(ang) * hs;
  const R = (x, y) => [hx + x * ca - y * sa, hy + x * sa + y * ca];
  const m = mouth * 9;
  // 上あご・下あご（前へ伸びた形）
  P.poly([R(-10, -12), R(14, -8 - m * 0.3), R(30, -4 - m), R(18, 0), R(-4, 2)], FIRE[5]);
  P.poly([R(-8, -10), R(14, -7 - m * 0.3), R(27, -4 - m), R(16, -1), R(-4, 0)], FIRE[3]);
  P.poly([R(-6, 4), R(16, 4), R(26, 6 + m), R(10, 12), R(-6, 10)], FIRE[5]);
  P.poly([R(-4, 5), R(15, 5), R(23, 7 + m), R(10, 10), R(-4, 9)], FIRE[3]);
  if (mouth > 0.5) { const [a, b] = R(20, 2); P.glow(() => P.circ(a, b, 4, '#ffe080')); }
  // 角とたてがみ
  P.band(...R(-6, -10), ...R(-22, -24), 3, 1, FIRE[2]);
  P.band(...R(-2, -11), ...R(-14, -28), 3, 1, FIRE[1]);
  flame(P, ...R(-10, -2), 12, 22, time, 9);
  // 目
  const [ex, ey] = R(8, -6);
  P.rect(ex - 2, ey - 1, 4, 2, '#ffffff'); P.rect(ex, ey - 1, 2, 2, '#1c1822');
  // ひげ
  P.line(...R(20, -2), ...R(36 + Math.sin(time * 8) * 4, -14), FIRE[1]);
  P.line(...R(20, 4), ...R(38 + Math.cos(time * 8) * 4, 12), FIRE[1]);
}

// 風磨陣: 足元に風の紋 → 竜巻で相手を巻き上げ、ボールを抜き取る
function fxFuma(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    const k = seg(u, 0.5, 1.5);
    D.pose = u > 0.3 ? 'cheer' : 'stand';
    if (u < 0.5) { A.y = lerp(A.y, D.y - S.adir * 30, 0.06); }
    if (u > 0.5) {
      // 巻き上げ: 相手が回りながら浮く
      A.lift = 40 * Math.sin(Math.min(1, k) * Math.PI) ; A.x = D.x + Math.cos(S.t * 14) * 16 * (1 - seg(u, 1.4, 1.8)); A.dir = ['down', 'left', 'up', 'right'][Math.floor(S.t * 14) % 4];
      if (u > 1.4) { A.x = lerp(A.x, D.x - 40, 0.1); A.lift = Math.max(0, A.lift); A.rot = u > 1.6 && u < 2 ? Math.PI / 2 : undefined; }
      S.ball.x = lerp(A.x, D.x, seg(u, 0.9, 1.3)); S.ball.y = lerp(A.y - 20, D.y + 6, seg(u, 0.9, 1.3)) - Math.sin(seg(u, 0.9, 1.3) * Math.PI) * 30;
    }
    if (u > 0.5 && u < 1.6) for (let i = 0; i < 3; i++) { const a = S.rnd() * 6.28; S.parts.add({ x: D.x + Math.cos(a) * 30, y: D.y + Math.sin(a) * 10, vx: -Math.sin(a) * 120, vy: -50 - S.rnd() * 60, drag: 1, life: 0.6, kind: 'streak', len: 6, col: '#c8fff0', add: true }); }
    return;
  }
  if (layer === 'under' && u > 0) {
    // 風の紋（回る二重の輪と刻み）
    const k = ease.out(seg(u, 0, 0.4)) * (1 - seg(u, 1.8, 2.3));
    if (k <= 0) return;
    const r = 34 * k, a0 = S.t * 3;
    P.glow(() => {
      P.ring(D.x, D.y, r, 2, '#1a8a78', r * 0.4);
      P.ring(D.x, D.y, r * 0.7, 1, '#1a8a78', r * 0.28);
      for (let i = 0; i < 12; i++) { const a = a0 + (i / 12) * 6.28; P.line(D.x + Math.cos(a) * r * 0.72, D.y + Math.sin(a) * r * 0.29, D.x + Math.cos(a) * r, D.y + Math.sin(a) * r * 0.4, '#3ac8b0', 1); }
      for (let i = 0; i < 3; i++) { const a = -a0 * 1.5 + (i / 3) * 6.28; P.arc(D.x, D.y, r * 0.5, a, a + 1.2, 1, '#8affe8', 0.4); }
    });
  }
  if (layer === 'over' && u > 0.45 && u < 1.8) {
    // 竜巻（重なる楕円が回る）
    const k = ease.out(seg(u, 0.45, 0.8)) * (1 - seg(u, 1.4, 1.8));
    for (let i = 0; i < 14; i++) {
      const y = D.y - 4 - i * 6;
      const r = (8 + i * 2.6) * k;
      const a = S.t * 16 + i * 0.5;
      P.alpha(0.8, () => P.arc(D.x + Math.sin(S.t * 5 + i * 0.3) * 3, y, r, a, a + 3.6, 1, i % 2 ? '#d8fff4' : '#6ae0c8', 0.3));
    }
  }
}

// 山ノ如史: 背中に山の幻 → 相手が弾き返される
function fxYama(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    const hit = 0.9;
    if (u < hit) A.y = lerp(A.y, D.y - S.adir * 12, 0.08);
    else {
      const k = ease.out(seg(u, hit, hit + 0.6));
      A.y = D.y - S.adir * (12 + 60 * k); A.lift = Math.sin(k * Math.PI) * 24; A.rot = k < 0.9 ? k * 6 : undefined;
      S.ball.x = D.x + 2; S.ball.y = D.y + 6;
      if (!S.hit) { S.hit = 1; S.shake = 14; S.flash = 0.4; S.flashCol = '#e8f0d8'; for (let i = 0; i < 20; i++) S.parts.add({ x: D.x + (S.rnd() - 0.5) * 30, y: D.y - S.adir * 8, vx: (S.rnd() - 0.5) * 120, vy: -S.adir * (30 + S.rnd() * 80), drag: 2, life: 0.6, ramp: ['#ffffff', '#c8d8b8', '#7a8a6a'], size: (k) => 3 - k * 2 }); }
    }
    D.pose = 'stand';
    return;
  }
  if (layer === 'under' && u > 0) {
    // 山の幻（墨絵のような重なり、雪をかぶった頂）
    const k = ease.out(seg(u, 0, 0.6)) * (1 - seg(u, 2.2, 2.6));
    if (k <= 0) return;
    const bx = D.x, by = D.y + 6, H = 130 * k;
    P.alpha(0.85, () => {
      P.poly([[bx - 110, by], [bx - 50, by - H * 0.55], [bx - 30, by - H * 0.45], [bx + 10, by - H], [bx + 50, by - H * 0.6], [bx + 110, by]], '#24341e');
      P.poly([[bx - 100, by], [bx - 50, by - H * 0.5], [bx - 30, by - H * 0.42], [bx + 10, by - H * 0.94], [bx + 46, by - H * 0.56], [bx + 100, by]], '#3e5a34');
      P.poly([[bx - 6, by - H * 0.78], [bx + 10, by - H * 0.94], [bx + 28, by - H * 0.74], [bx + 18, by - H * 0.7], [bx + 8, by - H * 0.78], [bx, by - H * 0.72]], '#f4f8f0');
      P.poly([[bx - 100, by], [bx - 50, by - H * 0.5], [bx - 20, by]], '#4e6e44');
      for (let i = 0; i < 6; i++) P.ditherRect(bx - 100 + i * 34, by - H * 0.3 - (i % 2) * 8, 30, 6, 0.5, '#d8e8c8');
    });
  }
  if (layer === 'over' && u > 0.9 && u < 1.5) shock(P, D.x, D.y - S.adir * 8, seg(u, 0.9, 1.4), 60, '#e8f0d8', 0.5);
}

// 狂気突破: ジグザグの残像で相手を惑わす
function fxKyoki(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  const path = (k) => [D.x + Math.sin(k * 26) * 46 * Math.sin(k * Math.PI), lerp(D.y - S.adir * 70, D.y + S.adir * 60, k)];
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 70; return; }
    const k = seg(u, 0.2, 1.8);
    const [x, y] = path(k);
    A.x = x; A.y = y; A.f = Math.floor(S.t * 14);
    S.ball.x = x + 1; S.ball.y = y + S.adir * 6;
    D.dir = ['down', 'left', 'up', 'right'][Math.floor(S.t * 6) % 4];
    if (k > 0.3 && k < 0.9 && S.rnd() < 0.5) S.parts.add({ x: D.x + (S.rnd() - 0.5) * 10, y: D.y - 26, vx: 0, vy: -20, life: 0.5, kind: 'text', text: '？', col: '#ffe0ff' });
    return;
  }
  if (layer === 'under' && u > 0.2) {
    // 残像（色がずれた半透明の分身）
    const k = seg(u, 0.2, 1.8);
    for (let i = 1; i <= 6; i++) {
      const kk = k - i * 0.035;
      if (kk < 0) continue;
      const [x, y] = path(kk);
      const cols = ['#ff3ac8', '#3ac8ff', '#c8ff3a'];
      P.alpha(0.5 - i * 0.06, () => drawSprite(P.c, { ...S.attacker.L, hair: cols[i % 3] }, x + (i % 2 ? 2 : -2), y, S.attacker.dir, 'walk', i, { shadow: false }));
    }
  }
  if (layer === 'over' && u > 0.2 && u < 1.9) {
    // ぐるぐる（相手の頭の上）
    P.arc(D.x, D.y - 34, 5, S.t * 10, S.t * 10 + 5, 1, '#ff8ae0');
    P.arc(D.x, D.y - 34, 2, S.t * 10, S.t * 10 + 5, 1, '#ff8ae0');
  }
}

// 天賦ノ才: 金色の光の軌跡を残す流れるようなフェイント
function fxTenpu(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  const path = (k) => [D.x + Math.sin(k * Math.PI * 2.5) * 34 * (1 - k * 0.3), lerp(D.y - S.adir * 60, D.y + S.adir * 70, ease.inOut(k))];
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 60; return; }
    const k = seg(u, 0.3, 1.7);
    const [x, y] = path(k);
    A.x = x; A.y = y;
    S.ball.x = x + Math.sin(S.t * 20) * 3; S.ball.y = y + S.adir * 6;
    D.pose = 'stand';
    D.dir = k > 0.4 ? (x < D.x ? 'left' : 'right') : D.dir;
    if (u > 0.3 && u < 1.8) S.parts.add({ x: x + (S.rnd() - 0.5) * 14, y: y - S.rnd() * 20, vx: 0, vy: -10, life: 0.7, kind: 'petal', col: '#fff0a0', size: 1, add: true });
    if (u > 1.7 && !S.star) { S.star = 1; S.flash = 0.3; S.flashCol = '#fff0a0'; boom(S, x, y - 10, ['#ffffff', '#fff0a0', '#e8b830', '#a87a10'], 24, 100); }
    return;
  }
  if (layer === 'under' && u > 0.3) {
    // 光の帯（たどった道）
    const k = seg(u, 0.3, 1.7);
    P.glow(() => {
      for (let i = 0; i < 60; i++) {
        const k0 = (i / 60) * k, k1 = ((i + 1) / 60) * k;
        if (k - k0 > 0.6) continue;
        const [x0, y0] = path(k0), [x1, y1] = path(k1);
        const fade = 1 - (k - k0) / 0.6;
        P.band(x0, y0 - 4, x1, y1 - 4, 3 * fade, 3 * fade, '#806010');
        P.band(x0, y0 - 4, x1, y1 - 4, 1.2 * fade, 1.2 * fade, '#fff0a0');
      }
    });
  }
  if (layer === 'over' && u > 0) aura(P, A.x, A.y, S.t, ['#806010', '#fff0a0'], 0.8);
}

// 極: 背後に「極」の字、黒と赤の衝撃波
function fxKiwami(S, u, layer, P) {
  const sh = S.shooter, L = 1.05, I = 1.65;
  if (layer === 'update') {
    shootFlow(S, u, L, I);
    S.dark = 0.55 * seg(u, 0, 0.3) * (1 - seg(u, I, I + 0.4));
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 14; S.flash = 0.5; S.flashCol = '#ff2a1a'; }
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.5; S.flashCol = '#ffffff'; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#ff8a6a', '#c81a1a', '#2a0a0a'], 50, 180); }
    if (u > 0 && u < L) S.parts.add({ x: sh.x + (S.rnd() - 0.5) * 24, y: sh.y, vx: 0, vy: -50 - S.rnd() * 40, life: 0.7, ramp: ['#ff8a6a', '#c81a1a', '#1a0606'], size: (k) => 3 - k * 2 });
    return;
  }
  if (layer === 'under' && u > 0.05 && u < L + 0.3) {
    // 大きな「極」の字（背中に浮かぶ）
    const k = ease.back(seg(u, 0.05, 0.4)) * (1 - seg(u, L, L + 0.3));
    const tx = textSprite('極', 16, '#c81a1a', '#1a0606');
    const sc = 5 * k;
    if (sc > 0.2) {
      P.c.save(); P.c.imageSmoothingEnabled = false;
      P.c.globalAlpha = 0.9;
      P.c.drawImage(tx, Math.round(sh.x - (tx.width * sc) / 2), Math.round(sh.y - 30 - (tx.height * sc) / 2 - 10), tx.width * sc, tx.height * sc);
      P.c.restore();
    }
  }
  if (layer === 'over') {
    if (u > 0 && u < L) aura(P, sh.x, sh.y, S.t, ['#600808', '#ff3a2a'], 1.2);
    if (u > L) for (let i = 0; i < 3; i++) shock(P, S.from[0], S.from[1], seg(u, L + i * 0.08, L + 0.5 + i * 0.08), 80 + i * 20, i % 2 ? '#1a0606' : '#ff3a2a', 0.45);
    if (u > L && u < I + 0.05) {
      // 赤い稲妻をまとう球
      bolt(P, S.ball.x, S.ball.y + 4, S.ball.x + (Math.random() - 0.5) * 10, S.ball.y + 60, Math.floor(S.t * 20), ['#600808', '#ff3a2a', '#ffd0c0'], 1, 2);
      P.circ(S.ball.x, S.ball.y, 7, '#1a0606'); P.circ(S.ball.x, S.ball.y, 5, '#c81a1a');
    }
  }
}

// 居合連斬: 斬撃の線が走り、斬られた空間がずれる
function fxIai(S, u, layer, P) {
  const sh = S.shooter, L = 1.25, I = 1.75;
  const cuts = [[-70, -40, 90, 10], [-80, 20, 80, -50], [-60, -70, 70, -10], [-90, -20, 90, -30]];
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    S.dark = 0.6 * seg(u, 0, 0.25) * (1 - seg(u, L, L + 0.3));
    if (u > 0.55 && u < 0.6 && !S.cut) { S.cut = 1; S.flash = 0.6; S.flashCol = '#ffffff'; S.shake = 6; }
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 10; }
    if (u > L && u < I) for (let i = 0; i < 2; i++) S.parts.add({ x: S.ball.x, y: S.ball.y, vx: (S.rnd() - 0.5) * 200, vy: 80, drag: 3, life: 0.4, kind: 'streak', len: 10, col: '#e8f0ff', add: true });
    return;
  }
  if (layer === 'over') {
    // 居合の構え（光る鞘の線）
    if (u > 0 && u < 0.55) P.glow(() => P.line(sh.x - 10, sh.y - 6, sh.x + 12, sh.y - 14, '#8aa8ff', 1));
    // 一瞬で走る斬撃（順に伸びて、しばらく残る）
    cuts.forEach(([x0, y0, x1, y1], i) => {
      const k = seg(u, 0.55 + i * 0.05, 0.62 + i * 0.05);
      const fade = 1 - seg(u, 1.1, L + 0.2);
      if (k <= 0 || fade <= 0) return;
      const cx = sh.x, cy = sh.y - 40;
      const ex = lerp(x0, x1, ease.out(k)), ey = lerp(y0, y1, ease.out(k));
      P.alpha(fade, () => {
        P.glow(() => P.line(cx + x0, cy + y0, cx + ex, cy + ey, '#3a5aa0', 4));
        P.line(cx + x0, cy + y0, cx + ex, cy + ey, '#ffffff', 1);
        P.line(cx + x0, cy + y0 + 1, cx + ex, cy + ey + 1, '#c81a3a', 1);
      });
    });
    if (u > L && u < I + 0.05) {
      // 斬撃をまとって飛ぶ
      for (let i = 0; i < 3; i++) { const a = S.t * 20 + i * 2.1; P.line(S.ball.x + Math.cos(a) * 10, S.ball.y + Math.sin(a) * 10, S.ball.x - Math.cos(a) * 10, S.ball.y - Math.sin(a) * 10, '#e8f0ff', 1); }
    }
  }
  if (layer === 'screen' && u > 0.6 && u < 1.15) {
    // 斬られた空間がずれる（下の画面を斜めに切ってずらす）
    const c = P.c;
    const k = Math.sin(seg(u, 0.6, 1.15) * Math.PI) * 4;
    const img = c.getImageData(0, BY, FRAME.W, FRAME.BOT);
    c.putImageData(img, Math.round(k), BY - Math.round(k / 2), 0, 0, FRAME.W, FRAME.BOT / 2 - 20);
    c.putImageData(img, -Math.round(k), BY + Math.round(k / 2), 0, FRAME.BOT / 2 + 20, FRAME.W, FRAME.BOT / 2 - 20);
  }
}

// 神の足裏: 光輪 → 天から光の足裏（上の画面から降りてくる）
function fxAshiura(S, u, layer, P) {
  const K = S.keeper, L = 0.2, I = 1.5;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { stop: true, ease: (k) => k });
    if (u > 0.4 && u < 2.6) { S.span = 1; S.cam = lerp(S.cam, 0, 0.2); }
    K.pose = u > 0.3 ? 'catch' : 'stand';
    // 撃ってくるのは炎帝（火の粉）
    if (u > L && u < I) S.parts.add({ x: S.ball.x, y: S.ball.y + 6, vx: (S.rnd() - 0.5) * 20, vy: 40, life: 0.4, ramp: FIRE.slice(1), size: 2, add: true });
    const stomp = 1.45;
    if (u > stomp && !S.hit) { S.hit = 1; S.shake = 16; S.flash = 0.8; S.flashCol = '#fffbe8'; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#fff4c0', '#e8c050', '#806020'], 50, 200); }
    if (u > I) { S.ball.x = 120 + Math.sin(S.t * 30) * Math.max(0, 1 - (u - I) * 3) * 2; S.ball.y = S.to[1] + 30 + 40 * ease.out(seg(u, I, I + 0.6)) * (1 - seg(u, I + 0.6, I + 1)); }
    return;
  }
  if (layer === 'under' && u > 0.2) {
    // 光輪（キーパーの背後）
    const k = ease.out(seg(u, 0.2, 0.6));
    P.glow(() => {
      P.ring(K.x, K.y - 20, 30 * k, 2, '#806020', 30 * k * 0.9);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28 + S.t * 0.5; P.line(K.x + Math.cos(a) * 34 * k, K.y - 20 + Math.sin(a) * 32 * k, K.x + Math.cos(a) * 48 * k, K.y - 20 + Math.sin(a) * 46 * k, '#a07820', 1); }
    });
  }
  if (layer === 'over' && u > 0.5) {
    // 巨大な光の足裏（上から降りてきて踏む）
    const d = ease.in(seg(u, 0.6, 1.45));
    const fy = lerp(-260, S.to[1] + 6, d) - 10 * (u > 1.45 ? Math.sin(seg(u, 1.45, 1.8) * Math.PI) : 0);
    const fade = 1 - seg(u, 2.3, 2.8);
    if (fade > 0) P.alpha(fade, () => sole(P, 120, fy, S.t));
    if (u > 1.45) shock(P, 120, S.to[1] + 20, seg(u, 1.45, 2), 120, '#fff4c0', 0.35);
  }
}
function sole(P, x, y, time) {
  // 足裏（上から見た形）: かかとが上、指が下
  const pal = ['#806020', '#e8c050', '#fff4c0', '#ffffff'];
  P.glow(() => P.ellipse(x, y - 60, 52, 90, '#403010'));
  P.ellipse(x, y - 70, 40, 74, pal[0]);
  P.ellipse(x, y - 70, 37, 71, pal[1]);
  P.ellipse(x - 2, y - 80, 26, 50, pal[2]);
  // 土踏まずのくぼみ
  P.ellipse(x + 18, y - 60, 10, 22, pal[1]);
  // 指
  const toes = [[-24, 4, 7], [-10, 9, 8], [4, 11, 9], [19, 8, 9], [32, 0, 10]];
  for (const [dx, dy, r] of toes) { P.circ(x + dx, y + dy, r + 1, pal[0]); P.circ(x + dx, y + dy, r, pal[1]); P.circ(x + dx - 2, y + dy - 2, r * 0.5, pal[3]); }
  // 光の筋
  for (let i = 0; i < 5; i++) P.glow(() => P.line(x - 30 + i * 15, y - 150, x - 26 + i * 13, y - 120, '#a08030', 1));
}

// 八十八ヶ砲: 88の光弾が輪になって集まり、一点に収束して撃ち出される
function fxHachiju(S, u, layer, P) {
  const sh = S.shooter, L = 1.25, I = 1.85;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 12; S.flash = 0.7; S.flashCol = '#f0e8ff'; }
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.5; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#d8c8ff', '#7a5ad8', '#2a1a5a'], 60, 200); }
    return;
  }
  if (layer === 'over') {
    const bx = S.from[0], by = S.from[1];
    if (u > 0 && u < L) {
      // 88個の光弾が、3重の輪で回りながら縮む
      const k = seg(u, 0, L);
      for (let i = 0; i < 88; i++) {
        const ring = i % 3, a = (i / 88) * Math.PI * 2 * 3 + S.t * (2 + ring) * (ring % 2 ? -1 : 1);
        const appear = seg(u, (i / 88) * 0.5, (i / 88) * 0.5 + 0.1);
        if (appear <= 0) continue;
        const r = lerp(70 + ring * 14, 6, ease.in(k));
        const x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r * 0.5 - 10;
        P.glow(() => { P.rect(x - 1, y - 1, 3, 3, '#4a2a9a'); P.rect(x, y, 1, 1, '#ffffff'); });
      }
      if (k > 0.7) P.glow(() => P.circ(bx, by - 6, 6 * seg(u, L * 0.7, L), '#7a5ad8'));
    }
    if (u > L && u < I + 0.05) {
      // 光の砲撃: 太い光の帯と、追いかける光弾
      P.glow(() => { P.band(S.from[0], S.from[1], S.ball.x, S.ball.y, 2, 8, '#3a2a8a'); P.band(S.from[0], S.from[1], S.ball.x, S.ball.y, 1, 4, '#b8a8ff'); });
      for (let i = 0; i < 12; i++) { const k = (i / 12); P.glow(() => P.rect(lerp(S.from[0], S.ball.x, k) + Math.sin(S.t * 30 + i) * 6, lerp(S.from[1], S.ball.y, k), 2, 2, '#ffffff')); }
      P.glow(() => P.circ(S.ball.x, S.ball.y, 7, '#5a3ab0'));
      P.circ(S.ball.x, S.ball.y, 4, '#ffffff');
    }
  }
}

// 鞭多那: 3人が三角形に跳び、光の鞭でボールを打ちこむ（2画面にまたがる）
function fxBentana(S, u, layer, P) {
  const sh = S.shooter, [m1, m2] = S.mates, L = 1.75, I = 2.35;
  const bx = S.from[0], by = S.from[1] - 70; // 3人の位置の基準
  const cy = by - 33; // 三角形のまん中（ボールの打点）
  const tri = [[120, by - 70], [70, by + 10], [170, by + 10]];
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    if (u > 0.2 && u < L + 0.2) { S.span = 1; S.cam = lerp(S.cam, clamp(by - 60, 0, PH - FRAME.BOT), 0.1); }
    // 3人が跳ぶ
    const j = ease.out(seg(u, 0.1, 0.6)) * (1 - seg(u, L, L + 0.4));
    [sh, m1, m2].forEach((p, i) => { p.lift = 0; p.x = lerp(p.x0 ?? (p.x0 = p.x), tri[i][0], j); p.y = lerp(p.y0 ?? (p.y0 = p.y), tri[i][1] + 40, j); p.lift = 40 * j; p.pose = j > 0.5 ? 'kick' : 'stand'; });
    if (u > 0.3 && u < L) { S.ball.x = bx; S.ball.y = lerp(S.from[1], cy, ease.out(seg(u, 0.3, 0.7))) + Math.sin(S.t * 30) * (u > 0.9 ? 2 : 0); }
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 14; S.flash = 0.7; S.flashCol = '#ffe8ff'; S.from = [bx, cy]; }
    if (u > 0.9 && u < L && Math.floor(S.t * 10) % 2 === 0) { S.shake = 4; }
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.6; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#ffc8ff', '#b03ad8', '#3a0a4a'], 60, 200); }
    return;
  }
  if (layer === 'over') {
    const [A, B, C] = [sh, m1, m2].map((p) => [p.x, p.y - p.lift - 16]);
    const k = seg(u, 0.55, 0.8);
    if (k > 0 && u < L) {
      // 三角の光の線
      P.glow(() => { P.line(A[0], A[1], B[0], B[1], '#6a1a8a', 3); P.line(B[0], B[1], C[0], C[1], '#6a1a8a', 3); P.line(C[0], C[1], A[0], A[1], '#6a1a8a', 3); });
      P.line(A[0], A[1], B[0], B[1], '#ffd0ff'); P.line(B[0], B[1], C[0], C[1], '#ffd0ff'); P.line(C[0], C[1], A[0], A[1], '#ffd0ff');
      // しなる光の鞭（3人の足からボールへ、順に打つ）
      for (let i = 0; i < 3; i++) {
        const src = [A, B, C][i];
        const ph = (S.t * 3 + i / 3) % 1;
        if (u < 0.85) continue;
        const pts = [];
        for (let s = 0; s <= 16; s++) {
          const v = s / 16;
          const x = lerp(src[0], S.ball.x, v), y = lerp(src[1], S.ball.y, v);
          const wv = Math.sin(v * Math.PI) * Math.sin(ph * Math.PI * 2 + v * 4) * 18;
          const dx = S.ball.x - src[0], dy = S.ball.y - src[1], L2 = Math.hypot(dx, dy) || 1;
          pts.push([x - (dy / L2) * wv, y + (dx / L2) * wv]);
        }
        P.glow(() => { for (let s = 0; s < 16; s++) P.line(pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1], '#8a2ab0', 3); });
        for (let s = 0; s < 16; s++) P.line(pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1], '#ffe8ff', 1);
        if (ph < 0.15) shock(P, S.ball.x, S.ball.y, ph / 0.15, 20, '#ffffff', 1);
      }
      P.glow(() => P.circ(S.ball.x, S.ball.y, 6 + Math.sin(S.t * 20) * 2, '#6a1a8a'));
    }
    if (u > L && u < I + 0.05) {
      // 打ち出された球と、ひるがえる鞭の尾
      for (let i = 0; i < 3; i++) {
        const pts = [];
        for (let s = 0; s <= 12; s++) { const v = s / 12; pts.push([S.ball.x + Math.sin(v * 6 + S.t * 20 + i * 2) * 10 * v, S.ball.y - v * 90]); }
        for (let s = 0; s < 12; s++) P.line(pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1], i ? '#d880ff' : '#ffe8ff', 1);
      }
      P.glow(() => P.circ(S.ball.x, S.ball.y, 8, '#8a2ab0'));
      P.circ(S.ball.x, S.ball.y, 4, '#ffffff');
    }
  }
}

// 仏恥義理: 爆音と赤いテールランプの光の尾
function fxButchigiri(S, u, layer, P) {
  const sh = S.shooter, L = 0.9, I = 1.55;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { curve: 30 });
    if (u > 0 && u < L) { S.shake = Math.max(S.shake, 3); S.parts.add({ x: sh.x + (S.rnd() - 0.5) * 8, y: sh.y - 2, vx: (S.rnd() - 0.5) * 40, vy: -S.rnd() * 20, life: 0.8, ramp: ['#8a8a92', '#4a4a52', '#2a2a30'], size: (k) => 2 + k * 4 }); }
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 12; S.flash = 0.4; S.flashCol = '#ff3a5a'; }
    if (u > L && u < I) S.parts.add({ x: S.ball.x, y: S.ball.y, vx: (S.rnd() - 0.5) * 30, vy: -20, life: 0.8, ramp: ['#9a9aa2', '#5a5a62'], size: (k) => 2 + k * 3, layer: 'under' });
    if (u > I && !S.boom) { S.boom = 1; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#ffd0d8', '#e81a3a', '#3a0a10'], 40, 160); }
    return;
  }
  if (layer === 'over') {
    if (u > 0 && u < L) {
      // エンジンのような赤い点滅（足元）
      if (Math.floor(S.t * 12) % 2) P.glow(() => { P.rect(sh.x - 8, sh.y + 1, 4, 2, '#ff1a3a'); P.rect(sh.x + 5, sh.y + 1, 4, 2, '#ff1a3a'); });
    }
    if (u > L && u < I + 0.2) {
      // 2本の赤い光の尾（たどった道）
      const k = seg(u, L, I);
      const pts = [];
      for (let i = 0; i <= 20; i++) { const v = (i / 20) * k; const kk = ease.in(v); pts.push([lerp(S.from[0], S.to[0], kk) + Math.sin(kk * Math.PI) * 30, lerp(S.from[1], S.to[1], kk)]); }
      const fade = 1 - seg(u, I, I + 0.2);
      for (const off of [-3, 3]) {
        P.alpha(fade, () => {
          P.glow(() => { for (let i = 0; i < 20; i++) P.line(pts[i][0] + off, pts[i][1], pts[i + 1][0] + off, pts[i + 1][1], '#8a0a1a', 3); });
          for (let i = 0; i < 20; i++) P.line(pts[i][0] + off, pts[i][1], pts[i + 1][0] + off, pts[i + 1][1], i > 14 ? '#ffd0d8' : '#ff2a4a', 1);
        });
      }
    }
  }
}

// 愛羅武勇: 刺繍のような文字とハートのオーラで押し通る
function fxAirabuyu(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 60; return; }
    const k = seg(u, 0.4, 1.6);
    A.y = lerp(D.y - S.adir * 60, D.y + S.adir * 70, ease.inOut(k));
    S.ball.x = A.x + 1; S.ball.y = A.y + S.adir * 6;
    if (Math.abs(A.y - D.y) < 14 && !S.hit) { S.hit = 1; S.shake = 10; S.flash = 0.3; S.flashCol = '#ff8ac8'; }
    if (S.hit) { const q = seg(u, 0.9, 1.4); D.x = 120 + 36 * ease.out(q); D.rot = q > 0 && q < 1 ? q * 4 : undefined; D.lift = Math.sin(q * Math.PI) * 14; }
    if (u > 0 && u < 1.8 && S.rnd() < 0.5) S.parts.add({ x: A.x + (S.rnd() - 0.5) * 30, y: A.y - 10 - S.rnd() * 10, vx: (S.rnd() - 0.5) * 20, vy: -40, life: 0.9, kind: 'heart', col: S.rnd() < 0.5 ? '#ff5aa8' : '#ffb0d8', size: 2 });
    return;
  }
  if (layer === 'under' && u > 0) {
    // 背中に縦書きの刺繍文字（金の糸）
    const k = ease.out(seg(u, 0, 0.35)) * (1 - seg(u, 1.8, 2.2));
    if (k <= 0) return;
    const word = ['愛', '羅', '武', '勇'];
    word.forEach((ch, i) => {
      const tx = textSprite(ch, 16, '#ffd84a', '#5a0a2a');
      P.c.save(); P.c.globalAlpha = k;
      P.c.drawImage(tx, Math.round(A.x - 30 - 8), Math.round(A.y - 70 + i * 17));
      P.c.drawImage(tx, Math.round(A.x + 22), Math.round(A.y - 70 + i * 17));
      P.c.restore();
    });
  }
  if (layer === 'over' && u > 0) aura(P, A.x, A.y, S.t, ['#801048', '#ff8ac8'], 1);
}

// 島ノ掟: 大波が立ち上がって相手を押し流す
function fxOkite(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    if (u < 0.5) A.y = lerp(A.y, D.y - S.adir * 50, 0.06);
    const wash = seg(u, 0.9, 1.6);
    if (wash > 0) { A.y = D.y - S.adir * (50 + 80 * ease.out(wash)); A.rot = wash < 1 ? wash * 5 : undefined; A.lift = Math.sin(wash * Math.PI) * 10; S.ball.x = lerp(S.ball.x, D.x, wash); S.ball.y = lerp(A.y, D.y + 6 * -S.adir, ease.out(wash)); }
    if (u > 0.85 && u < 0.9 && !S.hit) { S.hit = 1; S.shake = 10; }
    if (u > 0.85 && u < 1.6) for (let i = 0; i < 4; i++) S.parts.add({ x: D.x + (S.rnd() - 0.5) * 120, y: D.y - S.adir * (20 + S.rnd() * 30), vx: (S.rnd() - 0.5) * 60, vy: -40 - S.rnd() * 60, g: 200, life: 0.7, ramp: ['#ffffff', '#a8d8ff', '#3a8ad8'], size: (k) => 2.5 - k * 1.5 });
    return;
  }
  if (layer === 'over' && u > 0.2) {
    // 波（相手側へせり出す。手前ほど濃い青、白い波頭）
    const rise = ease.out(seg(u, 0.2, 0.9)), go = ease.in(seg(u, 0.85, 1.5)), fade = 1 - seg(u, 1.6, 2.1);
    if (fade <= 0) return;
    const baseY = D.y - S.adir * (4 + go * 90);
    const H = 120 * rise * (1 - go * 0.5);
    P.alpha(fade, () => {
      // 奥から手前へ: 濃い水の壁 → 明るい面 → 巻きこむ波頭と白い泡
      const cols = ['#0e3a78', '#1a5aa8', '#2a8ad8', '#6ac0f0'];
      for (let li = 0; li < 4; li++) {
        const pts = [];
        for (let x = -6; x <= PW + 6; x += 4) {
          const wv = 0.8 + 0.2 * Math.sin(x * 0.045 + S.t * 3 + li * 0.7);
          const crest = H * wv * (1 - li * 0.17);
          pts.push([x, baseY - crest + li * 6]);
        }
        P.poly([[-6, baseY + 12], ...pts, [PW + 6, baseY + 12]], cols[li]);
        // 縦の水のすじ
        if (li === 2) for (let i = 0; i < pts.length; i += 3) P.rect(pts[i][0], pts[i][1] + 8, 1, H * 0.4, '#4aa0e8');
        if (li === 3) {
          // 巻きこむ波頭（白い泡が前へ垂れる）
          for (let i = 0; i < pts.length - 1; i++) {
            const [x, y] = pts[i];
            P.rect(x, y - 2, 4, 3, '#f0faff');
            if ((i + Math.floor(S.t * 8)) % 4 === 0) P.rect(x + 1, y + 1, 2, 4 + (i % 3) * 2, '#d0ecff');
          }
        }
      }
      P.ditherRect(0, baseY - 4, PW, 14, 0.5, '#e8f6ff');
    });
  }
}

// 島ノ祟: 青白い鬼火で相手の足をすくませ、のんびり抜ける
function fxTatari(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 50; return; }
    const k = seg(u, 0.9, 2.2);
    A.y = lerp(D.y - S.adir * 50, D.y + S.adir * 60, k); A.x = 120 + Math.sin(k * Math.PI) * 26;
    A.f = Math.floor(S.t * 4); // ゆっくり歩く
    S.ball.x = A.x + 1; S.ball.y = A.y + S.adir * 6;
    D.x = 120 + (u > 0.5 ? Math.sin(S.t * 60) * 0.8 : 0); // ふるえる
    S.tint = ['#0a1a3a', 0.35 * seg(u, 0, 0.4) * (1 - seg(u, 2, 2.4))];
    return;
  }
  if (layer === 'over' && u > 0) {
    // 鬼火（ゆらめく青白い炎）が相手のまわりを回る
    const k = ease.out(seg(u, 0, 0.6)) * (1 - seg(u, 2.1, 2.5));
    if (k <= 0) return;
    const pal = ['#ffffff', '#d0f4ff', '#7ac8f0', '#3a7ab0', '#1a3a6a', '#0a1a3a'];
    for (let i = 0; i < 5; i++) {
      const a = S.t * 2 + (i / 5) * 6.28;
      const x = D.x + Math.cos(a) * 26 * k, y = D.y - 14 + Math.sin(a) * 10 * k;
      P.glow(() => P.ditherCirc(x, y, 7, 0.5, '#1a4a7a'));
      flame(P, x, y + 4, 7, 14, S.t, i * 3, pal);
    }
    if (u > 0.5) { // 足がすくむ線
      for (let i = 0; i < 3; i++) P.line(D.x - 12 + i * 2, D.y - 30 - i * 3, D.x - 8 + i * 2, D.y - 26 - i * 3, '#a8d8ff');
    }
  }
}

// 我王砲: 王冠の光と、巨大な砲身の幻
function fxGaou(S, u, layer, P) {
  const sh = S.shooter, L = 1.2, I = 1.8;
  const dir = S.home ? -1 : 1;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 16; S.flash = 0.7; S.flashCol = '#fff4c8'; for (let i = 0; i < 30; i++) { const a = (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + (S.rnd() - 0.5) * 1.4; S.parts.add({ x: S.from[0], y: S.from[1] + dir * 50, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, drag: 4, life: 0.6, ramp: ['#ffffff', '#ffe080', '#c87a1a', '#3a2a1a'], size: (k) => 4 - k * 3, add: true }); } }
    if (u > I && !S.boom) { S.boom = 1; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#fff4c8', '#c89a2a', '#3a2a08'], 50, 180); }
    return;
  }
  if (layer === 'over') {
    if (u > 0 && u < L + 0.4) {
      // 頭上の王冠
      const k = ease.back(seg(u, 0, 0.3)) * (1 - seg(u, L, L + 0.4));
      const cx = sh.x, cy = sh.y - 44 - Math.sin(S.t * 4) * 2;
      if (k > 0) {
        const w = 14 * k;
        P.glow(() => P.ditherCirc(cx, cy, 16 * k, 0.5, '#604010'));
        P.poly([[cx - w, cy + 5 * k], [cx - w, cy - 4 * k], [cx - w * 0.5, cy + 1 * k], [cx, cy - 8 * k], [cx + w * 0.5, cy + 1 * k], [cx + w, cy - 4 * k], [cx + w, cy + 5 * k]], '#e8b830');
        P.rect(cx - w, cy + 3 * k, w * 2, 2 * k, '#fff4a0');
        P.rect(cx - 1, cy - 2 * k, 3, 3, '#e83a3a');
      }
      // 砲身の幻（ボールのうしろから前へ伸びる）
      const g = ease.out(seg(u, 0.35, 0.9)) * (1 - seg(u, L + 0.1, L + 0.4));
      if (g > 0) {
        const bx = S.from[0], by = S.from[1];
        const len = 90 * g;
        P.alpha(0.9, () => {
          P.rect(bx - 15, by - (dir < 0 ? len : 0), 30, len, '#2a2a30');
          P.rect(bx - 13, by - (dir < 0 ? len : 0), 26, len, '#6a6a74');
          P.rect(bx - 9, by - (dir < 0 ? len : 0), 6, len, '#a8a8b4');
          P.rect(bx + 6, by - (dir < 0 ? len : 0), 3, len, '#4a4a52');
          for (let j = 0; j < len; j += 22) P.rect(bx - 16, by + (dir < 0 ? -j - 6 : j), 32, 5, '#c89a2a');
          const my = by + dir * len;
          P.ellipse(bx, my, 17, 6, '#c89a2a'); P.ellipse(bx, my, 12, 4, '#1a1a20');
        });
      }
    }
    if (u > L && u < I + 0.05) { P.glow(() => P.circ(S.ball.x, S.ball.y, 7, '#806010')); P.circ(S.ball.x, S.ball.y, 4, '#fff4c8'); }
  }
}

// 筋骨隆々: 筋肉が膨れて湯気、体当たりの衝撃波
function fxKinkotsu(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    if (u < 0.8) A.y = lerp(A.y, D.y - S.adir * 40, 0.05);
    const ch = seg(u, 0.8, 1.05);
    if (ch > 0) D.y = lerp(D.y, A.y + S.adir * 10, 0.3);
    if (ch >= 1 && !S.hit) { S.hit = 1; S.shake = 18; S.flash = 0.4; S.flashCol = '#ffe0c8'; }
    if (S.hit) { const q = seg(u, 1.05, 1.7); A.y = D.y - S.adir * (10 + 90 * ease.out(q)); A.lift = Math.sin(q * Math.PI) * 30; A.rot = q < 1 ? q * 8 : undefined; S.ball.x = D.x + 2; S.ball.y = D.y + 6 * -S.adir; }
    D.hide = u > 0.1 && u < 2.6;
    if (u > 0.1 && u < 1.8 && S.rnd() < 0.7) S.parts.add({ x: D.x + (S.rnd() - 0.5) * 30, y: D.y - 50, vx: (S.rnd() - 0.5) * 20, vy: -30, life: 1, ramp: ['#ffffff', '#e8e0d8', '#a8a0a0'], size: (k) => 2 + k * 4, layer: 'over' });
    return;
  }
  if (layer === 'over' && u > 0.1) {
    // 膨れ上がる体: 同じドットを拡大して重ね、まわりに赤い気
    const k = ease.back(seg(u, 0.1, 0.6)) * (1 - seg(u, 2.2, 2.6));
    if (k > 0) {
      const sc = 1 + Math.round(k * 2) / 2;
      P.glow(() => P.ellipse(D.x, D.y - 16 * sc, 12 * sc, 16 * sc, '#5a1a08'));
      P.c.save(); P.c.imageSmoothingEnabled = false;
      P.c.translate(Math.round(D.x), Math.round(D.y)); P.c.scale(sc, sc);
      drawSprite(P.c, D.L, 0, 0, D.dir, 'cheer', 0, { shadow: false });
      P.c.restore();
      // 力こぶの線
      P.rect(D.x - 14 * sc, D.y - 22 * sc, 3, 1, '#ffffff'); P.rect(D.x + 12 * sc, D.y - 22 * sc, 3, 1, '#ffffff');
    }
  }
  if (layer === 'over' && u > 1) for (let i = 0; i < 2; i++) shock(P, D.x, D.y - S.adir * 8, seg(u, 1.02 + i * 0.1, 1.5 + i * 0.1), 90, i ? '#ff8a5a' : '#ffffff', 0.5);
}

// 天変地異: 雷雨 → 吹雪 → 日照り と天気が変わる
function fxTenpen(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  const phase = u < 0.2 ? -1 : u < 0.85 ? 0 : u < 1.5 ? 1 : u < 2.1 ? 2 : 3;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 60; return; }
    const k = seg(u, 0.3, 2.2);
    A.y = lerp(D.y - S.adir * 60, D.y + S.adir * 70, k); A.x = 120 + Math.sin(k * Math.PI * 3) * 30;
    S.ball.x = A.x + 1; S.ball.y = A.y + S.adir * 6;
    D.dir = phase === 0 ? 'up' : phase === 1 ? 'left' : 'right';
    S.tint = phase === 0 ? ['#101830', 0.5] : phase === 1 ? ['#c8d8f0', 0.25] : phase === 2 ? ['#ffb040', 0.25] : null;
    if (phase === 0 && Math.floor(S.t * 8) % 5 === 0 && !S['th' + Math.floor(S.t * 8)]) { S['th' + Math.floor(S.t * 8)] = 1; S.flash = 0.5; S.flashCol = '#e8f0ff'; S.shake = 6; }
    return;
  }
  if (layer === 'over') {
    const top = S.cam - 10, bot = S.cam + FRAME.BOT + 10;
    if (phase === 0) {
      for (let i = 0; i < 60; i++) { const x = (hash2(i, 1, 1) * 260 + S.t * 80) % 260 - 10, y = top + ((hash2(i, 2, 1) * 400 + S.t * 500) % 400); P.line(x, y, x - 3, y + 8, '#8aa8d8'); }
      if (Math.floor(S.t * 8) % 5 === 0) bolt(P, 40 + hash2(Math.floor(S.t * 8), 3, 1) * 160, top, D.x + 20, D.y - 30, Math.floor(S.t * 8), ['#4a6aff', '#c8d8ff', '#ffffff'], 1, 3);
    } else if (phase === 1) {
      for (let i = 0; i < 70; i++) { const x = (hash2(i, 1, 2) * 260 - S.t * 120 + 1000) % 260 - 10, y = top + ((hash2(i, 2, 2) * 400 + S.t * 90) % 400); P.rect(x, y, 2, 2, '#ffffff'); }
      P.ditherRect(D.x - 12, D.y - 30, 24, 30, 0.35, '#e8f4ff');
    } else if (phase === 2) {
      P.glow(() => { P.ditherCirc(200, top + 40, 40, 0.6, '#806010'); P.circ(200, top + 40, 14, '#a07010'); });
      for (let i = 0; i < 4; i++) P.alpha(0.5, () => P.arc(D.x, D.y - 30, 6 + i * 3, S.t * 3, S.t * 3 + 2, 1, '#ffe0a0'));
      // 汗
      P.rect(D.x + 7, D.y - 26, 2, 3, '#a8d8ff');
    }
  }
}

// 風雷神: 鎌鼬の風の刃と稲妻をまとう
function fxFuuraijin(S, u, layer, P) {
  const sh = S.shooter, L = 1.0, I = 1.5;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    // 神速の踏みこみ（残像）
    if (u > 0 && u < L) { const k = seg(u, 0.1, 0.6); sh.y = lerp(S.from[1] - 40 * (S.home ? -1 : 1), S.from[1] - 8 * (S.home ? -1 : 1), ease.out(k)); }
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 14; S.flash = 0.5; S.flashCol = '#d0f0ff'; }
    if (u > I && !S.boom) { S.boom = 1; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#c8f0ff', '#3ab0e8', '#0a2a4a'], 50, 200); }
    S.tint = ['#06142a', 0.3 * seg(u, 0, 0.3) * (1 - seg(u, I, I + 0.5))];
    return;
  }
  if (layer === 'under' && u > 0 && u < 0.7) {
    for (let i = 1; i < 5; i++) P.alpha(0.4 - i * 0.08, () => drawSprite(P.c, sh.L, sh.x, sh.y - (S.home ? -1 : 1) * i * 10, sh.dir, 'walk', i, { shadow: false }));
  }
  if (layer === 'over') {
    const cx = u < L ? S.from[0] : S.ball.x, cy = u < L ? S.from[1] : S.ball.y;
    if (u > 0.2 && u < I + 0.05) {
      // 風の刃（三日月形が回る）
      for (let i = 0; i < 4; i++) {
        const a = S.t * 9 + i * (Math.PI / 2);
        const r = 16 + Math.sin(S.t * 5 + i) * 3;
        P.glow(() => P.arc(cx, cy, r, a, a + 1.4, 2, '#1a6a9a', 0.7));
        P.arc(cx, cy, r, a + 0.2, a + 1.2, 1, '#e8faff', 0.7);
      }
      // 稲妻
      if (Math.floor(S.t * 14) % 2 === 0) for (let i = 0; i < 2; i++) { const a = hash2(Math.floor(S.t * 14), i, 2) * 6.28; bolt(P, cx, cy, cx + Math.cos(a) * 28, cy + Math.sin(a) * 22, Math.floor(S.t * 14) + i, ['#2a6aff', '#c8e8ff', '#ffffff'], 1, 1); }
    }
    if (u > L && u < I + 0.05) { P.glow(() => P.circ(S.ball.x, S.ball.y, 7, '#1a5a8a')); for (let i = 0; i < 6; i++) P.line(S.ball.x + (i - 3) * 4, S.ball.y - (S.home ? -1 : 1) * 10, S.ball.x + (i - 3) * 6, S.ball.y - (S.home ? -1 : 1) * 40, '#c8f0ff'); }
  }
}

// 白粉塵: 真っ白な粉が爆発的に舞い上がる
function fxHakufun(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    if (u < 0.6) A.y = lerp(A.y, D.y - S.adir * 30, 0.06);
    if (u > 0.55 && !S.puff) { S.puff = 1; S.shake = 8;
      for (let i = 0; i < 90; i++) { const a = S.rnd() * Math.PI * 2, v = 30 + S.rnd() * 140; S.parts.add({ x: D.x, y: D.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 30, drag: 2.5, life: 1.6 + S.rnd() * 0.6, kind: 'circ', ramp: ['#ffffff', '#f4f4f6', '#e0e0e8', '#c8c8d0'], size: (k) => 4 + k * 8 }); } }
    if (u > 1.2) { S.ball.x = lerp(S.ball.x, D.x + 2, 0.2); S.ball.y = lerp(S.ball.y, D.y - 6 * S.adir, 0.2); A.dir = 'left'; }
    S.tint = u > 0.6 ? ['#ffffff', 0.55 * (1 - seg(u, 1.2, 2.2))] : null;
    return;
  }
}

// 黒粉塵: 黒い粉塵の渦で相手を包み、動きを鈍らせる
function fxKokufun(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    const slow = seg(u, 0.4, 0.9);
    A.y = lerp(A.y, D.y - S.adir * 24, 0.05 * (1 - slow * 0.9));
    A.f = Math.floor(S.t * (8 - slow * 7));
    if (u > 0.4 && u < 1.6) for (let i = 0; i < 3; i++) { const a = S.t * 4 + S.rnd() * 6.28; S.parts.add({ x: A.x + Math.cos(a) * 26, y: A.y - 8 + Math.sin(a) * 10, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 20 - 10, drag: 1, life: 0.9, kind: 'circ', ramp: ['#3a3a44', '#1a1a20', '#0a0a0c'], size: (k) => 2 + k * 3 }); }
    if (u > 1.3) { S.ball.x = lerp(S.ball.x, D.x + 2, 0.15); S.ball.y = lerp(S.ball.y, D.y - 6 * S.adir, 0.15); }
    return;
  }
  if (layer === 'over' && u > 0.4 && u < 2) {
    const k = ease.out(seg(u, 0.4, 0.8)) * (1 - seg(u, 1.6, 2));
    for (let i = 0; i < 6; i++) P.alpha(0.8 * k, () => P.arc(A.x, A.y - 10 - i * 4, 14 + i * 2, S.t * 6 + i, S.t * 6 + i + 4, 2, i % 2 ? '#2a2a30' : '#4a4a54', 0.4));
  }
}

// 語意語彙巣: 嫌味の言葉が文字になって飛び、押し潰す
function fxGoigoisu(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  const words = ['ゴイゴイスー', 'スーを差し上げます', 'スー', 'スーススー'];
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) return;
    A.y = lerp(A.y, D.y - S.adir * 40, 0.04);
    if (u > 0.2 && u < 1.3 && Math.floor(u * 8) !== S.lastW) {
      S.lastW = Math.floor(u * 8);
      const w = words[S.lastW % words.length];
      S.parts.add({ x: D.x + (S.rnd() - 0.5) * 30, y: D.y - 30, vx: (A.x - D.x) * 2 + (S.rnd() - 0.5) * 60, vy: (A.y - 30 - D.y + 30) * 1.4, drag: 1, life: 0.9, kind: 'text', text: w, col: ['#ffe0f0', '#ffffff', '#ff8ac8'][S.lastW % 3] });
    }
    if (u > 1.3) { const q = seg(u, 1.3, 1.6); A.pose = 'stand'; A.rot = q > 0.5 ? Math.PI / 2 : undefined; S.ball.x = lerp(S.ball.x, D.x + 2, 0.15); S.ball.y = lerp(S.ball.y, D.y - 6 * S.adir, 0.15); if (!S.hit) { S.hit = 1; S.shake = 8; } }
    return;
  }
  if (layer === 'over' && u > 1.3 && u < 2.4) {
    // 言葉の山が上にのしかかる
    const k = ease.out(seg(u, 1.3, 1.6)) * (1 - seg(u, 2, 2.4));
    [0, 1, 2, 3, 0].map((k) => words[k]).forEach((w, i) => {
      const t = textSprite(w, 16, i % 2 ? '#ff8ac8' : '#ffffff', '#3a0a2a');
      P.c.save(); P.c.globalAlpha = k; P.c.drawImage(t, Math.round(A.x - t.width / 2 + (i % 2 ? 8 : -8)), Math.round(A.y - 18 - i * 12 * k)); P.c.restore();
    });
  }
}

// 宇馬出巣: 暴れ馬の幻とともに突っこむ
function fxUmadesu(S, u, layer, P) {
  const sh = S.shooter, L = 0.9, I = 1.7;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    if (u > L && u < I) { if (Math.floor(S.t * 12) % 2) S.shake = Math.max(S.shake, 4); S.parts.add({ x: S.ball.x + (S.rnd() - 0.5) * 30, y: S.ball.y - (S.home ? -1 : 1) * 20, vx: (S.rnd() - 0.5) * 60, vy: -20, life: 0.7, ramp: ['#d8b890', '#a8885a', '#6a5a40'], size: (k) => 2 + k * 3 }); }
    // 守っている選手が蹴散らされる
    for (const d of S.def) if (u > L && Math.abs(S.ball.y - d.y) < 20 && !d.hit) { d.hit = S.t; }
    for (const d of S.def) if (d.hit) { const q = Math.min(1, (S.t - d.hit) / 0.6); d.x += (d.x < 120 ? -1 : 1) * 2 * (1 - q); d.rot = q < 1 ? q * 5 : undefined; d.lift = Math.sin(q * Math.PI) * 16; }
    if (u > I && !S.boom) { S.boom = 1; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#ffe8d0', '#b0603a', '#3a1a0a'], 40, 160); }
    return;
  }
  if (layer === 'over' && u > 0.2 && u < I + 0.1) {
    // 馬の幻（横向きのシルエットが脚を動かして駆ける）
    const x = u < L ? sh.x - 30 : S.ball.x - 34, y = u < L ? sh.y - 10 : S.ball.y + 10;
    const k = ease.out(seg(u, 0.2, 0.6));
    P.alpha(0.85 * k, () => horse(P, x, y, S.t, S.home ? -1 : 1));
  }
}
function horse(P, x, y, t, dir) {
  // 正面から突進してくる馬の幻（下へ攻めるときは手前へ、上へ攻めるときは奥へ向かう後ろ姿）
  const cx = x + 34, cy = y;
  const pal = ['#1c0e08', '#5a2e14', '#8a4a22', '#b8703a', '#e8a868'];
  const bob = Math.round(Math.sin(t * 22) * 2);
  P.glow(() => P.ditherCirc(cx, cy - 10, 40, 0.45, '#501c08'));
  // 胸と肩
  P.ellipse(cx, cy + 4 + bob, 20, 16, pal[0]);
  P.ellipse(cx, cy + 4 + bob, 18, 14, pal[2]);
  P.ellipse(cx - 6, cy + bob, 8, 8, pal[3]);
  // 前脚（交互に蹴り上げる）
  for (const [lx, ph] of [[-9, 0], [9, Math.PI]]) {
    const lift = Math.max(0, Math.sin(t * 22 + ph)) * 10;
    P.rect(cx + lx - 3, cy + 12 + bob - lift, 6, 18, pal[1]);
    P.rect(cx + lx - 2, cy + 12 + bob - lift, 3, 18, pal[2]);
    P.rect(cx + lx - 4, cy + 29 + bob - lift, 8, 4, pal[0]);
  }
  // 首と頭（長い顔、白い流星）
  const hy = cy - 22 + bob;
  P.poly([[cx - 10, cy - 2 + bob], [cx - 8, hy - 6], [cx + 8, hy - 6], [cx + 10, cy - 2 + bob]], pal[1]);
  P.poly([[cx - 8, hy - 18], [cx + 8, hy - 18], [cx + 6, hy + 12], [cx - 6, hy + 12]], pal[0]);
  P.poly([[cx - 7, hy - 17], [cx + 7, hy - 17], [cx + 5, hy + 11], [cx - 5, hy + 11]], pal[2]);
  P.rect(cx - 1, hy - 14, 3, 18, '#f4e8d8');
  P.ellipse(cx, hy + 10, 6, 4, pal[3]);
  P.rect(cx - 4, hy + 10, 2, 2, pal[0]); P.rect(cx + 3, hy + 10, 2, 2, pal[0]);
  // 目（にらむ）と耳
  P.rect(cx - 7, hy - 8, 3, 2, '#ffffff'); P.rect(cx + 5, hy - 8, 3, 2, '#ffffff');
  P.rect(cx - 6, hy - 8, 2, 2, '#e01a1a'); P.rect(cx + 5, hy - 8, 2, 2, '#e01a1a');
  P.poly([[cx - 8, hy - 18], [cx - 11, hy - 28], [cx - 4, hy - 19]], pal[1]);
  P.poly([[cx + 8, hy - 18], [cx + 11, hy - 28], [cx + 4, hy - 19]], pal[1]);
  // たてがみ（左右になびく）
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    P.line(cx + side * 8, hy - 14 + i * 4, cx + side * (18 + Math.sin(t * 18 + i) * 4), hy - 18 + i * 5, pal[0], 2);
  }
  // 鼻息
  if (Math.floor(t * 6) % 2) { P.ditherCirc(cx - 8, hy + 16, 4, 0.5, '#f0f0f0'); P.ditherCirc(cx + 8, hy + 16, 4, 0.5, '#f0f0f0'); }
}

// 睡蓮花: 水面に睡蓮が咲き広がり、その間を滑るように抜ける
function fxSuiren(S, u, layer, P) {
  const A = S.attacker, D = S.defender;
  const path = (k) => [120 + Math.sin(k * Math.PI * 2) * 30, lerp(D.y - S.adir * 60, D.y + S.adir * 70, ease.inOut(k))];
  const pads = [[90, -40], [150, -20], [100, 10], [140, 40], [84, 60], [156, 70], [120, -60], [120, 30]];
  if (layer === 'update') {
    duelFlow(S, u);
    if (u < 0) { A.y = D.y - S.adir * 60; return; }
    const k = seg(u, 0.5, 2.0);
    const [x, y] = path(k);
    A.x = x; A.y = y; A.f = 0; A.pose = 'stand';
    S.ball.x = x + 1; S.ball.y = y + S.adir * 6;
    D.dir = x < 120 ? 'left' : 'right';
    if (u > 0.5 && S.rnd() < 0.4) S.parts.add({ x: x + (S.rnd() - 0.5) * 20, y: y - 10, vx: (S.rnd() - 0.5) * 30, vy: -20, g: 30, life: 1.2, kind: 'petal', col: S.rnd() < 0.5 ? '#ffd0e8' : '#ffffff', size: 1 });
    return;
  }
  if (layer === 'under' && u > 0) {
    // 水面（ゆれる輪）
    const k = ease.out(seg(u, 0, 0.5)) * (1 - seg(u, 2.1, 2.5));
    if (k <= 0) return;
    P.alpha(0.75 * k, () => {
      P.ellipse(120, D.y, 90 * k, 70 * k * 0.6, '#1a6a78');
      P.ellipse(120, D.y, 86 * k, 66 * k * 0.6, '#2a8a96');
      for (let i = 0; i < 4; i++) { const r = ((S.t * 30 + i * 22) % 88) * k; P.ring(120, D.y, r, 1, '#6ac8d0', r * 0.6); }
    });
    // 睡蓮（葉と花が順に咲く）
    pads.forEach(([px, py], i) => {
      const b = ease.back(seg(u, 0.15 + i * 0.08, 0.45 + i * 0.08)) * (1 - seg(u, 2.1, 2.5));
      if (b <= 0) return;
      const x = px, y = D.y + py * 0.7;
      P.ellipse(x, y + 2, 9 * b, 5 * b, '#1a5a2a');
      P.ellipse(x, y + 1, 8 * b, 4 * b, '#3a9a4a');
      P.rect(x, y, 6 * b, 1, '#1a5a2a');
      for (let j = 0; j < 6; j++) { const a = (j / 6) * 6.28; P.ellipse(x + Math.cos(a) * 3 * b, y - 2 + Math.sin(a) * 1.6 * b, 2.5 * b, 1.6 * b, '#ffb8d8'); }
      P.circ(x, y - 3, 1.5 * b, '#fff0a0');
    });
  }
}

// 轟: 雷鳴のような轟音、地面をえぐって突き抜ける
function fxTodoroki(S, u, layer, P) {
  const sh = S.shooter, L = 0.95, I = 1.4;
  if (layer === 'update') {
    shootFlow(S, u, L, I, { ease: (k) => k });
    if (u > 0.3 && u < L && Math.floor(S.t * 10) % 3 === 0) S.shake = Math.max(S.shake, 4);
    if (u > L && u < L + 0.05 && !S.kicked) { S.kicked = 1; S.shake = 20; S.flash = 0.8; S.flashCol = '#ffffff'; }
    if (u > L && u < I) for (let i = 0; i < 3; i++) S.parts.add({ x: S.ball.x + (S.rnd() - 0.5) * 20, y: S.ball.y, vx: (S.rnd() - 0.5) * 160, vy: (S.home ? 1 : -1) * (40 + S.rnd() * 60), g: 300, life: 0.8, kind: 'rock', size: 1 + S.rnd() * 2.5, rot: S.rnd() * 6, spin: 10, seed: i + Math.floor(S.t * 50), pal: ['#2a3a1a', '#4a7a3a', '#6a5a40', '#a8906c'] });
    if (u > I && !S.boom) { S.boom = 1; S.flash = 0.5; boom(S, S.ball.x, S.ball.y, ['#ffffff', '#d8d8f0', '#8a8ab8', '#2a2a40'], 50, 220); }
    return;
  }
  if (layer === 'under' && u > L) {
    // えぐれた溝（ボールの通り道）
    const y1 = Math.min(S.from[1], S.ball.y), y2 = Math.max(S.from[1], S.ball.y);
    P.rect(S.from[0] - 5, y1, 10, y2 - y1, '#3a2a1a');
    P.rect(S.from[0] - 4, y1, 8, y2 - y1, '#5a4030');
    P.rect(S.from[0] - 6, y1, 1, y2 - y1, '#2a5a2a'); P.rect(S.from[0] + 5, y1, 1, y2 - y1, '#2a5a2a');
  }
  if (layer === 'over') {
    if (u > 0.2 && u < L) { aura(P, sh.x, sh.y, S.t, ['#2a2a50', '#c8c8f0'], 1); }
    if (u > L) for (let i = 0; i < 4; i++) shock(P, S.from[0], S.from[1], seg(u, L + i * 0.06, L + 0.5 + i * 0.06), 120, i % 2 ? '#ffffff' : '#8a8ab8', 0.4);
    if (u > L && u < I + 0.05) { P.glow(() => P.circ(S.ball.x, S.ball.y, 8, '#3a3a6a')); P.circ(S.ball.x, S.ball.y, 4, '#ffffff'); }
  }
  if (layer === 'screen' && u > L && u < L + 0.5) {
    // 轟音の字（画面いっぱい）
    const k = seg(u, L, L + 0.5);
    const t = textSprite('轟', 16, '#ffffff', '#2a2a40');
    const sc = 6 + k * 4;
    P.c.save(); P.c.globalAlpha = 1 - k; P.c.imageSmoothingEnabled = false;
    P.c.drawImage(t, Math.round(120 - (t.width * sc) / 2), Math.round(BY + 180 - (t.height * sc) / 2), t.width * sc, t.height * sc);
    P.c.restore();
  }
}
