// Hiệu ứng quanh người tung kỹ năng: vòng phép trên sàn, dải sáng, hạt. Mọi hiệu ứng đang chạy được vẽ gộp,
// nên cả phòng cùng tung chiêu vẫn chỉ tốn ba lệnh vẽ. Chuyển động tính hết trong shader.
import * as THREE from 'three';
import { SKILLS } from './skills.js';

const COLORS = [['#19b8ff', '#5dffe0'], ['#2dff7a', '#d8ff5a'], ['#ff4a14', '#ffc24a'], ['#ff2fb4', '#8a4dff'], ['#ffa51f', '#fff0a8'], ['#4a6bff', '#bfe4ff']];
const TAIL = 0.7;                                            // giây hiệu ứng còn nán lại sau khi diễn xong

const COMMON = `
attribute vec4 iPos, iInfo;                                  // chỗ đứng + hướng mặt; loại, giây đã chạy, số giây diễn, số ngẫu nhiên
attribute vec3 iA, iB;
uniform float px;
varying vec3 vC; varying float vA;
const float P=6.28318;
float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
bool is(float k){ return abs(iInfo.x-k)<.5; }
float shown(float a){ return ease(iInfo.y/a)*(1.-ease((iInfo.y-iInfo.z)/${TAIL.toFixed(2)})); }
vec3 place(vec3 p){ float c=cos(iPos.w),s=sin(iPos.w); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)+iPos.xyz; }
vec3 glide(float t){ float a=-ease(t/iInfo.z)*P; return vec3(.6*(1.-cos(a)),0.,.6*sin(a)); }        // khớp đường đi của chiêu lướt lùi
vec3 hoop(float t,float b){                                                                       // vòng lửa quanh cú lộn
  float air=clamp((t/iInfo.z-.25)/.5,0.,1.), a=ease((t/iInfo.z-.27)/.46)*P+b;
  return vec3(.98*sin(a),1.+3.*air*(1.-air)+1.12*cos(a),.62*sin(a));
}
`;
const FLOOR_V = COMMON + `
varying vec2 vP; varying vec4 vI; varying vec3 vB;
void main(){ float t=iInfo.y, k=ease(t/.28), grow=k*(1.+.25*sin(k*3.14159)); vP=position.xz*1.9; vI=iInfo; vC=iA; vB=iB; vA=shown(.12);
  vec3 at=is(3.)?glide(min(t,iInfo.z)):vec3(0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(place(at+vec3(position.x*1.9*grow,.03,position.z*1.9*grow)),1.); }`;
