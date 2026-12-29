// Mặt đất: một tấm duy nhất, shader trộn cỏ, đường và nền chuồng theo hai bản đồ mặt nạ.
import * as THREE from 'three';
import { N, TILE } from './data.js';
import { lit, SIZE } from './light.js';
const K = 4, M = N * K, BI = { 'thao-nguyen': 0, rung: 1, bang: 2, dam: 3 };
const mask = () => { const t = new THREE.DataTexture(new Uint8Array(M * M * 4), M, M, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; return t; };

export class Ground {
  constructor(T) {
    this.a = mask(); this.b = mask(); const u = { uA: { value: this.a }, uB: { value: this.b } }; for (const k of ['da', 'gach', 'go', 'co', 'cat', 'tuyet', 'bun']) u['t_' + k] = { value: T[k] };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uA, uB, t_da, t_gach, t_go, t_co, t_cat, t_tuyet, t_bun;
        float hh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `vec2 w = vWP.xz; float big = nn(w * .09), mid = nn(w * .55), fin = nn(w * 3.1);
        vec2 q = (w + (vec2(fin, nn(w * 3.1 + 40.)) - .5) * .16) / ${SIZE.toFixed(1)}; float ins = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
        vec4 A = texture2D(uA, q) * ins, B = texture2D(uB, (w + (vec2(mid, nn(w * 1.3 + 9.)) - .5) * .5) / ${SIZE.toFixed(1)}) * ins;
        vec3 g = mix(texture2D(t_co, w * .23).rgb, texture2D(t_co, w.yx * .061 + .3).rgb, .35); g *= mix(vec3(.84, .92, .74), vec3(1.12, 1.06, .92), big) * (.86 + .24 * mid);
        vec3 col = g; float ro = .96;
        float r = smoothstep(.35, .65, B.r + (fin - .5) * .3); col = mix(col, texture2D(t_cat, w * .2).rgb * (.86 + .26 * mid), r); col = mix(col, g * vec3(1.05, .95, .6), r * smoothstep(.62, .8, big * .5 + mid * .5) * .5);
        r = smoothstep(.35, .65, B.g); col = mix(col, mix(g * vec3(.72, .86, .62), texture2D(t_bun, w * .2).rgb * .62, smoothstep(.45, .75, mid) * .55), r);
        r = smoothstep(.35, .65, B.b); vec3 sn = texture2D(t_tuyet, w * .16).rgb * mix(vec3(.86, .92, 1.), vec3(1.), mid); col = mix(col, sn * .93, r); ro = mix(ro, .7, r);
        r = smoothstep(.35, .65, B.a); col = mix(col, texture2D(t_bun, w * .18).rgb * (.8 + .3 * mid), r);
        float p = max(A.r, max(A.g, A.b)); col *= 1. - .42 * smoothstep(.06, .5, p) * (1. - smoothstep(.5, .6, p)); // viền đất quanh đường
        r = smoothstep(.5, .55, A.r); vec3 st = texture2D(t_da, w * .25).rgb * (.86 + .22 * big); st *= mix(.8, 1., smoothstep(.55, .72, A.r)); col = mix(col, st, r); ro = mix(ro, .82, r);
        r = smoothstep(.5, .55, A.g); col = mix(col, texture2D(t_gach, w * .25).rgb * (.84 + .26 * big), r);
        r = smoothstep(.5, .55, A.b); col = mix(col, texture2D(t_go, w.yx * .25).rgb * (.86 + .22 * big), r);
        diffuseColor.rgb = col;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro;');
    };
    m.customProgramCacheKey = () => 'dat';
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2).translate(SIZE / 2, 0, SIZE / 2), lit(m, { key: 'dat' })); this.mesh.receiveShadow = true;
  }
  update(s) {
    const A = this.a.image.data, B = this.b.image.data; A.fill(0); B.fill(0);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const p = s.path[x + z * N]; if (p) for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) A[((z * K + j) * M + x * K + i) * 4 + p - 1] = 255; }
    for (const h of s.habitats) for (let j = 0; j < h.h * K; j++) for (let i = 0; i < h.w * K; i++) B[((h.z * K + j) * M + h.x * K + i) * 4 + BI[h.b]] = 255;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
export const wx = (t) => t * TILE;
