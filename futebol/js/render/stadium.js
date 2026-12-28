// Estádio: gramado (shader), arquibancadas, torcida instanciada, cobertura,
// refletores, placas de LED, gols com rede física, bandeirinhas e entorno.
import * as THREE from 'three';
import { Rng, clamp, lerp, hashStr, TAU } from '../util.js';
import { F } from '../sim/ball.js';
import { netTexture, crowdTexture, adsTexture, seatTexture, noiseTexture, skylineTexture, glowTexture, bannerTexture, SKIN } from './textures.js';
import { stadPatch, stad } from './shade.js';

let shared = null;
const res = () => shared || (shared = { noise: noiseTexture(), crowd: crowdTexture(), net: netTexture(), glow: glowTexture() });

// ---------- gramado ----------
const PITCH_GLSL = /* glsl */ `
uniform sampler2D uNoise; uniform vec4 uPitch; uniform float uPud; uniform vec3 uSky; uniform float uTime;
float pRough=.95; float pPud=0.;
float bx(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return abs(length(max(d,0.))+min(max(d.x,d.y),0.));}
vec3 pitchColor(vec2 p){
  float wet=uPitch.x, snow=uPitch.y, mow=uPitch.z;
  vec3 n1=texture2D(uNoise,p*.83).rgb, n2=texture2D(uNoise,p*.031+.3).rgb, n3=texture2D(uNoise,p*.17).rgb;
  float fine=mix(.5,n1.r,clamp(1.6-fwidth(p.x)*7.,0.,1.));
  vec3 g=mix(vec3(.034,.112,.016),vec3(.078,.205,.032),fine*.55+n2.g*.3+n3.g*.15);
  vec2 aw=fwidth(p);
  float inF=step(abs(p.x),F_L+2.5)*step(abs(p.y),F_W+2.5);
  float b;
  float ax=clamp((abs(fract(p.x/10.5+.25)-.5)-.25)/max(aw.x/10.5,.012)+.5,0.,1.);
  float az=clamp((abs(fract(p.y/9.714+.0)-.5)-.25)/max(aw.y/9.714,.012)+.5,0.,1.);
  if(mow<.5) b=ax;
  else if(mow<1.5) b=ax*(1.-az)+az*(1.-ax);
  else { float r=length(p); b=clamp((abs(fract(r/11.)-.5)-.25)/max(fwidth(r)/11.,.012)+.5,0.,1.); }
  g*=mix(1.,mix(.8,1.22,b),inF);
  g.r*=mix(1.,mix(.94,1.06,b),inF);
  // desgaste nas pequenas áreas e no meio-campo
  vec2 q=vec2(abs(p.x)-47.6,p.y);
  float wear=exp(-dot(q*vec2(.27,.2),q*vec2(.27,.2)))*.75+exp(-dot(p,p)*.03)*.35+exp(-pow(abs(abs(p.y)-34.8),2.)*2.)*.25*step(abs(p.x),50.);
  g=mix(g,vec3(.135,.105,.042),clamp(wear*(n3.g*1.5+n1.g*.5-.62),0.,.6));
  // linhas
  float aa=max(length(aw)*.7,.012);
  vec2 P=vec2(abs(p.x),p.y);
  float d=bx(p,vec2(0.),vec2(F_L,F_W));
  d=min(d,max(abs(p.x),abs(p.y)-F_W));
  d=min(d,abs(length(p)-9.15));
  d=min(d,bx(P,vec2(F_L-8.25,0.),vec2(8.25,20.16)));
  d=min(d,bx(P,vec2(F_L-2.75,0.),vec2(2.75,9.16)));
  if(P.x<F_L-16.5) d=min(d,abs(length(P-vec2(F_L-11.,0.))-9.15));
  if(P.x<F_L&&abs(p.y)<F_W) d=min(d,abs(length(vec2(P.x-F_L,abs(p.y)-F_W))-1.));
  float line=1.-smoothstep(.06-aa*.5,.06+aa,d);
  float sp=min(length(p),length(P-vec2(F_L-11.,0.)));
  line=max(line,1.-smoothstep(.12-aa*.5,.12+aa,sp));
  line*=min(1.,.16/aa+.25)*(.8+.2*n1.r);
  vec3 lc=mix(vec3(.8),vec3(.55,.05,.03),step(.5,snow));
  float cov=snow*smoothstep(.12,.5,n2.g*.5+n3.g*.35+n1.r*.25);
  g=mix(g,vec3(.66,.7,.76)*(.88+.12*n1.r),cov*.94);
  g*=mix(1.,.66,wet);
  g=mix(g,lc,line*.92);
  pRough=mix(mix(.96,.7,wet),.9,snow);
  if(uPud>0.){
    float n=sin(p.x*.21+1.3)*sin(p.y*.27+.7)+.5*sin(p.x*.53+p.y*.41)+.25*sin(p.x*.97-p.y*1.13+2.);
    pPud=clamp((n-1.18+uPud*.28)*3.+(n3.g-.5)*1.5,0.,1.)*step(abs(p.x),56.)*step(abs(p.y),37.);
    g*=mix(1.,.74,pPud); pRough=mix(pRough,.09,pPud);
  }
  return g;
}`.replaceAll('F_L', '52.5').replaceAll('F_W', '34.');

