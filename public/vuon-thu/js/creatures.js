// Thú và người: nạp lưới đã nặn, cử động ngay trong shader nên mỗi loài chỉ tốn một lệnh vẽ.
import * as THREE from 'three';
import { lit } from './light.js';

export const uTime = { value: 0 };
const PAT = { 'ngua-van': 1, 'huou-cao-co': 2, ho: 3, bao: 4, 'huou-sao': 5, voi: 6, 'ha-ma': 6, rua: 7, 'ca-sau': 8 };
Object.assign(PAT, { 'huou-sao-cai': 5, trau: 6, 'te-giac': 6, 'bao-tuyet': 9, soi: 10, 'hai-cau': 11 });
export const PEOPLE = new Set(['nam', 'nu', 'vay', 'be', 'nonla', 'hocsinh', 'ong', 'ba', 'nhiepanh', 'dukhach', 'vip']);
const HAT = { hocsinh: '#f2c21c', ong: '#8a7558', nhiepanh: '#3c4a3a' };
const store = {};
export let META = {};

export async function loadCreatures(base = 'thu/') {
  const [meta, buf] = await Promise.all([fetch(base + 'thu.json').then((r) => r.json()), fetch(base + 'thu.bin').then((r) => r.arrayBuffer())]);
  META = meta;
  for (const [id, m] of Object.entries(meta)) {
    const g = new THREE.BufferGeometry();
    const i16 = new THREE.InterleavedBuffer(new Int16Array(buf, m.v, m.n * 10), 10), i8 = new THREE.InterleavedBuffer(new Int8Array(buf, m.v, m.n * 20), 20), u8 = new THREE.InterleavedBuffer(new Uint8Array(buf, m.v, m.n * 20), 20);
    // Vị trí để dạng số thực: khung bao và bóng đổ của three dùng thẳng được
    const p = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = i16.array[i * 10 + j] / 32767 * m.scale;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true));
    g.setAttribute('aCol', new THREE.InterleavedBufferAttribute(u8, 4, 12, true));
    g.setAttribute('aRig', new THREE.InterleavedBufferAttribute(u8, 4, 16, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, m.i, m.tri * 3), 1));
    g.computeBoundingSphere();
    store[id] = { g, m, ...material(id, m) };
  }
}

const RIG = /* glsl */`
attribute vec4 aCol, aRig, aAnim;
uniform vec4 uHip, uTail; uniform vec2 uKnee, uKneeS; uniform float uT, uHgt;
vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
void rig(inout vec3 p, inout vec3 n){
  float ph = aAnim.x, amp = aAnim.y, rest = aAnim.w, L = floor(aRig.x * 255. + .5), back = step(1.5, L);
  float hy = mix(uHip.x, uHip.z, back), hz = mix(uHip.y, uHip.w, back), ky = mix(uKnee.x, uKnee.y, back);
  float lp = ph + ((L < .5 || L > 2.5) ? 0. : 3.14159);
  // co chân khi nằm nghỉ
  float down = rest * min(uHip.x, uHip.z) * .62;
  if (aRig.y > .01) {
    float wk = aRig.y * smoothstep(ky + .12 * hy, ky - .1 * hy, p.y), wh = aRig.y * smoothstep(hy + .08 * hy, hy - .3 * hy, p.y);
    float ka = amp * max(0., cos(lp)) * 1.5 * mix(uKneeS.x, uKneeS.y, back) * wk, ha = -amp * sin(lp) * wh;
    vec2 q = rot2(vec2(p.y - ky, p.z - hz), ka) + vec2(ky, hz); q = rot2(q - vec2(hy, hz), ha) + vec2(hy, hz);
    p.yz = q; n.yz = rot2(n.yz, ha + ka);
  }
  float a = (aAnim.z + .035 * sin(uT * 1.3 + ph * .13)) * aRig.z;
  if (aRig.z > .01) { p.yz = rot2(p.yz - uTail.xy, a) + uTail.xy; n.yz = rot2(n.yz, a); }
  if (aRig.w > .01) { p.x += sin(uT * 2.1 + aAnim.x * .1 + p.y * 2.) * aRig.w * aRig.w * uHgt * .07; }
  p.y += abs(sin(ph)) * amp * uHgt * .03 + sin(uT * 1.6 + ph) * .004 * uHgt * (1. - aRig.y);
  p.y = max(p.y - down * (1. - .0 * aRig.y), min(p.y, .02 + .05 * uHgt * rest * step(.5, aRig.y)));
}`;

