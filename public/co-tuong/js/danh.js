// Cảnh di chuyển và đánh nhau. Mỗi loại quân có một đòn riêng, không có máu me: quân thua ngã xuống rồi tan vào bụi.
import * as THREE from 'three';
import { xOf, zOf } from './canh.js';
import { TUONG, SI, VOI, MA, XE, PHAO, TOT } from './luat.js';
import { PHE } from './quan.js';
import { tieng } from './tieng.js';

const ease = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, arc = k => Math.sin(k * Math.PI), tex = {};
function soft(kind) {
  if (tex[kind]) return tex[kind];
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128;
  const blob = (X, Y, r, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); };
  if (kind === 'bui') for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (i / 16) * 32; blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 26 + (i % 4) * 5, .24); } else { blob(64, 64, 62, .45); blob(64, 64, 22, 1); }
  return (tex[kind] = new THREE.CanvasTexture(c));
}
const ballGeo = new THREE.SphereGeometry(.055, 12, 8), sliver = new THREE.PlaneGeometry(.012, .11);
const slashGeo = new THREE.RingGeometry(.5, .62, 28, 1, 0, Math.PI * .9).rotateX(-Math.PI / 2);

export class Danh {
  constructor(canh) { this.c = canh; this.fast = false; this.close = true; }
  get k() { return this.fast ? .55 : 1; }
  tw(t, f) { return this.c.tween(t * this.k, f); }
  wait(t) { return this.tw(t, () => {}); }
  // Đưa các khớp tới tư thế mới trong t giây
  to(q, t, goal, e = ease) { const a = q.act, from = {}; for (const n in goal) from[n] = a[n] || 0; return this.tw(t, k => { const u = e(k); for (const n in goal) a[n] = from[n] + (goal[n] - from[n]) * u; }); }
  rest(q, t = .3) { const g = {}; for (const n in q.act) g[n] = 0; return this.to(q, t, g).then(() => { q.act = {}; }); }

