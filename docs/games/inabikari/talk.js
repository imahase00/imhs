// イナビカリ: セリフの文字。読みやすいように、ドット絵の文字ではなく端末の文字で上の画面に重ねる
// 台本の文の {漢字|かんじ} はフリガナ。文字送りは、フリガナの付いた言葉をひとかたまりで出す
export const RUBY = /\{([^|{}]+)\|([^{}]+)\}/g;
export const plain = (t) => String(t ?? '').replace(RUBY, '$1');
export const plainLen = (t) => [...plain(t)].length;

function units(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(RUBY)) {
    for (const ch of text.slice(last, m.index)) out.push({ b: ch });
    out.push({ b: m[1], r: m[2] });
    last = m.index + m[0].length;
  }
  for (const ch of text.slice(last)) out.push({ b: ch });
  return out;
}

/** el（.talk の要素）に会話を出す。m: { kind: say|think|sys, text, shown, face: 顔を出しているか } / null で消す */
export function createTalkText(el) {
  let key = null, parts = [], lastShown = -1;
  const base = el?.className ?? ''; // もとのクラス（m-talk など）は残す
  return (m) => {
    if (!m) { if (key !== null) { el.hidden = true; el.replaceChildren(); key = null; } return; }
    const think = m.kind === 'think';
    const text = think ? `（${m.text}）` : m.text;
    const k = `${m.kind}|${!!m.face}|${text}`;
    if (k !== key) {
      key = k; lastShown = -1; parts = [];
      el.className = `${base} k-${m.kind}${m.face ? ' f' : ''}`;
      el.replaceChildren();
      if (m.face) { const sp = document.createElement('i'); sp.className = 'sp'; el.append(sp); }
      let at = 0;
      for (const u of units(text)) {
        let node;
        if (u.b === '\n') node = document.createElement('br');
        else if (u.r) {
          node = document.createElement('ruby');
          node.append(u.b);
          const rt = document.createElement('rt'); rt.textContent = u.r; node.append(rt);
        } else { node = document.createElement('span'); node.textContent = u.b; }
        el.append(node);
        parts.push({ node, at });
        at += [...u.b].length;
      }
      el.hidden = false;
    }
    const shown = Math.floor(m.shown);
    if (shown === lastShown) return;
    lastShown = shown;
    for (const p of parts) p.node.style.visibility = p.at < shown ? '' : 'hidden';
  };
}
