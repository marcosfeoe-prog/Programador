// Visualizador 3D da criação de personagem (Roleplay) e os felinos que aparecem no menu e na loja. O animal fica em um palco iluminado, na
// escala da fase escolhida; dá para girar com o dedo, aproximar com a pinça e ver cada movimento.
import * as THREE from 'three';
import { U } from '../graficos/atmosfera.js';
import { uLinha } from '../crocodilo/modelo.js';
import { criaAnimadorCroc } from '../crocodilo/titan_anim.js';
import { criaAnimador } from '../fauna/lobo_anim.js';
import { AnimadorGigante } from '../fauna/gigante_anim.js';
import { portePeixe } from '../jogo/vida_peixe.js';
import { MODELOS, FERAS, GIGANTES, SKINS } from '../config.js';
import { FASES, FASES_ONCA, porteDe, porteOnca, vidaDe, danoDe, pesoDe } from '../jogo/crescimento.js';
import { clamp, lerp, amortece, suave } from '../nucleo/util.js';

/** as sete fases do Roleplay: as seis de sempre e, no topo, o dominante */
export const FASES_RP = ['Filhote', 'Juvenil', 'Jovem', 'Sub-adulto', 'Adulto', 'Alfa', 'Dominante'];
export const TODOS = { ...MODELOS, ...FERAS, ...GIGANTES };
export const classe = (id) => (FERAS[id] ? 'onca' /* qualquer felino */ : GIGANTES[id] ? 'peixe' : 'croc');
/** pontos de crescimento de um crocodilo na fase i do Roleplay */
export const ptsCroc = (i) => (i >= 6 ? FASES[5].pts : i === 5 ? 600 : i === 4 ? 440 : lerp(FASES[i].pts, FASES[i + 1].pts, 0.45));
export const ptsOnca = (i) => (i >= 5 ? 800 : i === 4 ? 460 : lerp(FASES_ONCA[i].pts, FASES_ONCA[i + 1].pts, 0.45));
export const POSES = {
  croc: [['parado', 'Parado'], ['anda', 'Andar'], ['corre', 'Correr'], ['morde', 'Morder'], ['garra', 'Garras'], ['ruge', 'Rugir']],
  onca: [['parado', 'Parada'], ['anda', 'Andar'], ['corre', 'Correr'], ['garra', 'Garras'], ['pula', 'Pular'], ['rola', 'Rolar'], ['ruge', 'Esturrar'], ['espreguica', 'Espreguiçar'], ['coca', 'Coçar'], ['senta', 'Sentar']],
  lobo: [['parado', 'Parado'], ['anda', 'Andar'], ['trota', 'Trotar'], ['corre', 'Correr'], ['morde', 'Morder'], ['pula', 'Pular'], ['ruge', 'Uivar'], ['convida', 'Brincar'], ['espreguica', 'Espreguiçar'], ['coca', 'Coçar'], ['fareja', 'Farejar'], ['sacode', 'Sacudir'], ['cava', 'Cavar'], ['senta', 'Sentar'], ['dorme', 'Dormir'], ['rola', 'Rolar']],
  peixe: [['parado', 'Pairar'], ['anda', 'Nadar'], ['corre', 'Arrancar'], ['morde', 'Morder'], ['ruge', 'Ameaçar']],
};
/** ficha do animal na fase escolhida */
export function ficha(id, i, sexo = 'M') {
  const c = TODOS[id], k = classe(id); if (k === 'peixe') { const S = portePeixe(i), L = c.comprimento * S; return { S, L, peso: (id === 'tubarao' ? 9 : 11.5) * L ** 3, hp: Math.max(60, Math.round(c.vida * S * S * (i > 5 ? 1.2 : 1))), dano: Math.round(c.dano * S) }; }
  if (k === 'onca') { const p = porteOnca(ptsOnca(i)), t = (i > 5 ? 1.08 : 1) * (sexo === 'F' ? (id === 'leao' ? 0.88 : 0.94) : 1), S = p.S * t * c.escala, n = p.S; return { S, p, L: c.comprimento * S, peso: c.kg * S ** 3, hp: Math.round(c.vida * t * (n < 1 ? n ** 1.5 : n ** 2.6)), dano: Math.round(c.mordida * (i > 4 ? 1.2 : n < 1 ? n ** 1.2 : 1)), garra: Math.round(c.garra * (i > 4 ? 1.2 : n < 1 ? n ** 1.2 : 1)) }; }
  const p = porteDe(c, ptsCroc(i), i === 5), d = i > 5; return { S: p.S, p, L: c.comprimento * p.S, peso: pesoDe(c, c.comprimento * p.S), hp: vidaDe(c, p.S, d), dano: Math.round(danoDe(c, p.S, d)) };
}

