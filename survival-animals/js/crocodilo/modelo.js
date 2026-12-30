// Modelos dos animais: liga o GLB preparado (malha original + esqueleto próprio) aos materiais do jogo.
// Cada exemplar tem o próprio esqueleto, porte e umidade da pele; malha, texturas e programas são compartilhados.
import * as THREE from 'three';
import { carregaModelo } from '../nucleo/carregador.js';
import { atmosfera } from '../graficos/atmosfera.js';
import { MODELOS, PEIXES, FERAS, GIGANTES, SKINS } from '../config.js';
import { GLSL_SKIN, grupoDe } from './skins.js';

export const uLinha = { value: -99 }, uCalor = { value: -1 };
/** clarão das rachaduras em brasa sobre quem está perto: centro x, z, raio e força */
export const uFogo = { value: new THREE.Vector4(0, 0, 1, 0) };

export const NOMES_OSSOS = {
  quadril: 'Quadril', lombar: 'Coluna lombar', torax_1: 'Coluna torácica 1', torax_2: 'Coluna torácica 2', peito: 'Cintura escapular', caixa_toracica: 'Caixa torácica (respiração)',
  pescoco_1: 'Pescoço 1', pescoco_2: 'Pescoço 2', cabeca: 'Cabeça', boca: 'Encaixe da presa', mandibula: 'Mandíbula inferior', garganta: 'Garganta',
  braco: 'Ombro / braço', antebraco: 'Cotovelo / antebraço', mao: 'Punho / mão', dedos_mao: 'Dedos da mão', coxa: 'Quadril / coxa', perna: 'Joelho / perna', pe: 'Tornozelo / pé', dedos_pe: 'Dedos do pé',
  escapula: 'Escápula', orelha: 'Orelha', corpo: 'Corpo', branquias: 'Brânquias', dorsal_1: '1ª nadadeira dorsal', dorsal_2: '2ª nadadeira dorsal', peitoral: 'Nadadeira peitoral', pelvica: 'Nadadeira pélvica', anal: 'Nadadeira anal', barba_a: 'Barbilhão longo', barba_b: 'Barbilhão médio', barba_c: 'Barbilhão curto',
};
export function nomeOsso(n) { if (n.startsWith('meia_')) return nomeOsso(n.slice(5)) + ' · dobra'; const m = n.match(/^(.*)_([ED])$/); if (n.startsWith('cauda_')) return `Cauda ${+n.slice(6)}`; return m ? `${NOMES_OSSOS[m[1]]} (${m[2] === 'E' ? 'esq.' : 'dir.'})` : NOMES_OSSOS[n] ?? n; }

const defs = (id) => MODELOS[id] ?? PEIXES[id] ?? FERAS[id] ?? GIGANTES[id];
/** copia uma cena com esqueleto próprio, compartilhando geometria */
function clonaPele(cena) {
  const c = cena.clone(true), os = {}, orig = []; cena.traverse((o) => o.isSkinnedMesh && orig.push(o)); c.traverse((o) => { if (o.isBone) os[o.name] = o; }); let i = 0, sk = null;
  c.traverse((o) => { if (o.isSkinnedMesh) { const a = orig[i++]; sk ??= new THREE.Skeleton(a.skeleton.bones.map((b) => os[b.name]), a.skeleton.boneInverses); o.bind(sk, a.bindMatrix); } }); return c;
}

export class Modelo {
  /** modelo completo (animal do jogador e diagnóstico) */
  static async carrega(id, prog, aniso = 1, opt = {}) { return new Modelo(id, await carregaModelo(defs(id).arquivo, prog), { aniso, ...opt }); }

