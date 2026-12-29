// Khung cảnh: bàn cờ đá nổi trên hồ sen, máy quay, ánh sáng ngày và đêm.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Khoi } from './khoi.js';

export const xOf = i => i % 9 - 4, zOf = i => { const r = Math.floor(i / 9); return r - 4.5 + (r > 4 ? .35 : -.35); };
const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(2026);
const smooth = t => t * t * (3 - 2 * t);
const TIME = {
  ngay: { sky: ['#6fbfe6', '#e9f6f3'], fog: '#d6ecec', hemi: ['#f4fbff', '#c9b48c', 1.75], sun: ['#fff0d2', 2.5], water: ['#2f9c9c', '#8fd6cc'], glow: 0 },
  dem: { sky: ['#101d42', '#4a5b8c'], fog: '#33456f', hemi: ['#aebfff', '#6a5a55', 1.5], sun: ['#dfe6ff', 1.5], water: ['#12375a', '#3b6f95'], glow: 1 },
};

function slabTexture(half) {
  // Mỗi nửa bàn là 9 x 5 giao điểm, phủ thêm lề nửa ô
  const S = 128, W = 9 * S, H = 5 * S + 10, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = W; c.height = H;
  x.fillStyle = '#efdfbd'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${rand() < .5 ? '255,250,232' : '176,140,88'},${rand() * .09})`; x.beginPath(); x.ellipse(rand() * W, rand() * H, 6 + rand() * 60, 3 + rand() * 18, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#a8794a'; x.lineWidth = 5; x.strokeRect(20, 20, W - 40, H - 40);
  const px = v => (v + .5) * S, py = v => (v + .5) * S + 5;
  x.strokeStyle = '#7a4d2b'; x.lineWidth = 6; x.lineCap = 'round';
  const line = (a, b, d, e) => { x.beginPath(); x.moveTo(px(a), py(b)); x.lineTo(px(d), py(e)); x.stroke(); };
  for (let r = 0; r < 5; r++) line(0, r, 8, r);
  for (let k = 0; k < 9; k++) line(k, 0, k, 4);
  const t = half ? 2 : 0;
  line(3, t, 5, t + 2); line(5, t, 3, t + 2);
  // Hoa sen ở mỗi giao điểm; chỗ quân Tốt và Pháo đứng thì đậm hơn
  for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) {
    const row = half ? 4 - r : r, key = (row === 3 && k % 2 === 0) || (row === 2 && (k === 1 || k === 7));
    x.save(); x.translate(px(k), py(r));
    x.fillStyle = '#f7ecd2'; x.beginPath(); x.arc(0, 0, key ? 25 : 17, 0, 7); x.fill();
    x.strokeStyle = '#a8794a'; x.lineWidth = 2.5; x.stroke();
    x.fillStyle = key ? '#d98a7a' : '#cda97a';
    for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -(key ? 14 : 9), key ? 4.500 : 3, key ? 8 : 6, 0, 0, 7); x.fill(); }
    x.restore();
  }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8;
  return m;
}

export class Canh {
  constructor(canvas, small) {
    this.small = small;
    const r = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(devicePixelRatio || 1, 2); r.setPixelRatio(this.dpr);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping;
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#fff', 24, 75);
    this.cam = new THREE.PerspectiveCamera(32, 1, .5, 160);
    const o = this.orbit = new OrbitControls(this.cam, canvas);
    Object.assign(o, { enableDamping: true, dampingFactor: .09, enablePan: false, minPolarAngle: .02, maxPolarAngle: 1.2, rotateSpeed: .6 });
    this.hemi = new THREE.HemisphereLight(); s.add(this.hemi);
    const d = this.sun = new THREE.DirectionalLight(); d.position.set(-7, 14, 5); d.castShadow = true;
    Object.assign(d.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 30 }); d.shadow.mapSize.setScalar(small ? 1024 : 2048);
    d.shadow.bias = -.0006; d.shadow.normalBias = .03; d.shadow.radius = 3; s.add(d);
    this.world(); this.fx = []; this.view = 'xien'; this.side = 1; this.top = 0; this.lamp = [];
    this.setTime('ngay');
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  world() {
    const s = this.scene, vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide });
    const put = (k, cast = false) => { const m = new THREE.Mesh(k.done(), vc); m.castShadow = cast; m.receiveShadow = true; s.add(m); return m; };
    // Hai nửa bàn cờ
    const stone = new Khoi();
    for (const h of [0, 1]) {
      const z = h ? 2.85 : -2.85, top = new THREE.Mesh(new THREE.PlaneGeometry(9, 5 + 10 / 128), new THREE.MeshStandardMaterial({ map: slabTexture(h), roughness: .9 }));
      top.rotation.x = -Math.PI / 2; top.position.set(0, .002, z * 1); top.receiveShadow = true; s.add(top);
      stone.box('#c9ab7c', 9.24, .34, 5.32, [0, -.175, z]).box('#a98a60', 9.5, .2, 5.55, [0, -.33, z]);
      for (const x of [-4.62, 4.62]) for (const q of [-1, 1]) stone.tube('#b8986b', .1, .13, .3, [x, .03, z + q * 2.62], [0, 0, 0], 1, 10).ball('#f08fa5', .12, [x, .25, z + q * 2.62], [1, 1.25, 1], 10);
    }
    // Đá kê qua sông theo từng cột
    for (let c = 0; c < 9; c++) stone.tube('#d8c39a', .2, .24, .3, [c - 4, -.17, 0], [0, 0, 0], 1, 12);
    put(stone);

    // Mặt hồ: sóng nhẹ bằng shader, không chói
    this.water = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, f: { value: new THREE.Color() }, r: { value: new THREE.Vector2(24, 75) } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform float t;uniform vec3 a,b,f;uniform vec2 r;varying vec3 w;
        float n(vec2 p){return sin(p.x*1.3+t*.5+sin(p.y*.9+t*.3)*1.4)*sin(p.y*1.7-t*.4+sin(p.x*.7)*1.2);}
        void main(){float d=length(w-cameraPosition);vec3 v=normalize(cameraPosition-w);
          float k=n(w.xz*.7)*.5+n(w.xz*1.9+4.)*.3;float e=pow(1.-max(v.y,0.),2.);
          vec3 c=mix(a,b,clamp(.28+k*.16+e*.8,0.,1.));c+=smoothstep(.62,.75,k)*.09;
          gl_FragColor=vec4(mix(c,f,smoothstep(r.x,r.y,d)),1.);
          #include <colorspace_fragment>
        }`,
    });
    const w = new THREE.Mesh(new THREE.CircleGeometry(110, 48), this.water); w.rotation.x = -Math.PI / 2; w.position.y = -.38; s.add(w);

    // Bầu trời
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, n: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 a,b;uniform float n;varying vec3 p;
        void main(){vec3 d=normalize(p);vec3 c=mix(b,a,smoothstep(0.,.55,d.y));vec2 q=d.xz/(d.y+.25)*42.;vec2 i=floor(q);
          float h=fract(sin(dot(i,vec2(12.9,78.2)))*43758.5);c+=n*step(.985,h)*smoothstep(.2,.02,length(fract(q)-.5))*step(.05,d.y);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(120, 24, 12), this.sky));

    // Núi đá vôi phía xa, chỉ ở hai đầu và hai bên, không che bàn cờ
    const hill = new Khoi();
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + rand() * .2, d = 38 + rand() * 20, h = 6 + rand() * 11, g = new THREE.CylinderGeometry(.35, 1, 1, 9, 6), p = g.attributes.position;
      for (let v = 0; v < p.count; v++) { const y = p.getY(v) + .5, k = (1 - y ** 3 * .55) * (.82 + .3 * Math.sin(v * 7.3 + i)); p.setX(v, p.getX(v) * k * 1.1); p.setZ(v, p.getZ(v) * k * 1.1); }
      g.computeVertexNormals();
      hill.add(g, ['#7fae92', '#8bb7a2', '#94b9ac'][i % 3], [Math.cos(a) * d, h / 2 - 1, Math.sin(a) * d], [0, rand() * 6, 0], [3 + rand() * 4, h, 3 + rand() * 4]);
    }
    put(hill);

    // Đảo nhỏ có thuỷ đình và khóm tre hai bên
    const isle = new Khoi();
    const land = (x, z, r) => isle.tube('#8fbf6a', r, r * 1.12, .5, [x, -.28, z], [0, 0, 0], 1, 20).tube('#c8b083', r * 1.1, r * 1.25, .3, [x, -.36, z], [0, 0, 0], 1, 20);
    const roof = (x, y, z, w2, h) => {
      const g = new THREE.ConeGeometry(w2, h, 4, 5), p = g.attributes.position;
      for (let v = 0; v < p.count; v++) { const e = Math.hypot(p.getX(v), p.getZ(v)) / w2, y0 = p.getY(v); p.setY(v, y0 - Math.sin(e * Math.PI) * h * .22 + e ** 6 * h * .16); }
      g.computeVertexNormals(); isle.add(g, '#b5543a', [x, y, z], [0, Math.PI / 4, 0]);
    };
    const dinh = (x, z) => {
      land(x, z, 2.1); isle.box('#dcc79d', 2.3, .2, 2.3, [x, .08, z]);
      for (const a of [-.85, .85]) for (const b of [-.85, .85]) isle.tube('#a63a2a', .07, .08, 1.5, [x + a, .9, z + b], [0, 0, 0], 1, 10);
      roof(x, 2.0, z, 1.95, .9); isle.box('#a63a2a', .95, .35, .95, [x, 2.45, z]); roof(x, 2.95, z, 1.15, .75); isle.ball('#ffcf5a', .1, [x, 3.35, z], [1, 1.5, 1], 8);
    };
    const tre = (x, z, n) => { for (let i = 0; i < n; i++) {
      const a = rand() * 6.3, d = rand() * .7, h = 2.2 + rand() * 1.6, lx = (rand() - .5) * 1.2, lz = (rand() - .5) * 1.2, q = [x + Math.cos(a) * d, 0, z + Math.sin(a) * d];
      isle.path('#7fae4c', [q, [q[0] + lx * .3, h * .6, q[2] + lz * .3], [q[0] + lx, h, q[2] + lz]], .04, 6);
      for (let j = 0; j < 4; j++) isle.ball(['#8cc45c', '#79b552', '#a0d06c'][j % 3], .34, [q[0] + lx * (.5 + j * .17), h * (.7 + j * .11), q[2] + lz * (.5 + j * .17)], [1, .5, 1], 7);
    } };
    dinh(-9.6, -5); dinh(9.8, 4.6);
    land(9.4, -6.4, 1.7); tre(9.4, -6.4, 7); land(-9.6, 5.8, 1.6); tre(-9.6, 5.8, 7);
    put(isle);

    // Lá sen, hoa sen, đèn hoa đăng: vẽ hàng loạt
    const spots = [];
    while (spots.length < 150) {
      const x = (rand() - .5) * 34, z = (rand() - .5) * 34;
      if (Math.abs(x) < 5.4 && Math.abs(z) < 6.5) continue;
      if ([[-9.6, -5], [9.8, 4.6], [9.4, -6.4], [-9.6, 5.8]].some(q => Math.hypot(x - q[0], z - q[1]) < 2.7)) continue;
      spots.push([x, z]);
    }
    const many = (geo, list, m, f) => { const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(); list.forEach((q, i) => { f(o, q, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.receiveShadow = true; s.add(im); return im; };
    const pad = new Khoi().add(new THREE.CircleGeometry(.5, 18, .25, 5.8), '#6fb267', [0, 0, 0], [-Math.PI / 2, 0, 0]).add(new THREE.RingGeometry(.44, .5, 18, 1, .25, 5.8), '#9ccf7e', [0, .004, 0], [-Math.PI / 2, 0, 0]).done();
    many(pad, spots, vc, (o, q) => { o.position.set(q[0], -.36 + rand() * .01, q[1]); o.rotation.y = rand() * 6; o.scale.setScalar(.6 + rand() * .9); });
    const flower = new Khoi();
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) { const a = (i + ring * .5) / 7 * Math.PI * 2; flower.ball(ring ? '#ffd3dc' : '#f58fa8', .13, [Math.cos(a) * (.15 - ring * .06), .1 + ring * .06, Math.sin(a) * (.15 - ring * .06)], [.6, 1.25, .6], 7); }
    flower.ball('#ffd45e', .07, [0, .16, 0], 1, 8);
    many(flower.done(), spots.filter((_, i) => i % 4 === 0), vc, (o, q) => { o.position.set(q[0] + .3, -.34, q[1]); o.scale.setScalar(.8 + rand() * .6); });
    const den = new Khoi();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; den.ball('#ffb45e', .1, [Math.cos(a) * .12, .06, Math.sin(a) * .12], [.8, 1.1, .8], 7); }
    den.ball('#fff3b8', .08, [0, .14, 0], [.7, 1.5, .7], 8);
    this.lanterns = many(den.done(), spots.filter((_, i) => i % 3 === 1), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), (o, q) => { o.position.set(q[0] - .5, -.36, q[1] + .3); o.scale.setScalar(1.1); });
  }

  setTime(k) {
    const T = TIME[k]; this.time = k;
    this.scene.fog.color.set(T.fog);
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2];
    this.sun.color.set(T.sun[0]); this.sun.intensity = T.sun[1];
    this.sky.uniforms.a.value.set(T.sky[0]); this.sky.uniforms.b.value.set(T.fog); this.sky.uniforms.n.value = T.glow;
    this.water.uniforms.a.value.set(T.water[0]); this.water.uniforms.b.value.set(T.water[1]); this.water.uniforms.f.value.set(T.fog);
    this.lanterns.visible = !!T.glow;
  }

  // Đặt máy quay sao cho cả bàn cờ vừa khít phần màn hình trống giữa hai thanh trên dưới
  fit(view = this.view, side = this.side) {
    const { w, h } = this, pad = this.pad || { t: 60, b: 60 }, cam = this.cam.clone();
    const tall = h > w, phi = view === 'tren' ? .02 : tall ? .62 : .82, dir = new THREE.Vector3().setFromSphericalCoords(1, phi, side > 0 ? 0 : Math.PI);
    const pts = [];
    for (const x of [-4.6, 4.6]) for (const z of [-5.5, 5.5]) for (const y of [0, view === 'tren' ? 0 : 1.15]) pts.push(new THREE.Vector3(x, y, z));
    const box = { l: 6, r: w - 6, t: pad.t, b: h - pad.b }, at = new THREE.Vector3(0, .1, 0);
    let lo = 6, hi = 70;
    const span = d => {
      cam.position.copy(at).addScaledVector(dir, d); cam.lookAt(at); cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const q = p.clone().project(cam), x = (q.x + 1) * w / 2, y = (1 - q.y) * h / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { w: x1 - x0, h: y1 - y0, y: (y0 + y1) / 2 };
    };
    for (let i = 0; i < 26; i++) { const d = (lo + hi) / 2, q = span(d); if (q.w > box.r - box.l || q.h > box.b - box.t) lo = d; else hi = d; }
    const q = span(hi), dy = (q.y - (box.t + box.b) / 2);
    // Lệch tâm bằng setViewOffset để không làm méo phối cảnh
    this.shift = dy;
    return { pos: at.clone().addScaledVector(dir, hi), at };
  }
  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.gl.setSize(this.w, this.h, false); this.cam.aspect = this.w / this.h; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix();
    this.look(this.view, this.side, 0);
  }
  look(view, side, time = .9) {
    this.view = view; this.side = side; this.cam.clearViewOffset();
    const g = this.fit(view, side);
    this.applyShift();
    // Màn hình dọc phải lùi máy ra xa, sương lùi theo để bàn cờ không bị nhạt
    const far = g.pos.distanceTo(g.at), f = this.scene.fog; f.near = far + 12; f.far = far + 62; this.water.uniforms.r.value.set(f.near, f.far);
    this.orbit.minDistance = g.pos.distanceTo(g.at) * .45; this.orbit.maxDistance = g.pos.distanceTo(g.at) * 1.35;
    return this.fly(g.pos, g.at, time);
  }
  applyShift() { this.cam.setViewOffset(this.w, this.h, 0, this.shift, this.w, this.h); }
  fly(pos, at, time) {
    const o = this.orbit, p0 = this.cam.position.clone(), a0 = o.target.clone();
    if (!time) { this.cam.position.copy(pos); o.target.copy(at); this.cam.lookAt(at); o.update(); return Promise.resolve(); }
    o.enabled = false; const id = this.flying = {};
    // Bay theo cung tròn quanh bàn để đổi phía không xuyên qua quân
    const S = v => new THREE.Spherical().setFromVector3(v), s0 = S(p0.clone().sub(a0)), s1 = S(pos.clone().sub(at));
    let dth = s1.theta - s0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
    if (s0.phi < .05) { s0.theta = s1.theta; dth = 0; }
    return this.tween(time, k => {
      if (this.flying !== id) return;
      k = smooth(k); o.target.lerpVectors(a0, at, k);
      this.cam.position.setFromSphericalCoords(s0.radius + (s1.radius - s0.radius) * k, Math.max(.015, s0.phi + (s1.phi - s0.phi) * k), s0.theta + dth * k).add(o.target);
      this.cam.lookAt(o.target);
    }).then(() => { if (this.flying === id) { this.flying = null; o.enabled = true; } });
  }
  tween(time, f) { return new Promise(done => { this.fx.push({ t: 0, time: Math.max(time, .001), f, done }); }); }
  update(dt) {
    for (const e of [...this.fx]) {
      e.t += dt; const k = Math.min(e.t / e.time, 1); e.f(k, dt);
      if (k === 1) { this.fx.splice(this.fx.indexOf(e), 1); e.done(); }
    }
    if (!this.flying) this.orbit.update();
    // Càng nhìn từ trên xuống thì chữ trên quân càng to
    const phi = this.orbit.getPolarAngle();
    this.top = smooth(THREE.MathUtils.clamp((.42 - phi) / .3, 0, 1));
    this.water.uniforms.t.value += dt;
  }
  render() { this.gl.render(this.scene, this.cam); }
  // Máy yếu thì giảm độ nét thay vì giật
  slow() { if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr - .25); this.gl.setPixelRatio(this.dpr); this.gl.setSize(this.w, this.h, false); return true; } return false; }
}
