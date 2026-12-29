# Survival Animals 1.4

Simulador 3D de sobrevivência animal em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Antes se chamava *Crocodile Simulator*. O progresso salvo nas versões anteriores continua valendo.

Os dezessete modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi, os cardumes do mar, as gazelas, os veados e os bichos pequenos foram modelados por código, porque não há GLB deles.

## Novidades da 1.4: o segredo do Gargantula

- **Orodormeu Giganteus**, o maior animal do jogo. Mora em uma das três caldeiras do vulcão Gargantula, sorteada a cada vida. Mede 16 m como adulto, 17 m como alfa e 20 m como dominante, pesa 30 toneladas, tem 2.500 de vida, tira até 350 e abre o maior sangramento do jogo.
- **Esqueleto e animações dele feitos do zero**: o GLB chegou sem ossos; ganhou 57. Ele anda como um tanque: uma pata por vez, com o chão tremendo a cada passo. Ataca com mordida, pisão e rabada, e não foge de ninguém.
- **Easter egg**: perto do vulcão, o chão treme e há pegadas de mais de um metro. Encontrá-lo vale 500 moedas e libera o Orodormeu no Roleplay; derrotá-lo vale 2.000.
- **Doze skins**: cinco comuns (50 moedas), quatro especiais (350) e, pela primeira vez, três **secretas** (700): Aurora, Opala Real e Fênix.
- **Mundo novo a cada vida**: ao começar uma vida, o jogo sorteia de novo onde você nasce, quem é dono de cada água, os grupos, os bandos, as alcateias, as manadas, o clima e a caldeira do Orodormeu. O lugar de nascimento e a caldeira nunca são os da vida anterior. Continuar uma vida mantém o mundo dela.
- **Nova vida em outro mundo** também na tela de derrota.
- **Lobo e onça-parda mais vivos**: o corpo se inclina ao arrancar, frear e virar; a cabeça fica firme na corrida; as patas escorregam bem menos; a cauda tem peso e não atravessa o chão. Os dois agora se espreguiçam, bocejam e se coçam.
- **Três plantas novas**: jacarandá-roxo, bambu-gigante (em touceiras) e bananeira-brava.
- **Cenário com mais vida**: borboletas, tapetes de pétalas, trilhas de formigas-cortadeiras carregando folhas, orelhas-de-pau nos troncos, conchas e estrelas-do-mar na praia, araras e urubus no céu, colunas de basalto e fendas em brasa nas caldeiras.

## Novidades da 1.3: a alcateia e o abismo

- **Lobo-cinzento**, com animações próprias, alcateias de mais de 20 lobos, três skins e cinco missões.
- **Litoral abissal**: planície a mais de 1.000 m (ponto mais fundo: 1.145 m), tubarões-amarelos do abismo, vida que brilha no escuro e **pressão da água**, que sobe uma atmosfera a cada 10 metros.
- **Mais leões e onças-pardas**, leão com as pernas retas e animações dos felinos revisadas.

## Jogar no Android

**Sem instalar nada (arquivo único)**

1. Copie para o celular o arquivo offline (`survival-animals-1.4-offline.html`). Para refazê-lo a partir do código: `node tools/arquivo-unico.mjs`, que grava em `dist/`.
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
| Golpe de garras | Garras (felinos, Austríaco, Couraçado e Asiático); Dentada no lobo | `V` |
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

**Como lobo:** igual aos felinos, com **Dentada** no lugar das garras. **Uivar** (`R`) chama a alcateia quando você é alfa, e no Roleplay os gestos são farejar, cavar, sacudir-se e chamar para brincar.

**Como Orodormeu (Roleplay, depois de encontrado):** é lento para virar e para arrancar; planeje o golpe. **Morder** alcança quem está na frente, **Garras** dá o pisão, que acerta todos em volta da pata, e a rabada varre quem está atrás.

**Como Tubarão-amarelo ou Dangion (Roleplay):** Subir e Descer controlam a profundidade; segurando Descer, o mergulho embala. Impulso acelera e o gesto Saltar da água precisa de velocidade perto da superfície.

## Como funciona

