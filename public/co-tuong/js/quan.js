// Nhân vật của bảy loại quân. Mỗi nhân vật nhìn về +z, chân ở y=0, gồm vài bộ phận có khớp riêng.
import * as THREE from 'three';
import { Khoi } from './khoi.js';
import { TUONG, SI, VOI, MA, XE, PHAO, TOT } from './luat.js';

const SKIN = '#f2c29b', INK = '#2b2320', WOOD = '#8a5a33', WOOD2 = '#6d4426', STEEL = '#dfe6ea', STRAW = '#ecd08c', BRONZE = '#b9873f';
export const PHE = {
  1: { main: '#d8392b', dark: '#9c221c', soft: '#f3a08a', trim: '#ffcf5a', horse: '#a4582f', mane: '#4b2417', ele: '#b7a69a' },
  '-1': { main: '#2467b8', dark: '#173f7c', soft: '#9cc7ee', trim: '#f4f7fa', horse: '#e9e4da', mane: '#77808c', ele: '#8f9aa8' },
};

function face(k, y, z = 0, r = .15) {
  k.ball(SKIN, r, [0, y, z]);
  for (const s of [-1, 1]) {
    k.ball(INK, .021, [s * .055, y + .008, z + r * .93], [1, 1.35, .6], 8);
    k.ball('#f09a86', .026, [s * .092, y - .04, z + r * .82], [1, .7, .5], 8);
    k.ball(SKIN, .032, [s * r, y, z], 1, 8);
  }
}
const legs = (P, tall = .2) => {
  const f = () => new Khoi().tube('#f7efe0', .058, .062, tall, [0, -tall / 2, 0]).ball(INK, .072, [0, -tall + .02, .03], [1, .6, 1.4], 10).done();
  return { legL: [f(), [-.085, tall + .02, 0]], legR: [f(), [.085, tall + .02, 0]] };
};
const arm = (c, cuff) => new Khoi().tube(c, .06, .075, .2, [0, -.09, 0]).ring(cuff, .068, .014, [0, -.18, 0], [Math.PI / 2, 0, 0], 12).ball(SKIN, .055, [0, -.215, 0], 1, 10);

function tunic(k, P, y = .2) {
  k.lathe(P.main, [[.001, .34], [.12, .33], [.155, .24], [.165, .14], [.2, .02], [.215, -.05], [.001, -.05]], [0, y + .05, 0]);
  k.ring(P.trim, .205, .016, [0, y + .01, 0], [Math.PI / 2, 0, 0]);
  k.ring(P.dark, .165, .026, [0, y + .18, 0], [Math.PI / 2, 0, 0]).ball(P.trim, .04, [0, y + .18, .175], [1, 1, .5], 10);
}

function tot(P) {
  const b = new Khoi();
  tunic(b, P);
  face(b, .68);
  // Nón dấu của lính
  b.lathe(STRAW, [[.23, 0], [.235, .012], [.1, .105], [.03, .15], [.001, .155]], [0, .755, 0]);
  b.ring(P.main, .225, .016, [0, .76, 0], [Math.PI / 2, 0, 0]).tube(P.main, .012, .02, .07, [0, .935, 0]).ball(P.main, .03, [0, .975, 0], [1, 1.4, 1], 8);
  const r = arm(P.main, P.trim).tube(WOOD, .014, .014, .98, [0, -.12, .05]).lathe(STEEL, [[.001, .17], [.035, .05], [.012, 0]], [0, .37, .05], [0, 0, 0], 1, 8)
    .ball(P.main, .036, [0, .36, .05], [1, .8, 1], 8);
  const l = arm(P.main, P.trim).lathe(STRAW, [[.001, .05], [.09, .035], [.15, 0], [.001, -.005]], [-.03, -.13, .08], [Math.PI / 2, 0, -.2]).ring(P.main, .145, .018, [-.03, -.13, .085], [0, -.2, 0]).ball(P.trim, .035, [-.035, -.13, .13], 1, 8);
  return { body: [b.done()], ...legs(P), armR: [r.done(), [.19, .52, 0]], armL: [l.done(), [-.19, .52, 0]] };
}

