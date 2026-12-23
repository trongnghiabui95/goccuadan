// Vẽ cảnh tĩnh của bể thành một bức tranh: dựng 3D thật nhiều chi tiết một lần, tô bóng khe, viền tối, miết cọ,
// chỉnh sáng tối rồi giữ lại làm nền. Nền vẫn nhớ độ sâu nên cá bơi khuất được sau san hô.
import { T } from './models.js';
import { U } from './scene.js';

const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const mat = (fragmentShader, uniforms, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const LIN = 'uniform sampler2D uD;uniform vec4 uCam;float lin(vec2 p){float z=texture2D(uD,p).r*2.-1.;return 2.*uCam.x*uCam.y/(uCam.y+uCam.x-z*(uCam.y-uCam.x));}vec3 wp(vec2 p){float d=lin(p);return vec3((p*2.-1.)*uCam.zw*d,uCamZ-d);}'.replace('uniform vec4 uCam;', 'uniform vec4 uCam;uniform float uCamZ;');
const val = () => ({ value: null });
const quad = new T.Mesh(tri, null), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);

const shade = mat(`precision highp float;varying vec2 v;uniform sampler2D uC;uniform vec2 uPx;uniform float uK;${LIN}
void main(){vec3 c=texture2D(uC,v).rgb;float d=lin(v),oc=0.,rim=0.,far=smoothstep(uCamZ*1.2,uCamZ+1100.,d);
float rot=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.28;
for(int i=0;i<24;i++){float a=rot+float(i)*2.4,r=sqrt((float(i)+.5)/24.);vec2 o=vec2(cos(a),sin(a))*r*46.*uK*uPx;float q=d-lin(v+o);oc+=smoothstep(2.,16.,q)*(1.-smoothstep(60.,210.,q));}
for(int i=0;i<8;i++){float a=float(i)*.785;float q=d-lin(v+vec2(cos(a),sin(a))*2.2*uK*uPx);rim=max(rim,smoothstep(8.,34.,q));}
oc=1.-oc/24.*1.25;c*=mix(oc,1.,far);c*=1.-.5*rim*(1.-far);
vec3 p=wp(v),n=normalize(cross(dFdx(p),dFdy(p)));gl_FragColor=vec4(c,clamp(n.y,0.,1.)*(1.-far));}`, { uC: val(), uD: val(), uPx: { value: new T.Vector2() }, uCam: { value: new T.Vector4() }, uCamZ: { value: 0 }, uK: { value: 1 } });
// miết cọ kiểu Kuwahara: lấy màu của góc phần tư phẳng nhất, giữ mép vật mà bỏ hạt vụn
const brush = mat(`precision highp float;varying vec2 v;uniform sampler2D uC;uniform vec2 uPx;uniform float uK;uniform vec3 uDark;
void main(){vec3 sum=vec3(0.);float ws=0.;for(int s=0;s<8;s++){float a0=float(s)*.7854;vec3 m=vec3(0.),q=vec3(0.);for(int i=0;i<10;i++){float f=float(i),r=sqrt((f+.5)/10.)*4.2,a=a0+(fract(f*.618)-.5)*1.1;vec3 c=texture2D(uC,v+vec2(cos(a),sin(a))*r*uK*uPx).rgb;m+=c;q+=c*c;}m/=10.;q=sqrt(abs(q/10.-m*m));float w=1./(1.+pow((q.r+q.g+q.b)*22.,5.));sum+=m*w;ws+=w;}vec3 best=sum/ws;
vec4 o=texture2D(uC,v);vec3 c=mix(o.rgb,best,.66);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.26);c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.55);
vec2 q=(v-vec2(.5,.48))*vec2(1.04,.96);float vg=smoothstep(.36,.84,length(q));c=mix(c,c*uDark,vg*.7);
c+=c*vec3(.62,.5,.26)*(1.-smoothstep(.04,.5,length((v-vec2(.5,.16))*vec2(.72,1.25))));
gl_FragColor=vec4(c,o.a);}`, { uC: val(), uPx: { value: new T.Vector2() }, uK: { value: 1 }, uDark: { value: new T.Color() } });
// nền sống: bức tranh cộng ánh nước chạy trên cát và đá, kèm độ sâu
const show = mat(`precision highp float;varying vec2 v;uniform sampler2D uC,uCau;uniform float uTime;uniform vec3 uSun;${LIN}
void main(){vec4 c=texture2D(uC,v);vec3 p=wp(v);float a=texture2D(uCau,p.xz*.0034+vec2(uTime*.017,uTime*.011)).a,b=texture2D(uCau,p.xz*.0027-vec2(uTime*.013,-uTime*.016)).a;
gl_FragColor=vec4(c.rgb+c.rgb*uSun*(a*.26+b*.26+a*b*.7)*c.a,1.);gl_FragDepth=texture2D(uD,v).r;}`, { uC: val(), uD: val(), uCau: U.uCau, uTime: U.uTime, uSun: { value: new T.Color() }, uCam: shade.uniforms.uCam, uCamZ: shade.uniforms.uCamZ }, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth });
export function canvasMesh() { const m = new T.Mesh(tri, show); m.frustumCulled = false; m.renderOrder = -10; return m; }