| Fase | Pontos | Tamanho | O que muda |
|---|---|---|---|
| Filhote | 0 | 24% do adulto | come lambaris, sapos e caranguejos; é presa de adultos famintos |
| Juvenil | 40 | 40% | já caça Kalawis |
| Jovem | 110 | 58% | enfrenta Mawsonias |
| Sub-adulto | 230 | 78% | os donos de cada água passam a notar você |
| Adulto | 420 | 100% | pode liderar um grupo |
| Dominante | 800 | +30 cm e mais robusto (Mortheiro: +1,5 m; Orodormeu: +4 m) | mais vida e dano, e o rugido intimida |

- **Crescer**: o corpo cresce sem parar entre uma fase e outra. No modo com o tempo, bem alimentado e aquecido, são cerca de 4 dias de jogo até adulto; comer acelera. No modo só comendo, cada refeição vale 35% mais.
- **Comer**: chegue perto da carcaça e use Comer. O animal repete sozinho até encher a barriga; andar interrompe.
- **Comida**: comer enche a barra, cura e dá pontos de crescimento. Vazia, o HP começa a cair.
- **Calor**: o sol em terra aquece; água, noite, chuva e neve esfriam. Com frio, você fica lento e quase não se recupera.
- **Território alheio**: um aviso de boca aberta quer dizer *afaste-se*. Quem recua não é perseguido.
- **Sangramento**: leve, moderado ou grave, ao lado da vida. Parado ou deitado ele estanca; correndo, dura três vezes mais. Enquanto sangra, você não se cura.
- **Derrota**: você volta à margem na mesma fase, sem o que tinha juntado nela, ou começa uma nova vida em outro mundo. Moedas, skins e missões continuam.
- **Nova vida**: nas configurações (*Nova vida: filhote em outro mundo*) ou na tela de derrota. Cada espécie tem a sua vida e o seu mundo. No Roleplay, cada partida é um mundo novo.
- **Carregar**: presas de até 62% do seu tamanho cabem na boca; quanto maior, mais lento você anda.
- **Garras**: golpe largo, de lado ou de frente. Tira menos vida que a mordida, mas acerta dois rivais e abre feridas maiores.
- **Rugido**: afasta os mais fracos, provoca os donos de território e chama o grupo. Adulto, perto de solitários da sua espécie, forma o seu grupo. Perto de outro alfa calmo, forma uma aliança. Filhote, juvenil ou jovem pia: um adulto da espécie o adota, traz comida e o defende.
- **Conquista**: vencer um dominante a partir da fase sub-adulto dá a água dele a você e 10 moedas por dia.
- **Esconder-se**: parado, submerso, entre as plantas (enquanto você é pequeno) ou no escuro, você é visto de mais perto.
- **Mar**: a correnteza puxa, a ressaca levanta. O Tubarão-amarelo não entra em água com menos de 2,5 m.
- **Pressão**: aparece embaixo do oxigênio quando você mergulha. A marca branca é o limite do seu corpo, que cresce com o tamanho. A partir dela a tela escurece, o nado pesa e a vida cai cada vez mais depressa: suba.
- **Vulcão**: a lava queima, as pedras em brasa ferem quem está perto da queda e os crocodilos deixam a ilha durante a erupção.
- **Felinos**: um aviso aparece quando um deles começa a observar você. Vá para a água funda: eles não entram atrás.

### Quanto cada um aguenta de profundidade (adulto)

| Animal | Limite | Pressão no limite |
|---|---|---|
| Couraçado, Pampa, Do-sul | 42 a 46 m | 5 a 6 atm |
| Austríaco, Rhinosaurus, Haurosaurus | 50 a 66 m | 6 a 8 atm |
| Asiático | 70 m | 8 atm |
| Caravela-do-sul | 110 m | 12 atm |
| Mortheiro | 130 m | 14 atm |
| Dangion | 260 m | 27 atm |
| Tubarão-amarelo | mais fundo que o mapa | 115 atm no ponto mais fundo |

### Felinos e lobo

