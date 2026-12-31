// Material cel shading próprio: três faixas de luz, sombra colorida, brilho em faixa,
// luz de contorno, reflexo estilizado de vidro, retícula de quadrinhos e padrões pintados.
import * as THREE from 'three';

export const MAT = { MATTE: 0, GLOSS: 1, HAIR: 2, GLOW: 3, GLASS: 4, CAMO: 5, FUR: 6, SKIN: 7, LEAF: 8, FLAG: 9, METAL: 10 };

// Uniforms compartilhados por referência entre todos os materiais.
export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Color(1.18, 1.04, 0.84) },
  uShade: { value: new THREE.Color(0.5, 0.44, 0.74) },
  uSkyC: { value: new THREE.Color(0.42, 0.56, 0.86) },
  uGndC: { value: new THREE.Color(0.62, 0.42, 0.36) },
  uFogC: { value: new THREE.Color(1.0, 0.72, 0.62) },
  uFogR: { value: new THREE.Vector2(70, 330) },
  uInk: { value: new THREE.Color(0.012, 0.006, 0.022) },
  uPat: { value: null },
  uDots: { value: 0 },
  uRes: { value: new THREE.Vector2(1280, 720) },
  uLine: { value: 1 },
  uPL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) }, // luzes rápidas (xyz, raio)
  uPC: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) },
};

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export { NOISE };

const VERT = `
attribute vec4 aCol; attribute vec2 aMP;
varying vec4 vCol; varying vec3 vN, vV, vW, vB; varying vec2 vT; varying vec2 vMP;
uniform float uTime; uniform vec2 uCell;
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
void main(){
  vCol = aCol; vMP = aMP; vT = uv + uCell; vB = position;
  #ifdef USE_INSTANCING_COLOR
    vCol.rgb *= instanceColor;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vN = transformedNormal;
  #include <begin_vertex>
  #include <skinning_vertex>
  mat4 tbM = modelMatrix;
  #ifdef USE_INSTANCING
    tbM = modelMatrix * instanceMatrix;
  #endif
  #ifndef NOWIND
  if (aMP.x > 7.5 && aMP.x < 9.5) {
    vec3 w0 = (tbM * vec4(transformed, 1.)).xyz;
    float amp = aMP.x > 8.5 ? .10 : .045;
    float f = aMP.x > 8.5 ? 5. : 1.7;
    transformed.x += sin(uTime * f + w0.x * .7 + w0.z * .9) * amp * clamp(w0.y * .4, 0., 2.);
    transformed.z += cos(uTime * f * .83 + w0.z * .6 + w0.y) * amp * clamp(w0.y * .4, 0., 2.);
  }
  #endif
  #include <project_vertex>
  vec4 worldPosition = tbM * vec4(transformed, 1.);
  #include <shadowmap_vertex>
  vV = -mvPosition.xyz; vW = worldPosition.xyz;
}`;

