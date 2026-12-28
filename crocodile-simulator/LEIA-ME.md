# Crocodile Simulator · ALPHA 0.7

Simulação experimental de crocodilo em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Os onze modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi foi modelado por código, porque nenhum GLB dele foi fornecido.

## Novidades da 0.7

- **Mapa de 750 × 750 m** (antes, 480 × 480 m): 2,4 vezes a área, com três rios e 27 águas com nome.
- **Três biomas novos**: **Floresta Amazônica** (sumaúmas, igapó e água preta), **Caatinga** (mandacarus, lajedos e açudes) e **Litoral** (dunas, coqueiros, praia e mar com arrebentação).
- **Onça-pintada**: caça na mata presas pequenas e médias (até cerca de 2,7 m). Espreita agachada, congela quando a presa olha, dá o bote e recua dos grandes. **Mordida: 30 de dano. Pulo com garra: 20.** Também anda, trota, galopa, bebe, come, descansa, dorme, se lambe, nada e esturra.
- **88 crocodilos ou mais em qualquer qualidade** (até 110 na Alta), espalhados por todos os biomas.
- **Mesma espécie não ataca filhotes e jovens**: adultos poupam, adotam, formam grupo e defendem. Quem adotou ou alimentou você continua amigo depois que você cresce, e um não fere o outro.
- **12 skins novas**: três do Mortheiro, sete de outras espécies e duas especiais (Galáxia e Trovão).
- **Corrigido**: um Mortheiro adulto ameaçava o filhote que ele mesmo tinha alimentado; o aviso no topo cobria a placa de um animal.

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
| Morder | Morder | clique esquerdo ou `F` |
| Comer | o botão Morder vira **Comer** perto de comida | clique esquerdo ou `F` |
| Pegar, largar, fazer ninho, roubar ovo | botão do momento, no centro | `G` |
| Golpe de garras | Garras (só Austríaco, Couraçado e Asiático) | `V` |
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

- **Comer**: chegue perto da carcaça e use Comer. O animal repete sozinho até encher a barriga; andar interrompe.
- **Comida**: comer enche a barra, cura e dá pontos de crescimento. Vazia, o HP começa a cair.
- **Calor**: o sol em terra aquece; água e noite esfriam. Com frio, você fica lento e quase não se recupera.
- **Derrota**: você volta à margem na mesma fase, sem o que tinha juntado nela. Moedas, skins e missões continuam.
- **Carregar**: presas de até 62% do seu tamanho cabem na boca; quanto maior, mais lento você anda. Os alfas são 10 cm maiores que os adultos.
- **Garras**: golpe largo, de lado ou de frente. Tira menos vida que a mordida, mas acerta dois rivais e causa sangramento.
- **Rugido**: afasta os mais fracos, provoca os mais fortes e chama o grupo. Adulto, perto de solitários da sua espécie, forma o seu grupo. Perto de outro alfa calmo, forma uma aliança entre os grupos. Como alfa, o rugido lança o grupo sobre o rival mais próximo. Filhote, juvenil ou jovem pia: um adulto da espécie o adota, traz comida e o defende.
- **Território**: vencer um dominante a partir da fase sub-adulto dá a água dele a você e 10 moedas por dia.
- **Esconder-se**: parado, submerso ou no escuro, você é visto de mais perto.
- **Onça**: um aviso aparece quando ela começa a observar você. Vá para a água funda: ela não entra atrás. Adulta contra adulto, ela recua ferida; abatida, serve de alimento.
- **Caça**: peixes, sapos e garças percebem quem chega depressa. Aproxime-se devagar.

### Família

1. Os dias pares são de **acasalamento** (aparece ao lado do relógio). Já adulto, **ruja**: uma fêmea da sua espécie que ouvir (até 230 m) responde e vem até você; a seta mostra onde ela está. Você também pode ir atrás de uma e usar **Cortejar**. Fique por perto até formar o par.
2. Em terra seca e plana, perto da água, use **Fazer ninho** (Asiático e Pampa: **Escavar ninho**).
3. Cace, use **Pegar** e depois **Pôr no ninho**. Espécies maiores precisam de presas maiores; nenhuma presa vale mais de 40%. O par também ajuda.
4. Em 100% nasce um filhote, que entra no grupo, segue você, cresce e fica salvo. Leve comida para ele com **Dar ao filhote**.
5. **Vigie os ovos.** São seis. Um ladrão leva até dois por visita e foge se você, seu par ou outro animal grande chegar. Sem ovos, o ninho se perde e é preciso começar outro.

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
| Seis mundos: conhecer os seis biomas | 200 |
| Rainha da mata: derrotar uma onça-pintada | 250 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |

Cada fase nova também rende de 30 a 70 moedas, e cada filhote nascido, 40.

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Crocodilo | Cores (50 moedas) | Especiais (350 moedas) |
|---|---|---|
| Do-sul | Melânico, Malhado, Esmeralda, Camuflado | Galáxia |
| Couraçado | Albino, Tigrado, Cobre, Turquesa | Trovão |
| Asiático | Verde musgo, Acinzentado, Pérola, Zebrado | |
| Pampa | Amarelo-dourado, Marrom escuro, Onça, Rubi | |
| Austríaco | Verde claro, Alpino, Prata | Magma |
| Rhinosaurus | Listrado, Amarelo imponente, Coral | Ossos |
| Haurosaurus | Cinza, Negro, Azul marinho, Pantera | Shadow |
| Caravela-do-sul | Mar profundo | Fantasma |
| Mortheiro | Titânio, Sangue ancestral, Abissal | |

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. O jogo escolhe uma ao abrir e, com **Ajuste automático** ligado, reduz a
resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite ver cada fase da vida, girar qualquer articulação e testar cada animação isolada: 20 dos crocodilos (inclui comer, giro da morte e presa na boca), mais o golpe de garras e a escavação nas espécies que os têm, 19 da onça e 9 dos peixes.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural, física e corpo mole (os peixes têm o seu em js/fauna)
  js/fauna/             IA dos crocodilos, peixes, bichos pequenos, boca, ninhos, navegação e territórios
  js/jogo/              crescimento, sobrevivência, família e missões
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
- Quem está longe de você é simulado de forma simplificada: caça, briga e cuida dos filhotes sem animação, e parte da pesca é resumida em números.
- O jogador é sempre macho; as fêmeas têm o mesmo corpo dos machos e aparecem identificadas na placa.
- A toca é uma escavação na superfície: ninguém entra nela.
- Mawsonia, Kalawi, a onça e os bichos pequenos não são jogáveis.
- A onça não sobe em árvores nem ataca dentro da água funda.
- O mar vai até a borda do mapa: não há ilhas nem animais marinhos próprios.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Correndo em terreno muito inclinado, a pata apoiada ainda pode ceder um pouco.
- A água não corre e a maré do manguezal não sobe nem desce.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras, cupinzeiros e troncos caídos têm.

## Créditos

Crocodilos, Mawsonia e onça: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT. Texturas, vegetação, céu e sons são
gerados por código deste projeto, sem arquivos de terceiros.
