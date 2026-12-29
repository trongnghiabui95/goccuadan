// Khung cảnh: từ trạng thái trò chơi dựng ra vườn thú 3D và cho thú, khách đi lại.
import * as THREE from 'three';
import { N, TILE, GATE, SPECIES, ITEMS, RARE } from './data.js';
import { trackAt, TRACK } from './sim.js';
import { Herd, META, uTime, PEOPLE } from './creatures.js';
import { lit, paintLamps, uNight, SIZE } from './light.js';
import { Ground } from './ground.js';
import { Stage } from './props.js';

export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const KIND = { 'cay-xanh': 'cay1', 'cay-thong': 'thong', 'cay-co': 'co1', 'cay-dao': 'dao', 'bui-cay': 'bui', 'bui-hoa': 'buihoa', 'cam-tu-cau': 'camtucau', ghe: 'ghe', den: 'den', 'tuong-da': 'da1', 'dai-phun': 'phun', 'thong-noel': 'noel', 'xe-kem': 'kem', 'quan-nuoc': 'nuoc', 'luu-niem': 'qua', 've-sinh': 'wc', 'nha-nhun': 'nhun', 'san-khau': 'sankhau', 'ngua-go': 'ngua', 'thien-nga': 'ho_tn', 'ga-tau': 'ga', 'vong-quay': 'dq' };
const SCALE = { cay1: 0.85, cay2: 1.05, dao: 1, thong: 0.78, bui: 0.85, buihoa: 0.85, da1: 0.5 };
export const itemKind = (k) => [KIND[k], SCALE[KIND[k]] ?? 1];
const FENCE = { 'thao-nguyen': 'rao_go', rung: 'rao_tre', bang: 'rao_bang', dam: 'rao_dam' };
const mid = (x, w = 1) => (x + w / 2) * TILE;
const SKIN = ['#e0ad88', '#d39a72', '#c68a60', '#edc2a0', '#a87048'], TOP = ['#d5493c', '#3f7fb8', '#e7b83f', '#4d9d66', '#f1ebdd', '#8a5aa8', '#e58a4a', '#2f4058', '#e78fa8', '#6fb8b0', '#ffffff'], LOW = ['#2f3d58', '#3a3634', '#6b5a48', '#54657a', '#22262e', '#8c7a60'], HAIR = ['#17110f', '#241813', '#3a261a', '#1a1a1e', '#5a5550'];

// Bày đồ trong chuồng theo hạt giống của chuồng, nên mỗi lần vào vẫn như cũ
export function furnish(h, sim) {
  const r = rng(h.id * 7919 + 13), P = [], O = [], W = h.w * TILE, H = h.h * TILE, X = h.x * TILE, Z = h.z * TILE, area = h.w * h.h;
  let pool = null;
  if (h.b === 'dam' || (h.b === 'bang' && area >= 16)) { const f = h.b === 'dam' ? 0.31 : 0.2; pool = { x: X + W * (0.5 + (r() - 0.5) * 0.1), z: Z + H * (0.46 + (r() - 0.5) * 0.08), rx: W * f, rz: H * f, ice: h.b === 'bang' }; }
  const put = (k, rad, s = 1, col, edge = 1.2, solid = true) => {
    for (let q = 0; q < 24; q++) {
      const x = X + edge + r() * (W - edge * 2), z = Z + edge + r() * (H - edge * 2);
      if (pool && ((x - pool.x) / (pool.rx + rad)) ** 2 + ((z - pool.z) / (pool.rz + rad)) ** 2 < 1) continue;
      if (O.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + rad + 0.5)) continue;
      const rot = r() * 6.28; P.push([k, x, 0, z, rot, s, col]); if (solid) O.push([x, z, rad]); return [x, z, rot];
    } return null;
  };
  const meat = sim.animalsIn(h).some((a) => SPECIES[a.sp].meat), feeds = [];
  for (let i = 0; i < Math.max(1, Math.round(area / 34)); i++) { const p = put(meat ? 'mang_thit' : 'mang_co', 1.1, 0.95, null, 1.8); if (p) feeds.push(p); }
  put('mang_nuoc', 0.9, 1, null, 1.6);
  const n = (d) => Math.max(1, Math.round(area / d));
  if (h.b === 'thao-nguyen') { for (let i = 0; i < n(26); i++) put('keo', 0.5, [1.05, 0.72, 1.05], '#f4e6a0', 1.6); for (let i = 0; i < n(30); i++) put('co1', 0.35, 0.8 + r() * 0.25, null, 1.3); for (let i = 0; i < n(20); i++) put('da' + (1 + i % 3), 0.75, 0.42 + r() * 0.2, '#e6d3b0'); if (area > 30) put('khuc_go', 1.0, 1); for (let i = 0; i < n(18); i++) put('duongxi2', 0.3, 0.7 + r() * 0.4, null, 0.9, false); }
  if (h.b === 'rung') { for (let i = 0; i < n(15); i++) put(i % 2 ? 'cay1' : 'cay2', 0.5, 0.62 + r() * 0.16, null, 1.5); for (let i = 0; i < n(20); i++) put('co2', 0.35, 0.85 + r() * 0.3, null, 1.2); for (let i = 0; i < n(7); i++) put('duongxi2', 0.3, 0.8 + r() * 0.6, null, 0.8, false); for (let i = 0; i < n(18); i++) put('da' + (1 + i % 3), 0.7, 0.42 + r() * 0.18); put('khuc_go', 1.0, 1); }
  if (h.b === 'bang') { for (let i = 0; i < n(14); i++) put('thongtuyet', 0.45, 0.4 + r() * 0.16, null, 1.2); for (let i = 0; i < n(18); i++) put('bang_tru', 0.7, 0.8 + r() * 0.5); for (let i = 0; i < n(13); i++) put('da_tuyet', 0.75, 0.7 + r() * 0.5); if (area > 24) put('igloo', 1.6, 1, null, 2.4); }
  if (h.b === 'dam') { for (let i = 0; i < 9 + n(4); i++) { const a = r() * 6.28; P.push(['say', pool.x + Math.cos(a) * pool.rx * 1.02, 0, pool.z + Math.sin(a) * pool.rz * 1.02, a, 0.7 + r() * 0.5]); } for (let i = 0; i < n(16); i++) P.push(['sen', pool.x + (r() - 0.5) * pool.rx * 1.2, 0, pool.z + (r() - 0.5) * pool.rz * 1.2, r() * 6, 1]); for (let i = 0; i < n(24); i++) put('co2', 0.35, 0.9 + r() * 0.3, null, 1.2); for (let i = 0; i < n(20); i++) put('da' + (1 + i % 3), 0.7, 0.4 + r() * 0.2); for (let i = 0; i < n(10); i++) put('duongxi2', 0.3, 0.7 + r() * 0.5, null, 0.8, false); }
  return { P, O, pool, feeds };
}