function si(P) {
  const b = new Khoi();
  // Áo thụng dài chấm đất
  b.lathe(P.main, [[.001, .56], [.11, .55], [.15, .42], [.165, .28], [.23, .03], [.235, 0], [.001, 0]], [0, .02, 0]);
  b.ring(P.trim, .23, .018, [0, .04, 0], [Math.PI / 2, 0, 0]).box(P.trim, .05, .42, .02, [0, .3, .185], [-.17, 0, 0]);
  b.box('#fff6df', .15, .13, .02, [0, .42, .16], [-.12, 0, 0]).ball(P.dark, .035, [0, .42, .175], [1, 1, .4], 8);
  face(b, .72);
  b.path(INK, [[-.07, .675, .14], [-.03, .69, .155], [0, .685, .158]], .009, 5).path(INK, [[.07, .675, .14], [.03, .69, .155], [0, .685, .158]], .009, 5);
  // Mũ cánh chuồn
  b.tube(INK, .14, .155, .1, [0, .83, -.01]).ball(INK, .115, [0, .89, -.045], [1, .95, .8]).ring(P.trim, .152, .013, [0, .8, -.01], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) b.ball(INK, .13, [s * .25, .85, -.08], [1, .32, .12], 12).ball(P.trim, .018, [s * .37, .85, -.075], 1, 6);
  const fan = new THREE.CircleGeometry(.2, 14, Math.PI * .1, Math.PI * .8), back = fan.clone().rotateY(Math.PI);
  const r = arm(P.dark, P.trim).add(fan, '#fffaf0', [0, -.25, .06], [0, 0, 0]).add(back, P.soft, [0, -.25, .057]).tube(WOOD, .01, .01, .2, [0, -.16, .06]);
  const l = arm(P.dark, P.trim).tube('#fffaf0', .03, .03, .2, [0, -.22, .05], [0, 0, Math.PI / 2]).tube(P.dark, .018, .018, .25, [0, -.22, .05], [0, 0, Math.PI / 2]);
  return { body: [b.done()], armR: [r.done(), [.18, .55, 0]], armL: [l.done(), [-.18, .55, 0]] };
}

function tuong(P) {
  const b = new Khoi();
  tunic(b, P);
  b.lathe(P.trim, [[.13, .2], [.175, .12], [.172, 0]], [0, .36, 0]).ball(P.dark, .06, [0, .47, .15], [1, 1, .4]);
  for (const s of [-1, 1]) b.ball(P.trim, .085, [s * .18, .55, 0], [1, .7, 1]);
  // Áo choàng
  b.lathe(P.dark, [[.12, .5], [.2, .3], [.29, 0], [.28, 0], [.19, .3], [.11, .5]], [0, .08, -.03], [0, 0, 0], [1, 1, .8]);
  face(b, .72);
  b.lathe(INK, [[.001, 0], [.05, .06], [.085, .13]], [0, .53, .1], [-.18, 0, 0], [1, 1, .55], 10);
  for (const s of [-1, 1]) b.path(INK, [[0, .69, .155], [s * .05, .685, .155], [s * .1, .65, .14]], .012, 6);
  // Mũ trụ vàng có ngù
  b.lathe(P.trim, [[.165, 0], [.162, .05], [.12, .12], [.04, .16], [.02, .22], [.001, .22]], [0, .77, -.005]).ring(P.main, .165, .02, [0, .785, -.005], [Math.PI / 2, 0, 0]).ball(P.main, .05, [0, 1.02, 0], [1, 1.5, 1]);
  // Lọng che
  b.tube(WOOD, .014, .014, 1.35, [-.24, .68, -.2]);
  b.lathe(P.main, [[.36, 0], [.35, .02], [.2, .1], [.001, .15]], [-.2, 1.3, -.16]).tube(P.trim, .362, .362, .075, [-.2, 1.27, -.16], [0, 0, 0], 1, 20).ball(P.trim, .035, [-.2, 1.47, -.16], 1, 8);
  const r = arm(P.main, P.trim).tube(INK, .018, .018, .12, [0, -.22, .05], [Math.PI / 2, 0, 0]).box(P.trim, .11, .03, .03, [0, -.22, .12]).box(STEEL, .06, .016, .5, [0, -.22, .38]).add(new THREE.ConeGeometry(.032, .1, 4), STEEL, [0, -.22, .67], [Math.PI / 2, 0, 0], [1, 1, .4]);
  return { body: [b.done()], ...legs(P), armR: [r.done(), [.2, .53, 0]], armL: [arm(P.main, P.trim).done(), [-.2, .53, 0]] };
}

