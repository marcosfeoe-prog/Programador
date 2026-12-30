// Telas do multiplayer local: criar ou entrar em uma sala, convite por QR code ou por texto, jogadores da sala, amigos na tela do jogo e recados.
import { EloCodigo, Servidor } from './canal.js';
import { desenhaQR } from './qr.js';
import { CORES, MAX_JOG, RECADOS } from './rede.js';

const $ = (s) => document.querySelector(s);
/** cria um elemento: h('button.principal', { onclick }, 'texto', filho…) */
function h(sel, op = {}, ...filhos) { const [t, ...c] = sel.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); if (t === 'button') e.type = 'button'; for (const k in op) if (k.startsWith('on')) e.addEventListener(k.slice(2), op[k]); else if (k in e && k !== 'list') e[k] = op[k]; else e.setAttribute(k, op[k]); e.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false)); return e; }

export class Sala {
  constructor(rede, est, salva, cb) { this.r = rede; this.est = est; this.salva = salva; this.cb = cb; this.sv = null; this.vista = 'inicio'; $('#sa-volta').addEventListener('click', () => this.#volta()); $('#amigos').addEventListener('click', () => cb.recados()); }
  get aberta() { return !$('#sala').classList.contains('oculto'); }
  abre() { $('#sala').classList.remove('oculto'); this.vai(this.r.ativa ? 'sala' : 'inicio'); if (!this.sv) this.#acha(); }
  fecha() { this.#paraCamera(); $('#sala').classList.add('oculto'); }
  /** esta página veio de um servidor.js? Então as salas da rede aparecem sozinhas */
  async #acha() { if (this.achando) return; this.achando = true; const S = (this.sv = await Servidor.procura()); this.achando = false; if (!S) return; S.aoMudar = () => this.vista === 'inicio' && this.pinta(); S.aoCair = () => { this.sv = null; if (this.vista === 'inicio') this.pinta(); }; S.aoChegar = (e) => this.r.anfitriao ? this.r.recebe(e) : e.fecha(); if (this.r.anfitriao) S.cria(this.r.nome); this.pinta(); }
  get nome() { return (this.est.nome ?? '').trim() || 'Jogador'; }
  vai(v) { this.#paraCamera(); this.vista = v; this.erro = ''; this.pinta(); }
  #volta() { if (this.vista === 'convite' || this.vista === 'camera') { this.elo?.fecha(); this.elo = null; return this.vai(this.r.ativa ? 'sala' : 'inicio'); } if (this.vista === 'entrar') { this.elo?.fecha(); this.elo = null; return this.vai('inicio'); } this.fecha(); }
  #falha(e) { this.erro = e?.message ?? String(e); this.pinta(); }

  pinta() {
    if (!this.aberta) return; const c = $('#sa-corpo'), T = { inicio: 'Jogar com amigos', sala: this.r.anfitriao ? 'Sua sala' : `Sala de ${this.r.jogs.get(0)?.nome ?? ''}`, convite: 'Convidar um amigo', entrar: 'Entrar em uma sala', camera: 'Aponte para o QR code' }; $('#sa-titulo').textContent = T[this.vista]; const foco = document.activeElement?.id; c.replaceChildren(...this['_' + this.vista]().filter(Boolean), ...(this.erro ? [h('p.erro-sala', { role: 'alert' }, this.erro)] : [])); if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
  }
  _inicio() {
    const nome = h('input', { id: 'sa-nome', maxLength: 16, value: this.est.nome ?? '', placeholder: 'Seu nome', autocomplete: 'off', oninput: (e) => { this.est.nome = e.target.value; this.salva(); } }), L = this.sv?.salas ?? [];
    return [h('label.campo', {}, h('span', {}, 'Como seus amigos vão ver você'), nome), this.sv && h('div.salas', {}, h('h3', {}, 'Salas nesta rede'), ...(L.length ? L.map((s) => h('button.linha-sala', { disabled: s.n >= s.max, onclick: () => this.#entraServidor(s.id) }, h('b', {}, `Sala de ${s.nome}`), h('span', {}, s.n >= s.max ? 'cheia' : `${s.n} de ${s.max}`))) : [h('p', {}, 'Nenhuma ainda. Crie uma ou espere: ela aparece aqui sozinha.')])),
      h('div.duas', {}, h('button.principal', { id: 'sa-cria', onclick: () => this.#cria() }, 'Criar sala'), h('button', { id: 'sa-entra', onclick: () => this.vai('entrar') }, 'Entrar com código')), h('p.nota', {}, `Até ${MAX_JOG} jogadores, cada um no seu aparelho, todos no mesmo Wi-Fi ou no ponto de acesso de um dos celulares. Não usa internet.`)];
  }
  #cria() { this.r.cria(this.nome); this.r.regras(this.cb.modo(), this.est.duelo ?? true); this.sv?.cria(this.nome); this.vai('sala'); this.cb.mudou(); }
  async #entraServidor(id) { try { const e = await this.sv.entra(id); this.r.entra(e, this.nome); this.vai('sala'); this.cb.mudou(); } catch (e) { this.#falha(e); } }
  _sala() {
    const r = this.r, eu = r.anfitriao, J = [...r.jogs.values()].sort((a, b) => a.pid - b.pid), vagas = MAX_JOG - J.length; if (!r.ativa) { this.vista = 'inicio'; return this._inicio(); }
    return [h('ul.jogadores', {}, ...J.map((p) => h('li', {}, h('i', { style: `background:${p.cor}` }), h('b', {}, p.nome + (p.pid === r.pid ? ' (você)' : '')), h('span', {}, p.animal || (p.pid === 0 ? 'anfitrião' : 'escolhendo o animal')))), ...(vagas > 0 ? [h('li.vaga', {}, h('i'), h('span', {}, vagas === 1 ? 'Falta 1 lugar' : `Faltam ${vagas} lugares`))] : [])),
      eu && this.sv && h('p.nota', {}, 'No outro aparelho, abra ', h('b.ende', {}, this.sv.enderecos[0] ?? location.origin), ' e toque em Jogar com amigos: esta sala aparece lá.'), eu && vagas > 0 && h('button', { id: 'sa-convida', onclick: () => this.#convida() }, this.sv ? 'Convidar por código' : 'Convidar um amigo'),
      eu && h('div.regras', {}, h('div.opcoes', { role: 'group', 'aria-label': 'Modo de jogo' }, ...[['sobrevivencia', 'Sobrevivência'], ['roleplay', 'Roleplay']].map(([id, n]) => h('button', { disabled: r.temMundo && r.modo !== id, 'aria-pressed': r.modo === id, onclick: () => { r.regras(id, r.duelo); this.cb.mudou(); this.pinta(); } }, n))), h('label.chave', {}, h('span', {}, 'Amigos podem se atacar', h('small', {}, 'Desligado, mordidas e garras não ferem os jogadores')), h('input', { type: 'checkbox', checked: r.duelo, onchange: (e) => { this.est.duelo = e.target.checked; this.salva(); r.regras(r.modo, e.target.checked); } }))),
      !eu && h('p.nota', {}, `${r.modo === 'roleplay' ? 'Roleplay' : 'Sobrevivência'} · ${r.duelo ? 'os jogadores podem se atacar' : 'os jogadores não se ferem'}. ${r.temMundo ? 'O mundo está aberto.' : 'O anfitrião ainda não entrou no mundo.'}`),
      h('div.duas', {}, h('button.principal', { id: 'sa-vai', onclick: () => { this.fecha(); this.cb.comeca(); } }, this.cb.jogando() ? 'Voltar ao jogo' : 'Escolher o animal'), h('button', { onclick: () => { r.sai(); this.sv?.sai(); this.vai('inicio'); } }, eu ? 'Fechar a sala' : 'Sair da sala'))];
  }
  /** código para mostrar: QR grande, texto e botões de copiar e enviar */
  #codigo(cod, texto, antes, depois) { const cv = h('canvas', { 'aria-label': 'QR code' }); desenhaQR(cv, cod); const b = h('button', { onclick: async () => { try { await navigator.clipboard.writeText(cod); b.textContent = 'Copiado'; } catch { campo.select(); document.execCommand?.('copy'); b.textContent = 'Selecionado'; } } }, 'Copiar código'), campo = h('textarea', { readOnly: true, rows: 3, value: cod, 'aria-label': 'Código' }); campo.addEventListener('focus', () => campo.select()); return h('div.codigo', {}, cv, h('div', {}, ...antes, campo, h('div.duas', {}, b, navigator.share && h('button', { onclick: () => navigator.share({ text: `${texto}\n${cod}` }).catch(() => {}) }, 'Enviar')), depois)); }
  /** campo para receber o código do outro: câmera ou texto */
  #recebe(rotulo, fn) { const t = h('textarea', { id: 'sa-cole', rows: 2, placeholder: 'Cole o código aqui', autocomplete: 'off', spellcheck: false }), usa = async () => { const v = t.value.trim(); if (!v) return this.#falha('Cole o código primeiro, ou leia o QR code com a câmera.'); try { await fn(v); } catch (e) { this.#falha(e); } }; return h('div.recebe', {}, h('h3', {}, rotulo), h('div.duas', {}, 'BarcodeDetector' in globalThis && navigator.mediaDevices?.getUserMedia && h('button.principal', { onclick: () => this.#camera(fn) }, 'Ler QR code'), t, h('button', { id: 'sa-usa', onclick: usa }, 'Usar código'))); }
  async #convida() { this.elo?.fecha(); this.cod = null; this.vai('convite'); try { const e = (this.elo = new EloCodigo()); e.aoAbrir = () => { this.elo = null; this.r.recebe(e); this.vai('sala'); }; this.cod = await e.convida(); this.pinta(); } catch (e) { this.#falha(e); } }
  _convite() { if (!this.cod) return [!this.erro && h('p.nota', {}, 'Preparando o convite…')]; return [this.#codigo(this.cod, 'Venha jogar Survival Animals comigo! Abra o jogo, toque em Jogar com amigos, Entrar com código, e cole:', [h('h3', {}, '1. Mostre este código ao seu amigo'), h('p.nota', {}, 'No aparelho dele: Jogar com amigos, Entrar com código. Se preferir, copie e envie o texto.')], this.#recebe('2. Leia a resposta que aparece no aparelho dele', async (v) => { await this.elo.conclui(v); this.erro = 'Ligando os aparelhos…'; this.pinta(); const e = this.elo; setTimeout(() => { if (e && !e.aberto && this.elo === e && this.vista === 'convite') this.#falha('Os aparelhos não se encontraram. Confira se os dois estão no mesmo Wi-Fi e faça um convite novo.'); }, 12000); }))]; }
  _entrar() { if (this.resp) return [this.#codigo(this.resp, 'Minha resposta para a sala do Survival Animals:', [h('h3', {}, 'Mostre esta resposta a quem criou a sala'), h('p.nota', {}, 'Quando ele ler o código, a sala abre aqui sozinha.')])]; return [this.#recebe('Leia o convite de quem criou a sala', async (v) => { this.elo?.fecha(); const e = (this.elo = new EloCodigo()); e.aoAbrir = () => { this.elo = this.resp = null; this.r.entra(e, this.nome); this.vai('sala'); this.cb.mudou(); }; this.resp = await e.responde(v); this.erro = ''; this.pinta(); })]; }
  async #camera(fn) { const volta = this.vista; this.vai('camera'); try { const s = (this.fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })), v = $('#sala video'), D = new BarcodeDetector({ formats: ['qr_code'] }); if (!v) return this.#paraCamera(); v.srcObject = s; await v.play(); this.elo_ = this.elo; const le = async () => { if (this.fluxo !== s) return; try { const [q] = await D.detect(v); if (q?.rawValue) { this.#paraCamera(); this.vista = volta; this.erro = ''; navigator.vibrate?.(60); try { await fn(q.rawValue); } catch (e) { this.#falha(e); } return this.pinta(); } } catch {} setTimeout(le, 180); }; le(); } catch { this.vista = volta; this.#falha('A câmera não abriu. Permita o uso dela ou cole o código.'); } }
  _camera() { return [h('video', { playsInline: true, muted: true })]; }
  #paraCamera() { this.fluxo?.getTracks().forEach((t) => t.stop()); this.fluxo = null; }

  /** amigos na tela do jogo: cor, nome, distância e direção */
  hud(dt, eu, yaw) {
    if ((this.th = (this.th ?? 0) - dt) > 0) return; this.th = 0.2; const el = $('#amigos'), A = this.r.ativa && eu ? this.r.amigos : []; el.classList.toggle('oculto', !A.length); if (!A.length) return; while (el.children.length > A.length) el.lastChild.remove(); while (el.children.length < A.length) el.append(h('div', {}, h('i'), h('b'), h('span'), h('em')));
    A.sort((a, b) => a.pid - b.pid).forEach((a, i) => { const [c, n, d, s] = el.children[i].children, q = Math.hypot(a.x - eu.x, a.z - eu.z), t = a.hp <= 0 ? 'derrotado' : `${Math.round(q)} m`; c.style.background = a.cor; if (n.textContent !== a.nome) n.textContent = a.nome; if (d.textContent !== t) d.textContent = t; s.style.transform = `rotate(${(yaw - Math.atan2(a.x - eu.x, a.z - eu.z)).toFixed(2)}rad)`; });
  }
}
export { CORES, RECADOS };
