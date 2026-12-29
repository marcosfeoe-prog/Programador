// Gera dist/survival-animals-offline.html: jogo inteiro (código, modelos e texturas) em um único arquivo que abre sem servidor.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs'; import { dirname, join, posix } from 'node:path'; import { fileURLToPath } from 'node:url';
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), le = (p) => readFileSync(join(R, p)), mods = new Map(), b64 = (s) => Buffer.from(s).toString('base64');
const ALIAS = (d) => (d === 'three' ? 'vendor/three/three.module.min.js' : d.startsWith('three/addons/') ? 'vendor/three/addons/' + d.slice(13) : null);
function visita(p) { // troca caminhos relativos por nomes fixos resolvidos pelo importmap
  if (mods.has(p)) return; mods.set(p, ''); const s = le(p).toString('utf8');
  mods.set(p, s.replace(/((?:^|[\s;}])(?:import|export)\b[^'"`;]*?from\s*|(?:^|[\s;}])import\s*|\bimport\(\s*)(['"])([^'"]+)\2/g, (t, a, q, d) => { const alvo = ALIAS(d) ?? (d.startsWith('.') ? posix.normalize(posix.join(posix.dirname(p), d)) : null); if (!alvo) return t; visita(alvo); return `${a}${q}crc/${alvo}${q}`; }));
}
visita('js/principal.js'); const imports = {}; for (const [p, s] of mods) imports['crc/' + p] = 'data:text/javascript;base64,' + b64(s);
const rec = {}; for (const d of ['assets/modelos', 'assets/texturas']) for (const f of readdirSync(join(R, d))) rec[`${d}/${f}`] = le(`${d}/${f}`).toString('base64');
let h = le('index.html').toString('utf8'); const troca = (a, b) => { if (!h.includes(a)) throw new Error('não achei: ' + a); h = h.replace(a, () => b); };
h = h.replace(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">${JSON.stringify({ imports })}</script>`); troca('<link rel="manifest" href="manifesto.webmanifest">\n', ''); h = h.replaceAll('"assets/icone.svg"', () => `"data:image/svg+xml;base64,${le('assets/icone.svg').toString('base64')}"`); troca('<link rel="stylesheet" href="css/estilo.css">', `<style>${le('css/estilo.css').toString('utf8')}</style>`);
troca('<script type="module" src="js/principal.js"></script>', `<script>globalThis.__RECURSOS__=${JSON.stringify(rec)};</script>\n<script type="module">import 'crc/js/principal.js';</script>`);
mkdirSync(join(R, 'dist'), { recursive: true }); const o = join(R, 'dist/survival-animals-offline.html'); writeFileSync(o, h); console.log(mods.size, 'módulos ·', (statSync(o).size / 1048576).toFixed(1), 'MB ·', o);
