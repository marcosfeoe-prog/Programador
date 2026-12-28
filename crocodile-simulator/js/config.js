// CROCODILE SIMULATOR — configuração central
export const VERSAO = 'ALPHA 0.2';

export const MODELOS = {
  sentinel: {
    arquivo: 'assets/modelos/sentinel.glb', bytes: 2745556, leve: 'assets/modelos/sentinel_leve.glb', bytesLeve: 905040,
    nome: 'Sentinela do Pântano', detalhe: 'Jacaré robusto · 4,1 m', comprimento: 4.07, vida: 320, dano: 36,
    // velocidades em m/s (patas curtas: passada curta e corpo rente ao chão)
    anda: 0.72, corre: 2.9, nada: 1.7, nadaRapido: 4.6,
    apoio: 0.222, apoioCorrida: 0.236, deitado: 0.152,
    exc: 0.40, latTras: 0.345, latFrente: 0.325, zTras: 0.08, zFrente: 0.03, abrePe: 14, abreMao: 28, baixaFrente: 0.040, giro: 1.15, pescocoNado: 0.16,
  },
  alligator: {
    arquivo: 'assets/modelos/alligator.glb', bytes: 3431816, leve: 'assets/modelos/alligator_leve.glb', bytesLeve: 953612,
    nome: 'Crocodilo Couraçado', detalhe: 'Crocodilo esguio · 5,0 m', comprimento: 5.0, vida: 380, dano: 40,
    anda: 0.95, corre: 3.9, nada: 1.9, nadaRapido: 5.4,
    apoio: 0.326, apoioCorrida: 0.345, deitado: 0.226,
    exc: 0.56, latTras: 0.29, latFrente: 0.26, zTras: 0.03, zFrente: 0.0, abrePe: 12, abreMao: 34, baixaFrente: 0.045, giro: 1.0, pescocoNado: 0.12, emerso: 0.135,
  },
  asiatico: {
    arquivo: 'assets/modelos/asiatico.glb', bytes: 2028676, leve: 'assets/modelos/asiatico_leve.glb', bytesLeve: 645080,
    nome: 'Crocodilo-asiático', detalhe: 'Gigante pesado · 5,7 m', comprimento: 5.7, vida: 480, dano: 46,
    anda: 0.98, corre: 3.5, nada: 2.0, nadaRapido: 5.0,
    apoio: 0.540, apoioCorrida: 0.565, deitado: 0.372,
    exc: 0.60, latTras: 0.36, latFrente: 0.36, zTras: 0.02, zFrente: 0.02, abrePe: 9, abreMao: 6, baixaFrente: 0.05, giro: 0.85, pescocoNado: 0.12, emerso: 0.13,
  },
};

export const PEIXES = {
  mawsonia: { arquivo: 'assets/modelos/mawsonia.glb', bytes: 688420, leve: 'assets/modelos/mawsonia_leve.glb', bytesLeve: 482784, nome: 'Mawsonia', detalhe: 'Celacanto gigante · 2,5 m', comprimento: 2.5, vida: 95, carne: 4, passeia: 0.75, foge: 5.6, cansado: 1.9 },
};

export const TEXTURAS = {
  ceu: 45540, vegetacao: 795980, grama: 111382, folhas: 82094, areia: 87748, lama: 56356, pedra: 83438,
  grama_n: 127556, folhas_n: 107760, lama_n: 140590, agua_n: 67182, ruido: 36916,
};

// alturaMax: linhas de render máximas; escala: densidade máxima de pixels
export const QUALIDADES = {
  baixa: {
    nome: 'Baixa', crocs: 5, peixes: 4, distAnimais: 62, detalheAnimais: 9, jogador: 'medio',
    alturaMax: 540, minEscala: 0.62, sombra: 512, alcanceSombra: 17, sombraCada: 2,
    padrao: false, relevoNormais: false, grama: 1300, areaGrama: 30, reflexo: 0, ondas: 128, ondasPassos: 1,
    lod0: 13, lod1: 34, arbustos: 34, terreno: [30, 75], particulas: 0.5, raios: false, antialias: false, receberSombra: false, aniso: 1,
  },
  media: {
    nome: 'Média', crocs: 7, peixes: 6, distAnimais: 85, detalheAnimais: 15, jogador: 'medio',
    alturaMax: 720, minEscala: 0.6, sombra: 1024, alcanceSombra: 22, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 3200, areaGrama: 40, reflexo: 0.28, ondas: 192, ondasPassos: 1,
    lod0: 20, lod1: 48, arbustos: 50, terreno: [42, 95], particulas: 0.8, raios: true, antialias: false, receberSombra: true, aniso: 2,
  },
  alta: {
    nome: 'Alta', crocs: 10, peixes: 9, distAnimais: 130, detalheAnimais: 30, jogador: 'malha',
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
