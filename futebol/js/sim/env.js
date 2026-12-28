// Clima das cidades e o efeito físico de cada condição do tempo na partida.
import { clamp, lerp } from '../util.js';

export const WEATHER = {
  sol: { name: 'Céu limpo', icon: 'sol' },
  nublado: { name: 'Nublado', icon: 'nuvem' },
  garoa: { name: 'Garoa', icon: 'garoa' },
  chuva: { name: 'Chuva', icon: 'chuva' },
  tempestade: { name: 'Tempestade', icon: 'raio' },
  neblina: { name: 'Neblina', icon: 'neblina' },
  vento: { name: 'Vento forte', icon: 'vento' },
  calor: { name: 'Calor intenso', icon: 'calor' },
  neve: { name: 'Neve', icon: 'neve' },
};
export const WKEYS = Object.keys(WEATHER);

// Por clima: temperatura média (jan..dez) e pesos de cada condição em três
// épocas do ano — verão (dez–mar), meia-estação (abr, mai, out, nov), inverno.
const T = (s) => s.split(' ').map(Number);
export const CLIMA = {
  litoral: { t: T('28 28 27 25 23 22 21 22 22 24 25 27'), v: { sol: 4, nublado: 2, chuva: 3, tempestade: 1.6, calor: 2, garoa: 1 }, m: { sol: 5, nublado: 3, chuva: 2, garoa: 1.4, vento: 0.8 }, i: { sol: 6, nublado: 3, garoa: 1.2, vento: 1, chuva: 1 } },
  sudeste: { t: T('24 24 23 21 18 17 17 18 20 21 22 23'), v: { sol: 3, nublado: 2, chuva: 4, tempestade: 2.4, calor: 1.2, garoa: 1 }, m: { sol: 5, nublado: 3, chuva: 2, garoa: 2 }, i: { sol: 6, nublado: 3, garoa: 1.4, neblina: 1.2 } },
  sul: { t: T('25 25 23 20 16 14 13 15 16 19 21 24'), v: { sol: 4, nublado: 2, chuva: 3, tempestade: 2, calor: 1.6 }, m: { sol: 4, nublado: 3, chuva: 3, vento: 1.6, garoa: 1 }, i: { sol: 3, nublado: 4, chuva: 3, garoa: 2, neblina: 2.4, vento: 1.6 } },
  serra: { t: T('18 18 16 13 9 7 6 8 10 12 14 17'), v: { sol: 4, nublado: 3, chuva: 3, tempestade: 1, neblina: 1 }, m: { sol: 3, nublado: 3, chuva: 3, neblina: 2, vento: 1.6 }, i: { sol: 2.4, nublado: 3, chuva: 1.4, neblina: 2.4, neve: 3.4, vento: 1.6 } },
  serraminas: { t: T('21 21 20 18 15 14 14 15 17 18 19 20'), v: { sol: 2, nublado: 3, chuva: 4, tempestade: 1.6, neblina: 1 }, m: { sol: 4, nublado: 3, chuva: 2, neblina: 1.8 }, i: { sol: 5, nublado: 3, neblina: 2.4, garoa: 1 } },
  nordeste: { t: T('28 28 28 27 27 26 25 26 26 27 28 28'), v: { sol: 6, nublado: 2, calor: 3, vento: 1.6, chuva: 1 }, m: { sol: 4, nublado: 2, chuva: 3, vento: 1.6, calor: 1.2, tempestade: 0.6 }, i: { sol: 3, nublado: 3, chuva: 4, vento: 2, garoa: 1 } },
  sertao: { t: T('29 28 28 28 28 28 28 30 31 32 31 30'), v: { sol: 3, calor: 3, chuva: 3, tempestade: 1.6, nublado: 2 }, m: { sol: 4, calor: 5, nublado: 1.4, chuva: 1 }, i: { sol: 6, calor: 4, vento: 1 } },
  amazonia: { t: T('27 27 27 27 27 27 27 28 28 29 28 28'), v: { chuva: 5, tempestade: 3.4, nublado: 2, sol: 1.6, calor: 1.4 }, m: { chuva: 3.4, tempestade: 2, nublado: 2, sol: 2, calor: 2.4 }, i: { sol: 4, calor: 3.4, chuva: 1.6, nublado: 1.6, tempestade: 0.8 } },
  cerrado: { t: T('22 22 22 22 20 19 19 21 23 24 22 22'), v: { chuva: 4, tempestade: 2.4, sol: 2.4, nublado: 2 }, m: { sol: 4, nublado: 2, chuva: 2.4, calor: 1.6, tempestade: 0.8 }, i: { sol: 8, vento: 1.4, calor: 1.6, nublado: 1 } },
  pantanal: { t: T('28 28 28 27 25 24 24 27 29 30 29 28'), v: { chuva: 3.4, tempestade: 2.6, calor: 2.4, sol: 2, nublado: 1.6 }, m: { sol: 3, calor: 3.4, chuva: 2, nublado: 1.6, tempestade: 1 }, i: { sol: 5, calor: 3, vento: 1.2, neblina: 0.8 } },
};

