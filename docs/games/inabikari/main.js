// イナビカリ: 本体（起動・セーブ・タイトル・町を歩く・台本の進行）
import { FRAME } from './fx.js';
import { MAPS } from './maps.js';
import { sprite, SW, SH, FOOT } from './sprites.js';
import { MAPS3D } from './world3d.js';
import { STEPS, MEMBERS, FIRST_STEP, FIRST_POS, LINKS, PLACES, ZENNO } from './story.js';
import { createField, lookOf } from './field.js';
import { drawFieldTop, drawTalkTop, drawTitleTop } from './top.js';
import { textSprite } from './px.js';
import { createTalkText, plainLen } from './talk.js';
import { GAME_ID, SCHEMA, newSave, upgrade, summary } from './save-schema.js';
import { loadSave, writeSave, holdGameLock, ConflictError } from '../../shared/storage.js';
import { getAudioSettings } from '../../shared/settings.js';
import { initServiceWorker } from '../../shared/sw-client.js';
import { sfx, unlockAudio, setSfx } from './sound.js';
import { createMatch, MINI, ZENNO_PRACTICE } from './match.js';
import { makeGate } from './bg-gate.js';

const $ = (s) => document.querySelector(s);
const topCv = $('#top'), gl = $('#gl'), sceneCv = $('#scene'), ov = $('#ov'), ui = $('#ui');
const tctx = topCv.getContext('2d'), sctx = sceneCv.getContext('2d');
const talkText = createTalkText($('#talk')), capEl = $('#cap');
tctx.imageSmoothingEnabled = false; sctx.imageSmoothingEnabled = false;
ov.width = FRAME.W * 2; ov.height = FRAME.BOT * 2;

let save = null, rev = null, blocked = false;
let mode = 'boot'; // boot | title | field | match
let match = null;   // 試合中の試合
let busy = 0;
let msg = null;      // 会話 { kind, who, text, face, shown, done, resolve }
let caption = null;  // 暗転中の文字 { text, t, resolve }
let toast = null;    // 上の画面の一言 { text, t }
let asking = null;   // はい・いいえを選んでいる問い
const scene = { bg: null, fg: null, actors: [], ball: null, bus: null, fade: 0, shake: 0 };

const IMG = {};
function loadImg(name, src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => { IMG[name] = i; res(); }; i.onerror = () => res(); i.src = src; });
}

// --- 町 ---
const field = createField(gl, ov, {
  busy: () => busy > 0 || mode !== 'field' || !!msg || !!caption,
  onTalk: (a) => talkTo(a),
  onLook: (s) => lookAt(s),
  onLink: (l) => useLink(l),
});
const step = () => STEPS[save.step];
function defaultTone(place) {
  const d3 = MAPS3D[PLACES[place].map3d];
  return d3.tone ?? MAPS[d3.base]?.tone ?? 'day';
}
const toneOf = (place) => step().tone?.[place] ?? defaultTone(place);
let warps = 0;
function enterPlace(place, x, y, dir) {
  field.enter(place, x, y, dir, toneOf(place));
  save.place = place; save.x = x; save.y = y; save.dir = dir;
  refreshActors();
  warps++;
}
function refreshActors() {
  const st = step();
  const list = (st.actors?.[field.place] ?? []).map((a) => ({ ...a, mark: !!st.count?.of.includes(a.who) && !save.flags[`t:${save.step}:${a.who}`] }));
  field.setActors(list, !!st.kit?.includes(field.place));
}
function setStep(id) {
  save.step = id;
  refreshActors();
  // 時間帯が変わったら、いまいる場所を描き直す
  const [x, y] = field.cell();
  if (field.M && field.M.def.tone !== toneOf(field.place)) field.enter(field.place, x, y, field.hero.dir, toneOf(field.place));
}

