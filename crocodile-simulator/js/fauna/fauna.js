// Gerente da fauna: povoa o pantanal, resolve mordidas, grupos e disputas de território, e controla o custo (nível de detalhe e
// animação só para quem aparece na tela).
import * as THREE from 'three';
import { clamp, lerp, suave, sorteador } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { MODELOS, PEIXES, DOMINANTE } from '../config.js';
import { Molde } from '../crocodilo/modelo.js';
import { Navegacao, TERRITORIOS } from './navegacao.js';
import { CrocIA, ROTULO } from './crocodilo.js';
import { Peixe } from './peixe.js';

// quem mora onde (na ordem em que cada preset vai acrescentando animais)
const ELENCO = [
  { esp: 'pampa', t: 0, dom: true, grupo: 'P', agress: 0.55 }, { esp: 'austriaco', t: 1, dom: true, agress: 0.8 }, { esp: 'pampa', t: 0, grupo: 'P', agress: 0.45 }, { esp: 'pampa', t: 0, grupo: 'P', agress: 0.4 }, { esp: 'asiatico', t: 4, dom: true, agress: 0.75 }, { esp: 'sentinel', t: 3, agress: 0.4, x: -34, z: 24 },
  { esp: 'pampa', t: 0, grupo: 'P', agress: 0.5 }, { esp: 'alligator', t: 2, dom: true, grupo: 'B', agress: 0.75 }, { esp: 'austriaco', t: 3, agress: 0.55 },
  { esp: 'pampa', t: 0, grupo: 'P', agress: 0.35 }, { esp: 'alligator', t: 2, grupo: 'B', agress: 0.5 }, { esp: 'sentinel', t: 3, agress: 0.45, x: -40, z: 34 }, { esp: 'asiatico', t: 4, agress: 0.45, x: 90, z: 60 },
];

export class Fauna {
  constructor(jogo) { this.j = jogo; this.r = sorteador((Date.now() ^ 0x5bd1e995) >>> 0); this.t = 0; this.dt = 0.016; this.grupo = new THREE.Group(); this.grupo.name = 'fauna'; this.npcs = []; this.peixes = []; this.kalawis = []; this.cardumes = []; this.crocs = []; this.grupos = {}; this.moldes = {}; this.orc = 0; this.eventos = {}; this.quadro = 0; this.placas = []; this.proxDisputa = 40; this.volta = []; this._pt = []; this._e = new THREE.Sphere(); this._f = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._v = new THREE.Vector3(); }
  async carrega(prog) { const ids = [...Object.keys(MODELOS), ...Object.keys(PEIXES)], rec = {}; await Promise.all(ids.map(async (id) => { this.moldes[id] = await Molde.carrega(id, (b) => { rec[id] = b; prog?.(Object.values(rec).reduce((a, c) => a + c, 0)); }); })); }
  /** tudo o que um crocodilo pode comer */
  get presas() { return this.kalawis.length ? this.peixes.concat(this.kalawis) : this.peixes; }
  static bytes() { return [...Object.values(MODELOS), ...Object.values(PEIXES)].reduce((a, m) => a + m.bytesLeve, 0); }
  prepara(jogador) { this.nav = new Navegacao(); this.jogador = jogador; this.crocs = [jogador]; }

