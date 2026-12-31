// Dados do jogo: armas, raridades, skins, personagens, dificuldades e qualidade gráfica.
export const TEAM = { blue: { name: 'Azul', col: '#2f8bff', dark: '#1a4fae' }, red: { name: 'Vermelha', col: '#ff4646', dark: '#a81f35' } };
export const MATCH = { time: 480, goal: 50, respawn: 3, shield: 2, size: 5, assist: 10 };
export const REWARD = { win: 150, lose: 60, draw: 100, kill: 5, assist: 2, mvp: 50, xpKill: 40, xpAssist: 15, xpWin: 300, xpLose: 120, xpHead: 10 };

// Distâncias em metros, tempos em segundos, ângulos em radianos.
export const WEAPONS = {
  pop: { id: 'pop', name: 'POP-47', kind: 'Rifle automático', slot: 0, dmg: 24, mag: 30, rpm: 600, auto: true, pellets: 1, reload: 2.2, spread: 0.02, ads: 0.004, move: 0.018, bloom: 0.0035, kick: 1, rise: 0.0105, side: 0.0055, zoom: 1.35, adsT: 0.2, near: 32, far: 75, minK: 0.6, speed: 1, shell: '#ffcf3a' },
  bubble: { id: 'bubble', name: 'BUBBLE SMG', kind: 'Submetralhadora', slot: 0, dmg: 16, mag: 35, rpm: 850, auto: true, pellets: 1, reload: 1.9, spread: 0.027, ads: 0.009, move: 0.012, bloom: 0.0026, kick: 0.62, rise: 0.0068, side: 0.006, zoom: 1.22, adsT: 0.15, near: 20, far: 48, minK: 0.5, speed: 1.06, shell: '#ff8ad0' },
  boom: { id: 'boom', name: 'BOOMSTICK', kind: 'Escopeta', slot: 0, dmg: 12, mag: 6, rpm: 74, auto: false, pellets: 8, reload: 0.52, perShell: true, spread: 0.058, ads: 0.042, move: 0.008, bloom: 0.0, kick: 2.5, rise: 0.042, side: 0.012, zoom: 1.15, adsT: 0.2, near: 9, far: 26, minK: 0.25, speed: 0.98, shell: '#ff4a3d' },
  zoom: { id: 'zoom', name: 'ZOOM-X', kind: 'Rifle de precisão', slot: 0, dmg: 85, mag: 5, rpm: 46, auto: false, pellets: 1, reload: 2.8, spread: 0.055, ads: 0.0006, move: 0.03, bloom: 0, kick: 2.9, rise: 0.05, side: 0.01, zoom: 4.2, adsT: 0.28, scope: true, near: 200, far: 220, minK: 1, speed: 0.93, shell: '#ffd98a' },
  cherry: { id: 'cherry', name: 'CHERRY-9', kind: 'Pistola', slot: 1, dmg: 28, mag: 12, rpm: 330, auto: false, pellets: 1, reload: 1.5, spread: 0.015, ads: 0.005, move: 0.012, bloom: 0.007, kick: 1.15, rise: 0.016, side: 0.006, zoom: 1.2, adsT: 0.13, near: 22, far: 50, minK: 0.55, speed: 1.08, shell: '#ffcf3a' },
};
export const PRIMARY = ['pop', 'bubble', 'boom', 'zoom'];
export const ALLW = ['pop', 'bubble', 'boom', 'zoom', 'cherry'];
export const HEADSHOT = 1.5;

