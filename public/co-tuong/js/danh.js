// Cảnh di chuyển và đánh nhau. Mỗi loại quân có một đòn riêng, không có máu me: quân thua hoá thành cánh sen bay đi.
import * as THREE from 'three';
import { xOf, zOf } from './canh.js';
import { TUONG, SI, VOI, MA, XE, PHAO, TOT } from './luat.js';
import { PHE } from './quan.js';
import { tieng } from './tieng.js';

const ease = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, arc = k => Math.sin(k * Math.PI);
const petal = new THREE.SphereGeometry(.07, 6, 4).scale(1, .35, .65), puffGeo = new THREE.SphereGeometry(.16, 8, 6), ballGeo = new THREE.SphereGeometry(.1, 12, 8);
const ringGeo = new THREE.RingGeometry(.8, 1, 32).rotateX(-Math.PI / 2);
const slashGeo = new THREE.RingGeometry(.42, .62, 24, 1, 0, Math.PI * 1.1).rotateX(-Math.PI / 2);
const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });

export class Danh {
  constructor(canh) { this.c = canh; this.fast = false; this.close = true; }
  get k() { return this.fast ? .55 : 1; }
  tw(t, f) { return this.c.tween(t * this.k, f); }
  wait(t) { return this.tw(t, () => {}); }

  burst(p, color, n = 16, speed = 2.4) {
    const g = new THREE.InstancedMesh(petal, basic(color), n), o = new THREE.Object3D();
    const v = Array.from({ length: n }, () => [Math.random() * 6.3, .5 + Math.random(), 1 + Math.random() * 1.6, Math.random() * 6]);
    g.frustumCulled = false; this.c.scene.add(g);
    this.tw(1.1, k => {
      const t = k * 1.1;
      v.forEach(([a, s, up, r], i) => { o.position.set(p.x + Math.cos(a) * s * speed * out(k) * .45, Math.max(.03, p.y + up * t * 1.5 - 2.1 * t * t), p.z + Math.sin(a) * s * speed * out(k) * .45); o.rotation.set(r + t * 5, a, t * 4); o.updateMatrix(); g.setMatrixAt(i, o.matrix); });
      g.instanceMatrix.needsUpdate = true; g.material.opacity = 1 - k ** 3;
    }).then(() => { g.removeFromParent(); g.material.dispose(); g.dispose(); });
  }
  flash(geo, p, color, time, f) {
    const m = new THREE.Mesh(geo, basic(color)); m.position.copy(p); this.c.scene.add(m);
    return this.tw(time, k => f(m, k)).then(() => { m.removeFromParent(); m.material.dispose(); });
  }
  wave(p, color, r = 1.1) { this.flash(ringGeo, p.clone().setY(.05), color, .45, (m, k) => { m.scale.setScalar(.2 + r * out(k)); m.material.opacity = .85 * (1 - k); }); }
  smoke(p, n = 5) { for (let i = 0; i < n; i++) { const a = i / n * 6.3; this.flash(puffGeo, p, '#fffaf0', .6, (m, k) => { m.position.set(p.x + Math.cos(a) * .45 * out(k), p.y + k * .4, p.z + Math.sin(a) * .45 * out(k)); m.scale.setScalar(.6 + k * 1.4); m.material.opacity = .8 * (1 - k); }); } }
  slash(p, a, color) { this.flash(slashGeo, p, color, .26, (m, k) => { m.rotation.y = a + 2.2 - k * 3.4; m.scale.setScalar(.8 + k * .5); m.material.opacity = 1 - k * k; }); }

