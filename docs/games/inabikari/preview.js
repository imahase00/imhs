// イナビカリ: デザイン確認ページ（マップと必殺技の演出）
// tools/build-inabikari-preview.mjs で1枚のHTMLにまとめて使う。

import { MAPS, T } from './maps.js';
import { LOOKS } from './sprites.js';
import { TECHS, playTech, FRAME } from './fx.js';
import { MAPS3D, buildMap3D, drawMap3D, pickGround } from './world3d.js';
import { createMatch } from './match.js';

const $ = (s) => document.querySelector(s);
const state = { tab: 'maps', map: 0, tone: null, scale: 2 };
let M = null;
let match = null;
const hero = { x: 0, y: 0, dir: 'down', f: 0, path: [], t: 0, goal: null };

// --- タブ ---
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => setTab(b.dataset.tab);
function setTab(t) {
  state.tab = t;
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === t));
  $('#maps').hidden = t !== 'maps';
  $('#techs').hidden = t !== 'techs';
  $('#match').hidden = t !== 'match';
  if (t === 'techs') techUI();
  if (t === 'match' && !match) { match = createMatch($('#match .mframe')); window.__match = match; $('#m-reset').onclick = () => match.reset(); }
}

// --- マップ ---
const mapList = $('#map-list');
MAPS3D.forEach((m, i) => {
  const b = document.createElement('button');
  b.textContent = `${i + 1}. ${m.name}`;
  b.onclick = () => openMap(i);
  mapList.append(b);
});
$('#t-scale').onchange = (e) => { state.scale = Number(e.target.value); sizeCanvas(); };
$('#t-tone').onchange = (e) => { state.tone = e.target.value || null; openMap(state.map, true); };

function openMap(i, keepHero = false) {
  state.map = i;
  [...mapList.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  const def = { ...MAPS3D[i] };
  if (state.tone) def.tone = state.tone;
  M = buildMap3D(def, MAPS);
  if (!keepHero) { hero.x = (M.def.start[0] + 0.5) * T; hero.y = (M.def.start[1] + 0.9) * T; hero.path = []; hero.goal = null; }
  $('#map-note').textContent = M.def.note;
  say('');
  sizeCanvas();
}

const gl = $('#map-gl');
const ov = $('#map-overlay');
const octx = ov.getContext('2d');
function sizeCanvas() {
  gl.width = FRAME.W; gl.height = FRAME.BOT;
  for (const c of [gl, ov]) { c.style.width = `${FRAME.W * state.scale}px`; c.style.height = `${FRAME.BOT * state.scale}px`; }
  ov.width = FRAME.W * state.scale; ov.height = FRAME.BOT * state.scale;
}
function say(text) { $('#map-msg').textContent = text; $('#map-msg').hidden = !text; }

// 道のり（マス単位の幅優先探索）。goalIsSolid のときは、そのマスの隣まで
function findPath(sx, sy, gx, gy, goalIsSolid = false) {
  const ok = (x, y) => !!M.walk[y]?.[x];
  const key = (x, y) => y * M.W + x;
  const prev = new Map([[key(sx, sy), null]]);
  const q = [[sx, sy]];
  let end = null;
  while (q.length) {
    const [x, y] = q.shift();
    if ((x === gx && y === gy) || (goalIsSolid && Math.abs(x - gx) + Math.abs(y - gy) === 1)) { end = [x, y]; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!ok(nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]);
      q.push([nx, ny]);
    }
  }
  if (!end) return null;
  const out = [];
  let cur = end;
  while (cur) { out.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
  return out.slice(1);
}

// --- 操作 ---
// ・画面を押したまま引っぱる: 押した所が仮想スティックの中心。引いた向きへ歩く（大きく引くと走る）
// ・短くタップ: 地面ならそこへ歩く。人や出入口ならそばまで歩いて話しかける／調べる
// ・PC: 矢印キー / WASD で歩く、Z・Enter・スペースで目の前の人に話しかける
const STICK_R = 28; // 画面の下の画面のドット単位（表示では拡大される）
let stick = null;
const input = { x: 0, y: 0 };
const toLocal = (e) => { const r = ov.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * FRAME.W, ((e.clientY - r.top) / r.height) * FRAME.BOT]; };
ov.addEventListener('pointerdown', (e) => {
  if (stick) return;
  const [x, y] = toLocal(e);
  stick = { id: e.pointerId, ox: x, oy: y, x, y, t: performance.now(), moved: 0 };
  ov.setPointerCapture?.(e.pointerId);
});
ov.addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const [x, y] = toLocal(e);
  stick.x = x; stick.y = y;
  let dx = x - stick.ox, dy = y - stick.oy;
  const d = Math.hypot(dx, dy);
  stick.moved = Math.max(stick.moved, d);
  if (d > STICK_R) { dx = (dx / d) * STICK_R; dy = (dy / d) * STICK_R; }
  const k = d < 4 ? 0 : 1;
  input.x = (k * dx) / STICK_R; input.y = (k * dy) / STICK_R;
  if (stick.moved > 6) { hero.path = []; hero.goal = null; }
});
const endStick = (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const tap = stick.moved < 6 && performance.now() - stick.t < 350;
  const [x, y] = [stick.ox, stick.oy];
  stick = null; input.x = 0; input.y = 0;
  if (tap && e.type === 'pointerup') onTap(x, y);
};
ov.addEventListener('pointerup', endStick);
ov.addEventListener('pointercancel', endStick);

