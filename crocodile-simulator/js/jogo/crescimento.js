// Crescimento em seis fases, igual para o jogador e para a fauna. Os pontos vêm da comida e, se o jogador quiser, também do tempo; eles
// definem fase, tamanho, vida e dano. O corpo cresce sem parar, sem saltos entre uma fase e outra.
import { clamp, lerp } from '../nucleo/util.js';
import { ALFA, DOMINANTE } from '../config.js';

export const FASES = [
  { id: 'filhote', nome: 'Filhote', porte: 0.24, infantil: 1.0, pts: 0, dica: 'Coma lambaris, sapos e caranguejos. Fuja de crocodilos grandes.' },
  { id: 'juvenil', nome: 'Juvenil', porte: 0.40, infantil: 0.62, pts: 40, dica: 'Já dá para caçar Kalawis. Os adultos ainda são perigosos.' },
  { id: 'jovem', nome: 'Jovem', porte: 0.58, infantil: 0.30, pts: 110, dica: 'Procure Mawsonias e carcaças. Alfas e dominantes já notam você.' },
  { id: 'subadulto', nome: 'Sub-adulto', porte: 0.78, infantil: 0.10, pts: 230, dica: 'Forte o bastante para disputar comida.' },
  { id: 'adulto', nome: 'Adulto', porte: 1.0, infantil: 0, pts: 420, dica: 'Ruja perto de crocodilos solitários da sua espécie para liderar um grupo.' },
  { id: 'dominante', nome: 'Dominante', porte: 1.0, infantil: 0, pts: 800, dica: 'Trinta centímetros maior e mais robusto. Seu rugido intimida o rio.' },
];
export const faseDe = (pts) => { let i = 0; while (i < 5 && pts >= FASES[i + 1].pts) i++; return i; };
/** progresso 0…1 dentro da fase atual */
export const progresso = (pts) => { const i = faseDe(pts); return i === 5 ? 1 : (pts - FASES[i].pts) / (FASES[i + 1].pts - FASES[i].pts); };
/** pontos por segundo de vida em cada fase, para quem escolhe crescer também com o tempo (≈ 4 dias de jogo até adulto) */
export const PTS_SEGUNDO = [0.105, 0.098, 0.090, 0.085, 0.060, 0];
/** peso aproximado em quilos */
export const pesoDe = (cfg, comp) => (cfg.kg ?? 5.6) * comp ** 3;
/** tamanho do corpo para uma quantidade de pontos: contínuo, do ovo ao adulto */
export function porteDe(cfg, pts, alfa = false) {
  const i = faseDe(pts), F = FASES[i]; if (i === 5) return { fase: 5, S: (cfg.comprimento + (cfg.domExtra ?? DOMINANTE.extra)) / cfg.comprimento, robusto: DOMINANTE.robusto, infantil: 0 };
  const p = progresso(pts), G = FASES[i + 1]; return { fase: i, S: i === 4 ? (alfa ? (cfg.comprimento + (cfg.alfaExtra ?? ALFA.extra)) / cfg.comprimento : 1) : lerp(F.porte, G.porte, p), robusto: i === 4 ? 0.06 * p + (alfa ? ALFA.robusto : 0) : -0.05 * F.infantil, infantil: lerp(F.infantil, G.infantil, p) };
}
export const vidaDe = (cfg, S, dom) => Math.max(20, Math.round(cfg.vida * (S < 1 ? S ** 1.55 : S * S) * (dom ? DOMINANTE.vida : 1) / 2) * 2);
export const danoDe = (cfg, S, dom) => cfg.dano * (S < 1 ? S ** 1.15 : S) * (dom ? DOMINANTE.dano : 1);
/** quanto uma porção (kg aproximados) enche a barriga de um crocodilo de `comp` metros: 0…0,6 */
export const saciedade = (massa, comp) => clamp(massa / (0.62 * comp ** 1.85), 0.02, 0.6);
/** cabe inteiro na boca? */
export const cabe = (at, b) => b.tipo !== 'croc' && b.comprimento < at.comprimento * 0.205;