export const RAR = {
  common: { n: 'Comum', price: 100, col: '#dfe6f2', dk: '#8f9ab3', i: 0 },
  uncommon: { n: 'Incomum', price: 250, col: '#4fdc6b', dk: '#1f8f45', i: 1 },
  rare: { n: 'Rara', price: 500, col: '#3fa3ff', dk: '#1b57c4', i: 2 },
  epic: { n: 'Épica', price: 1000, col: '#b45cff', dk: '#6a21c9', i: 3 },
  legendary: { n: 'Lendária', price: 2500, col: '#ffc629', dk: '#d97a00', i: 4 },
};
const S = (id, w, name, r, desc, o = {}) => ({ id, w, name, r, desc, price: RAR[r].price, ...o });
export const SKINS = [
  S('areia', 'pop', 'Areia Urbana', 'common', 'Bege de deserto com estrelas e faixas pretas.'),
  S('melancia', 'pop', 'Melancia', 'uncommon', 'Casca listrada, polpa vermelha e sementes.'),
  S('tubarao', 'pop', 'Tubarão Bravo', 'rare', 'Boca enorme, dentes afiados e ondas ilustradas.'),
  S('grafite', 'pop', 'Grafite Rebelde', 'epic', 'Tinta escorrendo, caveiras e adesivos de rua.', { fx: 6 }),
  S('dragao', 'pop', 'Dragão Solar', 'legendary', 'Dragão dourado com fogo vivo ao redor da arma.', { fx: 1, kill: 'dragon' }),
  S('chiclete', 'bubble', 'Chiclete', 'common', 'Rosa chiclete com bolhas e docinhos.'),
  S('abelhinha', 'bubble', 'Abelhinha', 'uncommon', 'Listras, favos de mel e abelhas trabalhadoras.'),
  S('floresta', 'bubble', 'Floresta Maluca', 'rare', 'Folhas, cipós e bichos escondidos na mata.'),
  S('arcade', 'bubble', 'Arcade 1988', 'epic', 'Pixel art, fliperama e detalhes em neon.', { fx: 6 }),
  S('galaxia', 'bubble', 'Galáxia Viva', 'legendary', 'Nebulosas em movimento e um buraco negro.', { fx: 2, kill: 'galaxy' }),
  S('madeira', 'boom', 'Madeira Divertida', 'common', 'Madeira pintada com adesivos engraçados.'),
  S('pizza', 'boom', 'Pizza Explosiva', 'uncommon', 'Queijo derretido, pepperoni e borda crocante.'),
  S('dino', 'boom', 'Dinossauro', 'rare', 'Escamas, garras e uma cabeça de tiranossauro.'),
  S('kraken', 'boom', 'Kraken', 'epic', 'Tentáculos roxos, espuma e olhos misteriosos.', { fx: 6 }),
  S('vulcao', 'boom', 'Vulcão Furioso', 'legendary', 'Rocha rachada com lava correndo por dentro.', { fx: 3, kill: 'lava' }),
  S('ceu', 'zoom', 'Céu Azul', 'common', 'Nuvens brancas e pássaros num dia perfeito.'),
  S('safari', 'zoom', 'Safari', 'uncommon', 'Estampas de bichos, pegadas e savana.'),
  S('tempestade', 'zoom', 'Tempestade', 'rare', 'Nuvens escuras, raios amarelos e chuva.'),
  S('samurai', 'zoom', 'Samurai Neon', 'epic', 'Máscara de guerra, cerejeiras e linhas neon.', { fx: 6 }),
  S('gelo', 'zoom', 'Rei do Gelo', 'legendary', 'Cristais 3D, vapor gelado e brilhos.', { fx: 4, kill: 'ice' }),
  S('cerejinha', 'cherry', 'Cerejinha', 'common', 'Cerejas desenhadas em vermelho brilhante.'),
  S('patinho', 'cherry', 'Patinho', 'uncommon', 'Patinhos de borracha e bolhas de sabão.'),
  S('monstro', 'cherry', 'Monstro Tóxico', 'rare', 'Lodo verde, olhos e símbolos de perigo.'),
  S('fantasma', 'cherry', 'Fantasma', 'epic', 'Fantasminhas translúcidos e fumaça azul.', { fx: 7 }),
  S('imperador', 'cherry', 'Imperador Dourado', 'legendary', 'Ouro, joias vermelhas e uma coroa de verdade.', { fx: 5, kill: 'gold' }),
];
export const SKIN = Object.fromEntries(SKINS.map((s) => [s.id, s]));

