// CROCODILE SIMULATOR — configuração central
export const VERSAO = 'ALPHA 0.1';

export const MODELOS = {
  sentinel: {
    arquivo: 'assets/modelos/sentinel.glb', bytes: 2591132,
    nome: 'Sentinela do Pântano', detalhe: 'Jacaré robusto · 4,1 m',
    // velocidades em m/s (patas curtas: passada curta e corpo rente ao chão)
    anda: 0.72, corre: 2.9, nada: 1.7, nadaRapido: 4.6,
    apoio: 0.262, apoioCorrida: 0.285, deitado: 0.148,
    exc: 0.33, latTras: 0.40, latFrente: 0.365, zTras: 0.06, zFrente: 0.05, abrePe: 24, abreMao: 30, baixaFrente: 0.045, giro: 1.15, pescocoNado: 0.16,
  },
  alligator: {
    arquivo: 'assets/modelos/alligator.glb', bytes: 3270016,
    nome: 'Crocodilo Couraçado', detalhe: 'Crocodilo esguio · 5,0 m',
    anda: 0.95, corre: 3.9, nada: 1.9, nadaRapido: 5.4,
    apoio: 0.350, apoioCorrida: 0.375, deitado: 0.226,
    exc: 0.52, latTras: 0.36, latFrente: 0.315, zTras: 0.02, zFrente: 0.03, abrePe: 20, abreMao: 28, baixaFrente: 0.045, giro: 1.0, pescocoNado: 0.12,
  },
};

export const TEXTURAS = {
  ceu: 45540, vegetacao: 795980, grama: 111382, folhas: 82094, areia: 87748, lama: 56356, pedra: 83438,
  grama_n: 127556, folhas_n: 107760, lama_n: 140590, agua_n: 67182, ruido: 36916,
};

// alturaMax: linhas de render máximas; escala: densidade máxima de pixels
export const QUALIDADES = {
  baixa: {
    nome: 'Baixa', alturaMax: 540, minEscala: 0.62, sombra: 512, alcanceSombra: 17, sombraCada: 2,
    padrao: false, relevoNormais: false, grama: 1300, areaGrama: 30, reflexo: 0, ondas: 128, ondasPassos: 1,
    lod0: 13, lod1: 34, arbustos: 34, terreno: [30, 75], particulas: 0.5, raios: false, antialias: false, receberSombra: false, aniso: 1,
  },
  media: {
    nome: 'Média', alturaMax: 720, minEscala: 0.6, sombra: 1024, alcanceSombra: 22, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 3200, areaGrama: 40, reflexo: 0.28, ondas: 192, ondasPassos: 1,
    lod0: 20, lod1: 48, arbustos: 50, terreno: [42, 95], particulas: 0.8, raios: true, antialias: false, receberSombra: true, aniso: 2,
  },
  alta: {
    nome: 'Alta', alturaMax: 1440, minEscala: 0.6, sombra: 2048, alcanceSombra: 30, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 8000, areaGrama: 54, reflexo: 0.5, ondas: 256, ondasPassos: 1,
    lod0: 32, lod1: 75, arbustos: 78, terreno: [65, 130], particulas: 1, raios: true, antialias: true, receberSombra: true, aniso: 8,
  },
};

// Sol de fim de tarde (o mesmo usado para gerar a textura do céu)
export const SOL = { dir: [-0.7313, 0.2672, -0.6275], cor: [1.0, 0.735, 0.445], forca: 4.6 };
export const LIMITE = 150;       // metade da área jogável (m)
export const OXIGENIO = 90;      // segundos de fôlego
