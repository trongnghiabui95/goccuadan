// Cảnh quán: khu vườn gỗ ban đêm với đèn dây, cây, quầy nước và các bàn cờ.
import * as THREE from 'three';

export const SQUARE = 0.16; // cạnh một ô cờ (mét)
export const TABLE_H = 0.78; // chiều cao mặt bàn
export const TABLES = [
  { x: -3.6, z: -3.2 },
  { x: 3.6, z: -3.2 },
  { x: -3.6, z: 2.4 },
  { x: 3.6, z: 2.4 },
];
export const SEAT_OFFSET = 1.15; // khoảng cách ghế tới tâm bàn
export const BOUNDS = 10.5;

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts });

export function seatPos(tableId, seat) {
  const t = TABLES[tableId];
  // Quân trắng ngồi phía +z (nhìn về -z), quân đen ngồi phía -z.
  // Nhân vật nhìn theo hướng (-sin ry, -cos ry).
  return seat === 'w'
    ? { x: t.x, z: t.z + SEAT_OFFSET, ry: 0 }
    : { x: t.x, z: t.z - SEAT_OFFSET, ry: Math.PI };
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0x2a3a4a, 18, 40);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 100);

  // Ánh sáng: trời chạng vạng + trăng + đèn ấm.
  scene.add(new THREE.HemisphereLight(0x9fb8d8, 0x3a2a1a, 0.9));
  const moon = new THREE.DirectionalLight(0xcfe0ff, 1.1);
  moon.position.set(-6, 12, 6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 });
  scene.add(moon);

  const clickables = []; // ghế để bấm ngồi
  const colliders = []; // vật cản hình tròn {x,z,r}

  buildGround(scene);
  buildFence(scene);
  buildStringLights(scene);
  buildCounter(scene, colliders);
  buildPlants(scene, colliders);

  const tableGroups = TABLES.map((t, i) => {
    const g = buildTable(scene, i, t, clickables);
    colliders.push({ x: t.x, z: t.z, r: 0.95 });
    return g;
  });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return { renderer, scene, camera, clickables, colliders, tableGroups };
}

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1d2b4a');
  grad.addColorStop(0.55, '#4a4f7a');
  grad.addColorStop(0.8, '#c9826b');
  grad.addColorStop(1, '#2a3a4a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGround(scene) {
  // Cỏ xung quanh
  const grass = new THREE.Mesh(new THREE.CircleGeometry(40, 48), mat(0x3d5a3a));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  scene.add(grass);

  // Sàn gỗ ghép ván
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const l = 52 + Math.random() * 10;
    g.fillStyle = `hsl(28, 38%, ${l}%)`;
    g.fillRect(0, i * 32, 256, 32);
    g.fillStyle = 'rgba(60,35,20,.35)';
    g.fillRect(0, i * 32 + 30, 256, 2);
    g.fillRect(((i * 97) % 200) + 20, i * 32, 2, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(23, 0.2, 23), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  deck.position.y = -0.1;
  deck.receiveShadow = true;
  scene.add(deck);
}

function buildFence(scene) {
  const wood = mat(0x6b4a2f);
  const postGeo = new THREE.BoxGeometry(0.15, 1, 0.15);
  const railGeo = new THREE.BoxGeometry(1, 0.08, 0.06);
  const side = 11.4;
  for (let i = -side; i <= side; i += 1.9) {
    for (const [x, z, rot] of [[i, -side, 0], [i, side, 0], [-side, i, Math.PI / 2], [side, i, Math.PI / 2]]) {
      if (z === side && Math.abs(x) < 1.5) continue; // lối vào
      const p = new THREE.Mesh(postGeo, wood);
      p.position.set(x, 0.5, z);
      p.castShadow = true;
      scene.add(p);
      const r = new THREE.Mesh(railGeo, wood);
      r.scale.x = 1.9;
      r.rotation.y = rot;
      r.position.set(rot ? x : x + 0.95, 0.85, rot ? z + 0.95 : z);
      if (Math.abs(r.position.x) <= side && Math.abs(r.position.z) <= side && !(z === side && Math.abs(r.position.x) < 1.6)) scene.add(r);
    }
  }
}

function buildStringLights(scene) {
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8);
  const pole = mat(0x4a3424);
  const corners = [[-10, -10], [10, -10], [10, 10], [-10, 10]];
  for (const [x, z] of corners) {
    const m = new THREE.Mesh(poleGeo, pole);
    m.position.set(x, 1.7, z);
    m.castShadow = true;
    scene.add(m);
  }
  const bulbGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const colors = [0xffd27a, 0xffb36b, 0xfff1b8, 0xff9e7a];
  const wireMat = new THREE.LineBasicMaterial({ color: 0x222222 });
  const spans = [[-10, -10, 10, 10], [10, -10, -10, 10], [-10, -10, -10, 10], [10, -10, 10, 10], [-10, 10, 10, 10], [-10, -10, 10, -10]];
  for (const [x1, z1, x2, z2] of spans) {
    const pts = [];
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = 3.35 - Math.sin(t * Math.PI) * 0.9;
      pts.push(new THREE.Vector3(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t));
      if (i > 0 && i < n) {
        const b = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: colors[i % 4], emissive: colors[i % 4], emissiveIntensity: 2 }));
        b.position.copy(pts[i]).y -= 0.08;
        scene.add(b);
      }
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }
  // Vài đèn điểm ấm để sàn có quầng sáng
  for (const [x, z] of [[-5, -5], [5, -5], [-5, 4], [5, 4], [0, 0]]) {
    const l = new THREE.PointLight(0xffc98a, 6, 9, 1.6);
    l.position.set(x, 2.8, z);
    scene.add(l);
  }
}

