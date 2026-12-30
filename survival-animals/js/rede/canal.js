// Ligações entre os aparelhos do multiplayer local. Um "elo" é um caminho entre o anfitrião e um convidado, com duas vias: firme (chega sempre e
// em ordem) e solta (posições: se uma se perde, a próxima já resolve). Há três tipos, todos dentro da rede de casa:
//   · código/QR: WebRTC direto entre os aparelhos, sem servidor nenhum; convite e resposta cabem em um código curto;
//   · servidor.js: quem abre o jogo pelo endereço do computador vê as salas da rede e entra com um toque;
//   · janelas do mesmo navegador, usada nos testes.
// Nada passa pela internet: não há servidor STUN ou TURN, só endereços da própria rede.
const MSG_MAX = 15000;

class Elo {
  constructor() { this.aberto = false; this.aoReceber = null; this.aoAbrir = null; this.aoFechar = null; this.fila = []; }
  _abre() { if (this.aberto || this.morto) return; this.aberto = true; this.aoAbrir?.(); }
  /** o que chegar antes de alguém escutar fica guardado */
  _chega(d) { if (this.aoReceber) this.aoReceber(d); else this.fila.push(d); }
  escuta(fn) { this.aoReceber = fn; for (const d of this.fila.splice(0)) fn(d); }
  fecha() { if (this.morto) return; this.morto = true; this.aberto = false; this._fecha?.(); this.aoFechar?.(); }
}

