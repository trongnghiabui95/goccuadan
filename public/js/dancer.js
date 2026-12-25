// Nhân vật người thật và điệu nhảy ghi từ người thật (Microsoft Rocketbox, giấy phép MIT).
// Mô hình, ảnh và điệu chỉ tải khi có người dùng tới.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const DANCES = [
  ['lac-lu', 'Lắc lư'], ['nhun-nhay', 'Nhún nhảy'], ['tinh-cam', 'Tình cảm'], ['sanh-dieu', 'Sành điệu'], ['chat-choi', 'Chất chơi'],
  ['boc-lua', 'Bốc lửa'], ['quay', 'Quẩy'], ['tinh-nghich', 'Tinh nghịch'], ['tau-hai', 'Tấu hài'], ['quyen-ru', 'Quyến rũ'],
];
// Kỹ năng: tên, số giây
export const SKILLS = [['xoay', 'Xoay vòng', 1.7], ['bat-nhay', 'Bật nhảy', 1.3], ['lon-nhao', 'Lộn nhào', 1.5], ['luot-lui', 'Lướt lùi', 2.4], ['gio-tay', 'Giơ tay', 2.4], ['song-tay', 'Sóng tay', 2.2]];
export const GENDERS = [['nu', 'Nữ'], ['nam', 'Nam'], ['tu-do', 'Tự do']];
// 6 nữ rồi 6 nam; "Tự do" chọn được cả 12
export const PEOPLE = [
  ['nu1', 'Tiệc bốt trắng'], ['nu2', 'Tóc xù váy đen'], ['nu3', 'Áo hai dây tím'], ['nu4', 'Khoác da nâu'], ['nu5', 'Áo thun xám'], ['nu6', 'Áo thun xanh'],
  ['nam1', 'Tóc xù khoác đen'], ['nam2', 'Khoác bò'], ['nam3', 'Áo trùm đầu'], ['nam4', 'Đồ thể thao'], ['nam5', 'Áo đỏ'], ['nam6', 'Sơ mi xanh'],
];
export const peopleOf = (gender) => PEOPLE.map((_, i) => i).filter((i) => gender === 2 || Math.floor(i / 6) === gender);

/** Gói lựa chọn thành một số để gửi qua mạng: người + 16 × giới tính + 64 × màu. */
export const packLook = ({ person, gender, color }) => person + 16 * gender + 64 * color;
export const unpackLook = (n) => ({ person: (n % 16) % PEOPLE.length, gender: ((n >> 4) % 4) % GENDERS.length, color: n >> 6 });

const COLORS = ['#ff5fd2', '#ffc83d', '#3fe0bd', '#ff8a3c', '#b18cff', '#4ab8ff', '#ff6b7d', '#a6e34f'];
export const COLOR_COUNT = COLORS.length;
/** Màu riêng của mỗi người: tên trong chat và vòng sáng dưới chân. */
export const lookColor = (look) => COLORS[unpackLook(look).color % COLORS.length];

const small = matchMedia('(pointer: coarse)').matches;      // điện thoại dùng ảnh nhỏ
const BASE = new URL('../nguoi/', import.meta.url);

/** Tải một lần rồi dùng chung; hỏng thì lần sau được thử lại. */
function once(load) {
  const got = new Map();
  return (id) => {
    if (!got.has(id)) got.set(id, load(id).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => load(id))).catch((e) => { got.delete(id); throw e; }));
    return got.get(id);
  };
}
const get = async (file) => { const r = await fetch(new URL(file, BASE)); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r; };
const joints = once(async () => (await get('khop.json')).json());

