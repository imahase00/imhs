// ブラウザでの通し確認: node tests/e2e/run.mjs
// docs/ を一時コピーして GitHub Pages と同じ /imhs/ 配下で配信し、実際の画面を操作する。
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { launch, OUT, ROOT, IPHONE16, PC, sleep } from './helpers.mjs';
import { playTurn } from './puztre-helpers.mjs';
import { player } from './ib-play.mjs';
import { playMatch } from './ib-match.mjs';
import { pathToFileURL } from 'node:url';
import { startServer } from '../../tools/serve.mjs';
import * as R from '../../docs/games/merge-journey/rules.js';
import * as S from '../../docs/games/merge-journey/save-schema.js';
import { GAME_ID, SCHEMA } from '../../docs/games/merge-journey/data.js';

const SITE = join(OUT, 'site');
rmSync(SITE, { recursive: true, force: true });
cpSync(join(ROOT, 'docs'), SITE, { recursive: true });
const PORT = 20000 + Math.floor(Math.random() * 20000);
const BASE = '/imhs/';
const URL0 = `http://127.0.0.1:${PORT}${BASE}`;
let server = await startServer(PORT, SITE, BASE);

const results = [];
async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push(['OK', name, Date.now() - t]);
    console.log(`  ✔ ${name}`);
  } catch (e) {
    results.push(['NG', name, Date.now() - t, e]);
    console.log(`  ✖ ${name}\n    ${e.stack?.split('\n').slice(0, 3).join('\n    ')}`);
  }
}

function backupFile(name, data) {
  const p = join(OUT, name);
  writeFileSync(p, JSON.stringify({ format: 'imhs-backup', gameId: GAME_ID, schema: SCHEMA, exportedAt: new Date().toISOString(), data }));
  return p;
}

const browser = await launch();
const ctx = await browser.createBrowserContext();
const problems = [];
const external = [];
function watch(page, tag) {
  page.on('pageerror', (e) => problems.push(`${tag} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${tag} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${tag} HTTP ${r.status()} ${r.url()}`); });
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(`http://127.0.0.1:${PORT}/`) && !/^(data|blob|chrome-extension):/.test(u)) external.push(u);
  });
}

const gameState = (page) => page.evaluate(() => window.__mergeJourney?.state);
const waitSaved = (page) => page.waitForFunction(() => window.__mergeJourney && !window.__mergeJourney.saving(), { timeout: 5000 });
async function skipTalks(page) {
  for (let k = 0; k < 6; k++) {
    if (await page.$eval('#talk', (el) => el.hidden)) return;
    await page.click('#talk-skip');
    await sleep(150);
  }
}
async function cellCenter(page, i) {
  const b = await (await page.$(`.cell[data-i="${i}"]`)).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
const itemsOnBoard = (s) => s.board.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);

let page = await ctx.newPage();
watch(page, 'main');
await page.setViewport(PC);

console.log(`IMHS E2E  ${URL0}`);

await step('ランチャー表示・初回は「遊ぶ」・オフライン準備完了', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  const label = await page.$eval('[data-play="merge-journey"]', (a) => a.textContent.trim());
  assert.equal(label, '遊ぶ');
  await page.waitForFunction(() => document.querySelector('#offline').classList.contains('ready'), { timeout: 30000 });
  const swUrl = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope);
  assert.equal(swUrl, URL0, 'SWのscopeが公開パス');
});

await step('テーマ切替（ライト→ダーク→絵本）が即時反映・保存', async () => {
  await page.click('#btn-settings');
  await page.waitForSelector('.backup .btn');
  await page.click('[data-theme-opt="dark"]');
  assert.equal(await page.$eval('html', (e) => e.dataset.theme), 'dark');
  await page.click('[data-theme-opt="ehon"]');
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await page.$eval('html', (e) => e.dataset.theme), 'ehon');
  await page.click('#btn-settings');
  await page.waitForSelector('.backup .btn');
  await page.click('[data-theme-opt="light"]');
  await page.click('#btn-close');
});

await step('通常の入口から: 生成2回→ドラッグで合成→納品（PC・マウス）', async () => {
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('[data-play="merge-journey"]')]);
  await page.waitForSelector('#talk:not([hidden])');
  await skipTalks(page);
  await page.click('[data-gen="fruit"]');
  await page.click('[data-gen="fruit"]');
  let s = await gameState(page);
  const [a, b] = itemsOnBoard(s);
  assert.ok(a !== undefined && b !== undefined, 'りんごが2個');
  const p1 = await cellCenter(page, a);
  const p2 = await cellCenter(page, b);
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await page.mouse.move(p2.x, p2.y, { steps: 8 });
  await page.mouse.up();
  s = await gameState(page);
  assert.deepEqual(s.board[b], { c: 'fruit', l: 2 }, '移動先に1段上');
  assert.equal(s.board[a], null);
  await page.click('.card.quest .btn');
  await skipTalks(page);
  s = await gameState(page);
  assert.equal(s.coins, 10);
  assert.equal(s.quests.komorebi, 1);
  await page.screenshot({ path: join(OUT, 'e2e-after-first-quest.png') });
});

await step('盤面外へのドロップ・異種への移動は品物を保持', async () => {
  await page.click('[data-gen="fruit"]');
  let s = await gameState(page);
  const idx = itemsOnBoard(s);
  const p = await cellCenter(page, idx[0]);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(5, 5, { steps: 6 });
  await page.mouse.up();
  const s2 = await gameState(page);
  assert.deepEqual(s2.board, s.board, '盤面外ドロップで変化なし');
});

await step('選択→タップで移動・合成（選択表示に名称・段階・次の進化先）', async () => {
  await page.click('[data-gen="fruit"]');
  let s = await gameState(page);
  const ones = s.board.map((x, i) => (x && x.c === 'fruit' && x.l === 1 ? i : -1)).filter((i) => i >= 0);
  await page.click(`.cell[data-i="${ones[0]}"]`);
  const info = await page.$eval('#info', (e) => e.textContent);
  assert.match(info, /りんご/);
  assert.match(info, /Lv\.1/);
  assert.match(info, /りんごのペア/, '発見済みの次段階は名称表示');
  await page.click(`.cell[data-i="${ones[1]}"]`);
  s = await gameState(page);
  assert.deepEqual(s.board[ones[1]], { c: 'fruit', l: 2 });
});

await step('削除と取り消し（UI）', async () => {
  let s = await gameState(page);
  const i = itemsOnBoard(s)[0];
  await page.click(`.cell[data-i="${i}"]`);
  const btns = await page.$$('#info .btn');
  await btns[btns.length - 1].click(); // 手放す
  s = await gameState(page);
  assert.equal(s.board[i], null);
  await page.click('#info .btn'); // 元に戻す
  s = await gameState(page);
  assert.ok(s.board[i]);
  assert.equal(s.lastDeleted, null);
});

await step('保存して再読み込み → 同じ状態で再開', async () => {
  await waitSaved(page);
  const before = await gameState(page);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__mergeJourney?.state);
  const after = await gameState(page);
  assert.deepEqual(after.board, before.board);
  assert.equal(after.coins, before.coins);
});

await step('二重タブ: 2つ目は操作できず案内を表示', async () => {
  const p2 = await ctx.newPage();
  watch(p2, 'tab2');
  await p2.goto(URL0 + 'games/merge-journey/index.html', { waitUntil: 'networkidle0' });
  const txt = await p2.$eval('#modal-panel', (e) => e.textContent);
  assert.match(txt, /別の画面で遊んでいます/);
  assert.equal(await p2.evaluate(() => window.__mergeJourney), undefined);
  await p2.close();
});

