// イナビカリ: 試合を画面のタップだけで遊ぶ道具（e2e と開発用で共用）
import { sleep } from './helpers.mjs';

/** 試合を1回遊ぶ。説明・会話は押して進め、コマンドは左を選び、持ったらゴールへ引っぱってシュート。終わったら結果を返す */
export async function playMatch(page, { maxSec = 240, onShot } = {}) {
  const t0 = Date.now();
  const box = async () => page.$eval('#match .m-ov', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const st = () => page.evaluate(() => {
    const m = window.__ib.match;
    if (!m) return null;
    const G = m.state, h = G.ball.holder;
    return { phase: G.phase, note: !!G.note || !!G.talk, score: G.score, holder: h ? { side: h.side, x: h.x, z: h.z, pos: h.pos, path: h.path.length } : null, cmd: !document.querySelector('#match .m-cmd').hidden };
  });
  const shots = new Set();
  while (Date.now() - t0 < maxSec * 1000) {
    const s = await st();
    if (!s) return { done: true };
    const b = await box();
    if (s.note) {
      if (onShot && !shots.has('note')) { shots.add('note'); await onShot('note'); }
      await page.touchscreen.tap(b.x + b.w / 2, b.y + b.h / 2); await sleep(250); continue;
    }
    if (s.cmd) {
      if (onShot && !shots.has('cmd')) { shots.add('cmd'); await onShot('cmd'); }
      await page.tap('#match .m-cmd .cmd-l'); await sleep(400); continue;
    }
    const h = s.holder;
    if (h && h.side === 'home' && h.pos !== 'GK' && (s.phase === 'play' || s.phase === 'kickoff') && !h.path) {
      const goal = await page.evaluate(() => { const m = window.__ib.match; return m.screenOf(15, 5.2); });
      const near = h.z < 5 + 12;
      if (near && s.phase === 'play' && goal) { await page.touchscreen.tap(b.x + (goal[0] / 240) * b.w, b.y + (goal[1] / 360) * b.h); await sleep(300); continue; }
      const p0 = await page.evaluate(([x, z]) => window.__ib.match.screenOf(x, z), [h.x, h.z]);
      const p1 = await page.evaluate(([x, z]) => window.__ib.match.screenOf(x + (15 - x) * 0.3, Math.max(8, z - 9)), [h.x, h.z]);
      if (p0 && p1) {
        const X = (v) => b.x + (v[0] / 240) * b.w, Y = (v) => b.y + (v[1] / 360) * b.h;
        await page.touchscreen.touchStart(X(p0), Y(p0) - 6);
        for (let i = 1; i <= 8; i++) { await page.touchscreen.touchMove(X(p0) + ((X(p1) - X(p0)) * i) / 8, Y(p0) - 6 + ((Y(p1) - Y(p0)) * i) / 8); await sleep(25); }
        await page.touchscreen.touchEnd();
      }
    }
    await sleep(300);
  }
  throw new Error('試合が終わりません: ' + JSON.stringify(await st()));
}
