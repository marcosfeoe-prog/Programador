// Partidas completas de IA contra IA: ninguém trava e o nível mais alto vence mais.
const test = require('node:test');
const assert = require('node:assert');
require('../js/fisica.js');
require('../js/regras.js');
require('../js/ia.js');
const F = CP.fisica;
const G = CP.regras;

function partida(nv, rnd, st) {
  let m = F.novoMundo(F.arrumar(rnd));
  let est = G.novoEstado(rnd() < 0.5 ? 0 : 1);
  est.exigeCantar = rnd() < 0.5;
  let naMao = true;
  for (let turno = 0; turno < 300; turno++) {
    const gen = CP.ia.pensar(m, est, nv[est.vez], { rnd, naMao });
    let r;
    let pior = 0;
    const t0 = performance.now();
    do {
      const t = performance.now();
      r = gen.next();
      pior = Math.max(pior, performance.now() - t);
    } while (!r.done);
    st.pensa.push(performance.now() - t0);
    st.fatia = Math.max(st.fatia, pior);
    const p = r.value;
    assert.ok(Number.isFinite(p.ang) && Number.isFinite(p.forca));
    const antes = { oito: G.naOito(est, m.bolas), alvos: G.alvos(est, m.bolas).map((b) => b.n) };
    if (naMao) assert.ok(F.lugarLivre(m, p.x, p.y, est.saida));
    Object.assign(m.bolas[0], { on: true, x: p.x, y: p.y });
    est.cantada = p.c;
    F.tacada(m, p.ang, F.velocidade(p.forca), p.efeito);
    F.simular(m);
    const a = G.avaliar(est, antes, m.reg);
    const s = st.nivel[nv[est.vez]];
    s.tac++;
    if (a.falta) s.falta++;
    if (a.continua) s.pot++;
    if (a.vencedor !== null) return { v: a.vencedor, turno, motivo: a.motivo };
    if (a.voltaOito) {
      const oito = m.bolas.find((b) => b.n === 8);
      const l = F.acharLugar(m, 144, 50);
      Object.assign(oito, { on: true, x: l.x, y: l.y });
    }
    naMao = !!a.falta;
    if (naMao) m.bolas[0].on = false;
    est = { ...est, grupos: a.grupos, vez: a.continua ? est.vez : 1 - est.vez, saida: false, cantada: null };
  }
  assert.fail('partida não terminou');
}

test('campeonato', () => {
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const st = { pensa: [], fatia: 0, nivel: [0, 1, 2, 3].map(() => ({ tac: 0, pot: 0, falta: 0 })) };
  const N = Number(process.env.N || 14);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 3]]) {
    let v = 0;
    let t = 0;
    const mot = {};
    for (let i = 0; i < N; i++) {
      const r = partida([a, b], rnd, st);
      v += r.v;
      t += r.turno;
      mot[r.motivo] = (mot[r.motivo] || 0) + 1;
    }
    console.log(`nível ${a} x ${b}: ${N - v} a ${v}, ${(t / N).toFixed(0)} tacadas`, JSON.stringify(mot));
    if (a === 0 && b === 3) assert.ok(v > N * 0.6);
  }
  st.nivel.forEach((x, i) => console.log(`nível ${i}: encaçapa ${((100 * x.pot) / x.tac).toFixed(0)}%, falta ${((100 * x.falta) / x.tac).toFixed(0)}%`));
  st.pensa.sort((a, b) => a - b);
  console.log('pensa ms: mediana', st.pensa[st.pensa.length >> 1].toFixed(0), 'máx', st.pensa.at(-1).toFixed(0), '| maior fatia', st.fatia.toFixed(1));
});
