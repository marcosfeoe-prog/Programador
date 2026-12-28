// Telas do modo carreira. A lógica fica em career/career.js; aqui só há
// desenho e cliques.
import { CLUBS, DIVS, clubById, applyClubEdits } from '../data/clubs.js';
import { ATTR, ATTR_NAME, POS, POS_NAME, effOverall } from '../data/players.js';
import { FORM_KEYS, FORMATIONS, MENT_NAME, autoLineup, autoBench, lineupStrength } from '../sim/tactics.js';
import { WEATHER } from '../sim/env.js';
import { DIFF } from '../sim/match.js';
import { Career, COMP, FAC, FOCUS, INTENS, SEASON_END, standing } from '../career/career.js';
import { money, clamp } from '../util.js';
import { load, save, drop, KEYS } from '../store.js';
import { el, $, $$, acts, esc, toast, ask, crest } from './dom.js';
import { icon } from './icons.js';
import { hourName } from './play.js';
import { shirtName } from '../render/view.js';

const NAT = { BRA: 'brasileiro', ARG: 'argentino', URU: 'uruguaio', COL: 'colombiano', PAR: 'paraguaio', CHI: 'chileno', EQU: 'equatoriano', VEN: 'venezuelano', PER: 'peruano', POR: 'português', BOL: 'boliviano' };
const CLIMA_NAME = { litoral: 'Litoral úmido, com pancadas no verão', sudeste: 'Verão de temporais e inverno seco', sul: 'Quatro estações, com neblina e vento', serra: 'Frio, neblina e chance de neve no inverno', serraminas: 'Ameno, com neblina de montanha', nordeste: 'Calor e brisa do mar', sertao: 'Calor forte e pouca chuva', amazonia: 'Quente e muito chuvoso', cerrado: 'Chuva no verão e seca no inverno', pantanal: 'Calor intenso e temporais' };
const IDX = 'apito.indice';
const TABS = [['inicio', 'Início', 'casa'], ['elenco', 'Elenco', 'elenco'], ['tatica', 'Tática', 'tatica'], ['agenda', 'Agenda', 'agenda'], ['tabelas', 'Tabelas', 'taca'], ['mercado', 'Mercado', 'mercado'], ['clube', 'Clube', 'clube']];
const CONF = [[75, 'Muito satisfeita'], [55, 'Satisfeita'], [35, 'Neutra'], [18, 'Impaciente'], [0, 'Prestes a demitir']];
const confName = (v) => CONF.find(([k]) => v >= k)[1];
const morName = (v) => (v >= 80 ? 'Ótimo' : v >= 62 ? 'Bom' : v >= 45 ? 'Regular' : v >= 30 ? 'Baixo' : 'Péssimo');
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const lvl = (v) => (v >= 85 ? 'g4' : v >= 75 ? 'g3' : v >= 65 ? 'g2' : 'g1');
const ovr = (v) => `<b class="ov ${lvl(v)}">${v}</b>`;
const bar = (v, low = 60) => `<i class="en ${v < low ? 'low' : ''}" style="--e:${Math.round(v)}%"></i>`;
const flagPos = (p) => `<span class="pp p-${p === 'GOL' ? 'g' : ['ZAG', 'LD', 'LE'].includes(p) ? 'd' : ['VOL', 'MC', 'MEI'].includes(p) ? 'm' : 'a'}">${p}</span>`;

export class CareerUI {
  constructor(app, menu) {
    this.app = app;
    this.menu = menu;
    this.root = el('<div class="career" hidden></div>');
    app.ui.append(this.root);
    this.c = null;
    this.tab = 'inicio';
    this.sort = 'pos';
    this.comp = null;
    this.q = { pos: '', age: '', max: 0, src: '', can: true };
    acts(this.root, {
      tab: (v) => this.go(v),
      exit: () => this.exit(),
      home: () => this.exit(),
      slot: (v) => this.openSlot(Number(v)),
      del: (v) => this.delSlot(Number(v)),
      nova: (v) => this.newForm(Number(v)),
      imp: (v) => this.importForm(Number(v)),
      doimp: () => this.doImport(),
      slots: () => this.slots(),
      pickc: (v) => {
        this.nc.club = v;
        this.newForm(this.nc.slot, true);
      },
      ncseg: (v, b) => {
        this.nc[b.dataset.k] = b.dataset.k === 'half' ? Number(v) : v;
        this.newForm(this.nc.slot, true);
      },
      ncn: (v) => (this.nc.name = v),
      criar: () => this.create(),
      avancar: () => this.advance(false),
      dia: () => this.advance(true),
      jogar: () => this.play(),
      simular: () => this.simulate(),
      fim: () => this.endSeason(),
      x: () => this.closeSheet(),
      p: (v) => this.player(Number(v)),
      club: (v) => this.clubSheet(v),
      sort: (v) => {
        this.sort = v;
        this.render();
      },
      focus: (v) => {
        this.c.s.train.focus = v;
        this.done();
      },
      int: (v) => {
        this.c.s.train.int = v;
        this.done();
      },
      form: (v) => this.setForm(v),
      ment: (v) => {
        this.c.me.tac.ment = Number(v);
        this.done();
      },
      tac: (v, b) => {
        this.c.me.tac[b.dataset.k] = Number(v) / 100;
        const o = b.parentElement.querySelector('em');
        if (o) o.textContent = this.tacWord(b.dataset.k, v / 100);
        clearTimeout(this.tt);
        this.tt = setTimeout(() => this.store(), 400);
      },
      sel: (v) => this.pick(Number(v)),
      auto: () => {
        const T = this.c.me;
        T.xi = autoLineup(T.sq, T.form);
        T.bench = autoBench(T.sq, T.xi);
        this.sel = 0;
        this.done();
        toast('Escalação montada com os melhores disponíveis.');
      },
      comp: (v) => {
        this.comp = v;
        this.render();
      },
      q: (v, b) => {
        this.q[b.dataset.k] = b.dataset.k === 'max' ? Number(v) : v;
        this.render();
      },
      can: () => {
        this.q.can = !this.q.can;
        this.render();
      },
      bid: (v) => this.bidForm(Number(v)),
      step: (v) => {
        const d = this.deal;
        d[d.k] = Math.max(0, Math.round((d[d.k] + d.base * Number(v)) / d.r) * d.r);
        $('[data-val]', this.sheet).textContent = money(d[d.k]) + (d.k === 'wage' ? ' por semana' : '');
      },
      yrs: (v) => {
        this.deal.years = Number(v);
        $$('[data-a=yrs]', this.sheet).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
      },
      sendbid: () => this.sendBid(),
      sendwage: () => this.sendWage(),
      renew: (v) => this.renewForm(Number(v)),
      list: (v) => {
        const p = this.c.me.sq.find((x) => x.id === Number(v));
        p.lst = p.lst ? 0 : 1;
        toast(p.lst ? `${p.n} está à venda. Propostas chegam com a janela aberta.` : `${p.n} saiu da lista de vendas.`);
        this.player(p.id);
        this.done();
      },
      disp: (v) => this.release(Number(v)),
      offer: (v, b) => this.offer(Number(b.dataset.id), v),
      build: (v) => this.build(v),
      job: (v) => this.takeJob(v),
      nojob: () => {
        this.c.s.jobs = null;
        this.closeSheet();
        this.done();
      },
      jobs: () => this.jobsSheet(),
      seg: (v, b) => {
        this.c.s[b.dataset.k] = b.dataset.k === 'half' ? Number(v) : v;
        this.done();
      },
      exp: () => this.exportCode(),
      copy: () => this.copyCode(),
    });
  }

