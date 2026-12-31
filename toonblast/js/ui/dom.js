// Ajudantes de interface e ícones desenhados à mão (SVG com contorno de tinta).
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div'); if (cl.length) e.className = cl.join(' ');
  for (const k in props) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : (e.style[s] = v[s]); else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
const P = {
  play: '<path d="M6 3.5 20 12 6 20.5Z"/>',
  user: '<circle cx="12" cy="8" r="4.6"/><path d="M3.5 21c.4-5.2 4-7.4 8.5-7.4s8.1 2.2 8.500 7.400Z"/>',
  bag: '<path d="M4 9h16l-1 12H5Z"/><path d="M8.500 9V7a3.500 3.500 0 0 1 7 0v2" fill="none"/><path d="M9.500 13.500h5" fill="none"/>',
  shop: '<path d="M3.500 10.500 5 4h14l1.500 6.500a2.800 2.800 0 0 1-5.600 0 2.900 2.900 0 0 1-5.800 0 2.800 2.800 0 0 1-5.600 0Z"/><path d="M5.500 13.500V21h13v-7.500" /><path d="M10 21v-5h4v5" fill="none"/>',
  cup: '<path d="M7 3h10v6.500a5 5 0 0 1-10 0Z"/><path d="M7 5H3.500c0 3.500 1.200 5 3.800 5.200M17 5h3.500c0 3.500-1.200 5-3.800 5.200" fill="none"/><path d="M12 14.500V18M8 21h8l-1.200-3H9.200Z"/>',
  gear: '<path d="m10.300 2.500-.6 2.700-1.700.9-2.600-.9-1.800 3 2 1.900v2l-2 1.900 1.800 3 2.600-.9 1.700.9.6 2.800h3.600l.6-2.800 1.700-.9 2.600.9 1.800-3-2-1.900v-2l2-1.900-1.800-3-2.600.9-1.700-.9-.6-2.700Z"/><circle cx="12" cy="11.200" r="2.800" fill="var(--ink)"/>',
  coin: '<circle cx="12" cy="12" r="9" fill="#ffc629"/><circle cx="12" cy="12" r="6" fill="#ffe27a" stroke-width="1.200"/><path d="M9.300 9h5.400M12 9v6.500" fill="none" stroke-width="2.400"/>',
  lock: '<path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none"/><rect x="4.500" y="10.500" width="15" height="10.500" rx="2.500"/><circle cx="12" cy="15.500" r="1.600" fill="var(--ink)"/>',
  star: '<path d="m12 2.500 2.900 6.200 6.600.8-4.900 4.600 1.300 6.700-5.900-3.300-5.900 3.300 1.300-6.700L2.500 9.500l6.600-.8Z"/>',
  heart: '<path d="M12 20.500C4 15 2.500 11 3.200 8c.9-4 6.200-4.800 8.800-1 2.600-3.800 7.900-3 8.800 1 .7 3-.8 7-8.800 12.500Z"/>',
  back: '<path d="M13.500 4 5 12l8.500 8v-5H20V9h-6.500Z"/>',
  check: '<path d="m4 12.500 5.500 6L20.500 6" fill="none" stroke-width="4"/>',
  skull: '<path d="M4 11a8 8 0 0 1 16 0c0 2.800-1 4.300-2.800 5.300V20H6.800v-3.700C5 15.300 4 13.800 4 11Z"/><circle cx="9" cy="11.500" r="1.900" fill="var(--ink)"/><circle cx="15" cy="11.500" r="1.900" fill="var(--ink)"/>',
  head: '<circle cx="12" cy="12" r="8" fill="none" stroke-width="2.600"/><circle cx="12" cy="12" r="3"/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5" fill="none" stroke-width="2.600"/>',
  barrel: '<path d="M6 3.500h12c1.200 5.500 1.200 11.500 0 17H6c-1.200-5.500-1.200-11.500 0-17Z"/><path d="M5.300 8.500h13.400M5.300 15.500h13.400" fill="none"/>',
  reload: '<path d="M19.500 12a7.500 7.500 0 1 1-2.400-5.500" fill="none" stroke-width="3"/><path d="M20.500 2.500v6.500H14Z"/>',
  jump: '<path d="M12 2.500 20 11h-4.500v5h-7v-5H4Z"/><path d="M6 20.500h12" fill="none" stroke-width="3"/>',
  crouch: '<path d="M12 21 4 12.500h4.500v-5h7v5H20Z"/><path d="M6 3.500h12" fill="none" stroke-width="3"/>',
  run: '<path d="M3 5.500 10 12l-7 6.500ZM12 5.500 19 12l-7 6.500Z"/>',
  aim: '<circle cx="12" cy="12" r="7.500" fill="none" stroke-width="2.600"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6" fill="none" stroke-width="2.600"/>',
  fire: '<path d="m12 1.500 2 6 5.500-3-2.500 5.700 6 1.800-6 2 2.500 5.500-5.500-2.700-2 6-2-6-5.500 2.700L7 14l-6-2 6-1.800L4.500 4.500l5.500 3Z"/>',
  swap: '<path d="M3 8h12V4l6.500 6H3ZM21 16H9v4l-6.500-6H21Z"/>',
  pause: '<rect x="5" y="4" width="5" height="16" rx="1.500"/><rect x="14" y="4" width="5" height="16" rx="1.500"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke-width="3.400"/>',
  eye: '<path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7Z"/><circle cx="12" cy="12" r="3.200" fill="var(--ink)"/>',
  vs: '<path d="M4 6h7v12H4zM13 6h7v12h-7z"/><path d="M12 3v18" fill="none"/>',
  spin: '<path d="M3 12c0-3 4-5 9-5s9 2 9 5-4 5-9 5" fill="none" stroke-width="2.800"/><path d="M13.500 13v8L7 17Z"/>',
  medal: '<path d="M7 2.500h10l-3 7h-4Z"/><circle cx="12" cy="15" r="6.500"/><path d="m12 11.500 1.100 2.300 2.500.3-1.800 1.700.5 2.500-2.300-1.200-2.300 1.200.5-2.500-1.800-1.700 2.500-.3Z" fill="var(--ink)" stroke="none"/>',
  snd: '<path d="M3 9h4l6-5v16l-6-5H3Z"/><path d="M16 8.500c2 2 2 5 0 7M18.800 5.500c3.600 3.600 3.600 9.400 0 13" fill="none"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.500V12l3.800 2.500" fill="none" stroke-width="2.600"/>',
  shield: '<path d="M12 2.500 20 5.500c.3 7-2 12-8 16-6-4-8.300-9-8-16Z"/>',
  hand: '<path d="M7 12V5.500a1.700 1.700 0 0 1 3.400 0V4a1.700 1.700 0 0 1 3.400 0v1.500a1.700 1.700 0 0 1 3.400 0V8a1.600 1.600 0 0 1 3.200 0v6c0 4.500-2.800 7.500-7 7.500-3.500 0-5-1.500-6.800-4.500L4 12.500c-.8-1.600 1.300-3 2.500-1.500Z"/>',
};
export const ic = (n, cls = '') => { const s = document.createElement('span'); s.className = 'ic ' + cls; s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${P[n] || ''}</svg>`; return s; };
// elástico: repete a animação de "pulo" mesmo se já estiver rodando
export const pop = (e, c = 'pop') => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// troca os filhos ignorando valores vazios
export const put = (e, ...k) => { e.replaceChildren(...k.flat(3).filter((c) => c !== null && c !== undefined && c !== false)); return e; };
