// Nhân vật chibi ghép từ khối đơn giản và các điệu nhảy tính theo nhịp.
import * as THREE from 'three';

export const DANCES = [
  ['lac-lu', 'Lắc lư'], ['disco', 'Disco'], ['robot', 'Robot'], ['song-tay', 'Sóng tay'],
  ['nhay-tung', 'Nhảy tưng'], ['shuffle', 'Shuffle'], ['xoay', 'Xoay vòng'], ['quay', 'Quẩy đầu'],
];

const SKIN = ['#ffd9b8', '#f3bd92', '#d99a6c', '#a86b43'];
const HAIR = ['#2b1a17', '#5a3220', '#e0a53a', '#c4452f', '#3aa88f', '#efe3d2'];
const SHIRT = ['#ff4358', '#ffc83d', '#3fe0bd', '#ff8a3c', '#f6efe2', '#4aa3ff', '#ff86b0', '#9bd64a'];
const PANTS = ['#2d3142', '#6b2737', '#e8dcc5', '#23645a', '#8a4b2a'];

const geo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
  limb: new THREE.CapsuleGeometry(1, 2.4, 4, 10),
  torso: new THREE.CylinderGeometry(0.17, 0.23, 0.46, 16),
  skirt: new THREE.CylinderGeometry(0.2, 0.36, 0.26, 16),
  brim: new THREE.CylinderGeometry(0.3, 0.3, 0.03, 20),
  box: new THREE.BoxGeometry(1, 1, 1),
  ear: new THREE.ConeGeometry(0.1, 0.2, 12),
  band: new THREE.TorusGeometry(0.335, 0.035, 8, 28),
  face: new THREE.SphereGeometry(0.334, 20, 14, Math.PI / 2 - 0.85, 1.7, 1.05, 1.15),
  shadow: new THREE.CircleGeometry(0.42, 20),
};
const mats = new Map();
const mat = (c) => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })).get(c);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.4, depthWrite: false });

