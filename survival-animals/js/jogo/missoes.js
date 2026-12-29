// Missões que rendem moedas. O progresso e as moedas ficam salvos no aparelho.
import { TERRITORIOS } from '../fauna/navegacao.js';
import { biomaEm, alturaEm, VULCAO } from '../mundo/relevo.js';

const BIOMAS = { 'Pantanal': [10, 30], 'Cerrado': [-300, 60], 'Savana': [-520, 60], 'Manguezal': [200, 30], 'Floresta Amazônica': [20, -300], 'Caatinga': [-20, 300], 'Litoral': [315, 180], 'Serra das Araucárias': [500, 300], 'Terras de Gargantula': [600, -60] };

export const MISSOES = [
  { id: 'folego', nome: 'Fôlego de crocodilo', texto: 'Passe 20 segundos debaixo d’água.', meta: 20, moedas: 50, un: 's' },
  { id: 'sol', nome: 'Banho de sol', texto: 'Descanse 15 segundos deitado em terra firme.', meta: 15, moedas: 60, un: 's' },
  { id: 'crescer', nome: 'Deixar de ser filhote', texto: 'Coma até chegar à fase Jovem.', meta: 2, moedas: 100, un: '' },
  { id: 'explorar', nome: 'Reconhecer as águas', texto: 'Visite 4 águas diferentes.', meta: 4, moedas: 100, un: '' },
  { id: 'noite', nome: 'Primeira noite', texto: 'Sobreviva das 18h às 6h sem ser derrotado.', meta: 1, moedas: 120, un: '' },
  { id: 'caca', nome: 'Caçador do rio', texto: 'Abata um Mawsonia e coma 3 pedaços.', meta: 4, moedas: 150, un: '' },
  { id: 'bando', nome: 'Alfa', texto: 'Já adulto, ruja perto de crocodilos da sua espécie e lidere 2.', meta: 2, moedas: 150, un: '' },
  { id: 'alimentar', nome: 'Boca cheia, coração também', texto: 'A partir de sub-adulto, leve uma presa na boca e largue perto de um filhote da sua espécie.', meta: 1, moedas: 120, un: '' },
  { id: 'chamado', nome: 'Chamado da natureza', texto: 'Adulto, em dia de acasalamento: ruja para atrair uma fêmea e forme um par.', meta: 1, moedas: 120, un: '' },
  { id: 'ladrao', nome: 'Ladrão de ovos', texto: 'Pegue um ovo do ninho de outra espécie.', meta: 1, moedas: 90, un: '' },
  { id: 'ninhada', nome: 'Nova geração', texto: 'Com uma fêmea como par, faça um ninho e alimente-o até 100%.', meta: 100, moedas: 250, un: '%' },
  { id: 'biomas', nome: 'Nove mundos', texto: 'Conheça os nove biomas: Pantanal, Cerrado, Savana, Manguezal, Floresta Amazônica, Caatinga, Litoral, Serra das Araucárias e Terras de Gargantula.', meta: 9, moedas: 300, un: '' },
  { id: 'tempestade', nome: 'Olho da tempestade', texto: 'Passe 60 segundos ao ar livre em um dia de tempestade forte.', meta: 60, moedas: 120, un: 's' },
  { id: 'cratera', nome: 'A boca do Gargantula', texto: 'Suba até a borda da cratera do vulcão. Cuidado nos dias de erupção.', meta: 1, moedas: 300, un: '' },
  { id: 'dangion', nome: 'O brigão do fundo', texto: 'Derrote um Dangion. Quando percebe que vai perder, ele foge para longe.', meta: 1, moedas: 300, un: '' },
  { id: 'onca', nome: 'Rainha da mata', texto: 'Derrote uma onça-pintada.', meta: 1, moedas: 250, un: '' },
  { id: 'diaonca', nome: 'Na pele da onça', texto: 'Na Sobrevivência, escolha a onça-pintada e viva da manhã de um dia à manhã do outro.', meta: 1, moedas: 150, un: '' },
  { id: 'manada', nome: 'A fuga da manada', texto: 'Com um felino ou um lobo, abata 3 gazelas ou veados. Chegue agachado, sem que eles vejam.', meta: 3, moedas: 150, un: '' },
  { id: 'dialeao', nome: 'O rei da Savana', texto: 'Na Sobrevivência, escolha o leão-africano e viva da manhã de um dia à manhã do outro.', meta: 1, moedas: 150, un: '' },
  { id: 'diaparda', nome: 'Sombra do Cerrado', texto: 'Na Sobrevivência, escolha a onça-parda e viva da manhã de um dia à manhã do outro.', meta: 1, moedas: 150, un: '' },
  { id: 'parda', nome: 'Encontro no capim', texto: 'Derrote uma onça-parda.', meta: 1, moedas: 200, un: '' },
  { id: 'leao', nome: 'Coroa disputada', texto: 'Derrote um leão-africano na Savana.', meta: 1, moedas: 400, un: '' },
  { id: 'dialobo', nome: 'Filho da Serra', texto: 'Na Sobrevivência, escolha o lobo e viva da manhã de um dia à manhã do outro.', meta: 1, moedas: 150, un: '' },
  { id: 'alcateia', nome: 'A grande alcateia', texto: 'Com um lobo alfa, uive e reúna 20 lobos.', meta: 20, moedas: 500, un: '' },
  { id: 'lobo', nome: 'Olhos na neblina', texto: 'Derrote um lobo na Serra das Araucárias. Cuidado: ele nunca está sozinho.', meta: 1, moedas: 250, un: '' },
  { id: 'duelo', nome: 'Rei do pedaço', texto: 'Derrote um crocodilo dominante.', meta: 1, moedas: 300, un: '' },
  { id: 'pressao', nome: 'O peso do mar', texto: 'Com um crocodilo, mergulhe a 40 metros no Litoral e volte vivo à superfície. Olhe a pressão.', meta: 1, moedas: 250, un: '' },
  { id: 'abismo', nome: 'O fim da luz', texto: 'No Roleplay, com o Tubarão-amarelo, passe do paredão a leste e desça a mais de 1.000 metros.', meta: 1, moedas: 400, un: '', rp: true },
  { id: 'tubarao', nome: 'Senhor do mar', texto: 'Derrote o Tubarão-amarelo, na Fossa do Amarelo. A vitória vale 1.000 moedas, além do prêmio da missão.', meta: 1, moedas: 500, un: '' },
];

