// Cena da partida: junta estádio, céu, jogadores, bola, câmeras e replays.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp, angDiff, hashStr, hyp } from '../util.js';
import { F, R } from '../sim/ball.js';
import { colorDist } from '../data/clubs.js';
import { Stadium } from './stadium.js';
import { Sky, atmosphere } from './sky.js';
import { Figure, POSE } from './figure.js';
import { stad, stadPatch } from './shade.js';
import { ballTexture, SPONSORS } from './textures.js';

export const QUALITY = {
  baixa: { name: 'Leve', seg: 8, tex: 256, crowd: 1.1, shadow: 1024, parts: 1100, pr: 1 },
  media: { name: 'Média', seg: 10, tex: 512, crowd: 1.8, shadow: 2048, parts: 2400, pr: 1.5 },
  alta: { name: 'Alta', seg: 14, tex: 512, crowd: 2.6, shadow: 4096, parts: 5200, pr: 2 },
};
export const CAMS = ['tv', 'aerea', 'ataque'];
export const CAM_NAME = { tv: 'Transmissão', aerea: 'Aérea', ataque: 'Ataque' };
const GK_KITS = ['#f2d22e', '#e8571e', '#35c46c', '#8a4fd0', '#1fb6d8', '#23262c'];
const REF_KITS = ['#17191d', '#f0e13a', '#e0457b', '#35c2b0'];
const FR = POSE + 5; // dados por jogador num quadro de replay
const REC_HZ = 30;
const REC_S = 11;

const far = (list, ...others) => list.slice().sort((a, b) => Math.min(...others.map((o) => colorDist(b, o))) - Math.min(...others.map((o) => colorDist(a, o))))[0];
export const shirtName = (n) => n.split(' ').slice(-1)[0];