  // ---------------------------------------------------------------- população
  #croc(d) {
    const M = MODELOS[d.esp], T = { ...TERRITORIOS[d.t], i: d.t }, comp = M.comprimento, escala = d.dom ? (comp + DOMINANTE.extra) / comp : 0.90 + this.r() * 0.10, m = this.moldes[d.esp].cria({ escala, robusto: d.dom ? DOMINANTE.robusto : (this.r() - 0.5) * 0.06 });
    let g = null; if (d.grupo) g = this.grupos[d.grupo] ??= { nome: d.grupo, membros: [], lider: null }; let p = d.x !== undefined ? this.nav.fundo(this.r, { x: d.x, z: d.z, r: 12 }) : this.nav.fundo(this.r, T); p ??= this.nav.fundo(this.r);
    const c = new CrocIA(this, m, { territorio: d.dom || d.grupo ? T : { ...T, x: d.x ?? T.x, z: d.z ?? T.z }, dominante: !!d.dom, grupo: g, agress: d.agress, x: p.x, z: p.z }); c.def = d; if (g) this.#lider(g); this.grupo.add(m.raiz); this.npcs.push(c); this.crocs.push(c); return c;
  }
  #lider(g) { g.membros = g.membros.filter((m) => m.vivo && !m.fora); g.lider = g.membros.reduce((a, m) => (!a || (m.dominante ? 1e4 : 0) + m.hpMax > (a.dominante ? 1e4 : 0) + a.hpMax ? m : a), null); }
  #tira(c) { c.m.descarta(); if (c.praia) c.praia.dono = null; if (c.grupo) { c.grupo.membros = c.grupo.membros.filter((m) => m !== c); this.#lider(c.grupo); } this.npcs = this.npcs.filter((x) => x !== c); this.crocs = this.crocs.filter((x) => x !== c); this.peixes = this.peixes.filter((x) => x !== c); this.kalawis = this.kalawis.filter((x) => x !== c); if (c.cardume) c.cardume.membros = c.cardume.membros.filter((x) => x !== c); }
  aplicaQualidade(q) {
    this.q = q; if (!this.nav) return; while (this.npcs.length > q.crocs) this.#tira(this.npcs[this.npcs.length - 1]); for (let i = 0; i < ELENCO.length && this.npcs.length < q.crocs; i++) if (!this.npcs.some((c) => c.def === ELENCO[i])) this.#croc(ELENCO[i]);
    while (this.peixes.length > q.peixes) this.#tira(this.peixes[this.peixes.length - 1]); while (this.peixes.length < q.peixes) { const i = this.peixes.length, perto = i < Math.ceil(q.peixes / 2) ? { x: 24, z: -40, r: 38 } : {}, p = this.nav.fundo(this.r, perto) ?? this.nav.fundo(this.r), m = this.moldes.mawsonia.cria({ escala: 0.94 + this.r() * 0.1 }); const x = new Peixe(this, m, p); this.grupo.add(m.raiz); this.peixes.push(x); }
    this.#cardumes(q.kalawis);
  }
  /** Kalawis em cardumes de 5 a 8; a maioria tem perto de 60 cm e alguns chegam a 1,1 m */
  #cardumes(n) {
    while (this.kalawis.length > n) this.#tira(this.kalawis[this.kalawis.length - 1]);
    while (this.kalawis.length < n) {
      let g = this.cardumes.find((c) => c.membros.length < c.max); if (!g) { const i = this.cardumes.length, p = this.nav.fundo(this.r, i === 0 ? { x: 22, z: -36, r: 16 } : i === 1 ? { x: 74, z: 0, r: 30 } : {}) ?? this.nav.fundo(this.r); g = { membros: [], max: 5 + Math.floor(this.r() * 4), cx: p.x, cz: p.z, alvo: null, t: 0 }; this.cardumes.push(g); }
      const grande = this.r() < (g.membros.length ? 0.05 : 0.6), comp = grande ? 0.95 + this.r() * 0.15 : 0.48 + (this.r() + this.r()) * 0.11, x = new Peixe(this, this.moldes.kalawi.cria({ escala: comp / PEIXES.kalawi.comprimento }), { x: g.cx + (this.r() - 0.5) * 3, z: g.cz + (this.r() - 0.5) * 3 }); x.cardume = g; g.membros.push(x); this.grupo.add(x.m.raiz); this.kalawis.push(x);
    }
  }
  podeRota() { if (this.orc > 0) return false; this.orc = 1; return true; }
  atacantes(a, menos) { let n = 0; for (const c of this.npcs) if (c !== menos && c.vivo && c.estado === 'luta' && c.alvo === a) n++; return n; }

  // ---------------------------------------------------------------- combate
  /** fechamento da boca de `at`: acerta o corpo mais próximo ao alcance */
  morde(at) {
    const T = at.anim.tresPontos, S = at.S, alc = (at.jogador ? 0.34 : 0.16) * S; let m = null; const testa = (b) => { if (b === at || b.fora || (!at.jogador && at.grupo && b.grupo === at.grupo)) return; if (Math.hypot(b.e.x - at.e.x, b.e.z - at.e.z) > 9) return; for (const [p, r, k] of b.pontos(this._pt)) for (const u of [0.45, 0.8, 1.05]) { const x = lerp(T.cabeca.x, T.focinho.x, u), y = lerp(T.cabeca.y, T.focinho.y, u), z = lerp(T.cabeca.z, T.focinho.z, u), d = Math.hypot(p.x - x, (p.y - y) * 0.85, p.z - z) - r - (b.engole ? (at.jogador ? 0.26 : 0.12) * S : 0); if (d < alc && (!m || d - (b === at.alvo ? 0.3 : 0) < m.d)) m = { b, d, k, x: (x + p.x) / 2, y: (y + p.y) / 2, z: (z + p.z) / 2 }; } };
    for (const c of this.crocs) if (c.vivo) testa(c); for (const p of this.presas) testa(p); if (!m) return null; const { b, k } = m, perto = this.#audivel(m.x, m.z);
    if (b.tipo === 'peixe' && !b.vivo) { if (b.come()) { at.alimenta ? at.alimenta(b) : this.#nutre(at, b); this.j.part?.sangue(m.x, m.y, m.z, 5); if (perto) this.j.audio.come(perto); } return m; }
    const dano = Math.max(1, Math.round(at.dano * k * (0.88 + this.r() * 0.24))), dx = b.e.x - at.e.x, dz = b.e.z - at.e.z, l = Math.hypot(dx, dz) || 1, lado = Math.sign(Math.cos(b.e.rumo) * dx - Math.sin(b.e.rumo) * dz) || 1; b.fere(dano, at, lado); const emp = b.tipo === 'peixe' ? 0.25 : 0.10 * clamp(at.S * at.hpMax / b.hpMax, 0.5, 1.6); if (!b.jogador || b.vivo) { b.e.x += dx / l * emp; b.e.z += dz / l * emp; }
    if (perto) { this.j.part?.sangue(m.x, m.y, m.z, 7); this.j.audio.acerto(perto); if (m.y < -0.1) this.j.part?.bolhas(m.x, m.y, m.z, 8, 0.2); } this.eventos.dano?.(b, at, dano, m); if (b.tipo === 'peixe' && !b.vivo) { this.eventos.abate?.(b, at); if (b.engole) { b.carne = 0; b.fora = true; at.alimenta ? at.alimenta(b) : this.#nutre(at, b); if (perto) this.j.audio.come(perto * 0.7); } } // peixe pequeno é engolido inteiro if (at.vitima) at.vitima(b, dano); return m;
  }
  /** presa mais provável à frente da boca (auxílio do bote do jogador) */
  mira(at, alc = 2.6) { const T = at.anim.tresPontos, F = T.focinho; let m = null; const testa = (b) => { if (b === at || b.fora || Math.hypot(b.e.x - at.e.x, b.e.z - at.e.z) > 9) return; for (const [p, r] of b.pontos(this._pt)) { const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, p.y - F.y, dz) - r, a = Math.abs(((Math.atan2(p.x - at.e.x, p.z - at.e.z) - at.e.rumo + 9.42477796) % 6.28318531) - 3.14159265); if (d < alc * at.S && a < 1.25) { const n = d + a * 0.8; if (!m || n < m.n) m = { n, p }; } } }; for (const c of this.npcs) if (c.vivo) testa(c); for (const p of this.presas) testa(p); return m?.p ?? null; }
  #nutre(at, b) { const v = b.m.cfg.valor; at.fome = Math.max(0, at.fome - v * 2.5); at.hp = Math.min(at.hpMax, at.hp + at.hpMax * v * 0.65); }
  #audivel(x, z) { const p = this.j.cam.pos, d = Math.hypot(x - p.x, z - p.z); return d > 42 ? 0 : clamp(1.15 - d / 42, 0, 1) ** 1.5; }
  som(n, c) { const v = this.#audivel(c.e.x, c.e.z); if (v > 0.03) this.j.audio[n]?.(v * (c.dominante ? 1.15 : 1)); }
  respinga(x, z, f) { const v = this.#audivel(x, z); if (v <= 0.02) return; this.j.part.respingo(x, z, f * 0.8); this.j.agua.ondas?.gota(x, z, 0.5, -0.16 * f, 0.7); this.j.audio.respingo(f * v); }
  /** companheiros de grupo por perto ajudam quem foi atacado */
  alerta(c, de) { if (!c.grupo) return; for (const m of c.grupo.membros) if (m !== c && m.vivo && m.distancia(c) < 17 && ['patrulha', 'boia', 'seguir', 'ameaca'].includes(m.estado) && m.hp > m.hpMax * 0.5 && this.r() < 0.25 + m.agress * 0.8) m.muda('luta', de); }
  ameaca(c, a) { if (this.#audivel(c.e.x, c.e.z) > 0.05) this.j.audio.rosna(this.#audivel(c.e.x, c.e.z)); this.eventos.ameaca?.(c, a); }
  derrota(c, de, morte) { if (c._der > this.t) return; c._der = this.t + 12; if (c.grupo?.lider === c && morte) this.#lider(c.grupo); this.eventos.derrota?.(c, de, morte); if (de && !de.jogador && de.vivo && de.alvo === c) { de.tregua.set(c.id, this.t + 60); if (morte) de.muda('vitoria'); } if (c.dominante && de && !de.jogador && de.dominante && c.territorio && de.territorio) { /* o vencedor fica com a água; o derrotado procura outra */ const livre = TERRITORIOS.map((T, i) => ({ ...T, i })).filter((T) => !this.npcs.some((n) => n !== c && n.dominante && n.territorio?.i === T.i)); if (livre.length) c.territorio = livre[Math.floor(this.r() * livre.length)]; } }

  // ---------------------------------------------------------------- vida social
  #social(dt) {
    // solitários da mesma espécie que convivem em paz acabam entrando no grupo
    for (const c of this.npcs) { if (!c.vivo || c.grupo || c.dominante || !['patrulha', 'boia', 'sol'].includes(c.estado)) { c._conv = 0; continue; } const g = Object.values(this.grupos).find((g) => g.lider && g.lider.vivo && g.lider.especie === c.especie && g.membros.length < (c.m.cfg.grupoMax ?? 4) && c.distancia(g.lider) < 15 && !['luta', 'ameaca', 'fuga'].includes(g.lider.estado)); if (g) { c._conv = (c._conv ?? 0) + dt; if (c._conv > 9) { c.grupo = g; g.membros.push(c); c.territorio = g.lider.territorio; c._conv = 0; this.eventos.grupo?.(c, g); } } else c._conv = 0; }
    // dois solitários da mesma espécie que se encontram fundam um grupo novo
    const so = this.npcs.filter((c) => c.vivo && !c.grupo && !c.submisso && ['patrulha', 'boia', 'sol'].includes(c.estado)); for (let i = 0; i < so.length; i++) for (let k = i + 1; k < so.length; k++) if (so[i].especie === so[k].especie && so[i].distancia(so[k]) < 11) { this._ng = (this._ng ?? 0) + 1; const g = (this.grupos['N' + this._ng] = { nome: 'N' + this._ng, membros: [so[i], so[k]], lider: null }); so[i].grupo = so[k].grupo = g; this.#lider(g); this.eventos.grupo?.(so[k], g); return; }
    // de tempos em tempos um dominante sai para tomar o território de outro
    this.proxDisputa -= dt; if (this.proxDisputa < 0) { this.proxDisputa = 50 + this.r() * 45; const d = this.npcs.filter((c) => c.vivo && c.hp > c.hpMax * 0.7 && ['patrulha', 'boia'].includes(c.estado) && (c.dominante || c.agress > 0.5) && (!c.grupo || c.grupo.lider === c)), alvo = this.npcs.filter((c) => c.vivo && c.dominante); if (d.length && alvo.length) { const a = d[Math.floor(this.r() * d.length)], b = alvo.filter((x) => x !== a).sort((x, y) => a.distancia(x) - a.distancia(y))[0]; if (b) { a.submisso = 0; a.muda('invasao'); a.rival = b; this.eventos.invasao?.(a, b); } } }
  }
  #separa() { // corpos não se atravessam
    const L = this.crocs, C = [-1, 0, 1]; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k]; if (!a.vivo && !b.vivo) continue; const dx0 = b.e.x - a.e.x, dz0 = b.e.z - a.e.z; if (dx0 * dx0 + dz0 * dz0 > 36 || Math.abs(a.e.y - b.e.y) > 0.62) continue; const sa = Math.sin(a.e.rumo) * a.anim.centro, ca = Math.cos(a.e.rumo) * a.anim.centro, sb = Math.sin(b.e.rumo) * b.anim.centro, cb = Math.cos(b.e.rumo) * b.anim.centro, R = 0.36 * (a.S + b.S); let px = 0, pz = 0, n = 0; for (const u of C) for (const v of C) { const dx = dx0 + sb * v - sa * u, dz = dz0 + cb * v - ca * u, d = Math.hypot(dx, dz) || 0.01; if (d < R) { px += dx / d * (R - d); pz += dz / d * (R - d); n++; } } if (!n) continue; const ma = a.S ** 3, mb = b.S ** 3, w = mb / (ma + mb); px /= n; pz /= n; a.e.x -= px * w * 0.7; a.e.z -= pz * w * 0.7; b.e.x += px * (1 - w) * 0.7; b.e.z += pz * (1 - w) * 0.7; }
  }

  // ---------------------------------------------------------------- laço
  atualiza(dt, cam, submersa) {
    if (!this.nav) return; this.dt = dt; this.t += dt; this.orc = Math.max(0, this.orc - dt * 12); this.quadro++; const q = this.q, P = cam.position; this._f.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.tS = (this.tS ?? 1) - dt; if (this.tS < 0) { this.#social(1); this.tS = 1; } this.#separa();
    const ve = (b, comp) => { const e = b.e, d = (b.dCam = Math.hypot(e.x - P.x, e.y - P.y, e.z - P.z)); this._e.center.set(e.x, e.y, e.z); this._e.radius = comp * 0.62; let v = d < (submersa ? 34 : q.distAnimais) && this._f.intersectsSphere(this._e); if (v && !submersa && e.y + b.m.info.dorso * b.S < -1.5 && d > 6) v = false; if (v && submersa && e.y > 0.35 && d > 10) v = false; return v; };
    let i = 0; for (const c of this.npcs) { const v = ve(c, c.comprimento), passo = c.dCam < 20 ? 1 : c.dCam < 45 ? 2 : 3, ctl = c.ctl; c.m.raiz.visible = v; ctl.semAnimacao = !v; ctl.passo = passo; ctl.vez = (this.quadro + i++) % passo === 0; if (v) { c.m.detalhe(c.dCam < q.detalheAnimais ? 'nivel1' : 'nivel2'); const s = c.dCam < q.alcanceSombra; for (const a of c.m.aux) a.visible = s || q.reflexo > 0; } c.atualiza(dt); if (v && c.dCam < 24) this.#ondas(c); }
    for (const p of this.peixes) { const v = ve(p, 2.6); p.m.raiz.visible = v; if (v) { p.m.detalhe(p.dCam < q.detalheAnimais * 0.8 ? 'nivel1' : 'nivel2'); for (const a of p.m.aux) a.visible = false; } p.atualiza(dt, v); }
    for (const p of this.kalawis) { const v = !p.fora && ve(p, 1) && p.dCam < (submersa ? 24 : 16); p.m.raiz.visible = v; for (const a of p.m.aux) a.visible = false; if (!p.fora) p.atualiza(dt, v); }
    // renascimento longe dos olhos do jogador
    for (const c of [...this.npcs, ...this.presas]) if (c.fora) { c.m.raiz.visible = false; c.volta = (c.volta ?? (c.cardume ? 20 + this.r() * 20 : c.tipo === 'peixe' ? 14 : 45)) - dt; if (c.volta < 0) { const J = this.jogador.e; for (let t = 0; t < 12; t++) { const p = this.nav.fundo(this.r, c.tipo === 'croc' && t < 6 ? c.territorio : {}); if (p && Math.hypot(p.x - J.x, p.z - J.z) > 38) { if (c.tipo === 'croc') c.nasce(p.x, p.z); else if (c.cardume) { const g = c.cardume, perto = Math.hypot(g.cx - J.x, g.cz - J.z) > 26 ? { x: g.cx, z: g.cz } : p; if (perto === p && g.membros.every((m) => m === c || !m.vivo)) { g.cx = p.x; g.cz = p.z; g.alvo = null; } c.nasce(perto); } else c.nasce(p); c.volta = undefined; if (c.grupo) { if (!c.grupo.membros.includes(c)) c.grupo.membros.push(c); this.#lider(c.grupo); } break; } } } }
    this.#placas(cam);
  }
  #ondas(c) { const o = this.j.agua.ondas, e = c.e, J = this.jogador.e; if (!o || e.submerso > 0.7 || Math.hypot(e.x - J.x, e.z - J.z) > 11.5) return; const T = c.anim.tresPontos, v = Math.abs(e.vel); if (alturaEm(e.x, e.z) > 0) return; for (const [k, r, f] of [['peito', 0.32, 0.09], ['caudaMeio', 0.18, 0.09]]) { const p = T[k], s = Math.exp(-((p.y + 0.02) ** 2) / 0.05); if (s > 0.05) o.corpo(c.id + k, p.x, p.z, r * c.S, f * s, s * suave(1.6, 4.6, v) * 0.08); } }
  #placas(cam) { const L = []; const add = (b, lim, est) => { if (!b.m.raiz.visible || b.dCam > lim) return; const T = b.anim.tresPontos.cabeca; this._v.set((T.x + b.e.x) / 2, Math.max(T.y, b.e.y) + (b.tipo === 'peixe' ? 0.75 * b.k : 0.85 * b.S), (T.z + b.e.z) / 2).project(cam); if (this._v.z > 1 || Math.abs(this._v.x) > 1.02 || Math.abs(this._v.y) > 1.02) return; L.push({ id: b.id, d: b.dCam, x: this._v.x, y: this._v.y, nome: b.nome, dom: b.dominante, hp: b.hp / b.hpMax, est, hostil: b.alvo === this.jogador && (b.estado === 'luta' || b.estado === 'ameaca') }); }; for (const c of this.npcs) if (!c.fora) add(c, ['luta', 'ameaca'].includes(c.estado) ? 30 : 19, ROTULO[c.estado]); for (const p of this.peixes) if (!p.fora) add(p, 13, p.vivo ? (p.medo > 0 ? 'fugindo' : '') : `alimento ${p.carne}/${p.carneMax}`); for (const p of this.kalawis) if (!p.fora && !p.engole) add(p, 8, p.vivo ? (p.medo > 0 ? 'fugindo' : 'cardume') : `alimento ${p.carne}/${p.carneMax}`); L.sort((a, b) => a.d - b.d); L.length = Math.min(L.length, 4); this.placas = L; }
  /** alvo mais próximo para a seta de missão */
  proximo(f, lista = this.npcs) { const J = this.jogador.e; let m = null; for (const b of lista) { if (b.fora || !f(b)) continue; const d = Math.hypot(b.e.x - J.x, b.e.z - J.z); if (!m || d < m.d) m = { b, d, x: b.e.x, z: b.e.z }; } return m; }
}
