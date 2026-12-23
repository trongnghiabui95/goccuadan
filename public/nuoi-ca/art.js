// Toàn bộ hình vẽ của Bể Cá Vui Vãi: cá, quái, bạn đồng hành, đồ vật và phông nền, vẽ bằng canvas 2D.
// Mọi con vật được vẽ quanh gốc (0,0), mặt quay sang phải.
'use strict';
const TAU = Math.PI * 2, INK = '#43201c';

const mixCache = new Map();
function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  t = Math.round(t * 20) / 20;
  const k = a + b + t;
  let v = mixCache.get(k);
  if (!v) {
    const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
    v = '#' + [1, 3, 5].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
    mixCache.set(k, v);
  }
  return v;
}
function grad(c, y0, y1, ...cols) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k));
  return g;
}
function shape(c, fill, build, line = 2.4, ink = INK) {
  c.beginPath();
  build(c);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.lineWidth = line; c.strokeStyle = ink; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
}
function dot(c, x, y, r, fill, line = 0, ry = r) {
  shape(c, fill, () => c.ellipse(x, y, r, ry, 0, 0, TAU), line);
}
function curve(c, col, w, build) {
  shape(c, null, build, w, col);
}

// mood: ok | hungry | sad | happy | scared | angry
function eye(c, x, y, r, mood, look = 0.25) {
  if (mood === 'happy') {
    curve(c, INK, 2.6, () => c.arc(x, y + r * 0.35, r * 0.75, Math.PI * 1.1, Math.PI * 1.9));
    return;
  }
  dot(c, x, y, r, '#fff', 2);
  const pr = mood === 'scared' ? r * 0.35 : r * 0.62;
  dot(c, x + r * look, y, pr, '#2a1520');
  dot(c, x + r * look + pr * 0.3, y - pr * 0.4, pr * 0.38, '#fff');
  if (mood === 'hungry' || mood === 'sad') curve(c, INK, 2.4, () => { c.moveTo(x - r, y - r * 0.9); c.lineTo(x + r * 0.7, y - r * 1.55); });
  if (mood === 'angry') curve(c, INK, 3.4, () => { c.moveTo(x - r * 1.1, y - r * 1.5); c.lineTo(x + r * 1.1, y - r * 0.6); });
}
function mouth(c, x, y, s, mood, open) {
  if (open > 0.1) {
    dot(c, x, y, 3.4 * s, '#8c1f2d', 2, (2 + 4 * open) * s);
    return;
  }
  curve(c, INK, 2.2, () => {
    if (mood === 'hungry' || mood === 'sad' || mood === 'scared') c.arc(x - s, y + 4 * s, 4 * s, Math.PI * 1.15, Math.PI * 1.8);
    else c.arc(x - s, y - 3 * s, 4.4 * s, Math.PI * 0.12, Math.PI * 0.75);
  });
}

const KOI = [
  ['#ff7a1f', '#ffb03a', '#fff0c9', '#fff6e6'],
  ['#f2452e', '#ff7657', '#ffe4d6', '#ffffff'],
  ['#ffc21f', '#ffd95c', '#fff6cf', '#f2632b'],
  ['#f7577f', '#ff8fa6', '#ffe6ea', '#ffffff'],
];
const CARP_SIZE = [0.56, 0.8, 1.04, 1.22];

function bodyPath(c, l, h) { // thân cá: mũi ở +l, gốc đuôi ở -l
  c.moveTo(l, 1);
  c.bezierCurveTo(l * 0.92, -h * 0.85, l * 0.25, -h * 1.12, -l * 0.15, -h * 0.92);
  c.bezierCurveTo(-l * 0.55, -h * 0.7, -l * 0.8, -h * 0.3, -l, -h * 0.24);
  c.lineTo(-l, h * 0.24);
  c.bezierCurveTo(-l * 0.75, h * 0.4, -l * 0.5, h * 0.85, -l * 0.05, h);
  c.bezierCurveTo(l * 0.4, h * 1.1, l * 0.95, h * 0.75, l, 1);
  c.closePath();
}
function tail(c, x, fill, len, wide, t, flow = 0) {
  c.save();
  c.translate(x, 0);
  c.transform(0.86 + 0.18 * Math.sin(t), 0.12 * Math.sin(t + 0.6), 0, 1, 0, 0);
  shape(c, fill, () => {
    c.moveTo(4, -5);
    c.bezierCurveTo(-len * 0.3, -wide * 0.5, -len * 0.7, -wide * 1.15, -len - flow, -wide);
    c.bezierCurveTo(-len * 0.8, -wide * 0.45, -len * 0.7, -wide * 0.15, -len * 0.62, 0);
    c.bezierCurveTo(-len * 0.7, wide * 0.2, -len * 0.8, wide * 0.5, -len - flow, wide * 0.92);
    c.bezierCurveTo(-len * 0.6, wide * 1.1, -len * 0.3, wide * 0.5, 4, 5);
    c.closePath();
  });
  curve(c, 'rgba(67,32,28,.35)', 1.5, () => {
    c.moveTo(-len * 0.25, -4); c.lineTo(-len * 0.78, -wide * 0.65);
    c.moveTo(-len * 0.25, 4); c.lineTo(-len * 0.78, wide * 0.6);
  });
  c.restore();
}

