// Multiplayer local: até quatro aparelhos no mesmo mundo. Quem cria a sala é o anfitrião: os animais do mundo vivem no aparelho dele, e os outros
// recebem posições e estados. Cada jogador manda no próprio corpo (e na própria família ou bando), então andar e atacar não tem atraso. Um golpe é
// decidido por quem bate e aplicado por quem apanha; assim ninguém morre por um golpe que não viu chegar.
//   · "meu" (dono = eu): é simulado aqui e enviado aos outros;   · "fantoche": é de outro aparelho, só se mexe conforme chega.
// Peixes, cardumes e bichos pequenos são de cada aparelho.
import { clamp, lerp, suave, amortece, anguloCurto } from '../nucleo/util.js';
import { alturaEm } from '../mundo/relevo.js';
import { VERSAO } from '../config.js';
import { ROTULO } from '../fauna/crocodilo.js';
import { ROTULO_ONCA } from '../fauna/onca.js';
import { ROTULO_GIGANTE } from '../fauna/gigantes.js';

export const CORES = ['#ffd061', '#6fd3ff', '#ff8fb0', '#a6f07a'], MAX_JOG = 4;
export const RECADOS = ['Venha aqui', 'Vamos caçar', 'Siga-me', 'Cuidado!', 'Socorro!', 'Tenho comida', 'Valeu!', 'Kkkkk'];
const PASSO = 1 / 15, ATRASO = 0.13, REG = 18, MANADA = 60000, X0 = -800, Z0 = -520, ESTADOS = [...new Set(['', 'humano', ...Object.keys(ROTULO), ...Object.keys(ROTULO_ONCA), ...Object.keys(ROTULO_GIGANTE), 'bote'])], IDX = new Map(ESTADOS.map((s, i) => [s, i])), GESTOS = ['', 'rola', 'sacode', 'convida', 'espreguica', 'boceja', 'coca'], EM = ['pasta', 'anda', 'alerta', 'foge'];
const agora = () => performance.now() / 1000, y16 = (y) => Math.round(y > -60 ? clamp(y, -60, 130) * 250 : -15000 + (y + 60) * 16), y_ = (v) => (v >= -15000 ? v / 250 : (v + 15000) / 16 - 60), PI2 = Math.PI * 2;
/** quem fere e como: guardado até o fim do quadro, porque o tipo da ferida chega logo depois do golpe */
let golpes = [];

