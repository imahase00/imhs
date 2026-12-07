// イナビカリ: 試合デモを動かして画像にする（キックオフ → ドリブル → シュート → コマンド → 演出）
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, ROOT, OUT, sleep } from './helpers.mjs';

const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 520, height: 1100, hasTouch: true });
page.on('pageerror', (e) => console.log('pageerror', e.message, String(e.stack).slice(0, 400)));
await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
await sleep(600);
await page.click('[data-tab=match]');
await sleep(1800);
const frame = await page.$('.mframe');
const shot = (n) => frame.screenshot({ path: join(OUT, `ibmatch-${n}.png`) });
await shot(0);
const st = () => page.evaluate(() => { const G = window.__match.state; return { phase: G.phase, holder: G.ball.holder?.name, side: G.ball.holder?.side, score: G.score, t: Math.round(G.time), battle: G.battle?.kind, choices: G.battle?.choices?.map((c) => c.label) }; });
console.log(0, await st());
// ドリブル: 持っている選手から上へなぞる
const ov = await page.$eval('.m-ov', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
const hp = await page.evaluate(() => { const G = window.__match.state; const h = G.ball.holder; return window.__match.screenOf(h.x, h.z); });
const sx = ov.x + (hp[0] / 240) * ov.w, sy = ov.y + (hp[1] / 360) * ov.h;
await page.mouse.move(sx, sy); await page.mouse.down();
for (let i = 1; i <= 12; i++) { await page.mouse.move(sx + i * 2, sy - i * 14); await sleep(25); }
await page.mouse.up();
await sleep(1500); await shot(1); console.log(1, await st());
// バトルになっていれば最初のコマンド、なっていなければシュート
for (let k = 0; k < 10; k++) {
  const s = await st();
  if (s.phase === 'battle') { await shot(`2-${k}`); const idx = s.choices.length - 1; await page.evaluate((i) => window.__match.choose(i), idx); await sleep(1200); await shot(`3-${k}`); await sleep(4000); }
  else if (s.side === 'home') { await page.evaluate(() => { const G = window.__match.state; const h = G.ball.holder; h.x = 15; h.z = 9; window.__match.tap(...window.__match.screenOf(15, 5)); }); await sleep(400); }
  else await sleep(1500);
  console.log('k', k, await st());
}
await shot(9);
await browser.close();