await step('ランチャーへ戻ると「つづきから」と島の状況', async () => {
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#btn-back')]);
  const label = await page.$eval('[data-play="merge-journey"]', (a) => a.textContent.trim());
  assert.equal(label, 'つづきから');
  assert.match(await page.$eval('.chip', (e) => e.textContent), /こもれび島・旅の途中/);
});

await step('不正なバックアップは拒否し、現在のデータを保持', async () => {
  const bad = backupFile('bad-backup.json', { ...R.newGame(1), board: [] });
  await page.click('#btn-settings');
  await page.waitForSelector('.backup .btn');
  const input = await page.$('#file');
  await page.evaluate(() => { window.__pick = true; });
  await page.$$eval('.backup .btn', (b) => b[1].click()); // ファイルから復元（input.click は無害）
  await input.uploadFile(bad);
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.$eval('#confirm', (e) => e.textContent), /復元できません/);
  await page.click('#confirm-actions .btn');
  const brokenJson = join(OUT, 'broken.json');
  writeFileSync(brokenJson, '{"format":"imhs-backup",');
  await page.$$eval('.backup .btn', (b) => b[1].click());
  await input.uploadFile(brokenJson);
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.$eval('#confirm', (e) => e.textContent), /読み取れません/);
  await page.click('#confirm-actions .btn');
  const future = join(OUT, 'future.json');
  writeFileSync(future, JSON.stringify({ format: 'imhs-backup', gameId: GAME_ID, schema: 99, data: {} }));
  await page.$$eval('.backup .btn', (b) => b[1].click());
  await input.uploadFile(future);
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.$eval('#confirm', (e) => e.textContent), /新しい版/);
  await page.click('#confirm-actions .btn');
});

// しおかぜ島へ渡れる直前の状態（こもれび島5件達成・200コイン）
const preShio = (() => {
  let s = R.newGame(42);
  s.pending = [];
  s.quests.komorebi = 5;
  s.coins = 200;
  s.gens = ['fruit', 'sweet'];
  s.routes = ['shiokaze'];
  s.flags = ['stall', 'teaSeats', 'welcomeParty'];
  s.storage = { cap: 6, items: Array(6).fill(null) };
  s.orders.enabled = true;
  s.dialogues = ['arrive-komorebi', 'k1', 'k2', 'k3', 'k4', 'k5'];
  s.discovered = ['fruit-1', 'fruit-2', 'fruit-3', 'fruit-4', 'fruit-5', 'sweet-1', 'sweet-2', 'sweet-3', 'sweet-4'];
  s = R.normalize(s);
  assert.deepEqual(S.validate(s), []);
  return s;
})();

await step('バックアップ復元: 内容を表示して上書き確認 → 反映', async () => {
  const file = backupFile('pre-shiokaze.json', preShio);
  await page.$$eval('.backup .btn', (b) => b[1].click());
  await (await page.$('#file')).uploadFile(file);
  await page.waitForSelector('#confirm:not([hidden])');
  const txt = await page.$eval('#confirm', (e) => e.textContent);
  assert.match(txt, /こもれび島/);
  assert.match(txt, /200コイン/);
  assert.match(txt, /5\/15/);
  await page.$$eval('#confirm-actions .btn', (b) => b[1].click());
  await page.waitForFunction(() => /復元しました/.test(document.querySelector('#toast').textContent));
});

await step('バックアップ保存（ダウンロード）にゲームID・スキーマ版・日時', async () => {
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT, eventsEnabled: true }).catch(() => {});
  const json = await page.evaluate(async () => {
    const m = await import('./shared/storage.js');
    return m.makeBackup(await m.loadSave('merge-journey'));
  });
  assert.equal(json.gameId, 'merge-journey');
  assert.equal(json.schema, 1);
  assert.ok(json.exportedAt);
  assert.ok(S.parseBackup(json).ok);
  await page.click('#btn-close');
});

await step('オフライン: サーバー停止後も起動し、未訪問の島へ渡れる', async () => {
  await new Promise((r) => server.close(r));
  server.closeAllConnections?.();
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-play="merge-journey"]');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('[data-play="merge-journey"]')]);
  await page.waitForFunction(() => window.__mergeJourney?.state);
  await page.click('#btn-map');
  const btn = await page.$$('.isle .btn.gold');
  assert.equal(btn.length, 1, '航路を開くボタン');
  await btn[0].click();
  await page.waitForSelector('#talk:not([hidden])');
  await skipTalks(page);
  const s = await gameState(page);
  assert.equal(s.island, 'shiokaze');
  assert.equal(s.coins, 50);
  assert.ok(s.gens.includes('shell'));
  await page.waitForFunction(() => {
    const img = document.querySelector('#scene-img');
    return img.complete && img.naturalWidth > 0 && /shiokaze/.test(img.src);
  }, { timeout: 5000 });
  await page.click('[data-gen="shell"]');
  // 全画像がキャッシュから読めること
  const broken = await page.evaluate(async () => {
    const m = await (await fetch('../../asset-manifest.json')).json();
    const bad = [];
    for (const f of m.files) { const r = await fetch('../../' + f).catch(() => null); if (!r || !r.ok) bad.push(f); }
    return bad;
  });
  assert.deepEqual(broken, []);
  await page.screenshot({ path: join(OUT, 'e2e-offline-shiokaze.png') });
});

await step('オフラインで再読み込み → 保存再開（島・生産元を保持）', async () => {
  await waitSaved(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__mergeJourney?.state);
  const s = await gameState(page);
  assert.equal(s.island, 'shiokaze');
  assert.equal(s.board.filter((x) => x && x.c === 'shell').length, 1);
});

// 灯台点灯の直前（ほしあかり4件達成・灯火と花冠を所持）
const preEnd = (() => {
  let s = structuredClone(preShio);
  s.unlockedIslands = ['komorebi', 'shiokaze', 'hoshiakari'];
  s.visited = ['komorebi', 'shiokaze', 'hoshiakari'];
  s.routes = ['shiokaze', 'hoshiakari'];
  s.island = 'hoshiakari';
  s.quests = { komorebi: 5, shiokaze: 5, hoshiakari: 4 };
  s.gens = ['fruit', 'sweet', 'shell', 'gear', 'flower', 'light'];
  s.flags.push('invitation', 'dancer', 'pierStall', 'shipSail', 'flowerGuide', 'flowerPath', 'signposts');
  s.board[50] = { c: 'light', l: 6 };
  s.board[51] = { c: 'flower', l: 6 };
  s.discovered.push('light-6', 'flower-6');
  assert.deepEqual(S.validate(s), []);
  return s;
})();

await step('更新: 新版を準備→「更新する」で切替、セーブは継続', async () => {
  server = await startServer(PORT, SITE, BASE);
  // 新しい版を配置（sw.js の版を変える）
  const swp = join(SITE, 'sw.js');
  writeFileSync(swp, readFileSync(swp, 'utf8').replace(/const VERSION = '[^']*';/, "const VERSION = 'e2e-update';"));
  const before = await gameState(page);
  await waitSaved(page);
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#update:not([hidden])', { timeout: 30000 });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#btn-update')]);
  await page.waitForFunction(() => document.querySelector('#offline').classList.contains('ready'), { timeout: 30000 });
  assert.match(await page.$eval('#ver', (e) => e.textContent), /e2e-update/);
  const keys = await page.evaluate(() => caches.keys());
  assert.equal(keys.filter((k) => k.startsWith('imhs@')).length, 1, '旧キャッシュを削除');
  assert.ok(keys[0].includes('/imhs/::e2e-update'));
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('[data-play="merge-journey"]')]);
  await page.waitForFunction(() => window.__mergeJourney?.state);
  const after = await gameState(page);
  assert.deepEqual(after.board, before.board, 'セーブはキャッシュ更新と独立');
});

