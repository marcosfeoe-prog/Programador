// O que fica guardado neste navegador: moedas, experiência, tacos e a partida aberta.
(function (g) {
  const CP = g.CP;
  const K = 'cacapa.v1';
  const KP = 'cacapa.partida.v1';
  const padrao = { nome: 'Você', cara: 'kika', moedas: 500, xp: 0, partidas: 0, vitorias: 0, seq: 0, tacos: ['vassoura'], taco: 'vassoura', enigmas: [], som: true };
  const ler = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
  const gravar = (k, d) => {
    try {
      if (d === null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(d));
    } catch {
      /* sem armazenamento: o jogo segue só na memória */
    }
  };
  const dados = Object.assign({}, padrao, ler(K));
  let aberta = ler(KP);
  // nível n começa em 30·n·(n-1) de experiência
  const nivel = (xp) => Math.floor((1 + Math.sqrt(1 + (4 * xp) / 30)) / 2);
  const inicio = (n) => 30 * n * (n - 1);
  CP.cofre = {
    dados,
    salvar: () => gravar(K, dados),
    partida: (p) => {
      aberta = p;
      gravar(KP, p);
    },
    aberta: () => aberta,
    nivel: () => nivel(dados.xp),
    progresso: () => {
      const n = nivel(dados.xp);
      return (dados.xp - inicio(n)) / (inicio(n + 1) - inicio(n));
    },
  };
})(window);
