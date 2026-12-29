// Bộ nặn: ghép các khối tròn thành một bề mặt liền (SDF + surface nets), kèm màu và trọng số cử động.
const { hypot, exp, max, min, floor, abs, sqrt, PI, cos, sin } = Math;
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Khối: đoạn thẳng a→b có bán kính ra→rb, bẹp theo trục x bằng sx
export function Shape(k = 0.05) {
  const prims = [], extras = [];
  const S = {
    k, prims, extras, post: null,
    cone(a, b, ra, rb, col, o = {}) { prims.push({ a, b, ra, rb, col: hex(col), sx: 1, head: [0, 0], tail: [0, 0], leg: -1, pat: 1, k: S.k, ...o }); return S; },
    ball(c, r, col, o) { return S.cone(c, [c[0], c[1], c[2] + 1e-4], r, r, col, o); },
    chain(pts, col, o) { for (let i = 1; i < pts.length; i++) S.cone(pts[i - 1].slice(0, 3), pts[i].slice(0, 3), pts[i - 1][3], pts[i][3], col, o); return S; },
    // chi tiết nhỏ ghép rời: ống cong và quả trứng
    tube(pts, col, o = {}) { extras.push({ t: 'tube', pts, col: hex(col), seg: 6, head: 0, tail: 0, leg: -1, pat: 0, ...o }); return S; },
    egg(c, r, col, o = {}) { extras.push({ t: 'egg', c, r, col: hex(col), seg: 8, head: 0, tail: 0, leg: -1, pat: 0, rot: [0, 0, 0], ...o }); return S; },
    both(f) { f(1); f(-1); return S; },
  };
  return S;
}

function dist(q, x, y, z) {
  const px = (x - q.a[0]) / q.sx, py = y - q.a[1], pz = z - q.a[2];
  const bx = (q.b[0] - q.a[0]) / q.sx, by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2];
  const t = max(0, min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  q.t = t;
  return (sqrt((px - bx * t) ** 2 + (py - by * t) ** 2 + (pz - bz * t) ** 2) - (q.ra + (q.rb - q.ra) * t)) * (q.sx < 1 ? q.sx : 1);
}
function field(prims, x, y, z) {
  let d = 1e9;
  for (const q of prims) {
    const e = dist(q, x, y, z), h = max(q.k - abs(d - e), 0) / q.k;
    d = min(d, e) - h * h * q.k * 0.25;
  }
  return d;
}

