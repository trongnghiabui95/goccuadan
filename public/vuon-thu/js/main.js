// Vườn Thú Vui Vãi: ráp luật chơi, khung cảnh, máy quay và giao diện.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { N, TILE, GATE, PATHS, BIOMES, SPECIES, ITEMS, GUESTS, RARE, OFFLINE } from './data.js';
import { Zoo, inside } from './sim.js';
import { loadCreatures, Herd, META, uTime } from './creatures.js';
import { Sky, SIZE, uNight } from './light.js';
import { makeTextures } from './tex.js';
import { makeProps } from './props.js';
import { World, itemKind } from './world.js';
import { UI } from './ui.js';
import { play, wake, ambient, music } from './sound.js';

const KEY = 'vuonthuvuivai-v1', $ = (id) => document.getElementById(id), canvas = $('c');
const phone = matchMedia('(pointer:coarse)').matches, qual = localStorage.getItem('vuonthu-dohoa') ?? (phone ? 'thap' : 'vua');
const Q = { thap: { dpr: 1.25, shadow: 1024, dense: 0.4, post: false }, vua: { dpr: 1.5, shadow: 2048, dense: 1, post: true }, cao: { dpr: 2, shadow: 4096, dense: 1.3, post: true } }[qual];
const bar = (v, t) => { $('l-bar').style.width = v + '%'; if (t) $('l-msg').textContent = t; return new Promise((r) => setTimeout(r)); };

