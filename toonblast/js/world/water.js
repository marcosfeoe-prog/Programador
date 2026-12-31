// Água pintada, jatos do chafariz, telões de três faces e as propagandas.
import * as THREE from 'three';
import { U, NOISE } from '../render/toon.js';
import { TAU } from '../core/util.js';

const FOG = `float fd=length(vV);c=mix(c,uFogC,smoothstep(uFogR.x,uFogR.y,fd)*uFogK);`;
export function waterMat(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFogC: U.uFogC, uFogR: U.uFogR, uK: { value: o.k || 1 }, uFoam: { value: o.foam || 0 }, uSea: { value: o.sea ? 1 : 0 }, uFogK: { value: o.sea ? 0.9 : 0.8 } }, transparent: true, depthWrite: !!o.sea,
    vertexShader: `varying vec3 vW,vV;varying vec2 vL;uniform float uTime,uSea;void main(){vec3 p=position;vL=p.xy;vec4 w=modelMatrix*vec4(p,1.);if(uSea>.5){w.y+=(sin(w.x*.12+uTime*.8)+sin(w.z*.17+uTime*1.1))*.10*smoothstep(72.,110.,w.z)*3.;}vW=w.xyz;vec4 m=viewMatrix*w;vV=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vW,vV;varying vec2 vL;uniform float uTime,uK,uFoam,uSea,uFogK;uniform vec3 uFogC;uniform vec2 uFogR;${NOISE}
vec2 h22(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float vor(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h22(n+g);o=.5+.4*sin(uTime*.9+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){vec2 p=vW.xz*uK;p+=vec2(sin(p.y*1.3+uTime),cos(p.x*1.1+uTime*.8))*.12;vec3 deep=vec3(.02,.42,.66),mid=vec3(.06,.66,.80),lite=vec3(.45,.93,.95);float a=.86;vec3 c;
if(uSea>.5){float d=smoothstep(66.,130.,vW.z);p=vW.xz*mix(.55,.12,smoothstep(70.,160.,vW.z));float v=vor(p);c=mix(vec3(.18,.82,.84),mix(vec3(.04,.55,.78),vec3(.16,.30,.66),smoothstep(120.,420.,vW.z)),d);float ln=(1.-smoothstep(.04,.09+fwidth(p.y)*.6,v))*smoothstep(.55,.12,fwidth(p.y));c=mix(c,mix(vec3(.75,1.,1.),vec3(1.,.80,.62),smoothstep(90.,300.,vW.z)),ln*(.55-.35*smoothstep(80.,260.,vW.z)));
float sun=smoothstep(.55,.0,abs(vW.x*.9+vW.z*.62-20.)/(40.+vW.z*.5));float gl=smoothstep(.62,.68,vn(vec2(vW.x*.09,vW.z*.42-uTime*.8)))*sun*smoothstep(80.,160.,vW.z);c=mix(c,vec3(1.,.86,.55),gl*.9);
float sh=66.4+sin(vW.x*.35)*.5+sin(vW.x*.9+1.)*.25+sin(uTime*.7+vW.x*.05)*1.1;float e=vW.z-sh;if(e<0.)discard;float fo=smoothstep(.75+.25*sin(vW.x*3.+uTime),.55,e)+smoothstep(.16,.0,abs(e-1.9-.4*sin(vW.x*.8+uTime*.6)))*step(.35,vn(vW.xz*vec2(1.2,2.)));c=mix(c,vec3(1.),clamp(fo,0.,1.));a=mix(.62,1.,smoothstep(.3,7.,e));a=max(a,clamp(fo,0.,1.));}
else{float v=vor(p);c=mix(mid,deep,.35+.25*sin(p.x*.6+p.y*.5));c=mix(c,lite,1.-smoothstep(.05,.11,v));c=mix(c,vec3(1.),smoothstep(.72,.78,vn(p*2.2+uTime*.4))*.6);if(uFoam>0.){float r=length(vL);c=mix(c,vec3(1.),smoothstep(uFoam-.42+.1*sin(atan(vL.y,vL.x)*14.+uTime*2.),uFoam-.3,r));}a=.8;}
${FOG}gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}`,
  });
}
export function jetMat() {
  return new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `varying vec2 vT;void main(){vT=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 vT;uniform float uTime;${NOISE}void main(){float e=abs(vT.x-.5)*2.;float n=vn(vec2(vT.x*6.,vT.y*5.-uTime*5.));float s=step(.5,n);vec3 c=mix(vec3(.30,.80,.95),vec3(1.),s);float a=smoothstep(1.,.8,e+n*.25);if(a<.4)discard;gl_FragColor=vec4(c,.86);
#include <colorspace_fragment>
}` });
}
export function adMat(tex, seed = 0) {
  return new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uMap: { value: tex }, uS: { value: seed }, uFogC: U.uFogC, uFogR: U.uFogR, uFogK: { value: 0.7 } }, vertexShader: `varying vec2 vT;varying vec3 vV;void main(){vT=uv;vec4 m=modelViewMatrix*vec4(position,1.);vV=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 vT;varying vec3 vV;uniform sampler2D uMap;uniform float uTime,uS,uFogK;uniform vec3 uFogC;uniform vec2 uFogR;
vec3 ad(float i,vec2 u){i=mod(i,8.);vec2 o=vec2(mod(i,2.),3.-floor(i/2.));return pow(texture2D(uMap,(o+clamp(u,.004,.996))/vec2(2.,4.)).rgb,vec3(2.2));}
void main(){float T=uTime/5.5+uS*1.37,k=floor(T),f=fract(T);float n=16.,si=floor(vT.x*n),lx=fract(vT.x*n);float t=clamp((f*5.5-4.4-si/n*.35)/.7,0.,1.);t=t*t*(3.-2.*t);float w=1.-t;vec3 c;
if(lx<w)c=ad(k+uS,vec2((si+lx/max(w,.001))/n,vT.y))*mix(1.,.55,t);else c=ad(k+uS+1.,vec2((si+(lx-w)/max(1.-w,.001))/n,vT.y))*mix(.55,1.,t);
c*=1.-.35*smoothstep(.44,.5,abs(lx-.5))*step(.001,t);c*=1.08;${FOG}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
}
// Oito anúncios fictícios ilustrados num atlas 2 x 4.
export function adAtlas(S) {
  const W = S * 2, H = S * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), k = S / 512; const INK = '#1a1026';
  const T = (t, x, y, s, f, o = {}) => { c.save(); c.translate(x, y); c.rotate(o.r || 0); c.font = `${s}px "Titan One"`; c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = s * 0.26; c.strokeStyle = o.ink || INK; if (o.ink !== 'none') c.strokeText(t, 0, s * 0.05); c.fillStyle = f; c.fillText(t, 0, 0); c.restore(); };
  const E = (x, y, a, b, f, l = 5, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fillStyle = f; c.fill(); if (l) { c.lineWidth = l; c.strokeStyle = INK; c.stroke(); } };
  const R = (x, y, w, h, q, f, l = 5) => { c.beginPath(); c.roundRect(x, y, w, h, q); c.fillStyle = f; c.fill(); if (l) { c.lineWidth = l; c.strokeStyle = INK; c.stroke(); } };
  const rays = (a, b, x = 256, y = 128) => { c.fillStyle = a; c.fillRect(0, 0, 512, 256); c.fillStyle = b; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, 600, (i / 14) * TAU, ((i + 0.5) / 14) * TAU); c.fill(); } };
  const dots = (col, s = 20) => { c.fillStyle = col; for (let y = 0; y < 260; y += s) for (let x = (y / s) % 2 ? s / 2 : 0; x < 520; x += s) { c.beginPath(); c.arc(x, y, s * 0.3 * (y / 256), 0, TAU); c.fill(); } };
  const A = [
    () => { rays('#ff4f8b', '#ff78a8'); c.save(); c.translate(400, 132); c.rotate(0.16); R(-46, -88, 92, 176, 18, '#3fc9f0'); R(-46, -40, 92, 74, 0, '#fff', 0); T('POP', 0, -2, 40, '#ff3d5a'); R(-40, -98, 80, 16, 6, '#e6e9f5'); c.restore(); for (let i = 0; i < 12; i++) E(330 + ((i * 47) % 160), 30 + ((i * 71) % 200), 5 + (i % 4) * 2, 5 + (i % 4) * 2, 'rgba(255,255,255,.75)', 0); T('REFRI POP', 160, 96, 56, '#ffd23f', { r: -0.06 }); T('ESTOURA NA BOCA!', 160, 160, 27, '#fff', { r: -0.06 }); },
    () => { rays('#ffb02e', '#ffc65c', 130, 128); E(130, 190, 96, 26, '#e39a45'); R(38, 142, 184, 30, 14, '#7a4028'); c.beginPath(); c.moveTo(34, 146); for (let i = 0; i < 9; i++) c.quadraticCurveTo(46 + i * 24, i % 2 ? 120 : 160, 58 + i * 21, 142); c.lineWidth = 14; c.strokeStyle = '#58c95c'; c.stroke(); c.beginPath(); c.ellipse(130, 128, 96, 76, 0, Math.PI, TAU); c.fillStyle = '#f0a04b'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); for (let i = 0; i < 9; i++) E(70 + ((i * 37) % 120), 74 + ((i * 23) % 40), 6, 4, '#fff2c9', 2); T('BURGÃO', 360, 92, 62, '#ff3d3d', { r: 0.04 }); T('TÃO GRANDE QUE', 360, 150, 25, '#fff'); T('VOCÊ ENTRA NELE', 360, 182, 25, '#fff'); },
    () => { c.fillStyle = '#5b2fb8'; c.fillRect(0, 0, 512, 256); dots('#7a4be0'); E(110, 120, 58, 60, '#ffd2b8'); c.beginPath(); c.arc(110, 104, 64, Math.PI * 0.95, TAU * 1.02); c.fillStyle = '#ff6cb8'; c.fill(); c.stroke(); E(44, 150, 22, 50, '#ff6cb8'); E(176, 150, 22, 50, '#ff6cb8'); E(46, 112, 17, 24, '#7df9ff'); E(174, 112, 17, 24, '#7df9ff'); E(90, 122, 8, 12, INK, 0); E(130, 122, 8, 12, INK, 0); c.beginPath(); c.arc(110, 142, 14, 0.1, 3.0); c.lineWidth = 5; c.stroke(); T('LUNA AO VIVO', 338, 92, 46, '#ff8ad0', { r: -0.04 }); T('HOJE • PRAÇA CENTRAL', 338, 146, 24, '#7df9ff'); T('leve o seu fone', 338, 180, 22, '#fff'); },
    () => { rays('#58a836', '#6dbd48', 390, 120); E(396, 130, 76, 78, '#f2b48c'); R(330, 44, 134, 34, 16, '#4a2c1c'); c.beginPath(); c.moveTo(396, 140); c.bezierCurveTo(360, 116, 300, 130, 292, 176); c.bezierCurveTo(330, 190, 380, 180, 396, 158); c.bezierCurveTo(412, 180, 462, 190, 500, 176); c.bezierCurveTo(492, 130, 432, 116, 396, 140); c.fillStyle = '#4a2c1c'; c.fill(); c.lineWidth = 5; c.stroke(); E(372, 112, 7, 10, INK, 0); E(420, 112, 7, 10, INK, 0); T('BIGODE', 154, 74, 58, '#ffd23f'); T('POWER', 154, 130, 58, '#fff'); T('o xampu do Brutus', 154, 186, 25, '#fff'); },
    () => { c.fillStyle = '#2fb9e8'; c.fillRect(0, 0, 512, 256); dots('#5fd3f5'); R(40, 90, 150, 110, 26, '#e6e9f5'); R(62, 58, 44, 60, 8, '#e0a35c'); R(120, 46, 44, 60, 8, '#e0a35c'); E(92, 146, 12, 16, '#5cf2ff'); E(138, 146, 12, 16, '#5cf2ff'); c.beginPath(); c.arc(115, 164, 16, 0.2, 2.9); c.lineWidth = 5; c.stroke(); T('TORRADAS BOLT', 344, 92, 41, '#ffcf1f', { r: 0.03 }); T('4.082 PERGUNTAS', 344, 146, 27, '#fff'); T('por fatia', 344, 178, 24, '#fff'); },
    () => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ff7a6b'); g.addColorStop(1, '#ffd23f'); c.fillStyle = g; c.fillRect(0, 0, 512, 256); E(256, 196, 78, 78, '#fff0a8', 0); c.fillStyle = '#2fb9c8'; c.fillRect(0, 196, 512, 60); for (let i = 0; i < 9; i++) { c.fillStyle = '#fff'; c.fillRect(190 + ((i * 41) % 130), 204 + i * 5, 30 + ((i * 17) % 40), 3); } T('SUNSET TOWN', 256, 72, 62, '#fff', { r: -0.03 }); T('o sol nunca vai embora', 256, 130, 28, '#fff'); },
    () => { rays('#ff8ec4', '#ffaed6', 120, 150); c.beginPath(); c.moveTo(82, 140); c.lineTo(162, 140); c.lineTo(122, 246); c.closePath(); c.fillStyle = '#e8a45a'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); E(100, 116, 38, 36, '#8ff0d0'); E(146, 116, 38, 36, '#fff0c9'); E(122, 72, 40, 38, '#ff5a9d'); E(122, 30, 13, 13, '#ff2d45'); T('SORVETE', 344, 84, 56, '#fff'); T('DO TAMANHO', 344, 136, 36, '#ffd23f'); T('DE UM PRÉDIO', 344, 178, 36, '#ffd23f'); },
    () => { c.fillStyle = '#1d1440'; c.fillRect(0, 0, 512, 256); dots('#3a2a78'); E(110, 136, 62, 56, '#8d94ad'); E(66, 82, 22, 24, '#8d94ad'); E(154, 82, 22, 24, '#8d94ad'); c.beginPath(); c.ellipse(110, 130, 60, 22, 0, 0, TAU); c.fillStyle = '#2b2238'; c.fill(); E(88, 130, 12, 13, '#fff', 3); E(132, 130, 12, 13, '#fff', 3); E(92, 130, 5, 6, INK, 0); E(136, 130, 5, 6, INK, 0); E(110, 160, 10, 7, INK, 0); T('PROCURA-SE', 344, 80, 48, '#ff5a5f'); T('ZIGGY', 344, 136, 58, '#ffd23f'); T('levou 3 pias e 1 semáforo', 344, 190, 22, '#fff'); },
  ];
  A.forEach((f, i) => { c.save(); c.scale(k, k); c.translate((i % 2) * 512, Math.floor(i / 2) * 256); c.beginPath(); c.rect(0, 0, 512, 256); c.clip(); f(); c.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
