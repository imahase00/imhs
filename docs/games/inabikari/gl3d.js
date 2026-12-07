// イナビカリ: 小さな3D描画（WebGL1、ライブラリなし）
// 低い解像度で描き、拡大して表示する。模様は手描きのドットの絵（キャンバス）を貼り、ぼかさない。
// 光は面の向きだけで決める（上が明るく、横と奥は暗い）。人物などは常にカメラを向く板（ビルボード）。

const VS3D = `
attribute vec3 aPos; attribute vec2 aUV; attribute float aShade;
uniform mat4 uMVP; varying vec2 vUV; varying float vShade; varying vec2 vXZ;
void main() { vUV = aUV; vShade = aShade; vXZ = aPos.xz; gl_Position = uMVP * vec4(aPos, 1.0); }`;
const FS3D = `
precision mediump float;
uniform sampler2D uTex; uniform vec3 uTint; uniform vec3 uLight; varying vec2 vUV; varying float vShade; varying vec2 vXZ;
void main() {
  vec4 c = texture2D(uTex, vUV);
  if (c.a < 0.5) discard;
  // 街灯などの明かり（uLight = 位置x, 位置z, 半径）。段をつけてドットらしく
  float l = uLight.z > 0.0 ? floor(clamp(1.0 - distance(vXZ, uLight.xy) / uLight.z, 0.0, 1.0) * 4.0) / 4.0 : 0.0;
  gl_FragColor = vec4(c.rgb * vShade * (uTint + l * vec3(0.9, 0.75, 0.4)), 1.0);
}`;

// --- 行列 ---
export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
export function lookAt(e, t, u) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(sub(e, t)), x = norm(cross(u, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
}
export function mat4mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

// --- 形の組み立て（模様ごとにまとめる） ---
export class Mesh {
  constructor() { this.groups = new Map(); }
  g(tex) {
    let g = this.groups.get(tex);
    if (!g) { g = { pos: [], uv: [], sh: [] }; this.groups.set(tex, g); }
    return g;
  }
  // 四角形（p0→p1→p2→p3 の順。uv も同じ順）
  quad(tex, p0, p1, p2, p3, uv = [[0, 1], [1, 1], [1, 0], [0, 0]], shade = 1) {
    const g = this.g(tex);
    const sh = Array.isArray(shade) ? shade : [shade, shade, shade, shade];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      g.pos.push(...[p0, p1, p2, p3][i]);
      g.uv.push(...uv[i]);
      g.sh.push(sh[i]);
    }
  }
}

// 面の明るさ（上・手前・左右・奥）。光は左上から
export const SHADE3 = { top: 1.0, front: 0.86, left: 0.74, right: 0.6, back: 0.55, bottom: 0.4 };

