// node --test sinuca/tests/
const test = require('node:test');
const assert = require('node:assert');
require('../js/fisica.js');
require('../js/regras.js');
const F = CP.fisica;
const G = CP.regras;

const so = (...bs) => F.novoMundo(bs.map(([n, x, y]) => F.novaBola(n, x, y)));

test('bola reta entra na caçapa do canto', () => {
  const m = so([0, 60, 60], [1, 30, 30]);
  F.tacada(m, Math.atan2(-1, -1), 250);
  F.simular(m);
  assert.deepEqual(m.reg.encacapadas, [{ n: 1, c: 0 }]);
  assert.equal(m.reg.primeira, 1);
});

test('efeito: puxar volta, seguir avança, centro para perto', () => {
  const fim = (b) => {
    const m = so([0, 60, 50], [1, 100, 50]);
    F.tacada(m, 0, 260, { a: 0, b });
    let xc = 0;
    while (F.emMovimento(m) && m.t < 1.2) F.passo(m, F.tamanhoPasso(m));
    xc = m.bolas[0].x;
    return xc;
  };
  const puxa = fim(-0.9);
  const segue = fim(0.9);
  assert.ok(puxa < 85, 'puxou para ' + puxa);
  assert.ok(segue > 105, 'seguiu para ' + segue);
});

test('efeito lateral à direita abre o ângulo na tabela', () => {
  const sai = (a) => {
    const m = so([0, 60, 50]);
    F.tacada(m, Math.PI / 2, 200, { a, b: 0 });
    // sobe até a tabela de baixo e volta
    while (m.bolas[0].vy >= 0 && m.t < 3) F.passo(m, F.tamanhoPasso(m));
    return m.bolas[0].vx;
  };
  // mirando para baixo da tela, a direita do jogador é a esquerda da tela (-x)
  assert.ok(Math.abs(sai(0)) < 1e-6);
  assert.ok(sai(0.8) < -5, String(sai(0.8)));
  assert.ok(sai(-0.8) > 5);
});

test('a linha de mira acerta a direção real da bola alvo', () => {
  for (const dy of [-4, -2.5, 0, 1.5, 3.5]) {
    const m = so([0, 40, 50], [1, 110, 50 + dy]);
    const r = F.raio(m, 40, 50, 0, 0);
    assert.equal(r.tipo, 'bola');
    const prev = Math.atan2(r.bola.y - r.y, r.bola.x - r.x);
    F.tacada(m, 0, 220);
    while (m.reg.primeira === null) F.passo(m, F.tamanhoPasso(m));
    const real = Math.atan2(m.bolas[1].vy, m.bolas[1].vx);
    assert.ok(Math.abs(prev - real) < 0.004, `${prev} x ${real}`);
  }
});

test('ninguém escapa da mesa nem fica sobreposto depois de saídas fortes', () => {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let tempo = 0;
  let tabelas = 0;
  for (let k = 0; k < 60; k++) {
    const m = F.novoMundo(F.arrumar(rnd));
    F.tacada(m, (rnd() - 0.5) * 0.06, F.V_MAX * 1.15, { a: rnd() - 0.5, b: rnd() - 0.5 });
    F.simular(m);
    tempo += m.t;
    tabelas += m.reg.tabelas.size;
    assert.ok(m.t < 25, 'não parou');
    const on = m.bolas.filter((b) => b.on);
    for (const b of on) assert.ok(b.x > 0 && b.x < F.W && b.y > 0 && b.y < F.H, `${b.n} em ${b.x},${b.y}`);
    for (const a of on) for (const b of on) if (a.n < b.n) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 2 * F.R - 0.05);
  }
  console.log('saída: tempo médio', (tempo / 60).toFixed(1), 's; bolas na tabela', (tabelas / 60).toFixed(1));
});

test('mesma tacada, mesmo resultado', () => {
  const a = F.novoMundo(F.arrumar(() => 0.3));
  const b = F.copiar(a);
  for (const m of [a, b]) {
    F.tacada(m, 0.01, 600);
    F.simular(m);
  }
  a.bolas.forEach((p, i) => assert.equal(p.x, b.bolas[i].x));
});

const reg = (o) => Object.assign(F.novoRegistro(), o);

test('regras: faltas', () => {
  const est = { ...G.novoEstado(0), saida: false, grupos: ['lisas', 'listradas'] };
  const antes = { oito: false, alvos: [1, 2] };
  assert.equal(G.avaliar(est, antes, reg({ primeira: 9 })).falta, 'errada');
  assert.equal(G.avaliar(est, antes, reg({})).falta, 'nada');
  assert.equal(G.avaliar(est, antes, reg({ primeira: 1 })).falta, 'tabela');
  assert.equal(G.avaliar(est, antes, reg({ primeira: 1, branca: true })).falta, 'branca');
  assert.equal(G.avaliar(est, antes, reg({ primeira: 1, tabelaDepois: true })).falta, null);
});

test('regras: mesa aberta define grupos; bola do outro passa a vez', () => {
  const est = { ...G.novoEstado(1), saida: false };
  const r = G.avaliar(est, { oito: false, alvos: [1, 9] }, reg({ primeira: 9, encacapadas: [{ n: 9, c: 1 }] }));
  assert.deepEqual(r.grupos, ['lisas', 'listradas']);
  assert.equal(r.continua, true);
  const est2 = { ...est, grupos: ['lisas', 'listradas'] };
  const r2 = G.avaliar(est2, { oito: false, alvos: [9] }, reg({ primeira: 9, encacapadas: [{ n: 1, c: 1 }] }));
  assert.equal(r2.falta, null);
  assert.equal(r2.continua, false);
});

test('regras: bola 8', () => {
  const est = { ...G.novoEstado(0), saida: false, grupos: ['lisas', 'listradas'] };
  const cai = (o) => reg({ primeira: 8, encacapadas: [{ n: 8, c: 2 }], ...o });
  assert.equal(G.avaliar(est, { oito: true, alvos: [8] }, cai()).vencedor, 0);
  assert.equal(G.avaliar(est, { oito: true, alvos: [8] }, cai({ branca: true })).vencedor, 1);
  assert.equal(G.avaliar(est, { oito: false, alvos: [1] }, cai({ primeira: 1 })).motivo, 'cedo');
  const canta = { ...est, exigeCantar: true, cantada: 3 };
  assert.equal(G.avaliar(canta, { oito: true, alvos: [8] }, cai()).motivo, 'cacapaErrada');
  const saida = G.novoEstado(0);
  const r = G.avaliar(saida, { oito: false, alvos: [1, 8] }, cai());
  assert.equal(r.voltaOito, true);
  assert.equal(r.vencedor, null);
});
