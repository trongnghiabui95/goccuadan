// Cảnh vũ trường. Máy quay chiếu lệch trục nên bức tường sau luôn song song với màn hình,
// nhờ vậy khung YouTube (thẻ HTML) nằm khít vào màn chiếu và không bao giờ bị cảnh che.
import * as THREE from 'three';
import { makeDancer, poseDancer } from './dancer.js';

const WALL_Z = -8, STAGE = { z0: -8, z1: -5, h: 0.8, w: 7 }, FLOOR = { x: 5, zMin: -3.6, zMax: 4 };
const FRONT_Z = 5, GAP = 3.3;                 // GAP: khoảng từ sàn tới mép dưới màn chiếu
const BPM = 120;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Scene {
  constructor(canvas, onFloor) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#160b0d');
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = true;
    this.people = new Map();
    this.clock = Date.now;                    // main.js thay bằng giờ máy chủ để mọi máy cùng nhịp
    this.performer = null;
    this.playing = false;
    this.build();
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.camera);
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (hit && hit.z > STAGE.z1 && hit.z < FRONT_Z + 0.5) onFloor(clamp(hit.x, -FLOOR.x, FLOOR.x), clamp(hit.z, FLOOR.zMin, FLOOR.zMax));
    });
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  build() {
    const s = this.scene, M = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e ?? 0 });
    const box = (m, w, h, d, x, y, z, parent = s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
    s.add(new THREE.HemisphereLight('#ffe2c4', '#5a2230', 1.5));
    const key = new THREE.DirectionalLight('#fff1dc', 1.6); key.position.set(3, 9, 12); s.add(key);
    this.spots = ['#ff4358', '#3fe0bd', '#ffc83d'].map((c) => { const l = new THREE.PointLight(c, 40, 14, 1.6); s.add(l); return l; });

    box(M('#3a161c'), 60, 40, 0.4, 0, 14, WALL_Z - 0.35);
    box(M('#1c0d10'), 60, 0.2, 40, 0, -0.12, 8);
    // Vách ốp hai bên màn chiếu
    const panel = M('#54202a');
    for (let i = 0; i < 12; i++) for (const d of [-1, 1]) box(panel, 0.9, 30, 0.16, d * (0.6 + i * 1.2), 15, WALL_Z - 0.1);

    // Sân khấu
    box(M('#6b2530'), STAGE.w, STAGE.h, STAGE.z1 - STAGE.z0, 0, STAGE.h / 2, (STAGE.z0 + STAGE.z1) / 2);
    box(M('#c98a4b'), STAGE.w, 0.06, STAGE.z1 - STAGE.z0, 0, STAGE.h, (STAGE.z0 + STAGE.z1) / 2);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial(), 24);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { this.bulbs.setMatrixAt(i, m4.makeTranslation(-STAGE.w / 2 + 0.15 + i * (STAGE.w - 0.3) / 23, STAGE.h - 0.2, STAGE.z1 + 0.04)); this.bulbs.setColorAt(i, new THREE.Color('#ffc83d')); }
    s.add(this.bulbs);
    for (const d of [-1, 1]) box(M('#8a3440'), 0.9, 0.4, 0.5, d * 2.6, 0.2, STAGE.z1 + 0.25);

    // Loa và bàn DJ
    this.cones = [];
    const dark = M('#231215'), cone = M('#4a2a2e'), ring = M('#ffc83d', '#3a2600');
    for (const d of [-1, 1]) {
      box(dark, 1.3, 2.7, 1.1, d * 4.5, 1.35, -6.8);
      for (const [y, r] of [[0.75, 0.48], [1.75, 0.36], [2.35, 0.18]]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.55, 0.12, 24), cone); c.rotation.x = Math.PI / 2; c.position.set(d * 4.5, y, -6.22); s.add(c);
        const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 28), ring); t.position.set(d * 4.5, y, -6.18); s.add(t);
        this.cones.push(c);
      }
    }

    // Sàn đèn
    const nx = 11, nz = 9;
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.1, 0.94), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0 }), nx * nz);
    this.tilePos = [];
    for (let i = 0; i < nx * nz; i++) {
      const x = (i % nx) - 5, z = Math.floor(i / nx) - 4.1;
      this.tilePos.push([x, z]);
      this.tiles.setMatrixAt(i, m4.makeTranslation(x, -0.05, z + 0.4)); this.tiles.setColorAt(i, new THREE.Color('#fff'));
    }
    s.add(this.tiles);

    // Khung màn chiếu, chỉnh kích thước theo khung YouTube
    this.frameMat = new THREE.MeshBasicMaterial({ color: '#ffc83d' });
    this.frameMesh = box(this.frameMat, 1, 1, 0.1, 0, 0, WALL_Z - 0.05);
    this.idle = document.createElement('canvas'); this.idle.width = 960; this.idle.height = 540;
    this.idleTex = new THREE.CanvasTexture(this.idle); this.idleTex.colorSpace = THREE.SRGBColorSpace;
    this.idleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.idleTex }));
    s.add(this.idleMesh);

    // Đèn quét
    const beamGeo = new THREE.ConeGeometry(0.9, 12, 24, 1, true); beamGeo.translate(0, -6, 0);
    this.beams = ['#ff4358', '#3fe0bd', '#ffc83d', '#ff8a3c'].map((c, i) => {
      const b = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      b.position.set((i - 1.5) * 3.4, 9, -4); s.add(b); return b;
    });
    this.spot = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.spot.position.set(0, 11.5, -6.3); this.spot.visible = false; s.add(this.spot);
  }

  /** Xếp cảnh theo khung vẽ; trả về vị trí khung YouTube tính bằng pixel. */
  layout(W, H) {
    if (!W || !H) return null;
    const wide = W > H * 1.1, margin = wide ? 16 : 0;
    // Trình phát YouTube tối thiểu 200x200 px
    let sh = Math.min((W - margin * 2) * 9 / 16, Math.max(200, H * (wide ? 0.5 : 0.56)));
    sh = Math.max(200, Math.round(sh));
    const sw = Math.min(W, Math.round(sh * 16 / 9)), left = Math.round((W - sw) / 2), top = margin;
    const rest = Math.max(90, H - top - sh);
    const mag = wide ? 1.55 : 1.3;            // hàng trước to hơn tường sau bao nhiêu
    const px = Math.min(W / 2 / (5.7 * mag), rest / (GAP + 4.2));   // pixel cho 1 đơn vị ở tường sau
    const depth = FRONT_Z - WALL_Z, dist = depth * mag / (mag - 1);
    const camY = (rest - GAP * px - 6) / (px * (mag - 1));
    const horizon = top + sh + (GAP - camY) * px;
    const near = 1, far = dist + 40, k = near / dist / px, P = this.camera;
    P.position.set(0, camY, WALL_Z + dist);
    P.projectionMatrix.makePerspective(-W / 2 * k, W / 2 * k, horizon * k, (horizon - H) * k, near, far, P.coordinateSystem, P.reversedDepth);
    P.projectionMatrixInverse.copy(P.projectionMatrix).invert();
    this.renderer.setSize(W, H, false);
    const u = sw / px, v = sh / px, y = GAP + v / 2;
    this.frameMesh.scale.set(u + 0.24, v + 0.24, 1); this.frameMesh.position.y = y;
    this.idleMesh.scale.set(u, v, 1); this.idleMesh.position.set(0, y, WALL_Z + 0.001);
    this.labelScale = Math.max(1, 34 / px);   // chữ tên vẫn đọc được trên điện thoại
    for (const p of this.people.values()) this.sizeLabels(p);
    return { left, top, width: sw, height: sh };
  }

  setIdle(lines) {
    const g = this.idle.getContext('2d');
    g.fillStyle = '#4a1019'; g.fillRect(0, 0, 960, 540);
    g.fillStyle = '#ffc83d'; g.textAlign = 'center';
    g.font = '64px Bungee, "Be Vietnam Pro", sans-serif'; g.fillText(lines[0], 480, 265, 900);
    g.fillStyle = '#fff3e4'; g.font = '600 34px "Be Vietnam Pro", sans-serif'; g.fillText(lines[1], 480, 335, 900);
    this.idleTex.needsUpdate = true;
  }

  // ---- người ----
  setPerson(u, me) {
    let p = this.people.get(u.id);
    if (p && p.look !== u.look) { this.removePerson(u.id); p = null; }
    if (!p) {
      const rig = makeDancer(u.look);
      p = { rig, look: u.look, face: (u.id * 0.7) % 1 - 0.5, label: null, bubble: null };
      rig.root.position.set(u.x, 0, u.z);
      poseDancer(rig, u.dance, 0, false);
      this.scene.add(rig.root);
      this.people.set(u.id, p);
    }
    Object.assign(p, { id: u.id, dance: u.dance, x: u.x, z: u.z });
    if (p.name !== u.name) {
      p.name = u.name;
      if (p.label) this.dropSprite(p, 'label');
      p.label = textSprite(u.name, { color: me ? '#ffc83d' : '#fff3e4', back: 'rgba(22,11,13,.72)' });
      p.rig.root.add(p.label); this.sizeLabels(p);
    }
  }
  removePerson(id) {
    const p = this.people.get(id);
    if (!p) return;
    this.dropSprite(p, 'label'); this.dropSprite(p, 'bubble');
    this.scene.remove(p.rig.root); this.people.delete(id);
  }
  clearPeople() { for (const id of [...this.people.keys()]) this.removePerson(id); }
  say(id, text) {
    const p = this.people.get(id);
    if (!p) return;
    this.dropSprite(p, 'bubble');
    const chars = [...text];
    p.bubble = textSprite(chars.length > 60 ? chars.slice(0, 59).join('') + '…' : text, { color: '#1d0d08', back: '#fff3e4', wrap: 340 });
    p.bubble.renderOrder = 11; p.bubbleUntil = performance.now() + 5000 + chars.length * 40;
    p.rig.root.add(p.bubble); this.sizeLabels(p);
  }
  dropSprite(p, key) { const o = p[key]; if (o) { p.rig.root.remove(o); o.material.map.dispose(); o.material.dispose(); p[key] = null; } }
  sizeLabels(p) {
    const k = 0.0088 * (this.labelScale ?? 1), H = 1.62;
    if (p.label) { p.label.scale.set(p.label.userData.w * k, p.label.userData.h * k, 1); p.label.center.set(0.5, 0); p.label.position.y = H; }
    if (p.bubble) {
      const h = p.bubble.userData.h * k;
      p.bubble.scale.set(p.bubble.userData.w * k, h, 1);
      // Trên sân khấu thì bong bóng nằm bên cạnh, để không khuất sau màn chiếu
      if (p.id === this.performer) { p.bubble.center.set(0, 0.5); p.bubble.position.set(0.7, 1.0, 0); }
      else { p.bubble.center.set(0.5, 0); p.bubble.position.set(0, H + 0.36 * (this.labelScale ?? 1), 0); }
    }
  }
  setPerformer(id) {
    if (id === this.performer) return;
    const old = this.performer; this.performer = id;
    for (const k of [old, id]) { const p = this.people.get(k); if (p) { p.rig.root.scale.setScalar(k === id ? 1.15 : 1); this.sizeLabels(p); } }
  }

  frame(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    const beat = (this.clock() / 60000 * BPM) % 100000, slow = calm.matches ? 0.15 : 1;
    const lit = this.playing ? 1 : 0.45;
    for (const p of this.people.values()) {
      const r = p.rig.root, up = p.id === this.performer;
      const tx = up ? 0 : p.x, tz = up ? -6.3 : p.z, ty = r.position.z < STAGE.z1 + 0.2 ? STAGE.h + 0.03 : 0;
      const dx = tx - r.position.x, dz = tz - r.position.z, far = Math.hypot(dx, dz), walking = far > 0.05;
      if (walking) { const step = Math.min(1, (up || r.position.y > 0.1 ? 5 : 3) * dt / far); r.position.x += dx * step; r.position.z += dz * step; }
      r.position.y += (ty - r.position.y) * Math.min(1, dt * 14);
      const want = walking ? Math.atan2(dx, dz) : up ? 0 : p.face;
      r.rotation.y += Math.atan2(Math.sin(want - r.rotation.y), Math.cos(want - r.rotation.y)) * Math.min(1, dt * 10);
      poseDancer(p.rig, p.dance, beat, walking, Math.min(1, dt * 18));
      if (p.bubble && t > p.bubbleUntil) this.dropSprite(p, 'bubble');
    }
    // Màu sàn chuyển mềm, không nháy gắt
    const c = new THREE.Color(), w = beat * slow;
    for (let i = 0; i < this.tilePos.length; i++) {
      const [x, z] = this.tilePos[i], wave = Math.sin(x * 0.7 + w * 0.8) + Math.sin(z * 0.8 - w * 0.6);
      const pick = PALETTE[((Math.round(wave * 1.5 + x + z * 2) % 4) + 4) % 4];
      c.copy(pick).multiplyScalar(lit * (0.42 + 0.3 * (0.5 + 0.5 * Math.sin(wave * 2 + w * Math.PI / 2))));
      this.tiles.setColorAt(i, c);
    }
    this.tiles.instanceColor.needsUpdate = true;
    for (let i = 0; i < 24; i++) this.bulbs.setColorAt(i, c.set('#ffc83d').multiplyScalar(0.55 + 0.45 * Math.sin(i * 0.8 - w * Math.PI / 2)));
    this.bulbs.instanceColor.needsUpdate = true;
    this.spots.forEach((l, i) => { const a = w * 0.35 + i * 2.1; l.position.set(Math.sin(a) * 4, 2.6, Math.cos(a) * 3); l.intensity = 40 * lit; });
    this.beams.forEach((b, i) => { b.rotation.z = Math.sin(w * 0.4 + i * 1.7) * 0.45; b.rotation.x = -0.25 + Math.cos(w * 0.3 + i) * 0.2; b.material.opacity = 0.1 * lit; });
    this.spot.visible = this.performer !== null;
    const thump = this.playing ? 1 + 0.06 * (1 - Math.abs(Math.sin(beat * Math.PI))) : 1;
    for (const o of this.cones) o.scale.set(thump, 1, thump);
    this.renderer.render(this.scene, this.camera);
  }
}