await step('灯台点灯 → エンディング → クリア後も合成・注文・島移動', async () => {
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#btn-back')]);
  await page.click('#btn-settings');
  await page.waitForSelector('.backup .btn');
  await page.$$eval('.backup .btn', (b) => b[1].click());
  await (await page.$('#file')).uploadFile(backupFile('pre-ending.json', preEnd));
  await page.waitForSelector('#confirm:not([hidden])');
  await page.$$eval('#confirm-actions .btn', (b) => b[1].click());
  await page.waitForFunction(() => /復元しました/.test(document.querySelector('#toast').textContent));
  await page.click('#btn-close');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('[data-play="merge-journey"]')]);
  await page.waitForFunction(() => window.__mergeJourney?.state);
  await page.click('.card.quest .btn');
  await page.waitForSelector('#talk:not([hidden])');
  // 会話を最後まで「つぎへ」で読む
  for (let k = 0; k < 20 && !(await page.$eval('#talk', (e) => e.hidden)); k++) { await page.click('#talk-next'); await sleep(80); }
  await page.waitForSelector('#modal:not([hidden])');
  assert.match(await page.$eval('#modal-panel', (e) => e.textContent), /灯台に光が灯りました/);
  await page.screenshot({ path: join(OUT, 'e2e-ending.png') });
  await page.click('#modal-panel .actions .btn');
  let s = await gameState(page);
  assert.equal(s.cleared, true);
  assert.ok(await page.$eval('#scene', (e) => e.classList.contains('lit')));
  await page.click('[data-gen="light"]');
  await page.click('.card.order .swap');
  await page.click('#btn-map');
  await page.$$eval('.isle .btn', (b) => b[0].click());
  s = await gameState(page);
  assert.equal(s.island, 'komorebi');
  await page.click('#btn-settings');
  await page.$$eval('#modal-panel .btn', (b) => b[0].click()); // 会話を読み返す
  assert.match(await page.$eval('#modal-panel', (e) => e.textContent), /エピローグ/);
  await page.click('#modal-panel .iconbtn');
  await waitSaved(page);
});

await step('iPhone 16 幅（タッチ）: 56マスが画面内・タップ操作で合成', async () => {
  const p = await ctx.newPage();
  watch(p, 'iphone');
  await page.close();
  await p.setViewport(IPHONE16);
  await p.goto(URL0 + 'games/merge-journey/index.html', { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => window.__mergeJourney?.state);
  const geo = await p.evaluate(() => {
    const cells = [...document.querySelectorAll('.cell')];
    const vw = innerWidth, vh = innerHeight;
    const inView = cells.filter((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= vw && r.top >= 0 && r.bottom <= vh; }).length;
    const nav = document.querySelector('.navbar').getBoundingClientRect();
    return { n: cells.length, inView, size: cells[0].getBoundingClientRect().width, navBottom: nav.bottom, vh, sw: document.documentElement.scrollWidth, vw };
  });
  assert.equal(geo.n, 56);
  assert.equal(geo.inView, 56, '56マスすべて表示');
  assert.ok(geo.size >= 44, `マスの大きさ ${geo.size}px`);
  assert.ok(geo.navBottom <= geo.vh, 'メニューまで画面内');
  assert.ok(geo.sw <= geo.vw, '横スクロールなし');
  await p.tap('[data-gen="light"]');
  await p.tap('[data-gen="light"]');
  const s = await gameState(p);
  const ones = s.board.map((x, i) => (x && x.c === 'light' && x.l === 1 ? i : -1)).filter((i) => i >= 0);
  await p.tap(`.cell[data-i="${ones[0]}"]`);
  await p.tap(`.cell[data-i="${ones[1]}"]`);
  const s2 = await gameState(p);
  assert.ok(s2.board.some((x) => x && x.c === 'light' && x.l === 2));
  await p.screenshot({ path: join(OUT, 'e2e-iphone.png') });
  page = p;
});

// ---------------------------------------------------------------- ひだまり菜園
const hgState = (p) => p.evaluate(() => window.__hidamari?.state);
const hgSaved = (p) => p.waitForFunction(() => window.__hidamari && !window.__hidamari.saving(), { timeout: 5000 });
async function hgSkip(p) {
  for (let k = 0; k < 10; k++) {
    if (await p.$eval('#talk', (el) => el.hidden)) return;
    await p.tap('#talk-skip');
    await sleep(120);
  }
}
async function hgSleep(p) {
  const day = (await hgState(p)).day;
  await p.tap('#btn-sleep');
  await sleep(200);
  if (!(await p.$eval('#modal', (e) => e.hidden))) await p.tap('#modal .actions .btn:last-child');
  await p.waitForFunction((d) => window.__hidamari.state.day === d + 1, {}, day);
  await sleep(800);
  await hgSkip(p);
}

await step('ひだまり菜園: ランチャーに2本目として並び、通常の入口から起動（iPhone 16 幅）', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  const titles = await page.$$eval('.cover-title b', (b) => b.map((x) => x.textContent));
  assert.deepEqual(titles, ['マージの旅', 'ひだまり菜園', '森のとりで', '漂流発明記 ― 霧の島 ―', 'にげろ！とうふ', 'パズトレ', 'イナビカリ α版']);
  // スマホ幅は横スライド: 縦スクロールなしで1枚ずつ、点で切り替え
  const lay = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth, overflow: getComputedStyle(document.querySelector('#games')).overflowX }));
  assert.equal(lay.overflow, 'auto');
  assert.ok(lay.sw <= lay.vw, 'ページ全体は横にはみ出さない');
  await page.tap('#pager button:nth-child(2)');
  await page.waitForFunction(() => document.querySelector('#pager button:nth-child(2)').getAttribute('aria-current') === 'true', { timeout: 3000 });
  // スライドが止まるまで待ち、2本目の「遊ぶ」が画面内に収まることを確認
  await page.waitForFunction(() => {
    const r = document.querySelector('[data-play="hidamari-garden"]').getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth;
  }, { timeout: 3000 });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('[data-play="hidamari-garden"]')]);
  await page.waitForFunction(() => window.__hidamari?.state);
  assert.equal(await page.$eval('#talk', (e) => e.hidden), false, '最初の会話');
  await hgSkip(page);
  const geo = await page.evaluate(() => {
    const plots = [...document.querySelectorAll('.plot')].map((e) => e.getBoundingClientRect());
    return { n: plots.length, w: plots[0].width, right: Math.max(...plots.map((r) => r.right)), vw: innerWidth, sw: document.documentElement.scrollWidth };
  });
  assert.equal(geo.n, 6);
  assert.ok(geo.w >= 90, `畑の大きさ ${geo.w}px`);
  assert.ok(geo.sw <= geo.vw && geo.right <= geo.vw, '横スクロールなし');
});

