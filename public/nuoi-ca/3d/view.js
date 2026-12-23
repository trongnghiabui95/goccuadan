// Ghép hình 3D vào luật chơi có sẵn trong game.js: mỗi khung hình soi trạng thái G rồi đặt mô hình vào đúng chỗ.
// Chữ, thanh máu, hiệu ứng nhỏ vẫn vẽ trên canvas 2D trong suốt nằm phía trên.
import { T, build, spec, eyeParts, part, ball, chestParts } from './models.js';
import { U, setup, material, envLight, buildScene, backdrop, look } from './scene.js';
import { paint, canvasMesh, shadeCam } from './paint.js';

const PI = Math.PI, cv = document.getElementById('c3'), renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
setup();
const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 40, 5000), hemi = new T.HemisphereLight('#fff', '#456', 1.15), sun = new T.DirectionalLight('#fff', 2.7), fillL = new T.DirectionalLight('#fff', 0.8);
scene.environment = envLight(renderer); scene.environmentIntensity = 0.55;
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.002; sun.shadow.normalBias = 2; sun.shadow.radius = 5; fillL.position.set(-0.3, 0.25, 1);
// điện thoại có thể thu hồi bộ nhớ hình khi chuyển ứng dụng: quay lại thì vẽ lại từ đầu
cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { scene.environment = envLight(renderer); art = null; envKey = ''; });
const water = backdrop(), wall = canvasMesh(); wall.visible = false; scene.add(water, wall, hemi, sun, sun.target, fillL);

let D = 1000, floorY = 0, env = null, envKey = '', art = null;
const lift = (g) => { g.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.material && !o.userData.shared) o.material.dispose(); }); };

/* ---------- kho mô hình ---------- */
const geos = new Map(), eyeGeos = new Map(), eyeMat = material({ rough: 0.12, env: 1 }), mouthMat = material({ rough: 0.5 }), mouthGeo = build([part(ball(1, 16), '#7a1224')]), lipGeo = build([part(new T.TorusGeometry(1, 0.32, 8, 18), '#ff9d8a', { rot: [0, PI / 2, 0] })]);
function model(key) { let m = geos.get(key); if (!m) { m = spec(key); m.geo = build(m.parts); m.parts = null; geos.set(key, m); } return m; }
function eyes(key, m, mood) { const k = key + mood; let g = eyeGeos.get(k); if (!g) eyeGeos.set(k, g = build(eyeParts(m.eyes, mood, m.iris))); return g; }
const keep = (m) => { m.userData.shared = true; return m; };
function make(key, mood = 'ok') {
  const m = model(key), g = new T.Group(), tilt = new T.Group(), mat = material(m), body = new T.Mesh(m.geo, mat); body.castShadow = true; tilt.add(body); g.add(tilt);
  g.userData = { key, m, tilt, mat, u: mat.userData.u, body };
  if (m.eyes) { const e = keep(new T.Mesh(eyes(key, m, mood), eyeMat)); tilt.add(e); g.userData.eyes = e; g.userData.mood = mood; }
  if (m.mouth) { const [x, y, z, a, b, c] = m.mouth, o = keep(new T.Mesh(mouthGeo, mouthMat)); o.position.set(x, y, z); o.scale.set(a, b * 0.4, c); tilt.add(o); g.userData.mouth = o; if (m.lips) { const l = keep(new T.Mesh(lipGeo, eyeMat)); l.position.set(x, y, z); l.scale.set(1, 3.4, 4.6); tilt.add(l); } }
  tilt.scale.setScalar(m.scale || 1); return g;
}
const nodes = new Map(); let seen = 0;
function node(o, key) {
  let n = nodes.get(o);
  if (n && n.userData.key !== key) { scene.remove(n); n.userData.mat.dispose(); nodes.delete(o); n = null; }
  if (!n) { n = make(key); n.userData.lane = (nodes.size * 0.618 % 1) * 130 - 60; nodes.set(o, n); scene.add(n); }
  n.userData.seen = seen; n.visible = true; return n;
}
// đặt vật ở độ sâu z mà hình chiếu vẫn rơi đúng điểm (x, y) của luật chơi, nên chạm vẫn trúng
function place(n, x, y, z = 0) { const k = (D - z) / D; n.position.set((x - W / 2) * k, (H / 2 - y) * k, z); }
const depth = (n, y) => n.userData.lane * clamp((floor - y - 20) / 140, 0, 1);
function face(n, f, m) { n.rotation.y = m.front ? f * m.front : -(0.36 + (1 - f) / 2 * (PI - 0.72)); }
const setMood = (n, md) => { const u = n.userData; if (u.eyes && u.mood !== md) { u.mood = md; u.eyes.geometry = eyes(u.key, u.m, md); } };
const setOpen = (n, v) => { const o = n.userData.mouth; if (o) o.scale.y = n.userData.m.mouth[4] * (0.4 + v * 0.8); };