const flat = (w, h, depth) => { const t = new T.WebGLRenderTarget(w, h, { depthBuffer: !!depth, generateMipmaps: false }); if (depth) { t.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); } return t; };
// vẽ scene (đang có sẵn phần tĩnh, đèn, nền nước) với máy quay cam; trả về { tex, depth, free }
export function paint(renderer, scene, cam, L) {
  const w = renderer.domElement.width, h = renderer.domElement.height, shot = new T.FramebufferTexture(w, h), a = flat(w, h, true), b = flat(w, h), c = flat(w, h), k = Math.max(0.6, Math.sqrt(w * h) / 1000), tg = Math.tan(cam.fov * Math.PI / 360);
  shot.minFilter = shot.magFilter = T.LinearFilter; const cau = U.uCauK.value; U.uCauK.value = 0.25; renderer.shadowMap.needsUpdate = true;
  renderer.setRenderTarget(null); renderer.render(scene, cam); renderer.copyFramebufferToTexture(shot);
  renderer.setRenderTarget(a); renderer.render(scene, cam); U.uCauK.value = cau;
  const s = shade.uniforms; s.uCam.value.set(cam.near, cam.far, tg * cam.aspect, tg); s.uCamZ.value = cam.position.z; s.uC.value = shot; s.uD.value = a.depthTexture; s.uPx.value.set(1 / w, 1 / h); s.uK.value = k;
  quad.material = shade; renderer.setRenderTarget(b); renderer.render(qs, qc);
  const q = brush.uniforms; q.uC.value = b.texture; q.uPx.value.set(1 / w, 1 / h); q.uK.value = k; q.uDark.value.set(L.c).convertLinearToSRGB(); q.uDark.value.lerp(new T.Color(1, 1, 1), 0.25);
  quad.material = brush; renderer.setRenderTarget(c); renderer.render(qs, qc); renderer.setRenderTarget(null); shot.dispose(); b.dispose();
  return { tex: c.texture, depth: a.depthTexture, use() { show.uniforms.uC.value = c.texture; show.uniforms.uD.value = a.depthTexture; show.uniforms.uSun.value.set(L.sun); }, free() { a.depthTexture.dispose(); a.dispose(); c.dispose(); } };
}
// giữ lại thông số máy quay của bể đang chơi trong lúc vẽ ảnh thu nhỏ
export function shadeCam() { const s = shade.uniforms, a = s.uCam.value.clone(), z = s.uCamZ.value; return () => { s.uCam.value.copy(a); s.uCamZ.value = z; }; }
