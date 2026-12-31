# TOON BLAST!

FPS 3D cartoon, 5 contra 5, que roda direto no navegador (PC e Android) com
[three.js](https://threejs.org/) e WebGL 2. Personagens, armas, cidade, pinturas,
músicas e efeitos sonoros são originais e gerados por código: não há imagens,
modelos nem áudios de terceiros. As fontes são Titan One e Baloo 2 (licença OFL).

## Como jogar

O jogo usa módulos ES, então precisa ser servido por HTTP. Na raiz do repositório:

```bash
npm start
```

Abra `http://localhost:8080/toonblast/`. Não há etapa de build. Para jogar no
celular, hospede a raiz do repositório em qualquer servidor estático ou acesse o
IP do computador na mesma rede.

**Regras:** vence quem chegar a 50 eliminações, ou quem estiver na frente aos 8
minutos. Cada jogador tem 100 de vida, volta em 3 segundos e fica 2 segundos
protegido.

| Ação | PC | Celular |
|---|---|---|
| Andar / olhar | W A S D / mouse | analógico à esquerda / arrastar à direita |
| Atirar / mirar | botão esquerdo / direito | botões na tela |
| Recarregar | R | botão |
| Correr / pular / agachar | Shift / Espaço / Ctrl | botões (o analógico no limite também corre) |
| Trocar arma | 1, 2 ou roda | botão |
| Inspecionar | F | botão |
| Placar / pausa | Tab / Esc ou P | botões no topo |

Assistência de mira, disparo automático, sensibilidades, tamanho dos botões e
modo canhoto ficam em Configurações.

## Conteúdo

- **Personagens:** MAX, LUNA, BRUTUS, BOLT e ZIGGY. Mesmos atributos; mudam corpo,
  jeito de andar, vozes, comemoração e eliminação.
- **Armas:** a mesma pistola CHERRY-9 para todos e uma principal à escolha.

| Arma | Dano | Pente | Cadência |
|---|---|---|---|
| POP-47 | 24 | 30 | 600/min |
| BUBBLE SMG | 16 | 35 | 850/min |
| BOOMSTICK | 12 × 8 | 6 | bombeada |
| ZOOM-X | 85 | 5 | ferrolho |
| CHERRY-9 | 28 | 12 | semiautomática |

  Tiro na cabeça vale 1,5×.
- **Skins:** 25, uma por raridade em cada arma (100, 250, 500, 1.000 e 2.500
  moedas). São só visuais. As lendárias têm efeito animado e eliminação própria.
- **Recompensas:** vitória 150, derrota 60, eliminação 5, assistência 2 e +50 para
  o melhor da partida. O jogo começa com 1.000 moedas.
- **Mapa:** Sunset Town, 180 × 150 m, com três rotas, interiores, telhados,
  barris que explodem, caixas que quebram e placas que balançam.

## Estrutura

| Pasta | O que tem |
|---|---|
| `js/core/` | regras e números (`config.js`), som, controles e gravação |
| `js/render/` | cel shading, contorno, texturas pintadas, céu, efeitos, pós-processamento |
| `js/models/` | personagens e animação, armas e pintura das skins |
| `js/world/` | cidade, colisão, rotas dos bots, água |
| `js/game/` | jogador, bots, partida e visão em primeira pessoa |
| `js/ui/` | menu, inventário, loja, HUD e fim de partida |
| `tools/` | gera `assets/models.json` a partir das definições dos personagens |

Para mudar dano, cadência, preços ou regras, edite `js/core/config.js`.

Só é preciso refazer os modelos depois de mexer em `tools/char-defs.mjs`:

```bash
node toonblast/tools/bake-models.mjs
```

## Gravação

Moedas, skins, nível, estatísticas e ajustes ficam no `localStorage` do navegador,
na chave `toonblast.v1`. Trocar de aparelho ou limpar os dados do site apaga o
progresso, e é possível zerar tudo em Configurações.

## Qualidade gráfica

BAIXO, MÉDIO, ALTO e ULTRA mudam sombras, texturas, vegetação, partículas e
distância de detalhe. O jogo escolhe um nível na primeira vez e, com a resolução
dinâmica ligada, baixa a nitidez para manter a fluidez.
