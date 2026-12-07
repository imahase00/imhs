// イナビカリ: ドットをくっきり描くための道具（ぼかしのない四角だけで描く）
// 低い解像度のキャンバスに描き、表示のときに整数倍で拡大する。

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// 位置から決まる乱数（同じ場所はいつも同じ模様）
export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// なめらかなゆらぎ（値ノイズ）
export function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// 4×4 の網点（ディザ）しきい値。グラデーションをドットで表す
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x, y, t) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < t;

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
// 区間 [a,b] での進み具合 0..1
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

export function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(c1, c2, t) {
  const a = hex(c1), b = hex(c2);
  const r = (i) => Math.round(lerp(a[i], b[i], clamp(t, 0, 1))).toString(16).padStart(2, '0');
  return `#${r(0)}${r(1)}${r(2)}`;
}
// 色の段階（例: 炎 = 白→黄→橙→赤→黒）から t の位置の色
export function ramp(stops, t) {
  t = clamp(t, 0, 0.9999) * (stops.length - 1);
  const i = Math.floor(t);
  return mix(stops[i], stops[i + 1] ?? stops[i], t - i);
}
// 段階を混ぜずに選ぶ（ドット絵らしく色数を増やさない）
export const step = (stops, t) => stops[clamp(Math.floor(clamp(t, 0, 0.9999) * stops.length), 0, stops.length - 1)];

export class Px {
  constructor(ctx) { this.c = ctx; }
  set color(v) { this.c.fillStyle = v; }
  rect(x, y, w, h, col) {
    if (col) this.c.fillStyle = col;
    this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  dot(x, y, col) { this.rect(x, y, 1, 1, col); }
  // 横一列ずつ塗る円
  circ(cx, cy, r, col) {
    if (r <= 0) return;
    if (col) this.c.fillStyle = col;
    cx = Math.round(cx); cy = Math.round(cy);
    const rr = r * r + r * 0.6;
    for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
      const w = Math.floor(Math.sqrt(Math.max(0, rr - y * y)));
      if (rr - y * y < 0) continue;
      this.c.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }
  ellipse(cx, cy, rx, ry, col) {
    if (rx <= 0 || ry <= 0) return;
    if (col) this.c.fillStyle = col;
    cx = Math.round(cx); cy = Math.round(cy);
    const R = Math.ceil(ry);
    for (let y = -R; y <= R; y++) {
      const k = 1 - (y * y) / (ry * ry + ry * 0.5);
      if (k < 0) continue;
      const w = Math.floor(rx * Math.sqrt(k));
      this.c.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }
  // 輪（太さ th）
  ring(cx, cy, r, th, col, ry = null) {
    if (col) this.c.fillStyle = col;
    const ky = ry == null ? 1 : ry / r;
    const n = Math.max(16, Math.floor(r * 6.5));
    let px = null, py = null;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * ky);
      if (x === px && y === py) continue;
      px = x; py = y;
      this.c.fillRect(x - (th >> 1), y - (th >> 1), th, th);
    }
  }
  // 円弧（a0→a1）
  arc(cx, cy, r, a0, a1, th, col, ky = 1) {
    if (col) this.c.fillStyle = col;
    const n = Math.max(6, Math.floor(Math.abs(a1 - a0) * r * 1.2));
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      this.c.fillRect(Math.round(cx + Math.cos(a) * r - th / 2), Math.round(cy + Math.sin(a) * r * ky - th / 2), th, th);
    }
  }
  line(x0, y0, x1, y1, col, th = 1) {
    if (col) this.c.fillStyle = col;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const o = Math.floor(th / 2);
    for (let guard = 0; guard < 4000; guard++) {
      this.c.fillRect(x0 - o, y0 - o, th, th);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // 多角形を横一列ずつ塗る（ふちがぼけない）
  poly(pts, col) {
    if (col) this.c.fillStyle = col;
    let y0 = Infinity, y1 = -Infinity;
    for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    y0 = Math.ceil(y0 - 0.5); y1 = Math.floor(y1 - 0.5);
    const xs = [];
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      xs.length = 0;
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const a = Math.round(xs[i]), b = Math.round(xs[i + 1]);
        if (b > a) this.c.fillRect(a, y, b - a, 1);
      }
    }
  }
  // 太い線（帯）を多角形で
  band(x0, y0, x1, y1, w0, w1, col) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    this.poly([[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]], col);
  }
  // 網点で半透明っぽく塗る
  ditherRect(x, y, w, h, t, col) {
    this.c.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (dither(x + i, y + j, t)) this.c.fillRect(x + i, y + j, 1, 1);
  }
  ditherCirc(cx, cy, r, t, col) {
    this.c.fillStyle = col;
    cx = Math.round(cx); cy = Math.round(cy);
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = (x * x + y * y) / (r * r);
      if (d > 1) continue;
      if (dither(cx + x, cy + y, t * (1 - d * 0.6))) this.c.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  // 加算で光らせる
  glow(fn) {
    const g = this.c.globalCompositeOperation;
    this.c.globalCompositeOperation = 'lighter';
    fn();
    this.c.globalCompositeOperation = g;
  }
  alpha(a, fn) {
    const g = this.c.globalAlpha;
    this.c.globalAlpha = g * a;
    fn();
    this.c.globalAlpha = g;
  }
}

// 文字をくっきり描く（ぼけた半透明の画素を、しきい値で捨てる）
const textCache = new Map();
export function textSprite(str, size, color, outline = null, weight = '') {
  const key = [str, size, color, outline, weight].join('|');
  if (textCache.has(key)) return textCache.get(key);
  const font = `${weight} ${size}px DotGothic16, monospace`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const w = Math.ceil(m.measureText(str).width) + 4, h = Math.ceil(size * 1.3) + 4;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.font = font; c.textBaseline = 'top'; c.fillStyle = '#fff';
  c.fillText(str, 2, 2 + Math.round(size * 0.1));
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  const [r, g, b] = hex(color);
  const [or, og, ob] = outline ? hex(outline) : [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let R = 0, G = 0, B = 0, A = 0;
    if (on[i]) { R = r; G = g; B = b; A = 255; }
    else if (outline) {
      const n = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx >= 0 && yy >= 0 && xx < w && yy < h && on[yy * w + xx]; };
      if (n(1, 0) || n(-1, 0) || n(0, 1) || n(0, -1) || n(1, 1) || n(-1, -1) || n(1, -1) || n(-1, 1)) { R = or; G = og; B = ob; A = 255; }
    }
    d[i * 4] = R; d[i * 4 + 1] = G; d[i * 4 + 2] = B; d[i * 4 + 3] = A;
  }
  c.putImageData(img, 0, 0);
  textCache.set(key, cv);
  return cv;
}