// 箱。x,z は床の上の左奥の角、w,d は幅と奥行き、h は高さ、y は浮かせる高さ。
// tex は1つの模様か、面ごとの { top, front, left, right, back } 。
// 模様の繰り返しは texel（1単位あたり何回）で。fit:true の面は1枚を面いっぱいに貼る
export function box3(mesh, tex, x, z, w, d, h, y = 0, opt = {}) {
  const T = (f) => (typeof tex === 'object' && !(tex instanceof HTMLCanvasElement) ? tex[f] ?? tex.side ?? tex.top : tex);
  const fit = opt.fit ?? {};
  const rep = (f, a, b) => (fit[f] ? [1, 1] : [a * (opt.rep ?? 1), b * (opt.rep ?? 1)]);
  const ao = opt.ao ?? 0.78; // 足元を暗く
  const x1 = x + w, z1 = z + d, y1 = y + h;
  const V = (u, v, f) => { const [ru, rv] = rep(f, u, v); return [[0, rv], [ru, rv], [ru, 0], [0, 0]]; };
  const S = (s) => [s * ao, s * ao, s, s];
  if (T('top') && !opt.noTop) mesh.quad(T('top'), [x, y1, z1], [x1, y1, z1], [x1, y1, z], [x, y1, z], V(w, d, 'top'), SHADE3.top);
  if (T('front')) mesh.quad(T('front'), [x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1], V(w, h, 'front'), S(SHADE3.front));
  if (T('left') && !opt.noLeft) mesh.quad(T('left'), [x, y, z], [x, y, z1], [x, y1, z1], [x, y1, z], V(d, h, 'left'), S(SHADE3.left));
  if (T('right') && !opt.noRight) mesh.quad(T('right'), [x1, y, z1], [x1, y, z], [x1, y1, z], [x1, y1, z1], V(d, h, 'right'), S(SHADE3.right));
  if (opt.back) mesh.quad(T('back'), [x1, y, z], [x, y, z], [x, y1, z], [x1, y1, z], V(w, h, 'back'), S(SHADE3.back));
}
// 床に貼る板（少し浮かせて地面と重ならないように）
export function plane3(mesh, tex, x, z, w, d, y = 0.002, rep = null, shade = 1) {
  const [ru, rv] = rep ?? [1, 1];
  mesh.quad(tex, [x, y, z + d], [x + w, y, z + d], [x + w, y, z], [x, y, z], [[0, rv], [ru, rv], [ru, 0], [0, 0]], shade);
}
// 立てた板（壁の飾り）。z の面に、手前向き
export function decal3(mesh, tex, x, y, z, w, h, shade = SHADE3.front) {
  mesh.quad(tex, [x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], [[0, 1], [1, 1], [1, 0], [0, 0]], shade);
}
// 横の壁に貼る板（x の面に、内向き。side:'L' は右向き）
export function decalSide3(mesh, tex, x, y, z, d, h, side) {
  const s = side === 'L' ? SHADE3.left : SHADE3.right;
  if (side === 'L') mesh.quad(tex, [x, y, z], [x, y, z + d], [x, y + h, z + d], [x, y + h, z], [[0, 1], [1, 1], [1, 0], [0, 0]], s);
  else mesh.quad(tex, [x, y, z + d], [x, y, z], [x, y + h, z], [x, y + h, z + d], [[0, 1], [1, 1], [1, 0], [0, 0]], s);
}
// 角柱（円柱の近似）
export function prism3(mesh, tex, cx, cz, r, h, y = 0, n = 12, top = null) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (a, yy) => [cx + Math.cos(a) * r, yy, cz + Math.sin(a) * r];
    const nz = Math.sin((a0 + a1) / 2), nx = Math.cos((a0 + a1) / 2);
    const s = nz > 0.3 ? SHADE3.front : nx < 0 ? SHADE3.left : SHADE3.right;
    mesh.quad(tex, p(a0, y), p(a1, y), p(a1, y + h), p(a0, y + h), [[0, 1], [1, 1], [1, 0], [0, 0]], s);
    if (top) mesh.quad(top, [cx, y + h, cz], p(a0, y + h), p(a1, y + h), [cx, y + h, cz], [[0.5, 0.5], [0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2], [0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2], [0.5, 0.5]], SHADE3.top);
  }
}

// --- 描画 ---
export function createGL(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS3D)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS3D));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = { pos: gl.getAttribLocation(prog, 'aPos'), uv: gl.getAttribLocation(prog, 'aUV'), sh: gl.getAttribLocation(prog, 'aShade'), mvp: gl.getUniformLocation(prog, 'uMVP'), tint: gl.getUniformLocation(prog, 'uTint'), light: gl.getUniformLocation(prog, 'uLight') };
  gl.enable(gl.DEPTH_TEST);
  const texs = new Map();
  const pow2 = (n) => (n & (n - 1)) === 0;
  function tex(cv) {
    let t = texs.get(cv);
    if (t && !cv.dirty) return t;
    if (!t) { t = gl.createTexture(); texs.set(cv, t); }
    cv.dirty = false;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    const wrap = pow2(cv.width) && pow2(cv.height) ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  }
  // 動かない形は一度だけ送る
  function upload(mesh) {
    const out = [];
    for (const [cv, g] of mesh.groups) {
      const b = (arr) => { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return buf; };
      out.push({ cv, pos: b(g.pos), uv: b(g.uv), sh: b(g.sh), n: g.pos.length / 3 });
    }
    return out;
  }
  const dyn = { pos: gl.createBuffer(), uv: gl.createBuffer(), sh: gl.createBuffer() };
  function drawBuffers(list, mvp, tint) {
    gl.uniformMatrix4fv(loc.mvp, false, new Float32Array(mvp));
    gl.uniform3fv(loc.tint, tint);
    for (const it of list) {
      gl.bindTexture(gl.TEXTURE_2D, tex(it.cv));
      gl.bindBuffer(gl.ARRAY_BUFFER, it.pos); gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, it.uv); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, it.sh); gl.enableVertexAttribArray(loc.sh); gl.vertexAttribPointer(loc.sh, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, it.n);
    }
  }
  function drawMesh(mesh, mvp, tint) {
    for (const [cv, g] of mesh.groups) {
      gl.bindTexture(gl.TEXTURE_2D, tex(cv));
      gl.bindBuffer(gl.ARRAY_BUFFER, dyn.pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.pos), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, dyn.uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.uv), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, dyn.sh); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.sh), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.sh); gl.vertexAttribPointer(loc.sh, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, g.pos.length / 3);
    }
  }
  return {
    gl, upload,
    frame(bg, statics, dynamic, mvp, tint = [1, 1, 1], light = [0, 0, 0]) {
      gl.uniform3fv(loc.light, light);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(bg[0], bg[1], bg[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
      drawBuffers(statics, mvp, tint);
      if (dynamic) drawMesh(dynamic, mvp, tint);
    },
  };
}