/** Một điệu: p = vị trí hông (chia cho chiều cao hông), q = góc xoay từng khớp ở mỗi khung. */
const moves = {};
const loadMove = once(async (id) => {
  const [J, buf] = await Promise.all([joints(''), get(id + '.bin').then((r) => r.arrayBuffer())]);
  const a = new Int16Array(buf), B = J.bones.length * 4, n = (a.length - B) / (B + 3);
  if (!Number.isInteger(n)) throw new Error(id + ' hỏng');
  return (moves[id] = { n, fps: J.fps, p: Float32Array.from(a.subarray(0, n * 3), (v) => v / 8192), q: Float32Array.from(a.subarray(n * 3 + B), (v) => v / 32767) });
});

const texture = async (file, srgb) => {
  const t = await new THREE.TextureLoader().loadAsync(new URL(file, BASE).href);
  t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
/** Mô hình đủ chi tiết, hoặc bản nhẹ ("nu1-x") cho người đứng xa: ít tam giác, bỏ khớp ngón tay, một ảnh duy nhất. */
const loadPerson = once(async (id) => {
  const J = await joints(''), low = id.endsWith('-x');
  const gltf = await new GLTFLoader().loadAsync(new URL(id + '.glb', BASE).href);
  const names = new Set(), s = small ? '-s' : '';
  gltf.scene.traverse((o) => { if (o.isMesh) names.add(o.material.name); });
  const mats = {};
  if (low) mats.nhe = new THREE.MeshStandardMaterial({ map: await texture(`${id}.webp`, true), roughness: 0.66, alphaTest: 0.45, alphaToCoverage: true });
  else {
    const [map, normalMap, hair] = await Promise.all([texture(`${id}${s}.webp`, true), small ? null : texture(`${id}-n.webp`), names.has('hair') ? texture(`${id}-toc${s}.webp`, true) : null]);
    mats.skin = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.68 });
    mats.hair = hair && new THREE.MeshStandardMaterial({ map: hair, roughness: 0.6, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide });
  }
  gltf.scene.traverse((o) => { if (o.isMesh) { o.material = mats[o.material.name]; o.castShadow = !low; o.frustumCulled = false; } });
  const bones = J.bones.map((n) => gltf.scene.getObjectByName(n));
  return { scene: gltf.scene, J, hip: bones[0].position.y, walk: walkCycle(bones, J), skill: skillSet(bones, J) };
});

const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Lên từ a tới b, giữ, rồi xuống từ c tới d. */
const bump = (x, a, b, c, d) => ease((x - a) / (b - a)) * (1 - ease((x - c) / (d - c)));

