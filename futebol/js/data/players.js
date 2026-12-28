// Geração procedural de jogadores: nomes, atributos, idade, valor e aparência.
import { clamp } from '../util.js';

const FIRST = `Lucas Gabriel Matheus Pedro João Rafael Gustavo Felipe Bruno Thiago Caio Vinícius Leandro Diego Rodrigo André Wesley Everton Marcos Igor Danilo Renan Yuri Murilo Otávio Henrique Samuel Davi Luan Kauã Breno Jonas Alan Wallace Anderson Fabrício Douglas Wellington Ramon Cauã Vitor Arthur Bernardo Heitor Nathan Tales Emerson Júlio Cristian Adriano Denílson Edson Ícaro Luiz Maicon Nicolas Patrick Ruan Saulo Tiago Ubiratan Valdir Wagner Zeca Allan Bento Ciro Dudu Elias Flávio Geovane Hugo Ian Jefferson Kelvin`.split(' ');
const LAST = `Silva Santos Oliveira Souza Pereira Costa Rodrigues Almeida Nascimento Lima Araújo Fernandes Carvalho Gomes Martins Rocha Ribeiro Alves Monteiro Mendes Barros Freitas Barbosa Pinto Moura Cavalcanti Dias Castro Campos Cardoso Teixeira Nogueira Moreira Correia Farias Peixoto Batista Macedo Rezende Tavares Bezerra Sales Queiroz Siqueira Amaral Brandão Fontes Guedes Lacerda Matos Neves Paiva Prado Ramos Sampaio Toledo Vargas Xavier Assis Borges Coelho Dantas Esteves Furtado Galvão`.split(' ');
const NICK = `Juninho Paulinho Marquinhos Tatu Índio Pipoca Biro Tinga Magrão Foguinho Ferrugem Ceará Baiano Mineiro Paraíba Pernambuco Tuta Careca Dedé Zinho Tito Nenê Chico Beto Cacá Dinho Fubá Gaúcho Jajá Kiko Leleco Mirandinha Naldo Pituca Quininho Robinho Sabiá Tuca Vavá Xande`.split(' ');
const FOREIGN = [
  ['ARG', `Facundo Nicolás Matías Ezequiel Lautaro Agustín Gonzalo Franco`, `Benítez Aguirre Cabrera Ferreyra Godoy Ledesma Quiroga Sosa`],
  ['URU', `Rodrigo Maximiliano Sebastián Federico Gastón Nahuel`, `Pereyra Olivera Silveira Techera Viña Acosta`],
  ['COL', `Juan Andrés Camilo Yerson Jhon Santiago`, `Mosquera Hinestroza Cuesta Palacios Ríos Valencia`],
  ['PAR', `Óscar Derlis Blas Ángel Richard`, `Ortiz Villalba Balbuena Ayala Samudio`],
  ['EQU', `Byron Enner Jordy Moisés Pervis`, `Caicedo Quiñónez Arboleda Mina Preciado`],
  ['CHI', `Benjamín Claudio Iván Marcelo Esteban`, `Aránguiz Pulgar Fuentes Sepúlveda Tapia`],
].map(([n, f, l]) => [n, f.split(' '), l.split(' ')]);

