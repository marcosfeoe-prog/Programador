// Narração em português: texto na tela e, se o aparelho tiver voz pt-BR, falada.
import { shirtName } from './render/view.js';

const P = {
  start: ['Bola rolando! {h} contra {a}, {st}.', 'Apita o árbitro, começa o jogo no {st}!', 'Está valendo! {h} e {a} em campo.'],
  half2: ['Começa o segundo tempo!', 'Bola rolando para a etapa final.'],
  goal: ['GOOOOL! {p}, do {t}!', 'É gol! {p} balança a rede para o {t}!', 'Gooool do {t}! O nome dele é {p}!', 'Está lá dentro! {p} marca para o {t}!'],
  goalAs: ['Que passe de {q}, e {p} não perdoou!', '{q} serviu, {p} guardou.', 'Assistência de {q}, gol de {p}.'],
  own: ['Gol contra! {p} mandou para a própria rede.', 'Que infelicidade de {p}, gol contra!'],
  shotFar: ['{p} arrisca de longe!', 'Soltou a bomba {p}!'],
  shot: ['Bateu {p}!', 'Olha o chute de {p}!', '{p} finaliza!'],
  header: ['Cabeceia {p}!', 'Subiu {p} para cabecear!'],
  save: ['Defende {k}!', 'Grande defesa de {k}!', '{k} salva o {t}!', 'Espalma {k}!'],
  post: ['Na trave!', 'No poste! Quase, quase!', 'A trave salvou!'],
  miss: ['Para fora!', 'Passou perto!', 'Tirou tinta da trave!'],
  missFar: ['Longe do gol.', 'Isolou {p}.'],
  corner: ['Escanteio para o {t}.', 'É tiro de canto para o {t}.'],
  foul: ['Falta de {p} em {q}.', 'O juiz marca a falta de {p}.', 'Chegou atrasado {p}, é falta.'],
  pen: ['PÊNALTI para o {t}!', 'O árbitro aponta a marca da cal: pênalti!'],
  yellow: ['Cartão amarelo para {p}.', '{p} está pendurado, levou o amarelo.'],
  red: ['Cartão VERMELHO! {p} está fora do jogo!', 'Foi expulso {p}!'],
  offside: ['Impedimento de {p}.', 'Estava adiantado {p}, bandeira levantada.'],
  injury: ['{p} sentiu e está no chão.', 'Preocupação: {p} machucado.'],
  sub: ['Mexe o {t}: sai {q}, entra {p}.'],
  skill: ['Que drible de {p}!', 'Olha a finta de {p}!'],
  tackle: ['Belo desarme de {p}.', '{p} rouba a bola.'],
  added: ['Vamos a {n} de acréscimo.'],
  half: ['Fim do primeiro tempo.', 'Intervalo de jogo.'],
  end: ['Apita o árbitro, fim de jogo! {h} {x}, {a} {y}.'],
  penOk: ['Converteu {p}!', 'Bola na rede, {p}!'],
  penNo: ['Perdeu {p}!', 'Não entrou! {p} desperdiça!'],
  storm: ['E que trovão, minha gente!'],
};
const pri = { goal: 9, own: 9, pen: 8, red: 8, end: 9, post: 6, save: 5, yellow: 4, start: 6, half2: 5, half: 5, injury: 4, penOk: 7, penNo: 7, corner: 3, foul: 2, offside: 3, miss: 4, missFar: 3, sub: 3, shot: 4, shotFar: 4, header: 4, skill: 2, tackle: 1, added: 4, goalAs: 7 };