function tuftGeo() {
  const r = rng(3), pos = [], col = [], nor = [], c = (v) => [v, v, v];
  for (let i = 0; i < 11; i++) { const a = r() * 6.28, q = r() * 0.17, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.24 + r() * 0.3, w = 0.022 + r() * 0.012, b = r() * 6.28, dx = Math.cos(b) * w, dz = Math.sin(b) * w, l = 0.06 + r() * 0.16, lx = Math.cos(a) * l, lz = Math.sin(a) * l, A = [x - dx, 0, z - dz], B = [x + dx, 0, z + dz], C = [x - dx * 0.7 + lx * 0.35, h * 0.6, z - dz * 0.7 + lz * 0.35], D = [x + dx * 0.7 + lx * 0.35, h * 0.6, z + dz * 0.7 + lz * 0.35], E = [x + lx, h, z + lz];
    pos.push(...A, ...B, ...C, ...B, ...D, ...C, ...C, ...D, ...E); const lo = c(0.5), m = c(0.92), hi = c(1.25); col.push(...lo, ...lo, ...m, ...lo, ...m, ...m, ...m, ...m, ...hi); for (let k = 0; k < 9; k++) nor.push(0, 1, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// Chỗ ngồi của khách trong từng trò, toạ độ trong khung của món đồ: [x, y, z, hướng]
const TAU = Math.PI * 2, TOA = 2.75;
export function seatAt(k, n, t) {
  if (k === 'nha-nhun') { const a = n * 1.7 + 0.5; return [Math.sin(a) * 0.75, 0.6 + Math.abs(Math.sin(t * 3.1 + n * 1.3)) * 0.75, Math.cos(a) * 0.7, t * 0.5 + n]; }
  if (k === 'ngua-go') { const i = n * 3 % 10, a = t * 0.5 + i / 10 * TAU; return [Math.sin(a) * 1.95, (i % 2 ? 1.0 : 1.22) - 0.68, Math.cos(a) * 1.95, a + Math.PI / 2]; }
  if (k === 'vong-quay') { const i = Math.floor(n / 2) * 3 % 10, a = t * 0.22 + i / 10 * TAU; return [Math.cos(a) * 3.85 + (n % 2 ? 0.24 : -0.24), 5.95 + Math.sin(a) * 3.85 - 1.85, 0.05, 0]; }
  if (k === 'thien-nga') { const a = t * 0.24 + Math.floor(n / 2) * 1.2566, s = n % 2 ? 0.22 : -0.22; return [Math.sin(a) * (2.35 + s), -0.22, Math.cos(a) * (2.35 + s), a + Math.PI / 2]; }
  return null;
}

const EM = new THREE.Matrix4(), BM = new THREE.Matrix4(), BC = new THREE.Color();
export class World {
  constructor(scene, T, props, sim, dense = 1, far = false) {
    this.far = far; this.eye = new THREE.Frustum(); this.ball = new THREE.Sphere(new THREE.Vector3(), 3.2);
    this.scene = scene; this.T = T; this.stage = new Stage(scene, props); this.sim = sim; this.dense = dense; this.fauna = new Map(); this.herds = {}; this.looks = new Map(); this.rides = new Map();
    this.ground = new Ground(T); scene.add(this.ground.mesh);
    // đường từ cổng ra ngoài
    const road = new THREE.Mesh(new THREE.PlaneGeometry(4, 60).rotateX(-Math.PI / 2).translate(GATE.x * TILE + 2, 0.012, SIZE + 30), lit(new THREE.MeshStandardMaterial({ map: T.da.clone(), roughness: 0.85, color: '#d8d0c4' }))); road.material.map.repeat.set(1, 15); road.receiveShadow = true; scene.add(road);
    this.tuft = new THREE.InstancedMesh(tuftGeo(), lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), { wind: 0.16, key: 'co', leaf: 0.6 }), 20000); this.tuft.frustumCulled = false; this.tuft.receiveShadow = true; this.tuft.setColorAt(0, new THREE.Color()); scene.add(this.tuft);
    this.water = new THREE.InstancedMesh(new THREE.CircleGeometry(1.12, 48).rotateX(-Math.PI / 2), this.waterMat(), 60); this.water.frustumCulled = false; this.water.receiveShadow = true; this.water.setColorAt(0, new THREE.Color()); scene.add(this.water);
    const dots = (size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: T.dom, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd89a' })); p.frustumCulled = false; scene.add(p); return p; };
    this.halo = dots(3.6); this.bulbs = dots(0.7);
    // bóng bay của các bé, khói tàu và đèn chụp ảnh
    { const s = new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.18, 1).translate(0, 0.62, 0), g = s.toNonIndexed(), l = new THREE.CylinderGeometry(0.006, 0.006, 0.5, 3).translate(0, 0.16, 0).toNonIndexed(), join = (k, n) => new THREE.BufferAttribute(new Float32Array([...g.attributes[k].array, ...l.attributes[k].array]), n), q = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) q.setAttribute(k, join(k, n)); this.balloon = new THREE.InstancedMesh(q, lit(new THREE.MeshStandardMaterial({ roughness: 0.3 }), { key: 'bong' }), 60); this.balloon.frustumCulled = false; this.balloon.castShadow = true; this.balloon.count = 0; this.balloon.setColorAt(0, new THREE.Color()); scene.add(this.balloon); }
    this.puffs = Array.from({ length: 22 }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.dom, transparent: true, depthWrite: false, opacity: 0 })); p.visible = false; scene.add(p); return { p, t: 9, life: 1 }; });
    this.cars = ['dautau', 'toa0', 'toa1', 'toa2'].map((k) => { const g = this.stage.group(k); g.traverse((m) => { m.castShadow = m.receiveShadow = true; }); g.visible = false; scene.add(g); return g; }); this.carP = 0;
    this.forest = this.makeForest(); this.rebuild();
  }
  waterMat() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; uniform float uT; float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float ice = step(.5, vColor.r), rr = length(vQ) + (n2(vWP.xz * .9) - .5) * .22; float dep = smoothstep(1., .45, rr);
        float rip = n2(vWP.xz * 2.2 + uT * .35) + n2(vWP.xz * 4.1 - uT * .5) * .5;
        vec3 wa = mix(vec3(.16, .36, .27), vec3(.05, .22, .24), dep) * (.82 + .3 * rip); wa += smoothstep(1.12, 1.3, rip) * .16; vec3 ic = mix(vec3(.62, .82, .88), vec3(.30, .60, .70), dep) * (.88 + .2 * n2(vWP.xz * 1.3)); ic += (1. - smoothstep(.0, .035, abs(n2(vWP.xz * .8) - .5))) * .25;
        diffuseColor.rgb = mix(wa, ic, ice); diffuseColor.a = smoothstep(1.02, .94, rr) * mix(.93, .85, ice);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (vColor.r < .5) normal = normalize(normal + .14 * vec3(n2(vWP.xz * 3. + uT * .6) - .5, 0., n2(vWP.xz * 3. + 30. - uT * .6) - .5));`);
    };
    m.customProgramCacheKey = () => 'nuoc'; return lit(m, { key: 'nuoc' });
  }
  makeForest() {
    const r = rng(99), F = [];
    const n = Math.round(230 * this.dense); for (let i = 0; i < n * 3 && F.length < n; i++) { const x = -34 + r() * (SIZE + 68), z = -40 + r() * (SIZE + 64), out = Math.max(-x, x - SIZE, -z, z - SIZE); if (out < 4.4 || (z > SIZE - 4 && Math.abs(x - GATE.x * TILE - 2) < 7) || (z > SIZE + 3 && r() < 0.55)) continue; if (F.some(([, a, b]) => Math.hypot(a - x, b - z) < 2.7)) continue; F.push([['cay1', 'cay2', 'thong', 'cay1', 'bui', 'dao'][Math.floor(r() ** 1.15 * 6)], x, z, r() * 6.28, 0.8 + r() * 0.45]); }
    return F;
  }
  rebuild() {
    const s = this.sim.s, S = this.stage, lamps = [], halo = [], bulb = []; S.begin(); this.ground.update(s);
    S.add('cong', GATE.x * TILE + 2, 0, SIZE - 0.2); lamps.push([GATE.x * TILE - 1, SIZE - 0.2, 6, 0.9], [GATE.x * TILE + 5.1, SIZE - 0.2, 6, 0.9]); halo.push([GATE.x * TILE - 1.1, 3.5, SIZE - 0.2], [GATE.x * TILE + 5.1, 3.5, SIZE - 0.2]);
    for (const [k, x, z, r, q] of this.forest) S.add(k, x, 0, z, r, q);
    for (let i = 0; i < N; i++) { const p = mid(i); S.add('rao_go', p, 0, -0.1); S.add('rao_go', -0.1, 0, p, Math.PI / 2); S.add('rao_go', SIZE + 0.1, 0, p, Math.PI / 2); if (Math.abs(p - GATE.x * TILE - 2) > 3.8) S.add('rao_go', p, 0, SIZE + 0.1); }
    for (const i of s.items) { const [k, q] = itemKind(i.k), w = ITEMS[i.k].w, x = mid(i.x, w), z = mid(i.z, w), r = i.r * Math.PI / 2, v = rng(i.id * 31 + 7), tree = ITEMS[i.k].g === 'cay'; S.add(k, x, 0, z, tree ? v() * 6.28 : r, tree ? q * (0.9 + v() * 0.22) : q); if (i.k === 'den') { lamps.push([x, z, 7.5, 1]); halo.push([x, 2.75, z]); } if (ITEMS[i.k].g === 'dich-vu') { lamps.push([x, z, 6, 0.75]); } if (ITEMS[i.k].g === 'vui') lamps.push([x, z, w * 2.6, 0.95]); if (i.k === 'thong-noel') { lamps.push([x, z, 7, 0.7]); halo.push([x, 5.45, z]); } }
    // phần quay của các trò chơi, đường ray
    const live = new Set(); for (const i of s.items) { if (!['ngua-go', 'vong-quay', 'thien-nga'].includes(i.k)) continue; live.add(i.id); let r = this.rides.get(i.id); if (!r) { r = { root: new THREE.Group(), parts: [] }; const put = (k) => { const g = S.group(k); g.traverse((m) => { m.castShadow = m.receiveShadow = true; }); r.root.add(g); r.parts.push(g); return g; }; if (i.k === 'ngua-go') put('ngua_quay'); if (i.k === 'vong-quay') { put('dq_quay').position.y = 5.95; for (let q = 0; q < 10; q++) put('dq_xe' + q % 5); } if (i.k === 'thien-nga') for (let q = 0; q < 5; q++) put('tn_xe'); this.scene.add(r.root); this.rides.set(i.id, r); } const w = ITEMS[i.k].w; r.k = i.k; r.root.position.set(mid(i.x, w), 0, mid(i.z, w)); r.root.rotation.y = i.r * Math.PI / 2; }
    for (const [id, r] of this.rides) if (!live.has(id)) { this.scene.remove(r.root); this.rides.delete(id); }
    this.rail = this.sim.stations().length > 0; for (const g of this.cars) g.visible = this.rail; if (this.rail) for (let p = 0, n = Math.round(TRACK); p < n; p++) { const [x, z, a] = trackAt((p + 0.5) / n * TRACK); S.add('ray', x, 0, z, a); }
    // chuồng
    this.pens = new Map(); let wn = 0; const m = new THREE.Matrix4(), c = new THREE.Color();
    for (const h of s.habitats) {
      const f = furnish(h, this.sim); this.pens.set(h.id, f); for (const [k, x, y, z, r, q, col] of f.P) S.add(k, x, y, z, r, q, col);
      if (f.pool && wn < 60) { m.makeScale(f.pool.rx, 1, f.pool.rz).setPosition(f.pool.x, 0.03, f.pool.z); this.water.setMatrixAt(wn, m); this.water.setColorAt(wn++, c.setRGB(f.pool.ice ? 1 : 0, 1, 1)); }
      const B = this.sim.beside(h.x, h.z, h.w, h.h), edges = []; for (let i = 0; i < h.w; i++) edges.push([h.x + i, h.z - 1, mid(h.x + i), h.z * TILE + 0.12, Math.PI], [h.x + i, h.z + h.h, mid(h.x + i), (h.z + h.h) * TILE - 0.12, 0]); for (let i = 0; i < h.h; i++) edges.push([h.x - 1, h.z + i, h.x * TILE + 0.12, mid(h.z + i), -Math.PI / 2], [h.x + h.w, h.z + i, (h.x + h.w) * TILE - 0.12, mid(h.z + i), Math.PI / 2]);
      const E = edges.filter((e) => B.some(([a, b]) => a === e[0] && b === e[1])), door = E[Math.floor(E.length / 2)] ?? edges[1];
      for (const e of edges) { S.add(e === door ? 'cong_chuong' : FENCE[h.b], e[2], 0, e[3], e[4]); const cs = Math.cos(e[4]), sn = -Math.sin(e[4]); for (let q = 0; q < 4; q++) { const a = -0.75 + q * 0.5; bulb.push([e[2] + cs * a, (h.b === 'bang' ? 1.02 : 1.22) - 0.1 * Math.sin((q + 0.5) / 4 * Math.PI), e[3] + sn * a]); } }
      for (const e of edges.filter((_, i) => i % 3 === 0)) lamps.push([e[2], e[3], 3, 0.22]);
    }
    this.water.count = wn; this.water.instanceMatrix.needsUpdate = this.water.instanceColor.needsUpdate = true; S.commit(); paintLamps(lamps);
    for (const [p, L] of [[this.halo, halo], [this.bulbs, bulb]]) { p.geometry.dispose(); p.geometry = new THREE.BufferGeometry(); p.geometry.setAttribute('position', new THREE.Float32BufferAttribute(L.length ? L.flat() : [0, -9, 0], 3)); }
    this.grass(); this.version = this.sim.version;
  }
  grass() {
    const M = this.tuft, r = rng(1234), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(); let n = 0;
    const put = (x, z, s, a, b) => { if (n >= 20000) return; q.setFromAxisAngle(up, r() * 6.28); m.compose(p.set(x, 0, z), q, sc.set(s * 1.25, s, s * 1.25)); M.setMatrixAt(n, m); M.setColorAt(n++, c.set(a).lerp(new THREE.Color(b), r())); };
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const w = this.sim.what(x, z), seed = r(); if (w.path || (w.item && ITEMS[w.item.k].g === 'vui')) continue; const b = w.hab?.b; let k, a, e, s = 1;
      if (!b) { k = 3.4 + (seed < 0.3 ? 6 : 0); a = '#59822f'; e = '#86a84a'; s = 0.95; } else if (b === 'thao-nguyen') { k = seed < 0.5 ? 9 : 3; a = '#b9964c'; e = '#e3c678'; s = 1.15; } else if (b === 'rung') { k = 7; a = '#3d7328'; e = '#6fa03a'; s = 1; } else if (b === 'dam') { k = 3.5; a = '#557a34'; e = '#94a84c'; } else continue;
      k = Math.floor(k * this.dense + r()); const P = w.hab && this.pens.get(w.hab.id).pool; for (let i = 0; i < k; i++) { const X = (x + r()) * TILE, Z = (z + r()) * TILE; if (P && ((X - P.x) / P.rx) ** 2 + ((Z - P.z) / P.rz) ** 2 < 1.05) continue; put(X, Z, s * (0.7 + r() * 0.65), a, e); }
    }
    for (let i = 0; i < 2600 * this.dense; i++) { const x = -26 + r() * (SIZE + 52), z = -26 + r() * (SIZE + 52); if ((x > 0 && z > 0 && x < SIZE && z < SIZE) || (z > SIZE && Math.abs(x - GATE.x * TILE - 2) < 2.4)) continue; put(x, z, 0.9 + r() * 0.8, '#59822f', '#86a84a'); }
    M.count = n; M.instanceMatrix.needsUpdate = M.instanceColor.needsUpdate = true;
    // hoa dại rải trên cỏ trống
    if (!this.wild) { const g = new THREE.CircleGeometry(0.055, 5).rotateX(-1.2).translate(0, 0.27, 0); this.wild = new THREE.InstancedMesh(g, lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { wind: 0.2, key: 'hoadai' }), 1600); this.wild.frustumCulled = false; this.wild.setColorAt(0, c); this.scene.add(this.wild); }
    n = 0; for (let i = 0; i < 150; i++) { const x = r() * N, z = r() * N, col = ['#ffffff', '#f7d64a', '#b9a0ee', '#ff9db4'][i % 4]; for (let j = 0; j < 9; j++) { const X = x + (r() - 0.5) * 1.6, Z = z + (r() - 0.5) * 1.6; if (!this.sim.free(Math.floor(X), Math.floor(Z))) continue; q.setFromAxisAngle(up, r() * 6.28); m.compose(p.set(X * TILE, 0, Z * TILE), q, sc.setScalar(0.8 + r() * 0.5)); this.wild.setMatrixAt(n, m); this.wild.setColorAt(n++, c.set(col)); } } this.wild.count = n; this.wild.instanceMatrix.needsUpdate = this.wild.instanceColor.needsUpdate = true;
  }

  // Chỉ vẽ thú và người trong tầm nhìn, nới thêm vài mét cho bóng đổ
  look(cam) { this.eye.setFromProjectionMatrix(EM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.seen = true; }
  sees(x, y, z) { if (!this.seen) return true; this.ball.center.set(x, y + 1, z); return this.eye.intersectsSphere(this.ball); }
  herd(id, need) { let h = this.herds[id]; if (!h || h.cap < need) { if (h) { this.scene.remove(h.mesh); h.mesh.dispose(); } h = this.herds[id] = new Herd(id, Math.ceil(need * 1.5) + 4); h.slot = []; this.scene.add(h.mesh); } return h; }
  scaleOf(a) { return a.age < 3 ? 0.48 + a.age * 0.15 : a.sex === 'm' ? 1.04 : 0.95; }

  animals(dt) {
    const sim = this.sim, hour = sim.hour, night = hour > 20.5 || hour < 5.6, groups = {};
    for (const a of sim.s.animals) {
      const h = sim.hab(a.hab); if (!h) continue; const pen = this.pens.get(h.id); if (!pen) continue; const d = SPECIES[a.sp], X0 = h.x * TILE, Z0 = h.z * TILE, W = h.w * TILE, H = h.h * TILE, size = this.scaleOf(a), rad = d.r * size, mar = Math.min(W, H) * 0.5 - 0.1, edge = Math.min(mar, rad + 0.55);
      let f = this.fauna.get(a.id);
      if (!f || f.hab !== h.id) { const r = rng(a.id * 97 + 5); f = { id: a.id, hab: h.id, x: X0 + edge + r() * (W - 2 * edge), z: Z0 + edge + r() * (H - 2 * edge), ang: r() * 6.28, st: 'idle', t: r() * 4, ph: r() * 9, amp: 0, head: 0, rest: 0, hop: 1 }; this.fauna.set(a.id, f); }
      f.t -= dt; f.rad = rad; f.sp = a.sp;
      if (f.t <= 0) {
        const q = Math.random(); f.goal = null;
        if (night && q < 0.8) { f.st = 'rest'; f.t = 12 + q * 20; } else if (f.st !== 'walk' && q < 0.62) {
          f.st = 'walk'; f.t = 14; let g = null;
          if (Math.random() < (sim.treated(h) ? 0.85 : 0.25) && pen.feeds.length) { const t = pen.feeds[Math.floor(Math.random() * pen.feeds.length)], a2 = t[2] + (Math.random() < 0.5 ? 0 : Math.PI); g = [t[0] + Math.sin(a2) * (1.15 + rad * 0.9), t[1] + Math.cos(a2) * (1.15 + rad * 0.9)]; f.then = 'eat'; } else { f.then = 'idle'; g = d.wade && pen.pool && !pen.pool.ice && Math.random() < 0.6 ? [pen.pool.x + (Math.random() - 0.5) * pen.pool.rx * 1.3, pen.pool.z + (Math.random() - 0.5) * pen.pool.rz * 1.3] : [X0 + edge + Math.random() * (W - 2 * edge), Z0 + edge + Math.random() * (H - 2 * edge)]; }
          f.goal = g;
        } else if (q < 0.8 && !d.meat) { f.st = 'graze'; f.t = 4 + q * 8; } else if (q > 0.93) { f.st = 'rest'; f.t = 9 + q * 9; } else { f.st = 'idle'; f.t = 2 + q * 4; }
      }
      let amp = 0, head = 0, rest = f.st === 'rest' ? 1 : 0;
      if (f.st === 'walk' && f.goal) {
        let dx = f.goal[0] - f.x, dz = f.goal[1] - f.z; const D = Math.hypot(dx, dz);
        if (D < 0.35) { f.st = f.then; f.t = f.then === 'eat' ? 7 : 2; } else {
          dx /= D; dz /= D; for (const [ox, oz, or] of pen.O) { const ex = f.x - ox, ez = f.z - oz, e = Math.hypot(ex, ez), lim = or + rad * 0.8 + 0.5; if (e < lim && e > 0.01) { const k = (lim - e) / lim * 3.2; dx += ex / e * k - ez / e * k * 0.7; dz += ez / e * k + ex / e * k * 0.7; } }
          if (pen.pool && !d.wade) { const P = pen.pool, ex = (f.x - P.x) / (P.rx + rad), ez = (f.z - P.z) / (P.rz + rad), e = Math.hypot(ex, ez); if (e < 1.1 && !P.ice) { const k = (1.1 - e) * 7; dx += ex * k - ez * k * 0.6; dz += ez * k + ex * k * 0.6; } }
          const want = Math.atan2(dx, dz); let da = ((want - f.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; f.ang += Math.max(-1, Math.min(1, da * 2.4)) * dt * 1.7; const v = d.sp * (0.55 + 0.45 * size) * Math.max(0.15, Math.cos(da)); f.x += Math.sin(f.ang) * v * dt; f.z += Math.cos(f.ang) * v * dt; f.ph += v * dt * 4.4 / (META[a.sp].hip[0] * size + 0.12); amp = 0.42;
        }
      } else if (f.st === 'graze') { head = a.sp === 'huou-cao-co' ? -0.12 : a.sp === 'voi' ? 0.12 : a.sp === 'rua' ? 0.35 : 0.85; head += Math.sin(uTime.value * 2.4 + f.ph) * 0.05; } else if (f.st === 'eat') head = a.sp === 'huou-cao-co' ? 0.75 : 0.42 + Math.sin(uTime.value * 3 + f.ph) * 0.06;
      for (const g of this.fauna.values()) if (g !== f && g.hab === f.hab) { const ex = f.x - g.x, ez = f.z - g.z, e = Math.hypot(ex, ez), lim = (rad + g.rad) * 0.95; if (e < lim && e > 0.001) { const k = (lim - e) * dt * 1.5; f.x += ex / e * k; f.z += ez / e * k; } }
      f.x = Math.max(X0 + edge, Math.min(X0 + W - edge, f.x)); f.z = Math.max(Z0 + edge, Math.min(Z0 + H - edge, f.z));
      const k = Math.min(1, dt * 3.5); f.amp += (amp - f.amp) * k; f.head += (head - f.head) * Math.min(1, dt * 2); f.rest += (rest - f.rest) * Math.min(1, dt * 1.6);
      let y = 0; if (pen.pool && !pen.pool.ice) { const e = Math.hypot((f.x - pen.pool.x) / pen.pool.rx, (f.z - pen.pool.z) / pen.pool.rz); y = -META[a.sp].h * (a.sp === 'ca-sau' ? 0.42 : a.sp === 'ha-ma' || a.sp === 'trau' || a.sp === 'capybara' ? 0.45 : a.sp === 'hai-cau' ? 0.3 : a.sp === 'hong-hac' ? 0.13 : 0.1) * Math.max(0, Math.min(1, (0.95 - e) * 3.5)) * size; }
      const id = a.sex === 'f' && META[a.sp + '-cai'] ? a.sp + '-cai' : a.sp; const L = groups[id] ??= []; L.push([f, y, size]); if (a.sp === 'chuot-tui') L.at(-1)[1] = y += Math.abs(Math.sin(f.ph * 0.6)) * f.amp * 1.1 * size; f.y = y; f.size = size; f.rare = a.rare;
    }
    if (this.fauna.size > sim.s.animals.length) { const live = new Set(sim.s.animals.map((a) => a.id)); for (const id of this.fauna.keys()) if (!live.has(id)) this.fauna.delete(id); }
    for (const id in this.herds) if (!this.herds[id].human && !groups[id]) this.herds[id].commit(0);
    for (const id in groups) { const L = groups[id].filter(([f, y]) => this.sees(f.x, y, f.z)), h = this.herd(id, L.length); L.forEach(([f, y, s], i) => { h.vari.array[i] = RARE[f.rare]?.c ?? 0; h.set(i, f.x, y, f.z, f.ang, s, f.ph, f.amp, f.head, f.rest); }); h.commit(L.length); }
  }
  people(dt) {
    const G = {}, t = uTime.value; for (const k of PEOPLE) G[k] = [];
    for (const g of this.sim.guests) {
      let v = this.looks.get(g.id); if (!v) this.looks.set(g.id, v = { px: g.x, pz: g.z, x: g.x, z: g.z, y: 0, ang: g.ang, amp: 0, on: 0 }); v.px += (g.x - v.px) * Math.min(1, dt * 14); v.pz += (g.z - v.pz) * Math.min(1, dt * 14);
      let seat = null, hop = 0; const it = g.use && (g.state === 'train' || g.wait > 0) ? this.sim.s.items.find((i) => i.id === g.use) : null;
      if (it) {
        const d = ITEMS[it.k]; if (d.train && g.state === 'train') { const c = this.cars[1 + Math.floor(g.seat / 6)], q = g.seat % 6, a = c.rotation.y, lx = q % 2 ? 0.27 : -0.27, lz = Math.floor(q / 2) * 0.75 - 0.75; seat = [c.position.x + Math.cos(a) * lx + Math.sin(a) * lz, 0.18, c.position.z - Math.sin(a) * lx + Math.cos(a) * lz, a]; }
        else { const p = seatAt(it.k, g.seat, t); if (p) { const a = it.r * Math.PI / 2, w = d.w; seat = [mid(it.x, w) + Math.cos(a) * p[0] + Math.sin(a) * p[2], p[1], mid(it.z, w) - Math.sin(a) * p[0] + Math.cos(a) * p[2], a + p[3]]; } else if (it.k === 'san-khau') hop = Math.abs(Math.sin(t * 4.4 + g.seed * 9)) * 0.14; }
      }
      v.on += ((seat ? 1 : 0) - v.on) * Math.min(1, dt * 4); if (seat) v.seat = seat; if (!seat && v.on < 0.02) v.on = 0; const S = v.seat, k = v.on; v.x = S && k ? v.px + (S[0] / TILE - v.px) * k : v.px; v.z = S && k ? v.pz + (S[2] / TILE - v.pz) * k : v.pz; v.y = (S && k ? S[1] * k + Math.sin(k * Math.PI) * 0.5 : 0) + hop; v.riding = !!seat;
      const want = seat ? seat[3] : g.face ?? g.ang, da = ((want - v.ang + Math.PI * 9) % (Math.PI * 2)) - Math.PI; v.ang += da * Math.min(1, dt * (seat ? 12 : 7)); v.amp += ((g.walk ? 0.5 : hop ? 0.25 : 0) - v.amp) * Math.min(1, dt * 7); G[g.kind].push([g, v]);
      if (g.type === 'chup-anh' && g.look && Math.random() < dt * 0.35) this.puff(v.x * TILE + Math.sin(v.ang) * 0.4, 1.35, v.z * TILE + Math.cos(v.ang) * 0.4, 'flash');
    }
    // nghệ sĩ trên sân khấu, lái tàu
    const act = (id, kind, x, y, z, ang, amp) => G[kind].push([{ id, seed: Math.abs(id * 0.37) % 1, step: t * 0.75 + id, act: 1 }, { x: x / TILE, y, z: z / TILE, ang, amp }]);
    for (const i of this.sim.s.items) if (i.k === 'san-khau') { const a = i.r * Math.PI / 2, x = mid(i.x, 3), z = mid(i.z, 3), show = this.sim.openNow; if (show) for (let q = -1; q < 2; q++) { const lx = q * 1.25 + Math.sin(t * 0.8) * 0.4, lz = -0.7 + Math.abs(q) * -0.5; act(-i.id * 10 - q - 500, ['vay', 'nam', 'nu'][q + 1], x + Math.cos(a) * lx + Math.sin(a) * lz, 0.78 + Math.abs(Math.sin(t * 4.4 + q)) * 0.12, z - Math.sin(a) * lx + Math.cos(a) * lz, a + Math.sin(t * 2.2 + q) * 0.7, 0.8); } }
    if (this.rail) { const c = this.cars[0], a = c.rotation.y; act(-9001, 'nam', c.position.x - Math.sin(a) * 0.78, 0.62, c.position.z - Math.cos(a) * 0.78, a, 0); }
    // người bán đứng ở quán
    for (const i of this.sim.s.items) { const o = { 'xe-kem': [0.1, -0.75], 'quan-nuoc': [0.2, 0.25], 'luu-niem': [0, 0.35] }[i.k]; if (!o) continue; const r = i.r * Math.PI / 2, w = ITEMS[i.k].w; G.nonla.push([{ id: -i.id, seed: (i.id * 0.37) % 1, step: 0 }, { x: i.x + w / 2 + (Math.cos(r) * o[0] + Math.sin(r) * o[1]) / TILE, z: i.z + w / 2 + (-Math.sin(r) * o[0] + Math.cos(r) * o[1]) / TILE, y: 0, ang: r, amp: 0 }]); }
    if (this.looks.size > this.sim.guests.length + 40) { const live = new Set(this.sim.guests.map((g) => g.id)); for (const id of this.looks.keys()) if (!live.has(id)) this.looks.delete(id); }
    for (const k in G) {
      const L = G[k].filter(([, v]) => this.sees(v.x * TILE, v.y ?? 0, v.z * TILE)), h = this.herd(this.far ? k + '-xa' : k, L.length);
      L.forEach(([g, v], i) => { const s = g.seed, p = (a, q) => a[Math.floor(s * q * 97) % a.length]; if (h.slot[i] !== g.id) { h.slot[i] = g.id; const old = k === 'ong' || k === 'ba'; h.dress(i, p(SKIN, 3), k === 'hocsinh' ? '#f6f4ee' : k === 'vip' ? p(['#e8b93a', '#f4f0e6', '#8f1f3a'], 7) : old ? p(['#8c9aa8', '#a89a80', '#7f6a8a', '#6f8a78'], 7) : p(TOP, 7), k === 'hocsinh' ? '#25406e' : k === 'vip' ? '#17171c' : p(LOW, 11), old ? '#d9d6d0' : p(HAIR, 5)); } h.set(i, v.x * TILE, v.y ?? 0, v.z * TILE, v.ang, k === 'be' ? 0.62 + s * 0.1 : k === 'hocsinh' ? 0.7 + s * 0.08 : k === 'ong' || k === 'ba' ? 0.91 : 0.95 + (s - 0.5) * 0.1, g.step * 8.2 + s * 6, v.amp, g.look ? 0.05 : 0, 0); }); h.commit(L.length);
    }
    let n = 0; const B = this.balloon; for (const g of this.sim.guests) if (g.balloon && n < 60) { const v = this.looks.get(g.id), w = Math.sin(t * 1.3 + g.seed * 20) * 0.12; BM.makeRotationZ(w).setPosition(v.x * TILE + Math.cos(v.ang) * 0.2, v.y + 0.85, v.z * TILE - Math.sin(v.ang) * 0.2); B.setMatrixAt(n, BM); B.setColorAt(n++, BC.set(['#e2483d', '#f2b632', '#3f8fd0', '#e77fa6', '#57a85a'][Math.floor(g.seed * 5)])); } B.count = n; B.instanceMatrix.needsUpdate = B.instanceColor.needsUpdate = true;
  }
  puff(x, y, z, kind) { const q = this.puffs.find((p) => p.t >= p.life); if (!q) return; q.t = 0; q.kind = kind; q.life = kind === 'flash' ? 0.22 : 2.4; q.p.position.set(x, y, z); q.p.material.blending = kind === 'flash' ? THREE.AdditiveBlending : THREE.NormalBlending; q.p.material.color.set(kind === 'flash' ? '#ffffff' : '#f4f1ea'); q.p.visible = true; }
  // Pháo hoa mỗi tối: mỗi quả là một chùm hạt, bay toả rồi rơi, tính hết trong shader
  fireworks(dt) {
    const h = this.sim.hour, on = h > 19.6 && h < 20.8 && this.sim.openNow;
    if (!this.fw) { if (!on) return; this.fw = Array.from({ length: 7 }, () => {
      const n = 230, g = new THREE.BufferGeometry(), d = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); k[i] = Math.random(); } g.setAttribute('position', new THREE.BufferAttribute(d, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, R: { value: 5 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, px: { value: 1 } }, vertexShader: 'attribute float k; uniform float t, R, px; varying float vK, vF; void main(){ float q = 1. - exp(-t * 2.6); vec3 p = position * R * q * (.82 + .18 * k); p.y -= t * t * .85; vK = k; vF = smoothstep(2.6, .9 + k * .6, t) * (t > 1.1 ? .55 + .45 * sin(t * 30. + k * 40.) : 1.); vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = px * (.30 + .16 * k) / -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform vec3 a, b; uniform float t; varying float vK, vF; void main(){ float d = length(gl_PointCoord - .5) * 2.; float s = smoothstep(1., .0, d); vec3 c = mix(a, b, step(.6, vK)); gl_FragColor = vec4((c * 1.5 + vec3(1.) * smoothstep(.5, .0, d) * exp(-t * 2.)) * s, vF * s); }' });
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; this.scene.add(p); return p; }); this.fwT = 0; }
    if (on && (this.fwT -= dt) < 0) { this.fwT = 0.35 + Math.random() * 0.75; const p = this.fw.find((q) => !q.visible); if (p) { const u = p.material.uniforms, C = ['#ff4d5e', '#ffc93c', '#5ad1ff', '#8dff7a', '#ff8ae0', '#ffffff', '#b58cff'], c = this.near ?? { x: SIZE / 2, z: SIZE / 2, d: 40 }, w = Math.min(26, c.d * 0.42), a = Math.random() * TAU, q = Math.sqrt(Math.random()) * w; p.position.set(c.x + Math.cos(a) * q, 9 + Math.random() * 7, c.z + Math.sin(a) * q); u.t.value = 0; u.R.value = 3.6 + Math.random() * 2.6; u.a.value.set(C[Math.floor(Math.random() * 7)]); u.b.value.set(C[Math.floor(Math.random() * 7)]); p.visible = true; this.boom?.(); } }
    for (const p of this.fw) if (p.visible) { const u = p.material.uniforms; u.t.value += dt; u.px.value = this.px ?? 900; if (u.t.value > 2.6) p.visible = false; }
  }
  // Tàu chạy theo luật chơi, vòng quay và đu quay chạy theo đồng hồ hình
  moving(dt) {
    const t = uTime.value, T = this.sim.train;
    if (this.rail) { const d = ((T.p - this.carP + TRACK * 1.5) % TRACK) - TRACK / 2; this.carP = Math.abs(d) > 12 ? T.p : this.carP + d * Math.min(1, dt * 12); this.cars.forEach((g, i) => { const [x, z, a] = trackAt(this.carP + 3.6 - i * TOA); g.position.set(x, 0, z); g.rotation.y = a; }); this.smoke = (this.smoke ?? 0) - dt; if (this.smoke < 0) { this.smoke = T.stop > 0 ? 0.8 : 0.3; const c = this.cars[0], a = c.rotation.y; this.puff(c.position.x + Math.sin(a) * 0.85, 2.15, c.position.z + Math.cos(a) * 0.85, 'smoke'); } }
    for (const r of this.rides.values()) {
      if (r.k === 'ngua-go') r.parts[0].rotation.y = t * 0.5;
      if (r.k === 'vong-quay') { const a = t * 0.22; r.parts[0].rotation.z = a; for (let i = 0; i < 10; i++) { const b = a + i / 10 * TAU; r.parts[i + 1].position.set(Math.cos(b) * 3.85, 5.95 + Math.sin(b) * 3.85, 0); } }
      if (r.k === 'thien-nga') for (let i = 0; i < 5; i++) { const a = t * 0.24 + i * 1.2566; r.parts[i].position.set(Math.sin(a) * 2.35, 0.12 + Math.sin(t * 1.7 + i) * 0.03, Math.cos(a) * 2.35); r.parts[i].rotation.y = a + Math.PI / 2; }
    }
    for (const q of this.puffs) { if (!q.p.visible) continue; q.t += dt; const k = q.t / q.life; if (k >= 1) { q.p.visible = false; continue; } if (q.kind === 'flash') { q.p.scale.setScalar(1.6); q.p.material.opacity = 1 - k; } else { q.p.position.y += dt * 0.9; q.p.scale.setScalar(0.5 + k * 1.7); q.p.material.opacity = 0.5 * (1 - k); } }
  }
  update(dt, move) { if (this.version !== this.sim.version) this.rebuild(); this.moving(dt); this.fireworks(dt); this.animals(move); this.people(dt); this.halo.material.opacity = uNight.value * 0.95; this.bulbs.material.opacity = uNight.value; this.halo.visible = this.bulbs.visible = uNight.value > 0.03; }
}