// o: stage 0..3, v màu, t pha bơi, mood, sick 0..1, open 0..1
function drawCarp(c, o) {
  const s = CARP_SIZE[o.stage], drg = o.stage === 3, sick = (o.sick || 0) * 0.75, t = o.t;
  let [a, b, belly, patch] = drg ? ['#f39a12', '#ffd23e', '#fff3bf', '#e8432b'] : KOI[o.v % 4];
  [a, b, belly, patch] = [a, b, belly, patch].map((k) => mix(k, '#a9b98a', sick));
  const fin = drg ? mix('#f0502f', '#a9b98a', sick) : mix(a, '#ffffff', 0.15);
  c.save();
  c.scale(s, s);
  tail(c, -27, grad(c, -26, 26, fin, b, fin), drg ? 34 : 25, drg ? 25 : 20, t, drg ? 8 : 0);
  // vây lưng, hoặc bờm rồng
  if (drg) {
    shape(c, fin, () => {
      c.moveTo(16, -21);
      for (let i = 0; i < 6; i++) {
        const x = 12 - i * 8;
        c.quadraticCurveTo(x + 2, -36 + i * 2, x - 7, -39 + i * 3.6 + Math.sin(t + i) * 1.6);
        c.quadraticCurveTo(x - 3, -28 + i * 2.4, x - 8, -21 + i * 2.6);
      }
      c.lineTo(-20, -6); c.closePath();
    });
  } else {
    shape(c, fin, () => { c.moveTo(12, -19); c.bezierCurveTo(4, -36, -12, -34, -20, -26 + Math.sin(t) * 1.5); c.lineTo(-15, -11); c.closePath(); });
  }
  shape(c, fin, () => { c.moveTo(-8, 17); c.quadraticCurveTo(-12, 29, -22, 27 + Math.sin(t) * 1.5); c.lineTo(-17, 11); c.closePath(); });
  shape(c, grad(c, -23, 23, a, b, belly), () => bodyPath(c, 33, 22), 2.6);
  c.save();
  c.beginPath(); bodyPath(c, 32, 21); c.clip();
  if (o.stage >= 2 || o.v === 1) {
    c.fillStyle = patch;
    c.beginPath(); c.ellipse(-2, -17, 11, 9, 0.2, 0, TAU); c.ellipse(-24, -3, 8, 8, 0, 0, TAU); c.fill();
  }
  curve(c, 'rgba(120,40,10,.3)', 1.5, () => {
    for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) {
      const x = 2 - i * 8 - (j & 1) * 4, y = j * 8 - 1;
      c.moveTo(x, y - 4); c.arc(x - 1, y, 4.2, -1.3, 1.3);
    }
  });
  c.fillStyle = 'rgba(255,255,255,.4)';
  c.beginPath(); c.ellipse(5, -15, 14, 3.2, -0.06, 0, TAU); c.fill();
  c.restore();
  // vây ngực vẫy
  c.save();
  c.translate(3, 7); c.rotate(0.35 + Math.sin(t * 0.9) * 0.35);
  shape(c, fin, () => { c.moveTo(3, -4); c.quadraticCurveTo(-13, -6, -16, 5); c.quadraticCurveTo(-6, 11, 3, 4); c.closePath(); }, 2);
  c.restore();
  if (drg) {
    for (const [dx, l] of [[6, 1], [13, 0.85]]) {
      shape(c, '#fff0cf', () => {
        c.moveTo(dx, -18); c.quadraticCurveTo(dx - 5, -30 * l, dx - 14, -36 * l);
        c.quadraticCurveTo(dx - 3, -34 * l, dx + 1, -28 * l); c.quadraticCurveTo(dx + 2, -36 * l, dx - 3, -42 * l);
        c.quadraticCurveTo(dx + 8, -34 * l, dx + 5, -17); c.closePath();
      }, 2);
    }
  }
  const big = o.stage === 0 ? 9.5 : 8;
  if (o.stage >= 2) curve(c, drg ? '#e8432b' : INK, drg ? 3 : 2, () => {
    const w = Math.sin(t * 0.8) * 4, l = drg ? 1 : 0.45;
    c.moveTo(29, 9); c.bezierCurveTo(34, 14, 26 * l + 10, 20 + w, 30 - 24 * l, 28 * l + 8 + w);
    if (drg) { c.moveTo(31, 5); c.bezierCurveTo(44, 8, 40, 20 - w, 28, 26 - w); }
  });
  dot(c, 10, 6, 4, 'rgba(255,90,90,.35)', 0, 3);
  eye(c, 18, -4, big, o.mood);
  mouth(c, 30, 7, 1, o.mood, o.open || 0);
  c.restore();
}

function drawPuffer(c, o) { // puff 0..1
  const p = o.puff || 0, r = 25 + p * 15, sick = (o.sick || 0) * 0.75, t = o.t;
  const top = mix(mix('#3fb6a8', '#ef5b3c', p), '#a9b98a', sick), mid = mix(mix('#8fe0c0', '#ffa35a', p), '#a9b98a', sick);
  tail(c, -r + 3, top, 17, 12, t);
  c.fillStyle = '#fff4d8'; c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2, l = 4 + p * 9;
    if (Math.cos(a) > 0.82) continue;
    c.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r * 0.92);
    c.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l) * 0.92);
    c.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r * 0.92);
  }
  c.fill(); c.stroke();
  shape(c, grad(c, -r, r, top, mid, '#fffbe6'), () => c.ellipse(0, 0, r, r * 0.92, 0, 0, TAU), 2.6);
  c.fillStyle = mix(top, '#1d4a52', 0.45);
  for (const [x, y, q] of [[-10, -13, 3.6], [0, -17, 3], [-17, -4, 3], [-5, -7, 2.4]]) dot(c, x * (1 + p * 0.5), y * (1 + p * 0.5), q, c.fillStyle);
  c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(3, -r * 0.68, r * 0.42, 3, 0, 0, TAU); c.fill();
  c.save(); c.translate(-3, 7); c.rotate(Math.sin(t * 1.4) * 0.5);
  shape(c, top, () => { c.moveTo(2, -4); c.quadraticCurveTo(-13, -8, -14, 3); c.quadraticCurveTo(-6, 9, 2, 4); c.closePath(); }, 2);
  c.restore();
  dot(c, 8, 7, 4.4, 'rgba(255,90,90,.4)', 0, 3);
  eye(c, r * 0.5, -5, 9, p > 0.4 ? 'angry' : o.mood);
  if (o.open > 0.1) mouth(c, r - 3, 5, 1, o.mood, o.open); else dot(c, r - 2, 5, 3.6, '#ff9d8a', 2, 2.8);
}

function drawGrouper(c, o) {
  const sick = (o.sick || 0) * 0.75, t = o.t, a = mix('#4a63c9', '#a9b98a', sick), b = mix('#7f9bf0', '#a9b98a', sick), op = o.open || 0;
  c.save(); c.scale(1.25, 1.25);
  tail(c, -36, grad(c, -20, 20, a, '#ffc84a', a), 20, 19, t);
  shape(c, '#ffc84a', () => {
    c.moveTo(18, -20);
    for (let i = 0; i < 6; i++) { c.lineTo(12 - i * 8, -34 + i * 1.6); c.lineTo(8 - i * 8, -25 + i * 2.4); }
    c.lineTo(-30, -6); c.closePath();
  });
  shape(c, '#ffc84a', () => { c.moveTo(-12, 17); c.quadraticCurveTo(-18, 30, -28, 25); c.lineTo(-22, 10); c.closePath(); });
  shape(c, grad(c, -24, 24, a, b, '#eef2ff'), () => bodyPath(c, 40, 24), 2.8);
  c.save(); c.beginPath(); bodyPath(c, 39, 23); c.clip();
  for (const [x, y, r] of [[-4, -13, 4], [-16, -10, 3.4], [-26, -3, 3], [-10, -2, 3], [6, -17, 3], [-20, 6, 2.6], [-1, 6, 2.6]]) dot(c, x, y, r, mix('#ffe08a', b, sick));
  c.restore();
  // hàm trề với răng cưa
  shape(c, '#8c1f2d', () => { c.moveTo(39, 0); c.quadraticCurveTo(24, 2, 19, 7); c.quadraticCurveTo(26, 14 + op * 12, 37, 9 + op * 10); c.closePath(); }, 2.4);
  shape(c, '#fff', () => { for (let i = 0; i < 3; i++) { const x = 25 + i * 4.6; c.moveTo(x, 3.6 - i); c.lineTo(x + 2, 8 - i); c.lineTo(x + 4, 3 - i); } }, 1.3);
  c.save(); c.translate(2, 9); c.rotate(0.3 + Math.sin(t) * 0.35);
  shape(c, '#ffc84a', () => { c.moveTo(3, -5); c.quadraticCurveTo(-15, -7, -18, 6); c.quadraticCurveTo(-7, 12, 3, 5); c.closePath(); }, 2);
  c.restore();
  eye(c, 21, -8, 8.5, o.mood === 'ok' ? 'ok' : o.mood);
  c.restore();
}

