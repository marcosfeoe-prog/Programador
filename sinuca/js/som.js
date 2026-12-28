// Sons sintetizados na hora (Web Audio), sem arquivos.
(function (g) {
  const CP = g.CP;
  let ctx = null;
  let saida = null;
  let ruido = null;
  const S = { ligado: true };

  S.acordar = function () {
    if (ctx) return void (ctx.state === 'suspended' && ctx.resume().catch(() => {}));
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch {
      return;
    }
    const comp = ctx.createDynamicsCompressor();
    saida = ctx.createGain();
    saida.gain.value = 0.9;
    saida.connect(comp).connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };

  const pronto = () => ctx && S.ligado && ctx.state === 'running';

  function destino(pan) {
    if (!pan || !ctx.createStereoPanner) return saida;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    p.connect(saida);
    return p;
  }
  function tom(f, dur, vol, op) {
    op = op || {};
    const t = ctx.currentTime + (op.em || 0);
    const o = ctx.createOscillator();
    const a = ctx.createGain();
    o.type = op.tipo || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (op.ate) o.frequency.exponentialRampToValueAtTime(op.ate, t + dur);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.linearRampToValueAtTime(vol, t + (op.ataque || 0.002));
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(destino(op.pan));
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function chiado(f, q, dur, vol, op) {
    op = op || {};
    const t = ctx.currentTime + (op.em || 0);
    const s = ctx.createBufferSource();
    s.buffer = ruido;
    const b = ctx.createBiquadFilter();
    b.type = op.filtro || 'bandpass';
    b.frequency.value = f;
    b.Q.value = q;
    const a = ctx.createGain();
    a.gain.setValueAtTime(vol, t);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b).connect(a).connect(destino(op.pan));
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  S.bola = (v, x) => {
    if (!pronto()) return;
    const k = Math.min(1, v / 320);
    const vol = 0.04 + 0.5 * k * k + 0.16 * k;
    const pan = (x / 100 - 1) * 0.6;
    tom(2350 + Math.random() * 260, 0.045, vol, { pan });
    tom(4700 + Math.random() * 500, 0.02, vol * 0.5, { pan });
    chiado(3400, 1.2, 0.02, vol * 0.9, { pan });
  };
  S.tabela = (v, x) => {
    if (!pronto()) return;
    const k = Math.min(1, v / 350);
    const pan = (x / 100 - 1) * 0.6;
    tom(150, 0.12, 0.08 + 0.4 * k, { ate: 70, pan });
    chiado(420, 0.8, 0.07, 0.06 + 0.25 * k, { pan });
  };
  S.cacapa = (v, x) => {
    if (!pronto()) return;
    const pan = (x / 100 - 1) * 0.6;
    tom(210, 0.16, 0.45, { ate: 80, pan });
    chiado(700, 1, 0.08, 0.3, { pan });
    tom(170, 0.14, 0.24, { ate: 75, em: 0.13, pan });
    chiado(260, 2.5, 0.5, 0.16, { em: 0.18, pan });
  };
  S.taco = (f) => {
    if (!pronto()) return;
    tom(900, 0.05, 0.12 + f * 0.3, { ate: 260 });
    chiado(1800, 0.9, 0.035, 0.12 + f * 0.4);
  };
  S.toque = () => pronto() && (tom(520, 0.05, 0.09, { tipo: 'triangle' }), chiado(2600, 1, 0.012, 0.06));
  S.moeda = () => pronto() && [1480, 1975].forEach((f, i) => tom(f, 0.22, 0.12, { em: i * 0.07, tipo: 'triangle' }));
  S.relogio = () => pronto() && chiado(2900, 9, 0.03, 0.5);
  S.falta = () => pronto() && [300, 226].forEach((f, i) => tom(f, 0.24, 0.16, { em: i * 0.15, tipo: 'triangle' }));
  S.vez = () => pronto() && tom(660, 0.18, 0.09, { tipo: 'triangle' });
  // cavaquinho: acordes dedilhados, melodia própria
  const cordas = (ns, passo, vol) => ns.forEach(([f, k], i) => tom(f, 0.5, vol, { em: k * passo, tipo: i % 2 ? 'triangle' : 'sawtooth', ataque: 0.004 }));
  S.vitoria = () => pronto() && cordas([[587, 0], [740, 0.5], [880, 1], [1175, 2], [988, 3], [1175, 3.5], [1480, 4.5]], 0.13, 0.09);
  S.derrota = () => pronto() && cordas([[587, 0], [523, 1], [466, 2], [392, 3.2]], 0.17, 0.07);

  CP.som = S;
})(window);
