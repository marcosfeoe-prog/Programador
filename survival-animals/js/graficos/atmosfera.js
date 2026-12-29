// Atmosfera compartilhada: névoa do ar, absorção da água, cáusticas e tom de imagem.
// Todos os materiais do mundo passam por `atmosfera(material)`, então a transição
// ar/água é única e contínua para terreno, plantas e crocodilo.
import * as THREE from 'three';
import { GLSL_UV, VULCAO } from '../mundo/relevo.js';

export const U = {
  uTempo: { value: 0 },
  uSol: { value: new THREE.Vector3(1, 0.1, 0).normalize() },      // direção da luz principal (sol de dia, lua à noite)
  uCorSol: { value: new THREE.Color(1, 1, 1) },
  uDia: { value: new THREE.Color(1, 1, 1) },                      // luz ambiente relativa: 1 no fim de tarde, ~0,01 à noite
  uSolCeu: { value: new THREE.Vector3(1, 0, 0) }, uLuaCeu: { value: new THREE.Vector3(0, -1, 0) }, uNoite: { value: 0 },
  uIV: { value: 0 },                                              // iluminador infravermelho da visão noturna
  uHorizonte: { value: null },            // textura 1D: cor do horizonte por azimute
  uNevoa: { value: 0.0034 }, kNevoa: { value: 1 }, // névoa do dia × umidade do bioma
  uAguaCor: { value: new THREE.Color(0.052, 0.058, 0.026) },   // luz espalhada pela água turva
  uAguaExt: { value: new THREE.Vector3(1.05, 0.80, 1.25) },     // extinção por metro
  uSubmerso: { value: 0 },                 // 1 = câmera debaixo d'água
  uBreu: { value: new THREE.Vector4(0.16, 0, 1, 0) }, // luz com a profundidade: quanto some por metro, resto que os olhos adaptados ainda veem, luz na altura da câmera, abismo 0…1
  uRuido: { value: null },
  uAmbCeu: { value: new THREE.Color(0.92, 0.98, 1.02) },
  uAmbChao: { value: new THREE.Color(0.52, 0.46, 0.31) },
  uEspelho: { value: 0 },                  // 1 = passe de reflexo (corta o que está abaixo d'água)
  uReta: { value: 0 },                     // 1 = sem refração (modo diagnóstico: a malha precisa coincidir com o esqueleto)
  uExposicao: { value: 1.0 },
  uSombraTex: { value: null },             // sombra/oclusão pré-calculada das copas
  uFoco: { value: new THREE.Vector4(0, 0, 0, 25) }, // centro e alcance das sombras dinâmicas
  uAlturaTex: { value: null },
  uBio: { value: null }, uBio2: { value: null }, // pesos dos biomas: [Amazônia, Caatinga, Litoral, mar] e [vulcânico, serra, recife, savana]
  uTerra: { value: 0 },                    // o quanto a terra subiu em relação à água (seca) ou desceu (cheia)
  uClima: { value: new THREE.Vector4(0, 0, 0, 0) }, // molhado, neve, seca, cinza vulcânica
  uLava: { value: new THREE.Vector4(0, 0, 0, 1) },  // frente da corrente, brilho, tempo próprio, crosta
  uChuva: { value: 0 },                    // força da chuva 0…1
  uMarE: { value: new THREE.Vector4(0.16, 0.010, 0, 1) }, // estado da água: ondas do mar, agitação da água doce, chuva, vento
  uVento: { value: 1 }, uTempoV: { value: 0 },      // força do vento e relógio do vento (corre mais na ventania)
  tFluxo: { value: null }, tOnda: { value: null }, uOnda: { value: new THREE.Vector4(0, 0, 22, 0) }, // simulação de ondas em volta do animal: textura, centro, área, ligada
  uCroc: { value: Array.from({ length: 7 }, () => new THREE.Vector4(0, -99, 0, 0)) },
};

export const GLSL_VERT = GLSL_UV + /* glsl */`
varying vec3 vMundo; varying vec4 vNevoa;
uniform sampler2D uHorizonte; uniform float uNevoa; uniform vec3 uSol;
vec4 nevoaAr(vec3 wp){
  vec3 v = wp - cameraPosition; float L = length(v); v /= max(L, 1e-3);
  float az = atan(v.x, v.z) * 0.15915494 + 0.5;
  vec3 c = texture2D(uHorizonte, vec2(az, 0.5)).rgb;
  float s = max(dot(v, uSol), 0.0);
  c *= 1.0 + 0.35 * s * s * s;
  float alt = exp(-max(min(cameraPosition.y, wp.y), 0.0) * 0.045);
  float d = max(L - 14.0, 0.0);
  float f = 1.0 - exp(-uNevoa * d * mix(0.55, 1.0, alt) * (1.0 + 0.6 * s * s));
  return vec4(c, clamp(f, 0.0, 0.97));
}
/** Gargantula é visto do mapa inteiro: a montanha e o que cresce nela recebem menos névoa */
void nevoaVulcao(vec3 w){ float gv = smoothstep(${VULCAO.r + 30}.0, ${VULCAO.r - 40}.0, distance(w.xz, vec2(${VULCAO.x}.0, ${VULCAO.z}.0))) * smoothstep(120.0, 420.0, distance(w, cameraPosition)); vNevoa.a = mix(vNevoa.a, 1.0 - pow(1.0 - vNevoa.a, mix(0.40, 0.16, smoothstep(6.0, 90.0, w.y))), gv); }
uniform float uSubmerso, uEspelho, uReta;
/** posição aparente: a luz dobra ao sair da água e o fundo parece mais raso (n = 1,333; no olhar rasante, mais ainda) */
vec3 aparente(vec3 w){ if (w.y >= 0.0 || uReta > 0.5 || uSubmerso > 0.5 || uEspelho > 0.5 || cameraPosition.y <= 0.0) return w; vec3 v = cameraPosition - w; float c = clamp(cameraPosition.y / max(length(v.xz) * 0.8 + cameraPosition.y, 0.01), 0.0, 1.0); w.y *= mix(0.60, 0.752, c); return w; }`;