function buildCounter(scene, colliders) {
  // Quầy pha trà ở phía sau
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(5, 1.05, 0.8), mat(0x7a5235));
  body.position.y = 0.525;
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 1), mat(0xd9c6a5));
  top.position.y = 1.09;
  g.add(body, top);
  const cupGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.12, 12);
  for (let i = 0; i < 6; i++) {
    const cup = new THREE.Mesh(cupGeo, mat([0xffffff, 0x9fd3c7, 0xf6c28b][i % 3]));
    cup.position.set(-2 + i * 0.7, 1.19, 0.1);
    g.add(cup);
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat(0x8c3b2a, { roughness: 0.4 }));
  pot.position.set(1.9, 1.27, -0.1);
  g.add(pot);
  // Bảng hiệu
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.8), new THREE.MeshBasicMaterial({ map: signTexture() }));
  sign.position.set(0, 2.4, -0.3);
  const signPosts = [-1.4, 1.4].map((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), mat(0x4a3424));
    p.position.set(x, 1.8, -0.35);
    return p;
  });
  g.add(sign, ...signPosts);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(0, 0, -9);
  scene.add(g);
  for (let x = -2.2; x <= 2.2; x += 0.55) colliders.push({ x, z: -9, r: 0.6 });
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 136;
  const g = c.getContext('2d');
  g.fillStyle = '#2f6b4f';
  g.fillRect(0, 0, 512, 136);
  g.strokeStyle = '#f3e3b5';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 120);
  g.fillStyle = '#f3e3b5';
  g.font = 'bold 64px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('♞ Góc Cờ ♞', 256, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildPlants(scene, colliders) {
  const trunk = mat(0x5a3d26);
  const leafColors = [0x5f8f4e, 0x4f7d45, 0x7aa35a];
  const trees = [[-8.5, -7], [8.5, -7], [-8.8, 6.5], [8.8, 6.5], [-8.5, -0.5], [8.5, -0.5], [-14, -12], [13, -13], [-15, 5], [15, 8], [0, -15], [-7, -15], [7, -15]];
  trees.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 8), trunk);
    tr.position.y = 0.8;
    g.add(tr);
    for (let k = 0; k < 3; k++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75 - k * 0.12, 1), mat(leafColors[(i + k) % 3], { flatShading: true }));
      leaf.position.set((k - 1) * 0.35, 1.8 + k * 0.45, (k % 2) * 0.2);
      g.add(leaf);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const s = 0.9 + ((i * 37) % 10) / 20;
    g.scale.setScalar(Math.abs(x) > 11 || Math.abs(z) > 11 ? s * 1.8 : s);
    g.position.set(x, 0, z);
    scene.add(g);
    if (Math.abs(x) < 11 && Math.abs(z) < 11) colliders.push({ x, z, r: 0.6 });
  });
  // Chậu cây nhỏ
  const potGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.45, 12);
  for (const [x, z] of [[-1.6, -9.2], [1.6, 10.6], [-1.6, 10.6], [-10.3, 10.3], [10.3, 10.3], [-10.3, -10.3], [10.3, -10.3]]) {
    const pot = new THREE.Mesh(potGeo, mat(0xb5653d));
    pot.position.set(x, 0.225, z);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), mat(0x6a9a52, { flatShading: true }));
    bush.position.set(x, 0.7, z);
    pot.castShadow = bush.castShadow = true;
    scene.add(pot, bush);
  }
}

