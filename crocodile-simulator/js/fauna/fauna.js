// Gerente da fauna: povoa o pantanal, resolve mordidas, grupos e disputas de território, e controla o custo (nível de detalhe e
// animação só para quem aparece na tela).
import * as THREE from 'three';
import { clamp, lerp, suave, sorteador } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { MODELOS, PEIXES } from '../config.js';
import { FASES, faseDe, cabe } from '../jogo/crescimento.js';
import { Miudos } from './miudos.js';
import { Molde } from '../crocodilo/modelo.js';
import { Navegacao, TERRITORIOS } from './navegacao.js';
import { CrocIA, ROTULO, JEITO } from './crocodilo.js';
import { Peixe } from './peixe.js';
import { Boca, Pedacos, engoleInteira } from './boca.js';
import { Ninhos } from './ninho.js';

// Quem vive no mundo. fase: 0 filhote … 5 dominante; o maior de cada grupo é o alfa. Grupos com a mesma aliança se ajudam.
// O Poço da Ilha, onde o jogador começa, não tem dono: ali só passam solitários. Grupos têm uma água de origem, mas cada membro caça no seu próprio canto; solitários recebem um lar longe dos vizinhos.
let par = 0; const sx = () => (par++ % 2 ? 'M' : 'F');
const G = (grupo, esp, t, fases, agress, alianca) => fases.map((fase, k) => ({ esp, t, grupo, fase, alianca, sexo: k % 2 ? 'F' : 'M', agress: Math.max(0.1, agress - 0.06 * k) }));
const D = (esp, t, agress) => ({ esp, t, fase: 5, agress, sexo: 'M' }), T = (esp, fase = 4) => ({ esp, fase, agress: 0.8, jeito: 'territorial', sexo: sx() }), C = (esp, fase = 4) => ({ esp, fase, agress: 0.15, jeito: 'calmo', sexo: sx() });
const ELENCO = [
  ...G('P', 'pampa', 2, [4, 4, 3, 2, 1, 0], 0.55), ...G('S', 'sentinel', 3, [4, 4, 3, 2, 0], 0.5, 'volta'), ...G('V', 'austriaco', 3, [4, 4], 0.55, 'volta'),
  ...G('B', 'alligator', 10, [4, 4, 3, 2, 0], 0.6, 'mangue'), ...G('A', 'asiatico', 10, [4, 4, 2, 0], 0.5, 'mangue'), ...G('R', 'rhino', 4, [4, 4, 2, 0], 0.7),
  ...G('H', 'hauro', 6, [4, 4, 0], 0.5), ...G('K', 'caravela', 12, [4, 4, 3, 1, 0], 0.6),
  D('austriaco', 1, 0.8), D('asiatico', 9, 0.75), D('pampa', 13, 0.7), D('alligator', 11, 0.75), D('rhino', 5, 0.85), D('hauro', 8, 0.7), D('mortheiro', 7, 0.8),
  T('alligator'), T('austriaco'), T('sentinel'), T('asiatico', 3), T('caravela'), T('rhino'), T('mortheiro'),
  C('sentinel'), C('pampa'), C('hauro'), C('asiatico'), C('austriaco'), C('alligator'), C('rhino', 3), C('sentinel', 2), C('mortheiro', 3), C('caravela'), C('pampa', 2), C('hauro', 3),
  // só nas qualidades Média e Alta
  C('austriaco', 3), C('caravela', 2), T('hauro'), C('rhino'), C('alligator', 2), C('asiatico'), C('sentinel'), C('pampa'),
  ...G('Q', 'pampa', 9, [4, 4, 2], 0.45), ...G('W', 'sentinel', 11, [4, 4, 1, 0], 0.5), T('pampa'), C('asiatico', 2), C('rhino', 2), C('mortheiro'), T('sentinel'),
];
const LONGE = 70, MAX_EXTRAS = 16;

const QUIETOS = ['patrulha', 'boia', 'sol', 'seguir'];
export class Fauna {
  constructor(jogo) { this.j = jogo; this.r = sorteador((Date.now() ^ 0x5bd1e995) >>> 0); this.t = 0; this.dt = 0.016; this.grupo = new THREE.Group(); this.grupo.name = 'fauna'; this.grupo.updateMatrixWorld = () => { for (const o of this.grupo.children) if (o.visible && !o.userData.animado) o.updateMatrixWorld(true); }; /* a animação dos crocodilos já atualiza as matrizes: a cena não refaz a conta */ this.npcs = []; this.peixes = []; this.kalawis = []; this.cardumes = []; this.crocs = []; this.grupos = {}; this.moldes = {}; this.orc = 0; this.eventos = {}; this.quadro = 0; this.placas = []; this.proxDisputa = 40; this.volta = []; this.escuro = 0; this._pt = []; this._e = new THREE.Sphere(); this._f = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._v = new THREE.Vector3(); }
  async carrega(prog) { const ids = [...Object.keys(MODELOS), ...Object.keys(PEIXES)], rec = {}; await Promise.all(ids.map(async (id) => { this.moldes[id] = await Molde.carrega(id, (b) => { rec[id] = b; prog?.(Object.values(rec).reduce((a, c) => a + c, 0)); }); })); }
  /** tudo o que um crocodilo pode comer */
  get presas() { if (this._pq !== this.quadro) { this._pq = this.quadro; const L = (this._pr ??= []); L.length = 0; for (const p of this.peixes) L.push(p); for (const p of this.kalawis) L.push(p); for (const c of this.npcs) if (!c.vivo && !c.fora && c.carne > 0) L.push(c); if (this.miudos) for (const b of this.miudos.mortos) L.push(b); if (this.ninhos) for (const o of this.ninhos.soltos) if (!o.fora) L.push(o); for (let i = L.length - 1; i >= 0; i--) if (L[i].naBoca || L[i].reservado) L.splice(i, 1); } return this._pr; }
  static bytes() { return [...Object.values(MODELOS), ...Object.values(PEIXES)].reduce((a, m) => a + m.bytesLeve, 0); }
  prepara(jogador) { this.nav = new Navegacao(); this.jogador = jogador; this.crocs = [jogador]; this.miudos = new Miudos(this); this.grupo.add(this.miudos.grupo); this.ninhos = new Ninhos(this); this.pedacos = new Pedacos(this.ninhos.mat); this.grupo.add(this.ninhos.grupo, this.pedacos.I); jogador.boca = new Boca(jogador, this); jogador.boca.liga(); this.epoca = false; }