| | Onça-pintada | Leão-africano | Onça-parda | Lobo-cinzento |
|---|---|---|---|---|
| Casa (a água muda a cada vida) | Amazônia | Savana | Cerrado | Serra das Araucárias |
| Adulto, sem a cauda | 1,9 m, 92 kg | 2,3 m, 193 kg | 1,4 m, 55 kg | 1,3 m, 55 kg |
| Vida, mordida, garra | 240, 30, 20 | 460, 48, 32 | 150, 20, 14 | 135, 21, 13 |
| Corrida | 33 km/h | 36 km/h, com menos fôlego | 37 km/h | 41 km/h, com muito fôlego |
| Caça | crocodilos de até 2,75 m | gazelas e crocodilos de até 3,6 m | preás, veados e crocodilos de até 1,75 m | veados e crocodilos de até 2 m; em alcateia, muito maiores |
| Vida social | só, em casal ou em bando | bando | só ou em casal | alcateia |
| Voz | esturro | rugido | grito | uivo |

As seis fases valem para os quatro:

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
- **Alcateia**: como lobo alfa, uive e espere os lobos chegarem; uive de novo até completar. A alcateia fica salva com a sua vida.
- **Afiar as garras** em um tronco deixa os golpes dos felinos 30% mais fortes por dois minutos e meio.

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
| Filho da Serra: viver um dia inteiro como lobo, na Sobrevivência | 150 |
| A grande alcateia: com um lobo alfa, reunir 20 lobos | 500 |
| Olhos na neblina: derrotar um lobo | 250 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |
| O peso do mar: com um crocodilo, mergulhar a 40 m e voltar vivo | 250 |
| O fim da luz: com o Tubarão-amarelo, no Roleplay, descer a mais de 1.000 m | 400 |
| Senhor do mar: derrotar o Tubarão-amarelo | 500, além das 1.000 da vitória |

Cada fase nova também rende de 30 a 70 moedas, cada filhote de crocodilo nascido, 40, e cada cria de felino, 100. No Roleplay não se ganham moedas nem missões, com uma exceção: O fim da luz.

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Animal | Cores (50 moedas) | Especiais (350 moedas) | Secretas (700 moedas) |
|---|---|---|---|
| Do-sul | Melânico, Malhado, Esmeralda, Camuflado, Geada | Galáxia | **Aurora** |
| Couraçado | Albino, Tigrado, Cobre, Turquesa, Recife | Trovão |  |
| Asiático | Verde musgo, Acinzentado, Pérola, Zebrado, Ametista | Dragão de Jade |  |
| Pampa | Amarelo-dourado, Marrom escuro, Onça, Rubi, Pôr do sol | Boitatá |  |
| Austríaco | Verde claro, Alpino, Prata, **Sucuri** | Magma, **Vitral** |  |
| Rhinosaurus | Listrado, Amarelo imponente, Coral, **Ferrugem** | Ossos |  |
| Haurosaurus | Cinza, Negro, Azul marinho, Pantera | Shadow |  |
| Caravela-do-sul | Mar profundo, Tubarão-amarelo, **Arara** | Fantasma, Iara |  |
| Mortheiro | Titânio, Sangue ancestral, Abissal | Gargantula | **Opala Real** |
| Onça-pintada | Pantera-negra, Nevada, Canela, Tigrada | Scar | **Fênix** |
| Leão-africano | Leão-branco, Juba-negra, Sol nascente | **Leão de Nemeia** |  |
| Onça-parda | Prateada, Marfim, Pintada de filhote, **Rajada** | **Constelação** |  |
| Lobo | Ártico, Lobo-negro, Rubro, **Raposo** | **Fenrir** |  |

