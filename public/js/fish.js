// Cá lia thia ánh sáng: thân, vảy, vây ghép từ chấm sáng và đường mảnh, uốn bằng shader. Cá bơi trong
// phòng, trước màn chiếu và trên đầu khán giả; màn chiếu hiện cực quang và mặt biển. YouTube không cho đọc âm
// thanh, nên cá đập theo nhịp đèn của phòng và bung sáng khi có người tung kỹ năng.
import * as THREE from 'three';
import { SCREEN } from './room.js';

const { sin, cos, PI } = Math, rnd = Math.random;

// Mọi máy tính đường bơi từ giờ máy chủ, nên cả phòng thấy cá ở cùng chỗ. Đường bơi gồm: bán kính ngang,
// độ cao, tâm theo chiều sâu, bán kính sâu, độ nhấp nhô, độ vươn ra sàn nhảy, và cỡ cá.
const WAYS = {
  idle: [4.3, 5.75, -6.4, 1.9, 0.45, 1, 2.75],               // chưa có nhạc: cá lớn, trước màn chiếu
  song: [6.0, 2.95, -1.7, 3.2, 0.2, 0, 1.35],               // có video: vòng quanh phòng, dưới màn chiếu, trên đầu khán giả
  phone: [2.9, 2.42, -4.0, 0.9, 0.1, 0, 0.72],               // điện thoại dọc: khoảng giữa video và sàn hẹp hơn
};
const PATH = `
uniform vec4 way; uniform vec2 way2;
vec3 path(float t){
  float a=t*.27, far=way2.y*(.5-.5*cos(a*.25));              // vài vòng một lần, cá bơi ra trên sàn nhảy
  return vec3(way.x*sin(a), way.y-1.15*far+way2.x*sin(a*2.3+.6)-(1.-way2.y)*way.w*.12*cos(a), way.z+way.w*cos(a)+3.6*far*(.5+.5*cos(a)));
}`;
const path = (W, t, v) => { const a = t * 0.27, far = W[5] * (0.5 - 0.5 * cos(a * 0.25)); return v.set(W[0] * sin(a), W[1] - 1.15 * far + W[4] * sin(a * 2.3 + 0.6) - (1 - W[5]) * W[3] * 0.12 * cos(a), W[2] + W[3] * cos(a) + 3.6 * far * (0.5 + 0.5 * cos(a))); };

const COMMON = `
uniform float T,kick,bass,high,bend,hue,grow; uniform vec2 px;
attribute vec4 info;                                         // x: độ mềm (0 gốc vây, 1 ngọn), y: pha, z: cỡ hoặc độ sáng, w: loại
attribute vec3 push;                                         // hướng bung ra khi có bass
varying vec3 vC; varying float vA;
vec3 tint(float h){ vec3 c=.5+.5*cos(6.2832*(h+vec3(.0,.33,.62))); return .03+c*c*(1.25-.25*c); }
vec3 warp(vec3 p,float f,float ph){
  float u=(1.-p.x)/1.9;
  p+=push*(kick*(.05+.16*f));
  p.y+=f*(.10*sin(T*1.9+p.x*3.4+ph)+.05*sin(T*3.1-p.y*4.+ph*2.));
  p.z+=f*f*(.24*sin(T*2.3+p.x*2.6+p.y*2.2+ph)+.07*sin(T*4.3-f*6.+ph));
  float w=T*3.6;
  float g=min(u,1.15); p.z+=sin(w-g*3.1)*(.015+.085*g*g)-bend*u*g;
  return p;
}
vec3 skin(float u){ return tint(.51+hue-.235*u); }             // xanh ngọc ở đầu, tím hồng ở đuôi
`;
const mat = (vertexShader, fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });

