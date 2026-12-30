// Crocodilo da fauna: usa o mesmo corpo, física e animação do jogador, mas quem dá as ordens é uma máquina de estados com
// território, grupo, fome, frio (banho de sol), fôlego, medo e coragem. Cada um está em uma fase da vida e cresce comendo.
// Como na natureza, briga é o último recurso: só o dono da água se importa com quem passa; ele observa, mede o estranho, avisa, faz uma
// investida de aviso e só ataca de verdade se tiver boa chance. Diante de alguém maior, sai do caminho. Na caça, aproxima-se em silêncio,
// dá um bote curto e desiste se errar. A mãe cuida da ninhada enquanto o pai caça e traz a comida.
// Alfa: líder de um grupo; chama, protege e decide a caçada. Dominante: solitário que domina um grande trecho do rio e intimida todos.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { colide } from '../mundo/colisao.js';
import { criaAnimadorCroc } from '../crocodilo/titan_anim.js';
import { Controlador } from '../crocodilo/controlador.js';
import { FASES, porteDe, vidaDe, danoDe, saciedade, cabe } from '../jogo/crescimento.js';
import { Boca, engoleInteira } from './boca.js';
import { CONTRA, chance, ousadia } from './juizo.js';
import { passo as sangra } from '../jogo/sangue.js';

export const ROTULO = { patrulha: 'patrulhando', boia: 'à espreita', sol: 'tomando sol', seguir: 'com o grupo', caca: 'caçando', comer: 'comendo', ameaca: 'ameaçando', luta: 'lutando', fuga: 'fugindo', vitoria: 'venceu a disputa', invasao: 'invadindo território', socorro: 'protegendo', morto: 'abatido', mesa: 'comendo', busca: 'buscando comida', leva: 'levando comida', corte: 'cortejando', ninho: 'cuidando do ninho', investe: 'avançando sobre o invasor', guarda: 'guardando o ninho', ladrao: 'rondando um ninho', atende: 'respondendo ao chamado', observa: 'observando', recua: 'se afastando', procura: 'procurando', descansa: 'recuperando o fôlego', esconde: 'escondido', cuida: 'cuidando da ninhada', dorme: 'dormindo', cena: '' };
/** jeito de viver de quem não está em um grupo */
export const JEITO = { territorial: 'territorial', calmo: 'solitário' };
const QUIETO = ['patrulha', 'boia', 'sol', 'seguir', 'cuida'], ATENTO = [...QUIETO, 'caca', 'comer', 'busca', 'ninho', 'guarda', 'vitoria', 'invasao', 'atende', 'descansa', 'procura'], HOSTIL = ['luta', 'ameaca', 'investe'];
const emp = { x: 0, z: 0 }; let serie = 0;
/** `b` é adulto de uma espécie que `a` não enfrenta (Mortheiro para quase todos; Orodormeu para todos) */
export const temido = (b, a) => (b.m.cfg.temido ?? 0) > (a.m.cfg.temido ?? 0) && b.fase > 2;
/** pontos do corpo que podem ser mordidos: [posição, raio, multiplicador de dano] */
export function pontosCroc(T, S, o) { o.length = 0; o.push([T.focinho, 0.15 * S, 1.1], [T.cabeca, 0.26 * S, 1.35], [T.peito, 0.34 * S, 1.1], [T.meio, 0.36 * S, 1], [T.quadril, 0.33 * S, 0.9], [T.caudaMeio, 0.24 * S, 0.6], [T.ponta, 0.12 * S, 0.45]); return o; }

export class CrocIA {
  constructor(f, modelo, { territorio, pts = 420, grupo = null, agress = 0.5, jeito = '', sexo = 'M', lar = null, x, z }) {
    this.tipo = 'croc'; this.id = 'c' + ++serie; this.f = f; this.m = modelo; this.anim = criaAnimadorCroc(modelo); this.ctl = new Controlador(modelo, this.anim, alturaEm); this.especie = modelo.id; this.nome = modelo.cfg.nome; this.territorio = territorio; this.agress = agress; this.jeito = jeito; this.sexo = sexo; this.lar = lar ?? { x: territorio?.x ?? x, z: territorio?.z ?? z, r: 30 }; this.boca = new Boca(this, f); this.boca.liga(); this.grupo = grupo; if (grupo) grupo.membros.push(this); this.var = 0.95 + f.r() * 0.07;
    this.pts = pts; this.medidas(true); this.ctl.eventos = { respingo: (a, b, q) => f.respinga(a, b, q * 0.8 * Math.min(1, this.S)) }; this.anim.eventos = { pisar: (l, x, z) => { if ((this.dCam ?? 99) < 26 && this.e.submerso < 0.4) f.j.detalhes?.pegada(x, z, this.e.rumo, 0.30 * this.corpo, 1); }, estalo: () => f.morde(this), rugido: () => f.rugido(this), garra: (l) => f.arranha(this, l) }; this.ent = { mx: 0, my: 0, correr: false, mergulhar: false, subir: false }; this.nasce(x, z);
  }
  /** tamanho, vida, dano e temperamento conforme a fase; `ja` aplica de uma vez, senão cresce aos poucos */
  medidas(ja, dt = 0) {
    const c = this.m.cfg, a = porteDe(c, this.pts, this.alfa), alvo = a.S * (a.fase >= 4 ? 1 : this.var), S = ja ? alvo : this.m.escala + clamp(alvo - this.m.escala, -0.06 * dt, 0.06 * dt); this.fase = a.fase; this.dominante = a.fase === 5; const rob = a.robusto; if (!ja && Math.abs(S - this.m.escala) < 1e-4 && Math.abs(this.m.robusto - 1 - rob) < 0.005) return;
    this.m.porte(S, ja ? rob : this.m.robusto - 1 + (rob - (this.m.robusto - 1)) * Math.min(1, dt * 2), a.infantil); this.S = S; this.anim.medidas(S); this.ctl.bonusA = 1.3 * (this.dominante && c.agil ? 1.1 : 1); this.ctl.bonusV = this.dominante && c.agil ? 1.06 : 1; /* dominante austríaco: pesado, mas mais ágil */ this.ctl.troca(this.m, this.anim); const h = this.hpMax; this.hpMax = vidaDe(c, S, this.dominante); if (h) this.hp = Math.min(this.hpMax, this.hp * this.hpMax / h); this.dano = danoDe(c, S, this.dominante); this.comprimento = c.comprimento * S; this.limiar = this.dominante ? 0.22 : this.alfa ? 0.26 : 0.34; this.massa = clamp(1.1 * this.comprimento ** 1.15, 0.5, 8);
  }
  get alfa() { return !!this.grupo && this.grupo.lider === this && this.grupo.membros.length > 1; }
  /** tamanho do corpo em relação a um crocodilo comum: os gigantes têm boca e tronco maiores */
  get corpo() { return this.S * this.m.tam; }
  get faseNome() { return FASES[this.fase].nome; }
  /** área que o animal considera sua: o dominante controla um trecho grande do rio */
  get raio() { return this.dominante ? this.territorio?.dom ?? 64 : this.grupo && this.territorio?.nome ? 48 : (this.territorio?.r ?? 34); }
  get e() { return this.ctl.e; }
  nasce(x, z) { this.vivo = true; this.naBoca = null; this.paraFilho = null; this.cuida = null; this.lacos = null; this.f.jogador?.lacos?.delete(this.id); this.tEntrega = this.f.t + 15 + this.f.r() * 40; this.corte = null; this.medidas(true); this.ctl.poe(x, z, this.f.r() * 6.28); this.anim.pausado(this.e); Object.assign(this.e, { morto: 0, ameaca: 0, abrirBoca: 0 }); this.hp = this.hpMax; this.vivo = true; this.fora = false; this.tMorto = 0; this.m.murcha = 0; this.carne = this.carneMax = Math.max(1, Math.round(this.comprimento * 1.55)); this.tRug = 20 + this.f.r() * 80; this.fome = 0.2 + this.f.r() * 0.6; this.frio = this.f.r() * 0.9; this.submisso = 0; this.tHit = 99; this.tMord = 0; this.tRec = 0; this.prep = 0; this.agressor = null; this.tregua = new Map(); this.ofensas = new Map(); this.medoG = 0; this.sangra = null; this.mob = false; this.chamada = null; this.viu = new Map(); this.folego = 1; this.cansado = false; this.tCego = 0; this.tSai = 0; this.blefou = null; this.tP = this.f.r() * 0.3; this.tLadrao = this.f.t + 30 + this.f.r() * 90; this.tGuarda = this.f.t + this.f.r() * 25; this.rota = null; this.muda('boia'); this.tE = -this.f.r() * 5; this.m.uFerida.value = 0; this.rumoA = this.e.rumo; }
  pontos(o) { return pontosCroc(this.anim.tresPontos, this.corpo, o); }
  /** barriga cheia: para de comer */
  cheio() { return this.fome < 0.05; }
  muda(s, alvo = null) {
    if (this.alvo?.jogador && CONTRA.has(this.estado) && s !== 'procura' && !(CONTRA.has(s) && alvo === this.alvo)) this.f.justica.encerra(this.estado === 'ameaca' ? 14 : this.estado === 'caca' ? 45 : 28); // o encontro acabou: sossego para o jogador
    if (this.estado === 'sol' && this.praia && s !== 'sol') { this.praia.dono = null; this.praia = null; } if (['patrulha', 'boia', 'seguir', 'fuga', 'sol', 'recua', 'descansa'].includes(s)) { this.rival = null; this.mob = false; } this.blefe = this.tocaia = this.avisouPresa = false; this.tCego = this.tSai = 0; this.estado = s; this.alvo = alvo; this.tE = 0; this.rota = null; this.passoE = 0; this.prep = 0; this.meta = null; }
  /** força relativa em relação a outro animal (>1 = leva vantagem) */
  rel(b) { return (this.hp * this.dano) / Math.max(1, b.hp * b.dano); }
  distancia(b) { return Math.hypot(b.e.x - this.e.x, b.e.z - this.e.z); }
  /** defende uma água: dominante, territorial ou líder de grupo */
  get dono() { return !!this.territorio && (this.dominante || (this.jeito === 'territorial' && this.fase > 2) || (this.alfa && this.fase > 2)); }
  /** distância em que qualquer animal se sente invadido */
  #pessoal(b) { return 1.7 * (this.corpo + (b.corpo ?? 1)) + 0.8; }
  /** bem maior ou bem mais forte: não se enfrenta */
  #demais(b) { return (b.comprimento > this.comprimento * 1.2 && chance(this, b) < 0.62) || chance(this, b) * ousadia(this) < 0.38; }
  /** enxerga o alvo? Parado, submerso, no meio das plantas ou no escuro ele some de vista */
  #ve(b, d = this.distancia(b)) { const f = this.f, esc = b.jogador ? b.escondido : b.e.submerso > 0.6 ? 0.45 : (b.furtiva ?? 0) * 0.7; return d < 3 + 2 * this.corpo || d < (f.escuro > 0.5 ? 26 : 34) * (1 - 0.3 * f.chuva) * (1 - 0.86 * esc); }
  come() { if (this.vivo || this.carne <= 0) return 0; this.tMorto = Math.min(this.tMorto, 100); this.carne--; const k = 1 - this.carne / this.carneMax; this.m.murcha = 0.05 * k; this.m.porte(this.S, -0.34 * k, this.m.infantil); this.m.uFerida.value = 0.5 + 0.35 * k; if (this.carne <= 0) this.fora = true; return 1; }
  bocaAte(b) { const T = this.anim.tresPontos; let m = 99; this.mira = b.e; for (const [p, r] of b.pontos(this._pt ??= [])) for (const k of [0.55, 1]) { const x = lerp(T.cabeca.x, T.focinho.x, k), y = lerp(T.cabeca.y, T.focinho.y, k), z = lerp(T.cabeca.z, T.focinho.z, k); const q = Math.hypot(p.x - x, p.y - y, p.z - z) - r; if (q < m) { m = q; this.mira = p; } } return m; }