const FRAG = `
precision highp sampler2DArray;
varying vec4 vCol; varying vec3 vN, vV, vW, vB; varying vec2 vT; varying vec2 vMP;
uniform float uTime, uOpacity, uDots, uFlash, uShadeAmt, uGlow; uniform vec2 uRes, uFogR;
uniform vec3 uSun, uShade, uSkyC, uGndC, uFogC, uTint, uFlashC;
uniform vec4 uPL[4]; uniform vec3 uPC[4];
#ifdef USE_PAT
uniform sampler2DArray uPat;
#endif
#ifdef TBMAP
uniform sampler2D uMap;
#endif
#ifdef FX
uniform sampler2D uFx;
#endif
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
${NOISE}
vec3 s2l(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
#ifdef FX
${/* pinturas animadas das skins lendárias */''}
vec3 fxPaint(vec3 base, vec4 m, inout vec3 glow, vec3 N, vec3 V){
  vec2 p = vT;
  #if FX == 1
    float y = p.y * 9.; float n = fbm(vec2(p.x * 16. , y * 1.1 - uTime * 2.6)); float n2 = fbm(vec2(p.x * 30. + 4., y * 2. - uTime * 4.));
    float f = smoothstep(.28, .75, n * .75 + n2 * .35);
    vec3 fire = mix(vec3(.75,.05,.0), vec3(1.,.38,.02), smoothstep(.2,.5,f)); fire = mix(fire, vec3(1.,.9,.25), smoothstep(.55,.85,f));
    base = mix(base, fire, m.r * smoothstep(.12, .3, f)); glow += fire * m.r * smoothstep(.2,.5,f) * .9;
    glow += vec3(1.,.55,.1) * m.g * (1.1 + .7 * sin(uTime * 5.));
    float sh = pow(max(0., sin(p.x * 14. + p.y * 9. - uTime * 2.2)), 14.); base += vec3(1.,.75,.3) * sh * m.b * .8;
  #elif FX == 2
    vec2 c = vec2(.53, fract(p.y) > .5 ? .806 : .306); vec2 q = vec2(p.x, fract(p.y)); vec2 d = (q - c) * 2.5; float r = length(d);
    float a = atan(d.y, d.x); float tw = .55 / (r + .12);
    vec2 w = q * 7. + vec2(cos(a + tw - uTime * .5), sin(a + tw - uTime * .5)) * .9;
    float n = fbm(w + uTime * .12), n2 = fbm(w * 1.7 - uTime * .2 + 7.);
    vec3 neb = mix(vec3(.05,.02,.2), vec3(.55,.08,.75), smoothstep(.3,.6,n)); neb = mix(neb, vec3(.05,.65,.95), smoothstep(.45,.72,n2)); neb = mix(neb, vec3(1.,.55,.8), smoothstep(.62,.8,n) * .8);
    vec2 g = floor(q * 90.), gf = fract(q * 90.) - .5; float s = step(.965, h21(g)) * smoothstep(.42,.05,length(gf)) * (.5 + .5 * sin(uTime * 4. + h21(g + 3.) * 40.));
    neb += s * 1.4;
    float ring = smoothstep(.05,.0,abs(r - .115 - .012 * sin(a * 3. - uTime * 3.))) ; float disk = smoothstep(.2,.11,r) * (.6 + .4 * sin(a * 2. - r * 40. + uTime * 7.));
    neb = mix(neb, vec3(1.,.72,.3), disk); neb += vec3(1.,.85,.5) * ring; neb = mix(neb, vec3(0.), smoothstep(.1,.085,r));
    base = mix(base, neb * .8, m.r); glow += neb * neb * m.r * .22;
  #elif FX == 3
    float n = fbm(p * vec2(18., 18.) + vec2(uTime * .25, -uTime * .5)); float pu = .75 + .35 * sin(uTime * 2.4 + n * 9.);
    vec3 lava = mix(vec3(.85,.08,.0), vec3(1.,.55,.05), smoothstep(.3,.55,n)); lava = mix(lava, vec3(1.,.95,.45), smoothstep(.58,.72,n));
    base = mix(base, lava, m.r); glow += lava * m.r * pu * 1.1; glow += vec3(.5,.08,.0) * m.g * pu * .5;
  #elif FX == 4
    float fr = 1. - abs(dot(N, V)); vec2 g = floor(p * 70.), gf = fract(p * 70.) - .5; float ph = fract(uTime * .45 + h21(g) * 9.);
    float st = step(.93, h21(g + 9.)) * smoothstep(.0,.15,ph) * smoothstep(.45,.15,ph); float cr = smoothstep(.12,.0,abs(gf.x)*abs(gf.y)*18.) * smoothstep(.5,.1,length(gf));
    base = mix(base, vec3(.75,.95,1.), fr * .55 * m.r); glow += vec3(.7,.95,1.) * st * cr * 2.2 * m.r;
    float sw = smoothstep(.06,.0,abs(fract(p.x * .9 + p.y * .45 - uTime * .22) - .5)); glow += vec3(.35,.75,1.) * sw * .55 * m.r; glow += vec3(.2,.6,1.) * m.g * (.6 + .4 * sin(uTime * 2.));
  #elif FX == 5
    vec3 R = reflect(-V, N); float b = R.y * .5 + .5; float band = smoothstep(.45,.5,b) * .55 + smoothstep(.72,.75,b) * .6 - smoothstep(.3,.25,b) * .35;
    base = mix(base, base * (.8 + band), m.r); float sw = smoothstep(.05,.0,abs(fract(p.x * .8 - p.y * .5 - uTime * .28) - .5)); glow += vec3(1.,.85,.4) * sw * .8 * m.r;
    glow += vec3(1.,.05,.12) * m.g * (.45 + .4 * sin(uTime * 3.)); glow += m.b * vec3(1.) * (.5 + .5 * sin(uTime * 6. + p.x * 60.)) * .8;
  #elif FX == 6
    float fl = .8 + .2 * sin(uTime * 9.) * sin(uTime * 3.1); glow += base * m.r * 1.15 * fl;
  #elif FX == 7
    float n = fbm(p * vec2(9., 11.) + vec2(uTime * .3, -uTime * .22)); float s = smoothstep(.38,.62,n);
    base = mix(base, mix(vec3(.05,.12,.4), vec3(.3,.75,1.), s), m.r * .75); glow += vec3(.15,.5,1.) * m.r * s * .6; glow += vec3(.7,.95,1.) * m.g * (.4 + .25 * sin(uTime * 2.6));
  #endif
  return base;
}
#endif
void main(){
  float mt = floor(vMP.x + .5);
  vec4 col = vec4(s2l(vCol.rgb), 1.); float ao = vCol.a;
  #ifdef USE_PAT
    vec4 pt = texture(uPat, vec3(vT, floor(vMP.y + .5)));
    col.rgb = mix(vec3(1.), col.rgb, pt.a) * s2l(pt.rgb) * 1.06;
  #endif
  #ifdef TBMAP
    vec4 mx = texture2D(uMap, vT);
    #ifdef MASKED
      col.rgb = mix(col.rgb, s2l(mx.rgb), step(mt, .5) );
    #else
      col.rgb *= s2l(mx.rgb); col.a *= mx.a;
      #ifdef CUT
      if (mx.a < .4) discard;
      #endif
    #endif
  #endif
  col.rgb *= uTint;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  vec3 glow = vec3(0.);
  float spec = 0., hairB = 0.;
  if (mt == 5.) { float n = vn3(vB * 13.) + .5 * vn3(vB * 27. + 9.); col.rgb *= n > .93 ? 1.55 : n > .74 ? 1. : n > .55 ? .62 : .36; }
  else if (mt == 6.) { float n = vn3(vB * vec3(70., 22., 70.)); col.rgb *= .86 + .24 * smoothstep(.35,.65,n); }
  #ifdef FX
    #ifdef MASKED
    if (mt < .5)
    #endif
    { vec4 fm = texture2D(uFx, vT); col.rgb = fxPaint(col.rgb, fm, glow, N, V); }
  #endif

  // Sol
  float sh = 1.; vec3 L = vec3(0., 1., 0.);
  #if NUM_DIR_LIGHTS > 0
    L = directionalLights[0].direction;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if (receiveShadow) { DirectionalLightShadow d = directionalLightShadows[0];
        sh = getShadow(directionalShadowMap[0], d.shadowMapSize, d.shadowIntensity, d.shadowBias, d.shadowRadius, vDirectionalShadowCoord[0]); }
    #endif
  #endif
  sh *= uShadeAmt;
  float nl = dot(N, L); if (mt == 8.) nl = nl * .7 + .3;
  float wAO = smoothstep(.12, .62, ao);
  float litR = nl * .5 + .5; float edge = .5 + (1. - wAO) * .22;
  float lit = smoothstep(edge - .012, edge + .03, litR) * smoothstep(.35, .65, sh);
  // retícula de quadrinhos na passagem luz/sombra
  if (uDots > 0.) { vec2 q = mat2(.707,-.707,.707,.707) * gl_FragCoord.xy / (uRes.y / 150.); float r = length(fract(q) - .5);
    float band = smoothstep(edge + .16, edge, litR) * smoothstep(.35,.65,sh); lit *= 1. - uDots * step(r, band * .5) * .5; }
  float hi = smoothstep(.86, .885, litR) * lit;
  vec3 nw = normalize((vec4(N, 0.) * viewMatrix).xyz);
  vec3 hemi = mix(uGndC, uSkyC, nw.y * .5 + .5);
  vec3 c0 = col.rgb;
  vec3 shade = c0 * uShade; shade = mix(shade, c0 * c0 * vec3(1.05,.7,.95), .25);
  if (mt == 7.) shade = mix(shade, c0 * vec3(.86,.45,.5), .55);
  vec3 c = mix(shade, c0 * uSun, lit) + c0 * hemi * .30 * (.45 + .55 * ao) + c0 * hi * .13;
  // brilho
  vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.);
  if (mt == 1.) { spec = smoothstep(.955, .968, nh) * .75 + smoothstep(.86,.88,nh) * .10; }
  else if (mt == 10.) { vec3 R = reflect(-V, N); float ry = (vec4(R,0.) * viewMatrix).y; float b = smoothstep(.12,.16,ry) * .30 - smoothstep(-.05,-.12,ry) * .22 + smoothstep(.62,.66,ry) * .25; c *= 1. + b; spec = smoothstep(.95,.965,nh) * .8; }
  else if (mt == 2.) { float b = nw.y + .10 * sin(vB.x * 60.) * sin(vB.z * 47.); hairB = smoothstep(.50,.53,b) * smoothstep(.74,.71,b); c += c0 * hairB * .75 * (lit * .7 + .3); }
  else if (mt == 7.) { spec = smoothstep(.975,.99,nh) * .07; }
  c += uSun * spec * (lit * .8 + .2);
  if (mt == 4.) { // vidro pintado: faixas diagonais que deslizam com o olhar
    vec3 R = reflect(-V, N); vec3 rw = normalize((vec4(R, 0.) * viewMatrix).xyz);
    vec3 sky = mix(vec3(1.,.72,.55), vec3(.25,.62,.98), smoothstep(-.1,.5,rw.y));
    float s = fract((vT.x + vT.y) * .55 + rw.x * .6 + rw.y * .5); float st = smoothstep(.0,.03,s) * smoothstep(.26,.23,s) + smoothstep(.31,.34,s) * smoothstep(.42,.39,s) * .8;
    c = mix(c0 * .8, sky, .5) + st * .38;
  }
  if (mt == 3.) { c = c0 * 1.18; glow += c0 * .55; }
  // luz de recorte
  float fr = 1. - max(dot(N, V), 0.);
  float rim = smoothstep(.66, .74, fr + (nl * .12)) * (.25 + .75 * lit); c += (c0 * .55 + uSun * .12) * rim * (mt == 8. || mt == 4. ? .35 : .8) RIMX;
  // luzes rápidas (tiros, explosões)
  #ifdef PLIGHT
  for (int i = 0; i < 4; i++) { vec3 d = uPL[i].xyz - vW; float r = length(d) / max(uPL[i].w, .001); if (r < 1.) { float a = smoothstep(1.,.75,r) * .5 + smoothstep(.55,.4,r) * .5; float b = smoothstep(-.05,.05,dot(nw, d)); c += c0 * uPC[i] * a * (b * .8 + .2); } }
  #endif
  c += glow * (1. + uGlow);
  c = mix(c, uFlashC, uFlash);
  #ifndef NOFOG
  float fd = length(vV); float fg = smoothstep(uFogR.x, uFogR.y, fd) * .82; c = mix(c, uFogC, fg);
  #endif
  float g = dot(c, vec3(.299,.587,.114)); c = max(vec3(0.), mix(vec3(g), c, 1.14));
  gl_FragColor = vec4(c, col.a * uOpacity);
  #include <colorspace_fragment>
}`;