/* ---------- quái ---------- */
function drawSquid(c, o) {
  const t = o.t, f = o.flash ? '#ffffff' : null;
  for (let i = 0; i < 6; i++) {
    const x = -24 + i * 9.6, w = Math.sin(t * 1.3 + i) * 9;
    c.lineCap = 'round';
    for (const [lw, col] of [[11, INK], [6.4, f || (i % 2 ? '#8a4fd0' : '#a567e6')]])
      curve(c, col, lw, () => { c.moveTo(x, 20); c.bezierCurveTo(x - 4, 36, x + w, 44, x + w * 1.4, 62 - Math.abs(i - 2.5) * 4); });
  }
  shape(c, f || '#7a3fc4', () => { c.moveTo(-10, -58); c.quadraticCurveTo(-50, -48, -44, -22); c.lineTo(0, -30); c.lineTo(44, -22); c.quadraticCurveTo(50, -48, 10, -58); c.closePath(); }, 3);
  shape(c, f || grad(c, -70, 34, '#a05be8', '#c78bf7', '#e3bcff'), () => {
    c.moveTo(0, -72); c.bezierCurveTo(22, -56, 38, -20, 33, 14); c.quadraticCurveTo(28, 32, 0, 32); c.quadraticCurveTo(-28, 32, -33, 14); c.bezierCurveTo(-38, -20, -22, -56, 0, -72);
  }, 3.2);
  if (!f) { for (const [x, y, r] of [[-14, -34, 5], [6, -46, 4], [16, -26, 6], [-4, -22, 3]]) dot(c, x, y, r, 'rgba(122,63,196,.45)'); }
  eye(c, -12, 0, 11, 'angry', 0.2); eye(c, 15, 0, 11, 'angry', 0.2);
  shape(c, '#6b1530', () => c.ellipse(2, 20, 9 + (o.open || 0) * 4, 4 + (o.open || 0) * 7, 0, 0, TAU), 2.4);
}
function drawShark(c, o) {
  const t = o.t, f = o.flash ? '#ffffff' : null, op = 0.35 + (o.open || 0) * 0.65;
  tail(c, -62, f || '#5b7f95', 30, 34, t);
  shape(c, f || '#5b7f95', () => { c.moveTo(12, -28); c.quadraticCurveTo(-4, -60, -26, -62); c.quadraticCurveTo(-18, -40, -22, -22); c.closePath(); }, 3);
  shape(c, f || grad(c, -34, 34, '#5b7f95', '#8db4c6', '#f2f8fa'), () => {
    c.moveTo(74, -10); c.bezierCurveTo(56, -34, 10, -38, -22, -26); c.bezierCurveTo(-46, -18, -60, -8, -66, -6);
    c.lineTo(-66, 7); c.bezierCurveTo(-44, 14, -26, 32, 6, 34); c.bezierCurveTo(30, 35, 46, 28, 54, 18); c.quadraticCurveTo(66, 4, 74, -10);
  }, 3.2);
  shape(c, '#8c1f2d', () => { c.moveTo(66, 0); c.quadraticCurveTo(44, 0, 28, 6); c.quadraticCurveTo(36, 16 + op * 16, 56, 12 + op * 12); c.closePath(); }, 2.6);
  // hàm răng sún: thiếu một chiếc ở giữa
  shape(c, '#fff', () => { for (const x of [32, 39, 53, 59]) { c.moveTo(x, 4 - (x - 30) * 0.1); c.lineTo(x + 3, 11); c.lineTo(x + 6, 3 - (x - 30) * 0.1); } }, 1.5);
  curve(c, 'rgba(67,32,28,.5)', 2.4, () => { for (const x of [4, -3, -10]) { c.moveTo(x, -8); c.quadraticCurveTo(x - 4, 0, x, 9); } });
  shape(c, f || '#5b7f95', () => { c.moveTo(4, 18); c.quadraticCurveTo(-14, 28, -20, 50 + Math.sin(t) * 3); c.quadraticCurveTo(-30, 30, -14, 14); c.closePath(); }, 2.8);
  // băng cá nhân
  c.save(); c.translate(-28, -8); c.rotate(-0.5); shape(c, '#ffd9a8', () => c.roundRect(-11, -4.5, 22, 9, 4), 2); c.fillStyle = '#e8a868'; c.fillRect(-4, -3.4, 8, 6.8); c.restore();
  eye(c, 38, -13, 9, 'angry', 0.25);
}
function drawEel(c, o) {
  const t = o.t, glow = o.glow || 0, N = 15, f = o.flash ? '#ffffff' : null;
  const pt = (i) => [52 - i * 9.5, Math.sin(t * 1.1 - i * 0.5) * Math.min(12, i * 1.5)];
  const line = () => { c.moveTo(...pt(0)); for (let i = 1; i < N; i++) c.lineTo(...pt(i)); };
  if (glow) { c.globalAlpha = 0.35 + 0.2 * Math.sin(t * 9); curve(c, '#fff27a', 58, line); c.globalAlpha = 1; }
  curve(c, INK, 36, line); curve(c, '#f2c230', 32, () => { c.moveTo(...pt(1)); for (let i = 2; i < N - 1; i++) { const [x, y] = pt(i); c.lineTo(x, y - 2); } });
  curve(c, f || (glow ? '#fff7a8' : '#2f8f6b'), 30, line);
  curve(c, glow ? '#fff' : '#b9ec7a', 5, () => { for (let i = 2; i < N - 1; i++) { const [x, y] = pt(i); if (i % 2) c.moveTo(x, y); else c.lineTo(x, y); } });
  shape(c, f || (glow ? '#fff7a8' : grad(c, -24, 24, '#2f8f6b', '#58c28c', '#d9f7c8')), () => { c.moveTo(82, 2); c.bezierCurveTo(78, -20, 50, -25, 34, -15); c.lineTo(34, 16); c.bezierCurveTo(48, 25, 76, 22, 82, 2); }, 3);
  shape(c, '#8c1f2d', () => { c.moveTo(80, 4); c.quadraticCurveTo(66, 4, 54, 9); c.quadraticCurveTo(62, 17 + (o.open || 0) * 9, 76, 13); c.closePath(); }, 2.2);
  eye(c, 60, -8, 8.5, 'angry');
  if (glow) for (let i = 0; i < 4; i++) {
    const [x, y] = pt(2 + i * 3), k = Math.floor(t * 4 + i) % 3 - 1;
    curve(c, '#fff', 3, () => { c.moveTo(x, y - 18); c.lineTo(x + 6 * (k || 1), y - 27); c.lineTo(x - 4, y - 31); c.lineTo(x + 5, y - 44); });
  }
}
function drawOcto(c, o) {
  const t = o.t, f = o.flash ? '#ffffff' : null;
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1, k = i % 4, x = s * (12 + k * 13), w = Math.sin(t + i * 0.9) * 12;
    const p = () => { c.moveTo(x * 0.7, 24); c.bezierCurveTo(x, 52, x + s * 26 + w, 50 - k * 4, x + s * (20 + k * 9) + w, 84 - k * 15); };
    curve(c, INK, 20, p); curve(c, f || (i % 2 ? '#c4324b' : '#d9455a'), 14, p); curve(c, '#ffb3ae', 3, p);
  }
  shape(c, f || grad(c, -78, 40, '#d2364f', '#f0647a', '#ffa9a5'), () => {
    c.moveTo(-40, 26); c.bezierCurveTo(-72, -20, -52, -80, 0, -80); c.bezierCurveTo(52, -80, 72, -20, 40, 26); c.quadraticCurveTo(0, 48, -40, 26);
  }, 3.6);
  c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-20, -56, 16, 8, -0.5, 0, TAU); c.fill();
  // vương miện vỏ sò
  shape(c, '#ffd23e', () => { c.moveTo(-24, -72); c.lineTo(-30, -102); c.lineTo(-13, -88); c.lineTo(0, -110); c.lineTo(13, -88); c.lineTo(30, -102); c.lineTo(24, -72); c.quadraticCurveTo(0, -82, -24, -72); }, 3);
  dot(c, 0, -90, 5, '#4fd6e8', 2);
  eye(c, -18, -12, 14, 'angry', 0.15); eye(c, 20, -12, 14, 'angry', 0.15);
  shape(c, '#6b1530', () => { c.moveTo(-16, 16); c.quadraticCurveTo(2, 10, 20, 16); c.quadraticCurveTo(14, 26 + (o.open || 0) * 14, 2, 26 + (o.open || 0) * 14); c.quadraticCurveTo(-10, 26, -16, 16); }, 2.8);
  shape(c, '#fff', () => { c.moveTo(-9, 14); c.lineTo(-5, 21); c.lineTo(-1, 13); c.moveTo(7, 13); c.lineTo(10, 21); c.lineTo(14, 14); }, 1.5);
}
const FOE_ART = { muc: drawSquid, map: drawShark, luon: drawEel, bachtuoc: drawOcto };

