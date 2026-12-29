// Ánh sáng chung: bản đồ đèn đêm phủ lên mọi vật liệu, nên cả trăm ngọn đèn không tốn thêm đèn thật.
import * as THREE from 'three';
import { N, TILE } from './data.js';
import { uTime } from './creatures.js';

export const SIZE = N * TILE, uNight = { value: 0 };
const cv = document.createElement('canvas'); cv.width = cv.height = 512;
const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
const uLamp = { value: tex };

const OFF = 6, SPAN = SIZE + 24; // bản đồ đèn trùm cả sân trước cổng
export function paintLamps(list) { // [x, z, bán kính, độ sáng] theo mét
  const c = cv.getContext('2d'), k = 512 / SPAN; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.globalCompositeOperation = 'lighter';
  for (const [x0, z0, r, a, col = '255,190,96'] of list) { const x = x0 + OFF, z = z0 + OFF; const g = c.createRadialGradient(x * k, z * k, 0, x * k, z * k, r * k); for (const [q, v] of [[0, 1], [0.25, 0.62], [0.55, 0.22], [1, 0]]) g.addColorStop(q, `rgba(${col},${v * a})`); c.fillStyle = g; c.fillRect((x - r) * k, (z - r) * k, r * 2 * k, r * 2 * k); }
  tex.needsUpdate = true;
}

