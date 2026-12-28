// Mesas personalizadas: cada tema troca o piso, o desenho do pano, o filete da
// madeira, as marcas da tabela, o metal das cantoneiras e o que se mexe em volta.
// Tudo em unidades de mesa (200 x 100).
(function (g) {
  const CP = g.CP;
  const W = 200;
  const H = 100;
  const PI2 = Math.PI * 2;
  const semente = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const foraDaMesa = (px, py, f) => px < -13 - f || px > W + 13 + f || py < -13 - f || py > H + 13 + f;
  // espalha pontos com distância mínima entre eles
  function espalhar(s, n, alcance, dist, vale) {
    const r = semente(s);
    const out = [];
    for (let k = 0; k < n * 30 && out.length < n; k++) {
      const p = [W / 2 + (r() - 0.5) * 2 * alcance, H / 2 + (r() - 0.5) * 2 * alcance, r()];
      if (vale && !vale(p)) continue;
      if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > dist)) out.push(p);
    }
    return out;
  }
  const circ = (x, a, b, r, cor) => {
    x.fillStyle = cor;
    x.beginPath();
    x.arc(a, b, r, 0, PI2);
    x.fill();
  };

  // ---------- Igarapé ----------
  // Folha de vitória-régia vista de cima.
  function folha(x, px, py, r, a, [fundo, borda, veia]) {
    x.save();
    x.translate(px, py);
    x.rotate(a);
    x.fillStyle = borda;
    x.beginPath();
    x.arc(0, 0, r, 0.12, PI2 - 0.12);
    x.lineTo(r * 0.15, 0);
    x.fill();
    x.fillStyle = fundo;
    x.beginPath();
    x.arc(0, 0, r * 0.9, 0.14, PI2 - 0.14);
    x.lineTo(r * 0.2, 0);
    x.fill();
    x.strokeStyle = veia;
    x.lineWidth = r * 0.028;
    x.beginPath();
    for (let i = 1; i < 14; i++) {
      const b = 0.14 + (i / 14) * (PI2 - 0.28);
      x.moveTo(0, 0);
      x.lineTo(Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62);
      for (const d of [-0.12, 0.12]) {
        x.moveTo(Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62);
        x.lineTo(Math.cos(b + d) * r * 0.88, Math.sin(b + d) * r * 0.88);
      }
    }
    x.stroke();
    x.restore();
  }
  function flor(x, px, py, r, cor, miolo, opaco) {
    const base = opaco || 1;
    x.save();
    x.translate(px, py);
    for (const [n, k, al] of [[9, 1, 0.8], [7, 0.68, 1]]) {
      x.globalAlpha = al * base;
      x.fillStyle = cor;
      for (let i = 0; i < n; i++) {
        x.save();
        x.rotate((i / n) * PI2 + k);
        x.beginPath();
        x.moveTo(0, 0);
        x.quadraticCurveTo(r * 0.5 * k, -r * 0.34 * k, r * k, 0);
        x.quadraticCurveTo(r * 0.5 * k, r * 0.34 * k, 0, 0);
        x.fill();
        x.restore();
      }
    }
    circ(x, 0, 0, r * 0.2, miolo);
    x.globalAlpha = 1;
    x.restore();
  }
  const ondas = (x, s, n, alcance, cor, l) => {
    const r = semente(s);
    x.strokeStyle = cor;
    x.lineWidth = l;
    x.lineCap = 'round';
    x.beginPath();
    for (let i = 0; i < n; i++) {
      const a = W / 2 + (r() - 0.5) * 2 * alcance;
      const b = H / 2 + (r() - 0.5) * 2 * alcance;
      const c = 5 + r() * 14;
      x.moveTo(a, b);
      x.quadraticCurveTo(a + c * 0.25, b - 1.3, a + c * 0.5, b);
      x.quadraticCurveTo(a + c * 0.75, b + 1.3, a + c, b);
    }
    x.stroke();
  };

  const igarape = {
    metal: ['#cdeccd', '#5e9f82', '#2a5b4c', '#9bd0ab'],
    piso(x, [fundo, onda, verde], al) {
      x.fillStyle = fundo;
      x.fillRect(W / 2 - al * 2, H / 2 - al * 2, al * 4, al * 4);
      ondas(x, 9, 260, al * 1.3, onda, 0.5);
      ondas(x, 10, 120, al * 1.3, 'rgba(160,220,200,.16)', 0.35);
      const f = espalhar(23, 60, al * 1.1, 19, ([a, b]) => foraDaMesa(a, b, -7));
      for (const [a, b, k] of f) {
        const r = 6 + k * 6;
        x.save();
        x.globalAlpha = 0.4;
        circ(x, a + 1, b + 2, r * 1.02, '#02100f');
        x.restore();
        folha(x, a, b, r, k * 40, k > 0.5 ? ['#3f8a4c', '#a9c96b', '#76b061'] : ['#2f7348', '#b8674a', '#5fa05c']);
        if (k > 0.72) flor(x, a + r * 0.45, b - r * 0.3, r * 0.42, '#f6b9cf', '#ffd35c');
      }
    },
    // grega de cerâmica: degraus que se enrolam
    filete(x, comp, claro, escuro) {
      x.fillStyle = escuro;
      x.fillRect(0, -1.75, comp, 3.5);
      const n = Math.round(comp / 5.4);
      const p = comp / n;
      x.strokeStyle = claro;
      x.lineWidth = 0.42;
      x.lineJoin = 'miter';
      x.lineCap = 'butt';
      x.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i * p;
        const u = p / 9;
        const s = i % 2 ? -1 : 1;
        [[0, 1.05], [7.4, 1.05], [7.4, -1.05], [1.6, -1.05], [1.6, 0.35], [5.6, 0.35], [5.6, -0.35], [3.4, -0.35]].forEach(([q, y], k) => (k ? x.lineTo(a + q * u, y * s) : x.moveTo(a + q * u, y * s)));
      }
      x.stroke();
      x.fillStyle = claro;
      x.fillRect(0, -1.75, comp, 0.26);
      x.fillRect(0, 1.49, comp, 0.26);
    },
    mira(x) {
      flor(x, 0, 0, 1.75, '#ffd9e4', '#e39c0c');
    },
    pano(x) {
      ondas(x, 31, 90, 100, 'rgba(190,240,220,.07)', 0.5);
      const f = [[28, 24, 13, 0.4], [96, 70, 16, 2.2], [150, 26, 12, 3.6], [178, 78, 14, 5], [62, 84, 9, 1.2], [118, 14, 7, 4.2], [12, 70, 8, 5.6]];
      for (const [a, b, r, g0] of f) folha(x, a, b, r, g0, ['rgba(120,200,140,.1)', 'rgba(170,225,150,.13)', 'rgba(200,245,190,.13)']);
      flor(x, 103, 64, 6, '#ffc4d8', '#ffe08a', 0.38);
      flor(x, 32, 20, 4.6, '#ffc4d8', '#ffe08a', 0.38);
      flor(x, 182, 74, 5, '#ffc4d8', '#ffe08a', 0.38);
    },
    canto(x, ehCanto) {
      x.strokeStyle = 'rgba(16,52,42,.75)';
      x.lineWidth = 0.28;
      x.beginPath();
      if (ehCanto)
        for (const [a, b] of [[-11.4, 0.2], [0.2, -11.4]]) {
          const h = a < b;
          x.moveTo(a, b);
          h ? x.lineTo(a, b + 7) : x.lineTo(a + 7, b);
          for (let i = 1; i < 5; i++) {
            const k = i * 1.35;
            if (h) x.moveTo(a, b + k), x.lineTo(a - 1, b + k + 0.9), x.moveTo(a, b + k), x.lineTo(a + 1, b + k + 0.9);
            else x.moveTo(a + k, b), x.lineTo(a + k + 0.9, b - 1), x.moveTo(a + k, b), x.lineTo(a + k + 0.9, b + 1);
          }
        }
      x.stroke();
    },
    // vaga-lumes sobre a água
    vivo(x, v, t, luz) {
      const p = this.pts || (this.pts = espalhar(77, 22, 150, 16, ([a, b]) => foraDaMesa(a, b, 3)));
      x.globalCompositeOperation = 'lighter';
      p.forEach(([a, b, k], i) => {
        const br = Math.max(0, Math.sin(t * (0.7 + k) + i * 2.1));
        if (br < 0.05) return;
        const q = v.tela(a + Math.sin(t * 0.5 + i) * 4, b + Math.cos(t * 0.42 + i * 1.7) * 3);
        x.globalAlpha = br * 0.9;
        const r = v.e * 3.2;
        x.drawImage(luz('220,255,120'), q.x - r, q.y - r, r * 2, r * 2);
      });
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
    },
  };

  // ---------- Observatório ----------
  // Constelações inventadas: pontos e ligações, em unidades de mesa.
  const CEU = [
    // o taco
    { p: [[20, 82], [34, 74], [49, 66], [62, 59], [74, 53]], l: [[0, 1], [1, 2], [2, 3], [3, 4]] },
    // a coruja
    { p: [[86, 18], [95, 12], [104, 18], [102, 30], [95, 38], [88, 30], [91, 21], [99, 21]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [2, 7]] },
    // a chave
    { p: [[168, 20], [176, 14], [183, 21], [175, 27], [166, 37], [157, 47], [162, 52], [152, 42]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [5, 7]] },
    // a cobra
    { p: [[104, 84], [113, 74], [123, 80], [131, 90], [142, 86], [148, 74], [160, 72], [170, 82], [181, 80]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] },
    // o relógio
    { p: [[26, 16], [36, 20], [40, 30], [35, 40], [25, 43], [15, 38], [13, 28], [17, 19], [26, 30], [31, 24]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [8, 9]] },
  ];
  function estrela(x, a, b, r, cor) {
    x.fillStyle = cor;
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const q = (i / 8) * PI2;
      const k = i % 2 ? r * 0.32 : r;
      x.lineTo(a + Math.cos(q) * k, b + Math.sin(q) * k);
    }
    x.fill();
  }
  function lua(x, r, fase, claro, escuro) {
    // fase de 0 (nova) a 1 (cheia) e de volta até 2
    circ(x, 0, 0, r, escuro);
    const f = fase <= 1 ? fase : 2 - fase;
    x.save();
    if (fase > 1) x.scale(-1, 1);
    x.fillStyle = claro;
    x.beginPath();
    x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    x.ellipse(0, 0, Math.abs(1 - 2 * f) * r, r, 0, Math.PI / 2, -Math.PI / 2, f < 0.5);
    x.fill();
    x.restore();
  }

  const observatorio = {
    metal: ['#fbf8ec', '#bdb9b2', '#69687a', '#e2ddcf'],
    piso(x, [fundo, ouro, azul], al) {
      x.fillStyle = fundo;
      x.fillRect(W / 2 - al * 2, H / 2 - al * 2, al * 4, al * 4);
      // carta celeste em volta da mesa
      x.save();
      x.translate(W / 2, H / 2);
      for (let r = 26; r < al * 1.6; r += 26) {
        x.strokeStyle = r % 52 ? azul : ouro;
        x.globalAlpha = r % 52 ? 0.9 : 0.5;
        x.lineWidth = r % 52 ? 0.7 : 0.45;
        x.beginPath();
        x.arc(0, 0, r, 0, PI2);
        x.stroke();
        if (r % 52 === 0) {
          x.beginPath();
          const n = r > 100 ? 180 : 90;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * PI2;
            const k = i % 15 ? (i % 5 ? 1.4 : 2.6) : 4.6;
            x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            x.lineTo(Math.cos(a) * (r + k), Math.sin(a) * (r + k));
          }
          x.stroke();
        }
      }
      x.globalAlpha = 0.55;
      x.strokeStyle = azul;
      x.lineWidth = 0.5;
      x.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * PI2;
        x.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
        x.lineTo(Math.cos(a) * al * 2, Math.sin(a) * al * 2);
      }
      x.stroke();
      x.restore();
      x.globalAlpha = 1;
      const e = espalhar(41, 90, al * 1.2, 11);
      for (const [a, b, k] of e) k > 0.6 ? estrela(x, a, b, 1 + k * 1.3, ouro) : circ(x, a, b, 0.3 + k * 0.6, '#dfe3ff');
      // luas grandes espalhadas pela carta
      espalhar(58, 14, al * 1.05, 46, ([a, b]) => foraDaMesa(a, b, 9)).forEach(([a, b], i) => {
        x.save();
        x.translate(a, b);
        x.strokeStyle = ouro;
        x.lineWidth = 0.45;
        x.beginPath();
        x.arc(0, 0, 8.6, 0, PI2);
        x.stroke();
        lua(x, 7, (i % 7) * 0.3 + 0.12, '#e9dfb8', '#20244c');
        x.restore();
      });
    },
    filete(x, comp, claro, escuro) {
      x.fillStyle = escuro;
      x.fillRect(0, -1.4, comp, 2.8);
      x.fillStyle = claro;
      x.fillRect(0, -1.4, comp, 0.2);
      x.fillRect(0, 1.2, comp, 0.2);
      // graduação de instrumento com estrelas
      const n = Math.round(comp / 1.25);
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * comp;
        if (i % 10 === 5) estrela(x, u, 0, 0.95, '#f3d27a');
        else x.fillStyle = claro, x.fillRect(u - 0.08, 0.35, 0.16, i % 5 ? 0.5 : 0.85);
      }
    },
    mira(x, i) {
      x.save();
      circ(x, 0, 0, 1.6, '#d9a84e');
      lua(x, 1.32, ((i % 8) / 8) * 2 + 0.12, '#fffbe8', '#14162b');
      x.restore();
    },
    pano(x) {
      // crateras apagadas: o pano é a própria lua
      const c = [[60, 26, 13], [140, 60, 17], [92, 58, 8], [186, 52, 10], [24, 62, 9], [118, 30, 6], [156, 92, 8], [72, 92, 7], [130, 6, 7], [48, 50, 4], [168, 8, 5]];
      for (const [a, b, r] of c) {
        circ(x, a, b, r, 'rgba(20,24,52,.1)');
        x.strokeStyle = 'rgba(235,240,255,.1)';
        x.lineWidth = r * 0.09;
        x.beginPath();
        x.arc(a, b, r, 0.5, 3.6);
        x.stroke();
        x.strokeStyle = 'rgba(16,20,46,.16)';
        x.beginPath();
        x.arc(a, b, r, 3.7, 6.7);
        x.stroke();
      }
      x.lineWidth = 0.24;
      x.strokeStyle = 'rgba(255,232,170,.3)';
      x.beginPath();
      for (const k of CEU) for (const [i, j] of k.l) x.moveTo(...k.p[i]), x.lineTo(...k.p[j]);
      x.stroke();
      for (const k of CEU) for (const [a, b] of k.p) estrela(x, a, b, 0.95, 'rgba(255,240,200,.5)');
    },
    canto(x, ehCanto) {
      x.save();
      if (ehCanto) {
        x.fillStyle = 'rgba(30,30,58,.8)';
        for (const [a, b] of [[-11.2, 1.2], [1.2, -11.2]]) {
          x.beginPath();
          x.arc(a, b, 1.25, 0.8, 5.5);
          x.arc(a + 0.5, b, 0.95, 5.2, 1.1, true);
          x.fill();
        }
      } else estrela(x, 0, -12.1, 0.8, 'rgba(30,30,58,.8)');
      x.restore();
    },
    // estrelas que cintilam em volta da mesa
    vivo(x, v, t, luz) {
      const p = this.pts || (this.pts = espalhar(83, 34, 150, 13, ([a, b]) => foraDaMesa(a, b, 2)));
      x.globalCompositeOperation = 'lighter';
      p.forEach(([a, b, k], i) => {
        const br = Math.sin(t * (1 + k * 1.6) + i * 3.3) ** 3;
        if (br < 0.05) return;
        const q = v.tela(a, b);
        x.globalAlpha = br * 0.85;
        const r = v.e * (1.3 + k * 1.9);
        x.drawImage(luz(i % 3 ? '215,225,255' : '255,225,150'), q.x - r, q.y - r, r * 2, r * 2);
      });
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
    },
  };

  CP.temas = { igarape, observatorio };
})(window);