// --- 台本 ---
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
function tween(dur, fn) {
  return new Promise((res) => {
    const t0 = performance.now();
    const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1000 / dur); fn(k); if (k < 1) requestAnimationFrame(tick); else res(); };
    tick();
  });
}
function say(kind, who, text, face) {
  return new Promise((resolve) => { msg = { kind, who, text, face, shown: 0, done: false, resolve }; });
}
function advance() {
  unlockAudio();
  if (caption) { if (caption.t > 0.4) { const r = caption.resolve; caption = null; r(); } return; }
  if (!msg) return;
  if (!msg.done) { msg.shown = 999; msg.done = true; return; }
  const r = msg.resolve; msg = null; sfx('next'); r();
}
const norm = (s) => (Array.isArray(s) ? s : s ? [s] : []);
async function run(cmds) {
  busy++;
  field.stop();
  try { for (const c of norm(cmds)) await exec(c); }
  finally { busy--; }
  if (!busy) await checkEnter();
}
// はい・いいえ（下の画面にボタンを出す）
function choose(text) {
  return new Promise((resolve) => {
    asking = text;
    const pick = (v) => { asking = null; ui.replaceChildren(); resolve(v); };
    confirmBox(text, () => pick(true), () => pick(false));
  });
}
async function exec(c) {
  if (c.say) return say('say', c.say, c.t, c.face);
  if (c.think) return say('think', c.think, c.t, c.face);
  if (c.sys) return say('sys', null, c.sys);
  if (c.caption) { scene.fade = 1; return new Promise((resolve) => { caption = { text: c.caption, t: 0, resolve }; }); }
  if (c.fade) return tween(0.35, (k) => { scene.fade = c.fade === 'out' ? k : 1 - k; });
  if ('bg' in c) {
    scene.bg = c.bg ? IMG[`bg-${c.bg}`] ?? null : null;
    scene.fg = c.bg ? IMG[`bg-${c.bg}-front`] ?? null : null; // 人より奥、バスより手前（塀など）
    scene.actors = (c.actors ?? []).map((a) => ({ ...a, L: lookOf(a.who, a.kit ?? !!c.kit), f: 0 }));
    scene.ball = null; scene.bus = null;
    return;
  }
  if (c.bgmove) return bgWalk(scene.actors.find((a) => a.who === c.bgmove), c.to, c.speed);
  if (c.ask) { const yes = await choose(c.ask); for (const x of norm(yes ? c.yes : c.no)) await exec(x); return; }
  if (c.warp) return enterPlace(...c.warp);
  if (c.step) return setStep(c.step);
  if (c.set) { save.flags[c.set] = true; return; }
  if (c.sfx) return sfx(c.sfx);
  if (c.wait) return sleep(c.wait);
  if (c.anim) return ANIMS[c.anim]?.();
  if (c.gather) return gather();
  if (c.match) return playMatch(c);
  // 町の上の人の出入り
  if (c.actor) return field.addActor(c.actor);
  if (c.remove) return field.removeActor(c.remove);
  if (c.move) return field.moveActor(c.move, c.to, c.speed, c.leave);
  if (c.turn) { const a = field.actor(c.turn); if (a) a.dir = c.dir; return; }
  if (c.hero) return field.placeHero(...c.hero);
  if (c.savePrompt) return savePrompt(c.savePrompt);
}
// 出来事: 場面に入ったとき（場面ごと・場所ごとに1回）
async function checkEnter() {
  for (let guard = 0; guard < 5; guard++) {
    const st = step();
    const sc = st.enter?.[field.place];
    const key = `e:${save.step}:${field.place}`;
    if (!sc || save.flags[key]) return;
    save.flags[key] = true;
    await run(sc);
    if (busy) return;
  }
}
async function talkTo(a) {
  const st = step();
  const sc = a.talk ?? st.talk?.[a.who] ?? [{ say: a.who, t: '……' }];
  const key = `t:${save.step}:${a.who}`;
  const first = !save.flags[key];
  if (st.count?.of.includes(a.who)) save.flags[key] = true;
  await run(sc);
  if (first && st.count) {
    refreshActors();
    if (st.count.of.every((w) => save.flags[`t:${save.step}:${w}`]) && st.done) await run(st.done);
  }
}
async function lookAt(s) {
  const st = step();
  await run(st.lookOverride?.[s.label] ?? s.say);
}
async function useLink(l) {
  if (busy) return;
  const st = step();
  const lock = st.lock?.[l.label];
  if (lock) { if (l.kind === 'exit') field.backOff(); await run([typeof lock === 'string' ? { think: 'yoneno', t: lock } : lock]); return; }
  sfx('door');
  const [to, x, y, dir] = l.to;
  const leave = st.leave?.[to];
  busy++;
  try {
    if (leave) {
      const w = warps;
      for (const c of norm(leave)) await exec(c);
      if (warps !== w) return;
    }
    await tween(0.25, (k) => { scene.fade = k; });
    enterPlace(to, x, y, dir);
    await tween(0.25, (k) => { scene.fade = 1 - k; });
  } finally {
    busy--;
    if (!busy) await checkEnter();
  }
}
// 試合: 勝つまでくり返す（負けたら lose の台本を流して、説明なしでもう一度）。台本で進む試合（負けイベント）は1回で先へ
const MATCHES = { mini: MINI, zenno: ZENNO_PRACTICE };
async function playMatch(c) {
  const box = $('#match');
  for (let first = true; ; first = false) {
    const res = await new Promise((resolve) => {
      box.hidden = false; mode = 'match';
      match = createMatch(box, { ...MATCHES[c.match], tutorial: first, onEnd: resolve });
    });
    match.destroy(); match = null; box.hidden = true; mode = 'field';
    if (res.win || res.done) return;
    for (const x of norm(c.lose)) await exec(x);
  }
}
// 部員紹介のあと、みんながグラウンドのまん中に集まる
function gather() {
  enterPlace('school', 15, 20, 'up');
  const spots = [[12, 18], [13, 17], [14, 17], [16, 17], [17, 17], [18, 18], [11, 19], [19, 19], [13, 18], [17, 18]];
  field.setActors(MEMBERS.map((who, i) => ({ who, x: spots[i][0], y: spots[i][1], dir: 'down' })), true);
}

