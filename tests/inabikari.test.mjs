// イナビカリの物語データとセーブ形式のテスト: node --test tests/inabikari.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, CAST, LINKS, PLACES, LOOKS_AT, FIRST_STEP, FIRST_POS, MEMBERS } from '../docs/games/inabikari/story.js';
import { validate, upgrade, newSave, describe, SCHEMA } from '../docs/games/inabikari/save-schema.js';
import { plain, plainLen } from '../docs/games/inabikari/talk.js';

// 台本の命令をすべて並べる（はい・いいえや負けたときの台本の中も）
function* walk(id, l) {
  for (const c of [].concat(l ?? [])) { yield [id, c]; for (const k of ['yes', 'no', 'lose']) if (c[k]) yield* walk(id, c[k]); }
}
function* commands() {
  for (const [id, st] of Object.entries(STEPS)) {
    const lists = [st.done, ...Object.values(st.enter ?? {}), ...Object.values(st.leave ?? {}), ...Object.values(st.talk ?? {}), ...Object.values(st.lookOverride ?? {}),
      ...Object.values(st.actors ?? {}).flat().map((a) => a.talk)];
    for (const l of lists) yield* walk(id, l);
  }
  for (const looks of Object.values(LOOKS_AT)) for (const l of looks) for (const c of l.say) yield ['look', c];
}

test('台本に出てくる人・場面・場所・一枚絵はすべて定義されている', () => {
  const BG = ['riverbank', 'park', 'school', 'opening', 'final', 'gate'];
  for (const [id, c] of commands()) {
    for (const k of ['say', 'think']) if (c[k]) assert.ok(c[k] in CAST, `${id}: ${c[k]}`);
    if (c.step) assert.ok(c.step in STEPS, `${id}: ${c.step}`);
    if (c.warp) assert.ok(c.warp[0] in PLACES, `${id}: ${c.warp[0]}`);
    if (c.bg) assert.ok(BG.includes(c.bg), `${id}: ${c.bg}`);
    if (c.actors) for (const a of c.actors) assert.ok(a.who in CAST, `${id}: ${a.who}`);
    if (c.say || c.think || c.sys) {
      const t = c.t ?? c.sys;
      assert.ok(plain(t).length <= 70, `${id}: 長すぎるセリフ ${t}`);
      assert.ok(!/[{}|]/.test(plain(t)), `${id}: フリガナの書き方 {漢字|かな} がこわれている ${t}`);
    }
    if (c.ask) assert.ok(c.yes && c.no, `${id}: はい・いいえの両方の台本`);
    if (c.bgmove) assert.ok(c.to?.length === 2, `${id}: 歩く先`);
  }
});

test('場面ごとの人・出入口の止め方・行き先は正しい', () => {
  const labels = new Set(LINKS.map((l) => l.label));
  for (const [id, st] of Object.entries(STEPS)) {
    assert.ok(st.day && st.goal, `${id}: 日付と目的`);
    for (const lab of Object.keys(st.lock ?? {})) assert.ok(labels.has(lab), `${id}: 出入口 ${lab}`);
    for (const p of [...Object.keys(st.leave ?? {}), ...Object.keys(st.enter ?? {}), ...Object.keys(st.actors ?? {}), ...Object.keys(st.tone ?? {})]) assert.ok(p in PLACES, `${id}: 場所 ${p}`);
    for (const a of Object.values(st.actors ?? {}).flat()) assert.ok(a.who in CAST, `${id}: ${a.who}`);
    if (st.target) assert.ok(st.target[0] in PLACES);
    if (st.count) assert.ok(st.done, `${id}: 数え終わったあとの出来事`);
  }
  for (const l of LINKS) { assert.ok(l.map in PLACES && l.to[0] in PLACES); assert.ok(l.kind === 'door' ? l.at : l.rect); }
  // 出入口はすべて行き来できる（行った先から戻る道がある）
  for (const l of LINKS) assert.ok(LINKS.some((b) => b.map === l.to[0] && b.to[0] === l.map), `${l.map} → ${l.to[0]} の帰り道`);
  // 部員紹介の部員は全員グラウンドにいる
  assert.deepEqual(STEPS.d1_members.actors.school.map((a) => a.who).filter((w) => MEMBERS.includes(w)).sort(), [...MEMBERS].sort());
});

test('新しいセーブは正しい形。おかしなデータは読まない。α版のデータは引き継がない', () => {
  const s = newSave(FIRST_STEP, FIRST_POS);
  assert.deepEqual(validate(s), []);
  assert.equal(upgrade(s, SCHEMA).ok, true);
  assert.equal(upgrade({ v: 1 }, 1).ok, false);
  assert.equal(upgrade(s, SCHEMA + 1).ok, false);
  assert.ok(validate({ ...s, step: 'nope' }).length);
  assert.ok(validate({ ...s, place: 'mars' }).length);
  assert.ok(validate({ ...s, flags: { a: 1 } }).length);
  assert.match(describe(s, new Date().toISOString()).label, /1日目 朝・剛の部屋/);
});

test('フリガナ: {漢字|かな} は文字送りでは漢字の数だけ数える', () => {
  assert.equal(plain('{臥薪嘗胆|がしんしょうたん}！ この屈辱'), '臥薪嘗胆！ この屈辱');
  assert.equal(plainLen('{南蔵院|なんぞういん} {遥斗|はると}'), 6);
});
