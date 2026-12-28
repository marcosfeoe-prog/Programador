// Física da sinuca: bolas que deslizam e rolam, efeito (giro), tabelas e caçapas.
// Não usa DOM: roda igual no navegador, na cabeça da IA e nos testes.
//
// Unidades: centímetros e segundos. x para a direita, y para baixo e, para o
// sistema ser destro, z entra na mesa (o pano fica em z = +R visto da bola).
(function (g) {
  const CP = (g.CP = g.CP || {});

  const W = 200; // comprimento da área de jogo
  const H = 100; // largura da área de jogo
  const R = 3; // raio da bola
  const GRAV = 981;
  const MI_DESLIZA = 0.2; // atrito enquanto a bola patina
  const FREIO = 13; // desaceleração rolando (cm/s²)
  const ARRASTO = 0.16; // parte do freio que cresce com a velocidade (1/s)
  const E_BOLA = 0.955; // restituição bola com bola
  const E_TABELA = 0.8; // restituição na tabela
  const MI_TABELA = 0.16; // atrito com a borracha (faz o efeito lateral agir)
  const V_MAX = 640; // tacada máxima de um taco neutro
  const PARADA = 0.5;

  // ---------- geometria ----------
  const BOCA_CANTO = 9; // distância do canto até a ponta da tabela
  const BOCA_MEIO = 6.9; // meia largura da caçapa do meio
  const FUNDO = 4.4; // largura da borracha

  const CACAPAS = [
    { x: -2, y: -2, r: 6.3, canto: true, ax: 1.6, ay: 1.6 },
    { x: W / 2, y: -4.2, r: 5.9, canto: false, ax: W / 2, ay: -0.4 },
    { x: W + 2, y: -2, r: 6.3, canto: true, ax: W - 1.6, ay: 1.6 },
    { x: W + 2, y: H + 2, r: 6.3, canto: true, ax: W - 1.6, ay: H - 1.6 },
    { x: W / 2, y: H + 4.2, r: 5.9, canto: false, ax: W / 2, ay: H + 0.4 },
    { x: -2, y: H + 2, r: 6.3, canto: true, ax: 1.6, ay: H - 1.6 },
  ];

  // Cada borracha é um trapézio: fundo, bico, bico, fundo.
  const BORRACHAS = [];
  (function montar() {
    const cc = Math.cos((38 * Math.PI) / 180);
    const sc = Math.sin((38 * Math.PI) / 180);
    const cm = Math.cos((76 * Math.PI) / 180);
    const sm = Math.sin((76 * Math.PI) / 180);
    const kC = FUNDO / sc;
    const kM = FUNDO / sm;
    const c = BOCA_CANTO;
    const m = BOCA_MEIO;
    const meio = W / 2;
    const esq = [
      [c - kC * cc, -FUNDO],
      [c, 0],
      [meio - m, 0],
      [meio - m + kM * cm, -FUNDO],
    ];
    const lado = [
      [-FUNDO, c - kC * cc],
      [0, c],
      [0, H - c],
      [-FUNDO, H - c + kC * cc],
    ];
    const ex = (p) => p.map(([x, y]) => [W - x, y]);
    const ey = (p) => p.map(([x, y]) => [x, H - y]);
    BORRACHAS.push(
      { lado: 'cima', p: esq },
      { lado: 'cima', p: ex(esq) },
      { lado: 'baixo', p: ey(esq) },
      { lado: 'baixo', p: ey(ex(esq)) },
      { lado: 'esq', p: lado },
      { lado: 'dir', p: ex(lado) }
    );
  })();

  const SEGMENTOS = [];
  for (const b of BORRACHAS)
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = b.p[i];
      const [bx, by] = b.p[i + 1];
      const L = Math.hypot(bx - ax, by - ay);
      SEGMENTOS.push({ ax, ay, bx, by, tx: (bx - ax) / L, ty: (by - ay) / L, L, bico: i === 1 });
    }

  // ---------- mundo ----------
  function novaBola(n, x, y) {
    return { n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, m: null };
  }

  function novoRegistro() {
    return { primeira: null, encacapadas: [], tabelaDepois: false, tabelas: new Set(), branca: false, toques: {}, contato: null };
  }

  function novoMundo(bolas) {
    return { bolas, reg: novoRegistro(), sons: [], t: 0 };
  }

  function copiar(mundo) {
    return {
      bolas: mundo.bolas.map((b) => ({ n: b.n, x: b.x, y: b.y, vx: b.vx, vy: b.vy, wx: b.wx, wy: b.wy, wz: b.wz, on: b.on, m: null })),
      reg: novoRegistro(),
      sons: null,
      t: 0,
    };
  }

  // Triângulo com a 8 no meio e uma lisa e uma listrada nos cantos do fundo.
  function arrumar(rand) {
    const rnd = rand || Math.random;
    const mix = (a) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const lisas = mix([1, 2, 3, 4, 5, 6, 7]);
    const listradas = mix([9, 10, 11, 12, 13, 14, 15]);
    const ordem = new Array(15).fill(0);
    ordem[4] = 8;
    const [a, b] = rnd() < 0.5 ? [lisas, listradas] : [listradas, lisas];
    ordem[10] = a.pop();
    ordem[14] = b.pop();
    const resto = mix(lisas.concat(listradas));
    for (let i = 0; i < 15; i++) if (!ordem[i]) ordem[i] = resto.pop();
    const bolas = [novaBola(0, W / 4, H / 2)];
    const passo = R * 2 + 0.03;
    let k = 0;
    for (let col = 0; col < 5; col++)
      for (let l = 0; l <= col; l++) {
        const x = W * 0.72 + col * passo * 0.8660254;
        const y = H / 2 + (l - col / 2) * passo;
        bolas.push(novaBola(ordem[k++], x + (rnd() - 0.5) * 0.02, y + (rnd() - 0.5) * 0.02));
      }
    return bolas;
  }

  const branca = (mundo) => mundo.bolas[0];

  // Força de 0 a 1 vira velocidade; a curva dá mais controle nas tacadas leves.
  function velocidade(forca, vmax) {
    return (vmax || V_MAX) * (0.025 + 0.975 * Math.pow(forca, 1.55));
  }

  // efeito.a: lateral (-1 esquerda, 1 direita); efeito.b: vertical (1 segue, -1 puxa)
  function tacada(mundo, ang, vel, efeito) {
    const b = branca(mundo);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const a = (efeito ? efeito.a : 0) * 0.5;
    const v = (efeito ? efeito.b : 0) * 0.5;
    b.vx = dx * vel;
    b.vy = dy * vel;
    const w = (2.5 * vel * v) / R;
    b.wx = dy * w;
    b.wy = -dx * w;
    b.wz = (-2.5 * vel * a) / R;
    mundo.reg = novoRegistro();
    mundo.t = 0;
  }

  const patina = (b) => Math.hypot(b.vx + R * b.wy, b.vy - R * b.wx);
  const mexendo = (b) => b.on && (b.vx !== 0 || b.vy !== 0 || patina(b) > 2);

  function emMovimento(mundo) {
    for (const b of mundo.bolas) if (mexendo(b)) return true;
    return false;
  }

  function atrito(b, h) {
    const ux = b.vx + R * b.wy;
    const uy = b.vy - R * b.wx;
    const u = Math.hypot(ux, uy);
    const dv = MI_DESLIZA * GRAV * h;
    if (u > 3.5 * dv) {
      const k = dv / u;
      b.vx -= k * ux;
      b.vy -= k * uy;
      const q = (2.5 * k) / R;
      b.wx += q * uy;
      b.wy -= q * ux;
    } else {
      b.vx -= (ux * 2) / 7;
      b.vy -= (uy * 2) / 7;
      const v = Math.hypot(b.vx, b.vy);
      const d = (FREIO + ARRASTO * v) * h;
      if (v <= d + PARADA * 0.2 || v < PARADA) {
        b.vx = b.vy = b.wx = b.wy = 0;
      } else {
        const f = 1 - d / v;
        b.vx *= f;
        b.vy *= f;
        b.wx = b.vy / R;
        b.wy = -b.vx / R;
      }
    }
    const dz = 28 * h;
    b.wz = Math.abs(b.wz) <= dz ? 0 : b.wz - Math.sign(b.wz) * dz;
  }

  // Gira a matriz de orientação (só para desenhar).
  function girar(b, h) {
    const w = Math.hypot(b.wx, b.wy, b.wz);
    if (w < 1e-4) return;
    const t = w * h;
    const x = b.wx / w;
    const y = b.wy / w;
    const z = b.wz / w;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const k = 1 - c;
    const r0 = c + x * x * k, r1 = x * y * k - z * s, r2 = x * z * k + y * s;
    const r3 = y * x * k + z * s, r4 = c + y * y * k, r5 = y * z * k - x * s;
    const r6 = z * x * k - y * s, r7 = z * y * k + x * s, r8 = c + z * z * k;
    const m = b.m;
    for (let j = 0; j < 3; j++) {
      const a = m[j], d = m[3 + j], e = m[6 + j];
      m[j] = r0 * a + r1 * d + r2 * e;
      m[3 + j] = r3 * a + r4 * d + r5 * e;
      m[6 + j] = r6 * a + r7 * d + r8 * e;
    }
    b.sujo = true;
  }

  function choque(mundo, a, b, h) {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= 4 * R * R || d2 === 0) return false;
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const rv2 = rvx * rvx + rvy * rvy;
    const rd = dx * rvx + dy * rvy;
    let t = 0;
    if (rd < 0 && rv2 > 1e-9) {
      // volta no tempo até o instante exato do contato
      const disc = rd * rd - rv2 * (d2 - 4 * R * R);
      t = Math.min(h, (rd + Math.sqrt(disc)) / rv2);
      if (t < 0) t = 0;
      a.x -= a.vx * t; a.y -= a.vy * t;
      b.x -= b.vx * t; b.y -= b.vy * t;
      dx = b.x - a.x;
      dy = b.y - a.y;
    }
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (vn > 0) {
      const e = vn < 6 ? 0.6 : E_BOLA;
      const j = ((1 + e) * vn) / 2;
      a.vx -= j * nx; a.vy -= j * ny;
      b.vx += j * nx; b.vy += j * ny;
      const reg = mundo.reg;
      if (reg.primeira === null && (a.n === 0 || b.n === 0)) {
        reg.primeira = a.n || b.n;
        const c = a.n === 0 ? a : b;
        reg.contato = [c.x, c.y];
      }
      if (mundo.sons && vn > 3) mundo.sons.push({ tipo: 'bola', v: vn, x: a.x });
    }
    a.x += a.vx * t; a.y += a.vy * t;
    b.x += b.vx * t; b.y += b.vy * t;
    const sobra = 2 * R - Math.hypot(b.x - a.x, b.y - a.y);
    if (sobra > 0) {
      a.x -= (nx * sobra) / 2; a.y -= (ny * sobra) / 2;
      b.x += (nx * sobra) / 2; b.y += (ny * sobra) / 2;
    }
    return vn > 0;
  }

  function tabelas(mundo, b) {
    if (b.x > R && b.x < W - R && b.y > R && b.y < H - R) return;
    for (const s of SEGMENTOS) {
      const px = b.x - s.ax;
      const py = b.y - s.ay;
      let k = px * s.tx + py * s.ty;
      k = k < 0 ? 0 : k > s.L ? s.L : k;
      let nx = b.x - (s.ax + s.tx * k);
      let ny = b.y - (s.ay + s.ty * k);
      const d = Math.hypot(nx, ny);
      if (d >= R || d === 0) continue;
      nx /= d;
      ny /= d;
      b.x += nx * (R - d);
      b.y += ny * (R - d);
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) continue;
      const e = E_TABELA - Math.min(0.16, -vn * 0.0003);
      const jn = -(1 + (-vn < 5 ? 0.4 : e)) * vn;
      b.vx += jn * nx;
      b.vy += jn * ny;
      // atrito da borracha: troca efeito lateral por velocidade ao longo da tabela
      const tx = -ny;
      const ty = nx;
      const vt = b.vx * tx + b.vy * ty - b.wz * R;
      let jt = (-vt * 2) / 7;
      const lim = MI_TABELA * jn;
      jt = jt > lim ? lim : jt < -lim ? -lim : jt;
      b.vx += jt * tx;
      b.vy += jt * ty;
      b.wz -= (2.5 * jt) / R;
      // a batida mata parte do giro de rolagem
      b.wx *= 0.55;
      b.wy *= 0.55;
      const reg = mundo.reg;
      if (s.bico) {
        if (reg.primeira !== null) reg.tabelaDepois = true;
        if (b.n) {
          reg.tabelas.add(b.n);
          if (!reg.toques[b.n]) reg.toques[b.n] = [b.x, b.y];
        }
      }
      if (mundo.sons && -vn > 5) mundo.sons.push({ tipo: 'tabela', v: -vn, x: b.x });
    }
  }

  function cair(mundo, b, i) {
    b.on = false;
    const v = Math.hypot(b.vx, b.vy);
    if (b.n === 0) mundo.reg.branca = true;
    else mundo.reg.encacapadas.push({ n: b.n, c: i });
    if (mundo.sons) mundo.sons.push({ tipo: 'cacapa', v, x: b.x, y: b.y, bola: b, c: i });
    b.queda = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    b.vx = b.vy = b.wx = b.wy = b.wz = 0;
  }

  function cacapas(mundo, b) {
    if (b.x > 8 && b.x < W - 8 && b.y > 3 && b.y < H - 3) return;
    for (let i = 0; i < 6; i++) {
      const c = CACAPAS[i];
      const dx = b.x - c.x;
      const dy = b.y - c.y;
      if (dx * dx + dy * dy < c.r * c.r) return cair(mundo, b, i);
    }
    if (b.x < -9 || b.x > W + 9 || b.y < -9 || b.y > H + 9) {
      let m = 0;
      let md = 1e9;
      CACAPAS.forEach((c, i) => {
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        if (d < md) (md = d), (m = i);
      });
      cair(mundo, b, m);
    }
  }

  // Um passo. O tamanho depende só do estado, então a mesma tacada sempre dá o
  // mesmo resultado, seja na tela ou na simulação da IA.
  function tamanhoPasso(mundo) {
    let v2 = 0;
    for (const b of mundo.bolas) if (b.on) v2 = Math.max(v2, b.vx * b.vx + b.vy * b.vy);
    return Math.min(1 / 240, 0.8 / Math.sqrt(v2 + 1));
  }

  function passo(mundo, h) {
    const bs = mundo.bolas;
    const n = bs.length;
    for (let i = 0; i < n; i++) {
      const b = bs[i];
      if (!b.on) continue;
      const mexe = (b.ativa = mexendo(b));
      if (!mexe) {
        if (b.wz !== 0) {
          b.wz = 0;
        }
        b.wx = b.wy = 0;
        continue;
      }
      atrito(b, h);
      if (b.m) girar(b, h);
      b.x += b.vx * h;
      b.y += b.vy * h;
    }
    for (let it = 0; it < 4; it++) {
      let teve = false;
      for (let i = 0; i < n; i++) {
        const a = bs[i];
        if (!a.on) continue;
        for (let j = i + 1; j < n; j++) {
          const b = bs[j];
          if (!b.on || (!a.ativa && !b.ativa)) continue;
          const dx = b.x - a.x;
          if (dx >= 2 * R || dx <= -2 * R) continue;
          if (choque(mundo, a, b, h)) {
            a.ativa = b.ativa = true;
            teve = true;
          }
        }
      }
      if (!teve) break;
    }
    for (let i = 0; i < n; i++) {
      const b = bs[i];
      if (!b.on || !b.ativa) continue;
      cacapas(mundo, b);
      if (b.on) tabelas(mundo, b);
    }
    mundo.t += h;
  }

  // Roda até tudo parar (IA e testes).
  function simular(mundo, tmax) {
    const lim = tmax || 25;
    while (mundo.t < lim && emMovimento(mundo)) passo(mundo, tamanhoPasso(mundo));
    return mundo;
  }

  // ---------- mira ----------
  // Primeiro obstáculo no caminho de uma bola que sai de (x,y) no ângulo dado.
  function raio(mundo, x, y, ang, ignora) {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let t = 1e9;
    let achou = null;
    for (const b of mundo.bolas) {
      if (!b.on || b.n === ignora) continue;
      const px = b.x - x;
      const py = b.y - y;
      const p = px * dx + py * dy;
      if (p <= 0) continue;
      const q = px * px + py * py - p * p;
      if (q >= 4 * R * R) continue;
      const k = p - Math.sqrt(4 * R * R - q);
      if (k < t) (t = Math.max(0, k)), (achou = { tipo: 'bola', bola: b });
    }
    for (const s of SEGMENTOS) {
      // face deslocada de R para dentro
      const nx = -s.ty;
      const ny = s.tx;
      const lado = (x - s.ax) * nx + (y - s.ay) * ny > 0 ? 1 : -1;
      const vn = (dx * nx + dy * ny) * lado;
      if (vn < -1e-9) {
        const dist = ((x - s.ax) * nx + (y - s.ay) * ny) * lado - R;
        const k = -dist / vn;
        if (k > -0.05 && k < t) {
          const e = (x + dx * k - s.ax) * s.tx + (y + dy * k - s.ay) * s.ty;
          if (e >= 0 && e <= s.L) (t = Math.max(0, k)), (achou = { tipo: 'tabela', nx: nx * lado, ny: ny * lado });
        }
      }
      for (let i = 0; i < 2; i++) {
        const px = (i ? s.bx : s.ax) - x;
        const py = (i ? s.by : s.ay) - y;
        const p = px * dx + py * dy;
        if (p <= 0) continue;
        const q = px * px + py * py - p * p;
        if (q >= R * R) continue;
        const k = p - Math.sqrt(R * R - q);
        if (k > 0 && k < t) {
          t = k;
          achou = { tipo: 'tabela', nx: (dx * k - px) / R, ny: (dy * k - py) / R };
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const c = CACAPAS[i];
      const px = c.x - x;
      const py = c.y - y;
      const p = px * dx + py * dy;
      if (p <= 0) continue;
      const q = px * px + py * py - p * p;
      if (q >= c.r * c.r) continue;
      const k = p - Math.sqrt(c.r * c.r - q);
      if (k < t) (t = Math.max(0, k)), (achou = { tipo: 'cacapa', c: i });
    }
    if (!achou) return { tipo: 'nada', t: 0, x, y };
    achou.t = t;
    achou.x = x + dx * t;
    achou.y = y + dy * t;
    return achou;
  }

  // A branca cabe nesse lugar?
  function lugarLivre(mundo, x, y, soSaida) {
    if (x < R || x > W - R || y < R || y > H - R) return false;
    if (soSaida && x > W / 4 + 0.01) return false;
    for (const c of CACAPAS) if (Math.hypot(x - c.x, y - c.y) < c.r + R * 0.6) return false;
    for (const b of mundo.bolas) if (b.on && b.n !== 0 && Math.hypot(x - b.x, y - b.y) < 2 * R + 0.05) return false;
    return true;
  }

  // Lugar livre mais perto de (x,y).
  function acharLugar(mundo, x, y, soSaida) {
    const xm = soSaida ? W / 4 : W - R;
    const px = Math.min(xm, Math.max(R, x));
    const py = Math.min(H - R, Math.max(R, y));
    if (lugarLivre(mundo, px, py, soSaida)) return { x: px, y: py };
    for (let r = 0.5; r < 120; r += 0.5)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const qx = px + Math.cos(a) * r;
        const qy = py + Math.sin(a) * r;
        if (lugarLivre(mundo, qx, qy, soSaida)) return { x: qx, y: qy };
      }
    return { x: W / 4, y: H / 2 };
  }

  CP.fisica = {
    W, H, R, V_MAX, FUNDO, CACAPAS, BORRACHAS, SEGMENTOS,
    novaBola, novoMundo, novoRegistro, copiar, arrumar, branca, velocidade, tacada,
    emMovimento, tamanhoPasso, passo, simular, raio, lugarLivre, acharLugar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
