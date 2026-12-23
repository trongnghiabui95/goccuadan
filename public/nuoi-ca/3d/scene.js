// Chất liệu dưới nước và cảnh nền 3D cho từng bể.
import { T, V3, part, build, ball, cone, cyl, box, tube, loft, fin, facet, ramp, roof4, col, branch } from './models.js';

const TAU = Math.PI * 2;
const canvasTex = (cv, srgb) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
function scaleTex() { // vảy cá: phần u gần 1 để trống cho vây
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256);
  for (let i = 26; i > 5; i--) for (let j = -1; j < 14; j++) { const cx = i * 13.4, cy = j * 20 + (i & 1) * 10, g = x.createRadialGradient(cx + 5, cy, 1, cx, cy, 13); g.addColorStop(0, '#fff'); g.addColorStop(0.75, '#f4f0ee'); g.addColorStop(1, '#b9a9a2'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 12.4, 0, TAU); x.fill(); }
  return c;
}
/* thông số dùng chung cho mọi chất liệu */
export const U = { uTime: { value: 0 }, uCau: { value: null }, uCauK: { value: 1 }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uC: { value: new T.Color() }, uRes: { value: new T.Vector2(1, 1) }, uNear: { value: 1000 }, uFar: { value: 2200 }, uFog: { value: 1 }, uRim: { value: new T.Color('#9fe6ff') } };
const WATER = `uniform vec3 uA,uB,uC;uniform vec2 uRes;vec3 water(vec2 p){float y=p.y/uRes.y;vec3 c=y>.5?mix(uB,uA,smoothstep(.5,1.,y)):mix(uC,uB,smoothstep(0.,.5,y));vec2 q=(p/uRes-vec2(.5,1.05))*vec2(uRes.x/uRes.y,1.);return c+(1.-smoothstep(0.,.75,length(q)))*.32*(vec3(1.)-c);}`;
let scales = null, sand = null;
export function setup() {
  U.uCau.value = canvasTex(caustics()); const s = scaleTex(); scales = { map: canvasTex(s, true), bump: canvasTex(s) };
  const n = document.createElement('canvas'); n.width = n.height = 256; const x = n.getContext('2d'), im = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 150 + Math.random() * 105; im.data.set([v, v, v, 255], i * 4); } x.putImageData(im, 0, 0); sand = canvasTex(n);
}
function wet(m, own) { // lắc mình, ánh nước hắt từ trên, viền sáng, chìm dần vào màu nước
  m.userData.u = own;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBend;attribute float aGlow;uniform float uT;varying float vGlow;varying vec3 vWP;varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat bs=sin(uT+aBend.w),bc=cos(uT+aBend.w);transformed+=vec3(aBend.x*bc,aBend.y*bs,aBend.z*bs);vGlow=aGlow;vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uCau;uniform float uTime,uCauK,uNear,uFar,uFog;uniform vec4 uTint;uniform vec3 uRim;varying float vGlow;varying vec3 vWP;varying vec3 vWN;${WATER}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uTint.rgb,uTint.a);')
      .replace('#include <opaque_fragment>', `float ca=texture2D(uCau,vWP.xz*.0034+vec2(uTime*.017,uTime*.011)).a,cb=texture2D(uCau,vWP.xz*.0027-vec2(uTime*.013,-uTime*.016)).a;
outgoingLight+=diffuseColor.rgb*(ca*.55+cb*.55+ca*cb*2.2)*uCauK*smoothstep(-.15,.9,vWN.y)*uFog;
outgoingLight+=uRim*pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.)*(.16+.3*smoothstep(-.2,1.,vWN.y));
outgoingLight+=diffuseColor.rgb*vGlow;
#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'float fd=smoothstep(uNear,uFar,vViewPosition.z)*.94*uFog;gl_FragColor.rgb=mix(gl_FragColor.rgb,water(gl_FragCoord.xy),fd);');
  };
  return m;
}
export function material(o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.32, metalness: o.metal ?? 0.04, envMapIntensity: o.env ?? 0.7 });
  if (o.scales) { m.map = scales.map; m.bumpMap = scales.bump; m.bumpScale = 2.4; }
  return wet(m, { uT: { value: 0 }, uTint: { value: new T.Vector4(1, 1, 1, 0) } });
}
export function envLight(renderer) { // hộp đèn nhỏ để vật liệu có vệt bóng
  const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=normalize(p).y;gl_FragColor=vec4(mix(vec3(.10,.14,.26),vec3(.75,.95,1.1),smoothstep(-.5,.9,y)),1.);}' }));
  s.add(sky); for (const [x, y, z, w, k] of [[0, 40, 6, 26, 9], [-34, 22, 22, 12, 6], [30, 12, 30, 7, 5]]) { const q = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}

/* ---------- cảnh từng bể ---------- */
const LOOK = {
  sen: { a: '#d9fbe0', b: '#3fb9a4', c: '#0e6f74', sand: ['#f0dca4', '#c9a263'], weed: ['#2fa04a', '#9be04f'], sun: '#fff6d8', hemi: ['#d6fff0', '#2f7a6a'] },
  vinh: { a: '#d2f4ff', b: '#2f9fe0', c: '#0f4f9e', sand: ['#f6e4b8', '#cda66c'], weed: ['#168a72', '#5fdcae'], sun: '#ffffff', hemi: ['#d8f2ff', '#2a5fa0'] },
  sanho: { a: '#ccfff4', b: '#1fbdcc', c: '#086f98', sand: ['#fff2cf', '#e4bd86'], weed: ['#1f9f80', '#8ff07a'], sun: '#ffffff', hemi: ['#d8fffa', '#23809a'] },
  tau: { a: '#a9c8f6', b: '#4059b4', c: '#1c1f62', sand: ['#c0afd6', '#75629c'], weed: ['#23808c', '#63d0b8'], sun: '#dfe8ff', hemi: ['#b9c8ff', '#33307a'] },
  cung: { a: '#ffe9bc', b: '#ee7f66', c: '#7a2f6c', sand: ['#ffe2a6', '#d8955f'], weed: ['#c42f5a', '#ffb04a'], sun: '#fff0cc', hemi: ['#ffe6c4', '#8a3f70'] },
  phale: { a: '#ead4ff', b: '#7a4fd8', c: '#22176a', sand: ['#cdb8f4', '#7d5fbe'], weed: ['#2fa8c8', '#9ff8ea'], sun: '#f4e6ff', hemi: ['#e2d0ff', '#4a35a0'] },
  bang: { a: '#f8ffff', b: '#7fd4f2', c: '#2a7ec0', sand: ['#ffffff', '#b8dcf0'], weed: ['#2f90ac', '#8fe6d4'], sun: '#ffffff', hemi: ['#ffffff', '#5fa8d0'] },
  lua: { a: '#ffbe74', b: '#b4343a', c: '#320e32', sand: ['#8a5560', '#472636'], weed: ['#d63f28', '#ffb03c'], sun: '#ffd8a0', hemi: ['#ffc490', '#6a2440'] },
  dem: { a: '#7f98e6', b: '#2f449a', c: '#121a4c', sand: ['#aaa2d4', '#5f5694'], weed: ['#2a8f7a', '#74dcb0'], sun: '#dfe8ff', hemi: ['#a9b8ff', '#25306e'] },
};
export function look(name) { const L = LOOK[name]; for (const [k, u] of [['a', U.uA], ['b', U.uB], ['c', U.uC]]) u.value.set(L[k]).convertLinearToSRGB(); return L; }
const noise = (x, y, z) => Math.sin(x * 1.7 + y * 2.3) * 0.5 + Math.sin(y * 3.1 - z * 1.9 + 1) * 0.3 + Math.sin(z * 2.7 + x * 3.7) * 0.25;
function stone(c, r, sd, sy = 0.8, flat = false) {
  let g = new T.IcosahedronGeometry(1, flat ? 1 : 5); const q = g.attributes.position, v = new V3();
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 + noise(v.x + sd, v.y * 1.2, v.z - sd) * 0.24; q.setXYZ(i, v.x * k * r, v.y * k * r * sy, v.z * k * r); }
  g.computeVertexNormals(); if (!flat) { const N = g.attributes.normal, m = new Map(), key = (i) => [q.getX(i), q.getY(i), q.getZ(i)].map((a) => a.toFixed(2)).join(); for (let i = 0; i < q.count; i++) { const k = key(i), a = m.get(k) || new V3(); a.x += N.getX(i); a.y += N.getY(i); a.z += N.getZ(i); m.set(k, a); } for (let i = 0; i < q.count; i++) { const a = m.get(key(i)); v.copy(a).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
  const lo = new T.Color(c).multiplyScalar(0.55).getStyle(), hi = new T.Color(c).lerp(new T.Color('#ffffff'), 0.25).getStyle(); return [g, ramp(-r * sy, r * sy, lo, c, hi)];
}
const st = (c, r, at, sd = 1, sy, rot) => { const [g, k] = stone(c, r, sd, sy); return part(g, k, { at, rot }); };
const crystal = (c, h, at, rot) => { const g = facet(new T.CylinderGeometry(h * 0.2, h * 0.17, h * 0.72, 6)), t = facet(new T.ConeGeometry(h * 0.2, h * 0.28, 6)); g.translate(0, h * 0.36, 0); t.translate(0, h * 0.86, 0); return [part(g, c, { at, rot, glow: 0.35 }), part(t, new T.Color(c).lerp(new T.Color('#ffffff'), 0.4).getStyle(), { at, rot, glow: 0.45 })]; };
const jar = (at, rot, s = 1) => part(new T.LatheGeometry([[0, 0], [16, 0], [30, 14], [34, 30], [26, 48], [15, 55], [18, 62], [15, 63], [12, 55]].map((p) => new T.Vector2(...p)), 32), (x, y, z, n) => ramp(0, 60, '#8a4522', '#c97440', '#e59a62')(0, y), { at, rot, s });
const shift = (P, at, s = 1, ry = 0) => { const m = new T.Matrix4().compose(new V3(...at), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new V3(s, s, s)), nm = new T.Matrix3().getNormalMatrix(m), v = new V3(); for (const q of P.flat(4)) { for (let i = 0; i < q.p.length; i += 3) { v.fromArray(q.p, i).applyMatrix4(m).toArray(q.p, i); v.fromArray(q.n, i).applyMatrix3(nm).normalize().toArray(q.n, i); } for (let i = 0; i < q.b.length; i++) if (i % 4 < 3) q.b[i] *= s; } return P; };
const tubes = (c, at, s = 1) => [[-14, 0, 32, 9], [12, 6, 42, 10], [0, -10, 58, 11], [22, -8, 26, 8]].map(([x, z, h, r]) => [part(tube([[0, 0, 0], [1, h * 0.5, 0], [0, h, 0]], (t) => r * (0.8 + t * 0.35), 10, 16), ramp(0, h, new T.Color(c).multiplyScalar(0.6).getStyle(), c), { at: [at[0] + x * s, at[1], at[2] + z * s], s }), part(cyl(r * 0.86, r * 0.86, 1, 18), new T.Color(c).multiplyScalar(0.25).getStyle(), { at: [at[0] + x * s, at[1] + (h - 0.4) * s, at[2] + z * s], s }), part(new T.TorusGeometry(r * 0.98, r * 0.24, 8, 20), c, { at: [at[0] + x * s, at[1] + (h - 0.8) * s, at[2] + z * s], rot: [Math.PI / 2, 0, 0], s })]);
const brain = (c, r, at) => { const g = new T.SphereGeometry(r, 48, 32), q = g.attributes.position, v = new V3(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 + 0.05 * Math.sin(v.x * 9 / r + Math.sin(v.y * 7 / r) * 2) * Math.sin(v.z * 9 / r + Math.sin(v.x * 6 / r) * 2); v.multiplyScalar(k); q.setXYZ(i, v.x, v.y * 0.75, v.z); } g.computeVertexNormals(); return part(g, ramp(-r * 0.3, r * 0.8, new T.Color(c).multiplyScalar(0.5).getStyle(), c), { at }); };
const pagoda = (x, z, s, c, r, n = 3) => { const P = []; let y = 0; for (let i = 0; i < n; i++) { const w = (70 - i * 17), h = i ? 48 : 74; P.push(part(box(w * 1.35, h, w * 1.35, 2), c, { at: [0, y + h / 2, 0] })); for (const q of [-1, 0, 1]) P.push(part(box(w * 0.24, h * 0.42, 2, 0.5), '#ffe08a', { at: [q * w * 0.42, y + h * 0.5, w * 0.68], glow: 1.1 })); for (const q of [-1, 1]) P.push(part(cyl(3, 3, h, 10), '#ffcf5a', { at: [q * w * 0.72, y + h / 2, w * 0.76] })); y += h; P.push(roof4(w * 1.25, 34, r, [0, y - 4, 0])); y += 16; } P.push(part(ball(7, 14), '#ffd23e', { at: [0, y + 16, 0], glow: 0.5 }), part(cone(4, 26, 10), '#ffd23e', { at: [0, y + 32, 0], glow: 0.5 })); return shift(P, [x, 0, z], s); };

function terrain(L, w, yOf) {
  const g = new T.PlaneGeometry(w, 2200, 110, 116); g.rotateX(-Math.PI / 2); g.translate(0, 0, -350); const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, yOf(q.getX(i), q.getZ(i))); g.computeVertexNormals();
  const n = q.count, C = new Float32Array(n * 3), a = new T.Color(L.sand[0]), b = new T.Color(L.sand[1]), c = new T.Color(); for (let i = 0; i < n; i++) { c.copy(b).lerp(a, 0.55 + 0.45 * Math.sin(q.getY(i) * 0.12 + q.getX(i) * 0.004)); C.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aBend', new T.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aGlow', new T.BufferAttribute(new Float32Array(n), 1)); const uv = g.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, q.getX(i) / 150, q.getZ(i) / 150);
  const m = material({ rough: 0.95, env: 0.25 }); m.bumpMap = sand; m.bumpScale = 3; const o = new T.Mesh(g, m); o.receiveShadow = true; return o;
}
export function buildScene(name, W, H, D, floorY) {
  const L = look(name), G = new T.Group(), R = rng(name.length * 977 + name.charCodeAt(0)), near = [], far = [], X = W / 2, wide = Math.min(1.35, Math.max(0.8, W / 700));
  const yOf = (x, z) => { const back = Math.max(0, -z - 90); return Math.sin(x * 0.012 + 1) * 5 * Math.min(1, Math.abs(z) / 60) + Math.min(1, back / 200) * (Math.sin(x * 0.006 + z * 0.004) * 26 + Math.sin(x * 0.015 - z * 0.01) * 12) + back * 0.05; };
  const g = (x, z, up = 0) => [x, yOf(x, z) + up, z], span = (z) => X * (D - z) / D; // bề ngang nhìn thấy ở độ sâu z
  G.position.y = floorY; G.add(terrain(L, W * 5 + 2400, yOf));
  const rk = (c, x, z, r, sd, sy) => near.push(st(c, r, g(x, z, r * 0.2), sd, sy));
  // hàng xa
  const row = (n, z, f) => { for (let i = 0; i < n; i++) { const s = span(z) * 1.05, x = -s + (i + 0.25 + R() * 0.5) * 2 * s / n; f(x, z - R() * 90, i); } };
  if (name === 'sen' || name === 'dem') {
    row(7, -260, (x, z, i) => { const h = H * (0.62 + R() * 0.4) - 20; far.push(part(tube([g(x, z), [x + 26, h * 0.4, z], [x - 20, h * 0.75, z], [x, h, z]], 5, 20, 8), '#4fa05a', { bend: (a, b) => [b * 0.02, 0, 0, i] })); far.push(part(ball(70, 24), ramp(h - 8, h + 8, '#2f7a44', '#6fce5a'), { at: [x, h, z], s: [1, 0.08, 0.9], bend: () => [h * 0.02, 0, 0, i] })); });
    const c = name === 'dem' ? '#7a6fd0' : '#e8b088', r = name === 'dem' ? '#4a3fa0' : '#c2503c', P = [part(cyl(13, 16, 120, 20), c, { at: [0, 60, 0] }), part(cone(52, 40, 4), r, { at: [0, 112, 0], rot: [Math.PI, Math.PI / 4, 0] }), part(box(76, 48, 76, 3), c, { at: [0, 146, 0] }), [-1, 0, 1].map((q) => part(box(14, 26, 3, 1), '#ffe08a', { at: [q * 22, 146, 38], glow: 1.4 })), roof4(74, 50, r, [0, 166, 0])]; far.push(shift(P, g(X * 0.42, -330), 1.5 * wide, -0.4)); // chùa Một Cột
    rk('#8fa39a', -X * 0.8, -40, 44, 1); rk('#a8b8a4', -X * 0.8 + 56, -10, 20, 4); near.push(jar(g(-X * 0.3, -50), [0, 0, -0.14]));
    for (const [x, s] of [[-0.8, 1], [-0.32, 0.72], [0.74, 1.1]]) { const y = H / 2 - floorY - 4, px = x * X; near.push(part(ball(76 * s, 30), ramp(y - 6, y + 6, '#2f7a3a', '#6fce4a'), { at: [px, y, -60], s: [1, 0.1, 1] })); for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + k * 0.4, q = 15 - k * 6; near.push(part(ball(11 * s, 12), ramp(y - 30 * s, y, '#fff0f6', '#ff6fa8'), { at: [px + 34 * s + Math.cos(a) * q * s, y - 8 * s, -40 + Math.sin(a) * q * s], rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], s: [0.55, 1.35, 0.3] })); } }
  } else if (name === 'vinh') {
    row(5, -620, (x, z, i) => far.push(st('#7fb48f', 120 * wide, g(x, z, 90), i * 3 + 1, 2.4))); row(4, -330, (x, z, i) => far.push(st('#8a9ab0', 72 * wide, g(x, z, 50), i * 5 + 2, 2.3)));
    rk('#8496b8', -X * 0.8, -50, 56, 2, 1); rk('#9aacc8', -X * 0.8 + 70, -14, 26, 6); near.push(jar(g(-X * 0.26, -30, 18), [0.3, 0.4, 1.35], 0.8), shift(branch('#ff7a5c', 24, 5, 3, 11), g(-X * 0.26 + 70, -56)), shift(branch('#ffb04a', 20, 4, 3, 5), g(X * 0.36, -70)));
  } else if (name === 'sanho') {
    const pal = ['#ff5f8f', '#ffab1f', '#9a5cf4', '#ff7a4a', '#2fd0b0', '#ff8fd0'];
    row(8, -420, (x, z, i) => far.push(i % 3 ? shift(branch(pal[i % 6], 52, 11, 3, i + 3), g(x, z)) : brain(pal[(i + 2) % 6], 70, g(x, z)))); row(8, -220, (x, z, i) => far.push(i % 3 === 1 ? tubes(pal[(i + 1) % 6], g(x, z), 1.5) : i % 3 ? brain(pal[(i + 3) % 6], 38, g(x, z)) : shift(branch(pal[i % 6], 36, 8, 3, i + 9), g(x, z))));
    near.push(shift(branch('#ff4f7f', 34, 8, 3, 21), g(-X * 0.8, -40)), brain('#ffb52e', 32, g(-X * 0.8 + 66, -16)), tubes('#9a5cf4', g(-X * 0.24, -50), 1), shift(branch('#ff8a4c', 22, 5, 3, 8), g(X * 0.28, -60)));
  } else if (name === 'tau') {
    const wood = ramp(-60, 70, '#4a2f3a', '#8a5a4a'), hull = loft([[-190, 72], [-150, 60], [0, 46], [130, 58], [190, 92], [214, 112]], [[-190, 10], [-150, 46], [0, 62], [130, 48], [190, 0], [214, -96]], [[-190, 34], [-120, 56], [0, 64], [130, 48], [190, 16], [214, 2]], 40, 24), S = [part(hull, (x, y) => { const c = wood(x, y); return Math.sin(y * 0.42) > 0.85 ? c.multiplyScalar(0.55) : c; }, {})]; for (let i = 0; i < 6; i++) S.push(part(ball(9, 14), '#ffd98a', { at: [-110 + i * 42, 12, 60 - Math.abs(i - 2.5) * 3], s: [1, 1, 0.4], glow: 1.3 }));
    for (const [x, h] of [[-70, 250], [60, 310]]) { S.push(part(cyl(5, 7, h, 12), '#6a4a4a', { at: [x, h / 2 + 30, 0] }), part(cyl(3, 3, 130, 8), '#6a4a4a', { at: [x, h * 0.86, 0], rot: [0, 0, Math.PI / 2] })); const sg = new T.PlaneGeometry(120, h * 0.55, 14, 14), q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) / 60, v = q.getY(i) / (h * 0.275); q.setZ(i, 26 * (1 - v * v)); q.setX(i, q.getX(i) * (0.72 + 0.28 * -v)); } sg.computeVertexNormals(); S.push(part(sg, (a, b) => col(Math.floor(b / 26) % 2 ? '#d9d0e6' : '#c0566a'), { at: [x, h * 0.58, 6], bend: (a, b, z) => [0, 0, z * 0.16, x] })); } far.push(shift(S, g(X * 0.04, -330, 44), 1.12 * wide, -0.32).map((q) => q)); for (const q of S.flat(3)) { const v = new V3(), a = 0.13; for (let i = 0; i < q.p.length; i += 3) { v.fromArray(q.p, i); const y = v.y - 40; q.p[i] = v.x - y * a; q.p[i + 1] = v.y + (v.x - X * 0.04) * a; } }
    rk('#6f6aa8', -X * 0.82, -40, 46, 3); near.push(jar(g(-X * 0.82 + 74, -26), [0, 0, 0.16], 0.95), jar(g(-X * 0.82 + 128, 2, 14), [0.2, 0.3, 1.4], 0.7), tubes('#3fb4c8', g(X * 0.18, -50), 0.9)); row(5, -700, (x, z, i) => far.push(st('#5a5a9a', 100, g(x, z, 30), i + 2, 1.5)));
  } else if (name === 'cung') {
    far.push(pagoda(X * 0.02, -380, 1.55 * wide, '#d8445a', '#f0a03c'), pagoda(-X * 0.95, -520, 1.2 * wide, '#b83f68', '#e08a48'), pagoda(X * 0.98, -520, 1.2 * wide, '#b83f68', '#e08a48'));
    near.push(shift(branch('#ff4a5c', 30, 7, 3, 31), g(-X * 0.8, -40)), jar(g(-X * 0.3, -50), [0, 0, 0], 1), brain('#ffb52e', 26, g(-X * 0.8 + 62, -10))); for (const x of [-0.52, 0.5]) near.push(part(cyl(7, 9, 90, 14), '#c2324a', { at: g(X * x, -110, 45) }), part(ball(17, 20), '#ff5a3c', { at: g(X * x, -110, 104), s: [1, 0.85, 1], glow: 1.5 }), part(cyl(8, 8, 5, 16), '#ffd23e', { at: g(X * x, -110, 119) }), part(cyl(8, 8, 5, 16), '#ffd23e', { at: g(X * x, -110, 89) }));
  } else if (name === 'phale') {
    const pal = ['#ff7ae0', '#6fdcff', '#a87aff', '#ffa0f0']; row(11, -430, (x, z, i) => far.push(crystal(pal[i % 4], 190 + R() * 200, g(x, z, -20), [R() * 0.3, R() * 3, (R() - 0.5) * 0.5]))); row(8, -220, (x, z, i) => far.push(crystal(pal[(i + 1) % 4], 80 + R() * 90, g(x, z, -8), [0.1, R() * 3, (R() - 0.5) * 0.7])));
    row(10, -340, (x, z, i) => far.push(crystal(pal[(i + 2) % 4], 120 + R() * 130, [x, H * 1.02 - floorY + -H * 0.0 + 20, z], [Math.PI, R() * 3, (R() - 0.5) * 0.3])));
    near.push(crystal('#ff7ae0', 100, g(-X * 0.8, -30, -4), [0, 0.3, 0.25]), crystal('#6fdcff', 72, g(-X * 0.8 + 30, -10, -4), [0, 1, -0.35]), crystal('#a87aff', 54, g(-X * 0.8 - 34, 0, -4), [0.1, 2, 0.5]), crystal('#a87aff', 78, g(-X * 0.24, -60, -4), [0, 0.6, -0.12]), crystal('#6fdcff', 58, g(X * 0.3, -50, -4), [0, 1.4, 0.24]));
  } else if (name === 'bang') {
    row(6, -480, (x, z, i) => { const [k, c] = stone('#c4ecfb', 110 * wide, i + 3, 1.6, true); far.push(part(facet(k), c, { at: g(x, z, 40), glow: 0.1 })); }); row(5, -280, (x, z, i) => { const [k, c] = stone('#ffffff', 90, i * 2 + 1, 1.3, true); far.push(part(facet(k), c, { at: [x, H - 20, z], s: [1.4, 1, 1], glow: 0.15 })); });
    for (const [x, z, r, sd] of [[-0.8, -40, 50, 2], [-0.8 + 80 / X, -8, 26, 5], [0.3, -60, 28, 8]]) { const [k, c] = stone('#a8e2fa', r, sd, 1, true); near.push(part(facet(k), c, { at: g(x * X, z, r * 0.3), glow: 0.2 })); } near.push(crystal('#d9f8ff', 76, g(-X * 0.26, -50, -4), [0, 0.4, 0.15]), crystal('#b4ecff', 50, g(-X * 0.26 + 24, -36, -4), [0, 1, -0.3]));
  } else { // núi lửa
    const cn = new T.CylinderGeometry(58, 330, 330, 60, 24, true), q = cn.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), u = (y + 165) / 330, k = (0.62 + 0.38 * (1 - u) * (1 - u) + u * 0.38) * (1 + 0.05 * Math.sin(a * 9 + y * 0.03)); q.setXYZ(i, x * k, y, z * k); } cn.computeVertexNormals();
    const vx = X * 0.16, flow = (a, y) => Math.max(0, Math.sin(a * 5 + Math.sin(y * 0.022) * 0.7 + 0.7)) ** 8; const f = part(cn, (x, y, z) => { const a = Math.atan2(z + 420, x - vx), k = flow(a, y); return new T.Color('#4a2434').lerp(new T.Color('#ff7a1c'), Math.min(1, k * 1.5)); }, { at: [vx, 160, -420] }); for (let i = 0; i < f.l.length; i++) f.l[i] = flow(Math.atan2(f.p[i * 3 + 2] + 420, f.p[i * 3] - vx), f.p[i * 3 + 1]) * 2.4; far.push(f, part(cyl(56, 56, 4, 40), '#ffb02e', { at: [vx, 322, -420], glow: 2.5 })); far.push(part(new T.TorusGeometry(58, 9, 10, 40), '#5a2a34', { at: [vx, 326, -420], rot: [Math.PI / 2, 0, 0] }));
    row(6, -640, (x, z, i) => far.push(st('#5a2c40', 110, g(x, z, 20), i + 1, 1.4))); rk('#6b4452', -X * 0.8, -40, 50, 7); rk('#80505c', -X * 0.8 + 66, -8, 26, 3); near.push(tubes('#ff6a2c', g(-X * 0.26, -50), 1), shift(branch('#ffb52e', 24, 5, 3, 14, 0.3), g(-X * 0.26 + 64, -36)));
    for (let i = 0; i < 9; i++) near.push(part(ball(8 + R() * 10, 12), '#ff7a1c', { at: g((R() * 2 - 1) * X, -90 - R() * 80, -3), s: [2, 0.25, 1], glow: 2 }));
  }
  // rong
  const weed = [], nw = Math.round(W / 58); for (let i = 0; i < nw; i++) { const cx = (((i * 0.618) % 1) * 2 - 1) * X * 1.1, z = i % 6 === 0 ? 46 : -60 - R() * 240, px = cx > X - 130 && z > -90 ? cx - 170 : cx; for (let k = 0; k < 4; k++) { const x = px + (R() - 0.5) * 34, zz = z + (R() - 0.5) * 24, h = (z > 0 ? 40 : 60) + R() * 75, b = yOf(x, zz) - 3, q = (R() - 0.5) * 24, c = L.weed; const s = part(tube([[x, b, zz], [x + q * 0.4, b + h * 0.35, zz], [x - q * 0.5, b + h * 0.7, zz], [x + q, b + h, zz]], (t) => 5 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)), 16, 6), ramp(b, b + h, c[0], c[1]), { s: [1, 1, 1], bend: (a, y) => { const u = Math.max(0, y - b) / 100; return [u * u * 17, 0, u * u * 9, i + k * 0.4 - y * 0.012]; } }); weed.push(s); } }
  for (let i = 0; i < 26; i++) { const x = (R() * 2 - 1) * X * 1.2, z = 90 - R() * 260; near.push(part(ball(2.5 + R() * 5, 8), L.sand[R() > 0.5 ? 1 : 0], { at: g(x, z), s: [1.3, 0.6, 1] })); }
  const mk = (P, o, shadow) => { if (!P.length) return null; const m = new T.Mesh(build(P), material(o)); if (o.two) m.material.side = T.DoubleSide; m.castShadow = shadow; m.receiveShadow = shadow; G.add(m); return m; };
  const A = mk(near, { rough: 0.62 }, true), B = mk(far, { rough: 0.95, env: 0.4, two: true }, false), C = mk(weed, { rough: 0.45 }, true);
  // mặt nước nhìn từ dưới lên
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, uSun: { value: new T.Color(L.sun) } }, vertexShader: 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform sampler2D uCau;uniform float uTime,uNear;uniform vec3 uSun;varying vec3 w;varying float d;void main(){float a=texture2D(uCau,w.xz*.0021+uTime*.012).a,b=texture2D(uCau,w.xz*.0029-uTime*.015).a;float k=(a*.6+b*.6+a*b*2.)*.75+.1;gl_FragColor=vec4(uSun,k*(1.-smoothstep(uNear,uNear+950.,d)));}' });
  const sf = new T.Mesh(new T.PlaneGeometry(W * 4 + 2000, 1500), sm); sf.rotation.x = Math.PI / 2; sf.position.set(0, H / 2 - floorY + 14, -640); G.add(sf);
  // tia nắng
  const rays = []; const bt = new T.CanvasTexture(beam()); for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.PlaneGeometry(90 + (i % 3) * 60, H * 1.5), new T.MeshBasicMaterial({ map: bt, color: L.sun, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false })); m.position.set((i / 6 * 2 - 1) * X * 1.2 + 60, H * 0.42 - floorY - 60, -60 - (i % 4) * 90); m.rotation.z = -0.26; m.userData.x = m.position.x; rays.push(m); G.add(m); }
  // đàn cá xa
  const sch = []; for (let s = 0; s < 2; s++) { const P = []; for (let i = 0; i < 9; i++) P.push(part(ball(9, 10), L.b, { at: [(i * 37) % 120 - 60, (i * 53) % 90 - 45, (i * 29) % 80], s: [1.5, 0.6, 0.4], bend: (x) => [0, 0, 2, i] }), part(cone(6, 11, 6), L.b, { at: [(i * 37) % 120 - 76, (i * 53) % 90 - 45, (i * 29) % 80], rot: [0, 0, -Math.PI / 2], s: [1, 1, 0.3], bend: () => [0, 0, 5, i] })); const m = new T.Mesh(build(P), material({ rough: 0.4 })); m.rotation.y = s ? Math.PI : 0; sch.push(m); G.add(m); }
  G.userData.tick = (t) => {
    for (const m of [A, B, C]) if (m) m.material.userData.u.uT.value = t * 1.15;
    rays.forEach((r, i) => { r.position.x = r.userData.x + Math.sin(t * 0.2 + i * 2) * 40; r.material.opacity = 0.16 + 0.11 * Math.sin(t * 0.45 + i * 1.7); });
    sch.forEach((m, i) => { const r = span(-340) + 150, p = ((t * (22 + i * 9) + i * 500) % (2 * r)) - r; m.position.set(i ? -p : p, H * (0.45 + i * 0.16) + Math.sin(t * 0.4 + i) * 16, -330 - i * 60); m.material.userData.u.uT.value = t * 9; });
  };
  G.userData.look = L; return G;
}
export function backdrop() { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: WATER + 'void main(){gl_FragColor=vec4(water(gl_FragCoord.xy),1.);}' })); m.frustumCulled = false; m.renderOrder = -10; return m; }