const NOISE = /* glsl */`
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h13(i), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y), mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y), f.z); }
vec3 voro(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), o = h33(i + g); float d = length(g + .15 + o * .7 - f); if (d < a) { b = a; a = d; id = h13(i + g + 7.); } else if (d < b) b = d; } return vec3(a, b, id); }
float edge(float v, float e){ float w = fwidth(v) * .9 + .001; return smoothstep(e - w, e + w, v); }`;

const PATTERN = {
  1: `float n = vn(vP * 5.) * 3.2 + abs(vP.x) * 4.; float kb = edge(sin(mix(vP.z * 1.1 + vP.y * .25, vP.z * .75 + vP.y * 1.05, vR.y) * 40. + n), -.1), kl = edge(sin(vP.y * 60. + n), .1);
      k = mix(kb, kl, smoothstep(.55, .72, vR.x)) * smoothstep(.62, .82, vP.y + vR.x * .6); col = mix(col, vec3(.018, .014, .013), k * vM);`,
  2: `vec3 v = voro(vP * 4.3 + vn(vP * 4.) * .3); k = edge(v.y - v.x, .13); col = mix(col, mix(vec3(.30, .115, .035), vec3(.42, .18, .06), v.z), k * vM * smoothstep(.7, 1.3, vP.y));`,
  3: `float n = vn(vec3(vP.x * 5., vP.y * 4., vP.z * 3.)) * 5. + abs(vP.x) * 3., e = .42 + .5 * vn(vP * vec3(6., 5., 9.) + 9.); float kb = edge(sin(mix(vP.z, vP.z * .5 + vP.y * .9, vR.y) * 34. + n), e), kl = edge(sin(vP.y * 32. + n), e);
      k = mix(kb, kl, smoothstep(.55, .72, vR.x)); col = mix(col, vec3(.02, .012, .01), k * min(1., vM * 1.1));`,
  4: `vec3 v = voro(vP * mix(13., 18., max(vR.x, vR.y))); float r = v.x + (vn(vP * 40.) - .5) * .16; float inn = 1. - edge(r, .2), ring = 1. - edge(r, .37); col = mix(col, mix(vec3(.02, .013, .01), col * .62, inn * (1. - max(vR.x, vR.y))), ring * vM);`,
  5: `vec3 v = voro(vP * 9.); k = (1. - edge(v.x, .2)) * smoothstep(.72, .84, vP.y) * (1. - vR.y); col = mix(col, vec3(.86, .78, .66), k * vM); col = mix(col, vec3(.05, .025, .015), .55 * (1. - smoothstep(.012, .03, abs(vP.x))) * smoothstep(.93, .97, vP.y) * (1. - vR.y));`,
  6: `float w = vn(vP * vec3(6., 16., 6.)), w2 = vn(vP * vec3(18., 42., 18.)); col *= .74 + .34 * w + .16 * w2;`,
  7: `vec3 v = voro(vP * vec3(5.2, 4., 5.2)); k = edge(v.y - v.x, .1); col = mix(col, mix(vec3(.05, .035, .015), mix(vec3(.36, .25, .09), vec3(.16, .11, .045), smoothstep(.1, .5, v.x)), k), vM); col *= .85 + .3 * vn(vP * 50.);`,
  9: `vec3 v = voro(vP * mix(10., 14., max(vR.x, vR.y))); float r = v.x + (vn(vP * 36.) - .5) * .18; float inn = 1. - edge(r, .22), ring = 1. - edge(r, .36); col = mix(col, mix(vec3(.045, .043, .042), col * .55, inn * (1. - max(vR.x, vR.y))), ring * vM * .9);`,
  10: `float g = smoothstep(.55, .85, vP.y + vn(vP * 9.) * .16) * (1. - vR.x); col = mix(col, vec3(.05, .052, .06), g * .7 * vM); col *= .8 + .4 * vn(vP * vec3(30., 60., 16.));`,
  11: `vec3 v = voro(vP * 9.); k = (1. - edge(v.x + (vn(vP * 20.) - .5) * .2, .26)) * step(.55, v.z); col = mix(col, vec3(.09, .1, .115), k * .8 * vM);`,
  8: `vec3 v = voro(vP * 20.); col *= mix(.55, 1.12, smoothstep(.02, .28, v.y - v.x)) * (.8 + .4 * vn(vP * 5.));`,
};

