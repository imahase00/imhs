// イナビカリ: ミニゲームを通して遊んで画像にする（開発用。セーブを入れて部室のあとから始める）
import { join } from 'node:path';
import { launch, serve, OUT, sleep } from './helpers.mjs';
import { player } from './ib-play.mjs';
import { playMatch } from './ib-match.mjs';

const s = await serve();
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(s.url + 'games/inabikari/index.html');
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
await page.evaluate(async () => {
  const st = await import('../../shared/storage.js');
  const cur = await st.loadSave('inabikari');
  await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd3_practice', place: 'school', x: 4, y: 17, dir: 'down', flags: {}, playMs: 0 } }, cur?.rev ?? null);
});
await page.reload();
await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
await page.click('#ui button');
await sleep(800);
let n = 0;
const shot = (name) => page.screenshot({ path: join(OUT, `ibmini-${String(n++).padStart(2, '0')}-${name}.png`) });
const P = player(page);
await shot('ground');
await P.tapCell(13, 18);
await P.until(() => window.__ib.mode === 'match');
await sleep(1500); await shot('start');
const t0 = Date.now();
for (let k = 0; k < 8; k++) {
  await playMatch(page, { onShot: async (w) => { await sleep(300); await shot(`${k}-${w}`); } });
  await P.until(() => window.__ib.msg || window.__ib.mode === 'match');
  const lost = (await page.evaluate(() => window.__ib.msg?.text ?? '')).includes('どうっすか');
  console.log('round', k, lost ? '負け' : '勝ち', Math.round((Date.now() - t0) / 1000), 's');
  if (!lost) break;
  await P.until(() => window.__ib.mode === 'match');
}
await P.until(() => window.__ib.msg?.who === 'kurusu' || !window.__ib.busy);
await shot('after');
await P.advance();
console.log(await P.state());
await browser.close(); await s.close();
