// Os habitats em que uma vida pode começar. Cada um reúne as águas do mapa que ficam nele; dentro do habitat escolhido, a água exata é sorteada.
import { TERRITORIOS } from '../fauna/navegacao.js';

const I = (n) => TERRITORIOS.findIndex((t) => t.nome === n);
/** `aguas`: onde nasce quem vive em terra ou na margem; `fundas`: onde cabe um peixe gigante; `cor`: marca no mapa */
export const HABITATS = [
  { id: 'Pantanal', em: 'no Pantanal', texto: 'Rios, lagoas e campos alagados', cor: '#8fbf6a', aguas: ['Poço da Ilha', 'Volta do Rio', 'Lagoa Grande', 'Lagoa dos Ipês', 'Remanso do Leste', 'Lagoa do Sul', 'Baía do Norte', 'Lagoa Escondida'], fundas: ['Poço da Ilha', 'Remanso do Leste', 'Lagoa do Sul'] },
  { id: 'Floresta Amazônica', em: 'na Amazônia', texto: 'Mata alta e água preta', cor: '#3f8f52', aguas: ['Lago das Vitórias', 'Lago do Igapó', 'Lago do Boto', 'Rio Negro'], fundas: ['Lago das Vitórias', 'Encontro das Águas', 'Lago do Igapó'] },
  { id: 'Cerrado', em: 'no Cerrado', texto: 'Chapadas, veredas e terra vermelha', cor: '#d08a45', aguas: ['Vereda dos Buritis', 'Rio Vermelho', 'Vereda do Tamanduá', 'Vereda Comprida', 'Lagoa do Poente'] },
  { id: 'Savana', em: 'na Savana', texto: 'Capim dourado, acácias e baobás', cor: '#e2b84e', aguas: ['Poço dos Leões', 'Lagoa das Acácias', 'Bebedouro do Baobá', 'Poça das Gazelas'] },
  { id: 'Caatinga', em: 'na Caatinga', texto: 'Chão seco, lajedos e açudes', cor: '#d9b48a', aguas: ['Açude do Sertão', 'Açude Velho', 'Poço da Pedra', 'Tanque do Lajedo'] },
  { id: 'Manguezal', em: 'no Manguezal', texto: 'Canais de maré e raízes na lama', cor: '#7f9a78', aguas: ['Boca do Estuário', 'Baía dos Mangues', 'Canal do Caranguejo'] },
  { id: 'Litoral', em: 'no Litoral', texto: 'Dunas, coqueiros e mar aberto', cor: '#7fd3dd', aguas: ['Lagoa das Dunas', 'Lagoa Azul', 'Recife dos Corais'], fundas: ['Recife dos Corais', 'Fossa do Amarelo'] },
  { id: 'Serra das Araucárias', em: 'na Serra', texto: 'Montanhas, pinhais e lagoas frias', cor: '#9fb8d8', aguas: ['Lago do Pinhão', 'Lagoa da Geada', 'Olho-d’Água'] },
  { id: 'Terras de Gargantula', em: 'em Gargantula', texto: 'Cinza, rocha negra e a Lagoa Fervente', cor: '#ff7a3c', aguas: ['Lagoa Fervente'], perigo: 'O Orodormeu mora aqui' },
  { id: 'Mar profundo', em: 'no Mar profundo', texto: 'Paredões e escuridão, a mais de 1.000 m', cor: '#4a78d0', aguas: [], fundas: ['Abismo do Amarelo'] },
].map((h) => ({ ...h, aguas: h.aguas.map(I), fundas: (h.fundas ?? []).map(I) }));

/** habitat de origem de quem tem um só */
export const ORIGEM = { onca: 'Floresta Amazônica', leao: 'Savana', parda: 'Cerrado', lobo: 'Serra das Araucárias', orodormeu: 'Terras de Gargantula', tubarao: 'Mar profundo', dangion: 'Litoral' };
export const habitatDe = (i) => HABITATS.find((h) => h.aguas.includes(i) || h.fundas.includes(i)) ?? HABITATS[0];
export const habitat = (id) => HABITATS.find((h) => h.id === id) ?? null;
/** habitats abertos para uma classe de animal: 'croc', 'onca' (felinos e lobo) ou 'peixe' */
export const habitatsDe = (classe) => HABITATS.filter((h) => (classe === 'peixe' ? h.fundas : h.aguas).length);
/** centro do habitat, para o marcador do mapa */
export function centroDe(h, classe) { const L = classe === 'peixe' ? h.fundas : h.aguas, n = L.length; return L.reduce((s, i) => ({ x: s.x + TERRITORIOS[i].x / n, z: s.z + TERRITORIOS[i].z / n }), { x: 0, z: 0 }); }
/** sorteia uma água do habitat, de preferência diferente da última */
export function aguaDe(h, classe, menos = -1) { const L = classe === 'peixe' ? h.fundas : h.aguas, O = L.length > 1 ? L.filter((i) => i !== menos) : L; return O[Math.floor(Math.random() * O.length)]; }
