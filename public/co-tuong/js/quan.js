// Quân cờ kiểu người thật. Mô hình dựng bằng scripts/co-tuong/dung.py, nằm trong mau/quan.bin.
import * as THREE from 'three';
import { TUONG, SI, VOI, MA, XE, PHAO, TOT } from './luat.js';

export const PHE = {
  1: { main: '#a3241a', dark: '#4d1511', trim: '#d8a548' },
  '-1': { main: '#23508f', dark: '#14243f', trim: '#c3ccd6' },
};
export const HAN = { 1: '帥', 2: '仕', 3: '相', 4: '傌', 5: '俥', 6: '炮', 7: '兵', '-1': '將', '-2': '士', '-3': '象', '-4': '馬', '-5': '車', '-6': '砲', '-7': '卒' };
export const TEN = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];
const TEP = { [TUONG]: 'tuong', [SI]: 'si', [VOI]: 'voi', [MA]: 'ma', [XE]: 'xe', [PHAO]: 'phao', [TOT]: 'tot' };
const CO = { [TUONG]: .5, [SI]: .48, [VOI]: .43, [MA]: .43, [XE]: .4, [PHAO]: .45, [TOT]: .42 };   // mét sang ô cờ
const LUI = { [XE]: -.75, [MA]: -.3, [VOI]: -.35, [PHAO]: 0 };                                       // dời cho quân đứng giữa ô
const CAO = { [TUONG]: 1.42, [SI]: 1.0, [VOI]: 1.38, [MA]: 1.16, [XE]: 1.12, [PHAO]: .92, [TOT]: .98 };
// Một quân Tốt là tốp ba lính
const DOI = [[0, .3], [-.42, -.22], [.42, -.26]];

const MAT = [[.62, 0], [.62, 0], [.5, .25], [.93, 0], [.7, 0], [.3, .9], [.72, 0], [.85, 0], [.88, 0], [.52, 0], [.68, .05], [.6, 0], [.34, .9]];
let mat, kho = {}, goc;
const load = (u) => fetch(new URL('../mau/' + u, import.meta.url)).then(r => { if (!r.ok) throw new Error(u); return r; });
const bitmap = async u => { const im = new Image(); im.src = URL.createObjectURL(await (await load(u)).blob()); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); URL.revokeObjectURL(im.src); return x.getImageData(0, 0, c.width, c.height); };
function stack(im, srgb) { const n = im.height / im.width, t = new THREE.DataArrayTexture(new Uint8Array(im.data.buffer), im.width, im.width, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }

export async function napQuan(small, tick = () => {}) {
  let done = 0; const one = p => p.then(x => { tick(++done / 4); return x; }), s = small ? '-s' : '';
  const [meta, bin, mau, go] = await Promise.all([one(load('quan.json').then(r => r.json())), one(load('quan.bin').then(r => r.arrayBuffer())), one(bitmap(`mau${s}.webp`)), one(bitmap(`go${s}.webp`))]);
  goc = { meta, bin };
  const U = { uMau: { value: stack(mau, true) }, uGo: { value: stack(go) }, uMat: { value: MAT.map(m => new THREE.Vector2(...m)) } };
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lop;attribute float toi;attribute vec2 vt;varying vec2 vT;varying float vL;varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=vt;vL=lop;vK=toi;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;uniform sampler2DArray uMau,uGo;uniform vec2 uMat[13];varying vec2 vT;varying float vL;varying float vK;`)
      .replace('#include <map_fragment>', 'int lop=int(vL+.5);vec3 q=vec3(vT,float(lop));diffuseColor.rgb*=texture(uMau,q).rgb*(lop<2?1.15:lop==2?1.25:1.5)*mix(.5,1.,vK);')
      .replace('#include <roughnessmap_fragment>', 'float cao=texture(uGo,q).r;float roughnessFactor=clamp(uMat[lop].x+(.5-cao)*.25,.12,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=uMat[lop].y;')
      .replace('#include <normal_fragment_maps>', `if(lop>1){vec2 ax=dFdx(vT),ay=dFdy(vT);vec2 dh=vec2(texture(uGo,vec3(vT+ax,q.z)).r-cao,texture(uGo,vec3(vT+ay,q.z)).r-cao)*(lop==8?.007:.014);
        vec3 P=-vViewPosition,sx=dFdx(P),sy=dFdy(P),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1)*faceDirection;vec3 g=sign(det)*(dh.x*r1+dh.y*r2);normal=normalize(abs(det)*normal-g);}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vK;reflectedLight.indirectSpecular*=vK*vK;');
  };
}