/* ---------- bạn đồng hành ---------- */
function drawCrab(c, o) { // Cua Thu Ngân: đội mũ, càng gắp xu
  const t = o.t;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) curve(c, INK, 4, () => { const k = Math.sin(t * 2 + i * 2) * 3; c.moveTo(s * 14, 6); c.lineTo(s * (25 + i * 3), 4 + i * 5); c.lineTo(s * (28 + i * 2) + k, 17 + i); });
    c.save(); c.translate(s * 25, -9); c.rotate(s * (0.2 + Math.sin(t) * 0.18));
    shape(c, '#ff6a45', () => { c.moveTo(-s * 7, 9); c.quadraticCurveTo(s * 13, 8, s * 11, -8); c.lineTo(s * 4, -3); c.lineTo(s * 1, -14); c.quadraticCurveTo(-s * 13, -9, -s * 7, 9); }, 2.4);
    c.restore();
  }
  shape(c, grad(c, -14, 16, '#ff5a3c', '#ff8a5c', '#ffd0a8'), () => c.ellipse(0, 3, 22, 15, 0, 0, TAU), 2.6);
  for (const s of [-1, 1]) { curve(c, INK, 4, () => { c.moveTo(s * 7, -9); c.lineTo(s * 8, -16); }); eye(c, s * 8, -19, 6.5, o.mood || 'ok', 0.2); }
  mouth(c, 2, 5, 1.2, 'ok', 0);
  shape(c, '#17806f', () => { c.moveTo(-15, -25); c.quadraticCurveTo(0, -42, 15, -25); c.closePath(); }, 2.4);
  shape(c, '#ffd23e', () => c.roundRect(-19, -27, 38, 5, 2.5), 2);
}
function drawShrimp(c, o) { // Tôm Đầu Bếp
  const t = o.t;
  curve(c, '#d9483a', 2, () => { c.moveTo(16, -8); c.quadraticCurveTo(42, -22, 46, 2 + Math.sin(t) * 4); c.moveTo(16, -6); c.quadraticCurveTo(36, -10, 38, 12 + Math.sin(t + 1) * 4); });
  for (let i = 0; i < 4; i++) curve(c, INK, 2.6, () => { c.moveTo(6 - i * 7, 8); c.lineTo(3 - i * 7 + Math.sin(t * 3 + i) * 3, 18); });
  shape(c, '#ff8a6b', () => { c.moveTo(-26, 12); c.lineTo(-40, 22); c.lineTo(-36, 10); c.lineTo(-44, 4); c.lineTo(-26, 4); c.closePath(); }, 2.2);
  for (let i = 4; i >= 0; i--) shape(c, i % 2 ? '#ff9c7d' : '#ff7a5c', () => c.ellipse(10 - i * 8, i * i * 0.75 - 2, 10, 12 - i, 0.25 * i, 0, TAU), 2.2);
  dot(c, 13, -2, 13, '#ff8a6b', 2.4, 11);
  dot(c, 12, 4, 3.4, 'rgba(255,60,60,.35)');
  eye(c, 18, -5, 6.5, 'ok'); mouth(c, 21, 4, 0.8, 'ok', 0);
  shape(c, '#fff', () => { c.moveTo(4, -12); c.bezierCurveTo(-8, -20, 0, -31, 8, -26); c.bezierCurveTo(12, -34, 24, -30, 21, -23); c.bezierCurveTo(29, -20, 25, -12, 20, -11); c.closePath(); }, 2.2);
}
function drawTurtle(c, o) { // Rùa Gươm
  const t = o.t, w = Math.sin(t) * 0.4;
  for (const [x, r] of [[14, w], [-18, -w]]) { c.save(); c.translate(x, 12); c.rotate(0.7 + r); shape(c, '#7cc26b', () => c.ellipse(-6, 6, 15, 7, 0, 0, TAU), 2.4); c.restore(); }
  c.save(); c.translate(31, 8); c.rotate(-0.12 + (o.hit || 0) * 0.5);
  shape(c, '#f3fbff', () => { c.moveTo(4, -3); c.lineTo(46, -4); c.lineTo(54, 0); c.lineTo(46, 4); c.lineTo(4, 3); c.closePath(); }, 2);
  shape(c, '#ffd23e', () => c.roundRect(0, -8, 5, 16, 2), 2); c.restore();
  shape(c, '#8fd07a', () => { c.moveTo(20, -4); c.bezierCurveTo(24, -26, 52, -24, 50, -6); c.bezierCurveTo(49, 8, 32, 10, 20, 8); c.closePath(); }, 2.6);
  shape(c, grad(c, -30, 14, '#3f8f4f', '#6fbf5e'), () => { c.moveTo(-32, 12); c.bezierCurveTo(-32, -40, 26, -40, 28, 12); c.closePath(); }, 2.8);
  curve(c, '#2a6a3a', 2.4, () => { c.moveTo(-10, -27); c.lineTo(-15, -8); c.lineTo(-24, 0); c.moveTo(-15, -8); c.lineTo(8, -8); c.lineTo(4, -27); c.moveTo(8, -8); c.lineTo(19, 0); });
  shape(c, '#ffe6a8', () => c.roundRect(-35, 9, 65, 9, 4.5), 2.4);
  eye(c, 40, -10, 7, 'ok'); mouth(c, 46, 0, 0.9, 'ok', 0);
  curve(c, '#fff', 3, () => { c.moveTo(43, 5); c.quadraticCurveTo(42, 14, 36, 17); }); // chòm râu bạc của cụ rùa
}
function drawJelly(c, o) { // Sứa Đèn Lồng
  const t = o.t, b = Math.sin(t) * 2;
  c.fillStyle = 'rgba(255,214,110,.22)'; c.beginPath(); c.arc(0, -4, 48 + b * 2, 0, TAU); c.fill();
  for (let i = -2; i < 3; i++) curve(c, i % 2 ? '#ffd23e' : '#ff8a6b', 3.4, () => { c.moveTo(i * 7, 13); c.bezierCurveTo(i * 7 + b * 2, 24, i * 8 - b * 3, 32, i * 8 + b * 2, 44 - Math.abs(i) * 3); });
  shape(c, grad(c, -24, 16, '#ff4a3c', '#ff7a4c', '#ffb35c'), () => c.ellipse(0, -4, 25 + b * 0.5, 20 - b * 0.4, 0, 0, TAU), 2.6);
  curve(c, 'rgba(120,20,10,.35)', 2, () => { for (const x of [16, 7]) { c.moveTo(-x, -21 + x * 0.3); c.quadraticCurveTo(-x * 1.7, -4, -x, 13 - x * 0.2); c.moveTo(x, -21 + x * 0.3); c.quadraticCurveTo(x * 1.7, -4, x, 13 - x * 0.2); } });
  for (const y of [-25, 13]) shape(c, '#ffd23e', () => c.roundRect(-12, y, 24, 6, 2.5), 2.2);
  eye(c, -8, -3, 5.5, 'ok', 0.1); eye(c, 8, -3, 5.5, 'ok', 0.1); mouth(c, 1, 5, 0.9, 'ok', 0);
}
function drawSeahorse(c, o) { // Cá Ngựa May Mắn
  const t = o.t;
  c.save(); c.translate(-9, 0); c.rotate(Math.sin(t * 2) * 0.3); shape(c, '#ffd23e', () => { c.moveTo(2, -8); c.lineTo(-15, -10); c.lineTo(-11, 0); c.lineTo(-15, 9); c.lineTo(2, 8); c.closePath(); }, 2.2); c.restore();
  const p = () => { c.moveTo(5, -22); c.bezierCurveTo(-14, -8, 14, 6, 2, 20); c.bezierCurveTo(-4, 32, -20, 28, -15, 19); c.bezierCurveTo(-12, 14, -6, 18, -9, 22); };
  curve(c, INK, 20, p); curve(c, '#ff86b3', 15, p); curve(c, '#ffd0e2', 5, () => { c.moveTo(8, -8); c.bezierCurveTo(12, 0, 12, 8, 7, 14); });
  shape(c, '#ff86b3', () => { c.moveTo(-6, -28); c.bezierCurveTo(-4, -42, 14, -42, 16, -31); c.lineTo(31, -27); c.lineTo(30, -20); c.lineTo(14, -18); c.bezierCurveTo(4, -14, -8, -18, -6, -28); }, 2.4);
  shape(c, '#ffd23e', () => { c.moveTo(-6, -32); c.lineTo(-13, -40); c.lineTo(-3, -38); c.lineTo(0, -49); c.lineTo(6, -39); c.closePath(); }, 2);
  eye(c, 9, -29, 6, 'ok');
}
const PET_ART = { cua: drawCrab, tom: drawShrimp, rua: drawTurtle, sua: drawJelly, ngua: drawSeahorse };

