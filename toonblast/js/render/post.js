// Pós-processamento leve (ALTO/ULTRA): brilho, correção de cor e vinheta.
import * as THREE from 'three';
const VS = 'varying vec2 vT;void main(){vT=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r, msaa = 4) {
    this.r = r; this.msaa = msaa; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vT;' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.pre = M('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*d;c+=min(texture2D(t,vT+o).rgb,vec3(3.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.02,1.6,l),1.);}', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.blur = M('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vT).rgb*.227;c+=(texture2D(t,vT+d*1.385).rgb+texture2D(t,vT-d*1.385).rgb)*.316;c+=(texture2D(t,vT+d*3.231).rgb+texture2D(t,vT-d*3.231).rgb)*.0702;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.out = M(`uniform sampler2D t,b,b2;uniform vec2 uR;uniform float uHurt,uSat,uZoom;void main(){vec2 q=vT-.5;vec3 c=texture2D(t,vT).rgb;c+=texture2D(b,vT).rgb*.38+texture2D(b2,vT).rgb*.30;c=mix(c,c*c*(3.-2.*c),step(max(c.r,max(c.g,c.b)),1.)*.22);float g=dot(c,vec3(.299,.587,.114));c=max(vec3(0.),mix(vec3(g),c,uSat));float v=dot(q*vec2(1.,.9),q*vec2(1.,.9));c*=1.-v*.42;c=mix(c,c*vec3(1.05,.98,.96),.6);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`, { t: { value: null }, b: { value: null }, b2: { value: null }, uR: { value: new THREE.Vector2() }, uHurt: { value: 0 }, uSat: { value: 1.06 }, uZoom: { value: 0 } });
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa }); this.a = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, o));
  }
  size(w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.main.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); for (const t of this.a) t.setSize(a, b); for (const t of this.b) t.setSize(a >> 1 || 1, b >> 1 || 1); }
  pass(m, dst) { this.quad.material = m; this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  begin() { this.r.setRenderTarget(this.main); }
  end(dst = null) {
    const { a, b, pre, blur, out } = this; pre.uniforms.t.value = this.main.texture; pre.uniforms.d.value.set(1 / this.w, 1 / this.h); this.pass(pre, a[0]);
    const B = (s, d, x, y) => { blur.uniforms.t.value = s.texture; blur.uniforms.d.value.set(x / s.width, y / s.height); this.pass(blur, d); }; B(a[0], a[1], 1, 0); B(a[1], a[0], 0, 1); B(a[0], b[0], 1, 0); B(b[0], b[1], 0, 1); B(b[1], b[0], 1.6, 0); B(b[0], b[1], 0, 1.6);
    out.uniforms.t.value = this.main.texture; out.uniforms.b.value = a[0].texture; out.uniforms.b2.value = b[1].texture; this.pass(out, dst);
  }
  dispose() { this.main.dispose(); for (const t of [...this.a, ...this.b]) t.dispose(); }
}