function signTexture(name) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 180; const x = c.getContext('2d'); x.fillStyle = '#6e4d30'; x.fillRect(0, 0, 1024, 180); for (let i = 0; i < 300; i++) { x.fillStyle = i % 2 ? '#7f5c3a55' : '#57391f55'; x.fillRect(Math.random() * 1024, Math.random() * 180, 60 + Math.random() * 180, 1.5); }
  let s = 124; do x.font = `800 ${s -= 4}px "Baloo 2", sans-serif`; while (x.measureText(name).width > 830 && s > 40); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#3a2413'; x.strokeText(name, 512, 98); x.fillStyle = '#ffe9b4'; x.fillText(name, 512, 98); return c;
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.post, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  await bar(8); const old = localStorage.getItem(KEY), sim = (old && Zoo.load(old)) || new Zoo(), scene = new THREE.Scene(), sky = new Sky(scene, Q.shadow);
  await loadCreatures(); await bar(35, 'Đang lát đường, trồng cỏ…'); await Promise.race([document.fonts.load('800 80px "Baloo 2"', 'Vườn Thú'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const T = makeTextures(Math.min(8, renderer.capabilities.getMaxAnisotropy())), signC = signTexture(sim.s.name ?? 'Vườn Thú Vui Vãi'), sign = new THREE.CanvasTexture(signC); sign.colorSpace = THREE.SRGBColorSpace; sign.anisotropy = 8;
  await bar(55, 'Đang dựng hàng rào, trồng cây…'); const props = await makeProps(T, sign);
  await bar(72, 'Đang chụp ảnh từng bạn thú…'); const thumbs = await shoot(renderer, props, T);
  const world = new World(scene, T, props, sim, Q.dense, qual === 'thap'); await bar(94, 'Mở cổng thôi!');

  // --- máy quay ---
  const cam = new THREE.PerspectiveCamera(34, 1, 0.5, 520), view = { x: GATE.x * TILE + 1, z: 72, yaw: 0.3, pitch: 0.55, dist: innerWidth < innerHeight ? 54 : 47 }, now = { x: GATE.x * TILE + 2, z: SIZE + 5, yaw: 0.05, pitch: 0.2, dist: 27 }, v3 = new THREE.Vector3(), ray = new THREE.Raycaster();
  const clampView = () => { view.x = Math.max(-4, Math.min(SIZE + 4, view.x)); view.z = Math.max(-4, Math.min(SIZE + 18, view.z)); view.pitch = Math.max(0.16, Math.min(1.45, view.pitch)); view.dist = Math.max(6, Math.min(105, view.dist)); };
  const place = (dt) => { const k = 1 - Math.exp(-dt * (tour ? 1.3 : intro > 0 ? 1.7 : 11)); for (const q in view) now[q] += (view[q] - now[q]) * k; const c = Math.cos(now.pitch) * now.dist; cam.position.set(now.x + Math.sin(now.yaw) * c, Math.sin(now.pitch) * now.dist + 0.8, now.z + Math.cos(now.yaw) * c); cam.lookAt(now.x, 0.8, now.z); cam.updateMatrixWorld(); };
  let intro = 4.5; // mở màn: máy quay lướt từ sân trước qua cổng
  const groundAt = (px, py, max = 1e9) => { ray.setFromCamera(v3.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, 0), cam); const o = ray.ray.origin, d = ray.ray.direction, t = d.y < -0.01 ? Math.min(max, -o.y / d.y) : max; return [o.x + d.x * t, o.z + d.z * t]; };
  let composer, bloom; if (Q.post) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(8, 8), 0.4, 0.55, 0.85); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  let dpr = Math.min(devicePixelRatio, Q.dpr); const size = () => { cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 46 : 34; cam.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); composer?.setPixelRatio(dpr); composer?.setSize(innerWidth, innerHeight); }; size(); addEventListener('resize', size);

  // --- ô sáng và bóng mờ khi xây ---
  const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(TILE * 0.94, TILE * 0.94).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), 400), M = new THREE.Matrix4(), col = new THREE.Color(); tiles.frustumCulled = false; tiles.count = 0; tiles.setColorAt(0, col); scene.add(tiles);
  const showTiles = (L) => { let n = 0; for (const [x, z, ok] of L) { if (n >= 400) break; tiles.setMatrixAt(n, M.makeTranslation((x + 0.5) * TILE, 0.06, (z + 0.5) * TILE)); tiles.setColorAt(n++, col.set(ok ? '#8dff9c' : '#ff5a48')); } tiles.count = n; tiles.instanceMatrix.needsUpdate = tiles.instanceColor.needsUpdate = true; };
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#c8ffd2', transparent: true, opacity: 0.6, depthWrite: false }); let ghost = null, ghostK = null, tool = null, rot = null, moving = null, drag = null, hover = null;
  const setGhost = (k) => { if (k === ghostK) return; if (ghost) scene.remove(ghost); ghostK = k; ghost = k ? world.stage.group(itemKind(k)[0], ghostMat) : null; if (ghost) { ghost.scale.setScalar(itemKind(k)[1]); scene.add(ghost); } };
  const tileAt = (px, py) => { const [x, z] = groundAt(px, py); return [Math.floor(x / TILE), Math.floor(z / TILE)]; };
  const rect = (a, b) => ({ x: Math.min(a[0], b[0]), z: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 });
  const say = (e) => { if (e) { ui.toast(e, 'bad'); play('no'); } else play('put'); return e; };
  const vn = (n) => n.toLocaleString('vi-VN');
  const turn = (k, x, z) => (ITEMS[k].train ? null : rot) ?? sim.toPath(k, x, z); // chưa bấm R thì tự quay mặt ra đường
  function preview() {
    if (!tool || !hover) { showTiles([]); setGhost(null); return; } const [x, z] = hover, k = tool.kind; let L = [], g = null;
    if (k === 'path') { L = (drag?.path ?? [[x, z]]).map(([a, b]) => [a, b, sim.free(a, b)]); if (drag) ui.hint(`${L.filter((q) => q[2]).length} ô, ${vn(sim.pathCost(L, tool.k))} xu`); }
    else if (k === 'hab') { const r = rect(drag?.from ?? hover, hover), bad = sim.habitatError(r); for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) L.push([r.x + i, r.z + j, drag ? !bad : sim.free(r.x + i, r.z + j)]); if (drag) ui.hint(bad ?? `${r.w} x ${r.h} ô, ${vn(r.w * r.h * BIOMES[tool.b].cost)} xu`); }
    else if (k === 'item' || (k === 'move' && moving)) { const id = k === 'item' ? tool.k : moving.k, w = ITEMS[id].w, ok = k === 'item' ? !sim.itemError(id, x, z) : (!ITEMS[id].train || sim.edge(id, x, z) >= 0) && sim.foot({ k: id, x, z }).every(([a, b]) => { const q = sim.what(a, b); return inside(a, b) && !q.path && !q.hab && (!q.item || q.item === moving); }); L = sim.foot({ k: id, x, z }).map(([a, b]) => [a, b, ok]); g = id; setGhost(id); ghost.position.set((x + w / 2) * TILE, 0.02, (z + w / 2) * TILE); ghost.rotation.y = turn(id, x, z) * Math.PI / 2; ghostMat.color.set(ok ? '#c8ffd2' : '#ff8f80'); }
    else { const w = sim.what(x, z), h = w.hab; if (k === 'animal' && h) { const ok = !sim.animalError(tool.sp, h); for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) L.push([h.x + i, h.z + j, ok]); } else if (k === 'del') { if (w.item) L = sim.foot(w.item).map(([a, b]) => [a, b, false]); else if (h) for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) L.push([h.x + i, h.z + j, false]); else L = [[x, z, false]]; } else if (k === 'move' && w.item) L = sim.foot(w.item).map(([a, b]) => [a, b, true]); }
    if (!g) setGhost(null); showTiles(L);
  }
  function line(a, b) { const out = []; let [x, z] = a; while (x !== b[0] || z !== b[1]) { if (Math.abs(b[0] - x) > Math.abs(b[1] - z)) x += Math.sign(b[0] - x); else z += Math.sign(b[1] - z); out.push([x, z]); } return out; }
  function tap(px, py) { // bấm một cái khi không kéo
    const [x, z] = tileAt(px, py); hover = [x, z];
    if (!tool) { let best = null, bd = 34; for (const f of world.fauna.values()) { v3.set(f.x, META[f.sp].h * 0.5 * f.size + f.y, f.z).project(cam); const d = Math.hypot((v3.x + 1) / 2 * innerWidth - px, (1 - v3.y) / 2 * innerHeight - py); if (d < bd && v3.z < 1) { bd = d; best = f; } }
      let who = null; for (const g of sim.guests) { const l = world.looks.get(g.id); if (!l) continue; v3.set(l.x * TILE, l.y + 1, l.z * TILE).project(cam); const d = Math.hypot((v3.x + 1) / 2 * innerWidth - px, (1 - v3.y) / 2 * innerHeight - py); if (d < Math.min(bd, 26) && v3.z < 1) { bd = d; who = g; } }
      if (who) { play('tap'); if (!who.tipped) { who.tipped = true; sim.tip(who); } ui.toast(GUESTS[who.type].name + (who.balloon ? ', có bóng bay' : '') + `, vui ${Math.round(who.mood)}/100`, '', 1800); return; }
      const h = best ? sim.hab(best.hab) : sim.what(x, z).hab; ui.panel(h ?? null); if (h) play('tap'); return; }
    if (!inside(x, z)) return; const k = tool.kind;
    if (k === 'path') say(sim.layPath([[x, z]], tool.k)); else if (k === 'item') { const d = ITEMS[tool.k]; if (!say(sim.addItem(tool.k, x, z, turn(tool.k, x, z))) && d.need && !sim.beside(x, z, d.w, d.w).length) ui.toast('Chưa có đường đi sát bên nên khách chưa vào được', 'bad', 4000); } else if (k === 'animal') { if (!say(sim.addAnimal(tool.sp, tool.sex, sim.what(x, z).hab))) { const a = sim.s.animals.at(-1); ui.toast(`Chào ${a.name}, ${SPECIES[a.sp].name.toLowerCase()} mới của vườn!`); } } else if (k === 'del') say(sim.remove(x, z)); else if (k === 'hab') ui.toast('Giữ và kéo để vẽ khung chuồng');
    else if (k === 'move') { if (moving) { if (!say(sim.moveItem(moving.id, x, z, turn(moving.k, x, z)))) { moving = null; ui.hint(); } } else { moving = sim.what(x, z).item ?? null; if (moving) { rot = null; play('tap'); ui.hint('Bấm chỗ mới để đặt, R để xoay, Esc để thôi'); } else ui.toast('Bấm vào cây, ghế, quán... muốn dời', 'bad'); } } preview();
  }

  // --- chuột và cảm ứng ---
  const P = new Map(); let gest = null, moved = 0; const drawing = () => tool && (tool.kind === 'path' || tool.kind === 'hab');
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    wake(); intro = 0; if (tour) { stopTour(); return; } canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); document.activeElement?.blur?.();
    if (P.size === 2) { const [a, b] = [...P.values()]; gest = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; moved = 99; preview(); return; }
    moved = 0; hover = tileAt(e.clientX, e.clientY); drag = { mode: e.button === 2 || e.button === 1 ? 'turn' : drawing() ? 'draw' : 'pan', grab: groundAt(e.clientX, e.clientY, now.dist * 2.5), from: hover, path: [hover] }; preview();
  });
  canvas.addEventListener('pointermove', (e) => {
    const o = P.get(e.pointerId); if (!o) { hover = tileAt(e.clientX, e.clientY); preview(); return; } const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (P.size === 2 && gest) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; view.dist *= gest.d / d; let q = an - gest.a; if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI; view.yaw += q; const s = view.dist * 0.0016, mx = (m[0] - gest.m[0]) * s, my = (m[1] - gest.m[1]) * s; view.x -= Math.cos(view.yaw) * mx + Math.sin(view.yaw) * my; view.z -= -Math.sin(view.yaw) * mx + Math.cos(view.yaw) * my; gest = { d, a: an, m }; clampView(); return; }
    if (!drag) return;
    if (drag.mode === 'turn') { view.yaw -= dx * 0.005; view.pitch += dy * 0.004; } else if (drag.mode === 'draw') { const t = tileAt(e.clientX, e.clientY); if (tool.kind === 'path') for (const q of line(drag.path.at(-1), t)) if (inside(...q) && !drag.path.some((p) => p[0] === q[0] && p[1] === q[1]) && drag.path.length < 200) drag.path.push(q); else if (q[0] !== drag.path.at(-1)[0] || q[1] !== drag.path.at(-1)[1]) drag.path.push(q); hover = t; preview(); } else if (moved > 5) { const g = groundAt(e.clientX, e.clientY, now.dist * 2.5); view.x += drag.grab[0] - g[0]; view.z += drag.grab[1] - g[1]; now.x += drag.grab[0] - g[0]; now.z += drag.grab[1] - g[1]; place(0); }
    clampView();
  });
  const up = (e) => {
    const had = P.delete(e.pointerId); if (gest) { if (!P.size) gest = null; return; } if (!had || !drag) return; const d = drag; drag = null;
    if (e.type === 'pointercancel') return preview(); if (d.mode === 'draw' && tool) { if (tool.kind === 'path') say(sim.layPath(d.path, tool.k)); else if (moved < 8) tap(e.clientX, e.clientY); else say(sim.addHabitat(rect(d.from, hover), tool.b)); ui.hint(); } else if (moved < 8 && d.mode === 'pan') tap(e.clientX, e.clientY); if (e.pointerType === 'touch') hover = tool?.kind === 'item' || moving ? hover : null; preview();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); intro = 0; const a = groundAt(e.clientX, e.clientY, 200), k = Math.exp(Math.sign(e.deltaY) * Math.min(0.25, Math.abs(e.deltaY) * 0.0016)), d0 = view.dist; view.dist *= k; clampView(); const r = 1 - view.dist / d0; view.x += (a[0] - view.x) * r; view.z += (a[1] - view.z) * r; clampView(); }, { passive: false });
  const keys = new Set(); addEventListener('keydown', (e) => { if (e.target.matches?.('input')) return; keys.add(e.key.toLowerCase()); if (e.key.toLowerCase() === 'r') { if (hover && (tool?.kind === 'item' || moving)) rot = (turn(moving?.k ?? tool.k, ...hover) + 1) % 4; preview(); } if (e.key === 'Escape') { moving = null; drag = null; } }); addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  const steer = (dt) => { let x = 0, z = 0; const K = (...a) => a.some((k) => keys.has(k)); if (K('a', 'arrowleft')) x--; if (K('d', 'arrowright')) x++; if (K('w', 'arrowup')) z--; if (K('s', 'arrowdown')) z++; if (keys.has('q')) view.yaw -= dt * 1.4; if (keys.has('e')) view.yaw += dt * 1.4; if (x || z) { intro = 0; const v = view.dist * 0.75 * dt; view.x += (Math.cos(view.yaw) * x + Math.sin(view.yaw) * z) * v; view.z += (-Math.sin(view.yaw) * x + Math.cos(view.yaw) * z) * v; } clampView(); };

  // --- ngắm vườn: ẩn giao diện, máy quay tự đi từ cảnh này sang cảnh khác ---
  let tour = null, lock = null;
  const shots = () => {
    const L = [], C = (i) => { const w = ITEMS[i.k].w; return [(i.x + w / 2) * TILE, (i.z + w / 2) * TILE]; }, mix = (a) => a.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((v) => v[1]);
    for (const h of mix(sim.s.habitats.filter((h) => sim.animalsIn(h).length)).slice(0, 4)) L.push({ at: () => { const F = [...world.fauna.values()].filter((f) => f.hab === h.id); return F.length ? [F.reduce((q, f) => q + f.x, 0) / F.length, F.reduce((q, f) => q + f.z, 0) / F.length] : [(h.x + h.w / 2) * TILE, (h.z + h.h / 2) * TILE]; }, dist: 15 + Math.max(h.w, h.h), pitch: 0.46 });
    for (const i of mix(sim.s.items.filter((i) => ITEMS[i.k].g === 'vui' && !ITEMS[i.k].train)).slice(0, 3)) L.push({ at: () => C(i), dist: 13 + ITEMS[i.k].w * 3, pitch: 0.36, yaw: i.r * Math.PI / 2 });
    if (sim.stations().length) L.push({ at: () => { const c = world.cars[1].position; return [c.x, c.z]; }, dist: 19, pitch: 0.42 });
    const g = mix(sim.guests.filter((g) => g.balloon || g.type !== 'le'))[0]; if (g) L.push({ at: () => { const l = !g.gone && world.looks.get(g.id); return l ? [l.x * TILE, l.z * TILE] : null; }, dist: 13, pitch: 0.4 });
    L.push({ at: () => [SIZE / 2, SIZE / 2 + 4], dist: 78, pitch: 0.62 }); return mix(L);
  };
  const nextShot = () => { if (!tour.list.length) tour.list = shots(); const q = tour.shot = tour.list.pop(); tour.t = 0; tour.spin = Math.random() < 0.5 ? 0.07 : -0.07; if (q.yaw != null) { const d = q.yaw - view.yaw; view.yaw += Math.atan2(Math.sin(d), Math.cos(d)) - tour.spin * 6; } view.dist = q.dist; view.pitch = q.pitch; };
  const stopTour = () => { if (!tour) return; Object.assign(view, { yaw: now.yaw }); tour = null; document.body.classList.remove('watch'); lock?.release?.().catch(() => {}); lock = null; };
  const startTour = () => { ui.build(false); ui.panel(null); showTiles([]); setGhost(null); tour = { list: [] }; nextShot(); document.body.classList.add('watch'); ui.toast('Chạm vào màn hình để quay lại', '', 4000); navigator.wakeLock?.request('screen').then((l) => { if (tour) lock = l; else l.release(); }).catch(() => {}); };
  const ride = (dt) => { tour.t += dt; let p = tour.shot.at(); if (!p || tour.t > 13) { nextShot(); p = tour.shot.at() ?? [view.x, view.z]; } view.x = p[0]; view.z = p[1]; view.yaw += tour.spin * dt; clampView(); };
  addEventListener('keydown', (e) => { if (tour && e.key !== 'Shift') { e.stopImmediatePropagation(); e.preventDefault(); stopTour(); } }, true);

  // --- giao diện ---
  let speed = 1, dead = false, left = 0; const save = () => { if (!dead && !left) try { localStorage.setItem(KEY, sim.save()); } catch { /* hết chỗ lưu thì thôi */ } };
  const ui = new UI({ sim, thumbs, setTool: (t) => { tool = t; moving = null; rot = null; preview(); }, focus: (x, z, d) => { view.x = x; view.z = z; if (d) view.dist = d; clampView(); }, setSpeed: (s) => { speed = s; }, speed: () => speed, quality: () => qual, setQuality: (k) => { save(); localStorage.setItem('vuonthu-dohoa', k); location.reload(); }, reset: () => { dead = true; localStorage.removeItem(KEY); location.reload(); }, watch: () => startTour(), rename: (n) => { signC.getContext('2d').drawImage(signTexture(n), 0, 0); sign.needsUpdate = true; },
    photo: () => { showTiles([]); setGhost(null); draw(); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'vuon-thu.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); ui.toast('Đã lưu ảnh vườn thú vào máy'); }); } });
  addEventListener('pagehide', save); const welcome = (sec) => { const n = sim.away(sec); if (n > 0) { stopTour(); ui.back(n, Math.min(sec, OFFLINE.cap)); save(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); left = Date.now(); } else if (left) { const sec = (Date.now() - left) / 1000; left = 0; welcome(sec); } }); setInterval(save, 15000);

  // bong bóng lời nói và xu bay lên
  const fly = [], toScreen = (x, y, z) => { v3.set(x, y, z).project(cam); return v3.z < 1 ? [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight] : null; };
  const pop = (cls, text, life, at) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; $('bubbles').append(e); fly.push({ e, life, t: 0, at, cls }); };
  const party = (id) => { const h = sim.hab(id); if (h) world.out.confetti((h.x + h.w / 2) * TILE, 1.2, (h.z + h.h / 2) * TILE, Math.max(1, Math.min(2, now.dist / 32))); };
  let coinAt = 0; const handle = (e, t) => {
    if (e.type === 'say') { if (fly.filter((f) => f.cls === 'say').length < 3 && now.dist < 60) { const p = toScreen(e.g.x * TILE, 2, e.g.z * TILE); if (p && p[0] > 150 && p[0] < innerWidth - 150 && p[1] > 150 && p[1] < innerHeight - 90) pop('say', e.text, 4, () => { const l = world.looks.get(e.g.id); return l && !e.g.gone ? [l.x * TILE, 2.05, l.z * TILE] : null; }); } }
    if (e.type === 'coin' && fly.length < 14) { pop('plus', '+' + e.n, 1.2, () => [e.x * TILE, 2.2, e.z * TILE]); if (t > coinAt) { play('coin'); coinAt = t + 0.35; } }
    if (e.type === 'mission') { ui.toast(`Xong nhiệm vụ: ${e.t}. Thưởng ${vn(e.r)} xu`, 'win', 4500); play('win'); }
    if (e.type === 'phao') ui.toast('Pháo hoa bắt đầu rồi, ngước lên nào!', 'win', 4000);
    if (e.type === 'up') { ui.toast('Chuồng lên cấp ' + sim.lv(sim.hab(e.hab)), 'win'); party(e.hab); }
    if (e.type === 'treat') for (const f of world.fauna.values()) if (f.hab === e.hab) pop('plus heart', '♥', 1.6, () => [f.x, f.y + META[f.sp].h * f.size + 0.5, f.z]);
    if (e.type === 'vip') { ui.toast('Khách VIP vừa tới vườn!', 'win', 3500); play('win'); }
    if (e.type === 'rare') ui.toast(`Hiếm quá! ${SPECIES[e.a.sp].name} màu ${RARE[e.a.rare].name.toLowerCase()} vừa chào đời`, 'win', 7000);
    if (e.type === 'new') { ui.found(e.sp); party(e.hab); play('win'); }
    if (e.type === 'day') { ui.toast(`Sang ngày ${e.day}. Hôm qua thu ${vn(e.in)} xu, chi ${vn(e.out)} xu`, '', 5000); if (e.babies.length) { ui.toast(`Bé thú mới chào đời: ${e.babies.join(', ')}`, 'win', 6500); play('win'); } save(); }
  };
  const draw = () => { if (composer && (uNight.value > 0.04 || qual !== 'thap')) { bloom.enabled = uNight.value > 0.04; bloom.strength = 0.42 * uNight.value; composer.render(); } else renderer.render(scene, cam); };

  if (qual === 'thap') { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; } // máy yếu: bóng cập nhật cách khung
  world.boom = () => { if (t0 < performance.now()) { play('boom'); t0 = performance.now() + 500; } };
  let tick2 = false, t0 = 0, last = performance.now(), uiT = 0, miniT = 0, fps = { t: 0, n: 0, low: 0 };
  const frame = (ms, force) => {
    const dt = Math.min(0.1, (ms - last) / 1000); last = ms; const t = ms / 1000; uTime.value = t % 4000; const mv = dt * speed;
    for (let q = mv; q > 1e-5; q -= 0.05) sim.tick(Math.min(q, 0.05)); for (const e of sim.drain()) handle(e, t);
    if (document.body.contains($('load'))) { /* chờ màn chờ mờ đi */ } else intro -= dt; if (tour) ride(dt); else steer(dt); place(force ? 9 : dt); sky.update(sim.hour, now.dist > 0 ? { x: now.x, z: now.z } : now, now.dist); world.look(cam); world.near = { x: now.x, z: now.z, d: now.dist }; world.px = renderer.domElement.height / Math.tan(cam.fov * Math.PI / 360) / 2; world.update(dt, Math.min(mv, 0.15)); ambient(uNight.value > 0.6); music(uNight.value > 0.6);
    if (qual === 'thap') renderer.shadowMap.needsUpdate = force || (tick2 = !tick2);
    if ((uiT -= dt) < 0) { uiT = 0.2; ui.tick(); } if ((miniT -= dt) < 0) { miniT = 0.4; const quad = [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([a, b]) => groundAt(a, b, 130)); ui.minimap({ fauna: world.fauna, quad }); }
    for (let i = fly.length; i--;) { const f = fly[i]; f.t += dt; const p = f.at(), s = p && toScreen(...p); if (f.t > f.life || !s) { f.e.remove(); fly.splice(i, 1); continue; } f.e.style.transform = `translate(${s[0]}px,${s[1] - (f.cls !== 'say' ? f.t * 34 : 0)}px) translate(-50%,-115%)`; f.e.style.opacity = Math.min(1, (f.life - f.t) * 3, f.t * 8 + 0.2); }
    draw();
    // máy yếu: tự hạ độ nét thay vì giật
    fps.t += dt; if (++fps.n >= 90) { const f = fps.n / fps.t; fps.last = f; fps.t = fps.n = 0; fps.low = f < 32 && !document.hidden ? fps.low + 1 : 0; if (fps.low >= 2 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.8); fps.low = 0; size(); } }
  };
  frame(performance.now()); renderer.setAnimationLoop(frame); $('ui').hidden = false; ui.tick(); await bar(100); $('load').classList.add('out'); setTimeout(() => $('load').remove(), 700);
  if (old && sim.s.at) welcome((Date.now() - sim.s.at) / 1000);
  if (!old) setTimeout(() => ui.toast(phone ? 'Một ngón để di chuyển, hai ngón để phóng to và xoay' : 'Kéo để di chuyển, lăn chuột để phóng to, giữ chuột phải để xoay', '', 7000), 900);
  window.VT = { sim, cam, view, now, ui, world, renderer, fps, watch: startTour, tour: () => tour, setSpeed: (s) => { speed = s; } }; window.READY = 1;
}

