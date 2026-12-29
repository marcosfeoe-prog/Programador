# Survival Animals 1.2

Simulador 3D de sobrevivência animal em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Antes se chamava *Crocodile Simulator*. O progresso salvo nas versões anteriores continua valendo.

Os quinze modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi, os cardumes do mar, as gazelas, os veados e os bichos pequenos foram modelados por código, porque não há GLB deles.

## Novidades da 1.2: os mamíferos

- **Leão-africano**, o maior e mais forte dos felinos: 2,3 m sem a cauda, 193 kg, 460 de vida, 48 de mordida e 32 de garra. Vive em bando e caça gazelas.
- **Onça-parda**, a predadora furtiva: 1,4 m, 150 de vida, 20 de mordida e 14 de garra. Esconde-se melhor, salta 45% mais longe, foge dos felinos maiores e prefere preás, veados e crocodilos filhotes.
- **Leoas e filhotes sem juba, feitos do mesmo modelo.** O pescoço por baixo dos pelos é calculado a partir do GLB do leão, e nos machos jovens a juba cresce junto com o corpo.
- **Bioma novo: Savana**, no extremo oeste, com 270 m de largura por 750 m. Capim dourado, acácias, baobás, cupinzeiros, blocos de granito, a **Pedra do Rei**, quatro bebedouros e um vau no rio. É só dos leões: nenhum crocodilo nem outro felino mora lá.
- **Dois bandos de leões** com alfa, leoas e filhotes, mais uma leoa solteira e nômades (13 ou 14 leões, conforme a qualidade).
- **Onças-pardas no Cerrado**: 8 das 9 a 12 pardas do mundo moram lá. As outras ficam na Caatinga, na Serra das Araucárias e na beira do Pantanal. As pintadas saíram do Cerrado.
- **Manadas**: gazelas na Savana e veados-campeiros no Cerrado, com sentinela, fuga em grupo, saltos e filhotes mais lentos. No campo há também preás.
- **Animações com o jeito de cada um**: passada, galope, gingado, altura da cabeça, porte da cauda e agachamento próprios. O leão ruge por cinco segundos; a parda grita e bufa.
- **Os dois são jogáveis** na Sobrevivência, com vida salva própria, e no Roleplay, onde os felinos podem ser macho ou fêmea.
- **Três skins para cada**: Leão-branco, Juba-negra e Sol nascente; Prateada, Marfim e Pintada de filhote.
- **Cinco missões novas** e o mapa redesenhado com a Savana.

## Jogar no Android

**Sem instalar nada (arquivo único)**

1. Copie para o celular o arquivo offline (`survival-animals-1.2-offline.html`). Para refazê-lo a partir do código: `node tools/arquivo-unico.mjs`, que grava em `dist/`.
2. No gerenciador de arquivos, toque nele e escolha **Chrome**.
3. Toque em **Começar o dia** e use o celular na horizontal. Não precisa de internet.

**Pelo computador, na mesma rede Wi-Fi** (Node.js 18 ou mais novo)

```bash
node servidor.js
```

O terminal mostra o endereço para abrir no celular, por exemplo `http://192.168.0.10:8080`.

**Publicado na internet:** envie a pasta inteira para qualquer hospedagem estática. Não há etapa de compilação nem serviço pago.

O `index.html` não abre com dois cliques, porque o navegador bloqueia módulos em `file://`. Para isso existe o arquivo único.

A primeira abertura calcula o relevo do mapa. Quando o navegador permite, o resultado fica guardado no aparelho e as próximas são mais rápidas.

## Controles

| Ação | Celular | Computador |
|---|---|---|
| Mover | analógico à esquerda | `W` `A` `S` `D` |
| Correr / acelerar | Correr | `Shift` |
| Olhar | arrastar à direita | mouse |
| Zoom | pinça com dois dedos | roda do mouse |
| Morder | Morder | clique esquerdo ou `F` |
| Comer | o botão Morder vira **Comer** perto de comida | clique esquerdo ou `F` |
| Pegar, largar, fazer ninho, roubar ovo | botão do momento, no centro | `G` |
| Golpe de garras | Garras (felinos, Austríaco, Couraçado e Asiático) | `V` |
| Mergulhar (felinos: agachar) | Mergulhar / Agachar | `Ctrl` ou `Q` |
| Subir (felinos: pular) | Superfície / Pular | `Espaço` ou `E` |
| Dar ordens, sendo alfa com seguidores | Comandos | `B` e depois `1` a `4` |
| Gestos do Roleplay | Gestos | `T` |
| Rugir | Rugir | `R` |
| Visão noturna | Noturna | `N` |
| Mapa e previsão do tempo | botão de mapa | `M` |
| Trocar câmera | Câmera | `C` |
| Missões | tocar no painel da missão | `J` |
| Esconder a interface | pausa → Ocultar interface (o ícone de olho traz de volta) | `H` |
| Pausar | botão de pausa | `Esc` ou `P` |

