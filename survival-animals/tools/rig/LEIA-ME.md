# Esqueleto personalizado dos animais

Os GLB originais chegaram sem animação gravada (dois deles, com um esqueleto automático sem mandíbula, que não foi usado). Estes scripts analisam cada malha e criam o esqueleto usado no jogo:
57 ossos nos crocodilos e 18 nos peixes. Precisa de Python 3 (`numpy`, `scipy`, `pillow`) e Node.js com
`@gltf-transform/core`, `@gltf-transform/extensions`, `meshoptimizer` e `sharp` (instale-os em `tools/rig` com `npm install`).

```bash
tools/rig/gera.sh Marshside_Sentinel.glb Armored_Alligator.glb Armored_Prehistoric_Creature.glb \
  Lakeside_Lizard_Rest.glb Eighteen_Meter_Crocodile.glb Ancient_Coelacanth.glb \
  Ancient_Armored_Crocodile.glb Ancient_River_Titans.glb \
  Ancient_Crocodile_of_the_Marsh.glb Armored_Alligator_2.glb
```

Os dois últimos são o Crocodilo-da-caravela-do-sul e o Mortheiro (o segundo arquivo chegou com o mesmo nome do Couraçado). O resultado fica na pasta `out` do diretório de trabalho que o script informa no fim.

| Etapa | Arquivo | O que faz |
|---|---|---|
| 1 | `insp.py`, `glb.py` | lê o GLB, extrai malha e texturas |
| 2 | `spine.py`, `geo.py` | acha a linha central do corpo cortando a superfície |
| 3 | `unpose.py`, `config_rig.py` | desfaz a curva da pose original e gera a pose neutra |
| 4 | `solta.py` | separa joelho, canela e pé da barriga quando a escultura os trouxe soldados, e liga os dois lados com uma dobra de pele própria, pintada a partir das cores em volta |
| 5 | `finalize.py`, `mouth.py`, `unroll.py`, `lat.py`, `glbw.py` | ossos, pesos suaves, mandíbula, interior da boca e gravação |
| 6 | `peixe.py` | cabeça, mandíbula, brânquias, 8 segmentos de cauda e 7 nadadeiras do Mawsonia |
| 7 | `kalawi.py` | modela o Kalawi do zero: corpo, nadadeiras, escamas e esqueleto |
| 8 | `leve.mjs`, `niveis.mjs` | versões leves para a IA e níveis de detalhe |

A **onça-pintada** tem um caminho próprio (`onca.py`): o GLB chegou como uma malha única em plena passada. O script marca as articulações,
espalha os pesos pela superfície, põe o animal em pose neutra (patas a prumo, cauda solta) e grava 45 ossos, com mandíbula, orelhas, escápulas e 8 segmentos de cauda:

```bash
python3 tools/rig/onca.py Jungle_Stalker.glb onca.glb
node tools/rig/leve.mjs onca.glb assets/modelos/onca.glb 13000 3600 1536
```

O **leão-africano** e a **onça-parda** usam `felino.py`, a versão geral desse caminho: a ficha de cada um traz as articulações medidas na pose esculpida, a pose neutra e as correções
(patas dianteiras do leão torcidas, pata dianteira esquerda da parda dobrada para trás). Os 45 ossos têm os mesmos nomes dos da onça-pintada, e por isso as animações servem para os três.
No leão, `juba.py` encontra os pelos da juba pela cor e pelo relevo, refaz a pele do pescoço por baixo deles e grava o deslocamento em `_SEMJ` e `_SEMN`; o jogo mistura as duas formas:

```bash
python3 tools/rig/felino.py leao Savanna_Pursuit.glb leao.glb
node tools/rig/leve.mjs leao.glb assets/modelos/leao.glb 16000 4500 1536
python3 tools/rig/felino.py parda Mountain_Lion_Vista.glb parda.glb
node tools/rig/leve.mjs parda.glb assets/modelos/parda.glb 13000 3600 1536
```

O **lobo** também usa `felino.py` (ficha `lobo`), com uma etapa a mais: `conserta.py` refaz a parte da textura que chegou zerada no arquivo:

```bash
python3 tools/rig/felino.py lobo Urban_Howl.glb lobo.glb
node tools/rig/leve.mjs lobo.glb assets/modelos/lobo.glb 13000 3600 1536
```

O **Tubarão-amarelo** e o **Dangion** usam `gigantes.py`. No tubarão ele retira duas hastes soltas no dorso (sobra da geração), desenrola a cauda, que veio dobrada
para o lado, recorta a fenda da boca e cria céu, assoalho, garganta e quatro fileiras de dentes. No Dangion ele remove os barbilhões, que vieram fundidos e assimétricos, abre os lábios pelo
vinco esculpido e refaz seis barbilhões com ossos próprios:

```bash
python3 tools/rig/gigantes.py Golden_Reef_Guardian.glb Whiskered_River_Giant.glb saida
node tools/rig/leve.mjs saida/tubarao.glb assets/modelos/tubarao.glb 14000 3600 1536
node tools/rig/leve.mjs saida/dangion.glb assets/modelos/dangion.glb 11000 3000 1280
```

O **Orodormeu Giganteus** segue o caminho dos crocodilos (etapas 1 a 4 e 8), sozinho, porque chegou depois. A ficha dele em `config_rig.py` traz também `torce_cauda`, que desfaz a torção de 13° da crista da cauda.
Rode os mesmos comandos de `gera.sh` com `orodormeu` como único nome e `Ancient_Crocodilian_Titan.glb` copiado para `in/orodormeu.glb`:

```bash
python3 tools/rig/insp.py orodormeu && python3 tools/rig/spine.py orodormeu && python3 tools/rig/unpose.py orodormeu && python3 tools/rig/finalize.py orodormeu
node tools/rig/leve.mjs out/orodormeu.glb out/orodormeu_leve.glb 9000 2600 1024
node tools/rig/niveis.mjs out/orodormeu.glb 15000 4500
```

Convenções: +Z é a frente, +Y é para cima, +X é a esquerda do animal; rotações de repouso são a identidade e
`mandibula.rotation.x` positivo abre a boca (nos modelos esculpidos de boca aberta, `boca_repouso` guarda a abertura original).
Os ossos `meia_*` ficam na junta e recebem metade da rotação dela: a pele dobra em duas etapas e não torce.

O osso `boca` (encaixe da presa) não vem no arquivo: `js/crocodilo/modelo.js` o cria entre os dentes, a partir da mandíbula e do focinho.
