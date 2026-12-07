// イナビカリ: 試合（α版のデモ）
// 3Dのピッチで 11対11。甘栗中は上（z が小さい方）へ攻める。
// 操作: ボールを持った選手を指でなぞる → その道筋を走る / 味方をタップ → パス / 相手ゴールをタップ → シュート
// 守るとき: いちばん近い味方が自動でボールへ向かう。なぞればその道筋を走る
// 敵とぶつかる・シュートを打つと時間が止まり、コマンドを選ぶ（必殺技は演出を再生）

import { T, MAPS } from './maps.js';
import { LOOKS, mobLook } from './sprites.js';
import { TECHS, playTech, FRAME, drawFace, FACE_IDS } from './fx.js';
import { MAPS3D, buildMap3D, drawMap3D, pickGround, projectPoint } from './world3d.js';
import { Px, textSprite } from './px.js';

// ピッチ（スタジアムのマップのマス座標）
const PITCH = { x0: 3, x1: 27, z0: 4, z1: 42, cx: 15, cz: 23, goalX0: 12, goalX1: 18 };
const HALF_SEC = 120; // 前後半それぞれ（実時間の秒）
const MATCH_MIN = 30; // 表示する試合の分（前後半それぞれ）

// 選手の能力（キック・ボディ・スピード・ガード・TP）と必殺技
const ST_ = (kick, body, speed, guard, tp) => ({ kick, body, speed, guard, tp });
const HOME = [
  { id: 'yoneno', pos: 'GK', no: 1, st: ST_(30, 55, 42, 64, 80), tech: 'daichi' },
  { id: 'kikuchi', pos: 'DF', no: 2, st: ST_(40, 52, 50, 56, 60), tech: 'fuma' },
  { id: 'iwayama', pos: 'DF', no: 3, st: ST_(30, 72, 36, 58, 60), tech: 'yama' },
  { id: 'dewa', pos: 'DF', no: 4, st: ST_(35, 40, 62, 46, 40) },
  { id: 'kagemura', pos: 'DF', no: 5, st: ST_(36, 42, 55, 52, 40) },
  { id: 'kotouge', pos: 'MF', no: 6, st: ST_(42, 40, 48, 44, 40) },
  { id: 'kobayashi', pos: 'MF', no: 7, st: ST_(48, 45, 60, 40, 60), tech: 'kyoki' },
  { id: 'kurusu', pos: 'MF', no: 8, st: ST_(55, 48, 66, 38, 70), tech: 'tenpu' },
  { id: 'noda', pos: 'MF', no: 9, st: ST_(50, 40, 50, 42, 40) },
  { id: 'wakasugi', pos: 'FW', no: 10, st: ST_(80, 50, 66, 30, 90), tech: 'entei' },
  { id: 'kudo', pos: 'FW', no: 11, st: ST_(66, 62, 50, 35, 70), tech: 'kiwami' },
];
const AWAY = [
  { id: 'nehan', pos: 'GK', no: 1, st: ST_(40, 60, 45, 74, 100), tech: 'kaminoashiura' },
  { id: 'z2', name: '石動', pos: 'DF', no: 2, st: ST_(50, 60, 55, 60, 50) },
  { id: 'z3', name: '真壁', pos: 'DF', no: 3, st: ST_(48, 64, 52, 62, 50) },
  { id: 'z4', name: '鷹取', pos: 'DF', no: 4, st: ST_(50, 58, 60, 58, 50) },
  { id: 'z5', name: '御影', pos: 'DF', no: 5, st: ST_(46, 60, 56, 60, 50) },
  { id: 'nanzoin', pos: 'MF', no: 14, st: ST_(74, 58, 68, 55, 100), tech: 'hachiju' },
  { id: 'z7', name: '久我', pos: 'MF', no: 7, st: ST_(56, 55, 62, 50, 50) },
  { id: 'z8', name: '神楽', pos: 'MF', no: 8, st: ST_(58, 54, 60, 50, 50) },
  { id: 'z6', name: '一条', pos: 'MF', no: 6, st: ST_(54, 56, 58, 52, 50) },
  { id: 'tsuhaguro', pos: 'FW', no: 10, st: ST_(80, 76, 55, 45, 90), tech: 'hachiju' },
  { id: 'sho', pos: 'FW', no: 11, st: ST_(70, 55, 70, 40, 90), tech: 'hachiju' },
];
const NAMES_M = { yoneno: '米野', wakasugi: '若杉', kikuchi: '菊池', iwayama: '岩山', dewa: '出羽', kagemura: '影村', kotouge: '小峠', kobayashi: '小林', kurusu: '来栖', noda: '野田', kudo: '工藤', nehan: '涅槃', nanzoin: '南蔵院', tsuhaguro: '津波黒', sho: '庄' };
// 必殺技の強さとTP
const TECH_POW = { daichi: [30, 25], fuma: [24, 20], yama: [26, 22], kyoki: [22, 18], tenpu: [24, 20], entei: [32, 30], kiwami: [27, 26], kaminoashiura: [38, 35], hachiju: [34, 32] };
// 4-4-2 の基本の位置（甘栗中から見た向き。相手は上下を反転）
const FORM = { GK: [[15, 40.6]], DF: [[7, 36], [12, 37], [18, 37], [23, 36]], MF: [[8, 30], [13, 31], [17, 31], [22, 30]], FW: [[12, 25.5], [18, 25.5]] };