/** Dựng kỹ năng cho một mô hình, tính một lần khi có người dùng tới. Mặt nhân vật quay về +Z. */
function skillSet(bones, J) {
  const made = {}, B = bones.length, { sin, cos, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  const id = (name) => J.bones.indexOf(name), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
  bones[0].updateWorldMatrix(true, true);
  const rest = bones.map((b) => b ? b.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion()), at = bones.map((b) => b && b.getWorldPosition(new THREE.Vector3()));
  const arm = {}, side = {};
  for (const s of ['L', 'R']) {
    arm[s] = [at[id(s + '_Forearm')].clone().sub(at[id(s + '_UpperArm')]).normalize(), at[id(s + '_Hand')].clone().sub(at[id(s + '_Forearm')]).normalize()];
    side[s] = Math.sign(arm[s][0].x);
  }
  // Mỗi khung: up/low là hướng bắp tay và cẳng tay (x dương là ra phía ngoài), squat là độ nhún, legs là góc từng chân, lean là độ ngả lưng
  const act = {
    xoay(x) {
      const tight = bump(x, 0.12, 0.3, 0.7, 0.88), open = 1 - tight, h = bump(x, 0, 0.12, 0.12, 0.3) * 0.5 + bump(x, 0.75, 0.88, 0.9, 1) * 0.4;
      return { up: () => V(0.35 + open, -0.75 * tight - 0.15, 0.6 * tight + 0.1), low: () => V(open - 0.9 * tight, 0.35 * tight, 0.8 * tight + 0.15), squat: h, legs: (s) => s === 'R' ? [0.5 * tight, 1.1 * tight] : [0, 0], yaw: ease((x - 0.1) / 0.8) * PI * 4 };
    },
    'bat-nhay'(x) {
      const air = Math.max(0, Math.min(1, (x - 0.28) / 0.44)), y = 4 * air * (1 - air), h = bump(x, 0, 0.18, 0.2, 0.3) + bump(x, 0.7, 0.78, 0.8, 1) * 0.8, k = bump(x, 0.22, 0.36, 0.66, 0.85);
      return { up: () => V(0.35 + 0.4 * k, -1 + 2 * k, -0.5 * h), low: () => V(0.2 + 0.4 * k, -1 + 2.1 * k, 0.2 - 0.5 * h), squat: h, legs: () => [0.1 * y, 0.5 * y], spread: 0.55 * y, y: 0.6 * y };
    },
    'lon-nhao'(x) {
      const air = Math.max(0, Math.min(1, (x - 0.25) / 0.5)), y = 4 * air * (1 - air), h = bump(x, 0, 0.17, 0.18, 0.27) * 1.1 + bump(x, 0.73, 0.8, 0.82, 1), t = bump(x, 0.3, 0.42, 0.6, 0.74), k = bump(x, 0.18, 0.3, 0.32, 0.42);
      return { up: () => V(0.3, -1 + 1.9 * k + 0.4 * t, 0.6 * t - 0.5 * h + 0.1), low: () => V(0.1, -1 + 2 * k, 0.5 * t + 0.1), squat: h, legs: () => [1.7 * t, 2.1 * t], y: 0.85 * y, flip: -ease((x - 0.27) / 0.46) * PI * 2 };
    },
    'luot-lui'(x, t) {
      const on = bump(x, 0, 0.1, 0.9, 1), w = t * PI * 2.4, a = -ease(x) * PI * 2;
      const leg = (s) => { const v = sin(w + (s === 'L' ? 0 : PI)); return [0.32 * v * on, (0.12 + 0.75 * Math.max(0, cos(w + (s === 'L' ? 0 : PI))) ** 2) * on]; };
      return { up: (s) => V(0.3, -1, 0.45 * sin(w + (s === 'L' ? PI : 0)) * on), low: (s) => V(0.1, -0.8, 0.55 + 0.4 * sin(w + (s === 'L' ? PI : 0)) * on), squat: 0.18 * on, lean: 0.12 * on, legs: leg, yaw: a, x: 0.6 * (1 - cos(a)), z: 0.6 * sin(a) };
    },
    'gio-tay'(x, t) {
      const on = bump(x, 0, 0.12, 0.86, 1), b = 0.5 + 0.5 * sin(t * PI * 4 - PI / 2);
      return { up: () => V(0.55 + 0.15 * b, -1 + on * (1.35 + 0.5 * b), 0.25), low: () => V(0.15 - 0.2 * b * on, -1 + 2 * on, 0.2), squat: 0.45 * (1 - b) * on, legs: () => [0, 0], lean: -0.06 * on, tilt: 0.1 * sin(t * PI * 2) * on };
    },
    'song-tay'(x, t) {
      const on = bump(x, 0, 0.14, 0.86, 1), wave = (k) => 0.75 * sin(t * PI * 2.2 - k * 1.25) * on;
      return { up: (s) => V(1, -1.3 * (1 - on) + wave(s === 'R' ? 1 : 2), 0.12), low: (s) => V(1, -1.8 * (1 - on) + wave(s === 'R' ? 0 : 3), 0.15), squat: 0.22 * (0.5 + 0.5 * sin(t * PI * 2)) * on, legs: () => [0, 0], tilt: 0.12 * sin(t * PI * 2.2 - 1.9) * on };
    },
  };
  return (name) => made[name] ??= (() => {
    const sec = SKILLS.find((s) => s[0] === name)[2], n = Math.round(sec * J.fps) + 1, q = new Float32Array(n * B * 4), p = new Float32Array(n * 3), go = new Float32Array(n * 5);
    for (let f = 0; f < n; f++) {
      const a = act[name](f / (n - 1), f / J.fps), extra = {}, h = 1.05 * a.squat, lean = (a.lean ?? 0) + 0.45 * a.squat;
      extra[id('Spine1')] = turn(X, lean * 0.6).multiply(turn(Z, a.tilt ?? 0)); extra[id('Spine2')] = turn(X, lean).multiply(turn(Z, (a.tilt ?? 0) * 1.6)); extra[id('Head')] = turn(X, lean * 0.3);
      const body = extra[id('Spine2')];
      for (const s of ['L', 'R']) {
        const [th, kn] = a.legs(s), out = turn(Z, side[s] * (a.spread ?? 0));
        extra[id(s + '_Thigh')] = out.clone().multiply(turn(X, -h - th)); extra[id(s + '_Calf')] = out.clone().multiply(turn(X, h - th + kn)); extra[id(s + '_Foot')] = turn(X, (kn - th) * 0.45);
        const dir = (v) => { v.x *= side[s]; return v.applyQuaternion(body); };
        extra[id(s + '_UpperArm')] = new THREE.Quaternion().setFromUnitVectors(arm[s][0], dir(a.up(s)));
        extra[id(s + '_Forearm')] = new THREE.Quaternion().setFromUnitVectors(arm[s][1], dir(a.low(s)));
      }
      const world = [];
      for (let i = 0; i < B; i++) {
        const up = J.par[i];
        world[i] = extra[i] ? extra[i].clone().multiply(rest[i]) : up < 0 ? rest[i].clone() : world[up].clone().multiply(rest[up].clone().invert()).multiply(rest[i]);
        (up < 0 ? world[i].clone() : world[up].clone().invert().multiply(world[i])).toArray(q, (f * B + i) * 4);
      }
      p.set([0, 1 - (1 - cos(h)) * 0.9, 0], f * 3);
      go.set([a.x ?? 0, a.y ?? 0, a.z ?? 0, a.yaw ?? 0, a.flip ?? 0], f * 5);
    }
    return { n, fps: J.fps, q, p, go };
  })();
}

/** Bước đi một vòng, tính từ tư thế đứng của chính mô hình đó. */
function walkCycle(bones, J) {
  const n = 20, B = bones.length, q = new Float32Array(n * B * 4), p = new Float32Array(n * 3), { sin, cos, max } = Math;
  bones[0].updateWorldMatrix(true, true);
  // bản nhẹ thiếu khớp ngón tay: để góc 0, không ai dùng tới
  const rest = bones.map((b) => b ? b.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion()), at = bones.map((b) => b && b.getWorldPosition(new THREE.Vector3()));
  const id = (name) => J.bones.indexOf(name), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
  const drop = {};                                         // góc hạ tay từ tư thế dang xuống sát người
  for (const s of ['L', 'R']) {
    const d = at[id(s + '_Hand')].clone().sub(at[id(s + '_UpperArm')]), side = Math.sign(d.x);
    drop[s] = turn(Z, -side * (Math.atan2(Math.abs(d.x), -d.y) - 0.16));
  }
  for (let f = 0; f < n; f++) {
    const w = f / n * Math.PI * 2, extra = {};
    for (const [s, o] of [['L', 0], ['R', Math.PI]]) {
      const a = 0.42 * sin(w + o), k = 0.1 + 0.85 * max(0, cos(w + o)) ** 1.5, arm = -0.4 * sin(w + o);
      extra[id(s + '_Thigh')] = turn(X, -a); extra[id(s + '_Calf')] = turn(X, k - a);
      extra[id(s + '_Foot')] = turn(X, (k - a) * 0.45);
      extra[id(s + '_UpperArm')] = turn(X, -arm).multiply(drop[s]);
      extra[id(s + '_Forearm')] = turn(X, -arm - 0.4).multiply(drop[s]);
    }
    const world = [];
    for (let i = 0; i < B; i++) {
      const up = J.par[i];
      world[i] = extra[i] ? extra[i].clone().multiply(rest[i]) : up < 0 ? rest[i].clone() : world[up].clone().multiply(rest[up].clone().invert()).multiply(rest[i]);
      (up < 0 ? world[i].clone() : world[up].clone().invert().multiply(world[i])).toArray(q, (f * B + i) * 4);
    }
    p[f * 3 + 1] = 0.99 - 0.05 * sin(w) ** 2;
  }
  return { n, fps: 21, p, q };
}

const ringGeo = new THREE.RingGeometry(0.3, 0.36, 40), blobGeo = new THREE.CircleGeometry(0.42, 24);
const blobMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false });
const ringMats = new Map();
const ringMat = (c) => ringMats.get(c) ?? ringMats.set(c, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false })).get(c);