Câmeras: perseguição, rasante, frontal, aérea e cinematográfica (sem interface).
No computador, prefira `Q` a `Ctrl`: `Ctrl+W` pode fechar a aba; o jogo pede confirmação antes.

**Como leão ou onça:** Morder ataca de perto, **Garras** (`V`) dá a patada, **Pular** (`Espaço`) alcança a presa, **Agachar** (`Q`) esconde, e o botão do momento serve para afiar as garras, beber, descansar, rolar, fazer a toca e pôr comida nela.

**Como Tubarão-amarelo ou Dangion (Roleplay):** Subir e Descer controlam a profundidade, Impulso acelera e o gesto Saltar da água precisa de velocidade perto da superfície.

## Como funciona

| Fase | Pontos | Tamanho | O que muda |
|---|---|---|---|
| Filhote | 0 | 24% do adulto | come lambaris, sapos e caranguejos; é presa de adultos famintos |
| Juvenil | 40 | 40% | já caça Kalawis |
| Jovem | 110 | 58% | enfrenta Mawsonias |
| Sub-adulto | 230 | 78% | os donos de cada água passam a notar você |
| Adulto | 420 | 100% | pode liderar um grupo |
| Dominante | 800 | +30 cm e mais robusto (Mortheiro: +1,5 m) | mais vida e dano, e o rugido intimida |

- **Crescer**: o corpo cresce sem parar entre uma fase e outra. No modo com o tempo, bem alimentado e aquecido, são cerca de 4 dias de jogo até adulto; comer acelera. No modo só comendo, cada refeição vale 35% mais.
- **Comer**: chegue perto da carcaça e use Comer. O animal repete sozinho até encher a barriga; andar interrompe.
- **Comida**: comer enche a barra, cura e dá pontos de crescimento. Vazia, o HP começa a cair.
- **Calor**: o sol em terra aquece; água, noite, chuva e neve esfriam. Com frio, você fica lento e quase não se recupera.
- **Território alheio**: um aviso de boca aberta quer dizer *afaste-se*. Quem recua não é perseguido.
- **Sangramento**: leve, moderado ou grave, ao lado da vida. Parado ou deitado ele estanca; correndo, dura três vezes mais. Enquanto sangra, você não se cura.
- **Derrota**: você volta à margem na mesma fase, sem o que tinha juntado nela. Moedas, skins e missões continuam.
- **Carregar**: presas de até 62% do seu tamanho cabem na boca; quanto maior, mais lento você anda.
- **Garras**: golpe largo, de lado ou de frente. Tira menos vida que a mordida, mas acerta dois rivais e abre feridas maiores.
- **Rugido**: afasta os mais fracos, provoca os donos de território e chama o grupo. Adulto, perto de solitários da sua espécie, forma o seu grupo. Perto de outro alfa calmo, forma uma aliança. Filhote, juvenil ou jovem pia: um adulto da espécie o adota, traz comida e o defende.
- **Conquista**: vencer um dominante a partir da fase sub-adulto dá a água dele a você e 10 moedas por dia.
- **Esconder-se**: parado, submerso, entre as plantas (enquanto você é pequeno) ou no escuro, você é visto de mais perto.
- **Mar**: a correnteza puxa, a ressaca levanta. O Tubarão-amarelo não entra em água com menos de 2,5 m.
- **Vulcão**: a lava queima, as pedras em brasa ferem quem está perto da queda e os crocodilos deixam a ilha durante a erupção.
- **Felinos**: um aviso aparece quando um deles começa a observar você. Vá para a água funda: eles não entram atrás.

### Felinos

| | Onça-pintada | Leão-africano | Onça-parda |
|---|---|---|---|
| Casa | Lago do Boto, na Amazônia | Poço dos Leões, na Savana | Vereda dos Buritis, no Cerrado |
| Adulto, sem a cauda | 1,9 m, 92 kg | 2,3 m, 193 kg | 1,4 m, 55 kg |
| Vida, mordida, garra | 240, 30, 20 | 460, 48, 32 | 150, 20, 14 |
| Corrida | 33 km/h | 36 km/h, com menos fôlego | 37 km/h |
| Caça | crocodilos de até 2,75 m | gazelas e crocodilos de até 3,6 m | preás, veados e crocodilos de até 1,75 m |
| Vida social | só, em casal ou em bando | bando | só ou em casal |
| Voz | esturro | rugido | grito |

As seis fases valem para os três:

| Fase | Pontos | Tamanho | O que muda |
|---|---|---|---|
| Filhote | 0 | 36% do adulto | a mãe protege, o pai traz comida; treine com sapos |
| Juvenil | 40 | 55% | caça bichos pequenos |
| Jovem | 110 | 73% | deixa a mãe |
| Sub-adulto | 230 | 89% | caça filhotes de crocodilo, gazelas e veados |
| Adulto | 420 | 100% | use a voz para achar um par e fazer a toca |
| Alfa | 800 | 109% e 20% mais dano | use a voz para reunir um bando e dar ordens |

- **Fome e sede** baixam o tempo todo. Um sapo enche um filhote, mas mal engana a fome de um adulto.
- **Caçar a manada**: chegue agachado. De pé, gazelas e veados percebem você a mais de 20 m; agachado no capim, a uns 8 m. Corra e pule no fim, porque o fôlego acaba.
- **Toca**: com um par, ache um canto seco (da mata, do Cerrado ou da Savana) e use **Fazer toca**. Leve comida até 100% para nascer a cria, que cresce e fica salva.
- **Afiar as garras** em um tronco deixa os golpes 30% mais fortes por dois minutos e meio.

### Comandos do alfa

- **Caçar**: o grupo se espalha, procura presas e traz comida para você.
- **Patrulhar**: ronda o lugar onde você deu a ordem e afasta quem entrar.
- **Seguir**: anda com você e ajuda nas suas brigas.
- **Proteger**: fecha um anel em volta de você e enfrenta quem ameaçar.

### Família

1. Os dias pares são de **acasalamento** (aparece ao lado do relógio). Já adulto, **ruja**: uma fêmea da sua espécie que ouvir (até 230 m) responde e vem até você. Fique por perto até formar o par.
2. Em terra seca e plana, perto da água, use **Fazer ninho** (Asiático e Pampa: **Escavar ninho**).
3. Cace, use **Pegar** e depois **Pôr no ninho**. A fêmea fica guardando os ovos enquanto você caça.
4. Em 100% nasce um filhote, que cresce e fica salvo. Enquanto é pequeno, ele fica com a mãe; de juvenil em diante, segue você. Leve comida para ele com **Dar ao filhote**.
5. **Vigie os ovos.** São seis. Um ladrão leva até dois por visita e foge se você, seu par ou outro animal grande chegar.

| Missão | Moedas |
|---|---|
| Fôlego de crocodilo: 20 segundos debaixo d'água | 50 |
| Banho de sol: 15 segundos deitado em terra firme | 60 |
| Deixar de ser filhote: chegar à fase Jovem | 100 |
| Reconhecer as águas: visitar 4 águas diferentes | 100 |
| Primeira noite: sobreviver das 18h às 6h | 120 |
| Caçador do rio: abater um Mawsonia e comer 3 pedaços | 150 |
| Alfa: liderar 2 crocodilos | 150 |
| Boca cheia, coração também: dar comida a um filhote | 120 |
| Chamado da natureza: atrair uma fêmea e formar um par | 120 |
| Ladrão de ovos: pegar um ovo do ninho de outra espécie | 90 |
| Nova geração: alimentar o seu ninho até 100% | 250 |
| Nove mundos: conhecer os nove biomas | 300 |
| Olho da tempestade: 60 segundos ao ar livre na tempestade | 120 |
| A boca do Gargantula: chegar à borda da cratera | 300 |
| O brigão do fundo: derrotar um Dangion | 300 |
| Rainha da mata: derrotar uma onça-pintada | 250 |
| Na pele da onça: viver um dia inteiro como onça-pintada, na Sobrevivência | 150 |
| A fuga da manada: com um felino, abater 3 gazelas ou veados | 150 |
| O rei da Savana: viver um dia inteiro como leão, na Sobrevivência | 150 |
| Sombra do Cerrado: viver um dia inteiro como onça-parda, na Sobrevivência | 150 |
| Encontro no capim: derrotar uma onça-parda | 200 |
| Coroa disputada: derrotar um leão-africano | 400 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |
| Senhor do mar: derrotar o Tubarão-amarelo | 500, além das 1.000 da vitória |

