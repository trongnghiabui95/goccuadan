// Các mặt chất liệu vẽ bằng code: đá lát, gạch, gỗ, cỏ, cát, tuyết, mái ngói, mái tranh, lá cọ.
import * as THREE from 'three';
const S = 512;
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
function noiseGrid(n, r) { const g = Float32Array.from({ length: n * n }, r); return (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), a = g[i + j * n], b = g[(i + 1) % n + j * n], c = g[i + ((j + 1) % n) * n], d = g[(i + 1) % n + ((j + 1) % n) * n]; return (a + (b - a) * s) * (1 - t) + (c + (d - c) * s) * t; }; }
function canvas(w = S, h = S) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
function finish(c, aniso = 8, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
// Phủ hạt nhiễu lặp được lên cả ảnh
function grain(ctx, r, amt, fine = 128, coarse = 12, sx = 1) {
  const a = noiseGrid(fine, r), b = noiseGrid(coarse, r), im = ctx.getImageData(0, 0, S, S), d = im.data;
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o += 4) { const m = 1 + amt * ((a(x / S * fine * sx, y / S * fine) - 0.5) * 1.1 + (b(x / S * coarse * sx, y / S * coarse) - 0.5) * 0.9 + (r() - 0.5) * 0.35); d[o] *= m; d[o + 1] *= m; d[o + 2] *= m; }
  ctx.putImageData(im, 0, 0);
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
// Gạch, đá lát so le: mỗi viên một sắc, cạnh trên sáng, cạnh dưới tối
function courses({ rows, w0, w1, gap, rad, base, tone, seed, amt }) {
  const [c, x] = canvas(), r = rng(seed); x.fillStyle = base; x.fillRect(0, 0, S, S); const H = S / rows;
  for (let j = 0; j < rows; j++) {
    const ws = []; let sum = 0; while (sum < S - w0 * 0.6) { const w = w0 + r() * (w1 - w0); ws.push(w); sum += w; } const k = S / sum; let at = r() * w0;
    for (const w of ws) {
      const col = tone(r), W = w * k;
      for (const off of [0, -S]) { const X = at + off + gap / 2, Y = j * H + gap / 2, a = W - gap, b = H - gap; x.save(); x.beginPath(); x.roundRect(X, Y, a, b, rad); x.fillStyle = col; x.fill(); x.clip(); x.lineWidth = 7; x.strokeStyle = 'rgba(40,28,14,.24)'; x.beginPath(); x.roundRect(X - 3, Y - 4, a + 3, b + 4, rad); x.stroke(); x.strokeStyle = 'rgba(255,248,226,.32)'; x.lineWidth = 4; x.beginPath(); x.moveTo(X + a, Y + 1); x.lineTo(X + 1, Y + 1); x.lineTo(X + 1, Y + b); x.stroke(); x.restore(); }
      at += W; if (at >= S) at -= S;
    }
  }
  grain(x, r, amt); return c;
}
function plain(cols, seed, amt, dots) {
  const [c, x] = canvas(), r = rng(seed), im = x.createImageData(S, S), d = im.data, A = noiseGrid(8, r), B = noiseGrid(32, r), C = noiseGrid(110, r), P = cols.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  for (let y = 0, o = 0; y < S; y++) for (let q = 0; q < S; q++, o += 4) { let t = (A(q / 64, y / 64) * 0.45 + B(q / 16, y / 16) * 0.35 + C(q / S * 110, y / S * 110) * 0.3 - 0.05) * (P.length - 1); t = Math.max(0, Math.min(P.length - 1.001, t)); const i = Math.floor(t), f = t - i, m = 1 + (r() - 0.5) * amt; for (let k = 0; k < 3; k++) d[o + k] = (P[i][k] + (P[i + 1][k] - P[i][k]) * f) * m; d[o + 3] = 255; }
  x.putImageData(im, 0, 0); dots?.(x, r); return c;
}
export function makeTextures(aniso) {
  const f = (c, s) => finish(c, aniso, s);
  const T = {
    da: f(courses({ rows: 8, w0: 66, w1: 124, gap: 6, rad: 11, base: '#8d7f63', seed: 11, amt: 0.32, tone: (r) => hsl(36 + r() * 8, 22 + r() * 14, 62 + r() * 15) })),
    gach: f(courses({ rows: 16, w0: 62, w1: 66, gap: 4, rad: 3, base: '#8a6a55', seed: 5, amt: 0.34, tone: (r) => hsl(12 + r() * 9, 34 + r() * 14, 43 + r() * 14) })),
    go: f(courses({ rows: 8, w0: 200, w1: 320, gap: 4, rad: 2, base: '#4a3421', seed: 21, amt: 0.3, tone: (r) => hsl(29 + r() * 6, 32 + r() * 10, 44 + r() * 12) })),
    co: f(plain(['#4a6b2e', '#5b7d38', '#6b8c42', '#7e9a50'], 3, 0.2, (x, r) => { for (let i = 0; i < 5200; i++) { const a = r() * S, b = r() * S, h = 5 + r() * 9; x.strokeStyle = ['rgba(150,178,92,.3)', 'rgba(52,88,30,.32)', 'rgba(112,158,58,.34)'][i % 3]; x.lineWidth = 1.2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 7, b - h); x.stroke(); } })),
    cat: f(plain(['#a98650', '#bd9a60', '#cbaa70', '#d8bb84'], 8, 0.16, (x, r) => { for (let i = 0; i < 520; i++) { x.fillStyle = i % 2 ? 'rgba(96,72,38,.25)' : 'rgba(240,222,180,.3)'; x.beginPath(); x.ellipse(r() * S, r() * S, 1 + r() * 2.6, 1 + r() * 1.6, r() * 3, 0, 7); x.fill(); } })),
    nhua: f(plain(['#55565b', '#5f6066', '#68696e', '#727277'], 27, 0.22)),
    tuyet: f(plain(['#d3e0ee', '#e4edf6', '#eff5fa', '#fbfdff'], 13, 0.03)),
    bun: f(plain(['#4b5a30', '#61713a', '#74824a', '#7f7a4c'], 17, 0.2)),
  };
  // Vân gỗ dọc, đen trắng để nhuộm màu tuỳ món
  { const [c, x] = canvas(), r = rng(31), im = x.createImageData(S, S), d = im.data, a = noiseGrid(64, r), b = noiseGrid(8, r); for (let y = 0, o = 0; y < S; y++) for (let q = 0; q < S; q++, o += 4) { const v = 176 + 70 * (a(q / 8 + b(q / 64, y / 64) * 3, y / 128) - 0.5) + 44 * (b(q / 64, y / 64) - 0.5) + (r() - 0.5) * 16; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; } x.putImageData(im, 0, 0); T.van = f(c); }
  // Ngói gỗ xếp lớp
  { const [c, x] = canvas(), r = rng(41); x.fillStyle = '#555'; x.fillRect(0, 0, S, S); for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const X = i * 60 + (j % 2) * 30 + (r() - 0.5) * 8, Y = j * 64, v = 150 + r() * 80; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.roundRect(X, Y, 56, 62, [0, 0, 7, 7]); x.fill(); const g = x.createLinearGradient(0, Y, 0, Y + 64); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(0.9, 'rgba(255,255,255,.16)'); x.fillStyle = g; x.fillRect(X, Y, 56, 62); } grain(x, r, 0.3); T.ngoi = f(c); }
  // Rơm rạ
  { const [c, x] = canvas(), r = rng(51); x.fillStyle = '#8f8f8f'; x.fillRect(0, 0, S, S); for (let j = 0; j < 5; j++) for (let i = 0; i < 900; i++) { const X = r() * S, Y = (j + r() * 0.55) * 102, v = 120 + r() * 130; x.strokeStyle = `rgba(${v},${v},${v},.8)`; x.lineWidth = 1 + r() * 1.8; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (r() - 0.5) * 12, Y + 58 + r() * 40); x.stroke(); } for (let j = 0; j < 5; j++) { const g = x.createLinearGradient(0, j * 102, 0, j * 102 + 40); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, j * 102, S, 40); } T.tranh = f(c); }
  // Tàu lá cọ: sống lá giữa, lá con hai bên
  { const [c, x] = canvas(256, 512), r = rng(61); for (const side of [-1, 1]) for (let i = 0; i < 46; i++) { const t = i / 46, y = 500 - t * 480, L = 118 * Math.sin(Math.min(1, t * 2.4 + 0.18) * Math.PI / 2) * (1 - t ** 3 * 0.8), v = 0.72 + r() * 0.4; x.fillStyle = `rgb(${96 * v},${150 * v},${46 * v})`; x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + side * L * 0.6, y - 12, 128 + side * L, y - 44 - r() * 10); x.quadraticCurveTo(128 + side * L * 0.5, y + 1, 128, y + 9); x.fill(); } x.strokeStyle = '#a9b060'; x.lineWidth = 6; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 12); x.stroke(); const t = finish(c, aniso); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; T.taula = t; }
  // Đốm sáng cho đèn
  { const [c, x] = canvas(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,244,214,1)'); g.addColorStop(0.18, 'rgba(255,214,140,.75)'); g.addColorStop(0.5, 'rgba(255,180,90,.18)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); T.dom = finish(c); }
  return T;
}
