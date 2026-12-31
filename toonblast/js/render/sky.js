// Céu de fim de tarde: degradê pintado, sol com raios, nuvens 3D, mar,
// serra em camadas, morros e balões de passeio.
import * as THREE from 'three';
import { Batch, blob, surf, lathe, sph, cyl, rbox, mk, crease } from './geo.js';
import { toon, outline, MAT, U } from './toon.js';
import { PAT } from './patterns.js';
import { waterMat } from '../world/water.js';
import { flipG, dbl } from '../world/build.js';
import { TAU, rng } from '../core/util.js';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.62, 0.6).normalize();
const DISC = new THREE.Vector3(-0.62, 0.17, 0.78).normalize();

export class Sky {
  constructor(q) {
    const g = (this.group = new THREE.Group());
    const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uTime: U.uTime, uD: { value: DISC } }, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 vD;uniform float uTime;uniform vec3 uD;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(vD);float y=d.y;float s=max(0.,dot(d,uD));vec3 top=vec3(.07,.42,.80),mid=vec3(.22,.74,.86),low=vec3(1.,.70,.50),pink=vec3(1.,.50,.56);
y+=(n(vec2(atan(d.z,d.x)*6.,y*9.))-.5)*.05;vec3 c=mix(low,pink,smoothstep(.0,.12,y));c=mix(c,vec3(.98,.76,.66),smoothstep(.09,.2,y));c=mix(c,mid,smoothstep(.15,.42,y));c=mix(c,top,smoothstep(.4,.95,y));
c+=vec3(1.,.55,.2)*pow(s,6.)*.34;vec3 r=normalize(cross(uD,vec3(0,1,0))),u=cross(r,uD);float a=atan(dot(d,u),dot(d,r));float ry=smoothstep(.35,.42,fract(a/6.2831*18.+uTime*.012))*smoothstep(1.,.93,fract(a/6.2831*18.+uTime*.012));c+=vec3(1.,.72,.35)*ry*pow(s,10.)*.20;
float ds=acos(clamp(s,0.,1.));c=mix(c,vec3(1.,.84,.45),smoothstep(.135,.128,ds)*.55);c=mix(c,vec3(1.,.93,.62),smoothstep(.098,.092,ds));c=mix(c,vec3(1.,.99,.86),smoothstep(.078,.07,ds));
float az=atan(d.z,d.x);vec2 q=vec2(az*2.4+d.y*3.,d.y*20.);q.y+=(n(vec2(az*3.,2.))-.5)*3.;float st=n(q+vec2(uTime*.006,0.))*.62+n(q*vec2(3.1,1.9)+9.)*.38;st*=.55+.6*n(vec2(az*1.7,d.y*4.)+3.);st=smoothstep(.50,.60,st)*smoothstep(.07,.17,d.y)*smoothstep(.66,.34,d.y);c=mix(c,mix(vec3(1.,.95,.90),vec3(1.,.80,.74),smoothstep(.3,.1,d.y)),st*.42);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); dome.frustumCulled = false; dome.renderOrder = -10; g.add(dome);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 640, 60, 30), waterMat({ sea: 1 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.74, 64 + 320); sea.renderOrder = 2; g.add(sea);
    this.land(g); this.clouds(g, q); this.balloons(g);
  }
  land(g) {
    const b = new Batch(), r = rng(5);
    // chão externo e morros
    const gy = (x, z) => { const e = Math.max(0, Math.abs(x) - 106, -z - 84); return -0.2 + Math.min(26, e * e * 0.0024) * (0.65 + 0.35 * Math.sin(x * 0.031 + z * 0.043)); };
    for (const [x0, x1, z0, z1, nx, nz] of [[-420, 420, -420, -76, 46, 22], [-420, -90, -76, 66, 18, 10], [90, 420, -76, 66, 18, 10]]) b.add(flipG(surf((a, c) => { const x = x0 + (x1 - x0) * a, z = z0 + (z1 - z0) * c; return [x, gy(x, z) * (z > 20 ? Math.max(0, 1 - (z - 20) / 46) : 1) - (z > 60 ? 1.6 : 0), z]; }, nx, nz)), '#7ed067', { pat: PAT.GRASS, uv: 9 });
    for (let i = 0; i < 95; i++) { const s = i % 3, x = s === 0 ? r.r(-300, 300) : (s === 1 ? -1 : 1) * r.r(114, 300), z = s === 0 ? -r.r(90, 270) : r.r(-90, 34), k = r.r(2.2, 5); if (s && z > 20) continue; b.add(blob(1, 1, 0.16, i % 5), ['#4fbf5f', '#69cf62', '#3aa86a', '#ffb347', '#ff9ac4'][i % 5 > 2 ? (i % 7 ? 1 : i % 5) : i % 5], { p: [x, gy(x, z) + k * 0.9, z], s: [k, k * 1.1, k], pat: PAT.LEAF, uv: 3, shade: [0.7, 1.08] }); }
    const m1 = new THREE.Mesh(b.build(), (this.mat = toon({ pat: true }))); g.add(m1, new THREE.Mesh(m1.geometry, (this.ol = outline({ max: 0.6 }))));
    // serra: picos facetados com neve, em três planos
    const B = new Batch(); const peak = (x, z, R, H, col, sn, sd) => { const q = rng(sd), ph = q() * 9; B.add(crease(flipG(surf((a, c) => { const t = a * TAU, k = c, rad = R * k * (1 + 0.16 * Math.sin(t * 3 + ph) + 0.08 * Math.sin(t * 7 + ph * 2)); return [Math.cos(t) * rad, H * (1 - k) ** 1.22 * (1 + 0.05 * Math.sin(t * 5 + ph)) , Math.sin(t) * rad]; }, 22, 9)), 0.93), col, { p: [x, -8, z], pat: PAT.BRUSH, uv: 38, colorFn: (px, py) => (py > H * (0.66 + 0.06 * Math.sin(px * 0.9)) ? sn : py > H * 0.4 ? col[1] : col[0]) }); };
    for (let i = 0; i < 9; i++) peak(-330 + i * 82 + r.r(-18, 18), -330 - (i % 2) * 40, r.r(70, 105), r.r(85, 150), ['#6a6fc9', '#8a86dd'], '#fff1ec', i + 1); for (let i = 0; i < 9; i++) peak(-300 + i * 76 + r.r(-14, 14), -245 - (i % 2) * 20, r.r(46, 70), r.r(40, 74), ['#4a9d8c', '#6fbf9a'], '#a8dcae', i + 30); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) peak(s * (270 + r.r(0, 40)), -150 + i * 62, r.r(50, 72), r.r(44, 80) * (1 - i * 0.16), ['#5a8fbf', '#82aedb'], '#d9ecff', i + 50 + s);
    const m2 = new THREE.Mesh(B.build(), toon({ pat: true })); g.add(m2);
  }
  clouds(g, q) {
    const geo = new Batch().add(sph(1, q.i > 1 ? 18 : 12, q.i > 1 ? 12 : 8), '#ffffff', { shade: [0.0 + 0.86, 1.04] }).build(), r = rng(21), L = []; this.cl = [];
    const n = q.i > 1 ? 15 : 11; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r.r(-0.12, 0.12), R = r.r(300, 470), k = r.r(16, 30), y = r.r(74, 150), c = { a, R, y, k, p: [] }; const m = 6 + r.i(0, 3); for (let j = 0; j < m; j++) { const u = (j / (m - 1)) * 2 - 1, s = k * (0.95 - 0.55 * Math.abs(u) ** 1.4) * r.r(0.8, 1.1); c.p.push([u * k * 2.1, s * 0.55 + r.r(0, k * 0.16), r.r(-0.4, 0.4) * k, s]); } for (let j = 0; j < 2; j++) c.p.push([r.r(-0.6, 0.6) * k, k * r.r(0.85, 1.1), r.r(-0.3, 0.3) * k, k * r.r(0.5, 0.7)]); this.cl.push(c); L.push(...c.p); }
    this.cm = new THREE.InstancedMesh(geo, (this.cmat = toon({ noFog: true, plight: false, rim: 0 })), L.length); this.cm.frustumCulled = false; this.cmat.uniforms.uTint.value.setRGB(1.05, 1.02, 1.02); g.add(this.cm); this.co = new THREE.InstancedMesh(geo, outline({ max: 2, w: 1.1 }), L.length); this.co.frustumCulled = false; this.co.material.uniforms.uFogR = { value: new THREE.Vector2(1e5, 2e5) }; this.co.material.uniforms.uOut.value.setRGB(0.62, 0.36, 0.52); this.co.material.uniforms.uOutA.value = 1; g.add(this.co); this.step(0);
  }
  balloons(g) {
    this.bl = []; const C = [['#ff5a5f', '#fff3df'], ['#3fc9c0', '#ffd23f'], ['#8b5cf6', '#ff9ac4'], ['#ff8a3d', '#fff3df'], ['#2f8bff', '#ffd23f']];
    const mt = toon({ plight: false }), ol = outline({ max: 0.4 });
    C.forEach(([a, c], i) => { const b = new Batch(); b.add(lathe([[0, 0], [1.1, 0], [1.6, 0.8], [3.6, 3.4], [4.7, 6.2], [4.4, 8.6], [3, 10.6], [1.4, 11.5], [0, 11.7]], 24, 0.2), a, { mat: MAT.GLOSS, colorFn: (x, y, z) => (y > 5.6 && y < 7 ? '#fff' : Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 12 + 0.01) % 2 ? c : a) }); b.add(rbox(1.7, 1.2, 1.7, 0.2), '#c98548', { p: [0, -2.6, 0] }); b.add(rbox(1.9, 0.22, 1.9, 0.1), '#8a5a35', { p: [0, -2, 0] }); for (const s of [-1, 1]) for (const t of [-1, 1]) b.add(cyl(0.05, 0.05, 2.3, 6), '#4a3478', { p: [s * 0.78, -0.95, t * 0.78] }); const geo = b.build(), G = new THREE.Group(); G.add(new THREE.Mesh(geo, mt), new THREE.Mesh(geo, ol)); g.add(G); const an = [0.6, 2.4, 3.7, 4.6, 5.6][i]; this.bl.push({ G, a: an, R: 120 + i * 24, y: 36 + (i % 3) * 13, s: 1.1 + (i % 2) * 0.4 }); });
  }
  step(t) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), K = new THREE.Vector3(); let i = 0;
    for (const c of this.cl) { const a = c.a + t * 0.0016, cx = Math.cos(a) * c.R, cz = Math.sin(a) * c.R, rx = -Math.sin(a), rz = Math.cos(a); for (const p of c.p) { M.compose(V.set(cx + rx * p[0] + Math.cos(a) * p[2], c.y + p[1], cz + rz * p[0] + Math.sin(a) * p[2]), Q, K.set(p[3], p[3] * 0.82, p[3])); this.cm.setMatrixAt(i, M); this.co.setMatrixAt(i, M); i++; } }
    this.cm.instanceMatrix.needsUpdate = this.co.instanceMatrix.needsUpdate = true;
  }
  update(dt) { const t = U.uTime.value; if ((this.ct = (this.ct || 0) + dt) > 0.25) { this.step(t); this.ct = 0; } for (const b of this.bl) { const a = b.a + t * 0.004; b.G.position.set(Math.cos(a) * b.R, b.y + Math.sin(t * 0.4 + b.a * 3) * 1.6, Math.sin(a) * b.R); b.G.rotation.y = t * 0.08 + b.a; b.G.rotation.z = Math.sin(t * 0.5 + b.a) * 0.04; b.G.scale.setScalar(b.s); } }
}
void mk; void crease; void dbl;
