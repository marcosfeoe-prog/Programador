#!/usr/bin/env bash
# Refaz assets/modelos/*.glb a partir dos dois GLB originais.
# uso: tools/rig/gera.sh <Marshside_Sentinel.glb> <Armored_Alligator.glb> [pasta-de-trabalho]
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"; T="${3:-$(mktemp -d)}"; mkdir -p "$T/in" "$T/out"
cp "$1" "$T/in/sentinel.glb"; cp "$2" "$T/in/alligator.glb"; cd "$T"
python3 "$AQUI/insp.py"      # 1. inspeção: malha, texturas, dimensões
python3 "$AQUI/spine.py"     # 2. linha central do corpo por cortes na superfície
python3 "$AQUI/unpose.py"    # 3. endireita a pose original (cauda e tronco) para a pose neutra
python3 "$AQUI/finalize.py"  # 4. esqueleto de 45 ossos, pesos, corte da boca, interior da boca, GLB final
echo "Pronto: $T/out"
