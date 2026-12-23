// Mô hình 3D của Bể Cá Vui Vãi, nặn hoàn toàn bằng code. Mỗi con là một khối lưới gộp, tô màu theo đỉnh.
// Hệ trục: mặt quay về +x, đầu hướng +y, máy quay ở +z.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const PI = Math.PI, TAU = PI * 2, V3 = T.Vector3;
const cc = new Map();
const col = (h) => { let c = cc.get(h); if (!c) cc.set(h, c = new T.Color(h)); return c; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const tmp = new T.Color();
// màu chuyển theo chiều cao, từ y0 lên y1
const ramp = (y0, y1, ...cs) => (x, y) => { const t = clamp((y - y0) / (y1 - y0), 0, 1) * (cs.length - 1), i = Math.min(cs.length - 2, Math.floor(t)); return tmp.copy(col(cs[i])).lerp(col(cs[i + 1]), t - i); };

/* ---------- gộp khối ---------- */
// o: at vị trí, rot xoay, s tỉ lệ, bend(x,y,z) → [x,y,z,pha] biên độ lắc, glow độ tự sáng, uv giữ toạ độ vảy
function part(geo, color, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  const m = new T.Matrix4().compose(new V3(...(o.at || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.rot || [0, 0, 0]))), typeof o.s === 'number' ? new V3(o.s, o.s, o.s) : new V3(...(o.s || [1, 1, 1])));
  g.applyMatrix4(m);
  if (m.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const q = (i + 1) * a.itemSize + k, r = q + a.itemSize, t = a.array[q]; a.array[q] = a.array[r]; a.array[r] = t; } // soi gương thì đảo chiều mặt
  const own = color === null && g.attributes.color, P = g.attributes.position, N = g.attributes.normal, n = P.count, C = new Float32Array(n * 3), B = new Float32Array(n * 4), L = new Float32Array(n).fill(o.glow || 0);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = own ? tmp.setRGB(own.getX(i), own.getY(i), own.getZ(i)) : typeof color === 'function' ? color(x, y, z, N.getY(i)) : col(color);
    C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
    if (o.bend) B.set(o.bend(x, y, z), i * 4);
  }
  const uv = new Float32Array(n * 2).fill(0.985);
  if (o.uv && g.attributes.uv) for (let i = 0; i < n; i++) { uv[i * 2] = g.attributes.uv.getX(i) * 0.9; uv[i * 2 + 1] = g.attributes.uv.getY(i); }
  return { p: P.array, n: N.array, c: C, b: B, l: L, u: uv };
}
export function build(parts) {
  const all = (k) => { const L = parts.flat(Infinity), a = new Float32Array(L.reduce((s, q) => s + q[k].length, 0)); let o = 0; for (const q of L) { a.set(q[k], o); o += q[k].length; } return a; };
  const g = new T.BufferGeometry();
  for (const [k, name, n] of [['p', 'position', 3], ['n', 'normal', 3], ['c', 'color', 3], ['b', 'aBend', 4], ['l', 'aGlow', 1], ['u', 'uv', 2]]) g.setAttribute(name, new T.BufferAttribute(all(k), n));
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.3; return g;
}