/** bare: không kèm bóng và vòng sáng (phòng đông thì vẽ gộp ở scene.js). */
export function makeDancer(look, { bare = false, low = false } = {}) {
  const root = new THREE.Group(), d = { root, look, model: null, seed: 0, key: '', fade: 1, low: null, now: null };
  if (!bare) for (const [g, m, y] of [[blobGeo, blobMat, 0.012], [ringGeo, ringMat(lookColor(look)), 0.016]]) {
    const o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.y = y; root.add(o);
  }
  d.ready = setDetail(d, low);
  return d;
}

/** Đổi giữa bản đủ và bản nhẹ; bản cũ vẫn nhảy cho tới khi bản mới tải xong. */
export async function setDetail(d, low) {
  if (d.low === low) return;
  d.low = low;
  let P;
  try { P = await loadPerson(PEOPLE[unpackLook(d.look).person][0] + (low ? '-x' : '')); } catch (e) { if (d.low === low) d.low = null; return console.warn('Không tải được nhân vật', e); }
  if (d.gone || d.low !== low) return;
  const body = clone(P.scene), bones = [], index = [], skins = [];
  P.J.bones.forEach((n, i) => { const b = body.getObjectByName(n); if (b) { bones.push(b); index.push(i); } });
  body.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  // Da và tóc dùng chung một bộ xương; chỉ tính lại khi tư thế đổi
  const sk = skins[0].skeleton, update = sk.update;
  for (const o of skins) if (o !== skins[0]) { o.skeleton.dispose(); o.skeleton = sk; }
  const m = { body, bones, index, sk, hip: P.hip, walk: P.walk, skill: P.skill, dirty: true };
  sk.update = () => { if (m.dirty) { m.dirty = false; update.call(sk); } };
  body.updateMatrixWorld = () => {};                       // tự cập nhật trong poseDancer, khỏi duyệt mọi khớp mỗi khung hình
  if (!d.now) { d.now = P.walk.q.slice(0, P.J.bones.length * 4); d.from = d.now.slice(); d.nowP = [0, 1, 0]; d.fromP = d.nowP; }
  dropModel(d);
  d.model = m; d.root.add(body);
}
function dropModel(d) { if (d.model) { d.root.remove(d.model.body); d.model.sk.dispose(); d.model = null; } }

