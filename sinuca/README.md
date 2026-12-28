# Caçapa: sinuca de boteco

Jogo de sinuca com a regra da bola 8, visto de cima, para celular (em pé ou deitado) e
computador. É um jogo original: nome, salas, personagens, tacos, desenho e sons são
próprios. Tudo é gerado por código (Canvas 2D e Web Audio); os únicos arquivos de mídia
são as fontes Shrikhand e Barlow (licença SIL OFL 1.1).

## Como abrir

Não precisa de servidor: abra `sinuca/index.html` direto no navegador. Com o servidor do
repositório (`npm start`), fica em `http://localhost:8080/sinuca/`, inclusive para o
celular na mesma rede (use o IP do computador).

## Controles

| | Toque ou mouse | Teclado |
|---|---|---|
| Mira | Arraste na mesa (devagar = mais fino) ou toque no alvo | ← → (Shift = fino) |
| Ajuste fino | Roda da direita, ou rolagem do mouse | |
| Força | Puxe o taco da esquerda para baixo e solte | ↑ ↓ e Espaço |
| Efeito | Toque na bola branca à direita | |
| Bola na mão | Arraste a branca | |

## Modos

- **Jogar valendo**: contra 8 personagens em 4 salas, com entrada, prêmio, níveis e tempo
  por tacada. Nas duas últimas salas é preciso escolher a caçapa da 8.
- **Dois jogadores**: no mesmo aparelho.
- **Treino livre**: sem regras nem tempo, com linha de mira longa.

Moedas compram 8 tacos com força, mira, efeito e tempo diferentes. Progresso e partida em
andamento ficam guardados no navegador (`localStorage`). Não há partida on-line.

## Código

```
js/fisica.js     bolas, efeito, tabelas, caçapas e linha de mira (sem DOM)
js/regras.js     faltas, grupos e fim de jogo (sem DOM)
js/ia.js         adversário: testa tacadas na própria física e erra conforme o nível
js/dados.js      salas, tacos, personagens e retratos
js/bolas.js      bolas em 3D pixel a pixel
js/mesa.js       piso, mesa e tacos
js/som.js        sons sintetizados
js/cofre.js      dados guardados
js/jogo.js       turnos, animações e desenho de cada quadro
js/interface.js  menus, placar e controles
```

Testes (Node 18 ou mais novo):

```bash
node --test sinuca/tests/*.test.js
```
