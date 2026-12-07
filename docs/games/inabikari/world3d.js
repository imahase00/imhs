// イナビカリ: 3Dのマップ（2Dのマップ定義から組み立てる。剛の部屋だけは専用に作る）
// 1マス = 1単位。x は右、z は手前（マップの下）、y は上。人物と木は立てた板（ビルボード）。

import { Px, hash2, textSprite } from './px.js';
import { T, OBJ, buildMap } from './maps.js';
import { sprite, SW, SH, FOOT } from './sprites.js';
import { Mesh, box3, plane3, decal3, decalSide3, prism3, perspective, lookAt, mat4mul, createGL } from './gl3d.js';

// --- 模様（キャンバス） ---------------------------------------------------------
const texCache = new Map();
function tx(key, w, h, fn) {
  let cv = texCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  fn(new Px(cv.getContext('2d')), w, h);
  texCache.set(key, cv);
  return cv;
}
const speck = (P, w, h, col, k, seed = 1) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (hash2(x, y, seed) < k) P.rect(x, y, 1, 1, col); };
const TEX = {
  tatami: () => tx('tatami', 16, 32, (P) => {
    P.rect(0, 0, 16, 32, '#c8c27a');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) if ((x + y * 3) % 4 === 0) P.rect(x, y, 1, 1, '#b4ac64');
    speck(P, 16, 32, '#d8d290', 0.06, 2);
    P.rect(0, 0, 16, 2, '#3e5a30'); P.rect(0, 2, 16, 1, '#5a7a44');
  }),
  plaster: () => tx('plaster', 32, 32, (P) => { P.rect(0, 0, 32, 32, '#e8dcbc'); speck(P, 32, 32, '#d8caa6', 0.12, 3); speck(P, 32, 32, '#f2e8cc', 0.05, 4); }),
  plasterSide: () => tx('plasterS', 32, 32, (P) => { P.rect(0, 0, 32, 32, '#dccfac'); speck(P, 32, 32, '#cbbd96', 0.12, 5); }),
  wood: () => tx('wood', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#a87444'); for (let y = 0; y < 16; y += 4) P.rect(0, y, 16, 1, '#8e5e34'); speck(P, 16, 16, '#c08a56', 0.08, 6); }),
  woodV: () => tx('woodV', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#9a6638'); for (let x = 0; x < 16; x += 4) P.rect(x, 0, 1, 16, '#7a4e2a'); speck(P, 16, 16, '#b07a48', 0.08, 7); }),
  woodDark: () => tx('woodD', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#6a4428'); for (let y = 0; y < 16; y += 4) P.rect(0, y, 16, 1, '#52341e'); speck(P, 16, 16, '#7e5232', 0.1, 8); }),
  pillar: () => tx('pillar', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#9a6a3e'); P.rect(0, 0, 4, 16, '#b8844e'); P.rect(13, 0, 3, 16, '#7a5030'); }),
  white: () => tx('white', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#eeeae2'); speck(P, 16, 16, '#dcd8ce', 0.1, 9); }),
  futon: () => tx('futon', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#3a6ad8'); P.rect(0, 0, 16, 1, '#6a9af0'); P.rect(0, 8, 16, 1, '#2a52b0'); P.rect(4, 3, 2, 2, '#e8e8f8'); P.rect(11, 11, 2, 2, '#e8e8f8'); }),
  pink: () => tx('pink', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#c85a84'); P.rect(0, 0, 16, 1, '#e07aa0'); speck(P, 16, 16, '#b04a72', 0.1, 10); }),
  metal: () => tx('metal', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#4a4a54'); P.rect(0, 0, 16, 1, '#6a6a74'); }),
  navy: () => tx('navy', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#2a3460'); P.rect(0, 0, 16, 1, '#3a4880'); }),
  roof: () => tx('roof', 32, 32, (P) => { P.rect(0, 0, 32, 32, '#8a8680'); speck(P, 32, 32, '#7a766e', 0.15, 11); speck(P, 32, 32, '#9a968e', 0.06, 12); }),
  wallOut: () => tx('wallOut', 32, 32, (P) => { P.rect(0, 0, 32, 32, '#d8d2c0'); for (let x = 0; x < 32; x += 8) P.rect(x, 0, 1, 32, '#ccc6b2'); speck(P, 32, 32, '#c4bea8', 0.06, 13); }),
  blueRoof: () => tx('blueRoof', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#4e6a8a'); for (let x = 0; x < 16; x += 4) P.rect(x, 0, 1, 16, '#3e5a7a'); }),
  stone: () => tx('stone', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#a49c8c'); speck(P, 16, 16, '#8a8274', 0.18, 14); speck(P, 16, 16, '#c4bcac', 0.08, 15); }),
  soil: () => tx('soil', 16, 16, (P) => {
    P.rect(0, 0, 16, 16, '#5a3e26');
    for (let i = 0; i < 10; i++) { const x = Math.floor(hash2(i, 1, 16) * 15), y = Math.floor(hash2(i, 2, 16) * 15); P.rect(x, y + 1, 1, 2, '#3e8a3a'); P.rect(x - 1, y, 3, 1, ['#f05a6a', '#f8d84a', '#ffffff', '#f08ac0'][i % 4]); P.rect(x, y - 1, 1, 3, ['#f05a6a', '#f8d84a', '#ffffff', '#f08ac0'][i % 4]); }
  }),
  bench: () => tx('bench', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#8a5434'); P.rect(0, 0, 16, 2, '#b07444'); P.rect(0, 7, 16, 1, '#6a3e22'); P.rect(0, 15, 16, 1, '#6a3e22'); }),
  post: () => tx('post', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#f4f4f0'); P.rect(12, 0, 4, 16, '#c8c8d0'); }),
  rust: () => tx('rust', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#c8a088'); speck(P, 16, 16, '#8a5a40', 0.2, 17); }),
  // 網（すき間は透明）
  net: () => tx('net', 16, 16, (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (x % 4 === 0 || y % 4 === 0) P.rect(x, y, 1, 1, '#f0f0f4'); }),
  mesh: () => tx('mesh', 16, 16, (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 4 === 0 || (x - y + 16) % 4 === 0) P.rect(x, y, 1, 1, '#b8c2c2'); }),
  ceil: () => tx('ceil', 32, 32, (P) => { P.rect(0, 0, 32, 32, '#2a1e16'); P.rect(0, 28, 32, 4, '#3a2a1e'); P.rect(0, 31, 32, 1, '#4e3826'); for (let x = 0; x < 32; x += 16) P.rect(x, 0, 2, 32, '#20160e'); }),
  shadow: () => tx('shadow', 16, 8, (P) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const d = ((x - 7.5) / 8) ** 2 + ((y - 3.5) / 4) ** 2; if (d < 1 && (x + y) % 2 === 0) P.rect(x, y, 1, 1, '#1c140c'); } }),
};
// 1枚を面いっぱいに貼る絵
function art(key, w, h, fn) { return tx(key, w, h, fn); }
function crop(src, x, y, w, h, key) {
  return tx(key, w, h, (P) => P.c.drawImage(src, x, y, w, h, 0, 0, w, h));
}
// 2Dの置き物を描いたキャンバス（足元が下端に来るように切り出す）
function objCanvas(type, o) {
  const O = OBJ[type];
  const ext = 48;
  const cv = document.createElement('canvas');
  const oo = { type, x: 0, y: 0, w: O.w, h: O.h, ...o };
  cv.width = oo.w * T + ext * 2; cv.height = oo.h * T + ext * 2;
  O.draw(new Px(cv.getContext('2d')), ext, ext, oo);
  return { cv, ext };
}
function trim(cv, key) {
  const c = cv.getContext('2d');
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return crop(cv, x0, y0, x1 - x0 + 1, y1 - y0 + 1, key);
}

// --- 板（ビルボード）: カメラの上方向に沿って立てる。足元が (x, z) ---
function billboard(mesh, cv, x, z, up, foot = cv.height, y = 0) {
  const w = cv.width / T, h = cv.height / T, below = (cv.height - foot) / T;
  const [ux, uy, uz] = up;
  const bx = x, by = y - below * uy, bz = z - below * uz;
  const p = (dx, k) => [bx + dx, by + uy * k, bz + uz * k];
  mesh.quad(cv, p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h), [[0, 1], [1, 1], [1, 0], [0, 0]], 1);
}

// --- 剛の部屋 ---------------------------------------------------------------------
function buildRoom(mesh) {
  const W = 12, D = 13, WH = 3.2;
  // 床（畳: 1枚 = 1×2マス）
  plane3(mesh, TEX.tatami(), 0, 0, W, D, 0, [W, D / 2]);
  // 壁（奥・左・右）と天井ぎわの長押、柱、巾木
  box3(mesh, { front: TEX.plaster(), top: TEX.woodDark() }, 0, -0.3, W, 0.3, WH, 0, { rep: 0.5 });
  box3(mesh, { right: TEX.plasterSide(), top: TEX.woodDark() }, -0.3, -0.3, 0.3, D + 0.3, WH, 0, { rep: 0.5, noLeft: true });
  box3(mesh, { left: TEX.plasterSide(), top: TEX.woodDark() }, W, -0.3, 0.3, D + 0.3, WH, 0, { rep: 0.5, noRight: true });
  const ceil = { front: TEX.ceil(), side: TEX.ceil(), top: TEX.ceil() };
  box3(mesh, ceil, 0, -0.3, W, 0.3, 4, WH, { rep: 0.5, ao: 1 });
  box3(mesh, { ...ceil, left: null }, -0.3, -0.3, 0.3, D + 0.3, 4, WH, { rep: 0.5, ao: 1, noLeft: true });
  box3(mesh, { ...ceil, right: null }, W, -0.3, 0.3, D + 0.3, 4, WH, { rep: 0.5, ao: 1, noRight: true });
  box3(mesh, TEX.woodV(), 0, 0, W, 0.12, 0.22, 0);                 // 奥の巾木
  box3(mesh, { front: TEX.woodDark(), top: TEX.woodDark(), side: TEX.woodDark() }, -0.3, D, W + 0.6, 0.6, 0.35, 0); // 手前の低い壁（切り口）
  box3(mesh, TEX.woodV(), 0, 0, 0.12, D, 0.22, 0);                 // 左の巾木
  box3(mesh, TEX.woodV(), W - 0.12, 0, 0.12, D, 0.22, 0);          // 右の巾木
  box3(mesh, TEX.wood(), 0, 0, W, 0.18, 0.25, WH - 0.7);           // 長押
  box3(mesh, TEX.wood(), 0, 0, 0.18, D, 0.25, WH - 0.7);
  box3(mesh, TEX.wood(), W - 0.18, 0, 0.18, D, 0.25, WH - 0.7);
  for (const px of [0, 4.6, 8.4, W - 0.36]) box3(mesh, TEX.pillar(), px, 0, 0.36, 0.2, WH, 0);
  for (const pz of [4.5, 9, D - 0.3]) { box3(mesh, TEX.pillar(), 0, pz, 0.2, 0.3, WH, 0); box3(mesh, TEX.pillar(), W - 0.2, pz, 0.2, 0.3, WH, 0); }
  // 奥の壁の飾り: 窓・ポスター・ペナント・カレンダー・ふすま
  const win = art('win', 48, 36, (P) => {
    P.rect(0, 0, 48, 36, '#6a4428'); P.rect(2, 2, 44, 32, '#9ad0f0'); P.rect(2, 24, 44, 10, '#7ab868'); P.rect(2, 20, 44, 4, '#c8e0f0');
    P.rect(6, 6, 10, 4, '#ffffff'); P.rect(20, 8, 6, 3, '#ffffff');
    P.rect(23, 2, 2, 32, '#c89a6a'); P.rect(2, 17, 44, 2, '#c89a6a');
  });
  decal3(mesh, win, 1.2, 1.1, 0.01, 3, 2.2);
  const curtain = art('curtain', 8, 32, (P) => { P.rect(0, 0, 8, 32, '#4a7ac8'); for (let x = 0; x < 8; x += 3) P.rect(x, 0, 1, 32, '#3a5aa8'); P.rect(0, 0, 8, 2, '#2a4a8a'); });
  decal3(mesh, curtain, 0.85, 0.9, 0.03, 0.55, 2.5); decal3(mesh, curtain, 4.0, 0.9, 0.03, 0.55, 2.5);
  const poster = art('poster', 16, 22, (P) => {
    P.rect(0, 0, 16, 22, '#f4f0e4'); P.rect(1, 1, 14, 12, '#2f7a3e'); P.circ(8, 7, 3, '#f8f8f4'); P.rect(7, 6, 2, 2, '#1c1822');
    P.rect(2, 15, 12, 2, '#d83a3a'); P.rect(2, 18, 9, 1, '#3a3a42');
  });
  decal3(mesh, poster, 5.2, 1.4, 0.01, 1.0, 1.4);
  const pennant = art('pennant', 32, 12, (P) => { P.poly([[0, 0], [32, 6], [0, 12]], '#d83a3a'); P.rect(0, 0, 2, 12, '#f4f0e4'); P.rect(4, 4, 14, 1, '#ffffff'); P.rect(4, 7, 10, 1, '#ffffff'); });
  decal3(mesh, pennant, 6.5, 2.0, 0.01, 1.8, 0.7);
  const cal = art('cal', 12, 16, (P) => { P.rect(0, 0, 12, 16, '#f4f4f0'); P.rect(0, 0, 12, 4, '#d83a3a'); for (let i = 0; i < 12; i++) P.rect(1 + (i % 4) * 3, 6 + Math.floor(i / 4) * 3, 2, 1, '#8a8a92'); });
  decal3(mesh, cal, 7.9, 1.3, 0.01, 0.6, 0.85);
  const fusuma = art('fusuma', 32, 48, (P) => {
    P.rect(0, 0, 32, 48, '#6a4428');
    for (let i = 0; i < 2; i++) { P.rect(1 + i * 16, 1, 14, 46, '#efe6cc'); for (let y = 30; y < 46; y++) for (let x = 0; x < 14; x++) if (hash2(x, y, i) < 0.35) P.rect(2 + i * 16 + x, y, 1, 1, '#a8c0a0'); P.rect(i ? 19 : 12, 24, 2, 4, '#5a4a3a'); }
  });
  decal3(mesh, fusuma, 9.0, 0.22, 0.01, 2.6, 2.5);
  // 左の壁に掛けた制服
  const uni = art('uni', 16, 24, (P) => { P.rect(7, 0, 2, 3, '#8a8a92'); P.rect(2, 3, 12, 2, '#8a8a92'); P.rect(2, 4, 12, 18, '#20222e'); P.rect(7, 4, 2, 16, '#f4f0e4'); P.rect(5, 8, 1, 1, '#d8b040'); P.rect(5, 12, 1, 1, '#d8b040'); });
  decalSide3(mesh, uni, 0.02, 1.0, 5.0, 1.0, 1.5, 'L');

  // 箪笥（左奥）
  const tansuFront = art('tansu', 32, 40, (P) => {
    P.rect(0, 0, 32, 40, '#6a4428');
    for (let r = 0; r < 4; r++) { const y = 2 + r * 9.5; P.rect(2, y, 28, 8, '#b07a48'); P.rect(2, y, 28, 1, '#d09a62'); for (const hx of r === 0 ? [7, 22] : [14]) { P.rect(hx, y + 3, 4, 2, '#d8b040'); P.rect(hx, y + 4, 4, 1, '#8a6a20'); } }
  });
  box3(mesh, { front: tansuFront, top: TEX.wood(), side: TEX.woodDark() }, 0.3, 0.2, 2, 0.9, 2.5, 0, { fit: { front: true } });
  const clock = art('clock', 8, 10, (P) => { P.rect(0, 0, 8, 10, '#3a3a42'); P.rect(1, 1, 6, 6, '#f4f0e4'); P.rect(4, 2, 1, 3, '#1c1822'); });
  billboard(mesh, clock, 0.8, 0.6, [0, 1, 0], 10, 2.5);
  // 本棚（左の壁ぞい、右を向く）
  const books = art('books', 32, 48, (P) => {
    P.rect(0, 0, 32, 48, '#4e3220');
    for (let r = 0; r < 4; r++) { const y = 2 + r * 11.5; P.rect(2, y, 28, 10, '#20140c'); for (let i = 0; i < 9; i++) { const bh = 7 + Math.floor(hash2(i, r, 3) * 3); P.rect(3 + i * 3, y + 10 - bh, 2, bh, ['#d84a4a', '#4a6ad8', '#e8d84a', '#4aa84a', '#a84ab0', '#e8e4dc'][(i * 7 + r) % 6]); } P.rect(2, y + 10, 28, 1, '#87582f'); }
  });
  box3(mesh, { right: books, top: TEX.woodDark(), front: TEX.woodDark(), left: TEX.woodDark() }, 0.2, 2.2, 0.8, 1.8, 2.6, 0, { fit: { right: true } });
  // 勉強机といす
  box3(mesh, TEX.wood(), 3.0, 0.2, 2.8, 1.2, 0.12, 1.35);
  const deskFront = art('deskF', 16, 24, (P) => { P.rect(0, 0, 16, 24, '#87582f'); for (let r = 0; r < 3; r++) { P.rect(1, 1 + r * 8, 14, 7, '#b07a48'); P.rect(6, 4 + r * 8, 4, 1, '#d8b040'); } });
  box3(mesh, { front: deskFront, top: TEX.wood(), side: TEX.woodDark() }, 4.9, 0.2, 0.9, 1.2, 1.35, 0, { fit: { front: true } });
  box3(mesh, TEX.woodDark(), 3.05, 0.25, 0.12, 1.1, 1.35, 0);
  box3(mesh, TEX.metal(), 3.4, 0.35, 0.12, 0.12, 0.7, 1.47); box3(mesh, art('lamp', 8, 8, (P) => P.rect(0, 0, 8, 8, '#e8d040')), 3.2, 0.3, 0.6, 0.35, 0.18, 2.1);
  const deskTop = art('deskTop', 32, 16, (P) => { P.rect(0, 0, 32, 16, '#b07a48'); P.rect(12, 4, 10, 7, '#f4f0e4'); P.rect(12, 4, 10, 1, '#c8c4b8'); for (let i = 0; i < 4; i++) P.rect(25 + i * 1.5, 2, 1, 10, ['#d84a4a', '#4a6ad8', '#e8d84a', '#4aa84a'][i]); });
  plane3(mesh, deskTop, 3.0, 0.2, 2.8, 1.2, 1.471);
  // いす（青い座面と背もたれ）
  box3(mesh, TEX.navy(), 3.6, 1.6, 1.0, 0.9, 0.12, 0.8); box3(mesh, TEX.navy(), 3.6, 2.35, 1.0, 0.15, 0.8, 0.9);
  box3(mesh, TEX.metal(), 4.05, 1.95, 0.1, 0.1, 0.8, 0);
  // ベッド（右奥）
  box3(mesh, TEX.wood(), 8.6, 0.25, 3.2, 5.2, 0.55, 0);
  box3(mesh, TEX.white(), 8.7, 0.3, 3.0, 5.0, 0.25, 0.55);
  box3(mesh, TEX.futon(), 8.65, 1.7, 3.1, 3.6, 0.22, 0.75);
  box3(mesh, TEX.white(), 9.3, 0.45, 1.8, 0.8, 0.22, 0.8);
  box3(mesh, TEX.wood(), 8.6, 0.12, 3.2, 0.2, 1.4, 0);
  // テレビ（右手前）
  box3(mesh, TEX.woodDark(), 9.0, 9.0, 2.2, 1.0, 0.7, 0);
  const tvFront = art('tvF', 32, 24, (P) => { P.rect(0, 0, 32, 24, '#4a4a54'); P.rect(2, 2, 22, 18, '#1a2a2a'); P.rect(3, 3, 20, 16, '#3a5a5a'); P.rect(4, 4, 6, 3, '#6a8a8a'); P.rect(26, 4, 4, 2, '#c8c8d0'); P.rect(26, 8, 4, 2, '#c8c8d0'); });
  box3(mesh, { front: tvFront, top: TEX.metal(), side: TEX.metal() }, 9.2, 9.15, 1.8, 0.75, 1.3, 0.7, { fit: { front: true } });
  // 敷物とちゃぶ台・座布団
  const rug = art('rug', 64, 48, (P) => { P.ellipse(32, 24, 31, 23, '#8a3a3a'); P.ellipse(32, 24, 28, 20, '#b85a4a'); P.ring(32, 24, 18, 1, '#e8c890', 13); });
  plane3(mesh, rug, 3.3, 5.3, 4.4, 3.4, 0.004);
  const tabletop = art('tableTop', 32, 32, (P) => { P.circ(16, 16, 15, '#b07a48'); P.circ(13, 12, 6, '#c89058'); P.rect(9, 12, 4, 4, '#e8e4dc'); P.circ(21, 18, 3, '#f08a2a'); });
  prism3(mesh, TEX.woodDark(), 5.5, 7.0, 1.15, 0.16, 0.45, 14, tabletop);
  for (const [lx, lz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) box3(mesh, TEX.woodDark(), 5.5 + lx - 0.06, 7.0 + lz - 0.06, 0.12, 0.12, 0.45, 0);
  box3(mesh, TEX.pink(), 3.7, 6.5, 0.9, 0.9, 0.18, 0); box3(mesh, TEX.pink(), 6.4, 6.5, 0.9, 0.9, 0.18, 0);
  // かばんとボール
  box3(mesh, TEX.navy(), 6.8, 11.2, 0.9, 0.4, 0.7, 0);
  const ball = art('ball', 8, 8, (P) => { P.circ(4, 4, 3, '#1c1a22'); P.circ(4, 4, 2, '#f4f4f0'); P.rect(3, 3, 2, 2, '#2a2830'); P.rect(2, 2, 1, 1, '#ffffff'); });
  billboard(mesh, ball, 2.0, 11.5, [0, 1, -0.45]);
}

// --- 2Dのマップ定義から3Dを組み立てる ---------------------------------------------------
// 地面: 平らに描いた地面の絵を、マスごとの板に貼る（土手や川は高さを変えて斜面にする）
const WALL_H = 2.8;
const isFloor = (c) => c !== ' ' && c !== '#';
// 座標はもとのマップのマス（外へ広げた部分は負の値や W 以上）。地面の記号は外へ広げた格子（M.pad）から引く
const padAt = (M, x, y) => M.pad.grid[y + M.pad.oz]?.[x + M.pad.ox];
function cellH(M, x, y) {
  const c = padAt(M, x, y);
  if (c == null) return 0;
  const cx = Math.max(0, Math.min(M.W - 1, x)), cy = Math.max(0, Math.min(M.H - 1, y));
  return M.hfn ? M.hfn(c, cx, cy) : 0;
}
function cornerH(M, cx, cy) {
  let s = 0, n = 0;
  for (const [x, y] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) {
    const c = padAt(M, x, y);
    if (c == null || !isFloor(c)) continue;
    s += cellH(M, x, y); n++;
  }
  return n ? s / n : 0;
}
function groundMesh(mesh, M) {
  const { W, H, grid, ox, oz, ground } = M.pad;
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) {
    if (!isFloor(grid[gy][gx])) continue;
    const x = gx - ox, y = gy - oz;
    const h00 = cornerH(M, x, y), h10 = cornerH(M, x + 1, y), h01 = cornerH(M, x, y + 1), h11 = cornerH(M, x + 1, y + 1);
    const u0 = gx / W, u1 = (gx + 1) / W, v0 = gy / H, v1 = (gy + 1) / H;
    // 手前へ下がる斜面は明るく、奥へ下がる面は暗く
    const tilt = (h01 + h11 - h00 - h10) / 2;
    const sh = Math.max(0.55, Math.min(1.08, 1 + tilt * 0.25));
    mesh.quad(ground, [x, h01, y + 1], [x + 1, h11, y + 1], [x + 1, h10, y], [x, h00, y], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], sh);
  }
  // 室内の壁: 床に接する壁のマスを箱に。床の下（手前）側の壁は低く切って、中が見えるようにする
  const wallTex = { front: TEX.plaster(), side: TEX.plasterSide(), top: TEX.woodDark() };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[y][x] !== '#') continue;
    const n = (dx, dy) => isFloor(grid[y + dy]?.[x + dx] ?? ' ');
    if (!(n(0, 1) || n(0, -1) || n(1, 0) || n(-1, 0) || n(1, 1) || n(-1, 1))) continue;
    const front = n(0, -1) && !n(0, 1); // 床より手前にある壁
    const h = front ? 0.35 : M.def3.wallH ?? WALL_H;
    box3(mesh, wallTex, x, y, 1, 1, h, 0, { rep: 0.5 });
    // 奥と横の壁は、天井ぎわまで暗く伸ばして、壁の上に何もない部分が映らないようにする
    if (!front) box3(mesh, { front: TEX.ceil(), side: TEX.ceil(), top: TEX.ceil() }, x, y, 1, 1, 4, h, { rep: 0.5, ao: 1 });
    if (!front && n(0, 1)) box3(mesh, TEX.woodV(), x, y + 1, 1, 0.1, 0.2, 0); // 巾木
  }
}

// --- 置き物 ---
const BILL = { tree: 2.9, sakura: 2.9, pine: 2.9, bush: 0.95, reeds: 0.95, sign: 1.9, lamp: 2.95, pole: 3.95, cone: 0.9, ball: 0.85, trophy: 0.6, tires: 0.95 };
const flatArt = (type, o) => objCanvas(type, o);
function frontBox(mesh, type, o, y0, spec) {
  const { cv, ext } = flatArt(type, o);
  const W = (o.w ?? OBJ[type].w) * T;
  const front = crop(cv, ext + (spec.cx ?? 0), ext + spec.cy, spec.cw ?? W, spec.ch, `${type}-${o.x}-${o.y}-front`);
  const w = (spec.cw ?? W) / T, h = spec.ch / T;
  box3(mesh, { front, top: spec.top ?? TEX.roof(), side: spec.side ?? TEX.wallOut() }, o.x + (spec.cx ?? 0) / T, o.y + spec.fz - spec.d, w, spec.d, h, y0, { fit: { front: true }, rep: 0.5 });
  return { cv, ext, w, h };
}
function roofTex(col) {
  return tx(`kawara-${col}`, 16, 16, (P) => { P.rect(0, 0, 16, 16, col); for (let y = 0; y < 16; y += 4) P.rect(0, y, 16, 1, '#1c1c24'); for (let x = 0; x < 16; x += 4) P.rect(x + (Math.floor(x / 4) % 2) * 2, 0, 1, 16, 'rgba(0,0,0,0.2)'); P.rect(0, 1, 16, 1, 'rgba(255,255,255,0.18)'); });
}
const S3 = {
  school(mesh, o, y0) {
    const { cv, ext } = frontBox(mesh, 'school', o, y0, { cy: 10, ch: 104, fz: 7.1, d: 3.5 });
    box3(mesh, TEX.wallOut(), o.x, o.y + 3.6, o.w, 0.15, 0.4, 6.5); box3(mesh, TEX.wallOut(), o.x, o.y + 6.95, o.w, 0.15, 0.4, 6.5);
    const clockFace = crop(cv, ext + (o.w / 2) * T - 14, ext - 16, 28, 24, `clock-${o.x}`);
    box3(mesh, { front: clockFace, top: TEX.roof(), side: TEX.wallOut() }, o.x + o.w / 2 - 0.9, o.y + 5.8, 1.8, 1.2, 1.5, 6.5, { fit: { front: true } });
  },
  clubhouse(mesh, o, y0) { frontBox(mesh, 'clubhouse', o, y0, { cy: 14, ch: 48, fz: 4, d: 2.4, top: TEX.blueRoof() }); },
  shop(mesh, o, y0) { frontBox(mesh, 'shop', o, y0, { cy: 0, ch: 48, fz: 3, d: 2.4, top: roofTex('#5a5a66') }); },
  vending(mesh, o, y0) { frontBox(mesh, 'vending', o, y0, { cy: 4, ch: 29, fz: 2, d: 0.8, top: TEX.metal(), side: TEX.metal() }); },
  house(mesh, o, y0) {
    const { cv, ext } = flatArt('house', o);
    const W = o.w * T;
    const front = crop(cv, ext, ext + 32, W, 46, `house-${o.x}-${o.y}`);
    const fz = o.y + 5, d = 3.2, h = 46 / T, x0 = o.x;
    box3(mesh, { front, top: TEX.wallOut(), side: TEX.wallOut() }, x0, fz - d, o.w, d, h, y0, { fit: { front: true }, rep: 0.5 });
    // 切妻の瓦屋根（棟は横向き）
    const rt = roofTex(o.roof ?? '#4a5a7a'), top = y0 + h, ridge = top + 1.3, zm = fz - d / 2, ov = 0.35;
    mesh.quad(rt, [x0 - ov, top - 0.1, fz + ov], [x0 + o.w + ov, top - 0.1, fz + ov], [x0 + o.w + ov, ridge, zm], [x0 - ov, ridge, zm], [[0, 2], [o.w, 2], [o.w, 0], [0, 0]], 0.95);
    mesh.quad(rt, [x0 + o.w + ov, top - 0.1, fz - d - ov], [x0 - ov, top - 0.1, fz - d - ov], [x0 - ov, ridge, zm], [x0 + o.w + ov, ridge, zm], [[0, 2], [o.w, 2], [o.w, 0], [0, 0]], 0.6);
    for (const sx of [x0, x0 + o.w]) mesh.quad(TEX.wallOut(), [sx, top, fz], [sx, top, fz - d], [sx, ridge - 0.1, zm], [sx, ridge - 0.1, zm], [[0, 1], [1, 1], [0.5, 0], [0.5, 0]], sx === x0 ? 0.74 : 0.6);
    box3(mesh, TEX.woodDark(), x0 - ov, zm - 0.12, o.w + ov * 2, 0.24, 0.12, ridge - 0.02);
  },
  lockers(mesh, o, y0) {
    const { cv, ext } = flatArt('lockers', o);
    const front = crop(cv, ext, ext, o.w * T, 30, `lock-${o.x}-${o.y}`);
    const back = o.y >= 8; // 部屋の手前側のロッカーは奥を向いている
    box3(mesh, back ? TEX.metal() : { front, top: TEX.metal(), side: TEX.metal() }, o.x, o.y + (back ? 1 : 1.4) - 0.6, o.w, 0.6, 1.9, y0, { fit: { front: true } });
  },
  blackboard(mesh, o, y0, M) { const { cv, ext } = flatArt('blackboard', o); decal3(mesh, crop(cv, ext, ext + 2, o.w * T, 26, `bb-${o.x}`), o.x, y0 + 0.75, M.backZ + 0.02, o.w, 1.6); },
  whiteboard(mesh, o, y0, M) { const { cv, ext } = flatArt('whiteboard', o); decal3(mesh, crop(cv, ext + 2, ext + 2, 44, 24, `wb-${o.x}`), o.x + 0.1, y0 + 0.9, M.backZ + 0.02, 2.75, 1.5); },
  poster(mesh, o, y0, M) { const { cv, ext } = flatArt('poster', o); decal3(mesh, crop(cv, ext, ext + 2, 16, 20, `po-${o.x}`), o.x, y0 + 1.1, M.backZ + 0.02, 1, 1.25); },
  window(mesh, o, y0, M) { const { cv, ext } = flatArt('window', o); decal3(mesh, crop(cv, ext, ext + 2, o.w * T, 22, `wi-${o.x}`), o.x, y0 + 1, M.backZ + 0.02, o.w, 1.4); },
  sidewin(mesh, o, y0) {
    const win = art(`sidewin-${o.night}`, 48, 24, (P) => { P.rect(0, 0, 48, 24, '#8a96a2'); for (let i = 0; i < 3; i++) { P.rect(2 + i * 16, 2, 13, 20, o.night ? '#2a3a6a' : '#a8d4f0'); P.rect(2 + i * 16, 2, 5, 20, o.night ? '#3a4a8a' : '#d0ecfa'); } });
    decalSide3(mesh, win, o.x + 1.02, y0 + 0.9, o.y, o.h, 1.5, 'L');
  },
  desk(mesh, o, y0) {
    box3(mesh, TEX.wood(), o.x + 0.15, o.y + 0.1, 0.7, 0.5, 0.06, y0 + 0.72);
    box3(mesh, TEX.metal(), o.x + 0.2, o.y + 0.15, 0.6, 0.4, 0.5, y0 + 0.22, { noTop: true });
    box3(mesh, TEX.wood(), o.x + 0.25, o.y + 0.72, 0.5, 0.4, 0.06, y0 + 0.42);
    box3(mesh, TEX.wood(), o.x + 0.25, o.y + 1.05, 0.5, 0.06, 0.45, y0 + 0.45);
  },
  lectern(mesh, o, y0) { box3(mesh, { top: TEX.wood(), side: TEX.woodDark() }, o.x + 0.2, o.y + 0.1, 1.6, 0.7, 1.0, y0); },
  clubbench(mesh, o, y0) { box3(mesh, TEX.bench(), o.x + 0.1, o.y + 0.25, o.w - 0.2, 0.5, 0.12, y0 + 0.4); for (const lx of [0.3, o.w - 0.4]) box3(mesh, TEX.woodDark(), o.x + lx, o.y + 0.35, 0.1, 0.3, 0.4, y0); },
  ballbasket(mesh, o, y0) {
    box3(mesh, TEX.metal(), o.x + 0.15, o.y + 0.2, 0.7, 0.6, 0.7, y0);
    plane3(mesh, art('balls', 16, 8, (P) => { for (let i = 0; i < 3; i++) { P.circ(3 + i * 5, 4, 3, '#1c1a22'); P.circ(3 + i * 5, 4, 2, '#f2f2ee'); } }), o.x + 0.15, o.y + 0.2, 0.7, 0.6, y0 + 0.72);
  },
  trash(mesh, o, y0) { box3(mesh, art('trashT', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#3a6a4a'); P.rect(0, 0, 16, 2, '#5a8a6a'); }), o.x + 0.2, o.y + 0.3, 0.6, 0.6, 0.9, y0); },
  bench(mesh, o, y0) {
    const w = (o.w ?? 2) - 0.2, x = o.x + 0.1, z = o.y + 0.3;
    box3(mesh, TEX.bench(), x, z, w, 0.45, 0.1, y0 + 0.45); box3(mesh, TEX.bench(), x, z + 0.4, w, 0.1, 0.5, y0 + 0.55);
    for (const lx of [0.1, w - 0.2]) box3(mesh, TEX.metal(), x + lx, z + 0.15, 0.1, 0.1, 0.45, y0);
  },
  goal(mesh, o, y0) { goal3(mesh, o.x, o.y + 1, o.w, o.flip ? 1 : -1, o.rusty, y0); },
  fence(mesh, o, y0) { fence3(mesh, o.x, o.y + 0.5, o.w, 'x', y0); },
  vfence(mesh, o, y0) { fence3(mesh, o.x + 0.5, o.y, o.h, 'z', y0); },
  rail(mesh, o, y0) {
    for (let i = 0; i <= o.w; i += 0.5) box3(mesh, TEX.white(), o.x + i, o.y + 0.45, 0.1, 0.1, 0.7, y0);
    box3(mesh, TEX.white(), o.x, o.y + 0.43, o.w, 0.06, 0.08, y0 + 0.55);
  },
  gate(mesh, o, y0) {
    for (const gx of [o.x, o.x + o.w - 1]) box3(mesh, TEX.stone(), gx, o.y + 1.1, 1, 0.8, 2.2, y0);
    decal3(mesh, art('plate', 8, 16, (P) => { P.rect(0, 0, 8, 16, '#efe6d0'); P.rect(0, 0, 8, 1, '#7a7266'); for (let i = 0; i < 4; i++) P.rect(3, 3 + i * 3, 2, 2, '#3a3026'); }), o.x + 0.25, y0 + 0.5, o.y + 1.91, 0.5, 1.0);
  },
  flowerbed(mesh, o, y0) { box3(mesh, { top: TEX.soil(), side: TEX.stone() }, o.x, o.y + 0.2, o.w ?? 1, 0.7, 0.4, y0, { rep: 1 }); },
  bridge(mesh, o, y0, M) {
    // 鉄橋は外周（川の向こう）までつなげる
    const x = o.x + 0.2, w = 2.6, H = 2.8, z0 = M.bounds.z0, L = o.y + o.h - z0;
    box3(mesh, { top: art('rails', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#4a4e58'); P.rect(0, 0, 16, 3, '#5a4a3a'); P.rect(0, 8, 16, 3, '#5a4a3a'); P.rect(4, 0, 1, 16, '#a8a8b0'); P.rect(11, 0, 1, 16, '#a8a8b0'); }), side: TEX.metal() }, x, z0, w, L, 0.35, H, { rep: 1 });
    for (let z = z0 + 2; z < z0 + L; z += 4) box3(mesh, TEX.stone(), x + 0.6, z, w - 1.2, 0.8, H, -0.6);
    const truss = art('truss', 32, 16, (P) => { P.rect(0, 0, 32, 2, '#a83a2a'); P.rect(0, 14, 32, 2, '#a83a2a'); P.line(0, 15, 16, 0, '#a83a2a', 2); P.line(16, 0, 32, 15, '#a83a2a', 2); P.rect(0, 0, 2, 16, '#c84a32'); });
    for (const sx of [x, x + w]) mesh.quad(truss, [sx, H + 0.35, z0], [sx, H + 0.35, z0 + L], [sx, H + 1.4, z0 + L], [sx, H + 1.4, z0], [[0, 1], [L / 2, 1], [L / 2, 0], [0, 0]], sx === x ? 0.75 : 0.6);
  },
  stairs(mesh, o, y0, M) {
    const st = art('steps', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#a8a49a'); for (let y = 0; y < 16; y += 4) { P.rect(0, y, 16, 1, '#d2cec4'); P.rect(0, y + 3, 16, 1, '#7a766e'); } P.rect(0, 0, 1, 16, '#7a766e'); P.rect(15, 0, 1, 16, '#7a766e'); });
    const h0 = cornerH(M, o.x, o.y) + 0.03, h1 = cornerH(M, o.x, o.y + o.h) + 0.03;
    mesh.quad(st, [o.x, h1, o.y + o.h], [o.x + o.w, h1, o.y + o.h], [o.x + o.w, h0, o.y], [o.x, h0, o.y], [[0, o.h], [1, o.h], [1, 0], [0, 0]], 1.05);
  },
  swing(mesh, o, y0) {
    const red = art('red', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#d84a3a'); P.rect(0, 0, 4, 16, '#f07a6a'); });
    for (const px of [o.x + 0.2, o.x + o.w - 0.4]) box3(mesh, red, px, o.y + 1.6, 0.18, 0.18, 2.4, y0);
    box3(mesh, red, o.x + 0.2, o.y + 1.6, o.w - 0.4, 0.18, 0.18, y0 + 2.4);
    for (const sx of [o.x + 1.1, o.x + 2.4]) { box3(mesh, TEX.metal(), sx, o.y + 1.65, 0.04, 0.04, 1.9, y0 + 0.5); box3(mesh, TEX.metal(), sx + 0.5, o.y + 1.65, 0.04, 0.04, 1.9, y0 + 0.5); box3(mesh, TEX.navy(), sx - 0.05, o.y + 1.5, 0.65, 0.35, 0.08, y0 + 0.45); }
  },
  slide(mesh, o, y0) {
    const blue = art('blue', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#3a8ad8'); P.rect(0, 0, 16, 3, '#6aaaf0'); });
    box3(mesh, { top: art('yellow', 16, 16, (P) => P.rect(0, 0, 16, 16, '#f0c030')), side: blue }, o.x + 0.3, o.y + 0.2, 1.4, 1.2, 0.15, y0 + 1.8);
    for (const [lx, lz] of [[0.3, 0.2], [1.55, 0.2], [0.3, 1.25], [1.55, 1.25]]) box3(mesh, TEX.metal(), o.x + lx, o.y + lz, 0.15, 0.15, 1.8, y0);
    const sl = art('slideS', 16, 16, (P) => { P.rect(0, 0, 16, 16, '#e04a3a'); P.rect(3, 0, 10, 16, '#f8a090'); });
    mesh.quad(sl, [o.x + 0.5, y0 + 0.05, o.y + 3.9], [o.x + 1.5, y0 + 0.05, o.y + 3.9], [o.x + 1.5, y0 + 1.95, o.y + 1.4], [o.x + 0.5, y0 + 1.95, o.y + 1.4], [[0, 3], [1, 3], [1, 0], [0, 0]], 1);
  },
  hangtire(mesh, o, y0) {
    box3(mesh, TEX.woodDark(), o.x - 0.3, o.y + 0.4, 2.6, 0.25, 0.25, y0 + 2.6);
    box3(mesh, art('rope', 4, 4, (P) => P.rect(0, 0, 4, 4, '#c8b48a')), o.x + 0.95, o.y + 0.45, 0.05, 0.05, 1.2, y0 + 1.4);
    const tire = art('tire', 16, 16, (P) => { P.circ(8, 8, 7, '#1c1822'); P.circ(8, 8, 6, '#2a2830'); P.circ(8, 8, 3, '#00000000'); P.c.clearRect(6, 6, 4, 4); P.rect(3, 4, 2, 2, '#5a5a62'); });
    billboard(mesh, tire, o.x + 1, o.y + 0.5, [0, 1, -0.45], 16, y0 + 0.6);
    plane3(mesh, art('worn', 16, 8, (P) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if (((x - 7.5) / 8) ** 2 + ((y - 3.5) / 4) ** 2 < 1 && (x + y) % 2) P.rect(x, y, 1, 1, '#a88456'); }), o.x + 0.2, o.y + 1.8, 1.6, 0.8, y0 + 0.01);
  },
  stands(mesh, o, y0, M) {
    const crowd = tx('crowd', 32, 16, (P) => {
      P.rect(0, 0, 32, 16, '#4a4e5a');
      for (let j = 0; j < 16; j += 8) { P.rect(0, j + 6, 32, 2, '#6a6e7a'); for (let i = 0; i < 32; i += 4) { const r = hash2(i, j, 5); P.rect(i, j + 1, 3, 2, ['#2a2026', '#4a3426', '#1c1a22', '#7a5a3a'][Math.floor(r * 13) % 4]); P.rect(i, j + 3, 3, 3, ['#d8d8e0', '#2a2a3a', '#c84a4a', '#3a6ad8', '#f0c030', '#a4452a', '#4aa84a'][Math.floor(r * 8.7) % 7]); } }
    });
    const near = o.w > o.h && o.y + o.h >= M.H - 1; // 手前の観客席は低く切る
    const steps = near ? 1 : 4;
    for (let k = 0; k < steps; k++) {
      const hh = near ? 0.4 : 0.9 * (k + 1);
      if (o.w > o.h) { const d = o.h / steps; box3(mesh, { front: crowd, top: TEX.metal(), side: TEX.metal() }, o.x, o.y + (o.y < 2 ? o.h - d * (k + 1) : d * k), o.w, d, hh, y0, { rep: 0.5 }); }
      else { const d = o.w / steps; const left = o.x < 2; box3(mesh, { left: crowd, right: crowd, top: TEX.metal(), front: TEX.metal() }, o.x + (left ? o.w - d * (k + 1) : d * k), o.y, d, o.h, hh, y0, { rep: 0.5 }); }
    }
  },
};

// 外へ広げた部分に木を植える（歩ける範囲のすぐ外は空けて、置き物と重ならないように）
function decorateMargin(mesh, M) {
  const { W, H, grid, ox, oz } = M.pad;
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) {
    const x = gx - ox, y = gy - oz;
    const out = x < -1 || y < -1 || x > M.W || y > M.H + 3; // 手前（画面の下）は人物を隠さないよう少し空ける
    if (!out) continue;
    const c = grid[gy][gx];
    if (c !== '.' && c !== ',') continue;
    // 1マスおきの格子の上に、ゆらぎで間引いて植える
    if ((gx + gy * 2) % 3 !== 0) continue;
    const r = hash2(gx, gy, 31);
    if (r > 0.42) continue;
    const type = r < 0.16 ? 'pine' : r < 0.36 ? 'tree' : 'bush';
    const { cv } = objCanvas(type, { x: gx, y: gy });
    M.bills.push({ cv: trim(cv, `margin-${type}`), x: x + 0.5 + (hash2(gx, gy, 32) - 0.5) * 0.6, z: y + 0.9, y: cellH(M, x, y) });
  }
  M.def3.margin?.(mesh, M);
}
function buildFromFlat(mesh, M) {
  groundMesh(mesh, M);
  decorateMargin(mesh, M);
  for (const [type, x, y, extra = {}] of M.def.objs) {
    const O = OBJ[type];
    if (!O || O.ground) continue;
    const o = { type, x, y, w: O.w, h: O.h, ...extra, night: M.def.tone === 'night' };
    const footRow = Math.min(M.H - 1, y + o.h - 1);
    const y0 = cellH(M, Math.min(M.W - 1, x), footRow);
    if (S3[type]) { S3[type](mesh, o, y0, M); continue; }
    if (BILL[type] != null) {
      const { cv } = objCanvas(type, o);
      M.bills.push({ cv: trim(cv, `bill-${type}-${x}-${y}-${o.text ?? ''}`), x: x + (o.w ?? 1) / 2, z: y + BILL[type], y: y0 });
    }
  }
}

function goal3(mesh, x, z, w, dir, rusty = false, y0 = 0) {
  // dir = -1: 網が奥（z が小さい側）、+1: 網が手前
  const post = rusty ? TEX.rust() : TEX.post(), H = 1.6, D = 0.9;
  for (const px of [x, x + w - 0.15]) box3(mesh, post, px, z - 0.075, 0.15, 0.15, H, y0);
  box3(mesh, post, x, z - 0.075, w, 0.15, 0.15, y0 + H);
  const net = TEX.net(), z2 = z + dir * D, Y = (v) => y0 + v;
  mesh.quad(net, [x, Y(0), z2], [x + w, Y(0), z2], [x + w, Y(H * 0.7), z2], [x, Y(H * 0.7), z2], [[0, w * 0.8], [w * 2, w * 0.8], [w * 2, 0], [0, 0]], 0.9);
  mesh.quad(net, [x, Y(H * 0.7), z2], [x + w, Y(H * 0.7), z2], [x + w, Y(H), z], [x, Y(H), z], [[0, 1], [w * 2, 1], [w * 2, 0], [0, 0]], 1);
  for (const sx of [x, x + w]) mesh.quad(net, [sx, Y(0), z], [sx, Y(0), z2], [sx, Y(H * 0.7), z2], [sx, Y(H), z], [[0, 2], [2, 2], [2, 0], [0, 0]], 0.75);
}
function fence3(mesh, x, z, len, axis, y0 = 0) {
  const H = 1.7, m = TEX.mesh();
  if (axis === 'x') {
    mesh.quad(m, [x, y0, z], [x + len, y0, z], [x + len, y0 + H, z], [x, y0 + H, z], [[0, 2], [len * 2, 2], [len * 2, 0], [0, 0]], 0.95);
    for (let i = 0; i <= len; i += 2) box3(mesh, TEX.metal(), x + i - 0.05, z - 0.05, 0.1, 0.1, H + 0.1, y0);
    box3(mesh, TEX.metal(), x, z - 0.05, len, 0.1, 0.08, y0 + H);
  } else {
    mesh.quad(m, [x, y0, z], [x, y0, z + len], [x, y0 + H, z + len], [x, y0 + H, z], [[0, 2], [len * 2, 2], [len * 2, 0], [0, 0]], 0.75);
    for (let i = 0; i <= len; i += 2) box3(mesh, TEX.metal(), x - 0.05, z + i - 0.05, 0.1, 0.1, H + 0.1, y0);
  }
}


// --- マップの一覧（2Dのマップ定義を3Dで組み立てる） ---------------------------------
const RIVER_H = (c, x, y) => (c === 'w' ? -0.45 : y >= 23 ? 1.9 : y === 22 ? 1.55 : y === 21 ? 1.0 : y === 20 ? 0.45 : 0);
export const MAPS3D = [
  { base: 0, name: '甘栗中学校（校舎前・グラウンド）', bg: [0.55, 0.78, 0.95] },
  { base: 1, name: '通学路・商店街', bg: [0.55, 0.78, 0.95] },
  { base: 2, name: '河川敷', bg: [0.95, 0.62, 0.42], hfn: RIVER_H },
  { base: 3, name: '公園（剛の特訓場所）', bg: [0.04, 0.05, 0.12], light: [12.5, 12.6, 6] },
  { base: 4, name: '2年の教室', bg: [0.05, 0.04, 0.03], wallH: 2.6, cam: { dist: 19, pitch: 58 } },
  { base: 5, name: 'サッカー部の部室', bg: [0.05, 0.04, 0.03], wallH: 2.4, cam: { dist: 15, pitch: 58 } },
  {
    id: 'room3d', name: '剛の部屋', tone: 'day', custom: true,
    note: '和室。奥の壁に窓・ポスター・ペナント・カレンダー・ふすま、左に箪笥と本棚と制服、まん中にちゃぶ台、右にベッドとテレビ。',
    ground: Array.from({ length: 13 }, () => 'mmmmmmmmmmmm'),
    objs: [],
    block3d: [[0, 0, 3, 1], [0, 2, 1, 2], [3, 0, 3, 2], [8, 0, 4, 6], [9, 9, 3, 1], [4, 6, 3, 2], [6, 11, 2, 1]],
    labels: [[0, 0, '箪笥'], [0, 2, '本棚'], [3, 0, '机'], [8, 0, 'ベッド'], [9, 9, 'テレビ'], [4, 6, 'ちゃぶ台'], [6, 11, 'かばん']],
    spots: [],
    start: [6, 10],
    cam: { dist: 17.5, pitch: 56, fov: 55, fixX: 6, fixZ: 5.0 },
    build: buildRoom,
    bg: [0.05, 0.04, 0.03],
  },
  {
    base: 7, name: '大会のスタジアム（ピッチ）', bg: [0.55, 0.78, 0.95],
    // 外周はすべて観客席（奥ほど高い段）
    margin(mesh, M) {
      const o = { x: 0, y: 0 };
      const st = S3.stands;
      st(mesh, { ...o, x: -12, y: -18, w: M.W + 24, h: 18 }, 0, M);
      st(mesh, { ...o, x: -12, y: 0, w: 12, h: M.H }, 0, M);
      st(mesh, { ...o, x: M.W, y: 0, w: 12, h: M.H }, 0, M);
    },
  },
];

// 組み立て: 2Dのマップ（全体図・歩ける場所）と、3Dの形
export function buildMap3D(d3, maps2d) {
  const base = d3.base != null ? maps2d[d3.base] : null;
  const def = base ? { ...base, ...d3, ground: base.ground, objs: base.objs, spots: base.spots, start: base.start, note: base.note, name: d3.name } : d3;
  if (d3.tone) def.tone = d3.tone;
  const groundOnly = def.custom ? [] : def.objs.filter(([t]) => OBJ[t]?.ground);
  const flat = buildMap({ ...def, objs: groundOnly });
  const full = def.custom ? null : buildMap(def);
  const M = { ...flat, def, def3: d3, kind: '3d', full, bills: [], hfn: d3.hfn };
  if (full) M.walk = full.walk;
  // 屋外は、歩ける範囲の外にも地面を広げる（端の地面をそのまま外へ続ける）。部屋はそのまま
  const indoor = def.custom || flat.grid.some((r) => r.includes('#'));
  const PX = indoor ? 0 : 12, PT = indoor ? 0 : 18, PB = indoor ? 0 : 12;
  if (indoor) M.pad = { grid: flat.grid, W: flat.W, H: flat.H, ox: 0, oz: 0, ground: flat.ground };
  else {
    const rows = [];
    for (let y = -PT; y < flat.H + PB; y++) {
      let r = '';
      for (let x = -PX; x < flat.W + PX; x++) r += flat.grid[Math.max(0, Math.min(flat.H - 1, y))][Math.max(0, Math.min(flat.W - 1, x))];
      rows.push(r);
    }
    const shifted = groundOnly.map(([t, x, y, e]) => [t, x + PX, y + PT, e]);
    const padded = buildMap({ ...def, ground: d3.padGround ? rows.map(d3.padGround) : rows, objs: shifted });
    M.pad = { grid: padded.grid, W: padded.W, H: padded.H, ox: PX, oz: PT, ground: padded.ground };
  }
  // カメラが動ける範囲（屋外は広げた外周まで、部屋は床と壁のある範囲まで）
  if (indoor) {
    const rowsUsed = flat.grid.map((r, i) => (r.some((c) => c !== ' ') ? i : -1)).filter((i) => i >= 0);
    M.bounds = { x0: 0, x1: flat.W, z0: rowsUsed[0], z1: rowsUsed[rowsUsed.length - 1] + 1 };
  } else M.bounds = { x0: -PX, x1: flat.W + PX, z0: -PT, z1: flat.H + PB };
  for (const [bx, by, bw, bh] of def.block3d ?? []) for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (M.walk[by + j]?.[bx + i] != null) M.walk[by + j][bx + i] = false;
  // 室内の奥の壁の面（床の最初の行）
  const fy = M.grid.findIndex((r) => r.some((c) => c !== ' ' && c !== '#'));
  M.backZ = Math.max(0, fy);
  const mesh = new Mesh();
  if (def.build) def.build(mesh, M); else buildFromFlat(mesh, M);
  M.mesh = mesh;
  return M;
}

// 描く: カメラは斜め上で固定。主人公（1マス16の座標）を追い、マップの外が映りすぎないようにする
let glr = null, glFor = null, statics = null, staticsFor = null;
const TINT = { day: [1, 1, 1], evening: [1, 0.8, 0.66], night: [0.36, 0.4, 0.72] };
export function drawMap3D(canvas, m, actors, opts = {}) {
  if (glFor !== canvas) { glr = createGL(canvas); glFor = canvas; staticsFor = null; }
  if (!glr) return false;
  if (staticsFor !== m) { statics = glr.upload(m.mesh); staticsFor = m; }
  const cam = m.def.cam ?? {};
  const pitch = ((cam.pitch ?? 60) * Math.PI) / 180, fovy = ((cam.fov ?? 46) * Math.PI) / 180, dist = cam.dist ?? 21;
  const aspect = canvas.width / canvas.height;
  const focus = opts.focus ?? actors[0];
  const hx = focus.x / T, hz = focus.y / T;
  const halfW = Math.tan(fovy / 2) * aspect * dist;
  const B = m.bounds;
  const tx0 = B.x1 - B.x0 <= halfW * 2 ? (B.x0 + B.x1) / 2 : Math.max(B.x0 + halfW, Math.min(B.x1 - halfW, hx));
  // 画面の下端・上端が地面のどこに当たるか（カメラの真下からの距離）で、マップの外が映らないようにする
  const ch = Math.sin(pitch) * dist, back = Math.cos(pitch) * dist;
  const nearSpan = back - ch / Math.tan(pitch + fovy / 2); // 注視点より手前に映る奥行き
  const farSpan = ch / Math.tan(pitch - fovy / 2) - back;  // 注視点より奥に映る奥行き
  let tz0 = Math.min(hz - 0.5, B.z1 - nearSpan);
  tz0 = Math.max(tz0, Math.min(B.z0 + farSpan * 0.85, B.z1 - nearSpan));
  const target = [cam.fixX ?? tx0, cellH(m, Math.floor(hx), Math.floor(hz)) * 0.5, cam.fixZ ?? tz0];
  const eye = [target[0], target[1] + Math.sin(pitch) * dist, target[2] + Math.cos(pitch) * dist];
  const mvp = mat4mul(perspective(fovy, aspect, 0.5, 200), lookAt(eye, target, [0, 1, 0]));
  m.camInfo = { eye, target, fovy, aspect };
  m.mvp = mvp;
  // 板は少し後ろへ傾けて、カメラにほぼ正面を向ける（傾けすぎると奥の壁にめりこむ）
  const up = [0, 1, -0.45];
  const dyn = new Mesh();
  for (const b of m.bills) billboard(dyn, b.cv, b.x, b.z, up, b.cv.height, b.y ?? 0);
  for (const a of actors) {
    const gx = a.x / T, gz = a.y / T, gy = cellH(m, Math.floor(gx), Math.floor(gz - 0.1));
    plane3(dyn, TEX.shadow(), gx - 0.45, gz - 0.25, 0.9, 0.45, gy + 0.01);
    billboard(dyn, sprite(a.L, a.dir, a.pose, a.f), gx, gz, up, FOOT + 1, gy + (a.lift ?? 0));
  }
  // そのほかの板（ボールなど）。y は地面からの高さ、shadow で足元に影
  for (const e of opts.extras ?? []) {
    if (e.shadow) plane3(dyn, TEX.shadow(), e.x - e.shadow / 2, e.z - e.shadow / 4, e.shadow, e.shadow / 2, 0.012);
    billboard(dyn, e.cv, e.x, e.z, up, e.foot ?? e.cv.height, e.y ?? 0);
  }
  glr.frame(m.def.bg ?? [0, 0, 0], statics, dyn, mvp, TINT[m.def.tone] ?? TINT.day, m.def.tone === 'night' && m.def.light ? m.def.light : [0, 0, 0]);
  return true;
}
// 3Dの点が画面のどこに映るか（W×H の画面の座標）。最後に描いた画面のカメラで計算する
export function projectPoint(m, x, y, z, W, H) {
  const a = m.mvp;
  if (!a) return null;
  const cx = a[0] * x + a[4] * y + a[8] * z + a[12], cy = a[1] * x + a[5] * y + a[9] * z + a[13], cw = a[3] * x + a[7] * y + a[11] * z + a[15];
  if (cw <= 0) return null;
  return [((cx / cw + 1) / 2) * W, ((1 - cy / cw) / 2) * H];
}
// 画面の点（-1〜1）から、地面のどこを指しているか（マップのマス座標）を求める
export function pickGround(m, nx, ny) {
  const C = m.camInfo;
  if (!C) return null;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = norm(sub(C.target, C.eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const t = Math.tan(C.fovy / 2);
  const d = [0, 1, 2].map((i) => f[i] + r[i] * nx * t * C.aspect + u[i] * ny * t);
  let y = 0, hit = null;
  for (let k = 0; k < 3; k++) { // 土手などの高さに合わせて2回ほど引き直す
    if (d[1] >= 0) return null;
    const s = (y - C.eye[1]) / d[1];
    hit = [C.eye[0] + d[0] * s, C.eye[2] + d[2] * s];
    y = cellH(m, Math.floor(hit[0]), Math.floor(hit[1]));
  }
  return hit;
}
void SW; void SH; void textSprite;
