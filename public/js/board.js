// Quân cờ 3D dựng bằng hình tiện (LatheGeometry) và lớp đánh dấu ô.
import * as THREE from 'three';
import { SQUARE } from './world.js';

const FILES = 'abcdefgh';
const S = SQUARE / 0.16; // tỉ lệ so với ô chuẩn 16 cm

function lathe(points) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x * S, y * S)), 24);
}

const base = [[0, 0], [0.055, 0], [0.058, 0.012], [0.05, 0.02], [0.04, 0.026]];
const GEOS = {
  p: [lathe([...base, [0.026, 0.04], [0.02, 0.07], [0.03, 0.075], [0.02, 0.08]]), new THREE.SphereGeometry(0.028 * S, 16, 12), 0.1],
  r: [lathe([...base, [0.034, 0.04], [0.032, 0.1], [0.042, 0.105], [0.042, 0.13], [0, 0.13]])],
  b: [lathe([...base, [0.026, 0.05], [0.02, 0.1], [0.034, 0.105], [0.02, 0.11]]), new THREE.SphereGeometry(0.03 * S, 16, 12).scale(1, 1.45, 1), 0.14],
  q: [lathe([...base, [0.03, 0.05], [0.022, 0.12], [0.04, 0.13], [0.03, 0.145], [0.04, 0.16], [0, 0.165]]), new THREE.SphereGeometry(0.016 * S, 12, 8), 0.175],
  k: [lathe([...base, [0.03, 0.05], [0.024, 0.13], [0.04, 0.14], [0.032, 0.165], [0, 0.17]]), new THREE.BoxGeometry(0.012 * S, 0.05 * S, 0.012 * S), 0.19, new THREE.BoxGeometry(0.036 * S, 0.012 * S, 0.012 * S)],
  n: [lathe([...base, [0.03, 0.045], [0, 0.05]]), new THREE.BoxGeometry(0.04 * S, 0.09 * S, 0.045 * S), 0.085, new THREE.BoxGeometry(0.032 * S, 0.035 * S, 0.075 * S)],
};

const MATS = {
  w: new THREE.MeshStandardMaterial({ color: 0xfaf3e3, roughness: 0.35 }),
  b: new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.35 }),
};

function makePiece(type, color) {
  const [body, topGeo, topY, extra] = GEOS[type];
  const g = new THREE.Group();
  const m = MATS[color];
  g.add(new THREE.Mesh(body, m));
  if (topGeo) {
    const t = new THREE.Mesh(topGeo, m);
    t.position.y = topY * S;
    g.add(t);
  }
  if (type === 'k') {
    const c = new THREE.Mesh(extra, m);
    c.position.y = 0.2 * S;
    g.add(c);
  }
  if (type === 'n') {
    // Đầu ngựa chìa về phía trước
    const head = new THREE.Mesh(extra, m);
    head.position.set(0, 0.12 * S, -0.02 * S);
    head.rotation.x = -0.5;
    g.add(head);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // Quân trắng quay về -z (phía đen), quân đen quay về +z
  if (color === 'b') g.rotation.y = Math.PI;
  return g;
}

export function squareToLocal(sq) {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return { x: (f - 3.5) * SQUARE, z: (3.5 - r) * SQUARE };
}

export function localToSquare(x, z) {
  const f = Math.floor(x / SQUARE + 4);
  const r = Math.floor(4 - z / SQUARE);
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return FILES[f] + (r + 1);
}

// Vẽ lại toàn bộ quân theo bàn cờ của chess.js
export function renderPieces(group, board) {
  group.clear();
  for (const row of board) {
    for (const cell of row) {
      if (!cell) continue;
      const p = makePiece(cell.type, cell.color);
      const { x, z } = squareToLocal(cell.square);
      p.position.set(x, 0, z);
      group.add(p);
    }
  }
}

const markGeo = new THREE.PlaneGeometry(SQUARE, SQUARE).rotateX(-Math.PI / 2);
const dotGeo = new THREE.CircleGeometry(SQUARE * 0.18, 20).rotateX(-Math.PI / 2);
const ringGeo = new THREE.RingGeometry(SQUARE * 0.36, SQUARE * 0.46, 24).rotateX(-Math.PI / 2);
const MARK = {
  last: new THREE.MeshBasicMaterial({ color: 0xf6d365, transparent: true, opacity: 0.55, depthWrite: false }),
  sel: new THREE.MeshBasicMaterial({ color: 0x7fd18b, transparent: true, opacity: 0.7, depthWrite: false }),
  check: new THREE.MeshBasicMaterial({ color: 0xe63946, transparent: true, opacity: 0.6, depthWrite: false }),
  dot: new THREE.MeshBasicMaterial({ color: 0x1d3b2a, transparent: true, opacity: 0.55, depthWrite: false }),
};

export function renderMarks(group, { lastMove, selected, targets = [], checkSquare, captures = [] }) {
  group.clear();
  const add = (geo, m, sq) => {
    const mesh = new THREE.Mesh(geo, m);
    const { x, z } = squareToLocal(sq);
    mesh.position.set(x, 0, z);
    group.add(mesh);
  };
  if (lastMove) { add(markGeo, MARK.last, lastMove.from); add(markGeo, MARK.last, lastMove.to); }
  if (checkSquare) add(markGeo, MARK.check, checkSquare);
  if (selected) add(markGeo, MARK.sel, selected);
  for (const t of targets) add(captures.includes(t) ? ringGeo : dotGeo, MARK.dot, t);
}