await step('ひだまり菜園: 種まき→水やり→おやすみ×3→収穫→とよさんへ届ける→作業小屋が開く', async () => {
  for (let i = 0; i < 3; i++) await page.tap(`.plot[data-i="${i}"]`);
  let s = await hgState(page);
  assert.equal(s.plots.filter((p) => p.c === 'carrot').length, 3);
  for (let d = 0; d < 3; d++) {
    for (let i = 0; i < 3; i++) await page.tap(`.plot[data-i="${i}"]`);
    await hgSleep(page);
  }
  assert.equal(await page.$$eval('.plot.ripe', (e) => e.length), 3);
  await page.tap('#btn-harvest-all');
  s = await hgState(page);
  assert.equal(s.inv.carrot, 3);
  const coins = s.coins;
  await page.tap('.card.quest[data-who="toyo"] .btn');
  await sleep(200);
  s = await hgState(page);
  assert.equal(s.quests.toyo, 1);
  assert.equal(s.coins, coins + 20);
  assert.equal(s.bench.length, 1);
  await hgSkip(page);
  await page.tap('#btn-workshop');
  assert.match(await page.$eval('#modal-panel', (e) => e.textContent), /にんじんケーキ/);
  await page.tap('#modal-panel h2 .iconbtn');
  await hgSaved(page);
  await page.screenshot({ path: join(OUT, 'e2e-hidamari.png') });
});

await step('ひだまり菜園: 再読み込みで同じ日・同じかごから再開、ランチャーは「つづきから」', async () => {
  const before = await hgState(page);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__hidamari?.state);
  const after = await hgState(page);
  assert.equal(after.day, before.day);
  assert.equal(after.coins, before.coins);
  assert.deepEqual(after.quests, before.quests);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#btn-back')]);
  assert.equal(await page.$eval('[data-play="hidamari-garden"]', (a) => a.textContent.trim()), 'つづきから');
  assert.equal(await page.$eval('[data-play="merge-journey"]', (a) => a.textContent.trim()), 'つづきから', 'マージの旅のセーブは別に残る');
});

await step('ひだまり菜園: バックアップ復元（日付・依頼数を表示）→ 収穫祭 → エンディング', async () => {
  const HG = await import('../../docs/games/hidamari-garden/rules.js');
  const HD = await import('../../docs/games/hidamari-garden/data.js');
  const HS = await import('../../docs/games/hidamari-garden/save-schema.js');
  let s = HG.newGame(5);
  s.day = 128;
  s.coins = 999;
  s.pending = [];
  s.quests = { toyo: 6, sora: 6, yuzu: 6 };
  s.seeds = [...HD.CROP_IDS];
  s.recipes = [...HD.GOOD_IDS];
  s.bench = [{ r: null, left: 0 }, { r: null, left: 0 }, { r: null, left: 0 }];
  s.bigCan = true;
  s.flags = [...HD.FESTIVAL_FLAGS];
  s.decor = ['flowerpot', 'fence', 'bench'];
  s.orders.enabled = true;
  s.dialogues = HD.QUEST_LIST.flatMap((q) => [`${q.id}-intro`, `${q.id}-thanks`]).concat(['opening', 'festivalReady']);
  s = HG.normalize(s);
  assert.deepEqual(HS.validate(s), []);
  const file = join(OUT, 'hidamari-festival.json');
  writeFileSync(file, JSON.stringify({ format: 'imhs-backup', gameId: 'hidamari-garden', schema: 1, exportedAt: new Date().toISOString(), data: s }));
  await page.tap('#btn-settings');
  await page.waitForSelector('.backup');
  const idx = await page.$$eval('.backup', (rows) => rows.findIndex((r) => /ひだまり菜園/.test(r.textContent)));
  assert.ok(idx >= 0, 'バックアップ欄にひだまり菜園');
  await page.evaluate((k) => document.querySelectorAll('.backup')[k].querySelectorAll('.btn')[1].click(), idx);
  await (await page.$('#file')).uploadFile(file);
  await page.waitForSelector('#confirm:not([hidden])');
  const txt = await page.$eval('#confirm', (e) => e.textContent);
  assert.match(txt, /4年目 春 8日目/);
  assert.match(txt, /18\/18/);
  await page.$$eval('#confirm-actions .btn', (b) => b[1].click());
  await page.waitForFunction(() => /復元しました/.test(document.querySelector('#toast').textContent));
  await page.click('#btn-close');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('[data-play="hidamari-garden"]')]);
  await page.waitForFunction(() => window.__hidamari?.state);
  await page.tap('.card.festival .btn');
  await page.waitForSelector('#talk:not([hidden])');
  for (let k = 0; k < 6 && !(await page.$eval('#talk', (e) => e.hidden)); k++) { await page.tap('#talk-next'); await sleep(100); }
  await page.waitForSelector('#modal:not([hidden])');
  assert.match(await page.$eval('#modal-panel', (e) => e.textContent), /はじめての収穫祭/);
  await page.screenshot({ path: join(OUT, 'e2e-hidamari-ending.png') });
  await page.tap('#modal-panel .actions .btn');
  await hgSaved(page);
  assert.equal((await hgState(page)).cleared, true);
  await hgSleep(page);
  assert.equal((await hgState(page)).day, 129, 'クリア後も続けて遊べる');
});

// ---------------------------------------------------------------- 森のとりで
const ffState = (p) => p.evaluate(() => window.__forestFort && { save: window.__forestFort.save, phase: window.__forestFort.phase, hero: window.__forestFort.hero });
async function ffSkip(p) {
  for (let k = 0; k < 12; k++) {
    if (await p.$eval('#talk', (el) => el.hidden)) return;
    await p.tap('#talk-skip');
    await sleep(120);
  }
}
/** キー操作で目的地まで歩く（砦の建物は回り込む必要がない位置を選ぶ） */
async function ffWalkTo(p, x, y) {
  for (let k = 0; k < 80; k++) {
    const h = (await ffState(p)).hero;
    const dx = x - h.x;
    const dy = y - h.y;
    if (Math.hypot(dx, dy) < 30) return;
    const keys = [];
    if (Math.abs(dx) > 20) keys.push(dx > 0 ? 'd' : 'a');
    if (Math.abs(dy) > 20) keys.push(dy > 0 ? 's' : 'w');
    for (const k2 of keys) await p.keyboard.down(k2);
    await sleep(Math.min(250, Math.max(40, Math.hypot(dx, dy) / 300 * 1000 * 0.6)));
    for (const k2 of keys) await p.keyboard.up(k2);
  }
  throw new Error('目的地に着けません');
}

