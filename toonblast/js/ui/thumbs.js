// Miniaturas 3D (rostos, armas e skins), geradas uma por quadro e guardadas.
import * as THREE from 'three';
import { makeWeapon } from '../models/weapons.js';
import { CharModel } from '../models/character.js';
import { EXPR } from '../models/faces.js';
import { ALLW, CHAR_IDS, SKINS } from '../core/config.js';

export class Thumbs {
  constructor(engine) { this.e = engine; this.c = {}; this.q = []; this.w = {}; }
  *all() { for (const c of CHAR_IDS) { this.make('f|' + c); yield; } for (const w of ALLW) { this.make('g|' + w + '|'); yield; } }
  idle() { for (const s of SKINS) this.want('g|' + s.w + '|' + s.id); }
  want(k) { if (!this.c[k] && !this.q.includes(k)) this.q.push(k); }
  step() { const k = this.q.shift(); if (k) this.make(k); return !!k; }
  make(k) {
    if (this.c[k]) return; const [t, a, b] = k.split('|'); let cv; if (t === 'g') {
      const w = makeWeapon(a, b || undefined, { q: 0.7, size: 512, noFog: true, lineMax: 0.012 }), D = w.def, p = new THREE.Group(); p.add(w.group); w.group.position.set(0, 0.03, D.x0 + D.L / 2); p.rotation.set(0.14, 0.22 - Math.PI / 2, 0); const s = (a === 'cherry' ? 0.72 : 1.02) / D.L; p.scale.setScalar(s); p.rotation.z = 0; const h = 0.52, c = new THREE.PerspectiveCamera(8, 300 / 144, 1, 20); c.position.set(0, 0, h / 2 / Math.tan((4 * Math.PI) / 180)); cv = this.e.thumb(p, c, 300, 144); w.dispose();
    } else { const m = new CharModel(a, { line: 1.2 }); m.lodSet(0); m.lo.visible = false; for (let i = 0; i < 40; i++) m.update(0.03, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, ground: true, pitch: 0, crouch: 0, reload: -1, sw: -1, unarmed: true, face: a === 'luna' || a === 'ziggy' ? EXPR.SMUG : EXPR.HAPPY }); m.hi.castShadow = false; const g = new THREE.Group(); g.add(m.group); m.group.rotation.y = 0.42; const y = m.mp[m.bi.head].y + (a === 'brutus' ? 0.2 : 0.25), c = new THREE.PerspectiveCamera(12, 1, 0.5, 20); c.position.set(0, y + 0.05, 4.4); c.lookAt(0, y, 0); cv = this.e.thumb(g, c, 168, 168); m.dispose(); }
    this.c[k] = cv; for (const e of this.w[k] || []) this.put(e, cv); delete this.w[k];
  }
  put(e, cv) { e.width = cv.width; e.height = cv.height; e.getContext('2d').drawImage(cv, 0, 0); e.classList.add('ok'); }
  el(k, cls) { const e = document.createElement('canvas'); e.className = cls; e.setAttribute('aria-hidden', 'true'); if (this.c[k]) this.put(e, this.c[k]); else { e.width = 2; e.height = 1; (this.w[k] ||= []).push(e); const i = this.q.indexOf(k); if (i >= 0) this.q.splice(i, 1); this.q.unshift(k); } return e; }
  face(id) { return this.el('f|' + id, 'tf'); }
  gun(id, skin) { return this.el('g|' + id + '|' + (skin || ''), 'tg'); }
  // silhueta clara para o feed
  sil(id) { const k = 's|' + id; if (!this.c[k]) { const s = this.c['g|' + id + '|']; if (!s) return this.gun(id); const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); this.c[k] = c; } return this.el(k, 'ts'); }
}