export function makePitch(club, env) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  const u = {
    uNoise: { value: res().noise },
    uPitch: { value: new THREE.Vector4(Math.min(1, env.rain * 1.3), env.snow, club.mow, 0) },
    uPud: { value: env.puddles },
    uSky: { value: new THREE.Color(0.5, 0.55, 0.6) },
    uTime: { value: 0 },
  };
  mat.userData.u = u;
  const extra = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `${PITCH_GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=pitchColor(vWPos.xz);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pRough;')
      .replace('#include <emissivemap_fragment>', `
        if(pPud>.01||uPitch.x>.2){
          // Lâmina d'água: reflete o céu conforme o ângulo, com ondulação dos pingos
          vec3 vd=normalize(cameraPosition-vWPos);
          vec3 rp=texture2D(uNoise,vWPos.xz*.9+uTime*.31).rgb-texture2D(uNoise,vWPos.xz*1.1-uTime*.27).rgb;
          float fr=.05+.95*pow(1.-clamp(vd.y+rp.r*.12,0.,1.),3.2);
          totalEmissiveRadiance+=uSky*fr*(pPud*.46+uPitch.x*.06)*(1.+rp.g*.5);
        }`);
  };
  extra.key = 'pitch';
  stadPatch(mat, extra);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(124, 88).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true;
  return m;
}

// ---------- perfil do estádio conforme a capacidade ----------
function profile(cap) {
  if (cap >= 50000) return { tiers: [[8, 1.3, 25, 10.2], [23, 13.2, 46, 31]], ends: 2, roof: { r0: 13, y0: 37, r1: 49, y1: 40 }, h: 38 };
  if (cap >= 30000) return { tiers: [[8, 1.2, 25, 10], [23, 12.6, 35, 21]], ends: 2, roof: { r0: 16, y0: 27, r1: 38, y1: 30 }, h: 28 };
  if (cap >= 17500) return { tiers: [[7.5, 1, 25, 10.6]], ends: 1, roof: { r0: 12, y0: 17.5, r1: 27, y1: 19.5, sides: 'NS' }, h: 18, towers: true };
  return { tiers: [[7.5, 0.9, 17.5, 6.2]], ends: 0, roof: { r0: 10.5, y0: 11.5, r1: 19, y1: 13, sides: 'N' }, h: 12, towers: true };
}

const at = (side, u, r) => {
  // u: −1..1 ao longo do lado; além disso, curva nos cantos
  if (side === 'N') return [u * F.L, -(F.W + r), 0];
  if (side === 'S') return [-u * F.L, F.W + r, Math.PI];
  if (side === 'E') return [F.L + r, u * F.W, -Math.PI / 2];
  return [-(F.L + r), -u * F.W, Math.PI / 2];
};
const corner = (sx, sz, a, r) => [sx * (F.L + Math.cos(a) * r), sz * (F.W + Math.sin(a) * r)];

class Strip {
  constructor() {
    this.p = [];
    this.uv = [];
    this.ix = [];
  }
  quad(a, b, c, d, u0, v0, u1, v1) {
    const i = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // Faixa entre (r0,y0) e (r1,y1) num lado reto
  side(side, r0, y0, r1, y1, k = 1) {
    const len = Math.hypot(r1 - r0, y1 - y0);
    const n = 6;
    const L = side === 'N' || side === 'S' ? F.L : F.W;
    for (let i = 0; i < n; i++) {
      const u0 = -1 + (2 * i) / n;
      const u1 = -1 + (2 * (i + 1)) / n;
      const [ax, az] = at(side, u0, r0);
      const [bx, bz] = at(side, u1, r0);
      const [cx, cz] = at(side, u1, r1);
      const [dx, dz] = at(side, u0, r1);
      this.quad([ax, y0, az], [bx, y0, bz], [cx, y1, cz], [dx, y1, dz], (u0 * L) / 16 * k, 0, (u1 * L) / 16 * k, len / 14 * k);
    }
  }
  corner(sx, sz, r0, y0, r1, y1, k = 1) {
    const n = 9;
    const len = Math.hypot(r1 - r0, y1 - y0);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * (Math.PI / 2);
      const a1 = ((i + 1) / n) * (Math.PI / 2);
      const p = [corner(sx, sz, a0, r0), corner(sx, sz, a1, r0), corner(sx, sz, a1, r1), corner(sx, sz, a0, r1)];
      this.quad([p[0][0], y0, p[0][1]], [p[1][0], y0, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]], (a0 * r1) / 16 * k, 0, (a1 * r1) / 16 * k, len / 14 * k);
    }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}

// ---------- torcida ----------
const crowdMat = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: res().crowd }, uT: { value: 0 }, uEx: { value: new THREE.Vector2(0.1, 0.1) }, uLight: { value: new THREE.Color(1, 1, 1) },
      uSun: stad.uSun, uRoof: stad.uRoof, uShade: { value: 0.5 },
      uFog: { value: new THREE.Color(1, 1, 1) }, uFogD: { value: 0 }, uWd: { value: 1 }, uWave: { value: -9 }, uRain: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iRnd;
      uniform float uT; uniform vec2 uEx; uniform float uWave;
      varying vec2 vUv; varying vec4 vCol; varying float vSkin; varying float vD; varying float vSh;
      uniform vec3 uSun; uniform vec4 uRoof; uniform float uShade,uWd;
      void main(){
        float ex=iCol.a<.5?uEx.x:uEx.y;
        float ang=atan(iPos.z,iPos.x);
        float wv=exp(-pow(abs(mod(ang-uWave+3.14159,6.28318)-3.14159)*3.2,2.))*step(-8.,uWave);
        float on=step(iRnd.x,ex*1.05-.03+wv*2.);
        float jump=abs(sin(uT*(5.2+iRnd.y*1.6)+iRnd.x*6.3))*.42*on*smoothstep(.25,.8,ex)+wv*.35;
        vec3 c=iPos; c.y+=jump+sin(uT*1.3+iRnd.x*40.)*.015;
        vec3 v=cameraPosition-iPos; v.y=0.; v=normalize(v);
        vec3 r=vec3(v.z,0.,-v.x);
        float sw=sin(uT*(1.1+iRnd.y)+iRnd.z*20.)*.05*(1.+ex*2.);
        vec3 w=c+r*(position.x*1.78*uWd+sw*(position.y+.5))+vec3(0.,(position.y+.5)*1.78,0.);
        vUv=vec2((uv.x+floor(iRnd.w*3.999))*.25,uv.y*.5+(on>.5?0.:.5));
        vec2 sq=abs(iPos.xz+uSun.xz/max(uSun.y,.05)*max(uRoof.z-iPos.y,0.))-uRoof.xy;
        vCol=iCol; vSkin=iRnd.z; vSh=(.72+.28*iRnd.y)*mix(1.,mix(1.,uShade,smoothstep(-1.,1.,max(sq.x,sq.y))),uRoof.w);
        vec4 mv=viewMatrix*vec4(w,1.); vD=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec3 uLight; uniform vec3 uFog; uniform float uFogD;
      varying vec2 vUv; varying vec4 vCol; varying float vSkin; varying float vD; varying float vSh;
      void main(){
        vec4 t=texture2D(uTex,vUv);
        if(t.a<.45) discard;
        vec3 sk=mix(vec3(.72,.44,.28),vec3(.13,.06,.035),vSkin);
        vec3 base=mix(vec3(t.r),mix(vCol.rgb*t.r,sk*t.r,smoothstep(.4,.6,t.b)),step(.4,max(t.g,t.b)));
        vec3 c=base*uLight*vSh;
        float f=1.-exp(-uFogD*uFogD*vD*vD);
        gl_FragColor=vec4(mix(c,uFog,f),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

export class Stadium {
  // opt: { club, awayClub, env, fill (0..1), night, quality, haze }
  constructor(o) {
    this.g = new THREE.Group();
    this.sides = {};
    const { club, env, quality: Q } = o;
    const cap = club.cap;
    const pr = profile(cap);
    this.pr = pr;
    this.night = o.night;
    const rng = new Rng(hashStr(club.id));
    this.rng = rng;
    const pitch = makePitch(club, env);
    this.pu = pitch.material.userData.u;
    this.g.add(pitch);

    // Piso ao redor e terreno externo
    const conc = new THREE.MeshStandardMaterial({ color: env.snow ? 0xcfd6dd : 0x6f7276, roughness: 0.95 });
    stadPatch(conc);
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(260, 220).rotateX(-Math.PI / 2), conc);
    slab.position.y = -0.03;
    slab.receiveShadow = true;
    this.g.add(slab);
    const land = { sertao: 0x9a7f4e, cerrado: 0x8a7d4a, nordeste: 0x93865a }[club.clima] || 0x46643a;
    const terr = new THREE.Mesh(new THREE.CircleGeometry(700, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: env.snow ? 0xdfe6ec : land }));
    terr.position.y = -0.4;
    this.g.add(terr);

    const seatM = new THREE.MeshStandardMaterial({ map: seatTexture(club), roughness: 0.8, side: THREE.DoubleSide });
    const wallM = new THREE.MeshStandardMaterial({ color: 0xb9bbbd, roughness: 0.9, side: THREE.DoubleSide });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x3b3e43, roughness: 0.9, side: THREE.DoubleSide });
    const roofM = new THREE.MeshStandardMaterial({ color: env.snow ? 0xeef2f6 : 0xd9dcdf, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
    const trimM = new THREE.MeshStandardMaterial({ color: club.home[0], roughness: 0.6, side: THREE.DoubleSide });
    for (const m of [seatM, wallM, darkM, trimM]) stadPatch(m);
    for (const k of ['N', 'S', 'E', 'W']) {
      this.sides[k] = new THREE.Group();
      this.g.add(this.sides[k]);
    }
    const has = (s) => (s === 'N' || s === 'S' ? true : pr.ends > 0);
    const corners = pr.ends === 2;
    const roofHas = (s) => pr.roof && (!pr.roof.sides || pr.roof.sides.includes(s));
    const cs = { E: [[1, -1], [1, 1]], W: [[-1, -1], [-1, 1]] };
    for (const s of ['N', 'S', 'E', 'W']) {
      if (!has(s)) continue;
      const seat = new Strip();
      const wall = new Strip();
      const dark = new Strip();
      const roof = new Strip();
      const trim = new Strip();
      pr.tiers.forEach(([r0, y0, r1, y1], ti) => {
        const last = ti === pr.tiers.length - 1;
        const nextY = last ? pr.h : pr.tiers[ti + 1][1];
        const rows = [
          [seat, r0, y0, r1, y1, 1], [wall, r0 - 0.05, ti ? y0 - 2.4 : -0.1, r0 - 0.05, y0 + 0.9, 1],
          [dark, r1, y1, r1, last ? Math.min(nextY, y1 + 4.5) : nextY + 1.5, 1],
        ];
        if (ti) rows.push([trim, r0 - 0.09, y0 - 1.5, r0 - 0.09, y0 - 0.4, 1], [dark, r0, y0 - 2.4, r1 - 2, y0 - 1.6, 1]);
        for (const [m, a, b, c, d] of rows) {
          m.side(s, a, b, c, d);
          if (corners && cs[s]) for (const [x, z] of cs[s]) m.corner(x, z, a, b, c, d);
        }
      });
      if (roofHas(s)) {
        const R = pr.roof;
        for (const [m, a, b, c, d] of [[roof, R.r0, R.y0, R.r1, R.y1], [dark, R.r0 + 0.2, R.y0 - 1.1, R.r1, R.y1 - 1.4], [trim, R.r0, R.y0 - 1.1, R.r0, R.y0 + 0.05], [wall, R.r1, 0, R.r1, R.y1]]) {
          m.side(s, a, b, c, d);
          if (corners && cs[s]) for (const [x, z] of cs[s]) m.corner(x, z, a, b, c, d);
        }
      }
      const G = this.sides[s];
      G.add(seat.mesh(seatM), wall.mesh(wallM), dark.mesh(darkM));
      if (roof.p.length) G.add(roof.mesh(roofM));
      if (trim.p.length) G.add(trim.mesh(trimM));
    }
    this.buildCrowd(o, pr, has, corners, cs, Q);
    this.buildBoards(club, rng);
    this.buildLights(pr, has, roofHas, corners);
    this.buildGoals();
    this.buildFlags(club, env);
    this.buildBanners(club, pr);
    if (pr.ends < 2) this.buildTrees(rng, club, env, pr);

    // Horizonte
    const sky = new THREE.Mesh(
      new THREE.CylinderGeometry(330, 330, 90, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: skylineTexture(club.clima, o.night, o.haze), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    sky.material.map.repeat.x = 2;
    sky.position.y = 38;
    sky.renderOrder = -5;
    this.g.add(sky);
    this.sky = sky;

    stad.uRoof.value.set(F.L + (pr.roof && !pr.roof.sides ? pr.roof.r0 : pr.ends ? 24 : 40), F.W + (pr.roof ? pr.roof.r0 : 20), pr.roof ? pr.roof.y0 : 10, 1);
  }

  buildCrowd(o, pr, has, corners, cs, Q) {
    const mat = crowdMat();
    this.crowd = mat;
    const home = o.club.home;
    const away = (o.awayKit || o.awayClub.home);
    const rng = new Rng(11);
    const cols = (k) => {
      const list = [k[0], k[0], k[0], k[1], k[1], '#f2f2ee', '#202329', '#8b9096'];
      return new THREE.Color(rng.pick(list)).toArray();
    };
    mat.uniforms.uWd.value = Q.crowd < 1.5 ? 1.12 : 1;
    this.crowdMeshes = [];
    this.crowdN = 0;
    for (const s of ['N', 'S', 'E', 'W']) {
      if (!has(s)) continue;
      const pos = [];
      const col = [];
      const rnd = [];
      const put = (x, y, z, aw) => {
        if (rng.next() > o.fill) return;
        pos.push(x, y, z);
        col.push(...cols(aw ? away : home), aw ? 1 : 0);
        rnd.push(rng.next(), rng.next(), Math.pow(rng.next(), 0.8), rng.next());
      };
      const step = 1.66 / Q.crowd;
      pr.tiers.forEach(([r0, y0, r1, y1], ti) => {
        const rows = Math.floor((r1 - r0) / (0.98 / Math.sqrt(Q.crowd)));
        for (let i = 0; i < rows; i++) {
          const t = (i + 0.6) / rows;
          const r = lerp(r0, r1, t);
          const y = lerp(y0, y1, t) - 0.35;
          const L = s === 'N' || s === 'S' ? F.L : F.W;
          const n = Math.floor((2 * L) / step);
          for (let j = 0; j < n; j++) {
            const u = -1 + (2 * (j + 0.5 + rng.range(-0.18, 0.18))) / n;
            const [x, z] = at(s, u, r);
            if (Math.abs((u * L) % 17.5) < 0.7) continue; // corredores
            put(x, y, z, s === 'E' && ti === pr.tiers.length - 1 && u < -0.35);
          }
          if (corners && cs[s])
            for (const [sx, sz] of cs[s]) {
              const m = Math.floor((r * Math.PI) / 2 / step);
              for (let j = 0; j < m; j++) {
                const [x, z] = corner(sx, sz, ((j + 0.5) / m) * (Math.PI / 2), r);
                put(x, y, z, s === 'E' && sz < 0 && ti === pr.tiers.length - 1);
              }
            }
        }
      });
      const base = new THREE.PlaneGeometry(1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      g.attributes.position = base.attributes.position;
      g.attributes.uv = base.attributes.uv;
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(col), 4));
      g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(new Float32Array(rnd), 4));
      g.instanceCount = pos.length / 3;
      this.crowdN += g.instanceCount;
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      this.sides[s].add(m);
      this.crowdMeshes.push(m);
    }
    this.ex = [0.12, 0.12];
    this.exT = [0.12, 0.12];
  }

  buildBoards(club, rng) {
    this.ads = [];
    const mk = (len, x, z, ry, seed) => {
      const tx = adsTexture(seed, club);
      tx.repeat.x = len / 48;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1), new THREE.MeshBasicMaterial({ map: tx, toneMapped: true }));
      m.material.color.setScalar(this.night ? 1.15 : 0.8);
      m.position.set(x, 0.55, z);
      m.rotation.y = ry;
      this.g.add(m);
      const back = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 0.12), new THREE.MeshLambertMaterial({ color: 0x222428 }));
      back.position.set(x - Math.sin(ry) * 0.08, 0.53, z - Math.cos(ry) * 0.08);
      back.rotation.y = ry;
      this.g.add(back);
      this.ads.push(tx);
    };
    mk(108, 0, -F.W - 4.6, 0, 3);
    mk(64, F.L + 5.2, 0, -Math.PI / 2, 4);
    mk(64, -F.L - 5.2, 0, Math.PI / 2, 5);
    mk(44, -28, F.W + 5, Math.PI, 6);
    mk(44, 28, F.W + 5, Math.PI, 7);
  }

  buildBanners(club, pr) {
    if (pr.tiers.length < 2 && pr.ends < 1) return;
    const tx = bannerTexture(club);
    const mat = new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide });
    const put = (i, s, u, w) => {
      const g = new THREE.PlaneGeometry(w, w / 16 * 1.6);
      const uv = g.attributes.uv;
      for (let k = 0; k < 4; k++) uv.setY(k, (3 - i + uv.getY(k)) / 4);
      const T = pr.tiers[pr.tiers.length > 1 ? 1 : 0];
      const [x, z] = at(s, u, T[0] - 0.2);
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, pr.tiers.length > 1 ? T[1] - 0.95 : T[1] + 0.1, z);
      m.rotation.y = s === 'N' ? 0 : s === 'E' ? -Math.PI / 2 : Math.PI / 2;
      this.sides[s].add(m);
    };
    put(1, 'N', 0, 26);
    put(0, 'N', -0.62, 18);
    put(3, 'N', 0.62, 20);
    put(0, 'W', 0, 20);
    put(2, 'E', 0.35, 18);
  }

  buildLights(pr, has, roofHas, corners) {
    const pts = [];
    const lampM = new THREE.MeshBasicMaterial({ color: this.night ? 0xffffff : 0x9aa0a6 });
    const box = new THREE.BoxGeometry(2.4, 0.5, 0.5);
    const add = (x, y, z, ry) => {
      const m = new THREE.Mesh(box, lampM);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      this.lampG.add(m);
      pts.push(x, y - 0.1, z);
    };
    this.lampG = new THREE.Group();
    this.g.add(this.lampG);
    if (!pr.towers) {
      for (const s of ['N', 'S', 'E', 'W']) {
        if (!roofHas(s)) continue;
        const n = s === 'N' || s === 'S' ? 14 : 8;
        for (let i = 0; i < n; i++) {
          const [x, z, ry] = at(s, -0.94 + (1.88 * i) / (n - 1), pr.roof.r0 + 0.5);
          add(x, pr.roof.y0 - 1.3, z, ry);
        }
      }
    } else {
      const pole = new THREE.MeshLambertMaterial({ color: 0x9b9fa4 });
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const x = sx * (F.L + 14);
          const z = sz * (F.W + 21);
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 34, 10), pole);
          m.position.set(x, 17, z);
          this.lampG.add(m);
          for (let r = 0; r < 3; r++)
            for (let c = 0; c < 3; c++) {
              const ry = Math.atan2(-x, -z);
              add(x + Math.cos(ry) * (c - 1) * 2.6, 31 + r * 1.3, z - Math.sin(ry) * (c - 1) * 2.6, ry);
            }
        }
    }
    if (this.night) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const glow = new THREE.Points(g, new THREE.PointsMaterial({ map: res().glow, size: pr.towers ? 11 : 8.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xdfeaff, opacity: 0.85 }));
      this.lampG.add(glow);
    }
  }

  buildGoals() {
    const post = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
    stadPatch(post);
    const grey = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.6 });
    this.nets = [];
    for (const s of [-1, 1]) {
      const cyl = (len, r, m) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), m);
      const G = new THREE.Group();
      for (const q of [-1, 1]) {
        const p = cyl(F.GH + 0.06, 0.06, post);
        p.position.set(s * F.L, (F.GH + 0.06) / 2, q * (F.GW + 0.06));
        p.castShadow = true;
        const st = cyl(2.45, 0.03, grey);
        st.position.set(s * (F.L + 1.6), 1.22, q * (F.GW + 0.06));
        st.rotation.z = s * 0.38;
        const tp = cyl(1.15, 0.03, grey);
        tp.position.set(s * (F.L + 0.57), F.GH + 0.02, q * (F.GW + 0.06));
        tp.rotation.z = Math.PI / 2;
        G.add(p, st, tp);
      }
      const bar = cyl(F.GW * 2 + 0.24, 0.06, post);
      bar.position.set(s * F.L, F.GH + 0.06, 0);
      bar.rotation.x = Math.PI / 2;
      bar.castShadow = true;
      G.add(bar);
      this.g.add(G);
      const net = new Net(s);
      this.nets.push(net);
      this.g.add(net.mesh);
    }
  }

  buildFlags(club, env) {
    this.flags = [];
    const pole = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
    const cloth = new THREE.MeshLambertMaterial({ color: club.home[0], side: THREE.DoubleSide });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), pole);
        p.position.set(sx * F.L, 0.75, sz * F.W);
        p.castShadow = true;
        const g = new THREE.PlaneGeometry(0.46, 0.34, 6, 2);
        g.translate(0.23, 0, 0);
        const f = new THREE.Mesh(g, cloth);
        f.position.set(sx * F.L, 1.32, sz * F.W);
        f.userData.base = g.attributes.position.array.slice();
        this.g.add(p, f);
        this.flags.push(f);
      }
    this.wind = env;
    // Bandeirões na torcida da casa
    this.big = [];
    const col = [club.home[0], club.home[1]];
    for (let i = 0; i < 7; i++) {
      const s = i < 4 ? 'N' : i < 6 ? 'W' : 'E';
      if (s !== 'N' && this.pr.ends === 0) continue;
      const T = this.pr.tiers[0];
      const u = this.rng.range(-0.85, 0.85);
      const t = this.rng.range(0.25, 0.7);
      const [x, z] = at(s, u, lerp(T[0], T[2], t));
      const y = lerp(T[1], T[3], t) + 2.2;
      const g = new THREE.PlaneGeometry(3.4, 2.2, 10, 4);
      g.translate(1.7, 0, 0);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col[i % 2], side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.userData = { base: g.attributes.position.array.slice(), y, ph: this.rng.next() * 6 };
      this.sides[s].add(m);
      this.big.push(m);
    }
  }

  buildTrees(rng, club, env, pr) {
    const n = 90;
    const blob = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n * 3);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 6), new THREE.MeshLambertMaterial({ color: 0x5a4330 }), n);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = rng.next() * TAU;
      const r = rng.range(1, 1.7);
      let x = Math.cos(a) * (F.L + 26) * r;
      let z = Math.sin(a) * (F.W + 30) * r;
      if (Math.abs(x) < F.L + 18 && Math.abs(z) < F.W + 26) x = Math.sign(x || 1) * (F.L + 19 + rng.next() * 16);
      const h = rng.range(5, 11);
      M.compose(new THREE.Vector3(x, h * 0.3, z), q, new THREE.Vector3(1, h * 0.6, 1));
      trunk.setMatrixAt(i, M);
      for (let k = 0; k < 3; k++) {
        const s = h * rng.range(0.2, 0.32);
        M.compose(new THREE.Vector3(x + rng.range(-1, 1) * h * 0.13, h * (0.62 + k * 0.13), z + rng.range(-1, 1) * h * 0.13), q, new THREE.Vector3(s, s * 0.85, s));
        blob.setMatrixAt(i * 3 + k, M);
        c.setHSL(env.snow ? 0.55 : rng.range(0.24, 0.33), env.snow ? 0.1 : 0.42, env.snow ? 0.8 : rng.range(0.16, 0.27));
        blob.setColorAt(i * 3 + k, c);
      }
    }
    this.g.add(blob, trunk);
  }

  // Euforia: 0 = calmo, 1 = gol
  cheer(home, v) {
    this.exT[home ? 0 : 1] = Math.max(this.exT[home ? 0 : 1], v);
  }

  update(dt, t, ball) {
    for (let i = 0; i < 2; i++) {
      this.exT[i] += (0.1 - this.exT[i]) * (1 - Math.exp(-dt * 0.16));
      this.ex[i] += (this.exT[i] - this.ex[i]) * (1 - Math.exp(-dt * 3.4));
    }
    this.crowd.uniforms.uEx.value.set(this.ex[0], this.ex[1]);
    this.crowd.uniforms.uT.value = t;
    this.pu.uTime.value = t % 100;
    this.ads.forEach((a, i) => (a.offset.x = (Math.floor(t / 9 + i * 0.3) + clamp(((t / 9 + i * 0.3) % 1) * 6 - 5, 0, 1)) / 6));
    const w = this.wind.wind;
    const a = Math.atan2(-this.wind.wz, this.wind.wx);
    for (const f of this.flags) wave(f, t, 0.05 + w * 0.012, 5 + w * 0.9, a + Math.sin(t * 0.7) * 0.2);
    for (const f of this.big) {
      const k = 1 + this.ex[0] * 2;
      wave(f, t + f.userData.ph, 0.035, 5 + k * 1.5, Math.sin(t * k * 0.9 + f.userData.ph) * 0.9 + (f.userData.ph > 3 ? Math.PI : 0));
      f.position.y = f.userData.y + Math.sin(t * k * 1.8 + f.userData.ph) * 0.3;
    }
    for (const n of this.nets) n.update(dt, ball, this.wind);
  }

  dispose() {
    this.g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const m = o.material;
        if (m.map && m.map !== res().glow && m.map !== res().net) m.map.dispose();
        m.dispose();
      }
    });
  }
}

function wave(f, t, amp, sp, yaw) {
  const p = f.geometry.attributes.position;
  const b = f.userData.base;
  for (let i = 0; i < p.count; i++) {
    const x = b[i * 3];
    p.setZ(i, Math.sin(x * 3.1 - t * sp) * amp * (x + 0.1) * 2);
    p.setY(i, b[i * 3 + 1] - x * x * 0.08);
  }
  p.needsUpdate = true;
  f.rotation.y = yaw;
}

// Rede: malha de pontos com mola até o repouso, acoplamento entre vizinhos e
// empurrão da bola — estufa no gol e balança com o vento.
class Net {
  constructor(s) {
    this.s = s;
    const NZ = 25;
    const prof = [[0, F.GH], [0.4, F.GH - 0.02], [0.8, F.GH - 0.06], [1.15, F.GH - 0.12]];
    for (let i = 1; i <= 9; i++) prof.push([lerp(1.15, 2.0, i / 9), lerp(F.GH - 0.12, 0, i / 9)]);
    this.parts = [];
    const pos = [];
    const uv = [];
    const ix = [];
    const grid = (nu, nv, fn, pin) => {
      const o = pos.length / 3;
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const [x, y, z, u, v] = fn(i / (nu - 1), j / (nv - 1), i, j);
          pos.push(s * (F.L + x), y, z);
          uv.push(u, v);
        }
      for (let j = 0; j < nv - 1; j++)
        for (let i = 0; i < nu - 1; i++) {
          const a = o + j * nu + i;
          ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu);
        }
      this.parts.push({ o, nu, nv, pin });
    };
    const K = 9; // malhas por metro
    let acc = [0];
    for (let i = 1; i < prof.length; i++) acc.push(acc[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    grid(NZ, prof.length, (u, v, i, j) => [prof[j][0], prof[j][1], lerp(-F.GW, F.GW, u), u * F.GW * 2 * K, acc[j] * K], (i, j) => (j === 0 ? 0 : i === 0 || i === NZ - 1 ? 0.12 : j === prof.length - 1 ? 0.25 : 1));
    for (const q of [-1, 1])
      grid(9, 9, (u, v) => {
        const y = (1 - v) * F.GH;
        const back = lerp(2.0, 1.15, clamp(y / (F.GH - 0.12), 0, 1));
        return [u * back, y, q * F.GW, u * back * K, y * K];
      }, (i, j) => (i === 0 || j === 0 ? 0 : i === 8 ? 0.12 : j === 8 ? 0.25 : 1));
    this.n = pos.length / 3;
    this.rest = new Float32Array(pos);
    this.d = new Float32Array(this.n * 3);
    this.v = new Float32Array(this.n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: res().net, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.renderOrder = 3;
    this.mesh.frustumCulled = false;
    this.e = 1;
  }
  update(dt, b, env) {
    const near = b && Math.abs(b.x * this.s - F.L - 1) < 2.2 && Math.abs(b.z) < 5 && b.y < 3.4;
    if (near) this.e = 1;
    if (this.e < 0.002) return;
    const { d, v, rest } = this;
    const h = Math.min(dt, 0.033) / 2;
    let en = 0;
    for (let it = 0; it < 2; it++)
      for (const P of this.parts) {
        for (let j = 0; j < P.nv; j++)
          for (let i = 0; i < P.nu; i++) {
            const pin = P.pin(i, j);
            if (!pin) continue;
            const k = (P.o + j * P.nu + i) * 3;
            const L = i > 0 ? k - 3 : k;
            const Rr = i < P.nu - 1 ? k + 3 : k;
            const U = j > 0 ? k - P.nu * 3 : k;
            const Dn = j < P.nv - 1 ? k + P.nu * 3 : k;
            for (let c = 0; c < 3; c++) {
              const lap = (d[L + c] + d[Rr + c] + d[U + c] + d[Dn + c]) * 0.25 - d[k + c];
              v[k + c] += (lap * 420 - d[k + c] * (38 / pin) - v[k + c] * 4.6) * h;
            }
            if (near) {
              const x = rest[k] + d[k] - b.x;
              const y = rest[k + 1] + d[k + 1] - b.y;
              const z = rest[k + 2] + d[k + 2] - b.z;
              const r2 = x * x + y * y + z * z;
              if (r2 < 0.2 && b.in) {
                const f = (1 - r2 / 0.2) * 26 * pin;
                v[k] += b.vx * f * h;
                v[k + 1] += b.vy * f * h * 0.6;
                v[k + 2] += b.vz * f * h;
              }
            }
            for (let c = 0; c < 3; c++) {
              d[k + c] = clamp(d[k + c] + v[k + c] * h, -0.75, 0.75);
              en += Math.abs(v[k + c]);
            }
          }
      }
    this.e = near ? 1 : en / this.n;
    const p = this.mesh.geometry.attributes.position;
    for (let i = 0; i < this.n * 3; i++) p.array[i] = rest[i] + d[i];
    p.needsUpdate = true;
  }
}
export { SKIN };
