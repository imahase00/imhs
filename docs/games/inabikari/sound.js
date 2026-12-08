// イナビカリ: 効果音（Web Audio で合成。音源ファイルなし）。BGM は後の段階で足す
let ac = null, out = null, vol = 0.6, muted = false;
export function setSfx(v, m) { vol = v; muted = m; if (out) out.gain.value = muted ? 0 : vol; }
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const C = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!C) return;
  ac = new C();
  out = ac.createGain();
  out.gain.value = muted ? 0 : vol;
  out.connect(ac.destination);
}
function tone(f0, f1, dur, type = 'square', g = 0.2, at = 0) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator(), e = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  e.gain.setValueAtTime(g, t);
  e.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(e); e.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, g = 0.3, at = 0, lp = 1200) {
  const t = ac.currentTime + at;
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = lp; e.gain.value = g;
  s.connect(f); f.connect(e); e.connect(out);
  s.start(t);
}
const SFX = {
  talk: () => tone(880, 880, 0.03, 'square', 0.04),
  next: () => tone(660, 990, 0.06, 'square', 0.08),
  door: () => { noise(0.12, 0.25, 0, 800); tone(220, 160, 0.12, 'triangle', 0.15, 0.02); },
  alarm: () => { for (let i = 0; i < 6; i++) tone(1760, 1760, 0.07, 'square', 0.08, i * 0.12 + (i >= 3 ? 0.2 : 0)); },
  kick: () => { noise(0.18, 0.6, 0, 500); tone(140, 50, 0.2, 'sine', 0.6); },
  net: () => { noise(0.35, 0.3, 0, 2400); },
  sleep: () => { tone(523, 523, 0.25, 'triangle', 0.12); tone(392, 392, 0.25, 'triangle', 0.12, 0.25); tone(262, 262, 0.5, 'triangle', 0.12, 0.5); },
  bus: () => { noise(2.6, 0.3, 0, 260); tone(62, 48, 2.6, 'sawtooth', 0.08); },
  brake: () => { noise(0.7, 0.18, 0, 6000); },
  ok: () => { tone(784, 784, 0.08, 'square', 0.1); tone(1175, 1175, 0.12, 'square', 0.1, 0.08); },
};
export function sfx(name) {
  if (!ac || muted) return;
  try { SFX[name]?.(); } catch { /* 鳴らせない環境 */ }
}