/* ---------- khối cơ bản ---------- */
const ball = (r, d = 20) => new T.SphereGeometry(r, d, Math.round(d * 0.7));
const cone = (r, h, d = 10) => new T.ConeGeometry(r, h, d);
const cyl = (a, b, h, d = 18) => new T.CylinderGeometry(a, b, h, d);
const box = (w, h, d, r = 1.5) => { // hộp bo cạnh
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -(d / 2 - r)); return g;
};
function interp(pts) { // nội suy mượt qua các điểm [x, giá trị]
  return (x) => {
    let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = clamp((x - x0) / h, 0, 1);
    const sl = (a, b) => (b[1] - a[1]) / (b[0] - a[0]), m0 = i ? (sl(pts[i - 1], pts[i]) + sl(pts[i], pts[i + 1])) / 2 : sl(pts[i], pts[i + 1]), m1 = i < pts.length - 2 ? (sl(pts[i], pts[i + 1]) + sl(pts[i + 1], pts[i + 2])) / 2 : sl(pts[i], pts[i + 1]);
    const a = t * t; return (2 * a * t - 3 * a + 1) * y0 + (a * t - 2 * a + t) * h * m0 + (3 * a - 2 * a * t) * y1 + (a * t - a) * h * m1;
  };
}
// thân con vật: chồng các vòng elip dọc trục x
function loft(top, bot, wid, nx = 40, nt = 28) {
  const x0 = top[0][0], x1 = top[top.length - 1][0], f = [interp(top), interp(bot), interp(wid)], pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const x = lerp(x0, x1, (1 - Math.cos(PI * i / nx)) / 2), a = Math.max(0.05, f[0](x)), b = Math.max(0.05, f[1](x)), w = Math.max(0.05, f[2](x));
    for (let j = 0; j <= nt; j++) { const q = j / nt * TAU + PI / 2, s = Math.sin(q); pos.push(x, s > 0 ? s * a : s * b, Math.cos(q) * w); uv.push(i / nx, j / nt); }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + nt + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, v = new V3(), k = new V3();
  for (let i = 0; i <= nx; i++) { const a = i * (nt + 1), b = a + nt; v.fromBufferAttribute(N, a).add(k.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
// vây: hình vẽ theo toạ độ canvas (y xuống), dập nổi bo mép
function fin(draw, d = 1.2, r = 1.3) {
  const s = new T.Shape(); draw(s); const pts = s.getPoints(9).map((p) => new T.Vector2(p.x, -p.y));
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.01) pts.pop();
  const g = new T.ExtrudeGeometry(new T.Shape(pts), { depth: d, bevelSize: r * 0.6, bevelThickness: r, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return g;
}
// ống thuôn dọc theo đường cong; r(t) là bán kính
function tube(pts, r, n = 20, d = 10) {
  const cv = new T.CatmullRomCurve3(pts.map((p) => new V3(...p))); cv.arcLengthDivisions = Math.max(12, pts.length * 5); const g = new T.TubeGeometry(cv, n, 1, d), P = g.attributes.position, c = new V3(), v = new V3();
  const f = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, c); const k = i === 0 || i === n ? 0.02 : f(i / n); for (let j = 0; j <= d; j++) { const q = i * (d + 1) + j; v.fromBufferAttribute(P, q).sub(c).multiplyScalar(k).add(c); P.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
// vây có nan: căng từ gốc [a, b] tới mép (đường cong qua các điểm edge), nan nổi, mép lượn, rãnh sậm
function ray(a, b, edge, ribs, [c0, c1, c2], o = {}) {
  const cv = new T.CatmullRomCurve3(edge.map(([x, y]) => new V3(x, y, 0))), nt = ribs * 6, nr = 7, pos = [], cl = [], idx = [], p = new V3(), c = new T.Color(), th = o.th || 1.5;
  for (const sd of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= nt; i++) {
      const t = i / nt, w = 0.5 + 0.5 * Math.cos(TAU * ribs * t); cv.getPoint(t, p);
      for (let j = 0; j <= nr; j++) {
        const r = j / nr, k = r * (1 - (1 - w) * 0.1 * r), x0 = lerp(a[0], b[0], t), y0 = lerp(a[1], b[1], t), side = Math.sin(PI * clamp(t * 1.02, 0, 1)) ** 0.35;
        pos.push(lerp(x0, p.x, k), lerp(y0, p.y, k), sd * side * (th * (1 - r * 0.8) + w * 1.5 * Math.sin(PI * Math.min(1, r * 0.8 + 0.2))) * (j === nr ? 0.15 : 1));
        c.copy(col(c0)).lerp(col(c1), smooth(0, 0.9, r)).lerp(col(c2), (1 - w) ** 2 * 0.6 * smooth(0.05, 0.4, r)); cl.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nr; j++) { const q = base + i * (nr + 1) + j, e = q + nr + 1; if (sd > 0) idx.push(q, q + 1, e, e, q + 1, e + 1); else idx.push(q, e, q + 1, e, e + 1, q + 1); }
  }
  // chiều cuốn của mặt phụ thuộc hướng căng vây, nên tự kiểm và lật lại nếu cần
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
  let sum = 0; const N = g.attributes.normal; for (let i = 0; i < N.count / 2; i++) sum += N.getZ(i); if (sum < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return part(g, null, o);
}
const RED = ['#b80f38', '#ff4457', '#7d0830']; // vây đỏ thắm: gốc, mép, rãnh
const tail = (x, h, len, C, sw, ribs = 7) => ray([x + 3, h * 0.2], [x + 3, -h * 0.2], [[x - len * 0.35, h * 0.62], [x - len * 0.92, h * 1.02], [x - len, h * 0.86], [x - len * 0.66, 0], [x - len, -h * 0.86], [x - len * 0.92, -h * 1.02], [x - len * 0.35, -h * 0.62]], ribs, C, { bend: sw });
const back = (x0, y0, x1, y1, h, C, sw, ribs = 6) => { const l = x0 - x1; return ray([x0, y0], [x1, y1], [[x0 - l * 0.02, y0 + h * 0.3], [x0 - l * 0.22, y0 + h * 0.95], [x0 - l * 0.6, y0 + h * 0.98], [x1 - l * 0.24, y1 + h * 0.72], [x1 - l * 0.2, y1 + h * 0.2]], ribs, C, { bend: sw }); };
const swim = (L, len, amp) => (x) => { const u = clamp((L - x) / len, 0, 1.3); return [0, 0, amp * u * u, x * 0.05]; };

/* ---------- mắt ---------- */
// spec: [x, y, z, r, hướng?]; hai bên = true thì soi gương qua z
function eyeParts(spec, mood, iris = '#35b04a') {
  const out = [];
  for (const [x, y, z, r, dir, one] of spec) for (const m of one ? [1] : [1, -1]) {
    const d = new V3(...(dir || [0.42, 0.08, 0.9])).normalize(); d.z *= m; const p = new V3(x, y, z * m), q = new T.Quaternion().setFromUnitVectors(new V3(0, 0, 1), d), e = new T.Euler().setFromQuaternion(q), rot = [e.x, e.y, e.z];
    const at = (dx, dy, dz) => new V3(dx, dy, dz).applyQuaternion(q).add(p).toArray();
    if (mood === 'happy') { out.push(part(new T.TorusGeometry(r * 0.72, r * 0.2, 8, 16, PI), '#35151a', { at: at(0, -r * 0.25, r * 0.5), rot })); continue; }
    const sad = mood === 'sad' || mood === 'hungry', pr = mood === 'scared' ? 0.24 : 0.42, ir = mood === 'scared' ? 0.42 : 0.7, dy = sad ? -r * 0.12 : 0, fx = one ? 0 : r * 0.1;
    out.push(part(ball(r * 1.08, 20), '#4a1c22', { at: at(0, 0, -r * 0.16), rot, s: [1, 1, 0.9] }), part(ball(r, 24), ramp(p.y - r, p.y + r * 0.7, '#ffffff', '#ffffff', '#cfdcf2'), { at: p.toArray() }),
      part(ball(r * ir, 22), (X, Y) => tmp.copy(col(iris)).lerp(col('#0c2417'), smooth(p.y - r * 0.5, p.y + r * 0.75, Y) * 0.85), { at: at(fx, dy, r * (1.02 - ir * 0.4)), rot, s: [1, 1, 0.42] }), part(ball(r * pr, 16), '#0d070d', { at: at(fx, dy, r * (1.1 - pr * 0.3)), rot, s: [1, 1, 0.42] }),
      part(ball(r * 0.21, 12), '#ffffff', { at: at(-r * 0.2 * m + fx, r * 0.3 + dy, r * 1.05), glow: 1 }), part(ball(r * 0.1, 8), '#ffffff', { at: at(r * 0.24 * m + fx, -r * 0.24 + dy, r * 1.07), glow: 0.8 }));
    const tilt = mood === 'angry' ? -0.42 : sad ? 0.4 : 0;
    if (tilt) { const k = new T.Quaternion().setFromAxisAngle(new V3(0, 0, 1), tilt * m), b = new T.Euler().setFromQuaternion(q.clone().multiply(k)); out.push(part(ball(r, 12), '#35151a', { at: at(0, r * (mood === 'angry' ? 0.78 : 1.02), r * 0.72), rot: [b.x, b.y, b.z], s: [1.05, 0.2, 0.36] })); }
  }
  return out;
}
const blush = (x, y, z, r = 4) => [1, -1].map((m) => part(ball(r, 12), '#ff8f8f', { at: [x, y, z * m], s: [1, 0.7, 0.3] }));
// răng mọc sát mặt ngoài của thân: xs là các điểm dọc miệng, w và h là nửa bề ngang, nửa bề cao của thân tại đó
const teeth = (rows, y, r, len, up = 0) => rows.flatMap(([x, w, h]) => (w ? [1, -1] : [1]).map((m) => part(cone(r, len, 7), '#fffdf0', { at: [x, y + (up ? len : -len) * 0.32, m * w * Math.sqrt(Math.max(0, 1 - (y / h) ** 2)) * 1.0], rot: [up ? 0 : PI, 0, 0], glow: 0.12 })));
const nose = (x, y, z) => part(new T.TorusGeometry(4, 0.8, 6, 12, 2), '#5a1c22', { at: [x, y, z], rot: [0, 0.5, PI + 0.5] });

/* ---------- cá ---------- */
const KOI3 = [['#ff8a00', '#ffc21a', '#fff0a0', '#ff6a00', RED], ['#e8281c', '#ff5a3a', '#ffe9d4', '#ffffff', ['#d97a00', '#ffd23e', '#a04a00']], ['#ffa800', '#ffdc3c', '#fffbd0', '#f04a14', ['#c23a00', '#ff8a2a', '#7a1c00']], ['#e8307e', '#ff78a8', '#ffe6f0', '#ffffff', ['#6a28b8', '#b06aff', '#3a1078']]];
const pect = (C, x, y, z, k = 1) => [1, -1].map((m) => ray([4, 3.5], [1, -4], [[-5, 6], [-17, 5], [-20, -3], [-15, -11], [-4, -9]], 5, Array.isArray(C) ? C : [C, new T.Color(C).lerp(new T.Color('#fff'), 0.25).getStyle(), new T.Color(C).multiplyScalar(0.55).getStyle()], { th: 1.1, at: [x, y, z * m], rot: [m * 0.35, m * 0.75, 0.2], s: k, bend: (a) => [0, clamp((x - a) / 14, 0, 1.2) * 3, clamp((x - a) / 14, 0, 1.2) * 3 * m, m] }));
// miệng cười: hai môi dày ôm quanh mõm
const lips = (x, y, w, c, c2, k = 1) => [part(tube([[x - 9 * k, y + 3 * k, w], [x - 2 * k, y - 0.6 * k, w * 0.8], [x + 2.4 * k, y, 0], [x - 2 * k, y - 0.6 * k, -w * 0.8], [x - 9 * k, y + 3 * k, -w]], (t) => (1.5 + Math.sin(t * PI) * 1.1) * k, 26, 9), c), part(tube([[x - 8.5 * k, y + 1 * k, w * 0.96], [x - 3 * k, y - 4.4 * k, w * 0.72], [x + 0.6 * k, y - 4.6 * k, 0], [x - 3 * k, y - 4.4 * k, -w * 0.72], [x - 8.5 * k, y + 1 * k, -w * 0.96]], (t) => (1.2 + Math.sin(t * PI) * 1.4) * k, 26, 9), c2)];
function carp(stage, v) {
  const drg = stage === 3, [a, b, belly, patch, F] = drg ? ['#ff8400', '#ffc21a', '#fff3b0', '#f03a14', RED] : KOI3[v % 4], sw = swim(14, 46, 9), k = drg ? 1.3 : 1.05, tl = drg ? 1.35 : 1;
  const body = loft([[-29, 5], [-19, 13], [-5, 23], [9, 25.5], [22, 21], [31, 12], [36, 0]], [[-29, 5], [-19, 12], [-5, 22], [9, 24], [22, 18], [31, 10], [36, 0]], [[-29, 3], [-19, 9], [-5, 18], [10, 21], [23, 17.5], [31, 10], [36, 0]]);
  const spots = [[-3, 15, 12], [-22, 4, 8], [16, 19, 8]], paint = ramp(-22, 22, belly, b, b, a, a);
  const skin = (x, y, z) => { const c = paint(x, y); if (v === 1 || (stage >= 2 && v !== 0)) for (const [sx, sy, sr] of spots) { const d = Math.hypot(x - sx, y - sy + (z > 0 ? 0 : 3)); c.lerp(col(patch), (1 - smooth(sr - 2, sr + 1.5, d)) * 0.9); } return c.lerp(col(belly), (1 - smooth(4, 11, Math.hypot(x - 29, y + 3))) * 0.4); };
  const P = [part(body, skin, { bend: sw, uv: 1 }), tail(-28, 25 * tl, 33 * tl, F, sw), pect(F, 5, -8, 18.5, k),
    [1, -1].map((m) => ray([0, -20], [-9, -17], [[-4, -30], [-14, -35], [-20, -29], [-18, -20]], 4, F, { at: [0, 0, 5 * m], rot: [m * -0.22, 0, 0], bend: sw })), blush(13, -7, 18.4, 4.4), lips(35, -5, 9.5, a, b)];
  if (drg) {
    for (let i = 0; i < 9; i++) P.push(part(cone(5.6 - i * 0.28, 19 - i, 8), ramp(20, 44, '#d9143c', '#ff8a3c'), { at: [16 - i * 5.2, 27 - i * i * 0.24, 0], rot: [0, 0, 0.7], s: [1, 1, 0.55], bend: sw }));
    for (const m of [1, -1]) {
      P.push(part(tube([[12, 19, 7 * m], [6, 31, 10 * m], [-4, 38, 14 * m], [-9, 47, 14 * m]], (t) => 3.2 * (1 - t * 0.8)), '#fff0d0', {}), part(tube([[2, 34, 11.5 * m], [3, 41, 14 * m], [0, 48, 16 * m]], (t) => 2.1 * (1 - t * 0.8), 10), '#fff0d0', {}));
      P.push(part(tube([[33, -4, 6 * m], [44, -8, 11 * m], [42, -21, 15 * m], [30, -29, 17 * m]], (t) => 1.6 * (1 - t * 0.6)), '#d9143c', { bend: (x, y) => [clamp(-y / 9, 0, 3), 0, clamp(-y / 9, 0, 3), y * 0.1] }));
    }
  } else P.push(back(13, 23, -20, 11, 19, F, sw));
  return { parts: P, eyes: [[19, 7, 12.5, stage === 0 ? 12 : 10.4]], iris: drg ? '#ff9a1a' : ['#2fae4c', '#2f8fe0', '#b0701c', '#8a4be0'][v % 4], mouth: [34, -7, 0, 3.4, 4.4, 6.5], scales: true, scale: [0.54, 0.76, 0.98, 1.12][stage] };
}
const FISH3 = {
  noc() {
    const P = [part(ball(25, 32), ramp(-20, 18, '#fffbe0', '#b8f5d0', '#2fd0b0', '#068a8c'), { s: [1, 0.93, 0.95] })];
    for (let i = 0; i < 54; i++) { const y = 1 - (i + 0.5) / 27, q = i * 2.39996, r = Math.sqrt(1 - y * y), d = new V3(Math.cos(q) * r, y, Math.sin(q) * r); if (d.x > 0.62) continue; const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d)); P.push(part(cone(2.1, 8, 6), '#fff4d0', { at: [d.x * 26, d.y * 24.5, d.z * 25], rot: [e.x, e.y, e.z] })); }
    for (const [x, y, z] of [[-8, 17, 14], [-16, 9, 15], [0, 21, 8], [-19, 3, 14]]) for (const m of [1, -1]) P.push(part(ball(3.4, 10), '#14766e', { at: [x, y, z * m], s: [1, 1, 0.8] }));
    P.push(tail(-22, 16, 24, ['#e07a00', '#ffc83c', '#a04a00'], swim(-18, 26, 7), 5), pect(['#e07a00', '#ffc83c', '#a04a00'], 2, -6, 22, 1), blush(16, -8, 17, 4.4));
    P.push(back(2, 22, -13, 18, 13, ['#e07a00', '#ffc83c', '#a04a00'], undefined, 4));
    return { parts: P, eyes: [[12, 8, 15.5, 11]], iris: '#e08a14', mouth: [24.5, -4, 0, 3, 3.2, 4.4], lips: '#ff9d8a' };
  },
  mu() {
    const sw = swim(20, 60, 9), top = ramp(-22, 22, '#eaf2ff', '#6fa0ff', '#2550e0', '#18289a'), dots = [[-4, 14], [-16, 9], [-26, 2], [-10, 2], [6, 18], [-20, -5], [-1, -5], [12, 9], [-34, 0]];
    const P = [part(loft([[-38, 6], [-24, 14], [-4, 23], [14, 23], [30, 14], [39, 4], [41, 0]], [[-38, 6], [-24, 12], [-4, 21], [14, 22], [30, 17], [39, 8], [41, 0]], [[-38, 3], [-24, 9], [-4, 17], [14, 20], [30, 16], [39, 7], [41, 0]]), (x, y) => { const c = top(x, y); for (const [a, b] of dots) c.lerp(col('#ffe27a'), 1 - smooth(2.2, 3.8, Math.hypot(x - a, y - b))); return c; }, { bend: sw, uv: 1 }),
      tail(-37, 24, 30, ['#d97a00', '#ffd23e', '#9a4a00'], sw), pect(['#d97a00', '#ffd23e', '#9a4a00'], 6, -8, 20, 1.35), lips(40, -4.5, 13, '#3f63d8', '#8fb0ff', 1.3), blush(20, -4, 18, 3.6)];
    for (let i = 0; i < 8; i++) P.push(part(cone(5, 17 - i * 0.7, 8), '#ffc233', { at: [16 - i * 6.2, 26 - i * i * 0.22, 0], rot: [0, 0, 0.5], s: [1, 1, 0.45], bend: sw }));
    P.push(teeth([[25, 18, 17], [30, 16, 15], [35, 11.5, 11]], -5, 2.2, 6.5));
    return { parts: P, iris: '#ffb01c', eyes: [[22, 11, 14.5, 10]], mouth: [33, -7.5, 0, 8, 5, 15], scales: true, scale: 1.25 };
  },
  me() {
    const sw = swim(14, 48, 9), P = [part(loft([[-31, 5], [-18, 14], [-4, 23], [10, 24], [23, 17], [31, 8], [34, 0]], [[-31, 5], [-18, 17], [-2, 29], [10, 29], [23, 18], [31, 7], [34, 0]], [[-31, 3], [-18, 11], [-2, 22], [10, 23], [23, 16], [31, 7], [34, 0]]), ramp(-28, 20, '#fff0f6', '#ffb0d2', '#ff5fa6', '#e0247e'), { bend: sw, uv: 1 }),
      tail(-30, 31, 40, ['#8a1f9c', '#f07ae0', '#560a6a'], sw),
      back(12, 26, -20, 14, 20, ['#8a1f9c', '#f07ae0', '#560a6a'], sw), pect(['#8a1f9c', '#f07ae0', '#560a6a'], 5, -8, 23, 1.1), lips(34, -5, 8, '#ff2f62', '#ff5a7c'), blush(17, -7, 18.5, 4.6)];
    for (const m of [1, -1]) P.push(part(ball(8, 14), '#ff2f62', { at: [12, 25, 8 * m], rot: [m * 0.5, 0, 0], s: [0.55, 0.8, 1.05] }));
    P.push(part(ball(4, 12), '#ff7a9c', { at: [12, 25, 0] }));
    for (const m of [1, -1]) for (const [a, b] of [[4, 0.5], [-0.5, -0.5]]) P.push(part(ball(3.4, 10), '#ff5a92', { at: [2 + a, -13, 21.6 * m], rot: [0, 0, b], s: [0.8, 1.4, 0.4] }));
    return { parts: P, iris: '#8a3fe0', eyes: [[18, 7, 14.5, 11]], mouth: [32.5, -4, 0, 3, 3.2, 4], scales: true };
  },
  kiem() {
    const sw = swim(20, 64, 10);
    return { parts: [part(loft([[-39, 3], [-22, 9], [0, 15], [18, 14], [32, 8], [42, 3], [46, 0]], [[-39, 3], [-22, 8], [0, 14], [18, 13], [32, 8], [42, 3], [46, 0]], [[-39, 2], [-22, 6], [0, 11], [18, 11.5], [32, 7.5], [42, 3], [46, 0]]), ramp(-13, 13, '#f4fbff', '#a8d8ff', '#1f7af0', '#1238a8'), { bend: sw }),
      part(cone(3.6, 48, 12), '#eef6ff', { at: [62, 1, 0], rot: [0, 0, -PI / 2], glow: 0.15 }),
      tail(-38, 31, 30, ['#12309a', '#4a8cff', '#0a1a60'], sw),
      back(20, 12, -20, 7, 34, ['#12309a', '#4a8cff', '#0a1a60'], sw, 8), pect(['#12309a', '#4a8cff', '#0a1a60'], 8, -7, 11.5, 1.1),
      part(new T.TorusGeometry(10.2, 2.1, 8, 28), '#ff3a2c', { at: [24, 1.5, 0], rot: [0, PI / 2, 0], s: [1, 1.12, 1] }), part(fin((s) => { s.moveTo(0, -3); s.quadraticCurveTo(-10, -8, -20, -2); s.quadraticCurveTo(-12, 2, 0, 3); }, 0.8), '#ff3a2c', { at: [15, 11, 4], rot: [0, 0.3, -0.3], bend: (x) => [0, 0, clamp((14 - x) / 6, 0, 3), x * 0.2] })],
      iris: '#e8421c', eyes: [[29, 4.5, 8, 7.2]], mouth: [39, -4, 0, 4, 2, 3] };
  },
  duoi() {
    const wing = new T.PlaneGeometry(2, 2, 26, 34), P = wing.attributes.position;
    const shell = (sg) => { const g = wing.clone(), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i), v = q.getY(i), a = Math.abs(v), w = 1 - Math.pow(a, 1.5) * 0.93, x = u * 34 * w + 6 - a * a * 24, th = 13 * Math.pow(Math.max(0, 1 - u * u), 0.6) * Math.pow(1 - a, 1.4); q.setXYZ(i, x, sg * th * (sg > 0 ? 1 : 0.5), v * 58); } if (sg < 0) { const id = g.index; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); } } g.computeVertexNormals(); return g; };
    const flap = (x, y, z) => { const a = Math.abs(z) / 58; return [0, a * a * 20, 0, x * 0.02]; }, dots = [[0, 14], [-14, 22], [8, 26], [-8, 38], [-18, 8]];
    const topG = shell(1), n = topG.attributes.normal; if (n.getY(Math.floor(P.count / 2)) < 0) { for (const g of [topG]) { const id = g.index; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); } g.computeVertexNormals(); } }
    const botG = shell(-1); if (botG.attributes.normal.getY(Math.floor(P.count / 2)) > 0) { const id = botG.index; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); } botG.computeVertexNormals(); }
    return { parts: [part(topG, (x, y, z) => { const c = tmp.copy(col('#6a48d0')).lerp(col('#a98bff'), Math.abs(z) / 58); for (const [a, b] of dots) c.lerp(col('#8ff4ff'), 1 - smooth(2.6, 4.2, Math.hypot(x - a, Math.abs(z) - b))); return c; }, { bend: flap }), part(botG, '#efe8ff', { bend: flap }),
      part(tube([[-24, 0, 0], [-46, 1, 0], [-70, 0, 0], [-92, 2, 0]], (t) => 2.8 * (1 - t * 0.8)), '#5a3bb8', { bend: (x) => { const u = clamp((-24 - x) / 60, 0, 1.2); return [0, 0, u * 14, x * 0.05]; } })],
      eyes: [[27, 7, 9, 6.4, [0.7, 0.35, 0.65]]], mouth: [38, -2, 0, 3, 2.4, 6], tilt: 0.55 };
  },
  sao() {
    const g = new T.SphereGeometry(1, 60, 24), q = g.attributes.position; g.rotateX(PI / 2);
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, y), r = Math.hypot(x, y), k = 15 + 17 * Math.pow(0.5 + 0.5 * Math.cos(a * 5), 1.5); q.setXYZ(i, x * k, y * k, z * (11 - r * 3)); }
    g.computeVertexNormals(); const P = [part(g, (x, y) => tmp.copy(col('#ffd34a')).lerp(col('#ff6f3c'), clamp(Math.hypot(x, y) / 32, 0, 1)), {})];
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; for (const r of [15, 21, 26]) P.push(part(ball(2.4 - (r - 15) * 0.07, 8), '#fff2b8', { at: [Math.sin(a) * r, Math.cos(a) * r, 8.6 - (r - 15) * 0.3] })); }
    P.push(nose(2, -2, 11.5)); return { parts: P, eyes: [[-6, 4, 9, 5.4, [0, 0, 1], 1], [7, 4, 9, 5.4, [0, 0, 1], 1]], front: 0.25 };
  },
};

