// Pequeno ajudante para montar a interface sem biblioteca.
import { esc } from '../util.js';
export { esc };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
// Liga cliques por atributo: data-a="acao" data-v="valor"
export function acts(root, map) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || !root.contains(b) || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const f = map[b.dataset.a];
    if (f) f(b.dataset.v, b, e);
  });
  root.addEventListener('change', (e) => {
    const b = e.target.closest('[data-c]');
    if (b && map[b.dataset.c]) map[b.dataset.c](b.type === 'checkbox' ? b.checked : b.value, b, e);
  });
  root.addEventListener('input', (e) => {
    const b = e.target.closest('[data-i]');
    if (b && map[b.dataset.i]) map[b.dataset.i](b.value, b, e);
  });
}
// Aviso rápido no rodapé
let tt;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('on'), 2800);
}
// Pergunta com botões (substitui confirm)
export function ask(title, text, buttons) {
  return new Promise((ok) => {
    const d = el(`<div class="ask" role="dialog" aria-modal="true"><div class="ask-b"><h3>${esc(title)}</h3><p>${text}</p><div class="row">${buttons.map((b, i) => `<button class="btn ${b.k || ''}" data-a="x" data-v="${i}">${esc(b.t)}</button>`).join('')}</div></div></div>`);
    document.body.append(d);
    acts(d, {
      x: (i) => {
        d.remove();
        ok(buttons[i].v);
      },
    });
    d.querySelector('button:last-child').focus();
  });
}

// Escudo do clube em SVG
const SH = {
  1: 'M12 1 22 4v9c0 6-4 9-10 12C6 22 2 19 2 13V4z',
  2: 'M12 1a12 12 0 1 0 .01 0z',
  3: 'M3 2h18v13c0 5-4 8-9 10-5-2-9-5-9-10z',
  4: 'M12 1 23 9l-4 14H5L1 9z',
  5: 'M2 5c4 0 7-1 10-4 3 3 6 4 10 4 0 10-1 16-10 20C3 21 2 15 2 5z',
  6: 'M12 1 22 7v12l-10 6L2 19V7z',
  7: 'M2 2h20l-2 15-8 8-8-8z',
  8: 'M12 1 24 13 12 25 0 13z',
};
let cid = 0;
export function crest(c, size = 28) {
  const [a, b] = c.home;
  const id = `cr${cid++}`;
  const p = SH[c.crest] || SH[1];
  const inner = {
    listras: `<path d="M5 0h4v26H5zM13 0h4v26h-4zM21 0h4v26h-4z" fill="${b}"/>`, faixas: `<path d="M0 4h24v4H0zM0 12h24v4H0zM0 20h24v4H0z" fill="${b}"/>`, metade: `<path d="M12 0h12v26H12z" fill="${b}"/>`,
    diagonal: `<path d="M-2 20 20-2l6 6L4 26z" fill="${b}"/>`, banda: `<path d="M0 9h24v8H0z" fill="${b}"/>`, xadrez: `<path d="M0 0h12v13H0zM12 13h12v13H12z" fill="${b}"/>`, ombros: `<path d="M0 0h24v8H0z" fill="${b}"/>`, mangas: `<path d="M0 0h5v26H0zM19 0h5v26h-5z" fill="${b}"/>`,
  }[c.home[4]] || `<path d="M0 17h24v9H0z" fill="${b}"/>`;
  return `<svg class="crest" width="${size}" height="${size * 1.08}" viewBox="-1 0 26 26" aria-hidden="true"><clipPath id="${id}"><path d="${p}"/></clipPath><g clip-path="url(#${id})"><path d="M-1 0h26v26H-1z" fill="${a}"/>${inner}<text x="12" y="16.4" text-anchor="middle" font-size="8.6" font-weight="700" font-family="Barlow Condensed,sans-serif" fill="#fff" stroke="#14201a" stroke-width="2.2" paint-order="stroke">${esc(c.abbr)}</text></g><path d="${p}" fill="none" stroke="#14201a" stroke-width="1.3"/></svg>`;
}
export const flag = (T) => `<i class="kitdot" style="--a:${T[0]};--b:${T[1]}"></i>`;
