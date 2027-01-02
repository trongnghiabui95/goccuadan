// Ngoài hàng rào: rừng, đồng hoa, sân trước cổng, bãi xe có xe ra vào. Và hoa giấy khi có tin vui.
import * as THREE from 'three';
import { TILE, GATE } from './data.js';
import { lit, SIZE } from './light.js';

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const GX = GATE.x * TILE + 2, ROAD = SIZE + 21, LOT = { x0: GX - 44, x1: GX - 13, z0: SIZE + 2.6, z1: ROAD - 3.4 }, YARD = { x0: GX - 12, x1: GX + 12, z0: SIZE + 0.4, z1: ROAD - 3.4 };
const bay = (i) => LOT.x0 + 2.6 + i * 2.9;
const inBox = (x, z, b, m = 0) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
// Chỗ để trống bên ngoài: sân, bãi xe, mặt đường
export const onRail = (x, z) => { const o = Math.max(-x, x - SIZE, -z, z - SIZE); return o > 0 && o < 2.6; };
export const paved = (x, z, m = 0) => inBox(x, z, LOT, m) || inBox(x, z, YARD, m) || Math.abs(z - ROAD) < 3.6 + m;

export class Outside {
  constructor(scene, T, stage, dense, light) {
    this.scene = scene; this.dense = dense; const flat = (x0, x1, z0, z1, map, k, color, y) => { const m = map.clone(); m.repeat.set((x1 - x0) / k, (z1 - z0) / k); m.needsUpdate = true; const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), lit(new THREE.MeshStandardMaterial({ map: m, color, roughness: 0.92 }), { key: 'san' })); p.receiveShadow = true; scene.add(p); };
    flat(-150, SIZE + 150, ROAD - 3.5, ROAD + 3.5, T.nhua, 5, '#ffffff', 0.012); flat(LOT.x0, LOT.x1, LOT.z0, LOT.z1 + 0.2, T.nhua, 5, '#e9e6e2', 0.014);
    flat(YARD.x0, YARD.x1, YARD.z0, YARD.z1 + 0.1, T.gach, 4, '#e8dfd2', 0.016); flat(GX - 2.2, GX + 2.2, SIZE - 0.6, YARD.z1 + 0.1, T.da, 4, '#e9e0d2', 0.024);
    // vạch sơn và bó vỉa
    const L = [], line = (x, z, w, d) => L.push(x, z, w, d); for (let i = 0; i <= 10; i++) line(LOT.x0 + 1.15 + i * 2.9, LOT.z0 + 2.7, 0.12, 5); for (let x = -148; x < SIZE + 150; x += 4.5) if (Math.abs(x - GX) > 4.5) line(x, ROAD, 2.2, 0.14); for (let i = 0; i < 6; i++) line(GX - 2 + i * 0.8, ROAD, 0.42, 6);
    const paint = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), lit(new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), { key: 'san' }), L.length / 4), m = new THREE.Matrix4(); for (let i = 0; i < L.length / 4; i++) paint.setMatrixAt(i, m.makeScale(L[i * 4 + 2], 1, L[i * 4 + 3]).setPosition(L[i * 4], 0.03, L[i * 4 + 1])); paint.receiveShadow = true; paint.frustumCulled = false; scene.add(paint);
    // xe hơi: càng đông khách càng nhiều xe đậu
    this.cars = Array.from({ length: light ? 5 : 10 }, (_, i) => { const g = stage.group('xe' + i % 5); g.traverse((q) => { q.castShadow = q.receiveShadow = true; }); g.visible = false; scene.add(g); const x = bay([8, 6, 9, 4, 7, 5, 2, 3, 1, 0][i]), c = new THREE.CatmullRomCurve3([[-90, ROAD + 1.6], [x - 14, ROAD + 1.6], [x - 6, ROAD + 0.6], [x - 0.6, ROAD - 4.5], [x, LOT.z0 + 7], [x, LOT.z0 + 2.9]].map(([a, b]) => new THREE.Vector3(a, 0, b)), false, 'centripetal'); c.arcLengthDivisions = 300; return { g, c, L: c.getLength(), st: 'xa', s: 0 }; }); this.first = true; this.wait = 0;
    // hoa giấy
    const n = 260, pg = new THREE.PlaneGeometry(0.17, 0.11); this.paper = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); this.paper.frustumCulled = false; this.paper.visible = false; const C = ['#ff5a5f', '#ffd23f', '#4cc9f0', '#80ed99', '#ff9ad5', '#ffffff'].map((c) => new THREE.Color(c)); for (let i = 0; i < n; i++) this.paper.setColorAt(i, C[i % 6]); this.bits = Array.from({ length: n }, () => ({})); this.pt = 9; scene.add(this.paper);
  }
  // Danh sách cây và đồ cố định quanh vườn: [kiểu, x, z, xoay, cỡ, màu]
  plants() {
    const r = rng(99), F = [], cell = new Map(), near = (x, z, d) => { const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [p, q] of cell.get(a + i + ',' + (b + j)) ?? []) if (Math.hypot(p - x, q - z) < d) return true; return false; }, put = (k, x, z, s, c) => { F.push([k, x, z, r() * 6.28, s, c]); const id = Math.floor(x / 4) + ',' + Math.floor(z / 4); cell.has(id) ? cell.get(id).push([x, z]) : cell.set(id, [[x, z]]); };
    const G = ['#ffffff', '#f3ffd0', '#cfe6b4', '#e9f2a0', '#b9d6a8'], want = Math.round(640 * this.dense);
    for (let i = 0, n = 0; i < want * 7 && n < want; i++) {
      const x = -48 + r() * (SIZE + 96), z = -52 + r() * (SIZE + 100), out = Math.max(-x, x - SIZE, -z, z - SIZE); if (out < 4.6 || paved(x, z, 3.4) || r() > Math.min(1, out / 13) || (z > ROAD - 4 && Math.abs(x - GX) < 62)) continue; if (near(x, z, 2.5)) continue;
      const q = r(), far = out > 9; put(q < 0.42 ? (far ? 'cay1x' : 'cay1') : q < 0.74 ? (far ? 'cay2x' : 'cay2') : q < 0.86 ? 'dao' + (far ? 'x' : '') : q < 0.93 ? 'vangx' : 'thong', x, z, 0.85 + r() * 0.5, q < 0.74 ? G[Math.floor(r() * 5)] : null); n++;
    }
    // tầng bụi dưới tán rừng, che bớt gốc cây
    for (let i = 0; i < 520 * this.dense; i++) { const x = -44 + r() * (SIZE + 88), z = -44 + r() * (SIZE + 86), out = Math.max(-x, x - SIZE, -z); if (out < 6.5 || paved(x, z, 2) || near(x, z, 1.1)) continue; put('buix', x, z, 0.9 + r() * 0.8, G[Math.floor(r() * 5)]); }
    // bụi thấp và hoa men theo hàng rào
    for (let i = 0; i < 230 * this.dense; i++) { const e = Math.floor(r() * 4), t = r() * SIZE, d = 1.2 + r() * 3.4, [x, z] = e === 0 ? [-d, t] : e === 1 ? [SIZE + d, t] : e === 2 ? [t, -d] : [t, SIZE + d]; if (paved(x, z, 0.8) || near(x, z, 1.3)) continue; const q = r(); put(q < 0.35 ? 'bui' : q < 0.7 ? 'buihoa' : q < 0.9 ? 'camtucau' : 'duongxi2', x, z, 0.65 + r() * 0.4); }
    // sân trước cổng
    const fix = (k, x, z, a = 0, s = 1) => F.push([k, x, z, a, s]); for (const s of [-1, 1]) {
      fix('quayve', GX + s * 6.6, SIZE + 5, 0); for (let i = 0; i < 3; i++) fix('coc', GX + s * 3.4, SIZE + 4.4 + i * 1.7, Math.PI / 2); for (const z of [2.4, 9, 15.5]) fix('den', GX + s * 10.9, SIZE + z); for (const [x, z] of [[9.4, 11.8], [6, 14.6]]) fix('bonhoa', GX + s * x, SIZE + z); fix('ghe', GX + s * 11, SIZE + 6.6, -s * Math.PI / 2); fix('ghe', GX + s * 11, SIZE + 12, -s * Math.PI / 2);
      for (let i = 0; i < 6; i++) fix('buihoa', GX + s * (3.9 + i * 1.35), SIZE + 1.1, i * 1.3, 0.72);
    }
    for (let i = 0; i < 11; i++) fix(i % 2 ? 'bui' : 'camtucau', LOT.x0 + 1.4 + i * 2.9, LOT.z0 - 0.9, i * 2, 0.7); fix('xebuyt', GX + 21, ROAD - 2.3, Math.PI / 2); fix('bienxe', LOT.x1 + 0.4, LOT.z1 - 0.6); for (const [x, z] of [[17, 5], [25, 9], [34, 5], [16, 12], [40, 11]]) fix('bonhoa', GX + x, SIZE + z, x, 1.15);
    return F;
  }
  lamps() { return [-1, 1].flatMap((s) => [2.4, 9, 15.5].map((z) => [GX + s * 10.9, SIZE + z])); }
  // Đồng hoa: từng vạt một màu, trải khắp phần đất ngoài rào
  meadow(put) { const r = rng(515), C = ['#ffffff', '#ffd23f', '#c39bff', '#ff8fb3', '#ff9a4d', '#ff5d6c']; for (let i = 0; i < 300 * this.dense; i++) { const x = -34 + r() * (SIZE + 68), z = -30 + r() * (SIZE + 66), R = 1.2 + r() * 2.8, c = C[Math.floor(r() * 6)], n = Math.round(10 + R * 9); for (let j = 0; j < n; j++) { const a = r() * 6.28, q = Math.sqrt(r()) * R, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; if ((X > -0.6 && X < SIZE + 0.6 && Z > -0.6 && Z < SIZE + 0.6) || paved(X, Z, 0.3)) continue; put(X, Z, 1.5 + r() * 1.1, c, r() * 6.28); } } }
  confetti(x, y, z, size = 1) { this.pt = 0; this.paper.visible = true; for (const b of this.bits) { const a = Math.random() * 6.283, v = (1.4 + Math.random() * 3.6) * size; Object.assign(b, { x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: (4 + Math.random() * 5.5) * Math.sqrt(size), r: Math.random() * 6, w: 3 + Math.random() * 7, s: (0.8 + Math.random() * 0.6) * size }); } }
  update(dt, guests) {
    if (this.pt < 4.5) { this.pt += dt; const o = this.o ??= new THREE.Object3D(); this.bits.forEach((b, i) => { b.vy = Math.max(-1.5, b.vy - 9.5 * dt); const k = Math.exp(-dt * 1.5); b.vx *= k; b.vz *= k; b.x += b.vx * dt; b.y = Math.max(0.05, b.y + b.vy * dt); b.z += b.vz * dt; if (b.y > 0.06) b.r += b.w * dt; o.position.set(b.x, b.y, b.z); o.rotation.set(b.y > 0.06 ? b.r : Math.PI / 2, b.w, b.r * 0.6); o.scale.setScalar(b.s * Math.min(1, (4.5 - this.pt) * 1.6)); o.updateMatrix(); this.paper.setMatrixAt(i, o.matrix); }); this.paper.instanceMatrix.needsUpdate = true; if (this.pt >= 4.5) this.paper.visible = false; }
    const A = this.cars, want = Math.min(A.length, Math.ceil(guests / 6)); if (this.first) { this.first = false; A.forEach((c, i) => { if (i < Math.max(2, want)) { c.st = 'dau'; c.s = c.L; this.place(c); } }); }
    const busy = A.some((c) => (c.st === 'vao' && c.s < 60) || c.st === 'lui'), here = A.filter((c) => c.st === 'dau' || c.st === 'vao').length; if ((this.wait -= dt) < 0 && !busy) { this.wait = 1.5; if (here < want) { const c = A.find((q) => q.st === 'xa'); if (c) { c.st = 'vao'; c.s = 0; } } else if (here > want + 1 || (!guests && here)) { const c = A.findLast((q) => q.st === 'dau'); if (c) c.st = 'lui'; } }
    for (const c of A) { if (c.st === 'dau' || c.st === 'xa') continue; const left = c.L - c.s; if (c.st === 'vao') { c.s += dt * Math.min(13, 0.6 + left * 0.42); if (left < 0.06) { c.s = c.L; c.st = 'dau'; } } else if (c.st === 'lui') { c.s -= dt * Math.min(3.2, 0.5 + left * 0.8); if (left > 20) { c.st = 'ra'; c.v = 0; } } else { c.v = Math.min(9, c.v + dt * 2.5); c.g.position.x += c.v * dt; c.g.rotation.y += (Math.PI / 2 - c.g.rotation.y) * Math.min(1, dt * 2); c.g.position.z += (ROAD + 1.6 - c.g.position.z) * Math.min(1, dt * 1.2); if (c.g.position.x > SIZE + 110) { c.st = 'xa'; c.g.visible = false; } continue; } this.place(c); }
  }
  place(c) { const u = Math.min(1, Math.max(0, c.s / c.L)), p = c.c.getPointAt(u), t = c.c.getTangentAt(u); c.g.visible = true; c.g.position.set(p.x, 0, p.z); c.g.rotation.y = Math.atan2(t.x, t.z); }
}
