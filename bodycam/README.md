# BODYCAM — FRONTLINE

Jogo tático policial em primeira pessoa, em português do Brasil, com imagem de câmera corporal. Roda direto no
navegador (PC e Android) com Three.js e WebGL 2, sem instalação e sem etapa de build.

## Jogar

```bash
npm start
```

Abra `http://localhost:8080/bodycam/`. No celular, use a tela deitada.

- **Iniciar operação**: começa pela próxima missão ainda não concluída.
- **Selecionar missão**: Silêncio Industrial, Avenida Caldeira e Carga Fantasma.
- **Treinamento**: nove passos com lanterna, pistola, carabina, ordem verbal, algemas e dispositivo elétrico.
- **Dificuldade**: Recruta, Oficial e Veterano. Muda dano, precisão, rendição e agressividade.

As posições de reféns, suspeitos e provas são sorteadas a cada partida.

## Controles

| PC | Ação | Celular |
| --- | --- | --- |
| WASD | Andar | Joystick à esquerda |
| Mouse | Olhar e mirar | Arrastar o lado direito |
| Shift | Correr | Botão correr |
| Ctrl | Agachar | Botão agachar |
| Botão esquerdo / direito | Atirar / apontar | Botões atirar e mirar |
| R | Recarregar | Botão recarregar |
| F | Interagir, algemar, coletar, abrir e fechar portas | Botão mão |
| T | Lanterna | Botão lanterna |
| 1, 2, 3 | Arma longa, pistola, equipamento não letal | Três botões no alto |
| Espaço | Ordem verbal | Botão voz |
| Q | Comandos da equipe | Botão equipe |
| H | Kit de primeiros socorros | Botão kit |
| Tab | Objetivos | Botão lista |
| ESC | Pausa | Botão pausa |

Em **Configurações → Controles** dá para mudar sensibilidade, tamanho e transparência dos botões e arrastar cada um para
outro lugar.

## Qualidade de imagem

Há cinco níveis: Baixo, Médio, Alto, Ultra e Cinematográfico. O modo automático escolhe um nível pelo aparelho e a
resolução dinâmica ajusta o resto para manter o limite de quadros (30, 45 ou 60). O contador de FPS fica em
**Configurações → Vídeo**. Para forçar um nível, use `?q=baixo`, `medio`, `alto`, `ultra` ou `cine` no endereço.

A meta é 30 FPS no Moto G54 5G em Baixo. **Ela ainda não foi medida no aparelho.**

## Como é feito

- `js/engine`: renderizador próprio sobre Three.js (luz assada, sondas, reflexo plano, sombra da lanterna, neblina
  volumétrica, lente de câmera corporal), partículas e áudio espacial.
- `js/actors`: corpos com 56 ossos, dedos articulados, cinemática inversa, rosto e queda física; armas.
- `js/world`: construção do mapa por código, colisão e navegação.
- `js/game`: jogador, tiros, IA, missões e cena do menu.
- `js/ui`: HUD, menus e controles.

### Refazer a iluminação

Qualquer mudança em `js/world` exige assar a luz de novo. O console avisa quando mapa e luz não combinam.

```bash
cd bodycam && gcc -O3 -march=native -ffast-math -fopenmp tools/assar.c -o /tmp/assar -lm
```

```bash
node --max-old-space-size=8000 tools/assar.mjs /tmp/cena.bin /tmp/cena.json
```

```bash
/tmp/assar /tmp/cena.bin /tmp/luz.bin 1 && python3 tools/posassar.py /tmp/luz.bin /tmp/cena.json
```

O último passo usa Python com NumPy e Pillow. Os outros programas em `tools/` geram texturas, personagens, armas, móveis, sons e vozes a partir das fontes abaixo.

## Créditos e licenças

- Texturas e móveis: [Poly Haven](https://polyhaven.com) e [ambientCG](https://ambientcg.com), CC0.
- Plantas: LOLIPOP (`lolipop_1707` no Sketchfab), CC BY 4.0, convertidas e simplificadas.
- Corpos e roupas: comunidade MakeHuman, CC0. Fardas, coletes, equipamentos e armas são modelados por código.
- Vozes: [Piper](https://github.com/rhasspy/piper), modelos faber, cadu e jeff (CC0) e edresson (Edresson Casanova,
  CC BY 4.0), com tratamento de tom e rádio.
- Sons: Kenney, OpenGameArt, Freesound e FSD50K, somente arquivos CC0.
- Fontes: Barlow e B612 Mono, SIL OFL 1.1.
- [Three.js](https://threejs.org) r170, MIT.

Cidade, unidade, empresas e pessoas são fictícias.
