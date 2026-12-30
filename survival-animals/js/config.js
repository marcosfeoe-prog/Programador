// SURVIVAL ANIMALS — configuração central
export const VERSAO = 'Survival Animals 1.4';

/** os Hypergigas são desbloqueados uma vez só, para os dois modos */
export const PRECO_HYPERGIGA = 900;
export const MODELOS = {
  sentinel: {
    arquivo: 'assets/modelos/sentinel.glb', bytes: 2613420, leve: 'assets/modelos/sentinel_leve.glb', bytesLeve: 869944,
    nome: 'Crocodilo-do-sul', detalhe: 'Robusto e resistente · 4,1 m', olhos: [0.079, 0.153, 0.179], labio: -7, pressao: 46, comprimento: 4.07, vida: 320, dano: 36,
    // velocidades em m/s (patas curtas: passada curta e corpo rente ao chão)
    anda: 0.72, corre: 2.9, nada: 1.7, nadaRapido: 4.6,
    apoio: 0.222, apoioCorrida: 0.236, deitado: 0.152,
    exc: 0.40, latTras: 0.345, latFrente: 0.325, zTras: 0.08, zFrente: 0.03, abrePe: 14, abreMao: 28, baixaFrente: 0.040, giro: 1.15, pescocoNado: 0.16,
  },
  alligator: {
    arquivo: 'assets/modelos/alligator.glb', bytes: 3258360, leve: 'assets/modelos/alligator_leve.glb', bytesLeve: 907528,
    nome: 'Crocodilo Couraçado', detalhe: 'Crocodilo esguio · 5,0 m', olhos: [0.068, 0.148, 0.294], labio: -2, garras: true, pressao: 42, comprimento: 5.0, vida: 380, dano: 40,
    anda: 0.95, corre: 3.9, nada: 1.9, nadaRapido: 5.4,
    apoio: 0.326, apoioCorrida: 0.345, deitado: 0.226,
    exc: 0.56, latTras: 0.29, latFrente: 0.26, zTras: 0.03, zFrente: 0.0, abrePe: 12, abreMao: 34, baixaFrente: 0.045, giro: 1.0, pescocoNado: 0.12, emerso: 0.135,
  },
  asiatico: {
    arquivo: 'assets/modelos/asiatico.glb', bytes: 1922548, leve: 'assets/modelos/asiatico_leve.glb', bytesLeve: 635184,
    nome: 'Crocodilo-asiático', detalhe: 'Gigante pesado · 5,7 m', olhos: [0.112, 0.238, 0.219], labio: 13, garras: true, escava: true, pressao: 70, comprimento: 5.7, vida: 480, dano: 46,
    anda: 0.98, corre: 3.5, nada: 2.0, nadaRapido: 5.0,
    apoio: 0.540, apoioCorrida: 0.565, deitado: 0.372,
    exc: 0.60, latTras: 0.36, latFrente: 0.36, zTras: 0.02, zFrente: 0.02, abrePe: 9, abreMao: 6, baixaFrente: 0.05, giro: 0.85, pescocoNado: 0.12, emerso: 0.13,
  },
  pampa: {
    arquivo: 'assets/modelos/pampa.glb', bytes: 2039064, leve: 'assets/modelos/pampa_leve.glb', bytesLeve: 711132,
    nome: 'Crocodilo-pampa', detalhe: 'Vive em grupo · 4,4 m', olhos: [0.092, 0.21, 0.228], grupoMax: 7, escava: true, pressao: 44, comprimento: 4.4, vida: 330, dano: 35,
    anda: 0.80, corre: 3.2, nada: 1.75, nadaRapido: 4.8,
    apoio: 0.262, apoioCorrida: 0.278, deitado: 0.180,
    exc: 0.42, latTras: 0.37, latFrente: 0.36, zTras: 0.06, zFrente: 0.02, abrePe: 8, abreMao: 36, baixaFrente: 0.045, giro: 1.1, pescocoNado: 0.15, emerso: 0.10,
  },
  austriaco: {
    arquivo: 'assets/modelos/austriaco.glb', bytes: 2042992, leve: 'assets/modelos/austriaco_leve.glb', bytesLeve: 705768,
    nome: 'Crocodilo-austríaco', detalhe: 'Pré-histórico, pesado e ágil · 6,3 m', olhos: [0.093, 0.15, 0.229], labio: 5.5, garras: true, pressao: 50, comprimento: 6.3, vida: 560, dano: 50,
    anda: 1.05, corre: 4.1, nada: 2.15, nadaRapido: 5.7, agil: 1.22,
    apoio: 0.385, apoioCorrida: 0.405, deitado: 0.268,
    exc: 0.62, latTras: 0.45, latFrente: 0.45, zTras: 0.03, zFrente: 0.03, abrePe: 30, abreMao: 20, baixaFrente: 0.05, giro: 1.2, pescocoNado: 0.12, emerso: 0.10,
  },
  rhino: {
    arquivo: 'assets/modelos/rhino.glb', bytes: 2450736, leve: 'assets/modelos/rhino_leve.glb', bytesLeve: 791108,
    nome: 'Rhinosaurus', detalhe: 'Predador de topo, pesado e ágil · 7,5 m', olhos: [0.166, 0.269, 0.384], grupoMax: 5, labio: -6.5, pressao: 58, comprimento: 7.5, vida: 760, dano: 64,
    anda: 1.15, corre: 4.5, nada: 2.3, nadaRapido: 6.1, agil: 1.38,
    apoio: 0.640, apoioCorrida: 0.670, deitado: 0.422,
    exc: 0.74, latTras: 0.45, latFrente: 0.47, zTras: 0.03, zFrente: 0.03, abrePe: 8, abreMao: 28, baixaFrente: 0.05, giro: 1.15, pescocoNado: 0.12, emerso: 0.13,
  },
  hauro: {
    arquivo: 'assets/modelos/hauro.glb', bytes: 2561292, leve: 'assets/modelos/hauro_leve.glb', bytesLeve: 786088,
    nome: 'Haurosaurus', detalhe: 'Gigante pesado e lento · 9,7 m', olhos: [0.334, 0.358, 0.546], grupoMax: 4, labio: -8.4, pressao: 66, comprimento: 9.7, kg: 6.4, vida: 1100, dano: 84,
    anda: 0.95, corre: 2.9, nada: 1.7, nadaRapido: 4.1, agil: 0.84,
    apoio: 0.860, apoioCorrida: 0.880, deitado: 0.640,
    exc: 0.86, latTras: 0.55, latFrente: 0.56, zTras: 0.03, zFrente: 0.03, abrePe: 14, abreMao: 22, baixaFrente: 0.06, giro: 0.72, pescocoNado: 0.12, emerso: 0.17,
  },
  caravela: {
    arquivo: 'assets/modelos/caravela.glb', bytes: 1961188, leve: 'assets/modelos/caravela_leve.glb', bytesLeve: 762300,
    nome: 'Crocodilo-da-caravela-do-sul', curto: 'Caravela', detalhe: 'Gigante moderno, veloz na água · 6,5 m', olhos: [0.139, 0.288, 0.518], grupoMax: 6, labio: -6.2, pressao: 110, comprimento: 6.5, vida: 620, dano: 55,
    anda: 1.08, corre: 3.8, nada: 2.25, nadaRapido: 5.9, agil: 1.04,
    apoio: 0.500, apoioCorrida: 0.522, deitado: 0.320,
    exc: 0.58, latTras: 0.40, latFrente: 0.42, zTras: 0.03, zFrente: 0.03, abrePe: 9, abreMao: 24, baixaFrente: 0.05, giro: 1.0, pescocoNado: 0.12, emerso: 0.12,
  },
  mortheiro: {
    arquivo: 'assets/modelos/mortheiro.glb', bytes: 2269780, leve: 'assets/modelos/mortheiro_leve.glb', bytesLeve: 759036,
    temido: 1, nome: 'Mortheiro', detalhe: 'Mais de 10 toneladas, lento e devastador · 11 m', olhos: [0.216, 0.309, 0.728], grupoMax: 3, labio: -6.2, pressao: 130, comprimento: 11, kg: 7.9, alfaExtra: 0.5, domExtra: 1.5, vida: 2000, dano: 135,
    anda: 0.88, corre: 2.4, nada: 1.55, nadaRapido: 3.7, agil: 0.74,
    apoio: 0.800, apoioCorrida: 0.820, deitado: 0.606,
    exc: 0.90, latTras: 0.62, latFrente: 0.74, zTras: 0.03, zFrente: 0.03, abrePe: 6, abreMao: 14, baixaFrente: 0.06, giro: 0.60, pescocoNado: 0.12, emerso: 0.16,
  },
  // Hypergiga: a classe dos gigantes, desbloqueada com moedas. Na natureza há um só, escondido no Gargantula
  orodormeu: {
    arquivo: 'assets/modelos/orodormeu.glb', bytes: 2442836, leve: 'assets/modelos/orodormeu_leve.glb', bytesLeve: 788172, titan: true, classe: 'hypergiga', preco: PRECO_HYPERGIGA, goela: 2.6, jejum: 1.7, temido: 2,
    nome: 'Orodormeu Giganteus', curto: 'Orodormeu', detalhe: 'O maior animal do jogo · 16 m, 30 toneladas', olhos: [0.38, 0.80, 0.20], grupoMax: 2, garras: true, pressao: 170, comprimento: 16, kg: 7.33, kgMax: 30000, alfaExtra: 1, domExtra: 4, vida: 2500, vidaMax: 2500, dano: 260, danoMax: 350, hemorragia: 2.1,
    anda: 0.92, corre: 2.15, nada: 1.25, nadaRapido: 2.7, agil: 0.62,
    apoio: 1.470, apoioCorrida: 1.500, deitado: 1.080,
    exc: 1.55, latTras: 0.98, latFrente: 1.02, zTras: 0.04, zFrente: 0.04, abrePe: 9, abreMao: 12, baixaFrente: 0.10, giro: 0.42, pescocoNado: 0.10, emerso: 0.30,
  },
};