// 一枚絵の上の動き
// 人を (x, y) まで歩かせる（speed: 1秒に進む点の数）
async function bgWalk(a, [x1, y1], speed = 50) {
  if (!a) return;
  const x0 = a.x, y0 = a.y, dx = x1 - x0, dy = y1 - y0;
  a.hidden = false;
  a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  await tween(Math.max(0.2, Math.hypot(dx, dy) / speed), (k) => { a.x = x0 + dx * k; a.y = y0 + dy * k; a.f = k < 1 ? Math.floor(k * Math.hypot(dx, dy) / 6) % 4 + 1 : 0; });
}
const ANIMS = {
  // 試合の日（校門の一枚絵）: 黒いバスが校門の外の道を走ってきて止まり、全能学園の11人が降りて校門をくぐってくる
  async busArrive() {
    scene.bus = { x: -200, y: 160, door: 0 };
    sfx('bus');
    await tween(2.6, (k) => { scene.bus.x = -200 + 177 * (1 - (1 - k) ** 3); });
    sfx('brake');
    await sleep(0.6);
    sfx('door'); scene.bus.door = 1;
    await sleep(0.4);
    const slots = [[120, 258], [80, 254], [160, 254], [200, 252], [40, 252], [28, 282], [64, 284], [100, 286], [140, 286], [176, 284], [212, 282]];
    const walks = ZENNO.map((who, i) => (async () => {
      await sleep(i * 0.36);
      const a = { who, x: scene.bus.x + 143, y: 214, dir: 'down', L: lookOf(who, true), f: 0 };
      scene.actors.push(a);
      await bgWalk(a, [a.x, 246], 45);
      await bgWalk(a, slots[i], 60);
      a.dir = 'down';
    })());
    await Promise.all(walks);
    await sleep(0.5);
  },
  async boyShot() {
    const boy = scene.actors.find((a) => a.who === 'boy');
    scene.ball = { x: boy.x - 10, y: boy.y - 2, trail: [] };
    await sleep(0.5);
    sfx('kick');
    const [x0, y0, x1, y1] = [scene.ball.x, scene.ball.y, 64, 164];
    await tween(0.45, (k) => {
      scene.ball.x = x0 + (x1 - x0) * k; scene.ball.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 18;
      scene.ball.trail.push([scene.ball.x, scene.ball.y]); if (scene.ball.trail.length > 10) scene.ball.trail.shift();
    });
    sfx('net'); scene.shake = 0.4;
    await sleep(0.6);
    scene.ball = null;
  },
  async boyLeave() {
    const boy = scene.actors.find((a) => a.who === 'boy');
    const x0 = boy.x; boy.dir = 'right';
    await tween(1.6, (k) => { boy.x = x0 + (280 - x0) * k; boy.f = Math.floor(k * 12) % 4 + 1; });
    boy.hidden = true;
  },
  async tireTraining() {
    const me = scene.actors.find((a) => a.who === 'yoneno');
    for (let i = 0; i < 3; i++) {
      scene.ball = { x: me.x, y: me.y - 18, trail: [] };
      sfx('kick');
      const tx = [70, 112, 158][i];
      await tween(0.3, (k) => { scene.ball.x = me.x + (tx - me.x) * k; scene.ball.y = me.y - 18 + (196 - me.y + 18) * k; });
      sfx('door');
      await tween(0.35, (k) => { scene.ball.x = tx + (me.x - tx) * k; scene.ball.y = 196 + (me.y - 18 - 196) * k; });
      me.f = 2; await sleep(0.2); me.f = 0;
    }
    scene.ball = null;
  },
};