function buildChair(seatColor) {
  const g = new THREE.Group();
  const wood = mat(0x7b5636);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.45), mat(seatColor));
  seat.position.y = 0.46;
  g.add(seat);
  for (const [x, z] of [[-0.21, -0.18], [0.21, -0.18], [-0.21, 0.18], [0.21, 0.18]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), wood);
    leg.position.set(x, 0.23, z);
    g.add(leg);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.05), wood);
  back.position.set(0, 0.72, 0.2);
  g.add(back);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function buildTable(scene, id, t, clickables) {
  const g = new THREE.Group();
  g.position.set(t.x, 0, t.z);
  const wood = mat(0x8a5a36, { roughness: 0.6 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.7), wood);
  top.position.y = TABLE_H - 0.04;
  g.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, TABLE_H, 12), wood);
  leg.position.y = TABLE_H / 2;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.05, 20), wood);
  foot.position.y = 0.025;
  g.add(leg, foot);

  // Bàn cờ
  const boardSize = SQUARE * 8;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(boardSize + 0.1, 0.04, boardSize + 0.1), mat(0x4a2e1c, { roughness: 0.5 }));
  frame.position.y = TABLE_H + 0.02;
  g.add(frame);
  const light = mat(0xf1e4c3, { roughness: 0.5 });
  const dark = mat(0x5e8b6e, { roughness: 0.5 });
  const sqGeo = new THREE.BoxGeometry(SQUARE, 0.012, SQUARE);
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const sq = new THREE.Mesh(sqGeo, (f + r) % 2 === 0 ? dark : light);
      sq.position.set((f - 3.5) * SQUARE, TABLE_H + 0.046, (3.5 - r) * SQUARE);
      sq.receiveShadow = true;
      g.add(sq);
    }
  }
  // Mặt phẳng vô hình để chọn ô
  const pick = new THREE.Mesh(new THREE.PlaneGeometry(boardSize, boardSize), new THREE.MeshBasicMaterial({ visible: false }));
  pick.rotation.x = -Math.PI / 2;
  pick.position.y = TABLE_H + 0.053;
  pick.userData = { board: id };
  g.add(pick);

  g.traverse((o) => { if (o.isMesh && o !== pick) { o.castShadow = true; o.receiveShadow = true; } });

  // Ghế: trắng (+z) và đen (-z)
  for (const seat of ['w', 'b']) {
    const ch = buildChair(seat === 'w' ? 0xe8dcc0 : 0x3b4a44);
    ch.position.set(0, 0, seat === 'w' ? SEAT_OFFSET + 0.05 : -SEAT_OFFSET - 0.05);
    ch.rotation.y = seat === 'w' ? 0 : Math.PI;
    ch.traverse((o) => { if (o.isMesh) { o.userData = { table: id, seat }; clickables.push(o); } });
    g.add(ch);
  }

  // Bảng tên bàn
  const label = makeLabel(`Bàn ${id + 1}`, '#2f6b4f');
  label.position.set(0, 2.0, 0);
  g.add(label);

  const piecesGroup = new THREE.Group();
  piecesGroup.position.y = TABLE_H + 0.052;
  g.add(piecesGroup);
  const marks = new THREE.Group();
  marks.position.y = TABLE_H + 0.054;
  g.add(marks);

  scene.add(g);
  return { group: g, pick, label, pieces: piecesGroup, marks };
}