function rider(k, P, y, z, hat) {
  k.lathe(P.main, [[.001, .26], [.09, .25], [.125, .12], [.14, 0], [.001, 0]], [0, y, z]).ring(P.trim, .13, .016, [0, y + .04, z], [Math.PI / 2, 0, 0], 14);
  for (const s of [-1, 1]) k.tube('#f7efe0', .05, .045, .2, [s * .14, y - .05, z + .04], [0, 0, s * .35]).ball(INK, .05, [s * .175, y - .16, z + .06], [1, .7, 1.4], 8);
  face(k, y + .37, z, .13);
  if (hat === 'non') k.lathe(STRAW, [[.22, 0], [.1, .09], [.001, .15]], [0, y + .43, z]).ring(P.main, .21, .014, [0, y + .435, z], [Math.PI / 2, 0, 0]);
  else k.lathe(P.dark, [[.145, 0], [.14, .06], [.08, .13], [.001, .15]], [0, y + .4, z]).ring(P.trim, .145, .016, [0, y + .41, z], [Math.PI / 2, 0, 0]).ball(P.trim, .035, [0, y + .57, z], [1, 1.5, 1], 8);
}
const leg4 = (c, hoof, r, h, x, z) => {
  const pair = s => new Khoi().tube(c, r, r * .85, h, [s * x, -h / 2, z]).tube(hoof, r * .95, r, .05, [s * x, -h + .02, z])
    .tube(c, r, r * .85, h, [-s * x, -h / 2, -z]).tube(hoof, r * .95, r, .05, [-s * x, -h + .02, -z]).done();
  return { legL: [pair(1), [0, h, 0]], legR: [pair(-1), [0, h, 0]] };
};
function horse(k, P, y, z = 0, s = 1) {
  const at = (x, a, b) => [x * s, y + a * s, z + b * s];
  k.ball(P.horse, .17 * s, at(0, .02, 0), [.88, .9, 1.75]);
  k.tube(P.horse, .075 * s, .12 * s, .32 * s, at(0, .19, .3), [.55, 0, 0]);
  k.ball(P.horse, .095 * s, at(0, .35, .42), [.85, .9, 1.1]).ball(P.horse, .075 * s, at(0, .29, .54), [.85, .85, 1.1]).ball(P.mane, .05 * s, at(0, .27, .6), [1, .7, .5], 8);
  for (const e of [-1, 1]) k.add(new THREE.ConeGeometry(.03 * s, .09 * s, 6), P.horse, at(e * .05, .46, .38)).ball(INK, .017 * s, at(e * .076, .37, .47), 1, 6);
  k.path(P.mane, [at(0, .46, .36), at(0, .36, .27), at(0, .2, .17)], .035 * s, 6);
  k.path(P.mane, [at(0, .08, -.28), at(0, .06, -.4), at(0, -.12, -.44)], .04 * s, 8);
  k.ring(P.main, .083 * s, .012 * s, at(0, .3, .5), [.2, 0, 0], 12);
}
function ma(P) {
  const b = new Khoi();
  horse(b, P, .42);
  b.lathe(P.dark, [[.17, 0], [.165, .1], [.1, .16]], [0, .4, -.02], [0, 0, 0], [1, 1, 1.15]).ring(P.trim, .172, .014, [0, .41, -.02], [Math.PI / 2, 0, 0]);
  rider(b, P, .55, -.03);
  const r = arm(P.main, P.trim).tube(WOOD, .015, .015, .95, [0, -.2, .1], [Math.PI / 2, 0, 0]).lathe(STEEL, [[.001, .18], [.04, .05], [.012, 0]], [0, -.2, .56], [Math.PI / 2, 0, 0], 1, 8).ball(P.main, .038, [0, -.2, .55], 1, 8);
  return { body: [b.done()], ...leg4(P.horse, INK, .045, .34, .1, .18), armR: [r.done(), [.15, .78, -.03]], armL: [arm(P.main, P.trim).done(), [-.15, .78, -.03]] };
}

