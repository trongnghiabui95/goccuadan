// Cảnh 3D: máy quay phối cảnh xoay được, màn chiếu là khung YouTube thật (thẻ HTML) được uốn
// theo đúng góc nhìn. Khung này luôn nằm trên canvas nên không vật gì trong cảnh che được nó.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SKILLS, dropDancer, lookColor, makeDancer, makeMarks, poseDancer, setDetail } from './dancer.js';
import { buildFish } from './fish.js';
import { ROOM, SCREEN, STAGE, buildRoom } from './room.js';

const FLOOR = { x: 5, zMin: -3.6, zMax: 4 };
const BPM = 120;
const PX = { w: 960, h: 540 };                // cỡ gốc của khung YouTube trước khi uốn theo góc nhìn
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PV = new THREE.Matrix4();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Scene {
  constructor(canvas, screen, onFloor) {
    Object.assign(this, { canvas, screen });
    this.high = !matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = this.high;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    this.view = { yaw: 0, pitch: 0.06, dist: 1, toYaw: 0, toPitch: 0.06, toDist: 1 };
    this.people = new Map();
    this.clock = Date.now;                    // main.js thay bằng giờ máy chủ để mọi máy cùng nhịp
    this.performer = null;
    this.playing = false;
    this.idle = document.createElement('canvas'); this.idle.width = 960; this.idle.height = 540;
    this.idleTex = new THREE.CanvasTexture(this.idle); this.idleTex.colorSpace = THREE.SRGBColorSpace;
    this.room = buildRoom(this.scene, this.renderer, this.high);
    this.room.idleMat.map = this.idleTex; this.room.idleMat.transparent = true;

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.high ? 4 : 2 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.38, 0.5, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.fish = buildFish(this.scene, this.high); this.swim = true;
    this.marks = makeMarks(128); this.scene.add(...this.marks.meshes);
    this.frustum = new THREE.Frustum(); this.ball = new THREE.Sphere(new THREE.Vector3(), 1.4); this.count = 0; this.sorted = 0;
    this.waves = Array.from({ length: 10 }, () => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.visible = false; this.scene.add(m); return m;
    });
    this.nextWave = 0; this.party = 0;
    this.controls(onFloor);
    this.last = performance.now(); this.slowTime = 0; this.quality = 1; this.born = this.last;
    if (!this.high) this.room.dullFloor();      // điện thoại: bỏ phản chiếu sàn, để dành sức cho độ nét và video
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  /** Kéo để xoay, lăn chuột hoặc chụm hai ngón để phóng, chạm sàn để đi. */
  controls(onFloor) {
    const c = this.canvas, v = this.view, touches = new Map();
    let moved = 0, pinch = 0;
    c.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) moved = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      const p = touches.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; touches.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) v.toDist = clamp(v.toDist * pinch / d, 0.72, this.docked ? 2 : 1.12);
        pinch = d; moved = 99; return;
      }
      if (moved < 6) return;
      v.toYaw = clamp(v.toYaw - dx * 0.0035, -0.42, 0.42); v.toPitch = clamp(v.toPitch + dy * 0.003, 0.0, 0.36);
    });
    const up = (e) => {
      if (!touches.delete(e.pointerId)) return;
      pinch = 0;
      if (e.type !== 'pointerup' || moved > 6) return;
      const r = c.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.camera);
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (hit && Math.abs(hit.x) < 6 && hit.z > STAGE.z1 && hit.z < 6) onFloor(clamp(hit.x, -FLOOR.x, FLOOR.x), clamp(hit.z, FLOOR.zMin, FLOOR.zMax));
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); v.toDist = clamp(v.toDist * Math.exp(e.deltaY * 0.0008), 0.72, this.docked ? 2 : 1.12); }, { passive: false });
  }

  /**
   * Khung rộng: video uốn theo màn chiếu 3D. Khung dọc (điện thoại): cũng nằm trên màn chiếu, máy quay
   * nhìn qua "khung cửa sổ" cố định nên màn chiếu luôn là hình chữ nhật đứng yên, đủ to theo quy định của YouTube.
   * Khung quá thấp (điện thoại nằm ngang): không đủ chỗ cho cả hai, video nằm riêng phía trên.
   */
  layout(W, H) {
    if (!W || !H) return;
    const s = this.screen.style;
    const tall = W < H * 1.05;
    // Máy quay không lùi quá mức làm trình phát thấp hơn 200 px; phải lại gần quá thì dùng kiểu khung dọc
    this.far = Math.min(1.12, (SCREEN.h * H / (2 * Math.tan(25 * Math.PI / 180) * 212) - 5.8) / Math.max(13.2, 18.5 * H / W));
    if (!this.playing && H < 560) this.far = 1.12;            // chưa có video thì không vướng mức 200 px
    this.window = (tall || (H >= 560 && this.far < 0.72)) && H >= 340 && W >= 300;
    this.docked = !this.window && (tall || H < 560) && this.playing;   // chưa có nhạc thì lùi ra xem cả màn chiếu và cá
    let top = 0;
    this.box = [W, H];
    s.transform = '';
    if (this.window) {
      const w = Math.min(W, Math.max(356, Math.min(W * 0.95, H * 0.9))), h = Math.max(200, w * 9 / 16), y = Math.min(14, H * 0.03);
      this.rect = { x: (W - w) / 2, y, w, h };
      Object.assign(s, { left: this.rect.x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    } else if (this.docked && this.playing) {
      // Trình phát YouTube tối thiểu 200x200 px
      const h = Math.max(200, Math.min(W * 9 / 16, H * 0.56)), w = Math.min(W, h * 16 / 9);
      Object.assign(s, { left: (W - w) / 2 + 'px', top: '0', width: w + 'px', height: h + 'px' });
      top = Math.round(h);
    } else Object.assign(s, { left: '0', top: '0', width: PX.w + 'px', height: PX.h + 'px' });
    this.canvas.style.top = top + 'px';
    const h = Math.max(60, H - top);
    this.W = W; this.H = h;
    this.canvas.style.height = h + 'px';
    this.resize();
    this.room.bigMesh.visible = this.docked && this.playing;
    // Máy quay gần thì tia đèn và quầng sáng phủ trắng cảnh, nên giảm bớt
    const near = this.docked || this.window;
    this.room.haze = near ? 0.45 : 1; this.bloom.strength = near ? 0.12 : 0.38; this.bloom.radius = near ? 0.15 : 0.5;
    this.tag = this.window ? 1.6 : this.docked ? 1.35 : 1;       // cỡ chữ tên
    for (const p of this.people.values()) this.sizeLabels(p);
  }
  resize() {
    const r = Math.min(devicePixelRatio, 2) * this.quality;
    this.renderer.setPixelRatio(r); this.composer.setPixelRatio(r);
    this.renderer.setSize(this.W, this.H, false); this.composer.setSize(this.W, this.H);
    if (!this.high) this.bloom.setSize(this.W * r / 2, this.H * r / 2);
    this.view.dirty = true;
  }

  aim(dt) {
    const v = this.view, k = Math.min(1, dt * 9);
    if (this.window) return this.lookThrough(dt);
    if (this.docked) return this.follow(dt);
    const near = Math.abs(v.toYaw - v.yaw) + Math.abs(v.toPitch - v.pitch) + Math.abs(v.toDist - v.dist) < 1e-4;
    if (near && !v.dirty) return;
    v.dirty = false;
    v.yaw += (v.toYaw - v.yaw) * k; v.pitch += (v.toPitch - v.pitch) * k; v.dist += (v.toDist - v.dist) * k;
    const C = this.camera, a = this.W / this.H;
    C.aspect = a; C.fov = this.docked ? (a < 1.7 ? 46 : 40) : 50;
    const T = this.docked ? new THREE.Vector3(0, 1.7, -3) : new THREE.Vector3(0, 3.35, -3.5);
    const d = (this.docked ? Math.max(10.5, 13.5 / a) : Math.max(13.2, 18.5 / a)) * Math.min(v.dist, this.far), p = v.pitch + (this.docked ? 0.2 : 0);
    C.position.set(T.x + Math.sin(v.yaw) * Math.cos(p) * d, T.y + Math.sin(p) * d, T.z + Math.cos(v.yaw) * Math.cos(p) * d);
    C.position.x = clamp(C.position.x, -ROOM.x + 0.6, ROOM.x - 0.6); C.position.z = Math.min(C.position.z, ROOM.z1 - 0.3);
    C.lookAt(T); C.updateProjectionMatrix(); C.updateMatrixWorld();
    if (!this.docked) this.pinScreen();
  }

  /** Điện thoại dọc: máy quay lách ngang theo nhân vật của mình, khung nhìn khoá vào mặt phẳng màn chiếu. */
  lookThrough(dt) {
    const v = this.view, k = Math.min(1, dt * 6), C = this.camera, R = this.rect, me = this.people.get(this.me)?.rig.root.position;
    v.yaw += (v.toYaw - v.yaw) * k; v.pitch += (v.toPitch - v.pitch) * k; v.dist += (v.toDist - v.dist) * k;
    this.side = (this.side ?? 0) + ((me?.x ?? 0) * 1.35 - (this.side ?? 0)) * Math.min(1, dt * 2.5);
    const u = SCREEN.w / R.w, D = 30 * Math.min(1, v.dist);                       // u: đơn vị cảnh trên mỗi px ở mặt màn chiếu
    const left = -this.W / 2 * u, top = SCREEN.y + SCREEN.h / 2 + R.y * u, bottom = top - this.H * u;
    // Độ cao máy quay: đủ thấp để thấy chân nhân vật của mình, đủ cao để đầu không khuất sau video
    const f = clamp(((me ? D + SCREEN.z - me.z : 0) || D * 0.6) / D, 0.2, 0.92), feet = me && me.y > 0.3 ? me.y : 0;
    const low = (2.25 / f - 3.1) / (1 / f - 1), high = (feet - 0.12 - bottom * f) / (1 - f);
    const y0 = Math.max(0.6, Math.min(Math.max(2.1 + v.pitch * 6, feet ? 0 : low), high));
    this.eye = (this.eye ?? y0) + (y0 - (this.eye ?? y0)) * Math.min(1, dt * 4);
    const x = clamp(this.side + v.yaw * 14, -7.5, 7.5), y = this.eye, z = SCREEN.z + D;
    // Máy quay có thể đứng sau tường cuối phòng: mặt cắt gần đặt ngay trước tường để nhìn xuyên qua
    const near = Math.max(C.near, z - ROOM.z1 + 0.3), n = near / D;
    C.position.set(x, y, z); C.rotation.set(0, 0, 0); C.updateMatrixWorld();
    C.projectionMatrix.makePerspective((left - x) * n, (-left - x) * n, (top - y) * n, (bottom - y) * n, near, C.far);
    C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
  }

  /** Màn hình nhỏ: máy quay đứng gần và đi theo nhân vật của mình. */
  follow(dt) {
    const v = this.view, k = Math.min(1, dt * 9), C = this.camera, a = this.W / this.H, me = this.people.get(this.me)?.rig.root.position;
    v.yaw += (v.toYaw - v.yaw) * k; v.pitch += (v.toPitch - v.pitch) * k; v.dist += (v.toDist - v.dist) * k;
    const want = new THREE.Vector3((me?.x ?? 0) * 0.85, 1.15 + (me?.y ?? 0), me?.z ?? 0);
    if (this.at) this.at.lerp(want, Math.min(1, dt * 3)); else if (me) this.at = want.clone();
    const T = this.at ?? want, d = Math.max(5.2, 6.4 / a) * v.dist, p = v.pitch + 0.16;
    C.aspect = a; C.fov = 40;
    C.position.set(T.x + Math.sin(v.yaw) * Math.cos(p) * d, T.y + Math.sin(p) * d, T.z + Math.cos(v.yaw) * Math.cos(p) * d);
    C.position.x = clamp(C.position.x, -ROOM.x + 0.6, ROOM.x - 0.6); C.position.z = Math.min(C.position.z, ROOM.z1 - 0.3);
    C.lookAt(T); C.updateProjectionMatrix(); C.updateMatrixWorld();
  }

  /** Uốn khung HTML khớp bốn góc màn chiếu bằng đúng ma trận của máy quay. */
  pinScreen() {
    const S = SCREEN, C = this.camera, m = (...a) => new THREE.Matrix4().set(...a);
    const model = m(S.w / PX.w, 0, 0, -S.w / 2, 0, -S.h / PX.h, 0, S.y + S.h / 2, 0, 0, 1, S.z + 0.01, 0, 0, 0, 1);
    const port = m(this.W / 2, 0, 0, this.W / 2, 0, -this.H / 2, 0, this.H / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    const M = port.multiply(C.projectionMatrix).multiply(C.matrixWorldInverse).multiply(model), k = 1 / M.elements[15];
    this.screen.style.transform = `matrix3d(${M.elements.map((x) => +(x * k).toFixed(9)).join(',')})`;
  }

  setPlaying(on) {
    if (on === this.playing) return;
    this.playing = on;
    if (this.box) this.layout(...this.box);
  }

  setIdle(lines) {
    const g = this.idle.getContext('2d');
    g.clearRect(0, 0, 960, 540); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 18;   // nền trong suốt để thấy biển phía sau
    g.fillStyle = '#ff5fd2'; g.textAlign = 'center';
    g.font = '64px Bungee, "Be Vietnam Pro", sans-serif'; g.fillText(lines[0], 480, 440, 900);
    g.fillStyle = '#efe6ff'; g.font = '600 34px "Be Vietnam Pro", sans-serif'; g.fillText(lines[1], 480, 500, 900);
    this.idleTex.needsUpdate = true;
  }

  // ---- người ----
  setPerson(u, me) {
    if (me) this.me = u.id;
    let p = this.people.get(u.id);
    if (p && p.look !== u.look) { this.removePerson(u.id); p = null; }
    if (!p) {
      const rig = makeDancer(u.look, { bare: true, low: !me });
      p = { rig, look: u.look, color: lookColor(u.look), near: true, face: (u.id * 0.7) % 1 - 0.5, label: null, bubble: null };
      rig.root.position.set(u.x, 0, u.z);
      rig.seed = u.id * 3.7;                   // cùng điệu nhưng không giống hệt nhau từng nhịp
      this.scene.add(rig.root);
      this.people.set(u.id, p);
    }
    Object.assign(p, { id: u.id, dance: u.dance, x: u.x, z: u.z });
    if (p.name !== u.name) {
      p.name = u.name;
      if (p.label) this.dropSprite(p, 'label');
      p.label = textSprite(u.name, { color: me ? '#ff8adf' : '#ffffff', back: 'rgba(11,6,20,.7)' });
      p.rig.root.add(p.label); this.sizeLabels(p);
    }
  }
  removePerson(id) {
    const p = this.people.get(id);
    if (!p) return;
    this.dropSprite(p, 'label'); this.dropSprite(p, 'bubble');
    dropDancer(p.rig); this.scene.remove(p.rig.root); this.people.delete(id);
  }
  clearPeople() { for (const id of [...this.people.keys()]) this.removePerson(id); }
  say(id, text) {
    const p = this.people.get(id);
    if (!p) return;
    this.dropSprite(p, 'bubble');
    const chars = [...text];
    p.bubble = textSprite(chars.length > 60 ? chars.slice(0, 59).join('') + '…' : text, { color: '#160a26', back: '#ffffff', wrap: 340 });
    p.bubble.renderOrder = 11; p.bubbleUntil = performance.now() + 5000 + chars.length * 40;
    p.rig.root.add(p.bubble); this.sizeLabels(p);
  }
  /** Ai đó tung kỹ năng; từ 3 người cùng lúc trở lên thì cả phòng nổ đèn. */
  skill(id, name, combo) {
    const p = this.people.get(id), S = SKILLS.find((s) => s[0] === name);
    if (!p || !S) return;
    p.skill = { id: name, t: 0, end: S[2] };
    this.fish.flare(combo);
    if (calm.matches) return;
    const w = this.waves[this.nextWave++ % this.waves.length], r = p.rig.root.position;
    w.position.set(r.x, r.y + 0.03, r.z); w.material.color.set(p.color).multiplyScalar(2); w.userData.t = 0; w.visible = true;
    if (combo >= 3) {
      this.party = 1;
      if (this.comboText) { this.scene.remove(this.comboText); this.comboText.material.map.dispose(); this.comboText.material.dispose(); }
      const o = this.comboText = textSprite(`COMBO x${combo}`, { color: '#ffe36b', back: 'rgba(11,6,20,.75)' });
      const k = 0.012 + Math.min(10, combo) * 0.0006; o.scale.set(o.userData.w * k, o.userData.h * k, 1); o.position.set(0, 2.45, STAGE.z1 + 0.2);
      this.scene.add(o);
    }
  }
  effects(dt) {
    for (const w of this.waves) if (w.visible) { const t = w.userData.t += dt / 0.7; w.visible = t < 1; w.scale.setScalar(0.4 + 2.2 * Math.sqrt(t)); w.material.opacity = Math.max(0, 1 - t); }
    this.party = Math.max(0, this.party - dt / 2.5);
    if (this.comboText) { this.comboText.material.opacity = Math.min(1, this.party * 3); this.comboText.visible = this.party > 0; }
  }
  dropSprite(p, key) { const o = p[key]; if (o) { p.rig.root.remove(o); o.material.map.dispose(); o.material.dispose(); p[key] = null; } }
  sizeLabels(p) {
    const up = this.window && p.id === this.performer, k = 0.0062 * (up ? 1.25 : this.tag ?? 1), H = up ? 1.86 : 1.93;   // trên sân khấu: tên thấp và nhỏ hơn để khỏi khuất sau video
    if (p.label) { p.label.scale.set(p.label.userData.w * k, p.label.userData.h * k, 1); p.label.center.set(0.5, 0); p.label.position.y = H; }
    if (p.bubble) {
      const h = p.bubble.userData.h * k;
      p.bubble.scale.set(p.bubble.userData.w * k, h, 1);
      // Trên sân khấu thì bong bóng nằm bên cạnh, để không khuất sau màn chiếu
      if (p.id === this.performer) { p.bubble.center.set(0, 0.5); p.bubble.position.set(0.7, 1.2, 0); }
      else { p.bubble.center.set(0.5, 0); p.bubble.position.set(0, H + 0.24 * (this.tag ?? 1), 0); }
    }
  }
  setPerformer(id) {
    if (id === this.performer) return;
    const old = this.performer; this.performer = id;
    for (const k of [old, id]) { const p = this.people.get(k); if (p) this.sizeLabels(p); }
  }

  /** Ai gần máy quay thì dùng mô hình đủ chi tiết, còn lại dùng bản nhẹ. Mình và người trên sân khấu luôn đủ. */
  rank() {
    const eye = this.camera.position, full = this.high ? 10 : 2;
    const list = [...this.people.values()].map((p) => ({ p, d: p.rig.root.position.distanceTo(eye) - (p.rig.low === false ? 0.8 : 0) + (p.rig.root.visible ? 0 : 50) })).sort((a, b) => a.d - b.d);
    list.forEach(({ p }, i) => {
      const star = p.id === this.me || p.id === this.performer;
      p.near = star || i < full;
      p.named = this.high || star || i < 14;               // điện thoại: phòng đông chỉ hiện tên người gần
      setDetail(p.rig, !p.near);
    });
  }

  frame(t) {
    if (!this.high && t - this.last < 28) return;           // điện thoại: tối đa khoảng 30 hình một giây
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    if (!this.W || document.body.classList.contains('outside')) return;
    // Máy yếu: bỏ phản chiếu sàn, rồi giảm dần độ phân giải. Vài giây đầu còn đang tải nên không tính.
    if (t - this.born > 6000) this.slowTime = dt > (this.high ? 0.03 : 0.048) ? this.slowTime + dt : Math.max(0, this.slowTime - dt);
    if (this.slowTime > 2.5 && this.quality > 0.6) { this.slowTime = 0; this.quality *= 0.8; if (this.quality < 0.7) this.swim = false;   /* vẫn chậm thì cất cá đi */ this.room.dullFloor(); this.resize(); }
    this.aim(dt);
    const now = this.clock(), beat = (now / 60000 * BPM) % 100000, sec = now / 1000 % 1e6, slow = calm.matches ? 0.15 : 1;
    if (t - this.sorted > 500) { this.sorted = t; this.rank(); }
    this.frustum.setFromProjectionMatrix(PV.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this.count++;
    const marks = [], crowd = this.people.size > 20;
    for (const p of this.people.values()) {
      const r = p.rig.root, up = p.id === this.performer;
      const tx = up ? 0.6 : p.x, tz = up ? STAGE.spot : p.z, ty = r.position.z < STAGE.z1 + 0.2 ? STAGE.h + 0.03 : 0;
      const dx = tx - r.position.x, dz = tz - r.position.z, far = Math.hypot(dx, dz), walking = far > 0.05;
      if (walking) { const step = Math.min(1, (up || r.position.y > 0.1 ? 3.2 : 2) * dt / far); r.position.x += dx * step; r.position.z += dz * step; }
      r.position.y += (ty - r.position.y) * Math.min(1, dt * 14);
      const want = walking ? Math.atan2(dx, dz) : up ? 0 : p.face;
      r.rotation.y += Math.atan2(Math.sin(want - r.rotation.y), Math.cos(want - r.rotation.y)) * Math.min(1, dt * 10);
      // Ngoài khung hình thì không tính, không vẽ. Phòng đông: người đứng xa cập nhật tư thế cách khung.
      this.ball.center.set(r.position.x, r.position.y + 1, r.position.z);
      r.visible = this.frustum.intersectsSphere(this.ball);
      p.wait = (p.wait ?? 0) + dt;
      if (r.visible) {
        marks.push({ x: r.position.x, y: r.position.y, z: r.position.z, color: p.color });
        if (p.skill || walking || !crowd || p.near || (this.count + p.id) % 2 === 0 || !p.rig.key) { poseDancer(p.rig, p.dance, sec, walking, p.wait, p.skill); p.wait = 0; }
      }
      if (p.skill && (p.skill.t += dt) >= p.skill.end) p.skill = null;
      if (p.label) p.label.visible = p.named !== false && !(this.docked && r.position.distanceTo(this.camera.position) < 3.6);   // sát máy quay thì tên to che hết cảnh
      if (p.bubble && t > p.bubbleUntil) this.dropSprite(p, 'bubble');
    }
    this.marks.draw(marks); this.effects(dt);
    this.fish.tick({ on: this.swim, t: now / 1000 % 14400 * (calm.matches ? 0.25 : 1), dt, beat, video: this.playing, phone: this.window, still: calm.matches, height: this.H, ratio: this.renderer.getPixelRatio() });
    this.room.tick(beat, beat * slow, (this.playing ? 1 : 0.5) + 0.9 * this.party, this.performer !== null);
    this.composer.render(dt);
  }
}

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
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.setSize(canvas.width, canvas.height, false);
    this.s = new THREE.Scene();
    this.s.add(new THREE.HemisphereLight('#fff1e4', '#5a3a80', 2.2));
    for (const [c, k, x, y, z] of [['#fff3e6', 2.6, 2, 3, 5], ['#ff4fc8', 5, -4, 2, -3], ['#3fd0ff', 4, 4, 2, -3]]) { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); this.s.add(l); }
    this.cam = new THREE.PerspectiveCamera(22, canvas.width / canvas.height, 0.1, 20); this.cam.position.set(0, 1.25, 5.6); this.cam.lookAt(0, 0.95, 0);
    this.last = 0;
    this.run(true);
  }
  run(on) {
    this.r.setAnimationLoop(on ? (t) => {
      const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
      if (this.d) poseDancer(this.d, this.dance, t / 1000, false, dt);
      this.r.render(this.s, this.cam);
    } : null);
  }
  show(look, dance) {
    const d = makeDancer(look), old = this.d;
    d.root.rotation.y = 0.2; this.dance = dance; this.want = d;
    // giữ người cũ tới khi người mới tải xong, khỏi nháy trống
    d.ready.then(() => { if (this.want !== d) return dropDancer(d); if (this.d) { this.s.remove(this.d.root); dropDancer(this.d); } this.d = d; this.s.add(d.root); });
    if (!old) { this.d = null; }
  }
}