// ------------------------------------------------------------------ código curto: só o que muda no SDP de um canal de dados
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** `tipo`: 'C' convite do anfitrião, 'R' resposta do convidado */
export function encurta(sdp, tipo) {
  const um = (re) => sdp.match(re)?.[1].trim() ?? '', uf = um(/a=ice-ufrag:(.+)/), pw = um(/a=ice-pwd:(.+)/), fp = um(/a=fingerprint:sha-256 (.+)/i).split(':').map((h) => parseInt(h, 16)), txt = (s) => [s.length, ...[...s].map((c) => c.charCodeAt(0))], C = [];
  for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)) { const p = +m[2], v4 = m[1].match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/), md = m[1].match(/^([0-9a-f-]{36})\.local$/i); if (v4 && v4[1] !== '127') C.push([0, ...v4.slice(1).map(Number), p >> 8, p & 255]); else if (md) C.push([1, ...md[1].replace(/-/g, '').match(/../g).map((h) => parseInt(h, 16)), p >> 8, p & 255]); }
  if (!uf || fp.length !== 32 || !C.length) throw new Error('Este aparelho não está em uma rede Wi-Fi. Ligue o Wi-Fi ou o ponto de acesso e tente de novo.'); const L = C.slice(0, 5), B = [...txt(uf), ...txt(pw), ...fp, L.length, ...L.flat()]; return `SA${tipo}` + b64(new Uint8Array([...B, B.reduce((a, b) => (a * 31 + b) & 255, 7)]));
}
export function alonga(cod, tipo) {
  const s = (cod.match(/SA[CR][\w-]{60,}/) ?? [])[0]; if (!s) throw new Error('Este código não é do Survival Animals. Copie o código inteiro.'); if (s[2] !== tipo) throw new Error(tipo === 'C' ? 'Este é um código de resposta. Peça o convite a quem criou a sala.' : 'Este é um código de convite. Aqui entra a resposta do seu amigo.');
  let u; try { u = de64(s.slice(3)); if (u.slice(0, -1).reduce((a, b) => (a * 31 + b) & 255, 7) !== u.at(-1)) throw 0; } catch { throw new Error('O código está incompleto. Copie de novo.'); } let i = 0; const txt = () => { const n = u[i++]; const t = String.fromCharCode(...u.slice(i, i + n)); i += n; return t; }, uf = txt(), pw = txt(), hx = (a) => [...a].map((b) => b.toString(16).padStart(2, '0')), fp = hx(u.slice(i, i + 32)).join(':').toUpperCase(); i += 32; const n = u[i++], L = [];
  for (let k = 0; k < n; k++) { const t = u[i++]; let h; if (t === 0) { h = u.slice(i, i + 4).join('.'); i += 4; } else { const q = hx(u.slice(i, i + 16)).join(''); h = `${q.slice(0, 8)}-${q.slice(8, 12)}-${q.slice(12, 16)}-${q.slice(16, 20)}-${q.slice(20)}.local`; i += 16; } const p = u[i] * 256 + u[i + 1]; i += 2; L.push(`a=candidate:${k + 1} 1 udp ${2113937151 - k * 512} ${h} ${p} typ host`); } if (!uf || !pw || fp.length !== 95 || !L.length) throw new Error('O código está incompleto. Copie de novo.');
  return ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...L, 'a=end-of-candidates', `a=ice-ufrag:${uf}`, `a=ice-pwd:${pw}`, `a=fingerprint:sha-256 ${fp}`, `a=setup:${tipo === 'C' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
}

/** WebRTC com sinalização por código */
export class EloCodigo extends Elo {
  constructor() {
    super(); if (typeof RTCPeerConnection === 'undefined') throw new Error('Este navegador não permite a ligação direta. Atualize o Chrome.'); const p = (this.pc = new RTCPeerConnection({ iceServers: [] })); p.onconnectionstatechange = () => { if (['failed', 'closed'].includes(p.connectionState)) this.fecha(); else if (p.connectionState === 'disconnected') { clearTimeout(this._cai); this._cai = setTimeout(() => p.connectionState !== 'connected' && this.fecha(), 9000); } };
    this.firme = p.createDataChannel('firme', { negotiated: true, id: 1 }); this.solto = p.createDataChannel('solto', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); let n = 0; for (const c of [this.firme, this.solto]) { c.binaryType = 'arraybuffer'; c.onopen = () => { if (++n === 2) this._abre(); }; c.onmessage = (e) => this.#recebe(e.data); c.onclose = () => this.fecha(); }
  }
  /** mensagens grandes vão em pedaços: "\u0001" quer dizer que ainda há mais */
  #recebe(d) { if (typeof d !== 'string') return this._chega(d); if (d[0] === '\u0001') { this._pt = (this._pt ?? '') + d.slice(1); return; } if (this._pt) { d = this._pt + d; this._pt = ''; } this._chega(d); }
  manda(d) { if (!this.aberto) return; try { if (typeof d === 'string') { let i = 0; for (; d.length - i > MSG_MAX; i += MSG_MAX) this.firme.send('\u0001' + d.slice(i, i + MSG_MAX)); this.firme.send(d.slice(i)); } else if (this.solto.bufferedAmount < 65536) this.solto.send(d); } catch { this.fecha(); } }
  async #junta() { const p = this.pc; if (p.iceGatheringState !== 'complete') await new Promise((r) => { const t = setTimeout(r, 3000); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); return p.localDescription.sdp; }
  /** anfitrião: cria o convite */
  async convida() { await this.pc.setLocalDescription(await this.pc.createOffer()); return encurta(await this.#junta(), 'C'); }
  /** convidado: lê o convite e devolve a resposta */
  async responde(cod) { await this.pc.setRemoteDescription({ type: 'offer', sdp: alonga(cod, 'C') }); await this.pc.setLocalDescription(await this.pc.createAnswer()); return encurta(await this.#junta(), 'R'); }
  /** anfitrião: lê a resposta; a ligação se completa sozinha */
  async conclui(cod) { await this.pc.setRemoteDescription({ type: 'answer', sdp: alonga(cod, 'R') }); }
  _fecha() { clearTimeout(this._cai); try { this.pc.close(); } catch {} }
}

// ------------------------------------------------------------------ salas do servidor.js
class EloServidor extends Elo { constructor(S, id) { super(); this.S = S; this.id = id; this.aberto = true; } manda(d) { this.S._manda(this.id, d); } _fecha() { this.S._solta(this.id); } }
/** conversa com o servidor local: lista as salas da rede, cria e entra */
export class Servidor {
  /** devolve null se esta página não veio de um servidor.js com salas */
  static async procura() {
    if (!/^https?:$/.test(location.protocol)) return null; return new Promise((ok) => { let ws; const fim = (v) => { clearTimeout(t); ok(v); }, t = setTimeout(() => { fim(null); try { ws?.close(); } catch {} }, 1800); try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/sala`); } catch { return fim(null); } ws.binaryType = 'arraybuffer'; ws.onerror = () => fim(null); ws.onclose = () => fim(null); ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return fim(null); } if (m.t !== 'ola') return fim(null); const S = new Servidor(ws, m); fim(S); }; });
  }
  constructor(ws, ola) { this.ws = ws; this.enderecos = ola.enderecos ?? []; this.salas = ola.salas ?? []; this.elos = new Map(); this.aoMudar = null; this.aoChegar = null; ws.onmessage = (e) => this.#recebe(e.data); ws.onclose = () => { for (const e of [...this.elos.values()]) e.fecha(); this.morto = true; this.aoCair?.(); }; }
  #diz(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  #recebe(d) {
    if (typeof d !== 'string') { const u = new Uint8Array(d), e = this.elos.get(u[0]); if (!e) return; e._chega(u[1] ? new TextDecoder().decode(u.subarray(2)) : d.slice(2)); return; }
    const m = JSON.parse(d); if (m.t === 'salas') { this.salas = m.salas; this.aoMudar?.(m.salas); } else if (m.t === 'chegou') { const e = new EloServidor(this, m.id); this.elos.set(m.id, e); this.aoChegar?.(e); } else if (m.t === 'saiu') this.elos.get(m.id)?.fecha(); else if (m.t === 'entrou') { const e = new EloServidor(this, 0); this.elos.set(0, e); this._ok?.(e); } else if (m.t === 'nao') this._no?.(new Error(m.motivo));
  }
  /** binário: [para quem, texto ou posições, conteúdo] */
  _manda(id, d) { if (this.ws.readyState !== 1) return; const s = typeof d === 'string'; if (!s && this.ws.bufferedAmount > 131072) return; const c = s ? new TextEncoder().encode(d) : new Uint8Array(d), u = new Uint8Array(c.length + 2); u[0] = id; u[1] = s ? 1 : 0; u.set(c, 2); this.ws.send(u); }
  _solta(id) { this.elos.delete(id); this.#diz({ t: 'solta', id }); }
  cria(nome) { this.#diz({ t: 'cria', nome }); }
  tranca(n, max) { this.#diz({ t: 'lotacao', n, max }); }
  entra(sala) { return new Promise((ok, no) => { this._ok = ok; this._no = no; this.#diz({ t: 'entra', sala }); setTimeout(() => no(new Error('A sala não respondeu.')), 6000); }); }
  sai() { this.#diz({ t: 'sai' }); for (const e of [...this.elos.values()]) e.fecha(); }
  fecha() { this.sai(); try { this.ws.close(); } catch {} }
}

/** duas janelas do mesmo navegador (testes) */
export class EloAba extends Elo {
  constructor(sala, eu, outro) { super(); this.eu = eu; this.outro = outro; const c = (this.c = new BroadcastChannel('survival-animals:' + sala)); c.onmessage = (e) => { const m = e.data; if (m.para !== eu || (m.de !== outro && outro !== null)) return; if (this.outro === null) this.outro = m.de; if (m.oi) { if (!this.aberto) { this._abre(); c.postMessage({ de: eu, para: this.outro, oi: 1 }); } return; } if (m.tchau) return this.fecha(); this._chega(m.d); }; if (outro !== null) c.postMessage({ de: eu, para: outro, oi: 1 }); }
  manda(d) { if (this.aberto) this.c.postMessage({ de: this.eu, para: this.outro, d }); }
  _fecha() { try { this.c.postMessage({ de: this.eu, para: this.outro, tchau: 1 }); this.c.close(); } catch {} }
}