function hinh(p) {
  if (kho[p]) return kho[p];
  const e = goc.meta[TEP[Math.abs(p)]], b = goc.bin, n = e.n, P = PHE[Math.sign(p)], at = (k, T) => new T(b, ...e.at[k]);
  const q = at('pos', Uint16Array), pos = new Float32Array(n * 3), k4 = at('nor', Int8Array), nor = new Float32Array(n * 3), toi = new Float32Array(n), c4 = at('col', Uint8Array), col = new Float32Array(n * 3);
  const team = [null, P.main, P.dark, P.trim].map(c => c && new THREE.Color(c)), c = new THREE.Color(), W = at('skw', Uint8Array), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) { pos[i * 3 + j] = e.lo[j] + q[i * 3 + j] / 65535 * e.sc; nor[i * 3 + j] = k4[i * 4 + j] / 127; }
    toi[i] = k4[i * 4 + 3] / 127; c.setRGB(c4[i * 4] / 255, c4[i * 4 + 1] / 255, c4[i * 4 + 2] / 255, THREE.SRGBColorSpace); const t = team[c4[i * 4 + 3]]; if (t) c.multiply(t); c.toArray(col, i * 3);
    for (let j = 0; j < 4; j++) sw[i * 4 + j] = W[i * 4 + j] / 255;
  }
  const uv16 = at('uv', Uint16Array), uv = new Float32Array(n * 2), lop = Float32Array.from(at('lay', Uint8Array)); for (let i = 0; i < n * 2; i++) uv[i] = THREE.DataUtils.fromHalfFloat(uv16[i]);
  const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('vt', uv, 2); set('lop', lop, 1); set('toi', toi, 1); set('skinIndex', at('ski', Uint8Array), 4); set('skinWeight', sw, 4);
  g.setIndex(new THREE.BufferAttribute(at('idx', Uint16Array), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 3);
  return (kho[p] = { g, bones: e.bones });
}

const labels = {};
export const chu = { viet: false };
function badge(p) {
  const key = p + (chu.viet ? 'v' : 'h');
  if (labels[key]) return labels[key];
  const c = document.createElement('canvas'), x = c.getContext('2d'), ink = p > 0 ? '#a81f15' : '#143f80';
  c.width = c.height = 128;
  const disc = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(64, 64, r, 0, 7); x.fill(); };
  disc(62, ink); disc(54, '#fbf3df');
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const t = chu.viet ? TEN[Math.abs(p)] : HAN[p];
  x.font = chu.viet ? `800 ${t.length > 4 ? 40 : t.length > 3 ? 44 : t.length > 2 ? 52 : 66}px "Be Vietnam Pro",sans-serif` : '700 80px "Noto Serif TC","Songti TC","PMingLiU",serif';
  x.fillText(t, 64, 68, 104);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4;
  return (labels[key] = new THREE.SpriteMaterial({ map: m, transparent: true, depthTest: false, toneMapped: false, fog: false }));
}
export const quenChu = () => { for (const k in labels) { labels[k].map.dispose(); labels[k].dispose(); delete labels[k]; } };

