// Partida: turnos, mira, tacada, animações e o desenho de cada quadro.
(function (g) {
  const CP = g.CP;
  const F = CP.fisica;
  const G = CP.regras;
  const M = CP.mesa;
  const B = CP.bolas;
  const { W, H, R, CACAPAS } = F;

  const J = {
    fase: 'menu', // menu | mirar | batendo | rolando | fim
    mundo: F.novoMundo([]),
    est: G.novoEstado(0),
    modo: 'ia', // ia | dois | treino
    sala: CP.SALAS[0],
    jogadores: [],
    naMao: false,
    ang: 0,
    forca: 0,
    efeito: { a: 0, b: 0 },
    tempo: 30,
    tempoMax: 30,
    pausado: false,
    aviso: null, // funções preenchidas pela interface
  };
  const ui = (J.ui = { placar() {}, faixa() {}, fala() {}, fim() {}, enigmas() {}, forca() {}, efeito() {}, tempo() {} });

  let cv, cx, w = 0, h = 0, dpr = 1;
  let fundo = null;
  let chaveFundo = '';
  let v = null;
  let sprites = {};
  let spTacos = {};
  let sombra = null;
  let quedas = [];
  let bate = 0;
  let some = 0;
  let forcaBatida = 0;
  let acc = 0;
  let ia = null;
  let brilho = 0;
  let arrasto = null;
  let avisouTempo = 0;
  let cabineMenu = [];
  const calmo = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- câmera ----------
  function camera(e, rot, px, py, sx, sy) {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ox = sx - e * (px * c - py * s);
    const oy = sy - e * (px * s + py * c);
    return {
      e, rot, c, s, ox, oy,
      tela: (x, y) => ({ x: ox + e * (x * c - y * s), y: oy + e * (x * s + y * c) }),
      mesa: (x, y) => {
        const a = (x - ox) / e;
        const b = (y - oy) / e;
        return { x: a * c + b * s, y: -a * s + b * c };
      },
    };
  }

  J.montar = function (canvas) {
    cv = canvas;
    cx = cv.getContext('2d');
    J.medir();
    requestAnimationFrame(quadro);
  };

  // area: retângulo livre para a mesa, em px de CSS
  J.medir = function (area) {
    dpr = Math.min(2.5, g.devicePixelRatio || 1);
    w = Math.round(cv.clientWidth * dpr);
    h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const lw = W + 2 * M.BORDA + 1;
    const lh = H + 2 * M.BORDA + 1;
    if (J.fase === 'menu') {
      sprites = {};
      // vista de perto do canto da mesa, atrás do letreiro
      const deitado = w > h * 1.05;
      const e = deitado ? Math.max(h / 74, w / 150) : Math.max(w / 72, h / 150);
      v = deitado ? camera(e, -0.2, W - 24, H - 26, w * 0.73, h * 0.55) : camera(e, -0.2, W - 26, H - 26, w * 0.52, h * 0.44);
      J.mundo = F.novoMundo(cabine(deitado));
    } else {
      const a = area || { l: 0, t: 0, r: w / dpr, b: h / dpr };
      const aw = (a.r - a.l) * dpr;
      const ah = (a.b - a.t) * dpr;
      const e1 = Math.min(aw / lw, ah / lh);
      const e2 = Math.min(aw / lh, ah / lw);
      const mx = ((a.l + a.r) / 2) * dpr;
      const my = ((a.t + a.b) / 2) * dpr;
      v = e1 >= e2 ? camera(e1, 0, W / 2, H / 2, mx, my) : camera(e2, Math.PI / 2, W / 2, H / 2, mx, my);
    }
    const ch = [w, h, v.e, v.rot, v.ox, v.oy, J.sala.id].join();
    if (ch !== chaveFundo) {
      chaveFundo = ch;
      fundo = M.salao(J.sala, v, w, h);
      sprites = {};
      spTacos = {};
      sombra = null;
    }
    J.sujo = true;
  };

  J.pontoTela = (x, y) => {
    const p = v.tela(x, y);
    return { x: p.x / dpr, y: p.y / dpr };
  };
  J.escala = () => v.e / dpr;

  function cabine(deitado) {
    if (cabineMenu.length && cabineMenu.deitado === deitado) return cabineMenu;
    let L = [[0, 157, 77], [8, 176, 62], [3, 187, 82], [12, 171, 88], [1, 160, 56], [10, 194, 60], [14, 150, 92], [6, 141, 70], [5, 178, 40], [11, 158, 34]];
    // em pé, o letreiro ocupa o alto da tela
    if (!deitado) L = L.filter(([, , y]) => y > 45);
    cabineMenu = L.map(([n, x, y]) => {
      const b = F.novaBola(n, x, y);
      b.m = girado(n > 8 || n === 8 ? B.INCLINADA : B.DE_FRENTE, n * 1.7);
      return b;
    });
    cabineMenu.deitado = deitado;
    return cabineMenu;
  }
  function girado(m, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r = m.slice();
    for (let j = 0; j < 3; j++) (r[j] = c * m[j] - s * m[3 + j]), (r[3 + j] = s * m[j] + c * m[3 + j]);
    return r;
  }

  // ---------- partida ----------
  J.irMenu = function () {
    J.fase = 'menu';
    J.sala = CP.SALAS[0];
    ia = null;
    quedas = [];
  };

  const eu = () => J.jogadores[J.est.vez];
  J.humano = () => J.fase === 'mirar' && !eu().ia && !J.pausado;
  J.precisaCantar = () => J.est.exigeCantar && G.naOito(J.est, J.mundo.bolas);

  J.nova = function ({ modo, sala, jogadores, comeca }) {
    J.modo = modo;
    J.sala = sala;
    J.jogadores = jogadores;
    J.mundo = F.novoMundo(F.arrumar());
    orientarTodas();
    J.est = G.novoEstado(comeca);
    J.est.exigeCantar = modo === 'ia' && sala.cantar;
    J.naMao = true;
    J.tacadas = 0;
    J.seguidas = 0;
    J.faltas = 0;
    quedas = [];
    iniciarTurno();
  };

  function orientarTodas() {
    for (const b of J.mundo.bolas) {
      b.m = B.orientar(false);
      b.sujo = true;
    }
  }

  J.serializar = function () {
    if (J.fase === 'menu' || J.fase === 'fim' || !J.retrato) return null;
    return J.retrato;
  };

  function guardar() {
    J.retrato = {
      modo: J.modo, sala: J.sala.id, jogadores: J.jogadores, est: J.est, naMao: J.naMao, tacadas: J.tacadas, seguidas: J.seguidas, faltas: J.faltas,
      bolas: J.mundo.bolas.map((b) => [b.n, +b.x.toFixed(3), +b.y.toFixed(3), b.on ? 1 : 0]),
    };
    J.retrato = JSON.parse(JSON.stringify(J.retrato));
    CP.cofre.partida(J.retrato);
  }

  J.retomar = function (s) {
    J.modo = s.modo;
    J.sala = CP.SALAS.find((q) => q.id === s.sala) || CP.SALA_LIVRE;
    J.jogadores = s.jogadores;
    J.est = s.est;
    J.naMao = s.naMao;
    J.tacadas = s.tacadas || 0;
    J.seguidas = s.seguidas || 0;
    J.faltas = s.faltas || 0;
    J.mundo = F.novoMundo(s.bolas.map(([n, x, y, on]) => Object.assign(F.novaBola(n, x, y), { on: !!on })));
    orientarTodas();
    quedas = [];
    iniciarTurno();
  };

  function iniciarTurno() {
    const b = J.mundo.bolas[0];
    if (J.naMao) {
      const p = F.acharLugar(J.mundo, b.on && !J.est.saida ? b.x : W / 4, b.on && !J.est.saida ? b.y : H / 2, J.est.saida);
      Object.assign(b, { on: true, x: p.x, y: p.y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
    }
    J.fase = 'mirar';
    J.forca = 0;
    J.efeito = { a: 0, b: 0 };
    J.est.cantada = null;
    const alvos = alvosAgora();
    J.antes = { oito: J.modo !== 'treino' && G.naOito(J.est, J.mundo.bolas), alvos: alvos.map((q) => q.n) };
    const perto = alvos.reduce((m, q) => (!m || Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(m.x - b.x, m.y - b.y) ? q : m), null);
    if (perto) J.ang = Math.atan2(perto.y - b.y, perto.x - b.x);
    J.tempoMax = 30 + CP.taco(eu().taco).t * 1.5;
    J.tempo = J.tempoMax;
    avisouTempo = 0;
    ia = null;
    if (eu().ia !== null && eu().ia !== undefined) ia = { gen: CP.ia.pensar(J.mundo, J.est, eu().ia, { naMao: J.naMao }), t: 0, etapa: 0, plano: null, minimo: 0.7 + Math.random() * 0.9 };
    guardar();
    ui.placar();
    ui.forca(0);
    ui.efeito();
    if (J.precisaCantar() && !ia) ui.faixa('Toque na caçapa que você vai usar para a 8', '', 3200);
  }

  function alvosAgora() {
    if (J.modo === 'treino') return J.mundo.bolas.filter((b) => b.on && b.n);
    return G.alvos(J.est, J.mundo.bolas);
  }

  J.bater = function (forca) {
    if (J.fase !== 'mirar') return false;
    if (J.precisaCantar() && J.est.cantada === null) {
      ui.faixa('Antes, toque na caçapa que você vai usar', 'erro', 2200);
      J.forca = 0;
      return false;
    }
    J.fase = 'batendo';
    bate = 0;
    forcaBatida = forca;
    J.tiro = {
      ang: J.ang, giro: J.efeito.b, tempo: J.tempo, saida: J.est.saida,
      antes: Object.fromEntries(J.mundo.bolas.filter((b) => b.on).map((b) => [b.n, [b.x, b.y]])),
    };
    J.forca = forca;
    return true;
  };

  function soltar() {
    const t = CP.taco(eu().taco);
    const max = F.V_MAX * (eu().ia === null || eu().ia === undefined ? 0.9 + t.f * 0.028 : 1);
    const ef = 0.55 + t.e * 0.045;
    const e = eu().ia === null || eu().ia === undefined ? { a: J.efeito.a * ef, b: J.efeito.b * ef } : J.efeito;
    F.tacada(J.mundo, J.ang, F.velocidade(forcaBatida, max), e);
    CP.som.taco(forcaBatida);
    J.naMao = false;
    J.fase = 'rolando';
    J.tacadas++;
    some = 1;
    acc = 0;
    if (forcaBatida > 0.8 && !eu().ia) g.navigator.vibrate && g.navigator.vibrate(18);
  }

  const TXT_FALTA = {
    branca: 'A branca caiu',
    nada: 'Não acertou nenhuma bola',
    errada: 'Bateu primeiro na bola errada',
    tabela: 'Nenhuma bola tocou a tabela',
    saida: 'Saída fraca: menos de 4 bolas na tabela',
    tempo: 'O tempo acabou',
  };

  function fimDaTacada(porTempo) {
    const reg = J.mundo.reg;
    if (J.modo === 'treino') {
      J.naMao = reg.branca;
      J.est.saida = false;
      if (!J.mundo.bolas.some((b) => b.on && b.n)) {
        ui.faixa(`Mesa limpa em ${J.tacadas} tacadas!`, 'bom', 2600);
        CP.som.vitoria();
        J.rearrumar();
        return;
      }
      return iniciarTurno();
    }
    const quem = J.est.vez;
    const a = porTempo
      ? { falta: 'tempo', continua: false, grupos: J.est.grupos, vencedor: null }
      : G.avaliar(J.est, J.antes, reg);
    if (a.falta && quem === 0) J.faltas++;
    const certa = a.continua || (a.vencedor === quem && a.motivo === 'oito');
    const seguidas = certa ? (J.seguidas || 0) + 1 : 0;
    if (a.vencedor !== null) J.fase = 'fim';
    if (J.modo === 'ia') conferirEnigmas(quem, a, reg, seguidas, porTempo);
    if (a.vencedor !== null) {
      J.retrato = null;
      CP.cofre.partida(null);
      ui.placar();
      ui.fim(a.vencedor, a.motivo);
      return;
    }
    if (a.voltaOito) {
      const o = J.mundo.bolas.find((b) => b.n === 8);
      const p = F.acharLugar(J.mundo, W * 0.72, H / 2);
      Object.assign(o, { on: true, x: p.x, y: p.y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, sujo: true });
      quedas = quedas.filter((q) => q.b !== o);
    }
    const nomeQuem = J.jogadores[quem].nome;
    const est = { ...J.est, grupos: a.grupos, vez: a.continua ? quem : 1 - quem, saida: J.est.saida && porTempo ? true : false, cantada: null };
    J.est = est;
    J.naMao = !!a.falta;
    J.seguidas = seguidas;
    const prox = J.jogadores[est.vez];
    const vezDe = prox.voce ? 'Sua vez' : `Vez de ${prox.nome}`;
    if (a.falta) {
      CP.som.falta();
      ui.faixa(TXT_FALTA[a.falta], 'erro', 2600, prox.voce ? 'Bola na mão: ponha a branca onde quiser' : `Bola na mão para ${prox.nome}`);
    } else if (a.voltaOito) ui.faixa('A 8 caiu na saída e voltou para a mesa', '', 2400, vezDe);
    else if (a.definiu) ui.faixa(`${J.jogadores[quem].voce ? 'Você fica' : nomeQuem + ' fica'} com as ${a.definiu}`, 'bom', 2200);
    else if (a.continua && J.seguidas > 2 && !J.jogadores[quem].ia) ui.faixa(`${J.seguidas} seguidas!`, 'bom', 1300);
    else if (!a.continua) {
      ui.faixa(vezDe, '', 1200);
      if (prox.voce) CP.som.vez();
    }
    // comentários de quem está do outro lado
    const rival = J.jogadores.findIndex((q) => q.ia !== null && q.ia !== undefined);
    if (rival >= 0 && Math.random() < 0.3) {
      const f = CP.pessoa(J.jogadores[rival].id).falas;
      if (quem === rival && !a.continua) ui.fala(rival, f[1]);
      else if (quem !== rival && a.continua && J.seguidas > 1) ui.fala(rival, f[2]);
    }
    iniciarTurno();
  }

  function conferirEnigmas(quem, a, reg, seguidas, porTempo) {
    const meu = a.grupos ? a.grupos[0] : J.est.grupos[0];
    const b = J.mundo.bolas[0];
    const boas = reg.encacapadas.filter((e) => (e.n === 8 ? a.motivo === 'oito' : G.grupoDe(e.n) === meu));
    const c = {
      ...(J.tiro || {}), minha: quem === 0 && !porTempo, falta: a.falta, boas: quem === 0 ? boas : [], vencedor: a.vencedor, motivo: a.motivo || null,
      seguidas, faltas: J.faltas, toques: reg.toques, contato: reg.contato, branca: [b.x, b.y],
    };
    ui.enigmas(CP.enigmas.conferir(c, CP.cofre.dados.enigmas));
  }

  J.rearrumar = function () {
    J.mundo = F.novoMundo(F.arrumar());
    orientarTodas();
    quedas = [];
    J.naMao = true;
    J.tacadas = 0;
    J.est = G.novoEstado(0);
    iniciarTurno();
  };

  // ---------- toque na mesa ----------
  const cacapaPerto = (p, d) => {
    let m = -1;
    CACAPAS.forEach((c, i) => {
      const k = Math.hypot(p.x - c.x, p.y - c.y);
      if (k < d) (d = k), (m = i);
    });
    return m;
  };
  J.aponta = function (tipo, px, py, tempo) {
    if (!J.humano()) return void (arrasto = null);
    const p = v.mesa(px * dpr, py * dpr);
    const b = J.mundo.bolas[0];
    if (tipo === 'desce') {
      const folga = Math.max(7, 24 / J.escala());
      const pega = J.naMao && Math.hypot(p.x - b.x, p.y - b.y) < folga;
      arrasto = { pega, dx: b.x - p.x, dy: b.y - p.y, p, px, py, x0: px, y0: py, t0: tempo, t: tempo, andou: false };
      return;
    }
    if (!arrasto) return;
    if (tipo === 'move') {
      if (!arrasto.andou && Math.hypot(px - arrasto.x0, py - arrasto.y0) < 5) return;
      if (arrasto.pega) {
        const q = F.acharLugar(J.mundo, p.x + arrasto.dx, p.y + arrasto.dy, J.est.saida);
        b.x = q.x;
        b.y = q.y;
      } else {
        const a0 = Math.atan2(arrasto.p.y - b.y, arrasto.p.x - b.x);
        const a1 = Math.atan2(p.y - b.y, p.x - b.x);
        let d = a1 - a0;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        // devagar = mira fina
        const vel = Math.hypot(px - arrasto.px, py - arrasto.py) / Math.max(1, tempo - arrasto.t);
        const ganho = Math.min(1, 0.35 + Math.max(0, vel - 0.08) * 1.6);
        const perto = Math.min(1, Math.hypot(p.x - b.x, p.y - b.y) / 14);
        J.ang += d * ganho * perto;
      }
      Object.assign(arrasto, { p, px, py, t: tempo, andou: true });
      return;
    }
    if (tipo === 'sobe' && !arrasto.andou && !(arrasto.pega && tempo - arrasto.t0 > 250)) {
      const c = J.precisaCantar() ? cacapaPerto(p, Math.max(12, 30 / J.escala())) : -1;
      if (c >= 0) {
        J.est.cantada = c;
        CP.som.toque();
      } else if (!arrasto.pega) {
        // toque simples: aponta para lá (e para o centro, se for uma bola)
        const alvo = J.mundo.bolas.find((q) => q.on && q.n && Math.hypot(q.x - p.x, q.y - p.y) < R * 1.5);
        J.ang = Math.atan2((alvo ? alvo.y : p.y) - b.y, (alvo ? alvo.x : p.x) - b.x);
      }
    }
    arrasto = null;
  };
  J.girarMira = (d) => J.humano() && (J.ang += d);
  J.sobre = function (px, py) {
    if (!J.humano()) return '';
    const p = v.mesa(px * dpr, py * dpr);
    const b = J.mundo.bolas[0];
    if (J.naMao && Math.hypot(p.x - b.x, p.y - b.y) < 7) return 'grab';
    return 'crosshair';
  };

  // ---------- adversário ----------
  const suave = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
  function tocarIA(dt) {
    ia.t += dt;
    const b = J.mundo.bolas[0];
    if (ia.etapa === 0) {
      const lim = performance.now() + 5;
      while (!ia.plano && performance.now() < lim) {
        const r = ia.gen.next();
        if (r.done) ia.plano = r.value;
      }
      if (ia.plano && ia.t > ia.minimo) {
        Object.assign(ia, { etapa: 1, t: 0, a0: J.ang, x0: b.x, y0: b.y });
        const d = ia.plano.ang - J.ang;
        ia.da = Math.atan2(Math.sin(d), Math.cos(d));
        ia.dur = 0.6 + Math.abs(ia.da) * 0.3;
      }
    } else if (ia.etapa === 1) {
      const k = suave(ia.t / ia.dur);
      if (J.naMao) {
        b.x = ia.x0 + (ia.plano.x - ia.x0) * k;
        b.y = ia.y0 + (ia.plano.y - ia.y0) * k;
      }
      J.ang = ia.a0 + ia.da * k + Math.sin(k * Math.PI) * 0.04;
      if (ia.t > ia.dur + 0.25) {
        J.est.cantada = ia.plano.c;
        J.efeito = ia.plano.efeito;
        J.ang = ia.plano.ang;
        Object.assign(ia, { etapa: 2, t: 0 });
      }
    } else if (ia.etapa === 2) {
      J.forca = ia.plano.forca * suave(ia.t / 0.55);
      if (ia.t > 0.75) J.bater(ia.plano.forca);
    }
  }

  // ---------- laço ----------
  let antes = 0;
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0);
    antes = agora;
    if (!v || !w) return;
    if (J.fase === 'menu') {
      if (J.sujo) desenhar(0);
      J.sujo = false;
      return;
    }
    if (!J.pausado) atualizar(dt);
    desenhar(dt);
  }

  function atualizar(dt) {
    brilho += dt;
    if (some > 0) some = Math.max(0, some - dt * 2.6);
    if (J.fase === 'mirar') {
      if (ia) tocarIA(dt);
      else if (J.modo !== 'treino') {
        J.tempo -= dt;
        const s = Math.ceil(J.tempo);
        if (s <= 5 && s > 0 && s !== avisouTempo) {
          avisouTempo = s;
          CP.som.relogio();
        }
        if (J.tempo <= 0) {
          J.tempo = 0;
          arrasto = null;
          J.mundo.reg = F.novoRegistro();
          fimDaTacada(true);
        }
      }
      ui.tempo(J.tempo / J.tempoMax);
    } else if (J.fase === 'batendo') {
      bate += dt / 0.085;
      J.forca = forcaBatida * (1 - Math.min(1, bate) ** 2);
      if (bate >= 1) {
        J.forca = 0;
        soltar();
        ui.forca(0);
      }
    } else if (J.fase === 'rolando') {
      acc += dt;
      let n = 0;
      while (n++ < 400) {
        const p = F.tamanhoPasso(J.mundo);
        if (acc < p) break;
        F.passo(J.mundo, p);
        acc -= p;
      }
      for (const s of J.mundo.sons) {
        if (s.tipo === 'bola') CP.som.bola(s.v, s.x);
        else if (s.tipo === 'tabela') CP.som.tabela(s.v, s.x);
        else {
          CP.som.cacapa(s.v, s.x);
          quedas.push({ b: s.bola, c: s.c, x: s.x, y: s.y, vx: s.bola.queda.vx, vy: s.bola.queda.vy, t: 0 });
          ui.placar();
        }
      }
      J.mundo.sons.length = 0;
      if (!F.emMovimento(J.mundo) && !quedas.length) fimDaTacada(false);
    }
    for (const q of quedas) {
      q.t += dt / 0.34;
      const c = CACAPAS[q.c];
      const k = Math.min(1, dt * 11);
      q.vx *= 1 - k;
      q.vy *= 1 - k;
      q.x += q.vx * dt + (c.x - q.x) * k;
      q.y += q.vy * dt + (c.y + 0.8 - q.y) * k;
    }
    quedas = quedas.filter((q) => q.t < 1);
  }

  // ---------- desenho ----------
  function sprite(b) {
    let s = sprites[b.n];
    if (!s) s = sprites[b.n] = { cv: document.createElement('canvas'), m: null };
    if (s.m !== b.m || b.sujo) {
      B.pintar(s.cv, b.n, R * v.e, b.m, v.c, v.s, B.hex(J.sala.pano[0]));
      s.m = b.m;
      b.sujo = false;
    }
    return s.cv;
  }
  function manchaSombra() {
    if (sombra) return sombra;
    const r = R * v.e;
    const T = Math.ceil(r * 3.4);
    sombra = M.tela(T, T);
    const x = sombra.getContext('2d');
    const gr = x.createRadialGradient(T / 2, T / 2, r * 0.55, T / 2, T / 2, r * 1.6);
    gr.addColorStop(0, 'rgba(0,0,0,.62)');
    gr.addColorStop(0.45, 'rgba(0,0,0,.32)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, T, T);
    return sombra;
  }
  function imgTaco(id) {
    return spTacos[id] || (spTacos[id] = M.taco(CP.taco(id), Math.max(2, v.e)));
  }
  const naMesa = () => cx.setTransform(v.e * v.c, v.e * v.s, -v.e * v.s, v.e * v.c, v.ox, v.oy);
  const naTela = () => cx.setTransform(1, 0, 0, 1, 0, 0);

  function traco(pts, larg, cor, tracejado) {
    cx.beginPath();
    pts.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    cx.setLineDash(tracejado || []);
    cx.lineWidth = larg + 0.42;
    cx.strokeStyle = 'rgba(25,12,8,.5)';
    cx.stroke();
    cx.lineWidth = larg;
    cx.strokeStyle = cor;
    cx.stroke();
    cx.setLineDash([]);
  }

  function linhaDeMira() {
    const b = J.mundo.bolas[0];
    const mundo = J.mundo;
    const r = F.raio(mundo, b.x, b.y, J.ang, 0);
    const dx = Math.cos(J.ang);
    const dy = Math.sin(J.ang);
    const L = 0.62;
    const giz = '#fff8e6';
    const alcance = J.modo === 'treino' ? 62 : 13 + CP.taco(eu().taco).m * 3.4;
    cx.lineCap = 'round';
    const ini = R + 0.6;
    if (r.t > ini + R) traco([[b.x + dx * ini, b.y + dy * ini], [r.x - dx * R, r.y - dy * R]], L, giz);
    const errada = r.tipo === 'bola' && !J.antes.alvos.includes(r.bola.n);
    cx.beginPath();
    cx.arc(r.x, r.y, R - 0.2, 0, 7);
    cx.fillStyle = errada ? 'rgba(200,30,20,.35)' : 'rgba(255,248,230,.16)';
    cx.fill();
    cx.lineWidth = L + 0.4;
    cx.strokeStyle = 'rgba(25,12,8,.5)';
    cx.stroke();
    cx.lineWidth = L;
    cx.strokeStyle = errada ? '#ff6a55' : giz;
    cx.stroke();
    if (errada) {
      const k = 1.25;
      traco([[r.x - k, r.y - k], [r.x + k, r.y + k]], L, '#ffd9d0');
      traco([[r.x + k, r.y - k], [r.x - k, r.y + k]], L, '#ffd9d0');
      return;
    }
    if (r.tipo === 'bola') {
      const nx = (r.bola.x - r.x) / (2 * R);
      const ny = (r.bola.y - r.y) / (2 * R);
      const cheio = Math.max(0, dx * nx + dy * ny);
      const la = Math.max(2, alcance * cheio);
      const lim = F.raio(mundo, r.bola.x, r.bola.y, Math.atan2(ny, nx), r.bola.n);
      const ate = Math.min(la, Math.max(1.5, lim.t));
      traco([[r.bola.x, r.bola.y], [r.bola.x + nx * (R + ate), r.bola.y + ny * (R + ate)]], L, giz);
      const tx = dx - nx * cheio;
      const ty = dy - ny * cheio;
      const lt = Math.hypot(tx, ty);
      if (lt > 0.06) {
        const q = R + alcance * 0.62 * lt;
        traco([[r.x + (tx / lt) * R, r.y + (ty / lt) * R], [r.x + (tx / lt) * q, r.y + (ty / lt) * q]], L * 0.85, '#ffd98a', [1.5, 1.1]);
      }
    } else if (r.tipo === 'tabela') {
      const vn = dx * r.nx + dy * r.ny;
      const q = alcance * 0.5;
      const ex = dx - 2 * vn * r.nx;
      const ey = dy - 2 * vn * r.ny;
      traco([[r.x + ex * R, r.y + ey * R], [r.x + ex * (R + q), r.y + ey * (R + q)]], L * 0.85, '#ffd98a', [1.5, 1.1]);
    }
  }

  function desenhar() {
    naTela();
    cx.drawImage(fundo, 0, 0);
    const tm = CP.temas[J.sala.tema];
    if (tm && tm.vivo && !calmo) tm.vivo(cx, v, brilho, CP.luz);
    const mirando = J.fase === 'mirar' || J.fase === 'batendo';
    const bolas = J.mundo.bolas;

    // bolas caindo ficam presas dentro da boca
    if (quedas.length) {
      cx.save();
      naMesa();
      cx.beginPath();
      cx.rect(0, 0, W, H);
      for (const c of CACAPAS) {
        cx.moveTo(c.x + c.r, c.y);
        cx.arc(c.x, c.y, c.r, 0, 7);
      }
      cx.clip();
      naTela();
      for (const q of quedas) {
        const p = v.tela(q.x, q.y);
        const s = sprite(q.b);
        const k = 1 - 0.32 * suave(q.t);
        const T = s.width * k;
        cx.globalAlpha = 1;
        cx.drawImage(s, p.x - T / 2, p.y - T / 2, T, T);
        cx.globalAlpha = 0.95 * suave(q.t * 1.15);
        cx.fillStyle = '#050202';
        cx.beginPath();
        cx.arc(p.x, p.y, T / 2, 0, 7);
        cx.fill();
      }
      cx.globalAlpha = 1;
      cx.restore();
    }

    if (mirando && J.fase === 'mirar') {
      naMesa();
      const humano = !ia;
      if (humano && J.modo !== 'treino' && !J.est.saida) {
        // anel que respira nas bolas que valem
        cx.lineWidth = 0.4;
        cx.strokeStyle = `rgba(255,246,220,${0.28 + 0.24 * Math.sin(brilho * 3.4)})`;
        for (const b of bolas)
          if (b.on && J.antes.alvos.includes(b.n)) {
            cx.beginPath();
            cx.arc(b.x, b.y, R + 0.75, 0, 7);
            cx.stroke();
          }
      }
      if (J.est.exigeCantar && J.antes.oito) {
        CACAPAS.forEach((c, i) => {
          const sim = J.est.cantada === i;
          if (!sim && (!humano || J.est.cantada !== null)) return;
          cx.beginPath();
          cx.arc(c.x, c.y, c.r - 0.7, 0, 7);
          cx.lineWidth = sim ? 1.2 : 0.7;
          cx.strokeStyle = sim ? '#ffc93c' : `rgba(255,236,180,${0.45 + 0.35 * Math.sin(brilho * 4)})`;
          cx.stroke();
          if (sim) {
            cx.fillStyle = '#ffc93c';
            cx.beginPath();
            cx.arc(c.x, c.y, 1.5, 0, 7);
            cx.fill();
          }
        });
      }
    }

    naTela();
    const so = manchaSombra();
    for (const b of bolas) {
      if (!b.on) continue;
      // a sombra foge da luminária central
      const ex = (b.x - W / 2) * 0.008;
      const ey = (b.y - H / 2) * 0.012 + 0.7;
      const p = v.tela(b.x + ex, b.y + (v.rot > 1 ? ey - 0.7 : ey));
      cx.drawImage(so, p.x - so.width / 2, p.y - so.height / 2 + (v.rot > 1 ? 0.6 * v.e : 0));
    }
    const ext = J.fase === 'rolando' ? acc : 0;
    for (const b of bolas) {
      if (!b.on) continue;
      const s = sprite(b);
      const p = v.tela(b.x + b.vx * ext, b.y + b.vy * ext);
      cx.drawImage(s, p.x - s.width / 2, p.y - s.height / 2);
    }

    if (J.fase === 'menu') return tacoDoMenu();

    const b = bolas[0];
    if (J.fase === 'mirar' && !(ia && ia.etapa === 0 && J.naMao)) {
      naMesa();
      if (!(arrasto && arrasto.pega && arrasto.andou)) linhaDeMira();
    }
    if (J.fase === 'mirar' && J.naMao) {
      naMesa();
      const k = R + 2 + Math.sin(brilho * 4) * 0.35;
      cx.lineWidth = 0.55;
      cx.strokeStyle = '#ffc93c';
      cx.fillStyle = '#ffc93c';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        cx.beginPath();
        cx.arc(b.x, b.y, k, a + 0.45, a + Math.PI / 2 - 0.45);
        cx.stroke();
        const x = b.x + Math.cos(a) * (k + 1.5);
        const y = b.y + Math.sin(a) * (k + 1.5);
        cx.beginPath();
        cx.moveTo(x, y);
        cx.lineTo(x - Math.cos(a - 0.7) * 1.7, y - Math.sin(a - 0.7) * 1.7);
        cx.lineTo(x - Math.cos(a + 0.7) * 1.7, y - Math.sin(a + 0.7) * 1.7);
        cx.fill();
      }
    }
    const carregando = arrasto && arrasto.pega && arrasto.andou;
    if ((mirando && !carregando) || (J.fase === 'rolando' && some > 0.01)) {
      if (mirando) J.pontoTaco = { x: b.x, y: b.y, a: J.ang };
      const p = J.pontoTaco;
      const rec = R + 1.1 + J.forca * 24 + (J.fase === 'rolando' ? (1 - some) * 5 - 1.1 : 0);
      desenharTaco(eu().taco, p.x, p.y, p.a, rec, J.fase === 'rolando' ? some : 1);
    }
  }

  function desenharTaco(id, x, y, a, rec, alfa) {
    const im = imgTaco(id);
    const arte = CP.tacosArte[CP.taco(id).arte];
    naMesa();
    cx.save();
    cx.globalAlpha = alfa;
    cx.translate(x, y);
    cx.rotate(a + Math.PI);
    cx.save();
    cx.globalAlpha = alfa * 0.3;
    cx.rotate(-a - Math.PI);
    cx.translate(0.8, v.rot > 1 ? -0.6 : 1.8);
    cx.rotate(a + Math.PI);
    cx.fillStyle = '#000';
    cx.beginPath();
    cx.moveTo(rec, -0.7);
    cx.lineTo(rec + M.TACO, -1.6);
    cx.lineTo(rec + M.TACO, 1.6);
    cx.lineTo(rec, 0.7);
    cx.fill();
    cx.restore();
    cx.drawImage(im, rec, -im.esp / 2, M.TACO, im.esp);
    if (arte && arte.vivo) {
      cx.translate(rec, 0);
      arte.vivo(cx, calmo ? 1 : brilho, alfa);
    }
    cx.restore();
  }

  function tacoDoMenu() {
    const b = J.mundo.bolas[0];
    desenharTaco(CP.cofre.dados.taco, b.x, b.y, Math.atan2(-15, 19), R + 2, 1);
  }

  CP.jogo = J;
})(window);