// --- 上の画面の地図の ★: 目的の場所。別の場所なら、そこへ向かう出入口 ---
function starFor(target) {
  if (!target) return null;
  const [tm, tx, ty] = target;
  if (tm === field.place) return [tx, ty];
  const prev = new Map([[field.place, null]]);
  const q = [field.place];
  while (q.length) {
    const p = q.shift();
    if (p === tm) break;
    for (const l of LINKS.filter((k) => k.map === p)) if (!prev.has(l.to[0])) { prev.set(l.to[0], l); q.push(l.to[0]); }
  }
  let l = prev.get(tm);
  if (!l) return null;
  while (l.map !== field.place) l = prev.get(l.map);
  return l.at ?? [l.rect[0] + Math.floor(l.rect[2] / 2), l.rect[1] + Math.floor(l.rect[3] / 2)];
}

// --- 描く ---
function drawTop() {
  if (msg) { const face = drawTalkTop(tctx, msg); talkText({ ...msg, face }); return; }
  talkText(null);
  if (mode === 'title' || mode === 'boot') { drawTitleTop(tctx); return; }
  const st = step();
  const count = st.count ? { label: st.count.label, of: st.count.of.length, n: st.count.of.filter((w) => save.flags[`t:${save.step}:${w}`]).length } : null;
  drawFieldTop(tctx, {
    day: st.day, placeName: PLACES[field.place].name, M: field.M, actors: field.actors, hero: field.cell(),
    star: starFor(st.target), goal: st.goal, count, toast: toast?.text,
  });
}
function drawScene(dt) {
  sctx.clearRect(0, 0, FRAME.W, FRAME.BOT);
  if (mode === 'title' && IMG.cover) {
    const k = Math.max(FRAME.W / IMG.cover.width, FRAME.BOT / IMG.cover.height);
    const w = IMG.cover.width * k, h = IMG.cover.height * k;
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(IMG.cover, (FRAME.W - w) / 2, (FRAME.BOT - h) / 2, w, h);
    sctx.imageSmoothingEnabled = false;
  }
  if (scene.bg) {
    const sh = scene.shake > 0 ? Math.round((Math.random() - 0.5) * 6 * scene.shake) : 0;
    scene.shake = Math.max(0, scene.shake - dt);
    sctx.drawImage(scene.bg, sh, 0);
    if (scene.bus) drawBus(sctx, Math.round(scene.bus.x) + sh, scene.bus.y, scene.bus.door);
    if (scene.fg) sctx.drawImage(scene.fg, sh, 0);
    for (const a of [...scene.actors].sort((p, q) => p.y - q.y)) {
      if (a.hidden || !a.L) continue;
      const cv = sprite(a.L, a.dir ?? 'down', a.f ? 'walk' : 'stand', a.f ?? 0);
      sctx.fillStyle = 'rgba(20,10,0,0.35)';
      sctx.fillRect(Math.round(a.x) - 10, Math.round(a.y) - 2, 20, 4);
      sctx.drawImage(cv, Math.round(a.x - SW), Math.round(a.y - FOOT * 2), SW * 2, SH * 2);
    }
    const b = scene.ball;
    if (b) {
      b.trail?.forEach(([x, y], i) => { sctx.fillStyle = i % 2 ? '#ffb020' : '#ff5a1a'; const r = 2 + i * 0.6; sctx.fillRect(x - r, y - r, r * 2, r * 2); });
      sctx.fillStyle = '#1c1a22'; sctx.fillRect(Math.round(b.x) - 4, Math.round(b.y) - 4, 8, 8);
      sctx.fillStyle = '#f4f4f0'; sctx.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6);
    }
  }
  if (scene.fade > 0) { sctx.fillStyle = `rgba(0,0,0,${scene.fade})`; sctx.fillRect(0, 0, FRAME.W, FRAME.BOT); }
  // 暗転中の文字（読みやすい端末の文字で重ねる）
  if (caption) {
    caption.t += dt;
    if (capEl.dataset.text !== caption.text) { capEl.dataset.text = caption.text; capEl.textContent = caption.text; capEl.hidden = false; }
    if (caption.t > 1.4 + plainLen(caption.text) * 0.06) advance();
  } else if (!capEl.hidden) { capEl.hidden = true; capEl.dataset.text = ''; }
}

