// Modo Roleplay: os animais continuam espertos (fogem, caçam, defendem os seus), mas de vez em quando aprontam. Cada maluquice é uma cena
// curta com começo, meio e fim, só com quem está à toa; levou uma mordida ou ouviu um chamado, volta ao sério na hora.
import { clamp, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';

const PI2 = Math.PI * 2, CALMO_C = ['patrulha', 'boia', 'sol', 'seguir'], CALMO_O = ['ronda', 'descansa', 'bando', 'junto'];
// tipo: [duração, rótulo na placa, aviso na tela, para quem (o = onça, c = crocodilo, * = os dois)]
const CENAS = {
  zoom: [9, 'correndo sem motivo', (n) => `${n} saiu correndo em círculos sem motivo nenhum`, 'o'],
  rabo: [6.5, 'caçando o próprio rabo', (n) => `${n} está caçando o próprio rabo`, '*'],
  finge: [13, 'fingindo de morto', (n) => `${n} está fingindo de morto. Chegue perto para ver`, '*'],
  desfile: [32, 'desfilando atrás de você', (n) => `${n} resolveu imitar você`, '*'],
  presente: [26, 'trazendo um presente', (n) => `${n} vem trazendo um presente para você`, '*'],
  pega: [22, 'brincando de pega-pega', (n) => `${n} quer brincar de pega-pega`, '*'],
  coro: [12, 'cantando', (n) => `${n} começou um coral. Ruja para entrar`, '*'],
  roda: [20, 'dançando em roda', (n) => `Uma roda se formou em volta de você`, '*'],
  medo: [8, 'fugindo de um sapo', (n) => `${n} fugiu apavorado de um sapo`, 'c'],
  corrida: [16, 'apostando corrida', (n) => `${n} está apostando corrida`, '*'],
  saltos: [8, 'pulando à toa', (n) => `${n} está pulando sobre coisas que só ela vê`, 'o'],
  estatua: [15, 'fazendo pose', (n) => `${n} virou estátua no meio da pose`, '*'],
};
const VARIOS = { coro: 3, roda: 4, corrida: 2, desfile: 2 };

export class Maluquices {
  constructor(f) { this.f = f; this.ligado = false; this.t = 9; this.eventos = {}; this.L = []; this.ultima = ''; }
  liga(v) { this.ligado = v; this.t = 10; for (const c of [...this.L]) this.#fim(c); }
  dono(n) { return !!n._mal; }
  rotulo(n) { return n._mal ? CENAS[n._mal.tipo][1] : null; }
  get eu() { return this.f.j.eu?.() ?? this.f.jogador; }
  /** sorteia uma cena nova de tempos em tempos, perto do jogador */
  atualiza(dt) {
    if (!this.ligado) return; const f = this.f, J = this.eu; for (const c of [...this.L]) { c.t += dt; for (const n of [...c.atores]) if (!n.vivo || n.fora || (n.tHit ?? 99) < 0.6 || n.submisso > 0) this.#solta(n); if (c.t > c.dur || !c.atores.length || !J.vivo) this.#fim(c); }
    if ((this.t -= dt) > 0 || this.L.length > 2 || !J.vivo) return; this.t = 11 + f.r() * 15; const aqui = (n, R0, R1) => { const d = Math.hypot(n.e.x - J.e.x, n.e.z - J.e.z); return d > R0 && d < R1; };
    const L = [...f.oncas.filter((n) => n.vivo && !n.fora && !n.humano && !n.fantoche && !n._mal && CALMO_O.includes(n.estado) && !n.salto && !n.anim.ocupada && n.fome < 0.95 && !n.mansa), ...f.npcs.filter((n) => n.vivo && !n.fora && !n.fantoche && !n._mal && CALMO_C.includes(n.estado) && !n.boca.ocupada && !n.corte && !n.m.cfg.temido && !n.def?.pais)].filter((n) => aqui(n, 5, 58)).sort(() => f.r() - 0.5); if (!L.length) { this.t = 5; return; }
    const a = L[0], o = a.tipo === 'onca', P = Object.keys(CENAS).filter((k) => k !== this.ultima && (CENAS[k][3] === '*' || CENAS[k][3] === (o ? 'o' : 'c')) && !(k === 'medo' && a.comprimento < 3.5) && !(VARIOS[k] > 2 && L.filter((n) => n.tipo === a.tipo).length < 2) && !(['presente', 'desfile', 'roda', 'pega'].includes(k) && (J.e.nadar > 0.5) !== (a.e.nadar > 0.5) && o)); this.comeca(P[Math.floor(f.r() * P.length)], a, L);
  }
  /** começa uma cena com `a` e, se for de grupo, com quem estiver por perto */
  comeca(tipo, a, L = []) {
    const f = this.f, C = CENAS[tipo], c = { tipo, t: 0, dur: C[0] * (0.85 + 0.3 * f.r()), atores: [a], x: a.e.x, z: a.e.z, meta: null }; const n = VARIOS[tipo] ?? 1; if (n > 1) c.atores.push(...L.filter((q) => q !== a && q.tipo === a.tipo && Math.hypot(q.e.x - a.e.x, q.e.z - a.e.z) < 45).slice(0, n - 1)); this.L.push(c); this.ultima = tipo; for (const q of c.atores) { q._mal = c; const e = q.e; if (q.tipo === 'onca') { e.deita = e.dorme = e.lambe = e.senta = 0; q.rota = null; } }
    if (tipo === 'presente' && a.tipo === 'onca') a.carne_ = 0.16; const nome = a.tipo === 'onca' ? a.c.uma : `Um ${a.m.cfg.curto ?? a.nome}`; this.eventos.comecou?.(C[2](nome), a); return c;
  }
  #solta(n) { const c = n._mal; if (!c) return; n._mal = null; c.atores = c.atores.filter((q) => q !== n); if (n.tipo === 'onca') { const e = n.e; e.senta = e.deita = e.dorme = 0; if (c.tipo === 'presente') n.carne_ = 0; if (n.vivo && ['ronda', 'descansa', 'maluca'].includes(n.estado)) n.muda('ronda'); } else if (n.vivo && CALMO_C.includes(n.estado)) n.muda(n.grupo?.jogador ? 'seguir' : 'patrulha', n.grupo?.jogador ? n.grupo.lider : null); }
  #fim(c) { for (const n of [...c.atores]) this.#solta(n); this.L = this.L.filter((q) => q !== c); }
  /** quem rugiu por perto entra no coral */
  rugiu(q) { if (!this.ligado) return; for (const c of this.L) if (c.tipo === 'coro' && Math.hypot(c.x - q.e.x, c.z - q.e.z) < 60 && !c.junto) { c.junto = true; c.dur += 6; this.eventos.coro?.(); } }

  /** um passo da cena para a onça `n`: devolve agachamento, ameaça e olhar */
  passo(n, dt) {
    const c = n._mal, f = this.f, e = n.e, J = this.eu, k = c.atores.indexOf(n), t = c.t, C = n.c, d = Math.hypot(J.e.x - e.x, J.e.z - e.z), vai = (x, z, v) => n.vai(x, z, v, dt); n.tE = Math.min(n.tE, 5);
    switch (c.tipo) {
      case 'zoom': { if (t > c.dur - 2 && n.anim.rolaT < 0 && !c.rolou) { c.rolou = true; n.anim.rola(); c.dur += 5; } if (c.rolou) break; const a = t * 1.5; vai(c.x + Math.cos(a) * 7, c.z + Math.sin(a * 2) * 4.5, C.corre * 0.75); break; }
      case 'rabo': if (t < c.dur - 1.8) { n.quer = 1.3; n.rumoA = e.rumo + 1.5; } else e.senta = 1; break;
      case 'finge': if (d < 3.4 && !c.pegou) { c.pegou = true; c.dur = Math.min(c.dur, t + 1.2); e.deita = e.dorme = 0; n.saltaH(null); f.vozOnca(n, 'rugido'); this.eventos.dica?.('Era brincadeira!'); } if (!c.pegou) { e.deita = 1; e.dorme = 1; } break;
      case 'desfile': { const D = 2.4 + 1.9 * k, x = J.e.x - Math.sin(J.e.rumo) * D, z = J.e.z - Math.cos(J.e.rumo) * D, q = Math.hypot(x - e.x, z - e.z); if (q > 1) { e.senta = 0; vai(x, z, q > 8 ? C.corre * 0.7 : Math.max(C.anda, Math.min(Math.abs(J.e.vel) * 1.1, C.corre))); } else { e.senta = 1; n.rumoA = J.e.rumo; } break; }
      case 'presente': if (d > 2.6 + 0.4 * (J.comprimento ?? 2)) vai(J.e.x, J.e.z, d > 9 ? C.trota : C.anda); else if (n.carne_) { n.carne_ = 0; c.dur = t + 3; e.senta = 1; this.eventos.presente?.(n); } return { olha: J.e };
      case 'pega': { if (!c.fuga && d < 2.4 + 0.3 * (J.comprimento ?? 2)) { c.fuga = true; c.dur = Math.max(c.dur, t + 9); n.garras(null); this.eventos.dica?.('Pego! Agora é a sua vez de correr atrás'); } if (!c.fuga) vai(J.e.x, J.e.z, C.corre * 0.55); else if (d < 12) { const a = Math.atan2(e.x - J.e.x, e.z - J.e.z) + 0.6 * Math.sin(t * 1.3), x = e.x + Math.sin(a) * 9, z = e.z + Math.cos(a) * 9; if (alturaEm(x, z) > 0.1) vai(x, z, C.corre * 0.62); else vai(c.x, c.z, C.corre * 0.6); if (d < 1.9 && t > 6) { c.dur = t; this.eventos.dica?.('Você pegou!'); } } else e.senta = 1; return { olha: J.e }; }
      case 'coro': if ((n._co = (n._co ?? 0.6 + k * 2.2) - dt) < 0) { n._co = 5 + k; n.anim.esturra(); } e.senta = n.anim.esturroT >= 0 ? 0 : 1; break;
      case 'roda': { const a = t * 0.55 + k * PI2 / c.atores.length, R = 3.4 + 0.4 * (J.comprimento ?? 2); vai(J.e.x + Math.cos(a) * R, J.e.z + Math.sin(a) * R, C.trota); break; }
      case 'corrida': { c.meta ??= f.nav.mato(f.r, { x: c.x, z: c.z, r: 40 }) ?? { x: c.x + 20, z: c.z }; const q = vai(c.meta.x + k * 1.5, c.meta.z, C.corre * (0.8 + 0.08 * k)); if (q < 3 && !c.ganhou) { c.ganhou = true; c.dur = t + 2.5; n.anim.esturra(); } break; }
      case 'saltos': if (!n.salto && !n.arma && (n._ps = (n._ps ?? 0.5) - dt) < 0) { n._ps = 1.3; n.rumoA = e.rumo += (f.r() - 0.5); n.saltaH(null); } break;
      case 'estatua': n.rumoA = e.rumo; if (!c.pose) { c.pose = 1 + Math.floor(f.r() * 2); } if (c.pose === 1) { e.senta = 1; return { olha: { x: e.x + Math.sin(e.rumo) * 4, y: e.y + 5, z: e.z + Math.cos(e.rumo) * 4 } }; } return { ag: 0.9 };
    } return {};
  }
  /** o mesmo para os crocodilos, que se movem por comandos de nado e de andar */
  passoCroc(n, dt) {
    const c = n._mal, f = this.f, e = n.e, E = n.ent, J = this.eu, k = c.atores.indexOf(n), t = c.t, d = Math.hypot(J.e.x - e.x, J.e.z - e.z) - 0.4 * (J.comprimento ?? 2), vai = (x, z, v, corre) => n.vai(x, z, v, corre); if (e.submerso > 0.3) E.subir = true; let am = 0, boca = 0;
    switch (c.tipo) {
      case 'rabo': n.rumoA = e.rumo + 1.5; E.my = 0.6; boca = 0.15 + 0.15 * Math.sin(t * 7); break;
      case 'finge': n.rumoA = e.rumo; boca = 0.12; if (d < 2.5 && !c.pegou) { c.pegou = true; c.dur = Math.min(c.dur, t + 3.4); n.ruge(); this.eventos.dica?.('Era brincadeira!'); } break;
      case 'desfile': { const D = 3 + 0.5 * n.comprimento + (2 + n.comprimento) * k, x = J.e.x - Math.sin(J.e.rumo) * D, z = J.e.z - Math.cos(J.e.rumo) * D, q = Math.hypot(x - e.x, z - e.z); if (q > 1.6) vai(x, z, clamp(q / 4, 0.3, 1), q > 9); else { n.rumoA = J.e.rumo; boca = 0.25 * (0.5 + 0.5 * Math.sin(t * 3)); } break; }
      case 'presente': if (d > 1.6 + 0.5 * n.comprimento) vai(J.e.x, J.e.z, 0.9, d > 14); else if (!c.deu) { c.deu = true; c.dur = t + 2.5; am = 0; this.eventos.presente?.(n); } break;
      case 'pega': if (!c.fuga && d < 1.4 + 0.5 * n.comprimento) { c.fuga = true; c.dur = Math.max(c.dur, t + 9); this.eventos.dica?.('Pego! Agora é a sua vez de correr atrás'); } if (!c.fuga) vai(J.e.x, J.e.z, 1, d > 6); else { const a = Math.atan2(e.x - J.e.x, e.z - J.e.z); n.rumoA = a + 0.6 * Math.sin(t * 1.4); E.my = d < 14 ? 1 : 0.1; E.correr = d < 6; if (d < 0.8 && t > 6) { c.dur = t; this.eventos.dica?.('Você pegou!'); } } break;
      case 'coro': n.rumoA = Math.atan2(c.x - e.x + 0.01, c.z - e.z); if ((n._co = (n._co ?? 0.6 + k * 2.4) - dt) < 0) { n._co = 6 + k; n.ruge(); } break;
      case 'roda': { const a = t * 0.35 + k * PI2 / c.atores.length, R = 3 + 0.5 * n.comprimento + 0.5 * (J.comprimento ?? 2); vai(J.e.x + Math.cos(a) * R, J.e.z + Math.sin(a) * R, 0.9); boca = 0.2 * (0.5 + 0.5 * Math.sin(t * 5 + k)); break; }
      case 'medo': n.rumoA = Math.atan2(e.x - J.e.x, e.z - J.e.z) + 0.8 * Math.sin(t * 5); E.my = 1; E.correr = true; boca = 0.3; break;
      case 'corrida': { c.meta ??= f.nav.agua(f.r, { x: c.x, z: c.z, r: 45 }) ?? { x: c.x + 15, z: c.z }; const q = vai(c.meta.x + k * 2.4, c.meta.z, 1, true); if (q < 4 && !c.ganhou) { c.ganhou = true; c.dur = t + 4; n.ruge(); } break; }
      default: n.rumoA = e.rumo; boca = 0.38; E.my = 0; // estátua: de boca escancarada
    } if (Math.abs(anguloCurto(n.rumoA - e.rumo)) > 0.3 && E.my < 0.1 && c.tipo !== 'estatua' && c.tipo !== 'finge') E.my = 0.14; return { am, boca };
  }
}