export class View {
  constructor(canvas, q = 'media') {
    this.q = QUALITY[q];
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.4, 1500);
    this.pmrem = new THREE.PMREMGenerator(this.r);
    this.cp = new THREE.Vector3(0, 20, 60); // posição, alvo e lente suavizados
    this.cl = new THREE.Vector3();
    this.cf = 30;
    this.mode = 'tv';
    this.over = null; // câmera especial (comemoração, abertura, pênalti)
    this.focus = new THREE.Vector3();
    this.t = 0;
    this.shake = 0;
    this.yaw = 0;
    this.figs = [];
    this.rec = null;
    this.rep = null;
    this.resize();
  }

  setQuality(q) {
    this.q = QUALITY[q];
    this.resize();
  }
  resize(w = innerWidth, h = innerHeight) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    const pr = Math.min(window.devicePixelRatio || 1, this.q.pr) * (this.auto || 1);
    this.r.setPixelRatio(pr);
    this.r.setSize(this.w, this.h, false);
    this.cam.aspect = this.w / this.h;
    this.portrait = this.cam.aspect < 0.85;
  }

  // Monta o cenário de uma partida.
  load(m, o = {}) {
    this.clear();
    const env = m.env;
    const club = o.venue || m.teams[0].club;
    const atm = (this.atm = atmosphere(env));
    this.m = m;
    this.r.toneMappingExposure = atm.exp;
    stad.uSun.value.copy(atm.sun);
    const fill = o.fill === undefined ? 0.8 : o.fill;
    this.stadium = new Stadium({ club, awayClub: m.teams[1].club, awayKit: m.teams[1].kit, env, fill, night: atm.night, quality: this.q, haze: `#${atm.fog.getHexString()}` });
    if (atm.night || atm.gray > 0.55) stad.uRoof.value.w = 0;
    else if (atm.dusk) stad.uRoof.value.w = 0.55;
    this.scene.add(this.stadium.g);
    this.sky = new Sky(env, atm, this.q);
    this.scene.add(this.sky.g);
    this.scene.fog = new THREE.FogExp2(atm.fog, atm.fogD);
    const cu = this.stadium.crowd.uniforms;
    cu.uFog.value.copy(atm.fog);
    cu.uFogD.value = atm.fogD;
    cu.uLight.value.copy(atm.sunC).lerp(atm.hemiS, 0.5).multiplyScalar(atm.night ? 0.62 : atm.dusk ? 0.95 : lerp(1.25, 0.85, atm.gray));
    this.stadium.pu.uSky.value.copy(atm.hor).lerp(atm.top, 0.4).multiplyScalar(atm.night ? 2.6 : 0.95);
    const sk = this.stadium.sky.material;
    sk.color.copy(atm.night ? new THREE.Color(1, 1, 1) : atm.hor).lerp(new THREE.Color(1, 1, 1), atm.night ? 0 : 0.35);
    if (env.fog) sk.opacity = 0.25;

    // Ambiente para reflexos (poças, traves, bola)
    const es = new THREE.Scene();
    const d = this.sky.dome.clone();
    es.add(d);
    this.envRT = this.pmrem.fromScene(es, 0, 1, 2000);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = atm.night ? 0.34 : atm.gray > 0.5 ? 0.45 : 0.4;

    // Jogadores e arbitragem
    const kits = m.teams.map((T) => T.kit || T.club.home);
    const gk0 = far(GK_KITS, kits[0][0], kits[1][0]);
    const gk1 = far(GK_KITS.filter((k) => k !== gk0), kits[0][0], kits[1][0], gk0);
    this.gkKits = [gk0, gk1].map((c) => [c, '#14161a', c, c, 'liso', colorDist(c, '#ffffff') > 260 ? '#ffffff' : '#111418']);
    const rk = far(REF_KITS, kits[0][0], kits[1][0], gk0, gk1);
    this.kits = kits;
    this.px = [];
    for (const p of m.all) {
      const f = new Figure(this.q);
      f.dress(this.look(p));
      p.dirty = false;
      this.addFig(f, p);
    }
    const off = [m.ref, ...m.lines];
    off.forEach((o2, i) => {
      const f = new Figure(this.q);
      const seed = hashStr(club.id + i);
      f.dress({ kit: [rk, '#ffffff', '#15171b', '#15171b', 'liso', '#ffffff'], num: '', name: 'arb' + i, shirt: '', skin: (seed >>> 3) % 6, hair: (seed >>> 6) % 4, hc: 0, beard: (seed >>> 9) % 3, h: 178 + ((seed >>> 1) % 9), ref: true });
      this.addFig(f, o2, true);
    });
    // Bandeirinhas
    this.lineFlags = [0, 1].map((i) => {
      const f = this.figs[23 + i];
      const g = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5), new THREE.MeshBasicMaterial({ color: 0x222222 }));
      st.position.y = -0.31;
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.3), new THREE.MeshLambertMaterial({ color: i ? 0xf0d020 : 0xe8441e, side: THREE.DoubleSide }));
      cl.position.set(0.18, -0.48, 0);
      g.add(st, cl);
      g.position.y = -0.06;
      f.bones[10].add(g);
      return g;
    });
    this.cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.11), new THREE.MeshBasicMaterial({ color: 0xffd400, side: THREE.DoubleSide }));
    this.cardMesh.position.y = -0.14;
    this.cardMesh.visible = false;
    this.figs[22].bones[10].add(this.cardMesh);

    // Bola
    const bm = new THREE.MeshStandardMaterial({ map: ballTexture(env.snow > 0), roughness: 0.38 });
    stadPatch(bm);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 24, 16), bm);
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.bx = { x: 0, y: R, z: 0 };

    this.buildMarks(m);
    this.buildBlobs();
    this.buildDebris();
    this.prev = new Float32Array(25 * 4 + 3);
    this.snap(m);
    this.rec = { n: 0, cap: REC_HZ * REC_S, buf: new Float32Array(REC_HZ * REC_S * (25 * FR + 7)), t: 0 };
    this.cutNext = true;
  }

  addFig(f, p, ref) {
    const px = Object.create(p);
    px.src = p;
    px.ref = ref;
    if (ref) {
      px.seed = this.figs.length;
      px.en = 1;
      px.act = null;
    }
    this.figs.push(f);
    this.px.push(px);
    this.scene.add(f.root);
  }

  look(p) {
    const r = p.rec;
    const T = this.m.teams[p.team];
    return {
      kit: p.gk ? this.gkKits[p.team] : this.kits[p.team], num: r.num || '', name: r.n + r.id, shirt: shirtName(r.n), skin: r.skin, hair: r.hair, hc: r.hc, beard: r.beard, gk: p.gk,
      h: r.h, sponsor: SPONSORS[hashStr(T.club.id) % SPONSORS.length], wide: 0.97 + (r.a.phy / 100) * 0.09,
    };
  }

  clear() {
    for (const f of this.figs) {
      this.scene.remove(f.root);
      f.dispose();
    }
    this.figs = [];
    if (this.stadium) {
      this.scene.remove(this.stadium.g);
      this.stadium.dispose();
    }
    for (const k of ['marks', 'blobs', 'debris', 'ball']) if (this[k]) this.scene.remove(this[k]);
    if (this.sky) {
      this.scene.remove(this.sky.g);
      if (this.sky.sun.shadow.map) this.sky.sun.shadow.map.dispose();
    }
    if (this.envRT) this.envRT.dispose();
    this.stadium = this.sky = this.envRT = this.rep = null;
  }

  // ---------- marcadores ----------
  buildMarks() {
    this.marks = new THREE.Group();
    const mk = (geo, color, op = 0.9) => {
      const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, fog: false, toneMapped: false }));
      o.visible = false;
      this.marks.add(o);
      return o;
    };
    const ring = (a, b) => new THREE.RingGeometry(a, b, 36).rotateX(-Math.PI / 2);
    this.mSel = mk(ring(0.5, 0.62), 0xffd21f);
    this.mTo = mk(ring(0.42, 0.48), 0xffffff, 0.55);
    this.mArrow = mk(new THREE.ConeGeometry(0.17, 0.26, 3).rotateX(Math.PI), 0xffd21f, 1);
    this.mLine = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), 0xffffff, 0.5);
    this.mAim = mk(new THREE.RingGeometry(0.2, 0.27, 28), 0xffd21f, 1);
    this.mAim.material.depthTest = false;
    this.mDot = mk(ring(0.7, 0.85), 0xffffff, 0.7);
    this.scene.add(this.marks);
  }
  buildBlobs() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.45, 'rgba(0,0,0,.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const n = this.atm.night ? 26 * 4 : 26;
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: this.atm.night ? 0.42 : 0.38 }), n);
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 1;
    this.scene.add(this.blobs);
  }
  buildDebris() {
    this.dN = 160;
    this.dP = new Float32Array(this.dN * 3).fill(-9);
    this.dV = new Float32Array(this.dN * 3);
    this.dL = new Float32Array(this.dN);
    this.dI = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dP, 3));
    const e = this.m.env;
    this.debris = new THREE.Points(g, new THREE.PointsMaterial({ color: e.snow ? 0xffffff : e.rain > 0.3 ? 0xc9d8dc : 0x4d6b22, size: e.rain > 0.3 ? 0.05 : 0.055, transparent: true, opacity: 0.85 }));
    this.debris.frustumCulled = false;
    this.scene.add(this.debris);
  }
  spray(x, z, vx, vz, n) {
    for (let k = 0; k < n; k++) {
      const i = this.dI++ % this.dN;
      this.dP.set([x + (Math.random() - 0.5) * 0.3, 0.05, z + (Math.random() - 0.5) * 0.3], i * 3);
      this.dV.set([vx * Math.random() + (Math.random() - 0.5) * 2, 1 + Math.random() * 2.2, vz * Math.random() + (Math.random() - 0.5) * 2], i * 3);
      this.dL[i] = 0.8;
    }
  }

  // Guarda as posições antes do passo da simulação (interpolação).
  snap(m) {
    let i = 0;
    for (const px of this.px) {
      const p = px.src;
      this.prev[i++] = p.x;
      this.prev[i++] = p.y || 0;
      this.prev[i++] = p.z;
      this.prev[i++] = p.face;
    }
    this.prev[i++] = m.ball.x;
    this.prev[i++] = m.ball.y;
    this.prev[i] = m.ball.z;
  }

  // Eventos da partida que mexem com a imagem.
  onEvent(e) {
    const m = this.m;
    const S = this.stadium;
    if (e.type === 'cut') this.cutNext = true;
    else if (e.type === 'goal') {
      S.cheer(e.team === 0, 1);
      this.shake = 0.5;
    } else if (e.type === 'shot') S.cheer(e.p.team === 0, 0.35 + e.xg * 0.5);
    else if (e.type === 'save' || e.type === 'post' || e.type === 'miss') {
      S.cheer(true, 0.4);
      S.cheer(false, 0.4);
    } else if (e.type === 'kick' && e.v > 15 && m.ball.y < 0.6) this.spray(m.ball.x, m.ball.z, m.ball.vx * 0.12, m.ball.vz * 0.12, m.env.rain > 0.3 ? 10 : 5);
    else if (e.type === 'tackle' && e.p) this.spray(e.p.x, e.p.z, e.p.vx * 0.5, e.p.vz * 0.5, 9);
    else if (e.type === 'card') {
      this.cardT = 2.2;
      this.cardMesh.material.color.set(e.red ? 0xe02020 : 0xffd400);
    } else if (e.type === 'end') {
      const w = m.winner();
      if (w >= 0) S.cheer(w === 0, 0.95);
    }
  }

  // ---------- quadro ----------
  // o: { alpha, aim, sel, frozen }
  render(dt, o = {}) {
    this.t += dt;
    const m = this.m;
    if (!m) return;
    if (this.rep) this.playReplay(dt);
    else {
      this.sync(dt, o.alpha === undefined ? 1 : o.alpha, m);
      this.drawMarks(m, o);
    }
    this.finish(dt, m);
  }

  sync(dt, al, m) {
    const pv = this.prev;
    const b = m.ball;
    const bx = this.bx;
    const i0 = this.px.length * 4;
    const jump = hyp(b.x - pv[i0], b.z - pv[i0 + 2]) > 3;
    const k = jump ? 1 : al;
    bx.x = lerp(pv[i0], b.x, k);
    bx.y = lerp(pv[i0 + 1], b.y, k);
    bx.z = lerp(pv[i0 + 2], b.z, k);
    if (this.cardT > 0) this.cardT -= dt;
    this.px.forEach((px, i) => {
      const p = px.src;
      const f = this.figs[i];
      const hide = p.off;
      f.root.visible = !hide;
      if (hide) return;
      if (p.dirty) {
        p.dirty = false;
        f.dress(this.look(p));
      }
      const j = hyp(p.x - pv[i * 4], p.z - pv[i * 4 + 2]) > 2 ? 1 : al;
      px.x = lerp(pv[i * 4], p.x, j);
      px.y = lerp(pv[i * 4 + 1], p.y || 0, j);
      px.z = lerp(pv[i * 4 + 2], p.z, j);
      px.face = pv[i * 4 + 3] + angDiff(pv[i * 4 + 3], p.face) * j;
      if (px.ref) {
        px.sig = p.sig ? p.sig.k : i === 22 && this.cardT > 0 ? 'card' : null;
      } else {
        px.hold = m.holder === p && !(p.act && p.act.k === 'throw');
        px.alert = p.gk && (Math.abs(b.x - p.x) < 32 || !!m.shot);
        const lose = m.phase === 'goal' ? m.goalInfo.team !== p.team : m.phase === 'end' && m.winner() >= 0 && m.winner() !== p.team;
        px.sad = lose && p.seed % 1 < 0.45 && !p.act && hyp(p.vx, p.vz) < 1;
      }
      f.update(px, dt, this.t, bx);
    });
    this.cardMesh.visible = this.cardT > 0;
    // Bola
    const B = this.ball;
    B.position.set(bx.x, bx.y * 1.0 + R * 0.12, bx.z);
    B.scale.setScalar(clamp(this.cam.position.distanceTo(B.position) / 42, 1, 1.55));
    const w = Math.hypot(b.wx, b.wy, b.wz);
    if (w > 0.05 && dt > 0) {
      AX.set(b.wx / w, b.wy / w, b.wz / w);
      Q.setFromAxisAngle(AX, Math.min(w * dt, 1.2));
      B.quaternion.premultiply(Q);
    }
    this.record(dt);
  }

  drawMarks(m, o) {
    const vis = o.marks !== false && (m.phase === 'play' || m.phase === 'set' || m.phase === 'dead');
    const s = vis && m.user.team >= 0 ? m.user.sel : null;
    this.mSel.visible = this.mArrow.visible = !!s && !s.off;
    if (s) {
      const i = m.all.indexOf(s);
      const px = this.px[i];
      this.mSel.position.set(px.x, 0.03, px.z);
      this.mArrow.position.set(px.x, (px.y || 0) + 2.25 * s.hk + 0.06 * Math.sin(this.t * 5), px.z);
      this.mArrow.rotation.y = this.t * 2;
      const c = this.cam.position.distanceTo(this.mArrow.position) / 34;
      this.mArrow.scale.setScalar(clamp(c, 0.7, 1.9));
    }
    const to = vis && m.kick.to && m.kick.team === m.user.team && !m.ctrl && m.t - m.kick.t < 2.5 ? m.kick.to : null;
    this.mTo.visible = !!to && to !== s;
    if (to) this.mTo.position.set(this.px[m.all.indexOf(to)].x, 0.03, this.px[m.all.indexOf(to)].z);
    // Mira da bola parada
    const A = o.aim;
    const r = m.restart;
    this.mLine.visible = this.mAim.visible = this.mDot.visible = false;
    if (A && r && m.phase === 'set') {
      const goal = r.type === 'penalty' || (r.type === 'freekick' && r.direct);
      if (goal) {
        const sd = m.teams[r.team].dir;
        this.mAim.visible = true;
        this.mAim.position.set(sd * (F.L - 0.05), A.gy, A.gz);
        this.mAim.rotation.y = -sd * Math.PI / 2;
        this.mAim.scale.setScalar(1 + 0.1 * Math.sin(this.t * 6));
      } else {
        const L = r.type === 'throwin' ? 12 : 16 + (o.pw || 0) * 34;
        this.mLine.visible = true;
        this.mLine.position.set(r.x, 0.03, r.z);
        this.mLine.rotation.y = A.a;
        this.mLine.scale.set(0.14, 1, L);
        this.mDot.visible = true;
        this.mDot.position.set(r.x + Math.sin(A.a) * L, 0.03, r.z + Math.cos(A.a) * L);
      }
    }
  }

  finish(dt, m) {
    // Sombras de contato (à noite, quatro sombras alongadas dos refletores)
    let n = 0;
    const put = (x, z, sx, sz, ry) => {
      EU.set(0, ry, 0);
      Q.setFromEuler(EU);
      MT.compose(V1.set(x, 0.015 + n * 0.00005, z), Q, V2.set(sx, 1, sz));
      this.blobs.setMatrixAt(n++, MT);
    };
    const shade = (x, y, z, r, len) => {
      const k = Math.max(0, 1 - y * 0.35);
      if (!this.atm.night) return put(x, z, r * 2 * (1 + y * 0.3) * (k > 0 ? 1 : 0), r * 2 * (k > 0 ? 1 : 0), 0);
      for (const [a, b] of [[0.8, 0.6], [-0.8, 0.6], [0.8, -0.6], [-0.8, -0.6]]) {
        const l = len + y;
        put(x + a * (l * 0.42 + y * 0.6), z + b * (l * 0.42 + y * 0.6), r * 1.2, l, Math.atan2(a, b));
      }
    };
    this.figs.forEach((f) => (f.root.visible ? shade(f.x, f.y, f.z, 0.36, 1.05) : shade(0, 9, 0, 0, 0)));
    shade(this.ball.position.x, this.ball.position.y - R, this.ball.position.z, 0.13, 0.22);
    this.blobs.count = n;
    this.blobs.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.dN; i++) {
      if (this.dL[i] <= 0) continue;
      this.dL[i] -= dt;
      this.dV[i * 3 + 1] -= 9.8 * dt;
      for (let c = 0; c < 3; c++) this.dP[i * 3 + c] += this.dV[i * 3 + c] * dt;
      if (this.dL[i] <= 0) this.dP[i * 3 + 1] = -9;
    }
    this.debris.geometry.attributes.position.needsUpdate = true;

    this.camera(dt, m);
    const bp = this.ball.position;
    const net = this.rep ? this.repBall : m.ball;
    this.stadium.update(dt, this.t, { x: bp.x, y: bp.y, z: bp.z, vx: net.vx, vy: net.vy, vz: net.vz, in: Math.abs(bp.x) > F.L + 0.1 && Math.abs(bp.z) < F.GW + 0.2 ? 1 : 0 });
    // Esconde a arquibancada que ficaria na frente da câmera.
    const c = this.cam.position;
    const T0 = this.stadium.pr.tiers[0][0] - 1.6;
    const sd = this.stadium.sides;
    sd.S.visible = c.z < F.W + T0;
    sd.N.visible = c.z > -F.W - T0;
    sd.E.visible = c.x < F.L + T0;
    sd.W.visible = c.x > -F.L - T0;
    this.focus.copy(this.cl).setY(0);
    this.focus.x = clamp(this.focus.x, -46, 46);
    this.focus.z = clamp(this.focus.z, -30, 30);
    if (this.sky.update(dt, this.t, this.cam, this.focus, this.h * this.r.getPixelRatio()) && this.onThunder) this.onThunder();
    this.r.render(this.scene, this.cam);
  }

  // ---------- câmeras ----------
  camera(dt, m) {
    const b = this.ball.position;
    const o = this.over || (this.rep ? null : this.setCam(m));
    let pos = V1;
    let look = V2;
    let fov = 30;
    let k = 3.2;
    const wide = clamp(1.78 / this.cam.aspect, 0.8, 1.6);
    if (this.rep) {
      this.repCam(pos, look);
      fov = this.repFov || 32;
      k = 99;
    } else if (o) {
      const r = o(this.t, dt, pos, look, this);
      fov = (r && r.fov) || 34;
      k = (r && r.k) || 5;
    } else {
      let mode = this.mode;
      if (this.portrait && mode === 'tv') mode = 'ataque';
      const lead = m.ctrl ? m.teams[m.ctrl.team].dir * 4 : clamp(m.ball.vx * 0.35, -7, 7);
      this.ld = damp(this.ld || 0, lead, 1.6, dt);
      const fx = clamp(b.x + this.ld, -45, 45);
      const fz = clamp(b.z, -30, 30);
      if (mode === 'ataque') {
        const d = m.user.team >= 0 ? m.teams[m.user.team].dir : 1;
        const bk = this.portrait ? 25 : 19;
        const ht = this.portrait ? 19 : 11.5;
        pos.set(clamp(fx, -44, 44) - d * bk, ht, fz * 0.72);
        look.set(fx + d * (this.portrait ? 3.5 : 6), 0, fz * 0.8);
        fov = this.portrait ? 50 : 36;
        k = 3;
      } else if (mode === 'aerea') {
        pos.set(fx * 0.92, 40, 44 + fz * 0.4);
        look.set(fx, 0, fz * 0.55 + 0.5);
        fov = 32 * wide;
      } else {
        pos.set(fx * 0.8, 19.5, 58 + fz * 0.28);
        look.set(fx, 0.4, fz * 0.62 - 0.5);
        fov = ((this.h < 520 ? 21.5 : 24.5) + fz * 0.05) * lerp(1, wide, 0.55);
      }
      k = mode === 'ataque' ? 3 : 3.6;
    }
    if (this.cutNext || k >= 99) {
      this.cutNext = false;
      this.cp.copy(pos);
      this.cl.copy(look);
      this.cf = fov;
      this.ld = this.ld || 0;
    } else {
      const e = 1 - Math.exp(-k * dt);
      this.cp.lerp(pos, e);
      this.cl.lerp(look, e);
      this.cf += (fov - this.cf) * e;
    }
    this.shake = Math.max(0, this.shake - dt * 0.5);
    this.cam.position.copy(this.cp);
    if (this.shake > 0) {
      this.cam.position.x += Math.sin(this.t * 31) * 0.12 * this.shake;
      this.cam.position.y += Math.sin(this.t * 37) * 0.12 * this.shake;
    }
    this.cam.fov = this.cf;
    this.cam.lookAt(this.cl);
    this.cam.updateProjectionMatrix();
    this.yaw = Math.atan2(this.cl.x - this.cp.x, this.cl.z - this.cp.z); // direção "para cima" do controle
  }

  // Bola parada: câmera atrás do cobrador.
  setCam(m) {
    const r = m.restart;
    if (!r || !r.taker) return null;
    const live = m.phase === 'set' || (m.phase === 'play' && m.t - m.kick.t < 1.7 && m.kick.p === r.taker) || m.phase === 'penwait';
    if (!live) {
      this.wasSet = null;
      return null;
    }
    const s = m.teams[r.team].dir;
    const mine = m.user.team === r.team;
    const goal = r.type === 'penalty' || (r.type === 'freekick' && r.direct && mine);
    const corner = r.type === 'corner' && mine;
    if (!goal && !corner) return null;
    if (this.wasSet !== r) {
      this.wasSet = r;
      this.cutNext = true;
    }
    const pt = this.portrait;
    if (corner)
      return (t, dt, p, l) => {
        const a = Math.atan2(s * (F.L - 9) - r.x, -r.z);
        p.set(r.x - Math.sin(a) * 11, 7.5, r.z - Math.cos(a) * 11);
        l.set(r.x + Math.sin(a) * 17, 0.5, r.z + Math.cos(a) * 17);
        return { fov: pt ? 52 : 40, k: 4 };
      };
    return (t, dt, p, l) => {
      const a = Math.atan2(s * F.L - r.x, -r.z);
      const pen = r.type === 'penalty';
      const bk = pen ? 9 : 8.5;
      p.set(r.x - Math.sin(a) * bk, pen ? 3 : 2.9, r.z - Math.cos(a) * bk + (pen ? -1.6 : 0));
      l.set(s * F.L, pen ? 1.1 : 1.5, 0);
      return { fov: pt ? (pen ? 44 : 40) : pen ? 34 : 32, k: 5 };
    };
  }

  // Câmeras especiais usadas pela interface.
  camIntro() {
    const h = this.stadium.pr.h;
    const t0 = this.t;
    this.cutNext = true;
    this.over = (t, dt, p, l) => {
      const a = -0.75 + (t - t0) * 0.055;
      p.set(Math.sin(a) * 58, h * 0.55 + 8 - Math.min(6, (t - t0) * 0.5), Math.cos(a) * 46);
      l.set(0, 1, -4);
      return { fov: this.portrait ? 62 : 44, k: 6 };
    };
  }
  camPlayer(i, o = {}) {
    const f = this.figs[i];
    const t0 = this.t;
    this.cutNext = true;
    this.over = (t, dt, p, l) => {
      const a = f.face + (o.a || 0) + (t - t0) * 0.13;
      const d = (o.d || 5.2) * (this.portrait ? 1.15 : 1);
      p.set(clamp(f.x + Math.sin(a) * d, -F.L - 6, F.L + 6), o.y || 1.5, clamp(f.z + Math.cos(a) * d, -F.W - 6, F.W + 6));
      l.set(f.x, 1.15 + f.y, f.z);
      return { fov: this.portrait ? 40 : 30, k: 7 };
    };
  }
  camFree() {
    this.over = null;
    this.cutNext = true;
  }

  // ---------- replays ----------
  record(dt) {
    const r = this.rec;
    r.t += dt;
    if (r.t < 1 / REC_HZ) return;
    r.t = Math.min(r.t - 1 / REC_HZ, 1 / REC_HZ);
    const N = 25 * FR + 7;
    let o = (r.n % r.cap) * N;
    const B = r.buf;
    for (const f of this.figs) {
      B.set(f.pose, o);
      o += POSE;
      B[o++] = f.x;
      B[o++] = f.y;
      B[o++] = f.z;
      B[o++] = f.face;
      B[o++] = f.root.visible ? 1 : 0;
    }
    const b = this.ball;
    B.set([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], o);
    r.n++;
  }
  // Marca o instante do gol: o replay cobre de 5,5 s antes até 1,2 s depois.
  markReplay() {
    this.repMark = this.rec.n;
  }
  startReplay(angle = 0, o = {}) {
    const r = this.rec;
    if (this.repMark === undefined) return false;
    const a = Math.max(0, r.n - r.cap + 1, this.repMark - Math.round((o.before || 4.6) * REC_HZ));
    const b = Math.min(r.n - 2, this.repMark + Math.round((o.after || 1.3) * REC_HZ));
    if (b - a < 20) return false;
    this.rep = { a, b, f: a, angle, sp: o.speed || 0.62, side: Math.sign(this.goalX || 1) };
    this.repBall = { vx: 0, vy: 0, vz: 0 };
    this.marks.visible = false;
    this.cardMesh.visible = false;
    return true;
  }
  stopReplay() {
    this.rep = null;
    this.marks.visible = true;
    this.cutNext = true;
  }
  playReplay(dt) {
    const P = this.rep;
    const r = this.rec;
    // Fica mais lento perto do gol.
    const near = 1 - smooth(12, 40, this.repMark - P.f);
    P.f += dt * REC_HZ * lerp(P.sp * 1.5, P.sp * 0.6, near);
    if (P.f >= P.b) {
      P.f = P.b;
      P.done = true;
    }
    const N = 25 * FR + 7;
    const i = Math.floor(P.f);
    const k = P.f - i;
    let a = (i % r.cap) * N;
    let b = (Math.min(i + 1, P.b) % r.cap) * N;
    const B = r.buf;
    for (const f of this.figs) {
      for (let q = 0; q < POSE; q++) f.pose[q] = lerp(B[a + q], B[b + q], k);
      a += POSE;
      b += POSE;
      const jump = Math.abs(B[a] - B[b]) + Math.abs(B[a + 2] - B[b + 2]) > 2;
      const kk = jump ? 0 : k;
      f.x = lerp(B[a], B[b], kk);
      f.y = lerp(B[a + 1], B[b + 1], kk);
      f.z = lerp(B[a + 2], B[b + 2], kk);
      f.face = B[a + 3] + angDiff(B[a + 3], B[b + 3]) * kk;
      f.root.visible = B[a + 4] > 0.5;
      a += 5;
      b += 5;
      f.apply();
    }
    const p = this.ball.position;
    p.set(lerp(B[a], B[b], k), lerp(B[a + 1], B[b + 1], k), lerp(B[a + 2], B[b + 2], k));
    Object.assign(this.repBall, { vx: (B[b] - B[a]) * REC_HZ, vy: (B[b + 1] - B[a + 1]) * REC_HZ, vz: (B[b + 2] - B[a + 2]) * REC_HZ });
    Q.set(B[a + 3], B[a + 4], B[a + 5], B[a + 6]);
    Q2.set(B[b + 3], B[b + 4], B[b + 5], B[b + 6]);
    this.ball.quaternion.slerpQuaternions(Q, Q2, k);
  }
  repCam(p, l) {
    const P = this.rep;
    const b = this.ball.position;
    const s = P.side;
    this.rl = this.rl || new THREE.Vector3();
    if (P.f <= P.a + 1.5 || !P.init) {
      P.init = true;
      this.rl.copy(b);
    }
    this.rl.lerp(b, 0.16);
    const pt = this.portrait;
    if (P.angle === 0) {
      // Atrás do gol, alta
      p.set(s * (F.L + 7.5), 4.6, -5.5);
      l.set(lerp(this.rl.x, s * F.L, 0.25), 0.9, this.rl.z * 0.8);
      this.repFov = pt ? 60 : 44;
    } else if (P.angle === 1) {
      // Lateral rente ao gramado, acompanhando
      p.set(lerp(this.rl.x, s * F.L, 0.45) - s * 5, 1.7, F.W - 9);
      l.set(this.rl.x, 1, this.rl.z);
      this.repFov = pt ? 46 : 30;
    } else if (P.angle === 2) {
      // Por trás do chute
      p.set(this.rl.x - s * 12, 4.2, this.rl.z * 1.15 + 3.5);
      l.set(this.rl.x + s * 5, 1, this.rl.z * 0.8);
      this.repFov = pt ? 54 : 38;
    } else {
      p.set(s * (F.L - 14), 15, 24);
      l.set(this.rl.x, 0.5, this.rl.z);
      this.repFov = pt ? 58 : 38;
    }
  }

  // Projeta um ponto do mundo em pixels da tela.
  project(x, y, z) {
    V1.set(x, y, z).project(this.cam);
    return { x: (V1.x * 0.5 + 0.5) * this.w, y: (-V1.y * 0.5 + 0.5) * this.h, ok: V1.z < 1 };
  }
}
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const AX = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const MT = new THREE.Matrix4();
const EU = new THREE.Euler();