const NGUOI = ['Pelvis'], sin = Math.sin;
export class Quan {
  constructor(p) {
    this.p = p; this.side = Math.sign(p); this.kind = Math.abs(p); this.t = Math.random() * 9; this.walk = 0; this.gait = 0; this.act = {}; this.dead = 0;
    this.obj = new THREE.Group(); this.fig = new THREE.Group(); this.obj.add(this.fig);
    const { g, bones } = hinh(p), s = CO[this.kind];
    this.fig.scale.setScalar(s);
    // Bộ xương để ngoài cảnh, cả tốp lính dùng chung một bộ
    this.b = {}; const list = bones.map(([n, par, q]) => { const b = new THREE.Bone(); b.position.set(...q); b.userData.q = q; if (par) { const a = this.b[par]; b.position.sub(new THREE.Vector3(...a.userData.q)); a.add(b); } b.userData.at = b.position.clone(); this.b[n] = b; return b; });
    this.roots = list.filter(b => !b.parent); this.roots.forEach(b => b.updateMatrixWorld(true));
    this.sk = new THREE.Skeleton(list); this.men = (this.kind === TOT ? DOI : [[0, LUI[this.kind] || 0]]).map(([x, z], i) => {
      const m = new THREE.SkinnedMesh(g, mat); m.bindMode = 'detached'; m.bind(this.sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(x, 0, z); m.rotation.y = i ? (i - 1.5) * .16 : 0; m.userData.at = m.position.clone(); this.fig.add(m); return m; });
    this.tag = new THREE.Sprite(badge(p)); this.tag.renderOrder = 5; this.obj.add(this.tag); this.face(0);
  }
  relabel() { this.tag.material = badge(this.p); }
  bo() { this.obj.removeFromParent(); this.sk.dispose(); }
  get home() { return this.side > 0 ? Math.PI : 0; }
  face(a) { this.obj.rotation.y = this.home + a; }
  r(n, x = 0, y = 0, z = 0) { const b = this.b[n]; if (b) b.rotation.set(x, y, z); }
  // act: các khớp do đòn đánh điều khiển, cộng thêm vào dáng đi và dáng thở
  pose(dt, top, size, big = 1) {
    this.gait += (this.walk - this.gait) * Math.min(1, dt * 12);
    const w = this.gait, k = this.kind, a = this.act, beast = k === MA || k === XE || k === VOI;
    this.t += dt * (1.6 + w * (k === VOI ? 5 : beast ? 11 : 8.5));
    const t = this.t, s = sin(t), c = Math.cos(t), br = sin(t) * (1 - w), A = n => a[n] || 0, B = this.b;
    if (beast) {
      const f = k === VOI ? .32 : .62;
      for (const [q, ph] of k === VOI ? [['TL', 0], ['SR', .6], ['TR', 3.14], ['SL', 3.74]] : [['TL', 0], ['TR', .7], ['SL', 3], ['SR', 3.6]]) { const u = sin(t + ph), up = Math.max(0, Math.cos(t + ph)), fr = q[0] === 'T'; this.r(q + '1', -u * f * w + (fr ? A('truoc') : A('sau'))); this.r(q + '2', (fr ? 1 : -.8) * up * f * 1.5 * w + (fr ? A('goi') : 0)); }
      B.Minh.position.y = B.Minh.userData.at.y + Math.abs(s) * .05 * w; this.r('Minh', (k === VOI ? 0 : c * .045 * w) + A('minh'));
      this.r('Co', br * .03 + c * .1 * w + A('co')); this.r('DauNgua', -br * .04 - c * .06 * w + A('dau')); this.r('Duoi', .1 + w * .5 + br * .05, 0, sin(t * .7) * .14);
      this.r('DauVoi', br * .02 + A('dau'), sin(t * .4) * .06); this.r('Voi1', sin(t * .8) * .08 + A('voi'), sin(t * .5) * .1); this.r('Voi2', sin(t * .8 - .6) * .12 + A('voi') * .8); this.r('Voi3', sin(t * .8 - 1.2) * .16 + A('voi') * .7); this.r('TaiL', 0, -.12 - sin(t * .9) * .16); this.r('TaiR', 0, .12 + sin(t * .9) * .16);
    } else {
      const f = k === PHAO ? .4 : .55; this.r('L_Thigh', -s * f * w + A('chanL')); this.r('R_Thigh', s * f * w + A('chanR')); this.r('L_Calf', Math.max(0, c) * 1.0 * w + A('goiL')); this.r('R_Calf', Math.max(0, -c) * 1.0 * w + A('goiR'));
      const P = B.Pelvis; P.position.copy(P.userData.at); P.position.y += Math.abs(c) * .04 * w - .02 * w + A('nhun'); this.r('Pelvis', w * .06, s * .07 * w);
    }
    if (B.Banh && (w > .02 || a.lan)) B.Banh.rotation.x += dt * 7 * w;
    if (B.Nong) this.r('Nong', A('nong')); if (B.Gia) B.Gia.position.z = B.Gia.userData.at.z + A('giat');
    this.r('Spine', A('cui') + br * .012, A('xoay') * .5); this.r('Spine2', A('cui') * .5 + br * .02, A('xoay') * .5 - (beast ? 0 : s * .08 * w)); this.r('Head', -A('cui') * .8 + br * .015, sin(t * .23) * .22 * (1 - w) * (a.nhin ? 0 : 1) - A('xoay') * .5);
    this.r('R_UpperArm', A('tayRx') + s * .1 * w, A('tayRy'), A('tayRz')); this.r('R_Forearm', A('khuyuR')); this.r('L_UpperArm', A('tayLx') - s * .2 * w, A('tayLy'), A('tayLz')); this.r('L_Forearm', A('khuyuL'));
    for (const b of this.roots) b.updateMatrixWorld(true);
    this.obj.scale.setScalar(big); this.tag.position.set(0, (CAO[k] + .17) * (1 - top) + .6 * top, 0); this.tag.scale.setScalar(size * (1 + top * .85) / (1 + (big - 1) * top));
  }
}
