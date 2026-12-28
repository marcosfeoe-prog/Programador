// CROCODILE SIMULATOR — configuração central
export const VERSAO = 'ALPHA 0.3';

export const MODELOS = {
  sentinel: {
    arquivo: 'assets/modelos/sentinel.glb', bytes: 2745560, leve: 'assets/modelos/sentinel_leve.glb', bytesLeve: 904960,
    nome: 'Sentinela do Pântano', detalhe: 'Jacaré robusto · 4,1 m', comprimento: 4.07, vida: 320, dano: 36,
    // velocidades em m/s (patas curtas: passada curta e corpo rente ao chão)
    anda: 0.72, corre: 2.9, nada: 1.7, nadaRapido: 4.6,
    apoio: 0.222, apoioCorrida: 0.236, deitado: 0.152,
    exc: 0.40, latTras: 0.345, latFrente: 0.325, zTras: 0.08, zFrente: 0.03, abrePe: 14, abreMao: 28, baixaFrente: 0.040, giro: 1.15, pescocoNado: 0.16,
  },
  alligator: {
    arquivo: 'assets/modelos/alligator.glb', bytes: 3431812, leve: 'assets/modelos/alligator_leve.glb', bytesLeve: 953812,
    nome: 'Crocodilo Couraçado', detalhe: 'Crocodilo esguio · 5,0 m', comprimento: 5.0, vida: 380, dano: 40,
    anda: 0.95, corre: 3.9, nada: 1.9, nadaRapido: 5.4,
    apoio: 0.326, apoioCorrida: 0.345, deitado: 0.226,
    exc: 0.56, latTras: 0.29, latFrente: 0.26, zTras: 0.03, zFrente: 0.0, abrePe: 12, abreMao: 34, baixaFrente: 0.045, giro: 1.0, pescocoNado: 0.12, emerso: 0.135,
  },
  asiatico: {
    arquivo: 'assets/modelos/asiatico.glb', bytes: 2028684, leve: 'assets/modelos/asiatico_leve.glb', bytesLeve: 645324,
    nome: 'Crocodilo-asiático', detalhe: 'Gigante pesado · 5,7 m', comprimento: 5.7, vida: 480, dano: 46,
    anda: 0.98, corre: 3.5, nada: 2.0, nadaRapido: 5.0,
    apoio: 0.540, apoioCorrida: 0.565, deitado: 0.372,
    exc: 0.60, latTras: 0.36, latFrente: 0.36, zTras: 0.02, zFrente: 0.02, abrePe: 9, abreMao: 6, baixaFrente: 0.05, giro: 0.85, pescocoNado: 0.12, emerso: 0.13,
  },
  pampa: {
    arquivo: 'assets/modelos/pampa.glb', bytes: 2128712, leve: 'assets/modelos/pampa_leve.glb', bytesLeve: 735668,
    nome: 'Crocodilo-pampa', detalhe: 'Vive em grupo · 4,4 m', grupoMax: 7, comprimento: 4.4, vida: 330, dano: 35,
    anda: 0.80, corre: 3.2, nada: 1.75, nadaRapido: 4.8,
    apoio: 0.262, apoioCorrida: 0.278, deitado: 0.180,
    exc: 0.42, latTras: 0.37, latFrente: 0.36, zTras: 0.06, zFrente: 0.02, abrePe: 8, abreMao: 36, baixaFrente: 0.045, giro: 1.1, pescocoNado: 0.15, emerso: 0.10,
  },
  austriaco: {
    arquivo: 'assets/modelos/austriaco.glb', bytes: 2078296, leve: 'assets/modelos/austriaco_leve.glb', bytesLeve: 716624,
    nome: 'Crocodilo-austríaco', detalhe: 'Pré-histórico, pesado e ágil · 6,3 m', comprimento: 6.3, vida: 560, dano: 50,
    anda: 1.05, corre: 4.1, nada: 2.15, nadaRapido: 5.7, agil: 1.22,
    apoio: 0.385, apoioCorrida: 0.405, deitado: 0.268,
    exc: 0.62, latTras: 0.45, latFrente: 0.45, zTras: 0.03, zFrente: 0.03, abrePe: 30, abreMao: 20, baixaFrente: 0.05, giro: 1.2, pescocoNado: 0.12, emerso: 0.10,
  },
};

