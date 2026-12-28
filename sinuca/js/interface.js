// Telas, placar, controles de toque e de teclado, loja e fim de jogo.
{
  const CP = window.CP;
  const J = CP.jogo;
  const F = CP.fisica;
  const G = CP.regras;
  const D = CP.cofre.dados;
  const $ = (id) => document.getElementById(id);
  const todos = (s) => [...document.querySelectorAll(s)];
  const num = (n) => n.toLocaleString('pt-BR');
  const el = (tag, classe, texto) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  };
  const cara = (id) => {
    const s = el('span', 'cara');
    s.innerHTML = CP.retrato(id);
    return s;
  };
  const clique = (id, f) =>
    $(id).addEventListener('click', () => {
      CP.som.acordar();
      CP.som.toque();
      f();
    });

  // ---------- telas ----------
  const CENAS = ['menu', 'salas', 'loja', 'duelo', 'partida'];
  let cena = 'menu';
  function ir(c) {
    cena = c;
    for (const q of CENAS) $(q).hidden = q !== c;
    document.body.dataset.cena = c;
    saldo();
    if (c === 'menu') menu();
    if (c === 'salas') salas();
    if (c === 'loja') loja();
    medir();
  }
  function medir() {
    if (cena !== 'partida') return J.medir();
    const f = $('forca').getBoundingClientRect();
    const l = $('lado').getBoundingClientRect();
    const t = Math.max($('j0').getBoundingClientRect().bottom, $('j1').getBoundingClientRect().bottom);
    const p = $('valendo').getBoundingClientRect();
    const embaixo = p.top > innerHeight / 2 ? p.top : innerHeight;
    const area = { l: f.right + 5, r: l.left - 5, t: t + 7, b: embaixo - 7 };
    J.medir(area);
    document.body.style.setProperty('--meio', area.t + (area.b - area.t) * 0.24 + 'px');
    tacoDaForca();
  }
  new ResizeObserver(medir).observe($('tela'));
  const saldo = () => todos('.saldo').forEach((e) => (e.textContent = num(D.moedas)));

  function menu() {
    $('m-cara').innerHTML = CP.retrato(D.cara);
    $('m-nome').textContent = D.nome;
    $('m-nivel').textContent = 'Nível ' + CP.cofre.nivel();
    $('m-barra').style.width = CP.cofre.progresso() * 100 + '%';
    $('bt-continuar').hidden = !CP.cofre.aberta();
  }

  // ---------- salas ----------
  const minis = {};
  function mini(s) {
    if (minis[s.id]) return minis[s.id];
    const c = CP.mesa.tela(496, 320);
    const e = 2;
    const v = { e, rot: 0, ox: 248 - 100 * e, oy: 160 - 50 * e, tela: (x, y) => ({ x: 248 + (x - 100) * e, y: 160 + (y - 50) * e }) };
    c.getContext('2d').drawImage(CP.mesa.salao(s, v, 496, 320), 0, 0);
    return (minis[s.id] = c);
  }
  function salas() {
    const nv = CP.cofre.nivel();
    $('lista-salas').replaceChildren(
      ...CP.SALAS.map((s) => {
        const b = el('button', 'placa sala');
        const t = el('span', 'txt');
        t.append(el('b', '', s.nome), el('small', '', s.lugar));
        const vale = el('span', 'vale');
        vale.append(el('em', '', 'Entrada ' + num(s.entrada)), el('span', '', 'Prêmio ' + num(s.entrada * 2)));
        t.append(vale);
        const preso = nv < s.nivel;
        if (preso) t.append(el('span', 'tranca', `Abre no nível ${s.nivel}`));
        else if (D.moedas < s.entrada) t.append(el('span', 'tranca', 'Faltam moedas'));
        else if (s.cantar) t.append(el('small', '', 'Precisa cantar a caçapa da 8'));
        b.disabled = preso || D.moedas < s.entrada;
        b.append(mini(s), t);
        b.addEventListener('click', () => {
          CP.som.toque();
          valendo(s);
        });
        return b;
      })
    );
    $('guardada').hidden = CP.cofre.aberta()?.modo !== 'ia';
    $('fiado').hidden = D.moedas >= CP.SALAS[0].entrada;
  }
  clique('bt-fiado', () => {
    D.moedas += 300;
    CP.cofre.salvar();
    CP.som.moeda();
    saldo();
    salas();
  });

  // ---------- loja ----------
  function loja() {
    $('lista-tacos').replaceChildren(
      ...CP.TACOS.map((t) => {
        const c = el('div', 'placa taco');
        const dl = el('dl');
        for (const [n, k] of [['Força', 'f'], ['Mira', 'm'], ['Efeito', 'e'], ['Tempo', 't']]) {
          const d = el('div');
          const dd = el('dd');
          const i = el('i');
          i.style.width = t[k] * 10 + '%';
          dd.append(i);
          dd.setAttribute('aria-label', `${t[k]} de 10`);
          d.append(el('dt', '', n), dd);
          dl.append(d);
        }
        const im = CP.mesa.taco(t, 7);
        c.append(im, el('b', '', t.nome));
        const tem = D.tacos.includes(t.id);
        let acao;
        if (D.taco === t.id) acao = el('span', 'uso', 'Em uso');
        else {
          acao = el('button', tem ? 'bt claro' : 'bt');
          if (tem) acao.textContent = 'Usar';
          else acao.append(el('i', 'ficha'), ' ' + num(t.preco));
          acao.setAttribute('aria-label', tem ? `Usar ${t.nome}` : `Comprar ${t.nome} por ${num(t.preco)} moedas`);
          acao.disabled = !tem && D.moedas < t.preco;
          acao.addEventListener('click', () => {
            if (!tem) {
              D.moedas -= t.preco;
              D.tacos.push(t.id);
              CP.som.moeda();
            } else CP.som.toque();
            D.taco = t.id;
            CP.cofre.salvar();
            saldo();
            const y = $('loja').scrollTop;
            loja();
            $('loja').scrollTop = y;
          });
        }
        acao.style.gridRow = '2 / 4';
        acao.style.gridColumn = '2';
        c.append(dl, acao);
        return c;
      })
    );
  }

  // ---------- começar ----------
  const voce = () => ({ nome: D.nome, cara: D.cara, voce: true, ia: null, taco: D.taco });
  let ultimo = null;
  function valendo(sala, mesmo) {
    if (D.moedas < sala.entrada) return ir('salas');
    let id = mesmo;
    if (!id) {
      const op = sala.rivais.filter((r) => r !== D.cara && (!ultimo || r !== ultimo.id));
      id = op[Math.floor(Math.random() * op.length)];
    }
    const p = CP.pessoa(id);
    ultimo = { sala, id };
    D.moedas -= sala.entrada;
    D.partidas++;
    CP.cofre.salvar();
    const tacos = ['peroba', 'azulejo', 'cordel', 'jacaranda'];
    const rival = { nome: p.nome, cara: p.id, id: p.id, voce: false, ia: p.nivel, taco: tacos[p.nivel] };
    const comeca = Math.random() < 0.5 ? 0 : 1;
    const js = [voce(), rival];
    ir('duelo');
    $('d-sala').textContent = sala.nome;
    js.forEach((j, i) => {
      $('d-' + i).replaceChildren(cara(j.cara), el('figcaption', '', j.nome));
    });
    $('d-pote').replaceChildren(el('i', 'ficha'), ` Valendo ${num(sala.entrada * 2)}`);
    $('d-saida').textContent = comeca ? `Saída de ${p.nome}` : 'A saída é sua';
    CP.som.moeda();
    setTimeout(() => {
      if (cena !== 'duelo') return;
      comecar({ modo: 'ia', sala, jogadores: js, comeca });
      setTimeout(() => J.ui.fala(1, p.falas[0]), 700);
    }, 2100);
  }
  function comecar(op) {
    J.fase = 'mirar';
    J.sala = op.sala;
    preparar(op.modo);
    J.nova(op);
    ir('partida');
    if (!op.jogadores[op.comeca].ia) J.ui.faixa('Saída: arraste a branca atrás da linha', '', 2400, 'Depois mire e puxe a força');
  }
  function preparar(modo) {
    J.modo = modo;
    J.pausado = false;
    document.body.classList.toggle('treinando', modo === 'treino');
    $('j1').hidden = modo === 'treino';
    $('bt-frases').hidden = modo !== 'ia';
  }
  function retomar(s) {
    J.fase = 'mirar';
    preparar(s.modo);
    if (s.modo === 'ia') ultimo = { sala: CP.SALAS.find((q) => q.id === s.sala), id: s.jogadores[1].id };
    J.retomar(s);
    ir('partida');
  }
  const doisJogadores = () => {
    const outra = CP.GENTE.find((q) => q.id !== D.cara && q.id === 'lia') || CP.GENTE[0];
    comecar({
      modo: 'dois', sala: CP.SALA_LIVRE, comeca: Math.random() < 0.5 ? 0 : 1,
      jogadores: [
        { nome: D.nome === 'Você' ? 'Jogador 1' : D.nome, cara: D.cara, ia: null, taco: D.taco },
        { nome: 'Jogador 2', cara: outra.id, ia: null, taco: D.taco },
      ],
    });
  };
  const treinar = () => comecar({ modo: 'treino', sala: CP.SALA_LIVRE, comeca: 0, jogadores: [voce(), voce()] });

  clique('bt-jogar', () => ir('salas'));
  clique('bt-tacos', () => ir('loja'));
  clique('bt-dois', doisJogadores);
  clique('bt-treino', treinar);
  clique('bt-continuar', () => retomar(CP.cofre.aberta()));
  todos('.voltar').forEach((b) => b.addEventListener('click', () => (CP.som.toque(), ir('menu'))));

  // ---------- placar ----------
  const icones = {};
  const icone = (n) => (icones[n] || (icones[n] = CP.bolas.icone(n, 21).toDataURL()));
  function jogador(i) {
    const j = J.jogadores[i];
    const caixa = $('j' + i);
    const falando = caixa.querySelector('.balao');
    const rel = el('span', 'relogio');
    rel.append(cara(j.cara));
    const fio = el('span', 'fio');
    const gr = J.est.grupos[i];
    if (J.modo === 'treino') fio.append(el('span', '', `${J.tacadas} tacadas`));
    else if (!gr) fio.append(el('span', '', J.est.saida ? 'Saída' : 'Mesa aberta'));
    else {
      const na = G.naOito(J.est, J.mundo.bolas, i);
      const ns = na ? [8] : gr === 'lisas' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
      for (const n of ns) {
        const im = el('img', 'bolinha');
        im.src = icone(n);
        im.alt = '';
        if (!J.mundo.bolas.some((b) => b.n === n && b.on)) im.classList.add('foi');
        fio.append(im);
      }
      if (na) fio.append(el('span', '', 'Falta a 8'));
      else fio.setAttribute('aria-label', `${gr}, faltam ${G.restantes(J.mundo.bolas, gr)}`);
    }
    caixa.replaceChildren(rel, el('b', '', j.nome), fio);
    if (falando) caixa.append(falando);
    caixa.classList.toggle('vez', J.est.vez === i && J.fase !== 'fim');
  }
  J.ui.placar = () => {
    jogador(0);
    if (J.modo !== 'treino') jogador(1);
    const p = $('valendo');
    if (J.modo === 'ia') p.replaceChildren(el('small', '', 'Valendo'), num(J.sala.entrada * 2));
    else p.replaceChildren(el('small', '', J.modo === 'treino' ? 'Treino' : 'Mesa'), J.modo === 'treino' ? 'Livre' : 'Amistoso');
    document.body.classList.toggle('parado', J.jogadores[J.est.vez].ia !== null);
  };
  J.ui.tempo = (t) => {
    const r = $('j' + J.est.vez).querySelector('.relogio');
    if (!r) return;
    const liga = J.modo !== 'treino' && J.humano();
    r.style.setProperty('--t', liga ? t.toFixed(3) : 1);
    r.style.setProperty('--c', !liga || t > 0.45 ? '#2f8a5b' : t > 0.2 ? '#e39c0c' : '#d8321f');
  };
  let tf = 0;
  J.ui.faixa = (txt, tipo, ms, sub) => {
    const f = $('faixa');
    f.className = 've ' + (tipo || '');
    f.replaceChildren(txt);
    if (sub) f.append(el('small', '', sub));
    clearTimeout(tf);
    tf = setTimeout(() => f.classList.remove('ve'), ms || 1500);
  };
  J.ui.fala = (i, txt) => {
    if (cena !== 'partida') return;
    const c = $('j' + i);
    c.querySelector('.balao')?.remove();
    const b = el('span', 'balao', txt);
    c.append(b);
    setTimeout(() => b.remove(), 2800);
  };

  // ---------- controles ----------
  const tela = $('tela');
  tela.addEventListener('pointerdown', (e) => {
    CP.som.acordar();
    $('frases').hidden = true;
    if (e.button) return;
    try {
      tela.setPointerCapture(e.pointerId);
    } catch {
      /* ponteiro sintético */
    }
    J.aponta('desce', e.clientX, e.clientY, e.timeStamp);
  });
  tela.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'touch') J.aponta('move', e.clientX, e.clientY, e.timeStamp);
    else tela.style.cursor = J.sobre(e.clientX, e.clientY);
  });
  for (const t of ['pointerup', 'pointercancel']) tela.addEventListener(t, (e) => J.aponta('sobe', e.clientX, e.clientY, e.timeStamp));
  tela.addEventListener('wheel', (e) => (e.preventDefault(), J.girarMira(Math.sign(e.deltaY) * 0.0025)), { passive: false });

  const forca = $('forca');
  J.ui.forca = (f) => {
    forca.style.setProperty('--f', f);
    forca.setAttribute('aria-valuenow', Math.round(f * 100));
  };
  const porForca = (f) => {
    J.forca = Math.max(0, Math.min(1, f));
    J.ui.forca(J.forca);
  };
  function tacoDaForca() {
    const c = $('f-taco');
    const h = c.clientHeight;
    if (!h) return;
    const d = Math.min(3, devicePixelRatio || 1);
    const im = CP.mesa.taco(CP.taco(D.taco), 8);
    c.width = 22 * d;
    c.height = h * d;
    const x = c.getContext('2d');
    x.translate(c.width, 0);
    x.rotate(Math.PI / 2);
    x.drawImage(im, 0, 0, c.height * 1.5, c.width);
  }
  let puxa = null;
  forca.addEventListener('pointerdown', (e) => {
    CP.som.acordar();
    if (!J.humano()) return;
    forca.setPointerCapture(e.pointerId);
    puxa = e.clientY;
  });
  forca.addEventListener('pointermove', (e) => {
    if (puxa === null) return;
    if (!J.humano()) return void ((puxa = null), porForca(0));
    porForca((e.clientY - puxa) / (forca.clientHeight * 0.72));
  });
  const solta = (e) => {
    if (puxa === null) return;
    puxa = null;
    if (e.type === 'pointercancel' || J.forca < 0.03 || !J.humano() || !J.bater(J.forca)) porForca(0);
  };
  forca.addEventListener('pointerup', solta);
  forca.addEventListener('pointercancel', solta);

  const roda = $('roda');
  let gira = null;
  let giro = 0;
  roda.addEventListener('pointerdown', (e) => {
    roda.setPointerCapture(e.pointerId);
    gira = e.clientY;
  });
  roda.addEventListener('pointermove', (e) => {
    if (gira === null) return;
    const d = e.clientY - gira;
    gira = e.clientY;
    giro += d;
    roda.style.setProperty('--g', giro + 'px');
    J.girarMira(d * 0.0007);
  });
  for (const t of ['pointerup', 'pointercancel']) roda.addEventListener(t, () => (gira = null));

  addEventListener('keydown', (e) => {
    if (cena !== 'partida' || document.querySelector('dialog[open]')) return;
    const passo = e.shiftKey ? 0.0008 : 0.012;
    if (e.key === 'ArrowLeft') J.girarMira(-passo);
    else if (e.key === 'ArrowRight') J.girarMira(passo);
    else if (e.key === 'ArrowUp' && J.humano()) porForca(J.forca + 0.03);
    else if (e.key === 'ArrowDown' && J.humano()) porForca(J.forca - 0.03);
    else if (e.key === ' ' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      if (J.humano()) J.forca < 0.03 ? J.ui.faixa('Aumente a força com a seta para cima', '', 1500) : J.bater(J.forca);
    } else if (e.key === 'Escape') pausar();
    else return;
    e.preventDefault();
  });

  // ---------- efeito ----------
  const bola = $('bola-efeito');
  J.ui.efeito = () => {
    const { a, b } = J.efeito;
    for (const q of [$('bt-efeito'), bola]) {
      q.style.setProperty('--a', a);
      q.style.setProperty('--b', b);
    }
    const t = [];
    if (b > 0.15) t.push('A branca segue em frente');
    if (b < -0.15) t.push('A branca volta');
    if (a > 0.15) t.push(t.length ? 'com giro à direita' : 'Giro à direita');
    if (a < -0.15) t.push(t.length ? 'com giro à esquerda' : 'Giro à esquerda');
    $('e-texto').textContent = t.length ? t.join(', ') : 'Batida no centro, sem efeito';
  };
  const poeEfeito = (e) => {
    const r = bola.getBoundingClientRect();
    let a = (e.clientX - r.left - r.width / 2) / (r.width * 0.33);
    let b = -(e.clientY - r.top - r.height / 2) / (r.height * 0.33);
    const m = Math.hypot(a, b);
    if (m > 1) (a /= m), (b /= m);
    J.efeito = { a, b };
    J.ui.efeito();
  };
  bola.addEventListener('pointerdown', (e) => (bola.setPointerCapture(e.pointerId), poeEfeito(e)));
  bola.addEventListener('pointermove', (e) => e.buttons && poeEfeito(e));
  clique('bt-efeito', () => J.humano() && $('dl-efeito').showModal());
  clique('e-centro', () => ((J.efeito = { a: 0, b: 0 }), J.ui.efeito()));

  // ---------- frases ----------
  $('frases').append(
    ...CP.FRASES.map((f) => {
      const b = el('button', '', f);
      b.addEventListener('click', () => {
        $('frases').hidden = true;
        CP.som.toque();
        J.ui.fala(0, f);
        const r = CP.pessoa(J.jogadores[1].id).falas;
        if (Math.random() < 0.6) setTimeout(() => J.ui.fala(1, r[Math.floor(Math.random() * 3)]), 1300);
      });
      return b;
    })
  );
  clique('bt-frases', () => ($('frases').hidden = !$('frases').hidden));

  // ---------- janelas ----------
  todos('[data-fecha]').forEach((b) => b.addEventListener('click', () => (CP.som.toque(), b.closest('dialog').close())));
  todos('dialog').forEach((d) => {
    if (d.id !== 'dl-fim') d.addEventListener('click', (e) => e.target === d && d.close());
  });
  $('dl-fim').addEventListener('cancel', (e) => e.preventDefault());
  function pausar() {
    if (J.fase === 'fim' || J.fase === 'menu') return;
    J.pausado = true;
    $('p-arrumar').hidden = J.modo !== 'treino';
    $('p-desistir').hidden = J.modo !== 'ia';
    $('dl-pausa').showModal();
  }
  clique('bt-pausa', pausar);
  $('dl-pausa').addEventListener('close', () => (J.pausado = $('dl-ajuda').open));
  $('dl-ajuda').addEventListener('close', () => (J.pausado = false));
  clique('p-ajuda', () => ($('dl-ajuda').showModal(), $('dl-pausa').close()));
  clique('bt-ajuda', () => $('dl-ajuda').showModal());
  clique('p-arrumar', () => ($('dl-pausa').close(), J.rearrumar()));
  const sair = () => {
    J.irMenu();
    ir('menu');
  };
  clique('p-menu', () => ($('dl-pausa').close(), sair()));
  clique('p-desistir', () => {
    $('dl-pausa').close();
    J.fase = 'fim';
    CP.cofre.partida(null);
    J.ui.fim(1, 'desistiu');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && cena === 'partida' && J.humano() && !document.querySelector('dialog[open]')) pausar();
  });

  function som() {
    CP.som.ligado = D.som;
    todos('.bt-som').forEach((b) => {
      b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5H8L13 5V19L8 14.5H4Z"/>${D.som ? '<path d="M16.5 9Q18.5 12 16.5 15"/>' : '<path d="M17 9.5L21 14.5M21 9.5L17 14.5"/>'}</svg>`;
      b.setAttribute('aria-label', D.som ? 'Desligar som' : 'Ligar som');
    });
    todos('.bt-som-texto').forEach((b) => (b.textContent = D.som ? 'Desligar som' : 'Ligar som'));
  }
  todos('.bt-som,.bt-som-texto').forEach((b) =>
    b.addEventListener('click', () => {
      D.som = !D.som;
      CP.cofre.salvar();
      som();
      CP.som.acordar();
      CP.som.toque();
    })
  );

  // ---------- perfil ----------
  function perfil() {
    $('i-nome').value = D.nome;
    $('caras').replaceChildren(
      ...CP.GENTE.map((q) => {
        const b = el('button', 'cara');
        b.innerHTML = CP.retrato(q.id);
        b.setAttribute('aria-label', 'Retrato ' + q.nome);
        b.setAttribute('aria-pressed', D.cara === q.id);
        b.addEventListener('click', () => {
          D.cara = q.id;
          CP.cofre.salvar();
          CP.som.toque();
          [...$('caras').children].forEach((c) => c.setAttribute('aria-pressed', c === b));
        });
        return b;
      })
    );
    const pc = D.partidas ? Math.round((100 * D.vitorias) / D.partidas) : 0;
    $('pf-dados').textContent = D.partidas ? `${D.vitorias} vitórias em ${D.partidas} partidas (${pc}%). Sequência atual: ${D.seq}.` : 'Nenhuma partida valendo ainda.';
    $('dl-perfil').showModal();
  }
  clique('bt-perfil', perfil);
  $('i-nome').addEventListener('input', (e) => {
    D.nome = e.target.value.trim() || 'Você';
    CP.cofre.salvar();
  });
  $('dl-perfil').addEventListener('close', menu);

  // ---------- fim ----------
  const MOTIVO = {
    oito: (n) => `${n} limpou o grupo e matou a 8.`,
    cedo: (n, p) => `${p} derrubou a 8 antes da hora.`,
    faltaOito: (n, p) => `${p} matou a 8, mas cometeu falta.`,
    cacapaErrada: (n, p) => `${p} matou a 8 na caçapa errada.`,
    desistiu: () => 'Você saiu da partida.',
  };
  J.ui.fim = (v, motivo) => {
    const g = J.jogadores[v];
    const p = J.jogadores[1 - v];
    const ganhei = J.modo === 'ia' && v === 0;
    $('fim-caras').replaceChildren(cara(g.cara));
    $('fim-titulo').textContent = J.modo === 'ia' ? (ganhei ? 'Vitória!' : 'Não deu dessa vez') : `Vitória de ${g.nome}`;
    $('fim-motivo').textContent = MOTIVO[motivo](g.nome, p.nome);
    const premio = $('fim-premio');
    premio.replaceChildren();
    if (J.modo === 'ia') {
      const antes = CP.cofre.nivel();
      const xp = ganhei ? J.sala.xp : Math.round(J.sala.xp / 4);
      D.xp += xp;
      if (ganhei) {
        D.moedas += J.sala.entrada * 2;
        D.vitorias++;
        D.seq++;
        premio.append(el('i', 'ficha'), ` +${num(J.sala.entrada * 2)} moedas, +${xp} de experiência`);
      } else {
        D.seq = 0;
        premio.append(`+${xp} de experiência`);
      }
      const agora = CP.cofre.nivel();
      if (agora > antes) {
        const bonus = agora * 100;
        D.moedas += bonus;
        premio.append(el('br'), `Nível ${agora}! Bônus de ${num(bonus)} moedas`);
      }
      CP.cofre.salvar();
    }
    setTimeout(() => {
      if (J.modo === 'ia' && !ganhei) CP.som.derrota();
      else CP.som.vitoria(), chapinhas();
      $('fim-revanche').textContent = J.modo === 'ia' && D.moedas < J.sala.entrada ? 'Escolher sala' : 'Revanche';
      $('dl-fim').showModal();
    }, motivo === 'desistiu' ? 0 : 650);
  };
  clique('fim-menu', () => ($('dl-fim').close(), sair()));
  clique('fim-revanche', () => {
    $('dl-fim').close();
    if (J.modo === 'dois') return doisJogadores();
    const { sala, id } = ultimo;
    J.irMenu();
    valendo(sala, id);
  });
  // chuva de tampinhas de garrafa
  function chapinhas() {
    const cs = ['#bd2a1e', '#f6b820', '#1f6b45', '#16494c', '#fbf1d9'];
    $('chuva').replaceChildren(
      ...Array.from({ length: 34 }, (_, i) => {
        const e = el('i');
        e.style.cssText = `left:${Math.random() * 100}%;--k:${cs[i % 5]};--d:${1.7 + Math.random() * 1.6}s;--a:${Math.random() * 0.8}s;--x:${(Math.random() - 0.5) * 160}px;--r:${(Math.random() - 0.5) * 1400}deg`;
        return e;
      })
    );
    setTimeout(() => $('chuva').replaceChildren(), 4600);
  }

  // ---------- partida ----------
  som();
  J.montar(tela);
  const iniciar = (d) => {
    ir('menu');
    if (d && d.partida) retomar(d.partida);
  };
  // os números das bolas dependem da fonte
  const fontes = document.fonts ? Promise.all([document.fonts.load('700 50px "Barlow Condensed"', '0123456789'), document.fonts.load('400 50px Shrikhand')]).catch(() => {}) : Promise.resolve();
  Promise.race([fontes, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    CP.bolas.limpar();
    J.mundo.bolas.forEach((b) => (b.sujo = true));
    const h = window.claude?.hot;
    h?.snapshot?.(() => ({ partida: J.serializar() }));
    if (h?.ready) h.ready(iniciar);
    else iniciar(h?.data);
  });
}
