// Céu, sol, luzes, neblina e precipitação conforme clima e horário.
import * as THREE from 'three';
import { Rng, clamp, lerp } from '../util.js';
import { noiseTexture } from './textures.js';

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const col = (h) => new THREE.Color(h);

// Condições de luz para cada combinação de tempo e hora.
export function atmosphere(env) {
  const h = env.hour;
  const night = h >= 20;
  const dusk = h > 17 && !night;
  const cover = { sol: 0.12, calor: 0.05, vento: 0.34, nublado: 0.8, garoa: 0.86, chuva: 0.95, tempestade: 1, neblina: 0.9, neve: 0.95 }[env.k];
  const gray = clamp((cover - 0.45) * 1.9, 0, 1);
  const az = h < 13 ? 0.9 : dusk ? 2.55 : 2.15;
  const el = night ? 1.1 : dusk ? 0.27 : h < 13 ? 1.12 : 0.62;
  const sun = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), -Math.sin(az) * Math.cos(el) * 0.55).normalize();
  if (night) sun.set(-0.32, 0.9, 0.3).normalize();
  const a = {
    night, dusk, cover, gray, sun,
    lights: night || dusk || gray > 0.75,
    top: night ? col('#050a18') : dusk ? col('#2c4a86') : col('#1f66b8'),
    hor: night ? col('#1a2438') : dusk ? col('#f0a267') : env.k === 'calor' ? col('#d9d6c4') : col('#b5d3ea'),
    sunC: night ? col('#eaf1ff') : dusk ? col('#ffb478') : h < 13 ? col('#fff4e2') : col('#ffe6bf'),
    sunI: night ? 3.2 : dusk ? 2.9 : 4.1,
    hemiS: night ? col('#c3d2ee') : dusk ? col('#c7b8cf') : col('#bcd8f5'),
    hemiG: night ? col('#3d5a35') : col('#5b7a44'),
    hemiI: night ? 0.85 : dusk ? 1.75 : 1.05,
    exp: night ? 1.02 : dusk ? 1.08 : 0.92,
    fogD: 0.0011,
  };
  if (gray > 0) {
    const g = night ? col('#10151f') : dusk ? col('#6f7484') : env.k === 'tempestade' ? col('#565f6b') : col('#a7b0b9');
    a.top.lerp(night ? col('#080c14') : dusk ? col('#49505f') : env.k === 'tempestade' ? col('#363e49') : col('#7f8c99'), gray);
    a.hor.lerp(g, gray);
    if (!night) {
      a.sunC.lerp(col('#e8eef5'), gray);
      a.sunI = lerp(a.sunI, env.k === 'tempestade' ? 0.7 : 1.05, gray);
      a.hemiI = lerp(a.hemiI, env.k === 'tempestade' ? 1.15 : 1.75, gray);
      a.hemiS.lerp(col('#d5dde6'), gray);
    }
  }
  if (env.k === 'neblina') a.fogD = night ? 0.0115 : 0.0135;
  else if (env.k === 'tempestade') a.fogD = 0.0042;
  else if (env.k === 'chuva') a.fogD = 0.003;
  else if (env.k === 'neve') a.fogD = 0.0046;
  else if (env.k === 'garoa') a.fogD = 0.0024;
  a.fog = a.hor.clone().lerp(a.top, 0.15);
  if (env.k === 'neblina') a.fog = night ? col('#2c3442') : col('#c9d0d6');
  a.shadow = night ? 0.55 : 1 - gray * 0.75;
  return a;
}

