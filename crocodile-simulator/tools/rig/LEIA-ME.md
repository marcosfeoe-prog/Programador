# Esqueleto personalizado dos crocodilos

Os GLB anexados chegaram sem animação utilizável. Estes scripts analisam a malha e criam o esqueleto usado no jogo.
Precisa de Python 3 com `numpy`, `scipy` e `pillow`.

```bash
tools/rig/gera.sh Meshy_AI_Marshside_Sentinel.glb Meshy_AI_Armored_Alligator.glb
```

| Etapa | Arquivo | O que faz |
|---|---|---|
| 1 | `insp.py`, `glb.py` | lê o GLB, extrai malha e texturas |
| 2 | `spine.py`, `geo.py` | acha a linha central do corpo cortando a superfície |
| 3 | `unpose.py`, `config_rig.py` | desfaz a curva da pose original e gera a pose neutra |
| 4 | `finalize.py`, `mouth.py`, `unroll.py`, `lat.py`, `glbw.py` | ossos, pesos suaves, separação da mandíbula, interior da boca e gravação |

Convenções: +Z é a frente, +Y é para cima, +X é a esquerda do animal; rotações de repouso são a identidade e
`mandibula.rotation.x` positivo abre a boca. Pesos: até 4 ossos por vértice. `extrem.py` e `legs.py` são apoio da análise.