function voi(P) {
  const b = new Khoi(), g = P.ele;
  b.ball(g, .29, [0, .5, -.05], [.92, .9, 1.15], 18).ball(g, .2, [0, .62, .3], [1, 1.02, .95], 16);
  for (const s of [-1, 1]) {
    b.ball(g, .17, [s * .22, .63, .22], [.95, 1.1, .22], 14).ball('#e8b9a8', .12, [s * .225, .62, .245], [.95, 1.1, .2], 12);
    b.ball(INK, .022, [s * .1, .67, .475], 1, 8);
    b.path('#fffaf0', [[s * .1, .53, .42], [s * .13, .45, .54], [s * .11, .47, .66]], .024, 8);
  }
  b.path(g, [[0, .55, -.36], [0, .45, -.43], [0, .33, -.42]], .018, 6);
  b.lathe(P.main, [[.29, -.13], [.285, 0], [.2, .17], [.001, .22]], [0, .57, -.08], [0, 0, 0], [.98, 1, 1.03]).ring(P.trim, .288, .02, [0, .45, -.08], [Math.PI / 2, 0, 0]);
  b.ball(P.main, .1, [0, .77, .34], [1, .5, .8]).ball(P.trim, .03, [0, .8, .4], 1, 8);
  rider(b, P, .8, -.08, 'non');
  const t = new Khoi().path(g, [[0, 0, 0], [0, -.14, .07], [0, -.3, .07], [0, -.38, .15]], .055, 12).ball(g, .06, [0, -.38, .16], 1, 8);
  return { body: [b.done()], ...leg4(g, '#f1e7da', .085, .3, .15, .19), trunk: [t.done(), [0, .58, .46]] };
}

const wheel = (r, P) => {
  const k = new Khoi().ring(WOOD2, r, .026, [0, 0, 0], [0, Math.PI / 2, 0], 22).ring(P.trim, r * .82, .01, [0, 0, 0], [0, Math.PI / 2, 0], 18).tube(P.trim, .04, .04, .07, [0, 0, 0], [0, 0, Math.PI / 2], 1, 10);
  for (let i = 0; i < 4; i++) k.box(WOOD, .02, r * 2, .025, [0, 0, 0], [i * Math.PI / 4, 0, 0]);
  return k;
};
const wheels = (r, x, P) => { const a = wheel(r, P).done(), k = new Khoi(); k.list.push(a.clone().translate(x, 0, 0), a.translate(-x, 0, 0)); return k.tube(WOOD2, .02, .02, x * 2, [0, 0, 0], [0, 0, Math.PI / 2]).done(); };

