// イナビカリ: マップと必殺技の演出を確認する1枚のHTMLを作る。あわせてゲームで使う文字だけのフォントを作る
// 使い方: node tools/build-inabikari-preview.mjs  → plans/inabikari/preview.html と docs/games/inabikari/font/ib.woff
// ゲーム本体と同じ部品（docs/games/inabikari/*.js）をそのまま1枚にまとめる。
// 顔の絵とフォント（DotGothic16、使う文字だけ）もHTMLの中に入れるので、ファイル1つで開ける。
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'docs/games/inabikari');
const FILES = ['px.js', 'sprites.js', 'maps.js', 'gl3d.js', 'world3d.js', 'fx.js', 'story.js', 'top.js', 'talk.js', 'match.js', 'preview.js'];
const FONT = join(ROOT, 'tools/fonts/DotGothic16-Regular.ttf'); // 原本（OFL）。使う文字だけをHTMLに入れる
const OUT = join(ROOT, 'plans/inabikari/preview.html');
const OUT_FONT = join(SRC, 'font/ib.woff'); // ゲーム本体（docs/games/inabikari/index.html）が使うフォント
const GAME_FILES = readdirSync(SRC).filter((f) => f.endsWith('.js') || f.endsWith('.html'));

// 1枚にまとめると、ファイルをまたいで同じ名前があるとぶつかるので先に調べる
const seen = new Map();
for (const f of FILES) {
  const s = readFileSync(join(SRC, f), 'utf8');
  for (const m of s.matchAll(/^(?:export\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (seen.has(m[1])) throw new Error(`名前がぶつかります: ${m[1]}（${seen.get(m[1])} と ${f}）`);
    seen.set(m[1], f);
  }
}

let js = FILES.map((f) => {
  const s = readFileSync(join(SRC, f), 'utf8')
    .replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '')
    .replace(/^export\s+(?=(const|function|class|let|async))/gm, '');
  return `// ---- ${f} ----\n${s}`;
}).join('\n');

const faces = readFileSync(join(SRC, 'img/faces.png')).toString('base64');

const DOCS_HEAD = [
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="IMHS">',
  '<link rel="manifest" href="../../manifest.webmanifest">',
  '<link rel="icon" href="../../icons/favicon-32.png" type="image/png">',
  '<link rel="apple-touch-icon" href="../../icons/apple-touch-icon.png">',
].join(String.fromCharCode(10));
const html = (fontUrl, docs = false) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1${docs ? ', viewport-fit=cover, user-scalable=no' : ''}">
<title>${docs ? 'イナビカリ α版 - IMHS' : 'イナビカリ デザイン確認'}</title>
${docs ? DOCS_HEAD : ''}
<style>
@font-face { font-family: DotGothic16; src: url(${fontUrl}) format('woff'); }
:root { --bg:#14161c; --panel:#1e222b; --line:#323846; --text:#e8eaf0; --sub:#9aa2b4; --acc:#ffd23f; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--text); font:14px/1.6 DotGothic16, system-ui, sans-serif; }
header { display:flex; gap:12px; align-items:center; padding:10px 16px; border-bottom:1px solid var(--line); position:sticky; top:0; background:var(--bg); z-index:5; flex-wrap:wrap; }
header .back { color:var(--text); text-decoration:none; font-size:22px; padding:2px 8px; border:1px solid var(--line); border-radius:6px; }
header h1 { font-size:18px; margin:0 12px 0 0; color:var(--acc); letter-spacing:.05em; }
button { font:inherit; color:var(--text); background:var(--panel); border:1px solid var(--line); border-radius:6px; padding:6px 10px; cursor:pointer; text-align:left; }
button[aria-pressed=true] { border-color:var(--acc); background:#3a3420; }
main { display:flex; gap:16px; padding:16px; align-items:flex-start; }
aside { width:260px; flex:none; display:flex; flex-direction:column; gap:6px; position:sticky; top:64px; max-height:calc(100vh - 80px); overflow:auto; }
aside h3 { margin:10px 0 2px; font-size:13px; color:var(--sub); }
aside button small { display:block; color:var(--sub); font-size:11px; }
.opts { display:flex; flex-wrap:wrap; gap:10px 16px; margin-bottom:8px; }
.opts label { display:flex; gap:6px; align-items:center; }
.stage { position:relative; overflow:auto; max-width:100%; border:1px solid var(--line); background:#000; }
.stage canvas { display:block; image-rendering:pixelated; }
#map-overlay { position:absolute; left:0; top:0; cursor:pointer; touch-action:none; }
#map-msg { color:#ffe14a; }
.stage { display:inline-block; }
.info { color:var(--sub); margin:6px 0; }
#map-spots { margin:4px 0 8px; padding-left:18px; color:var(--sub); }
#map-spots .exit { color:#ffe14a; } #map-spots .door { color:#6ad0ff; } #map-spots .npc { color:#ff8ae0; }
#techs .stage { display:inline-block; background:#0c0d10; padding:10px; border-radius:18px; }
#tech-canvas { height:min(calc(100vh - 150px), 1040px); aspect-ratio: 240 / 520; }
.col { min-width:0; flex:1; }
/* 試合デモ: 上3：下7 の2画面 */
.mframe { position:relative; width:min(480px, calc(100vw - 24px), calc((100svh - 16px) * 0.4615)); aspect-ratio:240/520; background:#0c0d10; border-radius:10px; overflow:hidden; }
.mframe canvas { image-rendering:pixelated; display:block; }
.m-top { position:absolute; left:0; top:0; width:100%; height:29.231%; }
.m-gap { position:absolute; left:0; top:29.231%; width:100%; height:1.539%; background:#24262e; }
.m-bot { position:absolute; left:0; top:30.77%; width:100%; height:69.23%; }
.m-bot canvas { position:absolute; inset:0; width:100%; height:100%; }
.m-ov { touch-action:none; cursor:pointer; }
.m-fx { position:absolute; inset:0; width:100%; height:100%; }
.m-cmd { position:absolute; left:0; right:0; bottom:0; display:flex; flex-direction:column; gap:6px; padding:8px 6px 10px; background:linear-gradient(#0000, #000c 30%); }
.m-cmd .msg { margin:0 4px; padding:6px 10px; background:#10141ee6; border:1px solid #3a4660; border-radius:6px; color:#fff; font-size:16px; text-align:center; }
.m-cmd .row { display:flex; gap:6px; align-items:stretch; }
.m-cmd button, .m-cmd .cmd-tech { font:inherit; font-size:19px; padding:12px 6px; text-align:center; color:#fff; border-radius:10px; flex:1; }
.m-cmd .cmd-l { background:#c8304a; border:2px solid #ffb0b8; }
.m-cmd .cmd-r { background:#2a4ab0; border:2px solid #b0c8ff; }
.m-cmd .cmd-tech { flex:0 0 78px; background:#e8a020; border:2px solid #fff0a0; color:#3a1a00; font-weight:bold; padding:6px 2px; }
.m-cmd .cmd-tech small { display:block; font-size:11px; font-weight:normal; line-height:1.3; }
.m-cmd .cmd-tech.none { background:#3a3a44; border-color:#5a5a64; color:#7a7a84; display:flex; align-items:center; justify-content:center; }
.m-cmd button:disabled { opacity:.45; }
.mframe [hidden] { display:none !important; }
@media (max-width: 760px) { main { flex-direction:column; padding:10px; } aside { width:100%; position:static; max-height:none; order:2; flex-direction:row; flex-wrap:wrap; } aside h3 { width:100%; } .col { order:1; width:100%; } .stage canvas { max-width:calc(100vw - 22px); height:auto !important; } #map-overlay { width:100% !important; height:100% !important; } #tech-canvas { height:auto; width:min(100%, 360px); } }
</style></head><body>
<header>${docs ? '<a class="back" href="../../index.html" aria-label="ランチャーへ戻る">←</a>' : ''}<h1>イナビカリ${docs ? ' α版' : ' デザイン確認'}</h1>
<button data-tab="maps" aria-pressed="true">マップ</button>
<button data-tab="techs" aria-pressed="false">必殺技の演出</button>
<button data-tab="match" aria-pressed="false">試合デモ</button></header>
<section id="maps"><main>
<aside id="map-list"></aside>
<div class="col">
<div class="opts">
<label>時間帯 <select id="t-tone"><option value="">マップの設定どおり</option><option value="day">昼</option><option value="evening">夕方</option><option value="night">夜</option></select></label>
<label>拡大 <select id="t-scale"><option>1</option><option selected>2</option><option>3</option></select></label>
</div>
<p class="info" id="map-note"></p>
<p class="info">操作: 画面を押したまま引っぱると、その向きへ歩きます（大きく引くと走る）。短くタップした場所へ歩き、人をタップするとそばまで歩いて話しかけます。PCでは矢印キー・WASDでも歩け、Z・Enter・スペースで目の前の人に話しかけます。</p>
<div class="stage"><canvas id="map-gl"></canvas><canvas id="map-overlay"></canvas></div>
<p class="info" id="map-msg" hidden></p>
</div></main></section>
<section id="techs" hidden><main>
<aside id="tech-list"></aside>
<div class="col">
<div class="opts"><button id="tech-replay">もう一度</button><label><input type="checkbox" id="tech-slow"> ゆっくり再生</label></div>
<p class="info" id="tech-info"></p>
<div class="stage"><canvas id="tech-canvas" width="240" height="520"></canvas></div>
</div></main></section>
<section id="match" hidden><main>
<div class="col">
<div class="opts"><button id="m-reset">はじめから</button></div>
<p class="info">操作: ボールを持った選手から指でなぞると、その道筋を走ります。味方をタップするとパス、相手ゴール（光っている所）をタップするとシュート。守るときは、いちばん近い味方（▼）がボールへ向かいます。なぞればその道筋を走ります。敵とぶつかると時間が止まり、コマンドを選びます（必殺技は演出が流れます）。前後半2分ずつ。</p>
<div class="mframe">
<canvas class="m-top" width="240" height="152"></canvas>
<div class="m-gap"></div>
<div class="m-bot"><canvas class="m-gl" width="240" height="360"></canvas><canvas class="m-ov" width="240" height="360"></canvas><div class="m-cmd" hidden></div></div>
<canvas class="m-fx" width="240" height="520" hidden></canvas>
</div>
</div></main></section>
<script>globalThis.IB_FACES = 'data:image/png;base64,${faces}';</script>
<script type="module">
${js}
</script></body></html>`;

// 使う文字だけのフォント（woff）。英数字と記号はいつも入れる
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
function subset(src) {
  const text = [...new Set(src + ASCII)].filter((c) => c.codePointAt(0) >= 32).join('');
  const py = `
import sys, base64, io
from fontTools import subset
from fontTools.ttLib import TTFont
f = TTFont(sys.argv[1])
o = subset.Options(); o.flavor = 'woff'; o.layout_features = ['*']
s = subset.Subsetter(o); s.populate(text=sys.stdin.buffer.read().decode('utf-8')); s.subset(f)
b = io.BytesIO(); f.flavor = 'woff'; f.save(b)
sys.stdout.write(base64.b64encode(b.getvalue()).decode())
`;
  return execFileSync('python', ['-c', py, FONT], { input: text, maxBuffer: 64 << 20 }).toString();
}
let fontUrl = '';
if (existsSync(FONT)) {
  fontUrl = `data:font/woff;base64,${subset(html('') + js)}`;
  const game = GAME_FILES.map((f) => readFileSync(join(SRC, f), 'utf8')).join('');
  writeFileSync(OUT_FONT, Buffer.from(subset(game), 'base64'));
  console.log('wrote', OUT_FONT, Math.round(readFileSync(OUT_FONT).length / 1024), 'KB');
}
writeFileSync(OUT, html(fontUrl));
console.log('wrote', OUT, Math.round(readFileSync(OUT).length / 1024), 'KB');