  // ---------------------------------------------------------------- população
  #croc(d) {
    const lar = d.exato ? { x: d.x, z: d.z, r: 30 } : this.#lar(d), T = d.t !== undefined ? { ...TERRITORIOS[d.t], i: d.t } : { nome: '', x: lar.x, z: lar.z, r: 34 }, m = this.moldes[d.esp].cria({}), F = FASES[d.fase], pts = d.pts ?? (d.fase === 5 ? F.pts : F.pts + this.r() * 0.55 * (FASES[d.fase + 1].pts - F.pts));
    let g = null; if (d.grupo) g = this.grupos[d.grupo] ??= { nome: d.grupo, membros: [], lider: null, alianca: d.alianca ?? null }; let p = d.exato ? { x: d.x, z: d.z } : this.nav.agua(this.r, { x: lar.x, z: lar.z, r: d.fase < 2 && d.grupo ? 14 : 9 }); p ??= this.nav.fundo(this.r);
    const c = new CrocIA(this, m, { territorio: T, pts, grupo: g, agress: d.agress, jeito: d.jeito, sexo: d.sexo ?? (this.r() < 0.5 ? 'F' : 'M'), lar, x: p.x, z: p.z }); c.def = d; c.extra = !!d.extra; m.raiz.userData.animado = true; if (g) this.#lider(g); this.grupo.add(m.raiz); this.npcs.push(c); this.crocs.push(c); return c;
  }
  /** lar de cada um: longe dos outros lares (melhor de vários candidatos), para a vida se espalhar por todas as águas */
  #lar(d) {
    const T = TERRITORIOS[d.t], J = this.jogador.e, cfg = MODELOS[d.esp], grande = cfg.comprimento > 8.5; if (d.fase === 5 && T) return { x: T.x, z: T.z, r: 58 };
    if (T && (d.fase < 2 || !this.npcs.some((c) => c.def.grupo === d.grupo))) return { x: T.x, z: T.z, r: 24 }; // o alfa e os filhotes ficam na água de origem
    const viz = [{ x: J.x, z: J.z, peso: 1.6 }]; for (const c of this.npcs) if (c.vivo && c.lar && c.fase > 1) viz.push({ x: c.lar.x, z: c.lar.z, peso: c.dominante ? 0.45 : 1 });
    const m = this.nav.lar(this.r, viz, T ? { x: T.x, z: T.z, r: 74 } : null, (x, z, h) => { const q = Math.hypot(x - J.x, z - J.z), min = d.anel?.[0] ?? (d.esp === 'mortheiro' ? 120 : d.jeito === 'territorial' ? 95 : 0); return (q < min || q > (d.anel?.[1] ?? 999) ? -400 : 0) + (grande ? 7 * Math.min(3, -h) : 0); }) ?? this.nav.fundo(this.r); return { x: m.x, z: m.z, r: T ? 22 : grande ? 32 : 26 };
  }
  /** mudança de casa: o solitário procura outra água, nem colada nem do outro lado do mundo */
  novoLar(c) { let m = null; for (let k = 0; k < 18; k++) { const p = this.nav.agua(this.r); if (!p || (c.especie === 'mortheiro' && Math.hypot(p.x - 30, p.z + 18) < 110)) continue; const a = Math.hypot(p.x - c.lar.x, p.z - c.lar.z); if (a < 45 || a > 210) continue; let n = 160; for (const o of this.npcs) if (o !== c && o.vivo) n = Math.min(n, Math.hypot(o.lar.x - p.x, o.lar.z - p.z)); if (!m || n > m.n) m = { ...p, n }; } if (m) { c.lar = { x: m.x, z: m.z, r: c.lar.r }; c.territorio = { nome: '', x: m.x, z: m.z, r: 34 }; } }
  /** o maior do grupo é o alfa; no grupo do jogador, o alfa é o jogador */
  #lider(g) { g.membros = g.membros.filter((m) => m.vivo && !m.fora); if (g.jogador) { if (!g.membros.length && this.jogador.grupo === g) this.jogador.grupo = null; return; } const a = g.lider; g.lider = g.membros.reduce((a, m) => (!a || m.hpMax > a.hpMax ? m : a), null); if (a && g.lider && a !== g.lider && !a.vivo && g.membros.length > 1) this.eventos.novoAlfa?.(g.lider); }
  dissolve(g) { for (const m of g.membros) { m.grupo = null; if (m.vivo) m.muda('patrulha'); } g.membros = []; if (this.jogador?.grupo === g) this.jogador.grupo = null; }
  tira(c) { if (c.boca?.carga) c.boca.larga(); if (c.naBoca) { c.naBoca.boca.carga = null; c.naBoca.anim.levando = 0; } c.fora = true; c.m.descarta(); if (c.praia) c.praia.dono = null; if (c.grupo) { c.grupo.membros = c.grupo.membros.filter((m) => m !== c); this.#lider(c.grupo); } this.npcs = this.npcs.filter((x) => x !== c); this.crocs = this.crocs.filter((x) => x !== c); this.peixes = this.peixes.filter((x) => x !== c); this.kalawis = this.kalawis.filter((x) => x !== c); if (c.cardume) c.cardume.membros = c.cardume.membros.filter((x) => x !== c); }
  aplicaQualidade(q) {
    this.q = q; if (!this.nav) return; const nd = Math.min(ELENCO.length, q.crocs), fixos = this.npcs.filter((c) => !c.extra); for (const c of fixos) if (ELENCO.indexOf(c.def) >= nd) this.tira(c); for (let i = 0; i < nd; i++) if (!this.npcs.some((c) => c.def === ELENCO[i])) this.#croc(ELENCO[i]); this.vizinhos(this.jogador.especie);
    while (this.peixes.length > q.peixes) this.tira(this.peixes[this.peixes.length - 1]); while (this.peixes.length < q.peixes) { const i = this.peixes.length, perto = i < Math.ceil(q.peixes / 2) ? { x: 24, z: -40, r: 38 } : {}, p = this.nav.fundo(this.r, perto) ?? this.nav.fundo(this.r), m = this.moldes.mawsonia.cria({ escala: 0.94 + this.r() * 0.1 }); const x = new Peixe(this, m, p); this.grupo.add(m.raiz); this.peixes.push(x); }
    this.#cardumes(q.kalawis); this.miudos.quantidade(q.lambaris, q.bichos);
  }
  /** uma fêmea e um macho adultos e tranquilos da espécie do jogador vivem a uma distância que o rugido alcança */
  vizinhos(especie) { if (!this.q || this._viz === especie) return; this._viz = especie; for (const c of this.npcs.filter((c) => c.def.viz)) this.tira(c); this.#croc({ esp: especie, sexo: 'F', anel: [55, 135], fase: 4, agress: 0.2, jeito: 'calmo', viz: true, extra: true }); this.#croc({ esp: especie, sexo: 'M', anel: [70, 200], fase: 4, agress: 0.2, jeito: 'calmo', viz: true, extra: true }); }
  /** membro da família do jogador (par ou filhote salvo) */
  familiar(d) { const c = this.#croc({ t: 0, agress: 0.4, extra: true, familia: true, exato: true, fase: faseDe(d.pts), ...d }); const J = this.jogador, g = (J.grupo ??= this.grupos.J = { nome: 'J', membros: [], lider: J, jogador: true }); c.grupo = g; g.membros.push(c); c.muda('seguir', J); return c; }
  /** mesmo grupo ou grupos aliados não se atacam e se ajudam */
  amigos(a, b) { const g = a.grupo, h = b.grupo; return !!g && !!h && (g === h || (!!g.alianca && g.alianca === h.alianca)); }
  /** força somada do grupo e dos aliados por perto, em relação a um inimigo (0 = sem equipe). Ninguém se junta contra um Mortheiro */
  equipe(c, b) { if (!c.grupo || (b.especie === 'mortheiro' && b.fase > 2 && c.especie !== 'mortheiro')) return 0; let S = 0, n = 0; for (const m of this.crocs) if (m.vivo && (m === c || this.amigos(m, c)) && m.fase > 1 && m.hp > m.hpMax * 0.4 && Math.hypot(m.e.x - c.e.x, m.e.z - c.e.z) < 38) { n++; S += Math.sqrt(m.hp * m.dano); } return n < 2 ? 0 : S * S * (1 + 0.25 * (n - 2)) / Math.max(1, b.hp * b.dano); } // lutando juntos, a força cresce com o quadrado do número
  /** chama quem estiver por perto para expulsar o inimigo em conjunto */
  convoca(c, b) { let n = 0; if (b.submisso > 0) return 0; for (const m of this.npcs) if (m !== c && m.vivo && m !== b && m.fase > 1 && m.hp > m.hpMax * 0.45 && this.amigos(m, c) && !m.corte && (m.tregua.get(b.id) ?? 0) < this.t && !['luta', 'investe', 'fuga', 'mesa', 'leva'].includes(m.estado) && m.distancia(c) < 48) { m.muda(m.distancia(b) > 14 ? 'investe' : 'luta', b); m.mob = true; n++; } if (n && !(this._eq > this.t)) { this._eq = this.t + 12; this.eventos.equipe?.(c, b, n + 1); } return n; }
  /** animal grande (ou da família) que protege o ninho de um ladrão */
  vigia(n, c, R) { let m = null; for (const b of this.crocs) { if (b === c || !b.vivo || b.imune || this.amigos(b, c)) continue; const d = Math.hypot(b.e.x - n.e.x, b.e.z - n.e.z); if (d > R || (m && d > m.d)) continue; const dono = n.meu ? b.jogador || b.grupo?.jogador : b.grupo === n.grupo; if (b.comprimento > c.comprimento * 1.2 || (dono && b.fase > 2)) m = { b, d }; } return m?.b ?? null; }
  /** na época de acasalamento, sempre há ao menos uma fêmea livre da espécie do jogador em alguma água próxima */
  garanteFemea() { const p = this.jogador; if (!this.q || this.npcs.some((c) => c.vivo && c.especie === p.especie && c.sexo === 'F' && c.fase === 4 && !c.grupo && !c.def.parceiro && !c.def.filho && Math.hypot(c.lar.x - p.e.x, c.lar.z - p.e.z) < 210)) return; this.#croc({ esp: p.especie, sexo: 'F', anel: [60, 150], fase: 4, agress: 0.2, jeito: 'calmo', viz: true, extra: true }); }
  /** fêmeas adultas da espécie que ouvem o chamado e vêm */
  chamaFemeas(p) { const L = this.npcs.filter((c) => c.vivo && c.especie === p.especie && c.sexo === 'F' && c.fase === 4 && !c.def.parceiro && !c.def.filho && !c.corte && !['luta', 'fuga', 'atende'].includes(c.estado) && Math.hypot(c.e.x - p.e.x, c.e.z - p.e.z) < 230).sort((a, b) => a.distancia(p) * (a.grupo ? 2.2 : 1) - b.distancia(p) * (b.grupo ? 2.2 : 1)); if (L[0]) this.atende(L[0], p); return L[0] ?? null; }
  atende(f, p) { f.chamada = { p, ate: this.t + 260 }; f.submisso = 0; f.muda('atende', p); }
  /** a fêmea chegou: com o jogador começa a corte; entre os da fauna nasce um casal */
  encontro(f, p) { f.chamada = null; if (p.jogador) { f.muda('patrulha'); this.eventos.femeaChegou?.(f); return; } if (p.grupo && f.grupo === p.grupo) return f.muda('patrulha'); if (f.grupo) { const g = f.grupo; g.membros = g.membros.filter((m) => m !== f); this.#lider(g); } const g = p.grupo ?? (this.grupos['N' + (this._ng = (this._ng ?? 0) + 1)] = { nome: 'N' + this._ng, membros: [p], lider: null, alianca: null }); p.grupo = f.grupo = g; if (!g.membros.includes(f)) g.membros.push(f); this.#lider(g); f.jeito = p.jeito = ''; f.lar = { ...p.lar }; f.territorio = p.territorio; f.muda('patrulha'); this.eventos.grupo?.(f, g); }
  /** entrega de comida a um filhote (ou ao jogador filhote) */
  entregou(c, b, de) { this.eventos.entregou?.(c, b, de); }
  /** o ovo abriu: um filhote sai do ninho e entra no grupo */
  nasceFilhote(n) {
    if (n.meu) { this.eventos.nasceu?.(n, this.familiar({ esp: n.especie, pts: 0, x: n.e.x + 0.5, z: n.e.z + 0.5, filho: true })); return; }
    if (this.npcs.filter((c) => c.extra).length >= MAX_EXTRAS) return; const g = n.grupo, L = g?.lider; if (!L) return; const c = this.#croc({ esp: n.especie, t: L.def.t, fase: 0, pts: 0, agress: 0.1, extra: true, exato: true, x: n.e.x + 0.5, z: n.e.z + 0.5 }); c.grupo = g; if (!g.membros.includes(c)) g.membros.push(c); c.muda('seguir', L); this.eventos.nasceu?.(n, c);
  }
  /** Kalawis em cardumes de 5 a 8; a maioria tem perto de 60 cm e alguns chegam a 1,1 m */
  #cardumes(n) {
    while (this.kalawis.length > n) this.tira(this.kalawis[this.kalawis.length - 1]);
    while (this.kalawis.length < n) {
      let g = this.cardumes.find((c) => c.membros.length < c.max); if (!g) { const i = this.cardumes.length, p = this.nav.fundo(this.r, i === 0 ? { x: 22, z: -36, r: 16 } : i === 1 ? { x: 74, z: 0, r: 30 } : {}) ?? this.nav.fundo(this.r); g = { membros: [], max: 5 + Math.floor(this.r() * 4), cx: p.x, cz: p.z, alvo: null, t: 0 }; this.cardumes.push(g); }
      const grande = this.r() < (g.membros.length ? 0.05 : 0.6), comp = grande ? 0.95 + this.r() * 0.15 : 0.48 + (this.r() + this.r()) * 0.11, x = new Peixe(this, this.moldes.kalawi.cria({ escala: comp / PEIXES.kalawi.comprimento }), { x: g.cx + (this.r() - 0.5) * 3, z: g.cz + (this.r() - 0.5) * 3 }); x.cardume = g; g.membros.push(x); this.grupo.add(x.m.raiz); this.kalawis.push(x);
    }
  }
  podeRota() { if (this.orc > 0) return false; this.orc = 1; return true; }
  volumeEm(x, z) { return this.#audivel(x, z); }
  atacantes(a, menos) { let n = 0; for (const c of this.npcs) if (c !== menos && c.vivo && c.estado === 'luta' && c.alvo === a) n++; return n; }

  // ---------------------------------------------------------------- combate
  /** fechamento da boca de `at`: acerta o corpo mais próximo ao alcance */
  morde(at) {
    const T = at.anim.tresPontos, S = at.corpo, alc = at.jogador ? Math.max(0.34 * S, 0.15) : (at.paraFilho ? 0.36 : 0.16) * Math.max(S, 0.4); let m = null; if (at.boca.ocupada) return null;
    const testa = (b) => {
      if (b === at || b.fora || b.naBoca || this.amigos(at, b)) return; if (Math.hypot(b.e.x - at.e.x, b.e.z - at.e.z) > 11) return; const facil = b.vivo && cabe(at, b) ? (at.jogador ? Math.max(0.26 * S, 0.14) : 0.12 * S) : 0;
      for (const [p, r, k] of b.pontos(this._pt)) for (const u of [0.45, 0.8, 1.05]) { const x = lerp(T.cabeca.x, T.focinho.x, u), y = lerp(T.cabeca.y, T.focinho.y, u), z = lerp(T.cabeca.z, T.focinho.z, u), d = Math.hypot(p.x - x, (p.y - y) * 0.85, p.z - z) - r - facil; if (d < alc && (!m || d - (b === at.alvo ? 0.3 : 0) < m.d)) m = { b, d, k, x: (x + p.x) / 2, y: (y + p.y) / 2, z: (z + p.z) / 2 }; }
    };
    for (const c of this.crocs) if (c.vivo) testa(c); for (const p of this.presas) if (p.vivo) testa(p); if (at.jogador) for (const p of this.miudos.perto) testa(p); if (!m) return null; // carcaça não se morde: come-se (ver boca.js)
    const { b, k } = m, perto = this.#audivel(m.x, m.z);
    if (b.miudo) { if ((b.d?.min ?? 0) > at.comprimento) return null; b.vivo = false; b.tS = 0; at.boca.pega(b); at.capturou?.(b); return m; }
    const dano = Math.max(1, Math.round(at.dano * k * (0.88 + this.r() * 0.24))), dx = b.e.x - at.e.x, dz = b.e.z - at.e.z, l = Math.hypot(dx, dz) || 1, lado = Math.sign(Math.cos(b.e.rumo) * dx - Math.sin(b.e.rumo) * dz) || 1; b.fere(dano, at, lado); const emp = b.tipo === 'peixe' ? 0.25 : 0.10 * clamp(at.S * at.hpMax / b.hpMax, 0.5, 1.6); if (b.vivo) { b.e.x += dx / l * emp; b.e.z += dz / l * emp; }
    if (perto) { this.j.part?.sangue(m.x, m.y, m.z, 7); this.j.audio.acerto(perto); if (m.y < -0.1) this.j.part?.bolhas(m.x, m.y, m.z, 8, 0.2); } this.eventos.dano?.(b, at, dano, m);
    if (!b.vivo && (b.tipo === 'peixe' ? engoleInteira(at, b) || at.paraFilho : engoleInteira(at, b)) && at.boca.leva(b)) { at.boca.pega(b); at.capturou?.(b); } else if (b.tipo === 'peixe' && !b.vivo) this.eventos.abate?.(b, at); // presa pequena já fica entre os dentes
    if (at.vitima) at.vitima(b, dano); return m;
  }
  /** golpe de garra: atinge até dois alvos no arco da pata e deixa sangrando */
  arranha(at, lado) {
    const e = at.e, A = at.anim, K = at.corpo, G = A.pGarra, H = A.tresPontos.cabeca, F = A.tresPontos.focinho, L = []; if (this.#audivel(e.x, e.z)) this.j.audio.garra?.(this.#audivel(e.x, e.z)); for (const b of [...this.crocs, ...this.presas]) { if (b === at || !b.vivo || b.fora || b.miudo || this.amigos(at, b) || Math.hypot(b.e.x - e.x, b.e.z - e.z) > 12) continue; let m = 9, q = null; for (const [p, r] of b.pontos(this._pt)) { let d = Math.hypot(p.x - G.x, p.y - G.y, p.z - G.z) - 0.12 * K; for (const k of [0, 0.5, 1]) d = Math.min(d, Math.hypot(p.x - lerp(H.x, F.x, k), p.y - lerp(H.y, F.y, k), p.z - lerp(H.z, F.z, k)) + 0.08 * K); d -= r; if (d < m) { m = d; q = { x: (p.x + G.x) / 2, y: (p.y + G.y) / 2, z: (p.z + G.z) / 2 }; } } if (m < 0.70 * K) L.push({ b, m, q }); }
    L.sort((a, b) => a.m - b.m); for (const { b, q } of L.slice(0, 2)) { const dano = Math.max(1, Math.round(at.dano * 0.62 * (0.88 + this.r() * 0.24))), dx = b.e.x - e.x, dz = b.e.z - e.z, l = Math.hypot(dx, dz) || 1; b.fere(dano, at, Math.sign(Math.cos(b.e.rumo) * dx - Math.sin(b.e.rumo) * dz) || 1); if (b.vivo) { b.sangra = { t: 4, d: at.dano * 0.09, de: at }; const k = 0.07 * clamp(at.comprimento / b.comprimento, 0.4, 1.6); b.e.x += (dx / l + Math.cos(e.rumo) * -lado * 0.6) * k; b.e.z += (dz / l + Math.sin(e.rumo) * lado * 0.6) * k; } const v = this.#audivel(q.x, q.z); if (v) { this.j.part?.sangue(q.x, q.y, q.z, 6); this.j.audio.acerto(v * 0.8); } this.eventos.dano?.(b, at, dano, q); if (b.tipo === 'peixe' && !b.vivo) this.eventos.abate?.(b, at); at.vitima?.(b, dano); } return L.length;
  }
  /** presa mais provável à frente da boca (auxílio do bote do jogador) */
  mira(at, alc = 2.6) { const T = at.anim.tresPontos, F = T.focinho; let m = null; const testa = (b) => { if (b === at || b.fora || b.naBoca || Math.hypot(b.e.x - at.e.x, b.e.z - at.e.z) > 11) return; for (const [p, r] of b.pontos(this._pt)) { const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, p.y - F.y, dz) - r, a = Math.abs(((Math.atan2(p.x - at.e.x, p.z - at.e.z) - at.e.rumo + 9.42477796) % 6.28318531) - 3.14159265); if (d < alc * Math.max(at.corpo, 0.36) && a < 1.25) { const n = d + a * 0.8; if (!m || n < m.n) m = { n, p }; } } }; for (const c of this.npcs) if (c.vivo && !this.amigos(at, c)) testa(c); for (const p of this.presas) if (p.vivo) testa(p); for (const p of this.miudos.perto) testa(p); at.miraD = m?.n ?? 99; return m?.p ?? null; }
  /** comida já abatida ao alcance do pescoço */
  comida(at) { let m = null; const F = at.anim.pBoca, alc = 1.1 * Math.max(0.4, at.corpo) + 0.3; for (const b of this.presas) { if (b.vivo || b.fora || Math.abs(b.e.x - F.x) + Math.abs(b.e.z - F.z) > 12) continue; const d = at.boca.ate(b); if (d < alc && (!m || d < m.d)) m = { b, d }; } return m?.b ?? null; }
  #audivel(x, z) { const p = this.j.cam.pos, d = Math.hypot(x - p.x, z - p.z); return d > 42 ? 0 : clamp(1.15 - d / 42, 0, 1) ** 1.5; }
  cresceu(c, fase) { this.eventos.cresceu?.(c, fase); if (c.grupo) this.#lider(c.grupo); if (fase === 5 && c.grupo) { const g = c.grupo; g.membros = g.membros.filter((m) => m !== c); c.grupo = null; this.#lider(g); } }
  /** rugido: som que viaja longe, intimida os mais fracos, chama o grupo e pode provocar outro dono de território */
  rugido(c) {
    const e = c.e, P = this.j.cam.pos, dP = Math.hypot(e.x - P.x, e.z - P.z), alc = 12 + Math.min(8, c.comprimento) * 6.5, forte = c.hp * c.dano * (c.dominante ? 1.7 : c.alfa ? 1.25 : 1), jog = c.jogador; if (dP < 170) this.j.audio.rugido(c.comprimento, clamp(1.12 - dP / 170, 0, 1) ** 1.6, dP, (e.x - P.x) * Math.cos(this.j.cam.yawS) - (e.z - P.z) * Math.sin(this.j.cam.yawS), c.fase === 0);
    if (e.nadar > 0.5 && e.submerso < 0.5 && dP < 40) this.j.part?.danca(c.anim.tresPontos, c.S); if (jog && c.fase < 2) { this.#socorro(c); this.#adota(c); return; } if (jog) { this.eventos.rugiuJogador?.(); if (c.alfa) { let m = null; for (const b of this.npcs) if (b.vivo && !this.amigos(b, c) && b.fase > 2 && b.submisso <= 0 && b.jeito !== 'calmo' && (b.especie !== 'mortheiro' || c.especie === 'mortheiro') && b.distancia(c) < 30 && (!m || b.comprimento > m.comprimento)) m = b; if (m && this.equipe(c, m) > 0.7) this.convoca(c, m); } } // o rugido do alfa lança o grupo sobre o rival
    for (const b of this.crocs) {
      if (b === c || !b.vivo || b.imune || this.amigos(c, b)) continue; const d = Math.hypot(b.e.x - e.x, b.e.z - e.z); if (d > alc) continue; const rel = forte / Math.max(1, b.hp * b.dano);
      if (b.jogador) { if (rel > 1.2) this.eventos.rugiu?.(c, d); continue; }
      if (jog && c.fase >= 4 && !c.emCorte && !(this.epoca && b.sexo === 'F' && !c.grupo?.membros.some((m) => m.def.parceiro)) && b.especie === c.especie && !b.dominante && !b.alfa && b.fase > 0 && rel > 0.8 && d < 32 && (!b.grupo || (b.grupo.membros.length < 2 && !b.grupo.jogador)) && (c.grupo?.membros.length ?? 0) < (c.m.cfg.grupoMax ?? 5) - 1) { this.#segueJogador(b); continue; }
      if (jog && c.alfa && b.alfa && !b.dominante && d < 34 && b.agress < 0.75 && !['luta', 'fuga'].includes(b.estado) && rel > 0.55) { this.#alia(c.grupo, b.grupo, b); continue; }
      if (b.corte || b.estado === 'atende' || (jog && b.jeito === 'calmo' && b.especie === c.especie)) continue; if (['luta', 'fuga', 'caca'].includes(b.estado) && b.alvo !== c) continue; if (rel > 1.4 && !b.dominante && this.r() < clamp((rel - 0.9) * 0.55, 0, 0.92)) { b.foge(c); if (jog) this.eventos.intimidou?.(b); } else if (rel < 1.25 && (b.dominante || b.alfa) && d < 24 && b.estado !== 'luta' && (b.tregua.get(c.id) ?? 0) < this.t && c.comprimento > b.comprimento * 0.46) b.muda('ameaca', c);
    }
    if (c.alfa && c.grupo) for (const m of c.grupo.membros) if (m !== c && m.vivo && m.distancia(c) < 80 && ['patrulha', 'boia', 'seguir', 'sol'].includes(m.estado)) { m.muda('seguir', c); m.chamado = this.t + 14; }
  }
  /** dois grupos passam a se tratar como aliados */
  #alia(g, h, b) { if (g.alianca && g.alianca === h.alianca) return; const nome = g.alianca ?? h.alianca ?? 'a' + (this._na = (this._na ?? 0) + 1); g.alianca = h.alianca = nome; this.eventos.alianca?.(b, !!(g.jogador || h.jogador)); }
  /** filhote que pia perto de adultos da mesma espécie é adotado: um deles passa a trazer comida */
  #adota(c) { let m = null; for (const b of this.npcs) { if (!b.vivo || b.especie !== c.especie || b.fase < 3 || b.dominante || b.jeito === 'territorial' || ['luta', 'fuga'].includes(b.estado)) continue; const d = b.distancia(c) * (b.cuida === c ? 0.4 : 1); if (d < 160 && (!m || d < m.d)) m = { b, d }; } if (!m) return; const b = m.b, novo = b.cuida !== c; if (!b.grupo) { b.lar = { x: c.e.x, z: c.e.z, r: 24 }; if (['patrulha', 'boia', 'sol'].includes(b.estado)) b.muda('patrulha'); } /* o adulto passa a viver por perto do filhote */ b.cuida = c; b.cuidaAte = this.t + 300; b.tEntrega = Math.min(b.tEntrega, this.t + 2); if (novo) this.eventos.adotou?.(b); }
  juntaAoJogador(b) { this.#segueJogador(b, true); }
  #segueJogador(b, calado = false) { const J = this.jogador; if (b.grupo) { const g = b.grupo; g.membros = g.membros.filter((m) => m !== b); this.#lider(g); } const g = (J.grupo ??= this.grupos.J = { nome: 'J', membros: [], lider: J, jogador: true }); b.grupo = g; g.membros.push(b); b.submisso = 0; b.muda('seguir', J); b.chamado = this.t + 20; if (!calado) this.eventos.seguidor?.(b, g.membros.length); }
  /** filhote pede socorro: adultos da mesma espécie por perto enfrentam quem o ataca */
  #socorro(c) { let n = 0; for (const b of this.npcs) if (b.vivo && b.especie === c.especie && b.fase >= 3 && b.distancia(c) < 48 && !['luta', 'fuga'].includes(b.estado)) { const at = this.npcs.find((x) => x.vivo && x !== b && x.alvo === c && ['caca', 'luta', 'ameaca'].includes(x.estado)); if (at) { b.muda('luta', at); n++; } } if (n) this.eventos.socorro?.(n); }
  som(n, c) { const v = this.#audivel(c.e.x, c.e.z); if (v > 0.03) this.j.audio[n]?.(v * (c.dominante ? 1.15 : 1)); }
  respinga(x, z, f) { const v = this.#audivel(x, z); if (v <= 0.02) return; this.j.part.respingo(x, z, f * 0.8); this.j.agua.ondas?.gota(x, z, 0.5, -0.16 * f, 0.7); this.j.audio.respingo(f * v); }
  /** companheiros de grupo por perto ajudam quem foi atacado */
  alerta(c, de) { if (!c.grupo || !de) return; if (de.especie === 'mortheiro' && de.fase > 2 && c.especie !== 'mortheiro') { for (const m of c.grupo.membros) if (m !== c && m.vivo && m.distancia(c) < 20 && !['fuga', 'mesa'].includes(m.estado)) m.foge(de, 18); return; } if (this.equipe(c, de) > 0.6) { this.convoca(c, de); return; } const L = c.grupo.alianca ? this.npcs.filter((m) => this.amigos(c, m)) : c.grupo.membros; for (const m of L) if (m !== c && m.vivo && m !== de && m.fase > 1 && !this.amigos(m, de) && m.distancia(c) < 17 && ['patrulha', 'boia', 'seguir', 'ameaca'].includes(m.estado) && m.hp > m.hpMax * 0.5 && this.r() < 0.25 + m.agress * 0.8) m.muda('luta', de); }
  ameaca(c, a) { if (this.#audivel(c.e.x, c.e.z) > 0.05) this.j.audio.rosna(this.#audivel(c.e.x, c.e.z)); this.eventos.ameaca?.(c, a); }
  derrota(c, de, morte) {
    if (c._der > this.t && !morte) return; c._der = this.t + 12; if (c.grupo?.lider === c && morte) this.#lider(c.grupo); this.eventos.derrota?.(c, de, morte); if (de && !de.jogador && de.vivo && de.alvo === c) { de.tregua.set(c.id, this.t + 60); if (morte) de.muda('vitoria'); }
    if (c.dominante && de && c.territorio && (de.jogador || (de.dominante && de.territorio))) { /* o vencedor fica com a água; o derrotado procura outra */ const livre = TERRITORIOS.map((T, i) => ({ ...T, i })).filter((T) => T.i !== c.territorio.i && !this.npcs.some((n) => n !== c && n.dominante && n.territorio?.i === T.i)); if (de.jogador) this.eventos.conquista?.(c.territorio); if (livre.length) c.territorio = livre[Math.floor(this.r() * livre.length)]; }
  }
  /** quem manda em cada água, para o mapa */
  donos() { return TERRITORIOS.map((T, i) => ({ T, i, dono: this.npcs.find((n) => n.vivo && n.dominante && n.territorio?.i === i) ?? null, alfa: this.npcs.find((n) => n.vivo && n.alfa && n.territorio?.i === i) ?? null })); }

  // ---------------------------------------------------------------- vida social
  #social(dt) {
    // solitários da mesma espécie que convivem em paz acabam entrando no grupo
    for (const c of this.npcs) { if (!c.vivo || c.grupo || c.dominante || c.jeito || !['patrulha', 'boia', 'sol'].includes(c.estado)) { c._conv = 0; continue; } const g = Object.values(this.grupos).find((g) => !g.jogador && g.lider && g.lider.vivo && g.lider.especie === c.especie && g.membros.length < (c.m.cfg.grupoMax ?? 4) && c.distancia(g.lider) < 15 && !['luta', 'ameaca', 'fuga'].includes(g.lider.estado)); if (g) { c._conv = (c._conv ?? 0) + dt; if (c._conv > 9) { c.grupo = g; g.membros.push(c); c.territorio = g.lider.territorio; c._conv = 0; this.eventos.grupo?.(c, g); } } else c._conv = 0; }
    // dois solitários da mesma espécie que se encontram fundam um grupo novo
    const so = this.npcs.filter((c) => c.vivo && !c.grupo && !c.dominante && !c.jeito && !c.submisso && ['patrulha', 'boia', 'sol'].includes(c.estado)); for (let i = 0; i < so.length; i++) for (let k = i + 1; k < so.length; k++) if (so[i].especie === so[k].especie && so[i].distancia(so[k]) < 11) { this._ng = (this._ng ?? 0) + 1; const g = (this.grupos['N' + this._ng] = { nome: 'N' + this._ng, membros: [so[i], so[k]], lider: null }); so[i].grupo = so[k].grupo = g; this.#lider(g); this.eventos.grupo?.(so[k], g); return; }
    // de tempos em tempos um dominante sai para tomar o território de outro
    this.proxDisputa -= dt; if (this.proxDisputa < 0) { this.proxDisputa = 50 + this.r() * 45; const d = this.npcs.filter((c) => c.vivo && c.hp > c.hpMax * 0.7 && ['patrulha', 'boia'].includes(c.estado) && (c.dominante || (c.agress > 0.5 && c.jeito !== 'calmo')) && (!c.grupo || c.grupo.lider === c)), alvo = this.npcs.filter((c) => c.vivo && c.dominante); if (d.length && alvo.length) { const a = d[Math.floor(this.r() * d.length)], b = alvo.filter((x) => x !== a).sort((x, y) => a.distancia(x) - a.distancia(y))[0]; if (b) { a.submisso = 0; a.muda('invasao'); a.rival = b; this.eventos.invasao?.(a, b); } } }
    // alfas calmos que se encontram fazem uma aliança entre os grupos
    const al = this.npcs.filter((c) => c.vivo && c.alfa && c.agress < 0.62 && QUIETOS.includes(c.estado)); for (let i = 0; i < al.length; i++) for (let k = i + 1; k < al.length; k++) if (!this.amigos(al[i], al[k]) && al[i].distancia(al[k]) < 16) { this.#alia(al[i].grupo, al[k].grupo, al[k]); return; }
    this.#ninhada(); if (this.epoca && this.jogador.fase > 3 && !this.jogador.j.familia?.par) this.garanteFemea();
    if (this.epoca) for (const c of this.npcs) if (c.vivo && c.sexo === 'M' && c.fase === 4 && !c.grupo && !c.dominante && QUIETOS.includes(c.estado) && this.r() < 0.012) { const f = this.npcs.filter((q) => q.vivo && q.sexo === 'F' && q.fase === 4 && !q.grupo && !q.def.viz && q.especie === c.especie && QUIETOS.includes(q.estado) && q.distancia(c) < 190)[0]; if (f) { c.ruge(); this.atende(f, c); break; } } // machos solitários também chamam
  }
  /** grupos da fauna: na época de acasalamento fazem ninho; quem está longe do jogador se alimenta e cuida dos filhotes sem ser visto */
  #ninhada() {
    const J = this.jogador.e; for (const g of Object.values(this.grupos)) {
      if (g.jogador || !g.lider?.vivo || !g.membros.length) continue; const L = g.lider, longe = Math.hypot(L.e.x - J.x, L.e.z - J.z) > 95;
      if (longe) { if (g.ninho) this.ninhos.soma(g.ninho, 1 / 260); for (const m of g.membros) if (m.fase < 2 && m.fome > 0.7 && this.r() < 0.05) m.nutre(0.5); }
      if (!this.epoca || g.ninho || g.membros.length > 11 || this.ninhos.L.length > 7 || !g.membros.some((m) => m.vivo && m.fase >= 4 && m.sexo === 'F') || !g.membros.some((m) => m.vivo && m.fase >= 4 && m.sexo === 'M') || g.tNinho > this.t || this.r() > 0.02) continue;
      const T = L.lar; for (let k = 0; k < 6; k++) { const p = this.nav.praia(T.x, T.z, 60, this.r, L); if (!p) break; if (!Ninhos.serve(p.x, p.z) || this.ninhos.L.some((n) => Math.hypot(n.e.x - p.x, n.e.z - p.z) < 14)) continue; g.tNinho = this.t + 900; this.eventos.ninhoNpc?.(this.ninhos.cria({ x: p.x, z: p.z, especie: L.especie, cfg: L.m.cfg, grupo: g }), L); break; }
    }
  }
  #separa() { // corpos não se atravessam
    const L = (this._sp ??= []), C = [-1, 0, 1]; L.length = 0; for (const c of this.crocs) if (!c.longe) L.push(c); for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k]; const qx = b.e.x - a.e.x, qz = b.e.z - a.e.z; if (qx > 11 || qx < -11 || qz > 11 || qz < -11) continue; if (!a.vivo && !b.vivo) continue; if (a.naBoca || b.naBoca) continue; if (!a.vivo || !b.vivo) { const v = a.vivo ? a : b, k = a.vivo ? b : a, M = k.anim.mole; if (M && !v.boca.prato && Math.abs(v.e.vel) > 0.15 && Math.hypot(v.e.x - k.e.x, v.e.z - k.e.z) < 1.5 * (a.S + b.S)) M.puxa(v.anim.tresPontos.peito.x, v.e.y, v.anim.tresPontos.peito.z, Math.sin(v.e.rumo), 0.05, Math.cos(v.e.rumo), 0.16 * Math.abs(v.e.vel) * Math.min(1, v.S / k.S)); continue; } const dx0 = b.e.x - a.e.x, dz0 = b.e.z - a.e.z; if (dx0 * dx0 + dz0 * dz0 > 100 || Math.abs(a.e.y - b.e.y) > 0.62 * Math.max(0.4, Math.min(a.corpo, b.corpo))) continue; const sa = Math.sin(a.e.rumo) * a.anim.centro, ca = Math.cos(a.e.rumo) * a.anim.centro, sb = Math.sin(b.e.rumo) * b.anim.centro, cb = Math.cos(b.e.rumo) * b.anim.centro, R = 0.36 * (a.corpo + b.corpo); let px = 0, pz = 0, n = 0; for (const u of C) for (const v of C) { const dx = dx0 + sb * v - sa * u, dz = dz0 + cb * v - ca * u, d = Math.hypot(dx, dz) || 0.01; if (d < R) { px += dx / d * (R - d); pz += dz / d * (R - d); n++; } } if (!n) continue; const ma = a.comprimento ** 3, mb = b.comprimento ** 3, w = mb / (ma + mb); px /= n; pz /= n; a.e.x -= px * w * 0.7; a.e.z -= pz * w * 0.7; b.e.x += px * (1 - w) * 0.7; b.e.z += pz * (1 - w) * 0.7; }
  }

  /** um erro em um animal não pode parar o jogo: registra, solta o que ele levava e segue */
  #vive(c, dt) { try { c.atualiza(dt); } catch (e) { console.error('fauna', c.especie, c.estado, e); if (this.j.erros.length < 20) this.j.erros.push(`fauna ${c.estado}: ${e.message}`); if (c.boca.carga?.naBoca === c) c.boca.carga.naBoca = null; c.boca.carga = c.boca.prato = c.paraFilho = c.corte = null; c.anim.levando = 0; c.anim.paraComer?.(); c.ctl.prato = null; if (c.vivo) c.muda('boia'); } }

  // ---------------------------------------------------------------- laço
  atualiza(dt, cam, submersa) {
    if (!this.nav) return; this.escuro = this.j.tempo?.escuro ?? 0; this.hora = this.j.tempo?.h ?? 12; this.dt = dt; this.t += dt; this.orc = Math.max(0, this.orc - dt * 5); this.quadro++; const q = this.q, P = cam.position; this._f.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.tS = (this.tS ?? 1) - dt; if (this.tS < 0) { this.#social(1); this.tS = 1; } this.#separa();
    const ve = (b, comp) => { const e = b.e, d = (b.dCam = Math.hypot(e.x - P.x, e.y - P.y, e.z - P.z)); this._e.center.set(e.x, e.y, e.z); this._e.radius = comp * 0.62; let v = d < (submersa ? 34 : q.distAnimais) && this._f.intersectsSphere(this._e); if (v && !submersa && e.y + b.m.info.dorso * b.S < -1.5 && d > 6) v = false; if (v && submersa && e.y > 0.35 && d > 10) v = false; return v; };
    const J = this.jogador.e; let i = 0, nv = 0; const vis = (this._vis ??= []); vis.length = 0; for (const c of this.npcs) { c._v = ve(c, c.comprimento); if (c._v) vis.push(c); } if (vis.length > q.maxVis) { vis.sort((a, b) => a.dCam - b.dCam); for (let k = q.maxVis; k < vis.length; k++) vis[k]._v = false; }
    for (const c of this.npcs) {
      const v = c._v, ctl = c.ctl, k = i++; c.m.raiz.visible = v; ctl.semAnimacao = !v; const dJ = Math.hypot(c.e.x - J.x, c.e.z - J.z), eraLonge = c.longe; c.longe = !v && dJ > LONGE && c.dCam > 40; if (eraLonge && !c.longe) { c.anim.reposiciona && c.vivo && c.anim.reposiciona(); ctl.funda = 0; }
      if (!v) c._va = false; if (c.longe || (!v && !c.vivo)) { c._ac = (c._ac ?? 0) + dt; if (c._ac < 0.30 + (k % 5) * 0.012) continue; const h = Math.min(0.4, c._ac); c._ac = 0; this.dt = h; this.#vive(c, h); this.dt = dt; continue; }
      if (!v && c.vivo && c.dCam > 16 && c.alvo !== this.jogador && !c.naBoca) { c._ac = (c._ac ?? 0) + dt; if ((this.quadro + k) & 1 && c._ac < 0.06) continue; const h = Math.min(0.1, c._ac); c._ac = 0; ctl.passo = 1; ctl.vez = true; this.dt = h; this.#vive(c, h); this.dt = dt; continue; } // perto, mas fora da tela: quadro sim, quadro não
      c._ac = 0; const passo = c.dCam < 26 ? 1 : c.dCam < 55 ? 2 : 3; ctl.passo = passo; ctl.vez = (this.quadro + k) % passo === 0 || (v && !c._va); c._va = v; if (v) { c.m.detalhe(c.dCam < q.detalheAnimais ? 'nivel1' : 'nivel2'); const s = c.dCam < q.alcanceSombra; for (const a of c.m.aux) a.visible = s || q.reflexo > 0; } this.#vive(c, dt); if (v && c.dCam < 24) this.#ondas(c);
    }
    for (const p of this.peixes) { const v = ve(p, 2.6); p.m.raiz.visible = v; if (v) { p.m.detalhe(p.dCam < q.detalheAnimais * 0.8 ? 'nivel1' : 'nivel2'); for (const a of p.m.aux) a.visible = false; } if (!p.naBoca) p.atualiza(dt, v); }
    for (const p of this.kalawis) { const v = !p.fora && ve(p, 1) && p.dCam < (submersa ? 24 : 16); p.m.raiz.visible = v; for (const a of p.m.aux) a.visible = false; if (!p.fora && !p.naBoca) p.atualiza(dt, v); }
    for (const c of this.crocs) if (c.boca.carga || c.boca.prato) c.boca.atualiza(dt); for (const c of this.npcs) if (c.naBoca && c.fora) c.naBoca = null;
    // renascimento longe dos olhos do jogador
    const pausaR = (this.tRe = (this.tRe ?? 0) + dt) < 0.25; if (pausaR) { this.#fim(dt, submersa, cam); return; } dt = this.tRe; this.tRe = 0;
    for (const c of this.npcs.filter((c) => c.fora && c.extra)) { this.eventos.sumiu?.(c); this.tira(c); } for (const c of [...this.npcs, ...this.peixes, ...this.kalawis]) if (c.fora) { c.m.raiz.visible = false; c.reservado = false; c.volta = (c.volta ?? (c.cardume ? 20 + this.r() * 20 : c.tipo === 'peixe' ? 14 : c.def.fase === 5 ? 170 : 70)) - dt; if (c.volta < 0) { for (let t = 0; t < 12; t++) { const p = this.nav.fundo(this.r, c.tipo === 'croc' && t < 6 ? { x: c.lar.x, z: c.lar.z, r: 40 } : {}); if (p && Math.hypot(p.x - J.x, p.z - J.z) > 38) { if (c.tipo === 'croc') { const f = c.def.fase === 5 ? 5 : this.r() < 0.35 ? c.def.fase : Math.floor(this.r() * 4); c.pts = f === 5 ? 800 : FASES[f].pts + this.r() * 20; c.nasce(p.x, p.z); } else if (c.cardume) { const g = c.cardume, perto = Math.hypot(g.cx - J.x, g.cz - J.z) > 26 && alturaEm(g.cx, g.cz) < -1.2 ? { x: g.cx, z: g.cz } : p; if (perto === p && g.membros.every((m) => m === c || !m.vivo)) { g.cx = p.x; g.cz = p.z; g.alvo = null; } c.nasce(perto); } else c.nasce(p); c.volta = undefined; if (c.grupo?.jogador) c.grupo = null; if (c.grupo) { if (!c.grupo.membros.includes(c)) c.grupo.membros.push(c); this.#lider(c.grupo); } break; } } } }
    this.#fim(this.dt, submersa, cam);
  }
  #fim(dt, submersa, cam) { this.ninhos.atualiza(dt); this.miudos.atualiza(dt, submersa); this.pedacos.atualiza(this.crocs); this.#olhos(cam); this.#placas(cam); }
  /** brilho dos olhos no iluminador infravermelho (camada refletora atrás da retina) */
  #olhos(cam) {
    const v = this.j.visao; if (!this.ol) { const n = 48, g = new THREE.BufferGeometry(); this.olP = new Float32Array(n * 3); this.olF = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.olP, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aF', new THREE.BufferAttribute(this.olF, 1).setUsage(THREE.DynamicDrawUsage)); this.uOl = { value: 1 }; const m = new THREE.ShaderMaterial({ uniforms: { uA: this.uOl }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'attribute float aF; uniform float uA; varying float vF; void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); vF = aF / (1.0 + mv.z * mv.z * 0.0012); gl_Position = projectionMatrix * mv; gl_Position.z -= 0.004 * gl_Position.w; gl_PointSize = aF <= 0.0 ? 0.0 : clamp(uA * 0.17 * projectionMatrix[1][1] / max(0.3, -mv.z), 5.0, 46.0); }', fragmentShader: 'varying float vF; void main(){ float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vec3((exp(-r * r * 9.0) * 1.6 + exp(-r * r * 3.0) * 0.25) * vF), 1.0); }' }); this.ol = new THREE.Points(g, m); this.ol.frustumCulled = false; this.ol.renderOrder = 14; this.grupo.add(this.ol); }
    this.ol.visible = !!v && v.f > 0.05 && this.escuro > 0.3; if (!this.ol.visible) return; let k = 0; const P = cam.position; for (const c of this.npcs) { if (!c.vivo || !c.m.raiz.visible || k > 46) continue; const h = c.m.ossos.cabeca, q = c.m.cfg.olhos; if (!q) continue; for (const l of [1, -1]) { this._v.set(q[0] * l * 1.06, q[1], q[2]).applyMatrix4(h.matrixWorld); const fx = P.x - this._v.x, fz = P.z - this._v.z, d = Math.hypot(fx, fz) || 1, rm = c.e.rumo, fr = (fx * Math.sin(rm) + fz * Math.cos(rm)) / d, la = (fx * Math.cos(rm) - fz * Math.sin(rm)) / d * l; this.olP.set([this._v.x, this._v.y, this._v.z], 3 * k); this.olF[k] = clamp(0.55 * la + 0.62 * fr + 0.18, 0, 1) * v.f * 1.3 * Math.min(1, c.S + 0.3); k++; } }
    for (let i = k; i < 48; i++) this.olF[i] = 0; this.uOl.value = this.j.qual?.alt * 0.5 || 270; const g = this.ol.geometry; g.attributes.position.needsUpdate = g.attributes.aF.needsUpdate = true;
  }
  #ondas(c) { const o = this.j.agua.ondas, e = c.e, J = this.jogador.e; if (!o || e.submerso > 0.7 || Math.hypot(e.x - J.x, e.z - J.z) > 11.5) return; const T = c.anim.tresPontos, v = Math.abs(e.vel); if (alturaEm(e.x, e.z) > 0) return; for (const [k, r, f] of [['peito', 0.32, 0.09], ['caudaMeio', 0.18, 0.09]]) { const p = T[k], s = Math.exp(-((p.y + 0.02) ** 2) / 0.05); if (s > 0.05) o.corpo(c.id + k, p.x, p.z, r * c.S, f * s, s * suave(1.6, 4.6, v) * 0.08); } }
  #placas(cam) { const L = []; const add = (b, lim, est) => { if (!b.m.raiz.visible || b.dCam > lim || b.naBoca || b.reservado) return; const T = b.anim.tresPontos.cabeca; this._v.set((T.x + b.e.x) / 2, Math.max(T.y, b.e.y) + (b.tipo === 'peixe' ? 0.75 * b.k : 0.85 * b.corpo), (T.z + b.e.z) / 2).project(cam); if (this._v.z > 1 || Math.abs(this._v.x) > 1.02 || Math.abs(this._v.y) > 1.02) return; L.push({ id: b.id, d: b.dCam, x: this._v.x, y: this._v.y, nome: b.tipo === 'croc' && b.vivo && b.fase > 2 ? `${b.m.cfg.curto ?? b.nome} · ${b.sexo === 'F' ? 'fêmea' : 'macho'}` : b.m.cfg.curto ?? b.nome, dom: b.dominante, alfa: b.alfa, fase: b.tipo === 'croc' ? (b.fase >= 3 && JEITO[b.jeito]) || b.faseNome : '', aliado: b.tipo === 'croc' && b.vivo && this.amigos(b, this.jogador), hp: b.hp / b.hpMax, est, hostil: b.alvo === this.jogador && ['luta', 'ameaca', 'caca', 'investe'].includes(b.estado) }); }; for (const c of this.npcs) if (!c.fora) add(c, (['luta', 'ameaca', 'investe', 'ladrao', 'atende'].includes(c.estado) ? 32 : 19) * (1 - 0.55 * this.escuro * (1 - (this.j.visao?.f ?? 0))), c.vivo ? ROTULO[c.estado] : `alimento ${c.carne}/${c.carneMax}`); for (const p of this.peixes) if (!p.fora) add(p, 13, p.vivo ? (p.medo > 0 ? 'fugindo' : '') : `alimento ${p.carne}/${p.carneMax}`); for (const p of this.kalawis) if (!p.fora && !cabe(this.jogador, p)) add(p, 8, p.vivo ? (p.medo > 0 ? 'fugindo' : 'em cardume') : `alimento ${p.carne}/${p.carneMax}`); for (const n of this.ninhos.L) if (n.est !== 'nasceu' && n.dCam < 26) { this._v.set(n.e.x, n.e.y + 0.95 * n.k, n.e.z).project(cam); if (this._v.z < 1 && Math.abs(this._v.x) < 1.02 && Math.abs(this._v.y) < 1.02) L.push({ id: n.id, d: n.dCam * 0.6, x: this._v.x, y: this._v.y, nome: n.nome, fase: '', aliado: n.meu, hp: n.p, est: n.est === 'chocando' ? 'os ovos estão abrindo' : `${n.meu ? '' : `${n.ovos} ovos · `}${Math.floor(n.p * 100)}% alimentado`, hostil: false }); }
    L.sort((a, b) => a.d - b.d); L.length = Math.min(L.length, 4); this.placas = L; }
  /** alvo mais próximo para a seta de missão */
  proximo(f, lista = this.npcs) { const J = this.jogador.e; let m = null; for (const b of lista) { if (b.fora || !f(b)) continue; const d = Math.hypot(b.e.x - J.x, b.e.z - J.z); if (!m || d < m.d) m = { b, d, x: b.e.x, z: b.e.z }; } return m; }
}
