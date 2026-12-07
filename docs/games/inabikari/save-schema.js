// イナビカリ: セーブ形式の検証・バックアップ説明
// ランチャーのバックアップ復元からも動的 import される（games.json の saveModule）。
import { STEPS, PLACES } from './story.js';

export const GAME_ID = 'inabikari';
export const SCHEMA = 2;

const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const isInt = (n) => Number.isInteger(n);
const DIRS = ['up', 'down', 'left', 'right'];

export function newSave(step, pos) {
  return { v: SCHEMA, step, place: pos[0], x: pos[1], y: pos[2], dir: pos[3], flags: {}, playMs: 0 };
}

/** @returns {string[]} エラー一覧（空なら正常） */
export function validate(d) {
  const e = [];
  const need = (c, m) => { if (!c) e.push(m); };
  if (!isObj(d)) return ['データがオブジェクトではありません'];
  need(d.v === SCHEMA, `データ版が不正です（${d.v}）`);
  need(typeof d.step === 'string' && d.step in STEPS, '物語の場面が不正です');
  need(typeof d.place === 'string' && d.place in PLACES, '場所が不正です');
  need(isInt(d.x) && isInt(d.y) && d.x >= 0 && d.y >= 0 && d.x < 64 && d.y < 64, '位置が不正です');
  need(DIRS.includes(d.dir), '向きが不正です');
  need(isObj(d.flags) && Object.keys(d.flags).length < 2000 && Object.values(d.flags).every((v) => v === true), 'しるしが不正です');
  need(isInt(d.playMs) && d.playMs >= 0, '遊んだ時間が不正です');
  return e;
}

// 版1（α版・マップと必殺技の確認版）は進行を持たないので、はじめからになる
const MIGRATIONS = {};

export function upgrade(data, schema) {
  if (!isInt(schema) || schema < 1) return { ok: false, error: 'データ版が読み取れません。' };
  if (schema > SCHEMA) return { ok: false, error: `このデータは新しい版（${schema}）で作られています。アプリを更新してから復元してください。` };
  let d = data;
  for (let s = schema; s < SCHEMA; s++) {
    if (!MIGRATIONS[s]) return { ok: false, error: 'α版のデータは引き継げません。はじめから遊んでください。' };
    d = MIGRATIONS[s](d);
  }
  const errors = validate(d);
  if (errors.length) return { ok: false, error: 'データの内容に問題があります: ' + errors.join('、') };
  return { ok: true, data: d };
}

export function parseBackup(obj) {
  if (!isObj(obj) || obj.format !== 'imhs-backup') return { ok: false, error: 'IMHSのバックアップファイルではありません。' };
  if (obj.gameId !== GAME_ID) return { ok: false, error: `別のゲームのバックアップです（${obj.gameId}）。` };
  const r = upgrade(obj.data, obj.schema);
  if (!r.ok) return r;
  return { ok: true, data: r.data, info: describe(r.data, obj.savedAt || obj.exportedAt) };
}

export function summary(d) {
  return { label: `${STEPS[d.step]?.day ?? ''}・${PLACES[d.place]?.name ?? ''}`, playMs: d.playMs };
}

export function describe(d, when) {
  const t = when ? new Date(when) : null;
  const date = t && !Number.isNaN(t.getTime()) ? t.toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '不明';
  const s = summary(d);
  const min = Math.floor(d.playMs / 60000);
  return { coins: 0, date, rows: [['第一章', s.label], ['遊んだ時間', `${Math.floor(min / 60)}時間${min % 60}分`], ['日時', date]], label: s.label };
}
