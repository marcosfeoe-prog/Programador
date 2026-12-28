# Apito Final — Futebol 3D com modo carreira

Jogo de futebol 3D que roda no navegador, no **computador**, com **controle** e no
**celular** (em pé ou deitado). Usa [three.js](https://threejs.org/) (WebGL 2). Jogadores,
estádios, torcida, uniformes, escudos e sons são **gerados por código**: não há imagens,
modelos nem áudios prontos.

## Como abrir

Precisa ser servido por HTTP. Na raiz do repositório:

```bash
npm start
```

Abra `http://localhost:8080/futebol/`. Também funciona em qualquer servidor estático
(GitHub Pages, Netlify…), desde que a pasta `vendor/` vá junto.

## Controles

| Ação | WASD | Setas | Controle | Toque |
|---|---|---|---|---|
| Mover | W A S D | Setas | Alavanca esquerda | Alavanca |
| Correr | Shift | Shift | RT | Alavanca até a borda |
| Passe / trocar jogador | J | S | A | Passe |
| Chute / bote | K | D | B | Chute |
| Lançar, cruzar / carrinho | L | A | X | Lançar |
| Enfiada / marcação dupla | I | W | Y | Enfiada |
| Drible | E | F | Alavanca direita | Drible |

Segurar o botão aumenta a força. Enquanto você segura, o jogador mantém a corrida e a
alavanca só mira. `P` ou `Esc` pausa; `V` muda a câmera. A tabela completa fica em
**Como jogar**.

## A partida

- **Bola:** gravidade, arrasto do ar, efeito Magnus, quique, rolagem e atrito que mudam
  com o gramado molhado, a neve e as poças. Trave e rede têm colisão própria.
- **Jogadores:** aceleração, inércia nas curvas, fôlego curto e cansaço da partida. A bola
  não fica colada no pé: cada toque a empurra para a frente e ela pode ser roubada.
- **Regras:** impedimento, lei da vantagem, faltas, cartões, pênaltis, laterais, escanteios,
  acréscimos, prorrogação e disputa de pênaltis.
- **Goleiros** com tempo de reação, colocação, salto, espalmada e saída do gol.
- **Clima:** céu limpo, nublado, garoa, chuva, tempestade, neblina, vento forte, calor e
  neve. Muda a física, o cansaço e a visão do goleiro. A altitude também conta.
- Oito formações, tática ajustável, substituições, lesões, replay do gol, narração, três
  câmeras, estatísticas e notas.
- Dificuldades: Amador, Profissional, Craque e Lenda. Elas mudam a leitura, a marcação e
  os botes do adversário; os atributos dos jogadores ficam iguais.

## Os 30 clubes

São fictícios, cada um com cidade, estádio, escudo, uniformes, força e clima próprios.
Em **Editar clubes** dá para trocar nome, sigla, estádio e cores.

| Série A | Série B | Série C |
|---|---|---|
| Estrela Guanabara (RJ) | Porto Dourado (Santos) | Dunas FC (Natal) |
| Metrópole FC (São Paulo) | Encontro das Águas (Manaus) | Ponta do Sol (João Pessoa) |
| Real Bandeirante (São Paulo) | Marajó AC (Belém) | Maré Alta (Maceió) |
| Imperial das Gerais (Belo Horizonte) | Cerrado Atlético (Goiânia) | Cajueiro EC (Aracaju) |
| Pampa Atlético (Porto Alegre) | Pantanal EC (Cuiabá) | Cajuína FC (Teresina) |
| Recôncavo FC (Salvador) | Ilha da Magia (Florianópolis) | Azulejos FC (São Luís) |
| Jangadeiros FC (Fortaleza) | Penedo SC (Vitória) | Tuiuiú FC (Campo Grande) |
| Araucária EC (Curitiba) | Serra Gaúcha (Caxias do Sul) | Altos de São Joaquim (São Joaquim) |
| Capibaribe SC (Recife) | Vale do Itajaí (Blumenau) | Inconfidentes FC (Ouro Preto) |
| Candango FC (Brasília) | Tropeiros FC (Sorocaba) | Madeira-Mamoré (Porto Velho) |

## Modo carreira

- **Campeonato** em três divisões de 10 clubes, turno e returno; dois sobem e dois caem.
- **Copa Nacional** (mata-mata com os 30 clubes), **Taça dos Campeões** (dois grupos e
  mata-mata) e **Supercopa**.
- Jogue cada partida em 3D ou deixe com o auxiliar, que simula o resultado.
- Elenco com evolução, idade, moral, contratos, lesões e suspensões; foco e intensidade
  do treino; categorias de base.
- Mercado com propostas, contrapropostas, salários e duas janelas por ano.
- Finanças, bilheteria, premiação, obras e confiança da diretoria. Dá para ser demitido
  e receber convites de outros clubes.
- O progresso fica salvo no navegador, em espaços separados. Em **Clube** há um código
  para levar a carreira a outro aparelho.

## Testes

A simulação roda sem tela no Node. Cada comando mostra um resumo:

```bash
node futebol/tests/sim.mjs 10 4          # IA contra IA: 10 partidas de 4 min por tempo
node futebol/tests/usuario.mjs 8 normal  # um robô joga pelos comandos do usuário
node futebol/tests/carreira.mjs 3 gua    # três temporadas com um clube
node futebol/tests/penaltis.mjs 6        # disputas de pênaltis
```

## Código

```
js/sim/      partida: bola, corpo, IA, goleiro, tática, clima, regras
js/career/   carreira: calendário, copas, mercado, finanças, simulação rápida
js/data/     clubes e geração de jogadores
js/render/   jogadores, estádio, céu, câmera e replay
js/ui/       menus, telas da partida e da carreira
js/audio.js  torcida, bola, apito e trovão (Web Audio)
```

Fontes Barlow e Barlow Condensed sob licença OFL (`fonts/LICENSE-OFL.txt`).
