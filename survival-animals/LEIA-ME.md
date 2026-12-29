# Survival Animals 1.0

Simulador 3D de sobrevivência animal em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Antes se chamava *Crocodile Simulator*. O progresso salvo nas versões anteriores continua valendo.

Os treze modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi, os cardumes do mar e os bichos pequenos foram modelados por código, porque não há GLB deles.

## Novidades da 1.0

- **IA justa e mais parecida com a realidade.** Só o dono da água se importa com quem passa. Ele observa, mede o tamanho do estranho, avisa, faz uma investida de aviso e só então ataca, e só se tiver boa chance. Diante de alguém bem maior ou mais forte, sai do caminho. Contra o jogador vale um rival (ou uma família) por vez, com um tempo de sossego depois de cada encontro.
- **Perseguição refeita.** O perseguidor antecipa o seu caminho, tem fôlego curto, perde você de vista se você se esconder, procura no último lugar e desiste. Uma seta em volta do centro da tela mostra quem está de olho em você.
- **Litoral vivo e mapa maior**: 1.290 × 750 m (antes, 750 × 750 m), com arquipélago, recife de corais, mar aberto e fossa.
- **Tubarão-amarelo**: 10 m e 9 toneladas, na Fossa do Amarelo. Sente sangue de longe, cerca, dá o bote e volta. **Derrotá-lo vale 1.000 moedas.**
- **Dangion**: peixe robusto de 3 a 5 m, no mar e nos rios fundos. Avisa, ataca e, quando percebe que vai perder, foge para o ponto mais distante que alcançar.
- **Cardumes do mar**: sardinhas, tainhas, budiões, xaréus e arraias, além de Kalawis e Mawsonias também no litoral.
- **Dois biomas novos**: **Serra das Araucárias** (pinhais, lagoas frias, geada) e **Terras de Gargantula** (cinza, rocha negra e a Lagoa Fervente).
- **Gargantula**, o vulcão: 132 m de altura, com lago de lava. **Entra em erupção nos dias 3, 9, 13, 16 e 24** (ciclo de 30 dias): tremores, coluna de cinza, fonte de lava, correntes até o mar e pedras em brasa.
- **Clima**: ensolarado, nublado, chuva, tempestade forte com raios, neve e calor intenso com seca. Na seca, o nível dos rios baixa mais de 1 m e parte do leito fica à mostra. A previsão aparece no mapa.
- **Água refeita**: ondas do mar com a física real (ondas longas andam mais depressa), ondulação que freia no raso e reflete na margem, correnteza que leva quem nada, refração, espuma, anéis de chuva e lodo. Os animais sobem e se inclinam com as ondas.
- **Nascimento**: na primeira vida de cada espécie, uma cena mostra o ovo rachando no ninho de um casal. Os pais ficam por perto: a mãe protege, o pai caça e traz comida.
- **Onças em casal**: a maioria vive só, mas há casais. Eles fazem uma toca e a alimentam até 100%, quando nasce o filhote. A fêmea cuida da cria; o macho caça e traz a comida. O mesmo vale para os grupos de crocodilos.
- **Um dia como onça (experimental)**: jogue do amanhecer ao anoitecer como o macho de um casal. Trote refeito, com as patas em pares diagonais e um instante de suspensão.
- **Sangramento novo**, para o jogador e a fauna: quem é maior abre feridas mais graves. Deixa rastro, atrai predadores e estanca com repouso.
- **Crescimento contínuo**, com a escolha entre crescer *com o tempo e comendo* ou *somente comendo* (em Configurações).
- **Nove skins**: cinco comuns e quatro especiais.
- **Gráfico Alto novo**: HDR, brilho, raios de sol, oclusão nos cantos, detalhe fino do chão e reflexo de alta definição.

## Jogar no Android

**Sem instalar nada (arquivo único)**

