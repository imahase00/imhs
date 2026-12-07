// イナビカリ: マップの操作（仮想スティック・タップで歩く・人をタップして話しかける）を確かめる
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launch, ROOT, OUT, sleep } from './helpers.mjs';

const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 1000, hasTouch: true, isMobile: false });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
await sleep(700);
const box = await page.$eval('#map-overlay', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
const at = (fx, fy) => [box.x + box.w * fx, box.y + box.h * fy];
const shot = async (n) => { const u = await page.$eval('#map-gl', (c) => c.toDataURL()); writeFileSync(join(OUT, `ibwalk-${n}.png`), Buffer.from(u.split(',')[1], 'base64')); };
await shot(0);
// 1) 引っぱって右下へ歩く
let [x, y] = at(0.5, 0.7);
await page.mouse.move(x, y); await page.mouse.down();
for (let i = 1; i <= 10; i++) { await page.mouse.move(x + i * 5, y + i * 3); await sleep(20); }
await sleep(1200); await shot(1); await page.mouse.up();
// 2) 短くタップした場所へ歩く
[x, y] = at(0.3, 0.45);
await page.mouse.click(x, y); await sleep(2500); await shot(2);
// 3) IMHS をタップして話しかける（校舎前のまん中あたり）
const msg0 = await page.$eval('#map-msg', (e) => e.textContent);
const sp = await page.evaluate(() => window.__ibScreenOf(14, 9));
console.log('IMHS on screen', sp);
[x, y] = at(sp[0], sp[1] - 0.03);
await page.mouse.click(x, y); await sleep(4000); await shot(3);
console.log('msg:', await page.$eval('#map-msg', (e) => e.textContent), '| before:', msg0);
await browser.close();
