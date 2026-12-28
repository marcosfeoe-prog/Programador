// Armazenamento local tolerante a falhas (modo privado, iframes, cota cheia).
export const KEYS = { opt: 'apito.opt', edits: 'apito.clubes', slot: (n) => `apito.carreira.${n}` };
const mem = {};
export function load(k, def) {
  try {
    const s = localStorage.getItem(k);
    return s ? JSON.parse(s) : k in mem ? mem[k] : def;
  } catch {
    return k in mem ? mem[k] : def;
  }
}
export function save(k, v) {
  mem[k] = v;
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export function drop(k) {
  delete mem[k];
  try {
    localStorage.removeItem(k);
  } catch {
    /* sem armazenamento */
  }
}
