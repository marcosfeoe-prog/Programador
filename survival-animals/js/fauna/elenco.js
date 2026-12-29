// Quem vive no mundo desta vida. Cada novo jogo recebe uma semente, e dela sai tudo: qual espécie domina cada água, o tamanho e a família de
// cada grupo, as alianças, os dominantes, onde ficam os bandos de leões, a alcateia, as onças e as pardas, por onde pastam as manadas,
// a caldeira do Orodormeu, a sequência do tempo e a praia onde você nasce. A mesma semente refaz o mesmo mundo quando a vida continua.
// Regras que não mudam: a água de casa não tem dono; leões só na Savana, lobos só na Serra; há sempre uma alcateia com mais de 20.
import { sorteador } from '../nucleo/util.js';
import { MODELOS } from '../config.js';
import { TERRITORIOS } from './navegacao.js';
import { sorteiaTitan } from './titan.js';

const I = (n) => TERRITORIOS.findIndex((t) => t.nome === n), N = (i) => TERRITORIOS[i].nome;
/** águas onde uma vida pode começar: praia, água funda por perto e nenhum mar bravo */
export const CASAS = ['Poço da Ilha', 'Volta do Rio', 'Lagoa Grande', 'Lagoa dos Ipês', 'Remanso do Leste', 'Vereda dos Buritis', 'Rio Vermelho', 'Lago das Vitórias', 'Açude do Sertão', 'Lagoa do Sul', 'Baía do Norte', 'Vereda do Tamanduá', 'Rio Negro', 'Açude Velho', 'Lago do Igapó', 'Lagoa das Dunas'].map(I);
const AMAZONIA = ['Lago do Boto', 'Lago do Igapó', 'Lago das Vitórias', 'Encontro das Águas', 'Rio Negro'], CERRADO = ['Vereda dos Buritis', 'Vereda Comprida', 'Vereda do Tamanduá', 'Lagoa do Poente', 'Rio Vermelho'], SECO = ['Açude Velho', 'Açude do Sertão', 'Poço da Pedra', 'Tanque do Lajedo'], SERRA = ['Lago do Pinhão', 'Lagoa da Geada', 'Olho-d’Água'], SAVANA = ['Poço dos Leões', 'Lagoa das Acácias', 'Bebedouro do Baobá', 'Poça das Gazelas'];
const ESPECIES = ['sentinel', 'alligator', 'asiatico', 'pampa', 'austriaco', 'rhino', 'hauro', 'caravela', 'mortheiro'], GRANDES = new Set(['hauro', 'mortheiro']);

export const novaSemente = () => (Math.floor(Math.random() * 0x7fffffff) ^ (Date.now() & 0xfffffff)) >>> 0 || 1;