export function toon(o = {}) {
  const defines = {};
  if (o.pat) defines.USE_PAT = '';
  if (o.map) defines.TBMAP = '';
  if (o.masked) defines.MASKED = '';
  if (o.cut) defines.CUT = '';
  if (o.fx) defines.FX = o.fx;
  if (o.noFog) defines.NOFOG = '';
  if (o.noWind) defines.NOWIND = '';
  if (o.plight !== false && toon.plight) defines.PLIGHT = '';
  const m = new THREE.ShaderMaterial({
    defines, lights: true, vertexShader: VERT, fragmentShader: FRAG.replace('RIMX', o.rim !== undefined ? `* ${o.rim.toFixed(2)}` : ''),
    side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U,
      uOpacity: { value: o.opacity ?? 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color(1, 1, 1) },
      uShadeAmt: { value: 1 }, uGlow: { value: 0 }, uCell: { value: new THREE.Vector2() }, uMap: { value: o.map || null }, uFx: { value: o.fxMap || null },
    },
  });
  if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -o.offset; m.polygonOffsetUnits = -o.offset; }
  return m;
}
toon.plight = true;

// Contorno: casco invertido com espessura em pixels, que afina com a distância.
const OV = `
#ifdef HASON
attribute vec3 aOn;
#endif
attribute vec4 aCol; attribute vec2 aMP;
uniform float uTime, uLine, uW, uMaxW; uniform vec2 uRes, uFogR; varying float vF; varying vec3 vC;
#include <common>
#include <skinning_pars_vertex>
void main(){
  vec3 objectNormal = ONRM;
  #ifdef USE_TANGENT
  vec3 objectTangent = vec3(1.,0.,0.);
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  mat4 tbM = modelMatrix;
  #ifdef USE_INSTANCING
    tbM = modelMatrix * instanceMatrix;
  #endif
  #ifndef NOWIND
  if (aMP.x > 7.5 && aMP.x < 9.5) {
    vec3 w0 = (tbM * vec4(transformed, 1.)).xyz; float amp = aMP.x > 8.5 ? .10 : .045; float f = aMP.x > 8.5 ? 5. : 1.7;
    transformed.x += sin(uTime * f + w0.x * .7 + w0.z * .9) * amp * clamp(w0.y * .4, 0., 2.);
    transformed.z += cos(uTime * f * .83 + w0.z * .6 + w0.y) * amp * clamp(w0.y * .4, 0., 2.);
  }
  #endif
  #include <project_vertex>
  #ifdef FLIP_SIDED
    transformedNormal = -transformedNormal; // o three.js inverte a normal em BackSide
  #endif
  float d = -mvPosition.z; float px = mix(3.1, 1.15, smoothstep(3., 60., d)) * uLine * uW * uRes.y / 1080.; px = max(px, .75);
  float wpp = 2. * d / (projectionMatrix[1][1] * uRes.y);
  float w = min(px * wpp, uMaxW);
  mvPosition.xyz += normalize(transformedNormal) * w;
  gl_Position = projectionMatrix * mvPosition;
  vF = smoothstep(uFogR.x, uFogR.y * .8, d); vC = aCol.rgb;
}`;
const OF = `uniform vec3 uInk, uFogC, uOut; uniform float uOutA, uOpacity; varying float vF; varying vec3 vC;
void main(){ vec3 c = mix(uInk + vC * vC * .035, uOut, uOutA); gl_FragColor = vec4(mix(c, uFogC, vF * .9), uOpacity);
#include <colorspace_fragment>
}`;
export function outline(o = {}) {
  return new THREE.ShaderMaterial({
    defines: o.on === false ? {} : { HASON: '' }, vertexShader: OV.replace('ONRM', o.on === false ? 'normal' : 'aOn'), fragmentShader: OF, side: THREE.BackSide, transparent: !!o.transparent,
    uniforms: { ...U, uW: { value: o.w ?? 1 }, uMaxW: { value: o.max ?? 0.05 }, uOut: { value: new THREE.Color(0, 0, 0) }, uOutA: { value: 0 }, uOpacity: { value: 1 } },
  });
}

// Reserva uma luz rápida (sem custo extra de draw call).
let plI = 0;
const PL = [0, 1, 2, 3].map(() => ({ t: 0, d: 1, c: new THREE.Color(), r: 0 }));
export function flashLight(x, y, z, r, color, dur = 0.09, k = 1.4) {
  const i = plI++ % 4, l = PL[i];
  l.t = l.d = dur; l.c.set(color).multiplyScalar(k); l.r = r; U.uPL.value[i].set(x, y, z, r); U.uPC.value[i].copy(l.c);
}
export function stepLights(dt) {
  for (let i = 0; i < 4; i++) { const l = PL[i]; if (l.t <= 0) continue; l.t -= dt; const k = Math.max(0, l.t / l.d); U.uPC.value[i].copy(l.c).multiplyScalar(k); U.uPL.value[i].w = l.t <= 0 ? 0 : l.r * (0.7 + 0.3 * k); }
}
