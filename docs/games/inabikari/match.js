// イナビカリ: 試合（試合デモ・ミニゲーム・物語の試合で共用）
// 3Dのピッチ。自分たち（home）は上（z が小さい方）へ攻める。ピッチ・チーム・名前・時間・勝ち方は設定（cfg）で変える。
// 操作: ボールを持った選手を指でなぞる → その道筋を走る / 味方をタップ → パス / 相手ゴールをタップ → シュート
// 守るとき: いちばん近い味方が自動でボールへ向かう。なぞればその道筋を走る
// 敵とぶつかる・シュートを打つと時間が止まり、コマンドを選ぶ（必殺技は演出を再生）

import { T, MAPS } from './maps.js';
import { LOOKS, mobLook } from './sprites.js';
import { TECHS, playTech, FRAME, drawFace, FACE_IDS } from './fx.js';
import { MAPS3D, buildMap3D, drawMap3D, pickGround, projectPoint } from './world3d.js';
import { Px, textSprite } from './px.js';
import { drawTalkTop } from './top.js';
import { createTalkText, plainLen } from './talk.js';

// ピッチ（試合用のスタジアムのマス座標）。選手の大きさに対して広く取る（本家に近い広さ）
const STADIUM_PITCH = { x0: 4, x1: 36, z0: 5, z1: 55, cx: 20, cz: 30, goalX0: 17, goalX1: 23 };
// 学校のグラウンド（ミニゲーム用の小さいピッチ）
const SCHOOL_PITCH = { x0: 4, x1: 26, z0: 5, z1: 39, cx: 15, cz: 22, goalX0: 12, goalX1: 18 };
// いま使っているピッチと時間（試合は同時に1つだけなので、試合を作るときに入れ替える）
let PITCH = STADIUM_PITCH;
let HALF_SEC = 150; // 前後半それぞれ（実時間の秒）。0 なら時間切れなし
// 転がるボールの減り方: 毎秒 BALL_DECEL ずつ一定に遅くなる（最後まで勢いが残る）。速さ v で蹴ると v²/(2·BALL_DECEL) 進んで止まる
const BALL_DECEL = 4.5;
const kickSpeed = (d) => Math.sqrt(2 * BALL_DECEL * d); // d 進んで止まる速さ
const rollDist = (v) => (v * v) / (2 * BALL_DECEL);
let SHOT_RANGE = 16; // ゴールラインからこの距離の中で、ゴールをタップするとシュート
// 試合用のスタジアム: ピッチのまわりに観客席
const MATCH_FIELD = (() => {
  const W = 40, H = 60, rows = [];
  for (let y = 0; y < H; y++) { let r = ''; for (let x = 0; x < W; x++) r += x < 3 || x >= W - 3 || y < 3 || y >= H - 3 ? 'c' : 'g'; rows.push(r); }
  return {
    id: 'match', name: '試合', tone: 'day', note: '', ground: rows, spots: [], start: [20, 30], bg: [0.55, 0.78, 0.95],
    objs: [
      ['stands', 0, 0, { w: W, h: 3 }], ['stands', 0, H - 3, { w: W, h: 3 }], ['stands', 0, 3, { w: 3, h: H - 6 }], ['stands', W - 3, 3, { w: 3, h: H - 6 }],
      ['field', PITCH.x0, PITCH.z0, { w: PITCH.x1 - PITCH.x0, h: PITCH.z1 - PITCH.z0, grass: true }],
      ['goal', PITCH.goalX0, PITCH.z0 - 1, { w: 6 }], ['goal', PITCH.goalX0, PITCH.z1 - 1, { w: 6, flip: true }],
    ],
    margin(mesh, M) { const st = MAPS3D.find((m) => m.base === 7).margin; st(mesh, M); },
  };
})();
// 学校のグラウンド: 土のピッチのまわりに芝とフェンス、木
const SCHOOL_FIELD = (() => {
  const P = SCHOOL_PITCH, W = 30, H = 44, rows = [];
  for (let y = 0; y < H; y++) { let r = ''; for (let x = 0; x < W; x++) r += x >= P.x0 - 2 && x < P.x1 + 2 && y >= P.z0 - 2 && y < P.z1 + 2 ? 'd' : '.'; rows.push(r); }
  return {
    id: 'mini', name: 'グラウンド', tone: 'day', note: '', ground: rows, spots: [], start: [15, 22], bg: [0.55, 0.78, 0.95],
    objs: [
      ['field', P.x0, P.z0, { w: P.x1 - P.x0, h: P.z1 - P.z0 }],
      ['goal', P.goalX0, P.z0 - 1, { w: 6 }], ['goal', P.goalX0, P.z1 - 1, { w: 6, flip: true }],
      ['vfence', 0, 2, { h: 40 }], ['vfence', 29, 2, { h: 40 }],
      ['bench', 0, 14], ['bench', 0, 26], ['ballbasket', 28, 20], ['tree', 27, 4], ['tree', 27, 33], ['sakura', 0, 3], ['sakura', 0, 36],
    ],
  };
})();
// もとの配置（横24×縦38のピッチ）を、広いピッチへ写す
const toPitch = (x, z) => [PITCH.x0 + ((x - 3) * (PITCH.x1 - PITCH.x0)) / 24, PITCH.z0 + ((z - 4) * (PITCH.z1 - PITCH.z0)) / 38];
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
  { id: 'z2', name: '石動', pos: 'DF', no: 2, st: ST_(42, 48, 46, 50, 50) },
  { id: 'z3', name: '真壁', pos: 'DF', no: 3, st: ST_(40, 52, 44, 52, 50) },
  { id: 'z4', name: '鷹取', pos: 'DF', no: 4, st: ST_(42, 46, 50, 48, 50) },
  { id: 'z5', name: '御影', pos: 'DF', no: 5, st: ST_(38, 50, 46, 50, 50) },
  { id: 'nanzoin', pos: 'MF', no: 14, st: ST_(74, 58, 68, 55, 100), tech: 'hachiju' },
  { id: 'z7', name: '久我', pos: 'MF', no: 7, st: ST_(48, 44, 52, 42, 50) },
  { id: 'z8', name: '神楽', pos: 'MF', no: 8, st: ST_(50, 44, 50, 42, 50) },
  { id: 'z6', name: '一条', pos: 'MF', no: 6, st: ST_(46, 46, 48, 44, 50) },
  { id: 'tsuhaguro', pos: 'FW', no: 10, st: ST_(80, 76, 55, 45, 90), tech: 'hachiju' },
  { id: 'sho', pos: 'FW', no: 11, st: ST_(70, 55, 70, 40, 90), tech: 'hachiju' },
];
const NAMES_M = { yoneno: '米野', wakasugi: '若杉', kikuchi: '菊池', iwayama: '岩山', dewa: '出羽', kagemura: '影村', kotouge: '小峠', kobayashi: '小林', kurusu: '来栖', noda: '野田', kudo: '工藤', nehan: '涅槃', nanzoin: '南蔵院', tsuhaguro: '津波黒', sho: '庄' };
// 必殺技の強さとTP
const TECH_POW = { daichi: [30, 25], fuma: [24, 20], yama: [26, 22], kyoki: [22, 18], tenpu: [24, 20], entei: [32, 30], kiwami: [27, 26], kaminoashiura: [38, 35], hachiju: [34, 32] };
// 4-4-2 の基本の位置（甘栗中から見た向き。相手は上下を反転）
const FORM = { GK: [[15, 40.6]], DF: [[7, 36], [12, 37], [18, 37], [23, 36]], MF: [[8, 30], [13, 31], [17, 31], [22, 30]], FW: [[12, 25.5], [18, 25.5]] };

