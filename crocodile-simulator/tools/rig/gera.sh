#!/usr/bin/env bash
# Refaz assets/modelos/*.glb a partir dos quatro GLB originais.
# uso: tools/rig/gera.sh <Marshside_Sentinel.glb> <Armored_Alligator.glb> <Armored_Prehistoric_Creature.glb> <Ancient_Coelacanth.glb> [pasta-de-trabalho]
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"; T="${5:-$(mktemp -d)}"; mkdir -p "$T/in" "$T/out"
cp "$1" "$T/in/sentinel.glb"; cp "$2" "$T/in/alligator.glb"; cp "$3" "$T/in/asiatico.glb"; cp "$4" "$T/in/mawsonia.glb"; chmod u+w "$T"/in/*.glb; cd "$T"
python3 "$AQUI/insp.py"      # 1. inspeção: malha, texturas, dimensões
python3 "$AQUI/spine.py"     # 2. linha central do corpo por cortes na superfície
python3 "$AQUI/unpose.py"    # 3. endireita a pose original (cauda e tronco) para a pose neutra
for n in sentinel alligator asiatico; do python3 "$AQUI/finalize.py" $n & done; python3 "$AQUI/peixe.py" & wait   # 4. ossos, pesos, separação pata/barriga, boca
node "$AQUI/leve.mjs" out/sentinel.glb out/sentinel_leve.glb 9000 2600 1024; node "$AQUI/leve.mjs" out/alligator.glb out/alligator_leve.glb 9500 2800 1024   # 5. versões leves (IA)
node "$AQUI/leve.mjs" out/asiatico.glb out/asiatico_leve.glb 9000 2600 1024; node "$AQUI/leve.mjs" out/mawsonia.glb out/mawsonia_leve.glb 4200 1300 1024
node "$AQUI/niveis.mjs" out/sentinel.glb 15000 4500; node "$AQUI/niveis.mjs" out/alligator.glb 17000 5000; node "$AQUI/niveis.mjs" out/asiatico.glb 15000 4500   # 6. níveis médio e de sombra
echo "Pronto: $T/out"