export const CHARS = {
  max: { name: 'MAX', col: '#ffc414', col2: '#2f7dff', title: 'O aventureiro elétrico', bio: 'Acorda às cinco para treinar e chega atrasado mesmo assim. Transforma qualquer coisa em competição, inclusive escovar os dentes.', trait: 'Energético e competitivo', win: 'É disso que eu tô falando!' },
  luna: { name: 'LUNA', col: '#ff6cb8', col2: '#8b46ff', title: 'A batida perfeita', bio: 'Joga no ritmo da música que só ela escuta. Se você errou o tiro, ela já fez a rima.', trait: 'Divertida e provocadora', win: 'Aumenta o som que eu ganhei!' },
  brutus: { name: 'BRUTUS', col: '#6d9a34', col2: '#ff3b3b', title: 'O bigode de aço', bio: 'Levanta caminhões e tropeça em cadarços. O bigode tem plano de saúde próprio.', trait: 'Atrapalhado e confiante', win: 'O bigode nunca perde!' },
  bolt: { name: 'BOLT', col: '#ffcf1f', col2: '#5cf2ff', title: 'O robô curioso', bio: 'Foi montado para fazer torradas. Ainda faz, mas agora com pontaria. Tem 4.082 perguntas sobre pombos.', trait: 'Curioso e engraçado', win: 'Vitória registrada. Bip bop!' },
  ziggy: { name: 'ZIGGY', col: '#15bfae', col2: '#ff3d3d', title: 'O guaxinim das sombras', bio: 'Ninguém sabe o que há na mochila. Nem ele. Se sumiu, foi ele; se apareceu, também.', trait: 'Travesso e imprevisível', win: 'Nem viram de onde veio, hehe!' },
};
export const CHAR_IDS = Object.keys(CHARS);
export const BOT_NAMES = ['Pipoca', 'Tapioca', 'Zé Pimenta', 'Biscoito', 'Paçoca', 'Farofa', 'Coxinha', 'Jujuba', 'Pão de Queijo', 'Brigadeiro', 'Mandioca', 'Quindim', 'Pamonha', 'Rapadura', 'Açaí', 'Caramelo', 'Cocada', 'Bolota', 'Trovão', 'Faísca', 'Tampinha', 'Chinelo', 'Capivara', 'Tucano'];

// react: reação (s) · err: erro angular · track: velocidade da mira · fov: meio campo de visão
export const DIFF = {
  easy: { n: 'Fácil', react: [0.55, 1.0], err: 0.085, track: 4.2, fov: 0.95, burst: [2, 5], pause: [0.45, 0.95], head: 0.04, strafe: 0.35, hear: 26, dmg: 0.7, cover: 0.45 },
  normal: { n: 'Normal', react: [0.3, 0.6], err: 0.05, track: 6.5, fov: 1.08, burst: [3, 8], pause: [0.25, 0.6], head: 0.12, strafe: 0.65, hear: 36, dmg: 0.9, cover: 0.7 },
  hard: { n: 'Difícil', react: [0.16, 0.34], err: 0.028, track: 10, fov: 1.2, burst: [5, 12], pause: [0.12, 0.34], head: 0.26, strafe: 0.9, hear: 48, dmg: 1, cover: 0.9 },
};

export const QUAL = {
  low: { n: 'BAIXO', pr: 1, shadow: 0, pat: 128, face: 128, wtex: 1024, btex: 256, post: false, plight: false, parts: 260, decals: 24, foliage: 0.45, lod: [6, 14, 40], dots: 0, aa: false, far: 260, outWorld: true, minScale: 0.6 },
  medium: { n: 'MÉDIO', pr: 1.35, shadow: 1024, pat: 256, face: 256, wtex: 1024, btex: 512, post: false, plight: true, parts: 480, decals: 48, foliage: 0.75, lod: [9, 22, 60], dots: 0, aa: true, far: 380, outWorld: true, minScale: 0.62, shadowEvery: 2 },
  high: { n: 'ALTO', pr: 1.75, shadow: 2048, pat: 256, face: 256, wtex: 2048, btex: 512, post: true, plight: true, parts: 800, decals: 72, foliage: 1, lod: [13, 30, 80], dots: 0.5, aa: true, far: 460, outWorld: true, minScale: 0.66 },
  ultra: { n: 'ULTRA', pr: 2, shadow: 4096, pat: 512, face: 512, wtex: 2048, btex: 1024, post: true, plight: true, parts: 1200, decals: 110, foliage: 1.35, lod: [20, 45, 120], dots: 0.6, aa: true, far: 520, outWorld: true, minScale: 0.75 },
};
export const levelXp = (l) => 400 + (l - 1) * 180;