let faceMat;
function faceMaterial() {
  if (faceMat) return faceMat;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1d0d08';
  for (const x of [40, 88]) { g.beginPath(); g.ellipse(x, 48, 7, 11, 0, 0, 7); g.fill(); }
  g.fillStyle = '#fff';
  for (const x of [42, 90]) { g.beginPath(); g.arc(x, 44, 2.6, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,80,80,.4)';
  for (const x of [22, 106]) { g.beginPath(); g.ellipse(x, 68, 10, 6, 0, 0, 7); g.fill(); }
  g.fillStyle = '#8c1f2b'; g.beginPath(); g.arc(64, 68, 12, 0, Math.PI); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (faceMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}

export const GENDERS = [['nu', 'Nữ'], ['nam', 'Nam'], ['tu-do', 'Tự do']];
// Mỗi kiểu có bản nữ và bản nam; "Tự do" lấy ngẫu nhiên một trong hai theo bộ màu
export const STYLES = [
  ['Disco', { afro: 1, shades: 1, skirt: 1 }, { afro: 1, shades: 1 }],
  ['Hip hop', { cap: 1, sides: 1 }, { cap: 1 }],
  ['Rock', { sides: 1, shades: 1, dark: 1, skirt: 1 }, { mohawk: 1, dark: 1 }],
  ['Tai mèo', { ears: 1, sides: 1, skirt: 1 }, { ears: 1 }],
  ['Dạ hội', { bun: 1, dress: 1, skirt: 1 }, { bow: 1, suit: 1 }],
  ['Thể thao', { band: 1, pony: 1 }, { band: 1 }],
];

/** Gói lựa chọn thành một số để gửi qua mạng: kiểu + 8 × giới tính + 32 × bộ màu. */
export const packLook = ({ style, gender, color }) => style + 8 * gender + 32 * color;
export const unpackLook = (n) => ({ style: (n % 8) % STYLES.length, gender: (n >> 3) % 4 % GENDERS.length, color: n >> 5 });

export function lookParts(look) {
  const { style, gender, color } = unpackLook(look);
  let s = (color + 1) * 2654435761 >>> 0;
  const pick = (n) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  pick(2);
  const L = { skin: SKIN[pick(4)], hair: HAIR[pick(6)], shirt: SHIRT[pick(8)], pants: PANTS[pick(5)] };
  L.accent = L.shirt;                       // màu tên trong chat, mũ, băng đô
  const form = gender === 2 ? pick(2) : gender;
  Object.assign(L, STYLES[style][1 + form]);
  if (L.dark) { L.shirt = '#2a2226'; L.pants = L.skirt ? L.accent : '#3a3f55'; }
  if (L.dress) L.pants = L.shirt;
  if (L.suit) { L.shirt = '#f6efe2'; L.pants = '#2d3142'; }
  return L;
}
export const lookColor = (look) => lookParts(look).accent;

export function makeDancer(look) {
  const L = lookParts(look);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const add = (parent, g, m, x, y, z, sx = 1, sy = sx, sz = sx) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
  };
  const joint = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };

  const shadow = add(root, geo.shadow, shadowMat, 0, 0.012, 0); shadow.rotation.x = -Math.PI / 2;
  const hips = joint(body, 0, 0.52, 0);
  add(hips, geo.sphere, mat(L.pants), 0, 0, 0, 0.21, 0.15, 0.18);
  if (L.skirt) add(hips, geo.skirt, mat(L.pants), 0, -0.06, 0);
  const chest = joint(hips, 0, 0.06, 0);
  add(chest, geo.torso, mat(L.shirt), 0, 0.2, 0, 1, 1, 0.85);

  const head = joint(chest, 0, 0.46, 0);
  add(head, geo.sphere, mat(L.skin), 0, 0.27, 0, 0.32, 0.31, 0.31);
  const face = new THREE.Mesh(geo.face, faceMaterial()); face.position.y = 0.27; head.add(face);
  const hair = mat(L.hair);
  const accent = mat(L.accent);
  const top = add(head, geo.dome, L.cap ? accent : hair, 0, 0.3, -0.03, 0.355, 0.345, 0.35); top.rotation.x = -0.28;
  if (L.cap) add(head, geo.brim, accent, 0, 0.45, 0.16, 0.95, 1, 1);
  if (L.bun) add(head, geo.sphere, hair, 0, 0.68, -0.08, 0.15);
  if (L.sides) for (const x of [0.3, -0.3]) add(head, geo.limb, hair, x, 0.1, -0.08, 0.09, 0.12, 0.12);
  if (L.mohawk) for (let i = -2; i <= 2; i++) add(head, geo.sphere, accent, 0, 0.62 - Math.abs(i) * 0.05, i * 0.11, 0.06, 0.15, 0.08);
  if (L.afro) for (const [x, y, z] of [[0.2, 0.52, 0], [-0.2, 0.52, 0], [0, 0.6, 0.04], [0.28, 0.32, -0.12], [-0.28, 0.32, -0.12], [0, 0.42, -0.25]]) add(head, geo.sphere, hair, x, y, z, 0.17);
  if (L.ears) for (const d of [1, -1]) { const e = add(head, geo.ear, accent, d * 0.19, 0.68, 0, 1); e.rotation.z = -d * 0.3; }
  if (L.band) { const o = add(head, geo.band, accent, 0, 0.42, -0.01, 1); o.rotation.x = Math.PI / 2 - 0.2; }
  if (L.pony) { add(head, geo.sphere, accent, 0, 0.5, -0.33, 0.07); const o = add(head, geo.limb, hair, 0.12, 0.34, -0.42, 0.1, 0.13, 0.1); o.rotation.z = 0.35; }
  if (L.bow) for (const d of [1, -1]) { const o = add(chest, geo.ear, accent, d * 0.06, 0.4, 0.17, 0.55); o.rotation.z = d * Math.PI / 2; }
  if (L.suit) for (const d of [1, -1]) add(chest, geo.box, mat('#2d3142'), d * 0.13, 0.2, 0.1, 0.12, 0.44, 0.17);
  if (L.shades) for (const x of [-0.12, 0.12]) add(head, geo.box, mat('#1d0d08'), x, 0.31, 0.32, 0.19, 0.11, 0.05);

  const arm = (side) => {
    const s = joint(chest, side * 0.2, 0.38, 0);
    add(s, geo.limb, mat(L.shirt), side * 0.03, -0.1, 0, 0.062);
    const e = joint(s, side * 0.03, -0.22, 0);
    add(e, geo.limb, mat(L.skin), 0, -0.1, 0, 0.052);
    add(e, geo.sphere, mat(L.skin), 0, -0.24, 0, 0.075);
    return [s, e];
  };
  const leg = (side) => {
    const h = joint(hips, side * 0.11, -0.04, 0);
    add(h, geo.limb, L.skirt ? mat(L.skin) : mat(L.pants), 0, -0.11, 0, 0.078, 0.062, 0.078);
    const k = joint(h, 0, -0.22, 0);
    add(k, geo.limb, L.skirt ? mat(L.skin) : mat(L.pants), 0, -0.08, 0, 0.07, 0.056, 0.07);
    add(k, geo.sphere, mat('#f6efe2'), 0, -0.21, 0.04, 0.09, 0.055, 0.14);
    return [h, k];
  };
  // side +1 là phía x dương
  const [aL, eL] = arm(1), [aR, eR] = arm(-1), [lL, kL] = leg(1), [lR, kR] = leg(-1);
  return { root, body, shadow, hips, chest, head, aL, eL, aR, eR, lL, kL, lR, kR };
}

