// Desenho do salão (ladrilho hidráulico), da mesa e dos tacos em Canvas 2D.
(function (g) {
  const CP = g.CP;
  const F = CP.fisica;
  const { W, H, CACAPAS, BORRACHAS, FUNDO } = F;
  const BORDA = 13; // madeira em volta da área de jogo

  const tela = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  function semente(s) {
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }
  function mistura(a, b, t) {
    const p = CP.bolas.hex(a);
    const q = CP.bolas.hex(b);
    return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`;
  }

  // ---------- piso ----------
  function ladrilho([a, b, c], T) {
    const cv = tela(T, T);
    const x = cv.getContext('2d');
    x.scale(T / 100, T / 100);
    x.fillStyle = b;
    x.fillRect(0, 0, 100, 100);
    x.fillStyle = a;
    for (const [px, py] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
      x.beginPath();
      x.arc(px, py, 46, 0, 7);
      x.fill();
    }
    x.fillStyle = b;
    for (const [px, py] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
      x.beginPath();
      x.arc(px, py, 33, 0, 7);
      x.fill();
    }
    x.fillStyle = c;
    for (const [px, py] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
      for (let i = 0; i < 8; i++) {
        x.save();
        x.translate(px, py);
        x.rotate((i * Math.PI) / 4);
        x.beginPath();
        x.ellipse(17, 0, 11, 5, 0, 0, 7);
        x.fill();
        x.restore();
      }
    }
    x.save();
    x.translate(50, 50);
    x.fillStyle = c;
    x.beginPath();
    for (let i = 0; i < 4; i++) {
      x.rotate(Math.PI / 2);
      x.moveTo(0, 0);
      x.quadraticCurveTo(17, -13, 36, 0);
      x.quadraticCurveTo(17, 13, 0, 0);
    }
    x.fill();
    x.fillStyle = a;
    x.beginPath();
    x.arc(0, 0, 8, 0, 7);
    x.fill();
    x.restore();
    x.strokeStyle = 'rgba(0,0,0,.35)';
    x.lineWidth = 1.4;
    x.strokeRect(0, 0, 100, 100);
    return cv;
  }

  // ---------- madeira ----------
  function madeira([a, b], L, A, sem) {
    const cv = tela(L, A);
    const x = cv.getContext('2d');
    const rnd = semente(sem);
    x.fillStyle = mistura(a, b, 0.35);
    x.fillRect(0, 0, L, A);
    for (let i = 0; i < A * 2.4; i++) {
      const y = rnd() * A;
      const f = 1 + rnd() * 3;
      const am = 1 + rnd() * 5;
      const fa = rnd() * 6;
      x.strokeStyle = rnd() < 0.55 ? b : a;
      x.globalAlpha = 0.07 + rnd() * 0.22;
      x.lineWidth = 0.6 + rnd() * 2;
      x.beginPath();
      for (let k = 0; k <= L; k += 16) x.lineTo(k, y + Math.sin((k / L) * f * 6.28 + fa) * am);
      x.stroke();
    }
    x.globalAlpha = 1;
    return cv;
  }

  function redondo(x, l, t, w, h, r) {
    x.beginPath();
    x.roundRect(l, t, w, h, r);
  }

  const bocas = (x) => {
    for (const c of CACAPAS) {
      x.moveTo(c.x + c.r, c.y);
      x.arc(c.x, c.y, c.r, 0, 7);
    }
  };

  // Desenha a mesa em unidades de mesa; `e` = pixels por unidade.
  function mesa(x, sala, e) {
    const B = BORDA;
    const tm = CP.temas[sala.tema] || {};
    const esc = sala.madeira[1];
    const L = W + 2 * B;
    const A = H + 2 * B;
    const quad = 6; // resolução da madeira por unidade

    // sombra no piso
    x.save();
    x.shadowColor = 'rgba(0,0,0,.75)';
    x.shadowBlur = 14 * e;
    x.shadowOffsetY = 4 * e;
    x.fillStyle = esc;
    redondo(x, -B, -B, L, A, 8);
    x.fill();
    x.restore();

    // quatro travessas com o veio no sentido certo
    x.save();
    redondo(x, -B, -B, L, A, 8);
    x.clip();
    const comp = madeira(sala.madeira, L * quad, B * quad, 77);
    const curto = madeira(sala.madeira, A * quad, B * quad, 31);
    x.drawImage(comp, -B, -B, L, B);
    x.save();
    x.translate(0, H);
    x.scale(-1, 1);
    x.drawImage(comp, -B - W, 0, L, B);
    x.restore();
    for (const s of [0, 1]) {
      x.save();
      x.beginPath();
      if (s) x.moveTo(W + B, -B), x.lineTo(W, 0), x.lineTo(W, H), x.lineTo(W + B, H + B);
      else x.moveTo(-B, -B), x.lineTo(0, 0), x.lineTo(0, H), x.lineTo(-B, H + B);
      x.clip();
      x.translate(s ? W + B : 0, -B);
      x.rotate(Math.PI / 2);
      x.drawImage(curto, 0, 0, A, B);
      x.restore();
    }
    // volume da madeira
    const lados = [
      [0, -B, 0, 0, 0.3, 0.05], [0, H + B, 0, H, 0.02, 0.4],
      [-B, 0, 0, 0, 0.2, 0.12], [W + B, 0, W, 0, 0.08, 0.3],
    ];
    const tr = [
      [[-B, -B], [W + B, -B], [W, 0], [0, 0]], [[-B, H + B], [W + B, H + B], [W, H], [0, H]],
      [[-B, -B], [0, 0], [0, H], [-B, H + B]], [[W + B, -B], [W, 0], [W, H], [W + B, H + B]],
    ];
    lados.forEach(([x1, y1, x2, y2, claro, escuro], i) => {
      const gr = x.createLinearGradient(x1, y1, x2, y2);
      gr.addColorStop(0, `rgba(0,0,0,${escuro + 0.25})`);
      gr.addColorStop(0.12, `rgba(255,235,200,${claro})`);
      gr.addColorStop(0.4, 'rgba(255,235,200,0)');
      gr.addColorStop(1, `rgba(0,0,0,${escuro + 0.15})`);
      x.fillStyle = gr;
      x.beginPath();
      tr[i].forEach((p) => x.lineTo(...p));
      x.fill();
    });
    x.restore();

    // filete de marchetaria: triângulos claros e escuros
    const [fc, fe] = sala.filete;
    const filete = (x1, y1, x2, y2) => {
      const comp2 = Math.hypot(x2 - x1, y2 - y1);
      x.save();
      x.translate(x1, y1);
      x.rotate(Math.atan2(y2 - y1, x2 - x1));
      if (tm.filete) {
        tm.filete(x, comp2, fc, fe);
        return x.restore();
      }
      x.fillStyle = fe;
      x.fillRect(0, -0.95, comp2, 1.9);
      const n = Math.round(comp2 / 2.4);
      const p = comp2 / n;
      x.fillStyle = fc;
      x.beginPath();
      for (let i = 0; i < n; i++) {
        x.moveTo(i * p, 0.62);
        x.lineTo(i * p + p / 2, -0.62);
        x.lineTo(i * p + p, 0.62);
      }
      x.fill();
      x.restore();
    };
    const o = B - 2.6;
    filete(-2, -o, W + 2, -o);
    filete(W + 2, H + o, -2, H + o);
    filete(-o, H + 2, -o, -2);
    filete(W + o, -2, W + o, H + 2);

    // marcações da tabela: losangos de osso com aro de latão
    let quantas = 0;
    const mira = (mx, my) => {
      x.save();
      x.translate(mx, my);
      if (tm.mira) {
        tm.mira(x, quantas++);
        return x.restore();
      }
      x.rotate(Math.PI / 4);
      x.fillStyle = '#7a5520';
      x.fillRect(-1.05, -1.05, 2.1, 2.1);
      x.fillStyle = '#d9a84e';
      x.fillRect(-0.92, -0.92, 1.84, 1.84);
      x.fillStyle = '#fbf3dc';
      x.fillRect(-0.62, -0.62, 1.24, 1.24);
      x.restore();
    };
    const meio = FUNDO + 2.4;
    for (let i = 1; i < 8; i++) if (i !== 4) mira((W * i) / 8, -meio), mira((W * i) / 8, H + meio);
    for (let i = 1; i < 4; i++) mira(-meio, (H * i) / 4), mira(W + meio, (H * i) / 4);

    // pano
    x.save();
    x.beginPath();
    x.rect(-FUNDO, -FUNDO, W + 2 * FUNDO, H + 2 * FUNDO);
    x.clip();
    const gp = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.62);
    gp.addColorStop(0, sala.pano[0]);
    gp.addColorStop(1, sala.pano[1]);
    x.fillStyle = gp;
    x.fillRect(-FUNDO, -FUNDO, W + 2 * FUNDO, H + 2 * FUNDO);
    // três poças de luz, uma por cúpula da luminária
    for (const lx of [W * 0.2, W * 0.5, W * 0.8]) {
      const gl = x.createRadialGradient(lx, H * 0.47, 2, lx, H * 0.47, 52);
      gl.addColorStop(0, 'rgba(255,240,205,.2)');
      gl.addColorStop(1, 'rgba(255,240,205,0)');
      x.fillStyle = gl;
      x.fillRect(-FUNDO, -FUNDO, W + 2 * FUNDO, H + 2 * FUNDO);
    }
    const rnd = semente(5);
    const pelo = tela(160, 160);
    const px = pelo.getContext('2d');
    for (let i = 0; i < 2600; i++) {
      px.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.04)';
      px.fillRect(rnd() * 160, rnd() * 160, 1 + rnd() * 3, 1);
    }
    x.save();
    x.scale(1 / 8, 1 / 8);
    x.fillStyle = x.createPattern(pelo, 'repeat');
    x.fillRect(-FUNDO * 8, -FUNDO * 8, (W + 2 * FUNDO) * 8, (H + 2 * FUNDO) * 8);
    x.restore();
    if (tm.pano) tm.pano(x, sala);
    // linha de saída com o "D" das mesas de sinuca
    x.strokeStyle = 'rgba(255,248,225,.34)';
    x.lineWidth = 0.42;
    x.beginPath();
    x.moveTo(W / 4, 0);
    x.lineTo(W / 4, H);
    x.moveTo(W / 4, H / 2 - 15);
    x.arc(W / 4, H / 2, 15, -Math.PI / 2, Math.PI / 2, true);
    x.stroke();
    x.fillStyle = 'rgba(20,10,8,.4)';
    for (const [sx, sy] of [[W / 4, H / 2], [W * 0.72, H / 2]]) {
      x.beginPath();
      x.arc(sx, sy, 0.7, 0, 7);
      x.fill();
    }
    // sombra das borrachas no pano
    x.save();
    x.shadowColor = 'rgba(0,0,0,.6)';
    x.shadowBlur = 3 * e;
    x.shadowOffsetY = 1 * e;
    x.fillStyle = sala.pano[1];
    x.beginPath();
    for (const b of BORRACHAS) {
      b.p.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
      x.closePath();
    }
    x.fill();
    x.restore();
    x.restore();

    // caçapas: couro, aro e fundo
    for (const c of CACAPAS) {
      x.save();
      x.beginPath();
      x.rect(-40, -40, W + 80, H + 80);
      x.rect(-FUNDO, -FUNDO, W + 2 * FUNDO, H + 2 * FUNDO);
      x.clip('evenodd');
      x.fillStyle = '#20110c';
      x.beginPath();
      x.arc(c.x, c.y, c.r + 1.7, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(214,150,92,.55)';
      x.lineWidth = 0.35;
      x.setLineDash([0.9, 0.7]);
      x.beginPath();
      x.arc(c.x, c.y, c.r + 1.05, 0, 7);
      x.stroke();
      x.restore();
      // o pano dobra para dentro da boca
      x.fillStyle = mistura(sala.pano[1], '#000000', 0.45);
      x.beginPath();
      x.arc(c.x, c.y, c.r + 0.55, 0, 7);
      x.fill();
      const gc = x.createRadialGradient(c.x, c.y + 1.4, c.r * 0.2, c.x, c.y, c.r);
      gc.addColorStop(0, '#0c0605');
      gc.addColorStop(0.75, '#050202');
      gc.addColorStop(1, '#2b1610');
      x.fillStyle = gc;
      x.beginPath();
      x.arc(c.x, c.y, c.r, 0, 7);
      x.fill();
    }

    // borrachas
    const claro = { cima: 0.16, baixo: 0.3, esq: 0.22, dir: 0.24 };
    for (const b of BORRACHAS) {
      const [p0, p1, p2, p3] = b.p;
      const gx = b.lado === 'esq' ? 1 : b.lado === 'dir' ? -1 : 0;
      const gy = b.lado === 'cima' ? 1 : b.lado === 'baixo' ? -1 : 0;
      const gr = x.createLinearGradient(p1[0] - gx * FUNDO, p1[1] - gy * FUNDO, p1[0], p1[1]);
      gr.addColorStop(0, mistura(sala.pano[1], '#000000', 0.35));
      gr.addColorStop(0.35, mistura(sala.pano[0], '#ffffff', claro[b.lado] * 0.35));
      gr.addColorStop(1, mistura(sala.pano[0], '#ffffff', claro[b.lado]));
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(...p0); x.lineTo(...p1); x.lineTo(...p2); x.lineTo(...p3);
      x.closePath();
      x.fill();
      x.strokeStyle = 'rgba(255,255,255,.3)';
      x.lineWidth = 0.28;
      x.beginPath();
      x.moveTo(...p1);
      x.lineTo(...p2);
      x.stroke();
    }
    // friso entre madeira e pano
    x.strokeStyle = 'rgba(0,0,0,.55)';
    x.lineWidth = 0.6;
    x.save();
    x.beginPath();
    x.rect(-30, -30, W + 60, H + 60);
    bocas(x);
    x.clip('evenodd');
    x.strokeRect(-FUNDO, -FUNDO, W + 2 * FUNDO, H + 2 * FUNDO);
    x.restore();

    // cantoneiras e aros de latão
    const latao = (lx, ly, r) => {
      const gl = x.createLinearGradient(lx - r, ly - r, lx + r, ly + r);
      const mt = tm.metal || ['#f7dd9a', '#c8933c', '#8f5f20', '#e0b25a'];
      [0, 0.35, 0.6, 1].forEach((k, i) => gl.addColorStop(k, mt[i]));
      return gl;
    };
    for (const c of CACAPAS) {
      x.save();
      if (c.canto) {
        const sx = c.x < 0 ? 1 : -1;
        const sy = c.y < 0 ? 1 : -1;
        x.translate(c.x < 0 ? 0 : W, c.y < 0 ? 0 : H);
        x.scale(sx, sy);
        x.beginPath();
        x.moveTo(-B, 9);
        x.lineTo(-B, -B + 8);
        x.quadraticCurveTo(-B, -B, -B + 8, -B);
        x.lineTo(9, -B);
        x.quadraticCurveTo(11.5, -8.8, 7.6, -FUNDO - 1.2);
        x.arc(-2, -2, 8, -0.36, Math.PI / 2 + 0.36, true);
        x.quadraticCurveTo(-8.8, 11.5, -B, 9);
        x.closePath();
      } else {
        const s = c.y < 0 ? 1 : -1;
        x.translate(W / 2, c.y < 0 ? 0 : H);
        x.scale(1, s);
        x.beginPath();
        x.moveTo(-10.5, -B);
        x.lineTo(10.5, -B);
        x.quadraticCurveTo(9.4, -8, 7.6, -FUNDO - 0.6);
        x.arc(0, -4.2, 7.6, 0, Math.PI, true);
        x.quadraticCurveTo(-9.4, -8, -10.5, -B);
        x.closePath();
      }
      x.shadowColor = 'rgba(0,0,0,.6)';
      x.shadowBlur = 1.4 * e;
      x.fillStyle = latao(-5, -8, 9);
      x.fill();
      x.shadowColor = 'transparent';
      x.strokeStyle = 'rgba(70,38,8,.75)';
      x.lineWidth = 0.32;
      x.stroke();
      if (tm.canto) tm.canto(x, c.canto);
      // parafusos
      for (const [ax, ay] of c.canto ? [[-9.9, 5.4], [5.4, -9.9], [-9.2, -9.2]] : [[-8.2, -11], [8.2, -11]]) {
        x.fillStyle = '#7a4f18';
        x.beginPath();
        x.arc(ax, ay, 0.95, 0, 7);
        x.fill();
        x.fillStyle = '#f3d890';
        x.beginPath();
        x.arc(ax - 0.15, ay - 0.15, 0.66, 0, 7);
        x.fill();
        x.strokeStyle = '#6b430f';
        x.lineWidth = 0.25;
        x.beginPath();
        x.moveTo(ax - 0.5, ay + 0.3);
        x.lineTo(ax + 0.3, ay - 0.5);
        x.stroke();
      }
      x.restore();
    }

    // o salão escurece longe da luminária
    x.save();
    redondo(x, -B, -B, L, A, 8);
    x.clip();
    const v = x.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H / 2, W * 0.66);
    v.addColorStop(0, 'rgba(20,5,0,0)');
    v.addColorStop(1, 'rgba(20,5,0,.38)');
    x.fillStyle = v;
    x.fillRect(-B, -B, L, A);
    x.restore();
  }

  // Salão inteiro numa tela só (refeita quando muda o tamanho ou a sala).
  function salao(sala, v, w, h) {
    const cv = tela(w, h);
    const x = cv.getContext('2d');
    const T = Math.max(40, 26 * v.e);
    x.save();
    x.translate(v.ox, v.oy);
    x.rotate(v.rot);
    const tm = CP.temas[sala.tema];
    const c = v.tela(W / 2, H / 2);
    if (tm) {
      x.scale(v.e, v.e);
      tm.piso(x, sala.piso, Math.max(150, ((w + h) / v.e) * 0.75));
    } else {
      x.fillStyle = x.createPattern(ladrilho(sala.piso, Math.round(T)), 'repeat');
      const G2 = (w + h) * 2;
      x.fillRect(-G2, -G2, G2 * 2, G2 * 2);
    }
    x.restore();
    const gr = x.createRadialGradient(c.x, c.y, 60 * v.e, c.x, c.y, 175 * v.e);
    gr.addColorStop(0, tm ? 'rgba(4,6,14,0)' : 'rgba(24,8,6,.46)');
    gr.addColorStop(1, tm ? 'rgba(4,6,14,.4)' : 'rgba(18,6,5,.86)');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    x.translate(v.ox, v.oy);
    x.rotate(v.rot);
    x.scale(v.e, v.e);
    mesa(x, sala, v.e);
    return cv;
  }

  // ---------- taco ----------
  // Ponta em x = 0, cabo para a direita. Comprimento em unidades de mesa.
  const TACO = 128;
  const ESP = 4;
  const meiaLarg = (t) => 0.62 + 0.92 * t;

  function arte(x, t) {
    const [, c1, c2] = t.cor;
    const ini = 62;
    const fim = TACO - 3;
    const faixa = (a, b, cor) => {
      x.fillStyle = cor;
      x.fillRect(a, -2, b - a, 4);
    };
    const losango = (cx, w, h, cor) => {
      x.fillStyle = cor;
      x.beginPath();
      x.moveTo(cx - w, 0); x.lineTo(cx, -h); x.lineTo(cx + w, 0); x.lineTo(cx, h);
      x.fill();
    };
    if (t.arte === 'liso') {
      faixa(96, 99, c1);
      faixa(101, 102, c1);
      return;
    }
    if (t.arte === 'pontas') {
      for (const [k, cor] of [[0, c2], [2.2, c1]])
        for (const y of [-1.5, 0, 1.5]) {
          x.fillStyle = cor;
          x.beginPath();
          x.moveTo(ini - 14 + k * 2 + Math.abs(y) * 4, y);
          x.lineTo(ini + 14, y - 0.8 + k * 0.12);
          x.lineTo(ini + 14, y + 0.8 - k * 0.12);
          x.fill();
        }
      faixa(ini + 14, fim, c1);
      for (let i = 0; i < 4; i++) losango(104 + i * 5, 2, 0.8, c2);
    }
    if (t.arte === 'azulejo') {
      faixa(ini, fim, c2);
      for (let i = ini + 1.6; i < fim; i += 3.2) {
        x.strokeStyle = c1;
        x.lineWidth = 0.4;
        x.strokeRect(i - 1.6, -2, 3.2, 4);
        losango(i, 1.2, 1, c1);
        losango(i, 0.45, 0.4, '#f0c24b');
      }
    }
    if (t.arte === 'ondas') {
      faixa(ini, fim, c2);
      x.fillStyle = c1;
      for (let i = ini; i < fim; i += 6) {
        x.beginPath();
        x.moveTo(i, -2);
        x.bezierCurveTo(i + 4, -1, i - 2, 1, i + 2, 2);
        x.lineTo(i + 5, 2);
        x.bezierCurveTo(i + 1, 1, i + 7, -1, i + 3, -2);
        x.fill();
      }
    }
    if (t.arte === 'cordel') {
      faixa(ini, fim, c1);
      x.strokeStyle = c2;
      x.lineWidth = 0.5;
      for (let i = ini + 3; i < fim; i += 7) {
        losango(i, 1.8, 1.2, c2);
        losango(i, 0.9, 0.55, '#f2dfb0');
        for (let k = 0; k < 4; k++) {
          x.beginPath();
          x.moveTo(i + 2.4 + k * 0.7, -2);
          x.lineTo(i + 2.9 + k * 0.7, 2);
          x.stroke();
        }
      }
    }
    if (t.arte === 'penas') {
      const cs = [c1, '#f2b81d', '#2a9d5c', c2];
      faixa(ini, fim, c2);
      for (let i = fim; i > ini - 4; i -= 3.4) {
        x.fillStyle = cs[Math.min(3, Math.floor(((i - ini + 4) / (fim - ini + 4)) * 4))];
        for (const y of [-1, 0.9]) {
          x.beginPath();
          x.ellipse(i, y, 4.4, 1.25, 0, 0, 7);
          x.fill();
        }
        x.strokeStyle = 'rgba(0,0,0,.28)';
        x.lineWidth = 0.22;
        x.beginPath();
        x.ellipse(i, 0.9, 4.4, 1.25, 0, 0, 7);
        x.ellipse(i, -1, 4.4, 1.25, 0, 0, 7);
        x.stroke();
      }
    }
    if (t.arte === 'filigrana') {
      faixa(ini - 6, fim, c1);
      x.strokeStyle = c2;
      x.lineWidth = 0.34;
      for (const s of [1, -1]) {
        x.beginPath();
        for (let i = ini - 6; i <= fim; i += 0.5) x.lineTo(i, Math.sin((i - ini) * 0.75) * 0.95 * s);
        x.stroke();
      }
      for (let i = ini - 6; i < fim; i += Math.PI / 0.75) losango(i + 2.1, 0.55, 0.4, '#fff1c4');
    }
    faixa(ini - (t.arte === 'filigrana' ? 7.5 : 1.5), ini - (t.arte === 'filigrana' ? 6 : 0), t.arte === 'azulejo' ? c1 : '#d9a84e');
    faixa(92, 93, '#d9a84e');
  }

  function taco(t, e) {
    const especial = CP.tacosArte[t.arte];
    if (especial) return especial.para(e);
    const cv = tela(TACO * e, ESP * e);
    const x = cv.getContext('2d');
    x.scale(e, e);
    x.translate(0, ESP / 2);
    x.beginPath();
    x.moveTo(0.5, -meiaLarg(0));
    x.quadraticCurveTo(-0.2, 0, 0.5, meiaLarg(0));
    x.lineTo(TACO - 1, meiaLarg(1));
    x.quadraticCurveTo(TACO + 0.4, 0, TACO - 1, -meiaLarg(1));
    x.closePath();
    x.clip();
    x.fillStyle = t.cor[0];
    x.fillRect(0, -2, TACO, 4);
    arte(x, t);
    x.fillStyle = '#f7f1e0';
    x.fillRect(1.3, -2, 2.8, 4);
    x.fillStyle = '#2f7f86';
    x.fillRect(0, -2, 1.3, 4);
    x.fillStyle = '#17100e';
    x.fillRect(TACO - 3, -2, 3, 4);
    const gr = x.createLinearGradient(0, -1.5, 0, 1.5);
    gr.addColorStop(0, 'rgba(0,0,0,.3)');
    gr.addColorStop(0.3, 'rgba(255,255,255,.4)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(0,0,0,.55)');
    x.fillStyle = gr;
    x.fillRect(0, -2, TACO, 4);
    cv.esp = ESP;
    return cv;
  }

  CP.mesa = { BORDA, TACO, ESP, salao, mesa, taco, tela, ladrilho };
})(window);