// Gắn đèn đêm (và gió) vào một vật liệu; giữ nguyên phần sửa shader đã có
export function lit(mat, { wind = 0, key = '', shade, leaf = 0 } = {}) {
  const old = mat.onBeforeCompile, ck = mat.customProgramCacheKey?.();
  mat.onBeforeCompile = (s, r) => {
    old?.call(mat, s, r); Object.assign(s.uniforms, { uNight, uLamp, uT: uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${s.vertexShader.includes('uniform float uT') ? '' : 'uniform float uT;'}`)
      .replace('#include <project_vertex>', `vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wq = instanceMatrix * wq;\n#endif\n wq = modelMatrix * wq;
      ${wind ? `{ float hh = max(0., transformed.y); float sw = (sin(uT * 1.5 + wq.x * .35 + wq.z * .22) + .5 * sin(uT * 3.7 + wq.x * 1.3 + wq.z)) * ${wind.toFixed(4)} * hh * hh; transformed.x += sw; transformed.z += sw * .6; wq.x += sw; }` : ''} vWP = wq.xyz;\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform sampler2D uLamp; uniform float uNight;`)
      .replace('#include <opaque_fragment>', `{ vec2 lq = (vWP.xz + ${OFF.toFixed(1)}) / ${SPAN.toFixed(1)}; vec3 lp = texture2D(uLamp, lq).rgb * step(0., lq.x) * step(lq.x, 1.) * step(0., lq.y) * step(lq.y, 1.); outgoingLight += diffuseColor.rgb / (1. + 1.5 * diffuseColor.rgb) * lp * (uNight * 2.0 * exp(-max(0., vWP.y - 1.5) * .28)); }\n${shade ?? ''}\n#include <opaque_fragment>`);
    // Lá mỏng: hai mặt nhận nắng như nhau, có chút ánh sáng xuyên qua
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `normal = normalize(mix(normalize(vNormal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), ${leaf.toFixed(2)}));`);
  };
  mat.customProgramCacheKey = () => `lit|${key}|${wind}|${leaf}|${old && ck ? ck : ''}`;
  return mat;
}

// Mốc màu trời theo giờ
const K = [
  // giờ, nắng, cường độ, trời, đất, cường độ, nền trời, đêm
  [0, '#a9bcff', 1.25, '#7f96d8', '#3a4460', 1.75, '#26345c', 1], [5, '#a9bcff', 1.25, '#7f96d8', '#3a4460', 1.75, '#26345c', 1],
  [6.4, '#ffb27a', 1.8, '#cdbfd6', '#7a6448', 1.0, '#eec4a4', 0.35], [7.6, '#ffc98c', 3.1, '#dfd9de', '#8f7d50', 1.15, '#e6d3bd', 0], [10.2, '#fff0d2', 3.4, '#cfe2ff', '#8d8458', 1.25, '#b7dcf2', 0], [14.8, '#ffeccb', 3.3, '#cfe2ff', '#8d8458', 1.25, '#b7dcf2', 0], [16.6, '#ffc885', 3.1, '#dfd6da', '#8f7a4c', 1.15, '#ecd2b0', 0],
  [17.8, '#ffa35e', 2.6, '#d9bcc4', '#7a6048', 1.05, '#f2b48c', 0.35], [19.2, '#a9bcff', 1.25, '#7f96d8', '#3a4460', 1.75, '#26345c', 1], [24, '#a9bcff', 1.25, '#7f96d8', '#3a4460', 1.75, '#26345c', 1],
];
const A = new THREE.Color(), B = new THREE.Color();
export class Sky {
  constructor(scene, shadow = 2048) {
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadow, shadow); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05; this.sun.shadow.intensity = 0.88;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.bg = new THREE.Color(); scene.background = this.bg; scene.fog = new THREE.Fog('#fff', 120, 330); this.fog = scene.fog; scene.add(this.sun, this.sun.target, this.hemi);
    // vòm trời: chân trời cùng màu sương, lên cao xanh dần, có mây trôi, đêm có sao
    this.u = { lo: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, uT: uTime, uNight };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(390, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; uniform vec3 lo, hi; uniform float uT, uNight; float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec3 q = normalize(d); float y = max(q.y, 0.); vec3 c = mix(lo, hi, smoothstep(0., .42, y)); vec2 p = q.xz / (y + .16) * 1.5 + uT * .006; float k = n(p) * .55 + n(p * 2.3 + 7.) * .28 + n(p * 5.1) * .17; k = smoothstep(.52, .74, k) * smoothstep(.02, .14, y); c = mix(c, mix(vec3(1.), lo, .25) * mix(1., .28, uNight), k * mix(.85, .4, uNight)); vec2 s = floor(q.xz / (y + .3) * 90.); c += step(.9965, h(s)) * uNight * uNight * smoothstep(.04, .2, y) * (1. - k) * .8; gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -1; scene.add(this.dome);
  }
  update(hour, target, dist) {
    let i = 0; while (K[i + 1][0] < hour) i++; const a = K[i], b = K[i + 1], t = (hour - a[0]) / (b[0] - a[0]), mix = (out, j) => out.copy(A.set(a[j])).lerp(B.set(b[j]), t), num = (j) => a[j] + (b[j] - a[j]) * t;
    mix(this.sun.color, 1); this.sun.intensity = num(2); mix(this.hemi.color, 3); mix(this.hemi.groundColor, 4); this.hemi.intensity = num(5); mix(this.bg, 6); this.fog.color.copy(this.bg); uNight.value = num(7); this.u.lo.value.copy(this.bg); this.u.hi.value.set('#3f8fe0').lerp(B.set('#0b1330'), Math.min(1, uNight.value * 1.15)).lerp(this.bg, 0.12); this.dome.position.set(target.x, -4, target.z);
    const day = hour > 5.7 && hour < 18.6, q = day ? (hour - 5.7) / 12.9 : 0.36, az = Math.PI * q, el = day ? 0.26 + Math.sin(q * Math.PI) * 0.7 : 0.85;
    const d = Math.min(95, 16 + dist * 1.05), c = this.sun.shadow.camera; if (Math.abs(c.right - d) > d * 0.06) { c.left = -d; c.right = d; c.top = d; c.bottom = -d; c.near = 1; c.far = 260; c.updateProjectionMatrix(); }
    // làm tròn tâm bóng theo điểm ảnh để bóng không rung khi kéo máy quay
    const px = 2 * d / this.sun.shadow.mapSize.x * 8, tx = Math.round(target.x / px) * px, tz = Math.round(target.z / px) * px;
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx + Math.cos(az) * Math.cos(el) * 120, Math.sin(el) * 120, tz + 0.45 * Math.cos(el) * 120);
  }
}
