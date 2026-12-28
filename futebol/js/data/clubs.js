// Os 30 clubes do jogo. Todos são fictícios; as cidades e os climas são reais.
//
// kit: [cor principal, cor secundária, calção, meião, padrão, cor do número]
// Padrões: liso, listras, faixas, metade, diagonal, banda, mangas, ombros, xadrez.

export const CLUBS = [
  // ---------- Série A ----------
  { id: 'gua', name: 'Estrela Guanabara', abbr: 'EGB', city: 'Rio de Janeiro', uf: 'RJ', clima: 'litoral', alt: 5, rep: 90, div: 0,
    home: ['#0fa3a3', '#ffffff', '#ffffff', '#0fa3a3', 'faixas', '#ffffff'], away: ['#ffffff', '#0fa3a3', '#0fa3a3', '#ffffff', 'banda', '#0b5c5c'],
    stadium: 'Arena Baía', cap: 68000, mow: 0, crest: 1 },
  { id: 'met', name: 'Metrópole FC', abbr: 'MET', city: 'São Paulo', uf: 'SP', clima: 'sudeste', alt: 760, rep: 91, div: 0,
    home: ['#17181c', '#e8c04a', '#17181c', '#17181c', 'mangas', '#e8c04a'], away: ['#e8c04a', '#17181c', '#17181c', '#e8c04a', 'liso', '#17181c'],
    stadium: 'Estádio Metropolitano', cap: 64000, mow: 1, crest: 2 },
  { id: 'ban', name: 'Real Bandeirante', abbr: 'RBA', city: 'São Paulo', uf: 'SP', clima: 'sudeste', alt: 760, rep: 86, div: 0,
    home: ['#5b2a86', '#ffffff', '#ffffff', '#5b2a86', 'liso', '#ffffff'], away: ['#f3f0f7', '#5b2a86', '#5b2a86', '#f3f0f7', 'listras', '#5b2a86'],
    stadium: 'Parque dos Bandeiras', cap: 47000, mow: 2, crest: 3 },
  { id: 'ger', name: 'Imperial das Gerais', abbr: 'IMG', city: 'Belo Horizonte', uf: 'MG', clima: 'sudeste', alt: 850, rep: 87, div: 0,
    home: ['#1f4fc4', '#f2c230', '#ffffff', '#1f4fc4', 'ombros', '#ffffff'], away: ['#f2c230', '#1f4fc4', '#1f4fc4', '#f2c230', 'liso', '#1f4fc4'],
    stadium: 'Gigante da Serra', cap: 60000, mow: 0, crest: 4 },
  { id: 'pam', name: 'Pampa Atlético', abbr: 'PAM', city: 'Porto Alegre', uf: 'RS', clima: 'sul', alt: 10, rep: 85, div: 0,
    home: ['#c8202f', '#f7f3ea', '#f7f3ea', '#c8202f', 'banda', '#f7f3ea'], away: ['#f7f3ea', '#c8202f', '#c8202f', '#f7f3ea', 'liso', '#c8202f'],
    stadium: 'Estância do Guaíba', cap: 52000, mow: 1, crest: 5 },
  { id: 'rec', name: 'Recôncavo FC', abbr: 'REC', city: 'Salvador', uf: 'BA', clima: 'nordeste', alt: 8, rep: 82, div: 0,
    home: ['#f26a1b', '#14305e', '#14305e', '#f26a1b', 'faixas', '#ffffff'], away: ['#14305e', '#f26a1b', '#14305e', '#14305e', 'liso', '#f26a1b'],
    stadium: 'Arena do Dendê', cap: 49000, mow: 2, crest: 6 },
  { id: 'jan', name: 'Jangadeiros FC', abbr: 'JAN', city: 'Fortaleza', uf: 'CE', clima: 'nordeste', alt: 16, rep: 81, div: 0,
    home: ['#0b6e8f', '#ff7a66', '#0b6e8f', '#ffffff', 'diagonal', '#ffffff'], away: ['#ffffff', '#0b6e8f', '#ffffff', '#ff7a66', 'ombros', '#0b6e8f'],
    stadium: 'Estádio Praia do Futuro', cap: 55000, mow: 0, crest: 7 },
  { id: 'ara', name: 'Araucária EC', abbr: 'ARA', city: 'Curitiba', uf: 'PR', clima: 'sul', alt: 935, rep: 80, div: 0,
    home: ['#0d5a37', '#ffffff', '#0d5a37', '#ffffff', 'listras', '#ffffff'], away: ['#ffffff', '#0d5a37', '#ffffff', '#0d5a37', 'liso', '#0d5a37'],
    stadium: 'Pinheirão da Serra', cap: 42000, mow: 1, crest: 8 },
  { id: 'cap', name: 'Capibaribe SC', abbr: 'CAP', city: 'Recife', uf: 'PE', clima: 'nordeste', alt: 7, rep: 79, div: 0,
    home: ['#b3122b', '#ffd23e', '#ffd23e', '#b3122b', 'listras', '#ffffff'], away: ['#ffd23e', '#b3122b', '#b3122b', '#ffd23e', 'liso', '#b3122b'],
    stadium: 'Ilha das Pontes', cap: 40000, mow: 2, crest: 1 },
  { id: 'can', name: 'Candango FC', abbr: 'CDG', city: 'Brasília', uf: 'DF', clima: 'cerrado', alt: 1170, rep: 77, div: 0,
    home: ['#f5d327', '#0b7a3b', '#0b7a3b', '#f5d327', 'ombros', '#0b7a3b'], away: ['#0b7a3b', '#f5d327', '#ffffff', '#0b7a3b', 'liso', '#f5d327'],
    stadium: 'Arena do Eixo', cap: 66000, mow: 0, crest: 2 },

  // ---------- Série B ----------
  { id: 'por', name: 'Porto Dourado', abbr: 'PDO', city: 'Santos', uf: 'SP', clima: 'litoral', alt: 2, rep: 75, div: 1,
    home: ['#ffffff', '#c89b2b', '#ffffff', '#ffffff', 'banda', '#8a6612'], away: ['#8a6612', '#ffffff', '#8a6612', '#8a6612', 'liso', '#ffffff'],
    stadium: 'Cais do Porto', cap: 22000, mow: 1, crest: 3 },
  { id: 'enc', name: 'Encontro das Águas', abbr: 'EDA', city: 'Manaus', uf: 'AM', clima: 'amazonia', alt: 92, rep: 73, div: 1,
    home: ['#1c1a19', '#c79a5b', '#1c1a19', '#c79a5b', 'metade', '#ffffff'], away: ['#c79a5b', '#1c1a19', '#c79a5b', '#1c1a19', 'liso', '#1c1a19'],
    stadium: 'Arena Igarapé', cap: 41000, mow: 2, crest: 4 },
  { id: 'mar', name: 'Marajó AC', abbr: 'MAR', city: 'Belém', uf: 'PA', clima: 'amazonia', alt: 10, rep: 73, div: 1,
    home: ['#2aa7e0', '#103a72', '#103a72', '#2aa7e0', 'faixas', '#ffffff'], away: ['#ffffff', '#2aa7e0', '#ffffff', '#103a72', 'mangas', '#103a72'],
    stadium: 'Estádio do Círio', cap: 45000, mow: 0, crest: 5 },
  { id: 'cer', name: 'Cerrado Atlético', abbr: 'CER', city: 'Goiânia', uf: 'GO', clima: 'cerrado', alt: 750, rep: 74, div: 1,
    home: ['#d9541e', '#3a2418', '#3a2418', '#d9541e', 'diagonal', '#ffffff'], away: ['#f4e6cf', '#d9541e', '#f4e6cf', '#d9541e', 'liso', '#3a2418'],
    stadium: 'Arena dos Ipês', cap: 38000, mow: 1, crest: 6 },
  { id: 'pan', name: 'Pantanal EC', abbr: 'PAN', city: 'Cuiabá', uf: 'MT', clima: 'pantanal', alt: 165, rep: 70, div: 1,
    home: ['#3f7d20', '#f4d35e', '#3f7d20', '#f4d35e', 'faixas', '#ffffff'], away: ['#f4d35e', '#3f7d20', '#3f7d20', '#f4d35e', 'liso', '#3f7d20'],
    stadium: 'Arena Tuiuiú', cap: 42000, mow: 2, crest: 7 },
  { id: 'mag', name: 'Ilha da Magia', abbr: 'IDM', city: 'Florianópolis', uf: 'SC', clima: 'sul', alt: 3, rep: 71, div: 1,
    home: ['#e84a8a', '#1d2a5b', '#1d2a5b', '#e84a8a', 'mangas', '#ffffff'], away: ['#1d2a5b', '#e84a8a', '#1d2a5b', '#1d2a5b', 'banda', '#ffffff'],
    stadium: 'Ponte Velha', cap: 21000, mow: 0, crest: 8 },
  { id: 'vit', name: 'Penedo SC', abbr: 'PEN', city: 'Vitória', uf: 'ES', clima: 'litoral', alt: 12, rep: 69, div: 1,
    home: ['#8ecae6', '#e63972', '#ffffff', '#8ecae6', 'ombros', '#14213d'], away: ['#e63972', '#ffffff', '#e63972', '#e63972', 'liso', '#ffffff'],
    stadium: 'Convento da Pedra', cap: 19000, mow: 1, crest: 1 },
  { id: 'gau', name: 'Serra Gaúcha', abbr: 'SGA', city: 'Caxias do Sul', uf: 'RS', clima: 'serra', alt: 817, rep: 70, div: 1,
    home: ['#6d1530', '#d8d2c4', '#6d1530', '#d8d2c4', 'liso', '#ffffff'], away: ['#d8d2c4', '#6d1530', '#6d1530', '#d8d2c4', 'listras', '#6d1530'],
    stadium: 'Parque da Uva', cap: 23000, mow: 2, crest: 2 },
  { id: 'ita', name: 'Vale do Itajaí', abbr: 'VDI', city: 'Blumenau', uf: 'SC', clima: 'sul', alt: 21, rep: 68, div: 1,
    home: ['#ffffff', '#c4151c', '#17181c', '#c4151c', 'metade', '#17181c'], away: ['#17181c', '#c4151c', '#17181c', '#17181c', 'faixas', '#ffffff'],
    stadium: 'Estádio do Vale', cap: 18000, mow: 0, crest: 3 },
  { id: 'tro', name: 'Tropeiros FC', abbr: 'TRO', city: 'Sorocaba', uf: 'SP', clima: 'sudeste', alt: 600, rep: 67, div: 1,
    home: ['#7a4a22', '#f3e3c3', '#f3e3c3', '#7a4a22', 'xadrez', '#ffffff'], away: ['#f3e3c3', '#7a4a22', '#7a4a22', '#f3e3c3', 'liso', '#7a4a22'],
    stadium: 'Pouso dos Tropeiros', cap: 17000, mow: 1, crest: 4 },

  // ---------- Série C ----------
  { id: 'dun', name: 'Dunas FC', abbr: 'DUN', city: 'Natal', uf: 'RN', clima: 'nordeste', alt: 30, rep: 65, div: 2,
    home: ['#f0b429', '#1b6fa8', '#1b6fa8', '#f0b429', 'diagonal', '#1b3b5a'], away: ['#1b6fa8', '#f0b429', '#ffffff', '#1b6fa8', 'liso', '#ffffff'],
    stadium: 'Parque do Forte', cap: 31000, mow: 2, crest: 5 },
  { id: 'sol', name: 'Ponta do Sol', abbr: 'PDS', city: 'João Pessoa', uf: 'PB', clima: 'nordeste', alt: 37, rep: 62, div: 2,
    home: ['#ff5a36', '#ffd9a0', '#ff5a36', '#ff5a36', 'ombros', '#ffffff'], away: ['#ffd9a0', '#ff5a36', '#ffd9a0', '#ff5a36', 'liso', '#a32a10'],
    stadium: 'Farol do Cabo', cap: 14000, mow: 0, crest: 6 },
  { id: 'alt', name: 'Maré Alta', abbr: 'MAL', city: 'Maceió', uf: 'AL', clima: 'nordeste', alt: 7, rep: 64, div: 2,
    home: ['#16b5a4', '#0d2e4f', '#0d2e4f', '#16b5a4', 'listras', '#ffffff'], away: ['#ffffff', '#16b5a4', '#16b5a4', '#ffffff', 'banda', '#0d2e4f'],
    stadium: 'Estádio dos Corais', cap: 17000, mow: 1, crest: 7 },
  { id: 'caj', name: 'Cajueiro EC', abbr: 'CAJ', city: 'Aracaju', uf: 'SE', clima: 'nordeste', alt: 4, rep: 61, div: 2,
    home: ['#e2342b', '#4c9a2a', '#ffffff', '#4c9a2a', 'metade', '#ffffff'], away: ['#ffffff', '#4c9a2a', '#4c9a2a', '#ffffff', 'faixas', '#a01f18'],
    stadium: 'Parque dos Cajueiros', cap: 13000, mow: 2, crest: 8 },
  { id: 'cju', name: 'Cajuína FC', abbr: 'CJN', city: 'Teresina', uf: 'PI', clima: 'sertao', alt: 72, rep: 60, div: 2,
    home: ['#d98e04', '#5a1e0c', '#5a1e0c', '#d98e04', 'liso', '#5a1e0c'], away: ['#5a1e0c', '#d98e04', '#5a1e0c', '#5a1e0c', 'mangas', '#ffffff'],
    stadium: 'Arena Meio-Norte', cap: 16000, mow: 0, crest: 1 },
  { id: 'azu', name: 'Azulejos FC', abbr: 'AZU', city: 'São Luís', uf: 'MA', clima: 'amazonia', alt: 24, rep: 63, div: 2,
    home: ['#ffffff', '#1d4fa3', '#1d4fa3', '#ffffff', 'xadrez', '#0d2a5c'], away: ['#1d4fa3', '#ffffff', '#1d4fa3', '#1d4fa3', 'liso', '#ffffff'],
    stadium: 'Casarão', cap: 20000, mow: 1, crest: 2 },
  { id: 'tui', name: 'Tuiuiú FC', abbr: 'TUI', city: 'Campo Grande', uf: 'MS', clima: 'pantanal', alt: 592, rep: 62, div: 2,
    home: ['#f4f4f2', '#17181c', '#17181c', '#d3202a', 'ombros', '#d3202a'], away: ['#d3202a', '#17181c', '#17181c', '#d3202a', 'liso', '#ffffff'],
    stadium: 'Ninho do Tuiuiú', cap: 18000, mow: 2, crest: 3 },
  { id: 'joa', name: 'Altos de São Joaquim', abbr: 'ASJ', city: 'São Joaquim', uf: 'SC', clima: 'serra', alt: 1360, rep: 60, div: 2,
    home: ['#dbeef7', '#3b6fa0', '#3b6fa0', '#dbeef7', 'banda', '#1f3f5f'], away: ['#1f3f5f', '#dbeef7', '#1f3f5f', '#1f3f5f', 'liso', '#dbeef7'],
    stadium: 'Campo da Geada', cap: 9000, mow: 0, crest: 4 },
  { id: 'inc', name: 'Inconfidentes FC', abbr: 'INC', city: 'Ouro Preto', uf: 'MG', clima: 'serraminas', alt: 1179, rep: 63, div: 2,
    home: ['#ffffff', '#c4201f', '#ffffff', '#c4201f', 'diagonal', '#17181c'], away: ['#2f2a26', '#c4201f', '#2f2a26', '#2f2a26', 'liso', '#ffffff'],
    stadium: 'Ladeira do Ouro', cap: 11000, mow: 1, crest: 5 },
  { id: 'mad', name: 'Madeira-Mamoré', abbr: 'MMO', city: 'Porto Velho', uf: 'RO', clima: 'amazonia', alt: 83, rep: 59, div: 2,
    home: ['#4a5560', '#e0532f', '#4a5560', '#e0532f', 'listras', '#ffffff'], away: ['#e0532f', '#4a5560', '#4a5560', '#e0532f', 'liso', '#ffffff'],
    stadium: 'Estação Ferroviária', cap: 12000, mow: 2, crest: 6 },
];

