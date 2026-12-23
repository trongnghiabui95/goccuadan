// Phông nền của Bể Cá Vui Vãi và các lớp ánh sáng: lớp xa mờ, lớp gần nét, ánh nước, tia nắng, rong.
'use strict';
// sky: màu nước trên → dưới; far, mid: bóng xa và gần; sand: nền cát
const THEMES = {
  sen: { sky: ['#b9f0d0', '#4cc4a8', '#1d8a86'], far: '#46b39c', mid: '#2f9585', sand: ['#e8d49a', '#b98f55'], weed: ['#2f9e52', '#7cc944'], ray: '#fbffd9' },
  vinh: { sky: ['#b5ecff', '#3fa9e0', '#1a5fae'], far: '#4aa3d6', mid: '#2f80bd', sand: ['#f2dfb2', '#c49c67'], weed: ['#1f8f7a', '#4fc79a'], ray: '#ffffff' },
  sanho: { sky: ['#b8fbf0', '#27c4cf', '#0b7fa6'], far: '#37b4c4', mid: '#1f93ad', sand: ['#fff0c9', '#dcb37c'], weed: ['#e0559a', '#ff9d5c'], ray: '#ffffff' },
  tau: { sky: ['#8fb6e8', '#4b62b5', '#2a2a70'], far: '#4a5bab', mid: '#383f8c', sand: ['#b7a6c9', '#6d5a92'], weed: ['#2c7f8c', '#53b5a4'], ray: '#d4e2ff' },
  cung: { sky: ['#ffe0b0', '#f08a6c', '#8c3a78'], far: '#d9747a', mid: '#b5527a', sand: ['#ffdc9c', '#cf8a5c'], weed: ['#c23a63', '#ffa24a'], ray: '#fff3c4' },
  dem: { sky: ['#6f86d6', '#334a9c', '#1a2358'], far: '#3c52a3', mid: '#2b3a80', sand: ['#a9a0cf', '#5f5692'], weed: ['#2f8f7c', '#66c7a0'], ray: '#dfe8ff' },
  phale: { sky: ['#e3c8ff', '#8a5fe0', '#2c1f78'], far: '#7a54cc', mid: '#5a3cac', sand: ['#c9b3f0', '#7a5cb8'], weed: ['#3fb8d0', '#8ff0e0'], ray: '#f3e2ff' },
  bang: { sky: ['#f4fdff', '#8fdcf5', '#3a8cc9'], far: '#a5e2f5', mid: '#74c3e6', sand: ['#ffffff', '#b5d9ee'], weed: ['#3f9fb8', '#7fd6c4'], ray: '#ffffff' },
  lua: { sky: ['#ffb066', '#b83a3c', '#3a1238'], far: '#8f2c40', mid: '#651f3a', sand: ['#8a5560', '#4a2838'], weed: ['#d9462f', '#ff9a3c'], ray: '#ffd9a0' },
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

function crystal(c, x, y, s, a, col, ink) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  shape(c, col, () => { c.moveTo(-15, 4); c.lineTo(-17, -54); c.lineTo(0, -80); c.lineTo(15, -58); c.lineTo(14, 4); c.closePath(); }, ink ? 2.6 : 0, ink);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-15, 4); c.lineTo(-17, -54); c.lineTo(0, -80); c.lineTo(-3, -48); c.lineTo(-2, 4); c.fill(); c.restore();
}

