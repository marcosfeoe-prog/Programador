// Enigmas dos tacos: confere, depois de cada tacada valendo, quais foram resolvidos.
// Não usa DOM, para poder ser testado sozinho.
(function (g) {
  const CP = (g.CP = g.CP || {});

  /* c: {
       minha      a tacada foi do jogador (não do adversário)
       saida      era a tacada de saída
       falta      nome da falta ou null
       boas       bolas do jogador que caíram: [{ n, c }]
       vencedor   0 = jogador, 1 = adversário, null = a partida segue
       motivo     motivo do fim ('oito', 'cedo'...)
       seguidas   tacadas certas seguidas, contando esta
       faltas     faltas do jogador na partida
       tempo      segundos que restavam ao bater
       antes      { n: [x, y] } posições antes da tacada
       toques     { n: [x, y] } primeiro toque de cada bola na tabela
       contato    [x, y] da branca ao bater na primeira bola
       branca     [x, y] onde a branca parou
       ang, giro  direção da tacada e efeito vertical (-1 puxa)
     } */
  const REGRAS = {
    bilhete: (c) => c.boas.length >= 2,
    no: (c) => c.boas.length > 0 && c.seguidas >= 3,
    chave: (c) => c.motivo === 'oito' && c.vencedor === 0 && c.boas.some((b) => b.n === 8 && !CP.fisica.CACAPAS[b.c].canto),
    relogio: (c) => c.boas.length > 0 && c.tempo < 8,
    labirinto: (c) =>
      c.boas.some((b) => {
        const t = c.toques[b.n];
        const p = CP.fisica.CACAPAS[b.c];
        // raspar no bico da própria caçapa não conta
        return t && Math.hypot(t[0] - p.x, t[1] - p.y) > 22;
      }),
    coruja: (c) =>
      c.boas.some((b) => {
        const a = c.antes[b.n];
        const p = CP.fisica.CACAPAS[b.c];
        return a && Math.hypot(a[0] - p.x, a[1] - p.y) > CP.fisica.W / 2;
      }),
    mare: (c) => {
      if (!c.boas.length || c.giro > -0.3 || !c.contato) return false;
      const d = (c.branca[0] - c.contato[0]) * Math.cos(c.ang) + (c.branca[1] - c.contato[1]) * Math.sin(c.ang);
      return d < -8;
    },
    boitata: (c) => c.boas.length > 0 && c.seguidas >= 6,
  };

  // Devolve os enigmas resolvidos agora, sem repetir os que já estavam em `feitos`.
  function conferir(c, feitos) {
    const novos = [];
    if (c.minha && !c.saida && !c.falta && c.vencedor !== 1) for (const id in REGRAS) if (!feitos.includes(id) && REGRAS[id](c)) novos.push(id);
    if (c.vencedor === 0 && c.faltas === 0 && !feitos.includes('eclipse')) novos.push('eclipse');
    const todos = feitos.concat(novos);
    if (!todos.includes('sexta') && [...Object.keys(REGRAS), 'eclipse'].every((id) => todos.includes(id))) novos.push('sexta');
    return novos;
  }

  CP.enigmas = { conferir, IDS: [...Object.keys(REGRAS), 'eclipse', 'sexta'] };
})(typeof window !== 'undefined' ? window : globalThis);