/* ---------- quái ---------- */
const arm = (i, x, z, len, c, r = 5, sp = 0.3) => { const y0 = -18, a = x * sp / 10; return [part(tube([[x, y0 + 6, z], [x + a * 14, y0 - len * 0.35, z * 1.2], [x + a * 26, y0 - len * 0.7, z * 1.3 + 5], [x + a * 44, y0 - len, z * 1.2 + 12]], (t) => r * (1 - t * 0.72), 18, 9), c, { bend: (X, Y) => { const u = clamp((y0 - Y) / len, 0, 1.1); return [u * u * 15, 0, u * u * 10, i * 1.3 + Y * 0.05]; } })]; };
const FOE3 = {
  muc() {
    const P = [];
    P[0] = part(loft([[-34, 24], [-26, 33], [0, 35], [30, 25], [58, 10], [72, 0]], [[-34, 24], [-26, 33], [0, 35], [30, 25], [58, 10], [72, 0]], [[-34, 22], [-26, 29], [0, 30], [30, 22], [58, 9], [72, 0]], 34, 30), ramp(-34, 66, '#e8c6ff', '#b478f4', '#7a35d0'), { rot: [0, 0, PI / 2] });
    for (const m of [1, -1]) P.push(part(fin((s) => { s.moveTo(0, -60); s.quadraticCurveTo(42, -52, 40, -22); s.quadraticCurveTo(20, -26, 14, -20); }, 3, 2.5), '#7a35d0', { s: [m, 1, 1], bend: (x) => [0, 0, Math.abs(x) * 0.14, m] }));
    for (const [x, y, r] of [[-14, 34, 5], [8, 46, 4], [18, 24, 6]]) P.push(part(ball(r, 12), '#6a28bd', { at: [x, y, 23 - y * 0.22], s: [1, 1, 0.5] }));
    for (let i = 0; i < 8; i++) P.push(arm(i, -24 + i * 7, i % 2 ? 8 : -8, 46, i % 2 ? '#8f4fe0' : '#b478f4', 5.4, 0.35));
    return { parts: P, eyes: [[-13, 0, 24, 11.5, [-0.1, 0, 1], 1], [14, 0, 24, 11.5, [0.1, 0, 1], 1]], mouth: [1, -20, 25, 9, 6, 5], front: 0.45, dy: 4 };
  },
  map() {
    const sw = swim(20, 100, 15), P = [part(loft([[-66, 7], [-44, 16], [-14, 28], [18, 32], [46, 25], [66, 12], [76, 0]], [[-66, 7], [-44, 13], [-14, 28], [18, 31], [42, 24], [60, 9], [76, 0]], [[-66, 3], [-44, 11], [-14, 24], [18, 28], [46, 23], [66, 12], [76, 0]], 44, 32), ramp(-24, 22, '#ffffff', '#dcecf6', '#3f86b4', '#1c4a78'), { bend: sw }),
      part(fin((s) => { s.moveTo(6, -5); s.bezierCurveTo(-8, -20, -18, -42, -36, -46); s.quadraticCurveTo(-22, -10, -18, 0); s.quadraticCurveTo(-20, 14, -30, 30); s.bezierCurveTo(-14, 26, -6, 14, 6, 5); }, 3, 2), '#1c4a78', { at: [-66, 0, 0], bend: sw }),
      part(fin((s) => { s.moveTo(18, -24); s.quadraticCurveTo(0, -62, -26, -64); s.quadraticCurveTo(-16, -38, -22, -18); }, 3, 2.4), '#1c4a78', { bend: sw }),
      [1, -1].map((m) => part(fin((s) => { s.moveTo(12, 0); s.quadraticCurveTo(-4, 20, -26, 34); s.quadraticCurveTo(-22, 12, -12, -4); }, 3, 2), '#2a6694', { at: [10, -14, 24 * m], rot: [m * -0.7, 0, 0] }))];
    P.push(teeth([[40, 24, 26], [47, 22.5, 22], [54, 19, 16], [61, 15, 11.5], [67, 11, 8]], -4.5, 3.2, 10).filter((_, i) => i !== 4)); // răng sún: thiếu một chiếc
    for (const m of [1, -1]) { for (const x of [6, -1, -8]) P.push(part(tube([[x, 6, 27.5 * m], [x - 4, -2, 28 * m], [x, -10, 26 * m]], 1.1, 8, 6), '#2f4a5c', {})); }
    P.push(part(box(24, 9, 3, 1.4), '#ffd9a8', { at: [-26, 9, 21], rot: [-0.3, 0.12, 0.5], bend: sw }), part(box(8, 7, 3.4, 1), '#e8a868', { at: [-26, 9, 21.4], rot: [-0.3, 0.12, 0.5], bend: sw }));
    return { parts: P, iris: '#e8421c', eyes: [[43, 13, 17.5, 11]], mouth: [52, -8.5, 0, 19, 9, 21.5] };
  },
  luon() {
    const sw = (x) => { const u = clamp((46 - x) / 130, 0, 1); return [0, u * 18, u * 10, x * 0.055]; }, P = [part(loft([[-104, 3], [-70, 11], [-20, 15], [30, 16], [52, 19], [72, 13], [84, 0]], [[-104, 3], [-70, 10], [-20, 14], [30, 15], [52, 17], [72, 12], [84, 0]], [[-104, 2], [-70, 9], [-20, 13], [30, 14], [52, 16], [72, 13], [84, 0]], 60, 22), (x, y) => { const c = ramp(-14, 12, '#e6fbc8', '#5fd096', '#1f8a62')(x, y); return x < 36 && Math.sin(x * 0.42) > 0.72 ? c.lerp(col('#d8ff6a'), 0.8) : c; }, { bend: sw })];
    P.push(part(fin((s) => { s.moveTo(30, -12); s.quadraticCurveTo(-20, -34, -106, -8); s.lineTo(-104, 0); s.lineTo(-60, -6); s.lineTo(30, -8); }, 1.5, 1.5), '#ffc92e', { bend: sw }));
    return { parts: P, iris: '#ffb01c', eyes: [[60, 10, 12, 9.4]], mouth: [72, -4, 0, 11, 5, 12], fangs: 1 };
  },
  bachtuoc() {
    const P = [part(ball(46, 36), ramp(-40, 60, '#ffb4ac', '#f4617a', '#c9254a'), { at: [0, 24, 0], s: [1.08, 1.18, 1] })];
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, x = Math.cos(a), z = Math.sin(a); P.push(part(tube([[x * 26, -6, z * 24], [x * 46, -32, z * 34], [x * 62, -52, z * 40], [x * 80, -46 - (i % 2) * 14, z * 48], [x * 86, -34 - (i % 2) * 14, z * 50]], (t) => 11 * (1 - t * 0.72), 26, 11), i % 2 ? '#d9355a' : '#f4617a', { bend: (X, Y) => { const u = clamp((Math.abs(X) + Math.abs(Y) - 34) / 80, 0, 1.2); return [u * 9, u * 13, u * 8, i * 1.4 + X * 0.03]; } })); }
    P.push(part(cyl(23, 20, 15, 24), '#ffc928', { at: [0, 78, 0], glow: 0.12 })); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + PI / 2; P.push(part(cone(6.5, 18, 8), '#ffc928', { at: [Math.cos(a) * 21, 92, Math.sin(a) * 21], glow: 0.12 }), part(ball(3.2, 10), i % 2 ? '#ff4a6a' : '#4fe0f0', { at: [Math.cos(a) * 22.4, 101, Math.sin(a) * 22.4], glow: 0.5 })); }
    return { parts: P, eyes: [[-18, 14, 40, 14, [-0.1, 0, 1], 1], [20, 14, 40, 14, [0.1, 0, 1], 1]], mouth: [1, -11, 41, 15, 8, 6], front: 0.4, fangs: 2 };
  },
  longden() {
    const sw = swim(0, 70, 12), P = [part(loft([[-52, 7], [-36, 24], [-8, 42], [22, 42], [46, 28], [60, 8], [63, 0]], [[-52, 7], [-36, 20], [-8, 40], [22, 42], [46, 28], [60, 10], [63, 0]], [[-52, 4], [-36, 16], [-8, 32], [22, 36], [46, 27], [60, 10], [63, 0]], 40, 32), ramp(-40, 36, '#c8a4ff', '#8a54ea', '#5226b0', '#2c1270'), { bend: sw }),
      part(fin((s) => { s.moveTo(4, -7); s.bezierCurveTo(-10, -16, -16, -30, -32, -28); s.quadraticCurveTo(-20, 0, -32, 28); s.bezierCurveTo(-16, 30, -10, 16, 4, 7); }, 2, 2), '#5a40a0', { at: [-52, 0, 0], bend: sw }), pect('#7a48e0', -4, -12, 32, 1.9),
      part(tube([[18, 40, 0], [24, 72, 0], [52, 86, 0], [76, 74, 0], [79, 60, 0]], (t) => 3.4 * (1 - t * 0.5)), '#8f74d4', {}), part(ball(12, 20), '#fff7a0', { at: [79, 54, 0], glow: 2.4 })];
    for (let i = 0; i < 6; i++) P.push(part(cone(6, 20 - i, 8), '#7a60c4', { at: [6 - i * 9, 46 - i * i * 0.9, 0], rot: [0, 0, 0.5], s: [1, 1, 0.4], bend: sw }));
    P.push(teeth([[22, 36, 42], [30, 34, 37], [38, 31, 32], [46, 27, 28], [53, 19, 19], [59, 11.5, 11.5]], -6, 3.4, 14), teeth([[26, 34.5, 39], [34, 32.5, 34], [42, 29, 30], [49, 23.5, 24]], -23, 3.2, 12, 1));
    return { parts: P, iris: '#ffd21c', eyes: [[30, 21, 26, 14]], mouth: [38, -14, 0, 23, 13, 31] };
  },
  suadoc() {
    const g = new T.SphereGeometry(48, 40, 18, 0, TAU, 0, PI * 0.56), P = [part(g, ramp(-6, 48, '#eaffb0', '#a4ea58', '#3f9e3a'), { at: [0, 0, 0], bend: (x, y) => [x * 0.05 * (1 - y / 60), 0, 0, 0] }), part(ball(44, 28), '#d8ff9a', { s: [1, 0.24, 1], at: [0, -3, 0] })];
    for (const [a, y, r] of [[0.9, 24, 6.5], [1.7, 34, 5], [2.3, 18, 7.5], [1.3, 40, 3.6], [4, 24, 7]]) { const q = Math.sqrt(48 * 48 - y * y); P.push(part(ball(r, 12), '#2f7f34', { at: [Math.cos(a) * q, y, Math.sin(a) * q], s: 0.8 })); }
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10; P.push(arm(i, Math.cos(a) * 32, Math.sin(a) * 28, 56, i % 2 ? '#6fd04a' : '#d0ff7a', 3.8, 0.12)); }
    return { parts: P, eyes: [[-15, 11, 40, 10.5, [-0.1, 0, 1], 1], [16, 11, 40, 10.5, [0.1, 0, 1], 1]], mouth: [1, -5, 45, 8, 4, 4], front: 0.35 };
  },
  thuongluong() {
    const sw = (x) => { const u = clamp((40 - x) / 200, 0, 1); return [0, smooth(0, 0.5, u) * 26, smooth(0, 0.6, u) * 22, x * 0.046]; }, P = [];
    P.push(part(loft([[-160, 3], [-110, 13], [-40, 21], [20, 22], [46, 26], [66, 26], [88, 16], [104, 14], [112, 0]], [[-160, 3], [-110, 12], [-40, 20], [20, 21], [46, 20], [66, 14], [88, 8], [104, 7], [112, 0]], [[-160, 2], [-110, 11], [-40, 18], [20, 18], [46, 22], [66, 21], [88, 14], [104, 12], [112, 0]], 80, 28), (x, y) => { const c = ramp(-20, 16, '#ffd98a', '#f4c060', '#2fb89a', '#137060')(x, y); return y < -8 && Math.sin(x * 0.55) > 0.6 ? c.lerp(col('#e08a3a'), 0.5) : c; }, { bend: sw, uv: 1 }));
    P.push(part(loft([[40, 2], [60, 4], [90, 5], [104, 3], [106, 0]], [[40, 10], [60, 13], [90, 9], [104, 5], [106, 0]], [[40, 14], [60, 17], [90, 12], [104, 7], [106, 0]], 20, 18), '#1f9a82', { at: [0, -11, 0], rot: [0, 0, -0.1] }));
    for (let i = 0; i < 17; i++) P.push(part(cone(8 - i * 0.28, 25 - i * 0.9, 8), ramp(18, 50, '#ff5a1f', '#ffb83c'), { at: [26 - i * 10.6, 30 - i * i * 0.075, 0], rot: [0, 0, 0.45], s: [1, 1, 0.45], bend: sw }));
    P.push(part(fin((s) => { s.moveTo(6, -4); s.lineTo(-34, -30); s.lineTo(-20, 0); s.lineTo(-34, 28); s.lineTo(6, 4); }, 2, 2), '#ff7a2f', { at: [-160, 0, 0], bend: sw }));
    for (const m of [1, -1]) { P.push(part(tube([[56, 22, 12 * m], [40, 42, 18 * m], [16, 52, 24 * m], [2, 68, 24 * m]], (t) => 6 * (1 - t * 0.8)), '#fff0cf', {}), part(tube([[34, 45, 20 * m], [34, 58, 24 * m], [26, 68, 28 * m]], (t) => 3.6 * (1 - t * 0.8), 10), '#fff0cf', {}));
      P.push(part(tube([[106, 2, 9 * m], [130, 4, 20 * m], [128, -20, 28 * m], [140, -34, 32 * m]], (t) => 2.6 * (1 - t * 0.6)), '#ff7a2f', { bend: (x) => { const u = clamp((x - 106) / 30, 0, 1.2); return [0, u * 9, u * 5, x * 0.06 + m]; } }), part(ball(2.6, 8), '#0f3a34', { at: [107, 9, 7 * m] })); }
    for (let i = 0; i < 9; i++) { const q = -1.1 + i * 0.275; P.push(part(cone(3.4, 13, 6), '#ffffff', { at: [102 - (1 - Math.cos(q)) * 34, -10, Math.sin(q) * 13], rot: [PI, 0, 0] })); }
    return { parts: P, iris: '#ff5a1c', eyes: [[64, 20, 17, 11.5]], mouth: [80, -11, 0, 24, 7, 13], scales: true };
  },
};