await step('森のとりで: バックアップ復元 → ランチャーの3本目から起動（iPhone 16 幅）', async () => {
  const FS = await import('../../docs/games/forest-fort/sim.js');
  const FV = await import('../../docs/games/forest-fort/save-schema.js');
  const s = FS.newSave(9);
  s.coins = 500;
  s.pending = [];
  s.seen = ['opening', 'pads'];
  assert.deepEqual(FV.validate(s), []);
  const file = join(OUT, 'forest-500.json');
  writeFileSync(file, JSON.stringify({ format: 'imhs-backup', gameId: 'forest-fort', schema: 1, exportedAt: new Date().toISOString(), data: s }));
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#btn-settings');
  await page.waitForSelector('.backup .btn');
  const idx = await page.$$eval('.backup', (rows) => rows.findIndex((r) => /森のとりで/.test(r.textContent)));
  await page.evaluate((k) => document.querySelectorAll('.backup')[k].querySelectorAll('.btn')[1].click(), idx);
  await (await page.$('#file')).uploadFile(file);
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.$eval('#confirm', (e) => e.textContent), /500コイン/);
  await page.$$eval('#confirm-actions .btn', (b) => b[1].click());
  await page.waitForFunction(() => /復元しました/.test(document.querySelector('#toast').textContent));
  await page.click('#btn-close');
  await page.tap('#pager button:nth-child(3)');
  await page.waitForFunction(() => {
    const r = document.querySelector('[data-play="forest-fort"]').getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth;
  }, { timeout: 3000 });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('[data-play="forest-fort"]')]);
  await page.waitForFunction(() => window.__forestFort, { timeout: 15000 });
  await ffSkip(page);
  const st = await ffState(page);
  assert.equal(st.save.coins, 500);
  assert.equal(st.phase, 'rest');
  const geo = await page.evaluate(() => ({ cw: document.querySelector('#view').getBoundingClientRect().width, vw: innerWidth, sw: document.documentElement.scrollWidth }));
  assert.equal(geo.cw, geo.vw);
  assert.ok(geo.sw <= geo.vw);
});

await step('森のとりで: 台座へ歩いて立ち止まる → うさぎの弓兵が仲間に', async () => {
  const D3 = await import('../../docs/games/forest-fort/data.js');
  const pad = D3.PADS.find((p) => p.id === 'rabbit');
  await ffWalkTo(page, pad.x, pad.y);
  await page.waitForFunction(() => window.__forestFort.save.levels.rabbit >= 1, { timeout: 8000 });
  const st = await ffState(page);
  assert.ok(st.save.coins < 500);
  await page.screenshot({ path: join(OUT, 'e2e-forest.png') });
});

await step('森のとりで: ウェーブ開始 → 途中で再読み込みしても強化は残り、ウェーブの前から再開', async () => {
  await page.tap('#btn-wave');
  await page.waitForFunction(() => window.__forestFort.phase === 'wave', { timeout: 5000 });
  await sleep(3000);
  await page.screenshot({ path: join(OUT, 'e2e-forest-wave.png') });
  await page.waitForFunction(() => !window.__forestFort.saving(), { timeout: 5000 });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__forestFort, { timeout: 15000 });
  const st = await ffState(page);
  assert.equal(st.phase, 'rest');
  assert.equal(st.save.wave, 1);
  assert.ok(st.save.levels.rabbit >= 1);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#btn-back')]);
  assert.equal(await page.$eval('[data-play="forest-fort"]', (a) => a.textContent.trim()), 'つづきから');
  // ゲーム一覧（3本）が出ている
  assert.equal(await page.$$eval('#games .card', (c) => c.length), 7);
  // 戻った直後に「確認中…」のまま止まらない
  await page.waitForFunction(() => !/確認中/.test(document.querySelector('#offline-text').textContent), { timeout: 3000 });
});

// ---- 漂流発明記 ----
const drState = (p) => p.evaluate(() => window.__drift && { save: window.__drift.save, hero: window.__drift.hero, quest: window.__drift.quest, mode: window.__drift.mode });
async function drSkip(p) {
  for (let k = 0; k < 12; k++) {
    if (await p.$eval('#talk', (el) => el.hidden)) return;
    await p.tap('#talk-skip');
    await sleep(150);
  }
}
async function drWalkTo(p, x, y, near = 40) {
  for (let k = 0; k < 120; k++) {
    await drSkip(p);   // 目標を果たすと会話が開いて止まるので閉じる
    const h = (await drState(p)).hero;
    const dx = x - h.x;
    const dy = y - h.y;
    if (Math.hypot(dx, dy) < near) return;
    const keys = [];
    if (Math.abs(dx) > 20) keys.push(dx > 0 ? 'd' : 'a');
    if (Math.abs(dy) > 20) keys.push(dy > 0 ? 's' : 'w');
    for (const k2 of keys) await p.keyboard.down(k2);
    await sleep(Math.min(300, Math.max(40, Math.hypot(dx, dy) / 300 * 1000 * 0.6)));
    for (const k2 of keys) await p.keyboard.up(k2);
  }
  const h = (await drState(p)).hero;
  throw new Error(`目的地に着けません（いま ${Math.round(h.x)},${Math.round(h.y)} → ${x},${y}）`);
}

await step('漂流発明記: ランチャーの4本目から新しく始める → タイトル → 残骸を調べる → 手で木を採る → 再読み込みで続きから', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#pager button:nth-child(4)');
  await page.waitForFunction(() => {
    const r = document.querySelector('[data-play="drift-1"]').getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth;
  }, { timeout: 3000 });
  assert.equal(await page.$eval('[data-play="drift-1"]', (a) => a.textContent.trim()), '遊ぶ');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('[data-play="drift-1"]')]);
  await page.waitForFunction(() => window.__drift, { timeout: 15000 });
  await page.waitForSelector('#title:not([hidden])');
  await page.tap('#title .btn.ghost');   // オープニングをとばす
  await drSkip(page);
  const D = await import('../../docs/games/drift-1/data.js');
  await drWalkTo(page, D.LANDMARKS.wreck.x + 250, D.LANDMARKS.wreck.y + 200, 60);
  await page.waitForFunction(() => window.__drift.quest >= 1, { timeout: 5000 });
  await drSkip(page);
  const tree = D.NODES.find((n) => n.kind === 'tree' && n.y > 5200 && n.x < 2500);
  await drWalkTo(page, tree.x, tree.y + 90, 40);
  await page.waitForFunction(() => (window.__drift.save.bag.wood ?? 0) >= 2, { timeout: 8000 });
  await page.screenshot({ path: join(OUT, 'e2e-drift-gather.png') });
  await page.waitForFunction(() => !window.__drift.saving(), { timeout: 8000 });
  await sleep(4500);   // 間引いた保存が書き込まれるまで
  await page.waitForFunction(() => !window.__drift.saving(), { timeout: 8000 });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__drift, { timeout: 15000 });
  assert.equal(await page.$eval('#title', (e) => e.hidden), true, '続きからはタイトルを出さない');
  const st = await drState(page);
  assert.ok(st.quest >= 1);
  assert.ok((st.save.bag.wood ?? 0) + (st.save.pool.wood ?? 0) >= 1);
});

