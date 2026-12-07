// イナビカリ: ゲーム本体（第一章）を通して遊んで画像にする（開発用）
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
// START=d2 で、2日目の朝のセーブを入れてから始める（開発用。ゲーム本体の機能ではない）
const START = process.env.START;
if (START === 'd2') {
  await page.evaluate(async () => {
    const st = await import('../../shared/storage.js');
    const cur = await st.loadSave('inabikari');
    await st.writeSave('inabikari', { schema: 2, data: { v: 2, step: 'd2_class', place: 'school', x: 15, y: 29, dir: 'up', flags: {}, playMs: 0 } }, cur?.rev ?? null);
  });
  await page.reload();
  await page.waitForFunction(() => window.__ib?.mode === 'title', { timeout: 15000 });
}
let n = 0;
const shot = (name) => page.screenshot({ path: join(OUT, `ibgame-${String(n++).padStart(2, '0')}-${name}.png`) });
const P = player(page);
async function day2() {
  await sleep(800); await P.advance();
  await P.go(15, 8); console.log(await P.state()); await shot('d2-class');
  await P.tapCell(3, 9); await page.waitForFunction(() => window.__ib.msg?.who === 'teacher', { timeout: 20000 });
  for (let i = 0; i < 4; i++) { await P.ib(() => document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await sleep(400); }
  await sleep(1500); await shot('d2-transfer');
  await P.advance(); console.log(await P.state()); await sleep(600); await shot('d2-lunch');
  await P.go(6, 9); console.log(await P.state()); await shot('d2-after');
  await P.go(18, 10); console.log(await P.state());
  await P.go(15, 31); await P.go(31, 18); console.log(await P.state());
  await P.tapCell(14, 13); await P.until(() => window.__ib.msg?.who === 'kikuchi'); await sleep(800); await shot('d2-kikuchi');
  await P.advance(); console.log(await P.state());
  await P.go(9, 5); console.log(await P.state()); await shot('d3-school');
  await P.go(4, 16); console.log(await P.state());
  await P.tapCell(3, 6); await P.until(() => window.__ib.msg?.text.includes('申し込み')); await sleep(800); await shot('d3-teacher');
  await P.advance(); console.log(await P.state());
  await P.go(6, 9); await shot('d3-end'); console.log(await P.state());
  await browser.close(); await s.close(); process.exit(0);
}
await sleep(400); await shot('title');
await page.click('#ui button');
if (START === 'd2') await day2();
await sleep(1200); await shot('room-talk');
await P.advance();
await P.go(4, 1); console.log('look', await P.state());
await P.go(3, 12); await shot('town'); console.log(await P.state());
await P.tapCell(0, 6); await page.waitForFunction(() => window.__ib.msg?.who === 'oba', { timeout: 20000 }); await shot('oba'); await P.advance(); await P.idle(); console.log(await P.state());
await P.go(15, 8); console.log(await P.state()); await shot('classroom-am');
await P.go(3, 9); console.log(await P.state()); await shot('school');
const members = ['kikuchi', 'iwayama', 'dewa', 'kagemura', 'kotouge', 'kobayashi', 'kurusu', 'noda', 'kudo', 'wanaka'];
for (const w of members) {
  const a = (await P.ib(() => window.__ib.actors)).find((q) => q.who === w);
  if (!a) break;
  await P.tapCell(a.x, a.y); await P.idle();
  if (w === 'kagemura') await shot('talk');
  await P.advance(); await P.idle();
}
await P.advance(); console.log(await P.state()); await shot('after-members');
await P.go(15, 31); console.log(await P.state());
await P.go(31, 18); console.log(await P.state()); await shot('riverbank');
await P.tapCell(14, 13); await page.waitForFunction(() => window.__ib.msg?.who === 'yoneno', { timeout: 20000 }); await shot('river-event'); await P.advance(); await P.idle(); console.log(await P.state());
await P.go(33, 23); console.log(await P.state()); await shot('park');
await P.tapCell(21, 5); await page.waitForFunction(() => window.__ib.msg?.who === 'yoneno', { timeout: 20000 }); await P.ib(() => document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await P.ib(() => document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForFunction(() => window.__ib.msg?.kind === 'say', { timeout: 20000 }); await shot('park-event'); await P.advance(); await P.idle(); console.log(await P.state());
await P.go(13, 17); await shot('night-river'); await P.go(0, 23); await P.go(3, 15); console.log(await P.state());
await P.go(9, 5); console.log(await P.state()); await shot('classroom');
console.log(await P.ib(() => window.__ib.save));
await browser.close(); await s.close();