export const PEIXES = {
  mawsonia: { arquivo: 'assets/modelos/mawsonia.glb', bytes: 688420, leve: 'assets/modelos/mawsonia_leve.glb', bytesLeve: 482784, nome: 'Mawsonia', detalhe: 'Celacanto gigante · 2,5 m', comprimento: 2.5, vida: 95, carne: 4, massa: 7, passeia: 0.75, foge: 5.6, cansado: 1.9, valor: 0.12, ritmo: 1 },
  kalawi: { arquivo: 'assets/modelos/kalawi.glb', bytes: 124160, leve: 'assets/modelos/kalawi.glb', bytesLeve: 124160, nome: 'Kalawi', detalhe: 'Peixe de cardume · 60 cm a 1,1 m', comprimento: 0.6, vida: 22, carne: 1, massa: 1.3, passeia: 0.7, foge: 4.6, cansado: 1.6, valor: 0.05, ritmo: 2.3, cardume: true },
};

// gigantes da água, com esqueleto e inteligência próprios
export const GIGANTES = {
  tubarao: { arquivo: 'assets/modelos/tubarao.glb', bytes: 922136, leve: 'assets/modelos/tubarao.glb', bytesLeve: 922136, nome: 'Tubarão-amarelo', detalhe: 'Senhor do mar · 10 m e 9 toneladas · vive a mais de 1.000 m', pressao: 1500, comprimento: 10, vida: 6200, dano: 250, carne: 26, massa: 16, larg: 1, raso: 2.5, topo: 0.74, boca: 0.95, cruza: 1.9, bote: 9.4, fuga: 9.4, acel: 3.4, cura: 45, dura: 420, nado: 0.92, abre: 0.66, respira: 0.07, sacode: 2.2 },
  dangion: { arquivo: 'assets/modelos/dangion.glb', bytes: 766696, leve: 'assets/modelos/dangion.glb', bytesLeve: 766696, nome: 'Dangion', detalhe: 'Peixe robusto e bravo · até 5 m', pressao: 260, comprimento: 5, vida: 620, dano: 58, carne: 9, massa: 10, larg: 1.25, raso: 1.35, topo: 0.62, boca: 0.62, cruza: 0.75, bote: 6.6, fuga: 9.2, acel: 3.6, cura: 20, dura: 240, nado: 1.12, abre: 0.62, respira: 0.09, sacode: 3.2 },
};