// ミニゲーム: 2年生（自分たち）5人 対 1年生 6人。先に1点取ったら勝ち。必殺技はまだ使えない
// at: 自分たちから見たピッチの中の位置（横 0〜1、縦 0 が相手ゴール・1 が自分のゴール）
const MINI_2NEN = [
  { id: 'yoneno', pos: 'GK', no: 1, st: ST_(30, 55, 42, 64, 80), at: [0.5, 0.96] },
  { id: 'kikuchi', pos: 'DF', no: 2, st: ST_(40, 52, 50, 56, 60), at: [0.3, 0.78] },
  { id: 'kagemura', pos: 'DF', no: 5, st: ST_(36, 42, 55, 52, 40), at: [0.7, 0.78] },
  { id: 'kobayashi', pos: 'FW', no: 7, st: ST_(48, 45, 60, 40, 60), at: [0.35, 0.58] },
  { id: 'kudo', pos: 'FW', no: 11, st: ST_(66, 62, 50, 35, 70), at: [0.65, 0.58] },
];
const MINI_1NEN = [
  { id: 'iwayama', pos: 'GK', no: 3, st: ST_(30, 70, 34, 64, 60), at: [0.5, 0.96] },
  { id: 'dewa', pos: 'DF', no: 4, st: ST_(32, 36, 56, 42, 40), at: [0.3, 0.8] },
  { id: 'kotouge', pos: 'DF', no: 6, st: ST_(36, 36, 44, 42, 40), at: [0.7, 0.8] },
  { id: 'noda', pos: 'MF', no: 9, st: ST_(44, 36, 46, 38, 40), at: [0.5, 0.68] },
  { id: 'kurusu', pos: 'FW', no: 8, st: ST_(50, 44, 58, 34, 70), at: [0.38, 0.58] },
  { id: 'wanaka', pos: 'FW', no: 12, st: ST_(46, 46, 48, 36, 60), at: [0.62, 0.58] },
];
const NAMES_X = { wanaka: '和中' };
// 試合の設定。DEMO は確認ページの試合デモ（11対11・前後半）
const DEMO = { field: 'stadium', home: HOME, away: AWAY, names: ['甘栗中', '全能学園'], short: ['甘栗中', '全能'], homeTeam: ['amaguri', 'amaguriGK'], awayTeam: ['zenno', 'zennoGK'], halfSec: 150, techs: true };
export const MINI = {
  field: 'school', home: MINI_2NEN, away: MINI_1NEN, names: ['2年生', '1年生'], short: ['2年', '1年'], homeTeam: ['amaguri', 'amaguriGK'], awayTeam: ['bib', 'bib'],
  halfSec: 0, goalsToWin: 1, techs: false, aiPower: 1,
};
// 第一章の練習試合: 甘栗中（若杉はまだいない）対 全能学園。学校のグラウンドで、台本どおりに進む負けイベント
const PRACTICE_HOME = HOME.map((p) => (p.id === 'wakasugi' ? { id: 'wanaka', pos: 'FW', no: 12, st: ST_(46, 46, 48, 36, 60) } : p));
export const ZENNO_PRACTICE = {
  field: 'school', home: PRACTICE_HOME, away: AWAY, names: ['甘栗中', '全能学園'], short: ['甘栗中', '全能'], homeTeam: ['amaguri', 'amaguriGK'], awayTeam: ['zenno', 'zennoGK'],
  halfSec: 0, techs: ['nehan', 'nanzoin', 'tsuhaguro', 'sho'], aiPower: 1.3, scenario: 'zenno',
};
// 操作の説明（出来事が起きたときに一度だけ）
const TUTOR = {
  start: ['1年生と2年生のミニゲーム。先に1点取ったチームの勝ち！', 'ボールを持った選手から、指で引っぱってみよう。引いた道のとおりに走るよ。'],
  pass: ['味方をタップするとパス。何もない所をタップすると、そこへパスが出て、いちばん近い味方が取りに行くよ。'],
  atk: ['相手とぶつかるとコマンドバトル！ 左右のどちらかを選ぼう。', 'ドリブルはスライディングに強く、フェイントはブロックに強い。読みが当たると有利になるよ。', 'まん中の「技」は必殺技。今はまだ使えない。'],
  def: ['ボールを奪うコマンドバトル！ ブロックかスライディングを選ぼう。', '相手がフェイントならブロックは不利、ドリブルならスライディングは不利。読み合いだ！'],
  keep: ['キーパーの剛がシュートを止める番！ キャッチかパンチングを選ぼう。', 'シュートにはパンチング、ループにはキャッチが強いよ。'],
  shot: ['シュートのコマンドバトル！ シュートかループを選ぼう。', 'キーパーがキャッチならシュートが、パンチングならループが決まりやすいよ。'],
  near: ['ゴールの近くまで来た！ 光っているゴールをタップすると、シュートを打てるよ。'],
  defend: ['ボールを取られた！ ボールに近い味方は、自動で追いかけるよ。', 'ほかの選手も、引っぱればその道のとおりに走る。何人にでも指示できるよ。'],
};