/* ---------- rương ---------- */
const chest = new T.Group(), cp = chestParts(), chestMats = [];
const mesh = (s) => { const m = material(s); chestMats.push(m); const o = new T.Mesh(build(s.parts), m); o.castShadow = true; return o; };
const base = mesh(cp.base), lid = new T.Group(), gold = mesh(cp.gold), locks = [0, 1, 2].map((i) => { const l = mesh({ parts: cp.lock.parts, rough: 0.3 }); l.position.set((i - 1) * 18, 26, 27); return l; }); { const l = mesh(cp.lid); l.position.z = 23; lid.add(l); lid.position.set(0, 33, -23); } chest.add(base, lid, gold, ...locks); scene.add(chest); chest.rotation.y = -0.3;
const decor = new Map(); let prize = null;

/* ---------- kích thước, cảnh ---------- */
function resize3() {
  D = H / 2 / Math.tan(cam.fov * PI / 360); cam.aspect = W / H; cam.position.set(0, 0, D); cam.near = D * 0.2; cam.far = D + 2600; cam.updateProjectionMatrix();
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); renderer.getDrawingBufferSize(U.uRes.value);
  U.uNear.value = D + 190; U.uFar.value = D + 1250; floorY = H / 2 - floor - 4; envKey = '';
  const r = Math.max(W, H) * 0.62; Object.assign(sun.shadow.camera, { left: -r, right: r, top: 420, bottom: -420, near: 10, far: H * 2 + 400 }); sun.shadow.camera.updateProjectionMatrix();
}
function light(L) { hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); sun.color.set(L.sun); sun.position.set(60, H, 130); sun.target.position.set(0, floorY, -20); }
function setEnv(name) {
  const k = [name, W, H, floor].join(); if (k === envKey) { return; }
  envKey = k; if (env) { scene.remove(env); lift(env); } env = buildScene(name, W, H, D, floorY); const L = env.userData.look, S = env.userData.still; light(L);
  // chụp riêng phần tĩnh thành tranh nền
  const hid = scene.children.filter((o) => o.visible && !o.isLight && o !== water && o !== sun.target); hid.forEach((o) => { o.visible = false; }); water.visible = true; scene.add(S);
  if (art) art.free(); art = paint(renderer, scene, cam, L); art.use(); scene.remove(S); const keepGeo = env.children[0].geometry; S.traverse((o) => { if (o.geometry && o.geometry !== keepGeo) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  hid.forEach((o) => { o.visible = true; }); water.visible = false; wall.visible = true; scene.add(env);
}

/* ---------- soi trạng thái ván chơi ---------- */
function sync() {
  const o = G || demo, t = clock; U.uTime.value = t; seen++;
  setEnv(G ? G.L.bg : 'sen'); env.userData.tick(t);
  const dk = Math.min(1, W / 640);
  for (const [id, n] of decor) n.visible = store.on.includes(id);
  store.on.forEach((id, i) => { let n = decor.get(id); if (!n) { n = make('prop:' + id); decor.set(id, n); scene.add(n); n.rotation.y = n.userData.m.yaw || 0; n.userData.tilt.rotation.x = n.userData.m.pitch || 0; } place(n, W * [0.52, 0.25, 0.74][i], floor + 2, 0); n.position.z = -26; n.scale.setScalar(dk); });
  chest.visible = !!(G && !G.L.free);
  if (chest.visible) { place(chest, chestX(), floor + 6, 0); lid.rotation.x = -G.chest * 1.15; gold.visible = G.chest > 0; locks.forEach((l, i) => { l.visible = i >= G.keys; }); }
  if (G && G.state === 'won') { const e = Math.min(1, G.end / 1.2); if (!prize || prize.userData.key !== 'pet:' + G.L.pet) { if (prize) scene.remove(prize); prize = make('pet:' + G.L.pet, 'happy'); scene.add(prize); } prize.visible = true; place(prize, Math.min(chestX() - 20 * e, W - 95 * e), floor - 32 - 110 * e, 60); prize.scale.setScalar(0.3 + 1.2 * e); prize.rotation.y = -0.4 + Math.sin(t * 2) * 0.4; } else if (prize) prize.visible = false;
  if (o) {
    for (const f of o.fish) {
      const n = node(f, f.kind === 'chep' ? `chep,${f.stage},${f.stage < 3 ? f.v % 4 : 0}` : f.kind), u = n.userData, m = u.m;
      place(n, f.x, f.y, f.kind === 'sao' ? 34 : depth(n, f.y)); face(n, f.face, m); u.u.uT.value = f.t;
      let s = 1 + Math.sin(f.pop * PI) * 0.35; const [a, b, c, k] = f.dead ? [0.5, 0.55, 0.45, 0.75] : f.kind === 'noc' && f.puff > 0.02 ? [1.5, 0.26, 0.03, f.puff * 0.66] : [0.5, 0.58, 0.42, clamp((0.3 - f.hunger) / 0.25, 0, 1) * 0.7]; u.u.uTint.value.set(a, b, c, k);
      if (f.kind === 'noc') s *= 1 + f.puff * 0.55; if (f.dead) s *= clamp(4 - f.dead, 0, 1); n.scale.setScalar(Math.max(0.01, s));
      u.tilt.rotation.z = f.dead ? PI : clamp(-f.vy / 260, -0.45, 0.45); u.tilt.rotation.x = (m.tilt || 0) * 1.3 * Math.cos(n.rotation.y); if (f.kind === 'sao') { u.tilt.rotation.z = Math.sin(f.t * 0.4) * 0.06; u.tilt.rotation.x = -0.35; }
      setMood(n, f.dead ? 'sad' : f.puff > 0.4 || (f.kind === 'kiem' && f.scared > 0) ? 'angry' : mood(f)); setOpen(n, f.open);
    }
    for (const p of o.pets) { const n = node(p, 'pet:' + p.kind), u = n.userData, m = u.m; place(n, p.x, p.kind === 'cua' ? p.y - 6 : p.y, p.kind === 'cua' ? 44 : depth(n, p.y) + 20); face(n, p.face, m); u.u.uT.value = p.t; if (m.lean) { u.tilt.rotation.z = -m.lean * Math.sign(p.face) * 0.9; } else if (p.kind === 'rua') u.tilt.rotation.z = -(p.hit || 0) * 0.5; if (p.kind === 'sua') n.scale.set(1 + Math.sin(p.t) * 0.04, 1 - Math.sin(p.t) * 0.04, 1); }
    for (const q of o.foes) { const n = node(q, 'foe:' + q.kind), u = n.userData; place(n, q.x, q.y + (u.m.dy || 0), 30); face(n, q.face, u.m); u.u.uT.value = q.t * (q.kind === 'luon' || q.kind === 'thuongluong' ? 1 : 1.2); n.scale.setScalar(q.size); u.tilt.rotation.z = u.m.front ? Math.sin(q.t * 0.5) * 0.08 : clamp(-q.vy / 400, -0.3, 0.3); const v = u.u.uTint.value; if (q.flash > 0) v.set(3, 3, 3, 0.75); else if (q.frozen > 0) v.set(0.55, 0.9, 1.1, 0.68); else if (q.glow) v.set(2.4, 2.1, 0.5, 0.5 + 0.2 * Math.sin(t * 30)); else v.w = 0; setMood(n, q.frozen > 0 ? 'scared' : 'angry'); setOpen(n, q.open); }
    for (const d of o.drops) { const n = node(d, 'item:' + d.kind); n.visible = !(d.rest > 5 + perk('ben') * 3 && Math.floor(d.rest * 8) % 2); place(n, d.x, d.y, 30); n.rotation.y = d.kind === 'lixi' || d.kind === 'sao' ? Math.sin(d.t * 2) * 0.7 : d.t * 2.2; }
    for (const f of o.food) { const n = node(f, 'item:f' + f.q); place(n, f.x, f.y, 20); n.rotation.set(f.t, f.t * 0.7, 0); }
    for (const b of o.shots || []) { const n = node(b, 'item:lua'); place(n, b.x, b.y, 40); n.scale.setScalar(1 + Math.sin(b.t * 16) * 0.1); if (!paused && Math.random() < 0.5) fx.push({ kind: 'fire', x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.4, max: 0.6, r: 9 }); }
  }
  for (const [k, n] of nodes) if (n.userData.seen !== seen) { scene.remove(n); n.userData.mat.dispose(); nodes.delete(k); }
}
function top(c) { // lớp 2D phía trên
  const o = G || demo, k = S * dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(k, 0, 0, k, 0, 0);
  if (o) { for (const f of o.fish) if (f.kind === 'chep' && f.stage === 3 && !f.dead) glow(c, f.x, f.y, 70 + Math.sin(clock * 3) * 5, '255,190,60', 0.4); for (const p of o.pets) if (p.kind === 'sua') glow(c, p.x, p.y, 90, '255,190,80', 0.5); for (const d of o.drops) dropGlow(c, d); for (const q of o.foes) { if (q.glow) glow(c, q.x, q.y, 150, '255,240,110', 0.7); if (q.kind === 'longden') glow(c, q.x + 74 * q.face, q.y - 54, 70, '255,240,140', 0.9); hpBar(c, q); } for (const b of o.shots || []) glow(c, b.x, b.y, 48, '255,140,40'); for (const f of o.fish) thought(c, f); }
  overlay(c);
}

/* ---------- ảnh nhỏ cho nút bấm và bảng ---------- */
const studio = new T.Scene(), sc = new T.PerspectiveCamera(24, 1, 1, 2000); { const h = new T.HemisphereLight('#ffffff', '#8a7a90', 1.3), d = new T.DirectionalLight('#ffffff', 2.1); d.position.set(-0.5, 1, 0.9); studio.add(h, d); }
const shots = new Map();
function snap(w, h, sn, c) { // vẽ một khung ra canvas riêng rồi trả lại như cũ
  const out = document.createElement('canvas'); out.width = w; out.height = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.getDrawingBufferSize(U.uRes.value); renderer.setClearColor(0, 0); renderer.render(sn, c); out.getContext('2d').drawImage(cv, 0, 0); return out;
}
function restore() { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); renderer.getDrawingBufferSize(U.uRes.value); }
export function thumb(key) {
  let c = shots.get(key); if (c) return c;
  let n; if (key === 'nhieu0' || key === 'nhieu1' || key === 'nhieu2') { n = new T.Group(); for (const [x, y] of [[-9, -5], [8, -7], [0, 7]]) { const q = make('item:f' + key[5]); q.position.set(x, y, x); q.rotation.set(1, x, 0); n.add(q); } } else { n = make(key, key.startsWith('foe') ? 'angry' : 'ok'); const m = n.userData.m; n.rotation.y = m.front ? 0.2 : key.startsWith('item') ? 0.4 : key.startsWith('prop') ? (m.yaw || 0.3) : -0.42; n.userData.tilt.rotation.x = m.tilt || m.pitch || (key.startsWith('prop') ? 0.12 : 0); }
  studio.add(n); studio.environment = scene.environment; studio.environmentIntensity = 0.7; n.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(n), z = b.getSize(new T.Vector3()), q = b.getCenter(new T.Vector3()), r = Math.max(z.x, z.y) * 0.42; sc.position.set(q.x, q.y, q.z + z.z / 2 + r / Math.tan(12 * PI / 180)); sc.near = 1; sc.far = sc.position.z + 500; sc.updateProjectionMatrix();
  const f = U.uFog.value; U.uFog.value = 0; c = snap(256, 256, studio, sc); U.uFog.value = f; studio.remove(n); restore(); shots.set(key, c); return c;
}
const vista = new Map();
export function sceneThumb(name) {
  let c = vista.get(name); if (c) return c; const w = 800, h = 450, d = h / 2 / Math.tan(cam.fov * PI / 360), s = new T.Scene(), q = new T.PerspectiveCamera(cam.fov, w / h, 50, d + 2600), k = [U.uNear.value, U.uFar.value]; q.position.set(0, 0, d);
  const e = buildScene(name, w, h, d, h / 2 - 385); e.userData.tick(7); U.uTime.value = 7; U.uNear.value = d + 190; U.uFar.value = d + 1250; const L = e.userData.look, a = new T.HemisphereLight(L.hemi[0], L.hemi[1], 1.5), b = new T.DirectionalLight(L.sun, 2.5); b.position.set(60, h, 130); s.add(backdrop(), e, a, b); s.environment = scene.environment; s.environmentIntensity = 0.55;
  s.add(e.userData.still); e.visible = false; const out = document.createElement('canvas'); out.width = 480; out.height = 270; renderer.setPixelRatio(1); renderer.setSize(960, 540, false); renderer.getDrawingBufferSize(U.uRes.value); renderer.setClearColor(0, 0);
  const cu = shadeCam(), p = paint(renderer, s, q, L), m = canvasMesh(), s2 = new T.Scene(); p.use(); s2.add(m); renderer.render(s2, q); const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, 480, 270); c = out; p.free(); lift(e.userData.still); lift(e); cu(); if (art) art.use();
  [U.uNear.value, U.uFar.value] = k; look(G ? G.L.bg : 'sen'); restore(); vista.set(name, c); return c;
}
export const view = {
  resize: resize3, thumb, sceneThumb,
  draw() { sync(); renderer.render(scene, cam); const sh = G && G.shake > 0 ? G.shake * 14 : 0; cv.style.transform = sh ? `translate(${rand(-sh, sh)}px,${rand(-sh, sh)}px)` : ''; top(ctx); },
  info: () => renderer.info.render,
};
resize3();