// predadores de terra que não são crocodilos; os danos dos felinos são fixos, qualquer que seja a vítima. `escala` é o tamanho do adulto, `presa` o maior
// crocodilo que cada um caça (em metros), `furtiva` um bônus para se esconder e `jeito` o modo próprio de se mover
export const FERAS = {
  onca: { arquivo: 'assets/modelos/onca.glb', bytes: 1236740, leve: 'assets/modelos/onca.glb', bytesLeve: 1236740, nome: 'Onça-pintada', curto: 'Onça-pintada', genero: 'f', detalhe: 'Caçadora furtiva da mata · 1,9 m sem a cauda', pressao: 12, comprimento: 1.9, escala: 1, kg: 92, massa: 14, olhos: [0.075, -0.004, 0.157], carne: 5, vida: 240, mordida: 30, garra: 20, anda: 1.15, trota: 2.7, corre: 9.2, espreita: 0.62, nada: 1.5, salto: 1, folego: 1, presa: 2.75, bioma: 'Floresta Amazônica', berco: 'Lago do Boto', fala: 'Esturrar', fale: 'Esturre', um: 'Uma onça-pintada', uma: 'Uma onça', varios: 'onças', filho: 'filhote de onça', canto: 'canto da mata', onde: 'na mata',
    jeito: {} },
  leao: { arquivo: 'assets/modelos/leao.glb', bytes: 1907100, leve: 'assets/modelos/leao.glb', bytesLeve: 1907100, nome: 'Leão-africano', curto: 'Leão-africano', genero: 'm', detalhe: 'O maior e mais forte dos felinos · 2,3 m sem a cauda', pressao: 12, comprimento: 1.74, escala: 1.32, kg: 84, massa: 22, olhos: [0.070, 0.0, 0.154], carne: 9, vida: 460, mordida: 48, garra: 32, anda: 1.2, trota: 2.9, corre: 10, espreita: 0.7, nada: 1.2, salto: 0.92, folego: 0.7, presa: 3.6, social: true, voz: 'leao', ganho: 1.55, bioma: 'Savana', berco: 'Poço dos Leões', fala: 'Rugir', fale: 'Ruja', um: 'Um leão-africano', umaF: 'Uma leoa-africana', uma: 'Um leão', varios: 'leões', filho: 'filhote de leão', canto: 'canto da Savana', onde: 'no capim',
    jeito: { passada: 0.97, galope: 1.05, gingado: 1.35, escapula: 1.3, pescoco: -0.02, cabeca: 0.05, cauda: -0.16, ponta: 0.5, pata: 0.92, agacha: 0.72, respira: 1.4, queixo: 0.10, juba: 0.12, avanco: 0.72 } },
  parda: { arquivo: 'assets/modelos/parda.glb', bytes: 880248, leve: 'assets/modelos/parda.glb', bytesLeve: 880248, nome: 'Onça-parda', curto: 'Onça-parda', genero: 'f', detalhe: 'Furtiva e ágil: presas pequenas e crocodilos filhotes · 1,4 m sem a cauda', pressao: 12, comprimento: 1.42, escala: 0.98, kg: 58, massa: 9, olhos: [0.051, -0.039, 0.113], carne: 3, vida: 150, mordida: 20, garra: 14, anda: 1.15, trota: 2.8, corre: 10.3, espreita: 0.66, nada: 1.3, salto: 1.45, folego: 0.85, presa: 1.75, furtiva: 0.22, voz: 'parda', bioma: 'Cerrado', berco: 'Vereda dos Buritis', fala: 'Gritar', fale: 'Grite', um: 'Uma onça-parda', uma: 'Uma parda', varios: 'pardas', filho: 'filhote de onça-parda', canto: 'canto do Cerrado', onde: 'no capim',
    jeito: { vivo: 1, passada: 1.0, galope: 1.30, gingado: 0.8, escapula: 1.25, pescoco: -0.10, cabeca: 0.10, cauda: 0.10, ponta: 0.7, pata: 1.12, agacha: 1.12, arco: 1.25, queixo: 0.06, avanco: 0.70 } },
  /* canídeo: animador próprio (js/fauna/lobo_anim.js); vive em alcateia, e o alfa junta mais de vinte */
  lobo: { arquivo: 'assets/modelos/lobo.glb', bytes: 1364372, leve: 'assets/modelos/lobo.glb', bytesLeve: 1364372, nome: 'Lobo-cinzento', curto: 'Lobo', genero: 'm', canideo: true, detalhe: 'Corredor de fundo que caça em alcateia · 1,3 m sem a cauda', pressao: 12, comprimento: 1.22, escala: 1.06, kg: 46, massa: 8, olhos: [0.045, 0.02, 0.10], carne: 3, vida: 135, mordida: 21, garra: 13, anda: 1.35, trota: 3.6, corre: 11.4, espreita: 0.85, nada: 1.5, salto: 1.0, folego: 2.6, presa: 2.0, social: true, voz: 'lobo', ganho: 1.6, bando: 24, chega: 6, bioma: 'Serra das Araucárias', berco: 'Lago do Pinhão', fala: 'Uivar', fale: 'Uive', um: 'Um lobo-cinzento', umaF: 'Uma loba-cinzenta', uma: 'Um lobo', varios: 'lobos', filho: 'filhote de lobo', canto: 'canto da serra', onde: 'entre as araucárias',
    jeito: { queixo: 0.05 } },
};

