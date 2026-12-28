// Menu principal, amistoso, pênaltis, treino, edição de clubes e ajuda.
import { CLUBS, DIVS, applyClubEdits, clubById, pickKits } from '../data/clubs.js';
import { WEATHER, WKEYS, CLIMA, rollWeather } from '../sim/env.js';
import { FORM_KEYS, lineupStrength, autoLineup, bestFormation } from '../sim/tactics.js';
import { DIFF } from '../sim/match.js';
import { KEYSETS } from '../input.js';
import { Rng } from '../util.js';
import { el, $, acts, esc, toast, crest, ask } from './dom.js';
import { icon } from './icons.js';
import { hourName } from './play.js';
import { squadOf, teamOf } from './squads.js';
import { load, save, KEYS } from '../store.js';
import { CareerUI } from './career.js';

const kitSvg = (k, s = 46) => {
  const [a, b, c] = k;
  const body = 'M14 4 6 8 2 19l7 3 2-4v26h26V18l2 4 7-3-4-11-8-4a10 10 0 0 1-20 0z';
  const pat = { listras: 'M14 0h4v48h-4zM22 0h4v48h-4zM30 0h4v48h-4z', faixas: 'M0 14h48v5H0zM0 24h48v5H0zM0 34h48v5H0z', metade: 'M24 0h24v48H24z', diagonal: 'M8 48 40 6l6 6-30 40z', banda: 'M0 18h48v9H0z', mangas: 'M0 0h11v24H0zM37 0h11v24H37z', ombros: 'M0 0h48v13H0z', xadrez: 'M11 8h9v9h-9zM29 8h9v9h-9zM20 17h9v9h-9zM11 26h9v9h-9zM29 26h9v9h-9zM20 35h9v9h-9z' }[k[4]] || '';
  return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><clipPath id="k${++kid}"><path d="${body}"/></clipPath><g clip-path="url(#k${kid})"><path fill="${a}" d="M0 0h48v48H0z"/><path fill="${b}" d="${pat}"/></g><path d="${body}" fill="none" stroke="#14201a" stroke-width="1.500"/><path fill="${c}" stroke="#14201a" d="M14 44h20v3H14z"/></svg>`;
};
let kid = 0;
export { kitSvg };

const stars = (v) => {
  const n = Math.max(1, Math.min(10, Math.round((v - 45) / 4)));
  return `<span class="stars" aria-label="${n / 2} de 5 estrelas" style="--n:${n * 10}%"></span>`;
};
export { stars };

export class Menu {
  constructor(app) {
    this.app = app;
    this.fr = { a: 'egb', b: CLUBS[1].id, w: 'auto', h: 16, user: 0, fa: '', ...load('apito.amistoso', {}) };
    if (!clubById(this.fr.a)) this.fr.a = CLUBS[0].id;
    if (!clubById(this.fr.b)) this.fr.b = CLUBS[1].id;
    this.career = new CareerUI(app, this);
    this.root = el('<div class="menu"></div>');
    app.ui.append(this.root);
    acts(this.root, {
      go: (v) => this.show(v),
      opt: (v, b) => app.toggleOpt(v, b),
      pick: (v) => this.pickClub(v),
      club: (v) => this.setClub(v),
      fr: (v, b) => {
        this.fr[b.dataset.k] = isNaN(v) ? v : Number(v);
        this.saveFr();
        this.show(this.scr, true);
      },
      swap: () => {
        [this.fr.a, this.fr.b] = [this.fr.b, this.fr.a];
        this.saveFr();
        this.show(this.scr, true);
      },
      jogar: () => this.startFriendly(),
      pens: () => this.startPens(),
      treino: () => this.startTrain(),
      carreira: () => this.career.open(),
      edit: (v) => this.editClub(v),
      esave: () => this.saveEdit(),
      ereset: () => this.resetEdit(),
      eall: () => this.resetAll(),
    });
    this.root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.o) app.setOpt(t.dataset.o, t.type === 'range' || t.dataset.o === 'half' ? Number(t.value) : t.value);
      if (t.dataset.f) {
        this.fr[t.dataset.f] = isNaN(t.value) || t.value === '' ? t.value : Number(t.value);
        this.saveFr();
        this.show(this.scr, true);
      }
    });
    this.root.addEventListener('input', (e) => {
      if (e.target.dataset.o === 'vol') app.setOpt('vol', Number(e.target.value));
      if (e.target.closest('[data-ed]')) this.preview();
    });
  }
  saveFr() {
    save('apito.amistoso', this.fr);
  }
  show(s, keep) {
    const y = keep ? $('.m-body', this.root)?.scrollTop || 0 : 0;
    this.scr = s;
    this.root.className = `menu s-${s}`;
    this.root.hidden = false;
    this.career.root.hidden = true;
    this.root.innerHTML = this[`p_${s}`]();
    const b = $('.m-body', this.root);
    if (b && y) b.scrollTop = y;
  }
  head(t, back = 'home') {
    return `<header class="m-head"><button class="ib" data-a="go" data-v="${back}" aria-label="Voltar">${icon('volta')}</button><h2>${t}</h2></header>`;
  }

  p_home() {
    const s = this.career.summary();
    return `<div class="m-side"><h1>Apito <br>Final</h1>
      <nav>
        <button class="mi main" data-a="carreira"><b>${s ? 'Continuar carreira' : 'Modo carreira'}</b><span>${s || 'Três divisões, copas, mercado e treino'}</span></button>
        <button class="mi" data-a="go" data-v="amistoso"><b>Amistoso</b></button>
        <button class="mi" data-a="go" data-v="penaltis"><b>Pênaltis</b></button>
        <button class="mi" data-a="treino"><b>Treino livre</b></button>
        <button class="mi" data-a="go" data-v="clubes"><b>Editar clubes</b></button>
        <button class="mi" data-a="go" data-v="opcoes"><b>Opções</b></button>
        <button class="mi" data-a="go" data-v="ajuda"><b>Como jogar</b></button>
      </nav></div>`;
  }

  // ---------- amistoso ----------
  side(k) {
    const c = clubById(this.fr[k]);
    const sq = squadOf(c);
    const f = bestFormation(sq);
    const s = lineupStrength(sq, autoLineup(sq, f), f);
    return `<div class="ts"><button class="ts-c" data-a="pick" data-v="${k}">${crest(c, 64)}<h3>${esc(c.name)}</h3><span>${esc(c.city)}, ${c.uf}</span>${stars(s.all)}<em>Trocar clube</em></button>
      <dl class="str"><div><dt>Ataque</dt><dd>${Math.round(s.att)}</dd></div><div><dt>Meio</dt><dd>${Math.round(s.mid)}</dd></div><div><dt>Defesa</dt><dd>${Math.round(s.def)}</dd></div></dl></div>`;
  }
  seg(k, list) {
    return `<div class="chips">${list.map(([v, t]) => `<button data-a="fr" data-k="${k}" data-v="${v}" aria-pressed="${String(this.fr[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  }
  p_amistoso() {
    const o = this.app.opt;
    return `${this.head('Amistoso')}<div class="m-body"><div class="tss">${this.side('a')}<button class="ib swp" data-a="swap" aria-label="Inverter mando">${icon('mercado')}</button>${this.side('b')}</div>
      <h4>Você joga com</h4>${this.seg('user', [[0, esc(clubById(this.fr.a).name)], [1, esc(clubById(this.fr.b).name)], [-1, 'Só assistir']])}
      <h4>Clima</h4>${this.seg('w', [['auto', 'Da cidade'], ...WKEYS.map((k) => [k, WEATHER[k].name])])}
      <h4>Horário</h4>${this.seg('h', [11, 16, 18.5, 21.5].map((h) => [h, hourName(h)]))}
      <div class="grid2"><label class="fld"><span>Dificuldade</span><select data-o="diff">${Object.keys(DIFF).map((k) => `<option value="${k}" ${o.diff === k ? 'selected' : ''}>${DIFF[k].name}</option>`).join('')}</select></label>
      <label class="fld"><span>Minutos por tempo</span><select data-o="half">${[2, 3, 4, 5, 6, 8, 10].map((v) => `<option ${o.half === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="fld"><span>Sua formação</span><select data-f="fa"><option value="">Automática</option>${FORM_KEYS.map((k) => `<option ${this.fr.fa === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      <label class="fld"><span>Se empatar</span><select data-f="ko"><option value="0">Termina empatado</option><option value="1" ${this.fr.ko ? 'selected' : ''}>Prorrogação e pênaltis</option></select></label></div></div>
      <footer class="m-foot"><button class="btn pri big" data-a="jogar">Jogar</button></footer>`;
  }
  pickClub(k) {
    this.pk = k;
    this.show('escolher');
  }
  clubList(act) {
    return DIVS.map((d, i) => `<h4>${d}</h4><div class="cl">${CLUBS.filter((c) => c.div === i).sort((a, b) => b.rep - a.rep).map((c) => `<button data-a="${act}" data-v="${c.id}">${crest(c, 34)}<span><b>${esc(c.name)}</b><small>${esc(c.city)}, ${c.uf}</small></span></button>`).join('')}</div>`).join('');
  }
  p_escolher() {
    return `${this.head('Escolha o clube', this.pkBack || 'amistoso')}<div class="m-body">${this.clubList('club')}</div>`;
  }
  setClub(id) {
    const o = this.pk === 'a' ? 'b' : 'a';
    if (this.fr[o] === id) this.fr[o] = this.fr[this.pk];
    this.fr[this.pk] = id;
    this.saveFr();
    this.show(this.pkBack || 'amistoso');
  }
  cfg(extra = {}) {
    const f = this.fr;
    const A = clubById(f.a);
    const B = clubById(f.b);
    const k = pickKits(A, B);
    const rng = new Rng((Math.random() * 1e9) | 0);
    const month = new Date().getMonth();
    let w = rollWeather(rng, A, month, f.h);
    if (f.w !== 'auto') {
      const base = (CLIMA[A.clima] || CLIMA.sudeste).t[month];
      const t = { neve: -2, calor: Math.max(35, base + 6), chuva: base - 3, tempestade: base - 3, neblina: Math.min(12, base) }[f.w];
      w = { ...w, k: f.w, t: t === undefined ? w.t : t, wind: f.w === 'vento' ? 11 : f.w === 'tempestade' ? 8 : Math.min(w.wind, 4) };
      if (f.w !== 'calor' && w.t > 34) w.t = 30;
    }
    return { teams: [teamOf(A, k[0], f.user === 0 ? f.fa : ''), teamOf(B, k[1], f.user === 1 ? f.fa : '')], weather: w, alt: A.alt, half: this.app.opt.half, diff: this.app.opt.diff, user: f.user, knockout: !!f.ko, autoSub: f.user < 0, autoSet: this.app.opt.autoSet, seed: rng.int(1, 1e9), ...extra };
  }
  startFriendly() {
    this.app.startPlay({ cfg: this.cfg(), title: 'Amistoso', onEnd: () => this.back('amistoso') });
  }
  async back(s) {
    this.app.ui.hidden = false;
    this.show(s);
    this.app.demo();
  }
  p_penaltis() {
    this.pkBack = 'penaltis';
    return `${this.head('Disputa de pênaltis')}<div class="m-body"><div class="tss">${this.side('a')}<button class="ib swp" data-a="swap" aria-label="Inverter">${icon('mercado')}</button>${this.side('b')}</div>
      <p class="note">Você cobra e defende por ${esc(clubById(this.fr.a).name)}. Para bater, mire com a alavanca, segure e solte o chute. Para defender, segure a alavanca para o canto antes da batida.</p></div>
      <footer class="m-foot"><button class="btn pri big" data-a="pens">Começar</button></footer>`;
  }
  startPens() {
    this.app.startPlay({ mode: 'penaltis', cfg: this.cfg({ user: 0, knockout: true, autoSet: false }), title: 'Disputa de pênaltis', onEnd: () => this.back('penaltis'), onQuit: () => this.back('penaltis') });
  }
  startTrain() {
    this.app.startPlay({ mode: 'treino', fill: 0.02, cfg: this.cfg({ user: 0, autoSet: false }), onEnd: () => this.back('home'), onQuit: () => this.back('home') });
  }

  // ---------- opções e ajuda ----------
  p_opcoes() {
    return `${this.head('Opções')}<div class="m-body">${this.app.optHtml(false)}</div>`;
  }
  p_ajuda() {
    const a = KEYSETS.wasd.labels;
    const b = KEYSETS.setas.labels;
    const R = [['Mover', a.move, b.move, 'Alavanca esquerda', 'Alavanca'], ['Correr', a.sprint, b.sprint, 'RT', 'Alavanca até a borda'], ['Passe / trocar jogador', a.pass, b.pass, 'A', 'Passe'], ['Chute / bote', a.shot, b.shot, 'B', 'Chute'], ['Lançar, cruzar / carrinho', a.lob, b.lob, 'X', 'Lançar'], ['Enfiada / marcação dupla', a.thr, b.thr, 'Y', 'Enfiada'], ['Drible', a.skill, b.skill, 'Alavanca direita', 'Drible'], ['Trocar jogador', a.sw, b.sw, 'LB', 'Trocar'], ['Câmera', 'V', 'V', 'Select', 'Botão no topo'], ['Pausa', 'Esc', 'Esc', 'Start', 'Botão no topo']];
    return `${this.head('Como jogar')}<div class="m-body help">
      <div class="tw"><table class="tb"><thead><tr><th>Ação</th><th>WASD</th><th>Setas</th><th>Controle</th><th>Toque</th></tr></thead><tbody>${R.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>
      <h4>Dentro de campo</h4>
      <ul><li>Segurar o botão aumenta a força do passe, do lançamento e do chute. Força demais tira precisão.</li><li>Quem corre com a bola toca nela mais longe. Solte a corrida para proteger e girar.</li><li>Chute parado e sem pressão sai melhor. Aponte para cima ou para baixo da tela para escolher o canto.</li><li>Carrinho por trás quase sempre vira falta e cartão.</li><li>O fôlego curto volta em segundos; o cansaço do jogo, só no intervalo. Use as cinco trocas.</li></ul>
      <h4>O clima muda o jogo</h4>
      <ul><li><b>Chuva:</b> a bola quica menos, escorrega mais e para nas poças. O jogador demora mais para girar.</li><li><b>Vento:</b> desvia bolas altas e chutes longos.</li><li><b>Calor:</b> cansa mais rápido. <b>Altitude:</b> a bola voa mais e o visitante perde fôlego.</li><li><b>Neve:</b> a bola prende no gramado e o controle piora. <b>Neblina:</b> o goleiro vê o chute mais tarde.</li></ul></div>`;
  }

  // ---------- edição de clubes ----------
  p_clubes() {
    return `${this.head('Editar clubes')}<div class="m-body"><p class="note">Os 30 clubes são fictícios. Troque nome, sigla, estádio e cores como quiser; vale para todos os modos.</p>${this.clubList('edit')}<button class="btn" data-a="eall">Restaurar todos</button></div>`;
  }
  editClub(id) {
    this.ed = id;
    this.show('editar');
  }
  p_editar() {
    const c = clubById(this.ed);
    const f = (k, t, v, max) => `<label class="fld"><span>${t}</span><input data-ed="${k}" maxlength="${max}" value="${esc(v)}"></label>`;
    const kit = (w, k) => `<fieldset data-kit="${w}"><legend>${w === 'home' ? 'Uniforme principal' : 'Uniforme reserva'}</legend><div class="kr"><div class="kv">${kitSvg(k, 72)}</div><div class="kc">${['Camisa', 'Detalhe', 'Calção', 'Meião'].map((t, i) => `<label><input type="color" data-ed="${w}.${i}" value="${k[i]}">${t}</label>`).join('')}<label><input type="color" data-ed="${w}.5" value="${k[5]}">Número</label>
      <label class="fld"><span>Estampa</span><select data-ed="${w}.4">${['liso', 'listras', 'faixas', 'metade', 'diagonal', 'banda', 'mangas', 'ombros', 'xadrez'].map((p) => `<option ${p === k[4] ? 'selected' : ''}>${p}</option>`).join('')}</select></label></div></div></fieldset>`;
    return `${this.head(esc(c.name), 'clubes')}<div class="m-body"><div class="grid2">${f('name', 'Nome', c.name, 22)}${f('abbr', 'Sigla', c.abbr, 3)}${f('stadium', 'Estádio', c.stadium, 30)}<label class="fld"><span>Escudo</span><select data-ed="crest">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${n === c.crest ? 'selected' : ''}>Forma ${n}</option>`).join('')}</select></label></div>${kit('home', c.home)}${kit('away', c.away)}</div>
      <footer class="m-foot"><button class="btn" data-a="ereset">Restaurar</button><button class="btn pri" data-a="esave">Salvar</button></footer>`;
  }
  readEdit() {
    const e = { home: [], away: [] };
    for (const i of this.root.querySelectorAll('[data-ed]')) {
      const [a, b] = i.dataset.ed.split('.');
      if (b === undefined) e[a] = a === 'crest' ? Number(i.value) : i.value.trim();
      else e[a][Number(b)] = i.value;
    }
    e.abbr = (e.abbr || '').toUpperCase();
    return e;
  }
  preview() {
    const e = this.readEdit();
    for (const w of ['home', 'away']) $(`[data-kit=${w}] .kv`, this.root).innerHTML = kitSvg(e[w], 72);
  }
  saveEdit() {
    const e = this.readEdit();
    if (!e.name || e.abbr.length < 2 || !e.stadium) return toast('Preencha nome, sigla e estádio.');
    const all = load(KEYS.edits, {});
    all[this.ed] = e;
    save(KEYS.edits, all);
    applyClubEdits(all);
    toast('Clube salvo.');
    this.show('clubes');
  }
  resetEdit() {
    const all = load(KEYS.edits, {});
    delete all[this.ed];
    save(KEYS.edits, all);
    applyClubEdits(all);
    this.show('editar');
    toast('Clube restaurado.');
  }
  async resetAll() {
    if (!(await ask('Restaurar todos os clubes?', 'Nomes, escudos e uniformes voltam ao original.', [{ t: 'Cancelar', v: false }, { t: 'Restaurar', v: true, k: 'dan' }]))) return;
    save(KEYS.edits, {});
    applyClubEdits({});
    this.show('clubes');
  }
}
