# Crocodile Simulator · ALPHA 0.4

Simulação experimental de crocodilo em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Os seis modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi foi modelado por código, porque nenhum GLB dele foi fornecido.

## Novidades da 0.4

- **Crescimento em 6 fases**: filhote, juvenil, jovem, sub-adulto, adulto e dominante. Vale para você e para a fauna.
- **Sobrevivência**: comida, calor do corpo e fôlego. Sapos, caranguejos e lambaris alimentam os filhotes; garças podem ser emboscadas.
- **Dia e noite**: 12 minutos de dia e 8 de noite. Cada partida começa às 6:00, com o sol nascendo. A noite é muito escura.
- **Visão noturna** com ganho automático, granulação e brilho nos olhos dos crocodilos.
- **Dois biomas**: Cerrado a oeste e Manguezal a leste. O mundo passou de 300 × 300 m para 480 × 480 m.
- **Alfa e dominante**: o alfa lidera um grupo; o dominante vive só, controla um grande trecho de água e intimida os outros.
- **Rugido**, mapa com áreas exploradas e marcador, quatro skins novas e mais sons.
- **Corpo mole**: quem é abatido cai como um boneco sem ossos e vira alimento.
- **Corrigido**: a emenda na pele das coxas, as patas que deslizavam e o tremor da tela ao acertar uma mordida, que não acontecia na 0.3.
- O Sentinela do Pântano agora se chama **Crocodilo-do-sul**.

## Jogar no Android

**Sem instalar nada (arquivo único)**

1. Copie `dist/crocodile-simulator-offline.html` para o celular.
2. No gerenciador de arquivos, toque nele e escolha **Chrome**.
3. Toque em **Começar o dia** e use o celular na horizontal. Não precisa de internet.

**Pelo computador, na mesma rede Wi-Fi** (Node.js 18 ou mais novo)

```bash
node servidor.js
```

O terminal mostra o endereço para abrir no celular, por exemplo `http://192.168.0.10:8080`.

**Publicado na internet:** envie a pasta inteira para qualquer hospedagem estática. Não há etapa de compilação nem serviço pago.

O `index.html` não abre com dois cliques, porque o navegador bloqueia módulos em `file://`. Para isso existe o arquivo único.

## Controles

| Ação | Celular | Computador |
|---|---|---|
| Mover | analógico à esquerda | `W` `A` `S` `D` |
| Correr / acelerar | Correr | `Shift` |
| Olhar | arrastar à direita | mouse |
| Zoom | pinça com dois dedos | roda do mouse |
| Morder e comer | Morder | clique esquerdo ou `F` |
| Mergulhar | Mergulhar | `Ctrl` ou `Q` |
| Subir | Superfície | `Espaço` ou `E` |
| Rugir | Rugir | `R` |
| Visão noturna | Noturna | `N` |
| Mapa | botão de mapa | `M` |
| Trocar câmera | Câmera | `C` |
| Missões | tocar no painel da missão | `J` |
| Esconder a interface | pausa → Ocultar interface (o ícone de olho traz de volta) | `H` |
| Pausar | botão de pausa | `Esc` ou `P` |

Câmeras: perseguição, rasante, frontal, aérea e cinematográfica (sem interface).
No computador, prefira `Q` a `Ctrl`: `Ctrl+W` pode fechar a aba; o jogo pede confirmação antes.

## Como funciona

| Fase | Pontos | Tamanho | O que muda |
|---|---|---|---|
| Filhote | 0 | 24% do adulto | come lambaris, sapos e caranguejos; é presa de adultos famintos |
| Juvenil | 40 | 40% | já caça Kalawis |
| Jovem | 110 | 58% | enfrenta Mawsonias; alfas e dominantes passam a notar você |
| Sub-adulto | 230 | 78% | disputa comida e território |
| Adulto | 420 | 100% | pode liderar um grupo |
| Dominante | 800 | +30 cm e mais robusto | mais vida e dano, e o rugido intimida |

- **Comida**: comer enche a barra, cura e dá pontos de crescimento. Vazia, o HP começa a cair.
- **Calor**: o sol em terra aquece; água e noite esfriam. Com frio, você fica lento e quase não se recupera.
- **Derrota**: você volta à margem na mesma fase, sem o que tinha juntado nela. Moedas, skins e missões continuam.
- **Rugido**: afasta os mais fracos, provoca os mais fortes e chama o grupo. Adulto, perto de solitários da sua espécie, forma o seu grupo. Filhote pia: adultos da espécie por perto o defendem de quem o ataca.
- **Território**: vencer um dominante a partir da fase sub-adulto dá a água dele a você e 10 moedas por dia.
- **Esconder-se**: parado, submerso ou no escuro, você é visto de mais perto.
- **Caça**: peixes, sapos e garças percebem quem chega depressa. Aproxime-se devagar.

| Missão | Moedas |
|---|---|
| Fôlego de crocodilo: 20 segundos debaixo d'água | 50 |
| Banho de sol: 15 segundos deitado em terra firme | 60 |
| Deixar de ser filhote: chegar à fase Jovem | 100 |
| Reconhecer as águas: visitar 4 águas diferentes | 100 |
| Primeira noite: sobreviver das 18h às 6h | 120 |
| Caçador do rio: abater um Mawsonia e comer 3 pedaços | 150 |
| Alfa: liderar 2 crocodilos | 150 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |

Cada fase nova também rende de 30 a 70 moedas.

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Crocodilo | Cores (50 moedas cada) |
|---|---|
| Do-sul | Melânico, Malhado |
| Couraçado | Albino, Tigrado |
| Asiático | Verde musgo, Acinzentado |
| Pampa | Amarelo-dourado, Marrom escuro |
| Austríaco | Verde claro |

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. O jogo escolhe uma ao abrir e, com **Ajuste automático** ligado, reduz a
resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite ver cada fase da vida, girar qualquer articulação e testar cada animação isolada: 16 dos crocodilos e 9 dos peixes.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural, física e corpo mole
  js/fauna/             IA dos crocodilos, peixes, bichos pequenos, navegação e territórios
  js/jogo/              crescimento, sobrevivência e missões
  js/mundo/             relevo e biomas, vegetação, água, céu, relógio, partículas, colisão
  js/graficos/          atmosfera e visão noturna
  js/interface/         telas e mapa
  js/nucleo/            entrada, câmera, qualidade, carregamento
  js/diagnostico/       modo diagnóstico
assets/               GLBs preparados e texturas
vendor/three/         Three.js r170 (licença MIT)
servidor.js           servidor local sem dependências
tools/rig/            refaz o esqueleto a partir dos GLBs originais
tools/texturas/       refaz as texturas
tools/arquivo-unico.mjs  gera dist/crocodile-simulator-offline.html
```

## Limitações conhecidas

- O relógio recomeça às 6:00 a cada partida; a fase, a comida e os dias vividos ficam salvos.
- As missões não se repetem. Depois delas, as moedas vêm dos territórios conquistados.
- Mawsonia, Kalawi e os bichos pequenos não são jogáveis.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Correndo em terreno muito inclinado, a pata apoiada ainda pode ceder um pouco.
- A água não corre e a maré do manguezal não sobe nem desce.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras, cupinzeiros e troncos caídos têm.

## Créditos

Crocodilos e Mawsonia: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT. Texturas, vegetação, céu e sons são
gerados por código deste projeto, sem arquivos de terceiros.
