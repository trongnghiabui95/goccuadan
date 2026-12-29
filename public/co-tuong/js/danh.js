// Cảnh di chuyển và đánh nhau. Mỗi loại quân có một đòn riêng, không có máu me: quân thua ngã xuống rồi tan vào bụi.
import * as THREE from 'three';
import { xOf, zOf } from './canh.js';
import { TUONG, SI, VOI, MA, XE, PHAO, TOT } from './luat.js';
import { tieng } from './tieng.js';

const ease = k => k * k * (3 - 2 * k), diu = k => k * k * k * (k * (k * 6 - 15) + 10), out = k => 1 - (1 - k) ** 3, arc = k => Math.sin(k * Math.PI), tex = {};
function soft(kind) {
  if (tex[kind]) return tex[kind];
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128;
  const blob = (X, Y, r, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); };
  if (kind === 'bui') for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (i / 16) * 32; blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 26 + (i % 4) * 5, .24); } else { blob(64, 64, 62, .45); blob(64, 64, 22, 1); }
  return (tex[kind] = new THREE.CanvasTexture(c));
}
const ballGeo = new THREE.SphereGeometry(.055, 12, 8), sliver = new THREE.PlaneGeometry(.012, .11);
const slashGeo = new THREE.RingGeometry(.5, .62, 28, 1, 0, Math.PI * .9).rotateX(-Math.PI / 2);
// Quãng đường: tăng tốc trong đoạn a, đi đều, rồi hãm trong đoạn b
const chay = (k, a, b) => { const v = 1 / (1 - a / 2 - b / 2); return k < a ? v * k * k / (2 * a) : k > 1 - b ? 1 - v * (1 - k) ** 2 / (2 * b) : v * (k - a / 2); };
const UP = new THREE.Vector3(0, 1, 0), O = new THREE.Object3D();