/** um animal animado fora da fauna: palco do visualizador, menu e loja */
export class Boneco {
  constructor(jogo, id) {
    this.j = jogo; this.id = id; this.k = classe(id); const m = (this.m = jogo.fauna.moldes[id].cria({ escala: this.k === 'peixe' ? 1 : 1 })); m.detalhe(Object.keys(m.niveis).find((n) => n === 'malha' || n === 'medio') ?? 'nivel1'); m.raiz.userData.animado = true; this.anim = this.k === 'onca' ? criaAnimador(m) : this.k === 'peixe' ? null : criaAnimadorCroc(m); this.t = 0; this.pose = 'parado'; this.piso = () => 0;
    this.e = { x: 0, y: 0, z: 0, rumo: 0, vel: 0, giro: 0, vx: 0, vz: 0, vy: 0, nadar: 0, submerso: 0, olharY: 0, olharP: 0, erguer: false, agacha: 0, deita: 0, dorme: 0, lambe: 0, senta: 0, ameaca: 0, come: 0, mini: 0, bebe: 0, prep: 0, arranha: 0, voo: 0, olha: null, morto: 0 };
  }
  fase(i) {
    const f = (this.f = ficha(this.id, i, this.sexo)), m = this.m; if (this.k === 'peixe') { m.porte(f.S, 0, 0); this.anim = new AnimadorGigante(m); this.anim.eventos = {}; } else if (this.k === 'onca') { m.porte(f.S, 0, 0); m.uJuba.value = this.sexo === 'F' ? 0 : suave(0.62, 0.99, f.p.S); this.anim.S = f.S; m.ossos.cabeca.scale.setScalar(1 + 0.24 * f.p.infantil); this.anim.reposiciona(); } else { m.porte(f.S, f.p.robusto, f.p.infantil); this.anim.medidas(f.S); this.anim.reposiciona(); } this.S = f.S; this.L = f.L; this.toca(this.pose);
  }
  pinta(skin) { if (SKINS[this.id]) this.m.pinta(skin); }
  poe(x, z, rumo) { Object.assign(this.e, { x, z, rumo, vel: 0, giro: 0, y: this.piso(x, z) + (this.k === 'croc' ? this.anim.apoio : 0) }); this.anim?.reposiciona(); }
  toca(p) { this.pose = p; this.t = 0; const e = this.e; e.senta = e.deita = e.dorme = e.fareja = e.arranha = e.lambe = e.voo = e.ameaca = 0; if (p === 'convida' || p === 'espreguica' || p === 'coca') this.t = 9; if (this.anim && this.k === 'onca') this.anim.gestoT = -1; if (p === 'sacode') this.t = 9; this.salto = 0; }
  passo(dt) {
    const e = this.e, a = this.anim, p = this.pose, k = this.k, c = this.m.cfg; dt = Math.min(dt, 0.05); this.t += dt; const t = this.t, S = this.S, V = k === 'onca' ? { anda: c.anda * lerp(0.6, 1, Math.min(1, S)), trota: c.trota * lerp(0.6, 1, Math.min(1, S)), fareja: t % 9 > 4 ? c.anda * 0.6 : 0, corre: c.corre * lerp(0.6, 1, Math.min(1, S)) * 0.8 } : k === 'peixe' ? { anda: c.cruza * 1.2, corre: c.bote * 0.8 } : { anda: a.vAnda, corre: a.vCorre }; let v = V[p] ?? 0;
    if (c.canideo) { e.fareja = p === 'fareja' ? 1 : 0; e.arranha = p === 'cava' && t > 0.3 ? 1 : 0; e.deita = p === 'dorme' ? 1 : 0; e.dorme = p === 'dorme' && t > 1.6 ? 1 : 0; e.alfa = this.f.p.fase >= 5 ? 1 : 0.2; if (p === 'morde' && t > 1.6) { this.t = 0; if (this._lm = !this._lm) a.mordida(); else a.garrada(); this.som('preparaMordida', 0.6); } if (p === 'sacode' && t > 2.6) { this.t = 0; a.sacode(); } if (p === 'convida' && t > 4.2) { this.t = 0; a.convida(); } }
    if (k === 'onca' && (p === 'espreguica' || p === 'coca') && t > 5.6) { this.t = 0; a.faz(p); } if (k === 'onca') { if (p === 'parado') { const q = t % 26; e.senta = q > 9 && q < 18 ? 1 : 0; } e.senta = p === 'senta' ? 1 : e.senta; if (p === 'garra' && t > 1.9) { this.t = 0; a.garrada(); this.som('patada', 0.7); } if (p === 'rola' && a.rolaT < 0 && t > 0.6) { this.t = 0; a.rola(); } if (p === 'ruge' && t > ({ leao: 6.2, lobo: 7.6 }[this.id] ?? 4.6)) { this.t = 0; a.esturra(); this.j.audio.onca?.(this.f.p.fase === 0 ? (c.canideo ? 'ganido' : 'miado') : { leao: 'leao', parda: 'grito', lobo: 'uivo' }[this.id] ?? 'esturro', 0.8, this.f.p.S); } e.prep = 0; e.agacha = 0; if (p === 'pula') { const q = t % 2.8; if (q > 0.5 && q < 0.75) e.prep = (q - 0.5) / 0.25; else if (q >= 0.75 && q < 1.3) { const u = (q - 0.75) / 0.55; e.voo = Math.max(0.001, u); v = 6 * Math.min(1, S); this.alto = 4 * u * (1 - u) * 0.7 * S; } else { e.voo = 0; this.alto = 0; } } else { e.voo = 0; this.alto = 0; } }
    else if (k === 'peixe') { if (p === 'morde' && t > 2) { this.t = 0; a.morder(); } e.ameaca = p === 'ruge' ? 1 : 0; e.nadar = e.submerso = 1; }
    else { if (p === 'morde' && t > 1.7) { this.t = 0; a.morder(); } if (p === 'garra' && t > 1.8) { this.t = 0; if (c.garras) a.garra(); else a.morder(); } if (p === 'ruge' && t > 4) { this.t = 0; a.rugir(); this.j.audio.rugido?.(this.L, 0.7, 3); } e.erguer = v > 0 || p !== 'parado'; }
    e.vel = e.voo ? v : amortece(e.vel, v, 2.2, dt); e.vx = Math.sin(e.rumo) * e.vel; e.vz = Math.cos(e.rumo) * e.vel; e.x += e.vx * dt; e.z += e.vz * dt; const g = this.piso(e.x, e.z); e.y = k === 'peixe' ? g + 0.30 * this.L * 0.5 + 0.06 * Math.sin(this.j.U.uTempo.value) : k === 'onca' ? g + (this.alto ?? 0) : amortece(e.y, g + a.apoio, 14, dt); a.atualiza(dt, e, this.piso);
  }
  som(n, v) { this.j.audio[n]?.(v); }
  descarta() { this.m.descarta(); }
}