/* ---------- đồ vật ---------- */
function drawCoin(c, kind, t) {
  const sq = Math.max(0.18, Math.abs(Math.cos(t * 2.2)));
  if (kind === 'bac' || kind === 'vang') { // đồng tiền xưa lỗ vuông
    const [a, b, d] = kind === 'bac' ? ['#ffffff', '#c3d0dc', '#7d8fa0'] : ['#fff0a0', '#ffc21f', '#c07a00'];
    c.save(); c.scale(sq, 1);
    shape(c, grad(c, -14, 14, a, b), () => c.arc(0, 0, 14, 0, TAU), 2.6);
    curve(c, d, 1.8, () => c.arc(0, 0, 10, 0, TAU));
    shape(c, '#27566b', () => c.rect(-3.6, -3.6, 7.2, 7.2), 2, d);
    c.restore();
  } else if (kind === 'chau') {
    dot(c, 0, 0, 12, grad(c, -12, 12, '#ffffff', '#ffd9ec', '#d6b3e8'), 2.4);
    dot(c, -4, -5, 3.4, '#fff');
  } else if (kind === 'ngoc') { // ngọc rồng
    c.fillStyle = 'rgba(120,255,190,.3)'; c.beginPath(); c.arc(0, 0, 21 + Math.sin(t * 5) * 2, 0, TAU); c.fill();
    dot(c, 0, 0, 14, grad(c, -14, 14, '#d6ffe6', '#3fd68c', '#0f9a62'), 2.6);
    curve(c, '#eafff3', 2.6, () => { c.arc(0, 0, 6, t * 2, t * 2 + 4); });
    dot(c, -5, -6, 3, '#fff');
  } else if (kind === 'kc') {
    shape(c, grad(c, -13, 15, '#e6fbff', '#6fd8ff', '#2a9be8'), () => { c.moveTo(-9, -11); c.lineTo(9, -11); c.lineTo(16, -2); c.lineTo(0, 16); c.lineTo(-16, -2); c.closePath(); }, 2.6);
    curve(c, 'rgba(255,255,255,.9)', 1.8, () => { c.moveTo(-14, -2); c.lineTo(14, -2); c.moveTo(-9, -10); c.lineTo(-4, -2); c.lineTo(0, 13); c.lineTo(4, -2); c.lineTo(9, -10); });
  } else { // bao lì xì
    c.save(); c.rotate(Math.sin(t * 2) * 0.15);
    shape(c, '#e8332c', () => c.roundRect(-11, -15, 22, 30, 3), 2.4);
    curve(c, '#ffd23e', 2, () => { c.moveTo(-10, -8); c.quadraticCurveTo(0, 1, 10, -8); }); dot(c, 0, -2, 4.4, '#ffd23e', 1.6);
    c.restore();
  }
}
function drawFood(c, q, t) {
  c.save(); c.rotate(t);
  if (q === 0) dot(c, 0, 0, 5, '#c98a4a', 2);
  else if (q === 1) shape(c, '#7ed957', () => c.roundRect(-6, -4.4, 12, 8.8, 4.4), 2);
  else shape(c, '#ff6fa0', () => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 8, a = i * TAU / 10; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }, 2);
  c.restore();
}
function drawKey(c) {
  c.save(); c.rotate(-0.6);
  shape(c, '#ffd23e', () => { c.roundRect(-2, -3.4, 24, 6.8, 2); c.rect(12, 2, 4, 8); c.rect(18, 2, 4, 6); }, 2.4);
  shape(c, '#ffd23e', () => { c.arc(-9, 0, 10, 0, TAU); }, 2.6); dot(c, -9, 0, 4, '#27566b', 2);
  c.restore();
}
function drawGun(c, lv) { // súng bong bóng
  const col = ['#4fc3e8', '#5fd08a', '#ffb02e', '#ff6a45', '#c46bff'][lv] || '#4fc3e8';
  shape(c, '#6b7a8c', () => c.roundRect(-8, 2, 9, 17, 3), 2.4);
  shape(c, col, () => c.roundRect(-17, -9, 26, 15, 6), 2.6);
  shape(c, '#ffd23e', () => { c.moveTo(8, -6); c.lineTo(18, -11); c.lineTo(18, 8); c.lineTo(8, 3); c.closePath(); }, 2.4);
  dot(c, 25, -9, 4.4, 'rgba(225,250,255,.9)', 1.8); dot(c, 24, 2, 2.8, 'rgba(225,250,255,.9)', 1.6); dot(c, -5, -2, 3, 'rgba(255,255,255,.7)');
}
function drawChest(c, keys, open) {
  if (open > 0) {
    c.globalAlpha = open * 0.8;
    c.fillStyle = grad(c, -120, -20, 'rgba(255,240,150,0)', 'rgba(255,240,150,.9)');
    c.beginPath(); c.moveTo(-30, -26); c.lineTo(-70, -130); c.lineTo(70, -130); c.lineTo(30, -26); c.fill();
    c.globalAlpha = 1;
  }
  shape(c, '#5a2c1a', () => c.roundRect(-38, -32, 76, 32, 4), 3);
  if (open > 0) for (let i = 0; i < 6; i++) dot(c, -26 + i * 10.4, -32 - (i % 2) * 4, 7, i % 2 ? '#ffe37a' : '#ffc21f', 2);
  c.save(); c.translate(-38, -30); c.rotate(-open * 0.9);
  shape(c, grad(c, -26, 0, '#c96a35', '#9c4a24'), () => { c.moveTo(0, 0); c.lineTo(0, -8); c.quadraticCurveTo(2, -26, 20, -26); c.lineTo(56, -26); c.quadraticCurveTo(74, -26, 76, -8); c.lineTo(76, 0); c.closePath(); }, 3);
  c.fillStyle = '#ffc93c'; for (const x of [10, 60]) c.fillRect(x, -25, 6, 25);
  c.restore();
  shape(c, grad(c, -30, 0, '#b85c2e', '#8a3f1f'), () => c.roundRect(-38, -30, 76, 30, 4), 3);
  c.fillStyle = '#ffc93c'; for (const x of [-28, 22]) c.fillRect(x, -28.5, 6, 27);
  for (let i = 0; i < 3; i++) if (i >= keys) { // ổ khoá còn lại
    const x = (i - 1) * 15;
    curve(c, INK, 6, () => c.arc(x, -26, 4.4, Math.PI, 0)); curve(c, '#dfe7ee', 2.6, () => c.arc(x, -26, 4.4, Math.PI, 0));
    shape(c, '#ff5a4a', () => c.roundRect(x - 6.5, -25, 13, 12, 3), 2.2); dot(c, x, -19.5, 2, INK);
  }
}