const techById = (id) => TECHS.find((t) => t.id === id);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const mdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createMatch(root) {
  const $ = (s) => root.querySelector(s);
  const topCv = $('.m-top'), gl = $('.m-gl'), ov = $('.m-ov'), fxCv = $('.m-fx'), cmd = $('.m-cmd');
  const tctx = topCv.getContext('2d');
  tctx.imageSmoothingEnabled = false;
  const TP = new Px(tctx);
  const octx = ov.getContext('2d');
  octx.imageSmoothingEnabled = false;
  const stadium = buildMap3D(MAPS3D.find((m) => m.base === 7), MAPS);
  let G = null;
  let rnd = Math.random;

  // --- 選手と試合の準備 ---
  function makeTeam(list, side) {
    const counts = { GK: 0, DF: 0, MF: 0, FW: 0 };
    return list.map((p) => {
      const k = counts[p.pos]++;
      const [bx, bz] = FORM[p.pos][k];
      const base = side === 'home' ? [bx, bz] : [30 - bx, 46 - bz];
      const look = LOOKS[p.id] ? { ...LOOKS[p.id] } : mobLook('zenno', p.no);
      if (side === 'home') look.team = p.pos === 'GK' ? 'amaguriGK' : 'amaguri';
      else look.team = p.pos === 'GK' ? 'zennoGK' : 'zenno';
      return { ...p, name: NAMES_M[p.id] ?? p.name, side, base, x: base[0], z: base[1], tp: p.st.tp, L: look, dir: side === 'home' ? 'up' : 'down', f: 0, t: 0, stun: 0, path: [], moving: false };
    });
  }
  function newGame() {
    G = { home: makeTeam(HOME, 'home'), away: makeTeam(AWAY, 'away'), score: [0, 0], time: 0, half: 1, phase: 'kickoff', msg: null, msgT: 0,
      ball: { x: PITCH.cx, z: PITCH.cz, y: 0, vx: 0, vz: 0, vy: 0, holder: null, lastSide: null, kickT: 0, spin: 0 }, cool: 0, battle: null, fx: null, flight: null, ctrl: null, kickSide: 'home' };
    kickoff('home');
  }
  const all = () => [...G.home, ...G.away];
  const team = (side) => (side === 'home' ? G.home : G.away);
  const other = (side) => (side === 'home' ? 'away' : 'home');
  const attackZ = (side) => (side === 'home' ? PITCH.z0 : PITCH.z1); // そのチームが攻めるゴールの線
  function kickoff(side) {
    for (const p of all()) { p.x = p.base[0]; p.z = p.base[1] + (p.side === 'home' ? 2 : -2); p.path = []; p.stun = 0; }
    const fw = team(side).filter((p) => p.pos === 'FW')[0];
    fw.x = PITCH.cx; fw.z = PITCH.cz + (side === 'home' ? 0.6 : -0.6);
    give(fw);
    G.phase = 'kickoff'; G.kickSide = side;
    show(side === 'home' ? 'キックオフ！' : '全能学園のキックオフ', 1.2);
  }
  function give(p) {
    const b = G.ball;
    b.holder = p; b.vx = b.vz = b.vy = 0; b.y = 0; b.lastSide = p.side;
    if (p.side === 'home' && p.pos !== 'GK') G.ctrl = p;
  }
  function show(text, sec = 1.2, big = true) { G.msg = { text, big }; G.msgT = sec; }

  // --- 入力 ---
  const W = FRAME.W, H = FRAME.BOT;
  let touch = null;
  const toLocal = (e) => { const r = ov.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const ground = (x, y) => pickGround(stadium, (x / W) * 2 - 1, 1 - (y / H) * 2);
  ov.addEventListener('pointerdown', (e) => {
    if (!G || G.phase !== 'play') return;
    const [x, y] = toLocal(e);
    touch = { id: e.pointerId, x, y, t: performance.now(), moved: 0, pts: [] };
    ov.setPointerCapture?.(e.pointerId);
  });
  ov.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const [x, y] = toLocal(e);
    touch.moved = Math.max(touch.moved, Math.hypot(x - touch.x, y - touch.y));
    if (touch.moved > 6) {
      const g = ground(x, y);
      const last = touch.pts[touch.pts.length - 1];
      if (g && (!last || Math.hypot(g[0] - last[0], g[1] - last[1]) > 0.35)) touch.pts.push(g);
      const c = G.ctrl;
      if (c) c.path = touch.pts.map(([px, pz]) => ({ x: clampN(px, PITCH.x0 + 0.3, PITCH.x1 - 0.3), z: clampN(pz, PITCH.z0 + 0.3, PITCH.z1 - 0.3) }));
    }
  });
  const endTouch = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const tap = touch.moved <= 6 && performance.now() - touch.t < 400;
    const { x, y } = touch;
    touch = null;
    if (tap && G.phase === 'play') onTap(x, y);
  };
  ov.addEventListener('pointerup', endTouch);
  ov.addEventListener('pointercancel', endTouch);

  function onTap(sx, sy) {
    const g = ground(sx, sy);
    if (!g) return;
    const [gx, gz] = g;
    const h = G.ball.holder;
    if (h && h.side === 'home') {
      // 相手ゴールの近く → シュート
      if (gz < PITCH.z0 + 4 && gx > PITCH.goalX0 - 3 && gx < PITCH.goalX1 + 3) { requestShot(h, gx); return; }
      // 味方の近く（人の板は足元より上に立つので、少し手前も含める）→ パス
      let best = null, bd = 1.6;
      for (const p of G.home) { if (p === h) continue; const d = Math.hypot(p.x - gx, p.z - 0.3 - gz); if (d < bd) { bd = d; best = p; } }
      if (best) { pass(h, best); return; }
    }
    if (G.ctrl) G.ctrl.path = [{ x: clampN(gx, PITCH.x0 + 0.3, PITCH.x1 - 0.3), z: clampN(gz, PITCH.z0 + 0.3, PITCH.z1 - 0.3) }];
  }

  // --- ボール ---
  function pass(from, to) {
    const b = G.ball;
    const lead = 0.6;
    const tx = to.x + Math.sign(to.x - from.x) * 0, tz = to.z + (to.side === 'home' ? -lead : lead);
    const d = Math.hypot(tx - from.x, tz - from.z);
    const sp = Math.min(13, 6 + d * 0.5);
    b.holder = null; b.x = from.x; b.z = from.z;
    b.vx = ((tx - from.x) / d) * sp; b.vz = ((tz - from.z) / d) * sp; b.vy = d > 9 ? 3 : 0.8; b.y = 0.2;
    b.lastSide = from.side; b.kickT = 0.25; b.target = to;
    if (to.side === 'home') G.ctrl = to;
  }
  function requestShot(p, gx) {
    const t = p.tech && TECH_POW[p.tech] && techById(p.tech)?.kind.startsWith('シュート') ? p.tech : null;
    startBattle({ kind: 'shot', atk: p, def: team(other(p.side)).find((q) => q.pos === 'GK'), aimX: clampN(gx ?? PITCH.cx, PITCH.goalX0 + 0.8, PITCH.goalX1 - 0.8), atkTech: t });
  }

  // --- コマンドバトル ---
  function startBattle(B) {
    G.battle = B; G.phase = 'battle';
    const userSide = B.atk.side === 'home' ? 'atk' : 'def';
    B.user = userSide;
    const me = B[userSide];
    const choices = [];
    if (B.kind === 'shot') {
      if (userSide === 'atk') { choices.push({ k: 'normal', label: 'シュート' }); techChoice(me, 'シュート', choices); }
      else { choices.push({ k: 'normal', label: 'キャッチ' }); techChoice(me, 'キーパー', choices); }
    } else if (userSide === 'atk') {
      choices.push({ k: 'normal', label: 'ドリブル' }, { k: 'pass', label: 'パス' });
      techChoice(me, 'オフェンス', choices);
    } else {
      choices.push({ k: 'normal', label: 'ブロック' });
      techChoice(me, 'ディフェンス', choices);
    }
    B.choices = choices;
    renderCmd();
  }
  function techChoice(p, kind, out) {
    if (!p.tech) return;
    const t = techById(p.tech);
    if (!t || !t.kind.startsWith(kind)) return;
    const [, cost] = TECH_POW[p.tech];
    out.push({ k: 'tech', label: t.name, cost, ok: p.tp >= cost, tech: p.tech });
  }
  function renderCmd() {
    cmd.innerHTML = '';
    const B = G.battle;
    if (!B || G.phase !== 'battle') { cmd.hidden = true; return; }
    cmd.hidden = false;
    for (const c of B.choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = c.k === 'tech' ? 'tech' : '';
      b.innerHTML = c.k === 'tech' ? `${c.label}<small>TP ${c.cost}</small>` : c.label;
      b.disabled = c.ok === false;
      b.onclick = () => choose(c);
      cmd.append(b);
    }
  }
  // 相手の選び方: TP が足りれば、ときどき必殺技
  function aiChoice(p, kind) {
    if (p.tech) {
      const t = techById(p.tech);
      const [, cost] = TECH_POW[p.tech];
      if (t && t.kind.startsWith(kind) && p.tp >= cost && rnd() < 0.6) return { k: 'tech', tech: p.tech, cost };
    }
    return { k: 'normal' };
  }
  function power(p, c, role, kind) {
    const s = p.st;
    let v;
    if (kind === 'shot') v = role === 'atk' ? s.kick : s.guard + 6;
    else v = role === 'atk' ? (s.body + s.speed) / 2 : (s.body + s.guard) / 2;
    v *= 0.8 + rnd() * 0.4;
    if (c.k === 'tech') v += TECH_POW[c.tech][0] * (0.9 + rnd() * 0.2);
    return v;
  }
  function choose(c) {
    const B = G.battle;
    cmd.hidden = true;
    const userKind = B.kind === 'shot' ? (B.user === 'atk' ? 'シュート' : 'キーパー') : B.user === 'atk' ? 'オフェンス' : 'ディフェンス';
    const aiKind = B.kind === 'shot' ? (B.user === 'atk' ? 'キーパー' : 'シュート') : B.user === 'atk' ? 'ディフェンス' : 'オフェンス';
    const mine = c, theirs = aiChoice(B[B.user === 'atk' ? 'def' : 'atk'], aiKind);
    void userKind;
    const atkC = B.user === 'atk' ? mine : theirs, defC = B.user === 'atk' ? theirs : mine;
    if (atkC.k === 'tech') B.atk.tp -= atkC.cost;
    if (defC.k === 'tech') B.def.tp -= defC.cost;
    // パスは、うまく通るか、相手に取られるか
    if (atkC.k === 'pass') {
      const mate = bestMate(B.atk);
      const ok = rnd() < 0.72 || !mate;
      B.result = ok && mate ? { win: 'atk', pass: mate } : { win: 'def' };
    } else {
      let a = power(B.atk, atkC, 'atk', B.kind), d = power(B.def, defC, 'def', B.kind);
      if (B.kind === 'shot') a *= clampN(1.25 - Math.abs(B.atk.z - attackZ(B.atk.side)) / 28, 0.55, 1.15);
      B.pow = [Math.round(a), Math.round(d)];
      B.result = { win: a >= d ? 'atk' : 'def' };
    }
    // 演出: 負けた側の必殺技はカットインだけ、勝った側の必殺技は最後まで
    const seq = [];
    const winC = B.result.win === 'atk' ? atkC : defC, loseC = B.result.win === 'atk' ? defC : atkC;
    if (loseC.k === 'tech') seq.push({ tech: loseC.tech, full: false });
    if (winC.k === 'tech') seq.push({ tech: winC.tech, full: true });
    B.seq = seq;
    B.atkC = atkC; B.defC = defC;
    nextFx();
  }
  function nextFx() {
    const B = G.battle;
    const s = B.seq.shift();
    if (!s) { G.fx = null; fxCv.hidden = true; settle(); return; }
    const t = techById(s.tech);
    G.fx = { player: playTech(t, fxCv), t: 0, end: s.full ? (t.big ? 5.3 : 4.3) : 2.0 };
    fxCv.hidden = false;
    G.phase = 'fx';
  }
  function settle() {
    const B = G.battle;
    const win = B.result.win;
    G.phase = 'play';
    G.cool = 2.2;
    if (B.kind === 'shot') {
      // ボールをゴールへ飛ばし、着いたら決まる／止める
      const gz = attackZ(B.atk.side);
      G.flight = { from: [B.atk.x, B.atk.z], to: [B.aimX, gz + (B.atk.side === 'home' ? -0.4 : 0.4)], t: 0, dur: 0.55, goal: win === 'atk', shooter: B.atk, keeper: B.def };
      G.ball.holder = null;
      G.phase = 'flight';
    } else if (B.result.pass) {
      pass(B.atk, B.result.pass);
      B.def.stun = 0.8;
      show('パスが通った！', 0.8, false);
    } else if (win === 'atk') {
      B.def.stun = 1.6;
      B.atk.dash = 0.8; B.atk.safe = 2.4; // 抜いた直後はしばらく次の相手とぶつからない
      show(B.atkC.k === 'tech' ? '抜いた！' : 'かわした！', 0.8, false);
    } else {
      give(B.def);
      B.atk.stun = 1.6; B.def.safe = 2.0;
      if (B.def.side === 'home') G.ctrl = B.def;
      show(B.defC.k === 'tech' ? '奪った！' : 'カット！', 0.8, false);
    }
    G.battle = null;
  }
  function bestMate(p) {
    const mates = team(p.side).filter((q) => q !== p && q.pos !== 'GK');
    const fwd = p.side === 'home' ? -1 : 1;
    let best = null, bs = -Infinity;
    for (const q of mates) {
      const ahead = (q.z - p.z) * fwd;
      const free = Math.min(...team(other(p.side)).map((o) => mdist(o, q)));
      const sc = ahead * 0.6 + free * 1.2 - Math.abs(q.x - p.x) * 0.15 - mdist(p, q) * 0.1;
      if (sc > bs) { bs = sc; best = q; }
    }
    return best;
  }

  // --- 動き ---
  function speedOf(p) { return (2.4 + (p.st.speed / 100) * 2.4) * (p.dash > 0 ? 1.5 : 1); }
  function moveTo(p, tx, tz, dt, k = 1) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { p.moving = false; return true; }
    const sp = Math.min(d, speedOf(p) * k * dt);
    p.x += (dx / d) * sp; p.z += (dz / d) * sp;
    p.moving = sp > 0.01;
    if (Math.abs(dx) > Math.abs(dz) * 1.3) p.dir = dx < 0 ? 'left' : 'right';
    else p.dir = dz < 0 ? 'up' : 'down';
    p.x = clampN(p.x, PITCH.x0 + 0.2, PITCH.x1 - 0.2); p.z = clampN(p.z, PITCH.z0 + 0.2, PITCH.z1 - 0.2);
    return d < 0.15;
  }
  function formationSpot(p) {
    const b = G.ball;
    const by = b.holder ? b.holder : b;
    const attacking = b.holder?.side === p.side || (!b.holder && b.lastSide === p.side);
    const fwd = p.side === 'home' ? -1 : 1;
    if (p.pos === 'GK') {
      const gz = p.side === 'home' ? PITCH.z1 - 1.2 : PITCH.z0 + 1.2;
      return [clampN(by.x, PITCH.goalX0 + 0.8, PITCH.goalX1 - 0.8), gz];
    }
    const shiftZ = (by.z - PITCH.cz) * 0.55 + (attacking ? fwd * 3 : -fwd * 1);
    const shiftX = (by.x - PITCH.cx) * 0.3;
    return [clampN(p.base[0] + shiftX, PITCH.x0 + 1, PITCH.x1 - 1), clampN(p.base[1] + shiftZ, PITCH.z0 + 1.5, PITCH.z1 - 1.5)];
  }
  function step(dt) {
    if (!G) return;
    G.msgT = Math.max(0, G.msgT - dt);
    if (G.phase === 'fx') {
      G.fx.t += dt; G.fx.player.step(dt);
      if (G.fx.t >= G.fx.end) nextFx();
      return;
    }
    if (G.phase === 'battle') return;
    if (G.phase === 'kickoff') { if (G.msgT <= 0) G.phase = 'play'; return; }
    if (G.phase === 'goal') { if (G.msgT <= 0) kickoff(G.kickSide); return; }
    if (G.phase === 'half') { if (G.msgT <= 0) { G.half = 2; kickoff('away'); } return; }
    if (G.phase === 'end') return;
    if (G.phase === 'flight') { stepFlight(dt); animate(dt); return; }
    G.time += dt;
    if (G.time >= HALF_SEC * G.half) {
      if (G.half === 1) { G.phase = 'half'; show('前半終了', 2); return; }
      G.phase = 'end'; show(`試合終了  ${G.score[0]} - ${G.score[1]}`, 99); endButton(); return;
    }
    G.cool = Math.max(0, G.cool - dt);
    const b = G.ball;
    for (const p of all()) { p.stun = Math.max(0, p.stun - dt); p.dash = Math.max(0, (p.dash ?? 0) - dt); p.safe = Math.max(0, (p.safe ?? 0) - dt); p.tp = Math.min(p.st.tp, p.tp + dt * 0.8); }
    // 操作する選手: ボールを持っていればその選手、守っているときはボールにいちばん近い味方
    if (!(b.holder && b.holder.side === 'home')) {
      const target = b.holder ?? b;
      const near = G.home.filter((p) => p.pos !== 'GK').sort((a, c) => mdist(a, target) - mdist(c, target))[0];
      if (G.ctrl !== near && !(G.ctrl && G.ctrl.path.length)) G.ctrl = near;
    }
    for (const side of ['home', 'away']) {
      const tm = team(side);
      const hasBall = b.holder?.side === side;
      const sorted = hasBall ? [] : tm.filter((p) => p.pos !== 'GK' && p.stun <= 0).sort((a, c) => mdist(a, b.holder ?? b) - mdist(c, b.holder ?? b));
      const chasers = sorted.slice(0, 1).concat(side === 'away' && sorted[1] && mdist(sorted[1], b.holder ?? b) < 3 ? [sorted[1]] : []);
      for (const p of tm) {
        if (p.stun > 0) { p.moving = false; continue; }
        // 操作中の選手は、なぞった道筋を優先
        if (p === G.ctrl && p.path.length) {
          const q = p.path[0];
          if (moveTo(p, q.x, q.z, dt)) p.path.shift();
          continue;
        }
        if (p === b.holder) { if (side === 'away') aiHolder(p, dt); else p.moving = false; continue; }
        if (chasers.includes(p) && (side === 'away' || p === G.ctrl || !b.holder)) {
          const tg = b.holder ?? b;
          moveTo(p, tg.x, tg.z, dt, b.holder ? (side === 'away' ? 0.8 : 1) : 1);
          continue;
        }
        // パスの受け手はボールへ寄る
        if (!b.holder && b.target === p) { moveTo(p, b.x, b.z, dt); continue; }
        const [fx, fz] = formationSpot(p);
        moveTo(p, fx, fz, dt, 0.7);
      }
    }
    stepBall(dt);
    // ぶつかったらコマンドバトル
    if (b.holder && G.cool <= 0 && !(b.holder.safe > 0)) {
      const foe = team(other(b.holder.side)).find((o) => o.stun <= 0 && mdist(o, b.holder) < 0.75);
      if (foe) startBattle({ kind: 'duel', atk: b.holder, def: foe });
    }
    animate(dt);
  }
  function aiHolder(p, dt) {
    const goalZ = attackZ(p.side);
    // シュートが届く所まで来たら打つ
    if (Math.abs(p.z - goalZ) < 10 && Math.abs(p.x - PITCH.cx) < 8 && G.cool <= 0) { requestShot(p, PITCH.cx + (rnd() - 0.5) * 4); return; }
    // 近くに相手がいたら、ときどきパス
    const near = Math.min(...G.home.map((o) => mdist(o, p)));
    if (near < 2.2 && rnd() < dt * 0.9) { const m = bestMate(p); if (m) { pass(p, m); return; } }
    const tx = clampN(PITCH.cx + (p.x - PITCH.cx) * 0.7 + Math.sin(G.time * 0.7 + p.no) * 2, PITCH.x0 + 2, PITCH.x1 - 2);
    moveTo(p, tx, goalZ, dt, 0.85);
  }
  function stepBall(dt) {
    const b = G.ball;
    if (b.holder) {
      const h = b.holder;
      const o = { up: [0, -0.35], down: [0, 0.35], left: [-0.35, 0], right: [0.35, 0] }[h.dir];
      b.x = h.x + o[0]; b.z = h.z + o[1] + 0.05; b.y = 0;
      if (h.moving) b.spin += dt * 12;
      return;
    }
    b.kickT = Math.max(0, b.kickT - dt);
    b.x += b.vx * dt; b.z += b.vz * dt;
    b.vy -= 18 * dt; b.y = Math.max(0, b.y + b.vy * dt);
    if (b.y === 0) b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0;
    const fr = Math.pow(0.4, dt);
    b.vx *= fr; b.vz *= fr; b.spin += Math.hypot(b.vx, b.vz) * dt * 3;
    // ピッチの外へ出ない（はね返る）
    if (b.x < PITCH.x0 + 0.2 || b.x > PITCH.x1 - 0.2) { b.vx = -b.vx * 0.5; b.x = clampN(b.x, PITCH.x0 + 0.2, PITCH.x1 - 0.2); }
    if (b.z < PITCH.z0 + 0.2 || b.z > PITCH.z1 - 0.2) { b.vz = -b.vz * 0.5; b.z = clampN(b.z, PITCH.z0 + 0.2, PITCH.z1 - 0.2); }
    // 近くの選手が拾う
    if (b.y < 0.8) {
      let best = null, bd = 0.55;
      for (const p of all()) {
        if (p.stun > 0) continue;
        if (b.kickT > 0 && p.side === b.lastSide && p !== b.target) continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) { give(best); b.target = null; if (best.side !== b.lastSide) show('カット！', 0.6, false); }
    }
  }
  function stepFlight(dt) {
    const F = G.flight, b = G.ball;
    F.t += dt;
    const k = Math.min(1, F.t / F.dur);
    b.x = F.from[0] + (F.to[0] - F.from[0]) * k; b.z = F.from[1] + (F.to[1] - F.from[1]) * k; b.y = Math.sin(k * Math.PI) * 0.9; b.spin += dt * 30;
    if (k < 1) return;
    G.flight = null;
    if (F.goal) {
      const side = F.shooter.side;
      G.score[side === 'home' ? 0 : 1]++;
      b.holder = null; b.vx = b.vz = 0;
      G.phase = 'goal'; G.kickSide = other(side);
      show(side === 'home' ? 'ゴール！！' : '決められた…', 2);
    } else {
      give(F.keeper);
      G.phase = 'play';
      show(F.keeper.side === 'home' ? '止めた！' : '止められた！', 1, false);
      // キーパーはすぐ味方へ出す
      setTimeout(() => { if (G?.ball.holder === F.keeper && G.phase === 'play') { const m = bestMate(F.keeper); if (m) pass(F.keeper, m); } }, F.keeper.side === 'home' ? 900 : 700);
    }
  }
  function animate(dt) {
    for (const p of all()) { if (p.moving) { p.t += dt; p.f = Math.floor(p.t * 8) + 1; } else p.f = 0; }
  }
  function endButton() {
    cmd.innerHTML = '';
    const b = document.createElement('button');
    b.textContent = 'もう一度';
    b.onclick = () => { cmd.hidden = true; newGame(); };
    cmd.append(b); cmd.hidden = false;
  }

  // --- 描く ---
  const ballCv = (() => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 8;
    const P = new Px(c.getContext('2d'));
    P.circ(4, 4, 3, '#1c1a22'); P.circ(4, 4, 2, '#f4f4f0'); P.rect(3, 3, 2, 2, '#2a2830'); P.rect(2, 2, 1, 1, '#ffffff');
    return c;
  })();
  function draw() {
    if (!G) return;
    const b = G.ball;
    const people = all().map((p) => ({ x: p.x * T, y: p.z * T, L: p.L, dir: p.dir, pose: p.moving ? 'walk' : (p === b.holder && p.pos === 'GK' ? 'catch' : 'stand'), f: p.f }));
    const focus = { x: b.x * T, y: (b.z + 1.2) * T };
    drawMap3D(gl, stadium, people, { focus, extras: [{ cv: ballCv, x: b.x, z: b.z, y: b.y, shadow: 0.5 }] });
    drawOverlay();
    drawTop();
  }
  const proj = (x, y, z) => projectPoint(stadium, x, y, z, W, H);
  function drawOverlay() {
    octx.clearRect(0, 0, W, H);
    const P = new Px(octx);
    const c = G.ctrl;
    // なぞった道筋
    if (c && c.path.length && G.phase === 'play') {
      let prev = proj(c.x, 0.05, c.z);
      for (const q of c.path) { const s = proj(q.x, 0.05, q.z); if (prev && s) P.line(prev[0], prev[1], s[0], s[1], '#ffe14a', 2); prev = s; }
      const end = c.path[c.path.length - 1], e = proj(end.x, 0.05, end.z);
      if (e) P.ring(e[0], e[1], 4, 1, '#ffe14a', 2);
    }
    // 操作する選手の印（頭の上の▼）
    if (c && G.phase !== 'fx') {
      const s = proj(c.x, 2.15, c.z);
      if (s) { const bob = Math.round(Math.sin(performance.now() / 150)); P.poly([[s[0] - 4, s[1] - 6 + bob], [s[0] + 4, s[1] - 6 + bob], [s[0], s[1] + bob]], '#ffe14a'); }
    }
    // ボールを持っているときは、シュートできる場所を示す
    if (b().holder?.side === 'home' && G.phase === 'play') {
      const a = proj(PITCH.goalX0, 0.02, PITCH.z0 + 0.1), z = proj(PITCH.goalX1, 0.02, PITCH.z0 + 0.1);
      if (a && z) P.alpha(0.5 + 0.3 * Math.sin(performance.now() / 200), () => P.rect(a[0], a[1] - 2, z[0] - a[0], 3, '#ff7a4a'));
    }
    // 文字
    if (G.msg && G.msgT > 0) {
      const t = textSprite(G.msg.text, 16, '#ffffff', '#1c1822');
      const sc = G.msg.big ? 2 : 1;
      octx.drawImage(t, Math.round(W / 2 - (t.width * sc) / 2), Math.round(H * 0.38 - (t.height * sc) / 2), t.width * sc, t.height * sc);
    }
    if (G.phase === 'battle') {
      P.alpha(0.35, () => P.rect(0, 0, W, H, '#000'));
      const t = textSprite(G.battle.kind === 'shot' ? (G.battle.user === 'atk' ? 'シュート！' : 'シュートが来る！') : G.battle.user === 'atk' ? 'ディフェンスが来た！' : 'ボールを奪え！', 16, '#ffe14a', '#1c1822');
      octx.drawImage(t, Math.round(W / 2 - t.width / 2), 16);
    }
  }
  const b = () => G.ball;
  function face(p, x, y, s, flip = false) {
    if (FACE_IDS.includes(p.id)) drawFace(tctx, p.id, x, y, s, flip);
    else { // 顔の絵がない選手は、ユニフォームの色の影絵
      TP.circ(x + 32 * s, y + 26 * s, 16 * s, '#3a3a46'); TP.rect(x + 14 * s, y + 44 * s, 36 * s, 20 * s, '#e8e4ec');
      const t = textSprite(String(p.no), 16, '#1c1822'); tctx.drawImage(t, Math.round(x + 32 * s - t.width / 2), Math.round(y + 44 * s));
    }
  }
  function drawTop() {
    const P = TP;
    P.rect(0, 0, W, FRAME.TOP, '#10141e');
    for (let y = 0; y < FRAME.TOP; y += 2) P.rect(0, y, W, 1, '#121826');
    // スコアと時間
    P.rect(4, 4, 232, 24, '#1e2638'); P.rect(4, 4, 232, 1, '#3a4660');
    const a = textSprite('甘栗中', 16, '#ffffff'), sc = textSprite(`${G.score[0]}-${G.score[1]}`, 16, '#ffd23f'), z = textSprite('全能', 16, '#ffffff');
    tctx.drawImage(a, 6, 5); tctx.drawImage(sc, 8 + a.width, 5); tctx.drawImage(z, 10 + a.width + sc.width, 5);
    const min = Math.min(MATCH_MIN * G.half, Math.floor((G.time / HALF_SEC) * MATCH_MIN));
    const tm = textSprite(`${G.half === 1 ? '前半' : '後半'}${String(min).padStart(2, '0')}分`, 16, '#c8d0e0');
    tctx.drawImage(tm, 236 - tm.width, 5);
    const B = G.battle;
    if (B && (G.phase === 'battle' || G.phase === 'fx')) {
      // VS: 左が甘栗中、右が全能学園
      const home = B.atk.side === 'home' ? B.atk : B.def, away = home === B.atk ? B.def : B.atk;
      P.rect(0, 32, W / 2 - 2, 120, '#5a2014'); P.rect(W / 2 + 2, 32, W / 2 - 2, 120, '#1e2a5a');
      face(home, 4, 46, 1.5); face(away, W - 100, 46, 1.5, true);
      const hn = textSprite(home.name, 16, '#ffffff', '#1c1822'), an = textSprite(away.name, 16, '#ffffff', '#1c1822');
      tctx.drawImage(hn, 6, 34); tctx.drawImage(an, W - an.width - 6, 34);
      const vs = textSprite('VS', 16, '#ffe14a', '#1c1822');
      tctx.save(); tctx.imageSmoothingEnabled = false; tctx.drawImage(vs, W / 2 - vs.width, 70, vs.width * 2, vs.height * 2); tctx.restore();
      tpBar(home, 4, 142, 100); tpBar(away, W - 104, 142, 100);
      return;
    }
    // ピッチの縮図
    const mx = 6, my = 34, mw = 62, mh = 114;
    P.rect(mx - 2, my - 2, mw + 4, mh + 4, '#2a3348'); P.rect(mx, my, mw, mh, '#2f7a34');
    P.rect(mx, my + mh / 2, mw, 1, '#7ac06a'); P.ring(mx + mw / 2, my + mh / 2, 7, 1, '#7ac06a');
    const kx = mw / (PITCH.x1 - PITCH.x0), kz = mh / (PITCH.z1 - PITCH.z0);
    for (const p of all()) P.rect(mx + (p.x - PITCH.x0) * kx - 1, my + (p.z - PITCH.z0) * kz - 1, 3, 3, p.side === 'home' ? '#ff7a4a' : '#e8e8f0');
    P.rect(mx + (G.ball.x - PITCH.x0) * kx - 1, my + (G.ball.z - PITCH.z0) * kz - 1, 2, 2, '#ffd23f');
    // 操作する選手
    const c = G.ctrl;
    if (c) {
      P.rect(74, 34, 162, 70, '#1a2030');
      face(c, 74, 34, 1);
      const nm = textSprite(`${c.no} ${c.name}`, 16, '#ffffff'), ps = textSprite(c.pos, 16, '#ffd23f');
      tctx.drawImage(nm, 142, 36); tctx.drawImage(ps, 142, 54);
      tpBar(c, 142, 80, 88);
    }
    // 操作の案内
    const hint = G.ball.holder?.side === 'home' ? ['なぞる→ドリブル', '味方タップ→パス', 'ゴール→シュート'] : ['なぞる→走る', 'ぶつかる→奪う'];
    hint.forEach((h, i) => { const t = textSprite(h, 16, '#9aa2b4'); tctx.drawImage(t, 76, 104 + i * 15); });
  }
  function tpBar(p, x, y, w) {
    TP.rect(x, y, w, 7, '#0a0c12'); TP.rect(x + 1, y + 1, (w - 2) * (p.tp / p.st.tp), 5, '#3ab0e8');
    const t = textSprite(`TP ${Math.floor(p.tp)}`, 16, '#c8e8ff');
    tctx.save(); tctx.translate(x + w - 30, y - 9); tctx.scale(0.5, 0.5); tctx.drawImage(t, 0, 0); tctx.restore();
  }

  newGame();
  return {
    step(dt) { step(dt); draw(); },
    get state() { return G; },
    reset: newGame,
    // テスト用: 指定の操作をそのまま行う
    tap: onTap, choose: (i) => G.battle && choose(G.battle.choices[i]), screenOf: (x, z) => proj(x, 0, z),
  };
}
