# Crocodile Simulator · ALPHA 0.2

Simulação experimental de crocodilo em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Os quatro modelos GLB fornecidos foram mantidos na aparência original e receberam esqueletos próprios.

## Novidades da 0.2

- **Patas corrigidas**: não esticam mais ao nadar, andar ou correr. Joelhos, tornozelos e quadris ganharam ossos de dobra, e a perna nunca passa do próprio alcance.
- **Crocodilo-asiático (5,7 m)**, jogável, e **Mawsonia (2,5 m)**, o celacanto gigante que serve de presa.
- **Fauna com IA**: os crocodilos patrulham, formam grupos, tomam sol na margem, caçam, disputam território e fogem quando perdem.
- **Dominantes**: 30 cm maiores que o normal da espécie e visivelmente mais robustos. Avisam de boca aberta antes de atacar.
- **HP e combate**: a mordida fere, abate e come. Cabeça e pescoço recebem mais dano; a cauda, menos.
- **Cinco missões** que rendem moedas. Moedas e progresso ficam salvos no aparelho.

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

- **HP** volta aos poucos depois de 8 segundos sem levar dano; deitado ao sol, volta mais rápido. Cada pedaço de peixe devolve 12%.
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

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. O jogo escolhe uma ao abrir e, com **Ajuste automático** ligado, reduz a
resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite girar qualquer articulação e testar cada animação isolada: 15 dos crocodilos e 9 do Mawsonia.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural e física
  js/fauna/             IA dos crocodilos, Mawsonia, navegação e territórios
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

- As moedas ainda não compram nada.
- O Mawsonia é presa da IA e aparece no diagnóstico, mas não é jogável.
- O jogador ainda não pode liderar um grupo.
- Os olhos fazem parte da textura do modelo, por isso os animais não piscam.
- Em terreno muito inclinado, a pata apoiada ainda pode escorregar alguns centímetros.
- A água não corre: as ondas reagem aos animais, mas não há correnteza.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras e troncos caídos têm.

## Créditos

Animais: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT. Texturas, vegetação, céu e sons são
gerados por código deste projeto, sem arquivos de terceiros.