/* ---------- bạn đồng hành ---------- */
const PET3 = {
  cua() {
    const P = [part(ball(22, 26), ramp(-12, 14, '#ffd0a8', '#ff7a4c', '#f2452e'), { at: [0, -2, 0], s: [1, 0.72, 0.82] })];
    for (const m of [1, -1]) { for (let i = 0; i < 3; i++) P.push(part(tube([[m * 14, -6, -8 + i * 8], [m * (26 + i * 2), -2, -10 + i * 11], [m * (30 + i * 2), -17, -11 + i * 13]], (t) => 2.8 * (1 - t * 0.5), 12, 7), '#d93a26', { bend: (x, y) => [0, clamp((Math.abs(x) - 18) / 8, 0, 1) * 2, clamp((Math.abs(x) - 18) / 8, 0, 1) * 2, i * 2 + m] }));
      P.push(part(tube([[m * 18, 0, 8], [m * 27, 4, 12], [m * 27, 10, 14]], 4, 10, 8), '#f2452e', {}), part(ball(9, 16), '#ff5a3c', { at: [m * 27, 16, 15], s: [0.9, 1.1, 0.7], bend: () => [0, 1.6, 0, m] }), part(cone(4, 13, 8), '#ff5a3c', { at: [m * 32, 27, 15], rot: [0, 0, m * 0.35], bend: () => [0, 1.6, 0, m] }), part(cone(3.4, 11, 8), '#ff5a3c', { at: [m * 22, 26, 15], rot: [0, 0, m * -0.3], bend: () => [0, 1.6, 0, m] }), part(cyl(2, 2.4, 10, 8), '#d93a26', { at: [m * 8, 15, 10] })); }
    P.push(part(new T.SphereGeometry(17, 24, 12, 0, TAU, 0, PI / 2), '#17806f', { at: [0, 26, 5], s: [1, 0.85, 1] }), part(new T.TorusGeometry(17.5, 2.4, 8, 28), '#ffc928', { at: [0, 26.5, 5], rot: [PI / 2, 0, 0] }), nose(1, 0, 17.5));
    return { parts: P, eyes: [[-8, 21, 13, 6.6, [0, 0, 1], 1], [8, 21, 13, 6.6, [0, 0, 1], 1]], front: 0.2 };
  },
  tom() {
    const P = []; for (let i = 0; i < 6; i++) P.push(part(ball(13 - i * 1.15, 18), i % 2 ? '#ffa184' : '#ff6f50', { at: [10 - i * 8.4, 2 - i * i * 0.9, 0], s: [0.85, 1, 0.85], rot: [0, 0, i * 0.14], bend: () => [0, i * 0.7, 0, -i * 0.5] }));
    for (const m of [0.6, 0, -0.6]) P.push(part(fin((s) => { s.moveTo(0, -3); s.quadraticCurveTo(-10, -7, -18, 0); s.quadraticCurveTo(-10, 7, 0, 3); }), '#ff5a3c', { at: [-37, -23, 0], rot: [m, 0, 0.5 + m * 0.6], bend: () => [0, 4, 0, -3] }));
    for (const m of [1, -1]) { P.push(part(tube([[18, 4, 4 * m], [36, 16, 8 * m], [50, 10, 12 * m], [54, -6, 14 * m]], 0.9, 20, 6), '#d93a26', { bend: (x) => [0, clamp((x - 18) / 10, 0, 3) * 1.6, 0, x * 0.05] })); for (let i = 0; i < 4; i++) P.push(part(tube([[8 - i * 7, -7, 5 * m], [6 - i * 7, -14, 7 * m], [2 - i * 7, -19, 6 * m]], 1.5, 8, 6), '#d93a26', { bend: (x, y) => [clamp((-7 - y) / 5, 0, 2) * 2, 0, 0, i] })); }
    P.push(part(cyl(9.5, 9, 10, 20), '#ffffff', { at: [10, 17, 0], rot: [0, 0, -0.15] })); for (const [x, y, z] of [[4, 25, 0], [15, 26, 3], [10, 26, 7], [10, 26, -7], [10, 30, 0]]) P.push(part(ball(7, 14), '#ffffff', { at: [x, y, z] }));
    return { parts: P, eyes: [[17, 5, 8, 6]], mouth: [22, -2, 0, 2, 1.6, 3] };
  },
  rua() {
    const P = [part(new T.SphereGeometry(30, 32, 16, 0, TAU, 0, PI / 2), (x, y, z) => { const a = Math.sin(x * 0.3) * Math.sin(z * 0.32 + y * 0.1); return tmp.copy(col('#2f7f44')).lerp(col('#7ad068'), smooth(-0.1, 0.5, Math.abs(a))); }, { at: [-3, -4, 0], s: [1.06, 1, 0.86] }), part(ball(31, 28), '#ffe6a8', { at: [-3, -6, 0], s: [1.07, 0.24, 0.88] }), part(ball(14, 22), ramp(-8, 14, '#c4efb0', '#7cc26b'), { at: [36, 7, 0], s: [1.12, 0.95, 0.9] }), part(tube([[20, -4, 0], [28, 0, 0], [34, 4, 0]], 8.5, 10, 12), '#8fd07a', {}), part(tube([[44, 0, 0], [43, -8, 0], [36, -17, 0]], (t) => 4.4 * (1 - t * 0.7), 10, 8), '#ffffff', {})];
    for (const m of [1, -1]) for (const [x, r] of [[15, 1], [-20, 0.8]]) P.push(part(ball(13 * r, 16), '#7cc26b', { at: [x - 4, -13, 22 * m], s: [1.25, 0.35, 0.65], rot: [m * 0.3, m * 0.4, 0.5], bend: () => [0, 4, 0, x * 0.1 + (m > 0 ? 0 : 2)] }));
    P.push(part(box(46, 6, 1.6, 0.7), '#eaf6ff', { at: [60, -8, 17], rot: [0, 0, 0.12], glow: 0.25 }), part(cone(3.4, 9, 4), '#eaf6ff', { at: [87, -4.8, 17], rot: [0, 0, -PI / 2 + 0.12], s: [1, 1, 0.3], glow: 0.25 }), part(box(4, 17, 5, 1.4), '#ffc928', { at: [36, -11, 17], rot: [0, 0, 0.12] }), part(cyl(2, 2, 11, 10), '#8a3f1f', { at: [30, -11.6, 17], rot: [0, 0, PI / 2 + 0.12] }), blush(42, 3, 11, 3));
    return { parts: P, eyes: [[41, 11, 8.5, 6.2]], mouth: [51, 2, 0, 1.4, 1, 3.4] };
  },
  sua() {
    const P = [part(ball(25, 30), (x, y, z) => { const a = Math.atan2(z, x); return tmp.copy(col('#ff4a34')).lerp(col('#ffb04a'), 0.35 + 0.45 * Math.abs(Math.sin(a * 6))); }, { s: [1, 0.84, 1], glow: 0.75 })];
    for (const y of [19, -19]) P.push(part(cyl(12, 12, 6, 22), '#ffc928', { at: [0, y, 0], glow: 0.2 })); P.push(part(new T.TorusGeometry(5, 1.3, 8, 18), '#ffc928', { at: [0, 26, 0] }));
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9; P.push(part(tube([[Math.cos(a) * 9, -20, Math.sin(a) * 9], [Math.cos(a) * 10, -34, Math.sin(a) * 10], [Math.cos(a) * 9, -50, Math.sin(a) * 9]], (t) => 1.9 * (1 - t * 0.5), 14, 7), i % 2 ? '#ffc928' : '#ff7a5c', { glow: 0.3, bend: (x, y) => { const u = clamp((-20 - y) / 30, 0, 1); return [u * 6, 0, u * 6, i + y * 0.08]; } })); }
    P.push(nose(1, -4, 24.5)); return { parts: P, eyes: [[-8, 4, 21, 5.8, [0, 0, 1], 1], [9, 4, 21, 5.8, [0, 0, 1], 1]], front: 0.3 };
  },
  ngua() {
    const P = [part(tube([[7, 28, 0], [-2, 16, 0], [-4, 4, 0], [4, -10, 0], [2, -24, 0], [-10, -31, 0], [-17, -24, 0], [-11, -18, 0]], (t) => 3 + 8.5 * Math.sin(Math.min(1, t * 1.15 + 0.12) * PI) * (1 - t * 0.35), 44, 16), (x, y) => { const c = ramp(-30, 28, '#ff5f9c', '#ff8fbd')(x, y); return x > 3 && Math.sin(y * 0.9) > 0 ? c.lerp(col('#ffe0ec'), 0.8) : c; }, {}), part(ball(12, 20), '#ff8fbd', { at: [6, 30, 0], s: [1, 0.92, 0.8] }), part(tube([[12, 28, 0], [22, 25, 0], [32, 24, 0]], (t) => 5 - t * 1.4, 10, 12), '#ff8fbd', {}), part(ball(4.6, 12), '#ff5f9c', { at: [32, 24, 0], s: [0.6, 1, 1] }),
      part(fin((s) => { s.moveTo(4, -8); s.lineTo(-13, -12); s.lineTo(-10, -4); s.lineTo(-16, 0); s.lineTo(-10, 4); s.lineTo(-12, 11); s.lineTo(4, 8); }), '#ffc928', { at: [-10, 2, 0], bend: (x) => [0, 0, clamp((-10 - x) / 5, 0, 3) * 2, 0] })];
    for (let i = 0; i < 4; i++) P.push(part(cone(3, 11 - i, 7), '#ffc928', { at: [6 - i * 6, 42 - i * 4 - i * i, 0], rot: [0, 0, 0.3 + i * 0.4] })); P.push(blush(13, 25, 8.5, 3));
    return { parts: P, eyes: [[11, 32, 7.4, 5.6]] };
  },
  heo() {
    const sw = (x) => { const u = clamp((14 - x) / 50, 0, 1.2); return [0, u * u * 9, 0, x * 0.05]; };
    return { parts: [part(loft([[-36, 4], [-20, 10], [2, 18], [20, 16], [31, 8], [40, 4.5], [48, 0]], [[-36, 4], [-20, 10], [2, 17], [20, 14], [31, 7], [40, 4], [48, 0]], [[-36, 3], [-20, 8], [2, 15], [20, 13.5], [31, 7], [40, 4], [48, 0]]), ramp(-13, 13, '#ffffff', '#e6f4ff', '#6fb6f4', '#3a86d6'), { bend: sw }), part(fin((s) => { s.moveTo(4, -4); s.quadraticCurveTo(-8, -16, -20, -20); s.quadraticCurveTo(-12, 0, -20, 20); s.quadraticCurveTo(-8, 16, 4, 4); }, 1.6, 1.6), '#3a86d6', { at: [-36, 0, 0], rot: [PI / 2, 0, 0], bend: sw }), part(fin((s) => { s.moveTo(8, -13); s.quadraticCurveTo(-2, -36, -16, -34); s.quadraticCurveTo(-9, -20, -12, -8); }, 1.6, 1.6), '#3a86d6', { bend: sw }),
      [1, -1].map((m) => part(fin((s) => { s.moveTo(6, 0); s.quadraticCurveTo(-2, 14, -15, 18); s.quadraticCurveTo(-13, 6, -6, -2); }, 1.4, 1.4), '#3a86d6', { at: [6, -9, 12 * m], rot: [m * -0.7, 0, 0] })), blush(19, -4, 12, 3.4), part(ball(10, 24), (x, y, z) => col(Math.floor((Math.atan2(z, x - 40) + PI) / (TAU / 6)) % 2 ? '#ffffff' : '#ff4a3c'), { at: [40, 30, 0], bend: () => [3, 9, 0, 0] })], eyes: [[23, 5, 11, 5.4]], mouth: [38, -3, 0, 5, 1.2, 3.4] };
  },
  canhcut() {
    const P = [part(ball(22, 28), '#2b375c', { s: [0.95, 1.32, 0.9] }), part(ball(18, 24), '#ffffff', { at: [2.4, -5, 5], s: [0.92, 1.25, 0.9] }), [1, -1].map((m) => part(ball(9, 16), '#ffffff', { at: [2 + m * 6.4, 14, 11], s: [1, 1, 0.8] }))];
    for (const m of [1, -1]) P.push(part(ball(8, 16), '#2b375c', { at: [m * 21, -2, 2], rot: [0, 0, m * 0.5], s: [0.5, 2.1, 0.9], bend: (x, y) => [0, 0, clamp((8 - y) / 10, 0, 2.4) * 3, m] }), part(ball(7, 14), '#ff9f2e', { at: [m * 8, -30, 3], s: [0.9, 1.5, 0.45], bend: () => [0, 0, 4, m * 1.5] }));
    P.push(part(cone(5.4, 11, 12), '#ff9f2e', { at: [2, 8, 23], rot: [PI / 2, 0, 0], s: [1.2, 1, 0.8] }), part(new T.TorusGeometry(9, 2.2, 8, 24), '#ff4a3c', { at: [-5.5, 14, 17] }), part(new T.TorusGeometry(9, 2.2, 8, 24), '#ff4a3c', { at: [10, 14, 17] }), part(new T.TorusGeometry(21.6, 2, 8, 32), '#ff4a3c', { at: [0, 14, 0], rot: [PI / 2, 0, 0], s: [0.94, 0.9, 1] }), part(tube([[17, 6, 10], [25, 14, 6], [24, 38, 2]], 2.2, 14, 8), '#ffc928', {}));
    return { parts: P, eyes: [[-5.5, 14, 14.5, 6, [0, 0, 1], 1], [10, 14, 14.5, 6, [0, 0, 1], 1]], front: 0.5, lean: 0.5 };
  },
  rong() {
    const sw = (x) => { const u = clamp((8 - x) / 60, 0, 1.2); return [0, u * 9, u * 7, x * 0.09]; }, P = [part(tube([[14, 2, 0], [-6, -4, 0], [-26, -6, 0], [-48, -4, 0]], (t) => 11 * (1 - t * 0.75), 30, 16), (x, y) => ramp(-14, 6, '#fff3bf', '#ffd23e', '#ffab14')(x, y), { bend: sw }), part(ball(18, 26), ramp(-14, 16, '#fff3bf', '#ffd23e', '#ffb11f'), { at: [16, 6, 0], s: [1, 0.96, 0.92] }), part(ball(11, 20), '#ffe58a', { at: [33, 1, 0], s: [1, 0.78, 1] }), part(fin((s) => { s.moveTo(4, -3); s.quadraticCurveTo(-12, -20, -24, -14); s.quadraticCurveTo(-14, 0, -24, 12); s.quadraticCurveTo(-10, 14, 4, 3); }), '#ff5a3c', { at: [-46, -4, 0], bend: sw }), blush(22, -1, 14, 3.6)];
    for (let i = 0; i < 7; i++) P.push(part(cone(4.6 - i * 0.3, 14 - i, 7), '#ff5a3c', { at: [4 - i * 7.5, 14 - i * 1.7 - (i ? 6 : 0), 0], rot: [0, 0, 0.5], s: [1, 1, 0.5], bend: sw }));
    for (const m of [1, -1]) P.push(part(tube([[14, 20, 7 * m], [9, 30, 10 * m], [2, 37, 10 * m]], (t) => 3 * (1 - t * 0.7), 10, 8), '#fff0cf', {}), part(ball(1.7, 8), '#8a3f1f', { at: [42, 5, 4 * m] }));
    return { parts: P, eyes: [[23, 11, 13, 7.6]], mouth: [38, -6, 0, 5, 1.8, 7] };
  },
};