/** Bỏ nhân vật: mô hình và ảnh dùng chung nên giữ lại, chỉ xoá phần riêng. */
export function dropDancer(d) { d.gone = true; dropModel(d); }

/** Trộn hai góc xoay gần nhau: cộng thẳng rồi chuẩn hoá, nhanh hơn slerp mà mắt không thấy khác. */
function mix(out, o, a, i, b, j, k) {
  const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -k : k, h = 1 - k;
  const x = a[i] * h + b[j] * s, y = a[i + 1] * h + b[j + 1] * s, z = a[i + 2] * h + b[j + 2] * s, w = a[i + 3] * h + b[j + 3] * s;
  const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  out[o] = x * n; out[o + 1] = y * n; out[o + 2] = z * n; out[o + 3] = w * n;
}

/** Đặt tư thế ở giây t. Đổi điệu thì chuyển dần trong một phần ba giây. */
export function poseDancer(d, dance, t, walking, dt, skill = null) {
  const m = d.model;
  if (!m) return;
  let key = walking ? 'di' : dance, M = walking ? m.walk : moves[dance];
  if (!M) {                                                // điệu chưa tải xong: giữ điệu cũ
    loadMove(dance).catch(() => {});
    if (moves[d.key]) { key = d.key; M = moves[key]; } else { key = 'cho'; M = m.walk; t = 0; }
  }
  if (skill) { key = skill.id; M = m.skill(key); }
  if (key !== d.key) { d.from.set(d.now); d.fromP = d.nowP; d.fade = d.key ? 0 : 1; d.key = key; }
  d.fade = Math.min(1, d.fade + dt / 0.35);
  const w = d.fade * d.fade * (3 - 2 * d.fade), B = d.now.length, now = d.now;
  // Điệu nhảy thì lặp vòng, kỹ năng thì chạy một lượt rồi thôi
  const x = skill ? Math.min(M.n - 1.001, skill.t * M.fps) : ((t + d.seed) * M.fps) % M.n, f = Math.floor(x), k = x - f, a = f * B, b = ((f + 1) % M.n) * B;
  for (let n = 0; n < m.bones.length; n++) {
    const j = m.index[n] * 4;
    mix(now, j, M.q, a + j, M.q, b + j, k);
    if (w < 1) mix(now, j, d.from, j, now, j, w);
    m.bones[n].quaternion.set(now[j], now[j + 1], now[j + 2], now[j + 3]);
  }
  const pa = f * 3, pb = ((f + 1) % M.n) * 3;
  d.nowP = [0, 1, 2].map((i) => { const v = M.p[pa + i] + (M.p[pb + i] - M.p[pa + i]) * k; return w < 1 ? d.fromP[i] + (v - d.fromP[i]) * w : v; });
  m.bones[0].position.set(d.nowP[0] * m.hip, d.nowP[1] * m.hip, d.nowP[2] * m.hip);
  const g = M.go, at = (i) => g[f * 5 + i] + (g[f * 5 + 5 + i] - g[f * 5 + i]) * k;
  if (g) {                                                 // cả người bật lên, xoay, lộn quanh hông
    const flip = at(4); m.body.rotation.set(flip, at(3), 0);
    m.body.position.set(at(0), at(1) + m.hip * (1 - Math.cos(flip)), at(2) - m.hip * Math.sin(flip));
  } else if (m.moved) { m.body.rotation.set(0, 0, 0); m.body.position.set(0, 0, 0); }
  m.moved = !!g;
  d.root.updateWorldMatrix(true, false);
  THREE.Object3D.prototype.updateMatrixWorld.call(m.body, true);
  m.dirty = true;
}

/** Bóng và vòng sáng dưới chân của cả phòng, vẽ gộp hai lần thay vì hai lần mỗi người. */
export function makeMarks(max) {
  const flat = (g) => g.clone().rotateX(-Math.PI / 2);
  const blob = new THREE.InstancedMesh(flat(blobGeo), blobMat, max), ring = new THREE.InstancedMesh(flat(ringGeo), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }), max);
  const M = new THREE.Matrix4(), C = new THREE.Color();
  for (const o of [blob, ring]) { o.frustumCulled = false; o.count = 0; o.setColorAt(0, C); }
  return {
    meshes: [blob, ring],
    draw(list) {
      let n = 0;
      for (const { x, y, z, color } of list) {
        if (n === max) break;
        blob.setMatrixAt(n, M.makeTranslation(x, y + 0.012, z)); ring.setMatrixAt(n, M.makeTranslation(x, y + 0.016, z));
        ring.setColorAt(n, C.set(color)); blob.setColorAt(n, C.set('#fff')); n++;
      }
      blob.count = ring.count = n;
      for (const o of [blob, ring]) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; }
    },
  };
}