const { sin, cos, abs, max, min, floor, PI } = Math;
const bump = (b) => abs(sin(b * PI));                    // nảy một lần mỗi phách
const snap = (b) => { const f = b - floor(b); return floor(b) + min(1, f * 4) ** 2 * (3 - 2 * min(1, f * 4)); };   // đi nhanh rồi đứng khựng

// Quy ước: a* = [đưa trước, dang ngang], e* = gập khuỷu, l* = [đưa chân trước, dang chân], k* = gập gối
const REST = () => ({ y: 0, x: 0, ry: 0, hipZ: 0, hipX: 0, cx: 0, cy: 0, cz: 0, hx: 0, hy: 0, hz: 0, aL: [0.1, 0.18], aR: [0.1, 0.18], eL: 0.25, eR: 0.25, lL: [0, 0.05], lR: [0, 0.05], kL: 0, kR: 0 });
const crouch = (p, d) => { p.y -= d * 0.16; p.lL[0] += d * 0.8; p.lR[0] += d * 0.8; p.kL += d * 1.6; p.kR += d * 1.6; };

const MOVES = {
  'lac-lu'(p, b) {
    const s = sin(b * PI);
    p.x = s * 0.09; p.hipZ = s * 0.14; p.cz = -s * 0.2; p.hz = s * 0.16;
    p.aL = [0.7 + s * 0.4, 0.3]; p.aR = [0.7 - s * 0.4, 0.3]; p.eL = p.eR = 1.3;
    crouch(p, 0.35 * bump(b));
  },
  disco(p, b) {
    const left = floor(b / 4) % 2 === 0, up = 0.5 + 0.5 * cos(b * PI);
    const hi = [0.15, 0.6 + 2.0 * up], lo = [0.1, 0.75];
    [p.aL, p.aR] = left ? [hi, lo] : [lo, hi];
    [p.eL, p.eR] = left ? [0, 1.7] : [1.7, 0];
    const d = left ? 1 : -1;
    p.hipZ = d * (0.06 + 0.14 * up); p.cz = d * 0.1 * up; p.hy = d * 0.5 * up; p.hx = -0.15 * up;
    crouch(p, 0.3 * bump(b));
  },
  robot(p, b) {
    const s = snap(b), k = floor(s), f = s - k;
    const A = [[1.5, 0.1, 0], [0.1, 1.45, 1.5], [1.5, 0.1, 1.5], [0.1, 1.45, 0]], at = (i) => A[((i % 4) + 4) % 4];
    const mix = (i) => at(k + i).map((v, j) => v + (at(k + i + 1)[j] - v) * f);
    const l = mix(0), r = mix(2);
    p.aL = [l[0], l[1]]; p.eL = l[2]; p.aR = [r[0], r[1]]; p.eR = r[2];
    p.cy = 0.4 * sin(s * PI / 2); p.hy = 0.6 * cos(s * PI / 2);
  },
  'song-tay'(p, b) {
    const w = (o) => sin(b * PI / 2 - o);
    p.aL = [0, 1.55 + 0.55 * w(0)]; p.aR = [0, 1.55 + 0.55 * w(2.2)];
    p.eL = 0.35 + 0.35 * w(0.8); p.eR = 0.35 + 0.35 * w(3);
    p.cz = 0.16 * w(1.1); p.x = 0.07 * w(1.1); p.hz = 0.12 * w(1.6);
    crouch(p, 0.25 * bump(b / 2));
  },
  'nhay-tung'(p, b) {
    const j = bump(b);
    crouch(p, 0.5 * (1 - j)); p.y += j * 0.3;
    p.aL = [0.2, 2.5 + 0.3 * j]; p.aR = [0.2, 2.5 + 0.3 * j]; p.eL = p.eR = 0.3;
    p.lL[1] += 0.18 * j; p.lR[1] += 0.18 * j; p.hx = -0.15 * j;
  },
  shuffle(p, b) {
    const s = sin(b * PI * 2), g = sin(b * PI / 4);
    p.x = 0.3 * g; p.ry = 0.35 * cos(b * PI / 4); p.y = 0.06 * abs(s);
    p.lL = [0.7 * s, 0.05]; p.lR = [-0.7 * s, 0.05]; p.kL = max(0, -s) * 1.1 + 0.1; p.kR = max(0, s) * 1.1 + 0.1;
    p.aL = [-0.8 * s + 0.3, 0.2]; p.aR = [0.8 * s + 0.3, 0.2]; p.eL = p.eR = 1.5; p.cx = 0.12;
  },
  xoay(p, b) {
    const f = (b % 8) / 8, spin = f < 0.5 ? 0 : (f - 0.5) * 2, e = spin * spin * (3 - 2 * spin);
    p.ry = e * PI * 4;
    const out = sin(min(1, spin * 1.1) * PI);
    p.aL = p.aR = [0.5 * (1 - out), 0.4 + 1.1 * out]; p.eL = p.eR = 1.3 * (1 - out);
    p.aL = [...p.aL]; p.lL = [0.5 * out, 0.1]; p.kL = 1.3 * out;
    p.hipZ = (1 - out) * 0.12 * sin(b * PI); p.y = 0.04 * out;
    if (!spin) crouch(p, 0.35 * bump(b));
  },
  quay(p, b) {
    const j = bump(b);
    p.cx = 0.18 + 0.3 * j; p.hx = -0.25 + 0.7 * j; p.hipX = -0.05;
    p.aL = [1.2 + 0.5 * j, 0.35]; p.aR = [2.5 - 0.6 * j, 0.25]; p.eL = 1.4; p.eR = 0.5;
    p.lL = [0.25, 0.16]; p.lR = [-0.2, 0.16]; crouch(p, 0.45 * j);
  },
};

