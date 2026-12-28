// Áudio 100% procedural (Web Audio API): nenhum arquivo externo, sem questões de licença.
import { clamp, lerp } from '../nucleo/util.js';

export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.volAmb = 1; this.sub = 0; this.prox = { ave: 2, sapo: 5, resp: 0 }; this.ligado = false; }
  /** precisa ser chamado dentro de um gesto do usuário */
  inicia() {
    if (this.ctx) { this.ctx.resume?.().catch(() => {}); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const g = (v, d) => { const n = c.createGain(); n.gain.value = v; n.connect(d); return n; }; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination); this.mestre = g(this.vol, comp);
    this.abafa = c.createBiquadFilter(); this.abafa.type = 'lowpass'; this.abafa.frequency.value = 19000; this.abafa.Q.value = 0.4; this.abafa.connect(this.mestre); this.fx = g(1, this.abafa); this.amb = g(this.volAmb, this.abafa); this.direto = g(1, this.mestre);
    // eco curto de mata/água para dar distância
    const ir = c.createBuffer(2, c.sampleRate * 1.5, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2) * (i < 900 ? i / 900 : 1); } this.eco = c.createConvolver(); this.eco.buffer = ir; const ge = g(0.55, this.amb); this.eco.connect(ge);
    const dur = 4, sr = c.sampleRate, faz = (f) => { const b = c.createBuffer(1, sr * dur, sr); f(b.getChannelData(0)); return b; };
    this.branco = faz((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }); this.marrom = faz((d) => { let x = 0; for (let i = 0; i < d.length; i++) { x = (x + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = x * 3.4; } const n = 4000; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * t + d[d.length - n + i] * (1 - t); } });
    const laco = (b, tipo, fr, q, vol, dest) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = fr; f.Q.value = q; const v = g(vol, dest); s.connect(f).connect(v); s.start(0, Math.random() * 3); return { f, v }; };
    this.vento = laco(this.marrom, 'lowpass', 420, 0.3, 0.16, this.amb); this.folhas = laco(this.branco, 'bandpass', 3400, 0.5, 0.010, this.amb); this.rio = laco(this.branco, 'bandpass', 620, 0.6, 0.0, this.amb); this.rio2 = laco(this.marrom, 'bandpass', 260, 0.9, 0.0, this.amb); this.esteira = laco(this.branco, 'bandpass', 900, 0.7, 0.0, this.fx); this.fundo = laco(this.marrom, 'lowpass', 170, 0.6, 0.0, this.direto); this.fundo2 = laco(this.branco, 'bandpass', 380, 3, 0.0, this.direto);
    // cigarras e grilos: ruído estreito com modulação rápida
    this.insetos = [[4700, 41, 0.0085, -0.6], [5600, 57, 0.0055, 0.7], [3900, 23, 0.0045, 0.2]].map(([f, m, v, p]) => { const s = laco(this.branco, 'bandpass', f, 26, v, this.#pan(p, this.amb)); const l = c.createOscillator(), a = c.createGain(); l.type = 'triangle'; l.frequency.value = m; a.gain.value = v * 0.9; l.connect(a).connect(s.v.gain); l.start(); return { ...s, a, base: v }; });
    this.ligado = true;
  }
  #pan(p, d) { const c = this.ctx; if (!c.createStereoPanner) return d; const n = c.createStereoPanner(); n.pan.value = p; n.connect(d); return n; }
  volume(v) { this.vol = v; if (this.ctx) this.mestre.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  volumeAmbiente(v) { this.volAmb = v; if (this.ctx) this.amb.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  pausa(p) { if (this.ctx) (p ? this.ctx.suspend() : this.ctx.resume()).catch?.(() => {}); }

  #ruido(tipo, f0, f1, q, vol, dur, at = 0.005, dest = this.fx, atraso = 0, buf = this.branco) { const c = this.ctx, t = c.currentTime + atraso, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05); }
  #tom(tipo, f0, f1, vol, dur, at = 0.005, dest = this.fx, atraso = 0) { const c = this.ctx, t = c.currentTime + atraso, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05); }
  get ok() { return this.ligado && this.ctx.state === 'running'; }

  passo(solo, f) { if (!this.ok) return; const v = lerp(0.10, 0.24, f) * (0.85 + Math.random() * 0.3); this.#tom('sine', 78 + Math.random() * 14, 34, v * 1.5, 0.17); if (solo === 'agua') { this.#ruido('bandpass', 1300, 380, 0.8, v * 0.9, 0.28, 0.02); this.#ruido('bandpass', 500, 1500, 2, v * 0.35, 0.18, 0.05, this.fx, 0.05); } else if (solo === 'lama') { this.#ruido('lowpass', 520, 160, 1.6, v * 1.2, 0.24, 0.02); this.#ruido('bandpass', 900, 320, 3, v * 0.35, 0.16, 0.05, this.fx, 0.06); } else if (solo === 'areia') this.#ruido('bandpass', 1900, 900, 0.6, v * 0.42, 0.22, 0.03); else { this.#ruido('bandpass', 2600, 1300, 0.7, v * 0.36, 0.20, 0.02); this.#ruido('highpass', 4200, 5200, 0.7, v * 0.12, 0.10, 0.01, this.fx, 0.03); } }
  mordida(agua) { if (!this.ok) return; const d = this.fx; this.#ruido('lowpass', 900, 260, 0.8, 0.22, 0.22, 0.12); setTimeout(() => { if (!this.ok) return; this.#ruido('bandpass', 2300, 700, 1.1, 0.95, 0.07, 0.001, d); this.#tom('triangle', 210, 58, 0.75, 0.16, 0.001, d); this.#ruido('lowpass', 420, 90, 0.8, 0.65, 0.22, 0.002, d); this.#tom('square', 1450, 480, 0.06, 0.03, 0.001, d); if (agua) this.respingo(0.45); }, 0); }
  preparaMordida() { if (this.ok) this.#ruido('bandpass', 240, 520, 1.4, 0.30, 0.30, 0.16, this.fx, 0, this.marrom); }
  respingo(f) { if (!this.ok) return; this.#ruido('lowpass', 2600, 420, 0.5, 0.34 * f + 0.10, 0.55 + 0.5 * f, 0.02); this.#ruido('bandpass', 1500, 3200, 0.7, 0.13 * f, 0.7, 0.10, this.fx, 0.07); this.#tom('sine', 120, 42, 0.34 * f, 0.26, 0.01); for (let i = 0; i < 6; i++) this.#gota(0.12 + Math.random() * 0.9, 0.035); }
  #gota(at, v, d = this.fx) { const f = 500 + Math.random() * 1100; this.#tom('sine', f, f * 1.8, v, 0.06, 0.004, d, at); }
  bolhas(n = 5) { if (!this.ok) return; for (let i = 0; i < n; i++) { const f = 160 + Math.random() * 380; this.#tom('sine', f, f * 2.1, 0.07, 0.09, 0.01, this.direto, Math.random() * 0.7); } }
  respira(esf) { if (!this.ok) return; const v = lerp(0.045, 0.13, esf), d = lerp(1.5, 0.55, esf); this.#ruido('bandpass', 420, 760, 1.1, v, d, d * 0.45, this.fx); this.#ruido('bandpass', 620, 240, 0.9, v * 1.25, d * 1.25, d * 0.25, this.fx, d * 1.08); this.#ruido('lowpass', 130, 80, 2.2, v * 1.2, d, d * 0.4, this.fx, d * 1.1, this.marrom); }
  bufa() { if (this.ok) { this.#ruido('bandpass', 900, 300, 0.7, 0.42, 0.75, 0.05); this.#ruido('lowpass', 170, 90, 2, 0.35, 0.9, 0.1, this.fx, 0.05, this.marrom); } }
  batida(f) { if (this.ok) { this.#tom('sine', 95, 38, 0.4 * clamp(f / 3, 0.3, 1), 0.2); this.#ruido('lowpass', 700, 150, 0.8, 0.25, 0.2); } }

  // ---- combate, animais próximos e recompensas ----
  acerto(v = 1) { if (!this.ok) return; this.#ruido('lowpass', 620, 120, 1, 0.75 * v, 0.20, 0.002); this.#tom('triangle', 150, 46, 0.6 * v, 0.2, 0.002); this.#ruido('bandpass', 1500, 600, 1.4, 0.30 * v, 0.09, 0.001); }
  rosna(v = 1) { if (!this.ok) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), a = c.createGain(), d = 1.5; s.buffer = this.marrom; f.type = 'lowpass'; f.frequency.setValueAtTime(240, t); f.frequency.linearRampToValueAtTime(130, t + d); f.Q.value = 3; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75 * v, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + d); o.type = 'sawtooth'; o.frequency.setValueAtTime(31, t); o.frequency.linearRampToValueAtTime(22, t + d); a.gain.value = 0.55 * v; o.connect(a).connect(g.gain); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random() * 2); o.start(t); s.stop(t + d); o.stop(t + d); }
  sibila(v = 1) { if (!this.ok) return; this.#ruido('bandpass', 2400, 1500, 0.6, 0.16 * v, 1.3, 0.35); this.#ruido('lowpass', 300, 160, 1.4, 0.25 * v, 1.2, 0.3, this.fx, 0, this.marrom); }
  prepara(v = 1) { if (this.ok) this.#ruido('bandpass', 240, 520, 1.4, 0.24 * v, 0.30, 0.16, this.fx, 0, this.marrom); }
  come(v = 1) { if (!this.ok) return; for (let i = 0; i < 3; i++) { this.#ruido('bandpass', 900 - i * 120, 300, 1.6, 0.30 * v, 0.12, 0.01, this.fx, i * 0.13); this.#tom('sine', 120, 60, 0.25 * v, 0.1, 0.004, this.fx, i * 0.13); } }
  dor() { if (!this.ok) return; this.#tom('sawtooth', 120, 62, 0.16, 0.34, 0.02); this.#ruido('bandpass', 520, 210, 1.2, 0.35, 0.35, 0.02, this.fx, 0, this.marrom); }
  moeda(n = 3) { if (!this.ok) return; for (let i = 0; i < n; i++) { this.#tom('sine', 1180 + i * 180, 1175 + i * 180, 0.09, 0.30, 0.002, this.direto, i * 0.08); this.#tom('sine', 2370 + i * 360, 2360 + i * 360, 0.035, 0.22, 0.002, this.direto, i * 0.08); } }
  missao() { if (!this.ok) return;[392, 523.3, 659.3, 784].forEach((f, i) => { this.#tom('triangle', f, f, 0.13, 0.5, 0.01, this.direto, i * 0.12); this.#tom('sine', f * 2, f * 2, 0.04, 0.5, 0.01, this.direto, i * 0.12); }); this.moeda(4); }
  derrota() { if (!this.ok) return;[196, 174.6, 146.8].forEach((f, i) => this.#tom('triangle', f, f * 0.98, 0.16, 0.8, 0.03, this.direto, i * 0.32)); }

  // ---- fauna distante (sintetizada) ----
  #ave() {
    const c = this.ctx, R = Math.random, d = this.#pan(R() * 1.8 - 0.9, this.eco), seco = this.#pan(R() * 1.6 - 0.8, this.amb), v = 0.022 + R() * 0.04, k = Math.floor(R() * 6); const n = (f0, f1, du, at, vv = v, tp = 'sine') => { this.#tom(tp, f0, f1, vv, du, du * 0.25, d, at); this.#tom(tp, f0, f1, vv * 0.35, du, du * 0.25, seco, at); };
    if (k === 0) { const f = 2300 + R() * 700; for (let i = 0; i < 4 + R() * 5; i++) n(f * (1 + 0.05 * R()), f * 1.28, 0.10, i * 0.17); }            // pio repetido
    else if (k === 1) { const f = 1500 + R() * 350; n(f, f * 1.45, 0.30, 0); n(f * 1.5, f * 1.02, 0.42, 0.36); if (R() < 0.6) n(f, f * 1.4, 0.3, 1.15); }        // bem-te-vi: duas notas longas
    else if (k === 2) { const f = 3300 + R() * 900; for (let i = 0; i < 16; i++) n(f * (1 + 0.12 * Math.sin(i * 1.7)), f * 0.86, 0.045, i * 0.062, v * 0.7); }          // trinado
    else if (k === 3) { const f = 560 + R() * 90; for (let i = 0; i < 3; i++) n(f, f * 0.80, 0.34, i * 0.62, v * 1.3); }                                                        // pomba
    else if (k === 4) { const f = 900; for (let i = 0; i < 3 + R() * 3; i++) { n(f * 1.3, f * 0.7, 0.24, i * 0.42, v * 0.28, 'sawtooth'); n(f * 1.9, f * 1.0, 0.22, i * 0.42, v * 0.22, 'square'); } }   // arara/papagaio distante
    else { const f = 1900 + R() * 300; for (let i = 0; i < 9; i++) n(f * Math.pow(0.955, i), f * Math.pow(0.955, i) * 0.93, 0.13, i * (0.13 + i * 0.012), v); }               // escala descendente
  }
  #sapo() { const R = Math.random, d = this.#pan(R() * 1.6 - 0.8, this.eco), f = 170 + R() * 190, v = 0.05 + R() * 0.03; for (let i = 0; i < 2 + R() * 4; i++) { for (let k = 0; k < 6; k++) this.#tom('sawtooth', f, f * 0.94, v * 0.55, 0.024, 0.004, d, i * 0.46 + k * 0.027); } }

  atualiza(dt, e) {
    if (!this.ok) return; const c = this.ctx, t = c.currentTime, set = (p, v, k = 0.25) => p.setTargetAtTime(v, t, k); const sub = e.submersa ? 1 : 0; if (sub !== this.sub) { this.sub = sub; set(this.abafa.frequency, sub ? 360 : 19000, sub ? 0.05 : 0.10); this.abafa.Q.value = sub ? 1.2 : 0.4; } set(this.fundo.v.gain, sub ? 0.60 : 0, 0.18); set(this.fundo2.v.gain, sub ? 0.018 + 0.012 * Math.sin(t * 0.7) : 0, 0.3);
    const raj = 0.5 + 0.35 * Math.sin(t * 0.23) + 0.25 * Math.sin(t * 0.61 + 1); set(this.vento.v.gain, 0.10 + 0.13 * raj, 0.6); set(this.vento.f.frequency, 300 + 260 * raj, 0.6); set(this.folhas.v.gain, (0.004 + 0.016 * raj) * (0.5 + e.mata), 0.5); const ag = Math.exp(-Math.max(0, e.distAgua) * 0.09); set(this.rio.v.gain, 0.030 * ag, 0.5); set(this.rio2.v.gain, 0.12 * ag, 0.5);
    const nv = e.nadar * clamp(e.vel / 4.5, 0, 1); set(this.esteira.v.gain, (sub ? 0.35 : 0.16) * nv * (0.75 + 0.25 * Math.sin(e.faseNado * 6.283 * 2)), 0.08); set(this.esteira.f.frequency, 480 + 900 * nv, 0.1); for (const i of this.insetos) set(i.a.gain, i.base * 0.9 * (0.6 + 0.4 * Math.sin(t * 0.13 + i.base * 900)), 0.5);
    if (!sub) { this.prox.ave -= dt; if (this.prox.ave < 0) { this.#ave(); this.prox.ave = 1.4 + Math.random() * 5.5; } this.prox.sapo -= dt; if (this.prox.sapo < 0) { if (Math.random() < 0.25 + ag * 0.6) this.#sapo(); this.prox.sapo = 4 + Math.random() * 9; } if (ag > 0.6 && Math.random() < dt * 0.6) this.#gota(0, 0.012, this.amb); }
  }
}