/** o felino escolhido, na praia do menu e da loja */
export class Vitrine {
  constructor(jogo) { this.j = jogo; this.b = null; this.ctl = null; }
  get ativa() { return !!this.b; }
  mostra(id, onde, i = 4, sexo = 'M') { const j = this.j; if (!this.b || this.b.id !== id) { this.esconde(); this.b = new Boneco(j, id); this.b.piso = j.__alt; j.cena.add(this.b.m.raiz); } const b = this.b; b.sexo = sexo; b.fase(i); b.poe(onde.x, onde.z, onde.rumo); b.toca('parado'); const e = b.e; this.ctl = { e: { x: e.x, y: 0, z: e.z, rumo: e.rumo, vel: 0, vy: 0, nadar: 0, submerso: 0 }, a: b.anim, m: { cfg: { comprimento: 3.1 }, info: { dorso: 0.3 }, escala: b.S }, meio: 'terra', prof: 0, oxigenio: 1 }; }
  passo(dt) { const b = this.b; b.passo(dt); this.ctl.e.y = b.e.y + 0.45 * b.S; for (const a of b.m.aux) a.visible = true; }
  esconde() { this.b?.descarta(); this.b = this.ctl = null; }
}

export class Visualizador {
  constructor(jogo) { this.j = jogo; this.ativo = false; this.b = null; }
  #monta() {
    const g = (this.g = new THREE.Group()), T = this.j.tex, m = document.createElement('canvas'); m.width = m.height = 128; const x = m.getContext('2d'), q = x.createRadialGradient(64, 64, 18, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.55, '#bbb'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); this.tx = T.grama.clone(); this.tx.wrapS = this.tx.wrapT = THREE.RepeatWrapping; this.tx.needsUpdate = true;
    this.piso = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.tx, alphaMap: new THREE.CanvasTexture(m), transparent: true, roughness: 1, envMapIntensity: 0.5, color: 0xe0dbc0 })); this.piso.receiveShadow = true; g.add(this.piso); this.cor = new THREE.Color(0x2c362b);
  }
  abre(id, i, skin, sexo) {
    const j = this.j; if (!this.g) this.#monta(); if (this.ativo) return; this.ativo = true; j.cena.add(this.g); this.oc = [j.terreno.grupo, j.veg.grupo, j.agua.malha, j.part.grupo, j.ceu.malha, j.fauna.grupo, j.covil.grupo, j.miudezas.grupo, j.modelo.raiz, j.precip.grupo, j.vulcao.grupo, j.detalhes.grupo].filter(Boolean); this.vi = this.oc.map((o) => o.visible); this.oc.forEach((o) => (o.visible = false)); this.ant = { hora: j.tempo.h, nev: U.uNevoa.value, ext: U.uAguaExt.value.clone(), bg: j.cena.background }; j.tempo.define(14.6); U.uReta.value = 1; U.uNevoa.value = 0; U.uAguaExt.value.set(0.1, 0.08, 0.12); U.uSubmerso.value = 0; j.cena.background = this.cor; j.ui.submerso(false); j.sub = false; j.ent.soCamera = true; uLinha.value = -99; this.yaw = 0.85; this.pit = 0.16; this.zoom = 1; this.dist = 0; j.ceu.configuraSombra({ ...j.qual.q, alcanceSombra: 7 }); j._foco ??= new THREE.Vector3(); this.escolhe(id, i, skin, sexo);
  }
  escolhe(id, i, skin, sexo = 'M') {
    const j = this.j; if (!this.b || this.b.id !== id) { const p = this.b?.pose; this.b?.descarta(); this.b = new Boneco(j, id); this.g.add(this.b.m.raiz); this.b.pose = (POSES[this.b.id] ?? POSES[this.b.k]).some(([q]) => q === p) ? p : 'parado'; } const b = this.b; b.sexo = sexo; b.fase(i); b.pinta(skin); b.m.uMolhado.value = 0;
    if (this.i !== undefined && this.id_ === id && this.i !== i) this.cresce = 0.9; this.i = i; this.id_ = id; return b.f;
  }
  fecha() { if (!this.ativo) return; const j = this.j; this.ativo = false; this.b?.descarta(); this.b = null; this.g.removeFromParent(); this.oc.forEach((o, i) => (o.visible = this.vi[i])); U.uReta.value = 0; U.uNevoa.value = this.ant.nev; U.uAguaExt.value.copy(this.ant.ext); j.cena.background = this.ant.bg; j.tempo.define(this.ant.hora); uLinha.value = 0.015; j.ent.soCamera = false; j.sub = undefined; j.ceu.configuraSombra(j.qual.q); j.sombraForcada = true; }
  atualiza(dt, ent) {
    const j = this.j, b = this.b, e = b.e, C = j.cam.cam, larg = innerWidth > innerHeight; b.passo(dt); for (const a of b.m.aux) a.visible = true; this.yaw -= ent.dx * 1.1; if (Math.abs(ent.dx) > 1e-4) this.parado = 0; else this.parado = (this.parado ?? 9) + dt; if (this.parado > 5) this.yaw += dt * 0.16; this.pit = clamp(this.pit + ent.dy, -0.02, 1.2); this.zoom = clamp(this.zoom * Math.exp(ent.zoom * 0.35), 0.42, 1.9);
    // o palco cresce com o animal, mas menos que ele: um filhote continua parecendo pequeno
    const L = b.L * (b.k === 'onca' ? 1.45 : 1), R = 0.9 + L * 0.95, d = (L * 1.45 + 0.7) * this.zoom * (larg ? 1 : 1.35); this.dist = this.dist ? amortece(this.dist, d, 5, dt) : d; this.piso.scale.setScalar(R * 1.7); this.piso.position.set(e.x, 0, e.z); const k = R * 1.7 / 1.4; this.tx.repeat.set(k * 0.9, k * 0.9); this.tx.offset.set(e.x / (R * 3.4) * k * 0.9 % 1, -e.z / (R * 3.4) * k * 0.9 % 1);
    const yw = this.yaw + e.rumo, cp = Math.cos(this.pit), h = b.k === 'onca' ? 0.52 * b.S : b.k === 'peixe' ? 0.16 * b.L : 0.075 * b.L, lado = larg ? 0.27 * this.dist : 0, sobe = larg ? 0 : -0.165 * this.dist, rx = Math.cos(yw) * lado, rz = -Math.sin(yw) * lado; if (C.fov !== 34) { C.fov = 34; C.updateProjectionMatrix(); } const ax = e.x - (b.k === 'peixe' ? Math.sin(e.rumo) * 0.08 * b.L : 0), az = e.z - (b.k === 'peixe' ? Math.cos(e.rumo) * 0.08 * b.L : 0); C.position.set(ax + Math.sin(yw) * cp * this.dist - rx, h + Math.sin(this.pit) * this.dist + 0.02, az + Math.cos(yw) * cp * this.dist - rz); C.lookAt(ax - rx, h + sobe, az - rz); C.updateMatrixWorld(); j._foco.set(e.x, 0, e.z); j.cam.fov = 34;
  }
}