const FLOOR_F = `
varying vec2 vP; varying vec4 vI; varying vec3 vC,vB; varying float vA;
const float P=6.28318;
float line(float d,float w){ float f=fwidth(d)+.004; return 1.-smoothstep(w,w+f*1.5,abs(d)); }
float poly(vec2 p,float n,float a){ float g=atan(p.y,p.x)+a, s=P/n; return cos(floor(.5+g/s)*s-g)*length(p); }
void main(){
  float r=length(vP), g=atan(vP.y,vP.x), t=vI.y, k=vI.x, n=k<.5?3.:k<1.5?4.:k<2.5?5.:k<3.5?3.:k<4.5?6.:4.;
  float m=line(r-1.12,.022)+.7*line(r-.96,.008)+.7*line(r-.52,.012);
  m+=.8*line(poly(vP,n,t*1.6)-.96*cos(P/n*.5),.011)*step(r,.98)+.8*line(poly(vP,n,-t*1.6+P/n*.5)-.96*cos(P/n*.5),.011)*step(r,.98);
  m+=.8*step(.975,r)*step(r,1.1)*step(.72,fract(g/P*36.+t*1.1));                                     // vạch khắc chạy quanh
  float glow=exp(-r*r*2.2)*.2+exp(-abs(r-1.12)*9.)*.22;
  float s=(k>.5&&k<1.5)?t-.95:t-.1, w=0.;                                                          // sóng xung kích; bật nhảy thì nổ lúc chạm đất
  if(s>0.){ float R=1.9*(1.-exp(-s*4.)); w=exp(-abs(r-R)*(k>.5&&k<1.5?13.:20.))*exp(-s*3.2)*((k>.5&&k<1.5)?2.4:1.); }
  float a=((m*.85+glow)*vA+w)*(1.-smoothstep(1.6,1.88,r));
  gl_FragColor=vec4(mix(vC,vB,clamp(m*.55+w*.4,0.,1.)),a*.75);
}`;
const RIB_V = COMMON + `
attribute vec3 seg;                                          // chỗ trên dải (0..1), mép trái phải, số thứ tự dải (0..1)
varying float vE;
vec3 way(float s){
  float t=iInfo.y, r=seg.z, a=r*P;
  if(is(0.)) return vec3(cos(a+s*6.5+t*9.),0.,sin(a+s*6.5+t*9.))*(.38+.5*s+.06*sin(t*7.+a))+vec3(0.,.05+2.25*s*ease(t/.5),0.);
  if(is(1.)) return vec3(cos(a)*(.5+.1*s),max(.02,(t-.34)*4.2*(.75+.5*fract(r*7.3))-1.5*(1.-s)),sin(a)*(.5+.1*s));
  if(is(2.)) return hoop(t,(r<.5?0.:P*.5)-s*2.7)+vec3((fract(r*5.7)-.5)*.42,0.,0.)*(1.-.4*s);
  if(is(3.)) return glide(max(0.,min(t,iInfo.z)-s*.85))+vec3((fract(r*3.7)-.5)*.4,.06+1.62*r+.05*sin(s*9.+t*6.+a),-.12);
  if(is(4.)){                                                                                    // đôi cánh ánh sáng
    float side=r<.5?-1.:1., k=fract(r*2.), open=shown(.45), beat=.16*sin(t*P*2.)*open;
    float ang=mix(-.55,1.12,k)*mix(.3,1.,open)+beat*(.5+k), L=(1.05+.75*sin(k*2.4+.25))*open;
    vec2 d=vec2(cos(ang),sin(ang)); 
    return vec3(side*(.1+d.x*L*s),1.32+d.y*L*s+.34*s*(1.-s)*2.-.42*s*s*s,-.2-.35*s*s);
  }
  float e=sin(s*3.14159), z=floor(t*22.);                                                       // tia điện nối hai tay
  float j=fract(sin(dot(vec2(floor(s*17.),z+r*31.),vec2(12.99,78.23)))*43758.5)-.5;
  return vec3((s-.5)*3.5*shown(.3),1.42+.3*sin(s*8.-t*13.8+a*.5)*(.4+e)+j*.3*e*step(.35,r),.1+.22*sin(a+s*5.+t*8.)*e);
}
void main(){
  float t=iInfo.y, s=seg.x, r=seg.z, w=.03, a=shown(.18);
  vec4 p=viewMatrix*vec4(place(way(s)),1.), q=viewMatrix*vec4(place(way(s+.012)),1.);
  if(is(0.)){ a*=sin(s*3.14159)*.8*(.45+.55*fract(r*7.3)); w=.024; }
  else if(is(1.)) a=smoothstep(.34,.44,t)*(1.-smoothstep(.8,1.25,t))*s*1.2;
  else if(is(2.)){ a=smoothstep(.3,.5,t)*(1.-smoothstep(1.15,1.6,t))*(1.-s)*1.2; w=.055*(1.-s)+.008; }
  else if(is(3.)){ a*=(1.-s)*1.15; w=.028; }
  else if(is(4.)){ a*=(1.-s*s*.8)*.62; w=.085*sin(min(1.,s*1.1+.08)*2.9)+.006; }
  else { a*=(.3+.6*sin(s*3.14159))*(.4+.6*fract(r*5.3)); w=.022; }
  vec3 d=q.xyz-p.xyz; d=length(d)>1e-5?normalize(d):vec3(0.,1.,0.); vec3 n=cross(d,normalize(p.xyz)); n=length(n)>1e-4?normalize(n):vec3(1.,0.,0.);
  p.xyz+=n*seg.y*w; vE=seg.y; vA=a; vC=mix(iB,iA,is(4.)?s:.25+.75*s);
  gl_Position=projectionMatrix*p; if(a<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
const RIB_F = `varying vec3 vC; varying float vA,vE; void main(){ float e=clamp(1.-abs(vE),0.,1.); gl_FragColor=vec4(mix(vC,vec3(1.),e*e*e*e*e*.22)*1.15,max(vA,0.)*e*sqrt(e)); }`;
const DOT_V = COMMON + `
attribute vec4 seed;
void main(){
  float t=iInfo.y, D=iInfo.z; vec4 r=fract(seed+iInfo.w); vec3 p; float a=shown(.2), g=r.y*P, size=.028+.04*r.w*r.w;
  if(is(0.)){ float y=fract(r.x+t*.85); g+=t*(10.-4.*y); p=vec3(cos(g),0.,sin(g))*(.4+.62*y+.25*r.z)+vec3(0.,2.5*y,0.); a*=sin(y*3.14159); }
  else if(is(1.)){ float s=t-.93; p=vec3(cos(g),0.,sin(g))*(.25+(1.1+1.1*r.z)*(1.-exp(-max(s,0.)*3.4))); p.y=max(.03,(1.2+3.2*r.x)*max(s,0.)-4.6*s*s); a=step(0.,s)*(1.-ease(s/1.05))*1.4; }
  else if(is(2.)){ float b=.42+.75*r.x, s=t-b; p=hoop(b,r.y<.5?0.:P*.5); vec3 o=normalize(p-vec3(0.,1.5,0.)+.01); p+=(o*(.5+r.z)+(r.wzx-.5)*.8)*max(s,0.); p.y=max(.03,p.y-1.9*s*s); a=step(0.,s)*(1.-ease(s/.8))*1.4; }
  else if(is(3.)){ float b=r.x*D, s=t-b; p=glide(b)+vec3((r.y-.5)*.5,.04+1.5*r.z*r.z+.55*max(s,0.),(r.w-.5)*.5); a=step(0.,s)*(1.-ease(s/.9))*1.2; }
  else if(is(4.)){ float y=fract(r.x+t*.42); p=vec3(cos(g),0.,sin(g))*(.25+1.05*sqrt(r.z))+vec3(sin(t*2.+g)*.1,3.1*y,0.); a*=sin(y*3.14159)*(.5+.5*sin(t*9.+g*5.)); }
  else { float z=floor(t*14.+r.y*9.), j=fract(sin(z*12.9+r.x*78.2)*43758.5), x=fract(r.x+j)-.5; p=vec3(x*3.7,1.42+.3*sin((x+.5)*8.-t*13.8)+(r.z-.5)*.75,(r.w-.5)*.7); a*=step(.35,j)*(1.-fract(t*14.+r.y*9.)); }
  vC=mix(iA,iB,r.w)*1.35; vA=a; vec4 m=viewMatrix*vec4(place(p),1.); gl_Position=projectionMatrix*m;
  gl_PointSize=a<.01?0.:clamp(px*size*projectionMatrix[1][1]/gl_Position.w,1.5,40.); if(a<.01) gl_Position=vec4(2.,2.,2.,1.);
}`;
const DOT_F = `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float e=1.-d; gl_FragColor=vec4(mix(vC,vec3(1.),e*e*e*e*.5),max(vA,0.)*e*e*1.2); }`;

export function buildFx(scene, high) {
  const MAX = high ? 24 : 14, STRIPS = high ? 14 : 10, SEGS = high ? 44 : 26, DOTS = high ? 190 : 80;
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  const all = [pos, info, A, B]; for (const a of all) a.setUsage(THREE.DynamicDrawUsage);
  const U = { px: { value: 400 } }, geos = [];
  const make = (geo, vertexShader, fragmentShader, Type = THREE.Mesh) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setAttribute('iPos', pos); g.setAttribute('iInfo', info); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 0;
    const o = new Type(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    o.frustumCulled = false; o.visible = false; o.renderOrder = 3; scene.add(o); geos.push(o); return g;
  };
  make(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), FLOOR_V, FLOOR_F);
  const rib = new THREE.BufferGeometry(), seg = [], idx = [];
  for (let i = 0; i < STRIPS; i++) for (let j = 0; j <= SEGS; j++) {
    const n = seg.length / 3; seg.push(j / SEGS, -1, (i + 0.5) / STRIPS, j / SEGS, 1, (i + 0.5) / STRIPS);
    if (j < SEGS) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  rib.setAttribute('seg', new THREE.Float32BufferAttribute(seg, 3)); rib.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(seg.length), 3)); rib.setIndex(idx);
  make(rib, RIB_V, RIB_F);
  const dots = new THREE.BufferGeometry();
  dots.setAttribute('seed', new THREE.Float32BufferAttribute(Float32Array.from({ length: DOTS * 4 }, Math.random), 4)); dots.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DOTS * 3), 3));
  const dotGeo = make(dots, DOT_V, DOT_F, THREE.Points);

  const live = [], C = COLORS.map((c) => c.map((x) => new THREE.Color(x)));
  return {
    /** root: khối của người tung, hiệu ứng đi theo người đó; quá nhiều thì bỏ cái cũ nhất. */
    cast(root, id) { const kind = SKILLS.findIndex((s) => s[0] === id); if (live.length === MAX) live.shift(); live.push({ root, kind, t: 0, end: SKILLS[kind][2], seed: Math.random() }); },
    /** Máy yếu: bớt hạt. */
    lighten() { dotGeo.setDrawRange(0, DOTS / 3); },
    drop(root) { for (let i = live.length; i--;) if (live[i].root === root) live.splice(i, 1); },
    tick(dt, height, ratio) {
      for (let i = live.length; i--;) if ((live[i].t += dt) > live[i].end + TAIL) live.splice(i, 1);
      const n = live.length; for (const o of geos) { o.visible = n > 0; o.geometry.instanceCount = n; }
      if (!n) return;
      U.px.value = height * ratio;
      live.forEach((f, i) => { const p = f.root.position; pos.setXYZW(i, p.x, p.y, p.z, f.root.rotation.y); info.setXYZW(i, f.kind, f.t, f.end, f.seed); C[f.kind][0].toArray(A.array, i * 3); C[f.kind][1].toArray(B.array, i * 3); });
      for (const a of all) a.needsUpdate = true;
    },
  };
}
