// Interface em português: carregamento, menu, HUD, pausa e configurações.
import { MODELOS, QUALIDADES } from '../config.js';
const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MEIO = { terra: 'Terra firme', rasa: 'Água rasa', funda: 'Água funda', mergulho: 'Submerso' };

export class Interface {
  constructor() { this.cb = {}; this.visivel = true; this._t = 0; this._c = {}; document.querySelectorAll('[data-fecha]').forEach((b) => b.addEventListener('click', () => this.fecha(b.closest('.modal')))); document.querySelectorAll('.modal').forEach((m) => m.addEventListener('pointerdown', (e) => { if (e.target === m && m.id !== 'pausa') this.fecha(m); })); $('#pausa').addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) this.cb[a]?.(); }); $('#b-pausa').addEventListener('click', () => this.cb.pausa?.()); $('#b-config').addEventListener('click', () => this.cb.config?.()); $('#b-controles').addEventListener('click', () => this.abre('ajuda')); $('#b-jogar').addEventListener('click', () => this.cb.jogar?.()); $('#b-diag').addEventListener('click', () => this.cb.diag?.()); $('#b-voltaui').addEventListener('click', () => this.cb.interface?.()); $('#b-retrato').addEventListener('click', () => { this._ret = true; this.orientacao(); }); addEventListener('resize', () => this.orientacao()); }
  progresso(f, txt) { $('#p-barra').style.transform = `scaleX(${f})`; $('#p-num').textContent = `${Math.round(f * 100)}%`; if (txt) $('#p-texto').textContent = txt; }
  erro(msg) { const e = $('#p-erro'); e.textContent = msg; e.classList.remove('oculto'); $('#carregando').classList.remove('sai', 'oculto'); }
  fimCarga() { const c = $('#carregando'); c.classList.add('sai'); setTimeout(() => c.classList.add('oculto'), 750); }
  abre(id) { const m = $('#' + id); m.classList.remove('oculto'); m.querySelector('button,input')?.focus({ preventScroll: true }); }
  fecha(m) { (typeof m === 'string' ? $('#' + m) : m).classList.add('oculto'); this.cb.fechou?.(); }
  aberto() { return [...document.querySelectorAll('.modal:not(.oculto)')].map((m) => m.id); }
  mostra(id, v) { $('#' + id).classList.toggle('oculto', !v); }
  opcoes(sel, itens, atual, aoEscolher) { const f = $(sel); let d = f.querySelector('.opcoes'); if (!d) { d = document.createElement('div'); d.className = 'opcoes'; f.append(d); } d.replaceChildren(...itens.map(([id, n, s]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-pressed', id === atual); b.textContent = n; if (s) { const x = document.createElement('small'); x.textContent = s; b.append(x); } b.addEventListener('click', () => { marca(id); aoEscolher(id); }); return b; })); const marca = (id) => d.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id)); return marca; }
  escolhas(est, cb) {
    const an = Object.entries(MODELOS).map(([k, m]) => [k, m.nome, m.detalhe]), qi = { baixa: 'Celulares simples', media: 'Celulares intermediários', alta: 'Computador' }, ql = Object.entries(QUALIDADES).map(([k, q]) => [k, q.nome, qi[k]]);
    const a = [this.opcoes('#m-animal', an, est.animal, (i) => { a[1](i); cb.animal(i); }), this.opcoes('#c-animal', an, est.animal, (i) => { a[0](i); cb.animal(i); })], q = [this.opcoes('#m-qualidade', ql, est.qualidade, (i) => { q[1](i); cb.qualidade(i); }), this.opcoes('#c-qualidade', ql, est.qualidade, (i) => { q[0](i); cb.qualidade(i); })]; this.marcaQualidade = (i) => q.forEach((f) => f(i)); this.marcaAnimal = (i) => a.forEach((f) => f(i));
    const liga = (id, k, ck) => { const e = $(id); if (ck) e.checked = est[k]; else e.value = est[k]; e.addEventListener('input', () => cb.ajuste(k, ck ? e.checked : +e.value)); }; liga('#c-auto', 'auto', true); liga('#c-vol', 'vol'); liga('#c-amb', 'amb'); liga('#c-sens', 'sens'); liga('#c-inv', 'inv', true); liga('#c-fps', 'fps', true);
  }
  info(t) { $('#c-info').textContent = t; }
  alternaUI() { this.visivel = !this.visivel; document.body.classList.toggle('sem-ui', !this.visivel); $('#b-voltaui').classList.toggle('oculto', this.visivel); return this.visivel; }
  aviso(t, s = 2.4) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(this._a); this._a = setTimeout(() => a.classList.remove('on'), s * 1000); }
  dica(t, s = 6) { const a = $('#dica'); a.textContent = t; a.classList.add('on'); clearTimeout(this._d); this._d = setTimeout(() => a.classList.remove('on'), s * 1000); }
  #txt(id, v) { if (this._c[id] !== v) { this._c[id] = v; $(id).textContent = v; } }
  hud(dt, c, fps, mostraFps) {
    this._t += dt; if (this._t < 0.1) return; this._t = 0; const e = c.e; this.#txt('#h-vel', nf.format(e.vel * 3.6 < 0.05 ? 0 : e.vel * 3.6)); const ag = c.meio !== 'terra', prof = c.meio === 'mergulho' ? Math.max(0, -(e.y + c.m.info.dorso)) : c.prof; this.#txt('#h-prof', nf.format(prof)); this.#txt('#h-meio', MEIO[c.meio]); $('#h-prof-cx').style.visibility = ag ? 'visible' : 'hidden'; const legenda = c.meio === 'mergulho' ? 'm abaixo' : 'm de lâmina'; if (this._l !== legenda) { this._l = legenda; $('#h-prof-cx span').textContent = legenda; }
    this.#txt('#h-fps', mostraFps ? `${Math.round(fps)} FPS` : ''); const o = $('#oxigenio'), v = c.oxigenio; o.classList.toggle('on', c.meio === 'mergulho' || v < 0.985); o.classList.toggle('baixo', v < 0.3); o.querySelector('em').style.transform = `scaleX(${v.toFixed(3)})`; this.#txt('#r-correr', e.nadar > 0.5 ? 'Impulso' : 'Correr'); document.querySelector('.b-mergulhar').classList.toggle('inativo', e.nadar < 0.5); document.querySelector('.b-subir').classList.toggle('inativo', e.submerso < 0.3);
  }
  submerso(v) { const y = $('#veu'); if (!v && y.classList.contains('sub')) { y.classList.add('gotas'); setTimeout(() => y.classList.remove('gotas'), 1200); } y.classList.toggle('sub', v); }
  orientacao(emJogo = this._jogo) { this._jogo = emJogo; this.mostra('girar', !!emJogo && !this._ret && innerHeight > innerWidth * 1.05 && matchMedia('(pointer: coarse)').matches); }
}