export class Narrator {
  constructor(opt, show) {
    this.opt = opt;
    this.show = show;
    this.last = -9;
    this.lastP = 0;
    this.prev = '';
    this.voice = null;
    const S = window.speechSynthesis;
    if (S) {
      const pick = () => {
        const v = S.getVoices().filter((x) => /^pt/i.test(x.lang));
        this.voice = v.find((x) => /BR/i.test(x.lang) && /google|natural|luciana|felipe|antonio|francisca/i.test(x.name)) || v.find((x) => /BR/i.test(x.lang)) || v[0] || null;
      };
      pick();
      S.addEventListener?.('voiceschanged', pick);
    }
  }
  get hasVoice() {
    return !!this.voice;
  }
  line(k, d, t) {
    const p = pri[k] || 3;
    if (t - this.last < (p >= 7 ? 0.2 : p >= 4 ? 1.6 : 4) && p <= this.lastP) return;
    let s;
    let g = 0;
    do s = P[k][Math.floor(Math.random() * P[k].length)];
    while (s === this.prev && P[k].length > 1 && g++ < 4);
    this.prev = s;
    this.last = t;
    this.lastP = p;
    s = s.replace(/\{(\w+)\}/g, (_, q) => (d[q] === undefined ? '' : d[q]));
    this.show(s, p);
    this.speak(s, p);
  }
  speak(s, p) {
    const S = window.speechSynthesis;
    if (!this.opt.voz || !this.voice || !S || !this.opt.vol) return;
    if (S.speaking) {
      if (p < 6) return;
      S.cancel();
    }
    const u = new SpeechSynthesisUtterance(s.replace(/GO{3,}L/i, 'Goool').replace(/PÊNALTI/, 'Pênalti'));
    u.voice = this.voice;
    u.lang = this.voice.lang;
    u.rate = p >= 8 ? 1.22 : 1.12;
    u.pitch = p >= 8 ? 1.2 : 1;
    u.volume = Math.min(1, this.opt.vol * 1.1);
    S.speak(u);
  }
  stop() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
  event(e, m) {
    const n = (p) => (p ? shirtName((p.rec || p).n) : '');
    const T = (i) => m.teams[i].club.name;
    const t = m.t;
    switch (e.type) {
      case 'shot':
        if (m.restart && m.restart.type === 'penalty' && t - m.kick.t < 1) return;
        this.line(e.head ? 'header' : Math.hypot(52.5 - Math.abs(e.p.x), e.p.z) > 24 ? 'shotFar' : 'shot', { p: n(e.p) }, t);
        break;
      case 'goal':
        this.line(e.own ? 'own' : 'goal', { p: n(e.p), t: T(e.team) }, t);
        if (e.assist) setTimeout(() => this.line('goalAs', { p: n(e.p), q: n(e.assist) }, t + 4), 4200);
        break;
      case 'save':
      case 'parry':
        this.line('save', { k: n(e.p), t: T(e.p.team) }, t);
        break;
      case 'post':
        if (e.v > 5) this.line('post', {}, t);
        break;
      case 'miss':
        this.line(e.xg > 0.07 ? 'miss' : 'missFar', { p: n(e.p) }, t);
        break;
      case 'out':
        if (e.kind === 'corner') this.line('corner', { t: T(e.team) }, t);
        break;
      case 'foul':
        if (!e.inBox) this.line('foul', { p: n(e.by), q: n(e.on) }, t);
        break;
      case 'penalty':
        this.line('pen', { t: T(e.team) }, t);
        break;
      case 'card':
        if (e.red || !e.second) this.line(e.red ? 'red' : 'yellow', { p: n(e.p) }, t);
        break;
      case 'offside':
        this.line('offside', { p: n(e.p) }, t);
        break;
      case 'injury':
        this.line('injury', { p: n(e.p) }, t);
        break;
      case 'sub':
        this.line('sub', { t: T(e.team), p: n(e.in), q: n(e.out) }, t);
        break;
      case 'skill':
        this.line('skill', { p: n(e.p) }, t);
        break;
      case 'tackle':
        if (Math.random() < 0.3) this.line('tackle', { p: n(e.p) }, t);
        break;
      case 'added':
        this.line('added', { n: e.n }, t);
        break;
      case 'break':
        if (e.half === 1) this.line('half', {}, t);
        break;
      case 'end':
        this.line('end', { h: T(0), a: T(1), x: m.score[0], y: m.score[1] }, t);
        break;
      case 'pen':
        this.line(e.ok ? 'penOk' : 'penNo', { p: n(e.p) }, t);
        break;
      default:
    }
  }
}