// 全能学園のバス（横から見た、黒くて金の線の大きなバス）
function drawBus(c, x, y, door) {
  const R = (px, py, w, h, col) => { c.fillStyle = col; c.fillRect(x + px, y + py, w, h); };
  R(4, 52, 172, 6, 'rgba(20,10,0,0.35)');
  R(0, 2, 176, 50, '#0e0e14'); R(2, 0, 170, 3, '#2a2a36'); R(0, 4, 176, 2, '#4a4a5c');
  for (let i = 0; i < 4; i++) { R(50 + i * 21, 10, 18, 15, '#2c3448'); R(52 + i * 21, 11, 5, 4, '#8a9ab8'); }
  R(6, 10, 40, 15, '#d8a930'); R(7, 11, 38, 13, '#0e0e14');
  R(136, 8, 14, 42, door ? '#05050a' : '#1a1a24'); R(137, 10, 12, 16, door ? '#05050a' : '#2c3448');
  R(154, 8, 20, 22, '#2c3448'); R(160, 10, 6, 6, '#a8b8d8');
  R(0, 30, 176, 3, '#d8a930'); R(0, 36, 176, 1, '#8a6a20');
  R(172, 38, 4, 5, '#fff0b0'); R(0, 40, 3, 4, '#c8303a');
  const t = textSprite('全能学園', 9, '#e8c050');
  c.drawImage(t, x + 26 - Math.round(t.width / 2), y + 17 - Math.round(t.height / 2));
  for (const wx of [30, 128]) { c.fillStyle = '#050507'; c.beginPath(); c.arc(x + wx, y + 50, 8, 0, Math.PI * 2); c.fill(); R(wx - 3, 47, 6, 6, '#6a6a78'); }
}

// --- 入力: 会話中はどこを押しても次へ ---
$('#game').addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (e.target.closest('button, a')) return;
  if (msg || caption) { e.preventDefault(); advance(); }
});
addEventListener('keydown', (e) => {
  if (msg || caption) { if (['z', 'enter', ' '].includes(e.key.toLowerCase())) { e.preventDefault(); advance(); } return; }
  if (mode === 'field' && !busy) field.key(e, true);
});
addEventListener('keyup', (e) => { if (mode === 'field') field.key(e, false); });