// Sorteia o tempo de uma partida. hour: 11, 16, 18.5 ou 21.5
export function rollWeather(rng, club, month, hour) {
  const c = CLIMA[club.clima] || CLIMA.sudeste;
  const table = month <= 2 || month === 11 ? c.v : month >= 5 && month <= 8 ? c.i : c.m;
  const keys = Object.keys(table);
  let w = rng.weighted(keys, keys.map((k) => table[k]));
  if (w === 'calor' && hour > 19) w = 'nublado';
  let t = c.t[month] + rng.gauss(0, 2.2) + (hour < 13 ? 1 : hour < 17 ? 3 : hour < 20 ? 0 : -2);
  if (w === 'calor') t = Math.max(t + 5, 33);
  if (w === 'neve') t = Math.min(t - 6, 1);
  if (w === 'chuva' || w === 'tempestade') t -= 3;
  if (w === 'neblina') t = Math.min(t - 3, 14);
  const wind = clamp(w === 'vento' ? rng.range(8, 13) : w === 'tempestade' ? rng.range(5, 11) : Math.abs(rng.gauss(1.5, 1.3)), 0, 14);
  return { k: w, t: Math.round(t), wind: Math.round(wind * 10) / 10, dir: rng.range(0, Math.PI * 2), hour };
}

// Converte tempo + altitude em parâmetros físicos do jogo.
export function makeEnv(w, alt = 0) {
  const tK = w.t + 273.15;
  const press = 101325 * Math.pow(1 - 2.25577e-5 * alt, 5.25588);
  const rain = { garoa: 0.3, chuva: 0.7, tempestade: 1 }[w.k] || 0;
  const snow = w.k === 'neve' ? 1 : 0;
  return {
    k: w.k, temp: w.t, hour: w.hour, alt,
    wind: w.wind, wx: Math.cos(w.dir) * w.wind, wz: Math.sin(w.dir) * w.wind,
    rho: press / (287.05 * tK), // densidade do ar (kg/m³): menor em altitude e no calor
    rain, snow,
    mu: snow ? 0.19 : lerp(0.098, 0.066, Math.min(1, rain * 1.4)), // resistência ao rolamento
    e: snow ? 0.34 : lerp(0.63, 0.52, rain), // restituição do quique
    slide: snow ? 0.3 : lerp(0.52, 0.22, rain), // atrito de escorregamento da bola
    grip: snow ? 0.66 : lerp(1, 0.76, rain), // aderência da chuteira
    ctl: snow ? 0.82 : lerp(1, 0.86, rain), // domínio de bola
    hold: snow ? 0.86 : lerp(1, 0.78, rain), // luvas do goleiro
    tire: (w.t > 26 ? 1 + (w.t - 26) * 0.045 : w.t < 2 ? 1.06 : 1) * (1 + alt / 9000), // desgaste físico
    puddles: rain >= 0.7 ? rain : 0,
    fog: w.k === 'neblina' ? 1 : 0,
  };
}

// Poças: mesmo padrão usado pelo shader do gramado (0 = seco, 1 = poça).
export function puddleAt(env, x, z) {
  if (!env.puddles) return 0;
  const n = Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.27 + 0.7) + 0.5 * Math.sin(x * 0.53 + z * 0.41) + 0.25 * Math.sin(x * 0.97 - z * 1.13 + 2);
  return clamp((n - 1.18 + env.puddles * 0.28) * 4, 0, 1);
}
