# Crocodile Simulator · ALPHA 0.3

Simulação experimental de crocodilo em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Os seis modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.
O peixe Kalawi foi modelado por código, porque nenhum GLB dele foi fornecido.

## Novidades da 0.3

- **Crocodilo-pampa (4,4 m)**: vive em grupo, caça e toma sol junto. São 3 na qualidade Baixa, 4 na Média e 5 na Alta, contando o dominante. O dominante chega a 4,7 m.
- **Crocodilo-austríaco (6,3 m)**: gigante pré-histórico, pesado e ágil. O dominante chega a 6,6 m e é ainda mais rápido.
- **Kalawi**: peixe de cardume com cerca de 60 cm; alguns chegam a 1,1 m. Os pequenos são engolidos inteiros.
- **Loja de skins**: cinco cores, 50 moedas cada, com prévia no próprio animal.

## Jogar no Android

**Sem instalar nada (arquivo único)**

1. Copie `dist/crocodile-simulator-offline.html` para o celular.
2. No gerenciador de arquivos, toque nele e escolha **Chrome**.
3. Toque em **Entrar no pantanal** e use o celular na horizontal. Não precisa de internet.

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
| Trocar câmera | Câmera | `C` |
| Missões | tocar no painel da missão | `M` |
| Esconder a interface | pausa → Ocultar interface (o ícone de olho traz de volta) | `H` |
| Pausar | botão de pausa | `Esc` ou `P` |

Câmeras: perseguição, rasante, frontal, aérea e cinematográfica (sem interface).
No computador, prefira `Q` a `Ctrl`: `Ctrl+W` pode fechar a aba; o jogo pede confirmação antes.

## Como funciona

- **HP** volta aos poucos depois de 8 segundos sem levar dano; deitado ao sol, volta mais rápido. Cada pedaço de Mawsonia devolve 12%, e um Kalawi, 5%.
- **Território**: um dominante avisa por alguns segundos antes de atacar. Sair da área encerra a briga.
- **Caça**: o Mawsonia percebe quem chega depressa. Aproxime-se devagar e mergulhado, e use Impulso só no final.
- **Derrota**: você volta à margem inicial sem perder moedas nem missões.

| Missão | Moedas |
|---|---|
| Fôlego de crocodilo: 20 segundos debaixo d'água | 50 |
| Banho de sol: 15 segundos deitado em terra firme | 60 |
| Reconhecer as águas: visitar 4 águas diferentes | 100 |
| Caçador do rio: abater um Mawsonia e comer 3 pedaços | 150 |
| Rei do pedaço: derrotar um crocodilo dominante | 300 |

## Loja de skins

No menu inicial ou na pausa. Tocar em uma cor mostra o resultado no animal; comprar já coloca a cor em uso.

| Crocodilo | Cores (50 moedas cada) |
|---|---|
| Asiático | Verde musgo, Acinzentado |
| Pampa | Amarelo-dourado, Marrom escuro |
| Austríaco | Verde claro |

As cinco missões rendem 660 moedas, o bastante para as cinco skins.

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. O jogo escolhe uma ao abrir e, com **Ajuste automático** ligado, reduz a
resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite girar qualquer articulação e testar cada animação isolada: 15 dos crocodilos e 9 dos peixes.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural e física
  js/fauna/             IA dos crocodilos, peixes, navegação e territórios
  js/jogo/              vida do jogador e missões
  js/mundo/             relevo, vegetação, água, céu, partículas, colisão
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

- Sentinela do Pântano e Crocodilo Couraçado ainda não têm skins.
- As missões não se repetem: depois das cinco, não há outra fonte de moedas.
- Mawsonia e Kalawi são presas e aparecem no diagnóstico, mas não são jogáveis.
- O jogador ainda não pode liderar um grupo.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Em terreno muito inclinado, a pata apoiada ainda pode escorregar alguns centímetros.
- A água não corre: as ondas reagem aos animais, mas não há correnteza.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras e troncos caídos têm.

## Créditos

Crocodilos e Mawsonia: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT. Texturas, vegetação, céu e sons são
gerados por código deste projeto, sem arquivos de terceiros.
