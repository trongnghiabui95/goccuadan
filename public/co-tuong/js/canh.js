// Chiến trường: bãi đất bên sông giữa đồng lúa và núi đá vôi; máy quay, ánh sáng ngày và đêm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Khoi } from './khoi.js';
import { PHE } from './quan.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const xOf = i => i % 9 - 4, zOf = i => { const r = Math.floor(i / 9); return r - 4.5 + (r > 4 ? .35 : -.35); };
const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(2026);
const smooth = t => t * t * (3 - 2 * t), step = (a, b, x) => smooth(THREE.MathUtils.clamp((x - a) / (b - a), 0, 1));
const TIME = {
  ngay: { sky: ['#5d92bd', '#e9dfc6'], fog: '#d3d2c0', hemi: ['#dbe8f2', '#8d7a58', 1.15], sun: ['#ffe2b4', 3.3], water: ['#2d5a50', '#a9c3bd'], env: .55, exp: 1.02, glow: 0 },
  dem: { sky: ['#0c1836', '#3d4d74'], fog: '#2b3858', hemi: ['#a3b6e8', '#4d4337', 1.35], sun: ['#c5d4ff', 1.7], water: ['#0f2238', '#5470a0'], env: .3, exp: 1.12, glow: 1 },
};
// Lòng sông: thẳng khi qua bàn cờ, uốn lượn ở hai bên
const song = x => { const a = Math.max(0, Math.abs(x) - 5.5); return Math.sin(a * .16) * a * .16 * (x > 0 ? 1 : -1); };
const rong = x => .5 + Math.max(0, Math.abs(x) - 5) * .1;
const hill = (x, z) => Math.sin(x * .31 + 1) * Math.cos(z * .27) * .5 + Math.sin(x * .13 - z * .17) * .8;
function cao(x, z) {
  const d = Math.abs(z - song(x)) - rong(x), out = step(5, 12, Math.hypot(x * .95, z * .85));
  return THREE.MathUtils.lerp(-.42, hill(x, z) * out * .55, step(-.12, .3, d));
}
// Nhiễu vẽ sẵn vào ảnh, nhẹ hơn nhiều so với tính từng điểm ảnh trên điện thoại
const NOISE = (() => {
  const N = 256, r = (s => () => (s = (s * 48271) % 2147483647) / 2147483647)(77), d = new Uint8Array(N * N * 4), a = new Float32Array(N * N);
  for (const [n, k] of [[32, .5], [64, .27], [128, .15], [256, .08]]) { const g = Float32Array.from({ length: n * n }, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, f = smooth(u - i), h = smooth(v - j), G = (X, Y) => g[(Y % n) * n + X % n]; a[y * N + x] += k * ((G(i, j) * (1 - f) + G(i + 1, j) * f) * (1 - h) + (G(i, j + 1) * (1 - f) + G(i + 1, j + 1) * f) * h); } }
  a.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v * 255; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return { value: t };
})();
const GLSL = `uniform sampler2D nhieu;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float fb(vec2 p){return texture2D(nhieu,p/32.).r;}
  float song(float x){float a=max(0.,abs(x)-5.5);return sin(a*.16)*a*.16*(x>0.?1.:-1.);}
  float rong(float x){return .5+max(0.,abs(x)-5.)*.1;}`;