function spotAt(tx, ty) { return M.def.spots.find((s) => Math.abs(s.x - tx) <= (s.kind === 'npc' ? 1 : 0) && Math.abs(s.y - ty) <= 1); }
function onTap(x, y) {
  const hit = pickGround(M, (x / FRAME.W) * 2 - 1, 1 - (y / FRAME.BOT) * 2);
  if (!hit) return;
  // 人は板として立っているので、足元より少し上を押しても当たるようにする
  const tx = Math.floor(hit[0]), ty = Math.floor(hit[1]);
  const sp = spotAt(tx, ty) ?? spotAt(tx, ty + 1);
  const sx = Math.floor(hero.x / T), sy = Math.floor(hero.y / T);
  if (sp) {
    const path = findPath(sx, sy, sp.x, sp.y, !M.walk[sp.y]?.[sp.x] || sp.kind === 'npc');
    if (path) { hero.path = path; hero.goal = sp; }
    return;
  }
  const path = findPath(sx, sy, tx, ty);
  if (path) { hero.path = path; hero.goal = null; say(''); }
}
function arrive(sp) {
  if (sp.kind === 'npc') say(`${sp.label}に話しかけた（ここに会話が出ます）`);
  else say(`${sp.label}（ここで場面が切り替わります）`);
}

const keys = new Set();
addEventListener('keydown', (e) => {
  if (state.tab !== 'maps') return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); e.preventDefault(); hero.path = []; hero.goal = null; }
  if (['z', 'enter', ' '].includes(k)) { e.preventDefault(); talk(); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function talk() {
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hero.dir];
  const fx = Math.floor(hero.x / T) + d[0], fy = Math.floor((hero.y - 2) / T) + d[1];
  const sp = M.def.spots.find((s) => s.kind === 'npc' && Math.abs(s.x - fx) + Math.abs(s.y - fy) <= 1);
  if (sp) arrive(sp);
}

function stepHero(dt) {
  let vx = 0, vy = 0, run = false;
  if (stick && stick.moved > 6) { vx = input.x; vy = input.y; run = Math.hypot(vx, vy) > 0.85; }
  else {
    vx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
    vy = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
  }
  if (!vx && !vy && hero.path.length) {
    const [tx, ty] = hero.path[0];
    const gx = (tx + 0.5) * T, gy = (ty + 0.9) * T;
    const dx = gx - hero.x, dy = gy - hero.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { hero.x = gx; hero.y = gy; hero.path.shift(); if (!hero.path.length && hero.goal) { const g = hero.goal; hero.goal = null; face(g); arrive(g); } }
    else { vx = dx / d; vy = dy / d; }
  }
  const len = Math.hypot(vx, vy);
  if (len > 0.05) {
    const nx0 = vx / Math.max(1, len), ny0 = vy / Math.max(1, len);
    const sp = (run ? 110 : 72) * dt * Math.min(1, Math.max(0.5, len));
    hero.dir = Math.abs(nx0) > Math.abs(ny0) ? (nx0 < 0 ? 'left' : 'right') : ny0 < 0 ? 'up' : 'down';
    const ok = (x, y) => M.walk[Math.floor((y - 2) / T)]?.[Math.floor((x - 4) / T)] && M.walk[Math.floor((y - 2) / T)]?.[Math.floor((x + 4) / T)];
    const nx = hero.x + nx0 * sp, ny = hero.y + ny0 * sp;
    if (ok(nx, hero.y)) hero.x = nx;
    if (ok(hero.x, ny)) hero.y = ny;
    hero.t += dt * (run ? 1.5 : 1);
    hero.f = Math.floor(hero.t * 6) + 1;
  } else hero.f = 0;
}
function face(sp) {
  const dx = sp.x + 0.5 - hero.x / T, dy = sp.y + 0.9 - hero.y / T;
  hero.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}