// Ảnh thẻ cho cửa hàng và sổ tay, chụp bằng chính mô hình trong game
async function shoot(renderer, props, T) {
  const W = 220, H = 156, out = {}, s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 100), c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x = c2.getContext('2d'); s.add(new THREE.HemisphereLight('#eef4ff', '#a08c64', 1.9)); const d = new THREE.DirectionalLight('#fff0d8', 3); d.position.set(4, 7, 6); s.add(d);
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0, 0); const snap = (k) => { renderer.render(s, cam); x.clearRect(0, 0, W, H); x.drawImage(renderer.domElement, 0, 0); out[k] = c2.toDataURL('image/webp', 0.88); };
  const aim = (box, yaw = 0.95, pitch = 0.2, pad = 1) => { const c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), half = Math.max(z.y / 2, (Math.abs(Math.cos(yaw)) * z.x + Math.abs(Math.sin(yaw)) * z.z) / 2 / (W / H)) * 1.1 * pad, r = half / Math.tan(cam.fov * Math.PI / 360) + Math.max(z.x, z.z) * 0.32; cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * r, c.y + Math.sin(pitch) * r, c.z + Math.cos(yaw) * Math.cos(pitch) * r); cam.lookAt(c); };
  uTime.value = 1; for (const k of Object.keys(SPECIES)) { const h = new Herd(k, 1); h.set(0, 0, 0, 0, 0, 1, 0.5, 0.1); h.commit(1); s.add(h.mesh); h.mesh.geometry.computeBoundingBox(); aim(h.mesh.geometry.boundingBox); snap(k); s.remove(h.mesh); h.mesh.dispose(); }
  const { Stage } = await import('./props.js'), st = new Stage(s, props), show = (k, L, yaw = 0.6, pitch = 0.3, pad) => { const g = new THREE.Group(); for (const [n, q, X = 0, Z = 0, R = 0] of L) { const o = st.group(n); o.scale.setScalar(q); o.position.set(X, 0, Z); o.rotation.y = R; g.add(o); } s.add(g); aim(new THREE.Box3().setFromObject(g), yaw, pitch, pad); snap(k); s.remove(g); };
  for (const k of Object.keys(ITEMS)) show('i-' + k, [itemKind(k)]);
  const pad = (map, w = 4, u = 1) => { const m = map.clone(); m.repeat.set(u, u); m.needsUpdate = true; const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, w), new THREE.MeshStandardMaterial({ map: m, roughness: 0.9 }))); return g; };
  for (const k of Object.keys(PATHS)) { const g = pad(T[k]); s.add(g); aim(new THREE.Box3().setFromObject(g), 0.6, 0.7); snap('p-' + k); s.remove(g); }
  const B = { 'thao-nguyen': ['cat', [['rao_go', 1, -1, 2], ['rao_go', 1, 1, 2], ['keo', 0.4, -0.9, -0.8], ['da1', 0.4, 1, 0], ['duongxi2', 0.7, 0.2, 0.6]]], rung: ['co', [['rao_tre', 1, -1, 2], ['rao_tre', 1, 1, 2], ['co2', 0.7, -0.8, -0.6], ['duongxi2', 1, 0.9, 0.4]]], bang: ['tuyet', [['rao_bang', 1, -1, 2], ['rao_bang', 1, 1, 2], ['thongtuyet', 0.36, -0.9, -0.7], ['bang_tru', 0.8, 0.9, -0.2]]], dam: ['bun', [['rao_dam', 1, -1, 2], ['rao_dam', 1, 1, 2], ['say', 1, -0.8, -0.4], ['sen', 1, 0.7, 0.4], ['co2', 0.6, 0.9, -1]]] };
  for (const [k, [t, L]] of Object.entries(B)) { const g = pad(T[t]); g.position.y = -0.15; s.add(g); show('b-' + k, L, 0.45, 0.45, 1.05); s.remove(g); }
  return out;
}

start().catch((e) => { console.error(e); $('l-msg').textContent = 'Không mở được game. Trình duyệt cần bật WebGL 2, hãy thử tải lại trang.'; });