export const PEIXES = {
  mawsonia: { arquivo: 'assets/modelos/mawsonia.glb', bytes: 688420, leve: 'assets/modelos/mawsonia_leve.glb', bytesLeve: 482784, nome: 'Mawsonia', detalhe: 'Celacanto gigante · 2,5 m', comprimento: 2.5, vida: 95, carne: 4, passeia: 0.75, foge: 5.6, cansado: 1.9, valor: 0.12, ritmo: 1 },
  kalawi: { arquivo: 'assets/modelos/kalawi.glb', bytes: 124160, leve: 'assets/modelos/kalawi.glb', bytesLeve: 124160, nome: 'Kalawi', detalhe: 'Peixe de cardume · 60 cm a 1,1 m', comprimento: 0.6, vida: 22, carne: 1, passeia: 0.7, foge: 4.6, cansado: 1.6, valor: 0.05, ritmo: 2.3, cardume: true },
};

// cores compradas na loja: a textura original dá o desenho das escamas e a cor da skin dá o tom. `lum` = brilho mediano da textura
export const PRECO_SKIN = 50;
export const SKINS = {
  asiatico: { lum: 0.0862, cores: [{ id: 'musgo', nome: 'Verde musgo', cor: '#616a3c', tom: 0.60, forca: 0.86 }, { id: 'cinza', nome: 'Acinzentado', cor: '#8f9192', tom: 0.44, forca: 0.94 }] },
  pampa: { lum: 0.1308, cores: [{ id: 'dourado', nome: 'Amarelo-dourado', cor: '#cf9f35', tom: 0.5, forca: 0.84 }, { id: 'marrom', nome: 'Marrom escuro', cor: '#46301f', tom: 0.5, forca: 0.9 }] },
  austriaco: { lum: 0.0234, cores: [{ id: 'verde', nome: 'Verde claro', cor: '#98ad63', tom: 0.60, forca: 0.84 }] },
};

export const TEXTURAS = {
  ceu: 45540, vegetacao: 795980, grama: 111382, folhas: 82094, areia: 87748, lama: 56356, pedra: 83438,
  grama_n: 127556, folhas_n: 107760, lama_n: 140590, agua_n: 67182, ruido: 36916,
};

// alturaMax: linhas de render máximas; escala: densidade máxima de pixels
export const QUALIDADES = {
  baixa: {
    nome: 'Baixa', crocs: 6, peixes: 3, kalawis: 9, distAnimais: 62, detalheAnimais: 9, jogador: 'medio',
    alturaMax: 540, minEscala: 0.62, sombra: 512, alcanceSombra: 17, sombraCada: 2,
    padrao: false, relevoNormais: false, grama: 1300, areaGrama: 30, reflexo: 0, ondas: 128, ondasPassos: 1,
    lod0: 13, lod1: 34, arbustos: 34, terreno: [30, 75], particulas: 0.5, raios: false, antialias: false, receberSombra: false, aniso: 1,
  },
  media: {
    nome: 'Média', crocs: 9, peixes: 5, kalawis: 16, distAnimais: 85, detalheAnimais: 15, jogador: 'medio',
    alturaMax: 720, minEscala: 0.6, sombra: 1024, alcanceSombra: 22, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 3200, areaGrama: 40, reflexo: 0.28, ondas: 192, ondasPassos: 1,
    lod0: 20, lod1: 48, arbustos: 50, terreno: [42, 95], particulas: 0.8, raios: true, antialias: false, receberSombra: true, aniso: 2,
  },
  alta: {
    nome: 'Alta', crocs: 13, peixes: 8, kalawis: 26, distAnimais: 130, detalheAnimais: 30, jogador: 'malha',
    alturaMax: 1440, minEscala: 0.6, sombra: 2048, alcanceSombra: 30, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 8000, areaGrama: 54, reflexo: 0.5, ondas: 256, ondasPassos: 1,
    lod0: 32, lod1: 75, arbustos: 78, terreno: [65, 130], particulas: 1, raios: true, antialias: true, receberSombra: true, aniso: 8,
  },
};

// Sol de fim de tarde (o mesmo usado para gerar a textura do céu)
export const SOL = { dir: [-0.7313, 0.2672, -0.6275], cor: [1.0, 0.735, 0.445], forca: 4.6 };
export const LIMITE = 150;       // metade da área jogável (m)
export const DOMINANTE = { extra: 0.30, robusto: 0.21, vida: 1.4, dano: 1.25 }; // 30 cm maior e visivelmente mais robusto
export const OXIGENIO = 90;      // segundos de fôlego