export const DIVS = ['Série A', 'Série B', 'Série C'];

// Aplica as edições do usuário (nome, sigla, escudo, cores e estádio) sobre os
// valores originais, para que "restaurar" sempre funcione.
const EDIT = ['name', 'abbr', 'stadium', 'crest', 'home', 'away'];
const ORIG = CLUBS.map((c) => Object.fromEntries(EDIT.map((k) => [k, c[k]])));
export function applyClubEdits(edits) {
  CLUBS.forEach((c, i) => {
    const e = (edits && edits[c.id]) || {};
    for (const k of EDIT) {
      const v = e[k] || ORIG[i][k];
      c[k] = Array.isArray(v) ? v.slice() : v;
    }
  });
}

export const clubById = (id) => CLUBS.find((c) => c.id === id);

const lum = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function colorDist(a, b) {
  const [r1, g1, b1] = lum(a);
  const [r2, g2, b2] = lum(b);
  return Math.sqrt((r1 - r2) ** 2 * 0.9 + (g1 - g2) ** 2 * 1.4 + (b1 - b2) ** 2 * 0.7);
}

// Escolhe os uniformes: o visitante troca quando as cores se confundem.
export function pickKits(home, away) {
  const h = home.home;
  const avg = (k) => {
    const a = lum(k[0]);
    const b = lum(k[1]);
    const w = { listras: 0.5, faixas: 0.45, metade: 0.5, xadrez: 0.5 }[k[4]] || 0.15;
    return '#' + a.map((v, i) => Math.round(v * (1 - w) + b[i] * w).toString(16).padStart(2, '0')).join('');
  };
  const dHome = colorDist(avg(h), avg(away.home));
  const dAway = colorDist(avg(h), avg(away.away));
  return [h, dHome > 130 || dHome >= dAway ? away.home : away.away];
}
