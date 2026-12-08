// イナビカリ: 一週間の練習〜試合当日（全能学園の到着）を通して遊んで画像にする（開発用）
import { join } from 'node:path';
import { launch, serve, OUT, sleep } from './helpers.mjs';
import { player } from './ib-play.mjs';

const s = await serve();
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
await page.goto(s.url + 'games/inabikari/index.html');
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
// ミニゲームに勝った直後の練習の場面から（開発用のセーブを入れる）
await page.evaluate(async () => {
  const st = await import('../../shared/storage.js');
  const cur = await st.loadSave('inabikari');
  await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd4_week', place: 'school', x: 15, y: 21, dir: 'up', flags: {}, playMs: 0 } }, cur?.rev ?? null);
});
await page.reload();
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
let n = 0;
const shot = (name) => page.screenshot({ path: join(OUT, `ibweek-${String(n++).padStart(2, '0')}-${name}.png`) });
const P = player(page);
await page.click('#ui button');
await sleep(1000); await shot('week');
// 練習の場面のかわりに、河川敷の場面へ（セーブを書きかえる）
await page.evaluate(async () => {
  const st = await import('../../shared/storage.js');
  const cur = await st.loadSave('inabikari');
  await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd4_river', place: 'school', x: 15, y: 29, dir: 'down', flags: {}, playMs: 0 } }, cur?.rev ?? null);
});
await page.reload();
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
await page.click('#ui button'); await sleep(800);
await P.go(15, 31); await P.go(31, 18); console.log(await P.state()); await shot('river');
await P.tapCell(14, 13); await P.until(() => window.__ib.msg?.text.includes('わかるよ')); await sleep(800); await shot('wakasugi');
await P.advance(); console.log(await P.state());
await P.go(9, 5); console.log(await P.state()); await shot('d5-gate');
await P.tapCell(13, 25); await P.until(() => window.__ib.msg?.who === 'dewa'); await sleep(600); await shot('bus');
await P.until(() => window.__ib.msg?.who === 'nanzoin'); await sleep(1200); await shot('nanzoin');
await P.advance(); await sleep(500); console.log(await P.state()); await shot('d5-ready');
await P.tapCell(17, 18); await P.until(() => window.__ib.asking); await sleep(300); await shot('ask');
await page.$$eval('#ui button', (b) => b[0].click()); await P.advance(); console.log(await P.state(), await P.ib(() => window.__ib.busy));
await browser.close(); await s.close(); process.exit(0);