function walkPose(p, b) {
  const s = sin(b * PI * 1.6);
  p.lL = [0.6 * s, 0.03]; p.lR = [-0.6 * s, 0.03]; p.kL = max(0, -s) * 0.9; p.kR = max(0, s) * 0.9;
  p.aL = [-0.5 * s, 0.15]; p.aR = [0.5 * s, 0.15]; p.eL = p.eR = 0.5; p.y = 0.03 * abs(s);
}

/** Đặt tư thế. smooth (0..1) là độ bám, giúp đổi điệu không giật. */
export function poseDancer(d, dance, beat, walking, smooth = 1) {
  const p = REST();
  if (walking) walkPose(p, beat); else (MOVES[dance] ?? MOVES['lac-lu'])(p, beat);
  const to = (o, k, v) => { o[k] += (v - o[k]) * smooth; };
  // xoay cả vòng thì không nội suy, nếu không cuối vòng sẽ quay ngược
  d.body.rotation.y = dance === 'xoay' && !walking ? p.ry : d.body.rotation.y % (PI * 2) + (p.ry - d.body.rotation.y % (PI * 2)) * smooth;
  to(d.body.position, 'y', p.y); to(d.body.position, 'x', p.x);
  to(d.hips.rotation, 'z', p.hipZ); to(d.hips.rotation, 'x', p.hipX);
  to(d.chest.rotation, 'x', p.cx); to(d.chest.rotation, 'y', p.cy); to(d.chest.rotation, 'z', p.cz);
  to(d.head.rotation, 'x', p.hx); to(d.head.rotation, 'y', p.hy); to(d.head.rotation, 'z', p.hz);
  to(d.aL.rotation, 'x', -p.aL[0]); to(d.aL.rotation, 'z', p.aL[1]);
  to(d.aR.rotation, 'x', -p.aR[0]); to(d.aR.rotation, 'z', -p.aR[1]);
  to(d.eL.rotation, 'x', -p.eL); to(d.eR.rotation, 'x', -p.eR);
  to(d.lL.rotation, 'x', -p.lL[0]); to(d.lL.rotation, 'z', p.lL[1]);
  to(d.lR.rotation, 'x', -p.lR[0]); to(d.lR.rotation, 'z', -p.lR[1]);
  to(d.kL.rotation, 'x', p.kL); to(d.kR.rotation, 'x', p.kR);
  d.shadow.scale.setScalar(1 - Math.max(0, d.body.position.y) * 0.9);
}
