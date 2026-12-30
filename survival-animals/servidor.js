// Servidor local simples, sem dependências: node servidor.js [porta]
// Além de entregar os arquivos do jogo, junta os jogadores da mesma rede: as salas do multiplayer passam por aqui (WebSocket em /sala).
import http from 'node:http'; import { createReadStream, statSync } from 'node:fs'; import { networkInterfaces } from 'node:os'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
const RAIZ = fileURLToPath(new URL('.', import.meta.url)), PORTA = +(process.argv[2] || process.env.PORT || 8080);
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };
const ENDERECOS = () => Object.values(networkInterfaces()).flat().filter((l) => l && l.family === 'IPv4' && !l.internal).map((l) => `http://${l.address}:${PORTA}`);
const servidor = http.createServer((req, res) => {
  let cam; try { cam = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
  const arq = join(RAIZ, cam.endsWith(sep) || cam.endsWith('/') ? cam + 'index.html' : cam); if (!arq.startsWith(RAIZ) || cam.split(/[\\/]/).some((p) => p.startsWith('.'))) { res.writeHead(403).end('Acesso negado'); return; }
  try { const s = statSync(arq); if (!s.isFile()) throw 0; res.writeHead(200, { 'Content-Type': TIPO[extname(arq).toLowerCase()] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache' }); if (req.method === 'HEAD') res.end(); else createReadStream(arq).pipe(res); } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Arquivo não encontrado'); }
});

// ------------------------------------------------------------------ salas: cada sala tem um anfitrião e até três convidados; o servidor só repassa
const MAX = 1 << 20, clientes = new Set(), salas = new Map(); let serie = 0;
const lista = () => [...salas.values()].map((s) => ({ id: s.id, nome: s.nome, n: s.n, max: s.max }));
/** um cliente WebSocket (RFC 6455), só com o necessário */
class Cliente {
  constructor(s) { this.s = s; this.buf = Buffer.alloc(0); this.partes = []; this.sala = null; this.vivo = true; s.setNoDelay(true); s.on('data', (d) => { this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; try { while (this.#quadro()); } catch { this.fecha(); } }); s.on('close', () => this.fim()); s.on('error', () => this.fim()); clientes.add(this); this.diz({ t: 'ola', enderecos: ENDERECOS(), salas: lista() }); }
  #quadro() {
    const b = this.buf; if (b.length < 2) return false; let n = b[1] & 127, i = 2; if (n === 126) { if (b.length < 4) return false; n = b.readUInt16BE(2); i = 4; } else if (n === 127) { if (b.length < 10) return false; n = Number(b.readBigUInt64BE(2)); i = 10; } if (n > MAX) throw new Error('grande demais'); const m = b[1] & 128 ? 4 : 0; if (b.length < i + m + n) return false;
    const d = Buffer.from(b.subarray(i + m, i + m + n)); if (m) for (let k = 0; k < n; k++) d[k] ^= b[i + (k & 3)]; this.buf = b.subarray(i + m + n); const op = b[0] & 15; this.vivo = true;
    if (op === 8) { this.fecha(); return false; } if (op === 9) { this.#manda(d, 10); return true; } if (op === 10) return true; if (op) { this.op = op; this.partes = [d]; } else this.partes.push(d); if (this.partes.reduce((a, p) => a + p.length, 0) > MAX) throw new Error('grande demais'); if (b[0] & 128) { const t = Buffer.concat(this.partes); this.partes = []; if (this.op === 1) this.ordem(JSON.parse(t.toString('utf8'))); else this.repassa(t); } return true;
  }
  #manda(d, op) { if (this.s.destroyed) return; const n = d.length, c = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : (() => { const h = Buffer.alloc(10); h[0] = 128 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); return h; })(); this.s.write(c); this.s.write(d); }
  diz(o) { this.#manda(Buffer.from(JSON.stringify(o)), 1); }
  ping() { if (!this.vivo) return this.fecha(); this.vivo = false; this.#manda(Buffer.alloc(0), 9); }
  /** [destino, tipo, conteúdo] → troca o destino pelo remetente e entrega; posições não esperam quem está lento */
  repassa(d) { const s = this.sala; if (!s || d.length < 2) return; const de = s.dono === this ? 0 : this.id, para = s.dono === this ? s.gente.get(d[0]) : s.dono; if (!para || (!d[1] && para.s.writableLength > 262144)) return; d[0] = de; para.#manda(d, 2); }
  ordem(m) {
    if (m.t === 'cria') { this.deixa(); this.sala = { id: ++serie, nome: String(m.nome ?? 'Sala').slice(0, 24), dono: this, gente: new Map(), n: 1, max: 4 }; salas.set(this.sala.id, this.sala); avisa(); }
    else if (m.t === 'entra') { this.deixa(); const s = salas.get(m.sala); if (!s) return this.diz({ t: 'nao', motivo: 'Esta sala já foi fechada.' }); let id = 1; while (s.gente.has(id)) id++; if (id >= s.max) return this.diz({ t: 'nao', motivo: 'Esta sala está cheia.' }); this.id = id; this.sala = s; s.gente.set(id, this); s.n = 1 + s.gente.size; this.diz({ t: 'entrou' }); s.dono.diz({ t: 'chegou', id }); avisa(); }
    else if (m.t === 'solta' && this.sala) { if (this.sala.dono === this) this.sala.gente.get(m.id)?.deixa(true); else this.deixa(); } else if (m.t === 'sai') this.deixa();
  }
  deixa(avisado) { const s = this.sala; if (!s) return; this.sala = null; if (s.dono === this) { salas.delete(s.id); for (const c of s.gente.values()) { c.sala = null; c.diz({ t: 'saiu', id: 0 }); } } else { s.gente.delete(this.id); s.n = 1 + s.gente.size; if (avisado) this.diz({ t: 'saiu', id: 0 }); else s.dono.diz({ t: 'saiu', id: this.id }); } avisa(); }
  fecha() { this.s.end(); this.fim(); }
  fim() { if (!clientes.delete(this)) return; this.deixa(); this.s.destroy(); }
}
const avisa = () => { const L = lista(); for (const c of clientes) if (!c.sala) c.diz({ t: 'salas', salas: L }); };
setInterval(() => { for (const c of clientes) c.ping(); }, 15000).unref();
servidor.on('upgrade', (req, s) => {
  const k = req.headers['sec-websocket-key'], o = req.headers.origin; let mesma = true; try { mesma = !o || new URL(o).host === req.headers.host; } catch { mesma = false; } if (!k || new URL(req.url, 'http://x').pathname !== '/sala' || !mesma || clientes.size > 40) { s.destroy(); return; } // só páginas deste mesmo endereço
  s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`); new Cliente(s);
});
servidor.listen(PORTA, () => { console.log(`\nSURVIVAL ANIMALS 1.5\n\n  Neste computador:  http://localhost:${PORTA}`); for (const e of ENDERECOS()) console.log(`  No celular (mesma rede Wi-Fi):  ${e}`); console.log('\nPara jogar com amigos, cada um abre esse endereço e toca em "Jogar com amigos".\nCtrl+C encerra.\n'); });