  // ---------- vagas de salvamento ----------
  index() {
    return load(IDX, [null, null, null]);
  }
  summary() {
    const i = this.index().filter(Boolean).sort((a, b) => b.t - a.t)[0];
    return i ? `${clubById(i.club).name}, ${DIVS[i.div]}, ${i.year}` : '';
  }
  open() {
    this.app.stopPlay();
    this.menu.root.hidden = true;
    this.root.hidden = false;
    this.slots();
  }
  exit() {
    this.store();
    this.closeSheet();
    this.root.hidden = true;
    this.c = null;
    this.app.home();
  }
  store() {
    if (!this.c) return;
    const s = this.c.s;
    const ok = save(KEYS.slot(this.slot), this.c.serialize());
    const ix = this.index();
    ix[this.slot] = { club: s.club, div: this.c.div, year: s.year, day: this.c.dateText(s.day, false), name: s.mgr.name, t: Date.now() };
    save(IDX, ix);
    if (!ok && !this.warned) {
      this.warned = true;
      toast('Este navegador não guardou o progresso. Copie o código da carreira na aba Clube.');
    }
  }
  slots() {
    const ix = this.index();
    this.c = null;
    this.closeSheet();
    this.root.className = 'career solo';
    this.root.innerHTML = `${this.head('Modo carreira', 'home')}<div class="m-body"><div class="slots">${[0, 1, 2].map((n) => {
      const i = ix[n];
      return i ? `<div class="slot"><button class="slot-m" data-a="slot" data-v="${n}">${crest(clubById(i.club), 52)}<span><b>${esc(clubById(i.club).name)}</b><small>${esc(i.name)}, ${DIVS[i.div]}, ${i.day} de ${i.year}</small></span><em>Continuar</em></button><button class="lk" data-a="del" data-v="${n}">Apagar</button></div>`
        : `<div class="slot vago"><button class="slot-m" data-a="nova" data-v="${n}"><i>${icon('mais', 26)}</i><span><b>Nova carreira</b><small>Vaga ${n + 1}, livre</small></span></button><button class="lk" data-a="imp" data-v="${n}">Usar um código</button></div>`;
    }).join('')}</div></div>`;
  }
  async delSlot(n) {
    const i = this.index()[n];
    if (!(await ask('Apagar esta carreira?', `${esc(clubById(i.club).name)}, ${i.year}. Não dá para desfazer.`, [{ t: 'Manter', v: 0 }, { t: 'Apagar', v: 1, k: 'dan' }]))) return;
    const ix = this.index();
    ix[n] = null;
    save(IDX, ix);
    drop(KEYS.slot(n));
    this.slots();
  }
  openSlot(n) {
    const d = load(KEYS.slot(n), null);
    if (!d) {
      toast('Não encontrei os dados desta carreira neste aparelho.');
      return;
    }
    this.slot = n;
    this.c = Career.restore(d);
    this.start();
  }
  start() {
    this.tab = 'inicio';
    this.comp = null;
    this.sel = 0;
    this.render();
    if (this.c.s.fired) this.jobsSheet();
  }
  newForm(n, keep) {
    if (!keep || !this.nc) this.nc = { slot: n, club: 'por', name: load('apito.nome', ''), diff: this.app.opt.diff, half: this.app.opt.half };
    const c = this.nc;
    const y = keep ? $('.m-body', this.root)?.scrollTop : 0;
    const seg = (k, l) => `<div class="chips">${l.map(([v, t]) => `<button data-a="ncseg" data-k="${k}" data-v="${v}" aria-pressed="${String(c[k]) === String(v)}">${t}</button>`).join('')}</div>`;
    const cl = clubById(c.club);
    this.root.className = 'career solo';
    this.root.innerHTML = `${this.head('Nova carreira', 'slots', 'slots')}<div class="m-body">
      <label class="fld" style="max-width:360px"><span>Seu nome como técnico</span><input maxlength="22" value="${esc(c.name)}" data-i="ncn" placeholder="Nome ou apelido" autocomplete="off"></label>
      <h4>Dificuldade</h4>${seg('diff', Object.keys(DIFF).map((k) => [k, DIFF[k].name]))}
      <h4>Minutos por tempo</h4>${seg('half', [2, 3, 4, 5, 6, 8, 10].map((v) => [v, v]))}
      <p class="note" style="margin-top:14px">Clube grande tem elenco e cobrança por título. Na Série C, a verba é curta e a meta é subir.</p>
      ${DIVS.map((d, i) => `<h4>${d}</h4><div class="cl">${CLUBS.filter((x) => x.div === i).sort((a, b) => b.rep - a.rep).map((x) => `<button data-a="pickc" data-v="${x.id}" aria-pressed="${x.id === c.club}">${crest(x, 34)}<span><b>${esc(x.name)}</b><small>${esc(x.city)}, ${x.uf}</small></span></button>`).join('')}</div>`).join('')}
      </div><footer class="m-foot"><button class="btn pri big" data-a="criar">Assumir o ${esc(cl.name)}</button></footer>`;
    if (y) $('.m-body', this.root).scrollTop = y;
  }
  create() {
    const o = this.nc;
    const name = (o.name || '').trim() || 'Professor';
    save('apito.nome', name);
    this.slot = o.slot;
    this.c = Career.create({ club: o.club, name, diff: o.diff, half: o.half });
    this.start();
    this.store();
  }

