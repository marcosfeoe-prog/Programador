#!/usr/bin/env bash
# Refaz assets/modelos/*.glb a partir dos dez GLB originais.
# uso: tools/rig/gera.sh <Marshside_Sentinel> <Armored_Alligator> <Armored_Prehistoric_Creature> <Lakeside_Lizard_Rest> <Eighteen_Meter_Crocodile> <Ancient_Coelacanth> <Ancient_Armored_Crocodile> <Ancient_River_Titans> <Ancient_Crocodile_of_the_Marsh> <Armored_Alligator_2> [pasta-de-trabalho]
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"; T="${11:-$(mktemp -d)}"; mkdir -p "$T/in" "$T/out"; i=1
for n in sentinel alligator asiatico pampa austriaco mawsonia rhino hauro caravela mortheiro; do cp "${!i}" "$T/in/$n.glb"; i=$((i+1)); done; chmod u+w "$T"/in/*.glb; cd "$T"
python3 "$AQUI/insp.py"      # 1. inspeção: malha, texturas, dimensões
python3 "$AQUI/spine.py"     # 2. linha central do corpo por cortes na superfície
printf '%s\n' sentinel alligator asiatico pampa austriaco rhino hauro caravela mortheiro | xargs -P 4 -I{} python3 "$AQUI/unpose.py" {}     # 3. pose neutra
printf '%s\n' sentinel alligator asiatico pampa austriaco rhino hauro caravela mortheiro | xargs -P 4 -I{} python3 "$AQUI/finalize.py" {}   # 4. ossos, pesos, patas e boca
python3 "$AQUI/peixe.py"; python3 "$AQUI/kalawi.py"                                                             # 5. peixes
leve() { node "$AQUI/leve.mjs" "out/$1.glb" "out/$1_leve.glb" "$2" "$3" 1024; }                                # 6. versões leves (IA)
leve sentinel 9000 2600 & leve alligator 9500 2800 & leve asiatico 9000 2600 & wait; leve pampa 8500 2500 & leve austriaco 9000 2600 & leve mawsonia 4200 1300 & wait; leve rhino 9000 2600 & leve hauro 9000 2600 & wait; leve caravela 9000 2600 & leve mortheiro 9000 2600 & wait
niveis() { node "$AQUI/niveis.mjs" "out/$1.glb" "$2" "$3"; }                                                     # 7. níveis médio e de sombra
niveis sentinel 15000 4500 & niveis alligator 17000 5000 & niveis asiatico 15000 4500 & wait; niveis pampa 12500 4200 & niveis austriaco 15000 4500 & wait; niveis rhino 15000 4500 & niveis hauro 15000 4500 & wait; niveis caravela 15000 4500 & niveis mortheiro 15000 4500 & wait
echo "Pronto: $T/out"