// cores compradas na loja: a textura original dá o desenho das escamas e a cor da skin dá o tom. `lum` = brilho mediano da textura
// tipo 1 = malhas grandes de duas cores; tipo 2 = listras de tigre
export const PRECO_SKIN = 50, PRECO_ESPECIAL = 350, PRECO_SECRETA = 700;
export const precoDe = (s) => s.preco ?? PRECO_SKIN;
export const SKINS = {
  sentinel: { lum: 0.1144, natural: '#5f5b57', cores: [{ id: 'melanico', nome: 'Melânico', cor: '#2b2f36', tom: 0.42, forca: 0.95 }, { id: 'malhado', nome: 'Malhado', cor: '#2f2b27', cor2: '#d9cda8', tipo: 1, tom: 0.62, forca: 0.93 }, { id: 'esmeralda', nome: 'Esmeralda', cor: '#2f9e5c', cor2: '#0e3b26', tipo: 8, tom: 0.62, forca: 0.90 }, { id: 'camuflado', nome: 'Camuflado', cor: '#7d7f52', cor2: '#3f4a2c', tipo: 13, tom: 0.62, forca: 0.95 }, { id: 'geada', nome: 'Geada', cor: '#e6f1fb', cor2: '#5f86a8', tipo: 15, tom: 0.66, forca: 0.95 }, { id: 'galaxia', nome: 'Galáxia', cor: '#120d30', cor2: '#260c3c', tipo: 10, tom: 0.42, forca: 0.97, preco: PRECO_ESPECIAL }, { id: 'aurora', nome: 'Aurora', cor: '#1a2f6e', cor2: '#2fe08a', tipo: 40, tom: 0.60, forca: 0.985, preco: PRECO_SECRETA }] },
  alligator: { lum: 0.0834, natural: '#5a5a58', cores: [{ id: 'albino', nome: 'Albino', cor: '#fff0e2', tom: 0.80, forca: 0.95 }, { id: 'tigrado', nome: 'Tigrado', cor: '#c98a3c', cor2: '#1d1812', tipo: 2, tom: 0.62, forca: 0.92 }, { id: 'cobre', nome: 'Cobre', cor: '#c4643a', cor2: '#5a2416', tipo: 8, tom: 0.60, forca: 0.92 }, { id: 'turquesa', nome: 'Turquesa', cor: '#3fb8b0', cor2: '#14525c', tipo: 8, tom: 0.62, forca: 0.92 }, { id: 'recife', nome: 'Recife', cor: '#35b8b4', cor2: '#e8793a', tipo: 16, tom: 0.60, forca: 0.94 }, { id: 'trovao', nome: 'Trovão', cor: '#20283a', cor2: '#3a4560', tipo: 11, tom: 0.52, forca: 0.97, preco: PRECO_ESPECIAL }] },
  asiatico: { lum: 0.0862, natural: '#5d5f52', cores: [{ id: 'musgo', nome: 'Verde musgo', cor: '#616a3c', tom: 0.60, forca: 0.86 }, { id: 'cinza', nome: 'Acinzentado', cor: '#8f9192', tom: 0.44, forca: 0.94 }, { id: 'perola', nome: 'Pérola', cor: '#efe4d4', cor2: '#b9a48f', tipo: 8, tom: 0.62, forca: 0.92 }, { id: 'zebrado', nome: 'Zebrado', cor: '#ece7dc', cor2: '#14120f', tipo: 2.3, tom: 0.62, forca: 0.95 }, { id: 'ametista', nome: 'Ametista', cor: '#a463d8', cor2: '#3d1c66', tipo: 17, tom: 0.60, forca: 0.96 }, { id: 'jade', nome: 'Dragão de Jade', cor: '#2f9a6a', cor2: '#e2b23c', tipo: 20, tom: 0.58, forca: 0.97, preco: PRECO_ESPECIAL }] },
  pampa: { lum: 0.1308, natural: '#7d6a58', cores: [{ id: 'dourado', nome: 'Amarelo-dourado', cor: '#cf9f35', tom: 0.5, forca: 0.84 }, { id: 'marrom', nome: 'Marrom escuro', cor: '#46301f', tom: 0.5, forca: 0.9 }, { id: 'onca', nome: 'Onça', cor: '#c98a34', cor2: '#1a120b', tipo: 5, tom: 0.62, forca: 0.94 }, { id: 'rubi', nome: 'Rubi', cor: '#b01226', cor2: '#3a0610', tipo: 8, tom: 0.52, forca: 0.94 }, { id: 'pordosol', nome: 'Pôr do sol', cor: '#f39a2c', cor2: '#47206e', tipo: 18, tom: 0.62, forca: 0.95 }, { id: 'boitata', nome: 'Boitatá', cor: '#14131c', cor2: '#5a1a08', tipo: 21, tom: 0.50, forca: 0.97, preco: PRECO_ESPECIAL }] },
  austriaco: { lum: 0.0234, natural: '#363a2b', cores: [{ id: 'verde', nome: 'Verde claro', cor: '#98ad63', tom: 0.60, forca: 0.84 }, { id: 'alpino', nome: 'Alpino', cor: '#dfe3e2', cor2: '#4d555c', tipo: 1, tom: 0.60, forca: 0.92 }, { id: 'magma', nome: 'Magma', cor: '#2a2220', cor2: '#5a1c08', tipo: 6, tom: 0.55, forca: 0.97, preco: PRECO_ESPECIAL }, { id: 'prata', nome: 'Prata', cor: '#cfd6dc', cor2: '#7d8892', tipo: 9, tom: 0.70, forca: 0.95 }, { id: 'sucuri', nome: 'Sucuri', cor: '#6d7a35', cor2: '#d9b437', tipo: 33, tom: 0.60, forca: 0.96 }, { id: 'vitral', nome: 'Vitral', cor: '#c02040', cor2: '#2050c0', tipo: 39, tom: 0.60, forca: 0.98, preco: PRECO_ESPECIAL }] },
  rhino: { lum: 0.0605, natural: '#5a4e42', cores: [{ id: 'listrado', nome: 'Listrado', cor: '#b9a37c', cor2: '#1c1611', tipo: 2, tom: 0.60, forca: 0.94 }, { id: 'amarelo', nome: 'Amarelo imponente', cor: '#f2b417', cor2: '#6b3f08', tipo: 8, tom: 0.66, forca: 0.93 }, { id: 'ossos', nome: 'Ossos', cor: '#efe4c8', cor2: '#14110e', tipo: 3, tom: 0.62, forca: 0.98, preco: PRECO_ESPECIAL }, { id: 'coral', nome: 'Coral', cor: '#c4201c', cor2: '#efe6cf', tipo: 12, tom: 0.60, forca: 0.95 }, { id: 'ferrugem', nome: 'Ferrugem', cor: '#c0682a', cor2: '#3f8f80', tipo: 34, tom: 0.62, forca: 0.96 }] },
  hauro: { lum: 0.0982, natural: '#5f5a51', cores: [{ id: 'cinza', nome: 'Cinza', cor: '#8f9396', tom: 0.50, forca: 0.95 }, { id: 'negro', nome: 'Negro', cor: '#1f2023', tom: 0.45, forca: 0.96 }, { id: 'marinho', nome: 'Azul marinho', cor: '#2b5490', cor2: '#0f2347', tipo: 8, tom: 0.60, forca: 0.94 }, { id: 'shadow', nome: 'Shadow', cor: '#101016', cor2: '#101016', tipo: 4, tom: 0.40, forca: 0.985, preco: PRECO_ESPECIAL }, { id: 'pantera', nome: 'Pantera', cor: '#3a322b', cor2: '#0a0908', tipo: 5, tom: 0.55, forca: 0.96 }] },
  caravela: { lum: 0.1653, natural: '#857a5e', cores: [{ id: 'mar', nome: 'Mar profundo', cor: '#2f8f9c', cor2: '#0c3550', tipo: 8, tom: 0.62, forca: 0.92 }, { id: 'amarelo', nome: 'Tubarão-amarelo', cor: '#d9a63a', cor2: '#6e4a1c', tipo: 19, tom: 0.64, forca: 0.95 }, { id: 'iara', nome: 'Iara', cor: '#2f7f86', cor2: '#173a5e', tipo: 23, tom: 0.62, forca: 0.96, preco: PRECO_ESPECIAL }, { id: 'fantasma', nome: 'Fantasma', cor: '#8fc2b8', cor2: '#3f6f6c', tipo: 7, tom: 0.50, forca: 0.97, preco: PRECO_ESPECIAL }, { id: 'arara', nome: 'Arara', cor: '#d02a1e', cor2: '#1f5fb8', tipo: 35, tom: 0.60, forca: 0.96 }] },
  mortheiro: { lum: -0.045, natural: 'linear-gradient(180deg, #17181a 45%, #d9d6cb 60%)', cores: [{ id: 'titanio', nome: 'Titânio', cor: '#9fb0bd', cor2: '#46525c', tipo: 9, tom: 0.62, forca: 0.95 }, { id: 'sangue', nome: 'Sangue ancestral', cor: '#a3231c', cor2: '#2a0606', tipo: 8, tom: 0.60, forca: 0.95 }, { id: 'abissal', nome: 'Abissal', cor: '#0e1b33', cor2: '#1d4a63', tipo: 14, tom: 0.60, forca: 0.97 }, { id: 'gargantula', nome: 'Gargantula', cor: '#1b1716', cor2: '#6a1c06', tipo: 22, tom: 0.56, forca: 0.975, preco: PRECO_ESPECIAL }, { id: 'opala', nome: 'Opala Real', cor: '#c9d6ea', cor2: '#2b2f58', tipo: 42, tom: 0.60, forca: 0.985, preco: PRECO_SECRETA }] },
  onca: { lum: 0.215, natural: 'radial-gradient(circle at 35% 35%, #1c130b 12%, transparent 14%), radial-gradient(circle at 68% 60%, #1c130b 13%, transparent 15%), #c98a45', cores: [{ id: 'pantera', nome: 'Pantera-negra', cor: '#1d1814', tom: 0.62, forca: 0.90 }, { id: 'nevada', nome: 'Nevada', cor: '#eef1f4', tom: 0.80, forca: 0.95, tipo: 24 }, { id: 'canela', nome: 'Canela', cor: '#b8601f', tom: 0.60, forca: 0.88, tipo: 25 }, { id: 'tigrada', nome: 'Tigrada', cor: '#e07a1c', cor2: '#140d08', tom: 0.62, forca: 0.97, tipo: 26 }, { id: 'scar', nome: 'Scar', cor: '#7c4622', cor2: '#0d0908', tom: 0.52, forca: 0.97, tipo: 27, preco: PRECO_ESPECIAL }, { id: 'fenix', nome: 'Fênix', cor: '#a81420', cor2: '#f2b53a', tipo: 41, tom: 0.62, forca: 0.985, preco: PRECO_SECRETA }] },
  leao: { lum: 0.093, natural: 'radial-gradient(circle at 50% 45%, #a27a4c 0 34%, #7a4a22 40%, #2e1c12 78%)', cores: [{ id: 'branco', nome: 'Leão-branco', cor: '#e9dfcb', cor2: '#f6ecd8', tom: 0.62, forca: 0.95, tipo: 28 }, { id: 'atlas', nome: 'Juba-negra', cor: '#b98048', cor2: '#17100c', tom: 0.60, forca: 0.95, tipo: 28 }, { id: 'solar', nome: 'Sol nascente', cor: '#dc9a44', cor2: '#8f3a18', tom: 0.62, forca: 0.94, tipo: 28 }, { id: 'nemeia', nome: 'Leão de Nemeia', cor: '#d9a13a', cor2: '#f0601a', tipo: 37, tom: 0.60, forca: 0.975, preco: PRECO_ESPECIAL }] },
  parda: { lum: 0.110, natural: 'linear-gradient(180deg, #6b452a, #b4854f 55%, #e2cfae)', cores: [{ id: 'prata', nome: 'Prateada', cor: '#8a929c', cor2: '#e6e9ec', tom: 0.60, forca: 0.95, tipo: 29 }, { id: 'marfim', nome: 'Marfim', cor: '#e6d3b0', cor2: '#f7f0e2', tom: 0.64, forca: 0.94, tipo: 29 }, { id: 'pintada', nome: 'Pintada de filhote', cor: '#bd8a50', cor2: '#2a1a10', tom: 0.60, forca: 0.93, tipo: 30 }, { id: 'rajada', nome: 'Rajada', cor: '#b98a52', cor2: '#2c1c12', tipo: 32, tom: 0.60, forca: 0.94 }, { id: 'constelacao', nome: 'Constelação', cor: '#18204e', cor2: '#2a1c5c', tipo: 38, tom: 0.55, forca: 0.98, preco: PRECO_ESPECIAL }] },
  lobo: { lum: 0.063, natural: 'linear-gradient(180deg, #3b3835, #7d7467 55%, #a8896a)', cores: [{ id: 'artico', nome: 'Ártico', cor: '#e8ecef', cor2: '#ffffff', tom: 0.66, forca: 0.95, tipo: 29 }, { id: 'noturno', nome: 'Lobo-negro', cor: '#22232a', cor2: '#4b4d56', tom: 0.62, forca: 0.95, tipo: 29 }, { id: 'rubro', nome: 'Rubro', cor: '#a5562a', cor2: '#ecd9bd', tom: 0.60, forca: 0.93, tipo: 29 }, { id: 'raposo', nome: 'Raposo', cor: '#d2691e', cor2: '#f2ead8', tipo: 31, tom: 0.60, forca: 0.95 }, { id: 'fenrir', nome: 'Fenrir', cor: '#1b1e2a', cor2: '#c4d6ea', tipo: 36, tom: 0.60, forca: 0.975, preco: PRECO_ESPECIAL }] },
  orodormeu: { lum: 0.085, natural: 'linear-gradient(180deg, #4b4540, #8d8377 60%, #c9bda6)', cores: [{ id: 'templo', nome: 'Templo Perdido', cor: '#8f8a7c', cor2: '#1fd6c0', tipo: 43, tom: 0.62, forca: 0.98, preco: PRECO_ESPECIAL }, { id: 'leviata', nome: 'Leviatã', cor: '#0d5a72', cor2: '#f08a3c', tipo: 44, tom: 0.62, forca: 0.99, preco: PRECO_SECRETA }, { id: 'horizonte', nome: 'Horizonte de Eventos', cor: '#1a1040', cor2: '#ff8a2c', tipo: 45, tom: 0.55, forca: 0.99, preco: PRECO_SECRETA }, { id: 'azulejo', nome: 'Azulejo Real', cor: '#eef2f7', cor2: '#1c3f9c', tipo: 46, tom: 0.80, forca: 0.99, preco: PRECO_SECRETA }] },
};

