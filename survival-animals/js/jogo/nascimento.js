// O primeiro dia de uma espécie começa no ninho: um casal guarda os ovos, um deles balança, racha aos poucos e o filhote (o próprio
// animal do jogador) sai da casca. Depois da cena os pais continuam por perto: a mãe protege e o pai caça e traz comida.
import * as THREE from 'three';
import { clamp, lerp, suave, sorteador, PI2 } from '../nucleo/util.js';
import { atmosfera, U } from '../graficos/atmosfera.js';
import { alturaEm, margemEm } from '../mundo/relevo.js';
import { Ninhos } from '../fauna/ninho.js';

const S1 = 3.6, S2 = 10.4, S3 = 15.2, FIM = 19.6; // plano aberto, ovo rachando, filhote saindo, encontro com a mãe
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();
/** corte irregular entre a tampa e o fundo da casca */
const borda = (a) => 0.16 + 0.10 * Math.sin(a * 5 + 0.6) + 0.07 * Math.sin(a * 11 + 2.1) + 0.05 * Math.sin(a * 17);
/** casca de ovo de 1 m de comprimento, deitado em Z; `parte` 0 inteiro, 1 fundo, 2 tampa */
function casca(parte) {
  const nu = 44, nv = 30, p = [], n = [], id = [], g = new THREE.BufferGeometry(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * PI2, t = parte === 0 ? j / nv * Math.PI : parte === 1 ? lerp(Math.PI * 0.5 - borda(a), Math.PI, j / nv) : lerp(0, Math.PI * 0.5 - borda(a), j / nv), s = Math.sin(t), y = Math.cos(t), x = s * Math.cos(a), z = s * Math.sin(a), k = 1 - 0.13 * z; p.push(x * 0.335 * k, y * 0.335 * k, z * 0.5); n.push(x, y, z * 0.7); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = j * (nu + 1) + i, B = A + nu + 1; id.push(A, A + 1, B, A + 1, B + 1, B); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id); return g;
}
export class Nascimento {
  constructor(jogo) { this.j = jogo; this.ativo = false; this.eventos = {}; this.uR = { value: 0 }; }
  /** esta vida ainda não viu o próprio nascimento? */
  get devido() { const J = this.j.jogador; return !J.v.nasceu && J.fase === 0 && J.v.pts < 6 && !(J.v.dias > 0); }
  #material(uR = this.uR, chave = 'ovo') {
    return atmosfera(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), (s) => { s.uniforms.uRa = uR; s.vertexShader = 'varying vec3 vO, vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vNo = normal;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uRa; varying vec3 vO, vNo;\nfloat linha(vec3 p, float e, float w){ float a = texture2D(uRuido, p.xz * e + p.y * 0.31).r, b = texture2D(uRuido, p.yz * e * 1.3 + p.x * 0.47 + 0.4).r; return smoothstep(w, 0.0, abs(a * 0.6 + b * 0.4 - 0.5)); }\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
        { float gr = texture2D(uRuido, vO.xz * 5.0 + vO.y * 3.0).r, mn = texture2D(uRuido, vO.xz * 0.9 + vO.y * 0.7).g; vec3 c = mix(vec3(0.80, 0.74, 0.60), vec3(0.93, 0.89, 0.78), gr) * (0.80 + 0.35 * mn); c = mix(c, vec3(0.36, 0.27, 0.17), smoothstep(0.10, -0.30, vO.y) * 0.65 * (0.5 + mn));
          float d = distance(vO, vec3(0.10, 0.29, 0.16)), al = uRa * 1.35, r1 = linha(vO, 0.62, 0.020 + 0.018 * uRa) * smoothstep(al, al - 0.18, d + 0.10 * (gr - 0.5)), r2 = linha(vO + 0.37, 1.5, 0.018) * smoothstep(al - 0.35, al - 0.60, d), r = clamp(max(r1, r2 * 0.7), 0.0, 1.0) * step(0.005, uRa); c = mix(c, vec3(0.10, 0.065, 0.045), r); if (!gl_FrontFacing) c = vec3(0.86, 0.72, 0.62) * (0.45 + 0.3 * gr); diffuseColor.rgb = c * 0.92; }`); }, chave);
  }
  /** lugar seco e plano perto da margem inicial */
  #lugar(i) { let m = null; for (let k = 0; k < 160; k++) { const a = k * 2.399, d = 2 + Math.sqrt(k) * 1.15, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (!Ninhos.serve(x, z, 1.2)) continue; const n = d + Math.abs(margemEm(x, z) - 5) * 0.8; if (!m || n < m.n) m = { x, z, n }; } return m; }
  comeca(inicio) {
    const j = this.j, f = j.fauna, J = j.jogador, m = j.modelo, L = this.#lugar(inicio); if (!L) { J.v.nasceu = true; return false; } this.ativo = true; this.t = 0; this.L = L; const cfg = m.cfg, comp = J.comprimento; this.T = clamp(0.40 * comp, 0.24, 1.0); this.y = alturaEm(L.x, L.z);
    // rumo do rio: o filhote sai da casca de frente para a água
    { const gx = margemEm(L.x + 3, L.z) - margemEm(L.x - 3, L.z), gz = margemEm(L.x, L.z + 3) - margemEm(L.x, L.z - 3); this.r = Math.atan2(-gx, -gz); } const s = Math.sin(this.r), c = Math.cos(this.r);
    this.ninho = f.ninhos.cria({ x: L.x, z: L.z, especie: m.id, cfg, p: 1, aberto: true }); Object.assign(this.ninho, { est: 'cena', ovos: 0, gira: this.r }); this.k = this.ninho.k; const R = (cfg.tamanhoCorpo ?? 1) * cfg.comprimento * 0.34 + 1.7 * this.k; this.pais = f.pais(m.id, { x: L.x - c * R - s * 0.6, z: L.z + s * R - c * 0.6, rumo: this.r + 1.1 }, { x: L.x + s * (R + 5.5) + c * 3.5, z: L.z + c * (R + 5.5) - s * 3.5, rumo: this.r + Math.PI - 0.3 }); this.pais.mae.muda('cena', this.ninho); this.pais.pai.muda('cena', this.ninho); this.pais.pai.vem = true;
    this.g = new THREE.Group(); const mt = (this.mat ??= this.#material()), topo = this.y + 0.30 * this.k; this.ovos = []; const r = sorteador(77); for (let i = 0; i < 5; i++) { const q = [1.68, 2.43, 3.14, 3.97, 4.78][i], a = this.r + q, d = this.T * (i === 2 ? 1.72 : Math.hypot(0.5 * Math.cos(q), 0.36 * Math.sin(q)) + 0.54), o = new THREE.Mesh(this.gI ??= casca(0), this.#inteiro()); /* os outros ovos ficam dos lados e atrás, de ponta para ele, sem se atravessar; o vão de trás recebe a tampa */ o.position.set(L.x + Math.sin(a) * d, topo + 0.24 * this.T, L.z + Math.cos(a) * d); o.rotation.set((r() - 0.5) * 0.3, a + (r() - 0.5) * 0.24, (r() - 0.5) * 0.5); o.scale.setScalar(this.T * (0.94 + 0.1 * r())); o.castShadow = o.receiveShadow = true; this.g.add(o); }
    this.ovo = new THREE.Group(); this.ovo.position.set(L.x, topo + 0.33 * this.T, L.z); this.ovo.rotation.set(-0.10, this.r, 0); this.ovo.scale.setScalar(this.T); this.baixo = new THREE.Mesh(this.g1 ??= casca(1), mt); this.tampa = new THREE.Mesh(this.g2 ??= casca(2), mt); for (const q of [this.baixo, this.tampa]) { q.castShadow = q.receiveShadow = true; this.ovo.add(q); } this.g.add(this.ovo);
    // lascas que saltam
    this.lascas = Array.from({ length: 16 }, (_, i) => { const a = r() * PI2, g = new THREE.BufferGeometry(), w = 0.05 + 0.07 * r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, -w * 0.6, w, 0.01, -w * 0.4, 0.2 * w, 0.02, w, -w * 0.5, 0.0, w * 0.6], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new THREE.Mesh(g, this.#inteiro()); o.scale.setScalar(this.T); o.visible = false; o.castShadow = true; this.g.add(o); return { o, a, v: new THREE.Vector3(), quando: 5.4 + i * 0.33 + r() * 0.2, no: false }; }); j.cena.add(this.g);
    this.uR.value = 0; this.som = 0; m.raiz.visible = false; J.imune = true; this.S = m.escala; this.rob = m.robusto - 1; this.inf = m.infantil ?? 1; this.#poeFilhote(0); return true;
  }
  /** os ovos parados usam o mesmo material sem rachaduras */
  #inteiro() { return this.matI ??= this.#material({ value: 0 }, 'ovoI'); }
  /** coloca o filhote dentro (u = 0) ou fora (u = 1) da casca */
  #poeFilhote(u) { const j = this.j, L = this.L, s = Math.sin(this.r), c = Math.cos(this.r), k = lerp(0.42, 1, suave(0.05, 0.75, u)), d = lerp(-0.05 * this.T, 0.62 * this.T + 0.9 * this.k + 0.30 * j.jogador.comprimento, u), m = j.modelo, ctl = j.ctl; m.porte(this.S * k, this.rob, this.inf); j.anim.medidas(this.S * k); ctl.troca(m, j.anim); const e = ctl.e; e.x = L.x + s * d; e.z = L.z + c * d; e.rumo = this.r; this.kF = k; return d; }
  /** o chão visto pelo filhote: o fundo da casca, a beirada do ninho e a areia */
  #chao = (x, z) => { const L = this.L, h = alturaEm(x, z), d = Math.hypot(x - L.x, z - L.z), n = this.k; return Math.max(h, this.y + (d < 0.98 * n ? 0.42 * n * Math.sqrt(Math.max(0, 1 - (d / (0.98 * n)) ** 2)) - 0.10 * n + 0.03 : 0), d < 0.36 * this.T ? this.y + 0.30 * n + 0.10 * this.T * (1 - suave(0.1, 0.36, d / this.T)) + 0.02 : -9); };

  passo(dt) {
    const j = this.j, t0 = this.t, t = (this.t += dt), L = this.L, a = j.audio, s = Math.sin(this.r), c = Math.cos(this.r), O = this.ovo; if (!this.leg && t > 0.4) { this.leg = true; this.eventos.legenda?.(`Ninho de ${j.modelo.cfg.nome}`, 'O sol nasce sobre o ninho. Um dos ovos se mexeu.'); }
    // ---- ovo: balança cada vez mais, racha por etapas e a tampa cede
    const etapa = [4.4, 5.6, 6.7, 7.7, 8.6, 9.4, 10.1], pulso = etapa.reduce((m, q) => Math.max(m, t > q ? Math.exp(-(t - q) * 3.4) * Math.min(1, (t - q) * 20) : 0), 0); for (let i = 0; i < etapa.length; i++) if (t0 < etapa[i] && t >= etapa[i]) { a.ovo?.(0.9); if (i > 3) a.rugido?.(0.9, 0.35, 2, 0, true); this.j.cam.treme(0.15); } const R = etapa.reduce((m, q, i) => m + suave(q, q + 0.35, t) / etapa.length, 0); this.uR.value = R; O.rotation.z = 0.16 * pulso * Math.sin(t * 27); O.rotation.x = -0.10 + 0.10 * pulso * Math.sin(t * 21 + 1) + 0.06 * suave(S2, S3, t);
    const ab = suave(S2 - 0.2, S2 + 1.0, t), em = suave(7.7, S2, t) * (0.5 + 0.5 * Math.sin(t * 9)) * 0.06; this.tampa.position.set(0, 0.10 * em * 8 * 0.1 + em * 0.3 + ab * 0.02, -0.62 * ab); this.tampa.rotation.x = -em - ab * 2.05; this.tampa.position.y -= 0.28 * ab * ab; if (t0 < S2 && t >= S2) { a.ovo?.(1.2); a.garra?.(0.25); this.eventos.legenda?.('', 'Você está nascendo'); }
    for (const l of this.lascas) { if (t < l.quando) continue; const o = l.o; if (!o.visible) { o.visible = true; const q = l.a; _a.set(Math.cos(q) * 0.27, 0.12 + 0.1 * Math.sin(q * 3), Math.sin(q) * 0.40).multiplyScalar(this.T).applyQuaternion(O.quaternion).add(O.position); o.position.copy(_a); l.v.set(_a.x - O.position.x, 0.5, _a.z - O.position.z).multiplyScalar(1.5).add(_b.set(0, 0.6 + 0.5 * Math.abs(Math.sin(q * 7)), 0)); l.g = 5 + 6 * Math.abs(Math.sin(q * 5)); } if (l.no) continue; l.v.y -= 9.8 * dt; o.position.addScaledVector(l.v, dt); o.rotation.x += l.g * dt; o.rotation.z += l.g * 0.6 * dt; const h = this.#chao(o.position.x, o.position.z) + 0.012; if (o.position.y < h) { o.position.y = h; l.no = true; o.rotation.set((Math.sin(l.a * 9)) * 0.35, l.a, (Math.cos(l.a * 7)) * 0.35); } }
    // ---- filhote: força a tampa com o focinho, sai aos trancos e pisa na areia
    const m = j.modelo, A = j.anim, e = j.ctl.e; if (t > S2 - 1.2) { m.raiz.visible = true; const u0 = this.u ?? 0, q = clamp((t - S2 - 0.5) / (S3 - S2 - 0.5), 0, 1), u = (this.u = Math.max(u0, clamp(q + 0.045 * Math.sin(q * 19) * (1 - q), 0, 1))); const d0 = this.dF ?? 0, d = (this.dF = this.#poeFilhote(u)); e.vel = clamp((d - d0) / Math.max(dt, 1e-3), 0, 0.9); e.giro = 0; e.nadar = e.submerso = 0; e.vx = s * e.vel; e.vz = c * e.vel; e.erguer = true; e.olharY = 0.35 * Math.sin(t * 2.3) * suave(S3 - 1, S3 + 1, t); e.olharP = 0.25 * (1 - q); const G = this.#chao, H = A.centro; e.y = Math.max((G(e.x + s * H, e.z + c * H) + G(e.x - s * H, e.z - c * H)) / 2, G(e.x, e.z) - 0.05) + A.apoio; A.atualiza(dt, e, G); m.uMolhado.value = lerp(1, 0.6, q); if (t0 < S2 + 1.4 && t >= S2 + 1.4) a.rugido?.(0.9, 0.7, 1, 0, true); if (t0 < S3 + 0.6 && t >= S3 + 0.6) { a.rugido?.(0.9, 0.9, 1, 0, true); A.eventos.estaloMudo = true; } }
    // ---- a mãe se aproxima e responde; o pai sai da água
    if (t0 < S3 && t >= S3) { this.eventos.legenda?.('', 'A mãe protege você. O pai sai para caçar.'); const q = this.pais.mae; q.olhaCria = true; q.ruge(); }
    this.#camera(t); if (t >= FIM) this.#fim();
  }
  #camera(t) {
    const C = this.j.cam, k = C.cam, L = this.L, s = Math.sin(this.r), c = Math.cos(this.r), E = this.ovo.position, T = this.T, g = Math.max(1, this.j.modelo.cfg.comprimento / 5), p = (f, l, y) => _a.set(L.x + s * f + c * l, y, L.z + c * f - s * l); let fov = 46; const y0 = this.y;
    if (t < S1) { const u = suave(0, S1, t); p(lerp(9.5, 7.2, u) * g, lerp(6.4, 4.6, u) * g, y0 + lerp(2.6, 1.7, u) * g); _b.set(E.x, E.y + 0.35 * g, E.z); fov = 44; }
    else if (t < S2) { const u = (t - S1) / (S2 - S1); p(lerp(2.5, 2.05, u) * T, lerp(1.6, 1.25, u) * T, E.y + lerp(0.95, 0.70, u) * T); _b.copy(E).y += 0.05 * T; fov = lerp(40, 33, u); }
    else if (t < S3) { const u = suave(S2, S3, t), F = this.j.anim.tresPontos.cabeca, d = this.j.jogador.comprimento; p(lerp(2.6 * T, 0.95 * d + 1.0 * this.k + 1.5 * T, u), lerp(1.4 * T, 1.25 * d, u), E.y + lerp(0.62 * T, 0.30 * d, u)); _b.copy(E); _b.lerp(F, suave(0.05, 0.45, u)); fov = lerp(36, 42, u); }
    else { const u = suave(S3, FIM, t), F = this.j.ctl.e, d = this.j.jogador.comprimento; p(lerp(0.95 * d + 1.0 * this.k + 1.5 * T, 1.6 * d + 2 * this.k, u), lerp(1.25 * d, 2.6 * d + 1.5, u), E.y + lerp(0.30 * d, 0.75 * d + 0.7, u)); _b.set(F.x, F.y + 0.05, F.z).lerp(E, 0.35 * u); fov = lerp(42, 50, u); }
    _a.y = Math.max(_a.y, alturaEm(_a.x, _a.z) + 0.16, 0.12); const tr = C.trem * C.trem * 0.03; C.trem = Math.max(0, C.trem - 0.03); k.fov = fov * (innerWidth < innerHeight ? 1.5 : 1); k.updateProjectionMatrix(); k.position.copy(_a).add(_v3(tr)); k.lookAt(_b); k.updateMatrixWorld(); C.pos.copy(k.position); C.submersa = false;
  }
  pula() { if (this.ativo) this.#fim(); }
  #fim() {
    const j = this.j, J = j.jogador, m = j.modelo; this.ativo = false; this.leg = false; this.u = this.dF = undefined; m.raiz.visible = true; this.S && m.porte(this.S, this.rob, this.inf); j.anim.medidas(this.S); j.ctl.troca(m, j.anim); const s = Math.sin(this.r), c = Math.cos(this.r), d = 0.62 * this.T + 0.9 * this.k + 0.30 * J.comprimento; j.ctl.poe(this.L.x + s * d, this.L.z + c * d, this.r); this.uR.value = 1; this.tampa.position.set(0, -0.30, -0.62); this.tampa.rotation.x = -2.15; for (const l of this.lascas) { l.o.visible = true; if (!l.no) { l.no = true; const x = this.L.x + Math.cos(l.a) * 0.8 * this.T, z = this.L.z + Math.sin(l.a) * 0.8 * this.T; l.o.position.set(x, this.#chao(x, z) + 0.012, z); } }
    J.v.nasceu = true; J.imune = false; this.ninho.est = 'nasceu'; this.ninho.t = -240; this.restos = 420; this.#cuidam(); this.eventos.fim?.(this.r);
  }
  #cuidam() { const J = this.j.jogador, f = this.j.fauna; for (const q of [this.pais.pai, this.pais.mae]) { q.cuida = J; q.cuidaAte = f.t + 1500; q.vem = false; q.lar = { x: J.e.x, z: J.e.z, r: 13 }; f.laco(q, J); q.muda('boia'); } this.pais.pai.tEntrega = f.t + 22; }
  /** quem continua uma vida de filhote reencontra os pais, sem repetir a cena */
  reencontra() { const J = this.j.jogador, e = J.e, f = this.j.fauna; this.limpa(); if (J.fase > 1) return; const s = Math.sin(e.rumo), c = Math.cos(e.rumo), R = 2.5 + J.m.cfg.comprimento * 0.5; this.pais = f.pais(J.especie, { x: e.x + c * R - s * 1.5, z: e.z - s * R - c * 1.5, rumo: e.rumo }, { x: e.x + s * (R + 8), z: e.z + c * (R + 8), rumo: e.rumo }); this.#cuidam(); }
  atualiza(dt) { if (this.restos > 0 && (this.restos -= dt) <= 0) this.#tiraRestos(); }
  #tiraRestos() { this.restos = 0; if (this.g) { this.g.removeFromParent(); for (const l of this.lascas) l.o.geometry.dispose(); this.g = null; } if (this.ninho) { this.j.fauna.ninhos.tira(this.ninho); this.ninho = null; } }
  limpa() { this.ativo = false; this.#tiraRestos(); if (this.pais) { for (const q of [this.pais.pai, this.pais.mae]) if (this.j.fauna.npcs.includes(q)) this.j.fauna.tira(q); this.pais = null; } }
}
const _v3 = (t) => _q3.set((Math.random() - 0.5) * t, (Math.random() - 0.5) * t, (Math.random() - 0.5) * t), _q3 = new THREE.Vector3();
