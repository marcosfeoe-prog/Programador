// Som todo gerado na hora: torcida, bateria, apito, bola, chuva e trovão.
// Só começa depois de um toque ou clique (regra dos navegadores).
import { clamp } from './util.js';

export class Sound {
  constructor(opt) {
    this.opt = opt;
    this.ctx = null;
    this.ex = 0.1;
    this.fill = 0.8;
    this.beat = 0;
    this.chant = 0;
  }
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.opt.vol;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -14;
    lim.ratio.value = 6;
    this.master.connect(lim).connect(c.destination);
    // Ruído branco e marrom reutilizados
    const mk = (s, f) => {
      const b = c.createBuffer(1, c.sampleRate * s, c.sampleRate);
      f(b.getChannelData(0));
      return b;
    };
    this.white = mk(2, (d) => {
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    });
    // Burburinho: muitas "vozes" curtas somadas ao ruído
    this.babble = mk(7, (d) => {
      const sr = c.sampleRate;
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        lp += (Math.random() * 2 - 1 - lp) * 0.12;
        d[i] = lp * 0.75;
      }
      for (let k = 0; k < 420; k++) {
        const st = Math.floor(Math.random() * d.length);
        const len = Math.floor(sr * (0.12 + Math.random() * 0.5));
        const f = 150 + Math.random() * 330;
        const fo = 500 + Math.random() * 1300;
        const vib = 3 + Math.random() * 4;
        const a = 0.03 + Math.random() * 0.05;
        let ph = 0;
        let ph2 = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          const env = Math.sin((Math.PI * i) / len);
          ph += (f * (1 + 0.03 * Math.sin(t * vib * 6.28))) / sr;
          ph2 += fo / sr;
          const s = (ph % 1) * 2 - 1;
          d[(st + i) % d.length] += s * (0.5 + 0.5 * Math.sin(ph2 * 6.28)) * env * a;
        }
      }
    });
    this.crowd = c.createGain();
    this.crowd.gain.value = 0;
    this.crowd.connect(this.master);
    const loop = (buf, rate, type, freq, q, gain) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.playbackRate.value = rate;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.value = gain;
      s.connect(f).connect(g);
      s.start(0, Math.random() * 2);
      return g;
    };
    this.low = loop(this.babble, 1, 'lowpass', 1500, 0.4, 0.85);
    this.mid = loop(this.babble, 1.31, 'bandpass', 900, 0.6, 0.5);
    this.roar = loop(this.white, 0.7, 'bandpass', 780, 0.7, 0);
    for (const g of [this.low, this.mid, this.roar]) g.connect(this.crowd);
    this.amb = c.createGain();
    this.amb.connect(this.master);
    this.rainG = loop(this.white, 0.9, 'highpass', 1900, 0.3, 0);
    this.rainG.connect(this.amb);
    this.windG = loop(this.white, 0.25, 'bandpass', 260, 1.4, 0);
    this.windG.connect(this.amb);
  }
  setVol(v) {
    this.opt.vol = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  // Ambiente da partida (null = silêncio de menu, com torcida ao longe)
  scene(env, fill = 0.8) {
    this.env = env;
    this.fill = fill;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rainG.gain.setTargetAtTime(env ? env.rain * 0.1 : 0, t, 0.6);
    this.windG.gain.setTargetAtTime(env ? clamp((env.wind - 3) * 0.022, 0, 0.2) : 0, t, 0.6);
  }
  // Chamado a cada quadro com a euforia da torcida (0..1)
  update(dt, ex, live) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    this.ex += (ex - this.ex) * Math.min(1, dt * 5);
    const lv = live * (0.35 + this.fill * 0.65);
    this.crowd.gain.setTargetAtTime(lv * (0.2 + this.ex * 0.62), t, 0.12);
    this.roar.gain.setTargetAtTime(Math.pow(this.ex, 2) * 0.55, t, 0.1);
    // Bateria da torcida: um compasso de samba-reggae em alguns momentos do jogo
    this.chant -= dt;
    if (this.chant < -28) this.chant = 14 + Math.random() * 16;
    if (this.chant > 0 && lv > 0.2 && this.opt.drums !== false) {
      if (!this.nextB || this.nextB < t) this.nextB = t + 0.05;
      while (this.nextB < t + 0.25) {
        const s = this.beat++ % 16;
        const v = 0.13 * lv * Math.min(1, this.chant / 2);
        if (s === 0 || s === 8 || s === 11) this.drum(this.nextB, 62, 0.34, v * 1.5);
        if (s === 4 || s === 12) this.drum(this.nextB, 92, 0.2, v);
        if ([2, 3, 6, 7, 10, 14, 15].includes(s)) this.hit(this.nextB, 2100, 0.05, v * 0.42);
        if (s % 4 === 0) this.hit(this.nextB + 0.004, 1100, 0.09, v * 0.7); // palmas
        this.nextB += 0.146;
      }
    }
  }
  drum(t, f, d, v) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(f * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  hit(t, f, d, v, type = 'bandpass', q = 1.2, dest) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.white;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(fl).connect(g).connect(dest || this.master);
    s.start(t, Math.random() * 1.5, d + 0.05);
  }
  tone(t, f, d, v, type = 'sine') {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.setValueAtTime(v, t + Math.max(0.02, d - 0.05));
    g.gain.linearRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + d + 0.02);
    return o;
  }
  whistle(n = 1) {
    if (!this.ctx) return;
    let t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      const d = i === n - 1 ? (n > 1 ? 0.75 : 0.42) : 0.2;
      for (const f of [2870, 3010]) {
        const o = this.tone(t, f, d, 0.075, 'sine');
        const l = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        l.frequency.value = 38;
        lg.gain.value = 90;
        l.connect(lg).connect(o.frequency);
        l.start(t);
        l.stop(t + d);
      }
      this.hit(t, 3000, d, 0.035);
      t += d + 0.13;
    }
  }
  // Reação sonora a cada evento da partida
  event(e) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const k = e.type;
    if (k === 'whistle') this.whistle(e.n);
    else if (k === 'kick') {
      const v = clamp(e.v / 30, 0.12, 1);
      this.drum(t, 95 + v * 30, 0.09, 0.32 * v);
      this.hit(t, 1500 + v * 900, 0.045, 0.28 * v);
    } else if (k === 'touch') this.hit(t, 700, 0.03, 0.05);
    else if (k === 'headed') this.drum(t, 150, 0.06, 0.16);
    else if (k === 'bounce') this.drum(t, 110, 0.07, clamp(e.v * 0.022, 0, 0.2));
    else if (k === 'post') {
      for (const f of [410, 1130, 1870]) this.tone(t, f, 0.5, 0.05, 'triangle');
      this.hit(t, 2400, 0.08, 0.3);
    } else if (k === 'net') this.hit(t, 3300, 0.16, clamp((e.v || 6) * 0.012, 0.01, 0.2), 'highpass');
    else if (k === 'tackle' || k === 'foul' || k === 'block') {
      this.hit(t, 480, 0.12, 0.2);
      this.drum(t, 80, 0.1, 0.18);
    } else if (k === 'save' || k === 'parry' || k === 'catch') this.hit(t, 900, 0.06, 0.32);
    else if (k === 'goal') {
      this.goalRoar(e.team === 0 ? 1 : 0.45);
    } else if (k === 'miss' && e.xg > 0.08) this.uuh(0.35);
    else if (k === 'pen') (e.ok ? this.goalRoar(0.6) : this.uuh(0.6));
    else if (k === 'thunder') this.thunder();
    if (k === 'post' || k === 'save') this.uuh(0.28);
    if (k === 'foul') this.whistle(1);
    if (k === 'offside') this.whistle(1);
  }
  goalRoar(v) {
    const c = this.ctx;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.babble;
    s.playbackRate.value = 1.25;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(1500, t + 0.7);
    f.frequency.linearRampToValueAtTime(900, t + 5);
    f.Q.value = 0.5;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1.1 * v, t + 0.35);
    g.gain.linearRampToValueAtTime(0.7 * v, t + 3);
    g.gain.linearRampToValueAtTime(0.0001, t + 6.5);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 6.8);
    // Cornetas
    if (v > 0.8) for (const [d, q] of [[0.5, 233], [0.62, 311], [2.3, 233], [2.45, 349]]) this.tone(t + d, q, 0.9, 0.035, 'sawtooth');
  }
  uuh(v) {
    const c = this.ctx;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.babble;
    s.playbackRate.setValueAtTime(1.05, t);
    s.playbackRate.linearRampToValueAtTime(0.7, t + 1.3);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(620, t);
    f.frequency.linearRampToValueAtTime(330, t + 1.3);
    f.Q.value = 1.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v * 1.8, t + 0.18);
    g.gain.linearRampToValueAtTime(0.0001, t + 1.5);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 3);
    s.stop(t + 1.6);
  }
  thunder() {
    const t = this.ctx.currentTime + 0.5 + Math.random() * 1.2;
    this.hit(t, 180, 2.8, 0.9, 'lowpass', 0.5);
    this.hit(t + 0.25, 90, 3.6, 1, 'lowpass', 0.5);
    this.hit(t, 1400, 0.25, 0.2, 'lowpass', 0.5);
  }
  click() {
    if (this.ctx) this.hit(this.ctx.currentTime, 1900, 0.03, 0.12);
  }
  sleep(v) {
    if (this.ctx) this.ctx[v ? 'suspend' : 'resume']().catch(() => {});
  }
}
