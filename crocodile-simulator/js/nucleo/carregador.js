// Carregamento com progresso real (bytes recebidos) — funciona por HTTP e também na versão de arquivo único.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MODELOS, TEXTURAS } from '../config.js';

const memoria = new Map();
function base64(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

/** baixa um arquivo informando os bytes recebidos */
export async function baixa(caminho, aoReceber = () => {}) {
  if (memoria.has(caminho)) { const b = memoria.get(caminho); aoReceber(b.byteLength); return b; }
  const emb = globalThis.__RECURSOS__?.[caminho];
  let dados;
  if (emb) { dados = base64(emb); aoReceber(dados.byteLength); } else {
    const url = new URL('../../' + caminho, import.meta.url); let r;
    for (let t = 0; ; t++) { try { r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); break; } catch (e) { if (t >= 2) throw new Error(`Falha ao carregar ${caminho} (${e.message})`); await new Promise((k) => setTimeout(k, 500 * (t + 1))); } }
    if (r.body?.getReader) { const l = r.body.getReader(), pt = []; let n = 0; for (;;) { const { done, value } = await l.read(); if (done) break; pt.push(value); n += value.length; aoReceber(n); } dados = new Uint8Array(n); let o = 0; for (const p of pt) { dados.set(p, o); o += p.length; } } else { dados = new Uint8Array(await r.arrayBuffer()); aoReceber(dados.length); }
  }
  memoria.set(caminho, dados); return dados;
}

/** decodifica uma imagem sem usar URLs blob: (compatível com páginas com CSP restrita) */
export async function imagem(bytes, tipo = 'image/webp', viraY = false) {
  const b = new Blob([bytes], { type: tipo });
  return createImageBitmap(b, { imageOrientation: viraY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

export async function carregaTexturas(aoProgredir) {
  const nomes = Object.keys(TEXTURAS), rec = {}, saida = {};
  await Promise.all(nomes.map(async (n) => {
    const d = await baixa(`assets/texturas/${n}.webp`, (b) => { rec[n] = b; aoProgredir(Object.values(rec).reduce((a, c) => a + c, 0)); });
    const t = new THREE.Texture(await imagem(d, 'image/webp', true)); t.flipY = false; t.name = n;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = /_n$|ruido|ceu/.test(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; saida[n] = t;
  }));
  saida.vegetacao.wrapS = saida.vegetacao.wrapT = THREE.ClampToEdgeWrapping;
  return saida;
}

export async function carregaModelo(id, aoProgredir = () => {}) {
  const m = MODELOS[id], dados = await baixa(m.arquivo, aoProgredir);
  const l = new GLTFLoader();
  // substitui o leitor padrão de texturas WebP: decodifica direto do buffer do GLB
  l.register((parser) => ({
    name: 'EXT_texture_webp',
    async loadTexture(i) {
      const j = parser.json, d = j.textures[i], src = d.extensions?.EXT_texture_webp?.source ?? d.source, im = j.images[src];
      const t = new THREE.Texture(await imagem(await parser.getDependency('bufferView', im.bufferView), im.mimeType)); t.flipY = false; t.name = im.name;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; parser.associations.set(t, { textures: i }); return t;
    },
  }));
  const g = await l.parseAsync(dados.buffer.slice(dados.byteOffset, dados.byteOffset + dados.byteLength), '');
  return g.scene;
}
