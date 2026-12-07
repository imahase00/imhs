// イナビカリ: 各マップの四隅まで歩かせて、マップの外が見えないか画像で確かめる
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launch, ROOT, OUT, sleep } from './helpers.mjs';

const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
await sleep(600);
const idxs = (process.argv[2] ?? '0,1,2,3,4,5,7').split(',').map(Number);
for (const idx of idxs) {
  await page.$$eval('#map-list button', (b, i) => b[i].click(), idx);
  await sleep(300);
  for (const [name, keys] of [['ul', ['ArrowUp', 'ArrowLeft']], ['dr', ['ArrowDown', 'ArrowRight']], ['ur', ['ArrowUp', 'ArrowRight']], ['dl', ['ArrowDown', 'ArrowLeft']]]) {
    for (const k of keys) { await page.keyboard.down(k); await sleep(2600); await page.keyboard.up(k); }
    await sleep(150);
    const url = await page.$eval('#map-gl', (c) => c.toDataURL());
    writeFileSync(join(OUT, `ibedge-${idx}-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
await browser.close();
console.log('ok');
