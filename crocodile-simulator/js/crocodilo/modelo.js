// Modelo do crocodilo: liga o GLB preparado (malha original + esqueleto próprio de 45 ossos) aos materiais do jogo.
import * as THREE from 'three';
import { carregaModelo } from '../nucleo/carregador.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { MODELOS } from '../config.js';

export const uMolhado = { value: 0 }, uLinha = { value: -99 }, uCalor = { value: -1 };

export const NOMES_OSSOS = {
  quadril: 'Quadril', lombar: 'Coluna lombar', torax_1: 'Coluna torácica 1', torax_2: 'Coluna torácica 2', peito: 'Cintura escapular', caixa_toracica: 'Caixa torácica (respiração)',
  pescoco_1: 'Pescoço 1', pescoco_2: 'Pescoço 2', cabeca: 'Cabeça', mandibula: 'Mandíbula inferior', garganta: 'Garganta',
  braco: 'Ombro / braço', antebraco: 'Cotovelo / antebraço', mao: 'Punho / mão', dedos_mao: 'Dedos da mão', coxa: 'Quadril / coxa', perna: 'Joelho / perna', pe: 'Tornozelo / pé', dedos_pe: 'Dedos do pé',
};
export function nomeOsso(n) { const m = n.match(/^(.*)_([ED])$/); if (n.startsWith('cauda_')) return `Cauda ${+n.slice(6)}`; return m ? `${NOMES_OSSOS[m[1]]} (${m[2] === 'E' ? 'esq.' : 'dir.'})` : NOMES_OSSOS[n] ?? n; }

export class Modelo {
  static async carrega(id, prog, aniso = 1) { return new Modelo(id, await carregaModelo(id, prog), aniso); }
  constructor(id, cena, aniso) {
    this.id = id; this.cfg = MODELOS[id]; this.raiz = new THREE.Group(); this.raiz.name = 'crocodilo'; this.raiz.rotation.order = 'YXZ'; this.raiz.add(cena);
    this.ossos = {}; this.malhas = [];
    cena.traverse((o) => { if (o.isBone) this.ossos[o.name] = o; if (o.isSkinnedMesh) this.malhas.push(o); });
    this.info = this.ossos.quadril.userData; const rv = this.info.raio_ventral; for (const k in rv) rv[k] = Math.abs(rv[k]);
    this.esqueleto = this.malhas[0].skeleton;
    for (const m of this.malhas) {
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.layers.enable(2);
      const mt = m.material, pele = mt.name === 'pele';
      if (pele) { mt.map.colorSpace = THREE.SRGBColorSpace; mt.map.anisotropy = mt.normalMap.anisotropy = aniso; mt.normalScale.set(1.15, 1.15); mt.envMapIntensity = 1.15; mt.metalnessMap = null; } else mt.envMapIntensity = 1.1;
      mt.shadowSide = THREE.FrontSide;
      atmosfera(mt, (s) => {
        Object.assign(s.uniforms, { uMolhado, uLinha, uCalor });
        const idx = s.vertexShader.replace('#include <skinbase_vertex>', '#include <skinbase_vertex>\n vCalor = 0.0; if (uCalor > -0.5) for (int i = 0; i < 4; i++) if (abs(skinIndex[i] - uCalor) < 0.5) vCalor += skinWeight[i];');
        s.vertexShader = 'uniform float uCalor; varying float vCalor;\n' + idx;
        s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uMolhado, uLinha, uCalor; varying float vCalor; float gM;\nvoid main() {')
          .replace('#include <roughnessmap_fragment>', /* glsl */`
            #include <roughnessmap_fragment>
            { float n = texture2D(uRuido, vMundo.xz * 0.9 + vMundo.y).b * 0.55 + ${pele ? 'texture2D(uRuido, vMapUv * 5.0).r' : '0.5'} * 0.45;
              gM = smoothstep(n * 0.75, n * 0.75 + 0.35, uMolhado * 1.12);
              gM = max(gM, 1.0 - smoothstep(uLinha, uLinha + 0.035 + 0.03 * n, vMundo.y));
              float sub = smoothstep(0.03, -0.02, vMundo.y);
              ${pele ? 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(mix(1.0, 1.16, gM))) * mix(vec3(1.02), vec3(0.62, 0.64, 0.62), gM);' : 'diffuseColor.rgb *= mix(0.9, 0.75, gM);'}
              roughnessFactor = mix(max(roughnessFactor, 0.52), ${pele ? '0.20 + 0.22 * n' : '0.22'}, gM * 0.92);
              roughnessFactor = mix(roughnessFactor, 0.85, sub);
            }`)
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= vec3(1.42, 1.22, 0.98);')
          .replace('#include <opaque_fragment>', /* glsl */`
            if (uCalor > -0.5) { float q = vCalor; vec3 cq = mix(vec3(0.02, 0.05, 0.16), vec3(0.0, 0.45, 0.55), smoothstep(0.0, 0.35, q)); cq = mix(cq, vec3(0.95, 0.75, 0.10), smoothstep(0.3, 0.7, q)); cq = mix(cq, vec3(1.0, 0.16, 0.05), smoothstep(0.7, 1.0, q)); outgoingLight = cq * (0.35 + 0.65 * max(dot(normal, normalize(vec3(0.3, 0.8, 0.5))), 0.0)); }
            #include <opaque_fragment>`);
      }, 'croc' + (pele ? 'P' : 'B'));
    }
  }
  indiceOsso(nome) { return this.esqueleto.bones.findIndex((b) => b.name === nome); }
  triangulos() { return this.malhas.reduce((a, m) => a + m.geometry.index.count / 3, 0); }
  descarta() { for (const m of this.malhas) { m.geometry.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap']) m.material[k]?.dispose(); m.material.dispose(); } this.esqueleto.dispose(); this.raiz.removeFromParent(); }
}
