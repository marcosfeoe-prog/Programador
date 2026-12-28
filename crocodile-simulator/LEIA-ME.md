# Crocodile Simulator · ALPHA 0.1

Simulação experimental de crocodilo em terceira pessoa, no navegador (HTML, CSS, JavaScript, Three.js, WebGL 2).
Os dois modelos GLB fornecidos foram mantidos na aparência original e receberam um esqueleto próprio de 45 ossos.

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
| Morder | Morder | clique esquerdo ou `F` |
| Mergulhar | Mergulhar | `Ctrl` ou `Q` |
| Subir | Superfície | `Espaço` ou `E` |
| Trocar câmera | Câmera | `C` |
| Esconder a interface | pausa → Ocultar interface (o ícone de olho traz de volta) | `H` |
| Pausar | botão de pausa | `Esc` ou `P` |

Câmeras: perseguição, rasante, frontal, aérea e cinematográfica (sem interface).
No computador, prefira `Q` a `Ctrl`: `Ctrl+W` pode fechar a aba; o jogo pede confirmação antes.

## Qualidade gráfica

Baixa, Média e Alta, no menu e nas configurações. O jogo escolhe uma ao abrir e, com **Ajuste automático** ligado, reduz a
resolução e depois o preset quando o FPS cai. Se o celular esquentar ou engasgar, escolha **Baixa**.

## Modo diagnóstico

No menu inicial ou na pausa. Mostra o esqueleto, os nomes das articulações, a malha aramada e o mapa de pesos de cada osso,
permite girar qualquer articulação e testar 12 animações isoladas em piso plano ou irregular.

## Estrutura

```
index.html            página do jogo
css/  js/             código, sem compilação
  js/principal.js       carga e laço principal
  js/crocodilo/         modelo, animação procedural e física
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

- O desempenho no Moto G54 5G ainda não foi medido em aparelho real.
- Os olhos fazem parte da textura do modelo, por isso o animal não pisca.
- Na corrida, a pata apoiada escorrega um pouco (cerca de 8% da velocidade).
- A água não corre: as ondas reagem ao animal, mas não há correnteza que o empurre.
- Arbustos, capim e plantas aquáticas não têm colisão; árvores, pedras e troncos caídos têm.

## Créditos

Crocodilos: arquivos GLB fornecidos pelo autor do projeto (gerados no Meshy AI). Three.js: licença MIT. Texturas, vegetação, céu e sons são
gerados por código deste projeto, sem arquivos de terceiros.
