// Căn phòng vũ trường: vật liệu PBR, sàn LED phản chiếu, đèn quét có khói, bàn DJ, quầy bar, ghế VIP.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROOM = { x: 9.5, z0: -9.6, z1: 13, h: 9.2 };
export const SCREEN = { w: 9.6, h: 5.4, y: 5.95, z: -9.3 };
export const STAGE = { w: 9, z0: -9.4, z1: -5.2, h: 0.85, spot: -6.2 };
export const NEON = ['#ff3fc8', '#8a4bff', '#27d8ff', '#ff7a3d'].map((c) => new THREE.Color(c));

const PI = Math.PI;
const glow = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const pbr = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}`;

function floorShader(mirror) {
  return {
    name: 'ClubFloor',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
      beat: { value: 0 }, lit: { value: 0.4 }, neon: { value: NEON }, pools: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
    },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;
      void main(){vUv=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float beat,lit;uniform vec3 neon[4];uniform vec3 pools[4];varying vec4 vUv;varying vec3 vW;
      ${NOISE}
      vec3 pick(float k){k=mod(k,4.);return k<1.?neon[0]:k<2.?neon[1]:k<3.?neon[2]:neon[1]*.6;}
      void main(){
        vec2 p=vW.xz;vec3 base=vec3(.010,.008,.016);vec3 V=normalize(cameraPosition-vW);
        float fres=.10+.75*pow(1.-max(V.y,0.),4.);
        float inside=step(abs(p.x),5.5)*step(abs(p.y-.2),4.5);
        vec2 q=vec2(p.x+.5,p.y+.3),id=floor(q),f=abs(fract(q)-.5);
        float edge=smoothstep(.485,.455,max(f.x,f.y)),rim=smoothstep(.36,.47,max(f.x,f.y))*edge;
        float w=sin(id.x*.7+beat*.8)+sin(id.y*.8-beat*.6);
        vec3 c=pick(floor(w*1.4+h1(id)*1.5+4.));
        float pulse=.35+.65*pow(.5+.5*sin(w*2.2+beat*1.5708),2.);
        vec3 tile=c*(rim*1.5+edge*.16)*pulse*lit;
        vec3 col=base+tile*inside;
        for(int i=0;i<4;i++){float d=length(p-pools[i].xy);col+=neon[i]*exp(-d*d*.55)*.16*lit;}
        ${mirror ? `float rough=inside>.5?.004:.008;vec3 r=vec3(0.);vec2 u=vUv.xy/vUv.w;
        for(int i=0;i<8;i++){float a=float(i)*2.4;float s=sqrt((float(i)+.5)/8.)*rough*(1.+3.*clamp(-vW.z*.06+.3,0.,1.));r+=min(texture2D(tDiffuse,u+vec2(cos(a),sin(a))*s).rgb,vec3(3.));}
        col+=r/8.*fres*mix(.8,1.1,edge);` : `col+=mix(neon[1],neon[0],.5)*fres*.05*lit;`}
        gl_FragColor=vec4(col,1.);
      }`,
  };
}

const beamMat = (color) => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(color) }, power: { value: 1 } },
  vertexShader: `varying float vY;varying vec3 vN,vV;void main(){vY=-position.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform vec3 color;uniform float power;varying float vY;varying vec3 vN,vV;
    void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),2.2);float f=exp(-vY*.24)*smoothstep(11.,7.,vY);gl_FragColor=vec4(color*e*f*power,1.);}`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

/** Vải ô, gỗ, gạch vẽ bằng canvas, dùng cho độ nhám và độ gồ ghề. */
function grain(draw, w = 256, h = 256, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
}