const techById = (id) => TECHS.find((t) => t.id === id);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const mdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createMatch(root, cfgIn = {}) {
  const cfg = { ...DEMO, ...cfgIn };
  PITCH = cfg.field === 'school' ? SCHOOL_PITCH : STADIUM_PITCH;
  HALF_SEC = cfg.halfSec;
  SHOT_RANGE = Math.min(16, (PITCH.z1 - PITCH.z0) * 0.4);
  const ac = new AbortController();
  const on = { signal: ac.signal };
  const $ = (s) => root.querySelector(s);
  const topCv = $('.m-top'), gl = $('.m-gl'), ov = $('.m-ov'), fxCv = $('.m-fx'), cmd = $('.m-cmd');
  const tctx = topCv.getContext('2d');
  const talkText = createTalkText($('.m-talk'));
  tctx.imageSmoothingEnabled = false;
  const TP = new Px(tctx);
  const octx = ov.getContext('2d');
  octx.imageSmoothingEnabled = false;
  const stadium = buildMap3D(cfg.field === 'school' ? SCHOOL_FIELD : MATCH_FIELD, MAPS);
  let G = null;
  let rnd = Math.random;

  // --- 選手と試合の準備 ---
  function makeTeam(list, side) {
    const counts = { GK: 0, DF: 0, MF: 0, FW: 0 };
    return list.map((p) => {
      const k = counts[p.pos]++;
      const [bx, bz] = p.at ? [PITCH.x0 + p.at[0] * (PITCH.x1 - PITCH.x0), PITCH.z0 + p.at[1] * (PITCH.z1 - PITCH.z0)] : toPitch(...FORM[p.pos][k]);
      const base = side === 'home' ? [bx, bz] : [PITCH.x0 + PITCH.x1 - bx, PITCH.z0 + PITCH.z1 - bz];
      const look = LOOKS[p.id] ? { ...LOOKS[p.id] } : mobLook('zenno', p.no);
      const kit = side === 'home' ? cfg.homeTeam : cfg.awayTeam;
      look.team = p.pos === 'GK' ? kit[1] : kit[0];
      // 相手の能力は cfg.aiPower 倍（ミニゲームを勝ちやすく）
      const st = side === 'away' && cfg.aiPower ? Object.fromEntries(Object.entries(p.st).map(([k2, v]) => [k2, k2 === 'tp' ? v : Math.round(v * cfg.aiPower)])) : p.st;
      return { ...p, st, tech: (Array.isArray(cfg.techs) ? cfg.techs.includes(p.id) : cfg.techs) ? p.tech : undefined, name: NAMES_M[p.id] ?? NAMES_X[p.id] ?? p.name, side, base, x: base[0], z: base[1], tp: p.st.tp, L: look, dir: side === 'home' ? 'up' : 'down', f: 0, t: 0, stun: 0, path: [], moving: false };
    });
  }
  function newGame() {
    G = { home: makeTeam(cfg.home, 'home'), away: makeTeam(cfg.away, 'away'), score: [0, 0], time: 0, half: 1, phase: 'kickoff', msg: null, msgT: 0,
      ball: { x: PITCH.cx, z: PITCH.cz, y: 0, vx: 0, vz: 0, vy: 0, holder: null, lastSide: null, kickT: 0, spin: 0 }, cool: 0, battle: null, fx: null, flight: null, ctrl: null, kickSide: 'home',
      note: null, seen: new Set(), playT: 0, talk: null, dir: false, rig: null, clock: null, cut: null };
    kickoff('home');
    tutor('start');
    if (cfg.scenario === 'zenno') zennoScenario();
  }
  const all = () => [...G.home, ...G.away];
  const team = (side) => (side === 'home' ? G.home : G.away);
  const other = (side) => (side === 'home' ? 'away' : 'home');
  const attackZ = (side) => (side === 'home' ? PITCH.z0 : PITCH.z1); // そのチームが攻めるゴールの線
  function kickoff(side) {
    for (const p of all()) { p.x = p.base[0]; p.z = p.base[1] + (p.side === 'home' ? 2 : -2); p.path = []; p.stun = 0; p.moving = false; }
    const fws = team(side).filter((p) => p.pos === 'FW');
    fws[0].x = PITCH.cx; fws[0].z = PITCH.cz + (side === 'home' ? 0.6 : -0.6);
    fws[1].x = PITCH.cx + 2.6; fws[1].z = PITCH.cz + (side === 'home' ? 0.4 : -0.4);
    give(fws[0]);
    // ボールを蹴るまで時間は止まったまま（相手も動かない）
    G.phase = 'kickoff'; G.kickSide = side; G.kickWait = 1.4; G.restart = 'kickoff';
    show(side === 'home' ? 'キックオフ！' : `${cfg.names[1]}のキックオフ`, 99);
  }
  // ボールが外に出たら: タッチラインはスローイン、ゴールラインはゴールキックかコーナーキック（ファウル・オフサイドはなし）
  // キックオフと同じく、蹴る（投げる）まで時間は止まる。再開はパスだけ（持ったまま走れない）
  function outOfPlay(bx, bz) {
    const b = G.ball;
    const side = other(b.lastSide ?? 'away'); // 最後に触った側の相手ボール
    let kind, x, z, taker;
    if (bx < PITCH.x0 || bx > PITCH.x1) {
      kind = 'throw'; x = bx < PITCH.x0 ? PITCH.x0 + 0.2 : PITCH.x1 - 0.2; z = clampN(bz, PITCH.z0 + 0.5, PITCH.z1 - 0.5);
    } else {
      const lineZ = bz < PITCH.z0 ? PITCH.z0 : PITCH.z1;
      const defending = lineZ === attackZ('home') ? 'away' : 'home'; // そのゴールを守る側
      if (side === defending) { kind = 'goalkick'; x = PITCH.cx + (bx < PITCH.cx ? -2 : 2); z = lineZ + (lineZ === PITCH.z0 ? 2.5 : -2.5); }
      else { kind = 'corner'; x = bx < PITCH.cx ? PITCH.x0 + 0.3 : PITCH.x1 - 0.3; z = lineZ + (lineZ === PITCH.z0 ? 0.3 : -0.3); }
    }
    const tm = team(side);
    taker = kind === 'goalkick' ? tm.find((q) => q.pos === 'GK') : tm.filter((q) => q.pos !== 'GK').sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z))[0];
    for (const q of all()) { q.path = []; q.moving = false; q.stun = 0; }
    taker.x = x; taker.z = z;
    // 相手は少し離れる
    for (const o of team(other(side))) { const d = Math.hypot(o.x - x, o.z - z); if (d < 3) { const k = 3 / Math.max(0.1, d); o.x = clampN(x + (o.x - x) * k, PITCH.x0 + 0.3, PITCH.x1 - 0.3); o.z = clampN(z + (o.z - z) * k, PITCH.z0 + 0.3, PITCH.z1 - 0.3); } }
    give(taker);
    if (side === 'home') G.ctrl = taker;
    G.phase = 'kickoff'; G.kickSide = side; G.kickWait = 1.4; G.restart = kind;
    show({ throw: 'スローイン', goalkick: 'ゴールキック', corner: 'コーナーキック' }[kind], 1.2);
  }
  // キックオフのあと、最初にボールが動いたら試合が動き出す
  function startPlay() { if (G.phase === 'kickoff') { G.phase = 'play'; G.msgT = 0; } }
  function give(p) {
    const b = G.ball;
    b.holder = p; b.vx = b.vz = b.vy = 0; b.y = 0; b.lastSide = p.side;
    if (p.side === 'home' && p.pos !== 'GK') G.ctrl = p;
  }
  // col: 文字の色（自分たちに良いことは金、悪いことは青。ふつうは白）
  const GOOD = '#ffd84a', BAD = '#8ab8ff';
  function show(text, sec = 1.2, big = true, col = '#ffffff') { G.msg = { text, big, col }; G.msgT = sec; }
  // 操作の説明: 出ているあいだは試合を止め、画面を押すと次へ。then は説明が終わったあとにすること
  function tutor(key, then) {
    if (!cfg.tutorial || G.seen.has(key) || !TUTOR[key]) { then?.(); return; }
    G.seen.add(key);
    G.note = { lines: TUTOR[key], i: 0, then };
  }
  function nextNote() {
    const n = G.note;
    if (++n.i < n.lines.length) return;
    G.note = null;
    n.then?.();
  }

  // --- 入力 ---
  // ・味方の選手から指で引っぱる → その選手の矢印（道筋）。何人にでも出せて、どの選手も矢印どおりに走る
  // ・タップはパス: 味方をタップ → その選手へ／何もない所 → そこへ蹴り、いちばん近い味方が取りに行く
  // ・相手ゴールの近くをタップ → シュート
  const W = FRAME.W, H = FRAME.BOT;
  let touch = null;
  const toLocal = (e) => { const r = ov.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const ground = (x, y) => pickGround(stadium, (x / W) * 2 - 1, 1 - (y / H) * 2);
  // 画面で見た位置で、いちばん近い味方（体のまん中あたり）を探す
  function homeAt(sx, sy, r = 16) {
    let best = null, bd = r;
    for (const p of G.home) {
      const s = proj(p.x, 0.8, p.z);
      if (!s) continue;
      const d = Math.hypot(s[0] - sx, s[1] - sy);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  const canTouch = () => G && !G.dir && !G.talk && (G.phase === 'play' || (G.phase === 'kickoff' && G.kickSide === 'home'));
  ov.addEventListener('pointerdown', (e) => {
    if (G?.talk) { nextTalk(); return; }
    if (G?.note) { nextNote(); return; }
    if (!canTouch()) return;
    const [x, y] = toLocal(e);
    touch = { id: e.pointerId, x, y, t: performance.now(), moved: 0, pts: [], who: homeAt(x, y) };
    ov.setPointerCapture?.(e.pointerId);
  }, on);
  topCv.addEventListener('pointerdown', () => { if (G?.talk) nextTalk(); else if (G?.note) nextNote(); }, on);
  ov.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const [x, y] = toLocal(e);
    touch.moved = Math.max(touch.moved, Math.hypot(x - touch.x, y - touch.y));
    if (touch.moved > 8 && touch.who) {
      const g = ground(x, y);
      const last = touch.pts[touch.pts.length - 1];
      if (g && (!last || Math.hypot(g[0] - last[0], g[1] - last[1]) > 0.3)) touch.pts.push(g);
      touch.who.path = touch.pts.map(([px, pz]) => ({ x: clampN(px, PITCH.x0 + 0.3, PITCH.x1 - 0.3), z: clampN(pz, PITCH.z0 + 0.3, PITCH.z1 - 0.3) }));
      if (touch.who === G.ball.holder) { if (G.phase === 'kickoff' && G.restart !== 'kickoff') touch.who.path = []; else startPlay(); }
    }
  }, on);
  const endTouch = (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const tap = touch.moved <= 8 && performance.now() - touch.t < 400;
    const { x, y } = touch;
    touch = null;
    if (tap && canTouch()) onTap(x, y);
  };
  ov.addEventListener('pointerup', endTouch, on);
  ov.addEventListener('pointercancel', endTouch, on);

  function onTap(sx, sy) {
    const h = G.ball.holder;
    const g = ground(sx, sy);
    if (h && h.side === 'home') {
      // 相手ゴールの近く → シュート（キックオフ中は打てない）
      if (g && G.phase === 'play' && h.z - PITCH.z0 < SHOT_RANGE && g[1] < PITCH.z0 + 4.5 && g[0] > PITCH.goalX0 - 3 && g[0] < PITCH.goalX1 + 3) { requestShot(h, g[0]); return; }
      // 味方をタップ → パス
      const mate = homeAt(sx, sy, 22);
      if (mate === h) return;
      if (mate) { pass(h, mate); startPlay(); return; }
      // 何もない所 → そこへパス（いちばん近い味方が取りに行く）
      if (g) { passTo(h, clampN(g[0], PITCH.x0 + 0.5, PITCH.x1 - 0.5), clampN(g[1], PITCH.z0 + 0.5, PITCH.z1 - 0.5)); startPlay(); }
    }
  }

  // --- ボール ---
  function pass(from, to) {
    const b = G.ball;
    const lead = 0.6;
    const tx = to.x + Math.sign(to.x - from.x) * 0, tz = to.z + (to.side === 'home' ? -lead : lead);
    const d = Math.hypot(tx - from.x, tz - from.z);
    const sp = Math.min(17, kickSpeed(d + 3)); // 受け手に届いても、まだ勢いが残る強さ
    b.holder = null; b.x = from.x; b.z = from.z;
    b.vx = ((tx - from.x) / d) * sp; b.vz = ((tz - from.z) / d) * sp; b.vy = d > 9 ? 3 : 0.8; b.y = 0.2;
    b.lastSide = from.side; b.kickT = 0.25; b.target = to;
    to.path = [];
    if (to.side === 'home') G.ctrl = to;
  }
  // 地面の1点へのパス: その点で止まる強さで蹴る。受け手は、止まる所にいちばん近い味方
  function passTo(from, tx, tz) {
    const b = G.ball;
    const d = Math.max(0.5, Math.hypot(tx - from.x, tz - from.z));
    const sp = kickSpeed(d);
    b.holder = null; b.x = from.x; b.z = from.z;
    b.vx = ((tx - from.x) / d) * sp; b.vz = ((tz - from.z) / d) * sp; b.vy = d > 9 ? 3 : 0.8; b.y = 0.2;
    b.lastSide = from.side; b.kickT = 0.25;
    const to = team(from.side).filter((q) => q !== from && q.pos !== 'GK' && q.stun <= 0).sort((a, c) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(c.x - tx, c.z - tz))[0] ?? null;
    b.target = to;
    if (to) { to.path = []; if (to.side === 'home') G.ctrl = to; }
  }
  function requestShot(p, gx) {
    const t = p.tech && TECH_POW[p.tech] && techById(p.tech)?.kind.startsWith('シュート') ? p.tech : null;
    startBattle({ kind: 'shot', atk: p, def: team(other(p.side)).find((q) => q.pos === 'GK'), aimX: clampN(gx ?? PITCH.cx, PITCH.goalX0 + 0.8, PITCH.goalX1 - 0.8), atkTech: t });
  }

  // --- コマンドバトル ---
  // コマンド: 左右の2つは普通の動き、まん中は必殺技（その選手が使えるときだけ）
  // 読み合い: フェイントはブロックに強く、ドリブルはスライディングに強い（相手は見えない）
  const CMDS = {
    atk: [{ k: 'dribble', label: 'ドリブル' }, { k: 'feint', label: 'フェイント' }],
    def: [{ k: 'block', label: 'ブロック' }, { k: 'slide', label: 'スライディング' }],
    shot: [{ k: 'shoot', label: 'シュート' }, { k: 'loop', label: 'ループ' }],
    keep: [{ k: 'catch', label: 'キャッチ' }, { k: 'punch', label: 'パンチング' }],
  };
  const MSG = { atk: 'ディフェンスが来た！ どうする？', def: 'ボールをうばえ！', shot: 'シュートだ！ どうする？', keep: '相手のシュートだ！ どうする？' };
  const REVEAL = 1.9; // 数値を見せる時間（最後の 1.1 秒は勝ち負けも）
  function startBattle(B) {
    G.battle = B; G.phase = 'battle';
    for (const p of all()) p.moving = false;
    const userSide = B.atk.side === 'home' ? 'atk' : 'def';
    B.user = userSide;
    const me = B[userSide];
    const role = B.kind === 'shot' ? (userSide === 'atk' ? 'shot' : 'keep') : userSide;
    B.role = role;
    const kind = { atk: 'オフェンス', def: 'ディフェンス', shot: 'シュート', keep: 'キーパー' }[role];
    B.choices = CMDS[role].map((c) => ({ ...c }));
    B.tech = null;
    if (me.tech) {
      const t = techById(me.tech);
      if (t && t.kind.startsWith(kind)) B.tech = { k: 'tech', tech: me.tech, label: t.name, cost: TECH_POW[me.tech][1], ok: me.tp >= TECH_POW[me.tech][1] };
    }
    cmd.hidden = true;
    // 練習試合の終わり: 剛は相手のシュートを『大地の手』で全部止める（選ばなくても）
    if (G.rig?.autoKeep && role === 'keep') { choose({ k: 'tech', tech: 'daichi', cost: 0 }); return; }
    tutor(role, renderCmd);
  }
  function renderCmd() {
    const B = G.battle;
    if (!B || G.phase !== 'battle') { cmd.hidden = true; return; }
    cmd.innerHTML = '';
    cmd.hidden = false;
    const msg = document.createElement('p');
    msg.className = 'msg';
    msg.textContent = MSG[B.role];
    const row = document.createElement('div');
    row.className = 'row';
    const btn = (c, cls) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls;
      b.innerHTML = c.k === 'tech' ? `技<small>${c.label}<br>TP ${c.cost}</small>` : c.label;
      b.disabled = c.ok === false;
      b.onclick = () => choose(c);
      return b;
    };
    row.append(btn(B.choices[0], 'cmd-l'));
    if (B.tech) row.append(btn(B.tech, 'cmd-tech'));
    else { const d = document.createElement('span'); d.className = 'cmd-tech none'; d.textContent = '技'; row.append(d); }
    row.append(btn(B.choices[1], 'cmd-r'));
    cmd.append(msg, row);
    B.choices.push(...(B.tech ? [B.tech] : []));
  }
  // 相手の選び方: TP が足りれば、ときどき必殺技。普通の動きは半々
  function aiChoice(p, role) {
    const kind = { atk: 'オフェンス', def: 'ディフェンス', shot: 'シュート', keep: 'キーパー' }[role];
    if (p.tech) {
      const t = techById(p.tech);
      const [, cost] = TECH_POW[p.tech];
      if (t && t.kind.startsWith(kind) && p.tp >= cost && rnd() < 0.35) return { k: 'tech', tech: p.tech, cost };
    }
    return CMDS[role][rnd() < 0.5 ? 0 : 1];
  }
  // 数値（テクニック）: 動きごとに使う能力が違う
  function power(p, c) {
    const s = p.st;
    const base = {
      dribble: s.body * 0.6 + s.speed * 0.4, feint: s.speed * 0.6 + s.kick * 0.4,
      block: s.body * 0.6 + s.guard * 0.4, slide: s.speed * 0.5 + s.guard * 0.5,
      shoot: s.kick, loop: s.kick * 0.85 + s.speed * 0.15,
      catch: s.guard + 6, punch: s.body * 0.4 + s.guard * 0.7,
    }[c.k] ?? (c.k === 'tech' ? null : 40);
    let v = base ?? (p === G.battle.atk ? (G.battle.kind === 'shot' ? s.kick : (s.body + s.speed) / 2) : (G.battle.kind === 'shot' ? s.guard + 6 : (s.body + s.guard) / 2));
    v *= 0.85 + rnd() * 0.3;
    if (c.k === 'tech') v += TECH_POW[c.tech][0] * (0.9 + rnd() * 0.2);
    return v;
  }
  const BEATS = { feint: 'block', dribble: 'slide', loop: 'catch', shoot: 'punch' }; // 攻め側が読み勝つ組み合わせ
  function choose(c) {
    const B = G.battle;
    cmd.hidden = true;
    const aiRole = { atk: 'def', def: 'atk', shot: 'keep', keep: 'shot' }[B.role];
    const foe = B[B.user === 'atk' ? 'def' : 'atk'];
    // 練習試合: 涅槃は甘栗中のシュートを、必ず『神の足裏』で止める
    const theirs = G.rig && aiRole === 'keep' && foe.tech ? { k: 'tech', tech: foe.tech, cost: 0 } : aiChoice(foe, aiRole);
    const atkC = B.user === 'atk' ? c : theirs, defC = B.user === 'atk' ? theirs : c;
    if (atkC.k === 'tech') B.atk.tp -= atkC.cost;
    if (defC.k === 'tech') B.def.tp -= defC.cost;
    let a = power(B.atk, atkC), d = power(B.def, defC);
    // 読み合い: 読み勝った側が1.3倍（必殺技どうし・片方だけ必殺技のときは読み合いなし）
    if (atkC.k !== 'tech' && defC.k !== 'tech') { if (BEATS[atkC.k] === defC.k) a *= 1.3; else d *= 1.3; }
    if (B.kind === 'shot') a *= clampN(1.25 - Math.abs(B.atk.z - attackZ(B.atk.side)) / 34, 0.55, 1.15);
    // 練習試合: 結果は台本どおり（甘栗中はほとんど勝てない。最後は剛が必ず止める）
    if (G.rig) {
      const homeAtk = B.atk.side === 'home';
      const homeWins = B.kind === 'shot' ? !homeAtk : rnd() < G.rig.duel;
      const atkWins = homeAtk === homeWins;
      if ((a >= d) !== atkWins) [a, d] = [d, a];
      if (a === d) atkWins ? a++ : d++;
    }
    B.pow = [Math.round(a), Math.round(d)];
    B.result = { win: a >= d ? 'atk' : 'def', punch: defC.k === 'punch' };
    // 演出: 負けた側の必殺技はカットインだけ、勝った側の必殺技は最後まで
    const seq = [];
    const winC = B.result.win === 'atk' ? atkC : defC, loseC = B.result.win === 'atk' ? defC : atkC;
    if (loseC.k === 'tech') seq.push({ tech: loseC.tech, full: false });
    if (winC.k === 'tech') seq.push({ tech: winC.tech, full: true });
    B.seq = seq;
    B.atkC = atkC; B.defC = defC;
    // 読み合い: 必殺技なしのとき、読み勝った側（atk / def）
    B.read = atkC.k !== 'tech' && defC.k !== 'tech' ? (BEATS[atkC.k] === defC.k ? 'atk' : 'def') : null;
    // まず両方の選んだ動きと数値を見せ、少しおいて勝ったほうに「勝ち」
    G.phase = 'reveal'; G.revealT = REVEAL;
  }
  function nextFx() {
    const B = G.battle;
    const s = B.seq.shift();
    if (!s) { G.fx = null; fxCv.hidden = true; settle(); return; }
    const t = techById(s.tech);
    // 物語の試合では、上の画面の点数・時間、土のグラウンド、技を使う人・シュートを打つ人を合わせる
    let opts = {};
    if (G.clock != null) {
      const user = B.atk.tech === s.tech ? B.atk : B.def;
      const keeperTech = t.kind === 'キーパー';
      opts = { dirt: cfg.field === 'school', score: scoreText(), clock: `前半${String(Math.floor(G.clock)).padStart(2, '0')}分`, user: LOOKS[user.id] ? user.id : undefined, shooter: keeperTech && LOOKS[B.atk.id] ? B.atk.id : undefined };
    }
    G.fx = { player: playTech(t, fxCv, opts), t: 0, end: s.full ? (t.big ? 5.3 : 4.3) : 2.0 };
    fxCv.hidden = false;
    G.phase = 'fx';
  }
  function settle() {
    const B = G.battle;
    const win = B.result.win;
    G.phase = 'play';
    G.cool = 2.5;
    if (B.kind === 'shot') {
      // ボールをゴールへ飛ばし、着いたら決まる／止める
      const gz = attackZ(B.atk.side);
      G.flight = { from: [B.atk.x, B.atk.z], to: [B.aimX, gz + (B.atk.side === 'home' ? -0.4 : 0.4)], t: 0, dur: 0.55, goal: win === 'atk', shooter: B.atk, keeper: B.def, punch: B.result.punch };
      G.ball.holder = null;
      G.phase = 'flight';
    } else if (win === 'atk') {
      B.def.stun = 3.2; // 負けた選手は点滅して動けない
      B.atk.dash = 1.0; B.atk.safe = 3.5; // 抜いた直後はしばらく次の相手とぶつからない
      show(B.atk.side === 'home' ? (B.atkC.k === 'tech' ? '抜いた！' : 'かわした！') : '抜かれた…', 1.3, true, B.atk.side === 'home' ? GOOD : BAD);
    } else {
      give(B.def);
      B.atk.stun = 3.2; B.def.safe = 3.0;
      if (B.def.side === 'home') G.ctrl = B.def;
      show(B.def.side === 'home' ? (B.defC.k === 'tech' ? '奪った！' : 'うばった！') : '取られた…', 1.3, true, B.def.side === 'home' ? GOOD : BAD);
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
  function speedOf(p) { return (1.9 + (p.st.speed / 100) * 1.85) * (p.dash > 0 ? 1.4 : 1); }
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
    const shiftZ = (by.z - PITCH.cz) * 0.6 + (attacking ? fwd * 5 : -fwd * 1.5);
    const shiftX = (by.x - PITCH.cx) * 0.3;
    return [clampN(p.base[0] + shiftX, PITCH.x0 + 1, PITCH.x1 - 1), clampN(p.base[1] + shiftZ, PITCH.z0 + 1.5, PITCH.z1 - 1.5)];
  }
  function step(dt) {
    if (!G) return;
    G.msgT = Math.max(0, G.msgT - dt);
    for (const w of waiters.splice(0)) { if (w.fn()) w.res(); else waiters.push(w); }
    if (G.talk) { G.talk.shown += dt * 40; return; }
    if (G.phase === 'cut') {
      G.cut.t += dt; G.cut.player.step(dt);
      if (G.cut.t >= G.cut.end) { fxCv.hidden = true; G.phase = 'cine'; const r = G.cut.res; G.cut = null; r(); }
      return;
    }
    if (G.phase === 'cine') { stepCine(dt); return; }
    if (G.phase === 'fx') {
      G.fx.t += dt; G.fx.player.step(dt);
      if (G.fx.t >= G.fx.end) nextFx();
      return;
    }
    if (G.phase === 'battle') return;
    if (G.phase === 'reveal') { G.revealT -= dt; if (G.revealT <= 0) nextFx(); return; }
    if (G.note) return;
    if (G.phase === 'kickoff') {
      // 相手のキックオフは、少し待ってから味方へパス
      if (G.kickSide === 'away') { G.kickWait -= dt; if (G.kickWait <= 0) { const h = G.ball.holder; const m = G.restart === 'kickoff' ? team('away').filter((q) => q.pos === 'FW' && q !== h)[0] : bestMate(h); pass(h, m); G.phase = 'play'; G.msgT = 0; } }
      else { for (const p of G.home) if (p.path.length) { const q = p.path[0]; if (moveTo(p, q.x, q.z, dt)) p.path.shift(); } stepBall(dt); animate(dt); }
      return;
    }
    if (G.phase === 'goal') { if (G.msgT <= 0 && !G.dir) kickoff(G.kickSide); return; }
    if (G.phase === 'half') { if (G.msgT <= 0) { G.half = 2; kickoff('away'); } return; }
    if (G.phase === 'end') {
      if (G.endT != null) { G.endT -= dt; if (G.endT <= 0 && !G.ended) { G.ended = true; cfg.onEnd?.({ win: G.score[0] > G.score[1], score: [...G.score] }); } }
      return;
    }
    if (G.phase === 'flight') { stepFlight(dt); animate(dt); return; }
    if (G.note) return; // 説明が出ているあいだは止まる
    G.time += dt;
    G.playT += dt;
    if (G.clock != null) G.clock = Math.min(29, G.clock + dt / 6);
    if (HALF_SEC && G.time >= HALF_SEC * G.half) {
      if (G.half === 1) { G.phase = 'half'; show('前半終了', 2); return; }
      G.phase = 'end'; show(`試合終了  ${G.score[0]} - ${G.score[1]}`, 99);
      if (cfg.onEnd) { G.endT = 2.2; } else endButton();
      return;
    }
    G.cool = Math.max(0, G.cool - dt);
    const b = G.ball;
    if (cfg.tutorial) {
      if (b.holder?.side === 'home' && G.playT > 2.5) tutor('pass');
      if (b.holder?.side === 'home' && b.holder.pos !== 'GK' && b.holder.z - PITCH.z0 < SHOT_RANGE) tutor('near');
      if (b.holder?.side === 'away') tutor('defend');
      if (G.note) return;
    }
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
      const near2 = sorted[1] && mdist(sorted[1], b.holder ?? b) < (side === 'home' ? 5 : 3);
      const chasers = sorted.slice(0, 1).concat(near2 ? [sorted[1]] : []);
      for (const p of tm) {
        if (p.stun > 0) { p.moving = false; continue; }
        // 矢印を引いた選手は、その道筋を優先（ボールを持っていない味方も）
        if (side === 'home' && p.path.length) {
          const q = p.path[0];
          if (moveTo(p, q.x, q.z, dt)) p.path.shift();
          continue;
        }
        if (p === b.holder) { if (side === 'away') aiHolder(p, dt); else if (p.pos === 'GK') p.moving = false; else autoDribble(p, dt); continue; }
        if (chasers.includes(p)) {
          const tg = b.holder ?? b;
          moveTo(p, tg.x, tg.z, dt, b.holder ? (side === 'away' ? 0.75 : p === chasers[0] ? 0.9 : 0.75) : 1);
          continue;
        }
        // パスの受け手はボールへ寄る
        // 転がるボールが止まる所へ先回りし、近づいたらボールへ
        if (!b.holder && b.target === p) {
          const near = Math.hypot(b.x - p.x, b.z - p.z) < 1.2;
          const v = Math.hypot(b.vx, b.vz), r = v > 0.01 ? rollDist(v) / v : 0;
          moveTo(p, near ? b.x : b.x + b.vx * r, near ? b.z : b.z + b.vz * r, dt);
          continue;
        }
        const [fx, fz] = formationSpot(p);
        moveTo(p, fx, fz, dt, 0.8);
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
  // 味方のボール持ち（矢印なし）: ゴールの方へゆっくり運ぶ。パス・シュートはタップで
  function autoDribble(p, dt) {
    const goalZ = attackZ(p.side);
    if (Math.abs(p.z - goalZ) < 6) { p.moving = false; return; }
    const tx = clampN(p.x + (PITCH.cx - p.x) * 0.3, PITCH.x0 + 2, PITCH.x1 - 2);
    moveTo(p, tx, goalZ, dt, 0.6);
  }
  function aiHolder(p, dt) {
    const goalZ = attackZ(p.side);
    // シュートが届く所まで来たら打つ
    if (G.rig?.noShoot) {
      // 練習試合のまん中: 全能学園はシュートを打たず、パスで回し続ける
      if (Math.abs(p.z - goalZ) < 13 && rnd() < dt * 2) { const back = team(p.side).filter((q) => q !== p && q.pos !== 'GK' && Math.abs(q.z - goalZ) > 12); const m = back[Math.floor(rnd() * back.length)]; if (m) { pass(p, m); return; } }
    } else if (Math.abs(p.z - goalZ) < 12 && Math.abs(p.x - PITCH.cx) < 9 && G.cool <= 0) { requestShot(p, PITCH.cx + (rnd() - 0.5) * 4); return; }
    // 近くに相手がいたら、ときどきパス
    const near = Math.min(...G.home.map((o) => mdist(o, p)));
    if (near < 2.2 && rnd() < dt * 0.9) { const m = bestMate(p); if (m) { pass(p, m); return; } }
    const tx = clampN(PITCH.cx + (p.x - PITCH.cx) * 0.7 + Math.sin(G.time * 0.5 + p.no) * 3, PITCH.x0 + 2, PITCH.x1 - 2);
    moveTo(p, tx, goalZ, dt, 0.8);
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
    const v0 = Math.hypot(b.vx, b.vz), fr = v0 > 0 ? Math.max(0, v0 - BALL_DECEL * dt) / v0 : 0;
    b.vx *= fr; b.vz *= fr; b.spin += Math.hypot(b.vx, b.vz) * dt * 3;
    // ピッチの外へ出たら、スローインなどで再開
    if (b.x < PITCH.x0 || b.x > PITCH.x1 || b.z < PITCH.z0 || b.z > PITCH.z1) { outOfPlay(b.x, b.z); return; }
    // 近くの選手が拾う
    if (b.y < 0.8) {
      let best = null, bd = 0.55;
      for (const p of all()) {
        if (p.stun > 0) continue;
        if (b.kickT > 0 && p.side === b.lastSide && p !== b.target) continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) { give(best); b.target = null; if (best.side !== b.lastSide) show(best.side === 'home' ? 'カット！' : 'カットされた…', 0.9, false, best.side === 'home' ? GOOD : BAD); }
    }
  }
  function stepFlight(dt) {
    const F = G.flight, b = G.ball;
    F.t += dt;
    const k = Math.min(1, F.t / F.dur);
    b.x = F.from[0] + (F.to[0] - F.from[0]) * k; b.z = F.from[1] + (F.to[1] - F.from[1]) * k; b.y = Math.sin(k * Math.PI) * 0.9; b.spin += dt * 30;
    if (k < 1) return;
    G.flight = null;
    if (F.knock) {
      // 体で止めて倒れる: キーパーは点滅し、ボールは横へこぼれる
      F.keeper.stun = 1.6;
      b.holder = null; b.x = F.keeper.x; b.z = F.keeper.z - 0.6; b.vx = (rnd() < 0.5 ? -1 : 1) * 7; b.vz = -3; b.vy = 3; b.lastSide = F.keeper.side; b.kickT = 0.3;
      G.phase = 'cine';
      show('ぐっ……！', 1, false);
      return;
    }
    if (F.goal) {
      const side = F.shooter.side;
      G.score[side === 'home' ? 0 : 1]++;
      b.holder = null; b.vx = b.vz = 0;
      G.phase = 'goal'; G.kickSide = other(side);
      show(side === 'home' ? 'ゴール！！' : '決められた…', 2, true, side === 'home' ? GOOD : BAD);
      if (cfg.goalsToWin && G.score[side === 'home' ? 0 : 1] >= cfg.goalsToWin) { G.phase = 'end'; G.endT = 2.2; }
    } else if (F.punch) {
      // パンチング: ボールを前へはじく（だれのボールでもない）
      const fwd = F.keeper.side === 'home' ? -1 : 1;
      b.holder = null; b.x = F.keeper.x; b.z = F.keeper.z + fwd * 0.6; b.vx = (rnd() - 0.5) * 6; b.vz = fwd * 9; b.vy = 4; b.lastSide = F.keeper.side; b.kickT = 0.3;
      G.phase = 'play';
      show(F.keeper.side === 'home' ? 'はじいた！' : 'はじかれた…', 1.1, true, F.keeper.side === 'home' ? GOOD : BAD);
    } else {
      give(F.keeper);
      G.phase = G.dir ? 'cine' : 'play';
      show(F.keeper.side === 'home' ? '止めた！' : '止められた…', 1.3, true, F.keeper.side === 'home' ? GOOD : BAD);
      // キーパーはすぐ味方へ出す
      setTimeout(() => { if (G?.ball.holder === F.keeper && G.phase === 'play' && !G.dir) { const m = bestMate(F.keeper); if (m) pass(F.keeper, m); } }, F.keeper.side === 'home' ? 900 : 700);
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

  // --- 台本で進む試合（練習試合） ---
  // G.dir のあいだは自分では操作できず、台本が選手とボールを動かす。G.talk は上の画面の会話（押すと次へ）
  const waiters = [];
  const until = (fn) => new Promise((res) => waiters.push({ fn, res }));
  const wait = (sec) => { const t0 = performance.now(); return until(() => performance.now() - t0 >= sec * 1000); };
  const charsOf = (l) => plainLen(l.t) + (l.think ? 2 : 0);
  const talkDone = () => G.talk && G.talk.shown >= charsOf(G.talk.lines[G.talk.i]);
  function nextTalk() {
    const T2 = G.talk;
    if (!talkDone()) { T2.shown = 999; return; }
    T2.shown = 0;
    if (++T2.i < T2.lines.length) return;
    G.talk = null; T2.res();
  }
  const talk = (lines) => new Promise((res) => { G.talk = { lines, i: 0, shown: 0, res }; });
  const sideOf = (id) => all().find((p) => p.id === id);
  const keeperOf = (side) => team(side).find((p) => p.pos === 'GK');
  const scoreText = () => `${G.score[0]}-${G.score[1]}`;
  // 必殺技の演出を最後まで見せる（opts は fx.js の playTech と同じ）
  function cut(id, opts = {}) {
    const t = techById(id);
    return new Promise((res) => {
      G.cut = { player: playTech(t, fxCv, { dirt: cfg.field === 'school', score: scoreText(), clock: `前半${String(Math.floor(G.clock ?? 0)).padStart(2, '0')}分`, ...opts }), t: 0, end: t.big ? 5.3 : 4.3, res };
      fxCv.hidden = false; G.phase = 'cut';
    });
  }
  // 台本の場面: 選手は持ち場へ走り、ボールを持った選手はゴールへ向かう
  function stepCine(dt) {
    const b = G.ball;
    for (const p of all()) {
      p.stun = Math.max(0, p.stun - dt);
      if (p.stun > 0) { p.moving = false; continue; }
      if (p === b.holder) { if (p.cineTo) moveTo(p, p.cineTo[0], p.cineTo[1], dt, 0.9); else p.moving = false; continue; }
      const [fx, fz] = formationSpot(p);
      moveTo(p, fx, fz, dt, 0.7);
    }
    stepBallCine(dt);
    animate(dt);
  }
  function stepBallCine(dt) {
    const b = G.ball;
    if (b.holder) { stepBall(dt); return; }
    b.x += b.vx * dt; b.z += b.vz * dt;
    b.vy -= 18 * dt; b.y = Math.max(0, b.y + b.vy * dt);
    if (b.y === 0) b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0;
    const v0 = Math.hypot(b.vx, b.vz), fr = v0 > 0 ? Math.max(0, v0 - BALL_DECEL * 1.5 * dt) / v0 : 0;
    b.vx *= fr; b.vz *= fr;
    b.x = clampN(b.x, PITCH.x0 + 0.3, PITCH.x1 - 0.3); b.z = clampN(b.z, PITCH.z0 + 0.3, PITCH.z1 - 0.3);
  }
  // 相手の選手 p がボールを持って甘栗中のゴール前へ
  function setAttack(p, x, z) {
    for (const q of all()) { q.path = []; q.stun = 0; q.cineTo = null; }
    G.flight = null;
    p.x = x; p.z = z; give(p);
    for (const q of all()) if (q !== p) { const [fx, fz] = formationSpot(q); q.x = fx; q.z = fz; }
    G.ctrl = null; G.phase = 'cine'; G.msgT = 0;
  }
  // シュート: goal（決まる）/ knock（剛が体で止めて倒れる）/ stop（止める）
  async function shotAt(p, how, dur = 0.55) {
    const k = keeperOf(other(p.side));
    p.cineTo = null;
    G.flight = { from: [p.x, p.z], to: [how === 'goal' ? clampN(k.x + (rnd() < 0.5 ? -2 : 2), PITCH.goalX0 + 0.8, PITCH.goalX1 - 0.8) : k.x, attackZ(p.side) + (how === 'goal' ? 0.4 : -1)], t: 0, dur, goal: how === 'goal', knock: how === 'knock', shooter: p, keeper: k };
    G.ball.holder = null; G.phase = 'flight';
    await until(() => G.phase !== 'flight');
  }
  // 全能学園のゴール（tech があれば必殺技の演出から）
  async function zennoGoal(id, { tech, clock, run = 1.0 } = {}) {
    const p = sideOf(id);
    G.clock = clock;
    setAttack(p, clampN(PITCH.cx + (rnd() - 0.5) * 8, PITCH.x0 + 3, PITCH.x1 - 3), PITCH.z1 - 13);
    p.cineTo = [clampN(p.x + (PITCH.cx - p.x) * 0.5, PITCH.x0 + 2, PITCH.x1 - 2), PITCH.z1 - 8];
    await wait(run);
    if (tech) await cut(tech, { user: id });
    await shotAt(p, 'goal', tech ? 0.3 : 0.5);
    G.msgT = 1.1;
    await wait(1.2);
  }
  async function zennoScenario() {
    G.dir = true; G.clock = 0;
    await until(() => G.phase === 'kickoff');
    await talk([{ who: 'yoneno', t: 'よーし、いくぞ！ 甘栗中、ファイトー！', face: 'yoneno-shout' }, { who: 'nanzoin', t: '……始めよう' }]);
    // 1. 開始10分は台本で: 一度もボールを奪えないまま、0−10
    await zennoGoal('nanzoin', { tech: 'hachiju', clock: 1, run: 1.4 });
    await talk([{ who: 'dewa', t: 'な、なんや今の……ボールが、光っとった……' }, { who: 'noda', t: 'あれが『{八十八ヶ砲|はちじゅうはっかほう}』……！' }]);
    await zennoGoal('tsuhaguro', { tech: 'hachiju', clock: 2, run: 1.2 });
    await talk([{ who: 'iwayama', t: 'ふ、ふたりとも同じシュートば打てるとや……！？' }, { who: 'yoneno', t: 'くっ……まだまだ！ 次は止める！', face: 'yoneno-shout' }]);
    const order = ['sho', 'nanzoin', 'z7', 'tsuhaguro', 'sho', 'z8', 'nanzoin', 'tsuhaguro'];
    for (const [i, id] of order.entries()) await zennoGoal(id, { clock: 3 + i, run: 0.7 });
    await talk([{ who: 'sho', t: 'おいおい、もう二桁だぞ' }, { who: 'nanzoin', t: '……まだだ' }]);
    // 2. 自分で操作できる試合（1分ほど）。全能学園はパスで回し続け、コマンドバトルはほとんど勝てない
    G.dir = false; G.rig = { duel: 0.12, noShoot: true };
    kickoff('home');
    const t0 = G.playT;
    await until(() => G.playT - t0 > 25 && G.phase === 'play' && !G.battle);
    await talk([{ who: 'kurusu', t: 'なんやこれ……ボールに触ることもできん……' }, { who: 'kobayashi', t: 'なんか、ずっと夢見とるみたいやね〜' }, { who: 'dewa', t: 'もうやめようや……' }]);
    await until(() => G.playT - t0 > 60 && G.phase === 'play' && !G.battle);
    // 3. 前半の終わり: 剛が何度倒れても立ち上がり、『大地の手』に目覚める
    G.dir = true; G.rig = null; G.clock = 25;
    cmd.hidden = true;
    const yoneno = keeperOf('home');
    for (const id of ['sho', 'nanzoin']) {
      const p = sideOf(id);
      setAttack(p, PITCH.cx + (id === 'sho' ? -3 : 3), PITCH.z1 - 10);
      await wait(0.8);
      await shotAt(p, 'knock', 0.4);
      await wait(1.6);
      if (id === 'sho') await talk([{ who: 'kikuchi', t: '剛！' }, { who: 'yoneno', t: '……っ、まだまだ……！' }]);
    }
    await talk([
      { who: 'nanzoin', t: 'なぜ立つ。もう結果は見えているだろう' },
      { who: 'yoneno', t: 'まだ……試合は、終わっとらん……！' },
      { who: 'yoneno', t: '俺がゴールを守っとる限り、甘栗中は負けとらんったい！', face: 'yoneno-shout' },
      { who: 'nanzoin', t: '……{津波黒|つはぐろ}' },
      { who: 'tsuhaguro', t: '……' },
    ]);
    const ts = sideOf('tsuhaguro');
    setAttack(ts, PITCH.cx, PITCH.z1 - 12);
    ts.cineTo = [PITCH.cx, PITCH.z1 - 8];
    await wait(1.2);
    yoneno.tech = 'daichi';
    await cut('daichi', { shooter: 'tsuhaguro' });
    await shotAt(ts, 'stop', 0.3);
    show('止めた！！', 1.5, true, GOOD);
    await wait(1.2);
    await talk([{ who: 'sho', t: 'と、止めた……！？ {津波黒|つはぐろ}のシュートを！？' }, { who: 'tsuhaguro', t: '……' }, { who: 'kikuchi', t: '剛……！' }, { who: 'yoneno', t: '止めた……。これが、俺の……！', face: 'yoneno-shout' }]);
    // 4. 少しだけ試合（30秒ほど）。相手のシュートは、剛が全部止める
    G.dir = false; G.rig = { duel: 0.12, autoKeep: true };
    G.phase = 'play';
    setTimeout(() => { if (G?.ball.holder === yoneno && G.phase === 'play') { const m = bestMate(yoneno); if (m) pass(yoneno, m); } }, 600);
    const t1 = G.playT;
    await until(() => G.playT - t1 > 30 && G.phase === 'play' && !G.battle);
    // 5. 南蔵院が切り上げる
    G.dir = true; G.rig = null; G.phase = 'cine'; cmd.hidden = true;
    show('試合終了', 1.6);
    await wait(1.4);
    await talk([
      { who: 'nanzoin', t: '……十分だ。引き上げるぞ' },
      { who: 'sho', t: 'え、まだ前半だぞ？' },
      { who: 'nanzoin', t: '確かめたいことは、確かめた' },
      { who: 'nanzoin', t: '米野 剛……全国で待っている', face: 'nanzoin-grin' },
    ]);
    G.phase = 'end'; G.ended = true;
    cfg.onEnd?.({ win: false, done: true, score: [...G.score] });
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
    const blink = Math.floor(performance.now() / 110) % 2 === 0;
    const people = all().filter((p) => !(p.stun > 0 && blink)).map((p) => ({ x: p.x * T, y: p.z * T, L: p.L, dir: p.dir, pose: p.moving ? 'walk' : (p === b.holder && p.pos === 'GK' ? 'catch' : 'stand'), f: p.f }));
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
    // 矢印（指で引いた道筋）: 縁どりのある太い線と、先の三角
    if (G.phase === 'play' || G.phase === 'kickoff') for (const p of G.home) {
      if (!p.path.length) continue;
      const pts = [proj(p.x, 0.05, p.z), ...p.path.map((q) => proj(q.x, 0.05, q.z))].filter(Boolean);
      if (pts.length < 2) continue;
      const col = p === G.ball.holder ? '#ffe14a' : '#7cf07c';
      for (const [w, cc] of [[5, '#1c3a1c'], [3, col]]) for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cc, w);
      const [ex, ey] = pts[pts.length - 1], [px, py] = pts[Math.max(0, pts.length - 3)];
      const a = Math.atan2(ey - py, ex - px);
      const tri = (r) => [[ex + Math.cos(a) * r, ey + Math.sin(a) * r], [ex + Math.cos(a + 2.4) * r, ey + Math.sin(a + 2.4) * r], [ex + Math.cos(a - 2.4) * r, ey + Math.sin(a - 2.4) * r]];
      P.poly(tri(8), '#1c3a1c'); P.poly(tri(6), col);
    }
    // ボールを持っている選手の足もとに、チームの色の輪（赤＝自分たち、青＝相手）
    const bh = G.ball.holder;
    if (bh && G.phase !== 'fx' && G.phase !== 'cut') {
      const s = proj(bh.x, 0.02, bh.z);
      if (s) { octx.save(); octx.strokeStyle = bh.side === 'home' ? '#ff6a3a' : '#5a9aff'; octx.lineWidth = 2; octx.globalAlpha = 0.9; octx.beginPath(); octx.ellipse(s[0], s[1], 9, 4, 0, 0, Math.PI * 2); octx.stroke(); octx.restore(); }
    }
    // 操作する選手の印（頭の上の▼）
    if (c && G.phase !== 'fx' && !G.dir) {
      const s = proj(c.x, 2.15, c.z);
      if (s) { const bob = Math.round(Math.sin(performance.now() / 150)); P.poly([[s[0] - 4, s[1] - 6 + bob], [s[0] + 4, s[1] - 6 + bob], [s[0], s[1] + bob]], '#ffe14a'); }
    }
    // ボールを持っているときは、シュートできる場所を示す
    if (b().holder?.side === 'home' && G.phase === 'play') {
      const a = proj(PITCH.goalX0, 0.02, PITCH.z0 + 0.1), z = proj(PITCH.goalX1, 0.02, PITCH.z0 + 0.1);
      if (a && z) P.alpha(0.5 + 0.3 * Math.sin(performance.now() / 200), () => P.rect(a[0], a[1] - 2, z[0] - a[0], 3, '#ff7a4a'));
    }
    // 文字
    if (G.msg && G.msgT > 0 && !G.note && !G.talk) {
      const t = textSprite(G.msg.text, 16, G.msg.col ?? '#ffffff', '#1c1822');
      const sc = G.msg.big ? 2 : 1;
      octx.drawImage(t, Math.round(W / 2 - (t.width * sc) / 2), Math.round(H * 0.16 - (t.height * sc) / 2), t.width * sc, t.height * sc);
    }
    if (G.phase === 'kickoff' && G.kickSide === 'home' && !G.note && !G.talk && !G.dir) {
      for (const [i, line] of (G.restart === 'kickoff' ? ['タップでパス', '選手から引っぱって走らせる'] : ['タップでパスして再開']).entries()) {
        const t = textSprite(line, 16, '#ffe14a', '#1c1822');
        octx.drawImage(t, Math.round(W / 2 - t.width / 2), Math.round(H * 0.16 + 24 + i * 18));
      }
    }
    if (G.phase === 'battle' || G.phase === 'reveal') P.alpha(0.3, () => P.rect(0, 0, W, H, '#000'));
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
    if (G.talk) { const l = G.talk.lines[G.talk.i]; const m = { kind: l.think ? 'think' : 'say', who: l.who, text: l.t, face: l.face, shown: G.talk.shown, done: talkDone() }; talkText({ ...m, face: drawTalkTop(tctx, m) }); return; }
    if (G.note) { const m = { kind: 'sys', text: G.note.lines[G.note.i], shown: 999, done: true }; talkText({ ...m, face: drawTalkTop(tctx, m) }); return; }
    talkText(null);
    P.rect(0, 0, W, FRAME.TOP, '#10141e');
    for (let y = 0; y < FRAME.TOP; y += 2) P.rect(0, y, W, 1, '#121826');
    // スコアと時間
    P.rect(4, 4, 232, 24, '#1e2638'); P.rect(4, 4, 232, 1, '#3a4660');
    const a = textSprite(cfg.short[0], 16, '#ffffff'), sc = textSprite(`${G.score[0]}-${G.score[1]}`, 16, '#ffd23f'), z = textSprite(cfg.short[1], 16, '#ffffff');
    tctx.drawImage(a, 6, 5); tctx.drawImage(sc, 8 + a.width, 5); tctx.drawImage(z, 10 + a.width + sc.width, 5);
    const min = HALF_SEC ? Math.min(MATCH_MIN * G.half, Math.floor((G.time / HALF_SEC) * MATCH_MIN)) : 0;
    const tm = textSprite(G.clock != null ? `前半${String(Math.floor(G.clock)).padStart(2, '0')}分` : HALF_SEC ? `${G.half === 1 ? '前半' : '後半'}${String(min).padStart(2, '0')}分` : `先に${cfg.goalsToWin}点`, 16, '#c8d0e0');
    tctx.drawImage(tm, 236 - tm.width, 5);
    const B = G.battle;
    if (B && (G.phase === 'battle' || G.phase === 'reveal' || G.phase === 'fx')) {
      // VS: 左が甘栗中、右が全能学園
      const home = B.atk.side === 'home' ? B.atk : B.def, away = home === B.atk ? B.def : B.atk;
      // 斜めに分けた赤（甘栗中）と青（相手）
      P.poly([[0, 32], [W / 2 + 14, 32], [W / 2 - 14, 152], [0, 152]], '#8a2a1a');
      P.poly([[W / 2 + 18, 32], [W, 32], [W, 152], [W / 2 - 10, 152]], '#24357a');
      P.poly([[0, 32], [W / 2 + 14, 32], [W / 2 + 10, 40], [0, 40]], '#c84a2a');
      P.poly([[W / 2 + 18, 32], [W, 32], [W, 40], [W / 2 + 16, 40]], '#3a5ac8');
      face(home, -4, 44, 1.5); face(away, W - 92, 44, 1.5, true);
      // 名前の札
      const plate = (p, x, right) => {
        const t = textSprite(p.name, 16, '#ffffff', '#1c1822');
        P.rect(x, 118, 96, 18, right ? '#1a2a60' : '#601a10'); P.rect(x, 118, 96, 1, '#ffffff');
        tctx.drawImage(t, Math.round(right ? x + 92 - t.width : x + 4), 117);
        tpBar(p, x, 140, 96);
      };
      plate(home, 2, false); plate(away, W - 98, true);
      const vs = textSprite('VS', 16, '#ffe14a', '#1c1822');
      tctx.save(); tctx.imageSmoothingEnabled = false; tctx.drawImage(vs, W / 2 - vs.width, 56, vs.width * 2, vs.height * 2); tctx.restore();
      // 選んだあと: 両者の数値（テクニック）
      // 選んだあと: 両者の選んだ動き・数値。少しおいて、勝ったほうに「勝ち！」（読みが当たったら「読み勝ち！」）、負けたほうは暗く
      if (B.pow && (G.phase === 'reveal' || G.phase === 'fx')) {
        const homeAtk = home === B.atk;
        const hp = homeAtk ? B.pow[0] : B.pow[1], ap = homeAtk ? B.pow[1] : B.pow[0];
        const hc = homeAtk ? B.atkC : B.defC, acx = homeAtk ? B.defC : B.atkC;
        const decided = G.phase === 'fx' || G.revealT <= 1.1;
        const winSide = (B.result.win === 'atk' ? B.atk : B.def).side;
        const readSide = B.read ? (B.read === 'atk' ? B.atk : B.def).side : null;
        if (decided) P.alpha(0.55, () => P.poly(winSide === 'home' ? [[W / 2 + 18, 32], [W, 32], [W, 152], [W / 2 - 10, 152]] : [[0, 32], [W / 2 + 14, 32], [W / 2 - 14, 152], [0, 152]], '#000000'));
        const label = (c) => (c.k === 'tech' ? techById(c.tech)?.name : Object.values(CMDS).flat().find((q) => q.k === c.k)?.label) ?? '';
        const tag = (c, right) => {
          const t = textSprite(label(c), 16, c.k === 'tech' ? '#ffd84a' : '#ffffff', '#1c1822');
          const x = right ? W - 4 - t.width - 4 : 4;
          P.rect(x, 40, t.width + 4, 19, '#0c0e16'); tctx.drawImage(t, x + 2, 40);
        };
        tag(hc, false); tag(acx, true);
        const big = (s, x, y, col) => { const t = textSprite(s, 16, col, '#1c1822'); tctx.save(); tctx.imageSmoothingEnabled = false; tctx.drawImage(t, Math.round(x - t.width), y, t.width * 2, t.height * 2); tctx.restore(); };
        const res = (side, x) => {
          if (!decided) return;
          const win = side === winSide;
          const t = textSprite(win ? (readSide === side ? '読み勝ち！' : '勝ち！') : '負け', 16, win ? '#ffd84a' : '#9aa0b0', '#1c1822');
          tctx.drawImage(t, Math.round(x - t.width / 2), 99);
        };
        big(String(hp).padStart(3, '0'), 66, 56, decided ? (winSide === 'home' ? '#ffd23f' : '#8a8a96') : '#ffffff');
        big(String(ap).padStart(3, '0'), W - 66, 56, decided ? (winSide === 'away' ? '#ffd23f' : '#8a8a96') : '#ffffff');
        res('home', 66); res('away', W - 66);
      }
      return;
    }
    // ピッチの縮図
    const mx = 6, my = 34, mw = 62, mh = 114;
    P.rect(mx - 2, my - 2, mw + 4, mh + 4, '#2a3348'); P.rect(mx, my, mw, mh, cfg.field === 'school' ? '#a8865a' : '#2f7a34');
    P.rect(mx, my + mh / 2, mw, 1, '#7ac06a'); P.ring(mx + mw / 2, my + mh / 2, 7, 1, '#7ac06a');
    const kx = mw / (PITCH.x1 - PITCH.x0), kz = mh / (PITCH.z1 - PITCH.z0);
    for (const p of all()) P.rect(mx + (p.x - PITCH.x0) * kx - 1, my + (p.z - PITCH.z0) * kz - 1, 3, 3, p.side === 'home' ? '#ff7a4a' : cfg.awayTeam[0] === 'bib' ? '#f0e040' : '#e8e8f0');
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
    // いまボールを持っているチーム（赤＝自分たち、青＝相手）
    const hs = G.ball.holder?.side;
    if (hs) {
      P.rect(74, 106, 162, 19, hs === 'home' ? '#8a2a1a' : '#24357a');
      const t = textSprite(`${cfg.names[hs === 'home' ? 0 : 1]}のボール`, 16, '#ffffff');
      tctx.drawImage(t, 78, 105);
    }
    const hint = hs === 'home' ? 'タップ→パス' : 'ぶつかって奪え';
    if (!G.dir) { const t = textSprite(hint, 16, '#9aa2b4'); tctx.drawImage(t, 78, 128); }
  }
  function tpBar(p, x, y, w) {
    TP.rect(x, y, w, 7, '#0a0c12'); TP.rect(x + 1, y + 1, (w - 2) * (p.tp / p.st.tp), 5, '#3ab0e8');
    const t = textSprite(`TP ${Math.floor(p.tp)}`, 16, '#c8e8ff');
    tctx.save(); tctx.translate(x + w - 30, y - 9); tctx.scale(0.5, 0.5); tctx.drawImage(t, 0, 0); tctx.restore();
  }

  newGame();
  return {
    step(dt) { step(dt); draw(); },
    destroy() { ac.abort(); cmd.hidden = true; fxCv.hidden = true; talkText(null); },
    get state() { return G; },
    reset: newGame,
    // テスト用: 指定の操作をそのまま行う
    tap: onTap, choose: (i) => G.battle && choose(G.battle.choices[i]), screenOf: (x, z) => proj(x, 0, z),
  };
}
