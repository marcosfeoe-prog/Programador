// Sombra analítica do estádio: calcula, por ponto, se o sol passa pela abertura
// da cobertura. Compartilhada pelo gramado, jogadores e bola.
import * as THREE from 'three';

export const stad = {
  uSun: { value: new THREE.Vector3(0.3, 0.8, 0.4) }, // direção do sol
  uRoof: { value: new THREE.Vector4(60, 42, 22, 0) }, // meia-abertura x, z, altura, força
};

const GLSL = /* glsl */ `
uniform vec3 uSun; uniform vec4 uRoof;
float stadShade(vec3 w){
  if(uRoof.w<=0.) return 1.;
  vec2 q=w.xz+uSun.xz/max(uSun.y,.05)*max(uRoof.z-w.y,0.);
  vec2 d=abs(q)-uRoof.xy+6.;
  float s=length(max(d,0.))+min(max(d.x,d.y),0.)-6.;
  return mix(1.,smoothstep(.9,-.9,s),uRoof.w);
}`;

export function stadPatch(mat, extra) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSun = stad.uSun;
    sh.uniforms.uRoof = stad.uRoof;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp4=instanceMatrix*wp4;\n#endif\nvWPos=(modelMatrix*wp4).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${GLSL}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= stadShade(vWPos);'));
    if (extra) extra(sh);
  };
  mat.customProgramCacheKey = () => 'stad' + (extra ? extra.key || 'x' : '');
}