// 確認用: マスが画面のどこに映っているか（0〜1）
window.__ibScreenOf = (tx, ty) => {
  for (let y = 0; y < FRAME.BOT; y += 2) for (let x = 0; x < FRAME.W; x += 2) {
    const h = pickGround(M, (x / FRAME.W) * 2 - 1, 1 - (y / FRAME.BOT) * 2);
    if (h && Math.floor(h[0]) === tx && Math.floor(h[1]) === ty) return [x / FRAME.W, y / FRAME.BOT];
  }
  return null;
};
const heroLook = { ...LOOKS.yoneno, team: 'student' };
function drawMapFrame(dt) {
  if (!M) return;
  stepHero(dt);
  const people = [{ x: hero.x, y: hero.y, L: heroLook, dir: hero.dir, pose: hero.f ? 'walk' : 'stand', f: hero.f }];
  for (const sp of M.def.spots) if (sp.who) {
    const L = { ...LOOKS[sp.who], team: LOOKS[sp.who].team === 'suit' ? 'suit' : 'student' };
    people.push({ x: (sp.x + 0.5) * T, y: (sp.y + 0.9) * T, L, dir: 'down', pose: 'stand', f: 0 });
  }
  drawMap3D(gl, M, people);
  // 仮想スティックと行き先の印
  const s = state.scale;
  octx.clearRect(0, 0, ov.width, ov.height);
  if (stick && stick.moved > 6) {
    octx.lineWidth = 2 * s;
    octx.strokeStyle = 'rgba(255,255,255,0.7)'; octx.fillStyle = 'rgba(0,0,0,0.25)';
    octx.beginPath(); octx.arc(stick.ox * s, stick.oy * s, STICK_R * s, 0, Math.PI * 2); octx.fill(); octx.stroke();
    octx.fillStyle = 'rgba(255,255,255,0.85)';
    octx.beginPath(); octx.arc((stick.ox + input.x * STICK_R) * s, (stick.oy + input.y * STICK_R) * s, 9 * s, 0, Math.PI * 2); octx.fill();
  }
}

// --- 必殺技 ---
let techBuilt = false;
let current = null;
function techUI() {
  if (techBuilt) return;
  techBuilt = true;
  const list = $('#tech-list');
  let group = null;
  TECHS.forEach((t, i) => {
    if (t.school !== group) {
      group = t.school;
      const h = document.createElement('h3');
      h.textContent = group;
      list.append(h);
    }
    const b = document.createElement('button');
    b.innerHTML = `<b>${t.name}</b><small>${t.reading}・${t.userName}・${t.kind}</small>`;
    b.onclick = () => play(i);
    list.append(b);
  });
  $('#tech-replay').onclick = () => current != null && play(current);
  $('#tech-slow').onchange = (e) => { speed = e.target.checked ? 0.35 : 1; };
  play(0);
}
let speed = 1;
let player = null;
function play(i) {
  frozen = false;
  current = i;
  [...$('#tech-list').querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  const t = TECHS[i];
  $('#tech-info').textContent = `${t.name}（${t.reading}）― ${t.userName}／${t.kind}：${t.desc}`;
  player = playTech(t, $('#tech-canvas'));
}
// 確認用: 再生を止め、はじめから t 秒まで進めた絵を返す
let frozen = false;
window.__ibSeek = (sec) => {
  frozen = true;
  player = playTech(TECHS[current], $('#tech-canvas'));
  for (let x = 0; x < sec; x += 1 / 60) player.step(1 / 60);
  return $('#tech-canvas').toDataURL();
};

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.tab === 'maps') drawMapFrame(dt);
  else if (state.tab === 'match') match?.step(dt);
  else if (player && !frozen) player.step(dt * speed);
  requestAnimationFrame(loop);
}

document.fonts?.load('16px DotGothic16').finally(() => {
  openMap(0);
  requestAnimationFrame(loop);
});