/** Đường cong trơn qua các mốc cách không đều. */
function curve(S, V) {
  return (s) => {
    let i = 0; while (i < S.length - 2 && s > S[i + 1]) i++;
    const h = S[i + 1] - S[i], k = Math.min(1, Math.max(0, (s - S[i]) / h)), d = (j) => j <= 0 || j >= S.length - 1 ? 0 : (V[j + 1] - V[j - 1]) / (S[j + 1] - S[j - 1]);
    const k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * V[i] + (k3 - 2 * k2 + k) * h * d(i) + (3 * k2 - 2 * k3) * V[i + 1] + (k3 - k2) * h * d(i + 1);
  };
}
const S = [0, 0.04, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1];
const top = curve(S, [0.015, 0.085, 0.155, 0.235, 0.275, 0.26, 0.205, 0.145, 0.12]), low = curve(S, [-0.015, -0.075, -0.145, -0.235, -0.295, -0.27, -0.19, -0.13, -0.115]), wide = curve(S, [0.01, 0.06, 0.115, 0.165, 0.175, 0.15, 0.1, 0.055, 0.02]);
function body(s, a, grow = 1) {
  const t = top(s), b = low(s), c = (t + b) / 2, h = (t - b) / 2, w = wide(s);
  const n = new THREE.Vector3(0, sin(a) / Math.max(h, 0.02), cos(a) / Math.max(w, 0.02)).normalize();
  return { p: [1 - 1.9 * s, c + h * sin(a) * grow, w * cos(a) * grow], n: [0, n.y, n.z] };
}

/** Gom điểm hoặc đoạn thẳng thành một khối để vẽ một lần. */
class Bag {
  constructor() { this.p = []; this.i = []; this.d = []; }
  add(p, f, ph, z, w = 0, d = [0, 0, 0]) { this.p.push(...p); this.i.push(f, ph, z, w); this.d.push(...d); }
  line(list) { for (let k = 1; k < list.length; k++) { this.add(...list[k - 1]); this.add(...list[k]); } }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(this.i, 4)); g.setAttribute('push', new THREE.Float32BufferAttribute(this.d, 3));
    return g;
  }
}

/** Vây: mỗi tia đi từ gốc ra ngọn, hơi cong; viền lượn sóng như vây lia thia. */
function fins(k) {
  const F = [];
  const fan = (n, base, dir, len, curl, ph, z = 0) => {
    const rays = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), b = base(u), a = dir(u), L = len(u) * (1 + 0.055 * sin(u * n * 0.9)), ray = [];
      for (let j = 0; j <= 16; j++) { const f = j / 16, q = a + curl(u) * f * f; ray.push([b[0] + cos(q) * L * f, b[1] + sin(q) * L * f, (b[2] ?? 0) + z * f, f, ph + u * 2.4, cos(a), sin(a)]); }
      rays.push(ray);
    }
    F.push(rays);
  };
  const m = (n) => Math.round(n * k);
  // đuôi xoè nửa vầng trăng, thêm một lớp ngắn bên trong cho dày
  for (const [n, L, ph, z] of [[m(64), 1.15, 0, 0.05], [m(40), 0.82, 1.7, -0.06]]) fan(n, (u) => [-0.87, 0.11 - 0.22 * u], (u) => PI - 1.5 + 3.0 * u, (u) => L * (0.84 + 0.16 * sin(u * PI) + 0.1 * Math.abs(cos(u * PI))), (u) => (u - 0.5) * 0.75, ph, z);
  // vây lưng, vây hậu môn dài thướt tha
  fan(m(34), (u) => { const s = 0.36 + 0.4 * u; return [1 - 1.9 * s, top(s) - 0.01]; }, (u) => 1.75 + 0.75 * u, (u) => 0.34 + 0.55 * Math.pow(u, 0.8), () => 0.5, 0.8);
  fan(m(48), (u) => { const s = 0.38 + 0.52 * u; return [1 - 1.9 * s, low(s) + 0.01]; }, (u) => -1.75 - 0.75 * u, (u) => 0.4 + 0.62 * sin(Math.min(1, u * 1.15) * PI * 0.62), () => -0.55, 2.2);
  // vây ngực hai bên, hai dải vây bụng
  for (const d of [-1, 1]) {
    fan(m(18), (u) => [0.44, -0.05 - 0.05 * u, d * 0.165], (u) => PI + 0.75 - 1.15 * u, () => 0.36, () => 0.25, 3 + d, d * 0.3);
    fan(5, (u) => [0.42 - 0.05 * u, low(0.31), d * 0.05], (u) => -1.95 - 0.12 * u, (u) => 0.72 - 0.1 * u, () => -0.75, 4 + d, d * 0.12);
  }
  return F;
}