Em negrito, as da 1.4. O Orodormeu não tem skins. No Roleplay, todas podem ser experimentadas de graça.

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. A água nova existe nas três: na Baixa, a imagem é desenhada em 480 linhas para compensar; na Alta, em até 1.440, com HDR. O jogo escolhe uma ao abrir e, com
**Ajuste automático** ligado, reduz a resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.
A Alta foi pensada para computador ou celular topo de linha.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite ver cada fase da vida, girar qualquer articulação e testar cada animação isolada: 20 dos crocodilos, mais o golpe de garras e a
escavação nas espécies que os têm, 27 de cada felino, 33 do lobo, 10 do Tubarão-amarelo e do Dangion e 9 dos peixes menores.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural, física e corpo mole
  js/fauna/             IA (juizo.js: quem enfrenta quem), crocodilos, felinos, lobos (lobo_anim.js), Orodormeu (titan.js), sorteio do mundo (elenco.js) e tocas, manadas, gigantes, cardumes, ninhos, navegação
  js/jogo/              crescimento, sangramento, sobrevivência, família, nascimento, vida das feras, peixes jogáveis, pressão da água e missões
  js/mundo/             relevo e biomas, vegetação, água e ondas, céu, clima, precipitação, vulcão, relógio, partículas, detalhes, mar profundo (abismo.js), caldeiras (covil.js), bichos e detalhes miúdos (miudezas.js)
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

- **Textura do lobo:** o GLB recebido tem dois trechos zerados, um de 2,5 MB na imagem de cor e outro de 0,4 MB na de relevo. O que chegou inteiro, 42% da pele (focinho, orelhas, um olho, parte do pescoço e do tronco), é original; 16% foi copiado do lado oposto do corpo e o resto foi reconstruído com as cores vizinhas e o pelo do próprio modelo (`tools/rig/conserta.py`). Com o arquivo íntegro, a mesma ferramenta usa a textura completa.
- A cauda do lobo veio esculpida colada às pernas; foi separada e fechada por código.
- Sem visão especial, o fundo do mar é escuro de propósito. A luz que se vê lá é um recurso do jogo, não uma simulação óptica.
- O paredão submarino é mais íngreme que um talude real: são cerca de 1.000 m de queda em pouco mais de 200 m.
- O relógio recomeça às 6:00 a cada partida; a fase, a comida e os dias vividos ficam salvos.
- As missões não se repetem.
- As vidas começadas antes da 1.4 continuam na água de sempre (Poço da Ilha), com os outros animais sorteados.
- O mapa é o mesmo em todas as vidas; o que muda é quem mora em cada lugar, onde você nasce e o clima.
- A pata dianteira esquerda do Orodormeu veio esculpida dobrada para trás no GLB; o jogo corrige a pisada, não a escultura.
- Quem está longe de você é simulado de forma simplificada: caça, briga e cuida dos filhotes sem animação, e parte da rotina é resumida em números.
- Na Sobrevivência o animal do jogador é sempre macho. Só a leoa tem corpo diferente do macho; nas outras espécies a fêmea muda no tamanho e aparece identificada na placa.
- Gazelas, veados e preás são modelados por código, com malha simples: não têm o acabamento dos animais que vieram em GLB. Abatidos, caem de lado, sem corpo mole.
- O pescoço da leoa e dos filhotes é calculado, não esculpido: de muito perto, a pele ali é mais lisa que no resto do corpo.
- A textura do leão recebeu um ganho de brilho de 55% para não ficar escura na luz do jogo.
- Os felinos e o lobo não sobem em árvores nem lutam dentro da água funda.
- O Tubarão-amarelo e o Dangion só são jogáveis no Roleplay, sem crescimento nem família. Mawsonia, Kalawi e os bichos pequenos não são jogáveis.
- No Roleplay, o personagem não ganha moedas nem missões (só O fim da luz conta), e a partida não fica salva (só as últimas escolhas da tela de criação).
- As vozes dos felinos e do lobo são sintetizadas, não gravadas de animais.
- O nível da água muda em todo o mapa ao mesmo tempo, inclusive no mar. A correnteza tem força própria em cada trecho do rio, mas não cava as margens.
- A neve cobre o chão e as plantas, mas não se acumula em altura nem congela a água.
- A lava é desenhada sobre a encosta: não constrói terreno novo.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Correndo em terreno muito inclinado, a pata apoiada ainda pode ceder um pouco.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras, cupinzeiros e troncos caídos têm.

## Créditos

Crocodilos, Mawsonia, onça-pintada, leão, onça-parda, lobo, Tubarão-amarelo e Dangion: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT.
Texturas, vegetação, céu e sons são gerados por código deste projeto, sem arquivos de terceiros.
