// イナビカリ: セーブ形式の検証・バックアップ説明
// α版（マップと必殺技の確認版）はまだ進行を保存しない。ランチャーのバックアップ復元から読まれるため形だけ用意する。
export const GAME_ID = 'inabikari';
export const SCHEMA = 1;

const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

/** @returns {string[]} エラー一覧（空なら正常） */
export function validate(d) {
  if (!isObj(d)) return ['データがオブジェクトではありません'];
  if (d.v !== SCHEMA) return [`データ版が不正です（${d.v}）`];
  return [];
}

export function upgrade(data, schema) {
  if (!Number.isInteger(schema) || schema < 1) return { ok: false, error: 'データ版が読み取れません。' };
  if (schema > SCHEMA) return { ok: false, error: `このデータは新しい版（${schema}）で作られています。アプリを更新してから復元してください。` };
  const errors = validate(data);
  if (errors.length) return { ok: false, error: 'データの内容に問題があります: ' + errors.join('、') };
  return { ok: true, data };
}

export function parseBackup(obj) {
  if (!isObj(obj) || obj.format !== 'imhs-backup') return { ok: false, error: 'IMHSのバックアップファイルではありません。' };
  if (obj.gameId !== GAME_ID) return { ok: false, error: `別のゲームのバックアップです（${obj.gameId}）。` };
  const r = upgrade(obj.data, obj.schema);
  if (!r.ok) return r;
  return { ok: true, data: r.data, info: describe(r.data, obj.savedAt || obj.exportedAt) };
}

export function describe(d, when) {
  const t = when ? new Date(when) : null;
  const date = t && !Number.isNaN(t.getTime()) ? t.toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '不明';
  return { coins: 0, date, rows: [['版', 'α版'], ['日時', date]], label: 'α版' };
}