export class Danh {
  constructor(canh) {
    this.c = canh; this.fast = false; this.close = true;
    // Hiệu ứng tạo sẵn một lần rồi dùng lại, để máy không khựng đúng lúc trúng đòn
    const add = (n, f) => Array.from({ length: n }, () => { const m = f(); m.visible = false; canh.scene.add(m); return m; }), glow = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
    this.kho = {
      bui: add(48, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('bui'), transparent: true, depthWrite: false }))),
      sang: add(3, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('sang'), ...glow }))),
      tia: add(3, () => { const m = new THREE.InstancedMesh(sliver, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...glow }), 26); m.frustumCulled = false; return m; }),
      chem: add(2, () => new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({ color: '#fff6e0', side: THREE.DoubleSide, ...glow }))),
      dan: add(1, () => { const m = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: '#2a2725', roughness: .5 })); m.castShadow = true; return m; }),
    };
    this.vong = {};
  }
  // Vẽ thử mọi hiệu ứng một lần lúc tải trang
  warm() { const all = Object.values(this.kho).flat(); for (const m of all) { m.visible = true; m.frustumCulled = false; m.position.set(0, -3, 0); } this.c.render(); this.c.gl.compile(this.c.scene, this.c.cam); for (const m of all) m.visible = false; }
  lay(k) { const a = this.kho[k], i = this.vong[k] = ((this.vong[k] ?? -1) + 1) % a.length, m = a[i]; m.visible = true; m.lan = (m.lan || 0) + 1; return m; }
  // Chạy hiệu ứng trên một vật mượn từ kho, xong thì cất
  fxOn(m, time, f) { const id = m.lan; return this.tw(time, k => { if (m.lan === id) f(k); }).then(() => { if (m.lan === id) m.visible = false; }); }
  get k() { return this.fast ? .55 : 1; }
  tw(t, f) { return this.c.tween(t * this.k, f); }
  wait(t) { return this.tw(t, () => {}); }
  // Đổi tư thế muốn tới; lò xo ở từng khớp lo phần chuyển động
  set(q, goal) { q.gap = 1 / this.k; Object.assign(q.act, goal); }
  async to(q, t, goal) { this.set(q, goal); await this.wait(t); }
  rest(q) { q.act = {}; }

  puff(p, n = 7, r = .5, color = '#c9b18a', up = .3, size = .5) {
    const dark = this.c.time === 'dem' ? .45 : 1, { x, y, z } = p;
    for (let i = 0; i < n; i++) {
      const m = this.lay('bui'), a = i / n * 6.3 + Math.random(), d = r * (.5 + Math.random() * .7), h = up * (.4 + Math.random()), s = size * (.6 + Math.random() * .7), r0 = Math.random() * 6, spin = (Math.random() - .5) * .9; m.material.color.set(color).multiplyScalar(dark);
      this.fxOn(m, .9 + Math.random() * .6, k => { const e = out(k); m.position.set(x + Math.cos(a) * d * e, y + .08 + h * e, z + Math.sin(a) * d * e); m.scale.setScalar(s * (.35 + e)); m.material.opacity = .5 * Math.min(1, k * 12) * (1 - k) ** 1.5; m.material.rotation = r0 + spin * k; });
    }
  }
  spark(p, n = 14, color = '#ffd58a', speed = 1.6) {
    const g = this.lay('tia'), q = p.clone(), d = new THREE.Vector3(), v = Array.from({ length: n }, () => new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(speed * (.4 + Math.random())));
    g.count = n; g.position.set(0, 0, 0); g.material.color.set(color);
    this.fxOn(g, .38, k => { const t = k * .38; v.forEach((u, i) => { O.position.copy(q).addScaledVector(u, t); O.position.y -= 2.4 * t * t; d.copy(u); d.y -= 4.8 * t; O.quaternion.setFromUnitVectors(UP, d.normalize()); O.scale.setScalar(1 - k * .7); O.updateMatrix(); g.setMatrixAt(i, O.matrix); }); g.instanceMatrix.needsUpdate = true; g.material.opacity = 1 - k; });
  }
  glow(p, s, time, color = '#ffb45a') { const m = this.lay('sang'); m.position.copy(p); m.material.color.set(color); this.fxOn(m, time, k => { m.scale.setScalar(s * (.4 + out(k) * .8)); m.material.opacity = (1 - k) ** 1.5; }); }
  slash(p, a, tilt = .3) { const m = this.lay('chem'); m.position.copy(p); m.rotation.set(tilt, a, 0); this.fxOn(m, .24, k => { m.rotation.y = a + 1.8 - out(k) * 3; m.scale.setScalar(.75 + k * .2); m.material.opacity = .5 * Math.min(1, k * 8) * (1 - k * k); }); }
  shake(v = .05) { const c = this.c, r = c.rung; this.tw(.45, k => { const a = v * .45 * (1 - k) ** 2; r.x = Math.sin(k * 21) * a * .6; r.y = Math.sin(k * 27 + 1) * a; if (k === 1) r.x = r.y = 0; }); }

  // Đi tới (x, z). lead: gọi khi gần tới nơi để lấy đà nối liền vào đòn đánh
  async go(q, x, z, { jump = 0, speed = 1, a = .24, b = .3, lead = null } = {}) {
    const p = q.obj.position, x0 = p.x, z0 = p.z, d = Math.hypot(x - x0, z - z0);
    if (d < .01) { lead?.(); return; }
    const face = Math.atan2(x - x0, z - z0), da = Math.abs(Math.atan2(Math.sin(face - q.obj.rotation.y), Math.cos(face - q.obj.rotation.y)));
    q.walk = 1; const turned = this.turn(q, face, .22); if (da > .5) await this.wait(.1 + da * .06);
    if (!jump) tieng.buoc(d); else { this.set(q, { nhun: -.07, minh: .06 }); await turned; await this.wait(.08); }
    const heavy = q.kind === VOI || q.kind === XE || q.kind === MA; let last = 0;
    await this.tw(jump ? .72 : (.4 + Math.min(d, 6) * .22) / speed, k => {
      const e = jump ? k : chay(k, a, b); p.set(x0 + (x - x0) * e, 0, z0 + (z - z0) * e); p.y = this.dip(p.z) * (jump ? 0 : 1) + (jump ? arc(k) * jump : 0);
      if (jump) { const m = Math.cos(k * Math.PI); Object.assign(q.act, { nhun: 0, minh: -m * .3, truoc: k < .75 ? -.8 : -.1, goi: k < .7 ? 1.1 : 0, sau: k < .3 ? .5 : k < .8 ? -.35 : 0, goiS: k < .3 || k > .85 ? 0 : -.6 }); q.walk = 0; }
      if (heavy && !jump && k - last > .22) { last = k; this.puff(p, 2, .2, '#c9b18a', .12, .32); }
      if (lead && k > .6) { lead(); lead = null; }
    });
    q.walk = 0; if (jump) { this.set(q, { minh: .05, nhun: -.08, truoc: 0, goi: 0, sau: 0, goiS: 0 }); this.wait(.14).then(() => { if (!q.busy) q.act = {}; }); } p.y = this.dip(p.z);
  }
  // Lội qua sông thì thấp xuống
  dip(z) { return -.17 * Math.max(0, 1 - (Math.abs(z) / .5) ** 4); }
  turn(q, a, t = .16) {
    const a0 = q.obj.rotation.y, d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    if (Math.abs(d) < .02) { q.obj.rotation.y = a; return Promise.resolve(); }
    return this.tw(t * (.8 + Math.abs(d) * .55), k => { q.obj.rotation.y = a0 + d * ease(k); });
  }

  async move(q, to, foe) {
    const x = xOf(to), z = zOf(to);
    if (!foe) {
      await this.go(q, x, z, q.kind === MA ? { jump: .5 } : {});
      if (q.kind === MA) { this.puff(q.obj.position, 5, .35); tieng.dap(); }
      q.walk = 1; await this.turn(q, q.home, .25); q.walk = 0; return;
    }
    const p = q.obj.position, dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const cine = this.close && !this.fast && this.c.view !== 'tren', back = { pos: this.c.cam.position.clone(), at: this.c.orbit.target.clone() };
    q.busy = foe.busy = true; q.obj.visible = foe.obj.visible = true; q.tag.visible = foe.tag.visible = false;
    if (cine) {
      // Máy quay hạ thấp, ghé sát và lệch sang bên để thấy rõ cả hai quân, rồi lướt chậm theo trận đánh
      const far = q.kind === PHAO, w = far ? len * .45 : .5, at = new THREE.Vector3(x - ux * w, .42, z - uz * w);
      const v = back.pos.clone().sub(back.at), th = Math.atan2(v.x, v.z), line = Math.atan2(ux, uz);
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), side = [wrap(line + Math.PI / 2 - th), wrap(line - Math.PI / 2 - th)].sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      const tall = this.c.h > this.c.w, r = Math.min(v.length(), far ? 4.2 + len * (tall ? 2.3 : 1.35) : tall ? 6.4 : 4.7), goc = th + THREE.MathUtils.clamp(side, -1.05, 1.05), S = (r, a) => new THREE.Vector3().setFromSphericalCoords(r, far ? 1.16 : 1.25, a).add(at);
      this.c.cine = true; this.c.fly(S(r, goc), at, 1.05).then(() => { if (q.busy && this.c.cine) { const P = this.c.cam.position; this.luot = true; this.tw(2.4, k => { if (this.luot) { P.copy(S(r * (1 - .07 * diu(k)), goc - Math.sign(side || 1) * .12 * diu(k))); this.c.cam.lookAt(at); } }); } });
      // Quân đứng chắn giữa máy quay và trận đánh thì tạm lui đi
      const C = S(r, goc), D = at.clone().sub(C), L = D.length(); D.divideScalar(L); this.c.che3 = o => { const v = o.clone().sub(C), t = v.x * D.x + (.5 - C.y) * D.y + v.z * D.z; return t < L - .35 && Math.hypot(v.x - D.x * t, v.z - D.z * t) < .5 + .22 * (L - t) / L * 2; };
      await this.wait(.18);
    }
    foe.walk = 1; this.turn(foe, Math.atan2(-dx, -dz), .3).then(() => { foe.walk = 0; }); foe.act.nhin = 1;
    const hit = new THREE.Vector3(x - ux * .12, .5, z - uz * .12), foot = new THREE.Vector3(x, 0, z);
    const fall = (power = .5, up = .15) => this.defeat(foe, ux, uz, power, up), near = (g, goal, o = {}) => this.go(q, x - ux * g, z - uz * g, { speed: 1.1, ...o, lead: () => goal && this.set(q, goal) });
    const thu = { tayLx: -.5, khuyuL: -.4, cui: .16, chanL: -.35, chanR: .3, goiL: .4, goiR: .25, nhun: -.03, tayRx: -.4, tayCo: foe.kind === TOT ? .85 : 0 }, live = foe.kind !== VOI && foe.kind !== XE && foe.kind !== MA;
    if (live && q.kind !== PHAO) this.wait(.3).then(() => { if (!foe.dead) this.set(foe, thu); });
    let fell;

    if (q.kind === TOT) {
      const lui = { tayCo: 1.35, tayRx: .6, khuyuR: -.55, cui: .12, xoay: -.5, chanL: -.5, goiL: .55, chanR: .4, goiR: .2, tayLx: -.35, nhun: -.04, lao: -.06 }, dam = { tayCo: 1.5, tayRx: -.72, khuyuR: .5, cui: .3, xoay: .5, chanL: -.75, goiL: .7, chanR: .6, goiR: .05, nhun: -.07, lao: .4 };
      await near(1.0, lui); await this.wait(.16);
      for (let i = 0; i < 2; i++) {
        this.set(q, dam); await this.wait(.11); tieng.kiem(); this.spark(hit);
        if (i) { fell = fall(.6); await this.wait(.3); break; }
        // Đỡ được nhát đầu nhưng bị đẩy lùi người
        this.set(foe, { cui: -.22, nghieng: .15, tayLx: -.8, lao: -.1 }); await this.wait(.16); this.set(foe, { ...thu, nghieng: 0, lao: 0 }); this.set(q, lui); await this.wait(.3);
      }
      this.rest(q);
    } else if (q.kind === SI) {
      await near(.72, { tayRx: -.8, tayRy: -.95, khuyuR: -.3, xoay: -.75, chanL: -.45, goiL: .5, chanR: .3, nhun: -.03 }); await this.wait(.1); tieng.gio(); const a0 = q.obj.rotation.y;
      this.slash(hit.clone().setY(.52), a0); this.set(q, { tayRy: .95, khuyuR: 0, xoay: .8, lao: .15, cui: .15 }); await this.wait(.09); tieng.kiem(); this.spark(hit); this.set(foe, { cui: -.2, nghieng: -.18, xoay: .3, lao: -.08 });
      await this.wait(.2); this.set(q, { nhun: -.08, xoay: .5, chanL: -.3, chanR: .2 }); if (live) this.set(foe, { ...thu, nghieng: 0, xoay: 0, lao: 0 }); await this.wait(.1); tieng.gio(); this.slash(hit.clone().setY(.55), a0 + Math.PI, -.4);
      // Xoay người chém vòng
      await this.tw(.5, k => { q.obj.rotation.y = a0 + diu(k) * Math.PI * 2; q.fig.position.y = arc(k) * .1; if (k > .15) q.act.nhun = 0; if (k > .66 && !fell) { tieng.kiem(); this.spark(hit); fell = fall(.8, .25); } }); q.obj.rotation.y = a0; this.set(q, { tayRy: .3, xoay: .3, cui: .1, nhun: -.03 }); await this.wait(.3);
    } else if (q.kind === TUONG) {
      await near(.75, { tayRx: -2.7, khuyuR: -.5, tayLx: -.5, xoay: -.45, cui: -.2, chanL: -.5, goiL: .5, chanR: .3 }); await this.wait(.2); tieng.gio();
      this.set(q, { tayRx: -.35, khuyuR: .1, xoay: .45, cui: .42, chanL: -.6, goiL: .65, nhun: -.06, lao: .22, tayLx: .3 }); await this.wait(.12);
      tieng.kiem(); tieng.dap(); this.spark(hit, 24, '#ffe2a0', 2.2); this.shake(.06); this.puff(foot, 6, .5); fell = fall(1, .3); await this.wait(.5);
    } else if (q.kind === MA) {
      // Phi liền một mạch từ chỗ đứng, đâm giáo rồi chồm lên
      q.walk = 1; const px = p.x, pz = p.z, g = len - .85, turn = this.turn(q, Math.atan2(ux, uz), .24); this.set(q, { minh: -.08, co: .1 }); await this.wait(.2); tieng.hi(); this.puff(p, 3, .3); this.set(q, { cui: .3, tayRx: -.25, minh: 0, co: -.1 }); let dust = 0;
      const T = .42 + g * .24, v = 2 * g / T / (1 + .35);
      await this.tw(T, k => { const e = k < .65 ? k * k / (.65 * 1.35) : (2 * k - .65) / 1.35; p.set(px + ux * g * e, 0, pz + uz * g * e); p.y = this.dip(p.z); if (k - dust > .22) { dust = k; this.puff(p, 2, .22, '#c9b18a', .14, .34); } });
      const qx = p.x, qz = p.z, s = Math.min(.55, v * .22); tieng.kiem(); this.spark(hit, 18); this.shake(.05); fell = fall(1.2, .3); this.set(q, { minh: -.5, truoc: -.85, goi: 1.25, sau: .5, cui: .42, tayRx: -.55, dau: .25 }); this.wait(.12).then(() => { q.walk = 0; });
      await this.tw(.52, k => { p.set(qx + ux * s * out(k), 0, qz + uz * s * out(k)); p.y = this.dip(p.z); }); this.set(q, { minh: .05, truoc: 0, goi: .1, sau: 0, cui: .1, tayRx: 0, dau: 0, nhun: -.05 }); await this.wait(.2); tieng.dap(); this.puff(p, 5, .4); this.rest(q);
    } else if (q.kind === XE) {
      // Xe lao thẳng qua quân địch rồi hãm lại ngay ô cờ
      q.walk = 1; const px = p.x, pz = p.z; this.turn(q, Math.atan2(ux, uz), .26); this.set(q, { minh: -.06 }); await this.wait(.26); tieng.buoc(4); tieng.hi(); this.set(q, { cui: .28, tayRx: -.35, minh: 0 }); let dust = 0;
      await this.tw(.62 + Math.min(len, 9) * .15, k => { const e = chay(k, .32, .2); p.set(px + ux * len * e, 0, pz + uz * len * e); p.y = this.dip(p.z); if (k - dust > .13) { dust = k; this.puff(p, 2, .3, '#c9b18a', .2, .42); } if (len * (1 - e) < .8 && !fell) { tieng.dap(); tieng.no(.4); this.shake(.08); this.spark(hit, 16); this.puff(foot, 8, .7); this.set(q, { cui: -.12, dau: -.15 }); fell = fall(1.5, .45); } }); q.walk = 0; this.rest(q);
    } else if (q.kind === VOI) {
      await near(1.15, { voi: -.8, dau: -.3 }); tieng.voi(); this.set(q, { voi: -1, dau: -.36, truoc: -.55, goi: .5, minh: -.16 }); await this.wait(.42);
      this.set(q, { voi: .65, dau: .34, truoc: .05, goi: 0, minh: .07 }); await this.wait(.15);
      tieng.dap(); this.shake(.09); this.puff(foot, 9, .7); this.spark(hit, 8); fell = fall(1.1, .8); await this.wait(.32); this.rest(q); await this.wait(.15);
    } else {
      q.walk = 1; await this.turn(q, Math.atan2(dx, dz)); q.walk = 0; await this.to(q, .42, { cui: .34, nong: -.25 - Math.min(len, 7) * .03, tayRx: -.4, chanL: -.3, goiL: .4 }); await this.wait(.12); tieng.no(1);
      const s = new THREE.Vector3(p.x + ux * .62, .55, p.z + uz * .62); this.glow(s, 1.1, .2); this.puff(s.clone().setY(.4), 9, .45, '#e4ddd0', .3, .55); this.shake(.05);
      this.set(q, { giat: -.55, nong: -.2, cui: -.12, tayRx: .1 }); this.wait(.09).then(() => this.set(q, { giat: 0, cui: .05, nong: 0 }));
      const h = .5 + len * .2, b = this.lay('dan'); let trail = 0;
      await this.fxOn(b, .35 + len * .075, k => { b.position.set(s.x + (x - s.x) * k, .55 - .35 * k + arc(k) * h, s.z + (z - s.z) * k); if (k - trail > .12) { trail = k; this.puff(b.position, 1, .05, '#d8d2c6', .05, .22); } });
      tieng.no(.9); this.glow(hit, 1.9, .3, '#ff9c40'); this.spark(hit, 26, '#ffb35c', 3); this.puff(foot, 14, .9, '#8c7558', .7, .75); this.shake(.12); fell = fall(.9, .8);
    }
    await fell; this.rest(q); this.luot = false; const ve = cine && this.c.fly(back.pos, back.at, 1); if (cine) this.c.che3 = null;
    await this.go(q, x, z, { speed: 1.1 });
    p.set(x, 0, z); q.fig.position.set(0, 0, 0); q.walk = 1; await this.turn(q, q.home, .25); q.walk = 0; q.act = {}; q.busy = false; q.tag.visible = true;
    await ve; if (cine) this.c.cine = false; if (!this.c.flying) this.c.orbit.enabled = true;
  }

  async defeat(f, ux, uz, power, up) {
    const p = f.obj.position, x0 = p.x, z0 = p.z, big = f.kind === VOI || f.kind === XE || f.kind === MA || f.kind === PHAO, S = f.fig.scale.x, lift = (big ? up * .35 : up) / S;
    f.dead = 1; f.walk = 0; const at = f.men.map(m => [m.position.x, m.position.z, m.rotation.y, Math.random() * .5 - .25, Math.random() * .08]);
    // Trúng đòn: giật người, khuỵu gối, rồi mới ngã
    this.set(f, { cui: -.38, ngua: -.25, nghieng: .2, xoay: -.35, tayRx: -.9, tayRz: -.75, tayRy: 0, tayLx: -1, tayLz: .8, tayCo: .4, khuyuL: -.3, khuyuR: -.3, chanL: -.25, chanR: -.1, goiL: .95, goiR: .75, nhun: -.06, lao: 0, minh: -.12, truoc: -.3, goi: .6 });
    const time = big ? .95 : .85; this.wait(time * .55).then(() => this.set(f, { cui: -.06, ngua: 0, nghieng: 0, xoay: .1, tayRx: -.3, tayRz: -.95, tayLx: -.2, tayLz: 1, goiL: .4, goiR: .12, chanL: -.25, chanR: -.05, nhun: 0, minh: 0, truoc: .1, goi: .3 }));
    let dat = false;
    await this.tw(time, k => {
      const e = out(k); p.set(x0 + ux * power * e, 0, z0 + uz * power * e); const u0 = THREE.MathUtils.clamp((k - .04) / .72, 0, 1), y = 4 * u0 * (1 - u0) * lift;
      f.men.forEach((m, i) => {
        // Góc ngã tăng dần như rơi tự do, chạm đất nảy nhẹ
        const t = Math.max(0, k - .08 - at[i][4]), n = .62, u = Math.min(1, t / n), w = t > n ? Math.sin(Math.min(1, (t - n) / .22) * Math.PI) * .07 : 0, g = u ** 1.9 - w;
        if (big) { m.rotation.z = 1.42 * g; m.position.y = y + .38 * g; } else { m.rotation.x = -1.5 * g; m.rotation.y = at[i][2] + at[i][3] * g; m.position.y = y + .15 * g; m.position.z = at[i][1] - i * .25 * g; }
        if (u === 1 && !dat) { dat = true; tieng.dap(); this.puff(p, big ? 9 : 6, big ? .7 : .5); }
      });
    });
    await this.wait(.18); this.tan(f, S);
  }
  // Tan vào bụi, chạy ngầm trong lúc bên thắng bước vào ô
  async tan(f, S) {
    await this.wait(.15); const p = f.obj.position; this.puff(p.clone().setY(.05), 10, .4, '#d9c8a6', .5, .6); tieng.bay();
    await this.tw(.5, k => { f.fig.position.y = -.55 * k * k; f.fig.scale.setScalar(S * (1 - .3 * k * k)); }); f.bo();
  }
}