// --- タイトル ---
function button(text, onclick, cls = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; b.className = cls; b.onclick = () => { unlockAudio(); sfx('ok'); onclick(); };
  return b;
}
function showTitle(hasSave) {
  mode = 'title';
  ui.replaceChildren();
  const box = document.createElement('div');
  box.className = 'menu';
  if (hasSave) {
    const s = summary(save);
    const cont = button('つづきから', () => startGame(false));
    const small = document.createElement('small'); small.textContent = s.label;
    cont.append(small);
    box.append(cont);
  }
  box.append(button('はじめから', () => {
    if (!hasSave) { startGame(true); return; }
    confirmBox('はじめから遊びます。\nセーブするまでは、いまのセーブデータは消えません。', () => startGame(true), () => showTitle(true));
  }));
  ui.append(box);
}
function confirmBox(text, yes, no) {
  ui.replaceChildren();
  const box = document.createElement('div');
  box.className = 'menu';
  const p = document.createElement('p'); p.textContent = text;
  box.append(p, button('はい', yes), button('いいえ', no, 'ghost'));
  ui.append(box);
}
async function startGame(fresh) {
  ui.replaceChildren();
  if (fresh) save = newSave(FIRST_STEP, FIRST_POS);
  mode = 'field';
  scene.fade = 1;
  enterPlace(save.place, save.x, save.y, save.dir);
  await tween(0.4, (k) => { scene.fade = 1 - k; });
  await checkEnter();
}

// --- セーブ（手動だけ。勝手には保存しない。アプリを閉じたら、最後にセーブしたところから） ---
let saving = false, hasRecord = false, savedKey = null;
const progressKey = () => (save ? JSON.stringify([save.step, save.flags]) : null);
const unsaved = () => !!save && mode !== 'title' && mode !== 'boot' && progressKey() !== savedKey;
async function writeNow() {
  if (!save || blocked || saving) return false;
  if (!busy) { const [x, y] = field.cell(); if (field.M?.walk[y]?.[x]) { save.place = field.place; save.x = x; save.y = y; save.dir = field.hero.dir; } }
  saving = true;
  try {
    const snap = structuredClone(save);
    rev = await writeSave(GAME_ID, { schema: SCHEMA, data: snap, summary: summary(snap) }, rev);
    hasRecord = true; savedKey = JSON.stringify([snap.step, snap.flags]);
    return true;
  } catch (e) {
    if (e instanceof ConflictError) { blocked = true; fatal('データが更新されました', '別の画面でこのゲームのデータが更新されました。上書きを防ぐため、セーブを止めています。再読み込みしてください。'); }
    else { console.warn('save failed', e); }
    return false;
  } finally { saving = false; }
}
const saveQuestion = (lead) => `${lead}${hasRecord ? '\n（前のセーブは上書きされます）' : ''}`;
// 町でセーブのボタンを押したとき
async function saveMenu() {
  if (busy || mode !== 'field' || msg || caption) return;
  busy++; field.stop();
  try {
    if (!(await choose(saveQuestion('ここまでの記録をセーブしますか？')))) return;
    showToast((await writeNow()) ? 'セーブしました' : 'セーブできませんでした');
  } finally { busy--; }
}
// 章の切れ目など、ゲームのほうからセーブをすすめる（台本の { savePrompt: 文 }）
async function savePrompt(text) {
  if (!(await choose(saveQuestion(text)))) return;
  await say('sys', null, (await writeNow()) ? 'セーブしました。' : 'セーブできませんでした。');
}
function showToast(text) { toast = { text, t: 2.5 }; }
function fatal(title, text) {
  ui.replaceChildren();
  const box = document.createElement('div');
  box.className = 'menu';
  const h = document.createElement('b'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text;
  const a = document.createElement('a'); a.href = '../../index.html'; a.textContent = 'ランチャーへ'; a.className = 'btn ghost';
  box.append(h, p, button('再読み込み', () => location.reload()), a);
  ui.append(box);
}

// --- ループ ---
let last = performance.now(), ambT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === 'match') { match?.step(dt); if (document.visibilityState === 'visible' && save) save.playMs += Math.round(dt * 1000); }
  if (mode === 'field') {
    if (document.visibilityState === 'visible' && save) save.playMs += Math.round(dt * 1000);
    field.step(dt);
    field.draw();
  }
  if (msg && !msg.done) {
    const before = Math.floor(msg.shown);
    msg.shown += dt * 40;
    if (Math.floor(msg.shown) !== before && before % 3 === 0) sfx('talk');
    if (msg.shown >= plainLen(msg.text) + (msg.kind === 'think' ? 2 : 0)) msg.done = true;
  }
  if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
  // その場所で聞こえる音（河川敷のボールを蹴る音など）
  const amb = mode === 'field' && !busy && !msg && step().ambient?.[field.place];
  if (amb) { ambT -= dt; if (ambT <= 0) { sfx(amb); ambT = 2.6; } } else ambT = 0.8;
  drawTop();
  drawScene(dt);
  const canSave = mode === 'field' && !busy && !msg && !caption && !blocked;
  if (saveBtn.hidden === canSave) saveBtn.hidden = !canSave;
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { last = performance.now(); });
// セーブのボタン（町を歩けるときだけ出す）
const saveBtn = $('#savebtn');
saveBtn.onclick = () => { unlockAudio(); sfx('ok'); saveMenu(); };
// セーブしていない進み具合があるときは、ランチャーへ戻る前に確かめる
$('#game .back').addEventListener('click', (e) => {
  if (!unsaved() || blocked) return;
  e.preventDefault();
  if (busy || msg || caption || mode !== 'field') { if (confirm('セーブしていない進み具合は消えます。ランチャーへ戻りますか？')) location.href = e.currentTarget.href; return; }
  const href = e.currentTarget.href;
  busy++; field.stop();
  choose('セーブしていない進み具合は消えます。\nランチャーへ戻りますか？').then((yes) => { busy--; if (yes) location.href = href; });
});