  fere(d, de, lado) {
    if (!this.vivo) return; if (this.boca.carga) this.boca.larga(); else if (this.boca.prato) this.boca.para(); this.corte = null; if (de) this.ofensas.set(de.id, (this.ofensas.get(de.id) ?? 0) + 1); this.hp -= d; this.tHit = 0; this.agressor = de; this.anim.impacto(lado, clamp(d / (0.14 * this.hpMax), 0.4, 1)); this.golpe = { x: this.e.x - (de?.e.x ?? 0), z: this.e.z - (de?.e.z ?? 0), lado }; this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); this.anim.ocioso = 0;
    if (this.hp <= 0) { this.hp = 0; this.m.uFerida.value = 0.45; this.vivo = false; this.tMorto = 0; this.muda('morto'); this.f.derrota(this, de, true); return; }
    if (this.hp < this.hpMax * this.limiar) { if (this.estado !== 'fuga' && de) { this.f.derrota(this, de, false); this.foge(de); } return; }
    if (!de) return; if (this.estado !== 'luta' && this.estado !== 'fuga') { const p = chance(this, de) * ousadia(this), maior = de.comprimento > this.comprimento * 1.25; // ferido: encara se tiver chance, senão foge
      if ((!maior && p > (this.dominante ? 0.30 : this.dono ? 0.36 : this.jeito === 'calmo' ? 0.66 : 0.46)) || (this.grupo && this.fase > 1 && p > 0.12 && this.f.equipe(this, de) > 1) || (this.mob && p > 0.12)) this.muda('luta', de); else this.foge(de); } this.f.alerta(this, de);
  }
  foge(de, sub = 55) { this.agressor = de; if (this.boca.carga) this.boca.larga(); this.submisso = sub; this.muda('fuga', de); let m = null; for (let i = 0; i < 9; i++) { const p = this.f.nav.agua(this.f.r, { x: this.e.x, z: this.e.z, r: 46 }); if (!p) continue; const n = Math.hypot(p.x - de.e.x, p.z - de.e.z) - 0.55 * Math.hypot(p.x - this.e.x, p.z - this.e.z); if (!m || n > m.n) m = { ...p, n }; } this.meta = m; }

  /** sai do caminho sem pânico: nada devagar para o outro lado, de preferência para a água funda */
  recua(de, sub = 0) { if (this.boca.carga && !this.paraFilho) this.boca.larga(); this.tregua.set(de.id, this.f.t + 22); if (sub) this.submisso = Math.max(this.submisso, 8); this.muda('recua', de); let m = null; for (let i = 0; i < 7; i++) { const p = this.f.nav.agua(this.f.r, { x: this.e.x, z: this.e.z, r: 26 }); if (!p) continue; const n = Math.hypot(p.x - de.e.x, p.z - de.e.z) - 0.7 * Math.hypot(p.x - this.e.x, p.z - this.e.z); if (!m || n > m.n) m = { ...p, n }; } this.meta = m; }
  /** sem fôlego ou sem motivo, larga a perseguição e descansa */
  #desiste(a) { this.tregua.set(a.id, this.f.t + 32); this.descansoCaca = this.f.t + 35 + this.f.r() * 25; if (this.paraFilho) { this.paraFilho = null; this.tEntrega = this.f.t + 12; } this.muda(this.folego < 0.6 ? 'descansa' : 'boia'); }

  // ---------------------------------------------------------------- decisões
  /**
   * o que chama a atenção agora. Todos notam quem invade o espaço pessoal ou vem para cima; só o dono da água se importa com quem apenas
   * passa por ela. Filhotes e jovens são tolerados; ladrões de ninho e quem já ofendeu antes chamam mais atenção.
   */
  #percebe() {
    const f = this.f, T = this.territorio, dono = this.dono, alc = this.fase < 2 ? 0 : this.dominante ? 46 : dono ? 36 : 9 + 1.6 * this.corpo; if (!alc) return null; const vis = (f.escuro > 0.5 ? 0.8 : 1) * (1 - 0.35 * f.chuva), amado = this.cuida; let m = null;
    for (const b of f.crocs) {
      if (b === this || !b.vivo) continue; if (amado && b.alvo === amado && !f.amigos(this, b) && ['caca', 'luta', 'ameaca', 'investe'].includes(b.estado) && this.distancia(b) < 70) return { b, d: this.distancia(b) }; const dx = b.e.x - this.e.x, dz = b.e.z - this.e.z; if (dx > alc || dx < -alc || dz > alc || dz < -alc || b.imune || f.amigos(this, b)) continue;
      const d = Math.hypot(dx, dz), ladrao = b.estado === 'ladrao' || (b.rouba ?? 0) > f.t, contra = HOSTIL.includes(b.estado) && b.alvo === this, junto = d < this.#pessoal(b); if (!ladrao && !contra && b.comprimento < this.comprimento * 0.45) continue; if (b.submisso > 0 && !contra && !junto) continue; if ((this.tregua.get(b.id) ?? 0) > f.t && !contra && !ladrao) continue; if (b === this.alvo && ['caca', 'procura'].includes(this.estado)) continue;
      if (!junto && d > alc * vis * (b.jogador ? 1 - 0.55 * b.escondido : b.e.submerso > 0.6 ? 0.7 : 1)) continue;
      if (!contra && !junto && !ladrao) { if (dono) { if (b.fase < 3 || Math.hypot(b.e.x - T.x, b.e.z - T.z) > this.raio || f.donoEm(b.e.x, b.e.z, b.jogador) !== this) continue; } else if (b.comprimento < this.comprimento * 1.2 || d > 6 + 2 * b.corpo || Math.abs(b.e.vel) < 0.5) continue; }
      const n = d * (this.ofensas.has(b.id) ? 0.6 : 1) * (contra ? 0.4 : 1) * (ladrao ? 0.4 : 1); if (!m || n < m.n) m = { b, n, d };
    }
    for (const b of f.oncas) { if (!b.vivo || b.fora || (b.submisso > 0 && b.alvo !== this) || (this.tregua.get(b.id) ?? 0) > f.t) continue; const d = this.distancia(b); if (d > Math.min(alc, 24) * (1 - 0.68 * b.furtiva) || (b.comprimento < this.comprimento * 0.4 && d > 4 + this.corpo) || (dono && d > 8 && Math.hypot(b.e.x - T.x, b.e.z - T.z) > this.raio)) continue; if (!m || d < m.n) m = { b, n: d, d }; }
    return m;
  }
  /** primeira reação: defender a cria, sair do caminho de alguém maior, responder a um ataque ou parar para observar */
  #reage({ b, d }) {
    const f = this.f, J = f.justica, p = chance(this, b) * ousadia(this), junto = d < this.#pessoal(b), contra = HOSTIL.includes(b.estado) && b.alvo === this, livre = () => { if (this.boca.carga) this.boca.larga(); else if (this.boca.prato) this.boca.para(); this.paraFilho = null; };
    if (temido(b, this) && (b.dominante || b.comprimento > this.comprimento * 1.1)) { if (d < 13 + b.corpo * 2) { if (contra || d < 7) this.foge(b, 16); else this.recua(b); return true; } return false; } // ninguém encara um Mortheiro adulto, e nem um Mortheiro encara o Orodormeu
    if (this.estado === 'atende' && !(junto && contra)) return false; // a caminho de um par, só se defende
    { const N = this.grupo?.ninho; if (N && this.fase > 2 && p > 0.24 && J.pode(this, b, true) && ((b.estado === 'ladrao' && b.alvo === N) || (b.rouba ?? 0) > f.t || (['guarda', 'cuida'].includes(this.estado) && b.fase > 0 && Math.hypot(b.e.x - N.e.x, b.e.z - N.e.z) < 5 + b.corpo))) { livre(); this.muda(d > 9 ? 'investe' : 'luta', b); this.mob = true; return true; } } // defesa do ninho
    if (this.cuida && b.alvo === this.cuida && p > 0.15) { livre(); this.muda(d > 12 ? 'investe' : 'luta', b); this.mob = true; return true; } // defende o filhote que adotou
    if (this.grupo && this.fase > 1 && HOSTIL.includes(b.estado) && b.alvo && b.alvo !== this && b.alvo.grupo === this.grupo && this.hp > this.hpMax * 0.45 && f.equipe(this, b) > 0.8 && J.pode(this, b, true)) { livre(); this.muda(d > 12 ? 'investe' : 'luta', b); this.mob = true; return true; } // juntos dá para enfrentar quem atacou um companheiro
    if (!b.jogador && !b.grupo?.jogador && this.alfa && this.dono && !this.grupo?.jogador && (this.tExp ?? 0) < f.t && b.submisso <= 0 && b.comprimento > this.comprimento * 1.1 && d < 30 && f.equipe(this, b) > 1.2 && J.pode(this, b, true)) { this.tExp = f.t + 80; livre(); if (f.convoca(this, b)) { f.som('sibila', this); this.muda(d > 9 ? 'investe' : 'luta', b); this.mob = true; return true; } } // o alfa chama o grupo para expulsar, juntos, um bicho maior que cada um deles
    if (this.#demais(b)) { if (contra && d < 15) { livre(); this.foge(b, 14); return true; } if (junto || (d < 7 + 2.2 * (b.corpo ?? 1) && Math.abs(b.e.vel) > 0.5)) { livre(); this.recua(b); return true; } return false; } // maior ou mais forte: dá passagem
    { const o = this.ordem, L = this.grupo?.lider; if ((o === 'proteger' || o === 'patrulhar') && this.hp > this.hpMax * 0.45 && b.submisso <= 0 && !(b.comprimento < this.comprimento * 0.5)) { const C = o === 'proteger' ? L.e : this.grupo.posto ?? L.e, R = o === 'proteger' ? 15 : 30; if (Math.hypot(b.e.x - C.x, b.e.z - C.z) < R + (b.corpo ?? 1) && (p > 0.42 || f.equipe(this, b) > 0.9) && J.pode(this, b, true)) { livre(); this.muda((contra || (HOSTIL.includes(b.estado) && b.alvo === L)) && d < 12 ? 'luta' : 'ameaca', b); this.mob = true; return true; } } } // de guarda: afasta quem entra na área
    if (this.grupo?.jogador && !junto && !contra && !(HOSTIL.includes(b.estado) && b.alvo?.grupo === this.grupo)) return false; // a família do jogador não procura briga
    if (contra) { if (!J.pode(this, b, true)) return false; livre(); this.muda(d < 7 + 2 * this.corpo && p > 0.5 ? 'luta' : 'ameaca', b); return true; }
    if (!this.dono) { if (!junto) return false; livre(); if (p > 0.62 && this.jeito !== 'calmo' && J.pode(this, b)) this.muda('ameaca', b); else this.recua(b); return true; } // sem território, só guarda o próprio espaço
    if (!J.pode(this, b)) return false; if (f.t - (this.viu.get(b.id) ?? -99) > 30 && !junto) { this.viu.set(b.id, f.t); livre(); this.muda('observa', b); return true; } livre(); this.muda(junto && p > 0.55 && (this.ofensas.get(b.id) ?? 0) > 1 ? 'luta' : 'ameaca', b); return true;
  }
  /** depois de observar: vale a pena se indispor com este estranho? */
  #julga(a, d) {
    const f = this.f; if (this.#demais(a) || chance(this, a) * ousadia(this) < 0.44) { if (d < 11 + 2.4 * (a.corpo ?? 1)) this.recua(a); else { this.tregua.set(a.id, f.t + 20); this.muda('patrulha'); } return; }
    if (!f.justica.pode(this, a)) { this.tregua.set(a.id, f.t + 14); this.muda('patrulha'); return; } if (d > 25) { this.tE = 1.2; return; } this.muda('ameaca', a); // longe ainda: continua de olho
  }
  /** cercado por vários ao mesmo tempo, até um gigante recua; o Mortheiro não */
  #cercado(dt) {
    if (this.m.cfg.temido || this.fase < 3) return false; const f = this.f; let n = 0, S = 0, p = null; for (const c of f.crocs) { if (c === this || !c.vivo || c.alvo !== this || !HOSTIL.includes(c.estado)) continue; const d = this.distancia(c); if (d > 9 + this.corpo * 3) continue; n++; S += Math.sqrt(c.hp * c.dano); if (!p || d < p.d) p = { c, d }; }
    const k = S * S / Math.max(1, this.hp * this.dano) * (1 + (1 - this.hp / this.hpMax)); if (n >= 3 && k > 0.45) this.medoG += dt * Math.min(0.20, 0.05 + 0.05 * k); else if (n === 2 && k > 1.6) this.medoG += dt * 0.09; else this.medoG = Math.max(0, this.medoG - dt * 0.12); if (this.medoG < 1) return false; this.medoG = 0; f.derrota(this, p.c, false); this.foge(p.c, 40); f.eventos.espantado?.(this, n, p.c); return true;
  }
  /** espertos e famintos, os menores rondam ninhos alheios; só entram se nenhum bicho grande estiver por perto */
  #ninhoAlheio() {
    const f = this.f; if (this.tLadrao > f.t || this.fase < 1 || this.fome < 0.45 || this.dominante || this.comprimento > 5.2 || this.grupo?.jogador) return null; this.tLadrao = f.t + 9; let m = null; for (const n of f.ninhos.L) { if (n.est !== 'aberto' || n.ovos < 1 || n.calma > f.t || n.especie === this.especie || (this.grupo && n.grupo === this.grupo)) continue; const d = Math.hypot(n.e.x - this.e.x, n.e.z - this.e.z); if (d > (n.sub ? 16 : 75) || (n.sub && f.r() < 0.7) || (m && d > m.d) || f.vigia(n, this, 21)) continue; m = { n, d }; } return m?.n ?? null;
  }
  /** crocodilos grandes e famintos caçam filhotes que não são do seu grupo nem da sua espécie */
  #filhote() {
    const f = this.f; if (this.fase < 3 || this.jeito === 'calmo' || this.fome < 0.62 || this.descansoCaca > f.t || f.r() > 0.24) return null; let m = null; for (const b of f.crocs) { if (b === this || !b.vivo || b.imune || b.submisso > 6 || b.comprimento > this.comprimento * 0.45 || b.especie === this.especie || f.amigos(this, b)) continue; const d = this.distancia(b), al = (b.sangra?.n > 0.1 ? 32 : 19) * (b.jogador ? 1 - 0.68 * b.escondido : 1); /* o cheiro de sangue chega mais longe */ if (d < al && (!m || d < m.d) && f.justica.pode(this, b)) m = { b, d }; } return m?.b ?? null;
  }
  /** ordem do alfa que vale para este animal (os filhotes só acompanham) */
  get ordem() { const g = this.grupo; return g?.ordem && g.lider?.vivo && g.lider !== this && this.fase > 1 ? g.ordem : 'seguir'; }
  /** quem depende da comida que este animal traz: filhote do grupo, filhote adotado ou ninho */
  #dependente() {
    const f = this.f; { const L = this.ordem === 'cacar' ? this.grupo.lider : null; if (L?.vivo && !L.imune && this.distancia(L) < 95 && !(L.jogador ? L.v.fome > 0.94 || L.boca.ocupada : L.fome < 0.4 || L.boca.ocupada)) return L; } if (this.fase < 3 || this.jeito === 'territorial' || this.dominante) return null; if (this.cuida) { const j = this.cuida; if (j.vivo && !j.imune && j.fase < 3 && this.cuidaAte > f.t && this.distancia(j) < 175) { if (!(j.jogador && j.v.fome > 0.94)) return j; } else this.cuida = null; }
    const g = this.grupo; if (!g) return null; let m = null; for (const b of g.membros) if (b !== this && b.vivo && b.fase < 2 && b.fome > 0.42 && !b.boca.ocupada && b.estado !== 'comer') { const d = this.distancia(b); if (d < 80 && (!m || d < m.d)) m = { b, d }; } if (m) return m.b; const n = g.ninho; return n && n.p < 1 && Math.hypot(n.e.x - this.e.x, n.e.z - this.e.z) < 110 ? n : null;
  }
  /** sub-adultos, adultos e alfas saem para buscar comida para os filhotes e para o ninho */
  #provedor() {
    const f = this.f, cacar = this.ordem === 'cacar'; if (cacar) this.tEntrega = Math.min(this.tEntrega ?? 0, f.t + 9); if (this.fase < (cacar ? 2 : 3) || this.tEntrega > f.t || this.boca.ocupada) return false; if (this.grupo && f.mae(this.grupo) === this && f.pai(this.grupo)) return false; /* a mãe fica com a ninhada; quem caça é o pai */ const d = this.#dependente(); if (!d) { this.tEntrega = f.t + 6; return false; }
    let m = null; for (const p of f.presas) { if (p.fora || p === d || (p.vivo ? p.tipo === 'croc' || p.comprimento > this.comprimento * 0.62 : !this.boca.leva(p) || p.tSolto > f.t - 40)) continue; const q = this.distancia(p) * (p.vivo ? 1.3 : 1); if (q < 60 && (!m || q < m.q)) m = { p, q }; }
    if (f.r() < 0.6 && !d.ninho && d.comprimento < 1.5) for (const p of f.miudos.bichos) { if (p.fora || !p.vivo || p.tp === 'garca') continue; const q = this.distancia(p) * 0.7; if (q < 26 && (!m || q < m.q)) m = { p, q }; } // sapos e caranguejos também servem
    if (!m) { this.tEntrega = f.t + 5; const J = f.jogador; if (!d.jogador || (this.semCaca = (this.semCaca ?? 0) + 1) < 3 || this.m.raiz.visible || this.distancia(J) < 20) return false; /* caçou em outra água, fora da vista do filhote */ const k = f.kalawis.find((p) => p.vivo && !p.fora && !p.naBoca && !p.m.raiz.visible && Math.hypot(p.e.x - J.e.x, p.e.z - J.e.z) > 45 && p.comprimento < this.comprimento * 0.5); if (!k) return false; this.semCaca = 0; const b = this.anim.pBoca; Object.assign(k.e, { x: b.x, y: b.y, z: b.z }); k.vivo = false; k.hp = 0; this.paraFilho = d; if (!this.boca.pega(k)) { this.paraFilho = null; return false; } this.muda('leva', d); return true; } this.semCaca = 0; this.paraFilho = d; this.muda(m.p.vivo && !m.p.miudo ? 'caca' : 'busca', m.p); this.tocaia = this.estado === 'caca' && this.distancia(m.p) > 6; return true;
  }
  #decide() {
    if (this.sangra?.n > 0.3 && !this.boca.ocupada && this.tHit > 4) return this.muda('descansa'); /* ferido, fica quieto até estancar */ if (this.corte) return; if (this.boca.ocupada) return; const f = this.f, e = this.e, L = this.grupo?.lider, noite = f.escuro > 0.5, h = f.hora ?? 12, banho = ((h > 7.6 && h < 11.4) || (h > 13.8 && h < 16.8)) && f.sol > 0.5, G = this.grupo, J = !!G?.jogador, N = G?.ninho, mae = !!G && f.mae(G) === this;
    const ch = this.chamada; if (ch) { if (ch.ate > f.t && ch.p.vivo && f.epoca && !this.grupo?.jogador && !ch.p.emCorte) return this.muda('atende', ch.p); this.chamada = null; }
    if (N?.vivo && N.est === 'aberto' && this.fase >= 4 && this.sexo === 'F' && !this.dominante && this.tGuarda < f.t && Math.hypot(N.e.x - e.x, N.e.z - e.z) < 90) { this.tGuarda = f.t + 58 + f.r() * 22; return this.muda('guarda', N); } // a fêmea passa boa parte do tempo ao lado do ninho
    if (mae && this.fome < 0.9) { let m = null; for (const b of G.membros) { if (b === this || !b.vivo || b.fase > (J ? 0 : 1) || b.naBoca) continue; const d = this.distancia(b); if (d > 4.5 + 2 * this.corpo && d < 130 && (!m || d > m.d)) m = { b, d }; } if (m) return this.muda('cuida', m.b); } // a mãe não deixa a ninhada para trás
    if (this.fome > 0.3) { let m = null; for (const p of f.presas) { if (p.vivo || p.fora || (!(p.carne > 0) && !p.miudo) || (p.largadoPor === this && p.tSolto > f.t - 90)) continue; const d = this.distancia(p); if (d < 26 && (!m || d < m.d)) m = { p, d }; } if (m && (m.p.tipo !== 'croc' || this.fase > 0 || m.p.largadoPor)) return this.muda('comer', m.p); }
    if (this.#provedor()) return; const ni = this.#ninhoAlheio(); if (ni) return this.muda('ladrao', ni); const fl = this.#filhote(); if (fl) { this.muda('caca', fl); this.tocaia = true; return; }
    if (this.fome > (noite ? 0.42 : 0.55) && e.nadar > 0.5 && !(this.descansoCaca > f.t)) { let m = null; for (const p of f.presas) { if (!p.vivo || p.fora || p.tipo === 'croc' || p.comprimento > this.comprimento * 1.15) continue; const d = this.distancia(p) * (cabe(this, p) ? 1.3 : 1); if (d < 21 && (!m || d < m.d) && f.nav.reta(e.x, e.z, p.e.x, p.e.z, -0.8)) m = { p, d }; } if (m) { this.muda('caca', m.p); this.tocaia = m.d > 6; return; } }
    if (this.estado === 'sol') return;
    const guia = G ? f.guia(this) : null; if (mae && J && (N?.vivo || G.membros.some((b) => b.vivo && b.fase < 1))) { const c = N?.vivo ? N : G.membros.find((b) => b.vivo && b.fase < 1); this.lar = { x: c.e.x, z: c.e.z, r: 13 }; } /* com ninho ou filhote, o par do jogador fica em casa */
    else if (guia && guia !== this && guia.vivo) { const L = guia; // filhotes acompanham a mãe e o grupo do jogador anda junto; os demais se espalham para caçar e voltam quando o alfa chama ou briga
      const dL = this.distancia(L); if (J || this.fase < 2 || this.ordem !== 'seguir' || this.chamado > f.t || dL > 85 || (HOSTIL.includes(L.estado) && dL < 60)) { if (L.estado === 'sol' && L.passoE >= 1 && this.frio > 0.15 && !noite) return this.#tomaSol(L.e.x, L.e.z, 16); if (this.estado !== 'seguir') return this.muda('seguir', L); return; } }
    if (this.alfa && !J && G && !(this.tOrd > f.t)) { this.tOrd = f.t + 70 + f.r() * 60; const cr = (h > 5 && h < 8) || (h > 17 && h < 20), o = N?.vivo || this.hp < this.hpMax * 0.55 ? 'proteger' : cr && f.r() < 0.6 ? 'patrulhar' : 'seguir'; if (o !== (G.ordem ?? 'seguir')) { f.ordena(G, o); if (o === 'patrulhar' && this.territorio) G.posto = { x: this.territorio.x, z: this.territorio.z }; } } // o alfa da fauna também comanda: ronda no crepúsculo, guarda quando há ninho
    if (this.frio > (banho ? 0.36 : 0.92) && !noite && f.sol > 0.35) return this.#tomaSol(this.lar.x, this.lar.z, 48);
    if (this.estado === 'seguir') this.muda('patrulha');
  }
  #tomaSol(x, z, r) { const p = this.f.nav.praia(x, z, r, this.f.r, this); if (!p) { this.frio = 0.35; return; } this.muda('sol'); this.praia = p; p.dono = this; this.tSol = 45 + this.f.r() * 60; }
  vai(x, z, v, corre) { return this.#vaiPara(x, z, v, corre); }
  #vaiPara(x, z, v, corre = false) { // segue uma rota pela água, encurtando quando dá para ir direto
    const e = this.e, f = this.f, d = Math.hypot(x - e.x, z - e.z); if (!this.rota || Math.hypot(this.rx - x, this.rz - z) > 6 || (this.tRota -= f.dt) < 0) { this.rx = x; this.rz = z; this.tRota = (this.longe ? 15 : 7) + f.r() * 4; if (f.nav.reta(e.x, e.z, x, z, -0.35)) this.rota = [{ x, z }]; else if (f.podeRota()) this.rota = f.nav.rota(e.x, e.z, x, z) ?? [{ x, z }]; else this.rota ??= [{ x, z }]; }
    while (this.rota.length > 1 && Math.hypot(this.rota[0].x - e.x, this.rota[0].z - e.z) < 3.2) this.rota.shift(); const p = this.rota[0] ?? { x, z }; this.rumoA = Math.atan2(p.x - e.x, p.z - e.z); const er = Math.abs(anguloCurto(this.rumoA - e.rumo)); this.ent.my = v * (er > 1.4 ? 0.45 : 1); this.ent.correr = corre; return d;
  }
  #desvia() { if (this.longe) return; // obstáculos fixos logo à frente
    const e = this.e, y0 = e.y - 0.1, y1 = e.y + 0.25, K = this.corpo; for (const da of [0, 0.5, -0.5, 1, -1]) { let ok = true; for (const d of [1.9, 3.1]) if (colide(e.x + Math.sin(this.rumoA + da) * d * K, e.z + Math.cos(this.rumoA + da) * d * K, 0.36 * K, y0, y1, emp)) { ok = false; break; } if (ok) { this.rumoA += da; return; } }
  }
  #nivel(y) { const e = this.e, n = this.ent; if (e.nadar < 0.5) return; if (y < e.y - 0.35) n.mergulhar = true; else if (y > e.y + 0.35 && e.submerso > 0.1) n.subir = true; }

  atualiza(dt) {
    const f = this.f, e = this.e, n = this.ent, r = f.r; this.tE += dt; this.tHit += dt; this.tMord = Math.max(0, this.tMord - dt); this.submisso = Math.max(0, this.submisso - dt); n.mx = 0; n.my = 0; n.correr = n.mergulhar = n.subir = false; let am = 0, boca = 0;
    if (!this.vivo) return this._morto(dt);
    if (this.fase < 4 && this.fome < 0.75 && !this.sangra) { const a = this.fase; this.pts += dt * 0.030; if (porteDe(this.m.cfg, this.pts).fase > a) f.cresceu(this, a + 1); } this.medidas(false, dt); this.fome = Math.min(1, this.fome + dt / (f.escuro > 0.5 ? 130 : 190)); if (f.escuro > 0.5 && this.estado === 'sol') this.muda('patrulha');
    if ((this.tRug -= dt) < 0 && this.fase > 0) { this.tRug = (this.dominante ? 55 : this.alfa ? 70 : 130) * (0.7 + f.r()); if (QUIETO.includes(this.estado) && !this.boca.ocupada && (this.dominante || this.alfa || f.r() < (f.epoca && this.fase > 3 ? 0.8 : 0.4))) this.ruge(); if (f.epoca && this.fase > 3) this.tRug *= 0.55; } if (this.anim.tRugido >= 0 && e.submerso > 0.2) n.subir = true;
    this.frio = this.estado === 'sol' && this.passoE === 2 ? Math.max(0, this.frio - dt / 60) : Math.min(1, this.frio + dt / (e.nadar > 0.5 ? 130 : 400)); if (this.tHit > 9 && !(this.sangra?.n > 0.06) && this.hp < this.hpMax) { this.hp = Math.min(this.hpMax, this.hp + this.hpMax * dt * (this.estado === 'sol' ? 0.03 : 0.009)); this.m.uFerida.value = clamp(1.1 * (1 - this.hp / this.hpMax), 0, 1); }
    this.tD = (this.tD ?? r()) - dt; if (this.tD < 0) { this.tD = 0.45 + r() * 0.2; if (QUIETO.includes(this.estado) && !this._mal) this.#decide(); }
    if ((this.tP -= dt) < 0) { const tk = this.longe ? 0.55 : 0.18; this.tP = tk * (0.85 + 0.3 * r()); if (HOSTIL.includes(this.estado) || this.estado === 'mesa') this.#cercado(tk); if (this.comprimento < 3 && e.nadar < 0.5 && !['fuga', 'morto'].includes(this.estado)) { const o = f.oncaPerto(this); if (o) this.foge(o, 9); } /* pequeno em terra firme: corre para a água */ if (this.submisso < 1 && !this.corte && (ATENTO.includes(this.estado) || (this.estado === 'mesa' && this.tHit > 0.5))) { const v = this.#percebe(); if (v) this.#reage(v); } }
    if (this.sangra && !sangra(this, dt, f)) return;
    if (this.cuida && (!this.grupo || this.def?.pais) && (this.tCui = (this.tCui ?? 0) - dt) < 0) { this.tCui = 4; const j = this.cuida; if (j.vivo && j.fase < 3 && !j.imune) this.lar = { x: j.e.x, z: j.e.z, r: 15 }; else if (j.fase > 2) this.cuida = null; } // quem adota mora perto do filhote
    if (this.fome >= 1 && this.hp > this.hpMax * 0.45) this.hp -= this.hpMax * dt / 900; if (this.longe && this.fome > 0.5 && this.fase > 0 && e.nadar > 0.5 && r() < dt * 0.014) this.nutre(0.10 * this.comprimento ** 1.85 * 0.62); // longe do jogador, a pesca do dia a dia é resumida
    if (this.jeito === 'calmo' && !this.grupo && (this.tMuda = (this.tMuda ?? 90 + r() * 200) - dt) < 0) { this.tMuda = 170 + r() * 260; f.novoLar(this); } // solitários se mudam de tempos em tempos
    if (this.boca.carga && !['leva', 'mesa', 'ladrao'].includes(this.estado)) this.muda(this.paraFilho ? 'leva' : 'mesa', this.paraFilho);
    const a = this.alvo, T = this.territorio; this.rumoA = e.rumo;
    const mal = f.maluquices?.dono(this) ? f.maluquices.passoCroc(this, dt) : null; if (mal) { am = mal.am; boca = mal.boca; } else switch (this.estado) {
      case 'boia': if (this.tE > (f.hora > 11 && f.hora < 14 ? 16 : f.escuro > 0.5 ? 12 : 7)) this.muda('patrulha'); break;
      case 'patrulha': case 'invasao': {
        if (!this.meta) { this.meta = this.estado === 'invasao' ? { x: this.rival.e.x, z: this.rival.e.z } : f.nav.agua(r, { x: this.lar.x, z: this.lar.z, r: this.dominante ? this.raio - 6 : this.lar.r }); this.fundoP = r() < 0.4; if (!this.meta) { this.muda('boia'); break; } }
        const d = this.#vaiPara(this.meta.x, this.meta.z, this.estado === 'invasao' ? 1 : 0.72); if (this.fundoP && e.nadar > 0.5 && this.tE < 26 && this.ctl.oxigenio > 0.45) this.#nivel(-1.5); else if (e.submerso > 0.3) n.subir = true; if (this.estado === 'invasao') { const v = this.rival; n.correr = d > 45; if (!v?.vivo || this.tE > 120) this.muda('patrulha'); else if (this.distancia(v) < 15) { this.meta = null; this.muda('investe', v); } else if (d < 5 || Math.hypot(v.e.x - this.meta.x, v.e.z - this.meta.z) > 12) this.meta = { x: v.e.x, z: v.e.z }; break; } if (d < 3 || this.tE > 50) this.muda('boia'); break;
      }
      case 'seguir': {
        const L = a; if (!L?.vivo || !this.grupo || f.guia(this) !== L) { this.muda('patrulha'); break; } const k = Math.max(1, this.grupo.membros.filter((m) => m !== L).indexOf(this) + 1), l = k % 2 ? 1 : -1, fila = Math.ceil(k / 2), tr = 1.2 + 2.9 * fila, la = l * (1.7 + 0.7 * fila), s = Math.sin(L.e.rumo), c = Math.cos(L.e.rumo), x = L.e.x - s * tr + c * la, z = L.e.z - c * tr - s * la, // formação em cunha atrás do líder
          d = Math.hypot(x - e.x, z - e.z);
        if (HOSTIL.includes(L.estado) && L.alvo?.vivo && this.fase > 1 && (L.jogador || (this.agress > 0.3 && L.tHit < 7)) && this.hp > this.hpMax * 0.45 && !temido(L.alvo, this) && f.equipe(this, L.alvo) > 0.7 && f.justica.pode(this, L.alvo, true)) { this.muda(this.distancia(L.alvo) > 14 ? 'investe' : 'luta', L.alvo); this.mob = true; break; } if (L.estado === 'caca' && L.alvo?.vivo && this.fome > 0.3 && this.distancia(L) < 18) { this.muda('caca', L.alvo); break; }
        if (this.ordem === 'patrulhar') { const P = this.grupo.posto ?? L.e; if (!this.meta || Math.hypot(this.meta.x - e.x, this.meta.z - e.z) < 3.5 || (this.tPat = (this.tPat ?? 0) - dt) < 0) { this.meta = f.nav.agua(r, { x: P.x, z: P.z, r: 28 }) ?? { x: P.x, z: P.z }; this.tPat = 26; } this.#vaiPara(this.meta.x, this.meta.z, 0.75); if (e.submerso > 0.3 && this.ctl.oxigenio < 0.5) n.subir = true; break; } // ronda em volta do ponto marcado pelo alfa
        if (this.ordem === 'proteger' || this.ordem === 'cacar') { const N = this.grupo.membros.length || 1, an = k / N * 6.283 + (this.ordem === 'cacar' ? 0.4 : 0.12 * Math.sin(f.t * 0.3)), R = this.ordem === 'cacar' ? 13 : 2.2 + 1.5 * this.corpo + 1.3 * (L.corpo ?? 1), qx = L.e.x + Math.sin(an) * R, qz = L.e.z + Math.cos(an) * R, dq = Math.hypot(qx - e.x, qz - e.z); if (dq > (this.ordem === 'cacar' ? 5 : 1.8)) { this.#vaiPara(qx, qz, clamp(dq / 5, 0.3, 1), dq > 14); this.#nivel(L.e.y); } else if (e.submerso > 0.3 && L.e.submerso < 0.3) n.subir = true; break; } // anel em volta do alfa; na caça, aberto
        if (d > 2.4) { this.#vaiPara(x, z, clamp(d / 5, 0.3, 1), d > 13 || this.chamado > f.t); this.#nivel(L.e.y); } else if (e.submerso > 0.3 && L.e.submerso < 0.3) n.subir = true; break;
      }
      case 'sol': this.#sol(dt); boca = this.passoE === 2 && this.tE > 6 ? 0.28 * suave(-0.2, 0.5, Math.sin(f.t * 0.11 + this.S * 40)) : 0; if (this.passoE === 2) { const j = f.jogador; if (j.vivo && !j.imune && !this.dominante && j.comprimento > this.comprimento * 0.6 && this.distancia(j) < 4.2 && !f.amigos(j, this)) { am = 0.55; boca = 0; if ((this.inc = (this.inc ?? 0) + dt) > 3.5) { this.inc = 0; this.frio = 0.2; this.muda('patrulha'); } } else this.inc = 0; } break;
      case 'observa': { // para, vira de frente e mede o estranho; nada de correr para cima
        if (!a?.vivo || a.imune) { this.muda('boia'); break; } const d = this.distancia(a); this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); if (e.submerso > 0.3) n.subir = true; if (a.submisso > 0 || d > 54 || (T && Math.hypot(a.e.x - T.x, a.e.z - T.z) > this.raio + 5)) { this.tregua.set(a.id, f.t + 12); this.muda('patrulha'); break; } if (this.tE > (d < 8 + 2 * this.corpo ? 1.7 : 3.4) * (1.25 - 0.45 * this.agress)) this.#julga(a, d); break;
      }
      case 'ameaca': { // encara de longe, de boca aberta: um aviso, com tempo para o outro ir embora
        if (!a?.vivo) { this.muda('patrulha'); break; } const d = this.distancia(a), K = this.corpo, seg = this.blefou === a.id; this.rumoA = Math.atan2(a.e.x - e.x, a.e.z - e.z); am = 1; if (d > 8 + 1.5 * K) n.my = 0.42; this.#nivel(Math.max(a.e.y, -1.2)); if (!this._sib || f.t - this._sib > 2.6) { this._sib = f.t; f.som('sibila', this); } if (this.passoE === 0) { this.passoE = 1; this.dA = d; if (!seg) { if (this.fase > 1 && this.ruge()) f.som('prepara', this); f.ameaca(this, a); } a.ameacado?.(this); }
        if (d > 32 || a.submisso > 0 || (d > this.dA + 8 && d > 13) || (T && this.dono && !this.rival && Math.hypot(a.e.x - T.x, a.e.z - T.z) > this.raio + 7 && d > 8)) { this.tregua.set(a.id, f.t + 45); this.blefou = null; this.muda(d > 32 ? 'patrulha' : 'vitoria'); break; }
        const p = chance(this, a) * ousadia(this); if (this.#demais(a)) { this.blefou = null; this.recua(a); break; } const revida = a.alvo === this && HOSTIL.includes(a.estado) && d < 7 + 2 * K; if ((d < this.#pessoal(a) && this.tE > (a.jogador ? 2.4 : 0.9)) || (revida && this.tE > 0.6)) { if (p > 0.48) this.muda('luta', a); else this.recua(a); break; }
        const prazo = seg ? 2.4 : a.jogador ? 6 : 3; if (this.tE > prazo) { if (p < 0.55 && r() < 0.6 - 0.35 * this.agress) { this.blefou = null; this.recua(a); } /* forças parecidas: quem tem menos coragem cede */ else if (!seg) { this.muda('investe', a); this.blefe = true; this.blefou = a.id; } else { this.blefou = null; this.muda(d > 9 ? 'investe' : 'luta', a); } } break;
      }
      case 'investe': { // avança sobre o invasor; na investida de aviso, freia antes de chegar
        if (!a?.vivo) { this.muda('patrulha'); break; } const d = this.distancia(a), bl = this.blefe; if (this.passoE === 0) { this.passoE = 1; if (!bl) f.ameaca(this, a); a.ameacado?.(this); } if ((a.submisso > 0 && d > 7) || this.tE > (bl ? 6 : 14) || d > 56 || (this.cansado && d > 6) || (T && this.dono && !this.rival && !this.mob && Math.hypot(a.e.x - T.x, a.e.z - T.z) > this.raio + 12)) { this.tregua.set(a.id, f.t + 40); this.blefou = null; this.muda(d < 20 ? 'vitoria' : 'patrulha'); break; }
        if (!this.mob && this.#demais(a)) { this.recua(a); break; } const [px, pz] = this.#antecipa(a, d); this.#vaiPara(px, pz, 1, true); if (d > 15 && !bl && this.ctl.oxigenio > 0.4) this.#nivel(-1.3); else this.#nivel(a.e.y); am = d < 14 ? 0.6 : 0; if (bl) { if (d < 3.6 + 2 * this.corpo + (a.corpo ?? 1)) { n.my = 0; n.correr = false; f.som('rosna', this); this.muda('ameaca', a); } } else if (d < 5 + 1.7 * this.corpo) this.muda('luta', a); break;
      }
      case 'recua': { // dá passagem: afasta-se sem correr, de olho no outro, e afunda quando pode
        const m = this.meta, d = a ? this.distancia(a) : 99; if (!a?.vivo || this.tE > 13 || d > 17 + 2.4 * (a.corpo ?? 1) || (m && Math.hypot(m.x - e.x, m.z - e.z) < 3)) { this.muda('boia'); break; } if (d < 1.2 * this.#pessoal(a) && Math.abs(a.e.vel) > 1.8) { this.foge(a, 14); break; } if (m) this.#vaiPara(m.x, m.z, d < 9 ? 1 : 0.75); else { this.rumoA = Math.atan2(e.x - a.e.x, e.z - a.e.z); n.my = 0.8; } if (e.nadar > 0.6 && this.ctl.oxigenio > 0.35) this.#nivel(-1.4); break;
      }
      case 'procura': { // perdeu de vista: vai ao último lugar, olha em volta e desiste
        const p = this.ultimo; if (!a?.vivo || !p || this.tE > 10) { if (a) this.#desiste(a); else this.muda('patrulha'); break; } if (this.#ve(a)) { const v = this.volta ?? 'luta', m = this.mobP; this.muda(v, a); this.mob = m; break; } const d = Math.hypot(p.x - e.x, p.z - e.z); if (d > 2.4) this.#vaiPara(p.x, p.z, 0.85); else { this.rumoA = e.rumo + 1.3 * Math.sin(f.t * 0.8 + this.S * 9); n.my = 0.18; } if (e.submerso > 0.4 && r() < 0.02) n.subir = true; break;
      }
      case 'cena': { // no nascimento do jogador: a mãe vela o ninho e o pai sai da água para ver
        const N = a, d = Math.hypot(N.e.x - e.x, N.e.z - e.z); this.rumoA = Math.atan2(N.e.x - e.x, N.e.z - e.z); if (e.submerso > 0.2) n.subir = true; const R = (this.vem ? 3.2 : 2.0) * N.k + 0.46 * this.comprimento; if (this.vem && d > R) n.my = 0.55; else if (Math.abs(anguloCurto(this.rumoA - e.rumo)) > 0.25) n.my = 0.12; break; }
      case 'descansa': if (e.submerso > 0.2) n.subir = true; boca = 0.10 + 0.05 * Math.sin(f.t * 3.2); if ((this.folego > 0.75 && !(this.sangra?.n > 0.15)) || this.tE > 40) this.muda('boia'); break;
      case 'esconde': if (e.nadar > 0.6 && this.ctl.oxigenio > 0.28) this.#nivel(-6); else n.subir = e.submerso > 0.2; if (this.tE > 13 || this.ctl.oxigenio < 0.25) this.muda('boia'); break; // quieto no fundo até o perigo passar
      case 'cuida': { const b = a; if (!b?.vivo || b.fase > 1 || b.grupo !== this.grupo || this.tE > 30) { this.muda('boia'); break; } const d = this.distancia(b), R = 1.7 + 1.5 * this.corpo; if (d > R) this.#vaiPara(b.e.x, b.e.z, d > 9 ? 0.9 : 0.5, d > 24); else this.muda('boia'); if (e.submerso > 0.3) n.subir = true; break; } // a mãe vai buscar o filhote que se afastou
      case 'guarda': { // a fêmea ronda o ninho e toma sol ao lado dele
        const N = a; if (!N?.vivo || N.est !== 'aberto') { this.muda('patrulha'); break; } const an = this.id.length * 1.7 + Math.floor(this.tE / 14) * 2.1, R = 2.2 + 1.5 * this.corpo + 1.2 * N.k, x = N.e.x + Math.cos(an) * R, z = N.e.z + Math.sin(an) * R, d = Math.hypot(x - e.x, z - e.z); if (d > 1.6 + 0.6 * this.corpo) this.#vaiPara(x, z, d > 8 ? 0.9 : 0.5, d > 30); else n.my = 0; if (e.submerso > 0.3) n.subir = true; if (this.tE > 46) this.muda('boia'); break;
      }
      case 'ladrao': { // chega devagar e em silêncio, pega um ovo por vez e foge se aparecer alguém grande
        const N = a, B = this.boca; if (B.prato || B.carga) { if (B.carga && !B.prato) B.come(); break; } if (!N?.vivo || N.ovos < 1 || N.est !== 'aberto' || this.tE > 95 || this.fome < 0.12 || this._no >= 2) { if (N && this._no) N.calma = f.t + 55; this._no = 0; this.tLadrao = f.t + 80; this.muda('patrulha'); break; } if ((this._tv = (this._tv ?? 0) - dt) < 0) { this._tv = 0.35; const g = f.vigia(N, this, 15); if (g) { this.tLadrao = f.t + 70; this.foge(g, 10); break; } }
        const F = this.anim.pBoca, d = Math.hypot(N.e.x - F.x, N.e.z - F.z); if (d > 0.75 * N.k + 0.55 * this.corpo + 0.25) { this.#vaiPara(N.e.x, N.e.z, d > 12 ? 0.8 : 0.6); if (d > 14 && e.nadar > 0.5) this.#nivel(-1.2); this._cv = 0; break; } n.my = 0; this.rumoA = Math.atan2(N.e.x - e.x, N.e.z - e.z); if (N.sub) { this.anim.cava = 0.4; if ((this._cv = (this._cv ?? 0) + dt) < 11) break; } if ((this._ov = (this._ov ?? 0) - dt) < 0) { this._ov = 4.5; const o = f.ninhos.tiraOvo(N, this); if (o) { this._no = (this._no ?? 0) + 1; B.pega(o); B.come(); this.tE = Math.min(this.tE, 60); } } break;
      }
      case 'atende': { // fêmea que ouviu o chamado: responde e vem ao encontro
        const p = a; if (!p?.vivo || p.fase < 4 || !(this.chamada?.ate > f.t) || !f.epoca || p.emCorte) { this.chamada = null; this.muda('patrulha'); break; } const d = this.distancia(p); if (e.submerso > 0.25) n.subir = true; if (!this.chamada.disse && this.tE > 1.3) { this.chamada.disse = true; this.ruge(); f.eventos.respondeu?.(this, p, d); } if (this.anim.tRugido < 0) this.#vaiPara(p.e.x, p.e.z, 0.95, d > 14); if (d < 2.6 * (this.corpo + p.corpo) + 1) f.encontro(this, p); break;
      }
      case 'luta': am = this.prep > 0 ? 0 : this.mob ? 0.7 : 0.25; boca = this.#luta(dt, a, false); break;
      case 'caca': boca = this.#luta(dt, a, true); break;
      case 'comer': case 'busca': { // chega perto e come com calma; em 'busca', só prende na boca para levar
        const B = this.boca; if (B.prato || B.carga) { this.muda(this.estado === 'busca' ? 'leva' : 'mesa', this.paraFilho); break; } if (!a || a.fora || a.jogador || (a.vivo && !a.miudo) || a.naBoca) { this.muda('boia'); break; }
        const K = Math.max(0.35, this.corpo), dB = B.ate(a), alc = 0.85 * K + 0.12; this.#vaiPara(a.e.x, a.e.z, dB < 1.6 * K ? 0.3 : 0.8, dB > 9); this.#nivel(a.e.y); if (dB < alc) { n.my = 0; if (a.miudo) a.vivo = false; if (this.estado === 'busca') { if (!B.pega(a)) this.muda('boia'); } else if (engoleInteira(this, a)) { if (!B.pega(a)) this.muda('boia'); } else if (!B.come(a) && this.tE > 20) this.muda('boia'); }
        if (this.fome < 0.05 && this.estado === 'comer') this.muda('boia'); if (this.tE > 45) { this.paraFilho = null; this.muda('patrulha'); } break;
      }
      case 'mesa': { const B = this.boca; if (B.carga && !B.prato) B.come(); if (!B.ocupada || this.tE > 60) { if (B.ocupada) { B.para(); B.larga(); } this.muda('boia'); } else if (e.nadar > 0.5 && e.submerso > 0.35) n.subir = true; break; }
      case 'leva': { // leva a presa na boca até o filhote ou o ninho e larga na frente dele
        const B = this.boca, b = B.carga, d = this.paraFilho; if (!b) { this.paraFilho = null; this.muda('patrulha'); break; } if (!d || !d.vivo || this.tE > 80) { this.paraFilho = null; B.larga(); this.tEntrega = f.t + 20; this.muda('patrulha'); break; }
        const T = this.anim.pBoca, dd = Math.hypot(d.e.x - T.x, d.e.z - T.z), lim = d.ninho ? 1.5 + 0.5 * this.corpo : 0.9 + 0.8 * this.corpo + 0.5 * (d.S ?? 0); this.#vaiPara(d.e.x, d.e.z, dd < 5 ? 0.45 : 0.9, dd > 14); if (e.submerso > 0.25) n.subir = true;
        if (dd < lim) { n.my = 0; this.tEntrega = f.t + 24 + r() * 30; this.paraFilho = null; if (!B.larga(0.8)) { this.muda('boia'); break; } if (d.ninho) d.recebe(b, this); else if (d.jogador) f.entregou(d, b, this); else d.recebe(b, this); this.muda('boia'); } break;
      }
      case 'corte': { // fica de frente para o par, responde aos rugidos e dança com ele
        const c = this.corte; if (!c?.par.vivo) { this.corte = null; this.muda('patrulha'); break; } const p = c.par, d = this.distancia(p), R = 1.9 * (this.corpo + (p.corpo ?? p.S)); this.rumoA = Math.atan2(p.e.x - e.x, p.e.z - e.z) + (d < R * 1.4 ? 0.55 * Math.sin(f.t * 0.5) : 0); n.my = d > R ? clamp((d - R) / 3, 0.25, 0.9) : 0; if (Math.abs(anguloCurto(this.rumoA - e.rumo)) > 0.25 && n.my < 0.1) n.my = 0.12; am = d < R * 2 ? 0.35 + 0.2 * Math.sin(f.t * 1.3) : 0; if (e.submerso > 0.2) n.subir = true; if (this.tE > c.prox) { c.prox = this.tE + 4.5 + r() * 2; this.ruge(); } break;
      }
      case 'ninho': { const N = a; if (!N?.vivo) { this.muda('patrulha'); break; } const d = Math.hypot(N.e.x - e.x, N.e.z - e.z); if (d > 2.4 * this.corpo + 1.4) this.#vaiPara(N.e.x, N.e.z, 0.7); else n.my = 0; if (this.tE > 26) this.muda('boia'); break; }
      case 'fuga': { const de = a ?? this.agressor, m = this.meta; if (m) this.#vaiPara(m.x, m.z, 1, this.tE < 6.5); else { this.rumoA = Math.atan2(e.x - de.e.x, e.z - de.e.z); n.my = 1; n.correr = true; } if (e.nadar > 0.6 && this.ctl.oxigenio > 0.3) this.#nivel(-2); if (this.tE < 7 && this.distancia(de) < 7) this.rumoA += 0.55 * Math.sin(f.t * 4.2 + this.S * 20); /* em zigue-zague quando o perseguidor está colado */ if (this.tE > 9 || (this.tE > 3 && this.distancia(de) > 27) || (m && Math.hypot(m.x - e.x, m.z - e.z) < 3)) this.muda(e.nadar > 0.6 && de.vivo && this.distancia(de) < 45 ? 'esconde' : 'boia'); break; }
      case 'vitoria': am = 0.8; if (e.submerso > 0.2) n.subir = true; if (this.tE > 2.8) this.muda('patrulha'); break;
    }
    if ((this._tp = (this._tp ?? 0) + dt) > 1.7) { if (n.my > 0.5 && !this.longe && this._px !== undefined && Math.hypot(e.x - this._px, e.z - this._pz) < 0.30 * Math.max(0.5, this.S) && !(this.estado === 'luta' && this.bocaAte(a) < 1)) { this.desvio = f.t + 2.4; this.ladoD = r() < 0.5 ? 1 : -1; this.rota = null; } this._tp = 0; this._px = e.x; this._pz = e.z; } if (this.desvio > f.t && n.my > 0.05) { this.rumoA += 1.7 * this.ladoD; n.my = 0.9; } // preso em um tronco: contorna
    if (n.my > 0.05 && this.estado !== 'sol') this.#desvia(); if (n.my < 0.05 && !this.boca.ocupada && ['ameaca', 'luta', 'caca', 'comer', 'busca'].includes(this.estado)) { const er = anguloCurto(this.rumoA - e.rumo); if (Math.abs(er) > 0.2) n.my = 0.14; }
    { const g = n.correr && Math.abs(e.vel) > 1.2; if (this.cansado) n.correr = false; this.folego = clamp(this.folego + dt * (g ? -(this.estado === 'fuga' ? 0.6 : 1) * (e.nadar > 0.5 ? 1 / 16 : 1 / 8) : 1 / 26), 0, 1); if (this.folego < 0.04) this.cansado = true; else if (this.folego > 0.5) this.cansado = false; } // arrancada curta e depois muito descanso, como os crocodilos de verdade
    e.ameaca = am; e.abrirBoca = boca; if (this.ctl.oxigenio < 0.2) { n.mergulhar = false; n.subir = true; } if (this.longe) this.ctl.longe(dt, n, this.rumoA); else this.ctl.atualiza(dt, n, this.rumoA, 0);
  }
  /** recebeu comida de um adulto do grupo */
  recebe(b, de) { if (!this.vivo || this.boca.ocupada || ['luta', 'fuga'].includes(this.estado)) return; this.fome = Math.max(this.fome, 0.35); this.muda('comer', b); this.f.entregou(this, b, de); }
  /** fora da tela a animação não corre, mas o rugido continua sendo ouvido e tendo efeito */
  ruge() { if (this.ctl.semAnimacao) { this.f.rugido(this); return true; } return this.ctl.rugir(); }
  /** come uma porção: mata a fome, cura e faz crescer */
  nutre(massa) { const g = saciedade(massa * (this.m.cfg.goela ?? 1), this.comprimento), a = this.fase; this.fome = Math.max(0, this.fome - g * 1.6); this.hp = Math.min(this.hpMax, this.hp + this.hpMax * g * 0.4); if (this.fase < 4 || (this.fase === 4 && !this.grupo)) this.pts += 30 * g * 0.6; if (porteDe(this.m.cfg, this.pts).fase > a) this.f.cresceu(this, a + 1); }
  #morde() { if (!this.ctl.morder(this.mira)) return; if (this.ctl.semAnimacao) this.f.morde(this); else this.f.som('prepara', this); }
  #sol(dt) {
    const p = this.praia, e = this.e, n = this.ent; if (!p) { this.muda('patrulha'); return; }
    if (this.passoE === 0) { const d = this.#vaiPara(p.ax, p.az, 0.8); if (e.submerso > 0.3) n.subir = true; if (d < 4.5 || this.tE > 50) { this.passoE = 1; this.tE = 0; } }
    else if (this.passoE === 1) { const d = Math.hypot(p.x - e.x, p.z - e.z); this.rumoA = Math.atan2(p.x - e.x, p.z - e.z); n.my = 0.9; if (e.submerso > 0.3) n.subir = true; if (d < 1.1 || this.tE > 26) { this.passoE = 2; this.tE = 0; } }
    else { this.rumoA = p.rumo; const er = Math.abs(anguloCurto(p.rumo - e.rumo)); n.my = er > 0.35 && this.tE < 9 ? 0.16 : 0; if (this.tE > this.tSol || (this.frio <= 0 && this.tE > 30)) { this.frio = 0; this.muda('patrulha'); } }
  }
  /** ponto de interceptação: onde o alvo vai estar quando ele chegar lá */
  #antecipa(a, d, k = 1) { const t = clamp(d / (Math.abs(this.e.vel) + 1.6), 0, 1.7) * k; return [a.e.x + (a.e.vx ?? 0) * t, a.e.z + (a.e.vz ?? 0) * t]; }
  /** aproxima, morde e recua; na caça não há recuo */
  #luta(dt, a, caca) {
    const f = this.f, e = this.e, n = this.ent, r = f.r; if (!a?.vivo || a.fora) { if (caca) { const sobra = a && !a.jogador && !a.vivo && !a.fora && !a.naBoca; if (sobra && this.paraFilho && this.boca.leva(a)) this.muda('busca', a); else { this.paraFilho = null; this.muda(sobra ? 'comer' : a?.jogador ? 'vitoria' : 'boia', a); } return 0; } this.muda('vitoria'); return 0; } const d = this.distancia(a), T = this.territorio, K = this.corpo;
    if (a.tipo !== 'peixe') { if (this.#ve(a, d)) { this.tCego = 0; const u = (this.ultimo ??= { x: 0, z: 0 }); u.x = a.e.x; u.z = a.e.z; } else if ((this.tCego += dt) > 1.5 && this.ultimo) { const v = this.estado, m = this.mob; this.muda('procura', a); this.volta = v; this.mobP = m; return 0; } } // quem se esconde some de vista
    if (caca && this.tocaia) { // tocaia: chega devagar e por baixo d'água; o bote só vem de perto
      const viu = a.medo > 0.4 || (Math.abs(a.e.vel ?? 0) > 2.8 && d < 13); if (d < 3.4 + 2.2 * K || viu || this.tE > 26) { this.tocaia = false; this.tE = 0; this.tCego = 0; a.notado?.(this, true); f.som('prepara', this); } else { this.#vaiPara(a.e.x, a.e.z, d > 16 ? 0.8 : 0.55); if (e.nadar > 0.5) this.#nivel(d > 9 ? -1.1 : Math.min(-0.5, a.e.y ?? 0)); if (d < 13 && !this.avisouPresa) { this.avisouPresa = true; a.notado?.(this, false); } return 0; } }
    if (caca) { const lev = this.paraFilho ? 2.6 : 1; if (this.tE > (a.tipo === 'croc' ? 12 : 15) * lev || d > 27 * lev || (this.cansado && d > 2.5 + K) || (a.submisso > 6 && this.mata !== a.id)) { this.#desiste(a); return 0; } }
    else {
      if (this.hp < this.hpMax * (this.limiar + 0.16 * (this.sangra?.n ?? 0)) || (this.tE > 2 && this.tHit < 6 && chance(this, a) < (this.mob ? 0.07 : this.dominante ? 0.15 : 0.22))) { f.derrota(this, a, false); this.foge(a); return 0; } const longe = T && !this.rival && Math.hypot(a.e.x - T.x, a.e.z - T.z) > this.raio + 12;
      if (a.submisso > 0 || a.estado === 'fuga') { if (!a.jogador && this.fome > 0.55 && this.hp > this.hpMax * 0.5 && chance(this, a) > 0.75 && a.comprimento < this.comprimento * 0.8) { this.muda('caca', a); this.mata = a.id; return 0; } /* faminto: persegue o rival bem menor até o fim */ if (d > 7 || this.tE > 9) { this.tregua.set(a.id, f.t + 40); this.muda('vitoria'); return 0; } }
      const sai = ((a.e.vx ?? 0) * (a.e.x - e.x) + (a.e.vz ?? 0) * (a.e.z - e.z)) / Math.max(d, 0.5); this.tSai = sai > 1 && d > 3.5 + K ? this.tSai + dt : Math.max(0, this.tSai - 2 * dt); // expulsar não é caçar: se o outro vai embora, basta
      if (this.tSai > (this.mob ? 5 : 2.8) || (this.cansado && d > 3 + K)) { this.tregua.set(a.id, f.t + 45); if (this.cansado) this.#desiste(a); else this.muda('vitoria'); return 0; } if (d > 32 || this.tE > 45 || (longe && !this.mob && this.tHit > 3)) { this.tregua.set(a.id, f.t + 30); this.muda('patrulha'); return 0; } }
    const [px, pz] = this.#antecipa(a, d, caca ? 0.85 : 0.5), b = this.bocaAte(a), perto = d < 6.5 && !caca ? this.mira : d < 4 ? this.mira : { x: px, z: pz }; this.rumoA = Math.atan2(perto.x - e.x, perto.z - e.z); this.#nivel(a.e.y); const er = Math.abs(anguloCurto(this.rumoA - e.rumo));
    if (this.prep > 0) { this.prep -= dt; n.my = 0.7; if (this.prep <= 0) { this.#morde(); this.tMord = (caca ? 0.95 : this.dominante ? 1.0 : 1.3) + r() * 0.5; this.tRec = caca ? 0 : 0.25 + r() * (this.dominante ? 0.25 : 0.5); } return 0.42 * (1 - Math.max(0, this.prep) / 0.22); }
    if (this.tRec > 0 && this.tMord < 0.8) { this.tRec -= dt; const l = this.id.charCodeAt(1) % 2 ? 1 : -1; this.rumoA += l * 1.75; n.my = 0.8; return 0; }
    if (!caca && f.atacantes(a, this) >= (a.comprimento > this.comprimento * 1.3 && !a.jogador ? 2 : 1) && d < 4 + 2 * (this.corpo + (a.corpo ?? 1))) { const l = this.id.charCodeAt(this.id.length - 1) % 2 ? 1 : -1; this.rumoA += 1.35 * l; n.my = 0.75; if (this.mob && (!this._sib || f.t - this._sib > 3)) { this._sib = f.t; f.som('sibila', this); } return 0.2; } // poucos por vez; os outros rodeiam e ameaçam
    if (d > 9 && !f.nav.reta(e.x, e.z, px, pz, -0.2)) this.#vaiPara(px, pz, 1, d > 6); else { n.my = 1; n.correr = caca ? d < 8 || a.medo > 0 : d > 4.2; if (er > 0.5 && d < 8) { n.my = er > 1 ? 0.22 : 0.42; n.correr = false; } }
    if (this.m.cfg.garras && !caca && this.fase > 1 && b < 1.25 * this.corpo && er < 1.5 && this.tMord <= 0 && this.anim.tGarra < 0 && r() < 0.45) { if (this.ctl.garra(this.mira)) { if (this.ctl.semAnimacao) f.arranha(this, this.anim.gLado); this.tMord = 0.95 + r() * 0.4; this.tRec = 0.15; } return 0.2; } // de lado ou de frente, as garras
    if (b < (caca ? 0.75 : 0.95) * Math.max(0.3, this.corpo) && er < (caca ? 1.0 : 1.05) && this.tMord <= 0) this.prep = caca ? 0.07 : 0.22; else if (b < 0.25) n.my = 0.3; return 0;
  }
  _sangra(dt) { return sangra(this, dt, this.f); }
  /** sem vida: o corpo vira um boneco mole na física, boia ou fica caído na margem e serve de alimento */
  _morto(dt) {
    if (!this.naBoca) this.tMorto += dt; const e = this.e, A = this.anim; e.morto = 1; e.ameaca = e.abrirBoca = 0; if (!A.mole) { const g = this.golpe ?? { x: 0, z: 1, lado: 1 }, l = Math.hypot(g.x, g.z) || 1; A.desossa(e, alturaEm, { x: g.x / l, z: g.z / l, f: 1.3, lado: g.lado }); }
    if (this.naBoca) return; const longe = (this.dCam ?? 0) > 75; if (!longe) A.atualiza(dt, e, alturaEm); e.nadar = alturaEm(e.x, e.z) < -0.4 ? 1 : 0; e.submerso = suave(0.1, 0.55, this.ctl.flutua - e.y); if (this.tMorto > 200) this.m.murcha = Math.min(0.09, this.m.murcha + dt * 0.002); if (this.tMorto > 150 && (this.dCam ?? 0) > 40 && !this.m.raiz.visible) this.fora = true; if (this.tMorto > 420) this.fora = true;
  }
}
