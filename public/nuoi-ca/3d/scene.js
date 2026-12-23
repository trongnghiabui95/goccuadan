// Chất liệu dưới nước và cảnh nền 3D cho từng bể.
import { T, V3, part, build, ball, cone, cyl, box, tube, loft, fin, facet, ramp, ray, col, branch } from './models.js';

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
// vân đá, vết loang, rãnh tối: chỉ dùng cho cảnh tĩnh vì được vẽ một lần rồi giữ lại
const PAINT = `float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.5+vn(p*2.03)*.26+vn(p*4.1)*.15+vn(p*8.3)*.09;}
vec3 nudge(vec3 n,float h,float k){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-k*g);}`;
function wet(m, own, paint) { // lắc mình, ánh nước hắt từ trên, viền sáng, chìm dần vào màu nước
  m.userData.u = own;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBend;attribute float aGlow;uniform float uT;varying float vGlow;varying vec3 vWP;varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat bs=sin(uT+aBend.w),bc=cos(uT+aBend.w);transformed+=vec3(aBend.x*bc,aBend.y*bs,aBend.z*bs);vGlow=aGlow;vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uCau;uniform float uTime,uCauK,uNear,uFar,uFog;uniform vec4 uTint;uniform vec3 uRim;varying float vGlow;varying vec3 vWP;varying vec3 vWN;${WATER}${paint ? PAINT : ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uTint.rgb,uTint.a);')
      .replace('#include <opaque_fragment>', `float ca=texture2D(uCau,vWP.xz*.0034+vec2(uTime*.017,uTime*.011)).a,cb=texture2D(uCau,vWP.xz*.0027-vec2(uTime*.013,-uTime*.016)).a;
outgoingLight+=diffuseColor.rgb*(ca*.55+cb*.55+ca*cb*2.2)*uCauK*smoothstep(-.15,.9,vWN.y)*uFog;
outgoingLight+=uRim*pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.)*(.16+.3*smoothstep(-.2,1.,vWN.y));
outgoingLight+=diffuseColor.rgb*vGlow;
#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'float fd=smoothstep(uNear,uFar,vViewPosition.z)*.94*uFog;gl_FragColor.rgb=mix(gl_FragColor.rgb,water(gl_FragCoord.xy),fd);');
    if (paint) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat pf=fb(vWP*.035),pg=fb(vWP*.12+7.);diffuseColor.rgb*=mix(.62,1.5,smoothstep(.24,.74,pf*.6+pg*.4));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.86,1.18),smoothstep(.45,.75,vn(vWP*.02+3.))*.55);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=nudge(normal,(pf*2.+pg)*5.,PAINTK);'.replace('PAINTK', paint.toFixed(2)));
  };
  m.customProgramCacheKey = () => 'wet' + (paint || 0);
  return m;
}
export function material(o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.32, metalness: o.metal ?? 0.04, envMapIntensity: o.env ?? 0.7 });
  if (o.scales) { m.map = scales.map; m.bumpMap = scales.bump; m.bumpScale = 2.4; }
  return wet(m, { uT: { value: 0 }, uTint: { value: new T.Vector4(1, 1, 1, 0) } }, o.paint);
}
export function envLight(renderer) { // hộp đèn nhỏ để vật liệu có vệt bóng
  const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=normalize(p).y;gl_FragColor=vec4(mix(vec3(.10,.14,.26),vec3(.75,.95,1.1),smoothstep(-.5,.9,y)),1.);}' }));
  s.add(sky); for (const [x, y, z, w, k] of [[0, 40, 6, 26, 9], [-34, 22, 22, 12, 6], [30, 12, 30, 7, 5]]) { const q = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}

/* ---------- cảnh từng bể ---------- */
const LOOK = { // a, b, c: màu nước từ mặt xuống đáy; rock: đá; pal: san hô
  sen: { a: '#a8f7c4', b: '#0f9a78', c: '#03403f', sand: ['#ffe9a4', '#c9a860'], weed: ['#0c5a34', '#7fe04a'], sun: '#fff4c8', hemi: ['#b8ffd8', '#0e4a44'], rock: '#4f7f6c', pal: ['#ff7ab0', '#ffb63c', '#7fdc5a', '#ff6a5a', '#c87af0'] },
  vinh: { a: '#a4fbf0', b: '#0892b4', c: '#033a66', sand: ['#ffe8b4', '#cfa468'], weed: ['#0a5a5c', '#46e0a0'], sun: '#fff8e0', hemi: ['#b8f4ff', '#0c4670'], rock: '#5d7f8c', pal: ['#ff6a4c', '#ffb02e', '#b06af0', '#ff5f98', '#3fd8b8'] },
  sanho: { a: '#7ce8ff', b: '#0a66d8', c: '#04206e', sand: ['#ffe0a0', '#d09a5c'], weed: ['#0c5a48', '#52e07a'], sun: '#fff4d8', hemi: ['#a8e4ff', '#122f80'], rock: '#5a5a9a', pal: ['#ff3f6c', '#a04cf0', '#ff9a1f', '#ff5fb8', '#28d0b8'] },
  tau: { a: '#7cb0ff', b: '#1f42bc', c: '#080d4c', sand: ['#e0ccb4', '#8a7490'], weed: ['#0c4a58', '#3fd0a0'], sun: '#e8f0ff', hemi: ['#9ab8ff', '#141a5c'], rock: '#4c5488', pal: ['#e0486c', '#8a5cf0', '#f0a03c', '#3fc0d8', '#d85ab0'] },
  cung: { a: '#ffd8ec', b: '#d2589c', c: '#56145c', sand: ['#ffd49a', '#a85f5c'], weed: ['#7a1450', '#ff7a9c'], sun: '#fff0d0', hemi: ['#ffd0e4', '#5c1a60'], rock: '#9a4a84', pal: ['#ff4f7c', '#ffb83c', '#b04ce0', '#ff7a5a', '#ff9ad0'] },
  phale: { a: '#deb4ff', b: '#5c28cc', c: '#13084a', sand: ['#b89ae8', '#4a3088'], weed: ['#12507c', '#4ce8e0'], sun: '#f4e0ff', hemi: ['#d0b4ff', '#241468'], rock: '#54409a', pal: ['#ff6ad8', '#54d0ff', '#a060ff', '#ff94e8', '#5cf0d8'] },
  bang: { a: '#f0ffff', b: '#36a8e8', c: '#0a428e', sand: ['#f4fcff', '#78b0d8'], weed: ['#0c5c7c', '#5ce0cc'], sun: '#ffffff', hemi: ['#e8fcff', '#2468a8'], rock: '#6aa4cc', pal: ['#6a8cff', '#ff8ac0', '#5ce0e8', '#b08cff', '#ffffff'] },
  lua: { a: '#ffb458', b: '#b42c22', c: '#26061c', sand: ['#8c5450', '#381a24'], weed: ['#5c1024', '#ff7a2c'], sun: '#ffd090', hemi: ['#ffb070', '#4a1028'], rock: '#5c3040', pal: ['#ff5a1c', '#ffb42c', '#e0305c', '#ff8a3c', '#c83ca0'] },
  dem: { a: '#6484f4', b: '#182c9c', c: '#050a38', sand: ['#8c8cc8', '#342e6c'], weed: ['#0c4460', '#3cd0b0'], sun: '#d8e4ff', hemi: ['#8ca4ff', '#121850'], rock: '#3c4688', pal: ['#ff5fa8', '#6a7cff', '#ffb84c', '#3fd8d0', '#b46af0'] },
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
const shift = (P, at, s = 1, ry = 0) => { const m = new T.Matrix4().compose(new V3(...at), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new V3(s, s, s)), nm = new T.Matrix3().getNormalMatrix(m), v = new V3(); for (const q of P.flat(Infinity)) { for (let i = 0; i < q.p.length; i += 3) { v.fromArray(q.p, i).applyMatrix4(m).toArray(q.p, i); v.fromArray(q.n, i).applyMatrix3(nm).normalize().toArray(q.n, i); } for (let i = 0; i < q.b.length; i++) if (i % 4 < 3) q.b[i] *= s; } return P; };
const tubes = (c, at, s = 1) => [[-14, 0, 32, 9], [12, 6, 42, 10], [0, -10, 58, 11], [22, -8, 26, 8]].map(([x, z, h, r]) => [part(tube([[0, 0, 0], [1, h * 0.5, 0], [0, h, 0]], (t) => r * (0.8 + t * 0.35), 10, 16), ramp(0, h, new T.Color(c).multiplyScalar(0.6).getStyle(), c), { at: [at[0] + x * s, at[1], at[2] + z * s], s }), part(cyl(r * 0.86, r * 0.86, 1, 18), new T.Color(c).multiplyScalar(0.25).getStyle(), { at: [at[0] + x * s, at[1] + (h - 0.4) * s, at[2] + z * s], s }), part(new T.TorusGeometry(r * 0.98, r * 0.24, 8, 20), c, { at: [at[0] + x * s, at[1] + (h - 0.8) * s, at[2] + z * s], rot: [Math.PI / 2, 0, 0], s })]);
const brain = (c, r, at) => { const g = new T.SphereGeometry(r, 48, 32), q = g.attributes.position, v = new V3(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 + 0.05 * Math.sin(v.x * 9 / r + Math.sin(v.y * 7 / r) * 2) * Math.sin(v.z * 9 / r + Math.sin(v.x * 6 / r) * 2); v.multiplyScalar(k); q.setXYZ(i, v.x, v.y * 0.75, v.z); } g.computeVertexNormals(); return part(g, ramp(-r * 0.3, r * 0.8, new T.Color(c).multiplyScalar(0.5).getStyle(), c), { at }); };
const dim = (c, k) => new T.Color(c).multiplyScalar(k).getStyle(), light = (c, k) => new T.Color(c).lerp(new T.Color('#ffffff'), k).getStyle();
// mái ngói cong: sống ngói chạy dọc dốc, đầu đao vểnh, mặt dưới tối
function tiles(w, h, c, at) {
  const g = new T.PlaneGeometry(2, 2, 54, 54), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getY(i), ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), k = ax * az, rib = Math.abs(Math.sin((ax > az ? z : x) * 26)) * h * 0.05 * Math.min(1, m * 3); q.setXYZ(i, x * w, h * Math.pow(1 - m, 1.5) + k ** 4 * h * 0.6 + rib, -z * w); }
  g.computeVertexNormals(); const lo = col(dim(c, 0.42)), hi = col(light(c, 0.22)), t = new T.Color(), y0 = at[1];
  const under = new T.PlaneGeometry(2, 2, 14, 14), e = under.attributes.position; for (let i = 0; i < e.count; i++) { const x = e.getX(i), z = e.getY(i), m = Math.max(Math.abs(x), Math.abs(z)); e.setXYZ(i, x * w, h * Math.pow(1 - m, 1.5) + Math.abs(x * z) ** 4 * h * 0.6 - h * 0.1, -z * w); } const ix = under.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } under.computeVertexNormals();
  return [part(g, (x, y, z) => { const X = x - at[0], Z = z - at[2], v = Math.abs(Math.sin((Math.abs(X) > Math.abs(Z) ? Z : X) / w * 26)); return t.copy(lo).lerp(hi, v * 0.75 + 0.25 * Math.min(1, (y - y0) / h)); }, { at }), part(under, dim(c, 0.3), { at }),
    [0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2 + Math.PI / 4, X = Math.cos(a) * 1.41, Z = Math.sin(a) * 1.41; return part(tube([[X * w * 0.12, h * 0.98, Z * w * 0.12], [X * w * 0.55, h * 0.32, Z * w * 0.55], [X * w * 0.9, h * 0.22, Z * w * 0.9], [X * w * 1.06, h * 0.82, Z * w * 1.06]], (t2) => h * (0.1 - t2 * 0.05), 18, 7), light(c, 0.35), { at }); })];
}
// một tầng nhà: cột, vách, cửa sáng đèn
const storey = (w, h, c, y, wd = '#ffcf5a') => [part(box(w * 1.3, h, w * 1.3, 2), c, { at: [0, y + h / 2, 0] }), part(box(w * 1.56, h * 0.1, w * 1.56, 2), light(c, 0.3), { at: [0, y + h * 0.05, 0] }), part(box(w * 1.5, h * 0.1, w * 1.5, 1.5), dim(c, 0.6), { at: [0, y + h * 0.9, 0] }),
  [0, 1].map((f) => [-1, 0, 1].map((q) => { const p = [q * w * 0.4, y + h * 0.47, w * 0.67], r = [0, 0, 0]; if (f) { p.reverse(); r[1] = Math.PI / 2; } return [part(box(w * 0.26, h * 0.5, 2.4, 0.6), '#ffd46a', { at: p, rot: r, glow: 1.2 }), [-1, 0, 1].map((e) => part(box(f ? 2 : w * 0.02, h * 0.5, f ? w * 0.02 : 2, 0.3), dim(c, 0.4), { at: f ? [p[0] + 1.6, p[1], p[2] + e * w * 0.07] : [p[0] + e * w * 0.07, p[1], p[2] + 1.6] }))]; })),
  [[-1, 1], [1, 1], [1, -1], [-0.34, 1], [0.34, 1]].map(([a, b]) => part(cyl(w * 0.05, w * 0.06, h, 12), wd, { at: [a * w * 0.72, y + h / 2, b * w * 0.74] }))];
const pagoda = (at, s, c, r, n = 3, ry = 0) => { const P = [0, 1, 2].map((i) => part(box(150 + i * 26, 11, 150 + i * 26, 2), '#a89a94', { at: [0, 26 - i * 10, 0] })); let y = 30; for (let i = 0; i < n; i++) { const w = 66 - i * 15, h = i ? 46 : 66; P.push(storey(w, h, c, y)); y += h; P.push(tiles(w * 1.36, 36, r, [0, y - 3, 0])); y += 17; } P.push(part(ball(8, 14), '#ffd23e', { at: [0, y + 14, 0], glow: 0.4 }), part(cone(4, 34, 10), '#ffd23e', { at: [0, y + 36, 0], glow: 0.4 }), [0, 1, 2].map((i) => part(new T.TorusGeometry(6 - i, 1.4, 6, 16), '#ffe48a', { at: [0, y + 24 + i * 7, 0], rot: [Math.PI / 2, 0, 0] }))); return shift(P, at, s, ry); };
const bridge = (at, s, c, ry = 0) => { const y = (x) => 62 - x * x * 0.0052, P = []; for (let i = -10; i <= 10; i++) { const x = i * 11, yy = y(x), low = Math.sqrt(Math.max(0, 1 - (x / 66) ** 2)) * 46; P.push(part(box(11.6, yy - low, 44, 1.4), i % 2 ? c : light(c, 0.1), { at: [x, (yy + low) / 2, 0] }), part(box(12.4, 5, 50, 1.2), light(c, 0.22), { at: [x, yy + 2, 0], rot: [0, 0, -x * 0.0104] })); if (i % 2 === 0) for (const z of [23, -23]) P.push(part(box(5, 20, 5, 1), light(c, 0.15), { at: [x, yy + 13, z] }), part(ball(4, 10), light(c, 0.35), { at: [x, yy + 26, z] })); } for (const z of [23, -23]) P.push(part(tube(Array.from({ length: 12 }, (_, i) => [-110 + i * 20, y(-110 + i * 20) + 19, z]), 2.4, 30, 7), light(c, 0.25))); return shift(P, at, s, ry); };
// san hô quạt: các nhánh mảnh toả trong một mặt phẳng
function fan(c, h, sd = 1) { const P = []; let k = sd * 131 + 7; const R = () => (k = (k * 16807) % 2147483647) / 2147483647; const go = (x, y, a, l, w, n) => { const X = x + Math.sin(a) * l, Y = y + Math.cos(a) * l; P.push(part(tube([[x, y, 0], [(x + X) / 2 + (R() - 0.5) * l * 0.2, (y + Y) / 2, (R() - 0.5) * 6], [X, Y, 0]], (t) => w * (1 - t * 0.35), 5, 6), n > 2 ? dim(c, 0.6) : n ? c : light(c, 0.3))); if (n) for (const d of [-1, 1]) go(X, Y, a + d * (0.26 + R() * 0.3), l * (0.72 + R() * 0.16), w * 0.66, n - 1); }; go(0, -4, 0, h * 0.27, h * 0.045, 5); return P; }
// hải quỳ: đài ngắn, xúc tu đầu tròn
const anemone = (c, tip, r) => { const P = [part(ball(r, 18), dim(c, 0.6), { s: [1, 0.55, 1] })]; for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt(i / 34), x = Math.cos(a) * q, z = Math.sin(a) * q, h = r * (1.25 - q * 0.35); P.push(part(tube([[x * r * 0.6, r * 0.2, z * r * 0.6], [x * r * 0.95, r * 0.2 + h * 0.6, z * r * 0.95], [x * r * 1.3, r * 0.2 + h, z * r * 1.3]], (t) => r * 0.1 * (1 - t * 0.3), 7, 6), ramp(r * 0.2, r * 1.4, c, light(c, 0.25))), part(ball(r * 0.12, 8), tip, { at: [x * r * 1.3, r * 0.2 + h, z * r * 1.3] })); } return P; };
// tảo bẹ lá to, mép gợn; live thì đu đưa
const kelp = (h, c, sd = 1, live = false) => { const P = [], B = (ph) => (live ? (x, y) => { const u = Math.max(0, y) / 130; return [u * u * 9, 0, u * u * 5, ph - y * 0.012]; } : undefined), at = (y) => [Math.sin(y * 0.018 + sd) * 13 - Math.sin(sd) * 13, y, Math.cos(y * 0.014 + sd) * 7]; P.push(part(tube(Array.from({ length: 8 }, (_, i) => at(h * i / 7)), (t) => 3.6 * (1 - t * 0.6), 26, 7), ramp(0, h, dim(c[0], 0.8), c[1]), { bend: B(sd) })); for (let i = 1; i * 15 < h; i++) { const y = i * 15, d = i % 2 ? 1 : -1, l = 40 * (1 - y / h * 0.55) + 8; P.push(ray([0, 3], [0, -3], [[l * 0.3, 11], [l * 0.75, 9], [l, 12], [l * 0.72, 0], [l * 0.3, -6]], 3, [c[0], c[1], dim(c[0], 0.6)], { th: 0.6, at: at(y), rot: [0.3 * d, (d > 0 ? 0 : Math.PI) + Math.sin(i * 1.7 + sd) * 0.6, 0.45], bend: B(sd) })); } return P; };
const star3 = (c, r, at, rot) => { const g = new T.SphereGeometry(1, 40, 14), q = g.attributes.position; g.rotateX(Math.PI / 2); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), k = r * (0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(x, y) * 5), 1.5)); q.setXYZ(i, x * k, y * k, q.getZ(i) * r * 0.25); } g.computeVertexNormals(); return part(g, c, { at, rot }); };
const clam = (c, r) => { const P = []; for (const up of [0, 1]) { const g = new T.SphereGeometry(r, 72, 20, 0, TAU, 0, Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.09 * Math.cos(a * 11) * (1 - y / r); q.setXYZ(i, x * k, y * 0.55 + Math.cos(a * 11) * r * 0.06 * (1 - y / r), z * k * 0.8); } g.computeVertexNormals(); P.push(part(g, (x, y, z) => { const v = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 11); return new T.Color(dim(c, 0.45)).lerp(col(light(c, 0.2)), v); }, { rot: up ? [-0.75, 0, 0] : [Math.PI, 0, 0], at: [0, r * 0.45, up ? -r * 0.25 : 0] })); } P.push(part(ball(r * 0.72, 24), '#ffd0e4', { at: [0, r * 0.36, -r * 0.02], s: [1.05, 0.2, 0.8] }), part(ball(r * 0.23, 20), '#ffffff', { at: [0, r * 0.62, r * 0.12], glow: 0.7 })); return P; };
// trống đồng: mặt trống có sao nhiều cánh, vành hoa văn, chim bay, người đứng quanh tang
function drum(r) {
  const c = ['#1c5a50', '#3f9a7c', '#9adcae'], g = new T.LatheGeometry([[0, 0], [0.98, 0], [0.95, 0.12], [0.78, 0.5], [0.74, 0.7], [0.78, 0.86], [1.05, 1.1], [1.08, 1.32], [1, 1.42], [0.97, 1.42], [0.95, 1.4], [0, 1.4]].map(([a, b]) => new T.Vector2(a * r, b * r)), 80), P = [part(g, ramp(0, r * 1.4, ...c))], y = r * 1.405, hi = '#d6f0a8';
  for (const q of [0.94, 0.8, 0.66, 0.5, 0.36]) P.push(part(new T.TorusGeometry(r * q, r * 0.013, 6, 80), hi, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14; P.push(part(cone(r * 0.05, r * 0.32, 4), '#ffd86a', { at: [Math.cos(a) * r * 0.18, y, Math.sin(a) * r * 0.18], rot: [Math.PI / 2, 0, a - Math.PI / 2], s: [1, 1, 0.4] })); }
  for (let i = 0; i < 48; i++) { const a = i * TAU / 48; P.push(part(box(r * 0.035, r * 0.02, r * 0.1, 0.4), hi, { at: [Math.cos(a) * r * 0.87, y, Math.sin(a) * r * 0.87], rot: [0, -a + 0.5, 0] }), part(box(r * 0.03, r * 0.1, r * 0.03, 0.4), hi, { at: [Math.cos(a) * r * 1.075, r * 1.2, Math.sin(a) * r * 1.075], rot: [0, -a, 0] })); }
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9, X = Math.cos(a) * r * 0.58, Z = Math.sin(a) * r * 0.58; P.push(part(cone(r * 0.03, r * 0.2, 5), hi, { at: [X, y, Z], rot: [Math.PI / 2, 0, a] }), part(cone(r * 0.05, r * 0.12, 3), hi, { at: [X, y, Z], rot: [Math.PI / 2, 0, a + 1.4], s: [1, 1, 0.3] })); }
  for (const q of [0.1, 0.2, 0.56, 0.8, 1.12, 1.3]) { const w = q < 0.15 ? 0.955 : q < 0.3 ? 0.92 : q < 0.6 ? 0.765 : q < 0.9 ? 0.765 : 1.08; P.push(part(new T.TorusGeometry(r * w, r * 0.014, 6, 80), hi, { at: [0, r * q, 0], rot: [Math.PI / 2, 0, 0] })); }
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.7; for (const e of [-0.09, 0.09]) P.push(part(new T.TorusGeometry(r * 0.16, r * 0.035, 8, 20), c[2], { at: [Math.cos(a + e) * r * 0.92, r * 0.86, Math.sin(a + e) * r * 0.92], rot: [0, -a + Math.PI / 2 + Math.PI / 2, 0] })); }
  return P;
}

function terrain(L, w, yOf) {
  const g = new T.PlaneGeometry(w, 2200, 110, 116); g.rotateX(-Math.PI / 2); g.translate(0, 0, -350); const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, yOf(q.getX(i), q.getZ(i))); g.computeVertexNormals();
  const n = q.count, C = new Float32Array(n * 3), a = new T.Color(L.sand[0]), b = new T.Color(L.sand[1]), c = new T.Color(); for (let i = 0; i < n; i++) { c.copy(b).lerp(a, 0.55 + 0.45 * Math.sin(q.getY(i) * 0.12 + q.getX(i) * 0.004)); C.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aBend', new T.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aGlow', new T.BufferAttribute(new Float32Array(n), 1)); const uv = g.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, q.getX(i) / 150, q.getZ(i) / 150);
  const m = material({ rough: 0.95, env: 0.25, paint: 0.6 }); m.bumpMap = sand; m.bumpScale = 3; const o = new T.Mesh(g, m); o.receiveShadow = true; return o;
}
export function buildScene(name, W, H, D, floorY) {
  const L = look(name), G = new T.Group(), S = new T.Group(), R = rng(name.length * 977 + name.charCodeAt(0)), P = [], X = W / 2, tall = clamp(H / W, 0.55, 2.2);
  const yOf = (x, z) => { const back = Math.max(0, -z - 90); return Math.sin(x * 0.012 + 1) * 5 * Math.min(1, Math.abs(z) / 60) + Math.min(1, back / 200) * (Math.sin(x * 0.006 + z * 0.004) * 26 + Math.sin(x * 0.015 - z * 0.01) * 12) + back * 0.05; };
  const g = (x, z, up = 0) => [x, yOf(x, z) + up, z], span = (z) => X * (D - z) / D; // bề ngang nhìn thấy ở độ sâu z
  G.position.y = S.position.y = floorY; const land = terrain(L, W * 5 + 2400, yOf); S.add(land);
  const pal = L.pal, pk = () => pal[Math.floor(R() * pal.length)], ice = name === 'bang', gem = name === 'phale';
  const rock = (c, r, at, sd, sy = 0.85) => (ice || gem ? (() => { const [k, m] = stone(c, r, sd, sy, true); return part(facet(k), m, { at, rot: [0, sd, 0] }); })() : st(c, r, at, sd, sy, [0, sd, 0]));
  // một bụi: k chọn loài, h chiều cao
  const bush = (k, h, x, y, z, ry = R() * 6) => {
    const c = pk(), i = Math.floor(R() * 99) + 1; let q;
    if (gem && k < 4) q = [crystal(c, h, [0, -4, 0], [0, i, (R() - 0.5) * 0.5]), crystal(pk(), h * 0.66, [h * 0.2, -4, h * 0.1], [0, i, -0.5]), crystal(pk(), h * 0.5, [-h * 0.2, -4, h * 0.12], [0, i, 0.6])];
    else if (ice && k < 3) q = [crystal('#c4f0ff', h, [0, -4, 0], [0, i, (R() - 0.5) * 0.4]), crystal('#8cd4ff', h * 0.6, [h * 0.2, -4, 6], [0, i, -0.5])];
    else if (k === 0) { q = fan(c, h, i); ry = (R() - 0.5) * 0.9; } else if (k === 1) q = branch(c, h * 0.34, h * 0.075, 4, i); else if (k === 2) q = tubes(c, [0, 0, 0], h / 58); else if (k === 3) q = [brain(c, h * 0.5, [0, h * 0.1, 0])]; else if (k === 4) q = anemone(c, light(c, 0.7), h * 0.34); else q = kelp(h * 1.5, L.weed, i);
    P.push(shift([q], [x, y, z], 1, ry));
  };
  // vách đá có san hô mọc hai bên, đóng khung cho bể
  const wall = (sd, z, base, hh, c) => {
    const x0 = sd * span(z), n = 6; for (let i = 0; i < n; i++) { const u = i / (n - 1), r = base * (1 - u * 0.52), y = u * hh, x = x0 + sd * base * (0.2 + u * 0.5) - sd * Math.sin(i * 2.1) * base * 0.16; P.push(rock(c, r, [x, y, z - u * 30], i * 3 + (sd > 0 ? 5 : 1), 0.95)); const ex = x - sd * r * 0.62; bush([0, 1, 4, 2, 0, 1][(i + (sd > 0 ? 2 : 0)) % 6], r * (0.75 + R() * 0.4), ex, y + r * 0.42, z + r * 0.55); if (i < 4) bush([3, 2, 1, 4][(i + (sd > 0 ? 1 : 0)) % 4], r * 0.55, ex + sd * r * 0.7, y + r * 0.35, z + r * 0.8); }
  };
  // bụi rậm hai góc
  const reef = (sd, z, n, h) => { for (let i = 0; i < n; i++) { const u = (i + 0.4) / n, x = sd * span(z) * (1.04 - u * 0.62), zz = z - R() * 50 + u * 26, hh = h * (1.15 - u * 0.75) * (0.8 + R() * 0.4); P.push(rock(L.rock, hh * 0.42, g(x, zz, -hh * 0.05), i + 3 * sd + 9, 0.6)); bush([0, 1, 3, 2, 5, 1, 4, 0][(i * 3 + (sd > 0 ? 2 : 0)) % 8], hh, x, yOf(x, zz) + hh * 0.18, zz); bush([4, 3, 4, 2][i % 4], hh * 0.42, x + (R() - 0.5) * hh, yOf(x, zz) + 2, zz + hh * 0.5); } };
  for (let i = 0; i < 6; i++) { const z = -1000 + (i % 2) * 90, x = ((i + 0.5) / 6 * 2 - 1) * span(z); P.push(rock(L.rock, 150 + R() * 70, g(x, z, 30), i + 2, 1.5 + R())); } // núi mờ xa
  const wide = W > H, hz = -330, room = 2 * span(hz), hs = Math.min(room * 0.62 / 300, (H * 0.6) / 260), hx = (wide ? 0.2 : 0.1) * X; // cỡ và chỗ đặt vật lớn
  wall(-1, -420, 92 + X * 0.05, H * (wide ? 0.62 : 0.5), L.rock); wall(1, -470, 86 + X * 0.05, H * (wide ? 0.5 : 0.42), L.rock);
  reef(-1, -215, wide ? 6 : 4, wide ? 118 : 104); reef(1, -235, wide ? 5 : 4, wide ? 104 : 96);
  if (name === 'sen' || name === 'dem') { // chùa Một Cột và cầu đá
    const c = name === 'dem' ? '#7a5ab8' : '#c85a3c', r = name === 'dem' ? '#2f4cb8' : '#0f8a7c', q = [part(cyl(15, 20, 104, 24), '#b8a890', { at: [0, 52, 0] }), [0, 1, 2, 3].map((i) => part(tube([[0, 56, 0], [Math.cos(i * TAU / 4 + 0.78) * 30, 74, Math.sin(i * TAU / 4 + 0.78) * 30], [Math.cos(i * TAU / 4 + 0.78) * 52, 102, Math.sin(i * TAU / 4 + 0.78) * 52]], 7, 10, 8), dim(c, 0.7))), part(box(124, 12, 124, 2), light(c, 0.2), { at: [0, 108, 0] }), shift([storey(62, 58, c, 0)], [0, 114, 0]), tiles(96, 58, r, [0, 170, 0]), part(ball(9, 14), '#ffd23e', { at: [0, 232, 0], glow: 0.5 }), [-1, 1].map((m) => part(tube([[m * 8, 226, 0], [m * 24, 226, 0], [m * 32, 242, 0]], (t) => 5 * (1 - t * 0.7), 12, 8), '#ffd23e', { glow: 0.2 }))];
    for (let i = 0; i < 9; i++) q.push(part(box(34, 6, 12, 1), '#a89a84', { at: [0, 104 - i * 11.5, 66 + i * 9] }));
    P.push(shift(q, g(hx + 30 * hs, hz), hs * 1.05, -0.42)); P.push(bridge(g(hx - 118 * hs, hz + 40, -4), hs * 0.72, '#8c9a88', 0.3));
    for (const [x, z, s] of [[-0.86, -60, 1], [-0.3, -300, 1.2], [0.5, -420, 1.4], [0.88, -90, 0.9], [0.1, -520, 1.4]]) { const y = H / 2 - floorY - 2 + z * 0.02, px = x * span(z); P.push(part(ball(74 * s, 36), ramp(y - 6, y + 6, '#0c5a34', '#3faa4a'), { at: [px, y, z], s: [1, 0.09, 1] })); for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + k * 0.35, q2 = 17 - k * 7; P.push(part(ball(12 * s, 14), ramp(y - 34 * s, y, '#ffd8ea', '#ff3f8c'), { at: [px + 30 * s + Math.cos(a) * q2 * s, y - 10 * s, z + 30 + Math.sin(a) * q2 * s], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], s: [0.55, 1.4, 0.3] })); } P.push(part(tube([[px, y, z], [px + 16, y * 0.6, z - 10], [px - 12, y * 0.3, z - 20], [px, 0, z - 20]], 4, 24, 7), '#1c7a44')); }
  } else if (name === 'vinh') { // vòm đá vôi
    const q = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12), r = 50 - Math.sin(a) * 9; q.push(st('#7c9490', r, [Math.cos(a) * 128, Math.sin(a) * 138 + 6, Math.sin(i * 3) * 10], i * 2 + 1, 1, [0, i, 0])); if (i > 2 && i < 10) q.push(shift(branch(pal[i % 5], 13, 3.4, 3, i + 2), [Math.cos(a) * 140, Math.sin(a) * 138 + r * 0.95, 20])); if (i % 3 === 1) q.push(shift([anemone('#46c878', '#d8ffa0', 20)], [Math.cos(a) * 112, Math.sin(a) * 120 + 8, 44], 1)); }
    for (let i = 0; i < 7; i++) q.push(part(cone(9 - i % 3 * 2, 46 + (i % 3) * 16, 9), '#9ab0a4', { at: [-60 + i * 20, 96 + Math.sin((i + 1) / 8 * Math.PI) * 18, 4], rot: [Math.PI, 0, 0] })); // thạch nhũ
    P.push(shift(q, g(hx, hz), hs * 0.92, -0.2)); P.push(shift([jar([0, 0, 0], [0, 0, -0.5], 1.2), jar([52, 14, 20], [0.3, 0.4, 1.35], 0.85)], g(hx + 10, hz + 130), 1));
  } else if (name === 'sanho') { // trống đồng chìm nửa trong cát
    P.push(shift([shift(drum(104), [0, 0, 0]).map((q) => q)], [0, 0, 0])); const d = P.pop(), m = new T.Matrix4().compose(new V3(...g(hx + 14, hz, 6)), new T.Quaternion().setFromEuler(new T.Euler(0.72, 0.25, -0.3)), new V3(hs * 1.08, hs * 1.08, hs * 1.08)), nm = new T.Matrix3().getNormalMatrix(m), v = new V3(); for (const q of d.flat(Infinity)) for (let i = 0; i < q.p.length; i += 3) { v.fromArray(q.p, i).applyMatrix4(m).toArray(q.p, i); v.fromArray(q.n, i).applyMatrix3(nm).normalize().toArray(q.n, i); } P.push(d);
    for (const [a, z, h, k] of [[-120, 70, 84, 1], [-70, 110, 40, 4], [130, 60, 92, 0], [96, 100, 48, 2], [40, 118, 34, 3]]) { const x = hx + a * hs; bush(k, h, x, yOf(x, hz + z), hz + z); }
    P.push(shift(clam('#b04ce0', 42), g(hx - 150 * hs, hz + 150), 1, 0.3));
  } else if (name === 'tau') {
    const wood = ramp(-60, 70, '#2c1a20', '#8a5638'), hull = loft([[-190, 72], [-150, 60], [0, 46], [130, 58], [190, 92], [214, 112]], [[-190, 10], [-150, 46], [0, 62], [130, 48], [190, 0], [214, -96]], [[-190, 34], [-120, 56], [0, 64], [130, 48], [190, 16], [214, 2]], 90, 60), q = [part(hull, (x, y) => { const c = wood(x, y), a = Math.sin(y * 0.5); return a > 0.82 ? c.multiplyScalar(0.35) : c.multiplyScalar(0.9 + 0.25 * Math.sin(Math.floor(y * 0.5 / TAU + 0.25) * 5 + Math.floor(x / 50) * 3)); })];
    for (let i = 0; i < 6; i++) { const z = 60 - Math.abs(i - 2.5) * 3; q.push(part(ball(9, 16), '#ffd070', { at: [-110 + i * 42, 12, z], s: [1, 1, 0.4], glow: 1.4 }), part(new T.TorusGeometry(10, 2.6, 8, 20), '#c89a3c', { at: [-110 + i * 42, 12, z + 2] })); }
    for (let i = 0; i < 9; i++) q.push(part(tube([[-160 + i * 42, 56, 48], [-160 + i * 42, 10, 65 - Math.abs(i - 4) * 5], [-156 + i * 42, -44, 40 - Math.abs(i - 4) * 5]], 3.4, 10, 6), '#4a2c28'));
    for (const [x, h] of [[-70, 250], [60, 310]]) { q.push(part(cyl(5, 8, h, 12), '#5c3a34', { at: [x, h / 2 + 30, 0] }), part(cyl(3, 3, 140, 8), '#5c3a34', { at: [x, h * 0.86, 0], rot: [0, 0, Math.PI / 2] }), part(cyl(17, 13, 14, 16), '#6a4238', { at: [x, h * 0.96, 0] })); for (const m of [1, -1]) q.push(part(tube([[x, h * 0.95, 0], [x + m * 50, h * 0.5, 24], [x + m * 84, 50, 46]], 1.2, 12, 5), '#3a2830')); const sg = new T.PlaneGeometry(124, h * 0.55, 30, 30), e = sg.attributes.position; for (let i = 0; i < e.count; i++) { const u = e.getX(i) / 62, v = e.getY(i) / (h * 0.275), rag = v < -0.75 ? Math.sin(u * 9 + x) * 14 : 0; e.setZ(i, 28 * (1 - v * v) + Math.sin(u * 6) * 3); e.setX(i, e.getX(i) * (0.72 + 0.28 * -v)); e.setY(i, e.getY(i) + rag); } sg.computeVertexNormals(); q.push(part(sg, (a, b) => col(Math.floor(b / 26) % 2 ? '#e0d4d8' : '#b8304c'), { at: [x, h * 0.58, 6] })); }
    const tl = shift(q, [0, 0, 0]); for (const k of tl.flat(Infinity)) { const a = 0.13; for (let i = 0; i < k.p.length; i += 3) { const x = k.p[i], y = k.p[i + 1]; k.p[i] = x - y * a; k.p[i + 1] = y + x * a; } }
    P.push(shift(tl, g(hx * 0.4, hz - 20, 40 * hs), hs * 0.86, -0.34)); P.push(shift([jar([0, 0, 0], [0, 0, 0.16], 1), jar([56, 12, 24], [0.2, 0.3, 1.4], 0.7)], g(hx - 130 * hs, hz + 160)));
  } else if (name === 'cung') {
    P.push(pagoda(g(hx, hz - 60), hs * 0.98, '#c22a4a', '#e8962a', 3, -0.38), pagoda(g(hx - 260 * hs, -720), hs * 1.1, '#a02c6c', '#c8703c', 3, 0.3), pagoda(g(hx + 270 * hs, -760), hs * 1.1, '#a02c6c', '#c8703c', 3, -0.5));
    for (const m of [-1, 1]) { const x = hx + m * 118 * hs, z = hz + 100; P.push(part(box(34, 16, 34, 2), '#b89a94', { at: g(x, z, 8) }), part(cyl(9, 11, 104, 18), '#b8203c', { at: g(x, z, 66) }), part(tube(Array.from({ length: 22 }, (_, i) => { const a = i * 0.75 * m, p = g(x, z, 22 + i * 4.2); return [p[0] + Math.cos(a) * 14, p[1], p[2] + Math.sin(a) * 14]; }), (t) => 5.4 * (1 - Math.abs(t - 0.6) * 0.8), 90, 9), '#ffc42e', { glow: 0.12 }), part(ball(19, 22), '#ff5a2c', { at: g(x, z, 138), s: [1, 0.85, 1], glow: 1.6 }), part(cyl(9, 9, 5, 18), '#ffd23e', { at: g(x, z, 154) }), part(cyl(9, 9, 5, 18), '#ffd23e', { at: g(x, z, 121) })); }
    P.push(shift(clam('#e0408c', 44), g(hx - 170 * hs, hz + 175), 1, 0.4));
  } else if (gem) { // hang tinh thể
    const q = [], big = (x, z, h, rz, c) => q.push(crystal(c, h, [x, -8, z], [0.08, x, rz])); big(0, 0, 290, -0.05, '#ff5ad0'); big(56, 20, 210, -0.34, '#4cc4ff'); big(-58, 10, 226, 0.32, '#8c4cff'); big(98, 36, 130, -0.6, '#ff8ae4'); big(-104, 34, 140, 0.62, '#4ce0f0'); big(24, 60, 120, -0.16, '#b48cff'); big(-30, 64, 96, 0.2, '#ff9af0');
    for (let i = 0; i < 9; i++) q.push(rock('#4a3890', 34 + (i % 3) * 10, [-130 + i * 33, 2, 46 + Math.sin(i * 2) * 26], i + 1, 0.7)); P.push(shift(q, g(hx, hz), hs * 0.92));
    for (let i = 0; i < 9; i++) { const z = -420 - R() * 160, x = ((i + 0.3 + R() * 0.4) / 9 * 2 - 1) * span(z); P.push(crystal(pk(), 90 + R() * 130, [x, H / 2 * (D - z) / D - floorY + 20, z], [Math.PI, R() * 3, (R() - 0.5) * 0.3])); }
  } else if (ice) { // bộ xương cá voi dưới vòm băng
    const q = [], y = (x) => 118 - x * x * 0.0024, bone = '#f0ead4'; q.push(part(tube(Array.from({ length: 12 }, (_, i) => { const x = -190 + i * 30; return [x, y(x), 0]; }), (t) => 6 + 6 * t, 60, 12), bone)); for (let i = 0; i < 9; i++) { const x = -120 + i * 27, h = 1 - Math.abs(i - 5) * 0.09; q.push(part(ball(13, 12), bone, { at: [x, y(x) + 5, 0], s: [0.6, 1, 0.9] })); for (const m of [1, -1]) q.push(part(tube([[x, y(x), 0], [x + 4, y(x) - 6, 50 * m * h], [x + 8, y(x) - 62 * h, 68 * m * h], [x + 14, y(x) - 116 * h, 40 * m * h]], (t) => 6.4 * (1 - t * 0.55), 22, 9), bone)); }
    q.push(part(loft([[120, 26], [150, 44], [190, 34], [240, 14], [272, 0]], [[120, 24], [150, 30], [190, 14], [240, 6], [272, 0]], [[120, 22], [150, 44], [190, 34], [240, 15], [272, 0]], 40, 28), bone, { at: [8, 96, 0] }), part(ball(14, 16), '#1c4a74', { at: [172, 108, 36], s: [1, 0.9, 0.6] })); for (const m of [1, -1]) q.push(part(tube([[150, 74, 40 * m], [200, 48, 38 * m], [262, 62, 8 * m]], (t) => 8 * (1 - t * 0.5), 20, 9), bone));
    P.push(shift(q, g(hx - 40 * hs, hz + 20), hs * 0.72, -0.42)); for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; P.push(rock('#a4dcf8', (50 + (i % 3) * 9) * hs, [hx + Math.cos(a) * 190 * hs, Math.sin(a) * 200 * hs + 10, hz - 200], i + 1, 1)); }
    for (let i = 0; i < 6; i++) { const z = -300 - R() * 200, x = ((i + 0.5) / 6 * 2 - 1) * span(z); P.push(rock('#e4f8ff', 80 + R() * 40, [x, H / 2 * (D - z) / D - floorY + 26, z], i + 4, 0.8)); }
  } else { // núi lửa
    const cn = new T.CylinderGeometry(50, 300, 300, 120, 50, true), q = cn.attributes.position, flow = (a, y) => Math.max(0, Math.sin(a * 5 + Math.sin(y * 0.03) * 0.8 + 0.7)) ** 9, v = []; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), u = (y + 150) / 300, k = (0.6 + 0.4 * (1 - u) ** 2 + u * 0.4) * (1 + 0.07 * Math.sin(a * 11 + y * 0.03) + 0.03 * Math.sin(a * 23)) - flow(a, y) * 0.05; q.setXYZ(i, x * k, y, z * k); v.push(0); } cn.computeVertexNormals();
    const f = part(cn, (x, y, z) => new T.Color('#3c1a28').lerp(new T.Color('#ff7a14'), Math.min(1, flow(Math.atan2(z, x), y - 150) * 1.6)), { at: [0, 150, 0] }); for (let i = 0; i < f.l.length; i++) f.l[i] = flow(Math.atan2(f.p[i * 3 + 2], f.p[i * 3]), f.p[i * 3 + 1] - 150) * 2.6; P.push(shift([f, part(cyl(49, 49, 4, 40), '#ffb42e', { at: [0, 292, 0], glow: 2.8 }), part(new T.TorusGeometry(51, 10, 12, 44), '#4a2230', { at: [0, 297, 0], rot: [Math.PI / 2, 0, 0] })], g(hx, hz - 160), hs * 0.98));
    for (let i = 0; i < 14; i++) { const z = -100 - R() * 190, x = (R() * 2 - 1) * X; P.push(part(ball(8 + R() * 13, 14), '#ff7a1c', { at: g(x, z, -3), s: [2.2, 0.22, 1], glow: 2.2 })); }
  }
  for (let i = 0; i < 34; i++) { const x = (R() * 2 - 1) * X * 1.2, z = 90 - R() * 300; P.push(part(ball(2.5 + R() * 6, 10), [L.sand[0], L.sand[1], L.rock][i % 3], { at: g(x, z), s: [1.3, 0.6, 1] })); }
  for (const [x, z, r, i] of [[-0.42, -70, 13, 0], [0.36, -110, 11, 2], [-0.12, -30, 10, 3]]) P.push(star3(pal[i], r, g(x * X, z, 3), [-1.35, 0, x * 3])); P.push(shift(anemone(pal[1], '#fff0c0', 17), g(-X * 0.62, -60)));
  // cảnh tĩnh: vẽ một lần rồi thôi
  const M = new T.Mesh(build(P), material({ rough: 0.78, env: 0.4, paint: 1 })); M.material.side = T.DoubleSide; M.castShadow = M.receiveShadow = true; S.add(M);
  // bóng cá đổ trên cát
  const sh = new T.Mesh(land.geometry, new T.ShadowMaterial({ color: L.c, opacity: 0.42 })); sh.receiveShadow = true; sh.position.y = 0.8; sh.material.polygonOffset = true; sh.material.polygonOffsetFactor = -2; G.add(sh);
  // rong sống
  const weed = []; const nw = Math.max(5, Math.round(W / 85)); for (let i = 0; i < nw; i++) { const sd = i % 2 ? 1 : -1, z = i % 5 === 0 ? 30 : -70 - R() * 110, u = 0.5 + 0.5 * ((i * 0.618) % 1), cx = sd * u * span(z), px = cx > X - 130 && z > -90 ? cx - 170 : cx; for (let k = 0; k < 5; k++) { const x = px + (R() - 0.5) * 36, zz = z + (R() - 0.5) * 24, h = (z > 0 ? 34 : 60) + R() * 62, b = yOf(x, zz) - 3, q = (R() - 0.5) * 26, c = L.weed; weed.push(part(tube([[x, b, zz], [x + q * 0.4, b + h * 0.35, zz], [x - q * 0.5, b + h * 0.7, zz], [x + q, b + h, zz]], (t) => 4.6 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)), 16, 6), ramp(b, b + h, c[0], c[0], c[1]), { bend: (a, y) => { const w = Math.max(0, y - b) / 100; return [w * w * 17, 0, w * w * 9, i + k * 0.4 - y * 0.012]; } })); } }
  for (const [sd, z, h] of [[-1, -150, 0.4], [-0.86, -190, 0.55], [1, -210, 0.6], [0.88, -250, 0.42]]) { const x = sd * span(z) * 0.97; weed.push(shift(kelp(Math.min(H * h, 420), L.weed, sd * 3 + 4, true), g(x, z, -4))); }
  const C = new T.Mesh(build(weed), material({ rough: 0.5 })); C.material.side = T.DoubleSide; C.castShadow = true; G.add(C);
  // mặt nước nhìn từ dưới lên
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, uSun: { value: new T.Color(L.sun) } }, vertexShader: 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform sampler2D uCau;uniform float uTime,uNear;uniform vec3 uSun;varying vec3 w;varying float d;void main(){float a=texture2D(uCau,w.xz*.0021+uTime*.012).a,b=texture2D(uCau,w.xz*.0029-uTime*.015).a;float k=(a*.6+b*.6+a*b*2.)*.7+.04;gl_FragColor=vec4(uSun,k*(1.-smoothstep(uNear-200.,uNear+700.,d)));}' });
  const sf = new T.Mesh(new T.PlaneGeometry(W * 4 + 2000, 1500), sm); sf.rotation.x = Math.PI / 2; sf.position.set(0, H / 2 - floorY + 14, -640); G.add(sf);
  // tia nắng
  const rays = []; const bt = new T.CanvasTexture(beam()); for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.PlaneGeometry(90 + (i % 3) * 60, H * 1.5), new T.MeshBasicMaterial({ map: bt, color: L.sun, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false })); m.position.set((i / 6 * 2 - 1) * X * 1.1 + 60, H * 0.42 - floorY - 60, -60 - (i % 4) * 90); m.rotation.z = -0.26; m.userData.x = m.position.x; rays.push(m); G.add(m); }
  // đàn cá xa
  const sch = []; for (let s = 0; s < 2; s++) { const q = [], c = light(L.b, 0.12); for (let i = 0; i < 9; i++) q.push(part(ball(9, 10), c, { at: [(i * 37) % 120 - 60, (i * 53) % 90 - 45, (i * 29) % 80], s: [1.5, 0.6, 0.4], bend: () => [0, 0, 2, i] }), part(cone(6, 11, 6), c, { at: [(i * 37) % 120 - 76, (i * 53) % 90 - 45, (i * 29) % 80], rot: [0, 0, -Math.PI / 2], s: [1, 1, 0.3], bend: () => [0, 0, 5, i] })); const m = new T.Mesh(build(q), material({ rough: 0.4 })); m.rotation.y = s ? Math.PI : 0; sch.push(m); G.add(m); }
  G.userData.tick = (t) => {
    C.material.userData.u.uT.value = t * 1.15;
    rays.forEach((r, i) => { r.position.x = r.userData.x + Math.sin(t * 0.2 + i * 2) * 40; r.material.opacity = 0.13 + 0.1 * Math.sin(t * 0.45 + i * 1.7); });
    sch.forEach((m, i) => { const r = span(-560) + 150, p = ((t * (22 + i * 9) + i * 500) % (2 * r)) - r; m.position.set(i ? -p : p, H * (0.45 + i * 0.16) + Math.sin(t * 0.4 + i) * 16, -540 - i * 60); m.material.userData.u.uT.value = t * 9; });
  };
  G.userData.look = L; G.userData.still = S; return G;
}
export function backdrop() { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: WATER + 'void main(){gl_FragColor=vec4(water(gl_FragCoord.xy),1.);}' })); m.frustumCulled = false; m.renderOrder = -10; return m; }