function xe(P) {
  const b = new Khoi();
  // Thùng xe, mui che, một ngựa kéo
  b.box(P.main, .42, .2, .38, [0, .33, -.24]).box(P.trim, .44, .03, .4, [0, .44, -.24]).box(P.dark, .43, .04, .39, [0, .24, -.24]);
  for (const s of [-1, 1]) {
    b.tube(WOOD, .012, .012, .55, [s * .19, .68, -.4]).tube(WOOD, .012, .012, .55, [s * .19, .68, -.08]);
    b.tube(WOOD, .014, .014, .6, [s * .13, .33, .2], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.ConeGeometry(.4, .2, 4, 1), P.dark, [0, 1.04, -.24], [0, Math.PI / 4, 0]).add(new THREE.CylinderGeometry(.4, .4, .03, 4), P.trim, [0, .94, -.24], [0, Math.PI / 4, 0]).ball(P.trim, .035, [0, 1.16, -.24], 1, 8);
  b.lathe(P.soft, [[.001, .24], [.09, .22], [.12, 0]], [0, .44, -.24]);
  face(b, .77, -.24, .11);
  b.lathe(P.main, [[.12, 0], [.1, .06], [.001, .09]], [0, .81, -.24]);
  horse(b, P, .36, .27, .8);
  const l = leg4(P.horse, INK, .036, .29, .075, .14);
  for (const k of ['legL', 'legR']) l[k][1] = [0, .29, .27];
  return { body: [b.done()], ...l, wheel: [wheels(.2, .25, P), [0, .22, -.24]] };
}

function phao(P) {
  const b = new Khoi();
  b.box(WOOD, .08, .09, .62, [-.1, .26, -.02], [-.18, 0, 0]).box(WOOD, .08, .09, .62, [.1, .26, -.02], [-.18, 0, 0]).box(P.main, .26, .06, .1, [0, .3, .12]);
  // Pháo thủ đứng sau
  b.lathe(P.main, [[.001, .5], [.1, .49], [.13, .36], [.14, .24], [.18, .02], [.001, .02]], [.0, .02, -.36]).ring(P.trim, .172, .015, [0, .07, -.36], [Math.PI / 2, 0, 0]).ring(P.dark, .142, .02, [0, .27, -.36], [Math.PI / 2, 0, 0]);
  face(b, .64, -.36, .135);
  b.ball(P.dark, .145, [0, .68, -.38], [1, .8, 1]).ring(P.trim, .138, .02, [0, .68, -.365], [Math.PI / 2 - .15, 0, 0]).ball(P.dark, .04, [.13, .67, -.44], 1, 8);
  for (const s of [-1, 1]) b.tube(P.main, .045, .05, .24, [s * .15, .43, -.27], [-.9, 0, s * .2]).ball(SKIN, .045, [s * .13, .35, -.18], 1, 8);
  const g = new Khoi().lathe(BRONZE, [[.001, -.24], [.07, -.22], [.115, -.14], [.1, .1], [.085, .36], [.11, .4], [.11, .46], [.065, .46], [.06, .3]], [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const z of [-.1, .08, .24]) g.ring(P.trim, .105 - (z + .1) * .04, .014, [0, 0, z], [0, 0, 0], 16);
  g.ball(INK, .062, [0, 0, .44], [1, 1, .15], 10).ball(BRONZE, .04, [0, 0, -.26], 1, 8);
  return { body: [b.done()], gun: [g.done(), [0, .4, .1], [-.22, 0, 0]], wheel: [wheels(.2, .21, P), [0, .21, .1]] };
}

const MAKE = { [TUONG]: tuong, [SI]: si, [VOI]: voi, [MA]: ma, [XE]: xe, [PHAO]: phao, [TOT]: tot };
const SIZE = { [TUONG]: 1.0, [SI]: .98, [VOI]: .95, [MA]: .95, [XE]: .9, [PHAO]: .98, [TOT]: .94 };
const HEAD = { [TUONG]: 1.5, [SI]: 1.05, [VOI]: 1.38, [MA]: 1.2, [XE]: 1.2, [PHAO]: .95, [TOT]: 1.05 };
export const HAN = { 1: '帥', 2: '仕', 3: '相', 4: '傌', 5: '俥', 6: '炮', 7: '兵', '-1': '將', '-2': '士', '-3': '象', '-4': '馬', '-5': '車', '-6': '砲', '-7': '卒' };
export const TEN = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];

const kho = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide });
const labels = {};
export const chu = { viet: false };