  constructor(id, cena, { aniso = 1, escala = 1, robusto = 0, compartilha = false } = {}) {
    this.id = id; this.cfg = defs(id); this.escala = escala; this.robusto = 1 + robusto; this.compartilha = compartilha; this.gs = 0; /* grupo de desenhos compilado na pele */ this.uMolhado = { value: 0 }; this.uRobusto = { value: robusto }; this.uFerida = { value: 0 }; this.uSkin = { value: new THREE.Color(1, 1, 1) }; this.uSkin2 = { value: new THREE.Color(1, 1, 1) }; this.uSkinP = { value: new THREE.Vector3(0, 0.1, 0) }; this.uCorpoA = { value: new THREE.Vector4(0, 1, 2, 3) }; this.uCorpoB = { value: new THREE.Vector4(0, 0.4, 0.3, -2) }; this.uOlhoS = { value: new THREE.Vector3() }; this.uJuba = { value: 1 }; /* leão: 0 sem juba (leoa e filhote) … 1 juba completa */
    this.raiz = new THREE.Group(); this.raiz.name = 'animal'; this.raiz.rotation.order = 'YXZ'; this.raiz.scale.setScalar(escala); this.raiz.add(cena); this.ossos = {}; const todas = [];
    cena.traverse((o) => { if (o.isBone) this.ossos[o.name] = o; if (o.isSkinnedMesh) todas.push(o); }); this.esqueleto = todas[0].skeleton;
    this.info = (this.ossos.quadril ?? this.ossos.corpo).userData; const rv = this.info.raio_ventral ?? {}; for (const k in rv) rv[k] = Math.abs(rv[k]);
    const nivel = (o) => { for (let p = o; p; p = p.parent) if (/^(malha|medio|sombra|nivel1|nivel2)$/.test(p.name)) return p.name; return 'malha'; }; this.niveis = { }; for (const m of todas) (this.niveis[nivel(m)] ??= []).push(m);
    this.tam = this.info.meia_largura ? Math.min(this.cfg.titan ? 3.4 : 1.7, Math.max(0.88, this.info.meia_largura / 0.36)) : 1; if (this.ossos.mandibula && this.ossos.quadril && this.ossos.cauda_18) { this.#encaixe(); this.#medeCorpo(); } else if (this.ossos.quadril && this.ossos.cauda_08 && this.ossos.peito) this.#medeCorpo();
    this.aux = this.niveis.sombra ?? null; delete this.niveis.sombra;
    if (!this.aux) this.aux = [this.niveis.nivel2 ?? this.niveis.nivel1 ?? this.niveis.malha].map((l) => { const a = new THREE.SkinnedMesh(l[0].geometry, l[0].material); a.bind(l[0].skeleton, l[0].bindMatrix); a.name = 'aux'; cena.add(a); return a; });
    const uPata = { value: this.esqueleto.bones.findIndex((b) => b.name === 'braco_E') }, uEixo = { value: this.info.altura_eixo }, feitos = new Map();
    this.temJuba = !!todas[0].geometry.attributes._semj; const material = (mt) => {
      if (feitos.has(mt)) return feitos.get(mt); const n = compartilha ? mt.clone() : mt, pele = mt.name === 'pele'; feitos.set(mt, n);
      if (pele) { n.map.colorSpace = THREE.SRGBColorSpace; n.map.anisotropy = n.normalMap.anisotropy = aniso; n.normalScale.set(1.15, 1.15); n.envMapIntensity = 1.15; n.metalnessMap = null; n.color.setScalar(this.cfg.ganho ?? 1); /* textura muito escura para a luz do jogo */ } else n.envMapIntensity = 1.1; n.shadowSide = THREE.FrontSide;
      atmosfera(n, (s) => this.#pele(s, pele, uPata, uEixo), 'croc' + (pele ? 'P' : 'B') + (this.temJuba ? 'J' : '')); if (pele) { const ch = n.customProgramCacheKey.bind(n); n.customProgramCacheKey = () => ch() + '|' + this.gs; (this.peles ??= []).push(n); } return n;
    };
    for (const l of [...Object.values(this.niveis), this.aux]) for (const m of l) { m.material = material(m.material); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; }
    for (const m of this.aux) { if (this.temJuba) { const d = (m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); d.onBeforeCompile = (s) => { s.uniforms.uJuba = this.uJuba; s.vertexShader = 'attribute vec4 _semj; uniform float uJuba;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += _semj.xyz * (1.0 - uJuba);'); }; d.customProgramCacheKey = () => 'sombraJuba'; } m.layers.set(1); m.layers.enable(2); m.castShadow = true; } // só no passe de sombra e no reflexo
    this.detalhe(this.niveis.malha ? 'malha' : 'nivel1');
  }

  /** pontos de referência do corpo em repouso, usados para desenhar as skins */
  #medeCorpo() { const em = (b) => { const p = new THREE.Vector3(); for (; b?.isBone; b = b.parent) p.add(b.position); return p; }, o = this.ossos, q = em(o.quadril), c = em(o.cabeca), t = em(o.cauda_18 ?? o.cauda_08), i = this.info, e = this.cfg.olhos ?? [0.1, 0.15, 0.25]; this.uCorpoA.value.set(q.z, em(o.peito).z, c.z, i.focinho[2]); this.uCorpoB.value.set(i.altura_eixo, i.meia_largura, i.dorso, t.z - 0.3); this.uOlhoS.value.set(e[0], c.y + e[1], c.z + e[2]); }
  /** osso extra entre os dentes: é nele que a presa fica presa quando o animal a carrega */
  #encaixe() {
    const c = this.ossos.cabeca, m = this.ossos.mandibula, a = (this.cfg.labio ?? 0) * Math.PI / 180; let z = 0; for (let b = c; b?.isBone; b = b.parent) z += b.position.z; const L = this.info.focinho[2] - z - m.position.z, b = new THREE.Bone(); b.name = 'boca'; this.zBoca = m.position.z + L * 0.74;
    b.position.set(0, m.position.y + Math.sin(a) * L * 0.74, this.zBoca); b.userData = { y0: b.position.y, L: L * 0.74 }; c.add(b); this.ossos.boca = b;
  }

