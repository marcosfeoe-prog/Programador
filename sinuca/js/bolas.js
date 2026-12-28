// Bolas desenhadas pixel a pixel: cada ponto da esfera é girado pela orientação
// real da bola, então a faixa e o número rolam de verdade sobre o pano.
(function (g) {
  const CP = g.CP;

  const N = 72; // tamanho do molde dos números
  const moldes = {};
  function molde(n) {
    if (moldes[n]) return moldes[n];
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.font = `700 ${n > 9 ? 50 : 58}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.fillText(n, N / 2, N / 2 + (n > 9 ? 17 : 20));
    if (n === 6 || n === 9) x.fillRect(N / 2 - 11, N / 2 + 24, 22, 4);
    const d = x.getImageData(0, 0, N, N).data;
    const a = new Float32Array(N * N);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    return (moldes[n] = a);
  }

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const passo = (a, b, x) => {
    const t = (x - a) / (b - a);
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  };

  // Luz já calculada para um raio: normais, sombra e o reflexo da luminária
  // comprida pendurada sobre a mesa.
  const luzes = {};
  function luz(r) {
    const k = r.toFixed(2);
    if (luzes[k]) return luzes[k];
    const T = Math.ceil(r) * 2 + 2;
    const px = [];
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const x = (i + 0.5 - T / 2) / r;
        const y = (j + 0.5 - T / 2) / r;
        const d = Math.hypot(x, y);
        const cob = Math.min(1, Math.max(0, (1 - d) * r + 0.5));
        if (!cob) continue;
        const f = d > 0.999 ? 0.999 / d : 1;
        const nx = x * f;
        const ny = y * f;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const l = Math.max(0, nx * -0.22 + ny * -0.46 + nz * 0.86);
        let s = 0.3 + 0.78 * l;
        s *= 0.72 + 0.28 * passo(0, 0.45, nz);
        const rebate = 0.2 * passo(0.45, 1, ny) * (1 - nz);
        // barra curva, do lado de cima da bola
        const bx = Math.max(0, Math.abs(nx + 0.12) - 0.22);
        const by = ny + 0.6 - (nx + 0.12) * (nx + 0.12) * 0.55;
        let b = 1 - passo(0.045, 0.13, Math.hypot(bx, by));
        b = b * 0.8 + 0.14 * passo(0.78, 1, l);
        px.push(j * T + i, nx, ny, nz, s, rebate, b, cob);
      }
    return (luzes[k] = { T, px: Float32Array.from(px) });
  }

  // m: orientação 3x3; cos/sen: giro da câmera; cor do pano entra no rebatimento
  function pintar(cv, n, r, m, cos, sen, pano) {
    const L = luz(r);
    const T = L.T;
    if (cv.width !== T) cv.width = cv.height = T;
    const x = cv.getContext('2d');
    const img = x.createImageData(T, T);
    const D = img.data;
    const P = L.px;
    const cor = n ? hex(CP.CORES[n]) : null;
    const num = n ? molde(n) : null;
    const listra = n > 8;
    const aa = 0.9 / r;
    const RD = 0.5; // raio do disco do número
    for (let k = 0; k < P.length; k += 8) {
      const sx = P[k + 1];
      const sy = P[k + 2];
      // tela -> mesa (z entra na mesa, então o lado visível é -z)
      const vx = cos * sx + sen * sy;
      const vy = -sen * sx + cos * sy;
      const vz = -P[k + 3];
      const a = m[0] * vx + m[3] * vy + m[6] * vz;
      const b = m[1] * vx + m[4] * vy + m[7] * vz;
      const c = m[2] * vx + m[5] * vy + m[8] * vz;
      let R, G, B;
      if (!n) {
        R = 250; G = 246; B = 234;
        const p = Math.min(1 - Math.abs(a), 1 - Math.abs(b), 1 - Math.abs(c));
        const t = 1 - passo(0.012, 0.012 + aa * 0.5, p);
        R += (178 - R) * t; G += (48 - G) * t; B += (40 - B) * t;
      } else {
        const t = listra ? 1 - passo(0.56 - aa, 0.56 + aa, Math.abs(c)) : 1;
        R = 250 + (cor[0] - 250) * t;
        G = 244 + (cor[1] - 244) * t;
        B = 228 + (cor[2] - 228) * t;
        const q = Math.hypot(b, c);
        if (q < RD + aa) {
          const u = 1 - passo(RD - aa, RD + aa, q);
          R += (250 - R) * u; G += (244 - G) * u; B += (228 - B) * u;
          const fx = ((a > 0 ? b : -b) / RD / 2 + 0.5) * N - 0.5;
          const fy = (c / RD / 2 + 0.5) * N - 0.5;
          const ix = fx | 0;
          const iy = fy | 0;
          if (ix >= 0 && iy >= 0 && ix < N - 1 && iy < N - 1) {
            const tx = fx - ix;
            const ty = fy - iy;
            const o = iy * N + ix;
            const w = (num[o] * (1 - tx) + num[o + 1] * tx) * (1 - ty) + (num[o + N] * (1 - tx) + num[o + N + 1] * tx) * ty;
            R += (22 - R) * w; G += (18 - G) * w; B += (20 - B) * w;
          }
        }
      }
      const s = P[k + 4];
      const z = P[k + 5];
      const br = P[k + 6];
      R = R * s + pano[0] * z; G = G * s + pano[1] * z; B = B * s + pano[2] * z;
      const o = P[k] * 4;
      D[o] = R + (255 - R) * br;
      D[o + 1] = G + (252 - G) * br;
      D[o + 2] = B + (240 - B) * br;
      D[o + 3] = P[k + 7] * 255;
    }
    x.putImageData(img, 0, 0);
    return cv;
  }

  // Orientação ao acaso, com o número mais ou menos para cima.
  function orientar(solto) {
    const a = Math.random() * Math.PI * 2;
    const t = (solto ? 1.1 : 0.55) * Math.sqrt(Math.random());
    // eixo local x aponta para o olho (-z), depois inclina
    const f = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), -Math.cos(t)];
    const g0 = (Math.random() - 0.5) * (solto ? 6 : 1.2);
    let r = [Math.cos(g0), Math.sin(g0), 0];
    const d = r[0] * f[0] + r[1] * f[1] + r[2] * f[2];
    r = r.map((v, i) => v - f[i] * d);
    const h = Math.hypot(...r);
    r = r.map((v) => v / h);
    // z local = r × f: com a mão trocada, os números sairiam espelhados
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return [f[0], r[0], u[0], f[1], r[1], u[1], f[2], r[2], u[2]];
  }

  const DE_FRENTE = [0, 1, 0, 0, 0, 1, -1, 0, 0];
  const INCLINADA = [0.2, 0.96, -0.2, 0.28, 0.14, 0.95, -0.94, 0.24, 0.24];

  // Ícone para o placar.
  function icone(n, tam) {
    const cv = document.createElement('canvas');
    const d = Math.min(3, g.devicePixelRatio || 1);
    pintar(cv, n, (tam * d) / 2 - 1, DE_FRENTE, 1, 0, [120, 90, 60]);
    cv.className = 'bolinha';
    return cv;
  }

  CP.bolas = { pintar, orientar, icone, hex, DE_FRENTE, INCLINADA, limpar: () => Object.keys(moldes).forEach((k) => delete moldes[k]) };
})(window);
