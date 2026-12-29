// Ghép nhiều khối hình đơn giản thành một lưới có màu đỉnh, để mỗi bộ phận chỉ tốn một lượt vẽ.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();

export class Khoi {
  constructor() { this.list = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const sc = Array.isArray(s) ? V(...s) : V(s, s, s);
    g.applyMatrix4(M.compose(V(...p), Q.setFromEuler(E.set(...r)), sc));
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    C.set(color);
    for (let i = 0; i < n; i++) C.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.list.push(g);
    return this;
  }
  ball(c, r, p, s, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * .7)), c, p, [0, 0, 0], s); }
  tube(c, r1, r2, h, p, r, s, seg = 14) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, p, r, s); }
  box(c, w, h, d, p, r) { return this.add(new THREE.BoxGeometry(w, h, d), c, p, r); }
  ring(c, r, t, p, r2, seg = 20) { return this.add(new THREE.TorusGeometry(r, t, 6, seg), c, p, r2); }
  lathe(c, pts, p, r, s, seg = 18) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), c, p, r, s); }
  // Ống cong đi qua các điểm
  path(c, pts, r, seg = 12) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), seg, r, 7), c); }
  done() { const g = mergeGeometries(this.list); this.list = []; return g; }
}
