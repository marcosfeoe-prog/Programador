// Tacos enigmáticos: silhueta torneada, desenho parado e uma parte viva
// (olhos que piscam, água, fogo...) refeita a cada quadro.
// Ponta em x = 0 e fim do cabo em x = 128, em unidades de mesa.
(function (g) {
  const CP = g.CP;
  const T = 128;
  const PI2 = Math.PI * 2;

  const tela = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  const semente = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cone = (u) => 0.62 + 0.92 * (u / T);
  const calombo = (u, c, l, h) => (Math.abs(u - c) < l ? h * Math.cos((Math.PI * (u - c)) / (2 * l)) ** 2 : 0);

  // brilho pronto, para não calcular sombra a cada quadro
  const luzes = {};
  function luz(cor) {
    if (luzes[cor]) return luzes[cor];
    const c = tela(64, 64);
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${cor},1)`);
    gr.addColorStop(0.25, `rgba(${cor},.5)`);
    gr.addColorStop(1, `rgba(${cor},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return (luzes[cor] = c);
  }
  const clarao = (x, cor, px, py, r) => x.drawImage(luz(cor), px - r, py - r, r * 2, r * 2);

  const circ = (x, px, py, r, cor) => {
    x.fillStyle = cor;
    x.beginPath();
    x.arc(px, py, r, 0, PI2);
    x.fill();
  };
  const anel = (x, px, py, r, cor, l) => {
    x.strokeStyle = cor;
    x.lineWidth = l;
    x.beginPath();
    x.arc(px, py, r, 0, PI2);
    x.stroke();
  };
  const risco = (x, pts, cor, l) => {
    x.strokeStyle = cor;
    x.lineWidth = l;
    x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.stroke();
  };
  const faixa = (x, a, b, cor) => {
    x.fillStyle = cor;
    x.fillRect(a, -8, b - a, 16);
  };
  // argola de metal
  const argola = (x, a, l, [c, m, e]) => {
    faixa(x, a, a + l, m);
    faixa(x, a + l * 0.15, a + l * 0.4, c);
    faixa(x, a + l * 0.82, a + l, e);
  };
  const LATAO = ['#ffe7a6', '#c9953e', '#6f4413'];
  const PRATA = ['#ffffff', '#b9bcc6', '#565a68'];
  const COBRE = ['#ffc9a0', '#b8683a', '#5b2711'];

  // Alfabeto inventado: traços simples que não querem dizer nada... ou querem.
  function sinal(x, k, px, py, s, cor) {
    x.save();
    x.translate(px, py);
    x.scale(s, s);
    x.strokeStyle = x.fillStyle = cor;
    x.lineWidth = 0.26;
    x.lineCap = 'round';
    x.beginPath();
    const f = [
      () => (x.arc(0, 0, 0.8, 0.6, 5.7), x.moveTo(-0.15, 0), x.lineTo(1, 0)),
      () => (x.moveTo(-0.8, 0.8), x.lineTo(0, -0.9), x.lineTo(0.8, 0.8), x.moveTo(-0.3, 0.2), x.lineTo(0.3, 0.2)),
      () => (x.arc(-0.4, 0, 0.45, 0, PI2), x.moveTo(0.05, 0), x.lineTo(1, 0), x.moveTo(0.7, 0), x.lineTo(0.7, 0.55)),
      () => (x.moveTo(-0.9, 0.6), x.lineTo(-0.3, -0.6), x.lineTo(0.3, 0.6), x.lineTo(0.9, -0.6)),
      () => (x.ellipse(0, 0, 0.95, 0.55, 0, 0, PI2), x.moveTo(0.22, 0), x.arc(0, 0, 0.22, 0, PI2)),
      () => (x.moveTo(0, -0.9), x.lineTo(0, 0.9), x.moveTo(-0.6, -0.4), x.lineTo(0.6, -0.4), x.moveTo(-0.35, 0.35), x.lineTo(0.35, 0.35)),
      () => (x.arc(0, 0, 0.8, 0.9, 5.4), x.moveTo(0.55, 0), x.arc(0.35, 0, 0.2, 0, PI2)),
      () => (x.moveTo(-0.7, -0.7), x.lineTo(0.7, 0.7), x.moveTo(0.7, -0.7), x.lineTo(-0.7, 0.7), x.moveTo(1, 0), x.arc(0.9, 0, 0.1, 0, PI2)),
    ];
    f[k % 8]();
    x.stroke();
    x.restore();
  }

  // Corpo torneado: recorta pelo perfil, pinta e sombreia coluna por coluna.
  function tornear(e, esp, forma, pinta, brilho) {
    const cv = tela(T * e, esp * e);
    cv.esp = esp;
    const x = cv.getContext('2d');
    x.setTransform(e, 0, 0, e, 0, (esp / 2) * e);
    x.save();
    x.beginPath();
    const perfil = (u) => Math.max(0.01, forma(u));
    x.moveTo(0.4, -perfil(0.4));
    for (let u = 0.4; u <= T; u += 0.25) x.lineTo(u, -perfil(u));
    for (let u = T; u >= 0.4; u -= 0.25) x.lineTo(u, perfil(u));
    x.quadraticCurveTo(-0.2, 0, 0.4, -perfil(0.4));
    x.clip();
    pinta(x);
    // virola e sola
    faixa(x, 1.3, 4.1, '#f7f1e0');
    faixa(x, 0, 1.3, '#2f7f86');
    const gr = x.createLinearGradient(0, -1, 0, 1);
    const b = brilho || 0.42;
    gr.addColorStop(0, 'rgba(0,0,0,.42)');
    gr.addColorStop(0.28, `rgba(255,255,255,${b})`);
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(0,0,0,.62)');
    x.fillStyle = gr;
    for (let px = 0; px < cv.width; px++) {
      x.setTransform(1, 0, 0, perfil(px / e) * e, px, (esp / 2) * e);
      x.fillRect(0, -1, 1, 2);
    }
    x.restore();
    return cv;
  }
  const madeira = (x, a, b, c1, c2, s) => {
    faixa(x, a, b, c1);
    const r = semente(s);
    x.save();
    x.beginPath();
    x.rect(a, -8, b - a, 16);
    x.clip();
    for (let i = 0; i < 34; i++) {
      const y = (r() - 0.5) * 4;
      const u = a + r() * (b - a) - 8;
      x.globalAlpha = 0.12 + r() * 0.3;
      risco(x, [[u, y], [u + 10, y + (r() - 0.5) * 0.3], [u + 22, y]], c2, 0.12 + r() * 0.16);
    }
    x.restore();
  };

  const ARTE = {};

  // ---------- comuns ----------
  // Um recado em código enrolado no cabo e selado com cera.
  ARTE.bilhete = {
    esp: 8,
    para(e) {
      const p = (u) => cone(u) + calombo(u, 97, 1.6, 0.35) + calombo(u, 126, 3, 0.35);
      const cv = tornear(e, 8, p, (x) => {
        madeira(x, 0, T, '#dcb67f', '#8d5a2b', 3);
        faixa(x, 62, 97, '#eddcb2');
        const r = semente(8);
        for (let i = 0; i < 16; i++) circ(x, 62 + r() * 35, (r() - 0.5) * 3, 0.4 + r() * 1.3, 'rgba(150,96,40,.14)');
        for (let i = 0; i < 17; i++) sinal(x, Math.floor(r() * 8), 64.5 + i * 1.95, (i % 2 ? 0.42 : -0.42), 0.5, '#3b2318');
        for (let i = 0; i < 3; i++) risco(x, [[69 + i * 9, -2], [71 + i * 9, 2]], 'rgba(90,50,20,.5)', 0.18);
        faixa(x, 100, 128, '#7c2f22');
        for (let i = 100; i < 125; i += 1.5) risco(x, [[i, -2.4], [i + 1.2, 2.4]], 'rgba(30,8,4,.55)', 0.4);
        argola(x, 124.5, 3.5, LATAO);
      });
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 4 * e);
      // pontas rasgadas do papel
      x.fillStyle = '#f4e6c2';
      x.strokeStyle = 'rgba(70,35,12,.6)';
      x.lineWidth = 0.14;
      for (const [u, s] of [[62, 1], [79, -1], [90, 1]]) {
        x.beginPath();
        x.moveTo(u, s * 0.9);
        x.lineTo(u + 0.7, s * 2.2);
        x.lineTo(u + 1.7, s * 1.8);
        x.lineTo(u + 2.4, s * 2.6);
        x.lineTo(u + 3.4, s * 1.9);
        x.lineTo(u + 5, s * 1);
        x.fill();
        x.stroke();
      }
      // lacre de cera
      const r = semente(4);
      x.fillStyle = '#a81f1a';
      x.beginPath();
      for (let i = 0; i <= 22; i++) {
        const k = 2.5 + (i % 22 ? r() * 0.45 : 0.2);
        x.lineTo(97.5 + Math.cos((i / 22) * PI2) * k, Math.sin((i / 22) * PI2) * k);
      }
      x.fill();
      anel(x, 97.5, 0, 1.75, '#6d0f0d', 0.3);
      sinal(x, 4, 97.5, 0.05, 1.15, '#5a0b0a');
      x.globalAlpha = 0.5;
      x.strokeStyle = '#ff9d8a';
      x.lineWidth = 0.28;
      x.beginPath();
      x.arc(97.5, 0, 2.2, 3.5, 4.9);
      x.stroke();
      x.globalAlpha = 1;
      return cv;
    },
  };

  // Três nós na mesma corda.
  ARTE.no = {
    esp: 8,
    para(e) {
      const NOS = [70, 92, 114];
      const p = (u) => {
        let h = cone(u) * (u > 60 ? 1.08 : 1);
        for (const n of NOS) h += calombo(u, n, 3.6, 1.5);
        return u > 125 ? h + (u - 125) * 0.28 : h;
      };
      return tornear(e, 8, p, (x) => {
        madeira(x, 0, 62, '#c99e63', '#7b4a20', 12);
        faixa(x, 60, T, '#8d6a3f');
        for (let i = 56; i < 134; i += 1.35) {
          const no = NOS.some((n) => Math.abs(n - i) < 3);
          const d = no ? -2.6 : 2;
          risco(x, [[i, -3.4], [i + d, 3.4]], '#d9bb84', 0.8);
          risco(x, [[i + 0.55, -3.4], [i + d + 0.55, 3.4]], '#4b3118', 0.24);
        }
        for (const n of NOS) {
          for (const s of [-1, 1]) {
            x.beginPath();
            x.ellipse(n + s * 1.1, 0, 1.5, 3.3, s * 0.5, 0, PI2);
            x.strokeStyle = '#4b3118';
            x.lineWidth = 1.05;
            x.stroke();
            x.strokeStyle = '#e8cc96';
            x.lineWidth = 0.7;
            x.stroke();
          }
          circ(x, n, 0, 0.55, '#1a0f08');
        }
        const r = semente(6);
        for (let i = 0; i < 16; i++) risco(x, [[124.6, (r() - 0.5) * 2.4], [128.4, (r() - 0.5) * 5.4]], i % 2 ? '#e8cc96' : '#6b4722', 0.28);
        faixa(x, 123.4, 124.8, '#a8322a');
        faixa(x, 59.4, 61, '#a8322a');
      });
    },
  };

  // ---------- incomuns ----------
  ARTE.chave = {
    esp: 14,
    para(e) {
      const p = (u) => Math.min(cone(u), 1.35) + calombo(u, 60, 1.5, 0.8) + calombo(u, 66, 1, 0.45) + calombo(u, 100, 1.7, 0.95) + calombo(u, 104.5, 1.1, 0.5) - (u > 113 ? 0.35 : 0) - (u > 117 ? (u - 117) * 0.6 : 0);
      const cv = tornear(e, 14, p, (x) => {
        faixa(x, 0, 58, '#2c2f33');
        for (let i = 8; i < 56; i += 8) faixa(x, i, i + 0.5, '#6f747b');
        faixa(x, 58, T, '#a9762f');
        const r = semente(21);
        for (let i = 0; i < 40; i++) circ(x, 58 + r() * 70, (r() - 0.5) * 4, 0.3 + r() * 1.2, r() < 0.5 ? 'rgba(60,110,84,.25)' : 'rgba(70,34,8,.22)');
        for (let i = 0; i < 9; i++) sinal(x, i * 3 + 1, 70.5 + i * 3.2, 0, 0.75, '#4d2c08');
        for (const u of [58, 66, 99, 104]) argola(x, u, 1.6, LATAO);
      });
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 7 * e);
      const ouro = x.createLinearGradient(0, -6.5, 0, 6.5);
      ouro.addColorStop(0, '#ffe3a0');
      ouro.addColorStop(0.45, '#c08a35');
      ouro.addColorStop(1, '#6b4212');
      x.fillStyle = ouro;
      x.strokeStyle = '#3f2407';
      x.lineWidth = 0.22;
      // palhetão da chave
      x.beginPath();
      [[84, 1], [84, 5.6], [86.4, 5.6], [86.4, 3.6], [87.8, 3.6], [87.8, 5.6], [89.8, 5.6], [89.8, 4.2], [91.2, 4.2], [91.2, 5.6], [93.6, 5.6], [93.6, 1]].forEach((q) => x.lineTo(...q));
      x.closePath();
      x.fill();
      x.stroke();
      // argola em trevo
      x.lineWidth = 1.5;
      for (const [cx, cy] of [[116.4, -3.1], [116.4, 3.1], [122.6, 0]]) {
        x.strokeStyle = '#3f2407';
        x.lineWidth = 1.85;
        x.beginPath();
        x.arc(cx, cy, 3, 0, PI2);
        x.stroke();
      }
      for (const [cx, cy] of [[116.4, -3.1], [116.4, 3.1], [122.6, 0]]) {
        x.strokeStyle = ouro;
        x.lineWidth = 1.4;
        x.beginPath();
        x.arc(cx, cy, 3, 0, PI2);
        x.stroke();
      }
      circ(x, 118.4, 0, 1.5, '#3f2407');
      circ(x, 118.4, 0, 1.2, '#2f9a8a');
      circ(x, 118, -0.4, 0.4, '#d8fff2');
      return cv;
    },
    vivo(x, t, a) {
      // um fio de luz procura a fechadura
      const u = 62 + ((t * 13) % 52);
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = a * 0.5 * Math.sin(((u - 62) / 52) * Math.PI);
      clarao(x, '255,226,150', u, -0.4, 2.6);
      x.globalAlpha = a * (0.45 + 0.3 * Math.sin(t * 2));
      clarao(x, '80,230,200', 118.4, 0, 3);
    },
  };

  ARTE.relogio = {
    esp: 14,
    para(e) {
      const p = (u) => cone(u) + calombo(u, 60, 1.4, 0.7) + calombo(u, 98, 1.6, 0.9) + (u > 61 && u < 97 ? 0.35 : 0) + calombo(u, 126.6, 2, 0.6);
      const cv = tornear(e, 14, p, (x) => {
        madeira(x, 0, 60, '#6e3b22', '#2c130a', 31);
        faixa(x, 60, 98, '#1b2426');
        // engrenagens atrás do vidro
        const r = semente(17);
        for (let i = 0; i < 11; i++) {
          const u = 64 + i * 3.2;
          const y = (i % 2 ? 0.7 : -0.6) + (r() - 0.5) * 0.4;
          const k = 1 + r() * 0.8;
          const cor = i % 3 ? '#c9953e' : '#b8683a';
          x.strokeStyle = cor;
          x.lineWidth = 0.42;
          x.beginPath();
          for (let q = 0; q < 10; q++) {
            const b = (q / 10) * PI2 + i;
            x.moveTo(u + Math.cos(b) * k * 0.75, y + Math.sin(b) * k * 0.75);
            x.lineTo(u + Math.cos(b) * k * 1.2, y + Math.sin(b) * k * 1.2);
          }
          x.stroke();
          anel(x, u, y, k * 0.75, cor, 0.36);
          circ(x, u, y, 0.25, '#ffe7a6');
        }
        faixa(x, 98, T, '#6e3b22');
        for (const u of [59, 97, 101]) argola(x, u, 2, LATAO);
        argola(x, 124.6, 3.4, LATAO);
      }, 0.6);
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 7 * e);
      circ(x, 113, 0, 6.6, '#5a3610');
      circ(x, 113, 0, 6.2, '#d7a550');
      circ(x, 113, 0, 5.3, '#5a3610');
      circ(x, 113, 0, 5, '#f3e9cf');
      for (let i = 0; i < 12; i++) {
        const b = (i / 12) * PI2;
        const k = i % 3 ? 4.1 : 3.5;
        risco(x, [[113 + Math.cos(b) * k, Math.sin(b) * k], [113 + Math.cos(b) * 4.6, Math.sin(b) * 4.6]], '#2a1510', i % 3 ? 0.26 : 0.55);
      }
      // parado às 11h55
      x.lineCap = 'round';
      const ponteiro = (h, l, k) => {
        const b = h * PI2 - Math.PI / 2;
        risco(x, [[113, 0], [113 + Math.cos(b) * l, Math.sin(b) * l]], '#2a1510', k);
      };
      ponteiro(11.92 / 12, 2.5, 0.75);
      ponteiro(55 / 60, 3.6, 0.5);
      x.globalAlpha = 0.5;
      x.strokeStyle = '#fff';
      x.lineWidth = 0.5;
      x.beginPath();
      x.arc(113, 0, 4.3, 3.6, 4.6);
      x.stroke();
      x.globalAlpha = 1;
      return cv;
    },
    vivo(x, t, a) {
      // o ponteiro dos segundos tenta passar e não consegue
      const s = t % 1;
      const b = (57 / 60) * PI2 - Math.PI / 2 + (s < 0.18 ? Math.sin((s / 0.18) * Math.PI) * 0.16 : 0);
      x.globalAlpha = a;
      x.lineCap = 'round';
      risco(x, [[113 - Math.cos(b), -Math.sin(b)], [113 + Math.cos(b) * 4.2, Math.sin(b) * 4.2]], '#c4281c', 0.28);
      circ(x, 113, 0, 0.55, '#c4281c');
    },
  };

  // ---------- raros ----------
  const LAB = (() => {
    const C = 44;
    const L = 4;
    const r = semente(99);
    const cel = Array.from({ length: C * L }, () => 0); // 1 direita, 2 baixo
    const visto = new Set([0]);
    const pai = {};
    const pilha = [0];
    while (pilha.length) {
      const i = pilha[pilha.length - 1];
      const c = i % C;
      const l = (i / C) | 0;
      const op = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => c + a >= 0 && c + a < C && l + b >= 0 && l + b < L && !visto.has(i + a + b * C));
      if (!op.length) {
        pilha.pop();
        continue;
      }
      const [a, b] = op[Math.floor(r() * op.length)];
      const j = i + a + b * C;
      if (a) cel[Math.min(i, j)] |= 1;
      else cel[Math.min(i, j)] |= 2;
      visto.add(j);
      pai[j] = i;
      pilha.push(j);
    }
    const cam = [];
    for (let i = C * L - 1; i !== undefined; i = pai[i]) cam.push(i);
    const P = 1.25;
    const Q = 0.98;
    const pos = (i) => [62 + ((i % C) + 0.5) * P, (((i / C) | 0) + 0.5 - L / 2) * Q];
    return { C, L, cel, P, Q, cam: cam.reverse().map(pos) };
  })();
  ARTE.labirinto = {
    esp: 9,
    para(e) {
      const p = (u) => (u < 58 ? cone(u) : u < 61 ? cone(u) + ((u - 58) / 3) * 1 : 2.15) - (u > 126.5 ? (u - 126.5) * 0.5 : 0);
      return tornear(e, 9, p, (x) => {
        madeira(x, 0, 58, '#cfc6b2', '#7d7464', 40);
        faixa(x, 58, T, '#4c5750');
        const r = semente(33);
        for (let i = 0; i < 90; i++) circ(x, 58 + r() * 70, (r() - 0.5) * 5, 0.2 + r() * 0.9, r() < 0.4 ? 'rgba(120,160,90,.3)' : 'rgba(15,22,20,.25)');
        const { C, L, cel, P, Q } = LAB;
        x.lineCap = 'square';
        for (const [cor, d, l] of [['#1b2320', 0.1, 0.34], ['#a9b7a2', 0, 0.2]]) {
          x.strokeStyle = cor;
          x.lineWidth = l;
          x.beginPath();
          for (let i = 0; i < C * L; i++) {
            const u = 62 + (i % C) * P + d;
            const y = (((i / C) | 0) - L / 2) * Q + d;
            if (!(cel[i] & 1) && i % C < C - 1) x.moveTo(u + P, y), x.lineTo(u + P, y + Q);
            if (!(cel[i] & 2) && i < C * (L - 1)) x.moveTo(u, y + Q), x.lineTo(u + P, y + Q);
          }
          x.rect(62 + d, (-L / 2) * Q + d, C * P, L * Q);
          x.stroke();
        }
        argola(x, 57, 2.4, PRATA);
        argola(x, 118.6, 2.4, PRATA);
        faixa(x, 121, T, '#2b332e');
        sinal(x, 6, 124.2, 0, 1.5, '#a9b7a2');
      }, 0.22);
    },
    vivo(x, t, a) {
      const cam = LAB.cam;
      const k = (t * 13) % (cam.length + 26);
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 15; i++) {
        const q = cam[Math.floor(k - i)];
        if (!q) continue;
        x.globalAlpha = a * (1 - i / 15) * 0.85;
        clarao(x, '150,255,170', q[0], q[1], i ? 0.95 : 1.9);
      }
      if (k > cam.length) {
        x.globalAlpha = a * (1 - (k - cam.length) / 26);
        clarao(x, '150,255,170', 124.2, 0, 4);
      }
    },
  };

  ARTE.coruja = {
    esp: 14,
    para(e) {
      const p = (u) => cone(u) + (u > 100 ? calombo(u, 117, 15, 3.6) : 0) + calombo(u, 62, 1.4, 0.7);
      const cv = tornear(e, 14, p, (x) => {
        madeira(x, 0, 62, '#8a6a4a', '#3a2415', 50);
        faixa(x, 62, T, '#5d4028');
        // penas em escama
        for (let u = 126; u > 60; u -= 1.9) {
          const h = p(u);
          const n = h > 3 ? 7 : 4;
          for (let i = 0; i < n; i++) {
            const y = ((i + ((u * 10) % 2 < 1 ? 0.5 : 0)) / n - 0.5) * 2.3 * h;
            const claro = (i + Math.round(u)) % 3;
            x.fillStyle = ['#7d593a', '#a8855a', '#46301e'][claro];
            x.beginPath();
            x.ellipse(u, y, 1.7, (h / n) * 1.25, 0, 0, PI2);
            x.fill();
            risco(x, [[u - 1.5, y], [u + 0.8, y]], 'rgba(240,220,180,.5)', 0.14);
          }
        }
        argola(x, 61, 2.2, LATAO);
      }, 0.18);
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 7 * e);
      // disco da cara e orelhas
      x.fillStyle = '#8a6238';
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(121.5, s * 3);
        x.quadraticCurveTo(125.5, s * 5.6, 127.7, s * 6.3);
        x.quadraticCurveTo(126.4, s * 3.4, 124.5, s * 0.8);
        x.fill();
      }
      for (const s of [-1, 1]) {
        x.fillStyle = '#d8bd8c';
        x.beginPath();
        x.ellipse(117.4, s * 2.35, 4.2, 2.75, s * 0.16, 0, PI2);
        x.fill();
        for (let i = 0; i < 16; i++) {
          const b = (i / 16) * PI2;
          risco(x, [[117.6 + Math.cos(b) * 2.3, s * 2.3 + Math.sin(b) * 2.1], [117.4 + Math.cos(b) * 3.8, s * 2.35 + Math.sin(b) * 2.5]], 'rgba(90,55,25,.55)', 0.16);
        }
        circ(x, 117.6, s * 2.3, 2.15, '#2a1a0f');
      }
      x.fillStyle = '#e0a13a';
      x.beginPath();
      x.moveTo(111.2, 0);
      x.quadraticCurveTo(114, -1.1, 116.4, 0);
      x.quadraticCurveTo(114, 1.1, 111.2, 0);
      x.fill();
      return cv;
    },
    vivo(x, t, a) {
      const c = t % 5.2;
      const abre = c > 4.7 ? Math.abs(1 - (c - 4.7) * 4) : 1;
      const pup = 0.85 + 0.35 * Math.sin(t * 0.9);
      const olha = Math.sin(t * 0.6) * 0.45;
      x.globalAlpha = a;
      for (const s of [-1, 1]) {
        x.save();
        x.translate(117.6, s * 2.3);
        x.scale(Math.max(0.06, abre), 1);
        circ(x, 0, 0, 1.85, '#f5a81c');
        circ(x, 0, 0, 1.4, '#ffd34d');
        circ(x, olha * 0.5, 0, pup, '#120a05');
        circ(x, 0.5, -0.5, 0.34, '#fff');
        x.restore();
      }
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = a * 0.25 * abre;
      clarao(x, '255,190,60', 117.6, -2.3, 4);
      clarao(x, '255,190,60', 117.6, 2.3, 4);
    },
  };

  // ---------- épicos ----------
  ARTE.mare = {
    esp: 12,
    para(e) {
      const p = (u) => (u < 58 ? cone(u) : u < 63 ? cone(u) + ((u - 58) / 5) * 1.5 : u < 120 ? 2.75 + Math.sin(((u - 63) / 57) * Math.PI) * 0.7 : 2.75 - (u - 120) * 0.19) + calombo(u, 61, 1.6, 0.5) + calombo(u, 121, 1.6, 0.5);
      ARTE.mare.p = p;
      return tornear(e, 12, p, (x) => {
        faixa(x, 0, 58, '#e8f0ea');
        for (let i = 0; i < 9; i++) {
          x.globalAlpha = 0.5;
          risco(x, [[6 + i * 6, -1.4], [9 + i * 6, 0], [6 + i * 6, 1.4]], '#7fb9b5', 0.3);
          x.globalAlpha = 1;
        }
        const gr = x.createLinearGradient(0, -3, 0, 3);
        gr.addColorStop(0, '#0f3f55');
        gr.addColorStop(1, '#062231');
        faixa(x, 58, T, gr);
        argola(x, 59.2, 3.4, PRATA);
        argola(x, 119.4, 3.4, PRATA);
        // coral no fundo do frasco
        const r = semente(71);
        for (let i = 0; i < 26; i++) {
          const u = 65 + r() * 52;
          const h = 0.6 + r() * 1.5;
          risco(x, [[u, 3.4], [u + (r() - 0.5) * 1.4, 3.4 - h], [u + (r() - 0.5) * 2, 3.2 - h * 1.5]], ['#e4707a', '#f0a35c', '#7a5bb0'][i % 3], 0.34);
        }
        faixa(x, 122.8, T, '#dfe8ea');
      }, 0.5);
    },
    vivo(x, t, a) {
      const p = ARTE.mare.p;
      x.save();
      x.beginPath();
      for (let u = 63; u <= 119; u += 1) x.lineTo(u, -p(u) + 0.35);
      for (let u = 119; u >= 63; u -= 1) x.lineTo(u, p(u) - 0.35);
      x.clip();
      for (const [f, y0, cor] of [[0.9, -0.5, 'rgba(40,150,170,.5)'], [1.25, 0.1, 'rgba(70,210,205,.42)']]) {
        x.globalAlpha = a;
        x.fillStyle = cor;
        x.beginPath();
        x.moveTo(62, 6);
        for (let u = 62; u <= 120; u += 1) x.lineTo(u, y0 + Math.sin(u * 0.32 * f + t * 2.1 * f) * 0.55 + Math.sin(u * 0.11 - t) * 0.4);
        x.lineTo(120, 6);
        x.fill();
      }
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.35 + i * 0.37) % 1;
        x.globalAlpha = a * (1 - k) * 0.9;
        anel(x, 66 + ((i * 23.7) % 50) + Math.sin(t * 2 + i) * 0.4, 2.8 - k * 3.6, 0.16 + (i % 3) * 0.09, '#dffcff', 0.12);
      }
      // águas-vivas
      for (let i = 0; i < 3; i++) {
        const u = 64 + ((t * 2.2 + i * 19) % 54);
        const y = 0.7 + Math.sin(t * 1.3 + i * 2) * 0.8;
        const b = 0.75 + Math.sin(t * 4 + i) * 0.16;
        x.globalCompositeOperation = 'lighter';
        x.globalAlpha = a * 0.55;
        clarao(x, '190,140,255', u, y, 2.7);
        x.globalCompositeOperation = 'source-over';
        x.globalAlpha = a * 0.92;
        x.fillStyle = '#e6d2ff';
        x.beginPath();
        x.ellipse(u, y, 0.85 * b, 0.8, 0, -Math.PI / 2, Math.PI / 2);
        x.fill();
        for (let q = -1; q <= 1; q++) risco(x, [[u, y + q * 0.45], [u - 1, y + q * 0.5 + Math.sin(t * 5 + q) * 0.2], [u - 1.9, y + q * 0.42 - Math.sin(t * 5 + q) * 0.2]], '#cdb0ff', 0.13);
      }
      x.restore();
    },
  };

  ARTE.eclipse = {
    esp: 14,
    para(e) {
      const p = (u) => cone(u) + calombo(u, 63, 1.6, 0.6) + calombo(u, 101, 1.6, 0.9) - (u > 116 ? (u - 116) * 0.8 : 0);
      const cv = tornear(e, 14, p, (x) => {
        faixa(x, 0, T, '#17131f');
        const r = semente(55);
        for (let i = 0; i < 70; i++) circ(x, 6 + r() * 98, (r() - 0.5) * 3, 0.06 + r() * 0.1, '#e9d9ff');
        argola(x, 62, 2.2, LATAO);
        argola(x, 100, 2.4, LATAO);
        // fases da lua, de nova a cheia
        for (let i = 0; i < 7; i++) {
          const u = 69 + i * 4.7;
          circ(x, u, 0, 1.15, '#2f2839');
          x.save();
          x.beginPath();
          x.arc(u, 0, 1.05, 0, PI2);
          x.clip();
          circ(x, u, 0, 1.1, '#f4e6bd');
          if (i < 6) circ(x, u - 0.05 - i * 0.36, 0, 1.13, '#1c1726');
          x.restore();
        }
      }, 0.32);
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 7 * e);
      circ(x, 116, 0, 5.4, '#c9953e');
      circ(x, 116, 0, 4.95, '#3a1c08');
      circ(x, 116, 0, 4, '#0a070d');
      return cv;
    },
    vivo(x, t, a) {
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = a * (0.55 + 0.15 * Math.sin(t * 1.7));
      clarao(x, '255,150,50', 116, 0, 9.5);
      x.fillStyle = '#ffce6b';
      for (let i = 0; i < 18; i++) {
        const b = (i / 18) * PI2 + t * 0.22;
        const k = 4.7 + 1.5 * (0.5 + 0.5 * Math.sin(i * 2.4 + t * 2.6));
        x.globalAlpha = a * 0.8;
        x.beginPath();
        x.moveTo(116 + Math.cos(b - 0.1) * 3.9, Math.sin(b - 0.1) * 3.9);
        x.lineTo(116 + Math.cos(b) * k, Math.sin(b) * k);
        x.lineTo(116 + Math.cos(b + 0.1) * 3.9, Math.sin(b + 0.1) * 3.9);
        x.fill();
      }
      const f = (t * 0.9) % 8;
      for (let i = 0; i < 7; i++) {
        const d = Math.abs(f - i);
        if (d < 1) (x.globalAlpha = a * (1 - d) * 0.8), clarao(x, '255,235,180', 69 + i * 4.7, 0, 2.8);
      }
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = a;
      circ(x, 116, 0, 3.9, '#08060b');
      anel(x, 116, 0, 3.9, 'rgba(255,214,130,.9)', 0.18);
      // anel de diamante
      x.globalCompositeOperation = 'lighter';
      clarao(x, '255,255,240', 116 + Math.cos(t * 0.5) * 3.9, Math.sin(t * 0.5) * 3.9, 1.9);
    },
  };

  // ---------- lendários ----------
  // Boitatá: a cobra de fogo do folclore, toda feita de olhos.
  ARTE.boitata = {
    esp: 14,
    para(e) {
      const p = (u) => cone(u) + (u > 60 ? 0.3 : 0) + calombo(u, 60, 1.6, 0.8) + calombo(u, 125.5, 3.4, 1.1);
      return tornear(e, 14, p, (x) => {
        faixa(x, 0, T, '#231310');
        const r = semente(13);
        // tronco queimado com brasa nas rachaduras
        for (let i = 0; i < 120; i++) {
          const u = 5 + r() * 121;
          const y = (r() - 0.5) * 3.6;
          const l = 1 + r() * 3.5;
          const q = [[u, y], [u + l * 0.4, y + (r() - 0.5) * 0.6], [u + l, y + (r() - 0.5) * 0.7]];
          risco(x, q, u > 40 || r() < 0.3 ? '#d8481a' : '#4a2a20', 0.3);
          if (u > 40) risco(x, q, '#ffb347', 0.11);
        }
        argola(x, 59, 2.2, COBRE);
        argola(x, 122.4, 1.6, COBRE);
        faixa(x, 124, T, '#120806');
      }, 0.22);
    },
    vivo(x, t, a) {
      const fim = 121;
      const fase = (u) => u * 0.3 - t * 2.2;
      const y = (u) => Math.sin(fase(u)) * (1.95 + (u - 58) * 0.008);
      // só a metade da volta que passa na frente do taco aparece
      const frente = (u) => Math.cos(fase(u));
      x.globalCompositeOperation = 'lighter';
      for (let u = 60; u < fim; u += 1.7) {
        const v = 0.5 + 0.5 * Math.sin(t * 9 + u * 1.7);
        const f = frente(u) > 0 ? 1 : 0.35;
        x.globalAlpha = a * (0.16 + 0.16 * v) * f;
        clarao(x, '40,120,255', u, y(u), 3.6 + v);
        x.globalAlpha = a * (0.16 + 0.16 * v) * f;
        clarao(x, '255,110,20', u, y(u) - 0.3, 2.4 + v * 0.8);
      }
      // corpo
      x.globalCompositeOperation = 'source-over';
      x.lineCap = 'round';
      x.globalAlpha = a;
      for (const [cor, l] of [['#7c1c08', 2.5], ['#f2661a', 2], ['#ffb52e', 1.05]])
        for (let u = 62; u < fim; u += 0.6) {
          const f = frente(u);
          if (f <= 0) continue;
          risco(x, [[u, y(u)], [u + 0.65, y(u + 0.65)]], cor, l * Math.min(1, 0.35 + f * 1.6) * Math.min(1, (fim + 6 - u) / 40));
        }
      // olhos ao longo do corpo
      for (let i = 0; i < 16; i++) {
        const u = 67 + i * 3.4;
        if (frente(u) < 0.3) continue;
        const k = Math.min(1, (fim + 10 - u) / 44);
        const pisca = Math.sin(t * 1.1 + i * 2.3) > 0.93 ? 0.15 : 1;
        x.save();
        x.translate(u, y(u));
        x.scale(k, k * pisca);
        x.fillStyle = '#f3feff';
        x.beginPath();
        x.ellipse(0, 0, 0.92, 0.72, 0, 0, PI2);
        x.fill();
        circ(x, Math.sin(t + i) * 0.22, 0, 0.44, '#0c2f7a');
        x.restore();
      }
      // cabeça
      const cy = y(61);
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = a * 0.8;
      clarao(x, '90,170,255', 62, cy, 4.6);
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = a;
      x.fillStyle = '#f2661a';
      x.strokeStyle = '#7c1c08';
      x.lineWidth = 0.3;
      x.beginPath();
      x.moveTo(56.6, cy);
      x.quadraticCurveTo(60, cy - 3.2, 65.6, cy - 1);
      x.lineTo(65.6, cy + 1);
      x.quadraticCurveTo(60, cy + 3.2, 56.6, cy);
      x.fill();
      x.stroke();
      circ(x, 61.4, cy - 0.85, 0.72, '#dff6ff');
      circ(x, 61.4, cy + 0.85, 0.72, '#dff6ff');
      circ(x, 61.1, cy - 0.85, 0.38, '#0c2f7a');
      circ(x, 61.1, cy + 0.85, 0.38, '#0c2f7a');
      // fagulhas
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        const k = (t * 0.8 + i * 0.29) % 1;
        x.globalAlpha = a * (1 - k);
        clarao(x, i % 3 ? '255,170,60' : '110,180,255', 64 + ((i * 17.3) % 56) + k * 4, (i % 2 ? 1 : -1) * (1 + k * 4.4), 0.6 * (1.3 - k));
      }
    },
  };

  // A bola que não existe: a número 16.
  ARTE.sexta = {
    esp: 14,
    para(e) {
      const p = (u) => (u > 119 ? 0 : u > 113 ? 1.2 : cone(u)) + calombo(u, 58, 1.8, 0.9) + calombo(u, 108.5, 2.2, 1.2) + (u > 60 && u < 106 ? 0.4 : 0);
      const cv = tornear(e, 14, p, (x) => {
        faixa(x, 0, 58, '#efe6d2');
        for (let i = 0; i < 11; i++) sinal(x, i * 5 + 2, 10 + i * 4.3, 0, 0.62, '#8f7cc0');
        const gr = x.createLinearGradient(58, 0, 108, 0);
        gr.addColorStop(0, '#12082b');
        gr.addColorStop(0.5, '#3a1466');
        gr.addColorStop(1, '#0a1f4a');
        faixa(x, 58, T, gr);
        const r = semente(161);
        for (let i = 0; i < 26; i++) {
          x.globalAlpha = 0.25;
          clarao(x, i % 2 ? '255,90,200' : '80,170,255', 60 + r() * 46, (r() - 0.5) * 3, 1.5 + r() * 3);
        }
        x.globalAlpha = 1;
        for (let i = 0; i < 80; i++) circ(x, 60 + r() * 47, (r() - 0.5) * 3.8, 0.06 + r() * 0.13, '#fff');
        argola(x, 56.8, 2.6, PRATA);
        argola(x, 107, 3, PRATA);
        faixa(x, 110, T, '#c7cad6');
      }, 0.36);
      const x = cv.getContext('2d');
      x.setTransform(e, 0, 0, e, 0, 7 * e);
      // garra
      x.strokeStyle = '#8d91a3';
      x.lineWidth = 1;
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(110.5, s * 1.2);
        x.quadraticCurveTo(113, s * 5.8, 119.4, s * 5.6);
        x.stroke();
      }
      const gr = x.createRadialGradient(118, -2, 0.4, 120, 0, 5);
      gr.addColorStop(0, '#b78bff');
      gr.addColorStop(0.4, '#4a1d8c');
      gr.addColorStop(1, '#0b0522');
      circ(x, 120, 0, 5, gr);
      return cv;
    },
    vivo(x, t, a) {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 13; i++) {
        const v = Math.max(0, Math.sin(t * 2.2 + i * 1.9));
        x.globalAlpha = a * v * 0.9;
        clarao(x, '255,255,255', 61 + ((i * 13.7) % 45), Math.sin(i * 7) * 1.4, 0.85);
      }
      // os sinais acendem um a um
      const f = (t * 3) % 16;
      for (let i = 0; i < 11; i++) {
        const d = Math.abs(f - i);
        if (d < 2) (x.globalAlpha = a * (1 - d / 2) * 0.85), clarao(x, '150,110,255', 10 + i * 4.3, 0, 1.9);
      }
      x.globalAlpha = a * (0.4 + 0.15 * Math.sin(t * 2));
      clarao(x, '150,90,255', 120, 0, 8);
      x.globalCompositeOperation = 'source-over';
      // quinze bolas pequenas em órbita: metade passa por trás
      const orbita = (naFrente) => {
        for (let i = 1; i <= 15; i++) {
          const b = (i / 15) * PI2 + t * 0.6;
          const z = Math.sin(b);
          if (z > 0 !== naFrente) continue;
          const ox = Math.cos(b) * 6.7;
          const oy = z * 1.9;
          x.globalAlpha = a * (naFrente ? 1 : 0.55);
          circ(x, 120 + ox * 0.42 - oy * 0.9, ox * 0.9 + oy * 0.42, 0.55 + z * 0.14, CP.CORES[i]);
        }
      };
      orbita(false);
      x.globalAlpha = a * 0.96;
      circ(x, 120, 0, 4.4, '#2a1060');
      x.globalAlpha = a;
      circ(x, 120, 0, 2.6, '#f6f0ff');
      x.fillStyle = '#1b0b3d';
      x.font = '700 3.6px "Barlow Condensed","Arial Narrow",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.save();
      x.translate(120, 0);
      x.rotate(Math.sin(t * 0.7) * 0.5);
      x.fillText('16', 0, 0.2);
      x.restore();
      circ(x, 117.9, -2.6, 0.7, 'rgba(255,255,255,.75)');
      orbita(true);
    },
  };

  CP.tacosArte = ARTE;
  CP.luz = luz;
})(window);