/* ---------- phông nền ---------- */
// sky: màu nước trên → dưới; far, mid: bóng xa và gần; sand: nền cát
const THEMES = {
  sen: { sky: ['#b9f0d0', '#4cc4a8', '#1d8a86'], far: '#46b39c', mid: '#2f9585', sand: ['#e8d49a', '#b98f55'], weed: ['#2f9e52', '#7cc944'], ray: '#fbffd9' },
  vinh: { sky: ['#b5ecff', '#3fa9e0', '#1a5fae'], far: '#4aa3d6', mid: '#2f80bd', sand: ['#f2dfb2', '#c49c67'], weed: ['#1f8f7a', '#4fc79a'], ray: '#ffffff' },
  sanho: { sky: ['#b8fbf0', '#27c4cf', '#0b7fa6'], far: '#37b4c4', mid: '#1f93ad', sand: ['#fff0c9', '#dcb37c'], weed: ['#e0559a', '#ff9d5c'], ray: '#ffffff' },
  tau: { sky: ['#8fb6e8', '#4b62b5', '#2a2a70'], far: '#4a5bab', mid: '#383f8c', sand: ['#b7a6c9', '#6d5a92'], weed: ['#2c7f8c', '#53b5a4'], ray: '#d4e2ff' },
  cung: { sky: ['#ffe0b0', '#f08a6c', '#8c3a78'], far: '#d9747a', mid: '#b5527a', sand: ['#ffdc9c', '#cf8a5c'], weed: ['#c23a63', '#ffa24a'], ray: '#fff3c4' },
  dem: { sky: ['#6f86d6', '#334a9c', '#1a2358'], far: '#3c52a3', mid: '#2b3a80', sand: ['#a9a0cf', '#5f5692'], weed: ['#2f8f7c', '#66c7a0'], ray: '#dfe8ff' },
};
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