// --- 起動 ---
async function boot() {
  const a = getAudioSettings(GAME_ID);
  setSfx(a.sfx.volume, a.sfx.muted);
  await Promise.all([
    loadImg('cover', 'img/cover.webp'),
    ...['riverbank', 'park', 'school', 'opening', 'final'].map((n) => loadImg(`bg-${n}`, `img/bg-${n}.png`)),
    document.fonts?.load('16px DotGothic16').catch(() => {}),
  ]);
  const gate = makeGate(); // 校門の一枚絵（文字を使うので、文字の形がそろってから描く）
  IMG['bg-gate'] = gate.back; IMG['bg-gate-front'] = gate.front;
  requestAnimationFrame(frame); // 文字の形がそろってから描き始める
  if (!(await holdGameLock(GAME_ID))) {
    fatal('別の画面で遊んでいます', 'イナビカリは別のタブ（またはホーム画面版）で開かれています。そちらを閉じてから再読み込みしてください。');
    return;
  }
  let rec = null;
  try { rec = await loadSave(GAME_ID); } catch {
    fatal('保存領域を開けませんでした', 'ブラウザの設定で保存（Cookie・サイトデータ）が許可されているか確認してください。');
    return;
  }
  let hasSave = false;
  if (rec) {
    rev = rec.rev;
    const u = upgrade(rec.data, rec.schema);
    if (u.ok) { save = u.data; hasSave = true; savedKey = progressKey(); }
    hasRecord = true;
  }
  showTitle(hasSave);
  initServiceWorker('../../sw.js', { onUpdate: () => showToast('新しい版を準備しました') }).catch(() => {});
}

// テスト用の読み取り専用フック
window.__ib = {
  get mode() { return mode; },
  get save() { return structuredClone(save); },
  get msg() { return msg ? { kind: msg.kind, who: msg.who, text: msg.text } : null; },
  get busy() { return busy > 0 || !!msg || !!caption; },
  get asking() { return asking; },
  get place() { return field.place; },
  get cell() { return field.cell(); },
  get match() { return match ? { state: match.state, screenOf: match.screenOf } : null; },
  get actors() { return field.actors.map((a) => ({ who: a.who, x: a.x, y: a.y })); },
  screenOf: (x, y) => field.screenOf(x, y),
  path: (x, y) => { const [hx, hy] = field.cell(); return field.findPath(hx, hy, x, y); },
};

boot();