export class Sky {
  constructor(env, atm, quality) {
    this.env = env;
    this.atm = atm;
    this.g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: atm.top }, uHor: { value: atm.hor }, uSun: { value: atm.sun }, uSunC: { value: atm.sunC }, uCover: { value: atm.cover }, uNight: { value: atm.night ? 1 : 0 },
        uN: { value: noiseTexture() }, uT: { value: 0 }, uFlash: { value: 0 }, uGray: { value: atm.gray }, uW: { value: new THREE.Vector2(env.wx, env.wz) },
      },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vD; uniform vec3 uTop,uHor,uSun,uSunC; uniform float uCover,uNight,uT,uFlash,uGray; uniform sampler2D uN; uniform vec2 uW;
        float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
        void main(){
          vec3 d=normalize(vD); float y=max(d.y,0.);
          vec3 c=mix(uHor,uTop,pow(y,.45));
          float s=max(dot(d,uSun),0.);
          if(uNight<.5){ c+=uSunC*(pow(s,900.)*14.*(1.-uGray)+pow(s,24.)*.28*(1.-uGray*.8)+pow(s,4.)*.1); }
          else { vec2 g=floor(d.xz/(d.y+.2)*170.); float h=hash(g); c+=step(.9965,h)*(.35+.65*fract(h*91.))*(1.-uCover)*step(.05,d.y); }
          vec2 q=d.xz/(d.y+.12)*.16+uW*uT*.00022;
          float n=texture2D(uN,q).b*.55+texture2D(uN,q*2.7+.2).g*.3+texture2D(uN,q*6.1).g*.15;
          float cl=smoothstep(1.-uCover*.82-.12,1.-uCover*.55+.1,n+.13)*smoothstep(.0,.14,d.y);
          float lit=texture2D(uN,q+uSun.xz*.02).b;
          vec3 cc=mix(mix(vec3(.95),uHor*1.05,.35),uTop*.6+uHor*.35,clamp((n-lit)*2.+.35+uGray*.35,0.,1.));
          if(uNight>.5) cc=uHor*(.55+n*.5);
          c=mix(c,cc,cl*.92);
          c+=uFlash*vec3(.75,.82,1.)*(.35+n);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.g.add(this.dome);

    this.sun = new THREE.DirectionalLight(atm.sunC, atm.sunI);
    this.sun.castShadow = quality.shadow > 0;
    if (quality.shadow) {
      this.sun.shadow.mapSize.set(quality.shadow, quality.shadow);
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -34;
      c.right = c.top = 34;
      c.near = 20;
      c.far = 190;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.03;
      this.sun.shadow.radius = atm.night ? 3 : 2 + atm.gray * 4;
      this.sun.shadow.intensity = atm.shadow;
    }
    this.g.add(this.sun, this.sun.target);
    // Contraluz dos refletores
    if (atm.lights) {
      const k = atm.night ? 0.8 : atm.dusk ? 0.85 : 0.35;
      for (const [x, z] of [[1, 0.6], [-1, -0.7]]) {
        const l = new THREE.DirectionalLight(0xe6eeff, k);
        l.position.set(x * 60, 42, z * 50);
        this.g.add(l);
      }
    }
    this.hemi = new THREE.HemisphereLight(atm.hemiS, atm.hemiG, atm.hemiI);
    this.g.add(this.hemi);
    this.flash = 0;
    this.nextBolt = 4;
    if (env.rain) this.rain(quality);
    if (env.snow) this.snow(quality);
  }

  rain(Q) {
    const n = Math.round(Q.parts * (0.35 + this.env.rain * 0.9));
    const rng = new Rng(3);
    const p = new Float32Array(n * 6);
    const e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = [rng.next(), rng.next(), rng.next()];
      p.set(a, i * 6);
      p.set(a, i * 6 + 3);
      e[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('end', new THREE.BufferAttribute(e, 1));
    this.pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3(this.env.wx * 0.8, -11 - this.env.rain * 3, this.env.wz * 0.8) }, uA: { value: 0.16 + this.env.rain * 0.16 }, uB: { value: new THREE.Vector3(56, 26, 56) } },
      vertexShader: /* glsl */ `
        attribute float end; uniform float uT; uniform vec3 uC,uV,uB; varying float vA;
        void main(){
          vec3 o=uC-uB*vec3(.5,.45,.5);
          vec3 w=mod(position*uB+uV*uT-o,uB)+o;
          vA=(1.-end)*step(0.,w.y);
          w-=uV*.05*end;
          vec4 mv=viewMatrix*vec4(w,1.);
          vA*=smoothstep(1.,6.,-mv.z);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(vec3(.82,.88,.95),uA*(.3+vA)); }',
    });
    const l = new THREE.LineSegments(g, this.pm);
    l.frustumCulled = false;
    l.renderOrder = 8;
    this.g.add(l);
    // Respingos no gramado
    const m = Math.round(n * 0.4);
    const sp = new Float32Array(m * 3);
    for (let i = 0; i < m * 3; i++) sp[i] = rng.next();
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uH: { value: 600 } },
      vertexShader: /* glsl */ `
        uniform float uT,uH; uniform vec3 uC; varying float vA;
        void main(){
          float k=uT*2.6+position.y*17.; float f=fract(k); float s=floor(k);
          vec2 q=fract(position.xz+vec2(s*.371,s*.713))*vec2(64.,56.);
          vec2 o=uC.xz-vec2(32.,28.);
          vec3 w=vec3(mod(q.x-o.x,64.)+o.x,.04+f*.1,mod(q.y-o.y,56.)+o.y);
          vec4 mv=viewMatrix*vec4(w,1.); vA=(1.-f)*.5;
          gl_PointSize=max(1.4,uH*.06*(.4+f)/-mv.z);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: 'varying float vA; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p*vec2(1.,1.6)); gl_FragColor=vec4(vec3(.85,.9,.95),vA*smoothstep(.5,.3,r)); }',
    });
    const s = new THREE.Points(g2, this.sm);
    s.frustumCulled = false;
    this.g.add(s);
  }

  snow(Q) {
    const n = Math.round(Q.parts * 1.1);
    const rng = new Rng(4);
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) p[i] = rng.next();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3(this.env.wx * 0.7, -1.7, this.env.wz * 0.7) }, uB: { value: new THREE.Vector3(60, 26, 60) }, uH: { value: 600 } },
      vertexShader: /* glsl */ `
        uniform float uT,uH; uniform vec3 uC,uV,uB; varying float vA;
        void main(){
          vec3 o=uC-uB*vec3(.5,.45,.5);
          vec3 b=position*uB+uV*uT+vec3(sin(uT*.9+position.y*40.),0.,cos(uT*.7+position.x*40.))*.5;
          vec3 w=mod(b-o,uB)+o;
          vec4 mv=viewMatrix*vec4(w,1.); vA=step(0.,w.y)*smoothstep(.5,3.,-mv.z);
          gl_PointSize=clamp(uH*.055*(.5+position.x)/-mv.z,1.2,9.);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.97),vA*.85*smoothstep(.5,.2,r)); }',
    });
    const l = new THREE.Points(g, this.pm);
    l.frustumCulled = false;
    l.renderOrder = 8;
    this.g.add(l);
  }

  // Devolve true quando cai um raio (para o trovão).
  update(dt, t, cam, focus, h) {
    this.dome.position.copy(cam.position);
    this.dome.material.uniforms.uT.value = t;
    // Move o mapa de sombra em passos de um texel para a sombra não tremer.
    const s = this.atm.sun;
    const tx = 68 / (this.sun.shadow.mapSize.x || 1024);
    A.set(s.z, 0, -s.x).normalize();
    B.crossVectors(s, A);
    const u = Math.round((focus.x * A.x + focus.z * A.z) / tx) * tx;
    const v = Math.round((focus.x * B.x + focus.z * B.z) / tx) * tx;
    C.copy(A).multiplyScalar(u).addScaledVector(B, v);
    this.sun.target.position.copy(C);
    this.sun.position.copy(C).addScaledVector(s, 95);
    if (this.pm) {
      this.pm.uniforms.uT.value = t;
      this.pm.uniforms.uC.value.copy(cam.position).lerp(focus, 0.45);
      if (this.pm.uniforms.uH) this.pm.uniforms.uH.value = h;
    }
    if (this.sm) {
      this.sm.uniforms.uT.value = t;
      this.sm.uniforms.uC.value.copy(focus);
      this.sm.uniforms.uH.value = h;
    }
    let bolt = false;
    if (this.env.k === 'tempestade') {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 7 + Math.random() * 16;
        this.flash = 1;
        bolt = true;
      }
      this.flash = Math.max(0, this.flash - dt * 2.6);
      const f = this.flash > 0.55 || (this.flash > 0.2 && this.flash < 0.36) ? this.flash : this.flash * 0.3;
      this.dome.material.uniforms.uFlash.value = f * 0.8;
      this.hemi.intensity = this.atm.hemiI * (1 + f * 1.4);
    }
    return bolt;
  }
}