export const TEXTURAS = {
  nuvens: 117810, vegetacao: 1401812, grama: 111382, folhas: 82094, areia: 87748, lama: 56356, pedra: 83438,
  grama_n: 127556, folhas_n: 107760, lama_n: 140590, agua_n: 67182, ruido: 36916,
};

// alturaMax: linhas de render máximas; escala: densidade máxima de pixels
export const QUALIDADES = {
  baixa: {
    nome: 'Baixa', crocs: 97, maxVis: 9, oncas: 20, leoes: 22, pardas: 18, lobos: 25, manadas: 0.75, maxOncas: 7, maxBando: 15, peixes: 10, kalawis: 34, dangions: 6, tubaroes: 2, mar: 1.0, lambaris: 30, bichos: 9, distAnimais: 62, detalheAnimais: 9, jogador: 'medio',
    alturaMax: 480, minEscala: 0.66, sombra: 512, alcanceSombra: 17, sombraCada: 2,
    padrao: false, relevoNormais: false, grama: 1300, areaGrama: 30, reflexo: 0, ondas: 160, ondasArea: 22, ondasFontes: 14, gradeAgua: [72, 18, 9, 1.10], aguaDetalhe: 1, marcha: 6,
    lod0: 13, lod1: 34, arbustos: 34, terreno: [30, 75], particulas: 0.5, chuva: 520, fumaca: 46, raios: false, antialias: false, receberSombra: false, aniso: 1,
  },
  media: {
    nome: 'Média', crocs: 107, maxVis: 14, oncas: 24, leoes: 24, pardas: 21, lobos: 28, manadas: 0.9, maxOncas: 10, maxBando: 24, peixes: 14, kalawis: 48, dangions: 8, tubaroes: 3, mar: 1.4, lambaris: 45, bichos: 14, distAnimais: 85, detalheAnimais: 15, jogador: 'medio',
    alturaMax: 720, minEscala: 0.6, sombra: 1024, alcanceSombra: 22, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 3200, areaGrama: 40, reflexo: 0.28, ondas: 224, ondasArea: 26, ondasFontes: 20, gradeAgua: [112, 40, 10, 1.07], aguaDetalhe: 1, marcha: 0,
    lod0: 20, lod1: 48, arbustos: 50, terreno: [42, 95], particulas: 0.8, chuva: 1300, fumaca: 90, raios: true, antialias: false, receberSombra: true, aniso: 2,
  },
  alta: {
    nome: 'Alta', crocs: 119, maxVis: 24, oncas: 28, leoes: 28, pardas: 26, lobos: 32, manadas: 1, maxOncas: 16, maxBando: 36, peixes: 19, kalawis: 66, dangions: 11, tubaroes: 4, mar: 2.0, lambaris: 70, bichos: 22, distAnimais: 130, detalheAnimais: 30, jogador: 'malha',
    alturaMax: 1440, minEscala: 0.6, sombra: 2048, alcanceSombra: 30, sombraCada: 1,
    padrao: true, relevoNormais: true, grama: 8000, areaGrama: 54, reflexo: 0.6, ondas: 384, ondasArea: 34, ondasFontes: 30, gradeAgua: [176, 64, 12, 1.055], aguaDetalhe: 2, marcha: 0,
    lod0: 32, lod1: 75, arbustos: 78, terreno: [65, 130], particulas: 1, chuva: 3400, fumaca: 190, raios: true, antialias: true, receberSombra: true, aniso: 8, hdr: true, detalheChao: 26,
  },
};

export const ALFA = { extra: 0.10, robusto: 0.07 };   // líder de grupo: 10 cm maior que o adulto
export const DOMINANTE = { extra: 0.30, robusto: 0.21, vida: 1.4, dano: 1.25 }; // 30 cm maior e visivelmente mais robusto
export const OXIGENIO = 90;      // segundos de fôlego
