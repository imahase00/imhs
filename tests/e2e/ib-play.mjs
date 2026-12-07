// イナビカリ: 画面をタップして物語を進める道具（e2e と開発用の画像で共用）
import { sleep } from './helpers.mjs';

export function player(page) {
  const ib = (f, ...a) => page.evaluate(f, ...a);
  const box = async () => page.$eval('#ov', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const P = {
    ib,
    busy: () => ib(() => window.__ib.busy),
    /** 会話や暗転が終わるまで、画面を押して進める */
    async advance(max = 300) {
      for (let i = 0; i < max; i++) {
        if (!(await P.busy())) { await sleep(150); if (!(await P.busy())) return; }
        await ib(() => document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
        await sleep(90);
      }
      throw new Error('会話が終わりません: ' + JSON.stringify(await ib(() => window.__ib.msg)));
    },
    /** 条件を満たすまで会話を進める（満たしたら止める） */
    async until(fn, max = 300) {
      for (let i = 0; i < max; i++) {
        if (await page.evaluate(fn)) return;
        if (await P.busy()) await ib(() => document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
        await sleep(120);
      }
      throw new Error('条件を満たしません: ' + fn);
    },
    /** マス (x, y) をタップする（画面に映っていなければ、道のりの途中で映っている所まで先に歩く） */
    async tapCell(x, y) {
      for (let k = 0; k < 12; k++) {
        const b = await box();
        let sp = await ib(([x, y]) => window.__ib.screenOf(x, y), [x, y]);
        if (sp) { await page.touchscreen.tap(b.x + sp[0] * b.w, b.y + sp[1] * b.h); return; }
        const path = await ib(([x, y]) => window.__ib.path(x, y) ?? window.__ib.path(x, y + 1) ?? window.__ib.path(x + 1, y) ?? window.__ib.path(x - 1, y) ?? window.__ib.path(x, y - 1), [x, y]);
        if (!path) throw new Error(`道がありません: ${x},${y} から ${await ib(() => window.__ib.cell)}`);
        let mid = null;
        for (let i = path.length - 1; i >= 0 && !mid; i--) { const s = await ib(([px, py]) => window.__ib.screenOf(px, py), path[i]); if (s) mid = s; }
        if (!mid) throw new Error('映っているマスがありません');
        await page.touchscreen.tap(b.x + mid[0] * b.w, b.y + mid[1] * b.h);
        await P.idle();
      }
      throw new Error(`たどり着けません: ${x},${y}`);
    },
    /** 歩き終わるまで待つ */
    async idle(ms = 15000) {
      const t0 = Date.now();
      let last = '';
      while (Date.now() - t0 < ms) {
        await sleep(250);
        const c = JSON.stringify(await ib(() => [window.__ib.cell, window.__ib.place, window.__ib.busy]));
        if (c === last) return;
        last = c;
      }
    },
    /** マスをタップして、着いたら会話を進める */
    async go(x, y) { await P.tapCell(x, y); await P.idle(); await P.advance(); await P.idle(); await P.advance(); },
    state: () => ib(() => ({ place: window.__ib.place, cell: window.__ib.cell, step: window.__ib.save?.step })),
  };
  return P;
}
