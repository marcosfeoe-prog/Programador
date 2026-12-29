// Pressão da água: a cada 10 metros, mais uma atmosfera. Cada animal aguenta até uma profundidade (`pressao`, em metros, na ficha de cada
// espécie em config.js), que cresce com o corpo. Perto do limite o corpo range e a visão escurece; além dele, o fôlego acaba mais depressa,
// o nado pesa e a vida cai cada vez mais rápido. O Tubarão-amarelo foi feito para isso: vive a mais de 1.000 m.
import { clamp, lerp, suave } from '../nucleo/util.js';

/** atmosferas a uma profundidade em metros (1 na superfície) */
export const atm = (m) => 1 + Math.max(0, m) / 10.06;
/** até que profundidade este corpo aguenta; `porte` = tamanho em relação ao adulto */
export const limite = (cfg, porte = 1) => (cfg?.pressao ?? 14) * lerp(0.45, 1, clamp((porte - 0.2) / 0.8, 0, 1.15));
export const ZONAS = [
  { ate: 200, nome: 'Zona iluminada', texto: 'A luz do sol ainda chega aqui' },
  { ate: 1000, nome: 'Zona do crepúsculo', texto: 'Só um resto de azul. As luzes que piscam são vivas' },
  { ate: 1e9, nome: 'Zona da meia-noite', texto: 'Mais de 1.000 metros. O sol nunca chegou aqui' },
];
export const zonaDe = (m) => ZONAS.findIndex((z) => m < z.ate);

export class Pressao {
  constructor(jogo) { this.j = jogo; this.eventos = {}; this.zera(); }
  zera() { this.m = 0; this.q = 0; this.max = 0; this.zona = 0; this.tR = 0; this.tD = 0; this.aviso = 0; this.lim = 1; }
  /** `alvo`: quem mergulha (hp, hpMax, fere) · `y`: altura do corpo · `cfg` e `porte`: a espécie */
  atualiza(dt, alvo, y, cfg, porte, ctl) {
    const m = (this.m = Math.max(0, -y)), L = (this.lim = limite(cfg, porte)), q = (this.q = m / L); this.atm = atm(m); this.max = Math.max(this.max, m); const J = this.j;
    { const z = m > 30 ? zonaDe(m) : 0; if (z !== this.zona) { if (z > this.zona) this.eventos.zona?.(ZONAS[z], m, this.atm); this.zona = z; } }
    this.sente = suave(0.72, 1.25, q); if (!alvo?.vivo) return;
    if (q > 0.78) { if ((this.tR -= dt) < 0) { this.tR = lerp(4.2, 1.0, clamp((q - 0.78) / 0.7, 0, 1)) * (0.8 + 0.4 * Math.random()); J.audio.range?.(clamp(0.35 + 0.5 * (q - 0.78), 0.3, 1)); if (q > 1) J.cam.treme(0.35 + 0.4 * Math.min(1, q - 1)); } }
    if (q > 0.85 && this.aviso === 0) { this.aviso = 1; this.eventos.alta?.(L); } else if (q > 1 && this.aviso < 2) { this.aviso = 2; this.eventos.demais?.(L); } else if (q < 0.6) this.aviso = 0;
    if (q > 1) { // esmaga aos poucos: 1,5% da vida por segundo no limite e bem mais logo abaixo
      if (ctl && ctl.oxigenio !== undefined && !ctl.semFim) ctl.oxigenio = Math.max(0, ctl.oxigenio - dt * 0.05 * Math.min(4, q)); if ((this.tD += dt) >= 0.8) { this.tD = 0; const d = Math.max(1, Math.round(alvo.hpMax * 0.8 * (0.015 + 0.05 * (q - 1) + 0.03 * (q - 1) ** 2))); this.eventos.esmaga?.(alvo, d); }
    } else this.tD = 0;
  }
  /** o corpo comprimido nada mais devagar */
  get peso() { return 1 - 0.35 * suave(0.9, 1.6, this.q); }
}