// Chữ nổi luôn quay về phía camera
export function makeLabel(text, bg = '#2d2a26', fg = '#fff') {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = 'bold 40px system-ui, sans-serif';
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 40;
  c.width = w; c.height = 64;
  g.font = font;
  g.fillStyle = bg;
  g.globalAlpha = 0.85;
  g.beginPath();
  g.roundRect(0, 0, w, 64, 32);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.renderOrder = 10;
  s.scale.set((w / 64) * 0.28, 0.28, 1);
  return s;
}

export function setLabelText(sprite, text, bg) {
  const fresh = makeLabel(text, bg);
  sprite.material.map.dispose();
  sprite.material.dispose();
  sprite.material = fresh.material;
  sprite.scale.copy(fresh.scale);
}

// Nhân vật chibi đơn giản: thân tròn, đầu to, tóc, mắt.
export function makeAvatar(color, name) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const shirt = mat(color);
  const skin = mat(0xf2c9a0);
  const hair = mat(0x2b1d14);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.25, 6, 12), shirt);
  torso.position.y = 0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), skin);
  head.position.y = 1.08;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 1.9), hair);
  cap.position.set(0, 1.12, 0.03);
  cap.rotation.x = 0.25;
  const eyeGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const eyeMat = mat(0x111111);
  const e1 = new THREE.Mesh(eyeGeo, eyeMat);
  const e2 = e1.clone();
  e1.position.set(-0.09, 1.07, -0.25);
  e2.position.set(0.09, 1.07, -0.25);
  const blushGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const blushMat = mat(0xf08f8f);
  const b1 = new THREE.Mesh(blushGeo, blushMat);
  const b2 = b1.clone();
  b1.position.set(-0.16, 1.0, -0.22);
  b2.position.set(0.16, 1.0, -0.22);
  const legGeo = new THREE.CapsuleGeometry(0.07, 0.18, 4, 8);
  const pants = mat(0x3a3a4a);
  const l1 = new THREE.Mesh(legGeo, pants);
  const l2 = l1.clone();
  l1.position.set(-0.1, 0.16, 0);
  l2.position.set(0.1, 0.16, 0);
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.2, 4, 8);
  const a1 = new THREE.Mesh(armGeo, shirt);
  const a2 = a1.clone();
  a1.position.set(-0.27, 0.58, 0);
  a2.position.set(0.27, 0.58, 0);
  body.add(torso, head, cap, e1, e2, b1, b2, l1, l2, a1, a2);
  body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const label = makeLabel(name);
  label.position.y = 1.6;
  g.add(label);
  g.userData = { body, legs: [l1, l2], arms: [a1, a2], label, walk: 0 };
  return g;
}

// Cập nhật dáng: đi (vung tay chân), đứng, ngồi.
export function animateAvatar(av, dt, moving, sitting) {
  const u = av.userData;
  if (sitting) {
    u.body.position.y = 0.2;
    u.legs.forEach((l) => { l.rotation.x = Math.PI / 2; l.position.z = -0.12; l.position.y = 0.24; });
    u.arms.forEach((a) => { a.rotation.x = 1.1; });
    u.label.position.y = 1.8;
    return;
  }
  u.label.position.y = 1.6;
  u.body.position.y = 0;
  u.legs.forEach((l) => { l.position.z = 0; l.position.y = 0.16; });
  if (moving) u.walk += dt * 10;
  else u.walk *= 0.8;
  const s = Math.sin(u.walk) * (moving ? 0.6 : 0);
  u.legs[0].rotation.x = s;
  u.legs[1].rotation.x = -s;
  u.arms[0].rotation.x = -s;
  u.arms[1].rotation.x = s;
  u.body.position.y = moving ? Math.abs(Math.sin(u.walk)) * 0.04 : 0;
}