/* ---------- đồ rơi, thức ăn ---------- */
const facet = (g) => { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
const ITEM3 = {
  xu(a, b) { const s = new T.Shape(); s.absarc(0, 0, 13, 0, TAU); const h = new T.Path(); h.moveTo(-4, -4); h.lineTo(-4, 4); h.lineTo(4, 4); h.lineTo(4, -4); s.holes.push(h); const g = new T.ExtrudeGeometry(s, { depth: 2.4, bevelSize: 1.2, bevelThickness: 1.2, bevelSegments: 3, curveSegments: 28 }); g.translate(0, 0, -1.2); return { parts: [part(g, a, { glow: 0.18 }), [1, -1].map((m) => [part(new T.TorusGeometry(10.6, 0.9, 6, 30), b, { at: [0, 0, 2.4 * m] }), [0, 1, 2, 3].map((i) => part(ball(1.4, 8), b, { at: [Math.cos(i * PI / 2) * 7.4, Math.sin(i * PI / 2) * 7.4, 2.4 * m] }))])], metal: 0.75, rough: 0.24 }; },
  bac() { return this.xu('#e9f0f6', '#93a5b5'); }, vang() { return this.xu('#ffc21f', '#d98a00'); },
  chau() { return { parts: [part(ball(12, 26), ramp(-12, 12, '#d9b8ec', '#ffe3f2', '#ffffff'), { glow: 0.2 })], rough: 0.16, metal: 0.1 }; },
  ngoc() { return { parts: [part(ball(13.5, 26), ramp(-13, 13, '#0f9a62', '#3fe09a', '#c4ffe0'), { glow: 0.7 }), [0, 1].map((i) => part(new T.TorusGeometry(17, 1.3, 8, 34), '#ffd34a', { rot: [0.5 + i * 1.4, i * 0.9, 0], glow: 0.4 }))], rough: 0.12 }; },
  kc() { const g = facet(new T.CylinderGeometry(9, 16, 7, 8)), h = facet(new T.ConeGeometry(16, 20, 8)); return { parts: [part(g, '#d9f8ff', { at: [0, 7, 0], glow: 0.35 }), part(h, '#5fd0ff', { at: [0, -6.5, 0], rot: [PI, 0, 0], glow: 0.35 })], rough: 0.06, metal: 0.15 }; },
  ruby() { return { parts: [part(facet(new T.IcosahedronGeometry(16, 0)), '#ff2f62', { glow: 0.55, s: [1, 1, 0.8] })], rough: 0.06, metal: 0.15 }; },
  sao() { return { parts: [part(fin((s) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 6.4 : 14, a = i * TAU / 10 - PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }, 2.6, 2.4), '#ffdf3c', { glow: 0.8 })], rough: 0.3 }; },
  lixi() { return { parts: [part(box(22, 30, 5, 1.6), '#e8281f', { glow: 0.12 }), [1, -1].map((m) => [part(cyl(5, 5, 1, 22), '#ffd23e', { at: [0, 2, 2.6 * m], rot: [PI / 2, 0, 0], glow: 0.3 }), part(box(18, 1.4, 1, 0.4), '#ffd23e', { at: [0, 10, 2.5 * m] })])], rough: 0.5 }; },
  f0() { return { parts: [part(new T.DodecahedronGeometry(5.6, 1), '#c98a4a', {})], rough: 0.8 }; },
  f1() { return { parts: [part(new T.CapsuleGeometry(4.6, 6, 6, 14), '#6fd94a', { rot: [0, 0, PI / 2] })], rough: 0.35 }; },
  f2() { return { parts: [part(new T.IcosahedronGeometry(7.4, 0), '#ff5f98', { glow: 0.35 })], rough: 0.2 }; },
  lua() { return { parts: [part(ball(13, 18), ramp(-12, 12, '#ff4a1c', '#ffb02e', '#ffe98a'), { glow: 2 })], rough: 1 }; },
  khoa() { return { parts: [part(new T.TorusGeometry(9, 3, 12, 28), '#ffc928', { at: [-11, 0, 0] }), part(cyl(2.6, 2.6, 28, 12), '#ffc928', { at: [12, 0, 0], rot: [0, 0, PI / 2] }), part(box(4, 9, 4, 1), '#ffc928', { at: [16, -6, 0] }), part(box(4, 7, 4, 1), '#ffc928', { at: [23, -5, 0] })], metal: 0.6, rough: 0.25 }; },
  sung0() { return this.gun('#38bdf0'); }, sung1() { return this.gun('#46d07a'); }, sung2() { return this.gun('#ffab1f'); }, sung3() { return this.gun('#ff5a38'); }, sung4() { return this.gun('#b45cff'); },
  gun(c) { return { parts: [part(cyl(8, 8, 28, 22), c, { at: [-2, 2, 0], rot: [0, 0, PI / 2] }), part(ball(8, 18), c, { at: [-16, 2, 0] }), part(cyl(12, 6.5, 12, 22), '#ffc928', { at: [17, 2, 0], rot: [0, 0, -PI / 2] }), part(cyl(9.4, 9.4, 1, 22), '#7a4a00', { at: [23.2, 2, 0], rot: [0, 0, PI / 2] }), part(box(8, 18, 8, 2.4), '#4f5d70', { at: [-8, -13, 0], rot: [0, 0, -0.2] }), part(ball(6, 16), '#dff8ff', { at: [31, 9, 4], glow: 0.4 }), part(ball(3.8, 14), '#dff8ff', { at: [32, -4, 5], glow: 0.4 })], rough: 0.2 }; },
  vo() { const g = new T.SphereGeometry(20, 60, 24, 0, TAU, 0, PI), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), a = Math.atan2(x, y + 20), k = 1 + 0.06 * Math.cos(a * 22); q.setXYZ(i, x * k * (y < -8 ? 0.4 + 0.6 * smooth(-20, -8, y) : 1), y * 0.95, q.getZ(i) * 0.42 * k); } g.computeVertexNormals(); return { parts: [part(g, (x, y) => tmp.copy(col('#ff7ab4')).lerp(col('#ffe3f0'), 0.5 + 0.5 * Math.cos(Math.atan2(x, y + 20) * 22)), {}), part(box(16, 8, 8, 2.4), '#ff7ab4', { at: [0, -18, 0] })], rough: 0.25 }; },
};