export function buildFish(scene, high) {
  const U = { T: { value: 0 }, kick: { value: 0 }, bass: { value: 0 }, mid: { value: 0 }, high: { value: 0 }, bend: { value: 0 }, hue: { value: 0 }, px: { value: new THREE.Vector2(1, 400) }, way: { value: new THREE.Vector4() }, way2: { value: new THREE.Vector2() }, grow: { value: 1 }, boom: { value: 9 }, from: { value: new THREE.Vector3() } };
  const k = high ? 1 : 0.62, fish = new THREE.Group();
  const all = new THREE.Group(); all.visible = false; all.add(fish); scene.add(all);
  const dots = new Bag(), lines = new Bag(), F = fins(k);

  // ---- vảy: mỗi vảy là một vòng cung chấm nhỏ, xếp so le ----
  const cols = Math.round(34 * k), rows = Math.round(30 * k), per = high ? 9 : 7;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const s0 = 0.2 + 0.78 * (c + 0.5) / cols, a0 = (r + (c % 2) / 2) / rows * PI * 2, lit = 0.55 + 0.45 * rnd();
    for (let j = 0; j < per; j++) {
      const q = (j / (per - 1) - 0.5) * PI, s = s0 + 0.42 / cols * cos(q) * 1.5, b = body(Math.min(0.995, s), a0 + sin(q) * PI / rows * 1.05);
      dots.add(b.p, 0, rnd() * 6.28, 0.62 * lit, 0, b.n);
    }
  }
  // đầu và viền thân dày chấm hơn, cho rõ hình
  for (let i = 0; i < 1800 * k; i++) { const s = 0.2 * Math.sqrt(rnd()), b = body(s, rnd() * PI * 2); dots.add(b.p, 0, rnd() * 6.28, 0.5 + 0.4 * rnd(), 0, b.n); }
  for (let i = 0; i < 1500 * k; i++) { const s = rnd(), a = (rnd() < 0.5 ? 1 : -1) * PI / 2 + (rnd() - 0.5) * 0.5, b = body(s, a, 1.01); dots.add(b.p, 0, rnd() * 6.28, 0.7 + 0.7 * rnd() ** 3, 0, b.n); }
  // ---- đường gân dọc thân, nắp mang, miệng ----
  const n = Math.round(22 * k);
  for (let r = 0; r < n; r++) { const a = r / n * PI * 2, L = []; for (let i = 0; i <= 40; i++) { const b = body(i / 40, a); L.push([b.p, 0, 0, 0.22, 0, b.n]); } lines.line(L); }
  for (const d of [1, -1]) {
    for (const [s, g] of [[0.17, 0.9], [0.195, 0.55]]) { const L = []; for (let i = 0; i <= 26; i++) { const q = -1.2 + 2.2 * i / 26, b = body(s + 0.05 * cos(q * 1.2), d > 0 ? q : PI - q, 1.01); L.push([b.p, 0, 0, g, 0, b.n]); } lines.line(L); }
    const L = []; for (let i = 0; i <= 30; i++) { const s = 0.24 + 0.74 * i / 30, q = 0.28 * sin(i / 30 * PI), b = body(s, d > 0 ? q : PI - q, 1.015); L.push([b.p, 0, 0, 1.1, 0, b.n]); } lines.line(L);
    const M = []; for (let i = 0; i <= 12; i++) { const s = 0.002 + 0.055 * i / 12, q = -0.15 - 0.5 * i / 12, b = body(s, d > 0 ? q : PI - q, 1.02); M.push([b.p, 0, 0, 1, 0, b.n]); } lines.line(M);
    // mắt: ba vòng sáng và một chấm lớn
    const e = body(0.105, d > 0 ? 0.42 : PI - 0.42, 1.03);
    for (const R of [0.018, 0.033, 0.046]) { const E = []; for (let i = 0; i <= 26; i++) { const q = i / 26 * PI * 2; E.push([[e.p[0] + cos(q) * R, e.p[1] + sin(q) * R, e.p[2]], 0, 0, R > 0.04 ? 0.8 : 1.6, 1]); } lines.line(E); }
    dots.add(e.p, 0, 0, 4.2, 1);
  }
  // ---- vây: tia, viền, chấm dọc tia ----
  const skinTri = new Bag();
  for (const rays of F) {
    const at = (v, g, w = 0) => [v.slice(0, 3), v[3], v[4], g, w, [v[5], v[6], 0]];
    rays.forEach((ray, i) => {
      lines.line(ray.map((v) => at(v, 0.42 * (1 - 0.45 * v[3]))));
      for (let j = 1; j < 17; j++) if (rnd() < (high ? 0.9 : 0.55)) dots.add(...at(ray[j], (0.35 + 0.6 * rnd()) * (j > 14 ? 1.7 : 1)));
      if (!i) return;
      for (const j of [16, 15, 11]) lines.line([at(rays[i - 1][j], j > 14 ? 0.95 : 0.25), at(ray[j], j > 14 ? 0.95 : 0.25)]);
      for (let j = 0; j < 16; j++) { const [a, b, c, d] = [rays[i - 1][j], ray[j], ray[j + 1], rays[i - 1][j + 1]]; for (const v of [a, b, c, a, c, d]) skinTri.add(...at(v, 0.1)); }
    });
  }
  // tua dài kéo theo sau đuôi
  for (let r = 0; r < Math.round(16 * k); r++) {
    const a = PI - 1.35 + 2.7 * rnd(), L = []; const R = 1.0 + rnd() * 0.15, len = 0.7 + rnd() * 0.9, ph = rnd() * 6.28;
    for (let i = 0; i <= 40; i++) { const f = i / 40; L.push([[-0.87 + cos(a) * R - f * len, sin(a) * R * (1 - 0.35 * f) + 0.09 * sin(f * 9 + ph), 0.12 * sin(f * 6 + ph)], 1 + f * 0.9, ph, 0.75 * (1 - f), 0, [cos(a), sin(a), 0]]); }
    lines.line(L);
  }

  const glowDot = `varying vec3 vC; varying float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float g=exp(-r*5.)+.25*(1.-r)*(1.-r); gl_FragColor=vec4(vC*g*vA,1.); }`;
  const flat = `varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC*vA,1.); }`;
  const obj = (O, g, m, order) => { const o = new O(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

  // Lớp kính mỏng: sáng ở mép, hơi tối ở giữa, để cá nổi khỏi nền
  const glass = new Bag(), N = high ? 40 : 28, A = high ? 28 : 20;
  for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { const V = (di, dj) => { const b = body((i + di) / N, (j + dj) / A * PI * 2, 0.985); return [b.p, 0, 0, 0, 0, b.n]; }; const [a, b, c, d] = [V(0, 0), V(1, 0), V(1, 1), V(0, 1)]; for (const v of [a, b, c, a, c, d]) glass.add(...v); }
  fish.add(obj(THREE.Mesh, glass.geo(), mat(`${COMMON} varying vec3 vN,vV; void main(){ vec3 p=warp(position,0.,0.); vec4 m=modelViewMatrix*vec4(p,1.); vN=normalMatrix*push; vV=-m.xyz; vC=skin((1.-position.x)/1.9); vA=1.; gl_Position=projectionMatrix*m; }`,
    `uniform float kick,bass; varying vec3 vC,vN,vV; varying float vA; void main(){ float e=1.-abs(dot(normalize(vN),normalize(vV))); float r=pow(e,2.6); gl_FragColor=vec4(vC*(.035+r*(.5+.6*kick+.25*bass)),.62); }`, U,
    { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 3));
  fish.add(obj(THREE.Mesh, skinTri.geo(), mat(`${COMMON} void main(){ vec3 p=warp(position,info.x,info.y); vC=skin((1.-position.x)/1.9); vA=info.z*.55*(.55+.45*sin(info.x*9.-T*3.+info.y))*(1.+1.4*kick)*smoothstep(0.,.3,info.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, flat, U, { side: THREE.DoubleSide }), 4));
  fish.add(obj(THREE.LineSegments, lines.geo(), mat(`${COMMON} void main(){ vec3 p=warp(position,info.x,info.y); float u=(1.-position.x)/1.9; vC=mix(skin(u),vec3(1.),info.w*.7);
    float run=pow(.5+.5*sin(u*7.-T*4.2),12.); vA=info.z*(.5+.35*bass+.8*kick+1.3*run*(.3+bass))*(info.x>0.?smoothstep(-.05,.4,info.x):1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, flat, U), 5));
  fish.add(obj(THREE.Points, dots.geo(), mat(`${COMMON} void main(){ vec3 p=warp(position,info.x,info.y); float u=(1.-position.x)/1.9, tw=.6+.4*sin(T*5.+info.y*7.);
    p+=push*kick*.22*step(.8,fract(info.y*3.7)); vC=mix(skin(u),vec3(1.),info.w*.8+.22*tw*high); vA=(.55+.45*bass+.9*kick)*mix(tw,1.,info.w)*(info.w>.5?2.:1.);
    vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(px.y*.036*grow*info.z*(1.+.35*kick)*projectionMatrix[1][1]/gl_Position.w,1.2*px.x,60.*px.x); }`, glowDot, U), 6));

  // ---- bụi sáng cá để lại dọc đường bơi, và pháo hạt ở cú bass mạnh ----
  const loose = (count, make, vs, order) => { const g = new THREE.BufferGeometry(), a = new Float32Array(count * 3), b = new Float32Array(count * 4); for (let i = 0; i < count; i++) make(a, b, i); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('r', new THREE.BufferAttribute(b, 4)); const o = obj(THREE.Points, g, mat(vs, glowDot, U), order); all.add(o); return o; };
  const ball = (a, i) => { const v = new THREE.Vector3().randomDirection(); a.set([v.x, v.y, v.z], i * 3); };
  const four = (b, i) => b.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  const HEAD = `uniform float T,kick,bass,high,hue,boom,mid,grow; uniform vec2 px; uniform vec3 from; attribute vec4 r; varying vec3 vC; varying float vA; vec3 tint(float h){ vec3 c=.5+.5*cos(6.2832*(h+vec3(.0,.33,.62))); return .03+c*c*(1.25-.25*c); } ${PATH}`;
  const size = `vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(px.y*sz*projectionMatrix[1][1]/gl_Position.w,px.x,40.*px.x);`;
  loose(high ? 5200 : 1800, (a, b, i) => { ball(a, i); four(b, i); }, `${HEAD} void main(){ float life=2.5+5.*r.x, age=fract(T/life+r.y)*life, back=.7*grow+age; vec3 p=path(max(0.,T-back))+position*grow*(.35+1.3*r.z)*(.35+.32*age);
    p.y-=.05*age*age*r.w; p+=.25*sin(vec3(1.7,2.1,1.3)*(T*.6+r.y*20.))*min(1.,age*.5); float f=age/life; vC=tint(.33+hue-.2*f+.12*r.w); vA=(1.-f)*smoothstep(0.,.12,f)*(.5+1.3*r.z*r.z)*(.45+.5*bass+.7*kick); float sz=(.03+.05*r.x*r.x)*(.5+.5*grow); ${size} }`, 5);
  loose(high ? 2600 : 900, (a, b, i) => { ball(a, i); four(b, i); }, `${HEAD} void main(){ float t=boom*(.75+.5*r.x), go=1.-exp(-t*2.6); vec3 p=from+position*(1.2+4.2*r.y)*go*(.45+.55*grow); p.y-=.9*t*t*(.4+r.z); vA=step(boom,2.2)*exp(-t*1.7)*1.6*(.6+.4*sin(T*30.*r.w+r.x*9.)); vC=mix(tint(.12+hue+.4*r.w),vec3(1.),.25); float sz=(.05+.06*r.z)*(.5+.5*grow); ${size} }`, 7);
  loose(high ? 700 : 260, (a, b, i) => { a.set([(rnd() - 0.5) * 18, rnd() * 8.5 + 0.2, rnd() * 20 - 9], i * 3); four(b, i); }, `${HEAD} void main(){ vec3 p=position; p.y=mod(p.y+T*(.1+.25*r.x)-.2,8.6)+.2; p.xz+=.6*sin(vec2(.5,.37)*T+r.yz*20.); vC=tint(.2+hue+.32*r.w); vA=.35*(.5+.5*sin(T*2.*r.z+r.x*30.))*(1.+2.*kick); float sz=.05+.05*r.y; ${size} }`, 4);

  // ---- màn chiếu: cực quang trên biển đêm ----
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float T,kick,bass,mid,high,hue; uniform vec3 from; varying vec2 v;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.28+n(p*4.3+3.)*.17; }
vec3 tint(float x){ vec3 c=.5+.5*cos(6.2832*(x+vec3(.0,.33,.62))); return .03+c*c*(1.25-.25*c); }
vec3 sky(vec2 p){                                            // p.y: 0 ở chân trời, 1 ở mép trên
  vec3 c=mix(vec3(.012,.05,.09),vec3(.006,.008,.035),smoothstep(0.,.8,p.y));
  for(int i=0;i<${high ? 4 : 3};i++){ float k=float(i), t=T*(.05+.015*k);
    float x=p.x*(1.1+.35*k)+k*3.7, edge=.16+.13*k+.26*(fb(vec2(x*1.15-t,k*9.+t*.5))-.35)+.05*sin(x*3.+T*.25);
    float d=p.y-edge, ray=.45+.75*n(vec2(x*26.+6.*fb(vec2(x*3.,t)),t*3.))*n(vec2(x*9.-t*4.,k));
    float cur=smoothstep(-.015,.035,d)*exp(-max(d,0.)*(4.6-.4*k-1.*bass))*ray*smoothstep(.2,.75,fb(vec2(x*.9+t*2.,k*4.)) +.18);
    c+=cur*mix(tint(.48+hue-.05*k),tint(.17+hue),smoothstep(.02,.42,d))*(.62-.09*k)*(.45+.35*bass+.45*kick); }
  vec2 g=p*vec2(95.,60.); float s=h(floor(g)); c+=step(.985,s)*smoothstep(.4,.0,length(fract(g)-.5))*(.4+.6*sin(T*3.*s+s*90.))*smoothstep(.05,.3,p.y)*(.7+high);
  return c; }
void main(){ float hor=.34, a=${(SCREEN.w / SCREEN.h).toFixed(3)}; vec2 p=vec2((v.x-.5)*a,(v.y-hor)/(1.-hor)); vec3 c;
  if(p.y>0.) c=sky(p);
  else { float d=-p.y*(1.-hor)/hor, z=1./(d+.045); vec2 w=vec2(p.x*z*1.1,z*1.6);
    float r=fb(w*vec2(1.5,2.6)+vec2(T*.25,-T*.9))-.5, r2=n(w*vec2(5.,9.)+vec2(-T*.6,-T*2.2))-.5;
    vec2 q=vec2(p.x+(r*.2+r2*.05)*(.25+d),d*.62+(r*.28+r2*.12)*(.2+d)); c=sky(max(q,vec2(-9.,.004)))*(.62-.2*d);
    float fx=from.x/${(SCREEN.w).toFixed(1)}*a, gl=exp(-pow((p.x-fx+r*.35)*2.6,2.))*(.35+.65*smoothstep(-.05,.25,r+r2));   // ánh cá trên mặt nước
    c+=tint(.45+hue)*gl*(.07+.12*bass+.22*kick)*(1.-d*.5); c+=pow(max(0.,r2+r*.7),3.)*4.*tint(.5+hue)*(.2+high+.6*kick); }
  c+=exp(-abs(p.y)*22.)*tint(.47+hue)*(.05+.08*bass);
  gl_FragColor=vec4(c,1.); }`,
  }));
  sea.position.set(0, SCREEN.y, SCREEN.z + 0.006); all.add(sea);

  const P = new THREE.Vector3(), Q = new THREE.Vector3(), R = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Z = new THREE.Vector3(), Y = new THREE.Vector3();
  const W = [...WAYS.idle];
  let energy = 0, calm = 9;
  return {
    /** Có người tung kỹ năng: cá sáng lên; combo (n từ 3) thì bung pháo hạt. */
    flare(n) { energy = Math.min(1, energy + 0.35); if (n >= 3 && calm > 1.2) { calm = 0; energy = 1; U.boom.value = 0; } },
    /** t: giờ của phòng tính bằng giây; beat: nhịp đèn; video: đang có khung YouTube; px là cỡ khung hình */
    tick({ on, t, dt, beat, video, phone, still, height, ratio }) {
      all.visible = on;
      if (!on) return;
      const to = video ? WAYS[phone ? 'phone' : 'song'] : WAYS.idle, k = 1 - Math.exp(-dt * 1.1);
      for (let i = 0; i < 7; i++) W[i] += (to[i] - W[i]) * k;                              // đổi bài thì cá lượn sang đường mới, không nhảy chỗ
      energy *= Math.exp(-dt * 0.55); calm += dt; U.boom.value += dt;
      const pulse = Math.exp(-(beat % 1) * 5) * (beat % 4 < 1 ? 1 : 0.7);
      U.kick.value = still ? 0 : pulse * ((video ? 0.42 : 0.16) + 0.5 * energy);
      U.bass.value = 0.35 + 0.15 * sin(beat * PI / 8) + 0.45 * energy; U.high.value = 0.3 + 0.6 * energy; U.mid.value = 0.4;
      U.T.value = t; U.px.value.set(ratio, height * ratio * 0.5);
      U.way.value.set(W[0], W[1], W[2], W[3]); U.way2.value.set(W[4], W[5]); U.grow.value = W[6] / 2.75;
      U.hue.value = 0.05 * sin(t * 0.045) + 0.045 * sin(t * 0.13 + 1) - 0.03 + 0.22 * energy * sin(t * 2.2);
      path(W, t, P); path(W, t + 0.15, Q); path(W, t - 0.6, R);
      X.subVectors(Q, P).normalize(); R.subVectors(P, R).normalize();
      U.bend.value = Math.max(-0.2, Math.min(0.2, (R.x * X.z - R.z * X.x) * 0.7));        // thân cong theo khúc cua
      X.y *= 0.7; X.normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X);
      fish.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); fish.position.copy(P); fish.scale.setScalar(W[6]);
      U.from.value.copy(P); sea.visible = !video;
    },
  };
}