/** semente cujo mundo não repete o anterior: outra água de nascimento, outra caldeira e outras terras dos bandos e alcateias */
export function sementeDiferente(ant, casa = null) {
  if (!ant) return novaSemente(); const igual = (M) => (casa === null && M.casa === ant.casa ? 3 : 0) + (M.titan.covil === ant.titan.covil ? 3 : 0) + ['onca', 'leao', 'parda', 'lobo'].filter((k) => M.berco[k] === ant.berco[k]).length; let s = 0, n = 99;
  for (let i = 0; i < 40 && n; i++) { const t = novaSemente() + i, k = igual(sorteiaMundo(t, casa)); if (k < n) { s = t; n = k; } } return s;
}
/** mundo de uma vida. `casa`: posição, em TERRITORIOS, da água onde o jogador nasce (0 mantém o Poço da Ilha) */
export function sorteiaMundo(semente, casa = null) {
  const r = sorteador((semente ^ 0x9e3779b9) >>> 0), um = (L) => L[Math.floor(r() * L.length)], entre = (a, b) => a + (b - a) * r(), mistura = (L) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [L[i], L[k]] = [L[k], L[i]]; } return L; }, sexo = () => (r() < 0.5 ? 'M' : 'F');
  casa ??= um(CASAS); const H = TERRITORIOS[casa], longe = (i, d) => Math.hypot(TERRITORIOS[i].x - H.x, TERRITORIOS[i].z - H.z) > d, cabe = (e, i) => !GRANDES.has(e) || TERRITORIOS[i].r >= 20;

  // ---------------------------------------------------------------- crocodilos: 16 grupos, 10 dominantes e os solitários
  const livres = mistura(TERRITORIOS.map((_, i) => i).filter((i) => i !== casa && !TERRITORIOS[i].mar && !TERRITORIOS[i].savana && i < 31)), pega = (e, d = 0) => { let k = livres.findIndex((i) => cabe(e, i) && longe(i, d)); if (k < 0) k = livres.findIndex((i) => cabe(e, i)); return k < 0 ? null : livres.splice(k, 1)[0]; };
  const extra = mistura(['sentinel', 'alligator', 'asiatico', 'pampa', 'austriaco', 'rhino', 'caravela', 'sentinel', 'alligator', 'asiatico', 'pampa', 'austriaco', 'rhino', 'caravela', 'hauro']).slice(0, 7), donos = mistura([...ESPECIES, ...extra]), croc = [], grupos = [];
  const familia = (nome, esp, t, n, agress, alianca) => { const f = [4, 4], resto = mistura([3, 2, 1, 0, 3, 2, 1, 0, 4]); if (r() < 0.35 && n > 3) f.push(4); while (f.length < n) f.push(resto.pop()); return f.sort((a, b) => b - a).map((fase, k) => ({ esp, t, grupo: nome, fase, alianca, sexo: k === 0 ? 'M' : k === 1 ? 'F' : sexo(), agress: Math.max(0.1, agress - 0.06 * k) })); };
  { let resta = 68 - 2 * donos.length; const n = donos.map(() => 2), max = (e) => Math.min(7, (MODELOS[e].grupoMax ?? 5) + (e === 'mortheiro' ? 0 : 1)); for (let g = 0; resta > 0 && g < 900; g++) { const k = Math.floor(r() * donos.length); if (n[k] < max(donos[k])) { n[k]++; resta--; } } let par = null; donos.forEach((e, k) => { const junto = par && !GRANDES.has(e) && par.esp !== e && r() < 0.8, t = junto ? par.t : pega(e, e === 'mortheiro' ? 130 : 0); const ali = junto ? par.alianca : `al${k}`, g = { nome: 'G' + k, esp: e, t: t ?? um(livres), alianca: ali }; par = !junto && !GRANDES.has(e) && grupos.filter((q) => q.dupla).length < 3 && r() < 0.28 ? g : null; if (junto) g.dupla = true; grupos.push(g); croc.push(...familia(g.nome, e, g.t, n[k], entre(0.42, 0.72), g.alianca)); }); }
  { const L = mistura([...ESPECIES.filter((e) => e !== 'mortheiro'), 'mortheiro', um(ESPECIES.slice(0, 5))]); for (const e of L) croc.push({ esp: e, t: pega(e, e === 'mortheiro' ? 130 : 55) ?? grupos[Math.floor(r() * grupos.length)].t, fase: 5, agress: entre(0.68, 0.86), sexo: r() < 0.7 ? 'M' : 'F' }); }
  const territorial = (esp, fase = r() < 0.75 ? 4 : 3) => ({ esp, fase, agress: entre(0.7, 0.88), jeito: 'territorial', sexo: sexo() }), calmo = (esp, fase = r() < 0.6 ? 4 : r() < 0.6 ? 3 : 2) => ({ esp, fase, agress: entre(0.1, 0.25), jeito: 'calmo', sexo: sexo() }), sorte = (n) => { let L = []; while (L.length < n) L = L.concat(mistura(ESPECIES)); return L.slice(0, n); };
  for (const e of sorte(7)) croc.push(territorial(e)); sorte(12).forEach((e, k) => { const c = calmo(k < 2 && GRANDES.has(e) ? 'sentinel' : e); if (k < 2) c.anel = k ? [30, 72] : [34, 78]; croc.push(c); });
  // só nas qualidades Média e Alta
  sorte(10).forEach((e, k) => croc.push(k === 4 ? territorial(e) : calmo(e))); { const e = mistura(ESPECIES.slice(0, 5)); croc.push(...familia('Q', e[0], livres[0] ?? grupos[0].t, 3, 0.45, 'q'), ...familia('W', e[1], livres[1] ?? grupos[1].t, 4, 0.5, 'w')); } sorte(5).forEach((e, k) => croc.push(k === 0 || k === 4 ? territorial(e) : calmo(e)));

  // ---------------------------------------------------------------- feras. `l` água mais próxima da morada, `r` raio, `f` fase, `b` bando; `par` e `mae` são posições na lista
  const cria = (L, mae, n, d) => { for (let i = 0; i < n; i++) L.push({ l: d.l, r: d.r, sexo: sexo(), f: r() < 0.65 ? 0 : 1, mae, ...(d.min && { min: d.min }) }); };
  /** bando ou alcateia: o casal à frente, adultos, jovens e filhotes com mãe */
  const bando = (L, b, l, n, raio, toca) => { const o = L.length; L.push({ l, r: raio, sexo: 'M', f: 5, b }, { l, r: raio, sexo: 'F', f: 4, b, par: o, toca: entre(0.2, 0.45) }); const cr = Math.min(Math.round(n * entre(0.12, 0.24)), 5), ad = n - 2 - cr; for (let i = 0; i < ad; i++) { const q = r(); L.push({ l, r: raio, sexo: toca && i % 3 ? 'F' : sexo(), f: i < ad * 0.45 ? 4 : q < 0.5 ? 3 : q < 0.85 ? 2 : 4, b }); } const maes = L.map((d, i) => i).filter((i) => i > o && L[i].b === b && L[i].sexo === 'F' && L[i].f === 4); for (let i = 0; i < cr; i++) L.push({ l, r: raio, sexo: sexo(), f: r() < 0.6 ? 0 : 1, mae: um(maes), b: r() < 0.35 ? b : undefined }); };
  const ate = (L, n) => { L.length = n; L.forEach((d) => { if (d.par >= n) delete d.par; if (d.mae >= n) delete d.mae; if (d.b === undefined) delete d.b; }); return L; };

  // onças-pintadas: o coração delas é um lago da Amazônia; um casal ronda a mata de casa
  const nucleo = um(AMAZONIA), onca = []; bando(onca, 'B', nucleo, 4 + Math.floor(r() * 2), 46); onca.push({ l: nucleo, r: 72, sexo: 'F', f: 4 }); cria(onca, onca.length - 1, 1 + Math.floor(r() * 2), { l: nucleo, r: 72 }); for (let i = 0; i < 2; i++) onca.push({ l: nucleo, r: 105, sexo: sexo(), f: 3 + Math.floor(r() * 2) });
  { const o = onca.length; onca.push({ l: H.nome, r: 100, min: 58, sexo: 'M', f: 4 }, { l: H.nome, r: 100, min: 58, sexo: 'F', f: 4, par: o }); } for (const l of mistura([...AMAZONIA, ...AMAZONIA]).slice(0, 5)) onca.push({ l, r: entre(60, 95), sexo: sexo(), f: r() < 0.7 ? 4 : 3 }); { const o = onca.length, l = um(SERRA); onca.push({ l, r: 60, sexo: 'M', f: 5, b: 'P' }, { l, r: 60, sexo: 'F', f: 4, b: 'P', par: o }); } while (onca.length < 28) onca.push({ l: um([...AMAZONIA, 'Baía do Norte', 'Lagoa dos Ipês', 'Boca do Estuário', 'Lagoa Grande', 'Lagoa do Sul', 'Açude Velho', 'Açude do Sertão', 'Canal do Caranguejo']), r: entre(65, 110), sexo: sexo(), f: r() < 0.65 ? 4 : r() < 0.6 ? 3 : 2 });
  // leões: de dois a quatro bandos espalhados pelas águas da Savana e alguns nômades
  const leao = [], sav = mistura(SAVANA), nb = 2 + Math.floor(r() * 3), nomades = 2 + Math.floor(r() * 3); { let t = 28 - nomades; for (let i = 0; i < nb; i++) { const f = nb - i, n = i === nb - 1 ? t : Math.max(4, Math.min(t - 4 * (f - 1), Math.round(t / f * entre(0.7, 1.45)))); bando(leao, 'L' + (i + 1), sav[i], n, 48, true); t -= n; } } while (leao.length < 28) leao.push({ l: um(sav), r: entre(60, 95), min: 40, sexo: r() < 0.7 ? 'M' : 'F', f: 2 + Math.floor(r() * 3) });
  // onças-pardas: solitárias; o Cerrado tem sempre a maior população
  const parda = []; for (let i = 0; parda.length < 26; i++) { const l = i < 7 || r() < 0.68 ? um(CERRADO) : um([...SECO, ...SERRA]), o = parda.length; parda.push({ l, r: entre(60, 110), sexo: sexo(), f: r() < 0.72 ? 4 : 2 + Math.floor(r() * 2) }); if (i % 4 === 1) { parda[o].sexo = 'F'; parda[o].f = 4; cria(parda, o, 1 + Math.floor(r() * 2), { l, r: 60 }); } else if (i % 4 === 2) { parda[o].f = 4; parda[o].sexo = 'M'; parda.push({ l, r: parda[o].r, sexo: 'F', f: 4, par: o }); } }
  // lobos: uma alcateia enorme, às vezes uma segunda, pequena, e os que saíram para procurar a própria turma
  const lobo = [], ser = mistura(SERRA), grande = 22 + Math.floor(r() * 3); bando(lobo, 'A1', ser[0], grande, 46); { let soltos = 0; for (const d of lobo) { if (d.b) continue; if (d.f === 0 && soltos < 2) { soltos++; continue; } /* só dois recém-nascidos ficam com a mãe, fora da alcateia */ d.b = 'A1'; if (d.f === 0) d.f = 1; } } if (r() < 0.45) bando(lobo, 'A2', ser[1], 5, 46); else { const o = lobo.length; lobo.push({ l: ser[1], r: 60, sexo: 'M', f: 4 }, { l: ser[1], r: 60, sexo: 'F', f: 4, par: o }); } while (lobo.length < 32) lobo.push({ l: um(ser), r: entre(75, 100), sexo: sexo(), f: 2 + Math.floor(r() * 3) });
  const listas = [['onca', ate(onca, 28)], ['leao', ate(leao, 28)], ['parda', ate(parda, 26)], ['lobo', ate(lobo, 32)]];
  /** todos os felinos e lobos em uma lista só; `k` é a posição dentro da espécie e `e` a espécie */
  const feras = listas.reduce((T, [e, L]) => { const o = T.length; return T.concat(L.map((d, k) => ({ ...d, e, k, ...(d.par !== undefined && { par: d.par + o }), ...(d.mae !== undefined && { mae: d.mae + o }) }))); }, []);
  return { semente, casa, croc, feras, titan: sorteiaTitan(r), berco: { onca: nucleo, leao: sav[Math.floor(r() * nb)], parda: um(CERRADO), lobo: ser[Math.floor(r() * 2)] }, manadas: { gazela: Math.floor(r() * 97), veado: Math.floor(r() * 97) }, clima: Math.floor(r() * 9999), nome: N(casa) };
}