  // Đi trên mặt bàn; Mã phi thân qua, quân khác bước theo đường thẳng
  async go(q, x, z, jump = 0, speed = 1) {
    const p = q.obj.position, x0 = p.x, z0 = p.z, d = Math.hypot(x - x0, z - z0);
    if (d < .01) return;
    await this.turn(q, Math.atan2(x - x0, z - z0));
    q.walk = jump ? .5 : 1;
    if (!jump) tieng.buoc(d);
    await this.tw(jump ? .55 : (.22 + Math.min(d, 6) * .16) / speed, k => { const e = ease(k); p.set(x0 + (x - x0) * e, arc(k) * jump, z0 + (z - z0) * e); q.fig.rotation.x = jump ? -Math.cos(k * Math.PI) * .35 : 0; });
    q.walk = 0; q.fig.rotation.x = 0;
  }
  turn(q, a, t = .13) {
    const a0 = q.obj.rotation.y, d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    if (Math.abs(d) < .02) { q.obj.rotation.y = a; return Promise.resolve(); }
    return this.tw(t, k => { q.obj.rotation.y = a0 + d * ease(k); });
  }

  async move(q, to, foe) {
    const x = xOf(to), z = zOf(to);
    if (!foe) {
      await this.go(q, x, z, q.kind === MA ? .7 : 0);
      if (q.kind === MA) { this.smoke(q.obj.position.clone().setY(.08), 4); tieng.dap(); }
      return this.turn(q, q.home);
    }
    const p = q.obj.position, dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const cine = this.close && !this.fast && this.c.view !== 'tren', back = { pos: this.c.cam.position.clone(), at: this.c.orbit.target.clone() };
    q.busy = foe.busy = true; q.tag.visible = foe.tag.visible = false;
    if (cine) {
      // Máy quay ghé sát và lệch sang bên để thấy cả hai quân, không quân nào che quân nào
      const far = q.kind === PHAO, w = far ? len * .45 : .5, at = new THREE.Vector3(x - ux * w, .5, z - uz * w);
      const v = back.pos.clone().sub(back.at), th = Math.atan2(v.x, v.z), line = Math.atan2(ux, uz);
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sides = [wrap(line + Math.PI / 2 - th), wrap(line - Math.PI / 2 - th)].sort((a, b) => Math.abs(a) - Math.abs(b));
      const turn = THREE.MathUtils.clamp(sides[0], -.95, .95), tall = this.c.h > this.c.w;
      const r = far ? 5 + len * (tall ? 2.6 : 1.7) : tall ? 9.5 : 6.6;
      this.c.cine = true;
      this.c.fly(new THREE.Vector3().setFromSphericalCoords(Math.min(r, v.length()), 1.08, th + turn).add(at), at, .55 * this.k);
    }
    this.turn(foe, Math.atan2(-dx, -dz), .25);
    const hit = new THREE.Vector3(x, .5, z), mid = new THREE.Vector3(x - ux * .3, .55, z - uz * .3);
    const fall = (power = 1, up = .5) => this.defeat(foe, ux, uz, power, up);
    const near = g => this.go(q, x - ux * g, z - uz * g, 0, 1.25);
    const A = q.part, swing = (P, axis, a, b, t) => this.tw(t, k => { P.rotation[axis] = a + (b - a) * ease(k); });
    let fell;

    if (q.kind === TOT) {
      await near(.85);
      for (let i = 0; i < 2; i++) {
        await swing(A.armR, 'x', 0, -.5, .13);
        await this.tw(.12, k => { A.armR.rotation.x = -.5 + 1.9 * k; q.fig.position.z = k * .25; });
        tieng.kiem(); this.burst(mid, '#ffe08a', 6, 1.4);
        foe.fig.rotation.x = -.16;
        if (i) fell = fall(.8);
        await this.tw(.15, k => { A.armR.rotation.x = 1.4 * (1 - k); q.fig.position.z = .25 * (1 - k); foe.fig.rotation.x = -.16 * (1 - k); });
      }
    } else if (q.kind === SI) {
      await near(.95); tieng.gio();
      const a0 = q.obj.rotation.y;
      this.slash(hit.clone().setY(.45), a0, '#ffffff');
      fell = this.wait(.22).then(() => { tieng.kiem(); return fall(1.2, .9); });
      await this.tw(.5, k => { q.obj.rotation.y = a0 + ease(k) * Math.PI * 4; q.fig.position.y = arc(k) * .25; A.armR.rotation.x = A.armL.rotation.x = -1.5 * arc(k); });
      q.obj.rotation.y = a0;
    } else if (q.kind === TUONG) {
      await near(.95);
      await swing(A.armR, 'x', 0, -2.5, .3); tieng.gio();
      const a = q.obj.rotation.y;
      await swing(A.armR, 'x', -2.5, .3, .12);
      tieng.kiem(); this.slash(hit.clone().setY(.5), a, PHE[q.side].trim); this.wave(hit, PHE[q.side].trim, 1.4);
      fell = fall(1.4, .6); await this.wait(.2); await swing(A.armR, 'x', .3, 0, .2);
    } else if (q.kind === MA) {
      await near(1.05);
      A.armR.rotation.x = .1;
      const px = p.x, pz = p.z; tieng.hi();
      await this.tw(.42, k => { p.set(px + ux * 1.05 * ease(k), arc(k) * .75, pz + uz * 1.05 * ease(k)); q.fig.rotation.x = -.55 * Math.cos(k * Math.PI); if (k > .55 && !fell) { tieng.kiem(); fell = fall(1.1, .5); } });
      q.fig.rotation.x = 0; tieng.dap(); this.smoke(hit.clone().setY(.1));
    } else if (q.kind === XE) {
      await near(Math.min(len, 1.5)); tieng.buoc(3); q.walk = 1.6;
      const px = p.x, pz = p.z, g = Math.min(len, 1.5);
      await this.tw(.34, k => { p.x = px + ux * g * k * k; p.z = pz + uz * g * k * k; if (k > .62 && !fell) { tieng.no(.5); this.wave(hit, '#fff3cf'); fell = fall(1.9, 1); } });
      q.walk = 0;
    } else if (q.kind === VOI) {
      await near(1.1); tieng.voi();
      await swing(A.trunk, 'x', 0, .7, .28);
      await swing(A.trunk, 'x', .7, -2.1, .16);
      tieng.dap(); this.wave(hit, '#fff3cf', .9); fell = fall(1, 1.9); await this.wait(.18); await swing(A.trunk, 'x', -2.1, 0, .25);
    } else {
      // Pháo bắn vòng qua đầu quân làm ngòi
      await this.turn(q, Math.atan2(dx, dz)); await this.wait(cine ? .35 : .1);
      await swing(A.gun, 'x', -.22, -.62, .2); tieng.no(1);
      const s = new THREE.Vector3(p.x + ux * .5, .72, p.z + uz * .5); this.smoke(s, 6);
      this.tw(.3, k => { q.fig.position.z = -.22 * arc(k); });
      const h = .7 + len * .22;
      await this.flash(ballGeo, s, '#3a302b', .28 + len * .06, (m, k) => { m.position.set(s.x + (x - s.x) * k, .72 - .2 * k + arc(k) * h, s.z + (z - s.z) * k); m.material.opacity = 1; });
      tieng.no(.8); this.wave(hit, '#ffd27a', 1.5); this.burst(hit, '#ffb14e', 18, 3); this.smoke(hit, 6);
      fell = fall(1.1, 1.5); swing(A.gun, 'x', -.62, -.22, .3);
    }
    await fell;
    await this.go(q, x, z, 0, 1.3);
    p.set(x, 0, z); q.fig.position.set(0, 0, 0); q.busy = false; q.tag.visible = true;
    if (cine) { this.c.cine = false; this.c.fly(back.pos, back.at, .5 * this.k); }
    await this.turn(q, q.home);
  }

  async defeat(f, ux, uz, power, up) {
    const p = f.obj.position, x0 = p.x, z0 = p.z; f.tag.visible = false;
    await this.tw(.55, k => { p.set(x0 + ux * power * out(k), arc(Math.min(k * 1.15, 1)) * up, z0 + uz * power * out(k)); f.fig.rotation.x = -Math.PI * .55 * out(k); });
    this.burst(p.clone().setY(.3), PHE[f.side].soft, 22); this.burst(p.clone().setY(.3), '#fff', 8); tieng.bay();
    await this.tw(.2, k => { f.fig.scale.setScalar((1 - k) * .95 + .001); });
    f.obj.removeFromParent();
  }
}