function pagoda(c, x, y, s, col) { // chùa Một Cột in bóng nước
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col;
  c.beginPath(); c.rect(-9, -60, 18, 70); c.moveTo(-34, -60); c.lineTo(-14, -40); c.lineTo(14, -40); c.lineTo(34, -60); c.closePath();
  c.rect(-30, -98, 60, 38); c.fill();
  roof(c, 0, -96, 58, 34); c.restore();
}
function roof(c, x, y, w, h) { // mái đao cong
  c.beginPath(); c.moveTo(x - w, y - h * 0.25); c.quadraticCurveTo(x - w * 0.72, y + h * 0.1, x - w * 0.6, y); c.lineTo(x + w * 0.6, y); c.quadraticCurveTo(x + w * 0.72, y + h * 0.1, x + w, y - h * 0.25);
  c.quadraticCurveTo(x + w * 0.45, y - h * 0.2, x + w * 0.3, y - h); c.lineTo(x - w * 0.3, y - h); c.quadraticCurveTo(x - w * 0.45, y - h * 0.2, x - w, y - h * 0.25); c.fill();
}
function karst(c, x, y, w, h, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 0.9, y - h * 0.5, x - w * 0.72, y - h * 0.62, x - w * 0.5, y - h * 0.66);
  c.bezierCurveTo(x - w * 0.42, y - h * 1.02, x + w * 0.12, y - h * 1.08, x + w * 0.24, y - h * 0.78); c.bezierCurveTo(x + w * 0.6, y - h * 0.8, x + w * 0.74, y - h * 0.4, x + w, y); c.fill();
}
function coral(c, x, y, s, col, kind, ink = INK) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (kind === 0) { // san hô cành
    const p = () => { const br = (x0, y0, a, l, d) => { const x1 = x0 + Math.sin(a) * l, y1 = y0 - Math.cos(a) * l; c.moveTo(x0, y0); c.lineTo(x1, y1); if (d) { br(x1, y1, a - 0.5, l * 0.72, d - 1); br(x1, y1, a + 0.45, l * 0.76, d - 1); } }; br(0, 4, 0, 24, 3); };
    if (ink) curve(c, ink, 13, p); curve(c, col, 8, p); if (ink) curve(c, 'rgba(255,255,255,.35)', 2, p);
  } else if (kind === 1) { // san hô não
    shape(c, col, () => { c.moveTo(-32, 4); c.bezierCurveTo(-34, -38, 34, -38, 32, 4); c.closePath(); }, ink ? 2.8 : 0, ink);
    if (ink) curve(c, 'rgba(255,255,255,.45)', 3, () => { for (let i = 0; i < 3; i++) { const q = -18 + i * 15; c.moveTo(q, -2); c.bezierCurveTo(q - 9, -10, q + 11, -13, q + 1, -21); } });
  } else { // san hô ống
    for (const [dx, h, w] of [[-14, 30, 8], [13, 38, 9], [0, 52, 10]]) { shape(c, col, () => c.roundRect(dx - w, -h, w * 2, h + 6, w * 0.7), ink ? 2.8 : 0, ink); if (ink) dot(c, dx, -h + 5, w * 0.62, mix(col, '#40122a', 0.6), 1.8, 3.6); }
  }
  c.restore();
}
function rock(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shape(c, grad(c, -40, 6, mix(col, '#ffffff', 0.3), col), () => { c.moveTo(-40, 6); c.bezierCurveTo(-46, -20, -24, -40, -6, -36); c.bezierCurveTo(14, -48, 38, -24, 40, 6); c.closePath(); }, 2.8);
  curve(c, 'rgba(255,255,255,.45)', 3, () => { c.moveTo(-26, -16); c.quadraticCurveTo(-20, -28, -8, -28); });
  curve(c, 'rgba(40,20,40,.25)', 2.4, () => { c.moveTo(12, -34); c.lineTo(6, -20); c.lineTo(15, -10); });
  c.restore();
}
function jar(c, x, y, s, a) { // chum gốm
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  shape(c, grad(c, -56, 0, '#d98a52', '#a85a30'), () => { c.moveTo(-14, -52); c.bezierCurveTo(-40, -44, -36, -6, -16, 2); c.lineTo(16, 2); c.bezierCurveTo(36, -6, 40, -44, 14, -52); c.closePath(); }, 2.8);
  shape(c, '#c27443', () => c.roundRect(-19, -60, 38, 10, 5), 2.8);
  curve(c, '#ffe0b0', 2.6, () => { c.moveTo(-28, -28); for (let i = 1; i < 9; i++) c.lineTo(-28 + i * 7, i % 2 ? -34 : -28); });
  c.restore();
}
function lotus(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (const a of [-1.15, 1.15, -0.65, 0.65, 0]) { c.save(); c.rotate(a); shape(c, grad(c, -32, 0, '#ff7fb0', '#ffe3ee'), () => { c.moveTo(0, 2); c.quadraticCurveTo(-13, -16, 0, -33); c.quadraticCurveTo(13, -16, 0, 2); }, 2.2); c.restore(); }
  c.restore();
}

