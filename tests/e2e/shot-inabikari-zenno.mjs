// イナビカリ: 全能学園との練習試合〜第一章のおわりを通して遊んで画像にする（開発用）
import { join } from 'node:path';
import { launch, serve, OUT, sleep } from './helpers.mjs';
import { player } from './ib-play.mjs';
import { playMatch } from './ib-match.mjs';

const s = await serve();
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
await page.goto(s.url + 'games/inabikari/index.html');
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
await page.evaluate(async () => {
  const st = await import('../../shared/storage.js');
  const cur = await st.loadSave('inabikari');
  await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd5_ready', place: 'school', x: 17, y: 22, dir: 'up', flags: {}, playMs: 0 } }, cur?.rev ?? null);
});
await page.reload();
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
let n = 0;
const shot = (name) => page.screenshot({ path: join(OUT, `ibzen-${String(n++).padStart(2, '0')}-${name}.png`) });
const P = player(page);
await page.click('#ui button'); await sleep(800);
await P.tapCell(17, 18); await P.until(() => window.__ib.asking);
await page.$$eval('#ui button', (b) => b[0].click());
await P.until(() => window.__ib.mode === 'match');
const t0 = Date.now();
let reveals = 0;
const fast = setInterval(async () => {
  const r = await page.evaluate(() => { const m = window.__ib.match; return m && m.state.phase === 'reveal' ? m.state.revealT : null; }).catch(() => null);
  if (r != null && reveals < 6) { reveals++; await shot(`reveal-${r.toFixed(1)}`).catch(() => {}); }
}, 400);
const timer = setInterval(async () => {
  const ph = await page.evaluate(() => { const m = window.__ib.match; if (!m) return null; const G = m.state; return `${G.phase}-${G.score.join('')}-${G.talk ? 'talk' : ''}`; }).catch(() => null);
  if (ph) { console.log(Math.round((Date.now() - t0) / 1000), ph); await shot(ph).catch(() => {}); }
}, 3000);
const r = await playMatch(page, { maxSec: 420 });
clearInterval(timer); clearInterval(fast);
console.log('match', r, Math.round((Date.now() - t0) / 1000), 's');
await P.until(() => window.__ib.msg?.who === 'wakasugi'); await sleep(800); await shot('bank');
await P.advance(); console.log(await P.state());
await P.tapCell(3, 6); await P.until(() => window.__ib.msg?.text.includes('入部届')); await sleep(800); await shot('join');
await P.advance(); await sleep(600); console.log(await P.state()); await shot('end');
await browser.close(); await s.close(); process.exit(0);