await step('漂流発明記: 工場の時代のバックアップを復元 → 倉庫をタップ → 「建てる」から倉庫を置く → ランチャーへ戻ると6本並ぶ', async () => {
  const d = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/drift-parts.json'), 'utf8'));
  d.seen = [...new Set(['opening', ...d.seen, ...d.pending])];
  d.pending = [];
  d.pool.plank = 30;
  const DV = await import('../../docs/games/drift-1/save-schema.js');
  assert.deepEqual(DV.validate(d), []);
  const file = join(OUT, 'drift-parts.json');
  writeFileSync(file, JSON.stringify({ format: 'imhs-backup', gameId: 'drift-1', schema: 1, exportedAt: new Date().toISOString(), data: d }));
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#btn-settings');
  await page.waitForSelector('.backup .btn');
  const idx = await page.$$eval('.backup', (rows) => rows.findIndex((r) => /漂流発明記/.test(r.textContent)));
  assert.ok(idx >= 0);
  await page.evaluate((k) => document.querySelectorAll('.backup')[k].querySelectorAll('.btn')[1].click(), idx);
  await (await page.$('#file')).uploadFile(file);
  await page.waitForSelector('#confirm:not([hidden])');
  assert.match(await page.$eval('#confirm', (e) => e.textContent), /工場の時代/);
  await page.$$eval('#confirm-actions .btn', (b) => b[1].click());
  await page.waitForFunction(() => /復元しました/.test(document.querySelector('#toast').textContent));
  await page.click('#btn-close');
  await page.tap('#pager button:nth-child(4)');
  await sleep(600);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('[data-play="drift-1"]')]);
  await page.waitForFunction(() => window.__drift, { timeout: 15000 });
  await sleep(500);
  const before = (await drState(page)).save.buildings.length;
  // 画面に映っている倉庫をタップ
  const pt = await page.evaluate(() => {
    const dd = window.__drift;
    const b = dd.save.buildings.filter((x) => x.type === 'store').map((x) => dd.toScreen(x.x, x.y - 40)).find((q) => q.x > 20 && q.x < innerWidth - 20 && q.y > 200 && q.y < innerHeight - 200);
    return b ?? null;
  });
  assert.ok(pt, '倉庫が画面に映っている');
  await page.touchscreen.tap(pt.x, pt.y);
  await page.waitForSelector('#card:not([hidden])');
  assert.match(await page.$eval('#card', (e) => e.textContent), /倉庫/);
  await page.tap('#card .x');
  // ✕で倉庫のカードが閉じる（近くに何もなければカードごと消える）
  await page.waitForFunction(() => document.querySelector('#card').hidden || !/倉庫/.test(document.querySelector('#card').textContent), { timeout: 2000 });
  await page.tap('#btn-build');
  await page.waitForSelector('#sheet:not([hidden])');
  await page.tap('#sheet .mitem');   // 一覧の最初は倉庫
  await page.waitForSelector('#modebar:not([hidden])');
  // 置ける場所を探して何度かタップ
  let ok = false;
  for (const [fx, fy] of [[0.5, 0.35], [0.3, 0.3], [0.7, 0.3], [0.5, 0.25], [0.3, 0.45], [0.7, 0.45]]) {
    const vp = page.viewport();
    await page.touchscreen.tap(vp.width * fx, vp.height * fy);
    await sleep(200);
    if (!(await page.$eval('#modebar .btn.gold', (b) => b.disabled))) { ok = true; break; }
  }
  assert.ok(ok, '置ける場所が見つかる');
  await page.tap('#modebar .btn.gold');
  await page.waitForFunction((n) => window.__drift.save.buildings.length === n + 1, { timeout: 3000 }, before);
  await page.screenshot({ path: join(OUT, 'e2e-drift-build.png') });
  await page.waitForFunction(() => !window.__drift.saving(), { timeout: 8000 });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#btn-back')]);
  assert.equal(await page.$$eval('#games .card', (c) => c.length), 7);
  assert.equal(await page.$eval('[data-play="drift-1"]', (a) => a.textContent.trim()), 'つづきから');
});

await step('ランチャー: 一覧表示（アイコン＋題名）に切り替え、覚えておき、タップで起動', async () => {
  await page.tap('#views [data-view="grid"]');
  await page.waitForSelector('#grid .app');
  const g = await page.evaluate(() => ({
    titles: [...document.querySelectorAll('#grid .app b')].map((b) => b.textContent),
    cardsShown: document.querySelector('#games').offsetParent !== null,
    pagerShown: document.querySelector('#pager').offsetParent !== null,
    sw: document.documentElement.scrollWidth, vw: innerWidth,
    tops: [...document.querySelectorAll('#grid .app')].map((a) => Math.round(a.getBoundingClientRect().top)),
  }));
  assert.equal(g.titles.length, 7);
  assert.equal(g.cardsShown, false);
  assert.equal(g.pagerShown, false);
  assert.ok(g.sw <= g.vw, '横にはみ出さない');
  assert.equal(new Set(g.tops.slice(0, 4)).size, 1, 'スマホ幅で4つが1行に並ぶ');
  assert.ok(g.tops[4] > g.tops[0] && g.tops[5] === g.tops[4] && g.tops[6] === g.tops[4], '5〜7本目は次の行');
  await page.waitForFunction(() => [...document.querySelectorAll('#grid img')].every((i) => i.complete && i.naturalWidth > 0), { timeout: 5000 });
  await page.screenshot({ path: join(OUT, 'e2e-launcher-grid.png') });
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await page.$eval('#views [data-view="grid"]', (b) => b.getAttribute('aria-checked')), 'true', '再読み込み後も一覧のまま');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#grid [data-play="forest-fort"]')]);
  assert.match(page.url(), /forest-fort/);
  await page.goBack({ waitUntil: 'networkidle0' });
  await page.tap('#views [data-view="cards"]');
  await page.waitForFunction(() => document.querySelector('#pager button:nth-child(3)')?.getAttribute('aria-current') === 'true', { timeout: 3000 });
});

await step('にげろ！とうふ: 一覧の5本目から起動 → 導入 → スワイプでよける・跳ぶ → 崩れて結果 → 記録が残る', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#views [data-view="grid"]');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#grid [data-play="tofu-run"]')]);
  await page.waitForFunction(() => window.__tofu?.scene === 'title');
  await page.tap('#btn-run');
  for (let i = 0; i < 3; i++) { await page.waitForSelector('#intro:not([hidden])'); await sleep(150); await page.tap('#intro'); }
  await page.waitForFunction(() => window.__tofu.scene === 'run');
  // 指で左へはらう
  const vp = page.viewport();
  await page.touchscreen.touchStart(vp.width / 2, vp.height * 0.6);
  await page.touchscreen.touchMove(vp.width / 2 - 60, vp.height * 0.6);
  await page.touchscreen.touchEnd();
  await page.waitForFunction(() => window.__tofu.run.lane === -1, { timeout: 2000 });
  // 上へはらうと跳ぶ
  await page.touchscreen.touchStart(vp.width / 2, vp.height * 0.6);
  await page.touchscreen.touchMove(vp.width / 2, vp.height * 0.6 - 60);
  await page.touchscreen.touchEnd();
  await page.waitForFunction(() => window.__tofu.run.y > 0.1, { timeout: 2000 });
  assert.equal(await page.$eval('#hud-hint', (e) => e.hidden), false, 'はじめは操作の案内が出る');
  // そのまま走り続けると、いずれ何かにぶつかって崩れる
  await page.waitForSelector('#over:not([hidden])', { timeout: 30000 });
  const sv = await page.evaluate(() => window.__tofu.save);
  assert.ok(sv.best > 0 && sv.stats.runs === 1 && Object.keys(sv.deaths).length === 1, JSON.stringify(sv));
  assert.ok(sv.missions.includes('fall1'));
  assert.match(await page.$eval('#over-death', (e) => e.textContent), /。$/);
  await page.screenshot({ path: join(OUT, 'e2e-tofu-over.png') });
  // もう一回 → すぐ走り出す
  await page.tap('#btn-again');
  await page.waitForFunction(() => window.__tofu.scene === 'run' && window.__tofu.run.d > 1);
  await page.waitForFunction(() => !window.__tofu.saving(), { timeout: 8000 });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__tofu?.scene === 'title');
  assert.match(await page.$eval('#title-best', (e) => e.textContent), /自己ベスト \d+m/);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#btn-back')]);
  await page.waitForFunction(() => document.querySelector('#grid [data-play="tofu-run"] small')?.textContent.includes('自己ベスト'));
  await page.tap('#views [data-view="cards"]');
});

