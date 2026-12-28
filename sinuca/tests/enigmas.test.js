// Cada enigma: uma situação que resolve e uma quase igual que não resolve.
const test = require('node:test');
const assert = require('node:assert');
require('../js/fisica.js');
require('../js/regras.js');
require('../js/enigmas.js');
const F = CP.fisica;
const E = CP.enigmas;

const base = {
  minha: true, saida: false, falta: null, boas: [{ n: 1, c: 0 }], vencedor: null, motivo: null, seguidas: 1, faltas: 1, tempo: 20,
  antes: { 1: [40, 40] }, toques: {}, contato: [60, 50], branca: [70, 50], ang: 0, giro: 0,
};
const sim = (id, o) => assert.ok(E.conferir({ ...base, ...o }, []).includes(id), id + ' devia resolver');
const nao = (id, o) => assert.ok(!E.conferir({ ...base, ...o }, []).includes(id), id + ' não devia resolver');

test('tacada comum não resolve nada', () => assert.deepEqual(E.conferir(base, []), []));

test('situações de cada enigma', () => {
  const duas = [{ n: 1, c: 0 }, { n: 2, c: 3 }];
  sim('bilhete', { boas: duas });
  nao('bilhete', { boas: duas, falta: 'branca' });
  nao('bilhete', { boas: duas, saida: true });
  nao('bilhete', { boas: duas, minha: false });
  sim('no', { seguidas: 3 });
  nao('no', { seguidas: 2 });
  sim('boitata', { seguidas: 6 });
  nao('boitata', { seguidas: 5 });
  const fim = { vencedor: 0, motivo: 'oito' };
  sim('chave', { ...fim, boas: [{ n: 8, c: 1 }] });
  nao('chave', { ...fim, boas: [{ n: 8, c: 2 }] });
  nao('chave', { boas: [{ n: 1, c: 1 }] });
  sim('relogio', { tempo: 7.5 });
  nao('relogio', { tempo: 9 });
  sim('labirinto', { toques: { 1: [90, 97] } });
  nao('labirinto', { toques: { 1: [11, 3] } });
  nao('labirinto', { toques: { 5: [90, 97] } });
  sim('coruja', { antes: { 1: [130, 60] } });
  nao('coruja', { antes: { 1: [80, 40] } });
  sim('mare', { giro: -0.8, branca: [40, 50] });
  nao('mare', { giro: -0.8, branca: [58, 50] });
  nao('mare', { giro: 0, branca: [40, 50] });
  sim('eclipse', { ...fim, faltas: 0 });
  sim('eclipse', { vencedor: 0, motivo: 'cedo', minha: false, faltas: 0 });
  nao('eclipse', { ...fim, faltas: 1 });
  nao('eclipse', { vencedor: 1, motivo: 'oito', minha: false, faltas: 0 });
});

test('a décima sexta aparece com o nono enigma, uma vez só', () => {
  const nove = E.IDS.filter((i) => i !== 'sexta');
  assert.equal(nove.length, 9);
  assert.deepEqual(E.conferir({ ...base, seguidas: 6 }, nove.filter((i) => i !== 'boitata')), ['boitata', 'sexta']);
  assert.deepEqual(E.conferir({ ...base, seguidas: 6 }, E.IDS), []);
});

test('a física fornece o que os enigmas usam: puxada e tabela', () => {
  const m = F.novoMundo([F.novaBola(0, 40, 40), F.novaBola(1, 20, 20)]);
  const ang = Math.atan2(-1, -1);
  F.tacada(m, ang, 260, { a: 0, b: -0.9 });
  F.simular(m);
  const b = m.bolas[0];
  assert.equal(m.reg.encacapadas[0].n, 1);
  sim('mare', { giro: -0.9, ang, contato: m.reg.contato, branca: [b.x, b.y] });

  // tabela: a 1 bate embaixo e sobe para a caçapa do meio de cima
  let achou = false;
  for (let y = 60; y < 90 && !achou; y += 1)
    for (let a = 0.2; a < 1.4 && !achou; a += 0.01) {
      const w = F.novoMundo([F.novaBola(0, 20, 5), F.novaBola(1, 40, y)]);
      const d = Math.atan2(y - Math.sin(a) * 6 - 5, 40 - Math.cos(a) * 6 - 20);
      F.tacada(w, d, 330);
      F.simular(w);
      const q = w.reg.encacapadas.find((k) => k.n === 1);
      if (q && !w.reg.branca && E.conferir({ ...base, boas: [q], toques: w.reg.toques, antes: { 1: [40, y] } }, []).includes('labirinto')) achou = true;
    }
  assert.ok(achou);
});
