// Salas, tacos, personagens e frases: tudo o que é conteúdo do jogo.
(function (g) {
  const CP = (g.CP = g.CP || {});

  CP.CORES = {
    1: '#f0b916', 2: '#2352b8', 3: '#d42a26', 4: '#6a2f97', 5: '#ee6c1a', 6: '#13784a', 7: '#8a2230', 8: '#17161a',
  };
  for (let i = 9; i < 16; i++) CP.CORES[i] = CP.CORES[i - 8];

  CP.SALAS = [
    {
      id: 'boteco', nome: 'Boteco do Bento', lugar: 'Esquina de casa', entrada: 100, nivel: 1, cantar: false, xp: 40,
      pano: ['#2f8a5b', '#1f6b45'], madeira: ['#b8733a', '#7a431d'], filete: ['#f3dfb0', '#4a2412'],
      piso: ['#7c2420', '#e6cfa3', '#2d5a57'], rivais: ['tonho', 'cida', 'kika'],
    },
    {
      id: 'ferroviario', nome: 'Clube Ferroviário', lugar: 'Vila Operária', entrada: 500, nivel: 2, cantar: false, xp: 70,
      pano: ['#a83a3f', '#7f2329'], madeira: ['#6d4a34', '#3a241a'], filete: ['#e2b768', '#1f120c'],
      piso: ['#3b4a45', '#cfc3a4', '#a0602c'], rivais: ['valdemar', 'lia', 'tonho'],
    },
    {
      id: 'igarape', nome: 'Palafita do Igarapé', lugar: 'Rio abaixo', entrada: 1000, nivel: 3, cantar: false, xp: 90, tema: 'igarape',
      pano: ['#21706a', '#0f4744'], madeira: ['#9a6238', '#472916'], filete: ['#f0dfb8', '#8f2f1c'],
      piso: ['#10403f', '#2a7a70', '#6fae6a'], rivais: ['jurandir', 'kika', 'lia'],
    },
    {
      id: 'aurora', nome: 'Salão Aurora', lugar: 'Centro velho', entrada: 2500, nivel: 4, cantar: true, xp: 120,
      pano: ['#2c7f92', '#1b5b6d'], madeira: ['#8c3b2a', '#4d1b14'], filete: ['#f1e2c4', '#2c0f0b'],
      piso: ['#1f4a55', '#ead9b5', '#c2553a'], rivais: ['rubao', 'lia', 'neide'],
    },
    {
      id: 'observatorio', nome: 'Observatório Esquecido', lugar: 'Além da última estação', entrada: 5000, nivel: 5, cantar: true, xp: 160, tema: 'observatorio',
      pano: ['#747d9c', '#474e6e'], madeira: ['#3c4068', '#171930'], filete: ['#e8e4d6', '#14162b'],
      piso: ['#191c40', '#dcc27a', '#434a8c'], rivais: ['vesper', 'rubao', 'neide'],
    },
    {
      id: 'mirante', nome: 'Hotel Mirante', lugar: 'Alto da serra', entrada: 10000, nivel: 7, cantar: true, xp: 200,
      pano: ['#74518f', '#533369'], madeira: ['#3f2b2a', '#1d1213'], filete: ['#e9c46a', '#0f0909'],
      piso: ['#432a44', '#e2cba0', '#8a5a2a'], rivais: ['falcao', 'neide', 'rubao'],
    },
  ];
  CP.SALA_LIVRE = { ...CP.SALAS[0], id: 'livre', nome: 'Mesa dos fundos', lugar: 'Quintal do Bento', entrada: 0, xp: 0, pano: ['#3d7f8f', '#255c6c'], madeira: ['#c18a4d', '#7d4d22'], piso: ['#6d3a22', '#ecd9b0', '#27514f'] };

  CP.RARIDADES = {
    comum: { nome: 'Comum', cor: '#6f6152', tinta: '#fff4df' },
    incomum: { nome: 'Incomum', cor: '#2a7d50', tinta: '#fff4df' },
    raro: { nome: 'Raro', cor: '#2262b5', tinta: '#fff4df' },
    epico: { nome: 'Épico', cor: '#8636ad', tinta: '#fff4df' },
    lendario: { nome: 'Lendário', cor: '#f6b820', tinta: '#2b1210' },
  };

  // força, mira, efeito, tempo: de 1 a 10. `r` é a raridade.
  CP.TACOS = [
    { id: 'vassoura', conto: 'Varreu o boteco por vinte anos antes de virar taco.', nome: 'Cabo de Vassoura', r: 'comum', preco: 0, f: 3, m: 3, e: 2, t: 2, cor: ['#d9b27a', '#c0392b', '#e8d3a8'], arte: 'liso' },
    { id: 'peroba', conto: 'Madeira de lei, sem segredo nenhum. O primeiro passo.', nome: 'Peroba', r: 'comum', preco: 600, f: 4, m: 4, e: 3, t: 3, cor: ['#e6c48d', '#8c4a22', '#f0dcae'], arte: 'pontas' },
    { id: 'azulejo', conto: 'Pintado à mão, um losango de cada vez.', nome: 'Azulejo', r: 'incomum', preco: 1800, f: 4, m: 6, e: 4, t: 4, cor: ['#ead9b6', '#1f5fa8', '#ffffff'], arte: 'azulejo' },
    { id: 'calcadao', conto: 'As ondas da calçada enrolam até o fim do cabo.', nome: 'Calçadão', r: 'incomum', preco: 4000, f: 6, m: 5, e: 6, t: 4, cor: ['#e9dcc0', '#161616', '#f7f3ea'], arte: 'ondas' },
    { id: 'cordel', conto: 'Cada figura é uma briga de bar que virou verso.', nome: 'Cordel', r: 'raro', preco: 8000, f: 5, m: 8, e: 6, t: 6, cor: ['#e8cf9c', '#b5321f', '#111111'], arte: 'cordel' },
    { id: 'arara', conto: 'Leve como pena, barulhento como o nome.', nome: 'Arara', r: 'raro', preco: 16000, f: 8, m: 7, e: 7, t: 6, cor: ['#ead6aa', '#d62b1f', '#1f6fc4'], arte: 'penas' },
    { id: 'jacaranda', conto: 'Pesado, escuro e certeiro. Veio de uma cristaleira antiga.', nome: 'Jacarandá', r: 'epico', preco: 32000, f: 8, m: 9, e: 8, t: 8, cor: ['#e3c795', '#3a1a16', '#d9a441'], arte: 'pontas' },
    { id: 'ouropreto', conto: 'Filigrana de ouro feita em segredo, no fundo de uma igreja.', nome: 'Ouro Preto', r: 'lendario', preco: 75000, f: 10, m: 10, e: 10, t: 10, cor: ['#efdcb0', '#121013', '#e2ab35'], arte: 'filigrana' },
    // Enigmáticos: dá para comprar ou ganhar resolvendo a charada numa partida valendo.
    {
      id: 'bilhete', nome: 'Bilhete Rasgado', r: 'comum', preco: 900, f: 3, m: 4, e: 4, t: 4, arte: 'bilhete',
      enigma: 'Duas somem no mesmo suspiro, e a vez continua minha.', dica: 'Encaçape duas bolas na mesma tacada, sem falta.',
    },
    {
      id: 'no', nome: 'Nó Cego', r: 'comum', preco: 1200, f: 5, m: 3, e: 3, t: 4, arte: 'no',
      enigma: 'Três voltas na mesma corda, sem soltar a ponta.', dica: 'Acerte três tacadas seguidas na mesma vez.',
    },
    {
      id: 'chave', nome: 'Chave Sem Porta', r: 'incomum', preco: 3000, f: 5, m: 6, e: 4, t: 5, arte: 'chave',
      enigma: 'Minha fechadura fica no meio da parede e só abre para a última.', dica: 'Mate a 8 numa caçapa do meio.',
    },
    {
      id: 'relogio', nome: 'Relógio Parado', r: 'incomum', preco: 3500, f: 4, m: 5, e: 4, t: 9, arte: 'relogio',
      enigma: 'Espere o tempo quase morrer. Só então acerte.', dica: 'Encaçape uma bola batendo com menos de 8 segundos no relógio.',
    },
    {
      id: 'labirinto', nome: 'Labirinto', r: 'raro', preco: 11000, f: 6, m: 9, e: 6, t: 6, arte: 'labirinto',
      enigma: 'Quem vai direto se perde. Bata na parede antes de achar a saída.', dica: 'Encaçape uma bola que bateu na tabela antes de cair.',
    },
    {
      id: 'coruja', nome: 'Olho da Coruja', r: 'raro', preco: 14000, f: 6, m: 10, e: 5, t: 7, arte: 'coruja',
      enigma: 'Enxergo de um lado ao outro da noite. E você?', dica: 'Encaçape uma bola que estava a mais de meia mesa da caçapa.',
    },
    {
      id: 'mare', nome: 'Maré de Vidro', r: 'epico', preco: 36000, f: 7, m: 8, e: 10, t: 8, arte: 'mare',
      enigma: 'Vou até a praia, deixo um náufrago e volto para o mar.', dica: 'Encaçape puxando a branca para trás, com efeito embaixo.',
    },
    {
      id: 'eclipse', nome: 'Eclipse', r: 'epico', preco: 40000, f: 9, m: 9, e: 8, t: 8, arte: 'eclipse',
      enigma: 'Uma noite inteira sem nenhuma mancha.', dica: 'Vença uma partida sem cometer nenhuma falta.',
    },
    {
      id: 'boitata', nome: 'Boitatá', r: 'lendario', preco: 90000, f: 10, m: 9, e: 10, t: 9, arte: 'boitata',
      enigma: 'O fogo passa uma vez só, e seis brasas se apagam.', dica: 'Acerte seis tacadas seguidas na mesma vez.',
    },
    {
      id: 'sexta', nome: 'A Décima Sexta', r: 'lendario', preco: 160000, f: 10, m: 10, e: 10, t: 10, arte: 'sexta',
      enigma: 'Todos juram que são quinze. Responda às outras nove perguntas e conte de novo.', dica: 'Resolva os outros nove enigmas.',
    },
  ];

  const p = (id, nome, nivel, cara, falas, taco) => ({ id, nome, nivel, cara, falas, taco });
  CP.GENTE = [
    p('tonho', 'Tonho', 0, { fundo: '#d98e2b', pele: '#8d5a3b', cabelo: '#1d1513', corte: 'bone', roupa: '#1f6f63', bigode: 1 },
      ['Valendo um pastel?', 'Eita, essa beijou a tabela.', 'Boa, parceiro!']),
    p('cida', 'Dona Cida', 0, { fundo: '#c2453a', pele: '#c98f68', cabelo: '#d8d2c8', corte: 'coque', roupa: '#edd9b0', oculos: 1 },
      ['Joguei com seu avô, viu?', 'Capricha, meu bem.', 'Ê, mira torta a minha.']),
    p('kika', 'Kika', 1, { fundo: '#1f7a78', pele: '#6f452f', cabelo: '#20120f', corte: 'black', roupa: '#f0b22e', brinco: 1 },
      ['Vem que hoje eu tô afiada!', 'Quase!', 'Que bola bonita.']),
    p('valdemar', 'Seu Valdemar', 1, { fundo: '#6b7d4c', pele: '#d9a67e', cabelo: '#e9e6df', corte: 'boina', roupa: '#5a3626', bigode: 1 },
      ['Calma que o trem não atrasou.', 'Na minha época o pano era lento.', 'Bela tacada.']),
    p('lia', 'Professora Lia', 2, { fundo: '#e0b23a', pele: '#e3b391', cabelo: '#5a2a1c', corte: 'chanel', roupa: '#7d2433', oculos: 1 },
      ['Ângulo de entrada, ângulo de saída.', 'Errei a conta.', 'Nota dez!']),
    p('rubao', 'Rubão', 2, { fundo: '#34546b', pele: '#b9825b', cabelo: '#17110f', corte: 'careca', roupa: '#c5392d', barba: 1 },
      ['Essa mesa me conhece.', 'O taco escorregou!', 'Respeito.']),
    p('neide', 'Neide Giz', 3, { fundo: '#8b3a62', pele: '#a06a46', cabelo: '#2a1512', corte: 'longo', roupa: '#1d4e58', brinco: 1 },
      ['Passa o giz, por favor.', 'Hum, deixei fácil.', 'Você treinou, hein?']),
    p('falcao', 'Dr. Falcão', 3, { fundo: '#b98a3c', pele: '#efc6a2', cabelo: '#3b3432', corte: 'chapeu', roupa: '#1c1a22', bigode: 1 },
      ['O silêncio também joga.', 'Um descuido raro.', 'Admirável.']),
    p('jurandir', 'Jurandir', 1, { fundo: '#2f8f83', pele: '#9a6240', cabelo: '#1c1412', corte: 'chapeu', chapeu: ['#b98d4a', '#dcb56c', '#1f5a52'], roupa: '#d9542b', barba: 1 },
      ['O rio traz, o rio leva.', 'Bateu na raiz.', 'Essa foi de pescador!'], 'no'),
    p('vesper', 'Vésper', 3, { fundo: '#2a2d5c', pele: '#7a5038', cabelo: '#dcd9ea', corte: 'chanel', roupa: '#c9a94f', oculos: 1, brinco: 1 },
      ['As estrelas já me contaram o placar.', 'Um cálculo em mil.', 'Isso não estava no mapa.'], 'eclipse'),
  ];
  CP.pessoa = (id) => CP.GENTE.find((q) => q.id === id) || CP.GENTE[0];
  CP.taco = (id) => CP.TACOS.find((q) => q.id === id) || CP.TACOS[0];

  CP.FRASES = ['Boa sorte!', 'Boa tacada!', 'Passou perto!', 'Que sorte, hein?', 'Obrigado!', 'Bom jogo!'];

  // Retrato em SVG montado a partir das características.
  CP.retrato = function (id) {
    const c = CP.pessoa(id).cara;
    const ch = c.chapeu || ['#2a2320', '#3a302b', '#b5352a'];
    const h = c.cabelo;
    const atras = {
      black: `<circle cx="50" cy="38" r="31" fill="${h}"/><circle cx="24" cy="48" r="11" fill="${h}"/><circle cx="76" cy="48" r="11" fill="${h}"/>`,
      longo: `<path d="M24 46C22 16 78 16 76 46C78 66 84 76 80 88H20C16 76 22 66 24 46Z" fill="${h}"/>`,
      chanel: `<path d="M25 46C22 15 78 15 75 46L77 68H23Z" fill="${h}"/>`,
      coque: `<circle cx="50" cy="13" r="11" fill="${h}"/><path d="M27 46C24 16 76 16 73 46V54H27Z" fill="${h}"/>`,
    }[c.corte] || '';
    const frente = {
      black: `<path d="M30 40C32 26 68 26 70 40C60 34 40 34 30 40Z" fill="${h}"/>`,
      longo: `<path d="M29 48C28 24 48 22 54 26C66 24 72 34 71 48C68 38 60 34 52 32C44 38 34 38 29 48Z" fill="${h}"/>`,
      chanel: `<path d="M28 46C28 22 72 22 72 46C70 40 68 38 66 38H34C31 38 30 42 28 46Z" fill="${h}"/>`,
      coque: `<path d="M28 44C30 22 70 22 72 44C64 34 56 30 50 30C44 30 36 34 28 44Z" fill="${h}"/>`,
      careca: `<path d="M38 28Q46 22 56 25" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>`,
      bone: `<path d="M27 38C27 16 73 16 73 38Z" fill="#b3261e"/><path d="M27 38H73L90 42Q70 46 50 41Q36 40 27 42Z" fill="#7d1814"/><circle cx="50" cy="20" r="3" fill="#f2d9a4"/>`,
      boina: `<path d="M22 36C18 18 60 10 78 24C86 32 76 38 70 38H28C25 38 23 38 22 36Z" fill="#4d4a3a"/><path d="M28 38Q50 32 71 38" stroke="#2c2a20" stroke-width="4" fill="none"/>`,
      chapeu: `<path d="M12 37Q50 27 88 37Q88 43 50 41Q12 43 12 37Z" fill="${ch[0]}"/><path d="M29 35C28 10 44 14 50 15C56 14 72 10 71 35Q50 30 29 35Z" fill="${ch[1]}"/><path d="M29 34Q50 28 71 34V29Q50 23 29 29Z" fill="${ch[2]}"/>`,
    }[c.corte] || '';
    const lados = /bone|boina|chapeu/.test(c.corte) ? `<path d="M29 38H34V52H30ZM71 38H66V52H70Z" fill="${h}"/>` : '';
    const barba = c.barba ? `<path d="M29 54C30 82 70 82 71 54C66 60 60 60 56 60H44C40 60 34 60 29 54Z" fill="${h}"/>` : '';
    const boca = `<path d="M42 66Q50 72 58 66" stroke="${c.barba ? '#e7b7a0' : '#5a1f1a'}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const bigode = c.bigode ? `<path d="M37 64C40 57 48 58 50 61C52 58 60 57 63 64C57 65 53 64 50 63C47 64 43 65 37 64Z" fill="${h}"/>` : '';
    const oculos = c.oculos ? `<g fill="#fff" fill-opacity=".25" stroke="#2a1a16" stroke-width="2.6"><circle cx="40" cy="49" r="8"/><circle cx="60" cy="49" r="8"/><path d="M48 49H52"/></g>` : '';
    const brinco = c.brinco ? `<circle cx="28" cy="62" r="4" fill="none" stroke="#f4c542" stroke-width="2.4"/><circle cx="72" cy="62" r="4" fill="none" stroke="#f4c542" stroke-width="2.4"/>` : '';
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${c.fundo}"/><path d="M0 100L100 20V100Z" fill="#000" fill-opacity=".12"/>${atras}<path d="M12 100C14 80 34 78 42 76H58C66 78 86 80 88 100Z" fill="${c.roupa}"/><path d="M42 66H58V78Q50 86 42 78Z" fill="${c.pele}"/><path d="M42 72Q50 80 58 72V78Q50 86 42 78Z" fill="#000" fill-opacity=".18"/><ellipse cx="29" cy="52" rx="4" ry="6" fill="${c.pele}"/><ellipse cx="71" cy="52" rx="4" ry="6" fill="${c.pele}"/><path d="M29 46C29 24 71 24 71 46C71 66 62 77 50 77C38 77 29 66 29 46Z" fill="${c.pele}"/><path d="M60 27C68 32 71 40 71 48C71 66 62 77 50 77C64 70 66 48 60 27Z" fill="#000" fill-opacity=".1"/>${barba}${lados}${frente}<circle cx="40" cy="50" r="2.9" fill="#1c1210"/><circle cx="60" cy="50" r="2.9" fill="#1c1210"/><path d="M35 43Q40 40 45 43M55 43Q60 40 65 43" stroke="${c.corte === 'coque' ? '#8f867c' : h}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M50 51L47.5 58H52" stroke="#000" stroke-opacity=".3" stroke-width="2" fill="none" stroke-linecap="round"/>${boca}${bigode}${oculos}${brinco}</svg>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