  #pele(s, pele, uPata, uEixo) {
    Object.assign(s.uniforms, { uFogo, uMolhado: this.uMolhado, uLinha, uCalor, uRobusto: this.uRobusto, uFerida: this.uFerida, uPata, uEixo, uSkin: this.uSkin, uSkin2: this.uSkin2, uSkinP: this.uSkinP, uCorpoA: this.uCorpoA, uCorpoB: this.uCorpoB, uOlhoS: this.uOlhoS, uJuba: this.uJuba }); const juba = this.temJuba; if (juba) s.vertexShader = 'attribute vec4 _semj; attribute vec3 _semn; uniform float uJuba; varying float vJuba;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(mix(_semn, objectNormal, uJuba)); vJuba = _semj.w;');
    s.vertexShader = 'uniform float uCalor, uRobusto, uPata, uEixo; varying float vCalor, vPt; varying vec3 vLoc, vNob;\n' + s.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        ${juba ? 'transformed += _semj.xyz * (1.0 - uJuba);' : ''}
        vLoc = position; vNob = normal; vPt = 0.0; if (uPata > 0.0) for (int i = 0; i < 4; i++) if (skinIndex[i] > uPata - 0.5) vPt += skinWeight[i];
        if (uRobusto != 0.0) { float pt = 0.0; if (uPata > 0.0) for (int i = 0; i < 4; i++) if (skinIndex[i] > uPata - 0.5) pt += skinWeight[i]; float g = uRobusto * (1.0 - pt); transformed.x *= 1.0 + g; transformed.y = uEixo + (transformed.y - uEixo) * (1.0 + g * 0.62); }`)
      .replace('#include <skinbase_vertex>', '#include <skinbase_vertex>\n vCalor = 0.0; if (uCalor > -0.5) for (int i = 0; i < 4; i++) if (abs(skinIndex[i] - uCalor) < 0.5) vCalor += skinWeight[i];');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec4 uFogo; uniform float uMolhado, uLinha, uCalor, uFerida; uniform vec3 uSkin, uSkin2, uSkinP; varying float vCalor; varying vec3 vLoc; float gM;\n' + (juba ? 'uniform float uJuba; varying float vJuba;\n' : '') + (pele ? (this.gs ? GLSL_SKIN.replace('/*JUBA*/', `#define GS ${this.gs}${juba ? '\n#define TEM_JUBA' : ''}`) : 'float gMet = 0.0, gBri = 0.0;\n') : '') + 'void main() {')
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        { float n = texture2D(uRuido, vMundo.xz * 0.9 + vMundo.y).b * 0.55 + ${pele ? 'texture2D(uRuido, vMapUv * 5.0).r' : '0.5'} * 0.45;
          gM = smoothstep(n * 0.75, n * 0.75 + 0.35, uMolhado * 1.12);
          gM = max(gM, 1.0 - smoothstep(uLinha, uLinha + 0.035 + 0.03 * n, vMundo.y));
          float sub = smoothstep(0.03, -0.02, vMundo.y);
          ${juba && pele ? `{ float k = vJuba * (1.0 - uJuba), pel = texture2D(uRuido, vLoc.zy * 3.1 + vLoc.x).r * 0.5 + texture2D(uRuido, vLoc.zy * vec2(9.0, 2.6) + vLoc.x * 2.0).g * 0.5; vec3 cp = diffuse * mix(vec3(0.104, 0.064, 0.040), vec3(0.165, 0.102, 0.058), smoothstep(0.60, 0.40, vLoc.y + 0.05 * vLoc.z)) * (0.72 + 0.56 * pel); diffuseColor.rgb = mix(diffuseColor.rgb, cp, smoothstep(0.15, 0.75, k)); }` : ''}
          ${pele ? `${this.gs ? 'if (uSkinP.x > 0.0) diffuseColor.rgb = pinta(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)));' : 'gM = gM;'}
          diffuseColor.rgb = pow(diffuseColor.rgb, vec3(mix(1.0, 1.16, gM))) * mix(vec3(1.02), vec3(0.62, 0.64, 0.62), gM);
          if (uFerida > 0.0) { float w = texture2D(uRuido, vMapUv * 2.3 + 0.31).r * 0.6 + texture2D(uRuido, vMapUv * 9.0).b * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.035, 0.025), smoothstep(1.0 - uFerida * 0.42, 1.04 - uFerida * 0.36, w + 0.18) * 0.52); }` : 'diffuseColor.rgb *= mix(0.9, 0.75, gM);'}
          roughnessFactor = mix(max(roughnessFactor, 0.52), ${pele ? '0.20 + 0.22 * n' : '0.22'}, gM * 0.92);
          roughnessFactor = mix(roughnessFactor, 0.85, sub);
          ${pele ? 'roughnessFactor = mix(mix(roughnessFactor, 0.30, gMet), 0.17, gBri * (1.0 - 0.4 * gM));' : ''}
        }`)
      .replace('#include <normal_fragment_maps>', juba ? '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, 0.88 * smoothstep(0.1, 0.7, vJuba * (1.0 - uJuba))));' : '#include <normal_fragment_maps>')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n ${pele ? 'metalnessFactor = max(metalnessFactor, gMet);' : ''}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= vec3(1.42, 1.22, 0.98);')
      .replace('#include <opaque_fragment>', /* glsl */`
        if (uFogo.w > 0.0) { float df = distance(vMundo.xz, uFogo.xy); outgoingLight += diffuseColor.rgb * vec3(2.4, 0.60, 0.10) * uFogo.w * smoothstep(uFogo.z * 1.6, uFogo.z * 0.3, df) * (0.58 - 0.42 * inverseTransformDirection(normal, viewMatrix).y); }
        if (uCalor > -0.5) { float q = vCalor; vec3 cq = mix(vec3(0.02, 0.05, 0.16), vec3(0.0, 0.45, 0.55), smoothstep(0.0, 0.35, q)); cq = mix(cq, vec3(0.95, 0.75, 0.10), smoothstep(0.3, 0.7, q)); cq = mix(cq, vec3(1.0, 0.16, 0.05), smoothstep(0.7, 1.0, q)); outgoingLight = cq * (0.35 + 0.65 * max(dot(normal, normalize(vec3(0.3, 0.8, 0.5))), 0.0)); }
        ${pele && this.gs ? 'if (uSkinP.x > 0.0) { outgoingLight += gEm + aura(normal, normalize(vViewPosition)); }' : ''}
        #include <opaque_fragment>`);
  }

  /** aplica uma skin da loja (null = cor natural) */
  pinta(id) { const s = SKINS[this.id], c = s?.cores.find((x) => x.id === id); this.skin = c?.id ?? null; if (c) { this.uSkin.value.set(c.cor).multiplyScalar(c.tom ?? 1); this.uSkin2.value.set(c.cor2 ?? c.cor).multiplyScalar(c.tom ?? 1); this.uSkinP.value.set(c.forca, s.lum, c.tipo ?? 0); this.#grupo(grupoDe(c.tipo ?? 0)); } else { this.uSkinP.value.x = 0; this.#grupo(0); } }
  #grupo(g) { if (this.gs === g) return; this.gs = g; for (const m of this.peles ?? []) m.needsUpdate = true; }
  /** cor natural diferente (por exemplo, onça-preta) */
  tinge(cor, tom, forca, lum, tipo = 0, cor2 = cor) { this.uSkin.value.set(cor).multiplyScalar(tom); this.uSkin2.value.set(cor2).multiplyScalar(tom); this.uSkinP.value.set(forca, lum, tipo); this.#grupo(grupoDe(tipo)); }
  /** porte do animal: escala, robustez e proporção de filhote (0 adulto … 1 recém-nascido, cabeça maior) */
  porte(escala, robusto = 0, infantil = 0) { this.escala = escala; this.robusto = 1 + robusto; this.uRobusto.value = robusto; this.infantil = infantil; this.raiz.scale.setScalar(escala); this.ossos.cabeca?.scale.setScalar(1 + 0.26 * infantil); }
  /** escolhe o nível de detalhe visível: 'malha' | 'medio' | 'nivel1' | 'nivel2' */
  detalhe(n) { if (!this.niveis[n]) n = Object.keys(this.niveis)[0]; if (n === this.nivelAtual) return; this.nivelAtual = n; for (const k in this.niveis) for (const m of this.niveis[k]) m.visible = k === n; this.malhas = this.niveis[n]; }
  indiceOsso(nome) { return this.esqueleto.bones.findIndex((b) => b.name === nome); }
  triangulos() { return this.malhas.reduce((a, m) => a + m.geometry.index.count / 3, 0); }
  descarta() { this.raiz.removeFromParent(); this.esqueleto.dispose(); const mats = new Set(); for (const l of [...Object.values(this.niveis), this.aux]) for (const m of l) { mats.add(m.material); if (!this.compartilha) m.geometry.dispose(); } for (const m of mats) { if (!this.compartilha) for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose(); m.dispose(); } }
}

/** molde leve: um download, vários exemplares */
export class Molde {
  static async carrega(id, prog) { const m = new Molde(); m.id = id; m.cena = await carregaModelo(defs(id).leve, prog); return m; }
  cria(opt = {}) { return new Modelo(this.id, clonaPele(this.cena), { ...opt, compartilha: true }); }
}
