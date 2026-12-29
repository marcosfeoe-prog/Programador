// Juízo: como os animais avaliam um rival antes de agir e quem pode enfrentar quem. Na natureza, briga é o último recurso: o dono da
// água observa, mede o tamanho do outro, avisa, faz uma investida de aviso e só ataca se tiver boa chance. Contra o jogador vale ainda
// uma regra de justiça: um rival (ou uma família) por vez, e um tempo de sossego depois de cada encontro.
import { clamp } from '../nucleo/util.js';

/** estados em que um animal está contra o seu alvo, de qualquer espécie da fauna */
export const CONTRA = new Set(['luta', 'ameaca', 'investe', 'caca', 'ataca', 'persegue', 'avisa', 'circula', 'bote']);
/** chance de vencer uma briga (0…1): vida × dano de cada lado, com o tamanho do corpo pesando mais */
export function chance(a, b) { const q = Math.log(Math.max(1e-3, (a.hp * a.dano) / Math.max(1, b.hp * b.dano))) + 1.3 * Math.log(a.comprimento / Math.max(0.2, b.comprimento)); return 1 / (1 + Math.exp(-1.35 * q)); }

export class Justica {
  constructor(f) { this.f = f; this.calma = 0; this.t = 0; this.aten = { nivel: 0, de: null, d: 0 }; }
  /** animais que estão contra `b` agora, sem contar `menos` e os companheiros dele */
  #rivais(b, menos) { let n = 0; const ver = (o) => { if (o !== menos && o.vivo && !o.fora && o.alvo === b && CONTRA.has(o.estado)) n += o.grupo && o.grupo === menos?.grupo ? 0 : 1; }; for (const o of this.f.npcs) ver(o); for (const o of this.f.oncas) ver(o); for (const o of this.f.gigantes ?? []) ver(o); return n; }
  /** companheiros de `c` que já estão contra `b` */
  #aliados(b, c) { let n = 0; if (c.grupo) for (const o of c.grupo.membros) if (o !== c && o.vivo && o.alvo === b && CONTRA.has(o.estado)) n++; return n; }
  /** `c` pode começar um atrito com `b`? Quem foi ferido por ele ou defende ninho e filhote sempre pode */
  pode(c, b, defesa = false) {
    if (defesa || ((c.ofensas?.get(b.id) ?? 0) > 0 && c.tHit < 20)) return this.#aliados(b, c) < (b.jogador ? 2 : 3);
    if (this.#rivais(b, c) >= (b.jogador ? 1 : 2) || this.#aliados(b, c) >= (b.jogador ? 1 : 2)) return false; if (!b.jogador) return true;
    return this.f.t > this.calma || b.estado === 'luta';
  }
  /** um encontro com o jogador terminou: os outros o deixam em paz por um tempo */
  encerra(seg = 28) { this.calma = Math.max(this.calma, this.f.t + seg + 12 * this.f.r()); }
  /** quem está de olho no jogador, para o aviso na tela: 0 livre, 1 observado ou procurado, 2 ameaçado, 3 perseguido */
  atencao(dt, J = this.f.jogador) {
    if ((this.t -= dt) > 0) return this.aten; this.t = 0.15; const f = this.f, A = this.aten; let m = null; if (J.vivo && !J.imune) {
      const ver = (o) => { if (!o.vivo || o.fora || o.alvo !== J || (o.grupo && o.grupo === J.grupo)) return; const s = o.estado, n = ['luta', 'caca', 'persegue', 'ataca', 'bote'].includes(s) ? (o.tocaia ? 0 : 3) : ['ameaca', 'investe', 'avisa', 'circula'].includes(s) ? (s === 'investe' && !o.blefe ? 3 : 2) : ['observa', 'procura', 'espreita'].includes(s) ? (o.furtiva > 0.55 ? 0 : 1) : 0; if (!n) return; const d = Math.hypot(o.e.x - J.e.x, o.e.z - J.e.z); if (d < 70 && (!m || n > m.n || (n === m.n && d < m.d))) m = { n, o, d }; };
      for (const o of f.npcs) ver(o); for (const o of f.oncas) ver(o); for (const o of f.gigantes ?? []) ver(o); }
    A.nivel = m?.n ?? 0; A.de = m?.o ?? null; A.d = m?.d ?? 0; A.estado = m?.o.estado ?? ''; return A;
  }
}
/** encurralado, ferido ou com fome, o animal arrisca mais; de barriga cheia, menos */
export const ousadia = (c) => clamp(0.80 + 0.45 * (c.agress ?? 0.4) + 0.12 * ((c.fome ?? 0.3) - 0.4), 0.7, 1.35);