await step('パズトレ: 一覧の6本目から起動 → 導入 → 密林の遺跡へ出発 → 球をそろえて仕掛けを削る → 撤退 → 枠の店', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#views [data-view="grid"]');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#grid [data-play="puztre"]')]);
  await page.waitForFunction(() => window.__puztre?.scene === 'title');
  await page.tap('#btn-start');
  await page.waitForSelector('#modal:not([hidden])');
  await page.tap('#modal .btn.gold');
  await page.waitForFunction(() => window.__puztre.scene === 'map');
  assert.equal(await page.$$eval('.dg.locked', (e) => e.length), 5, '最初は密林の遺跡だけ');
  await page.tap('.dg[data-d="0"]');
  await page.waitForSelector('#modal:not([hidden]) .toolrow');
  await page.tap('#modal .actions .btn.gold');
  await page.waitForFunction(() => window.__puztre.scene === 'battle' && window.__puztre.phase === 'idle');
  const hp0 = await page.evaluate(() => window.__puztre.run.traps[0].hp);
  const combos = await playTurn(page);
  assert.ok(combos >= 1, 'そろう動かし方が見つかる');
  await page.waitForFunction(() => window.__puztre.phase === 'idle' || !document.querySelector('#modal').hidden, { timeout: 15000 });
  const r = await page.evaluate(() => window.__puztre.run);
  assert.equal(r.turn, 1);
  assert.ok(r.floor > 0 || r.traps[0].hp < hp0, '仕掛けが削れた');
  await page.screenshot({ path: join(OUT, 'e2e-puztre.png') });
  await page.waitForFunction(() => !window.__puztre.saving(), { timeout: 8000 });
  // 再読み込みしても、フロアの始めから続きを遊べる
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__puztre?.scene === 'title');
  assert.ok((await page.evaluate(() => window.__puztre.save.run)) !== null);
  await page.tap('#btn-start');
  await page.waitForFunction(() => window.__puztre.scene === 'map');
  assert.match(await page.$eval('.dg[data-d="0"] .tag', (e) => e.textContent), /つづきから/);
  await page.tap('.dg[data-d="0"]');
  await page.waitForSelector('#modal:not([hidden])');
  await page.tap('#modal .actions .btn.gold');
  await page.waitForFunction(() => window.__puztre.scene === 'battle' && window.__puztre.phase === 'idle');
  // 撤退
  await page.tap('#btn-pause');
  await page.waitForSelector('#modal:not([hidden])');
  await page.tap('#modal .actions .btn.small');
  await page.waitForSelector('#modal:not([hidden]) .btn.gold');
  await page.tap('#modal .actions .btn.gold');
  await page.waitForFunction(() => window.__puztre.save.stats.retreats === 1 && window.__puztre.save.run === null, { timeout: 8000 });
  await page.waitForSelector('#modal:not([hidden]) .btn.gold');
  await page.tap('#modal .btn.gold');
  await page.waitForFunction(() => window.__puztre.scene === 'map');
  await page.tap('#btn-map-back');
  await page.tap('#btn-frames');
  await page.waitForSelector('#modal:not([hidden]) .frames');
  assert.equal(await page.$$eval('#modal .frames > div', (e) => e.length), 8);
  await page.tap('#modal .iconbtn');
  await page.waitForFunction(() => !window.__puztre.saving(), { timeout: 8000 });
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#btn-back')]);
  await page.waitForFunction(() => document.querySelector('#grid [data-play="puztre"] small')?.textContent.length > 0);
  await page.tap('#views [data-view="cards"]');
});

