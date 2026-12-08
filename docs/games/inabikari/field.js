// イナビカリ: 町を歩く（3Dのマップ・主人公・人・出入口・操作）
// 操作:
//  ・画面を押したまま引っぱる → 押した所が仮想スティックの中心。引いた向きへ歩く（大きく引くと走る）
//  ・短くタップ → 地面ならそこへ歩く。人・物・扉ならそばまで歩いて話しかける／調べる／入る
//  ・PC: 矢印キー / WASD で歩く、Z・Enter・スペースで目の前の人に話しかける
import { MAPS, T } from './maps.js';
import { LOOKS } from './sprites.js';
import { MAPS3D, buildMap3D, drawMap3D, pickGround, projectPoint } from './world3d.js';
import { FRAME } from './fx.js';
import { PLACES, LINKS, SKY, EXTRA_LOOKS, LOOKS_AT } from './story.js';

const STICK_R = 28;
const cache = new Map();
export function placeMap(place, tone) {
  const key = `${place}:${tone}`;
  if (!cache.has(key)) {
    const P = PLACES[place];
    const d3 = MAPS3D[P.map3d];
    const def = { ...d3, tone };
    if (!P.indoor) def.bg = SKY[tone];
    cache.set(key, buildMap3D(def, MAPS));
  }
  return cache.get(key);
}

// kit: 部活の場面は練習着（ユニフォーム）、それ以外は制服（大人はそのまま）
export function lookOf(who, kit = false) {
  if (EXTRA_LOOKS[who]) return EXTRA_LOOKS[who];
  const base = LOOKS[who === 'boy' ? 'wakasugi' : who];
  if (!base) return null;
  if (base.team === 'suit') return base;
  return kit && who !== 'boy' ? base : { ...base, team: 'student' };
}

const dirTo = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');

/**
 * @param {HTMLCanvasElement} gl 3Dを描く下の画面
 * @param {HTMLCanvasElement} ov 操作を受ける透明な重ね
 * @param {{ onTalk(a), onLook(s), onLink(l), busy(): boolean }} hooks
 */