export class Rede {
  constructor(jogo) { this.j = jogo; this.eventos = {}; this.#zera(); }
  #zera() { this.papel = null; this.pid = 0; this.jogs = new Map(); this.elos = new Map(); this.ents = new Map(); this.serie = 0; this.modo = 'sobrevivencia'; this.duelo = true; this.mundo = null; this.temMundo = false; this.t = 0; this.tv = 0; this.tt = 0; this.off = new Map(); this.tRx = agora(); this.eu = null; this.falas = new Map(); golpes = []; }
  get ativa() { return !!this.papel; } get anfitriao() { return this.papel === 'host'; } get convidado() { return this.papel === 'conv'; }
  get f() { return this.j.fauna; }
  get outros() { return [...this.jogs.values()].filter((p) => p.pid !== this.pid); }

  // ---------------------------------------------------------------- sala
  cria(nome) { this.#zera(); this.papel = 'host'; this.nome = nome; this.jogs.set(0, { pid: 0, nome, animal: '', cor: CORES[0] }); this.#liga(); }
  /** um amigo chegou pela rede: `elo` já está aberto */
  recebe(elo) {
    let pid = 1; while (this.elos.has(pid)) pid++; if (pid >= MAX_JOG) { elo.manda(JSON.stringify({ t: 'cheia' })); return setTimeout(() => elo.fecha(), 400); }
    this.elos.set(pid, elo); elo.aoFechar = () => this.#saiu(pid); elo.escuta((d) => this.#chega(d, pid));
  }
  entra(elo, nome) { this.#zera(); this.papel = 'conv'; this.nome = nome; this.elos.set(0, elo); this.#liga(); elo.aoFechar = () => { if (this.papel) this.#caiu('A ligação com o anfitrião foi encerrada'); }; elo.escuta((d) => this.#chega(d, 0)); elo.manda(JSON.stringify({ t: 'oi', nome, v: VERSAO })); }
  /** sai da sala de propósito, ou porque ela acabou */
  sai(motivo = '') { if (!this.papel) return; const conv = this.convidado, tinha = this.temMundo; this.#diz({ t: 'tchau' }); const E = [...this.elos.values()]; this.papel = null; setTimeout(() => E.forEach((e) => { e.aoFechar = null; e.fecha(); }), 120); this.#desliga(conv); this.#zera(); this.eventos.fim?.(motivo, conv && tinha); }
  #caiu(motivo) { this.sai(motivo); }
  #saiu(pid) { const p = this.jogs.get(pid); this.elos.delete(pid); this.jogs.delete(pid); this.off.delete(pid); if (!this.papel) return; for (const [id, c] of [...this.ents]) if (c.rd.dono === pid) this.#some(id); this.#diz({ t: 'saiu', pid }); if (p) this.eventos.saiu?.(p); this.#sala(); }
  /** avisa a todos quem está na sala */
  #sala() { if (this.anfitriao) this.#diz({ t: 'sala', jogs: [...this.jogs.values()], modo: this.modo, duelo: this.duelo, aberta: this.temMundo }); this.eventos.sala?.(); }
  regras(modo, duelo) { this.modo = modo; this.duelo = duelo; this.#sala(); }

  /** o mundo do anfitrião está pronto: os convidados podem montar o deles */
  abreMundo() { if (!this.anfitriao) return; const f = this.f, M = f.mundo; this.temMundo = true; this.mundo = { s: M.semente, c: M.casa, manadas: f.q.manadas ?? 1 }; for (const [pid, e] of this.elos) if (this.jogs.has(pid)) this.#mandaMundo(e); this.#sala(); }
  #mandaMundo(e) { const T = this.j.vis?.ativo ? { dia: this.j.tempo.dia, h: this.j.vis.ant.hora } : this.j.tempo; e.manda(JSON.stringify({ t: 'mundo', ...this.mundo, dia: T.dia, h: T.h, caiu: !!this.f.mundo.titan.caiu })); }
  /** convidado: esvazia o mundo e espera os animais do anfitrião */
  #montaMundo(m) { const f = this.f; this.mundo = m; this.relogio = { dia: m.dia, h: m.h }; f.hospeda(m.s, m.c, m.manadas); f.mundo.titan.caiu = m.caiu; this.temMundo = true; this.eventos.mundo?.(); this.elos.get(0)?.manda(JSON.stringify({ t: 'pronto' })); }

  // ---------------------------------------------------------------- mensagens firmes
  #diz(o, menos = -1) { const s = JSON.stringify(o); for (const [pid, e] of this.elos) if (pid !== menos) e.manda(s); }
  /** a um jogador só; o convidado fala com os outros por meio do anfitrião */
  #para(pid, o) { if (pid === this.pid) return this.#ordem(o, pid); const e = this.anfitriao ? this.elos.get(pid) : this.elos.get(0); e?.manda(JSON.stringify(this.anfitriao ? o : { ...o, para: pid })); }
  #chega(d, de) {
    this.tRx = agora(); try { if (typeof d !== 'string') return this.#posicoes(d, de); const m = JSON.parse(d); if (this.anfitriao && m.para !== undefined && m.para !== 0) { const p = m.para; delete m.para; m.de ??= de; return this.elos.get(p)?.manda(JSON.stringify(m)); } this.#ordem(m, de, d); } catch (e) { console.error('rede', e); if (this.j.erros.length < 20) this.j.erros.push('rede: ' + e.message); }
  }
  #ordem(m, de, bruto) {
    const f = this.f, h = this.anfitriao; switch (m.t) {
      case 'oi': { const e = this.elos.get(de); if (m.v !== VERSAO) { e.manda(JSON.stringify({ t: 'versao', v: VERSAO })); return setTimeout(() => e.fecha(), 400); } const p = { pid: de, nome: String(m.nome || 'Amigo').slice(0, 16), animal: '', cor: CORES[de] }; this.jogs.set(de, p); e.manda(JSON.stringify({ t: 'voce', pid: de })); this.#sala(); this.eventos.chegou?.(p); if (this.temMundo) this.#mandaMundo(e); break; }
      case 'voce': this.pid = m.pid; break; case 'cheia': return this.#caiu('Esta sala já tem quatro jogadores'); case 'versao': return this.#caiu(`O anfitrião usa outra versão do jogo (${m.v}). Atualizem os dois para a mesma`);
      case 'sala': { const antes = new Set(this.jogs.keys()); this.jogs = new Map(m.jogs.slice(0, MAX_JOG).map((p) => [p.pid, { ...p, nome: String(p.nome).slice(0, 16), cor: CORES[p.pid] }])); this.modo = m.modo; this.duelo = m.duelo; this.aberta = m.aberta; for (const p of m.jogs) if (!antes.has(p.pid) && antes.size && p.pid !== this.pid) this.eventos.chegou?.(p); this.eventos.sala?.(); break; }
      case 'mundo': this.#montaMundo(m); break;
      case 'pronto': { const e = this.elos.get(de); const L = []; for (const c of this.ents.values()) if (c.rd.dono !== de) L.push(this.#ficha(c)); for (let i = 0; i < L.length; i += 12) e.manda(JSON.stringify({ t: 'fichas', L: L.slice(i, i + 12) })); e.pronto = true; break; }
      case 'fichas': for (const q of m.L) this.#nasce(q); if (h) this.#repassa(bruto, de); break;
      case 'fora': for (const i of m.L) this.#some(i); if (h) this.#repassa(bruto, de); break;
      case 'saiu': { const p = this.jogs.get(m.pid); for (const [id, c] of [...this.ents]) if (c.rd.dono === m.pid) this.#some(id); this.jogs.delete(m.pid); if (p) this.eventos.saiu?.(p); break; }
      case 'golpe': { const c = this.#alvo(m.a); if (!c) break; if (c.fantoche) { if (h && c.rd) this.elos.get(c.rd.dono)?.manda(JSON.stringify(m)); break; } this.#apanha(c, m); break; }
      case 'come': { const c = this.#alvo(m.i); if (c && !c.vivo) c.manada ? c.come(false) : (c.come_0 ?? c.come).call(c); if (h) this.#repassa(bruto, de); break; }
      case 'tomei': { const c = this.ents.get(m.i); if (c) { if (!c.fantoche) this.#entrega(c); c.rd.dono = m.p; c.rd.g = ''; c.gnome = null; } if (h) this.#repassa(bruto, de); break; }
      case 'fala': this.#fala(m.p, m.i); if (h) this.#repassa(bruto, de); break;
      case 'animal': { const p = this.jogs.get(m.p); if (p) p.animal = m.a; if (h) this.#sala(); else this.eventos.sala?.(); break; }
      case 'ev': this.eventos.ev?.(m.n, this.#alvo(m.a), m.x); break;
      case 'tempo': if (!h) this.#acerta(m); break;
      case 'tchau': if (h) this.elos.get(de)?.fecha(); else this.#caiu('O anfitrião fechou a sala'); break;
    }
  }
  #repassa(bruto, de) { for (const [pid, e] of this.elos) if (pid !== de && e.pronto) e.manda(bruto); }
  #alvo(i) { if (i >= MANADA) { const g = this.f.manadas.manadas[(i - MANADA) >> 4]; return g?.L[(i - MANADA) & 15] ?? null; } return this.ents.get(i) ?? null; }

  // ---------------------------------------------------------------- quem existe
  #liga() { const f = this.f; f.rede = this; this.#ouve(); }
  #desliga(conv) { const f = this.f; f.rede = null; for (const [n, fn] of this._ev ?? []) f.eventos[n] = fn; this._ev = null; for (const c of [...this.ents.values()]) { if (c.fantoche) f.expulsa(c); else delete c.rd; } if (conv) f.hospede = false; for (const g of f.manadas?.manadas ?? []) g.fantoche = false; }
  /** quando a vítima é daqui e quem venceu é um amigo, a notícia (e o prêmio) vai para ele */
  #ouve() { const E = this.f.eventos; this._ev = []; for (const [n, k] of [['derrota', 1], ['oncaAbatida', 1], ['gigante', 1], ['presaAbatida', 1]]) { const o = E[n]; this._ev.push([n, o]); E[n] = (...a) => { const de = a[k]; if (de?.pessoa && a[0] && !a[0].fantoche) { const i = a[0].rd?.id ?? this.#idManada(a[0]); if (i) this.#para(de.pessoa.pid, { t: 'ev', n, a: i, x: a[2] ?? null }); } o?.(...a); }; } }
  #idManada(b) { const M = this.f.manadas.manadas, g = b.manada ? M.indexOf(b.manada) : -1; return g < 0 ? 0 : MANADA + g * 16 + b.i; }
  /** o jogador entrou no mundo com um corpo novo (ou saiu dele: null) */
  corpo(o, animal = '') { if (!this.papel) return; if (this.eu && this.eu !== o && this.eu.rd) { const i = this.eu.rd.id; this.ents.delete(i); delete this.eu.rd; this.#diz({ t: 'fora', L: [i] }); } this.eu = o; const p = this.jogs.get(this.pid); if (p) p.animal = o ? animal : ''; if (this.anfitriao) this.#sala(); else this.#diz({ t: 'animal', p: this.pid, a: o ? animal : '' }); }
  /** passa a cuidar de um animal deste aparelho: número, ficha e contagem de golpes */
  #registra(c) {
    let n = 0; do { this.serie = this.serie % 8190 + 1; } while (this.ents.has(this.pid << 13 | this.serie) && ++n < 8190); c.rd = { id: this.pid << 13 | this.serie, dono: this.pid, m: 0, g: 0, r: 0, l: 0, x: 0, xn: 0, ass: '' }; this.ents.set(c.rd.id, c); this.#conta(c);
  }
  #conta(c) {
    const A = c.anim, R = c.rd; if (!A || A.rdConta === R) return; A.rdConta = R; const p = Object.getPrototypeOf(A), poe = (n, fn) => { if (typeof A[n] !== 'function') return; A[n] = function (...a) { const ok = p[n].apply(this, a); if (ok && this.rdConta) fn(this.rdConta, ...a); return ok; }; };
    const bate = (R) => { R.m = (R.m + 1) & 3; }, garra = (R) => { R.g = (R.g + 1) & 3; R.l = (A.gLado ?? A.garraL ?? 1) > 0 ? 1 : 0; R.w = A.golpeTipo === 'rabada' ? 1 : 0; }, fala = (R) => { R.r = (R.r + 1) & 3; }, gesto = (n) => (R) => { R.x = GESTOS.indexOf(n); R.xn = (R.xn + 1) & 3; };
    poe('morder', bate); poe('mordida', bate); poe('garra', garra); poe('garrada', garra); poe('rugir', fala); poe('esturra', fala); poe('rola', gesto('rola')); poe('sacode', gesto('sacode')); poe('convida', gesto('convida')); poe('faz', (R, n) => { const i = GESTOS.indexOf(n); if (i > 0) { R.x = i; R.xn = (R.xn + 1) & 3; } });
  }
  #assina(c) { return `${c.fase}|${(c.S ?? 1).toFixed(2)}|${c.hpMax}|${c.alfa ? 1 : 0}|${c.dominante ? 1 : 0}|${c.m.skin ?? ''}|${c.sexo}|${c.grupo?.nome ?? ''}`; }
  #ficha(c) {
    const meu = c === this.eu, p = this.jogs.get(c.rd.dono), k = c.titan ? 'titan' : c.tipo; if (c.fantoche && c.rd.fi) return c.rd.fi; const m = c.m, q = { i: c.rd.id, o: c.rd.dono, k, e: c.especie, p: Math.round(c.pts ?? c.v?.pts ?? 0), S: +(c.S ?? 1).toFixed(4), rb: +(m.robusto - 1).toFixed(3), nf: +(m.infantil ?? 0).toFixed(3), f: c.fase, hm: c.hpMax, d: +(c.dano ?? 1).toFixed(1), sx: c.sexo, al: c.alfa ? 1 : 0, dm: c.dominante ? 1 : 0, j: c.jeito ?? '', tr: c.territorio?.i ?? -1, g: c.grupo?.jogador || c.grupo?.jogadorOnca ? '' : c.grupo?.nome ?? '', sk: m.skin ?? '', pr: m.preta ? 1 : 0, tm: +(c.tam ?? 1).toFixed(3), x: +c.e.x.toFixed(1), z: +c.e.z.toFixed(1) };
    if (meu) q.n = { pid: p?.pid ?? this.pid, nome: p?.nome ?? this.nome, cor: p?.cor ?? CORES[this.pid] }; else if (!this.anfitriao || c.grupo?.jogador || c.grupo?.jogadorOnca || c.def?.familia || c.def?.pais || c.lacos?.has?.(this.eu?.id)) q.fm = 1; return q;
  }
  /** chegou a ficha de um animal de outro aparelho: cria o fantoche ou atualiza o que já existe */
  #nasce(q) {
    const f = this.f; let c = this.ents.get(q.i); if (c && !c.fantoche) return; if (!this.temMundo) return; if (!c) { c = f.fantoche(q); c.rd = { id: q.i, dono: q.o, b: [], m: -1, g: 0, r: 0, xn: 0, nad: 0, am: 0, bo: 0, F: 0, G: 0, est: '', hp: 255 }; this.ents.set(q.i, c); this.#prende(c); c.e.x = q.x; c.e.z = q.z; }
    c.rd.fi = q; c.rd.dono = q.o; c.gnome = q.g || null; c.dePessoa = !!q.fm; if (q.n) { q.n.cor = CORES[q.n.pid]; c.pessoa = q.n; c.nome = q.n.nome; if (c.tipo === 'onca') c.humano = true; } if (q.sk && c.m.skin !== q.sk) c.m.pinta(q.sk); else if (!q.sk && c.m.skin) c.m.pinta(null); f.porteFantoche(c, q);
  }
  #some(i) { const c = this.ents.get(i); if (!c) return; this.ents.delete(i); if (c.fantoche) this.f.expulsa(c); else delete c.rd; }
  /** fantoche: nada do que a cabeça dele decidiria vale aqui; golpes e mordidas viram mensagem para o dono */
  #prende(c) {
    c.fantoche = true; const eu = this; c.muda = c.foge = c.recua = c.reage = c.nutre = c.recebe = c.vitima = c.capturou = c.recebeDoBando = () => {}; c.fere = (d, de, lado = 1) => { if (!de || de.fantoche || !c.vivo || c.imune) return; golpes.push({ c, d, de, lado, garra: false }); c.rd.meu = eu.t; }; c.come_0 = Object.getPrototypeOf(c).come; c.come = () => { if (c.vivo || c.carne <= 0) return 0; const r = c.come_0.call(c); if (r) eu.#para(c.rd.dono, { t: 'come', i: c.rd.id }); return r; };
    c.notado = (o, bote) => { if (c.pessoa && !o.fantoche) eu.#para(c.pessoa.pid, { t: 'ev', n: 'notado', a: o.rd?.id, x: bote }); }; c.ameacado = (o) => { if (c.pessoa && !o.fantoche) eu.#para(c.pessoa.pid, { t: 'ev', n: 'ameacado', a: o.rd?.id }); }; Object.defineProperty(c, 'alfa', { value: !!c.rd.fi?.al, writable: true, configurable: true });
    const A = c.anim.eventos, f = this.f, som = (n) => () => f.som(n, c); c.rd.ev0 = { ...A }; if (c.tipo === 'croc') { const T = c.m.cfg.titan; A.estalo = som(T ? 'mordidaTitan' : 'mordida'); A.garra = T ? (l, tipo) => { const P = c.anim.tresPontos; f.eventos.abalo?.(tipo === 'rabada' ? P.ponta.x : P.peito.x, tipo === 'rabada' ? P.ponta.z : P.peito.z, tipo === 'rabada' ? 0.7 : 1.6, c); } : som('garra'); } else if (c.tipo === 'onca') { A.mordida = som('mordida'); A.garra = som('garra'); A.pedaco = A.arranha = () => {}; } else A.mordida = som('mordida');
  }
  #solta(c) { for (const k of ['muda', 'foge', 'recua', 'reage', 'nutre', 'recebe', 'vitima', 'capturou', 'recebeDoBando', 'fere', 'come', 'come_0', 'notado', 'ameacado', 'alfa', 'fantoche', 'gnome', 'dePessoa']) delete c[k]; Object.assign(c.anim.eventos, c.rd.ev0); }
  /** traz um animal de outro aparelho para este (entrou no bando, virou par, adotou) */
  toma(c) { if (!c?.fantoche || c.pessoa) return false; this.#solta(c); const e = c.e, id = c.rd.id; c.rd = { id, dono: this.pid, m: c.rd.m & 3, g: c.rd.g, r: c.rd.r, l: 0, x: 0, xn: c.rd.xn, ass: '' }; c.anim.rdConta = null; this.#conta(c); if (c.ctl) { c.ctl.yM.fixa(e.y); c.ctl.rumoVel = e.rumo; c.ctl.mergulhando = e.submerso > 0.5; } c.extra = true; if (c.tipo === 'onca') c.def = { ...c.def, cria: true, i: undefined }; c.muda(c.tipo === 'onca' ? 'ronda' : 'patrulha'); this.#diz({ t: 'tomei', i: id, p: this.pid }); return true; }
  #entrega(c) { const f = this.f; if (c.grupo) { if (c.tipo === 'onca') f.saiDoBando(c); else c.grupo.membros = c.grupo.membros.filter((m) => m !== c); c.grupo = null; } if (c.par) { c.par.par = null; c.par = null; } for (const k of ['m', 'g', 'r', 'x', 'xn']) c.rd[k] ??= 0; Object.assign(c.rd, { b: [], nad: c.e.nadar, am: 0, bo: 0, F: 0, G: 0, est: c.estado, hp: Math.round(255 * c.hp / c.hpMax), fi: this.#ficha(c) }); this.#prende(c); }

  // ---------------------------------------------------------------- posições: 18 bytes por animal, 15 vezes por segundo
  #grava(v, o, c) {
    const e = c.e, R = c.rd, A = c.anim, on = c.tipo === 'onca', al = c.alvo, est = c === this.eu ? (c.tipo === 'croc' ? c.estado || 'boia' : c.estado) : c.estado; v.setUint16(o, R.id); v.setUint16(o + 2, clamp(Math.round((e.x - X0) * 32), 0, 65535)); v.setUint16(o + 4, clamp(Math.round((e.z - Z0) * 32), 0, 65535)); v.setInt16(o + 6, y16(e.y)); v.setUint8(o + 8, Math.round(((e.rumo % PI2) + PI2) % PI2 / PI2 * 256) & 255); v.setInt8(o + 9, clamp(Math.round(e.vel * 8), -127, 127)); v.setUint8(o + 10, IDX.get(est) ?? 0); v.setUint8(o + 11, c.vivo ? Math.max(1, Math.round(255 * clamp(c.hp / c.hpMax, 0, 1))) : 0); v.setUint16(o + 12, al?.rd?.id ?? 0); v.setUint8(o + 14, (R.m & 3) | (R.g & 3) << 2 | (R.r & 3) << 4 | (R.l ? 64 : 0) | (R.w ? 128 : 0));
    let a, b; if (on) { a = (e.voo > 0 ? Math.max(1, Math.round(e.voo * 31)) : 0) | (e.nadar ? 32 : 0) | (e.agacha > 0.4 ? 64 : 0) | (e.ameaca > 0.4 ? 128 : 0); const ar = e.arranha > 0.4; b = (e.deita ? 1 : 0) | (e.dorme ? 2 : 0) | (e.senta || ar ? 4 : 0) | (e.lambe || ar ? 8 : 0) | (e.come ? 16 : 0) | (e.mini ? 32 : 0) | (e.bebe ? 64 : 0) | (e.fareja ? 128 : 0); } else { a = Math.round(clamp(e.nadar, 0, 1) * 15) | Math.round(clamp(e.ameaca ?? 0, 0, 1) * 3) << 4 | Math.round(clamp((e.abrirBoca ?? 0) * 2, 0, 1) * 3) << 6; b = (A.deitar > 0.5 ? 1 : 0) | (e.dorme ? 2 : 0) | (A.comendo ? 4 : 0) | (c.sangra?.n > 0.1 ? 8 : 0); }
    v.setUint8(o + 15, a); v.setUint8(o + 16, b); v.setUint8(o + 17, (R.x & 7) | (R.xn & 3) << 3 | (c.fora ? 32 : 0) | (c.imune ? 64 : 0) | (c.submisso > 1 ? 128 : 0));
  }
  #posicoes(d, de) {
    const v = new DataView(d), tipo = v.getUint8(0), ts = v.getUint32(2) / 1000; { const o = this.off.get(de), q = agora() - ts; this.off.set(de, o === undefined || q < o ? q : o + (q - o) * 0.012); } if (!this.temMundo) return; if (tipo === 2) return this.#rebanho(v, ts, de);
    for (let o = 6; o + REG <= v.byteLength; o += REG) { const c = this.ents.get(v.getUint16(o)); if (!c?.fantoche || (this.anfitriao && c.rd.dono !== de)) continue; const R = c.rd, u = R.b.at(-1); if (u && ts <= u.t) continue; R.via = de; R.b.push({ t: ts, x: v.getUint16(o + 2) / 32 + X0, z: v.getUint16(o + 4) / 32 + Z0, y: y_(v.getInt16(o + 6)), r: v.getUint8(o + 8) / 256 * PI2, v: v.getInt8(o + 9) / 8, w: v.getUint8(o + 15) & 31 }); if (R.b.length > 4) R.b.shift(); if (this.anfitriao) (R.raw ??= new Uint8Array(REG)).set(new Uint8Array(d, o, REG)); this.#estado(c, v, o); }
  }
  #estado(c, v, o) {
    const R = c.rd, est = ESTADOS[v.getUint8(o + 10)] ?? '', hp = v.getUint8(o + 11), ac = v.getUint8(o + 14), G = v.getUint8(o + 17), a = v.getUint8(o + 15); R.F = v.getUint8(o + 16); c.imune = !!(G & 64); c.submisso = G & 128 ? 9 : 0; c.alvo = this.ents.get(v.getUint16(o + 12)) ?? null; const fora = !!(G & 32);
    if (hp && !c.vivo) this.#revive(c); if (!hp && c.vivo) this.#cai(c); if (hp) { const h = hp / 255 * c.hpMax; if (h < c.hp - 0.012 * c.hpMax) { c.tHit = 0; c.agressor = c.alvo; c.anim.impacto?.(Math.random() < 0.5 ? 1 : -1, clamp((c.hp - h) / (0.14 * c.hpMax), 0.3, 1)); if (!(this.t - (R.meu ?? -9) < 0.6) && c.m.raiz.visible) { const q = c.anim.tresPontos.meio; this.f.jorra(q, 5); this.f.som('acerto', c); } } c.hp = h; c.m.uFerida.value = clamp(1.08 * (1 - hp / 255), 0, 1); c.estado = est; } if (fora !== !!c.fora) { c.fora = fora; if (fora) c.m.raiz.visible = false; }
    if (c.tipo === 'onca') { R.nad = a & 32 ? 1 : 0; R.ag = a & 64 ? 1 : 0; R.am = a & 128 ? 1 : 0; } else { R.nad = (a & 15) / 15; R.am = (a >> 4 & 3) / 3; R.bo = (a >> 6 & 3) / 6; }
    const m = ac & 3, g = ac >> 2 & 3, r = ac >> 4 & 3, xn = G >> 3 & 3, A = c.anim, vis = c.vivo && c.m.raiz.visible, novo = R.m < 0; if (!novo && c.vivo) { if (m !== R.m && vis) (A.morder ?? A.mordida)?.call(A); if (g !== R.g && vis) { const l = ac & 64 ? 1 : -1; if (A.garra) A.garra(l, !!(ac & 128)); else A.garrada?.(l); } if (r !== R.r) { if (c.tipo === 'croc') { if (!vis || !A.rugir()) this.f.rugido(c); } else A.esturra?.(); } if (xn !== R.xn && vis) { const n = GESTOS[G & 7]; if (n === 'rola' || n === 'sacode' || n === 'convida') A[n]?.(); else if (n) A.faz?.(n); } } R.m = m; R.g = g; R.r = r; R.xn = xn;
  }
  #cai(c) { const q = c.alvo?.e ?? c.agressor?.e, dx = q ? c.e.x - q.x : 0, dz = q ? c.e.z - q.z : 1, l = Math.hypot(dx, dz) || 1; c.vivo = false; c.hp = 0; c.tMorto = 0; c.alvo = null; if (c.tipo === 'croc') { c.estado = 'morto'; c.golpe = { x: dx, z: dz, lado: 1 }; } else if (c.tipo === 'onca') { c.estado = 'morta'; c.e.voo = 0; c.anim.desossa(c.e, alturaEm, { x: dx / l, z: dz / l, f: 1.2, lado: 1 }); } else c.estado = 'morto'; }
  #revive(c) { const u = c.rd.b.at(-1) ?? c.e, h = c.hpMax; if (c.tipo === 'gigante') c.nasce({ x: u.x, z: u.z }); else c.nasce(u.x, u.z); c.hpMax = h; c.hp = h; c.fora = false; if (c.rd.fi) this.f.porteFantoche(c, c.rd.fi); }
  /** posição no tempo em que o dono estava há pouco: entre duas mensagens, sem saltos */
  #amostra(R) {
    const B = R.b, n = B.length; if (!n) return null; const t = agora() - (this.off.get(R.via) ?? 0) - ATRASO; let a = B[0], b = null; for (let i = n - 1; i >= 0; i--) if (B[i].t <= t) { a = B[i]; b = B[i + 1] ?? null; break; } const q = this.q_ ??= {}; if (b) { const u = clamp((t - a.t) / Math.max(1e-3, b.t - a.t), 0, 1); q.x = lerp(a.x, b.x, u); q.z = lerp(a.z, b.z, u); q.y = lerp(a.y, b.y, u); q.r = a.r + anguloCurto(b.r - a.r) * u; q.v = lerp(a.v, b.v, u); q.w = b.w && a.w ? lerp(a.w, b.w, u) : a.w; } else { const d = clamp(t - a.t, 0, 0.35), s = Math.sin(a.r), c = Math.cos(a.r); q.x = a.x + s * a.v * d; q.z = a.z + c * a.v * d; q.y = a.y; q.r = a.r; q.v = t - a.t > 0.6 ? 0 : a.v; q.w = a.w; } return q;
  }
  /** move um fantoche; `vis`: está na tela */
  move(c, dt, vis) {
    const e = c.e, R = c.rd, A = c.anim, f = this.f; c.tHit = (c.tHit ?? 99) + dt; if (!c.vivo) { if (c.fora) return; if (c.tipo === 'croc') c._morto(dt); else if (c.tipo === 'onca') { c.tMorto += dt; e.morto = 1; A.mole?.passo(dt, e, alturaEm); } else Object.getPrototypeOf(c).atualiza.call(c, dt, vis); c.fora = false; return; }
    const s = this.#amostra(R); if (!s) return; const g = clamp(anguloCurto(s.r - e.rumo) / Math.max(dt, 1e-3), -4, 4), longe = Math.abs(s.x - e.x) + Math.abs(s.z - e.z) > 9; e.giro = amortece(e.giro, g, 7, dt); e.rumo = longe ? s.r : e.rumo + anguloCurto(s.r - e.rumo) * (1 - Math.exp(-16 * dt)); e.x = s.x; e.z = s.z; e.vel = amortece(e.vel, s.v, 12, dt); e.vx = Math.sin(s.r) * s.v; e.vz = Math.cos(s.r) * s.v; if (longe) A.reposiciona?.();
    if (c.tipo === 'croc') {
      const C = c.ctl, K = C.k, y0 = e.y; e.y = longe ? s.y : amortece(e.y, s.y, 15, dt); e.vy = (e.y - y0) / Math.max(dt, 1e-3) * (R.nad > 0.5 ? 0.35 : 0); e.nadar = amortece(e.nadar, R.nad, 8, dt); e.submerso = suave(0.10 * K, 0.55 * K, C.flutua - e.y); e.ameaca = amortece(e.ameaca ?? 0, R.am, 6, dt); e.abrirBoca = amortece(e.abrirBoca ?? 0, R.bo, 6, dt); e.dorme = !!(R.F & 2); e.erguer = Math.abs(e.vel) > 0.15; e.olharY = clamp(e.giro * 0.35, -0.6, 0.6); e.noFundo = false;
      C.prof = Math.max(0, -alturaEm(e.x, e.z)); C.meio = e.submerso > 0.6 ? 'mergulho' : e.nadar > 0.55 ? 'funda' : C.prof > 0.04 ? 'rasa' : 'terra'; C.molhado = clamp(C.molhado + (e.nadar > 0.4 ? dt * 2 : -dt / 30), 0, 1); c.m.uMolhado.value = C.molhado; A.ocioso = R.F & 1 ? Math.max(A.ocioso, 30) : Math.min(A.ocioso, 1); if (R.F & 4 && vis && !A.comendo && Math.abs(e.vel) < 0.6) { const p = (A.alvoBoca ??= A.pBoca.clone()); p.set(e.x + Math.sin(e.rumo) * (A.centro + 0.9 * c.corpo), Math.max(alturaEm(e.x, e.z), -0.4) + 0.1, e.z + Math.cos(e.rumo) * (A.centro + 0.9 * c.corpo)); A.comer?.('arranca', { goles: 3 }); } else if (!(R.F & 4) && A.comendo) A.paraComer?.();
      if (C.semAnimacao) { A.pausado(e); C.dtA = 0; } else if ((C.passo ?? 1) > 1) { C.dtA = (C.dtA ?? 0) + dt; if (C.vez) { A.atualiza(Math.min(C.dtA, 0.12), e, alturaEm); C.dtA = 0; } } else A.atualiza(dt, e, alturaEm); return;
    }
    if (c.tipo === 'onca') { const F = R.F, ar = (F & 12) === 12; e.nadar = R.nad; e.submerso = R.nad ? 0.35 : 0; e.voo = s.w > 0.5 ? Math.max(0.001, s.w / 31) : 0; e.y = e.voo || longe ? s.y : amortece(e.y, R.nad ? -0.60 * c.S : alturaEm(e.x, e.z), 16, dt); e.agacha = amortece(e.agacha, R.ag ?? 0, 6, dt); e.ameaca = R.am; e.deita = F & 1; e.dorme = F & 2 ? 1 : 0; e.senta = !ar && F & 4 ? 1 : 0; e.lambe = !ar && F & 8 ? 1 : 0; e.arranha = ar ? 1 : 0; e.come = F & 16 ? 1 : 0; e.mini = F & 32 ? 1 : 0; e.bebe = F & 64 ? 1 : 0; e.fareja = F & 128 ? 1 : 0; e.alfa = c.alfa ? 1 : 0.15; e.prep = 0; e.olha = null; c.furtiva = 0.12 + 0.46 * e.agacha; if (vis) A.atualiza(dt, e, alturaEm); else A.pausado(e); return; }
    e.y = longe ? s.y : amortece(e.y, s.y, 12, dt); e.nadar = 1; e.submerso = 1; e.ameaca = R.am; A._dp = dt; if (vis) A.atualiza(dt, e); else A.pausado(e);
  }

  // ---------------------------------------------------------------- golpes
  golpeDe(c) { return golpes.findLast((g) => g.c === c) ?? null; }
  #apanha(c, m) { const f = this.f, de = this.ents.get(m.de) ?? null; if (!c.vivo || c.imune || (de && this.paz(c, de))) return; const q = c.anim?.tresPontos?.meio; const d = clamp(+m.d || 0, 0, 500); c.fere(d, de, m.l < 0 ? -1 : 1); if (c.vivo && de) f.sangrar(c, de, d, !!m.g); if (q) { f.jorra(q, 7); f.som('acerto', c); } if (de) f.eventos.dano?.(c, de, d, q); }
  /** jogadores (e as famílias deles) em paz, quando a sala não permite duelos */
  paz(a, b) { return !this.duelo && this.#gente(a) && this.#gente(b); }
  #gente(c) { return c === this.eu || !!c.pessoa || !!c.dePessoa || !!c.jogador || !!c.humano || !!c.grupo?.jogador || !!c.grupo?.jogadorOnca; }
  fala(i) { this.#fala(this.pid, i); this.#diz({ t: 'fala', p: this.pid, i }); }
  #fala(pid, i) { const p = this.jogs.get(pid); if (!p || !RECADOS[i]) return; this.falas.set(pid, { t: this.t + 6, texto: RECADOS[i] }); this.eventos.fala?.(p, RECADOS[i], pid === this.pid); }

  // ---------------------------------------------------------------- manadas: o rebanho do anfitrião, por posição na lista
  #rebanho(v, ts, de) {
    const M = this.f.manadas.manadas; let o = 6; while (o + 6 <= v.byteLength) { const g = M[v.getUint8(o)], est = v.getUint8(o + 1) & 7, n = v.getUint8(o + 1) >> 3, gx = v.getUint16(o + 2) / 32 + X0, gz = v.getUint16(o + 4) / 32 + Z0; o += 6; if (g) { g.fantoche = true; g.estado = EM[est] ?? 'pasta'; g.x = gx; g.z = gz; } for (let i = 0; i < n; i++, o += 7) { const b = g?.L[i]; if (!b) continue; const R = (b.rd ??= { b: [] }); R.via = de; R.b.push({ t: ts, x: v.getUint16(o) / 32 + X0, z: v.getUint16(o + 2) / 32 + Z0, y: 0, r: v.getUint8(o + 4) / 256 * PI2, v: v.getInt8(o + 5) / 8, w: 0 }); if (R.b.length > 4) R.b.shift(); const h = v.getUint8(o + 6); if (h === 255) { b.fora = true; continue; } if (h && !b.vivo) { b.nasce(); } else if (h && b.fora) b.fora = false; if (!h && b.vivo) { b.vivo = false; b.hp = 0; b.tMorto = 0; b.lado = i & 1 ? 1 : -1; b.anim.desossa(); } if (h) b.hp = h / 254 * b.hpMax; } }
  }
  /** animal de manada que vive no anfitrião */
  moveManada(b, dt) { const s = b.rd && this.#amostra(b.rd); if (!s) return false; const e = b.e; e.rumo += anguloCurto(s.r - e.rumo) * (1 - Math.exp(-12 * dt)); e.x = s.x; e.z = s.z; e.vel = s.v; return true; }
  fereManada(b, d, de) { if (!b.vivo || !de || de.fantoche) return; golpes.push({ c: { rd: { id: this.#idManada(b), dono: 0 } }, d, de, lado: 1, garra: false }); }
  comeManada(b) { this.#para(0, { t: 'come', i: this.#idManada(b) }); }

  // ---------------------------------------------------------------- laço
  #acerta(m) { const T = this.j.tempo; this.relogio = { dia: m.dia, h: m.h }; this.f.mundo.titan.caiu = m.caiu; if (!this.temMundo) return; const d = m.h - T.h; if (T.dia !== m.dia || Math.abs(d) > 0.12) this.eventos.relogio?.(m.dia, m.h); }
  atualiza(dt) {
    if (!this.papel) return; this.t += dt; const f = this.f; if (this.convidado) { const p = agora() - this.tRx; if (p > 3 && !this.mudo) { this.mudo = true; this.eventos.mudo?.(true); } else if (p < 1 && this.mudo) { this.mudo = false; this.eventos.mudo?.(false); } if (p > 45) return this.#caiu('O anfitrião parou de responder'); } if (!this.temMundo) return;
    // golpes do quadro
    for (const g of golpes.splice(0)) this.#para(g.c.rd.dono, { t: 'golpe', a: g.c.rd.id, d: Math.round(g.d), de: g.de.rd?.id ?? 0, l: g.lado, g: g.garra ? 1 : 0 });
    if ((this.tv += dt) < PASSO) return; this.tv = Math.min(this.tv - PASSO, PASSO); this.quadro = (this.quadro ?? 0) + 1;
    // quem é daqui: registra os novos e avisa quem sumiu
    const L = (this.L_ ??= []); L.length = 0; if (this.eu) L.push(this.eu); for (const A of [f.npcs, f.oncas, f.gigantes]) for (const c of A) if (!c.fantoche && c !== this.eu) L.push(c); const novas = []; for (const c of L) { if (!c.rd) this.#registra(c); else if (c.anim.rdConta !== c.rd) this.#conta(c); if (!c.rd.ass || this.quadro % 15 === c.rd.id % 15) { const a = this.#assina(c); if (a !== c.rd.ass) { c.rd.ass = a; novas.push(this.#ficha(c)); } } }
    if (novas.length) for (let i = 0; i < novas.length; i += 12) { const s = JSON.stringify({ t: 'fichas', L: novas.slice(i, i + 12) }); for (const [, e] of this.elos) if (!this.anfitriao || e.pronto) e.manda(s); }
    if (this.quadro % 6 === 0) { const S = new Set(L), F = []; for (const [i, c] of this.ents) if (!c.fantoche && !S.has(c)) { this.ents.delete(i); delete c.rd; F.push(i); } if (F.length) this.#diz({ t: 'fora', L: F }); }
    const ms = Math.round(agora() * 1000) >>> 0; if (!this.anfitriao) { this.#envia(this.elos.get(0), L, ms); return; } for (const [pid, e] of this.elos) if (e.pronto) this.#envia(e, L, ms, pid);
    if (!this.j.vis?.ativo && (this.tt -= PASSO) < 0) { /* no visualizador o relógio daqui é de mentira */ this.tt = 3; const T = this.j.tempo; this.#diz({ t: 'tempo', dia: T.dia, h: +T.h.toFixed(3), caiu: !!f.mundo.titan.caiu }); }
  }
  /** ao anfitrião vai tudo o que é meu; ao convidado, o que está perto dele a cada passo e o resto de tempos em tempos */
  #envia(elo, L, ms, pid = -1) {
    if (!elo) return; const J = pid >= 0 ? [...this.ents.values()].find((c) => c.rd.dono === pid && c.pessoa)?.e : null, E = pid >= 0 ? this.ents.values() : L, S = (this.S_ ??= []); S.length = 0; for (const c of E) { if (pid >= 0) { if (c.rd.dono === pid) continue; if (!c.pessoa && c !== this.eu) { const d = J ? Math.hypot(c.e.x - J.x, c.e.z - J.z) : 999; if (d > 130 ? (c.rd.id + this.quadro) % 24 : d > 60 && (c.rd.id + this.quadro) & 1) continue; } } S.push(c); }
    const N = 700; for (let i = 0; i < S.length || i === 0; i += N) { const Q = S.slice(i, i + N), b = new ArrayBuffer(6 + Q.length * REG), v = new DataView(b); v.setUint8(0, 1); v.setUint32(2, ms); Q.forEach((c, k) => { const o = 6 + k * REG; if (c.fantoche && c.rd.raw) new Uint8Array(b, o, REG).set(c.rd.raw); else this.#grava(v, o, c); }); elo.manda(b); }
    if (pid < 0) return; const M = this.f.manadas.manadas, G = M.map((g, i) => [g, i]).filter(([g, i]) => { const d = J ? Math.hypot(g.x - J.x, g.z - J.z) : 999; return d < 190 ? !((this.quadro + i) & 1) : (this.quadro + i) % 30 === 0; }); if (!G.length) return; const tam = G.reduce((s, [g]) => s + 6 + 7 * g.L.length, 6), b = new ArrayBuffer(tam), v = new DataView(b); v.setUint8(0, 2); v.setUint32(2, ms); let o = 6; for (const [g, i] of G) { v.setUint8(o, i); v.setUint8(o + 1, Math.max(0, EM.indexOf(g.estado)) | g.L.length << 3); v.setUint16(o + 2, clamp((g.x - X0) * 32, 0, 65535)); v.setUint16(o + 4, clamp((g.z - Z0) * 32, 0, 65535)); o += 6; for (const a of g.L) { v.setUint16(o, clamp((a.e.x - X0) * 32, 0, 65535)); v.setUint16(o + 2, clamp((a.e.z - Z0) * 32, 0, 65535)); v.setUint8(o + 4, Math.round(((a.e.rumo % PI2) + PI2) % PI2 / PI2 * 256) & 255); v.setInt8(o + 5, clamp(Math.round(a.e.vel * 8), -127, 127)); v.setUint8(o + 6, a.fora ? 255 : a.vivo ? Math.max(1, Math.round(254 * a.hp / a.hpMax)) : 0); o += 7; } } elo.manda(b);
  }
  /** amigos no mundo, para a tela e o mapa */
  get amigos() { return [...this.ents.values()].filter((c) => c.pessoa).map((c) => ({ c, ...c.pessoa, x: c.e.x, z: c.e.z, hp: c.vivo ? c.hp / c.hpMax : 0, fala: this.falas.get(c.pessoa.pid)?.t > this.t ? this.falas.get(c.pessoa.pid).texto : '' })); }
}