function badge(p) {
  const key = p + (chu.viet ? 'v' : 'h');
  if (labels[key]) return labels[key];
  const c = document.createElement('canvas'), x = c.getContext('2d'), red = p > 0;
  c.width = c.height = 128;
  x.fillStyle = red ? '#c22a1e' : '#174f9c'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.fillStyle = '#fffdf4'; x.beginPath(); x.arc(64, 64, 53, 0, 7); x.fill();
  x.fillStyle = red ? '#c22a1e' : '#174f9c'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const t = chu.viet ? TEN[Math.abs(p)] : HAN[p];
  x.font = chu.viet ? `800 ${t.length > 4 ? 40 : t.length > 3 ? 44 : t.length > 2 ? 52 : 66}px "Be Vietnam Pro",sans-serif` : '700 78px "Noto Serif TC","Songti TC","PMingLiU",serif';
  x.fillText(t, 64, 68, 104);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4;
  return (labels[key] = new THREE.SpriteMaterial({ map: m, transparent: true, depthTest: false, toneMapped: false, fog: false }));
}
export const quenChu = () => { for (const k in labels) { labels[k].map.dispose(); labels[k].dispose(); delete labels[k]; } };

export class Quan {
  constructor(p, shadows = true) {
    this.p = p; this.side = Math.sign(p); this.kind = Math.abs(p); this.t = Math.random() * 9; this.walk = 0;
    this.obj = new THREE.Group(); this.fig = new THREE.Group(); this.obj.add(this.fig);
    this.fig.scale.setScalar(SIZE[this.kind]);
    const def = kho[p] ||= MAKE[this.kind](PHE[this.side]);
    this.part = {};
    for (const [n, [geo, pos = [0, 0, 0], rot = [0, 0, 0]]] of Object.entries(def)) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadows; m.position.set(...pos); m.rotation.set(...rot); m.userData.rest = rot;
      this.part[n] = m; this.fig.add(m);
    }
    this.tag = new THREE.Sprite(badge(p)); this.tag.renderOrder = 5; this.tag.center.set(.5, .5);
    this.obj.add(this.tag);
    this.face(0);
  }
  relabel() { this.tag.material = badge(this.p); }
  get home() { return this.side > 0 ? Math.PI : 0; }
  face(a) { this.obj.rotation.y = this.home + a; }
  // top: 0 nhìn nghiêng, 1 nhìn thẳng từ trên xuống. Nhìn từ trên thì chữ to, phủ lên nhân vật.
  pose(dt, top, size, big = 1) {
    this.t += dt * (this.walk ? 11 : 1.7);
    const w = this.walk, s = Math.sin(this.t), P = this.part;
    this.fig.position.y = w ? Math.abs(s) * .05 * w : 0;
    this.fig.rotation.z = w ? s * .04 * w : 0;
    P.body.scale.y = 1 + (w ? 0 : s * .012);
    if (P.legL) { P.legL.rotation.x = s * .6 * w; P.legR.rotation.x = -s * .6 * w; }
    if (P.armL && !this.busy) { P.armL.rotation.x = -s * .5 * w - .15; P.armR.rotation.x = s * .25 * w - (this.kind === SI ? .6 : 0); }
    if (P.trunk && !this.busy) P.trunk.rotation.x = Math.sin(this.t * .7) * .15;
    if (P.wheel && w) P.wheel.rotation.x += dt * 9 * w;
    this.obj.scale.setScalar(big);
    this.tag.position.set(0, (HEAD[this.kind] + .16) * (1 - top) + .7 * top, 0);
    this.tag.scale.setScalar(size * (1 + top * .85) / (1 + (big - 1) * top));
  }
}