export const POS = ['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];
export const POS_NAME = {
  GOL: 'Goleiro', ZAG: 'Zagueiro', LD: 'Lateral-direito', LE: 'Lateral-esquerdo', VOL: 'Volante',
  MC: 'Meia central', MEI: 'Meia-atacante', PD: 'Ponta-direita', PE: 'Ponta-esquerda', ATA: 'Atacante',
};
export const ATTR = ['pac', 'sho', 'pas', 'dri', 'def', 'phy', 'hea', 'sta', 'gk'];
export const ATTR_NAME = {
  pac: 'Ritmo', sho: 'Finalização', pas: 'Passe', dri: 'Drible', def: 'Defesa',
  phy: 'Físico', hea: 'Cabeceio', sta: 'Fôlego', gk: 'Goleiro',
};

// Perfil de cada posição em relação ao nível geral do jogador.
const PROFILE = {
  GOL: { pac: -22, sho: -45, pas: -14, dri: -34, def: -30, phy: 0, hea: -30, sta: -12, gk: 2 },
  ZAG: { pac: -8, sho: -30, pas: -10, dri: -16, def: 5, phy: 7, hea: 6, sta: -2, gk: -60 },
  LD: { pac: 6, sho: -20, pas: -1, dri: 0, def: 0, phy: -3, hea: -10, sta: 7, gk: -60 },
  LE: { pac: 6, sho: -20, pas: -1, dri: 0, def: 0, phy: -3, hea: -10, sta: 7, gk: -60 },
  VOL: { pac: -4, sho: -14, pas: 2, dri: -4, def: 4, phy: 5, hea: -2, sta: 6, gk: -60 },
  MC: { pac: -1, sho: -6, pas: 5, dri: 2, def: -5, phy: -1, hea: -8, sta: 6, gk: -60 },
  MEI: { pac: 1, sho: 0, pas: 5, dri: 6, def: -24, phy: -8, hea: -14, sta: 0, gk: -60 },
  PD: { pac: 8, sho: -1, pas: 0, dri: 6, def: -24, phy: -9, hea: -16, sta: 2, gk: -60 },
  PE: { pac: 8, sho: -1, pas: 0, dri: 6, def: -24, phy: -9, hea: -16, sta: 2, gk: -60 },
  ATA: { pac: 3, sho: 6, pas: -8, dri: 1, def: -34, phy: 3, hea: 3, sta: -2, gk: -60 },
};

const WEIGHT = {
  GOL: { gk: 9, phy: 0.6, pas: 0.4 },
  ZAG: { def: 5, phy: 2.2, hea: 1.6, pac: 1.2, pas: 0.8 },
  LD: { def: 2.6, pac: 2.4, pas: 1.8, dri: 1.4, sta: 1.8, phy: 0.8 },
  LE: { def: 2.6, pac: 2.4, pas: 1.8, dri: 1.4, sta: 1.8, phy: 0.8 },
  VOL: { def: 3.2, pas: 2.4, phy: 1.8, sta: 1.8, dri: 0.8 },
  MC: { pas: 3.6, dri: 1.8, sta: 1.8, def: 1.4, sho: 1, phy: 0.6 },
  MEI: { pas: 3, dri: 3, sho: 2, pac: 1.4, sta: 0.6 },
  PD: { pac: 3, dri: 3, pas: 1.6, sho: 2, sta: 0.6 },
  PE: { pac: 3, dri: 3, pas: 1.6, sho: 2, sta: 0.6 },
  ATA: { sho: 4.4, pac: 1.8, dri: 1.4, hea: 1.4, phy: 1.4 },
};

// Quanto um jogador rende fora da posição de origem (0..1).
const SIM = {
  ZAG: { VOL: 0.9, LD: 0.86, LE: 0.86 },
  LD: { LE: 0.92, PD: 0.9, ZAG: 0.88, VOL: 0.86, PE: 0.85 },
  LE: { LD: 0.92, PE: 0.9, ZAG: 0.88, VOL: 0.86, PD: 0.85 },
  VOL: { MC: 0.96, ZAG: 0.92, LD: 0.86, LE: 0.86, MEI: 0.88 },
  MC: { VOL: 0.95, MEI: 0.96, PD: 0.87, PE: 0.87 },
  MEI: { MC: 0.94, PD: 0.95, PE: 0.95, ATA: 0.92 },
  PD: { PE: 0.97, MEI: 0.93, ATA: 0.92, LD: 0.86 },
  PE: { PD: 0.97, MEI: 0.93, ATA: 0.92, LE: 0.86 },
  ATA: { PD: 0.92, PE: 0.92, MEI: 0.9 },
};
export const fitFor = (from, to) => (from === to ? 1 : from === 'GOL' || to === 'GOL' ? 0.3 : (SIM[from] && SIM[from][to]) || 0.8);

export function overall(p, pos = p.pos) {
  const w = WEIGHT[pos];
  let s = 0;
  let t = 0;
  for (const k in w) {
    s += p.a[k] * w[k];
    t += w[k];
  }
  // A média ponderada fica um pouco acima do nível-base do perfil; compensa.
  return Math.round(s / t);
}

export const effOverall = (p, pos) => Math.round(overall(p) * fitFor(p.pos, pos));

export function valueOf(p) {
  const o = p.ovr;
  let v = 24000 * Math.pow(1.19, o - 45);
  const age = p.age;
  const ageK = age <= 21 ? 1.35 : age <= 25 ? 1.25 : age <= 28 ? 1.05 : age <= 30 ? 0.75 : age <= 32 ? 0.45 : age <= 34 ? 0.24 : 0.1;
  v *= ageK * (1 + Math.max(0, p.pot - o) * 0.05);
  if (p.pos === 'GOL') v *= 0.7;
  if (p.pos === 'ATA' || p.pos === 'MEI' || p.pos === 'PE' || p.pos === 'PD') v *= 1.12;
  return Math.round(v / 10000) * 10000;
}
export const wageOf = (p) => Math.round((900 * Math.pow(1.135, p.ovr - 45)) / 100) * 100; // por semana

const SKINS = [0, 1, 2, 3, 4, 5]; // do mais claro ao mais escuro
let nextId = 1;
export const setNextId = (n) => (nextId = Math.max(nextId, n));
export const getNextId = () => nextId;

export function makeName(rng, usedNames) {
  for (let tries = 0; tries < 30; tries++) {
    let nat = 'BRA';
    let n;
    const r = rng.next();
    if (r < 0.13) {
      const f = rng.pick(FOREIGN);
      nat = f[0];
      n = `${rng.pick(f[1])} ${rng.pick(f[2])}`;
    } else if (r < 0.27) n = rng.pick(NICK);
    else if (r < 0.4) n = `${rng.pick(NICK)} ${rng.pick(LAST)}`;
    else n = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
    if (usedNames && usedNames.has(n)) continue;
    if (usedNames) usedNames.add(n);
    return [n, nat];
  }
  return [`${rng.pick(FIRST)} ${rng.pick(LAST)}`, 'BRA'];
}

export function makePlayer(rng, pos, level, opts = {}) {
  const [name, nat] = makeName(rng, opts.used);
  const age = opts.age || clamp(Math.round(rng.gauss(25.5, 4.3)), 17, 37);
  const prof = PROFILE[pos];
  const a = {};
  // Jovens ainda não atingiram o nível; veteranos perdem ritmo e fôlego.
  const young = age < 22 ? (22 - age) * 1.7 : 0;
  const base = level - young + rng.gauss(0, 2.4);
  for (const k of ATTR) {
    let v = base + prof[k] + rng.gauss(0, 4.2);
    if (age > 30 && (k === 'pac' || k === 'sta')) v -= (age - 30) * 1.9;
    if (age > 30 && (k === 'pas' || k === 'def')) v += (age - 30) * 0.5;
    a[k] = Math.round(clamp(v, 8, 97));
  }
  const p = {
    id: nextId++, n: name, nat, pos, age, a,
    foot: rng.chance(pos === 'LE' || pos === 'PE' ? 0.72 : 0.2) ? 'E' : 'D',
    h: Math.round(clamp(rng.gauss(pos === 'GOL' || pos === 'ZAG' ? 187 : pos === 'ATA' ? 182 : 177, 5), 164, 201)),
    skin: rng.pick(SKINS), hair: rng.int(0, 6), hc: rng.weighted([0, 1, 2, 3, 4], [6, 4, 1.4, 0.7, 0.4]), beard: rng.chance(0.4) ? rng.int(1, 3) : 0,
    num: 0, fit: 100, mor: 70, form: 6.5, inj: 0, sus: 0, yel: 0,
    st: { j: 0, g: 0, a: 0, ca: 0, cv: 0, r: 0 },
    ctr: rng.int(1, 4),
  };
  p.ovr = overall(p);
  const room = age < 29 ? Math.max(0, rng.gauss((29 - age) * 1.15, 3)) : 0;
  p.pot = Math.round(clamp(p.ovr + room, p.ovr, 95));
  p.val = valueOf(p);
  p.wage = wageOf(p);
  return p;
}

const SQUAD_SHAPE = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'LD', 'LD', 'LE', 'LE', 'VOL', 'VOL', 'VOL', 'MC', 'MC', 'MC', 'MEI', 'MEI', 'PD', 'PD', 'PE', 'PE', 'ATA', 'ATA', 'ATA'];
const NUMS = {
  GOL: [1, 12, 22], ZAG: [3, 4, 13, 14, 33, 44], LD: [2, 23, 32], LE: [6, 16, 36], VOL: [5, 15, 25, 55],
  MC: [8, 18, 28, 88], MEI: [10, 20, 30], PD: [7, 17, 27, 77], PE: [11, 21, 31], ATA: [9, 19, 29, 99],
};

export function makeSquad(rng, club) {
  // Reputação 59..91 → nível médio 58..83.
  const level = 55 + (club.rep - 58) * 0.82;
  const seen = {};
  const used = new Set();
  const list = SQUAD_SHAPE.map((pos) => {
    seen[pos] = (seen[pos] || 0) + 1;
    const starter = seen[pos] <= (pos === 'ZAG' ? 2 : 1);
    return makePlayer(rng, pos, level + (starter ? 2.5 : -3.5), { used });
  });
  numberSquad(list);
  return list;
}

export function numberSquad(list) {
  const taken = new Set(list.filter((p) => p.num).map((p) => p.num));
  for (const p of [...list].sort((a, b) => b.ovr - a.ovr)) {
    if (p.num) continue;
    let n = NUMS[p.pos].find((k) => !taken.has(k));
    if (!n) for (n = 34; taken.has(n); n++);
    p.num = n;
    taken.add(n);
  }
}
