// イナビカリ: 斜めマップの試作を画像にする（スマホの画面・全体図）
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launch, ROOT, OUT, sleep } from './helpers.mjs';

const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror', e.message, String(e.stack).slice(0, 600)));
await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
await sleep(600);
const save = async (name) => {
  const url = await page.$eval(name.includes('phone') ? '#map-gl' : '#map-canvas', (c) => c.toDataURL());
  writeFileSync(join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));
};
for (const idx of (process.argv[2] ?? '0,1,2,3,4,5,6,7').split(',').map(Number)) {
  await page.$$eval('#map-list button', (b, i) => b[i].click(), idx);
  await sleep(400);
  await page.select('#t-view', 'phone'); await sleep(300);
  await save(`ibmap-${idx}-phone.png`);
  // 少し歩かせて別の位置も
  await page.keyboard.down('ArrowUp'); await sleep(700); await page.keyboard.up('ArrowUp'); await sleep(100);
  await save(`ibmap-${idx}-phone2.png`);
  await page.select('#t-view', 'full'); await sleep(300);
  await save(`ibmap-${idx}-full.png`);
}
await browser.close();
console.log('ok');