// Lớp xa vẽ ở độ phân giải thấp rồi phóng lên, thành độ mờ của nước sâu mà máy nào cũng chạy được
function paintFar(c, w, h, floor, name) {
  const T = THEMES[name], R = rng(name.length * 977 + name.charCodeAt(0));
  c.fillStyle = grad(c, 0, h, ...T.sky); c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w * 0.5, -h * 0.05, 10, w * 0.5, 0, Math.max(w, h) * 0.65);
  g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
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
  } else if (name === 'phale') {
    hill(T.far, floor - 30, 80, 1);
    for (let i = 0; i < 9; i++) { const x = w * (i + 0.3 + R() * 0.4) / 9; crystal(c, x, floor + 10, 1.6 + R() * 1.6, (R() - 0.5) * 0.5, T.far); c.save(); c.translate(x + 40, -10); c.scale(1, -1); crystal(c, 0, 0, 0.9 + R() * 1.2, (R() - 0.5) * 0.3, T.far); c.restore(); }
    hill(T.mid, floor, 40, 3); for (let i = 0; i < 6; i++) crystal(c, w * (i + R()) / 6, floor + 10, 1 + R() * 0.9, (R() - 0.5) * 0.7, T.mid);
  } else if (name === 'bang') {
    c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 4; i++) { const x = w * (0.08 + i * 0.3), q = 70 + R() * 60, z = floor * (0.16 + R() * 0.24); c.beginPath(); c.moveTo(x - q, -5); c.lineTo(x - q * 0.55, z * 0.6); c.lineTo(x - q * 0.1, z * 0.75); c.lineTo(x + q * 0.1, z); c.lineTo(x + q * 0.5, z * 0.5); c.lineTo(x + q, -5); c.fill(); }
    for (let i = 0; i < 5; i++) karst(c, w * (0.02 + i * 0.25), floor + 20, 90 + R() * 40, floor * (0.3 + R() * 0.2), T.far);
    hill(T.mid, floor + 4, 44, 2);
  } else if (name === 'lua') {
    hill(T.far, floor - 20, 70, 1); const x = w * 0.6, q = u * (wide ? 1.4 : 1);
    c.fillStyle = T.mid; c.beginPath(); c.moveTo(x - 250 * q, floor + 20); c.quadraticCurveTo(x - 90 * q, floor - 90 * q, x - 50 * q, floor - 270 * q); c.lineTo(x + 50 * q, floor - 270 * q); c.quadraticCurveTo(x + 90 * q, floor - 90 * q, x + 250 * q, floor + 20); c.fill();
    c.fillStyle = '#ffb83c'; c.beginPath(); c.ellipse(x, floor - 270 * q, 52 * q, 12 * q, 0, 0, TAU); c.fill();
    for (const [dx, e] of [[-22, -70], [4, 20], [28, 96]]) { curve(c, '#ff6a2c', 15 * q, () => { c.moveTo(x + dx * q, floor - 266 * q); c.bezierCurveTo(x + dx * 1.4 * q, floor - 190 * q, x + e * q, floor - 130 * q, x + e * 1.4 * q, floor - 30 * q); }); curve(c, '#ffd23e', 6 * q, () => { c.moveTo(x + dx * q, floor - 266 * q); c.bezierCurveTo(x + dx * 1.4 * q, floor - 190 * q, x + e * q, floor - 130 * q, x + e * 1.4 * q, floor - 30 * q); }); }
    const g2 = c.createRadialGradient(x, floor - 290 * q, 5, x, floor - 290 * q, 230 * q); g2.addColorStop(0, 'rgba(255,190,80,.8)'); g2.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g2; c.fillRect(0, 0, w, h); hill(T.mid, floor + 12, 26, 4);
  } else {
    hill(T.far, floor - 40, 60, 2);
    pagoda(c, w * (wide ? 0.72 : 0.68), floor - 40, u * 2, T.far);
    for (let i = 0; i < 9; i++) { const x = w * (i + R()) / 9, tp = floor * (0.12 + R() * 0.2); curve(c, T.far, 6, () => { c.moveTo(x, floor); c.bezierCurveTo(x + 26, floor * 0.7, x - 26, floor * 0.45, x + 8, tp); }); c.fillStyle = T.far; c.beginPath(); c.ellipse(x + 8, tp, 46, 11, 0, 0, TAU); c.fill(); }
    hill(T.mid, floor + 8, 34, 5);
  }
  // màn sương sát đáy đẩy lớp xa ra sau
  c.globalAlpha = 0.45; c.fillStyle = grad(c, floor * 0.55, floor + 10, mix(T.sky[1], '#ffffff', 0.2) + '00', mix(T.sky[1], '#ffffff', 0.2)); c.fillRect(0, floor * 0.55, w, floor); c.globalAlpha = 1;
}
function paintNear(c, w, h, floor, name) {
  const T = THEMES[name], R = rng(name.length * 577 + name.charCodeAt(1)); let g;
  // nền cát
  const sandY = (x) => floor - 14 + Math.sin(x * 0.013 + 1) * 7;
  shape(c, grad(c, floor - 20, h, ...T.sand), () => { c.moveTo(-10, h + 10); for (let x = -10; x <= w + 20; x += 15) c.lineTo(x, sandY(x)); c.lineTo(w + 20, h + 10); c.closePath(); }, 3, mix(T.sand[1], '#40203a', 0.4));
  curve(c, 'rgba(255,255,255,.4)', 4, () => { for (let x = 0; x <= w; x += 15) c[x ? 'lineTo' : 'moveTo'](x, sandY(x) + 5); });
  for (let i = 0; i < w / 26; i++) { const x = R() * w, y = floor + 8 + R() * (h - floor); c.globalAlpha = 0.6; dot(c, x, y, 2 + R() * 3.4, mix(T.sand[1], R() > 0.5 ? '#ffffff' : '#50304a', 0.35), 0, 2); c.globalAlpha = 1; }
  // đồ trang trí có viền
  c.save(); c.beginPath(); c.rect(0, floor - 4, w, h); c.clip();
  curve(c, 'rgba(255,255,255,.22)', 3, () => { for (let r = 1; r < 6; r++) for (let x = (r * 53) % 90 - 60; x < w; x += 130 + r * 12) { const z = floor + r * r * 3.4 + 4; c.moveTo(x, z); c.quadraticCurveTo(x + 32, z - 6, x + 70, z + 1); } }); c.restore();
  const y = (x) => sandY(x) + 5;
  const L = w * 0.1, M = w * 0.36;
  if (name === 'sen' || name === 'dem') { rock(c, L, y(L), 1.1, '#8fa39a'); rock(c, L + 46, y(L) + 4, 0.55, '#a5b5a0'); jar(c, M, y(M), 0.95, -0.12);
    for (const [x, s] of [[0.06, 1], [0.3, 0.75], [0.93, 1.1]]) { const X = w * x; dot(c, X, 4, 66 * s, grad(c, 0, 20, '#66b84a', '#3f8f3a'), 2.8, 15 * s); lotus(c, X + 30 * s, 6, 0.95 * s); }
  } else if (name === 'vinh') { rock(c, L, y(L), 1.5, '#7f93b8'); rock(c, L + 62, y(L) + 4, 0.8, '#93a8c4'); jar(c, M, y(M), 0.7, 0.9); coral(c, M + 54, y(M), 0.8, '#ff8a6b', 0); }
  else if (name === 'sanho') { coral(c, L, y(L), 1.35, '#ff6f91', 0); coral(c, L + 58, y(L) + 4, 0.95, '#ffb52e', 1); coral(c, M + 8, y(M), 0.95, '#a56bf0', 2); coral(c, w * 0.62, y(w * 0.62), 0.7, '#ff8a4c', 0); }
  else if (name === 'tau') { rock(c, L, y(L), 1.2, '#6f6aa8'); jar(c, L + 62, y(L), 0.85, 0.2); jar(c, L + 104, y(L) + 4, 0.65, 1.25); coral(c, w * 0.55, y(w * 0.55), 0.8, '#4fb8c4', 2); }
  else if (name === 'phale') { crystal(c, L, y(L), 1.1, -0.25, '#ff8ae0', INK); crystal(c, L + 26, y(L) + 2, 0.75, 0.3, '#7fe6ff', INK); crystal(c, M, y(M), 0.8, 0.12, '#b48aff', INK); crystal(c, w * 0.64, y(w * 0.64), 0.6, -0.2, '#7fe6ff', INK); }
  else if (name === 'bang') { rock(c, L, y(L), 1.25, '#9fd4ee'); crystal(c, L + 56, y(L) + 3, 0.7, 0.15, '#d9f6ff', INK); rock(c, M, y(M), 0.7, '#b9e2f4'); coral(c, M + 48, y(M), 0.7, '#5fb8d8', 0); }
  else if (name === 'lua') { rock(c, L, y(L), 1.35, '#6b4452'); rock(c, L + 60, y(L) + 4, 0.7, '#80505c'); coral(c, M, y(M), 0.95, '#ff6a2c', 2); coral(c, M + 52, y(M), 0.75, '#ffb52e', 0); }
  else { coral(c, L, y(L), 1.2, '#ff5f6d', 0); jar(c, M - 14, y(M), 0.95, 0); coral(c, L + 54, y(L) + 4, 0.8, '#ffc23e', 1); }
  g = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.5, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(20,10,60,0)'); g.addColorStop(1, 'rgba(20,10,60,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function paintScene(c, w, h, floor, name) {
  const lo = document.createElement('canvas'), q = 0.3; lo.width = Math.ceil(w * q); lo.height = Math.ceil(h * q);
  const l = lo.getContext('2d'); l.scale(q, q); paintFar(l, w, h, floor, name);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(lo, 0, 0, w, h);
  paintNear(c, w, h, floor, name);
}
// cụm cỏ tối, mờ ở hai mép trước ống kính
function paintFront(w, h, floor, name) {
  const cv = document.createElement('canvas'), q = 0.35; cv.width = Math.ceil(w * q); cv.height = Math.ceil(h * q);
  const c = cv.getContext('2d'), col = mix(THEMES[name].sky[2], '#0a0a28', 0.55); c.scale(q, q);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s < 0 ? i * 9 - 16 : w + 16 - i * 9, H = 190 - i * 24 + (i % 2) * 30; curve(c, col, 15, () => { c.moveTo(x, floor + 60); c.bezierCurveTo(x + s * 14, floor - H * 0.3, x - s * 26, floor - H * 0.6, x - s * (4 + i * 5), floor - H); }); }
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = grad(c, floor - 70, floor + 6, 'rgba(0,0,0,0)', '#000'); c.fillRect(0, floor - 70, w, h);
  return cv;
}

/* ánh nước: lưới sáng sinh từ sơ đồ Voronoi, lát kín được */
let causticTile = null;
function caustics() {
  if (causticTile) return causticTile;
  const n = 128, R = rng(4242), P = Array.from({ length: 13 }, () => [R() * n, R() * n]);
  causticTile = document.createElement('canvas'); causticTile.width = causticTile.height = n;
  const c = causticTile.getContext('2d'), im = c.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9;
    for (const [px, py] of P) { let dx = Math.abs(x - px), dy = Math.abs(y - py); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = (y * n + x) * 4, v = Math.max(0, 1 - (b - a) / 7); im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = v * v * 255;
  }
  c.putImageData(im, 0, 0); return causticTile;
}
let beamTile = null;
function beam() {
  if (beamTile) return beamTile;
  beamTile = document.createElement('canvas'); beamTile.width = 64; beamTile.height = 128;
  const c = beamTile.getContext('2d'); let g = c.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.8)'); g.addColorStop(0.6, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 128);
  c.globalCompositeOperation = 'destination-in'; g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 128); return beamTile;
}
const glowTiles = new Map();
function glow(c, x, y, r, col, a = 1) { // quầng sáng cộng màu; col dạng 'r,g,b'
  let g = glowTiles.get(col);
  if (!g) { g = document.createElement('canvas'); g.width = g.height = 64; const k = g.getContext('2d'), q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${col},.75)`); q.addColorStop(0.4, `rgba(${col},.28)`); q.addColorStop(1, `rgba(${col},0)`); k.fillStyle = q; k.fillRect(0, 0, 64, 64); glowTiles.set(col, g); }
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a; c.drawImage(g, x - r, y - r, r * 2, r * 2); c.restore();
}
function paintLightBack(c, w, h, floor, T, t) { // đàn cá xa, tia nắng, mặt nước
  c.fillStyle = T.far; c.globalAlpha = 0.8;
  for (let s = 0; s < 2; s++) { const dir = s ? -1 : 1, bx = ((t * (14 + s * 7) + s * 400) % (w + 300)) - 150, by = floor * (0.3 + s * 0.24) + Math.sin(t * 0.3 + s) * 24;
    for (let i = 0; i < 8; i++) { const x = (s ? w - bx : bx) - dir * ((i * 37) % 90), y = by + ((i * 53) % 70) - 35 + Math.sin(t * 1.5 + i) * 4, k = 7 + (i % 3) * 2; c.beginPath(); c.ellipse(x, y, k, k * 0.42, 0, 0, TAU); c.moveTo(x - dir * k * 0.7, y); c.lineTo(x - dir * k * 1.7, y - k * 0.5); c.lineTo(x - dir * k * 1.7, y + k * 0.5); c.fill(); } }
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { c.save(); c.translate(w * (0.04 + i * 0.24) + Math.sin(t * 0.22 + i * 2) * 36, -20); c.rotate(0.24 + Math.sin(t * 0.13 + i) * 0.05); c.globalAlpha = 0.2 + 0.1 * Math.sin(t * 0.5 + i * 1.7); c.drawImage(beam(), 0, 0, 60 + (i % 3) * 38, floor * 1.05); c.restore(); }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -5); for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, 5 + Math.sin(x * 0.03 + t * 1.3) * 3 + Math.sin(x * 0.071 - t) * 2); c.lineTo(w + 20, -5); c.fill(); c.globalAlpha = 1;
}
function paintCaustics(c, w, h, floor, t) {
  const p = c.createPattern(caustics(), 'repeat');
  c.save(); c.beginPath(); c.rect(0, floor - 8, w, h - floor + 10); c.clip(); c.globalCompositeOperation = 'lighter'; c.fillStyle = p;
  for (const [vx, s, a] of [[9, 1.25, 0.2], [-7, 1.6, 0.16]]) { c.save(); c.globalAlpha = a; c.translate(t * vx, floor + Math.sin(t * 0.4) * 5); c.scale(s, s * 0.42); c.fillRect(-t * vx / s - 10, -60, w / s + 20, h); c.restore(); }
  c.restore();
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