await step('イナビカリ α版: 7本目から起動 → タイトル → はじめから → 部屋を出る → 再読み込みでつづきから → ミニゲーム → 試合当日 → 練習試合 → 第一章のおわり → 必殺技と試合デモ（確認ページ）', async () => {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#views [data-view="grid"]');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#grid [data-play="inabikari"]')]);
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
  assert.equal(await page.$$eval('#ui button', (b) => b.length), 1, '初回は「はじめから」だけ');
  await page.tap('#ui button');
  const P = player(page);
  await page.waitForFunction(() => window.__ib.msg, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.__ib.msg.who), 'mother');
  await P.advance();
  assert.equal(await page.evaluate(() => window.__ib.save.step), 'd1_room');
  await P.go(3, 12);
  assert.deepEqual(await P.state(), { place: 'town', cell: [3, 17], step: 'd1_town' }, '部屋を出ると通学路');
  await page.screenshot({ path: join(OUT, 'e2e-inabikari-town.png') });
  // 勝手には保存しない。セーブのボタンでセーブすると、つづきから町で再開できる
  await page.waitForFunction(() => !window.__ib.busy, { timeout: 5000 });
  assert.equal(await page.evaluate(async () => !!(await (await import('../../shared/storage.js')).loadSave('inabikari'))), false, 'セーブするまでは保存されない');
  await page.waitForSelector('#savebtn:not([hidden])');
  await page.tap('#savebtn');
  await P.until(() => window.__ib.asking);
  assert.equal(await page.$$eval('#ui button', (b) => b.map((x) => x.textContent).join('/')), 'はい/いいえ');
  await page.$$eval('#ui button', (b) => b[0].click());
  await P.until(() => !window.__ib.asking && !window.__ib.busy);
  await sleep(300);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
  assert.match(await page.$eval('#ui button', (b) => b.textContent), /つづきから.*1日目 朝・通学路/);
  await page.tap('#ui button');
  await page.waitForFunction(() => window.__ib.mode === 'field', { timeout: 5000 });
  await sleep(600);
  assert.deepEqual(await P.state(), { place: 'town', cell: [3, 17], step: 'd1_town' });
  assert.equal(await page.evaluate(() => window.__ib.busy), false, '見た会話はくり返さない');
  // はじめから遊んでも、セーブしなければ前のセーブは残る
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
  await page.$$eval('#ui button', (b) => b[1].click());
  await page.$$eval('#ui button', (b) => b[0].click());
  await page.waitForFunction(() => window.__ib.msg, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.__ib.save.step), 'd1_room');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
  assert.match(await page.$eval('#ui button', (b) => b.textContent), /つづきから.*1日目 朝・通学路/, 'はじめからにしても、セーブしなければ上書きされない');
  // ミニゲーム: 部室のあとのセーブから。グラウンドで菊池に話しかける → 説明つきの試合 → 勝つと会話に戻って次の場面
  await page.evaluate(async () => {
    const st = await import('../../shared/storage.js');
    const cur = await st.loadSave('inabikari');
    await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd3_practice', place: 'school', x: 12, y: 18, dir: 'right', flags: {}, playMs: 0 } }, cur.rev);
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
  await page.tap('#ui button');
  await sleep(800);
  await P.tapCell(13, 18);
  await P.until(() => window.__ib.mode === 'match');
  assert.equal(await page.evaluate(() => window.__ib.match.state.home.length + ':' + window.__ib.match.state.away.length), '5:6', '2年生5人 対 1年生6人');
  assert.equal(await page.evaluate(() => !!window.__ib.match.state.note), true, '最初に操作の説明が出る');
  for (let k = 0; k < 8; k++) {
    await playMatch(page);
    await P.until(() => window.__ib.msg || window.__ib.mode === 'match');
    if (!(await page.evaluate(() => window.__ib.msg?.text ?? '')).includes('どうっすか')) break;
    await P.until(() => window.__ib.mode === 'match');
  }
  await page.screenshot({ path: join(OUT, 'e2e-inabikari-mini.png') });
  await P.advance();
  assert.equal(await page.evaluate(() => window.__ib.save.step), 'd4_river', 'ミニゲームに勝つと、一週間の練習の場面を見て河川敷へ');
  // 一週間の練習: 河川敷で若杉を誘う → 前の夜に寝る → 試合の日、菊池に話しかけるとバスが来る → 南蔵院に話しかけると「はい・いいえ」
  await P.go(15, 31); await P.go(31, 18);
  await P.tapCell(14, 13); await P.until(() => window.__ib.save.step === 'd4_eve' && !window.__ib.busy);
  await P.go(9, 5);
  assert.deepEqual(await P.state(), { place: 'school', cell: [15, 29], step: 'd5_arrive' }, '試合の日の朝は校門から');
  await P.tapCell(13, 25); await P.until(() => window.__ib.save.step === 'd5_ready' && !window.__ib.busy);
  assert.equal(await page.evaluate(() => window.__ib.actors.length), 21, '全能学園の11人と甘栗中の10人がグラウンドに');
  await P.tapCell(17, 18); await P.until(() => window.__ib.asking);
  assert.equal(await page.$$eval('#ui button', (b) => b.map((x) => x.textContent).join('/')), 'はい/いいえ');
  await page.$$eval('#ui button', (b) => b[1].click());
  await P.advance();
  assert.equal(await page.evaluate(() => window.__ib.asking), null, 'いいえを選ぶと、まだ始まらない');
  // 練習試合（負けイベント）: 台本で0−10 → 操作できる時間 → 大地の手 → 切り上げ。負けても先へ進む
  await P.tapCell(17, 18); await P.until(() => window.__ib.asking);
  await page.$$eval('#ui button', (b) => b[0].click());
  await P.until(() => window.__ib.mode === 'match');
  assert.equal(await page.evaluate(() => window.__ib.match.state.home.length + ':' + window.__ib.match.state.away.length), '11:11', '甘栗中11人 対 全能学園11人');
  await playMatch(page, { maxSec: 480 });
  await P.until(() => window.__ib.save.step === 'd6_club' && !window.__ib.busy);
  // 次の日の部室: 菊池に話しかけると若杉が入部して、第一章のおわり
  await P.tapCell(3, 6); await P.until(() => window.__ib.asking);
  assert.match(await page.evaluate(() => window.__ib.asking), /第一章 クリア/, '章の切れ目でセーブをすすめる');
  await page.$$eval('#ui button', (b) => b[0].click());
  await P.until(() => window.__ib.save.step === 'ch1_end' && !window.__ib.busy);
  assert.equal(await page.evaluate(async () => (await (await import('../../shared/storage.js')).loadSave('inabikari')).data.step), 'ch1_end', '第一章のおわりでセーブされる');
  assert.deepEqual(await P.state(), { place: 'school', cell: [4, 17], step: 'ch1_end' }, '第一章のおわり');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.tap('#game .back')]);
  // 必殺技と試合デモは確認ページで
  await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
  await page.waitForSelector('#map-gl');
  await page.tap('[data-tab="techs"]');
  await page.waitForSelector('#tech-list button');
  assert.equal(await page.$$eval('#tech-list button', (b) => b.length), 27);
  // 試合デモ: キックオフ → なぞってドリブル → 敵とぶつかるとコマンド → 選ぶと試合が続く
  await page.tap('[data-tab="match"]');
  // キックオフ: 触るまで時間は止まり、相手も近づいてこない
  await page.waitForFunction(() => window.__match?.state.phase === 'kickoff', { timeout: 5000 });
  const k0 = await page.evaluate(() => window.__match.state.away.map((p) => [p.x, p.z]));
  await sleep(1200);
  assert.deepEqual(await page.evaluate(() => window.__match.state.away.map((p) => [p.x, p.z])), k0, 'キックオフ前は相手が動かない');
  const mov = await page.$eval('.m-ov', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const hp = await page.evaluate(() => { const h = window.__match.state.ball.holder; return window.__match.screenOf(h.x, h.z); });
  const hx = mov.x + (hp[0] / 240) * mov.w, hy = mov.y + (hp[1] / 360) * mov.h;
  await page.touchscreen.touchStart(hx, hy);
  for (let i = 1; i <= 10; i++) { await page.touchscreen.touchMove(hx + i, hy - i * 12); await sleep(30); }
  await page.touchscreen.touchEnd();
  await page.waitForFunction(() => window.__match.state.phase !== 'kickoff', { timeout: 3000 });
  await page.waitForFunction(() => window.__match.state.phase === 'battle', { timeout: 20000 });
  assert.equal(await page.$$eval('.m-cmd button', (b) => b.filter((x) => x.offsetParent).length) >= 1, true, 'コマンドが出る');
  await page.screenshot({ path: join(OUT, 'e2e-inabikari-match.png') });
  await page.tap('.m-cmd .cmd-l');
  await page.waitForFunction(() => window.__match.state.phase === 'reveal', { timeout: 3000 });
  await page.waitForFunction(() => ['play', 'flight', 'fx', 'goal'].includes(window.__match.state.phase), { timeout: 8000 });
  assert.equal(await page.$eval('.m-cmd', (e) => e.hidden), true, '選んだらコマンドは消える');
  // 何もない所をタップ → そこへパスが出て、いちばん近い味方が取りに行く
  await page.evaluate(() => window.__match.reset());
  await page.waitForFunction(() => window.__match.state.phase === 'kickoff', { timeout: 3000 });
  const sp = await page.evaluate(() => { const h = window.__match.state.ball.holder; return window.__match.screenOf(h.x - 3, h.z - 4); });
  const mov2 = await page.$eval('.m-ov', (c) => { c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.touchscreen.tap(mov2.x + (sp[0] / 240) * mov2.w, mov2.y + (sp[1] / 360) * mov2.h);
  const ps = await page.evaluate(() => { const S = window.__match.state; return { phase: S.phase, held: !!S.ball.holder, to: S.ball.target?.side, arrows: S.home.filter((p) => p.path.length).length }; });
  assert.deepEqual(ps, { phase: 'play', held: false, to: 'home', arrows: 0 }, 'タップはパス（矢印は出ない） ' + JSON.stringify(ps));
  // 相手が最後に触ったボールが横から出る → 味方のスローイン（投げるまで止まる）
  await page.evaluate(() => { const b = window.__match.state.ball; b.holder = null; b.x = 4.4; b.z = 30; b.vx = -6; b.vz = 0; b.lastSide = 'away'; b.kickT = 1; });
  await page.waitForFunction(() => window.__match.state.restart === 'throw', { timeout: 3000 });
  assert.equal(await page.evaluate(() => { const S = window.__match.state; return S.phase + ':' + S.ball.holder?.side; }), 'kickoff:home', 'スローインで止まる');
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.tap('#views [data-view="cards"]');
});

await browser.close();
await new Promise((r) => server.close(r));
rmSync(SITE, { recursive: true, force: true }); // テスト用に複製したサイトは終わったら消す

console.log('\n外部通信:', external.length ? external : 'なし');
const realProblems = problems.filter((p) => !/ERR_CONNECTION_REFUSED|net::ERR_FAILED|Failed to load resource/.test(p));
console.log('エラー・404:', realProblems.length ? realProblems : 'なし');
const ng = results.filter((r) => r[0] === 'NG');
console.log(`\n結果: ${results.length - ng.length}/${results.length} 成功`);
if (ng.length || external.length || realProblems.length) process.exit(1);
