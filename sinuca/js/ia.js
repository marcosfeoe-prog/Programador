// Adversário: procura bolas com ângulo para as caçapas, testa as melhores na
// própria física e erra um pouco, conforme o nível de cada personagem.
(function (g) {
  const CP = (g.CP = g.CP || {});
  const F = CP.fisica;
  const G = CP.regras;
  const { W, H, R, CACAPAS } = F;

  // erro em graus; sims = quantas tacadas testa; pos = quanto pensa na próxima
  const NIVEIS = [
    { erro: 0.62, forca: 0.1, sims: 6, pos: 0, melhor: 0.55 },
    { erro: 0.36, forca: 0.07, sims: 12, pos: 0.4, melhor: 0.75 },
    { erro: 0.2, forca: 0.05, sims: 24, pos: 0.8, melhor: 0.92 },
    { erro: 0.09, forca: 0.03, sims: 40, pos: 1, melhor: 1 },
  ];

  function gauss(rnd) {
    return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  }

  // Algo no caminho entre dois pontos?
  function livre(bolas, x1, y1, x2, y2, fora1, fora2, folga) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    const f = folga || 2 * R;
    for (const b of bolas) {
      if (!b.on || b.n === fora1 || b.n === fora2) continue;
      const px = b.x - x1;
      const py = b.y - y1;
      const p = px * ux + py * uy;
      if (p < 0 || p > L) {
        if (p > L && Math.hypot(b.x - x2, b.y - y2) < f) return false;
        continue;
      }
      if (Math.abs(px * uy - py * ux) < f) return false;
    }
    return true;
  }

  // Tacadas diretas possíveis a partir de (x,y); nota = tolerância de mira.
  function diretas(bolas, alvos, x, y) {
    const out = [];
    for (const b of alvos) {
      for (let c = 0; c < 6; c++) {
        const p = CACAPAS[c];
        let dx = p.ax - b.x;
        let dy = p.ay - b.y;
        const d2 = Math.hypot(dx, dy);
        if (d2 < 0.01) continue;
        dx /= d2;
        dy /= d2;
        let boca = 3.4;
        if (!p.canto) {
          const inc = Math.abs(dy);
          if (inc < 0.5) continue;
          boca = 3.6 * inc - 1;
          if (boca < 0.4) continue;
        }
        const gx = b.x - dx * 2 * R;
        const gy = b.y - dy * 2 * R;
        if (gx < R || gx > W - R || gy < R || gy > H - R) continue;
        const ex = gx - x;
        const ey = gy - y;
        const d1 = Math.hypot(ex, ey);
        const corte = d1 < 0.01 ? 1 : (ex * dx + ey * dy) / d1;
        if (corte < 0.18) continue;
        if (!livre(bolas, b.x, b.y, p.ax, p.ay, b.n, 0)) continue;
        if (!livre(bolas, x, y, gx, gy, b.n, 0)) continue;
        const tol = ((2 * R * corte) / Math.max(d1, 4)) * (boca / Math.max(d2, 6));
        out.push({ n: b.n, c, ang: Math.atan2(ey, ex), d1, d2, corte, tol });
      }
    }
    return out.sort((a, b) => b.tol - a.tol);
  }

  // Força para a bola alvo chegar na caçapa com sobra.
  function forcaPara(d1, d2, corte, sobra) {
    const freia = (d) => 2 * 24 * d;
    const vCai = 45;
    const vAlvo = Math.sqrt(vCai * vCai + freia(d2) * 1.9);
    const vBate = vAlvo / Math.max(0.2, corte);
    const v = Math.sqrt(vBate * vBate + freia(d1) * 1.9) * sobra;
    return forcaDe(v);
  }

  function forcaDe(v) {
    const k = (v / F.V_MAX - 0.025) / 0.975;
    return Math.min(1, Math.max(0.06, Math.pow(Math.max(0, k), 1 / 1.55)));
  }

  // Quanto vale o resultado de uma tacada simulada.
  function valor(mundo, est, antes, cantada, nv) {
    const r = G.avaliar({ ...est, cantada }, antes, mundo.reg);
    if (r.vencedor !== null) return r.vencedor === est.vez ? 1000 : -1000;
    let v = r.falta ? -60 : 0;
    if (r.continua) v += 100;
    if (nv.pos) {
      const prox = { ...est, saida: false, grupos: r.grupos, vez: r.continua ? est.vez : 1 - est.vez };
      const al = G.alvos(prox, mundo.bolas);
      const cb = mundo.bolas[0];
      if (cb.on) {
        const d = diretas(mundo.bolas, al, cb.x, cb.y)[0];
        const facil = d ? Math.min(1, d.tol / 0.02) : 0;
        v += (r.continua ? 40 : -30) * facil * nv.pos;
      }
    }
    return v;
  }

  // Gerador: cada yield devolve o controle para a tela não engasgar.
  function* pensar(mundo, est, nivel, op) {
    const nv = NIVEIS[nivel];
    const rnd = (op && op.rnd) || Math.random;
    const naMao = op && op.naMao;
    const bolas = mundo.bolas;
    const alvos = G.alvos(est, bolas);
    const antes = { oito: G.naOito(est, bolas), alvos: alvos.map((b) => b.n) };
    const canta = est.exigeCantar && antes.oito;
    let cx = bolas[0].x;
    let cy = bolas[0].y;

    if (est.saida) {
      const lado = rnd() < 0.5 ? -1 : 1;
      const p = F.acharLugar(mundo, W / 4 - rnd() * 6, H / 2 + lado * (4 + rnd() * 14), true);
      const pt = bolas.reduce((a, b) => (b.on && b.n && b.x < a.x ? b : a), { x: 1e9, y: 0 });
      const ang = Math.atan2(pt.y - p.y, pt.x - p.x) + (gauss(rnd) * nv.erro * Math.PI) / 180;
      return { x: p.x, y: p.y, ang, forca: 0.9 + rnd() * 0.1, efeito: { a: 0, b: 0.1 }, c: null };
    }

    if (naMao) {
      // escolhe onde pôr a branca: atrás da linha da tacada mais fácil
      let melhor = null;
      for (const b of alvos)
        for (let c = 0; c < 6; c++) {
          const p = CACAPAS[c];
          const a = Math.atan2(p.ay - b.y, p.ax - b.x);
          for (const da of [0, 0.25, -0.25, 0.55, -0.55])
            for (const d of [16, 28, 44]) {
              const x = b.x - Math.cos(a) * 2 * R - Math.cos(a + da) * d;
              const y = b.y - Math.sin(a) * 2 * R - Math.sin(a + da) * d;
              if (!F.lugarLivre(mundo, x, y)) continue;
              const t = diretas(bolas, [b], x, y).find((q) => q.c === c);
              if (t && (!melhor || t.tol > melhor.tol)) melhor = { x, y, tol: t.tol };
            }
          }
      const q = melhor || F.acharLugar(mundo, W * (0.2 + rnd() * 0.6), H * (0.2 + rnd() * 0.6));
      cx = q.x;
      cy = q.y;
      yield;
    }

    const base = F.copiar(mundo);
    base.bolas[0].on = true;
    base.bolas[0].x = cx;
    base.bolas[0].y = cy;
    const testar = (t) => {
      const m = F.copiar(base);
      F.tacada(m, t.ang, F.velocidade(t.forca), t.efeito);
      F.simular(m, 14);
      t.v = valor(m, est, antes, t.c, nv);
      return t;
    };

    const opcoes = diretas(base.bolas, alvos, cx, cy);
    const testes = [];
    const efeitos = nv.pos > 0.5 ? [0, -0.6, 0.6] : nv.pos ? [0, -0.5] : [0];
    for (const o of opcoes.slice(0, 8))
      for (const b of efeitos)
        for (const s of [1.15, 1.6]) testes.push({ ang: o.ang, forca: forcaPara(o.d1, o.d2, o.corte, s), efeito: { a: 0, b }, c: o.c, tol: o.tol });
    testes.sort((a, b) => b.tol - a.tol);
    const feitos = [];
    for (const t of testes.slice(0, nv.sims)) {
      testar(t);
      // chance de acertar pesa junto com o resultado
      const chance = Math.min(1, (t.tol * 57.3) / (nv.erro * 1.4));
      t.nota = t.v > 0 ? t.v * (0.25 + 0.75 * chance) : t.v;
      feitos.push(t);
      yield;
    }
    feitos.sort((a, b) => b.nota - a.nota);
    let esc = feitos[0];
    if (esc && rnd() > nv.melhor) esc = feitos[Math.floor(rnd() * Math.min(3, feitos.length))];

    if (!esc || esc.v < 50) {
      // sem bola fácil: procura tabelas, defesas e qualquer tacada sem falta
      const n = 40 + nivel * 24;
      const giro = rnd() * 6.283;
      for (let i = 0; i < n; i++) {
        const t = testar({ ang: giro + (i / n) * Math.PI * 2, forca: [0.35, 0.5, 0.7][i % 3], efeito: { a: 0, b: 0 }, c: null, tol: 0.004 });
        if (canta && t.v > 900) t.v = 0;
        t.nota = t.v > 0 ? t.v * 0.35 : t.v;
        if (!esc || t.nota > esc.nota) esc = t;
        if (i % 2) yield;
      }
    }

    let c = esc.c;
    if (canta && c === null) {
      c = 0;
      const b = alvos[0];
      CACAPAS.forEach((p, i) => {
        if (Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(CACAPAS[c].x - b.x, CACAPAS[c].y - b.y)) c = i;
      });
    }
    return {
      x: cx,
      y: cy,
      ang: esc.ang + (gauss(rnd) * nv.erro * Math.PI) / 180,
      forca: Math.min(1, Math.max(0.05, esc.forca * (1 + gauss(rnd) * nv.forca))),
      efeito: esc.efeito,
      c,
    };
  }

  CP.ia = { NIVEIS, pensar, diretas };
})(typeof window !== 'undefined' ? window : globalThis);
