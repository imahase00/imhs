// イナビカリ: 必殺技を全部、決まった時刻で止めて画像にする（一覧で確認する用）
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launch, ROOT, OUT, sleep } from './helpers.mjs';

const times = (process.argv[2] ?? '2.2').split(',').map(Number);
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(pathToFileURL(join(ROOT, 'plans/inabikari/preview.html')).href);
await sleep(600);
await page.click('[data-tab=techs]');
const n = await page.$$eval('#tech-list button', (b) => b.length);
// 時間を止めて、決まった時刻まで進めて描く（ループを止め、step を直接呼ぶ）
for (let i = 0; i < n; i++) {
  if (only && !only.includes(i)) continue;
  for (const t of times) {
    const url = await page.evaluate(async (i, t) => {
      const btn = document.querySelectorAll('#tech-list button')[i];
      btn.click();
      await new Promise((r) => setTimeout(r, 30));
      return window.__ibSeek(t);
    }, i, t);
    writeFileSync(join(OUT, `ib-all-${i}-${t}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
await browser.close();
console.log('ok', n);