Cada fase nova também rende de 30 a 70 moedas, cada filhote de crocodilo nascido, 40, e cada cria de felino, 100. No Roleplay não se ganham moedas nem missões.

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Animal | Cores (50 moedas) | Especiais (350 moedas) |
|---|---|---|
| Do-sul | Melânico, Malhado, Esmeralda, Camuflado, **Geada** | Galáxia |
| Couraçado | Albino, Tigrado, Cobre, Turquesa, **Recife** | Trovão |
| Asiático | Verde musgo, Acinzentado, Pérola, Zebrado, **Ametista** | **Dragão de Jade** |
| Pampa | Amarelo-dourado, Marrom escuro, Onça, Rubi, **Pôr do sol** | **Boitatá** |
| Austríaco | Verde claro, Alpino, Prata | Magma |
| Rhinosaurus | Listrado, Amarelo imponente, Coral | Ossos |
| Haurosaurus | Cinza, Negro, Azul marinho, Pantera | Shadow |
| Caravela-do-sul | Mar profundo, **Tubarão-amarelo** | Fantasma, **Iara** |
| Mortheiro | Titânio, Sangue ancestral, Abissal | **Gargantula** |
| Onça-pintada | **Pantera-negra**, **Nevada**, **Canela**, **Tigrada** | **Scar** |
| Leão-africano | **Leão-branco**, **Juba-negra**, **Sol nascente** | |
| Onça-parda | **Prateada**, **Marfim**, **Pintada de filhote** | |

Em negrito, as da 1.0 em diante. No Roleplay, todas podem ser experimentadas de graça.

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. A água nova existe nas três: na Baixa, a imagem é desenhada em 480 linhas para compensar; na Alta, em até 1.440, com HDR. O jogo escolhe uma ao abrir e, com
**Ajuste automático** ligado, reduz a resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.
A Alta foi pensada para computador ou celular topo de linha.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite ver cada fase da vida, girar qualquer articulação e testar cada animação isolada: 20 dos crocodilos, mais o golpe de garras e a
escavação nas espécies que os têm, 24 de cada felino, 10 do Tubarão-amarelo e do Dangion e 9 dos peixes menores.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural, física e corpo mole
  js/fauna/             IA (juizo.js: quem enfrenta quem), crocodilos, felinos e tocas, manadas, gigantes, cardumes, ninhos, navegação
  js/jogo/              crescimento, sangramento, sobrevivência, família, nascimento, vida dos felinos, peixes jogáveis e missões
  js/mundo/             relevo e biomas, vegetação, água e ondas, céu, clima, precipitação, vulcão, relógio, partículas, detalhes
  js/graficos/          atmosfera, acabamento HDR e visão noturna
  js/interface/         telas, mapa e visualizador 3D
  js/nucleo/            entrada, câmera, qualidade, carregamento
  js/diagnostico/       modo diagnóstico
assets/               GLBs preparados e texturas
vendor/three/         Three.js r170 (licença MIT)
servidor.js           servidor local sem dependências
tools/rig/            refaz o esqueleto a partir dos GLBs originais
tools/texturas/       refaz as texturas
tools/arquivo-unico.mjs  gera dist/survival-animals-offline.html
```

## Limitações conhecidas

- O relógio recomeça às 6:00 a cada partida; a fase, a comida e os dias vividos ficam salvos.
- As missões não se repetem.
- Quem está longe de você é simulado de forma simplificada: caça, briga e cuida dos filhotes sem animação, e parte da rotina é resumida em números.
- Na Sobrevivência o animal do jogador é sempre macho. Só a leoa tem corpo diferente do macho; nas outras espécies a fêmea muda no tamanho e aparece identificada na placa.
- Gazelas, veados e preás são modelados por código, com malha simples: não têm o acabamento dos animais que vieram em GLB. Abatidos, caem de lado, sem corpo mole.
- O pescoço da leoa e dos filhotes é calculado, não esculpido: de muito perto, a pele ali é mais lisa que no resto do corpo.
- A textura do leão recebeu um ganho de brilho de 55% para não ficar escura na luz do jogo.
- Os felinos não sobem em árvores nem lutam dentro da água funda.
- O Tubarão-amarelo e o Dangion só são jogáveis no Roleplay, sem crescimento nem família. Mawsonia, Kalawi e os bichos pequenos não são jogáveis.
- No Roleplay, o personagem não ganha moedas nem missões, e a partida não fica salva (só as últimas escolhas da tela de criação).
- As vozes dos felinos são sintetizadas, não gravadas de animais.
- O nível da água muda em todo o mapa ao mesmo tempo, inclusive no mar. A correnteza tem força própria em cada trecho do rio, mas não cava as margens.
- A neve cobre o chão e as plantas, mas não se acumula em altura nem congela a água.
- A lava é desenhada sobre a encosta: não constrói terreno novo.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Correndo em terreno muito inclinado, a pata apoiada ainda pode ceder um pouco.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras, cupinzeiros e troncos caídos têm.

## Créditos

Crocodilos, Mawsonia, onça-pintada, leão, onça-parda, Tubarão-amarelo e Dangion: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT.
Texturas, vegetação, céu e sons são gerados por código deste projeto, sem arquivos de terceiros.
