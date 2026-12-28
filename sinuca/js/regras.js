// Regras da bola 8, separadas do resto para poderem ser testadas sozinhas.
(function (g) {
  const CP = (g.CP = g.CP || {});

  const grupoDe = (n) => (n === 0 ? null : n === 8 ? 'oito' : n < 8 ? 'lisas' : 'listradas');
  const outro = (gr) => (gr === 'lisas' ? 'listradas' : 'lisas');

  function novoEstado(vez) {
    return { vez, grupos: [null, null], saida: true, cantada: null, exigeCantar: false };
  }

  function restantes(bolas, grupo) {
    let k = 0;
    for (const b of bolas) if (b.on && grupoDe(b.n) === grupo) k++;
    return k;
  }

  // O jogador da vez já limpou o grupo e está na 8?
  function naOito(est, bolas, j) {
    const gr = est.grupos[j === undefined ? est.vez : j];
    return !!gr && restantes(bolas, gr) === 0;
  }

  // Bolas em que a branca pode bater primeiro.
  function alvos(est, bolas) {
    const gr = est.grupos[est.vez];
    const oito = naOito(est, bolas);
    return bolas.filter((b) => {
      if (!b.on || b.n === 0) return false;
      if (est.saida) return true;
      if (!gr) return b.n !== 8;
      return oito ? b.n === 8 : grupoDe(b.n) === gr;
    });
  }

  // antes: { oito: bool, alvos: [números] } calculados antes da tacada.
  // Devolve o que muda: falta, quem joga, grupos e fim de jogo.
  function avaliar(est, antes, reg) {
    const r = { falta: null, continua: false, grupos: est.grupos.slice(), definiu: null, vencedor: null, motivo: null, voltaOito: false };
    const eu = est.vez;
    const caiuOito = reg.encacapadas.find((e) => e.n === 8);
    const outras = reg.encacapadas.filter((e) => e.n !== 8);

    if (reg.branca) r.falta = 'branca';
    else if (reg.primeira === null) r.falta = 'nada';
    else if (!est.saida && !antes.alvos.includes(reg.primeira)) r.falta = 'errada';
    else if (est.saida && !reg.encacapadas.length && reg.tabelas.size < 4) r.falta = 'saida';
    else if (!est.saida && !reg.encacapadas.length && !reg.tabelaDepois) r.falta = 'tabela';

    if (caiuOito) {
      if (est.saida) r.voltaOito = true;
      else {
        const cacapaCerta = !est.exigeCantar || est.cantada === caiuOito.c;
        const ok = antes.oito && !r.falta && cacapaCerta;
        r.vencedor = ok ? eu : 1 - eu;
        r.motivo = ok ? 'oito' : !antes.oito ? 'cedo' : r.falta ? 'faltaOito' : 'cacapaErrada';
        return r;
      }
    }
    if (r.falta) return r;

    if (est.saida) {
      r.continua = reg.encacapadas.length > 0;
    } else if (!est.grupos[eu]) {
      if (outras.length) {
        // mesa aberta: vale o grupo da primeira bola que caiu
        const gr = grupoDe(outras[0].n);
        r.grupos[eu] = gr;
        r.grupos[1 - eu] = outro(gr);
        r.definiu = gr;
        r.continua = true;
      }
    } else {
      r.continua = outras.some((e) => grupoDe(e.n) === est.grupos[eu]);
    }
    return r;
  }

  CP.regras = { grupoDe, outro, novoEstado, restantes, naOito, alvos, avaliar };
})(typeof window !== 'undefined' ? window : globalThis);