export function createField(gl, ov, hooks) {
  const octx = ov.getContext('2d');
  const F = { place: null, M: null, hero: { x: 0, y: 0, dir: 'down', f: 0, t: 0, path: [], goal: null }, actors: [], links: [], looks: [] };
  let stick = null;
  const input = { x: 0, y: 0 };
  const keys = new Set();

  F.enter = (place, x, y, dir, tone) => {
    F.place = place;
    F.M = placeMap(place, tone);
    F.links = LINKS.filter((l) => l.map === place);
    F.looks = LOOKS_AT[place] ?? [];
    const h = F.hero;
    h.x = (x + 0.5) * T; h.y = (y + 0.9) * T; h.dir = dir ?? 'down'; h.path = []; h.goal = null; h.f = 0;
    stick = null; input.x = input.y = 0; F.safe = [x, y];
  };
  F.kit = false;
  F.setActors = (list, kit = false) => { F.kit = kit; F.actors = list.map((a) => ({ ...a, L: lookOf(a.who, a.kit ?? kit) })); };
  F.cell = () => [Math.floor(F.hero.x / T), Math.floor((F.hero.y - 2) / T)];
  F.stop = () => { F.hero.path = []; F.hero.goal = null; stick = null; input.x = input.y = 0; keys.clear(); };

  let ignoreHero = true;
  const walkable = (x, y) => !!F.M.walk[y]?.[x] && !F.actors.some((a) => a.x === x && a.y === y && !a.hidden)
    && (ignoreHero || !(F.cell()[0] === x && F.cell()[1] === y));
  function findPath(sx, sy, gx, gy, adjacent = false) {
    const W = F.M.W;
    const key = (x, y) => y * W + x;
    const prev = new Map([[key(sx, sy), null]]);
    const q = [[sx, sy]];
    let end = null;
    while (q.length) {
      const [x, y] = q.shift();
      if ((x === gx && y === gy && !adjacent) || (adjacent && Math.abs(x - gx) + Math.abs(y - gy) === 1)) { end = [x, y]; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!walkable(nx, ny) || prev.has(key(nx, ny))) continue;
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
  F.findPath = findPath;

  // 台本で人を歩かせる: to はマス [x, y]、または 'hero'（主人公のとなりまで）。1秒に speed マス
  // leave: 去っていくとき。画面から見えなくなって2秒たったら、着くのを待たずに消して先へ進む
  F.addActor = (a) => { F.actors = F.actors.filter((q) => q.who !== a.who); F.actors.push({ ...a, L: lookOf(a.who, a.kit ?? F.kit) }); };
  F.removeActor = (who) => { F.actors = F.actors.filter((q) => q.who !== who); };
  F.actor = (who) => F.actors.find((q) => q.who === who);
  const onScreen = (a) => {
    const p = projectPoint(F.M, (a.fx ?? a.x) + 0.5, 1, (a.fy ?? a.y) + 0.9, FRAME.W, FRAME.BOT);
    return !!p && p[0] > -12 && p[0] < FRAME.W + 12 && p[1] > -8 && p[1] < FRAME.BOT + 40;
  };
  F.moveActor = (who, to, speed = 3.2, leave = false) => new Promise((resolve) => {
    const a = F.actor(who);
    if (!a) { resolve(); return; }
    ignoreHero = false;
    const hero = to === 'hero';
    const [tx, ty] = hero ? F.cell() : to;
    a.hidden = true; // 自分のマスを空けて道を探す
    // 主人公のところへは、なるべく横に並ぶ（上下に重なって見えないように）
    let path = null;
    if (hero) for (const [dx, dy] of [[-1, 0], [1, 0]]) { path ??= walkable(tx + dx, ty + dy) ? findPath(a.x, a.y, tx + dx, ty + dy) : null; }
    path ??= findPath(a.x, a.y, tx, ty, hero) ?? [];
    a.hidden = false;
    ignoreHero = true;
    let i = 0, fx = a.x, fy = a.y, t = 0, offT = 0;
    const tick = () => {
      if (leave) { offT = onScreen(a) ? 0 : offT + 1 / 60; if (offT >= 2) { F.removeActor(who); resolve(); return; } }
      if (i >= path.length) {
        a.fx = a.fy = undefined; a.f = 0;
        if (hero) a.dir = dirTo(F.hero.x / T - (a.x + 0.5), F.hero.y / T - (a.y + 0.9));
        resolve(); return;
      }
      const [nx, ny] = path[i];
      t += 1 / 60 * speed;
      a.dir = dirTo(nx - fx, ny - fy);
      const k = Math.min(1, t);
      a.fx = fx + (nx - fx) * k; a.fy = fy + (ny - fy) * k; a.f = Math.floor(performance.now() / 160) % 4 + 1;
      if (k >= 1) { fx = nx; fy = ny; a.x = nx; a.y = ny; t = 0; i++; }
      requestAnimationFrame(tick);
    };
    tick();
  });
  // 止められた出口から、最後にいた出口の外のマスへ戻す
  F.backOff = () => { if (F.safe) F.placeHero(F.safe[0], F.safe[1]); };
  F.placeHero = (x, y, dir) => { const h = F.hero; h.x = (x + 0.5) * T; h.y = (y + 0.9) * T; h.dir = dir ?? h.dir; h.path = []; h.goal = null; };

  // タップした所にあるもの: 人 → 調べる物 → 扉 → 出口
  function thingAt(tx, ty) {
    const near = (x, y, r = 0) => Math.abs(x - tx) <= r && (ty === y || ty === y - 1);
    const a = F.actors.find((q) => near(q.x, q.y));
    if (a) return { kind: 'actor', a, x: a.x, y: a.y, solid: true };
    const s = F.looks.find((q) => (q.at[0] === tx && q.at[1] === ty) || (q.area && tx >= q.area[0] && tx < q.area[0] + q.area[2] && ty >= q.area[1] && ty < q.area[1] + q.area[3]));
    if (s) return { kind: 'look', s, x: s.at[0], y: s.at[1], solid: !F.M.walk[s.at[1]]?.[s.at[0]] };
    const d = F.links.find((l) => l.kind === 'door' && Math.abs(l.at[0] - tx) <= 1 && Math.abs(l.at[1] - ty) <= 1);
    if (d) return { kind: 'link', l: d, x: d.at[0], y: d.at[1], solid: true };
    return null;
  }
  function onTap(sx, sy) {
    const hit = pickGround(F.M, (sx / FRAME.W) * 2 - 1, 1 - (sy / FRAME.BOT) * 2);
    if (!hit) return;
    const tx = Math.floor(hit[0]), ty = Math.floor(hit[1]);
    const [hx, hy] = F.cell();
    // 人は板として立っているので、足元より少し上を押しても当たるようにする
    const thing = thingAt(tx, ty) ?? thingAt(tx, ty + 1);
    if (thing) {
      const next = Math.abs(hx - thing.x) + Math.abs(hy - thing.y) === (thing.solid ? 1 : 0);
      if (next) { arrive(thing); return; }
      const path = findPath(hx, hy, thing.x, thing.y, thing.solid);
      if (path) { F.hero.path = path; F.hero.goal = thing; }
      return;
    }
    const path = findPath(hx, hy, tx, ty);
    if (path) { F.hero.path = path; F.hero.goal = null; }
  }
  function arrive(thing) {
    const h = F.hero;
    h.dir = dirTo(thing.x + 0.5 - h.x / T, thing.y + 0.9 - h.y / T);
    if (thing.kind === 'actor') { thing.a.dir = dirTo(h.x / T - (thing.x + 0.5), h.y / T - (thing.y + 0.9)); hooks.onTalk(thing.a); }
    else if (thing.kind === 'look') hooks.onLook(thing.s);
    else hooks.onLink(thing.l);
  }
  // 目の前（向いている方向の隣のマス）にあるもの
  function front() {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[F.hero.dir];
    const [hx, hy] = F.cell();
    return thingAt(hx + d[0], hy + d[1]);
  }

  const toLocal = (e) => { const r = ov.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * FRAME.W, ((e.clientY - r.top) / r.height) * FRAME.BOT]; };
  ov.addEventListener('pointerdown', (e) => {
    if (stick || !F.M || hooks.busy()) return;
    const [x, y] = toLocal(e);
    stick = { id: e.pointerId, ox: x, oy: y, t: performance.now(), moved: 0 };
    ov.setPointerCapture?.(e.pointerId);
  });
  ov.addEventListener('pointermove', (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    const [x, y] = toLocal(e);
    let dx = x - stick.ox, dy = y - stick.oy;
    const d = Math.hypot(dx, dy);
    stick.moved = Math.max(stick.moved, d);
    if (d > STICK_R) { dx = (dx / d) * STICK_R; dy = (dy / d) * STICK_R; }
    const k = d < 4 ? 0 : 1;
    input.x = (k * dx) / STICK_R; input.y = (k * dy) / STICK_R;
    if (stick.moved > 6) { F.hero.path = []; F.hero.goal = null; }
  });
  const endStick = (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    const tap = stick.moved < 6 && performance.now() - stick.t < 350;
    const [x, y] = [stick.ox, stick.oy];
    stick = null; input.x = 0; input.y = 0;
    if (tap && e.type === 'pointerup' && !hooks.busy()) onTap(x, y);
  };
  ov.addEventListener('pointerup', endStick);
  ov.addEventListener('pointercancel', endStick);
  F.key = (e, down) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      e.preventDefault();
      if (down) { keys.add(k); F.hero.path = []; F.hero.goal = null; } else keys.delete(k);
      return true;
    }
    if (down && ['z', 'enter', ' '].includes(k)) { e.preventDefault(); const t = front(); if (t) arrive(t); return true; }
    return false;
  };
  addEventListener('blur', () => keys.clear());

  // 出口の範囲に入ったか
  const inRect = ([x, y, w, h], cx, cy) => cx >= x && cx < x + w && cy >= y && cy < y + h;
  F.step = (dt) => {
    const h = F.hero;
    if (!F.M || hooks.busy()) { h.f = 0; return; }
    let vx = 0, vy = 0, run = false;
    if (stick && stick.moved > 6) { vx = input.x; vy = input.y; run = Math.hypot(vx, vy) > 0.85; }
    else {
      vx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      vy = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
    }
    const manual = !!(vx || vy);
    if (!manual && h.path.length) {
      const [tx, ty] = h.path[0];
      const gx = (tx + 0.5) * T, gy = (ty + 0.9) * T;
      const dx = gx - h.x, dy = gy - h.y, d = Math.hypot(dx, dy);
      if (d < 1.5) {
        h.x = gx; h.y = gy; h.path.shift();
        if (!h.path.length && h.goal) { const g = h.goal; h.goal = null; h.f = 0; arrive(g); return; }
      } else { vx = dx / d; vy = dy / d; }
    }
    const len = Math.hypot(vx, vy);
    if (len > 0.05) {
      const nx0 = vx / Math.max(1, len), ny0 = vy / Math.max(1, len);
      const sp = (run ? 110 : 72) * dt * Math.min(1, Math.max(0.5, len));
      h.dir = dirTo(nx0, ny0);
      const ok = (x, y) => [x - 4, x + 4].every((px) => walkable(Math.floor(px / T), Math.floor((y - 2) / T)));
      const nx = h.x + nx0 * sp, ny = h.y + ny0 * sp;
      let moved = false;
      if (ok(nx, h.y)) { h.x = nx; moved = true; }
      if (ok(h.x, ny)) { h.y = ny; moved = true; }
      h.t += dt * (run ? 1.5 : 1);
      h.f = Math.floor(h.t * 6) + 1;
      // 扉に向かって押しているとき（自分で歩いているときだけ）
      if (manual && !moved) { const t = front(); if (t?.kind === 'link') { F.stop(); arrive(t); return; } }
    } else h.f = 0;
    const [cx, cy] = F.cell();
    const ex = F.links.find((l) => l.kind === 'exit' && inRect(l.rect, cx, cy));
    if (!ex) F.safe = [cx, cy];
    if (ex && (manual || h.path.length === 0)) { F.stop(); hooks.onLink(ex); }
  };

  F.draw = () => {
    if (!F.M) return;
    const h = F.hero;
    const people = [{ x: h.x, y: h.y, L: lookOf('yoneno', F.kit), dir: h.dir, pose: h.f ? 'walk' : 'stand', f: h.f }];
    for (const a of F.actors) if (a.L && !a.hidden) people.push({ x: ((a.fx ?? a.x) + 0.5) * T, y: ((a.fy ?? a.y) + 0.9) * T, L: a.L, dir: a.dir ?? 'down', pose: a.f ? 'walk' : 'stand', f: a.f ?? 0 });
    drawMap3D(gl, F.M, people, { focus: people[0] });
    octx.clearRect(0, 0, ov.width, ov.height);
    const s = ov.width / FRAME.W;
    if (stick && stick.moved > 6) {
      octx.lineWidth = 2 * s;
      octx.strokeStyle = 'rgba(255,255,255,0.7)'; octx.fillStyle = 'rgba(0,0,0,0.25)';
      octx.beginPath(); octx.arc(stick.ox * s, stick.oy * s, STICK_R * s, 0, Math.PI * 2); octx.fill(); octx.stroke();
      octx.fillStyle = 'rgba(255,255,255,0.85)';
      octx.beginPath(); octx.arc((stick.ox + input.x * STICK_R) * s, (stick.oy + input.y * STICK_R) * s, 9 * s, 0, Math.PI * 2); octx.fill();
    }
  };
  // テスト用: マスが画面のどこに映っているか（下の画面の 0〜1）
  F.screenOf = (tx, ty) => {
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < FRAME.BOT; y += 2) for (let x = 0; x < FRAME.W; x += 2) {
      const hh = pickGround(F.M, (x / FRAME.W) * 2 - 1, 1 - (y / FRAME.BOT) * 2);
      if (hh && Math.floor(hh[0]) === tx && Math.floor(hh[1]) === ty) { sx += x; sy += y; n++; }
    }
    return n ? [sx / n / FRAME.W, sy / n / FRAME.BOT] : null; // そのマスが映っている範囲のまん中
  };
  return F;
}