export function mesh(S, step) {
  const { prims } = S, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of prims) for (const [p, r] of [[q.a, q.ra], [q.b, q.rb]]) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], p[i] - r * 1.1 - step * 3); hi[i] = max(hi[i], p[i] + r * 1.1 + step * 3); }
  const n = lo.map((l, i) => floor((hi[i] - l) / step) + 2), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = field(prims, lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const pos = [], nor = [], col = [], rig = [], idx = [], at = new Int32Array(nx * ny * nz).fill(-1);
  const push = (p, nn, c, r) => { pos.push(...p); nor.push(...nn); col.push(...c); rig.push(...r); };
  const E = step * 0.35, grad = (p) => norm([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += E; b[i] -= E; return field(prims, ...a) - field(prims, ...b); }));
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, u = e & 1, v = (e >> 1) & 1, a = [0, 0, 0]; a[(ax + 1) % 3] = u; a[(ax + 2) % 3] = v;
      const b = [...a]; b[ax] = 1;
      const va = V[id(i + a[0], j + a[1], k + a[2])], vb = V[id(i + b[0], j + b[1], k + b[2])];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb); c++; sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t;
    }
    if (!c) continue;
    let p = [lo[0] + (i + sx / c) * step, lo[1] + (j + sy / c) * step, lo[2] + (k + sz / c) * step], g = grad(p);
    for (let r = 0; r < 2; r++) { const d = max(-step, min(step, field(prims, ...p))) * 0.8; p = p.map((v, m) => v - g[m] * d); g = grad(p); }
    at[id(i, j, k)] = pos.length / 3;
    // màu và trọng số: trung bình theo khối ở gần
    let W = 0, C = [0, 0, 0], pat = 0, head = 0, tail = 0; const legs = [0, 0, 0, 0];
    for (const q of prims) {
      const d = dist(q, ...p), w = exp(-max(d, 0) / (q.k * (q.soft ?? 0.22)) - (q.over ? -2.5 : 0)), t = q.t;
      W += w; for (let m = 0; m < 3; m++) C[m] += q.col[m] * w;
      pat += q.pat * w; head += (q.head[0] + (q.head[1] - q.head[0]) * t) * w; tail += (q.tail[0] + (q.tail[1] - q.tail[0]) * t) * w;
      if (q.leg >= 0) legs[q.leg] += w;
    }
    const L = legs.indexOf(max(...legs));
    let c3 = C.map((v) => v / W), pt = pat / W;
    if (S.flat) { let b = 1e9; for (const q of prims) { const d = dist(q, ...p) - (q.over ? 0.004 : 0); if (d < b) { b = d; c3 = q.col; } } }
    if (S.post) { const o = S.post(p, g, c3, { leg: legs[L] / W, head: head / W, tail: tail / W, pat: pt }); if (o) { c3 = o.col ?? c3; pt = o.pat ?? pt; } }
    push(p, g, [...c3, pt * 255], [L, legs[L] / W * 255, head / W * 255, tail / W * 255]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = V[id(i, j, k)] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const d = [0, 0, 0]; d[ax] = 1; const v1 = V[id(i + d[0], j + d[1], k + d[2])] < 0; if (v0 === v1) continue;
      const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1;
      const q = [at[id(i, j, k)], at[id(i - u[0], j - u[1], k - u[2])], at[id(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])], at[id(i - w[0], j - w[1], k - w[2])]];
      if (q.includes(-1)) continue;
      idx.push(...(v0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
  }
  for (const e of S.extras) {
    // snap: đặt mắt lên đúng mặt da, dò từ bên hông vào
    if (e.snap) { const s = Math.sign(e.c[0]); let x = Math.abs(e.c[0]) + 0.5; for (let q = 0; q < 60; q++) { const d = field(prims, s * x, e.c[1], e.c[2]); if (d < 1e-3 || x < 0) break; x -= d * 0.7; } if (x > 0) e.c[0] = s * (x - e.r[0] * e.snap); }
    const base = pos.length / 3, r4 = [max(0, e.leg), e.leg >= 0 ? 255 : 0, e.head * 255, e.tail * 255], c4 = [...e.col, e.pat * 255], s = e.seg;
    if (e.t === 'tube') {
      const P = e.pts, m = P.length; let up = [0.13, 0.31, 0.94];
      for (let i = 0; i < m; i++) {
        const t = norm(sub(P[min(i + 1, m - 1)], P[max(i - 1, 0)])), a = norm(cross(abs(t[2]) > 0.9 ? [1, 0.2, 0] : up, t)), b = cross(t, a);
        for (let j = 0; j < s; j++) { const g = j / s * 2 * PI, nn = [0, 1, 2].map((q) => a[q] * cos(g) + b[q] * sin(g)); push([0, 1, 2].map((q) => P[i][q] + nn[q] * P[i][3]), nn, c4, r4); }
      }
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < s; j++) { const A = base + i * s + j, B = base + i * s + (j + 1) % s; idx.push(A, B, A + s, B, B + s, A + s); }
    } else {
      const R = s >> 1, [rx, ry, rz] = e.rot;
      const turn = ([x, y, z]) => { [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)]; [x, z] = [x * cos(ry) + z * sin(ry), -x * sin(ry) + z * cos(ry)]; [x, y] = [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz)]; return [x, y, z]; };
      for (let i = 0; i <= R; i++) for (let j = 0; j < s; j++) {
        const a = i / R * PI, b = j / s * 2 * PI, u = [sin(a) * cos(b), cos(a), sin(a) * sin(b)];
        push(turn(u.map((v, q) => v * e.r[q])).map((v, q) => v + e.c[q]), norm(turn(u.map((v, q) => v / e.r[q]))), c4, r4);
      }
      for (let i = 0; i < R; i++) for (let j = 0; j < s; j++) { const A = base + i * s + j, B = base + i * s + (j + 1) % s; idx.push(A, B, A + s, B, B + s, A + s); }
    }
  }
  return { pos, nor, col, rig, idx, n: pos.length / 3 };
}
export { smooth, norm };