// Nét vôi trắng và gạch hoa sen ở giao điểm, vẽ hơi mòn cho giống vẽ trên đất
function lines(small) {
  const S = small ? 128 : 192, W = 9 * S, H = Math.round(10.7 * S), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
  const px = v => (v + .5) * S, py = r => (zOf(r * 9) + 5.35) * S, k = S / 128;
  x.lineCap = 'round';
  const line = (a, b, d, e) => { const L = Math.hypot(px(d) - px(a), py(e) - py(b)), n = Math.ceil(L / (5 * k)); for (let i = 0; i < n; i++) { x.strokeStyle = `rgba(255,250,234,${.68 + rand() * .3})`; x.lineWidth = (5.4 + rand() * 2) * k; const p = t => [px(a) + (px(d) - px(a)) * t + (rand() - .5) * k, py(b) + (py(e) - py(b)) * t + (rand() - .5) * k]; x.beginPath(); x.moveTo(...p(i / n)); x.lineTo(...p((i + 1) / n)); x.stroke(); } };
  for (let r = 0; r < 10; r++) line(0, r, 8, r);
  for (let i = 0; i < 9; i++) { line(i, 0, i, 4); line(i, 5, i, 9); }
  for (const r of [0, 7]) { line(3, r, 5, r + 2); line(5, r, 3, r + 2); }
  for (let r = 0; r < 10; r++) for (let i = 0; i < 9; i++) {
    const q = r < 5 ? r : 9 - r, key = (q === 3 && i % 2 === 0) || (q === 2 && (i === 1 || i === 7)), a = (key ? 19 : 14) * k;
    x.save(); x.translate(px(i), py(r)); x.rotate(Math.PI / 4);
    x.fillStyle = 'rgba(60,34,18,.35)'; x.fillRect(-a - 3 * k, -a - 1 * k, 2 * a + 6 * k, 2 * a + 6 * k);
    x.fillStyle = key ? '#a4532f' : '#b26a42'; x.fillRect(-a, -a, 2 * a, 2 * a); x.strokeStyle = '#e4b98c'; x.lineWidth = 2 * k; x.strokeRect(-a + 3 * k, -a + 3 * k, 2 * a - 6 * k, 2 * a - 6 * k);
    x.fillStyle = '#efcfa6'; for (let j = 0; j < 8; j++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -a * .42, a * .13, a * .28, 0, 0, 7); x.fill(); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function leaf(kind) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), S = c.width = c.height = 256;
  const one = (X, Y, a, l, w, h) => { x.save(); x.translate(X, Y); x.rotate(a); const g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, `hsl(${h},38%,20%)`); g.addColorStop(1, `hsl(${h + 6},44%,${32 + rand() * 14}%)`); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .4, -w, l, 0); x.quadraticCurveTo(l * .4, w, 0, 0); x.fill(); x.restore(); };
  if (kind === 'tre') for (let i = 0; i < 110; i++) { const r = Math.sqrt(rand()) * 96, a = rand() * 6.3; one(128 + Math.cos(a) * r, 110 + Math.sin(a) * r * .8, 1.2 + (rand() - .5) * 2, 34 + rand() * 26, 5, 78 + rand() * 14); }
  else if (kind === 'cau') { x.strokeStyle = '#4d5a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(4, 128); x.quadraticCurveTo(130, 96, 250, 150); x.stroke(); for (let i = 0; i < 46; i++) { const t = i / 46, X = 4 + 246 * t, Y = 128 - 64 * t * (1 - t) * 1.0 + 22 * t * t; for (const s of [-1, 1]) one(X, Y, s * (1.05 - t * .5) + .1, 88 * Math.sin(Math.min(1, t * 1.2 + .25) * 2.6) + 14, 5, 82 + rand() * 12); } }
  else for (let i = 0; i < 330; i++) { const r = Math.sqrt(rand()) * 108, a = rand() * 6.3; one(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rand() * 6.3, 15 + rand() * 13, 6, 74 + rand() * 22); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Canh {
  constructor(canvas, small) {
    this.small = small;
    const r = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(devicePixelRatio || 1, small ? 2.5 : 2); r.setPixelRatio(this.dpr);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#fff', 24, 75);
    this.cam = new THREE.PerspectiveCamera(32, 1, .5, 190);
    const o = this.orbit = new OrbitControls(this.cam, canvas);
    Object.assign(o, { enableDamping: true, dampingFactor: .09, enablePan: false, minPolarAngle: .02, maxPolarAngle: 1.3, rotateSpeed: .6 });
    this.hemi = new THREE.HemisphereLight(); s.add(this.hemi);
    const d = this.sun = new THREE.DirectionalLight(); d.position.set(-8, 11, 6); d.castShadow = true;
    Object.assign(d.shadow.camera, { left: -8, right: 8, top: 7.5, bottom: -7.5, near: 2, far: 32 }); d.shadow.mapSize.setScalar(small ? 2048 : 3072);
    d.shadow.bias = -.0004; d.shadow.normalBias = .018; d.shadow.radius = 2; s.add(d);
    this.che = []; this.fx = []; this.rung = { x: 0, y: 0 }; this.gio = { value: 0 }; this.view = 'xien'; this.side = 1; this.top = 0;
    this.world(); this.setTime('ngay');
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  world() {
    const s = this.scene, small = this.small, T = this.gio;
    const tex = (u, srgb) => { const t = new THREE.TextureLoader().load(new URL('../mau/' + u, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    // Mặt đất: ô lưới dày ở giữa, thưa dần ra xa
    const N = small ? 110 : 150, g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, far = v => Math.sign(v) * (Math.abs(v) * 9 + Math.abs(v) ** 5 * 91);
    for (let i = 0; i < p.count; i++) { const x = far(p.getX(i)), z = far(p.getZ(i)); p.setXYZ(i, x, cao(x, z), z); }
    g.computeVertexNormals();
    const ground = new THREE.MeshStandardMaterial({ roughness: .95 }), dat = { value: tex('dat.webp', true) }, go = { value: tex('dat-go.webp') };
    ground.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { dat, go, nhieu: NOISE });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform sampler2D dat,go;' + GLSL).replace('#include <map_fragment>', `
        vec2 w=wp.xz;float d=abs(w.y-song(w.x))-rong(w.x),n=fb(w*.9),n2=fb(w*3.7+9.);
        vec3 c=mix(texture2D(dat,w*.21).rgb,texture2D(dat,w.yx*.083+.3).rgb,.45);c*=.86+.3*n2;
        // Trong bàn là đất nện, ra ngoài mọc cỏ, xa nữa là ruộng lúa chia bờ
        vec2 e=abs(w)-vec2(4.55,5.3);float ed=length(max(e,0.))+min(max(e.x,e.y),0.);
        float co=smoothstep(.0,.9,ed+(n-.5)*1.7+(n2-.5)*.5);
        vec3 grass=mix(vec3(.105,.135,.04),vec3(.26,.27,.085),n2)*(.7+.6*n);
        float r=length(w);vec2 cell=vec2(w.x*.22+sin(w.y*.09)*.5,w.y*.3+sin(w.x*.12)*.6),id=floor(cell),f=abs(fract(cell)-.5);
        float bo=smoothstep(.44,.475,max(f.x,f.y)),lua=h2(id);vec3 rice=mix(mix(vec3(.2,.29,.06),vec3(.46,.4,.11),step(.45,lua)),vec3(.33,.38,.33),step(.86,lua))*(.85+.3*n2);
        rice=mix(rice,vec3(.17,.17,.07),bo);grass=mix(grass,rice,smoothstep(12.,16.,r+n*3.)*smoothstep(1.,2.5,d));
        c=mix(c,grass,co*smoothstep(-.02,.28,d+(n2-.5)*.35));
        c=mix(c*vec3(.42,.4,.36),c,smoothstep(-.1,.24,d+(n-.5)*.2));
        diffuseColor.rgb=c;`)
        .replace('#include <normal_fragment_maps>', `{float k=.055*(1.-smoothstep(10.,40.,length(vViewPosition))*.6);vec2 q=w*.42;float h0=texture2D(go,q).r;vec2 dh=vec2(texture2D(go,q+dFdx(q)).r-h0,texture2D(go,q+dFdy(q)).r-h0)*k;
          vec3 P=-vViewPosition,sx=dFdx(P),sy=dFdy(P),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2));}`);
    };
    const land = new THREE.Mesh(g, ground); land.receiveShadow = true; s.add(land);
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(9, 10.7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lines(small), transparent: true, roughness: .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); ln.position.y = .008; ln.receiveShadow = true; s.add(ln);

    // Sông
    this.water = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { nhieu: NOISE, t: T, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, f: { value: new THREE.Color() }, r: { value: new THREE.Vector2(24, 75) }, sun: { value: new THREE.Vector3(-8, 11, 6).normalize() }, sc: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: GLSL + `uniform float t;uniform vec3 a,b,f,sun,sc;uniform vec2 r;varying vec3 w;
        float hh(vec2 p){return fb(p*vec2(1.6,3.2)+vec2(-t*.45,0.))+.6*fb(p*vec2(3.1,5.)+vec2(-t*.7,t*.12));}
        void main(){float d=length(w-cameraPosition);vec3 v=(cameraPosition-w)/d;vec2 p=w.xz;float e=.03,h=hh(p);vec3 n=normalize(vec3((h-hh(p+vec2(e,0.)))/e*.13,1.,(h-hh(p+vec2(0.,e)))/e*.13));
          float bank=-(abs(p.y-song(p.x))-rong(p.x)),fr=.04+.96*pow(1.-max(dot(n,v),0.),4.);
          vec3 c=mix(a*(.75+.5*h),b,clamp(fr*1.3+.1*h,0.,1.));c+=sc*pow(max(dot(reflect(-v,n),sun),0.),90.)*.9;
          float foam=smoothstep(.16,.02,bank+(fb(p*7.+t*.25)-.5)*.16)*.35;c=mix(c,vec3(.85,.86,.78)*(.25+sc*.35),foam);
          gl_FragColor=vec4(mix(c,f,smoothstep(r.x,r.y,d)),smoothstep(-.12,.16,bank)*.94);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const wg = new THREE.PlaneGeometry(200, 1, 160, 1).rotateX(-Math.PI / 2), wp = wg.attributes.position;
    for (let i = 0; i < wp.count; i++) { const x = wp.getX(i); wp.setZ(i, song(x) + Math.sign(wp.getZ(i)) * (rong(x) + .25)); }
    const river = new THREE.Mesh(wg, this.water); river.position.y = -.12; river.frustumCulled = false; s.add(river);

    // Bầu trời có mây mỏng
    this.sky = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { nhieu: NOISE, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, n: { value: 0 }, sc: this.water.uniforms.sc, sun: this.water.uniforms.sun },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: GLSL + `uniform vec3 a,b,sc,sun;uniform float n;varying vec3 p;
        void main(){vec3 d=normalize(p);vec3 c=mix(b,a,smoothstep(0.,.5,d.y));vec2 q=d.xz/(max(d.y,0.)+.18);float m=smoothstep(.48,.78,fb(q*1.3+3.))*smoothstep(.02,.25,d.y);c=mix(c,mix(b,vec3(1),.5*(1.-n)),m*.6);
          c+=sc*pow(max(dot(d,sun),0.),24.)*.25;vec2 i=floor(q*30.);c+=n*step(.988,h2(i))*smoothstep(.22,.02,length(fract(q*30.)-.5))*step(.08,d.y);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), this.sky); s.add(this.dome);

    const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide });
    const put = (k, cast) => { const m = new THREE.Mesh(k.done(), vc); m.castShadow = !!cast; m.receiveShadow = true; s.add(m); return m; };
    // Núi đá vôi: vách dựng, cỏ cây bám ở chỗ thoai thoải
    const rocks = [];
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + rand() * .2, d = 48 + rand() * 34, h = 7 + rand() * 13, R = 4 + rand() * 5, q = new THREE.CylinderGeometry(.3, 1, 1, 26, 16), v = q.attributes.position, col = new Float32Array(v.count * 3), ph = rand() * 60, c = new THREE.Color();
      for (let j = 0; j < v.count; j++) { const y = v.getY(j) + .5, an = Math.atan2(v.getZ(j), v.getX(j)), rr = Math.hypot(v.getX(j), v.getZ(j)); if (rr < .01) continue; const bump = 1 + .2 * Math.sin(an * 3 + ph) + .13 * Math.sin(an * 7 + y * 5 + ph) + .09 * Math.sin(an * 13 - y * 17 + ph), k = Math.sqrt(Math.max(.03, 1 - y ** 2.6)) * 1.0 * bump; v.setXYZ(j, Math.cos(an) * k * R, (y + .05 * Math.sin(an * 5 + ph)) * h - 1, Math.sin(an) * k * R); }
      q.computeVertexNormals(); const nn = q.attributes.normal;
      for (let j = 0; j < v.count; j++) { const up = nn.getY(j) + .35 * Math.sin(v.getX(j) * 1.7 + v.getY(j) * 2.3 + ph); c.set('#77796c').lerp(new THREE.Color('#3f5a30'), step(.05, .5, up)); c.multiplyScalar(.85 + rand() * .3).toArray(col, j * 3); }
      q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.deleteAttribute('uv'); q.translate(Math.cos(a) * d, 0, Math.sin(a) * d); rocks.push(q);
    }
    s.add(new THREE.Mesh(mergeGeometries(rocks), vc));

    // Cây: thân gộp một khối, lá là các tấm ảnh vẽ hàng loạt
    const wood = new Khoi(), cards = { tre: [], cau: [], da: [] }, sway = m => { m.onBeforeCompile = sh => { sh.uniforms.gio = T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float gio;').replace('#include <project_vertex>', '#ifdef USE_INSTANCING\nvec3 ip=instanceMatrix[3].xyz;transformed.xy+=sin(gio*1.3+ip.x*.7+ip.z)*.035*(position.y+.6);\n#endif\n#include <project_vertex>'); }; return m; };
    const tre = (x, z, n) => { for (let i = 0; i < n; i++) { const a = rand() * 6.3, d = Math.sqrt(rand()) * .8, h = 3 + rand() * 2, lx = Math.cos(a) * (.4 + rand()), lz = Math.sin(a) * (.4 + rand()), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, y = cao(X, Z) - .1; wood.path(['#6f7a3a', '#83853f', '#5e6e35'][i % 3], [[X, y, Z], [X + lx * .2, y + h * .6, Z + lz * .2], [X + lx, y + h, Z + lz]], .032, 5); for (let j = 0; j < 9; j++) { const t = .35 + j * .075; cards.tre.push([X + lx * t * t + (rand() - .5) * .5, y + h * t, Z + lz * t * t + (rand() - .5) * .5, .75 + rand() * .5]); } } };
    const cau = (x, z) => { const y = cao(x, z) - .1, h = 3.2 + rand() * 1.4, l = (rand() - .5) * .6; wood.path('#8b8371', [[x, y, z], [x + l * .3, y + h * .5, z], [x + l, y + h, z]], .055, 6); for (let j = 0; j < 11; j++) cards.cau.push([x + l, y + h, z, 1.5 + rand() * .3, j / 11 * 6.28 + rand() * .3, -.15 + rand() * .75 * (j % 2 ? 1 : .3)]); };
    const da = (x, z, R = 1) => { const y = cao(x, z) - .1; for (let j = 0; j < 7; j++) { const a = j / 7 * 6.3; wood.path('#5d4b3a', [[x + Math.cos(a) * .3 * R, y, z + Math.sin(a) * .3 * R], [x, y + .9 * R, z], [x + Math.cos(a) * 1.1 * R, y + 2 * R, z + Math.sin(a) * 1.1 * R]], .085 * R, 6); } for (let j = 0; j < 62; j++) { const a = rand() * 6.3, u = rand(), k = Math.sqrt(1 - u * u) * 1.75 * R; cards.da.push([x + Math.cos(a) * k, y + (1.7 + u * 1.35) * R, z + Math.sin(a) * k, (1 + rand() * .45) * R]); } };
    for (const [x, z, n] of [[-11, -4.6, 9], [11, 4.4, 9], [-12, 9.5, 7], [12, -9, 8], [-13, -9, 9], [14, 9, 8], [12.5, 2.6, 6], [-13, 3.4, 7]]) tre(x, z, n);
    for (const [x, z] of [[-9.2, 2.9], [-10, 4.1], [9.4, -3.4], [10.3, -2.5], [-11, -3], [11.5, 5.8], [-15, 8], [16, -5], [9.5, -11], [-9, 12]]) cau(x, z);
    for (const [x, z, R] of [[-11.5, 6, 1.1], [11.8, -5.4, 1.2], [-15, -4.6, 1.3], [16, 3.8, 1.2], [-7, -13, 1.2], [6.5, 14, 1.1], [17, -13, 1.4], [-18, 14, 1.4], [3, -16, 1.1], [-4, 17, 1.1]]) da(x, z, R);
    // Thuyền nan, lều chỉ huy, giá giáo của doanh trại
    const boat = (x, dz, a) => { const g2 = new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 1.35, 1.8), z = song(x) + dz; wood.add(g2, '#5a3d25', [x, -.02, z], [0, a, 0], [.95, .22, .26]).add(new THREE.CylinderGeometry(.24, .24, .7, 14, 1, true, 0, Math.PI), '#a4814b', [x, .02, z], [Math.PI / 2, 0, Math.PI / 2 + a], 1).add(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), '#8a6a42', [x, .0, z], [0, a, 0], [.9, 1, .22]); };
    boat(-7.2, .25, .2); boat(8.6, -.4, -.25); boat(-10.5, -.3, .5);
    const tent = (x, z, c) => { const y = cao(x, z); wood.add(new THREE.ConeGeometry(1.05, .75, 8, 1, true), c, [x, y + 1.02, z], [0, .39, 0]).add(new THREE.CylinderGeometry(.98, 1.05, .72, 8, 1, true), '#cbbd9c', [x, y + .3, z], [0, .39, 0]).tube('#6b4526', .02, .02, .5, [x, y + 1.55, z]).ball('#c79a46', .05, [x, y + 1.8, z], 1, 8).box('#2a1d14', .4, .58, .05, [x - Math.sign(x) * 1.0, y + .26, z], [0, Math.PI / 2, 0]); };
    for (const k of [1, -1]) for (const x of [-7.4, 7.6]) tent(x * (k > 0 ? 1 : 1.03), k * 7.3, PHE[k].main);
    put(wood, true);

    const card = (kind, list) => {
      const q = kind === 'cau' ? new THREE.PlaneGeometry(1, 1, 5, 1).rotateX(-Math.PI / 2).translate(.5, 0, 0) : mergeGeometries([new THREE.PlaneGeometry(1, 1), new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2)]);
      if (kind === 'cau') { const v = q.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i); v.setY(i, .28 * Math.sin(x * 2) - .75 * x * x - Math.abs(v.getZ(i)) * .25); } q.computeVertexNormals(); }
      else { const nn = q.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, q.attributes.position.getX(i) * .8, .8, q.attributes.position.getZ(i) * .8); }
      const im = new THREE.InstancedMesh(q, sway(new THREE.MeshStandardMaterial({ map: leaf(kind), alphaTest: .42, side: THREE.DoubleSide, roughness: .8 })), list.length), o = new THREE.Object3D(), c = new THREE.Color();
      o.rotation.order = 'YZX'; list.forEach(([x, y, z, k, a, b], i) => { o.position.set(x, y, z); o.rotation.set(b === undefined ? (rand() - .5) * .8 : 0, a ?? rand() * 6.3, b === undefined ? (rand() - .5) * .8 : b); o.scale.setScalar(k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(.2 + rand() * .06, .2, .72 + rand() * .25)); });
      im.castShadow = !small; im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: im.material.map, alphaTest: .42 }); s.add(im);
    };
    for (const k in cards) card(k, cards[k]);

    // Cỏ ven sông và quanh bãi
    const blade = [];
    for (let i = 0; i < 9; i++) { const a = rand() * 6.3, h = .5 + rand() * .5, l = .15 + rand() * .3, x = (rand() - .5) * .35, z = (rand() - .5) * .35, w = .022, cx = Math.cos(a), sx = Math.sin(a), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([x - sx * w, 0, z + cx * w, x + sx * w, 0, z - cx * w, x + cx * l * .4 + sx * w * .7, h * .6, z + sx * l * .4 - cx * w * .7, x + cx * l * .4 - sx * w * .7, h * .6, z + sx * l * .4 + cx * w * .7, x + cx * l, h, z + sx * l], 3)); q.setAttribute('color', new THREE.Float32BufferAttribute([.25, .25, .25, .25, .25, .25, .75, .75, .75, .75, .75, .75, 1.1, 1.1, 1.0], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 5 }, () => [0, 1, .2]).flat(), 3)); q.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); blade.push(q); }
    const spots = [];
    for (let i = 0; i < 9000 && spots.length < (small ? 1500 : 3200); i++) {
      const bank = rand() < .4, x = bank ? (rand() - .5) * 26 : (rand() - .5) * 24, z = bank ? song(x) + (rand() < .5 ? -1 : 1) * (rong(x) + .04 + rand() * .26) : (rand() - .5) * 25, d = Math.abs(z - song(x)) - rong(x);
      if (d < .02 || (!bank && Math.abs(x) < 4.9 && Math.abs(z) < 5.7)) continue;
      const on = Math.abs(x) < 4.6 && bank; if (on && Math.abs(x - Math.round(x)) < .2 && rand() < .8) continue;
      spots.push([x, z, on ? .16 + rand() * .14 : .2 + rand() * .32]);
    }
    const gr = new THREE.InstancedMesh(mergeGeometries(blade), sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 })), spots.length), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, z, k], i) => { o.position.set(x, cao(x, z) - .02, z); o.rotation.y = rand() * 6; o.scale.set(k * 1.15, k, k * 1.15); o.updateMatrix(); gr.setMatrixAt(i, o.matrix); gr.setColorAt(i, c.setHSL(.17 + rand() * .09, .42, .26 + rand() * .14)); }); gr.receiveShadow = true; s.add(gr);
    // Đá cuội bờ sông
    const stones = []; for (let i = 0; i < 130; i++) { const x = (rand() - .5) * 22; stones.push([x, song(x) + (rand() < .5 ? -1 : 1) * (rong(x) + (rand() - .4) * .22)]); }
    const st = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#8b8374', roughness: .85 }), stones.length); stones.forEach(([x, z], i) => { const k = .035 + rand() ** 3 * .12; o.position.set(x, cao(x, z) + k * .2, z); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(k * 1.3, k * .8, k); o.updateMatrix(); st.setMatrixAt(i, o.matrix); st.setColorAt(i, c.setHSL(.1, .08, .6 + rand() * .35)); }); st.castShadow = st.receiveShadow = true; s.add(st);

    // Cờ hai phe ở hai cánh, phấp phới theo gió
    const flagG = new THREE.PlaneGeometry(.5, 1.05, 8, 8).translate(.27, 0, 0), poles = new Khoi();
    for (const k of [1, -1]) {
      const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 128; cv.height = 256; x.fillStyle = PHE[k].main; x.fillRect(0, 0, 128, 256); x.strokeStyle = PHE[k].trim; x.lineWidth = 9; x.strokeRect(9, 9, 110, 238); x.translate(64, 128); x.fillStyle = PHE[k].trim; for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -24, 8, 18, 0, 0, 7); x.fill(); } x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill();
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .85 }); m.onBeforeCompile = sh => { sh.uniforms.gio = T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float gio;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fx=position.x,ph=gio*3.2+instanceMatrix[3].x*2.+instanceMatrix[3].z;transformed.z+=sin(fx*7.-ph)*.11*fx*1.6;transformed.y-=fx*fx*.12;'); };
      const at = []; for (const X of [-6.2, 6.2]) for (const z of [2.6, 4.4, 6.2]) at.push([X, z * k]);
      const im = new THREE.InstancedMesh(flagG, m, at.length); at.forEach(([X, z], i) => { const y = cao(X, z); poles.tube('#6b4526', .022, .026, 2.5, [X, y + 1.2, z]).ball(PHE[k].trim, .045, [X, y + 2.48, z], [1, 1.7, 1], 8); o.position.set(X, y + 1.72, z); o.rotation.set(0, -.5, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; im.frustumCulled = false; s.add(im); this.che.push(im);
    }
    this.che.push(put(poles, true));

    // Đuốc ban đêm
    this.duoc = new THREE.Group(); const fl = document.createElement('canvas'), x = fl.getContext('2d'); fl.width = fl.height = 64; const gd = x.createRadialGradient(32, 36, 2, 32, 32, 30); gd.addColorStop(0, '#fff3c0'); gd.addColorStop(.3, 'rgba(255,170,60,.9)'); gd.addColorStop(1, 'rgba(255,80,10,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64);
    const fm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fl), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: '#ff9a48', toneMapped: false }), tk = new Khoi(); this.lua = [];
    for (const X of [-5.1, 5.1]) for (const z of [-5.6, -1.7, 1.7, 5.6]) { tk.tube('#4b3220', .025, .035, 1, [X, .5, z]).tube('#3a3330', .07, .035, .13, [X, 1.02, z]); const q = new THREE.Sprite(fm); q.position.set(X, 1.2, z); q.scale.setScalar(.62); this.duoc.add(q); this.lua.push(q); }
    for (const X of [-5.1, 5.1]) for (const z of [-3.6, 3.6]) { const l = new THREE.PointLight('#ff9c48', 16, 9, 1.8); l.position.set(X * 1.02, 1.6, z); this.duoc.add(l); }
    put(tk, true); s.add(this.duoc);
  }

  setTime(k) {
    const T = TIME[k], s = this.scene; this.time = k; s.fog.color.set(T.fog);
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2]; this.sun.color.set(T.sun[0]); this.sun.intensity = T.sun[1]; this.gl.toneMappingExposure = T.exp;
    const w = this.water.uniforms, y = this.sky.uniforms; y.a.value.set(T.sky[0]); y.b.value.set(T.fog).lerp(new THREE.Color(T.sky[1]), .5); y.n.value = T.glow; w.a.value.set(T.water[0]); w.b.value.set(T.water[1]); w.f.value.set(T.fog); w.sc.value.set(T.sun[0]).multiplyScalar(T.glow ? .4 : 1);
    this.duoc.visible = !!T.glow;
    // Ánh trời phản chiếu lên giáp và đồng
    const pm = new THREE.PMREMGenerator(this.gl), e = new THREE.Scene(), d = new THREE.Mesh(this.dome.geometry, this.sky); e.add(d); const tm = this.gl.toneMapping; this.gl.toneMapping = THREE.NoToneMapping; const rt = pm.fromScene(e, 0, 1, 200); this.gl.toneMapping = tm; this.env?.dispose(); this.env = rt; s.environment = rt.texture; s.environmentIntensity = T.env; pm.dispose();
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
    const far = g.pos.distanceTo(g.at), f = this.scene.fog; f.near = far + 14; f.far = far + 85; this.water.uniforms.r.value.set(f.near, f.far);
    this.orbit.minDistance = 5; this.orbit.maxDistance = g.pos.distanceTo(g.at) * 1.35;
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
      k = k * k * k * (k * (k * 6 - 15) + 10); o.target.lerpVectors(a0, at, k);
      this.cam.position.setFromSphericalCoords(s0.radius + (s1.radius - s0.radius) * k, Math.max(.015, s0.phi + (s1.phi - s0.phi) * k), s0.theta + dth * k).add(o.target);
      this.cam.lookAt(o.target);
    }).then(() => { if (this.flying === id) { this.flying = null; o.enabled = !this.cine; } });
  }
  tween(time, f) { return new Promise(done => { this.fx.push({ t: 0, time: Math.max(time, .001), f, done }); }); }
  update(dt) {
    for (const e of [...this.fx]) {
      e.t += dt; const k = Math.min(e.t / e.time, 1); e.f(k, dt);
      if (k === 1) { this.fx.splice(this.fx.indexOf(e), 1); e.done(); }
    }
    if (!this.flying && !this.cine) this.orbit.update();
    // Càng nhìn từ trên xuống thì chữ trên quân càng to
    const phi = this.orbit.getPolarAngle();
    this.top = smooth(THREE.MathUtils.clamp((.42 - phi) / .3, 0, 1));
    this.gio.value += dt; if (this.duoc.visible) this.lua.forEach((q, i) => q.scale.set(.55, .62 + .1 * Math.sin(this.gio.value * 11 + i * 2), 1));
  }
  render() {
    for (const m of this.che) m.visible = !this.cine;
    // Điện thoại vẽ lại bóng đổ cách một khung hình cho nhẹ, lúc đánh nhau thì vẽ đủ vì ít quân trong khung
    if (this.small) { this.gl.shadowMap.autoUpdate = false; this.gl.shadowMap.needsUpdate = (this.nhip = !this.nhip) || this.cine; }
    // Rung máy là độ lệch riêng, không làm trôi đường bay của máy quay
    const p = this.cam.position, x = this.rung.x, y = this.rung.y; p.x += x; p.y += y; this.gl.render(this.scene, this.cam); p.x -= x; p.y -= y;
  }
  // Máy yếu thì giảm độ nét một chút. Giảm rồi mà không nhanh hơn (ví dụ iPhone đang tiết kiệm pin, khoá 30 hình/giây) thì trả lại cho nét
  slow(avg) {
    if (this.stay || this.cine) return;
    if (this.was && avg > this.was.avg * .92) { this.stay = true; this.dpr = this.was.dpr; }
    else if (avg <= .026) { this.was = null; return; }
    else if (this.dpr > 1.5) { this.was = { avg, dpr: this.dpr }; this.dpr = Math.max(1.5, this.dpr - .5); }
    else return;
    this.gl.setPixelRatio(this.dpr); this.gl.setSize(this.w, this.h, false);
  }
}