export class Missoes {
  constructor(est, salva) { this.est = est; this.salva = salva; est.moedas ??= 0; est.missoes ??= {}; est.visitas ??= []; est.biomas ??= []; this.eventos = {}; this.sel = null; this._t = 0; }
  prog(id) { return this.est.missoes[id]?.p ?? 0; }
  feita(id) { return !!this.est.missoes[id]?.ok; }
  get atual() { return MISSOES.find((m) => m.id === this.sel && !this.feita(m.id)) ?? MISSOES.find((m) => !this.feita(m.id)) ?? null; }
  get prontas() { return MISSOES.filter((m) => this.feita(m.id)).length; }
  segue(id) { if (!this.feita(id)) { this.sel = id; this.eventos.mudou?.(); } }
  soma(id, v, absoluto = false) { const m = MISSOES.find((x) => x.id === id); if (this.bloq && !m?.rp) return; if (!m || this.feita(id)) return; const o = (this.est.missoes[id] ??= { p: 0 }); const a = o.p; o.p = Math.min(m.meta, absoluto ? Math.max(o.p, v) : o.p + v); if (Math.floor(o.p) !== Math.floor(a)) { this.eventos.mudou?.(m); this._sujo = true; } if (o.p >= m.meta) { o.ok = true; this.est.moedas += m.moedas; this.salva(); if (this.sel === id) this.sel = null; this.eventos.concluida?.(m, this.prontas === MISSOES.length); this.eventos.mudou?.(); } }

