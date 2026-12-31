// Renderizador: qualidade, sombras que acompanham a câmera, resolução dinâmica,
// limite de quadros, palco 3D dos menus e miniaturas.
import * as THREE from 'three';
import { U, toon, stepLights } from './toon.js';
import { buildPatterns } from './patterns.js';
import { Sky, SUN_DIR } from './sky.js';
import { Post } from './post.js';
import { QUAL } from '../core/config.js';
import { clamp } from '../core/util.js';

export const QN = ['low', 'medium', 'high', 'ultra'];
export function guess() { // palpite inicial de qualidade pelo aparelho
  const n = navigator, touch = n.maxTouchPoints > 1, mem = n.deviceMemory || 4, cpu = n.hardwareConcurrency || 4; let gpu = ''; try { const c = document.createElement('canvas').getContext('webgl'); const e = c.getExtension('WEBGL_debug_renderer_info'); gpu = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* sem informação */ }
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'low'; if (touch) { if (/Adreno \(TM\) (7[3-9]|8)|Apple|Immortalis|Mali-G7[1-9][05]/i.test(gpu) && cpu >= 8) return 'medium'; return mem >= 8 && cpu >= 8 ? 'medium' : 'low'; } if (/Intel|UHD|Iris|Mali|Adreno|Radeon\(TM\) (Graphics|Vega)|Vega [38]/i.test(gpu) && !/Arc/i.test(gpu)) return 'medium'; return mem >= 8 && /RTX|RX [67]|Apple M[1-9]/i.test(gpu) ? 'high' : 'high';
}
export class Engine {
  constructor(canvas, set) {
    this.cv = canvas; this.set = set; this.qk = set.quality || (set.quality = guess()); this.q = { ...QUAL[this.qk], i: QN.indexOf(this.qk) };
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa && !this.q.post, powerPreference: 'high-performance', stencil: false, alpha: false })); r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.enabled = this.q.shadow > 0; r.shadowMap.autoUpdate = false; r.autoClear = false; r.info.autoReset = false; r.setClearColor(0x7cc8f5, 1); this.maxAniso = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.08, 1400); this.cam.rotation.order = 'YXZ'; this.sun = new THREE.DirectionalLight(0xffffff, 1); this.scene.add(this.sun, this.sun.target); this.scale = 1; this.ema = 16; this.fr = 0; this.tm = 0; this.stage = new THREE.Scene(); this.stage.add(new THREE.DirectionalLight(0xffffff, 1)); this.sc2 = new THREE.PerspectiveCamera(30, 1, 0.05, 40); this.apply();
  }
  apply() { const q = this.q; U.uDots.value = q.dots; toon.plight = q.plight; const s = this.sun; s.castShadow = q.shadow > 0; if (q.shadow) { s.shadow.mapSize.set(q.shadow, q.shadow); s.shadow.map?.dispose(); s.shadow.map = null; const E = (this.E = q.i > 1 ? 46 : 34); Object.assign(s.shadow.camera, { left: -E, right: E, top: E, bottom: -E, near: 1, far: 260 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.05; } this.r.shadowMap.enabled = q.shadow > 0; U.uPat.value?.dispose?.(); U.uPat.value = buildPatterns(q.pat, Math.min(this.maxAniso, q.i > 1 ? 8 : 2)); this.post?.dispose(); this.post = q.post ? new Post(this.r, 4) : null; this.resize(true); }
  setQuality(k) { this.qk = this.set.quality = k; this.q = { ...QUAL[k], i: QN.indexOf(k) }; this.scale = 1; this.apply(); }
  resize(force) { const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(window.devicePixelRatio || 1, this.q.pr) * this.scale; if (!force && w === this.w && h === this.h && pr === this.pr) return; this.w = w; this.h = h; this.pr = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.floor(w * pr), H = Math.floor(h * pr); this.pw = W; this.ph = H; U.uRes.value.set(W, H); U.uLine.value = clamp(1000 / H, 1, 1.45); this.post?.size(W, H); }
  // ajusta a resolução para segurar a taxa de quadros
  pace(ms, cap) { if (ms > 250) return; this.ema += (ms - this.ema) * 0.05; this.tm += ms; if (!this.set.dyn || this.tm < 900) return; const goal = 1000 / Math.min(cap || 60, 60); if (this.ema > goal * 1.18 && this.scale > this.q.minScale) { this.scale = Math.max(this.q.minScale, this.scale - (this.ema > goal * 1.6 ? 0.14 : 0.07)); this.tm = 0; this.good = 0; this.resize(); } else if (this.ema < goal * 1.05 && this.scale < 1) { if ((this.good = (this.good || 0) + ms) > 5000) { this.good = 0; this.tm = 0; this.scale = Math.min(1, this.scale + 0.05); this.resize(); } } else this.good = 0; }
  sunAt(x, z) { const s = this.sun, q = this.q; if (!q.shadow) { s.target.position.set(x, 0, z); s.position.copy(s.target.position).addScaledVector(SUN_DIR, 120); return; } // encaixa na grade de texels para a sombra não tremer
    const t = (this.E * 2) / q.shadow, m = (this._m ||= new THREE.Matrix4().lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))), inv = (this._i ||= m.clone().invert()), v = (this._v ||= new THREE.Vector3()).set(x, 0, z).applyMatrix4(inv); v.x = Math.round(v.x / t) * t; v.y = Math.round(v.y / t) * t; v.applyMatrix4(m); s.target.position.copy(v); s.position.copy(v).addScaledVector(SUN_DIR, 120); s.target.updateMatrixWorld(); s.updateMatrixWorld(); }
  world(dt, view) { // cena principal + arma em primeira pessoa
    const r = this.r, q = this.q, c = this.cam; this.fr++; stepLights(dt); const e = q.shadowEvery || 1; if (q.shadow && this.fr % e === 0) { const f = new THREE.Vector3(); c.getWorldDirection(f); const l = Math.hypot(f.x, f.z) || 1, k = this.E * 0.62; this.sunAt(c.position.x + (f.x / l) * k, c.position.z + (f.z / l) * k); r.shadowMap.needsUpdate = true; } else if (!q.shadow) this.sunAt(c.position.x, c.position.z);
    r.info.reset(); this.post ? this.post.begin() : r.setRenderTarget(null); r.clear(); r.render(this.scene, c); if (view?.rig.visible) { r.clearDepth(); r.render(view.scene, view.vc); } if (this.post) this.post.end(null);
  }
  stageView(dt, cb) { const r = this.r; this.fr++; stepLights(dt); r.info.reset(); this.sc2.aspect = this.w / this.h; this.sc2.updateProjectionMatrix(); cb?.(); this.post ? this.post.begin() : r.setRenderTarget(null); r.clear(); r.render(this.stage, this.sc2); if (this.post) this.post.end(null); }
  // miniatura transparente de um objeto em um canvas 2D
  thumb(obj, cam, w, h) {
    const r = this.r, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), s = new THREE.Scene(); s.add(new THREE.DirectionalLight(0xffffff, 1), obj); const o = [U.uRes.value.x, U.uRes.value.y, U.uLine.value, U.uDots.value], a = r.getClearAlpha(); U.uRes.value.set(w, h); U.uLine.value = 2.2; U.uDots.value = 0; r.setClearAlpha(0); r.setRenderTarget(rt); r.clear(); r.render(s, cam); const px = new Uint16Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null); r.setClearAlpha(a); U.uRes.value.set(o[0], o[1]); U.uLine.value = o[2]; U.uDots.value = o[3]; rt.dispose(); s.remove(obj);
    if (!Engine.lut) { const L = (Engine.lut = new Uint8ClampedArray(65536)); for (let i = 0; i < 65536; i++) { const v = clamp(THREE.DataUtils.fromHalfFloat(i) || 0, 0, 1); L[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); } } const L = Engine.lut, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4, al = clamp(THREE.DataUtils.fromHalfFloat(px[i + 3]), 0, 1); if (al > 0) for (let k = 0; k < 3; k++) im.data[j + k] = al > 0.99 ? L[px[i + k]] : L[THREE.DataUtils.toHalfFloat(Math.min(1, THREE.DataUtils.fromHalfFloat(px[i + k]) / al))]; im.data[j + 3] = al * 255; } g.putImageData(im, 0, 0); return c;
  }
}
export { Sky };