export const GLSL_FRAG = GLSL_UV + /* glsl */`
varying vec3 vMundo; varying vec4 vNevoa;
uniform vec3 uAguaCor, uAguaExt, uDia; uniform vec4 uBreu; uniform float uTempo, uEspelho, uSubmerso, uIV; uniform sampler2D uRuido;
float causticas(vec2 p){
  float a = texture2D(uRuido, p * 0.16 + vec2(uTempo * 0.012, uTempo * 0.017)).g;
  float b = texture2D(uRuido, p * 0.19 + vec2(-uTempo * 0.015, uTempo * 0.009) + 0.37).g;
  return min(a, b);
}
vec3 aplicaAr(vec3 c, vec3 wp){
  if (uEspelho > 0.5) return mix(c, vNevoa.rgb, vNevoa.a); // reflexo: a câmera espelhada fica sob a água, mas o caminho da luz é todo no ar
  float cy = cameraPosition.y, py = wp.y;
  if (py < 0.0 || cy < 0.0) {
    vec3 v = wp - cameraPosition; float L = length(v); float uw;
    if (cy < 0.0 && py < 0.0) uw = L;
    else if (cy < 0.0) uw = L * cy / (cy - py);
    else { float s2 = 1.0 - (v.y * v.y) / (L * L); uw = -py / sqrt(1.0 - s2 / 1.777); } // raio refratado
    float prof = max(-py, 0.0);
    // luz do sol filtrada pela coluna d'água + cáusticas suaves
    vec3 filtro = exp(-uAguaExt * mix(0.34, 0.5, uSubmerso) * prof);
    if (prof > 0.0 && prof < 5.0) filtro *= 1.0 + (causticas(wp.xz + wp.y * 0.6) - 0.28) * 1.7 * min(uDia.g * 1.3, 1.0) * smoothstep(0.0, 0.25, prof) * exp(-prof * 0.55);
    filtro = max(filtro, vec3(0.20, 0.50, 1.0) * uBreu.y * 1.9); c *= filtro;
    vec3 tr = exp(-uAguaExt * uw);
    float ym = cy + (py - cy) * 0.5 * min(1.0, 13.0 / max(uw, 0.1)); // a luz espalhada que chega ao olho vem dos primeiros metros: ao longe, tudo tende à mesma cor
    vec3 meio = uAguaCor * mix(1.0, exp(-max(-ym, 0.0) * uBreu.x) + uBreu.y, uSubmerso);
    if (cy < 0.0) c *= 1.9;
    c = c * tr + meio * (1.0 - tr);
  }
  if (cy >= 0.0) c = mix(c, vNevoa.rgb, vNevoa.a);
  return c;
}`;

/** Liga o material à atmosfera. `extra(shader)` permite alterações adicionais. */
export function atmosfera(mat, extra, chave = '') {
  const ambiente = !mat.isMeshStandardMaterial;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_VERT);
    if (!s.vertexShader.includes('//@mundo')) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', /* glsl */`
      #include <project_vertex>
      { vec4 w4 = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        w4 = instanceMatrix * w4;
      #endif
      vMundo = (modelMatrix * w4).xyz; vNevoa = nevoaAr(vMundo); if (vMundo.y < 0.0) { vec3 ap = aparente(vMundo); if (ap.y != vMundo.y) { mvPosition = viewMatrix * vec4(ap, 1.0); gl_Position = projectionMatrix * mvPosition; } } /*@fim*/ }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_FRAG + (ambiente ? '\nuniform vec3 uAmbCeu, uAmbChao;' : ''))
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = aplicaAr(gl_FragColor.rgb, vMundo);\n#include <tonemapping_fragment>');
    if (ambiente) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', /* glsl */`
      #include <lights_fragment_begin>
      irradiance += PI * uDia * mix(uAmbChao, uAmbCeu, 0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));`);
    else s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance *= uDia; radiance *= uDia;');
    // iluminador da visão noturna: sai da câmera e cai com a distância
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n if (uIV > 0.0) { float dI = length(vViewPosition); reflectedLight.directDiffuse += diffuseColor.rgb * uIV * (0.30 + 0.70 * abs(dot(normal, vViewPosition / dI))) / (1.0 + dI * dI * 0.010); }');
    s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#if defined(OPAQUE) && !defined(TONE_MAPPING)\n if (uEspelho < 0.5) gl_FragColor.a = distance(vMundo, cameraPosition);\n#endif'); // no HDR, o alfa guarda a distância: a água sabe o que está à frente e atrás dela
    if (extra) extra(s);
  };
  mat.customProgramCacheKey = () => mat.type + '|' + chave;
  return mat;
}

/** Curva de tom fílmica + correção de cor discreta (sombras frias, luzes quentes, saturação contida). */
export const GLSL_TOM = /* glsl */`
    vec3 tomFilme(vec3 c, float ex){
      c *= ex;
      // ajuste ACES (Hill) com ombro suave
      mat3 A = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
      mat3 B = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
      c = A * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); c = clamp(B * c, 0.0, 1.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 0.90);
      c *= mix(vec3(0.965, 0.995, 1.04), vec3(1.02, 1.0, 0.955), smoothstep(0.05, 0.65, l));
      return clamp(c, 0.0, 1.0);
    }`;
export function instalaTom() { THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, `${GLSL_TOM}\n vec3 CustomToneMapping(vec3 c){ return tomFilme(c, toneMappingExposure); }`); }