  /** observa o jogo e avança as missões */
  atualiza(dt, jg, ctl, fauna) {
    if (!jg.vivo) return; if (jg.j.familia?.par) this.soma('chamado', 1, true); this.soma('crescer', Math.min(2, jg.fase), true); if (jg.j.familia?.ninho) this.soma('ninhada', Math.min(99, Math.floor(jg.j.familia.ninho.p * 100)), true); if (jg.grupo) this.soma('bando', Math.min(2, jg.grupo.membros.length), true); if (ctl.e.submerso > 0.6) this.soma('folego', dt); if (ctl.meio === 'terra' && jg.anim.deitar > 0.8) this.soma('sol', dt); if (jg.j.clima?.tipo === 'tempestade' && jg.j.clima.v.chuva > 0.5 && ctl.e.submerso < 0.5) this.soma('tempestade', dt); if (Math.hypot(ctl.e.x - VULCAO.x, ctl.e.z - VULCAO.z) < VULCAO.boca + 7 && alturaEm(ctl.e.x, ctl.e.z) > VULCAO.fundo) this.soma('cratera', 1);
    this.lugares(dt, ctl);
  }
  /** biomas e águas novas: vale para qualquer animal */
  lugares(dt, ctl) {
    this._t -= dt; if (this._t < 0) { this._t = 0.5; { const b = biomaEm(ctl.e.x, ctl.e.z); this._tb = b === this._bq ? (this._tb ?? 0) + 0.5 : 0; this._bq = b; if (this._tb >= 1.5 && b !== this.bioma) { const novo = !this.est.biomas.includes(b); if (novo) { this.est.biomas.push(b); this.soma('biomas', this.est.biomas.length, true); this._sujo = true; } if (this.bioma || (novo && b !== 'Pantanal')) this.eventos.bioma?.(b, novo); this.bioma = b; } } for (let i = 0; i < TERRITORIOS.length; i++) { const T = TERRITORIOS[i]; if (!this.est.visitas.includes(i) && ctl.e.nadar > 0.5 && Math.hypot(ctl.e.x - T.x, ctl.e.z - T.z) < T.r) { this.est.visitas.push(i); this.eventos.lugar?.(T); this.soma('explorar', this.est.visitas.length, true); this._sujo = true; } } if (this._sujo) { this._sujo = false; this.salva(); } }
  }
  /** para onde a seta da missão aponta */
  rumo(jg, fauna) { const m = this.atual, e = jg.e; if (!m || !fauna.nav) return null; if (['onca', 'leao', 'parda', 'lobo'].includes(m.id)) return fauna.proximo((o) => o.vivo && o.especie === m.id, fauna.oncas); if (m.id === 'manada') return fauna.proximo((b) => b.vivo && !b.fora, fauna.manadas.L); if (m.id === 'dangion' || m.id === 'tubarao') return fauna.proximo((g) => g.vivo && g.especie === m.id, fauna.gigantes); if (m.id === 'pressao') return { x: 792, z: 118, d: Math.hypot(792 - e.x, 118 - e.z), nome: 'Fossa do Amarelo' }; if (m.id === 'abismo') return { x: 1134, z: 36, d: Math.hypot(1134 - e.x, 36 - e.z), nome: 'Abismo do Amarelo' }; if (m.id === 'cratera') return { x: VULCAO.x, z: VULCAO.z, d: Math.hypot(VULCAO.x - e.x, VULCAO.z - e.z), nome: VULCAO.nome }; if (m.id === 'biomas') { let q = null; for (const [n, [x, z]] of Object.entries(BIOMAS)) if (!this.est.biomas.includes(n)) { const d = Math.hypot(x - e.x, z - e.z); if (!q || d < q.d) q = { x, z, d, nome: n }; } return q; } if (m.id === 'caca') return fauna.proximo((p) => true, fauna.peixes); if (m.id === 'crescer') return jg.fase === 0 ? null : fauna.proximo((p) => p.vivo, fauna.kalawis); if (m.id === 'bando') return jg.fase >= 4 ? fauna.proximo((c) => c.vivo && c.especie === jg.especie && !c.dominante && !c.alfa && c.grupo !== jg.grupo) : null; if (m.id === 'alimentar') return jg.fase < 3 ? null : fauna.proximo((c) => c.vivo && c.fase < 2 && c.especie === jg.especie); if (m.id === 'chamado') { const c = jg.fase >= 4 && fauna.epoca ? jg.j.familia?.candidato() : null; return c ? { x: c.e.x, z: c.e.z, d: c.distancia(jg), nome: 'Fêmea' } : null; } if (m.id === 'ladrao') { let b = null; for (const n of fauna.ninhos?.L ?? []) if (!n.meu && n.est === 'aberto' && n.ovos) { const d = Math.hypot(n.e.x - e.x, n.e.z - e.z); if (!b || d < b.d) b = { x: n.e.x, z: n.e.z, d, nome: 'Ninho' }; } return b; } if (m.id === 'ninhada') { const F = jg.j.familia, n = F?.ninho; if (n) return { x: n.e.x, z: n.e.z, d: Math.hypot(n.e.x - e.x, n.e.z - e.z), nome: 'Ninho' }; if (jg.fase < 4 || F?.par || !fauna.epoca) return null; const c = F?.candidato(); return c ? { x: c.e.x, z: c.e.z, d: c.distancia(jg) } : null; } if (m.id === 'duelo') return fauna.proximo((c) => c.dominante && c.vivo); if (m.id === 'explorar') { let b = null; TERRITORIOS.forEach((T, i) => { if (this.est.visitas.includes(i)) return; const d = Math.hypot(T.x - e.x, T.z - e.z); if (!b || d < b.d) b = { x: T.x, z: T.z, d, nome: T.nome }; }); return b; } if (m.id === 'folego' && jg.j.ctl.meio === 'terra') { const p = fauna.nav._perto ??= {}; if (!p.t || fauna.t - p.t > 2) { p.t = fauna.t; p.v = fauna.nav.fundo(fauna.r, { x: e.x, z: e.z, r: 24 }); } return p.v ? { ...p.v, d: Math.hypot(p.v.x - e.x, p.v.z - e.z) } : null; } return null; }
}
