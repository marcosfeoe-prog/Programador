// Presets, detecção do aparelho e resolução adaptativa.
import { QUALIDADES } from '../config.js';
import { clamp } from './util.js';

export function detecta(gl) {
  let nome = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); nome = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch {}
  const movel = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent), mem = navigator.deviceMemory ?? 4, nuc = navigator.hardwareConcurrency ?? 4;
  if (/swiftshader|llvmpipe|software|basic render/i.test(nome)) return { nome, movel, q: 'baixa' };
  if (!movel) return { nome, movel, q: /Intel(?!.*Arc)|UHD|HD Graphics|Mali|Adreno/i.test(nome) ? 'media' : 'alta' };
  // celulares intermediários (ex.: Moto G54 5G — PowerVR BXM-8-256) começam na Média com resolução adaptativa
  const fraca = /Mali-(G5[0-2]|T|4)|Adreno \(TM\) (3|4|5|60|61[0-3])|PowerVR.*(GE|SGX|GX|Rogue G)/i.test(nome) || mem <= 3 || nuc <= 4; const forte = /Adreno \(TM\) (7[3-9]|8)|Mali-G7[1-9]\d|Immortalis|Apple A1[5-9]/i.test(nome) && mem >= 8;
  return { nome, movel, q: fraca ? 'baixa' : forte ? 'alta' : 'media' };
}

export class Qualidade {
  constructor(renderer) { this.r = renderer; this.id = 'media'; this.escala = 1; this.auto = true; this.fps = 60; this.ms = 16.7; this.t = 0; this.n = 0; this.ruim = 0; this.boa = 0; this.aquec = 3; this.hist = []; this.alvo = 30; }
  get q() { return QUALIDADES[this.id]; }
  define(id) { this.id = id; this.escala = 1; this.ruim = this.boa = 0; this.aquec = 3; this.dimensiona(); }
  dimensiona() { const W = innerWidth, H = innerHeight, q = this.q, menor = Math.min(W, H), dpr = Math.min(devicePixelRatio || 1, q.alturaMax / menor), pr = Math.max(0.4, dpr * this.escala); this.r.setPixelRatio(pr); this.r.setSize(W, H, false); this.larg = Math.floor(W * pr); this.alt = Math.floor(H * pr); this.aoMudar?.(W, H, this.larg, this.alt); }
  /** chamado a cada quadro com o intervalo real; ajusta a resolução para manter a fluidez */
  mede(dt) {
    this.t += dt; this.n++; if (this.t < 0.5) return false; const f = this.n / this.t; this.fps = f; this.ms = 1000 / f; this.hist.push(f); if (this.hist.length > 120) this.hist.shift(); const T = this.t; this.t = this.n = 0; if (!this.auto) return true; if (this.aquec > 0) { this.aquec -= T; return true; }
    const q = this.q, piso = this.alvo + 4; if (f < piso) { this.ruim += T; this.boa = 0; } else if (f > this.alvo + 20) { this.boa += T; this.ruim = 0; } else { this.ruim = Math.max(0, this.ruim - T); this.boa = 0; }
    if (this.ruim >= 1.5) { this.ruim = 0; if (this.escala > q.minEscala + 0.01) { this.escala = clamp(this.escala * clamp(Math.sqrt(f / (piso + 4)), 0.80, 0.94), q.minEscala, 1); this.dimensiona(); this.aquec = 0.6; } else if (f < this.alvo - 2 && this.id !== 'baixa') { this.baixou = (this.baixou ?? 0) + T; this.aoRebaixar?.(this.id === 'alta' ? 'media' : 'baixa'); } }
    if (this.boa >= 6 && this.escala < 1) { this.boa = 0; this.escala = Math.min(1, this.escala * 1.07); this.dimensiona(); this.aquec = 0.6; } return true;
  }
}