  // ---------- código para levar a carreira a outro aparelho ----------
  async exportCode() {
    const code = await encode(JSON.stringify(this.c.serialize()));
    this.code = code;
    this.openSheet('Código da carreira', `<p class="note">Copie o texto inteiro e guarde. Em outro aparelho, abra Modo carreira e escolha “Usar um código”.</p><textarea class="code" readonly rows="7">${code}</textarea><div class="row end"><button class="btn pri" data-a="copy">Copiar código</button></div>`);
  }
  async copyCode() {
    const t = $('.code', this.sheet);
    t.focus();
    t.select();
    try {
      await navigator.clipboard.writeText(this.code);
      toast('Código copiado.');
    } catch {
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        /* sem permissão */
      }
      toast(ok ? 'Código copiado.' : 'O texto está selecionado. Copie pelo menu do aparelho.');
    }
  }
  importForm(n) {
    this.slot = n;
    this.openSheet('Usar um código', '<p class="note">Cole aqui o código copiado do outro aparelho.</p><textarea class="code" rows="7" data-imp></textarea><div class="row end"><button class="btn pri" data-a="doimp">Abrir carreira</button></div>');
  }
  async doImport() {
    const v = $('[data-imp]', this.sheet).value.trim();
    try {
      const d = JSON.parse(await decode(v));
      if (!d.T || !d.club || !clubById(d.club)) throw new Error('formato');
      this.c = Career.restore(d);
    } catch {
      toast('Este código não abriu. Confira se foi copiado inteiro.');
      return;
    }
    this.closeSheet();
    this.store();
    this.start();
  }

  // ---------- moldura ----------
  head(t, act = 'home', v = '') {
    return `<header class="m-head"><button class="ib" data-a="${act}" data-v="${v}" aria-label="Voltar">${icon('volta')}</button><h2>${t}</h2></header>`;
  }
  go(t) {
    this.tab = t;
    this.sel = 0;
    this.render(true);
  }
  done() {
    this.store();
    this.render();
  }
  render(top) {
    const c = this.c;
    if (!c) return;
    const s = c.s;
    const old = $('.c-body', this.root);
    const y = !top && old ? old.scrollTop : 0;
    const today = c.today();
    const main = s.fired ? ['jobs', 'Escolher clube'] : s.day >= SEASON_END ? ['fim', 'Encerrar'] : today ? ['jogar', 'Jogar'] : ['avancar', 'Avançar'];
    this.root.className = 'career';
    this.root.innerHTML = `<header class="c-top"><button class="c-id" data-a="club" data-v="${s.club}">${crest(c.club, 34)}<span><b>${esc(c.club.name)}</b><small>${c.dateText()} de ${s.year}</small></span></button><div class="c-cash"><small>Caixa</small><b class="${c.me.cash < 0 ? 'neg' : ''}">${money(c.me.cash)}</b></div><button class="btn pri" data-a="${main[0]}">${main[1]}</button></header>
      <nav class="c-nav" aria-label="Seções">${TABS.map(([k, t, i]) => `<button data-a="tab" data-v="${k}" ${k === this.tab ? 'aria-current="page"' : ''}>${icon(i, 24)}<span>${t}</span>${k === 'mercado' && s.offers.length ? `<i class="dot">${s.offers.length}</i>` : ''}</button>`).join('')}<button class="c-exit" data-a="exit">${icon('volta', 24)}<span>Menu</span></button></nav>
      <main class="c-body"><div class="c-in t-${this.tab}">${this[`t_${this.tab}`]()}</div></main>`;
    if (y) $('.c-body', this.root).scrollTop = y;
    const tb = $('.tabs [aria-pressed=true]', this.root);
    if (tb) tb.parentElement.scrollLeft = tb.offsetLeft - tb.parentElement.offsetLeft - 60;
    if (this.sheet) this.root.append(this.sheet);
  }
  openSheet(title, html, o = {}) {
    if (this.sheet) this.sheet.remove();
    this.sheet = el(`<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-b ${o.k || ''}"><header><h3>${title}</h3>${o.lock ? '' : `<button class="ib" data-a="x" aria-label="Fechar">×</button>`}</header><div class="sheet-c">${html}</div></div></div>`);
    this.root.append(this.sheet);
  }
  closeSheet() {
    if (this.sheet) this.sheet.remove();
    this.sheet = null;
  }

  // ---------- início ----------
  wx(i) {
    const w = i.weather;
    if (i.d - this.c.s.day > 6) return `<span class="wx soft">Previsão a partir de ${this.c.dateText(i.d - 6, false)}</span>`;
    return `<span class="wx">${icon(WEATHER[w.k].icon, 24)}<span>${WEATHER[w.k].name}, ${w.t} °C${w.wind >= 5 ? `, vento ${Math.round(w.wind * 3.6)} km/h` : ''}</span></span>`;
  }
  t_inicio() {
    const c = this.c;
    const s = c.s;
    const up = c.upcoming(4);
    const n = up[0];
    const st = standing(s.L[c.div].tb);
    const me = st.findIndex((r) => r.id === s.club);
    const from = clamp(me - 2, 0, 5);
    let next = '';
    if (s.day >= SEASON_END || !n) {
      next = `<section class="nx"><p class="eyebrow">Temporada ${s.year}</p><h2>${s.day >= SEASON_END ? 'Fim de temporada' : 'Sem mais jogos neste ano'}</h2><p>${s.day >= SEASON_END ? 'Hora do balanço: acessos, quedas, contratos e base.' : 'Avance para fechar o calendário.'}</p><div class="row"><button class="btn pri big" data-a="${s.day >= SEASON_END ? 'fim' : 'avancar'}">${s.day >= SEASON_END ? 'Encerrar temporada' : 'Avançar'}</button></div></section>`;
    } else {
      const V = clubById(n.venue);
      const d = n.d - s.day;
      const L = c.lineup(s.club);
      const O = c.lineup(n.home ? n.a : n.h);
      const my = Math.round(lineupStrength(L.squad, L.xi, L.form).all);
      const op = Math.round(lineupStrength(O.squad, O.xi, O.form).all);
      const team = (id, v) => `<button class="nx-t" data-a="club" data-v="${id}">${crest(clubById(id), 62)}<b>${esc(clubById(id).name)}</b><small>Força ${v}</small></button>`;
      const att = Math.round((s.T[n.venue].cap * c.crowd(n)) / 100) * 100;
      next = `<section class="nx"><p class="eyebrow">${n.comp}, ${n.round.toLowerCase()}</p>
        <div class="nx-v">${team(n.h, n.home ? my : op)}<i>×</i>${team(n.a, n.home ? op : my)}</div>
        <p class="nx-i"><b>${d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : c.dateText(n.d)}, ${hourName(n.hour)}</b><span>${esc(V.stadium)}, ${esc(V.city)}${V.alt > 900 ? `, ${V.alt} m de altitude` : ''}</span><span>Público esperado: ${att.toLocaleString('pt-BR')}</span></p>
        ${this.wx(n)}
        ${n.derby ? '<p class="derby">Clássico da cidade</p>' : ''}
        <div class="row">${d === 0 ? `<button class="btn pri big" data-a="jogar">Jogar</button><button class="btn" data-a="simular">Simular</button><button class="btn" data-a="tab" data-v="tatica">Escalação</button>` : `<button class="btn pri big" data-a="avancar">Avançar até o jogo</button><button class="btn" data-a="dia">Só um dia</button>`}</div></section>`;
    }
    const hurt = c.me.sq.filter((p) => p.inj || p.sus);
    const tired = c.me.sq.filter((p) => c.me.xi.includes(p.id) && p.fit < 68);
    const exp = c.me.sq.filter((p) => p.ctr <= 1);
    return `<div class="ini">${next}
      <div class="ini-s">
      ${s.jobs && !s.fired ? `<section class="box hot"><h4>Convite de outro clube</h4><p>${s.jobs.map((j) => esc(clubById(j).name)).join(' e ')} quer${s.jobs.length > 1 ? 'em' : ''} você no comando.</p><button class="btn sm" data-a="jobs">Ver convite</button></section>` : ''}
      ${s.offers.length ? `<section class="box hot"><h4>${plural(s.offers.length, 'proposta', 'propostas')} por jogadores</h4>${s.offers.slice(0, 3).map((o) => this.offerRow(o)).join('')}</section>` : ''}
      <section class="box"><h4>${DIVS[c.div]}</h4>${this.table(st.slice(from, from + 5), from, c.div, true)}<button class="lk" data-a="tab" data-v="tabelas">Ver tabela completa</button></section>
      <section class="box"><h4>Diretoria</h4><div class="conf"><i style="--e:${s.board.conf}%" class="${s.board.conf < 25 ? 'low' : ''}"></i></div><p><b>${confName(s.board.conf)}.</b> ${s.board.txt}.</p></section>
      <section class="box"><h4>Departamento de futebol</h4><ul class="mini-l">
        <li>${hurt.length ? hurt.map((p) => `<button class="lk" data-a="p" data-v="${p.id}">${esc(p.n)}</button> (${p.inj ? plural(p.inj, 'dia', 'dias') : 'suspenso'})`).join(', ') : 'Nenhum desfalque.'}</li>
        ${tired.length ? `<li>Cansados no time titular: ${tired.map((p) => esc(p.n)).join(', ')}.</li>` : ''}
        ${exp.length ? `<li>${plural(exp.length, 'contrato vence', 'contratos vencem')} no fim do ano.</li>` : ''}
        <li>${c.windowText()}.</li></ul></section>
      </div>
      <section class="box news"><h4>Notícias</h4><ul>${s.news.slice(0, 14).map((x) => `<li class="${x.big ? 'big' : ''}"><small>${x.y === s.year ? c.dateText(x.d, false) : x.y}</small><div><b>${esc(x.t)}</b><p>${esc(x.x)}</p></div></li>`).join('')}</ul></section></div>`;
  }
  table(rows, off, div, small, zones = true) {
    const me = this.c.s.club;
    const z = (i) => (!zones ? '' : i < 2 && div > 0 ? 'up' : i > 7 && div < 2 ? 'dn' : i === 0 && div === 0 ? 'up' : '');
    return `<div class="tw"><table class="tb lt"><thead><tr><th></th><th>Clube</th><th>P</th><th>J</th>${small ? '' : '<th>V</th><th>E</th><th>D</th><th class="hid">GP</th><th class="hid">GC</th>'}<th>SG</th>${small ? '' : '<th class="hid">Últimos</th>'}</tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.id === me ? 'me' : ''} ${z(i + off)}"><td>${i + off + 1}</td><th><button data-a="club" data-v="${r.id}">${crest(clubById(r.id), 22)}<span>${esc(clubById(r.id).name)}</span></button></th><td><b>${r.p}</b></td><td>${r.j}</td>${small ? '' : `<td>${r.v}</td><td>${r.e}</td><td>${r.d}</td><td class="hid">${r.gp}</td><td class="hid">${r.gc}</td>`}<td>${r.sg > 0 ? '+' : ''}${r.sg}</td>${small ? '' : `<td class="hid">${this.last(r.f)}</td>`}</tr>`).join('')}</tbody></table></div>`;
  }
  last(f) {
    return `<span class="lf">${[...(f || '')].map((x) => `<i class="r${x}">${x}</i>`).join('')}</span>`;
  }

  // ---------- elenco ----------
  t_elenco() {
    const c = this.c;
    const T = c.me;
    const S = { pos: (a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.ovr - a.ovr, ovr: (a, b) => b.ovr - a.ovr, age: (a, b) => a.age - b.age, fit: (a, b) => a.fit - b.fit, val: (a, b) => b.val - a.val, ctr: (a, b) => a.ctr - b.ctr };
    const l = T.sq.slice().sort(S[this.sort]);
    const t = c.s.train;
    return `<div class="sec-h"><h2>Elenco</h2><p>${plural(l.length, 'jogador', 'jogadores')}, folha de ${money(c.wageBill())} por semana</p></div>
      <div class="chips sm">${[['pos', 'Posição'], ['ovr', 'Geral'], ['age', 'Idade'], ['fit', 'Fôlego'], ['val', 'Valor'], ['ctr', 'Contrato']].map(([k, n]) => `<button data-a="sort" data-v="${k}" aria-pressed="${this.sort === k}">${n}</button>`).join('')}</div>
      <div class="tw"><table class="tb sq"><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th>Idade</th><th>Geral</th><th>Fôlego</th><th class="hid">Moral</th><th class="hid">Forma</th><th class="hid">J</th><th class="hid">G</th><th class="hid">A</th><th class="hid">Contrato</th><th class="hid">Valor</th></tr></thead><tbody>${l.map((p) => `<tr class="${T.xi.includes(p.id) ? 'xi1' : ''}"><td>${p.num}</td><th><button data-a="p" data-v="${p.id}"><span>${esc(p.n)}</span>${this.tags(p)}</button></th><td>${flagPos(p.pos)}</td><td>${p.age}</td><td>${ovr(p.ovr)}</td><td>${bar(p.fit)}</td><td class="hid">${morName(p.mor)}</td><td class="hid">${p.form.toFixed(1)}</td><td class="hid">${p.st.j}</td><td class="hid">${p.st.g}</td><td class="hid">${p.st.a}</td><td class="hid">${plural(p.ctr, 'ano', 'anos')}</td><td class="hid">${money(p.val)}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">A faixa verde marca os titulares.</p>
      <h4>Treino da semana</h4><div class="chips">${Object.entries(FOCUS).map(([k, f]) => `<button data-a="focus" data-v="${k}" aria-pressed="${t.focus === k}">${f.name}</button>`).join('')}</div>
      <h4>Intensidade</h4><div class="chips">${Object.entries(INTENS).map(([k, f]) => `<button data-a="int" data-v="${k}" aria-pressed="${t.int === k}">${f.name}</button>`).join('')}</div>
      <p class="note" style="margin-top:8px">Treino forte acelera a evolução, mas cansa e machuca mais.</p>`;
  }
  tags(p) {
    return `${p.inj ? `<i class="tg inj" title="Lesionado">${icon('lesao', 15)}${p.inj}d</i>` : ''}${p.sus ? '<i class="tg sus">susp.</i>' : ''}${p.yel === 2 ? '<i class="ycd" title="Pendurado"></i>' : ''}${p.lst ? '<i class="tg">à venda</i>' : ''}`;
  }
  player(id) {
    const c = this.c;
    const f = c.findPlayer(id);
    if (!f) return;
    const p = f.p;
    const mine = f.club === c.s.club;
    const gk = p.pos === 'GOL';
    const attrs = gk ? ['gk', 'phy', 'pas', 'pac', 'sta'] : ATTR.filter((k) => k !== 'gk');
    const stat = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    const pot = p.age <= 23 ? (p.pot - p.ovr >= 14 ? 'Craque em formação' : p.pot - p.ovr >= 8 ? 'Muito promissor' : p.pot - p.ovr >= 4 ? 'Promissor' : 'Perto do teto') : '';
    const acts2 = mine
      ? `<button class="btn" data-a="renew" data-v="${id}">Renovar contrato</button><button class="btn" data-a="list" data-v="${id}">${p.lst ? 'Tirar da venda' : 'Pôr à venda'}</button><button class="btn" data-a="disp" data-v="${id}">Dispensar</button>`
      : `<button class="btn pri" data-a="bid" data-v="${id}">${f.club ? 'Fazer proposta' : 'Oferecer contrato'}</button>`;
    this.openSheet(esc(p.n), `<div class="pl-h">${ovr(p.ovr)}<div><p><b>${POS_NAME[p.pos]}</b>, ${p.age} anos, ${NAT[p.nat] || esc(p.nat)}</p><p>${f.club ? `<button class="lk" data-a="club" data-v="${f.club}">${esc(clubById(f.club).name)}</button>` : 'Sem clube'}, pé ${p.foot === 'D' ? 'direito' : 'esquerdo'}, ${(p.h / 100).toFixed(2).replace('.', ',')} m</p>${pot ? `<p class="pot">${pot}</p>` : ''}</div></div>
      ${p.inj ? `<p class="alert">${esc(p.injN)}: volta em ${plural(p.inj, 'dia', 'dias')}.</p>` : ''}${p.sus ? `<p class="alert">Suspenso por ${plural(p.sus, 'jogo', 'jogos')}.</p>` : ''}
      <dl class="ats">${attrs.map((k) => `<div><dt>${ATTR_NAME[k]}</dt><dd><i class="abar"><u class="${lvl(p.a[k])}" style="width:${Math.round(p.a[k])}%"></u></i><b>${Math.round(p.a[k])}</b></dd></div>`).join('')}</dl>
      <dl class="fac">${stat('Jogos', p.st.j)}${stat('Gols', p.st.g)}${stat('Assist.', p.st.a)}${stat('Nota média', p.st.j ? p.st.r.toFixed(1) : '-')}${stat('Cartões', `${p.st.ca} / ${p.st.cv}`)}${mine ? stat('Fôlego', `${Math.round(p.fit)}%`) + stat('Moral', morName(p.mor)) : ''}${stat('Valor', money(p.val))}${stat('Salário', `${money(p.wage)}/sem.`)}${f.club ? stat('Contrato', plural(p.ctr, 'ano', 'anos')) : ''}</dl>
      <div class="row end">${acts2}</div>`);
  }
  async release(id) {
    const p = this.c.me.sq.find((x) => x.id === id);
    if (!(await ask(`Dispensar ${p.n}?`, `A rescisão custa ${money(p.wage * 8 * p.ctr)}.`, [{ t: 'Manter', v: 0 }, { t: 'Dispensar', v: 1, k: 'dan' }]))) return;
    const r = this.c.release(id);
    toast(r.msg);
    if (r.ok) this.closeSheet();
    this.done();
  }
  renewForm(id) {
    const p = this.c.me.sq.find((x) => x.id === id);
    const want = this.c.demand(p, this.c.s.club, true);
    this.deal = { id, k: 'wage', wage: want, base: want, r: 100, years: p.age > 32 ? 1 : 3, renew: true };
    this.wageSheet(p, `Renovar com ${esc(p.n)}`, `Salário atual: ${money(p.wage)}. Ele pede ${money(want)} por semana.`);
  }
  wageSheet(p, t, msg) {
    const d = this.deal;
    this.openSheet(t, `<p>${msg}</p><div class="stepr"><button class="btn" data-a="step" data-v="-0.05" aria-label="Diminuir">−</button><b data-val>${money(d.wage)} por semana</b><button class="btn" data-a="step" data-v="0.05" aria-label="Aumentar">+</button></div>
      <h4>Duração</h4><div class="chips">${[1, 2, 3, 4, 5].map((y) => `<button data-a="yrs" data-v="${y}" aria-pressed="${d.years === y}">${plural(y, 'ano', 'anos')}</button>`).join('')}</div>
      <p class="note" data-msg style="margin-top:12px">Folha atual: ${money(this.c.wageBill())}. Receita fixa: ${money(this.c.weekIncome())} por semana.</p>
      <div class="row end"><button class="btn pri" data-a="sendwage">Propor contrato</button></div>`);
  }
  sendWage() {
    const d = this.deal;
    const r = d.renew ? this.c.renew(d.id, d.wage, d.years) : this.c.sign(d.id, d.fee, d.wage, d.years);
    if (!r.ok) {
      $('[data-msg]', this.sheet).textContent = r.msg;
      return;
    }
    toast(r.msg || 'Reforço contratado.');
    this.closeSheet();
    this.done();
  }

  // ---------- tática ----------
  tacWord(k, v) {
    const W = { press: ['Recuada', 'Média', 'Sufocante'], line: ['Baixa', 'Média', 'Alta'], width: ['Fechado', 'Normal', 'Aberto'], style: ['Toque curto', 'Misto', 'Jogo direto'] };
    return W[k][v < 0.34 ? 0 : v < 0.67 ? 1 : 2];
  }
  t_tatica() {
    const c = this.c;
    const T = c.me;
    const L = c.lineup(c.s.club);
    const by = (id) => T.sq.find((p) => p.id === id);
    const F = FORMATIONS[T.form];
    const st = lineupStrength(T.sq, T.xi, T.form);
    const slot = (id, i) => {
      const p = by(id);
      const e = effOverall(p, F[i][0]);
      return `<button class="sl ${e < p.ovr - 4 ? 'off' : ''}" data-a="sel" data-v="${id}" aria-pressed="${this.sel === id}" style="left:${50 + F[i][2] * 41}%;bottom:${i === 0 ? 3 : 19 + F[i][1] * 62}%"><b>${e}</b><span>${esc(shirtName(p.n))}</span><small>${F[i][0]}</small>${bar(p.fit)}</button>`;
    };
    const row = (p) => `<li><button data-a="sel" data-v="${p.id}" aria-pressed="${this.sel === p.id}"><b>${p.num}</b><span>${esc(p.n)}${this.tags(p)}</span><em>${flagPos(p.pos)}${ovr(p.ovr)}${bar(p.fit)}</em></button></li>`;
    const rest = T.sq.filter((p) => !L.xi.includes(p.id) && !L.bench.includes(p.id)).sort((a, b) => b.ovr - a.ovr);
    const sl = (k, t) => `<label class="fld tacr"><span>${t}<em>${this.tacWord(k, T.tac[k])}</em></span><input type="range" min="0" max="100" value="${Math.round(T.tac[k] * 100)}" data-i="tac" data-k="${k}"></label>`;
    return `<div class="sec-h"><h2>Tática</h2><p>Ataque ${Math.round(st.att)}, meio ${Math.round(st.mid)}, defesa ${Math.round(st.def)}</p></div>
      <div class="chips sm">${FORM_KEYS.map((k) => `<button data-a="form" data-v="${k}" aria-pressed="${T.form === k}">${k}</button>`).join('')}</div>
      <div class="tat"><div><div class="pitch">${L.xi.map(slot).join('')}</div>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-a="auto">Escalar os melhores</button>${this.sel ? `<button class="btn sm" data-a="p" data-v="${this.sel}">Ver ${esc(by(this.sel).n)}</button>` : ''}</div>
        <p class="note" style="margin-top:8px">Toque em dois jogadores para trocá-los de lugar.</p></div>
      <div><h4>Banco</h4><ul class="pick">${L.bench.map((id) => row(by(id))).join('')}</ul>${rest.length ? `<h4>Fora da lista</h4><ul class="pick">${rest.map(row).join('')}</ul>` : ''}</div></div>
      <h4>Mentalidade</h4><div class="chips">${[-2, -1, 0, 1, 2].map((k) => `<button data-a="ment" data-v="${k}" aria-pressed="${T.tac.ment === k}">${MENT_NAME[k]}</button>`).join('')}</div>
      <div class="grid2">${sl('press', 'Marcação')}${sl('line', 'Linha de defesa')}${sl('width', 'Largura')}${sl('style', 'Construção')}</div>`;
  }
  setForm(f) {
    const T = this.c.me;
    const keep = T.xi.map((id) => T.sq.find((p) => p.id === id));
    T.form = f;
    // Reposiciona os mesmos titulares nas vagas novas.
    T.xi = keep.every(Boolean) && keep.length === 11 ? autoLineup(keep.map((p) => ({ ...p, inj: 0, sus: 0 })), f) : [];
    this.sel = 0;
    this.done();
  }
  pick(id) {
    if (!this.sel || this.sel === id) {
      this.sel = this.sel === id ? 0 : id;
      this.render();
      return;
    }
    const T = this.c.me;
    const where = (x) => (T.xi.includes(x) ? ['xi', T.xi.indexOf(x)] : T.bench.includes(x) ? ['bench', T.bench.indexOf(x)] : null);
    const [a, b] = [this.sel, id];
    const [wa, wb] = [where(a), where(b)];
    this.sel = 0;
    const bad = (x) => {
      const p = T.sq.find((q) => q.id === x);
      return p.inj || p.sus ? p : null;
    };
    const no = (wa && !wb && bad(b)) || (wb && !wa && bad(a));
    if (no) toast(`${no.n} não pode jogar: ${no.inj ? 'lesionado' : 'suspenso'}.`);
    else {
      if (wa) T[wa[0]][wa[1]] = b;
      if (wb) T[wb[0]][wb[1]] = a;
    }
    this.done();
  }

  // ---------- agenda ----------
  t_agenda() {
    const c = this.c;
    const l = c.calendar();
    let mon = -1;
    const M = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const nx = l.find((i) => !i.s);
    return `<div class="sec-h"><h2>Agenda ${c.s.year}</h2><p>${c.windowText()}</p></div><ul class="ag">${l.map((i) => {
      const m = c.date(i.d).getUTCMonth();
      const h = m !== mon ? `<li class="mo"><h4>${M[m]}</h4></li>` : '';
      mon = m;
      const o = i.home ? i.a : i.h;
      const near = !i.s && i.d - c.s.day <= 6;
      return `${h}<li class="${i === nx ? 'nxt' : ''}"><small>${c.dateText(i.d)}</small><button data-a="club" data-v="${o}">${crest(clubById(o), 28)}<span><b>${esc(clubById(o).name)}</b><small>${i.neutral ? 'Campo neutro' : i.home ? 'Em casa' : 'Fora'}, ${i.e.c === 'L' ? '' : `${i.comp}, `}${i.round.toLowerCase()}</small></span></button>${i.s ? `<em class="r${i.res}">${i.s[i.home ? 0 : 1]} × ${i.s[i.home ? 1 : 0]}${i.p ? `<small>pên. ${i.p[i.home ? 0 : 1]} × ${i.p[i.home ? 1 : 0]}</small>` : ''}</em>` : `<em>${near ? icon(WEATHER[i.weather.k].icon, 22) : ''}${hourName(i.hour)}</em>`}</li>`;
    }).join('')}</ul><p class="note">As próximas fases das copas entram aqui depois dos sorteios.</p>`;
  }

  // ---------- competições ----------
  t_tabelas() {
    const c = this.c;
    const s = c.s;
    const k = this.comp || `L${c.div}`;
    const tabs = [['L0', 'Série A'], ['L1', 'Série B'], ['L2', 'Série C'], ['C', 'Copa Nacional'], ['T', 'Taça dos Campeões'], ['H', 'Campeões']];
    let body = '';
    const m = (f, extra = '') => {
      const on = f.h === s.club || f.a === s.club;
      return `<li class="${on ? 'me' : ''}"><span>${esc(clubById(f.h).name)}</span>${crest(clubById(f.h), 20)}<b>${f.s ? `${f.s[0]} × ${f.s[1]}` : '×'}${f.p ? `<small>(${f.p[0]} × ${f.p[1]})</small>` : ''}</b>${crest(clubById(f.a), 20)}<span>${esc(clubById(f.a).name)}</span>${extra}</li>`;
    };
    const art = (key) => {
      const l = c.scorers(key, 8);
      return `<h4>Artilharia</h4>${l.length ? `<ol class="art">${l.map((x) => `<li><button data-a="p" data-v="${x.p.id}">${x.club ? crest(clubById(x.club), 22) : ''}<span>${esc(x.p.n)}</span></button><b>${x.g}</b></li>`).join('')}</ol>` : '<p class="empty">Nenhum gol ainda.</p>'}`;
    };
    if (k[0] === 'L') {
      const d = Number(k[1]);
      const ev = s.cal.filter((e) => e.c === 'L');
      const nx = ev.find((e) => !s.done[`L${e.r}`]);
      const pv = ev.filter((e) => s.done[`L${e.r}`]).pop();
      const list = (e) => `<h4>${e.r + 1}ª rodada, ${c.dateText(e.d, false)}</h4><ul class="rs">${c.fixtures(e).filter((f) => f.div === d).map((f) => m(f)).join('')}</ul>`;
      body = `${this.table(standing(s.L[d].tb), 0, d, false)}<p class="lg">${d > 0 ? `<i class="up"></i> Sobem para a ${DIVS[d - 1]}` : '<i class="up"></i> Título'} ${d < 2 ? `<i class="dn"></i> Caem para a ${DIVS[d + 1]}` : ''}</p>
        <div class="two"><div>${pv ? list(pv) : ''}${nx ? list(nx) : ''}</div><div>${art(k)}</div></div>`;
    } else if (k === 'C') {
      const R = ['Primeira fase', 'Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];
      body = `<p class="note">Os 30 clubes em jogos únicos. Empate leva à prorrogação e aos pênaltis. A final é em campo neutro.</p><div class="two"><div>${s.C.rounds.map((r, i) => `<h4>${R[i]}, ${c.dateText(s.cal.find((e) => e.c === 'C' && e.r === i).d, false)}</h4><ul class="rs">${r.map((f) => m(f)).join('')}</ul>${i === 0 ? `<p class="note">Entram nas oitavas: ${s.C.byes.map((b) => esc(clubById(b).name)).join(' e ')}.</p>` : ''}`).reverse().join('')}</div><div>${art('C')}</div></div>`;
    } else if (k === 'T') {
      body = `<p class="note">Campeões e melhores da Série A do ano anterior, em dois grupos. Os dois primeiros de cada grupo vão à semifinal.</p><div class="two">${s.Tc.tb.map((t, i) => `<div><h4>Grupo ${'AB'[i]}</h4>${this.table(standing(t), 0, 0, true, false)}</div>`).join('')}</div><div class="two"><div>${s.Tc.ko.map((r, i) => `<h4>${i ? 'Final' : 'Semifinais'}</h4><ul class="rs">${r.map((f) => m(f)).join('')}</ul>`).reverse().join('')}${(() => {
        const e = s.cal.filter((x) => x.c === 'T' && x.r < 6 && s.done[`T${x.r}`]).pop() || s.cal.find((x) => x.c === 'T');
        return `<h4>${e.r + 1}ª rodada, ${c.dateText(e.d, false)}</h4><ul class="rs">${c.fixtures(e).map((f) => m(f)).join('')}</ul>`;
      })()}</div><div>${art('T')}</div></div>`;
    } else {
      const now = Object.entries(s.titles || {});
      const nm = (key) => (key[0] === 'L' ? DIVS[Number(key[1])] : COMP[key]);
      const blk = (y, l) => `<h4>${y}</h4><ul class="chp">${l.sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, id]) => `<li class="${id === s.club ? 'me' : ''}">${crest(clubById(id), 26)}<span><b>${esc(clubById(id).name)}</b><small>${nm(key)}</small></span></li>`).join('')}</ul>`;
      body = now.length || s.hist.length ? (now.length ? blk(s.year, now) : '') + s.hist.map((h) => blk(h.year, Object.entries(h.champs))).join('') : '<p class="empty">Os campeões aparecem aqui ao longo do ano.</p>';
    }
    return `<div class="tabs">${tabs.map(([v, t]) => `<button data-a="comp" data-v="${v}" aria-pressed="${v === k}">${t}</button>`).join('')}</div><div class="cp">${body}</div>`;
  }
  clubSheet(id) {
    const c = this.c;
    const k = clubById(id);
    const T = c.s.T[id];
    const L = c.lineup(id);
    const st = lineupStrength(L.squad, L.xi, L.form);
    const tb = standing(c.s.L[c.s.divs[id]].tb);
    const pos = tb.findIndex((r) => r.id === id) + 1;
    this.openSheet(esc(k.name), `<div class="pl-h">${crest(k, 58)}<div><p>${esc(k.city)}, ${k.uf}. ${esc(k.stadium)}, ${T.cap.toLocaleString('pt-BR')} lugares.</p><p>${pos}º na ${DIVS[c.s.divs[id]]}. ${CLIMA_NAME[k.clima]}.</p><p>${this.last(tb[pos - 1].f)}</p></div></div>
      <dl class="fac"><div><dt>Ataque</dt><dd>${Math.round(st.att)}</dd></div><div><dt>Meio</dt><dd>${Math.round(st.mid)}</dd></div><div><dt>Defesa</dt><dd>${Math.round(st.def)}</dd></div><div><dt>Formação</dt><dd>${L.form}</dd></div></dl>
      <h4>Elenco</h4><ul class="pick">${T.sq.slice().sort((a, b) => b.ovr - a.ovr).map((p) => `<li><button data-a="p" data-v="${p.id}"><b>${p.num}</b><span>${esc(p.n)}, ${p.age}${this.tags(p)}</span><em>${flagPos(p.pos)}${ovr(p.ovr)}</em></button></li>`).join('')}</ul>`);
  }

  // ---------- mercado ----------
  offerRow(o) {
    const p = this.c.me.sq.find((x) => x.id === o.p);
    if (!p) return '';
    return `<div class="of"><p><button class="lk" data-a="p" data-v="${p.id}">${esc(p.n)}</button> (${p.pos}, ${p.ovr}): ${esc(clubById(o.from).name)} oferece <b>${money(o.v)}</b>. Vale até ${this.c.dateText(o.d, false)}.</p><div class="row"><button class="btn sm pri" data-a="offer" data-v="sim" data-id="${o.id}">Vender</button><button class="btn sm" data-a="offer" data-v="mais" data-id="${o.id}">Pedir mais</button><button class="btn sm" data-a="offer" data-v="nao" data-id="${o.id}">Recusar</button></div></div>`;
  }
  offer(id, v) {
    const r = this.c.answer(id, v);
    toast(r.msg);
    this.done();
  }
  t_mercado() {
    const c = this.c;
    const q = this.q;
    const l = c.search(q);
    const sel = (k, t, o) => `<label class="fld"><span>${t}</span><select data-c="q" data-k="${k}">${o.map(([v, n]) => `<option value="${v}" ${String(q[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<div class="sec-h"><h2>Mercado</h2><p>${c.windowText()}</p></div>
      ${c.s.offers.length ? `<section class="box hot"><h4>Propostas recebidas</h4>${c.s.offers.map((o) => this.offerRow(o)).join('')}</section>` : ''}
      <div class="flt">${sel('pos', 'Posição', [['', 'Todas'], ...POS.map((p) => [p, POS_NAME[p]])])}${sel('age', 'Idade', [['', 'Todas'], ['jovem', 'Até 22'], ['pronto', '23 a 30']])}${sel('max', 'Preço até', [[0, 'Qualquer'], [c.me.cash, 'O que há em caixa'], [5e5, 'R$ 500 mil'], [2e6, 'R$ 2 mi'], [1e7, 'R$ 10 mi'], [4e7, 'R$ 40 mi']])}${sel('src', 'Situação', [['', 'Todos'], ['clubes', 'Em outros clubes'], ['livres', 'Sem clube']])}</div>
      <button class="sw" role="switch" data-a="can" aria-checked="${q.can}"><span>Só quem aceitaria jogar aqui</span><i></i></button>
      ${l.length ? `<ul class="mk">${l.map(({ p, club, ask: a, ok }) => `<li><button data-a="p" data-v="${p.id}">${ovr(p.ovr)}<span><b>${esc(p.n)}</b><small>${p.age} anos, ${club ? esc(clubById(club).name) : 'sem clube'}${ok ? '' : ', sem interesse'}</small></span>${flagPos(p.pos)}<em>${a ? money(a) : 'Livre'}</em></button></li>`).join('')}</ul>` : '<p class="empty">Ninguém com esses filtros. Amplie o preço ou a posição.</p>'}`;
  }
  bidForm(id) {
    const c = this.c;
    const f = c.findPlayer(id);
    const p = f.p;
    if (!f.club) {
      const r = c.bid(id, 0);
      if (!r.ok) return toast(r.msg);
      return this.contract(p, 0);
    }
    const a = c.asking(p, f.club);
    this.deal = { id, k: 'fee', fee: a, base: a, r: 10000 };
    this.openSheet(`Proposta por ${esc(p.n)}`, `<p>O ${esc(clubById(f.club).name)} avalia o jogador em cerca de <b>${money(a)}</b>. Você tem ${money(c.me.cash)} em caixa.</p><div class="stepr"><button class="btn" data-a="step" data-v="-0.03" aria-label="Diminuir">−</button><b data-val>${money(a)}</b><button class="btn" data-a="step" data-v="0.03" aria-label="Aumentar">+</button></div><p class="note" data-msg>Dá para tentar um pouco abaixo. Eles aceitam no máximo três tentativas.</p><div class="row end"><button class="btn pri" data-a="sendbid">Enviar proposta</button></div>`);
  }
  sendBid() {
    const d = this.deal;
    const r = this.c.bid(d.id, d.fee);
    this.store();
    if (r.ok) return this.contract(this.c.findPlayer(d.id).p, d.fee);
    $('[data-msg]', this.sheet).textContent = r.msg + (r.counter ? ` Querem ${money(r.counter)}.` : '');
    if (r.counter) {
      d.fee = r.counter;
      $('[data-val]', this.sheet).textContent = money(d.fee);
    }
  }
  contract(p, fee) {
    const want = this.c.demand(p);
    this.deal = { id: p.id, fee, k: 'wage', wage: want, base: want, r: 100, years: p.age > 32 ? 1 : 3 };
    this.wageSheet(p, `Contrato de ${esc(p.n)}`, `${fee ? `Clube de acordo por ${money(fee)}. ` : ''}Ele pede ${money(want)} por semana.`);
  }

  // ---------- clube ----------
  t_clube() {
    const c = this.c;
    const s = c.s;
    const f = s.seasonFin;
    const F = [['ing', 'Ingressos'], ['cotas', 'TV e patrocínio'], ['premios', 'Prêmios'], ['vendas', 'Vendas'], ['salarios', 'Salários'], ['compras', 'Contratações'], ['obras', 'Obras'], ['outros', 'Rescisões']];
    const tot = F.reduce((a, [k]) => a + f[k], 0);
    const seg = (k, l) => `<div class="chips">${l.map(([v, t]) => `<button data-a="seg" data-k="${k}" data-v="${v}" aria-pressed="${String(s[k]) === String(v)}">${t}</button>`).join('')}</div>`;
    return `<div class="sec-h"><h2>${esc(c.club.name)}</h2><p>${esc(c.club.stadium)}, ${c.me.cap.toLocaleString('pt-BR')} lugares</p></div><div class="two">
      <section class="box"><h4>Diretoria</h4><div class="conf"><i style="--e:${s.board.conf}%" class="${s.board.conf < 25 ? 'low' : ''}"></i></div><p><b>${confName(s.board.conf)}.</b> ${s.board.txt}.</p></section>
      <section class="box"><h4>${esc(s.mgr.name)}</h4><p>Reputação ${Math.round(s.mgr.rep)} de 100, ${plural(s.mgr.t, 'título', 'títulos')}.</p>${s.hist.length ? `<table class="tb"><tbody>${s.hist.map((h) => `<tr><td>${h.year}</td><th>${esc(clubById(h.club).name)}</th><td>${h.pos}º, ${DIVS[h.div]}</td><td>${h.titles.length ? icon('taca', 18) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Primeira temporada no cargo.</p>'}</section>
      <section class="box"><h4>Finanças de ${s.year}</h4><table class="tb fin"><tbody>${F.map(([k, t]) => `<tr><th>${t}</th><td class="${f[k] < 0 ? 'neg' : ''}">${money(f[k])}</td></tr>`).join('')}<tr class="tot"><th>Saldo do ano</th><td class="${tot < 0 ? 'neg' : ''}">${money(tot)}</td></tr></tbody></table><p class="note">Por semana entram ${money(c.weekIncome())} fixos e saem ${money(c.wageBill())} em salários.</p></section>
      <section class="box"><h4>Estrutura</h4>${s.work ? `<p class="alert ok">${FAC[s.work.k].name}: obra pronta em ${c.dateText(s.work.d, false)}.</p>` : ''}<ul class="fcs">${Object.entries(FAC).map(([k, x]) => `<li><div><b>${x.name}</b><small>${x.d}</small><span class="lv">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= s.fac[k] ? 'on' : ''}"></i>`).join('')}</span></div>${s.fac[k] < 5 ? `<button class="btn sm" data-a="build" data-v="${k}" ${s.work ? 'disabled' : ''}>${money(c.facCost(k))}</button>` : '<em>Máximo</em>'}</li>`).join('')}</ul></section></div>
      <h4>Dificuldade</h4>${seg('diff', Object.keys(DIFF).map((k) => [k, DIFF[k].name]))}
      <h4>Minutos por tempo</h4>${seg('half', [2, 3, 4, 5, 6, 8, 10].map((v) => [v, v]))}
      <h4>Progresso</h4><p class="note">A carreira é salva sozinha neste aparelho. Para continuar em outro, copie o código.</p><div class="row" style="margin-top:10px"><button class="btn" data-a="exp">Gerar código</button><button class="btn" data-a="exit">Sair para o menu</button></div>`;
  }
  async build(k) {
    const cost = this.c.facCost(k);
    if (!(await ask(`Ampliar: ${FAC[k].name}?`, `${FAC[k].d}. Custa ${money(cost)} e leva ${28 + this.c.s.fac[k] * 14} dias.`, [{ t: 'Agora não', v: 0 }, { t: 'Começar obra', v: 1, k: 'pri' }]))) return;
    const r = this.c.build(k);
    toast(r.msg);
    this.done();
  }

  // ---------- tempo e partidas ----------
  advance(one) {
    if (this.c.s.fired) return this.jobsSheet();
    const r = this.c.advance(one);
    if (r.stop === 'proposta') toast('Chegou uma proposta por um jogador.');
    if (!one || r.match || r.stop === 'proposta') this.tab = 'inicio';
    this.store();
    this.render(!one);
    if (r.stop === 'demissao') this.jobsSheet();
  }
  play() {
    const c = this.c;
    const i = c.today();
    if (!i) return this.advance(false);
    this.store();
    const V = clubById(i.venue);
    const over = (r, min) => {
      this.app.stopPlay();
      this.app.ui.hidden = false;
      if (min !== undefined) c.finishEarly(i, r, min);
      this.after(i, r, min !== undefined);
    };
    this.app.startPlay({
      cfg: c.matchCfg(i, { autoSet: this.app.opt.autoSet }), title: `${i.comp}, ${i.round.toLowerCase()}`, venue: { ...V, cap: c.s.T[V.id].cap }, fill: c.crowd(i),
      onEnd: (r) => over(r), onQuit: (r, min) => over(r, min),
      quitText: 'Deixar com o auxiliar', quitNote: 'O placar atual vale e o auxiliar comanda os minutos que faltam.',
    });
  }
  simulate() {
    const i = this.c.today();
    if (i) this.after(i, this.c.simulate(i), true);
  }
  after(i, r, sim) {
    const c = this.c;
    const { round } = c.finishMatch(i, r);
    const s = c.s;
    const T = [i.h, i.a].map(clubById);
    const goals = (t) => r.log.filter((l) => l.k === 'gol' && l.team === t).map((l) => `<li>${esc(l.n)} ${l.min}'${l.own ? ' (contra)' : ''}</li>`).join('');
    const mine = i.home ? 0 : 1;
    const notes = r.players.filter((p) => p.team === mine).sort((a, b) => b.note - a.note);
    const st = standing(s.L[c.div].tb);
    const pos = st.findIndex((x) => x.id === s.club) + 1;
    const others = round.filter((f) => !(f.h === i.h && f.a === i.a) && (i.e.c !== 'L' || f.div === c.div));
    const ttl = c.lastTitle;
    c.lastTitle = null;
    this.store();
    this.tab = 'inicio';
    this.render(true);
    this.openSheet(ttl ? 'Campeão!' : 'Fim de jogo', `${ttl ? `<div class="tro">${icon('taca', 74)}<b>${esc(ttl)}</b><span>O ${esc(c.club.name)} levanta a taça de ${s.year}.</span></div>` : ''}
      <p class="eyebrow">${i.comp}, ${i.round.toLowerCase()}</p>
      <div class="fh"><div class="fh-t">${crest(T[0], 46)}<h3>${esc(T[0].name)}</h3><ul>${goals(0)}</ul></div><div class="fh-s"><b>${r.score[0]}</b><i>×</i><b>${r.score[1]}</b>${r.pens ? `<small>Pênaltis: ${r.pens[0]} × ${r.pens[1]}</small>` : ''}</div><div class="fh-t">${crest(T[1], 46)}<h3>${esc(T[1].name)}</h3><ul>${goals(1)}</ul></div></div>
      <p class="mvp">Público: ${r.att.toLocaleString('pt-BR')}.${i.e.c === 'L' ? ` O ${esc(c.club.name)} está em ${pos}º na ${DIVS[c.div]}.` : ''}</p>
      <div class="two">${sim ? `<div><h4>Notas do time</h4><ol class="xi nt">${notes.map((p) => `<li><b>${p.rec.num}</b><span>${esc(p.rec.n)}${'<i class="gdot"></i>'.repeat(Math.min(5, p.g))}${p.yc ? '<i class="ycd"></i>' : ''}${p.rc ? '<i class="rcd"></i>' : ''}</span><em class="${p.note >= 7.5 ? 'hi' : p.note < 5.6 ? 'lo' : ''}">${p.note.toFixed(1)}</em></li>`).join('')}</ol></div>` : ''}
      ${others.length ? `<div><h4>Outros resultados</h4><ul class="rs">${others.map((f) => `<li><span>${esc(clubById(f.h).name)}</span>${crest(clubById(f.h), 20)}<b>${f.s ? `${f.s[0]} × ${f.s[1]}` : '×'}${f.p ? `<small>(${f.p[0]} × ${f.p[1]})</small>` : ''}</b>${crest(clubById(f.a), 20)}<span>${esc(clubById(f.a).name)}</span></li>`).join('')}</ul></div>` : ''}</div>
      <div class="row end"><button class="btn pri big" data-a="${s.fired ? 'jobs' : 'x'}">Continuar</button></div>`, { k: 'wide', lock: s.fired });
  }

  // ---------- fim de ano e emprego ----------
  endSeason() {
    if (this.c.s.day < SEASON_END) return;
    const u = this.c.endSeason();
    const c = this.c;
    this.store();
    this.tab = 'inicio';
    this.render(true);
    const nm = (k) => (k[0] === 'L' ? DIVS[Number(k[1])] : COMP[k]);
    const move = (l, d) => l.filter((x) => x[1] === d).map((x) => esc(clubById(x[0]).name)).join(' e ');
    const mv = u.up.find((x) => x[0] === u.club) ? `<p class="alert ok">Acesso! O ${esc(clubById(u.club).name)} sobe para a ${DIVS[u.div - 1]}.</p>` : u.down.find((x) => x[0] === u.club) ? `<p class="alert">O ${esc(clubById(u.club).name)} cai para a ${DIVS[u.div + 1]}.</p>` : '';
    this.openSheet(`Balanço de ${u.year}`, `<div class="pl-h">${crest(clubById(u.club), 58)}<div><p class="big">${u.pos}º lugar na ${DIVS[u.div]}</p><p>${u.met ? 'Meta da diretoria cumprida.' : `A meta era terminar em ${u.goal}º ou melhor.`} Prêmio: ${money(u.prize)}.</p></div></div>${mv}
      <div class="two"><div><h4>Campeões</h4><ul class="chp">${Object.entries(u.titles).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, id]) => `<li class="${id === u.club ? 'me' : ''}">${crest(clubById(id), 26)}<span><b>${esc(clubById(id).name)}</b><small>${nm(k)}</small></span></li>`).join('')}</ul></div>
      <div><h4>Destaques da ${DIVS[u.div]}</h4><ul class="mini-l">${u.art ? `<li>Artilheiro: ${esc(u.art.n)}${u.art.club ? ` (${esc(clubById(u.art.club).name)})` : ''}, ${plural(u.art.g, 'gol', 'gols')}</li>` : ''}${u.mvp ? `<li>Melhor jogador: ${esc(u.mvp.n)} (${esc(clubById(u.mvp.club).name)}), nota ${u.mvp.r}</li>` : ''}</ul>
      <h4>Seus melhores</h4><ul class="mini-l">${u.mine.map((p) => `<li>${esc(p.n)}: ${plural(p.j, 'jogo', 'jogos')}, ${plural(p.g, 'gol', 'gols')}, nota ${p.r}</li>`).join('')}</ul></div>
      <div><h4>Acessos e quedas</h4><ul class="mini-l"><li>Sobem para a Série A: ${move(u.up, 0)}</li><li>Sobem para a Série B: ${move(u.up, 1)}</li><li>Caem para a Série B: ${move(u.down, 1)}</li><li>Caem para a Série C: ${move(u.down, 2)}</li></ul></div>
      <div><h4>Elenco</h4><ul class="mini-l">${u.youth.length ? `<li>Subiram da base: ${u.youth.map((y) => `${esc(y.n)} (${y.pos}, ${y.age} anos)`).join(', ')}</li>` : ''}${u.ret.length ? `<li>Aposentados: ${u.ret.map(esc).join(', ')}</li>` : ''}${u.out.length ? `<li>Saíram com fim de contrato: ${u.out.map(esc).join(', ')}</li>` : ''}</ul></div></div>
      <div class="row end"><button class="btn pri big" data-a="${c.s.jobs ? 'jobs' : 'x'}">${c.s.jobs ? 'Ver convites' : `Começar ${c.s.year}`}</button></div>`, { k: 'wide', lock: true });
  }
  jobsSheet() {
    const c = this.c;
    const s = c.s;
    if (!s.jobs) return;
    this.openSheet(s.fired ? 'Você foi demitido' : 'Convites', `<p>${s.fired ? `O ${esc(c.club.name)} encerrou seu trabalho. Estes clubes querem conversar:` : `Você pode trocar o ${esc(c.club.name)} por um destes clubes:`}</p><div class="cl jobs">${s.jobs.map((id) => `<button data-a="job" data-v="${id}">${crest(clubById(id), 40)}<span><b>${esc(clubById(id).name)}</b><small>${DIVS[s.divs[id]]}, ${standing(s.L[s.divs[id]].tb).findIndex((r) => r.id === id) + 1}º lugar, caixa de ${money(s.T[id].cash)}</small></span></button>`).join('')}</div>${s.fired ? '' : '<div class="row end"><button class="btn" data-a="nojob">Ficar onde estou</button></div>'}`, { lock: true });
  }
  async takeJob(id) {
    if (!(await ask(`Assumir o ${clubById(id).name}?`, 'Você deixa o clube atual e começa lá hoje.', [{ t: 'Voltar', v: 0 }, { t: 'Assumir', v: 1, k: 'pri' }]))) return;
    this.c.takeJob(id);
    this.closeSheet();
    this.comp = null;
    this.tab = 'inicio';
    this.done();
  }
}

// Texto compacto e portátil do salvamento (gzip + base64 quando disponível).
async function encode(t) {
  const raw = new TextEncoder().encode(t);
  let b = raw;
  let k = 'A0';
  if (typeof CompressionStream !== 'undefined') {
    b = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    k = 'A1';
  }
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return k + btoa(s);
}
async function decode(c) {
  const b = Uint8Array.from(atob(c.slice(2).replace(/\s+/g, '')), (x) => x.charCodeAt(0));
  if (c.startsWith('A0')) return new TextDecoder().decode(b);
  if (!c.startsWith('A1')) throw new Error('código');
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