const PALETTE = ['#ff4358', '#3fe0bd', '#ffc83d', '#ff8a3c'].map((c) => new THREE.Color(c));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function textSprite(text, { color, back, wrap = 400 }) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '600 24px "Be Vietnam Pro", system-ui, sans-serif', S = 2;
  g.font = font;
  const lines = [];
  let line = '';
  for (let word of text.split(' ')) {
    while (g.measureText(word).width > wrap) {        // chuỗi dài không có dấu cách
      let n = [...word].length; const ch = [...word];
      while (n > 1 && g.measureText(ch.slice(0, n).join('')).width > wrap) n--;
      if (line) { lines.push(line); line = ''; }
      lines.push(ch.slice(0, n).join('')); word = ch.slice(n).join('');
    }
    const next = line ? line + ' ' + word : word;
    if (g.measureText(next).width > wrap) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 20, h = lines.length * 30 + 8;
  c.width = w * S; c.height = h * S;
  g.scale(S, S); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = back; g.beginPath(); g.roundRect(0, 0, w, h, 10); g.fill();
  g.fillStyle = color; lines.forEach((l, i) => g.fillText(l, w / 2, 20 + i * 30));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
  o.renderOrder = 10; o.userData = { w, h };
  return o;
}

/** Nhân vật xem trước ở cửa. */
export class Preview {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.setSize(canvas.width, canvas.height, false);
    this.s = new THREE.Scene();
    this.s.add(new THREE.HemisphereLight('#ffe9d2', '#7a3340', 2.4));
    const l = new THREE.DirectionalLight('#fff', 1.8); l.position.set(2, 3, 5); this.s.add(l);
    this.cam = new THREE.PerspectiveCamera(24, canvas.width / canvas.height, 0.1, 20); this.cam.position.set(0, 1.1, 5); this.cam.lookAt(0, 0.82, 0);
    this.run(true);
  }
  run(on) {
    this.r.setAnimationLoop(on ? (t) => { if (!this.d) return; poseDancer(this.d, this.dance, t / 60000 * BPM, false, 0.3); this.r.render(this.s, this.cam); } : null);
  }
  show(look, dance) { if (this.d) this.s.remove(this.d.root); this.d = makeDancer(look); this.dance = dance; this.d.root.rotation.y = 0.25; this.s.add(this.d.root); }
}