/* ---------- đồ trang trí, rương ---------- */
export const PROP3 = {
  lau() { const P = []; for (const [x, z, r, h] of [[-27, 0, 12, 50], [27, 0, 12, 50], [0, -8, 17, 74]]) { P.push(part(cyl(r * 0.92, r, h, 24), ramp(0, h, '#d99a4c', '#ffe0a0'), { at: [x, h / 2, z] }), part(cone(r * 1.35, r * 2, 24), ramp(h, h + r * 2, '#e8402f', '#ff8a6c'), { at: [x, h + r, z] }), part(ball(2.6, 10), '#ffc928', { at: [x, h + r * 2 + 1, z] }), part(ball(5, 14), '#6b3a1c', { at: [x, h - 16, z + r * 0.93], s: [0.8, 1.3, 0.25] })); for (let i = 0; i < 8; i++) P.push(part(box(r * 0.42, 6, r * 0.3, 1), '#ffe0a0', { at: [x + Math.cos(i * TAU / 8) * r, h - 1, z + Math.sin(i * TAU / 8) * r], rot: [0, -i * TAU / 8 + PI / 2, 0] })); } P.push(part(box(54, 30, 14, 2), ramp(0, 30, '#d99a4c', '#f4cf8a'), { at: [0, 15, 4] }), part(cyl(9, 9, 3, 24), '#6b3a1c', { at: [0, 14, 11], rot: [PI / 2, 0, 0] }), part(box(18, 14, 3, 0.6), '#6b3a1c', { at: [0, 7, 11] })); return { parts: P, rough: 0.8 }; },
  trong() { const L = new T.LatheGeometry([[0, 0], [33, 0], [31, 8], [24, 26], [27, 32], [37, 42], [37, 52], [34, 55], [0, 55]].map((p) => new T.Vector2(...p)), 40), P = [part(L, ramp(0, 55, '#1f5a50', '#3f9a82', '#8fdcc0'), {})]; for (const r of [28, 20]) P.push(part(new T.TorusGeometry(r, 0.9, 6, 40), '#c4f4dc', { at: [0, 55.4, 0], rot: [PI / 2, 0, 0] })); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; P.push(part(cone(3, 12, 4), '#ffd23e', { at: [Math.cos(a) * 8, 55.4, Math.sin(a) * 8], rot: [PI / 2, 0, -a - PI / 2 + PI], s: [1, 1, 0.2], glow: 0.2 })); } for (const a of [0.6, 2.5, 3.8, 5.6]) P.push(part(new T.TorusGeometry(6, 1.6, 8, 16), '#2b7a6a', { at: [Math.cos(a) * 34, 38, Math.sin(a) * 34], rot: [0, -a + PI / 2, 0] })); return { parts: P, rough: 0.35, metal: 0.55, pitch: 0.28 }; },
  cau() { const y = (x) => 36 - x * x * 0.0085, P = []; for (let x = -60; x <= 60; x += 8) P.push(part(box(8.4, 3, 24, 0.8), x / 8 % 2 ? '#ff5a48' : '#f04434', { at: [x, y(x), 0], rot: [0, 0, -x * 0.017] })); for (const z of [12, -12]) { P.push(part(tube(Array.from({ length: 13 }, (_, i) => [-60 + i * 10, y(-60 + i * 10) + 20, z]), 2, 40, 8), '#ffc928', {})); for (let x = -54; x <= 54; x += 18) P.push(part(cyl(1.8, 1.8, 20, 8), '#d9281f', { at: [x, y(x) + 10, z] }), part(ball(2.8, 10), '#ffc928', { at: [x, y(x) + 22, z] })); for (const x of [-44, -16, 16, 44]) P.push(part(cyl(3, 3.4, y(x), 12), '#b8241c', { at: [x, y(x) / 2, z] })); } return { parts: P, rough: 0.35, yaw: 0.25 }; },
  tau() { const P = [part(ball(27, 32), ramp(2, 50, '#e8881a', '#ffc021', '#ffe06a'), { at: [0, 27, 0], s: [1.95, 1, 1] }), part(cyl(13, 15, 22, 22), '#ffb41f', { at: [2, 58, 0] }), part(tube([[8, 66, 0], [8, 84, 0], [12, 88, 0], [20, 88, 0]], 2.6, 16, 10), '#dfe7ee', {}), part(cyl(5, 5, 4, 14), '#7fe0ff', { at: [21, 88, 0], rot: [0, 0, PI / 2], glow: 0.5 }), part(new T.TorusGeometry(26.4, 2, 8, 36), '#e8881a', { at: [30, 27, 0], rot: [0, PI / 2, 0], s: 0.82 })]; for (const x of [-22, 4, 30]) for (const m of [1, -1]) { const z = 26 * Math.sqrt(1 - (x / 53) ** 2); P.push(part(new T.TorusGeometry(8, 2.2, 10, 22), '#8a5a1c', { at: [x, 30, z * m], rot: [0, m > 0 ? x * 0.006 : PI, 0] }), part(ball(7.6, 18), '#8fe8ff', { at: [x, 30, z * m], s: [1, 1, 0.35], glow: 0.7 })); } for (let i = 0; i < 4; i++) P.push(part(ball(8, 12), '#ff7a2f', { at: [-58, 27 + Math.cos(i * PI / 2 + 0.6) * 9, Math.sin(i * PI / 2 + 0.6) * 9], s: [0.3, 1, 1] })); return { parts: P, rough: 0.2, yaw: 0.2 }; },
  lan() { const P = [part(ball(40, 32), ramp(6, 62, '#c81f1f', '#f03a2a', '#ff6a4a'), { at: [0, 30, 0], s: [1, 0.8, 0.85] }), part(ball(7, 16), '#46d07a', { at: [0, 62, 12], glow: 0.3 }), part(ball(8, 16), '#ffc928', { at: [0, 26, 35], s: [1, 0.75, 0.8] }), part(box(52, 11, 10, 3), '#5c1030', { at: [0, 12, 28] })]; for (let i = 0; i < 6; i++) P.push(part(box(6.4, 5, 3, 1), '#ffffff', { at: [-19 + i * 7.6, 15, 33.5] })); for (let i = 0; i < 18; i++) { const a = -0.3 + i * (PI + 0.6) / 17; P.push(part(ball(7, 12), i % 2 ? '#ffffff' : '#ffe9a0', { at: [Math.cos(a) * 41, 8 + Math.abs(Math.sin(i * 1.7)) * 3, Math.sin(a) * 27 - 3] })); } for (const m of [1, -1]) P.push(part(cone(11, 24, 12), '#ffc928', { at: [36 * m, 55, 0], rot: [0, 0, -0.7 * m], s: [1, 1, 0.5] }), part(ball(13.5, 20), '#ffc928', { at: [17 * m, 39, 27], s: [1, 1, 0.6] }), part(ball(9.4, 18), '#ffffff', { at: [17 * m, 39, 33] }), part(ball(6, 16), '#1d0f1c', { at: [17 * m, 39, 39], s: [1, 1, 0.6] }), part(ball(1.9, 8), '#ffffff', { at: [17 * m - 2, 42, 43], glow: 1 })); return { parts: P, rough: 0.35, yaw: 0.15 }; },
  sanho() { return { parts: branch('#ffc21f', 30, 5, 3, 7, 0.25), rough: 0.22, metal: 0.35 }; },
};
export function branch(c, len, r, depth, seed, glow = 0) { // san hô cành
  const P = []; let s = seed; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const go = (p, d, l, w, k) => { const q = p.clone().addScaledVector(d, l); P.push(part(tube([p.toArray(), p.clone().lerp(q, 0.5).add(new V3((R() - 0.5) * 3, 0, (R() - 0.5) * 3)).toArray(), q.toArray()], (t) => w * (1 - t * 0.25), 6, 8), c, { glow }), part(ball(w * 0.86, 10), c, { at: q.toArray(), glow })); if (k) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + R() * 2, e = d.clone().multiplyScalar(1.1).add(new V3(Math.cos(a) * 0.75, 0.15, Math.sin(a) * 0.6)).normalize(); go(q, e, l * (0.62 + R() * 0.2), w * 0.72, k - 1); } };
  go(new V3(0, -3, 0), new V3(0, 1, 0), len, r, depth - 1); return P;
}
export function chestParts() {
  const wood = (y0, y1) => ramp(y0, y1, '#7a3a1a', '#b8622e'), base = [part(box(78, 32, 46, 2.5), wood(0, 32), { at: [0, 16, 0] })], lid = [], s = new T.Shape(); s.absarc(0, 0, 23, 0, PI); s.lineTo(-23, 0);
  const g = new T.ExtrudeGeometry(s, { depth: 74, bevelSize: 1, bevelThickness: 2, bevelSegments: 2, curveSegments: 20 }); g.rotateY(PI / 2); g.translate(-37, 0, 0); lid.push(part(g, wood(-4, 24), {}));
  for (const x of [-27, 27]) { base.push(part(box(8, 34, 49, 1.5), '#ffc928', { at: [x, 16, 0], glow: 0.08 })); const q = new T.TorusGeometry(24, 2, 6, 24, PI); q.rotateY(PI / 2); q.scale(3, 1, 1); lid.push(part(q, '#ffc928', { at: [x, 0, 0], glow: 0.08 })); }
  const gold = []; for (let i = 0; i < 22; i++) gold.push(part(ball(7, 12), i % 3 ? '#ffc21f' : '#ffe37a', { at: [-30 + (i * 37) % 60, 31 + (i % 4), -15 + (i * 23) % 30], glow: 0.6 }));
  return { base: { parts: base, rough: 0.5 }, lid: { parts: lid, rough: 0.5 }, gold: { parts: gold, rough: 0.3 }, lock: { parts: [part(new T.TorusGeometry(5, 1.7, 8, 18, PI), '#dfe7ee', { at: [0, 6, 0] }), part(box(14, 13, 6, 2), '#ff4a3c', {}), part(ball(2.4, 10), '#35151a', { at: [0, 0, 3] })], rough: 0.3 } };
}
export { part, ball, cone, cyl, box, tube, loft, fin, ray, facet, ramp, col, eyeParts, T, V3 };
export function spec(key) { // 'chep,2,1', 'noc', 'foe:map', 'pet:cua', 'item:vang', 'prop:lau'
  const [a, b] = key.split(':');
  if (!b) { const [k, st, v] = a.split(','); return k === 'chep' ? carp(+st, +v) : FISH3[k](); }
  return { foe: FOE3, pet: PET3, item: ITEM3, prop: PROP3 }[a][b]();
}