function paintScene(c, w, h, floor, name) {
  const T = THEMES[name], R = rng(name.length * 977 + name.charCodeAt(0));
  c.fillStyle = grad(c, 0, h, ...T.sky); c.fillRect(0, 0, w, h);
  let g = c.createRadialGradient(w * 0.5, -h * 0.05, 10, w * 0.5, 0, Math.max(w, h) * 0.65);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const wide = w > h, u = Math.min(1.5, Math.max(0.85, floor / 560));
  // lớp xa và lớp giữa
  const hill = (col, base, amp, ph) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + ph)) - amp * 0.3 * Math.sin(x * 0.027 + ph * 2)); c.lineTo(w + 20, h); c.fill(); };
  if (name === 'vinh') {
    for (let i = 0; i < 5; i++) karst(c, w * (0.05 + i * 0.24), floor + 20, 85 + R() * 50, floor * (0.45 + R() * 0.3), T.far);
    hill(T.mid, floor + 6, 40, 1);
    for (let i = 0; i < 3; i++) karst(c, w * (0.12 + i * 0.42), floor + 20, 70 + R() * 30, floor * (0.28 + R() * 0.16), T.mid);
  } else if (name === 'tau') {
    hill(T.far, floor - 30, 70, 2);
    c.save(); c.translate(w * 0.5, floor - 6); c.rotate(-0.13); c.scale(u * (wide ? 1.3 : 0.95), u * (wide ? 1.3 : 0.95)); c.fillStyle = T.mid;
    c.beginPath(); c.moveTo(-190, -96); c.quadraticCurveTo(-150, 10, -110, 30); c.lineTo(140, 30); c.quadraticCurveTo(180, -20, 200, -112); c.quadraticCurveTo(150, -72, 0, -72); c.quadraticCurveTo(-140, -70, -190, -96); c.fill();
    for (const [x, t] of [[-70, 250], [60, 300]]) { c.fillRect(x - 5, -t, 10, t - 60); c.beginPath(); c.moveTo(x + 8, -t + 12); c.quadraticCurveTo(x + 96, -t * 0.62, x + 8, -98); c.fill(); }
    c.fillStyle = 'rgba(255,220,130,.5)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-100 + i * 42, -34, 9, 0, TAU); c.fill(); }
    c.restore(); hill(T.mid, floor + 14, 26, 4);
  } else if (name === 'cung') {
    c.fillStyle = T.far; const cx = w / 2, k = u * (wide ? 1.35 : 1);
    for (const [dx, s] of [[-210, 0.7], [210, 0.7], [0, 1.1]]) {
      const q = k * s, x = cx + dx * k; c.fillStyle = s > 1 ? T.mid : T.far;
      for (let i = 0; i < 3; i++) { const y = floor + 20 - (130 + i * 78) * q; roof(c, x, y, (118 - i * 26) * q, 44 * q); c.fillRect(x - (66 - i * 16) * q, y, (132 - i * 32) * q, i ? 60 * q : 150 * q); }
      c.fillStyle = 'rgba(255,226,140,.6)'; for (let i = 0; i < 3; i++) for (let j = -1; j < 2; j++) c.fillRect(x + (j * (36 - i * 9) - 8) * q, floor + 20 - (118 + i * 78) * q, 16 * q, 28 * q);
    }
    hill(T.mid, floor + 14, 24, 1);
  } else if (name === 'sanho') {
    hill(T.far, floor - 40, 90, 0.5);
    for (let i = 0; i < 7; i++) coral(c, w * (i / 6), floor - 60 - R() * 40, 1.6 + R() * 1.1, T.far, i % 3, null);
    hill(T.mid, floor - 4, 46, 3);
    for (let i = 0; i < 6; i++) coral(c, w * ((i + 0.4) / 6), floor - 14 - R() * 20, 1.2 + R() * 0.7, T.mid, (i + 1) % 3, null);
  } else {
    hill(T.far, floor - 40, 60, 2);
    pagoda(c, w * (wide ? 0.72 : 0.68), floor - 40, u * 2, T.far);
    for (let i = 0; i < 9; i++) { const x = w * (i + R()) / 9, tp = floor * (0.12 + R() * 0.2); curve(c, T.far, 6, () => { c.moveTo(x, floor); c.bezierCurveTo(x + 26, floor * 0.7, x - 26, floor * 0.45, x + 8, tp); }); c.fillStyle = T.far; c.beginPath(); c.ellipse(x + 8, tp, 46, 11, 0, 0, TAU); c.fill(); }
    hill(T.mid, floor + 8, 34, 5);
  }
  // nền cát
  const sandY = (x) => floor - 14 + Math.sin(x * 0.013 + 1) * 7;
  shape(c, grad(c, floor - 20, h, ...T.sand), () => { c.moveTo(-10, h + 10); for (let x = -10; x <= w + 20; x += 15) c.lineTo(x, sandY(x)); c.lineTo(w + 20, h + 10); c.closePath(); }, 3, mix(T.sand[1], '#40203a', 0.4));
  curve(c, 'rgba(255,255,255,.4)', 4, () => { for (let x = 0; x <= w; x += 15) c[x ? 'lineTo' : 'moveTo'](x, sandY(x) + 5); });
  for (let i = 0; i < w / 26; i++) { const x = R() * w, y = floor + 8 + R() * (h - floor); c.globalAlpha = 0.6; dot(c, x, y, 2 + R() * 3.4, mix(T.sand[1], R() > 0.5 ? '#ffffff' : '#50304a', 0.35), 0, 2); c.globalAlpha = 1; }
  // đồ trang trí có viền
  const y = (x) => sandY(x) + 5;
  const L = w * 0.1, M = w * 0.36;
  if (name === 'sen' || name === 'dem') { rock(c, L, y(L), 1.1, '#8fa39a'); rock(c, L + 46, y(L) + 4, 0.55, '#a5b5a0'); jar(c, M, y(M), 0.95, -0.12);
    for (const [x, s] of [[0.06, 1], [0.3, 0.75], [0.93, 1.1]]) { const X = w * x; dot(c, X, 4, 66 * s, grad(c, 0, 20, '#66b84a', '#3f8f3a'), 2.8, 15 * s); lotus(c, X + 30 * s, 6, 0.95 * s); }
  } else if (name === 'vinh') { rock(c, L, y(L), 1.5, '#7f93b8'); rock(c, L + 62, y(L) + 4, 0.8, '#93a8c4'); jar(c, M, y(M), 0.7, 0.9); coral(c, M + 54, y(M), 0.8, '#ff8a6b', 0); }
  else if (name === 'sanho') { coral(c, L, y(L), 1.35, '#ff6f91', 0); coral(c, L + 58, y(L) + 4, 0.95, '#ffb52e', 1); coral(c, M + 8, y(M), 0.95, '#a56bf0', 2); coral(c, w * 0.62, y(w * 0.62), 0.7, '#ff8a4c', 0); }
  else if (name === 'tau') { rock(c, L, y(L), 1.2, '#6f6aa8'); jar(c, L + 62, y(L), 0.85, 0.2); jar(c, L + 104, y(L) + 4, 0.65, 1.25); coral(c, w * 0.55, y(w * 0.55), 0.8, '#4fb8c4', 2); }
  else { coral(c, L, y(L), 1.2, '#ff5f6d', 0); jar(c, M - 14, y(M), 0.95, 0); coral(c, L + 54, y(L) + 4, 0.8, '#ffc23e', 1); }
  g = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.5, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(20,10,60,0)'); g.addColorStop(1, 'rgba(20,10,60,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function paintWeeds(c, w, floor, T, t, front) { // rong đung đưa
  const n = Math.max(4, Math.round(w / 130));
  for (let i = 0; i < n; i++) {
    if ((i % 2 === 0) === front) continue;
    const x = ((i * 0.618 + 0.21) % 1) * (w - 170) + 20, H = 60 + ((i * 47) % 60), col = T.weed[i % 2];
    for (let j = -1; j < 2; j++) {
      const bx = x + j * 9, k = H * (1 - Math.abs(j) * 0.28), s = Math.sin(t * 0.9 + i + j * 0.4) * 13, y = floor + 2 + (front ? 14 : 0);
      const p = () => { c.moveTo(bx, y); c.bezierCurveTo(bx - 10, y - k * 0.35, bx + 12 + s * 0.4, y - k * 0.7, bx + s + j * 8, y - k); };
      curve(c, mix(col, '#10303a', 0.65), 11, p); curve(c, col, 6.5, p);
    }
  }
}