1. Copie para o celular o arquivo offline (`survival-animals-1.0-offline.html`). Para refazê-lo a partir do código: `node tools/arquivo-unico.mjs`, que grava em `dist/`.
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
| Golpe de garras | Garras (só Austríaco, Couraçado e Asiático) | `V` |
| Mergulhar | Mergulhar | `Ctrl` ou `Q` |
| Subir | Superfície | `Espaço` ou `E` |
| Rugir | Rugir | `R` |
| Visão noturna | Noturna | `N` |
| Mapa e previsão do tempo | botão de mapa | `M` |
| Trocar câmera | Câmera | `C` |
| Missões | tocar no painel da missão | `J` |
| Esconder a interface | pausa → Ocultar interface (o ícone de olho traz de volta) | `H` |
| Pausar | botão de pausa | `Esc` ou `P` |

Câmeras: perseguição, rasante, frontal, aérea e cinematográfica (sem interface).
No computador, prefira `Q` a `Ctrl`: `Ctrl+W` pode fechar a aba; o jogo pede confirmação antes.

**Como onça:** Morder ataca de perto, **Pular** (`V` ou `Espaço`) dá o salto com garras, **Agachar** (`Q`) esconde, e o botão do momento serve para pôr a comida na toca, arrancar um pedaço da carcaça, beber e descansar.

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
- **Onça**: um aviso aparece quando ela começa a observar você. Vá para a água funda: ela não entra atrás.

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
| Oito mundos: conhecer os oito biomas | 300 |
| Olho da tempestade: 60 segundos ao ar livre na tempestade | 120 |
| A boca do Gargantula: chegar à borda da cratera | 300 |
| O brigão do fundo: derrotar um Dangion | 300 |
| Rainha da mata: derrotar uma onça-pintada | 250 |
| Na pele da onça: jogar um dia de onça até o anoitecer | 150 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |
| Senhor do mar: derrotar o Tubarão-amarelo | 500, além das 1.000 da vitória |

Cada fase nova também rende de 30 a 70 moedas, e cada filhote nascido, 40.

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Crocodilo | Cores (50 moedas) | Especiais (350 moedas) |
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

Em negrito, as novas.

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. A água nova existe nas três: na Baixa, a imagem é desenhada em 480 linhas para compensar; na Alta, em até 1.440, com HDR. O jogo escolhe uma ao abrir e, com
**Ajuste automático** ligado, reduz a resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.
A Alta foi pensada para computador ou celular topo de linha.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite ver cada fase da vida, girar qualquer articulação e testar cada animação isolada: 20 dos crocodilos, mais o golpe de garras e a
escavação nas espécies que os têm, 19 da onça, 10 do Tubarão-amarelo e do Dangion e 9 dos peixes menores.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural, física e corpo mole
  js/fauna/             IA (juizo.js: quem enfrenta quem), crocodilos, onças e tocas, gigantes, cardumes, ninhos, navegação
  js/jogo/              crescimento, sangramento, sobrevivência, família, nascimento, dia de onça e missões
  js/mundo/             relevo e biomas, vegetação, água e ondas, céu, clima, precipitação, vulcão, relógio, partículas
  js/graficos/          atmosfera, acabamento HDR e visão noturna
  js/interface/         telas e mapa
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
- O jogador é sempre macho; as fêmeas têm o mesmo corpo dos machos e aparecem identificadas na placa.
- O dia de onça é experimental: um dia só, sem crescimento, sem skins e sem salvar no meio. A onça não sobe em árvores nem luta dentro da água funda.
- Mawsonia, Kalawi, Dangion, Tubarão-amarelo e os bichos pequenos não são jogáveis.
- O nível da água muda em todo o mapa ao mesmo tempo, inclusive no mar. A correnteza tem força própria em cada trecho do rio, mas não cava as margens.
- A neve cobre o chão e as plantas, mas não se acumula em altura nem congela a água.
- A lava é desenhada sobre a encosta: não constrói terreno novo.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Correndo em terreno muito inclinado, a pata apoiada ainda pode ceder um pouco.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras, cupinzeiros e troncos caídos têm.

## Créditos

Crocodilos, Mawsonia, onça, Tubarão-amarelo e Dangion: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT.
Texturas, vegetação, céu e sons são gerados por código deste projeto, sem arquivos de terceiros.