function material(id, m) {
  const human = PEOPLE.has(id.replace('-xa', '')), u = { uT: uTime, uHip: { value: new THREE.Vector4(...m.hip) }, uKnee: { value: new THREE.Vector2(...m.knee) }, uKneeS: { value: human ? new THREE.Vector2(1, -0.7) : ['da-dieu', 'hong-hac', 'cong', 'cong-cai'].includes(id) ? new THREE.Vector2(-1, -1) : new THREE.Vector2(1, 1) }, uTail: { value: new THREE.Vector4(...m.neck, ...m.tail) }, uHgt: { value: m.h }, uHat: { value: new THREE.Color(HAT[id.replace('-xa', '')] ?? '#dcc08c') } };
  const wet = ['ca-sau', 'ha-ma', 'hai-cau', 'trau'].includes(id);
  const mat = new THREE.MeshStandardMaterial({ roughness: wet ? 0.5 : 0.86, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}\nvarying vec3 vP, vBase; varying float vM; varying vec2 vR;${human ? 'attribute vec3 aSkin, aTop, aLow, aHair; varying float vCat; varying vec3 vSkin, vTop, vLow, vHair;' : 'attribute float aVar; varying float vVar;'}`)
      .replace('#include <beginnormal_vertex>', `vec3 rp = position; vec3 objectNormal = normal; rig(rp, objectNormal);`)
      .replace('#include <begin_vertex>', `vec3 transformed = rp; vP = position; vM = aCol.a; vR = vec2(aRig.y, aRig.z);${human ? 'vCat = aCol.r * 255. / 40.; vBase = vec3(1.); vSkin = aSkin; vTop = aTop; vLow = aLow; vHair = aHair;' : 'vBase = pow(aCol.rgb, vec3(2.2)); vVar = aVar;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vP, vBase; varying float vM; varying vec2 vR;${human ? 'varying float vCat; varying vec3 vSkin, vTop, vLow, vHair; uniform vec3 uHat;' : 'varying float vVar;'}`)
      .replace('#include <color_fragment>', human
        ? `vec3 col = vCat < .5 ? vSkin : vCat < 1.5 ? vTop : vCat < 2.5 ? vLow : vCat < 3.5 ? vHair : vCat < 4.5 ? vec3(.045, .035, .03) : vCat < 5.5 ? uHat * (.92 + .1 * sin(length(vP.xz) * 150.)) : vec3(.01);
           diffuseColor.rgb = col * (.9 + .2 * vn(vP * 30.));`
        : `vec3 col = vBase; float k = 0.; ${PATTERN[PAT[id]] ?? ''} col *= .84 + .32 * vn(vP * vec3(70., 24., 24.) / max(.6, ${m.h.toFixed(2)} * .7)); if (vVar > .5) { float l = dot(col, vec3(.3, .5, .2)), q = smoothstep(.0, .5, l); vec3 c2 = vVar < 1.5 ? mix(vec3(.50, .47, .44), vec3(.93, .91, .88), q) : vVar < 2.5 ? mix(vec3(.34, .14, .01), vec3(.88, .55, .15), q) : vVar < 3.5 ? mix(vec3(.008), vec3(.07, .068, .08), q) : mix(vec3(.42, .08, .14), vec3(1., .50, .60), q); col = l < .012 && vM < .02 ? col : c2; } diffuseColor.rgb = col;`);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RIG}`).replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 nn = vec3(0., 1., 0.); rig(transformed, nn);');
  };
  mat.customProgramCacheKey = () => 'thu-' + (human ? 'nguoi' : id); lit(mat); depth.customProgramCacheKey = () => 'thu-bong';
  return { mat, depth, human };
}

// Một đàn cùng loài. set(i, ...) mỗi khung hình rồi commit(số con)
export class Herd {
  constructor(id, cap) {
    const d = store[id], g = d.g.clone(); this.id = id; this.cap = cap; this.human = d.human;
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', this.anim);
    if (!d.human) g.setAttribute('aVar', this.vari = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    if (d.human) for (const k of ['aSkin', 'aTop', 'aLow', 'aHair']) g.setAttribute(k, this[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(0.5), 3));
    this.mesh = new THREE.InstancedMesh(g, d.mat, cap); this.mesh.customDepthMaterial = d.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  set(i, x, y, z, ang, s, phase = 0, amp = 0, head = 0, rest = 0) {
    const e = this.mesh.instanceMatrix.array, o = i * 16, c = Math.cos(ang) * s, n = Math.sin(ang) * s;
    e[o] = c; e[o + 1] = 0; e[o + 2] = -n; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = s; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = n; e[o + 9] = 0; e[o + 10] = c; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
    const a = this.anim.array, q = i * 4; a[q] = phase; a[q + 1] = amp; a[q + 2] = head; a[q + 3] = rest;
  }
  dress(i, skin, top, low, hair) {
    for (const [k, c] of [['aSkin', skin], ['aTop', top], ['aLow', low], ['aHair', hair]]) { const t = new THREE.Color(c); this[k].array.set([t.r, t.g, t.b], i * 3); this[k].needsUpdate = true; }
  }
  commit(n) { this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; if (this.vari) this.vari.needsUpdate = true; }
}