export function buildRoom(scene, renderer, high) {
  const R = { tick: null, floor: null, beams: [], leds: [], haze: 1 };
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const soft = (w, h, d, m, x, y, z, r = 0.06, parent) => { const o = mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, parent); o.castShadow = high; o.receiveShadow = high; return o; };
  // Gom nhiều khối giống vật liệu thành một lần vẽ
  const batch = (items, m) => { const g = items.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)); return mesh(mergeGeometries(g), m); };

  scene.background = new THREE.Color('#05030a');
  scene.fog = new THREE.FogExp2('#0a0514', 0.018);

  // ---- phản chiếu môi trường: một phòng nhỏ toàn ống neon ----
  {
    const s = new THREE.Scene(), shell = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: '#0b0714', side: THREE.BackSide })); s.add(shell);
    [['#ff3fc8', -9, 2, 0, 0.3, 5, 9], ['#27d8ff', 9, 2, 0, 0.3, 5, 9], ['#8a4bff', 0, 4.8, 0, 12, 0.2, 5], ['#ffe0c0', 0, 3, 9.5, 8, 3, 0.2], ['#a070ff', 0, 1, -9.5, 9, 5, 0.2]].forEach(([c, x, y, z, w, h, d], i) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow(c, i === 3 ? 2.2 : 4)); o.position.set(x, y, z); s.add(o);
    });
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0.03).texture; scene.environmentIntensity = 0.55; pm.dispose();
  }

  // ---- tường, trần ----
  const { x: X, z0, z1, h: H } = ROOM, D = z1 - z0, zc = (z0 + z1) / 2;
  const concrete = grain((g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 100 + Math.random() * 90; g.fillStyle = `rgba(${v},${v},${v},.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 2); } }, 256, 256, 5, 2);
  const wall = pbr('#1a1226', 0.75, 0.1, { roughnessMap: concrete, bumpMap: concrete, bumpScale: 1.5 });
  box(X * 2 + 0.4, H, 0.3, wall, 0, H / 2, z0 - 0.15);
  for (const d of [-1, 1]) box(0.3, H, D, wall, d * (X + 0.15), H / 2, zc);
  box(X * 2 + 0.4, 0.3, D, pbr('#08060d', 0.95), 0, H + 0.15, zc);
  // Lam ốp dọc tường bên, xen ống neon
  const slat = pbr('#241736', 0.38, 0.55), slats = [], strips = [[], []];
  for (let i = 0; i < 40; i++) for (const d of [-1, 1]) slats.push([0.16, H - 0.6, 0.22, d * (X - 0.08), H / 2, z0 + 0.5 + i * 0.5]);
  batch(slats, slat);
  for (let i = 0; i < 7; i++) for (const d of [-1, 1]) strips[i % 2].push([0.05, 5.4, 0.05, d * (X - 0.24), 3.3, z0 + 1.75 + i * 3]);
  R.neonA = glow('#ff3fc8', 3); R.neonB = glow('#27d8ff', 3);
  batch(strips[0], R.neonA); batch(strips[1], R.neonB);
  batch([[X * 2, 0.05, 0.05, 0, H - 0.25, z0 + 0.1], [0.05, 0.05, D, -X + 0.1, H - 0.25, zc], [0.05, 0.05, D, X - 0.1, H - 0.25, zc]], glow('#8a4bff', 2.6));
  // Gờ chân tường
  batch([-1, 1].map((d) => [0.05, 0.05, D, d * (X - 0.3), 0.06, zc]), glow('#8a4bff', 2.2));

  // ---- sàn ----
  const fg = new THREE.PlaneGeometry(X * 2, D);
  if (high) R.floor = new Reflector(fg, { textureWidth: 1024, textureHeight: 768, clipBias: 0.003, shader: floorShader(true), multisample: 0 });
  else R.floor = new THREE.Mesh(fg, new THREE.ShaderMaterial(floorShader(false)));
  R.floor.rotation.x = -PI / 2; R.floor.position.set(0, 0, zc); scene.add(R.floor);
  const mirrorRender = R.floor.onBeforeRender;
  R.dullFloor = () => { if (!high || R.dull) return; R.dull = true; R.floor.onBeforeRender = () => {}; const o = floorShader(false); R.floor.material.fragmentShader = o.fragmentShader; R.floor.material.needsUpdate = true; void mirrorRender; };

  // ---- sân khấu ----
  const black = pbr('#0c0911', 0.32, 0.6), deck = pbr('#1a1322', 0.22, 0.35);
  const st = STAGE, sd = st.z1 - st.z0, sz = (st.z0 + st.z1) / 2;
  soft(st.w, st.h, sd, black, 0, st.h / 2, sz, 0.05);
  box(st.w - 0.1, 0.03, sd - 0.1, deck, 0, st.h + 0.01, sz).receiveShadow = high;
  batch([[st.w, 0.05, 0.05, 0, st.h - 0.05, st.z1 + 0.02], [st.w, 0.04, 0.04, 0, 0.06, st.z1 + 0.02], ...[-1, 1].map((d) => [0.05, 0.05, sd, d * st.w / 2, st.h - 0.05, sz])], glow('#27d8ff', 3.2));
  // Mặt trước sân khấu là dải LED chạy
  const led = (w, h, cols, rows) => new THREE.ShaderMaterial({
    uniforms: { beat: { value: 0 }, lit: { value: 0.4 }, neon: { value: NEON }, grid: { value: new THREE.Vector2(cols, rows) } },
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float beat,lit;uniform vec3 neon[4];uniform vec2 grid;varying vec2 vU;${NOISE}
      void main(){vec2 g=vU*grid,i=floor(g),f=abs(fract(g)-.5);float x=i.x/grid.x-.5;
      float n=sin(i.x*.9+beat*1.3)*.5+sin(i.x*2.3-beat*2.1)*.3+h1(vec2(i.x,floor(beat*2.)))*.4;
      float punch=pow(1.-fract(beat),2.);float lvl=(.28+.32*n+.22*punch)*(1.-abs(x)*.5);
      float on=step((i.y+.5)/grid.y,lvl);vec3 c=mix(neon[2],mix(neon[1],neon[0],clamp(i.y/grid.y*1.8-.4,0.,1.)),clamp(i.y/grid.y*2.,0.,1.));
      float dot_=smoothstep(.48,.3,max(f.x,f.y));gl_FragColor=vec4(c*dot_*(on*2.2+.05)*lit,1.);}`,
  });
  const front = led(0, 0, 90, 7); mesh(new THREE.PlaneGeometry(st.w - 0.2, st.h - 0.24), front, 0, st.h / 2, st.z1 + 0.012); R.leds.push(front);
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) soft(1.1, 0.2 * (3 - i), 0.32, black, d * 3.6, 0.1 * (3 - i), st.z1 + 0.18 + i * 0.32, 0.02);

  // Khung màn chiếu và hai cột LED hai bên
  const S = SCREEN;
  soft(S.w + 0.5, S.h + 0.5, 0.16, black, 0, S.y, S.z - 0.12, 0.05);
  const e = 0.12, fr = 0.045;
  batch([[S.w + e * 2, fr, fr, 0, S.y + S.h / 2 + e, S.z], [S.w + e * 2, fr, fr, 0, S.y - S.h / 2 - e, S.z], [fr, S.h + e * 2, fr, -S.w / 2 - e, S.y, S.z], [fr, S.h + e * 2, fr, S.w / 2 + e, S.y, S.z]], R.neonA);
  const side = led(0, 0, 22, 62);
  for (const d of [-1, 1]) { soft(3.3, 8, 0.14, black, d * 7.2, 4.5, z0 + 0.12, 0.04); mesh(new THREE.PlaneGeometry(3.1, 7.8), side, d * 7.2, 4.5, z0 + 0.2); }
  R.leds.push(side);
  R.idleMat = new THREE.MeshBasicMaterial({ color: '#fff' });
  mesh(new THREE.PlaneGeometry(S.w, S.h), R.idleMat, 0, S.y, S.z + 0.012).renderOrder = 5;
  R.big = led(0, 0, 96, 54);
  R.leds.push(R.big);
  R.bigMesh = mesh(new THREE.PlaneGeometry(S.w, S.h), R.big, 0, S.y, S.z + 0.004); R.bigMesh.visible = false;

  // ---- bàn DJ (lệch trái để chừa chỗ người biểu diễn) ----
  const dj = new THREE.Group(); dj.position.set(-2.95, st.h, -7.6); dj.rotation.y = 0.32; scene.add(dj);
  soft(2.3, 1.0, 0.75, black, 0, 0.5, 0, 0.04, dj);
  const djLed = led(0, 0, 46, 18); mesh(new THREE.PlaneGeometry(2.16, 0.84), djLed, 0, 0.5, 0.381, dj); R.leds.push(djLed);
  const metal = pbr('#2a2733', 0.3, 0.9), vinyl = pbr('#08080a', 0.25, 0.2);
  R.discs = [-0.72, 0.72].map((x) => { soft(0.68, 0.07, 0.56, metal, x, 1.04, 0, 0.02, dj); const v = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 40), vinyl, x - 0.03, 1.09, 0, dj); mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.022, 20), glow('#ff3fc8', 1.2), 0.012, 0.002, 0, v); return v; });
  soft(0.5, 0.08, 0.56, metal, 0, 1.045, 0, 0.02, dj);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), glow(['#27d8ff', '#ff3fc8', '#ff7a3d'][j], 1.6), -0.15 + i * 0.1, 1.1, -0.15 + j * 0.13, dj);

  // ---- dàn loa ----
  const cab = pbr('#100d15', 0.6, 0.2), mesh3 = grain((g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.beginPath(); g.arc(x + (y / 8 % 2) * 4, y, 2.6, 0, 7); g.fill(); } }, 128, 128, 5, 3);
  const grille = pbr('#2a2730', 0.45, 0.8, { bumpMap: mesh3, bumpScale: 2, map: mesh3 }), coneM = pbr('#15131a', 0.4, 0.3), rubber = pbr('#050506', 0.7);
  R.cones = [];
  for (const d of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(); g.position.set(d * 5.75, 0.62 + i * 1.24, -6.1); g.rotation.y = -d * 0.22; scene.add(g);
      soft(1.5, 1.2, 1.1, cab, 0, 0, 0, 0.05, g);
      const sur = mesh(new THREE.TorusGeometry(0.45, 0.05, 10, 40), rubber, 0, 0, 0.555, g); void sur;
      const cone = mesh(new THREE.CylinderGeometry(0.43, 0.16, 0.16, 36, 1, true), coneM.clone(), 0, 0, 0.48, g); cone.material.side = THREE.DoubleSide; cone.rotation.x = PI / 2;
      const cap = mesh(new THREE.SphereGeometry(0.17, 20, 12, 0, PI * 2, 0, PI / 2), metal, 0, 0, 0.42, g); cap.rotation.x = PI / 2;
      mesh(new THREE.TorusGeometry(0.52, 0.012, 6, 48), i ? R.neonB : R.neonA, 0, 0, 0.56, g);
      R.cones.push(cone, cap);
    }
    for (let i = 0; i < 5; i++) { const o = soft(1.25, 0.36, 0.7, grille, d * 5.75, 7.7 - i * 0.39, -7 - i * i * 0.03, 0.04); o.rotation.x = 0.1 + i * 0.07; }
  }

  // ---- giàn treo và đèn quét ----
  const chrome = pbr('#8d8a99', 0.28, 1), tubes = [];
  const tube = (a, b, r) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, v.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); tubes.push(g); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const z of [-3.6, 2.2]) {
    for (const [dy, dz] of [[0, -0.16], [0, 0.16], [0.28, 0]]) tube(V(-8.6, 8.35 + dy, z + dz), V(8.6, 8.35 + dy, z + dz), 0.028);
    for (let i = 0; i < 34; i++) { const x = -8.5 + i * 0.5; tube(V(x, 8.35, z - 0.16), V(x + 0.25, 8.63, z), 0.014); tube(V(x + 0.25, 8.63, z), V(x + 0.5, 8.35, z + 0.16), 0.014); }
  }
  mesh(mergeGeometries(tubes), chrome);
  const beamGeo = new THREE.CylinderGeometry(0.09, 1.05, 11, 40, 1, true); beamGeo.translate(0, -5.5, 0);
  for (const [z, n] of high ? [[-3.6, 6], [2.2, 4]] : [[-3.6, 5]]) for (let i = 0; i < n; i++) {
    const head = new THREE.Group(); head.position.set((i - (n - 1) / 2) * (z < 0 ? 2.7 : 4), 8.1, z); scene.add(head);
    const c = NEON[i % 3];
    mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.4, 20), black, 0, 0.02, 0, head);
    const lens = mesh(new THREE.CircleGeometry(0.13, 20), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(5) }), 0, -0.185, 0, head); lens.rotation.x = PI / 2;
    const b = mesh(beamGeo, beamMat(c), 0, -0.2, 0, head); b.renderOrder = 5;
    R.beams.push({ head, mat: b.material, i, z });
  }
  // Đèn rọi người biểu diễn
  R.spot = mesh(new THREE.CylinderGeometry(0.1, 1.0, 8, 40, 1, true).translate(0, -4, 0), beamMat('#ffe9cf'), 0, 8.3, -3.4); R.spot.visible = false; R.spot.renderOrder = 5;
  R.spot.lookAt(0, 8.3, 0); R.spot.rotation.set(Math.atan2(2.8, 7.4), 0, 0);

  // ---- quả cầu gương ----
  const ball = mesh(new THREE.IcosahedronGeometry(0.5, 7), pbr('#ffffff', 0.08, 1, { flatShading: true, envMapIntensity: 3 }), 0, 7.5, 2.4);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.8, 6), chrome, 0, 8.7, 2.4);
  // Đốm sáng quả cầu chiếu lên tường và sàn
  const dots = [], q = new THREE.Vector3();
  for (let i = 0; i < 150; i++) { const a = i * 2.39996, y = 1 - (i / 149) * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)); dots.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const dotMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 10), new THREE.MeshBasicMaterial({ color: '#cfc4ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), dots.length);
  dotMesh.frustumCulled = false; scene.add(dotMesh);
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), fwd = V(0, 0, 1), nrm = new THREE.Vector3();
  const throwDots = (ang) => {
    const c = Math.cos(ang), s = Math.sin(ang), O = ball.position;
    dots.forEach((d, i) => {
      const x = d.x * c - d.z * s, z = d.x * s + d.z * c, y = d.y;
      const tx = (x > 0 ? X - 0.3 - O.x : -X + 0.3 - O.x) / (x || 1e-6), tz = (z > 0 ? z1 - 0.2 - O.z : z0 + 0.25 - O.z) / (z || 1e-6), ty = (y > 0 ? H - 0.05 - O.y : 0.02 - O.y) / (y || 1e-6);
      const t = Math.min(tx, ty, tz); q.set(O.x + x * t, O.y + y * t, O.z + z * t);
      if (t === tx) nrm.set(-Math.sign(x), 0, 0); else if (t === ty) nrm.set(0, -Math.sign(y), 0); else nrm.set(0, 0, -Math.sign(z));
      dotMesh.setMatrixAt(i, m4.compose(q, quat.setFromUnitVectors(fwd, nrm), one.setScalar(0.5 + t * 0.08)));
    });
    dotMesh.instanceMatrix.needsUpdate = true;
  };

  // ---- khu VIP hai bên và quầy bar ----
  const tuft = grain((g, w, h) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, h); for (let y = 0; y <= h; y += 64) for (let x = 0; x <= w; x += 64) { const r = g.createRadialGradient(x, y, 0, x, y, 40); r.addColorStop(0, '#222'); r.addColorStop(1, 'rgba(150,150,150,0)'); g.fillStyle = r; g.fillRect(x - 40, y - 40, 80, 80); } }, 256, 256, 2, 1);
  const leather = pbr('#5a1b4d', 0.42, 0.05, { bumpMap: tuft, bumpScale: 5 }), glass = pbr('#1b1626', 0.05, 0.6, { transparent: true, opacity: 0.55 });
  const bottle = [pbr('#2f7a4a', 0.1, 0.1), pbr('#9a5a1c', 0.1, 0.1), pbr('#b9c7d8', 0.08, 0.2)];
  const bottleGeo = new THREE.LatheGeometry([[0, 0], [0.045, 0], [0.047, 0.02], [0.047, 0.19], [0.018, 0.25], [0.016, 0.33], [0, 0.33]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  const cup = new THREE.CylinderGeometry(0.035, 0.028, 0.11, 14);
  const sofa = (x, z, r) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g);
    soft(2.5, 0.28, 0.85, leather, 0, 0.32, 0, 0.09, g); soft(2.5, 0.6, 0.24, leather, 0, 0.72, -0.36, 0.1, g);
    for (const d of [-1, 1]) soft(0.24, 0.42, 0.85, leather, d * 1.2, 0.5, 0, 0.09, g);
    box(2.3, 0.03, 0.03, glow('#ff3fc8', 2.4), 0, 0.12, 0.38, g);
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 36), glass, 0, 0.55, 1.05, g); mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.54, 12), chrome, 0, 0.27, 1.05, g); mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 24), chrome, 0, 0.01, 1.05, g);
    mesh(bottleGeo, bottle[0], -0.1, 0.565, 1.0, g); mesh(bottleGeo, bottle[2], 0.05, 0.565, 1.15, g);
    for (const [a, b] of [[0.2, 0.95], [-0.22, 1.18], [0.12, 0.85]]) mesh(cup, glass, a, 0.62, b, g);
  };
  sofa(-7.9, -2.6, PI / 2); sofa(-7.9, 1.2, PI / 2);
  // Quầy bar bên phải
  soft(0.75, 1.1, 5.2, black, 7.35, 0.55, -0.6, 0.04); soft(0.95, 0.06, 5.4, pbr('#2b1420', 0.12, 0.4), 7.3, 1.13, -0.6, 0.02);
  const barLed = led(0, 0, 60, 12); const bl = mesh(new THREE.PlaneGeometry(5, 0.9), barLed, 6.965, 0.55, -0.6); bl.rotation.y = -PI / 2; R.leds.push(barLed);
  for (let k = 0; k < 3; k++) {
    box(0.3, 0.03, 4.8, pbr('#3a3046', 0.2, 0.7), 9.05, 1.5 + k * 0.62, -0.6); box(0.02, 0.02, 4.8, glow(['#ff3fc8', '#8a4bff', '#27d8ff'][k], 3), 8.9, 1.485 + k * 0.62, -0.6);
    bottle.forEach((m, j) => { const n = 9, im = new THREE.InstancedMesh(bottleGeo, m, n); for (let i = 0; i < n; i++) im.setMatrixAt(i, m4.makeTranslation(9.05, 1.515 + k * 0.62, -2.9 + (i * 3 + (j + k) % 3) * 0.175)); scene.add(im); });
  }
  for (let i = 0; i < 4; i++) { const z = -2.6 + i * 1.3; mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.09, 24), leather, 6.45, 0.78, z); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 10), chrome, 6.45, 0.37, z); mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), chrome, 6.45, 0.01, z); }

  // ---- khói mỏng ----
  const N = high ? 260 : 110, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() * 2 - 1) * 8; pos[i * 3 + 1] = Math.random() * 7; pos[i * 3 + 2] = z0 + 2 + Math.random() * 16; }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: '#b9a4ff', size: 0.028, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ---- ánh sáng thật ----
  scene.add(new THREE.HemisphereLight('#a99bff', '#3a1a44', 0.85));
  const key = new THREE.SpotLight('#ffe6d2', 190, 30, 0.75, 0.8, 1.7); key.position.set(3.5, 8, 10); key.target.position.set(0, 0.8, -1); scene.add(key, key.target);
  if (high) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.camera.near = 3; key.shadow.camera.far = 24; }
  R.lamps = [['#ff3fc8', -6.5, 4.5, -3], ['#27d8ff', 6.5, 4.5, -3], ['#8a4bff', 0, 5, -7]].map(([c, x, y, z], i) => { const l = new THREE.PointLight(c, i === 2 ? 60 : 110, 20, 1.6); l.position.set(x, y, z); scene.add(l); return l; });
  R.stageLight = new THREE.SpotLight('#ffeeda', 0, 16, 0.24, 0.7, 1.5); R.stageLight.position.set(0, 8.2, -3.2); R.stageLight.target.position.set(0, 1, STAGE.spot); scene.add(R.stageLight, R.stageLight.target);

  R.tick = (beat, w, lit, performer) => {
    const u = R.floor.material.uniforms; u.beat.value = w; u.lit.value = lit;
    for (const m of R.leds) { m.uniforms.beat.value = w; m.uniforms.lit.value = lit; }
    R.beams.forEach(({ head, mat, i, z }, k) => {
      const f = z < 0 ? 1 : -1;
      head.rotation.set((0.18 + 0.32 * Math.sin(w * 0.35 + i * 0.9)) * -f, 0, Math.sin(w * 0.28 + i * 1.3) * 0.55);
      mat.uniforms.power.value = R.haze * lit * (0.2 + 0.14 * Math.sin(w * 0.8 + k * 1.1));
      if (k < 4) { const t = 8.1; u.pools.value[k].set(head.position.x + Math.tan(head.rotation.z) * t, z - Math.tan(head.rotation.x) * t, 0); }
    });
    R.lamps.forEach((l, i) => { l.intensity = (i === 2 ? 60 : 110) * lit * (0.75 + 0.25 * Math.sin(w * 0.8 + i * 2)); });
    R.spot.visible = performer; R.spot.material.uniforms.power.value = 0.4 * R.haze; R.stageLight.intensity = performer ? 130 : 0;
    ball.rotation.y = w * 0.12; throwDots(w * 0.12);
    dust.rotation.y = Math.sin(w * 0.02) * 0.1; dust.position.y = Math.sin(w * 0.05) * 0.3;
    const kick = lit > 0.6 ? 0.035 * Math.pow(1 - (beat % 1), 3) : 0;
    R.cones.forEach((c, i) => { c.position.z = (i % 2 ? 0.42 : 0.48) + kick; });
    for (const d of R.discs) d.rotation.y = -w * 1.2;
  };
  return R;
}