  puff(p, n = 7, r = .5, color = '#c9b18a', up = .3, size = .5) {
    const dark = this.c.time === 'dem' ? .45 : 1;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('bui'), color: new THREE.Color(color).multiplyScalar(dark), transparent: true, depthWrite: false, rotation: Math.random() * 6 })), a = i / n * 6.3 + Math.random(), d = r * (.5 + Math.random() * .7), h = up * (.4 + Math.random()), s = size * (.6 + Math.random() * .7); m.position.copy(p); m.scale.setScalar(.001); m.material.opacity = 0; this.c.scene.add(m);
      this.tw(.8 + Math.random() * .5, k => { m.position.set(p.x + Math.cos(a) * d * out(k), p.y + .08 + h * out(k), p.z + Math.sin(a) * d * out(k)); m.scale.setScalar(s * (.35 + out(k))); m.material.opacity = .62 * (1 - k) ** 1.4; m.material.rotation += .006; }).then(() => { m.removeFromParent(); m.material.dispose(); });
    }
  }
  spark(p, n = 14, color = '#ffd58a', speed = 1.6) {
    const g = new THREE.InstancedMesh(sliver, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n), o = new THREE.Object3D(), v = Array.from({ length: n }, () => new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(speed * (.4 + Math.random()))), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    g.frustumCulled = false; this.c.scene.add(g);
    this.tw(.38, k => { const t = k * .38; v.forEach((u, i) => { o.position.copy(p).addScaledVector(u, t); o.position.y -= 2.4 * t * t; d.copy(u); d.y -= 4.8 * t; o.quaternion.setFromUnitVectors(up, d.normalize()); o.scale.setScalar(1 - k * .7); o.updateMatrix(); g.setMatrixAt(i, o.matrix); }); g.instanceMatrix.needsUpdate = true; g.material.opacity = 1 - k; }).then(() => { g.removeFromParent(); g.material.dispose(); g.dispose(); });
  }
  glow(p, s, time, color = '#ffb45a') { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('sang'), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.position.copy(p); m.scale.setScalar(.001); this.c.scene.add(m); this.tw(time, k => { m.scale.setScalar(s * (.4 + out(k) * .8)); m.material.opacity = (1 - k) ** 1.5; }).then(() => { m.removeFromParent(); m.material.dispose(); }); }
  slash(p, a, tilt = .3) { const m = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({ color: '#fff6e0', transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.copy(p); m.rotation.set(tilt, 0, 0); m.scale.setScalar(.001); this.c.scene.add(m); this.tw(.22, k => { m.rotation.y = a + 1.8 - k * 3; m.scale.setScalar(.75 + k * .2); m.material.opacity = .5 * (1 - k * k); }).then(() => { m.removeFromParent(); m.material.dispose(); }); }
  shake(v = .05) { const c = this.c.cam; let x = 0, y = 0; this.tw(.3, k => { c.position.x -= x; c.position.y -= y; const a = v * (1 - k); x = k < 1 ? (Math.random() - .5) * a : 0; y = k < 1 ? (Math.random() - .5) * a : 0; c.position.x += x; c.position.y += y; }); }

  async go(q, x, z, jump = 0, speed = 1) {
    const p = q.obj.position, x0 = p.x, z0 = p.z, d = Math.hypot(x - x0, z - z0);
    if (d < .01) return;
    await this.turn(q, Math.atan2(x - x0, z - z0), .2);
    q.walk = 1; if (!jump) tieng.buoc(d);
    const heavy = q.kind === VOI || q.kind === XE || q.kind === MA; let last = 0;
    await this.tw(jump ? .75 : (.35 + Math.min(d, 6) * .23) / speed, k => {
      const e = ease(k); p.set(x0 + (x - x0) * e, arc(k) * jump + this.dip(p.z), z0 + (z - z0) * e);
      if (jump) q.act.minh = -Math.cos(k * Math.PI) * .32;
      if (heavy && k - last > .22) { last = k; this.puff(p, 2, .2, '#c9b18a', .12, .32); }
    });
    q.walk = 0; if (jump) q.act.minh = 0; p.y = 0;
  }
  // Lội qua sông thì thấp xuống
  dip(z) { return -.17 * Math.max(0, 1 - (Math.abs(z) / .6) ** 4); }
  turn(q, a, t = .16) {
    const a0 = q.obj.rotation.y, d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    if (Math.abs(d) < .02) { q.obj.rotation.y = a; return Promise.resolve(); }
    return this.tw(t * (.6 + Math.abs(d) * .4), k => { q.obj.rotation.y = a0 + d * ease(k); });
  }

  async move(q, to, foe) {
    const x = xOf(to), z = zOf(to);
    if (!foe) {
      await this.go(q, x, z, q.kind === MA ? .5 : 0);
      if (q.kind === MA) { this.puff(q.obj.position, 5, .35); tieng.dap(); }
      return this.turn(q, q.home, .25);
    }
    const p = q.obj.position, dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const cine = this.close && !this.fast && this.c.view !== 'tren', back = { pos: this.c.cam.position.clone(), at: this.c.orbit.target.clone() };
    q.busy = foe.busy = true; q.tag.visible = foe.tag.visible = false;
    if (cine) {
      // Máy quay hạ thấp, ghé sát và lệch sang bên để thấy rõ cả hai quân
      const far = q.kind === PHAO, w = far ? len * .45 : .55, at = new THREE.Vector3(x - ux * w, .42, z - uz * w);
      const v = back.pos.clone().sub(back.at), th = Math.atan2(v.x, v.z), line = Math.atan2(ux, uz);
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), side = [wrap(line + Math.PI / 2 - th), wrap(line - Math.PI / 2 - th)].sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      const tall = this.c.h > this.c.w, r = far ? 4.2 + len * (tall ? 2.3 : 1.35) : tall ? 7.2 : 4.7;
      this.c.cine = true; this.c.fly(new THREE.Vector3().setFromSphericalCoords(Math.min(r, v.length()), far ? 1.16 : 1.25, th + THREE.MathUtils.clamp(side, -1.05, 1.05)).add(at), at, .7);
    }
    this.turn(foe, Math.atan2(-dx, -dz), .3); foe.act.nhin = 1;
    const hit = new THREE.Vector3(x - ux * .12, .5, z - uz * .12), foot = new THREE.Vector3(x, 0, z);
    const fall = (power = .5, up = .15) => this.defeat(foe, ux, uz, power, up), near = (g, s = 1.15) => this.go(q, x - ux * g, z - uz * g, 0, s);
    const guard = { tayLx: -.5, khuyuL: -.4, cui: .1, chanL: -.3, chanR: .25, goiL: .3, goiR: .2, tayRx: -.4 };
    let fell;

    if (q.kind === TOT) {
      if (foe.kind !== VOI && foe.kind !== XE) this.to(foe, .35, guard);
      await near(1.0); await this.to(q, .28, { tayRx: .55, khuyuR: -.5, cui: .16, xoay: -.35, chanL: -.45, goiL: .45, chanR: .4, tayLx: -.35 });
      const a0 = q.men.map(m => m.position.z);
      for (let i = 0; i < 2; i++) {
        await this.tw(.15, k => { const e = out(k); q.act.tayRx = .55 - 1.3 * e; q.act.khuyuR = -.5 + 1.05 * e; q.act.xoay = -.35 + .7 * e; q.men.forEach((m, j) => { m.position.z = a0[j] + .38 * e; }); });
        tieng.kiem(); this.spark(hit); if (i) { fell = fall(.6); break; }
        foe.act.cui = -.18; this.to(foe, .25, { cui: .1 });
        await this.tw(.26, k => { const e = ease(k); q.act.tayRx = -.75 + 1.3 * e; q.act.khuyuR = .55 - 1.05 * e; q.act.xoay = .35 - .7 * e; q.men.forEach((m, j) => { m.position.z = a0[j] + .38 * (1 - e); }); });
      }
      await this.wait(.25); q.men.forEach((m, j) => { m.position.z = a0[j]; }); p.x += ux * .15; p.z += uz * .15;
    } else if (q.kind === SI) {
      if (foe.kind !== VOI && foe.kind !== XE) this.to(foe, .35, guard);
      await near(.72); tieng.gio(); const a0 = q.obj.rotation.y;
      await this.to(q, .24, { tayRx: -.7, tayRy: -.9, xoay: -.7, chanL: -.4, goiL: .5, chanR: .3 });
      this.slash(hit.clone().setY(.52), a0); await this.to(q, .15, { tayRy: .9, xoay: .7 }, out); tieng.kiem(); this.spark(hit); foe.act.cui = -.15;
      await this.wait(.1); this.slash(hit.clone().setY(.55), a0 + Math.PI, -.4);
      await this.tw(.34, k => { q.obj.rotation.y = a0 + ease(k) * Math.PI * 2; q.fig.position.y = arc(k) * .12; q.act.nhun = 0; if (k > .7 && !fell) { tieng.kiem(); this.spark(hit); fell = fall(.8, .25); } }); q.obj.rotation.y = a0;
    } else if (q.kind === TUONG) {
      if (foe.kind !== VOI && foe.kind !== XE) this.to(foe, .35, guard);
      await near(.75); await this.to(q, .4, { tayRx: -2.7, khuyuR: -.4, xoay: -.35, cui: -.18, chanL: -.45, goiL: .3, chanR: .3 }); tieng.gio();
      await this.to(q, .13, { tayRx: -.4, khuyuR: .1, xoay: .35, cui: .38 }, out);
      tieng.kiem(); tieng.dap(); this.spark(hit, 24, '#ffe2a0', 2.2); this.shake(.06); this.puff(foot, 6, .5); fell = fall(1, .3); await this.wait(.35);
    } else if (q.kind === MA) {
      this.to(q, .3, { cui: .2 }); await near(1.6, 1.5); tieng.hi();
      const px = p.x, pz = p.z; q.walk = 1.1;
      // Phi nước đại, chồm lên rồi đâm giáo
      await this.tw(.42, k => { p.set(px + ux * .75 * k, 0, pz + uz * .75 * k); q.act.cui = .2 + .2 * k; }); q.walk = 0;
      tieng.kiem(); this.spark(hit, 18); fell = fall(1.2, .3); this.to(q, .22, { minh: -.55, truoc: -.75, goi: 1.2, sau: .5, cui: .35, tayRx: -.35 });
      await this.tw(.5, k => { p.set(px + ux * (.75 + .35 * k), this.dip(pz), pz + uz * (.75 + .35 * k)); p.y = 0; }); await this.to(q, .24, { minh: 0, truoc: 0, goi: 0, sau: 0, cui: 0, tayRx: 0 }); tieng.dap(); this.puff(p, 5, .4);
    } else if (q.kind === XE) {
      await near(Math.min(len, 2), 1.4); const px = p.x, pz = p.z, g = Math.min(len, 2); tieng.buoc(4); tieng.hi(); q.walk = 1.3; this.to(q, .3, { cui: .25, tayRx: -.3 }); let dust = 0;
      await this.tw(.55, k => { const e = k * k; p.set(px + ux * g * e, this.dip(pz + uz * g * e), pz + uz * g * e); if (k - dust > .16) { dust = k; this.puff(p, 3, .35, '#c9b18a', .2, .45); } if (e * g > g - .75 && !fell) { tieng.dap(); tieng.no(.4); this.shake(.08); this.spark(hit, 16); this.puff(foot, 8, .7); fell = fall(1.5, .55); } }); q.walk = 0; this.to(q, .3, { cui: 0, tayRx: 0 });
    } else if (q.kind === VOI) {
      await near(1.15); tieng.voi(); await this.to(q, .4, { voi: -.75, dau: -.3, truoc: -.35, minh: -.12 });
      await this.wait(.12); await this.to(q, .17, { voi: .55, dau: .3, truoc: .1, minh: .06 }, out);
      tieng.dap(); this.shake(.09); this.puff(foot, 9, .7); this.spark(hit, 8); fell = fall(1.1, .8); await this.wait(.3);
    } else {
      await this.turn(q, Math.atan2(dx, dz)); await this.to(q, .35, { cui: .3, nong: -.25 - Math.min(len, 7) * .03, tayRx: -.35 }); await this.wait(.12); tieng.no(1);
      const s = new THREE.Vector3(p.x + ux * .62, .55, p.z + uz * .62); this.glow(s, 1.1, .2); this.puff(s.clone().setY(.4), 9, .45, '#e4ddd0', .3, .55); this.shake(.05);
      this.tw(.45, k => { q.act.giat = -.5 * arc(Math.sqrt(k)); });
      const h = .5 + len * .2, b = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: '#2a2725', roughness: .5 })); b.castShadow = true; this.c.scene.add(b); let trail = 0;
      await this.tw(.35 + len * .075, k => { b.position.set(s.x + (x - s.x) * k, .55 - .35 * k + arc(k) * h, s.z + (z - s.z) * k); if (k - trail > .12) { trail = k; this.puff(b.position, 1, .05, '#d8d2c6', .05, .22); } }); b.removeFromParent();
      tieng.no(.9); this.glow(hit, 1.9, .3, '#ff9c40'); this.spark(hit, 26, '#ffb35c', 3); this.puff(foot, 14, .9, '#8c7558', .7, .75); this.shake(.12); fell = fall(.9, .8);
    }
    await fell; this.rest(q, .3); await this.go(q, x, z, 0, 1.2);
    p.set(x, 0, z); q.fig.position.set(0, 0, 0); q.act = {}; q.busy = false; q.tag.visible = true;
    if (cine) { this.c.cine = false; this.c.fly(back.pos, back.at, .6); }
    await this.turn(q, q.home, .25);
  }

  async defeat(f, ux, uz, power, up) {
    const p = f.obj.position, x0 = p.x, z0 = p.z, big = f.kind === VOI || f.kind === XE || f.kind === MA || f.kind === PHAO, lift = big ? up * .4 : up, spin = f.men.map((_, i) => [Math.random() * .7 - .35 + (i - 1) * .3, i * .06]);
    this.to(f, .3, { tayRx: -1.1, tayRz: -.7, tayLx: -1.2, tayLz: .8, cui: -.25, goiL: .7, goiR: .4, minh: 0 });
    // Người ngã ngửa, thú và xe thì đổ nghiêng
    await this.tw(big ? .7 : .55, k => {
      const e = out(k), y = arc(Math.min(k * 1.1, 1)) * lift; p.set(x0 + ux * power * e, 0, z0 + uz * power * e);
      f.men.forEach((m, i) => { const u = THREE.MathUtils.clamp((k - spin[i][1]) * 1.15, 0, 1), g = u * u * (2 - u); if (big) { m.rotation.z = 1.4 * g; m.position.y = y / f.fig.scale.x + .38 * g; } else { m.rotation.x = -1.5 * g; m.rotation.y = m.rotation.y * .9 + spin[i][0] * .1; m.position.y = y / f.fig.scale.x + .16 * g; m.position.z = m.userData.at.z - i * .25 * g; } });
    });
    tieng.dap(); this.puff(p.clone(), big ? 9 : 6, big ? .7 : .5); await this.wait(.45);
    this.puff(p.clone().setY(.05), 10, .4, '#d9c8a6', .5, .6); tieng.bay();
    await this.tw(.35, k => { f.fig.position.y = -.5 * k * k; f.fig.scale.multiplyScalar(k > .5 ? .93 : 1); }); f.bo();
  }
}
