// SURVIVAL ANIMALS 1.1 — ponto de entrada: carga, laço principal e ligação entre os sistemas.
import * as THREE from 'three';
import { MODELOS, FERAS, TEXTURAS, QUALIDADES, VERSAO, SKINS, precoDe } from './config.js';
import { clamp, lerp, suave, pausa, anguloCurto } from './nucleo/util.js';
import { carregaTexturas } from './nucleo/carregador.js';
import { Qualidade, detecta } from './nucleo/qualidade.js';
import { Entrada } from './nucleo/entrada.js';
import { CameraJogo, MODOS } from './nucleo/camera.js';
import { U, instalaTom } from './graficos/atmosfera.js';
import { Ceu } from './mundo/ceu.js';
import { Tempo } from './mundo/tempo.js';
import { VisaoNoturna } from './graficos/visao_noturna.js';
import { Pos } from './graficos/pos.js';
import { Terreno, texturaAltura, texturaBiomas } from './mundo/terreno.js';
import { TERRA, VULCAO, geraRelevo, guardaRelevo, alturaEm, margemEm, praiaEm, mataEm, cerradoEm, mangueEm, amazoniaEm, caatingaEm, litoralEm, marEm, serraEm, vulcanicoEm, savanaEm, biomaEm } from './mundo/relevo.js';
import { Vegetacao } from './mundo/vegetacao.js';
import { Agua } from './mundo/agua.js';
import { MAR, ondaEm } from './mundo/ondas.js';
import { Particulas } from './mundo/particulas.js';
import { Clima, TEMPOS, semeiaClima, tempoDoDia, temErupcao, ERUPCOES, diaDoCiclo } from './mundo/clima.js';
import { Precipitacao } from './mundo/precipitacao.js';
import { Vulcao } from './mundo/vulcao.js';
import { Detalhes } from './mundo/detalhes.js';
import { Modelo } from './crocodilo/modelo.js';
import { criaAnimadorCroc } from './crocodilo/titan_anim.js';
import { Covil } from './mundo/covil.js';
import { Miudezas } from './mundo/miudezas.js';
import { TERRITORIOS } from './fauna/navegacao.js';
import { colide } from './mundo/colisao.js';
import { abalo } from './fauna/titan.js';
import { sementeDiferente } from './fauna/elenco.js';
import { ORIGEM, habitat, habitatDe, habitatsDe, centroDe, aguaDe } from './mundo/habitats.js';
import { Controlador } from './crocodilo/controlador.js';
import { Audio } from './audio/audio.js';
import { Interface } from './interface/interface.js';
import { Diagnostico } from './diagnostico/diagnostico.js';
import { Fauna } from './fauna/fauna.js';
import { Jogador } from './jogo/jogador.js';
import { Missoes, MISSOES } from './jogo/missoes.js';
import { FASES, FASES_ONCA, porteDe, porteOnca, pesoDe } from './jogo/crescimento.js';
import { Familia } from './jogo/familia.js';
import { engoleInteira } from './fauna/boca.js';
import { Mapa } from './interface/mapa.js';
import { VidaOnca } from './jogo/vida_onca.js';
import { Pressao } from './jogo/pressao.js';
import { Abismo } from './mundo/abismo.js';
import { VidaPeixe } from './jogo/vida_peixe.js';
import { Visualizador, Vitrine, classe, ficha, ptsCroc, ptsOnca, FASES_RP, TODOS } from './interface/visualizador.js';
import { Nascimento } from './jogo/nascimento.js';
import { Rede, RECADOS } from './rede/rede.js';
import { Sala } from './rede/tela.js';

const CHAVE = 'crocsim.alpha01', /* nome antigo de propósito: mantém o progresso de quem já jogava */ ui = new Interface(), audio = new Audio();
const est = { animal: 'sentinel', qualidade: null, auto: true, vol: 0.8, amb: 1, sens: 1, inv: false, fps: true };
try { Object.assign(est, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch {} if (!MODELOS[est.animal]) est.animal = 'sentinel'; if (!est.skins?.compradas) est.skins = { compradas: [], uso: {} }; est.vidas ??= {}; est.terr ??= []; est.modo ??= 'sobrevivencia'; est.mundos ??= {}; est.segredos ??= {}; if (est.terr.length) { const v = est.vidas[est.animal]; if (v) v.terr = [...new Set([...(v.terr ?? []), ...est.terr])]; est.terr = []; } /* territórios conquistados pertencem à vida que os conquistou */ est.hyper ??= []; /* Hypergigas desbloqueados com moedas */ if (!FERAS[est.sel]) est.sel = est.animal; est.rp ??= { animal: 'onca', fase: 4, skin: null, sexo: 'M' };
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch {} };

const jogo = (globalThis.__jogo = { estado: 'carregando', manual: false, THREE, U, est, ui, audio, erros: [] });
addEventListener('error', (e) => jogo.erros.push(String(e.message))); addEventListener('unhandledrejection', (e) => jogo.erros.push(String(e.reason?.message ?? e.reason)));
let renderer, cena, qual, ceu, tempo, visao, terreno, veg, agua, part, modelo, anim, ctl, cam, ent, diag, inicio, fauna, jog, mis, mapa, fam, clima, precip, vulcao, abismo, pressao, pos, onca, peixe, nasc, vis, vit, detalhes, covil, miud, rede, sala;
/** quem o jogador controla quando não é um crocodilo: a onça ou um dos peixes gigantes */
const av = () => (onca?.ativo ? onca : peixe?.ativo ? peixe : null), eu = (jogo.eu = () => av()?.o ?? jog);
/** moedas só se ganham na Sobrevivência */
const paga = (n) => { if (jogo.rp || !n) return 0; est.moedas += n; ui.moedas(est.moedas, true); return n; };

async function inicia() {
  const tela = document.querySelector('#tela'); ui.progresso(0.01, 'Iniciando gráficos…'); instalaTom();
  const teste = document.createElement('canvas').getContext('webgl2'); if (!teste) throw new Error('Este navegador não oferece WebGL 2. Atualize o Chrome ou ative a aceleração de hardware.');
  const det = detecta(teste); teste.getExtension('WEBGL_lose_context')?.loseContext(); const forcada = new URLSearchParams(location.search).get('q'); if (QUALIDADES[forcada]) est.qualidade = forcada; if (!QUALIDADES[est.qualidade]) est.qualidade = det.q; jogo.det = det;
  renderer = jogo.renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: est.qualidade === 'media', powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setClearColor(0x0d110c, 1); renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = !!new URLSearchParams(location.search).get('depura');
  renderer.debug.onShaderError = (gl, p, v, f) => { const m = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(p); jogo.erros.push('shader: ' + m); console.error('shader', m); };
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); jogo.estado = 'perdido'; ui.erro('O navegador liberou a memória de vídeo. Recarregue a página para continuar.'); });
  // sombras: a câmera do passe enxerga também a camada 1 (copas fora do quadro)
  const camS = new THREE.PerspectiveCamera(); camS.layers.enable(1); const orig = renderer.shadowMap.render; renderer.shadowMap.render = (l, s) => orig.call(renderer.shadowMap, l, s, camS);
  visao = jogo.visao = new VisaoNoturna(renderer); pos = jogo.pos = new Pos(renderer); qual = jogo.qual = new Qualidade(renderer); qual.id = est.qualidade; qual.auto = est.auto;

  // ---- arquivos (progresso real em bytes) ----
  const total = Object.values(TEXTURAS).reduce((a, b) => a + b, 0) + MODELOS[est.animal].bytes + Fauna.bytes(), rec = [0, 0, 0], soma = () => rec[0] + rec[1] + rec[2], prog = () => ui.progresso(0.02 + 0.60 * Math.min(1, soma() / total), `Baixando animais e texturas… ${(soma() / 1048576).toFixed(1).replace('.', ',')} de ${(total / 1048576).toFixed(1).replace('.', ',')} MB`);
  fauna = jogo.fauna = new Fauna(jogo); const [tex, mod] = await Promise.all([carregaTexturas((b) => { rec[0] = b; prog(); }), Modelo.carrega(est.animal, (b) => { rec[1] = b; prog(); }, QUALIDADES[est.qualidade].aniso), fauna.carrega((b) => { rec[2] = b; prog(); })]); jogo.tex = tex; modelo = mod;
  const etapa = async (f, t, fn) => { ui.progresso(f, t); await pausa(); return fn(); };
  U.uRuido.value = tex.ruido; for (const k of ['grama', 'folhas', 'areia', 'lama', 'pedra', 'grama_n', 'folhas_n', 'lama_n']) tex[k].anisotropy = QUALIDADES[est.qualidade].aniso;
  cena = jogo.cena = new THREE.Scene(); cena.matrixWorldAutoUpdate = true;
  await etapa(0.62, 'Esculpindo o relevo…', async () => { await geraRelevo((f) => { ui.progresso(0.62 + 0.08 * f); return pausa(); }); U.uAlturaTex.value = texturaAltura(); [U.uBio.value, U.uBio2.value] = texturaBiomas(); });
  await etapa(0.70, 'Preparando o amanhecer…', () => { ceu = jogo.ceu = new Ceu(renderer, tex.nuvens); tempo = jogo.tempo = new Tempo(ceu); tempo.define(16.4); cena.environment = ceu.assaAmbiente(); cena.environmentIntensity = 1.5; tempo.define(6); cena.add(ceu.malha, ceu.luz, ceu.alvo); ceu.luz.layers.enableAll(); });
  await etapa(0.74, 'Abrindo o rio e as lagoas…', () => { terreno = jogo.terreno = new Terreno(tex, qual.q); cena.add(terreno.grupo); for (const b of [...terreno.blocos, ...terreno.grandes]) b.layers.enable(2); terreno.anel.layers.enable(2); });
  inicio = PRAIA = escolheInicio(); veg = jogo.veg = new Vegetacao(renderer, tex, qual.q); veg.controle = terreno.controle;
  await etapa(0.78, 'Plantando a mata…', () => veg.planta(inicio)); await etapa(0.83, 'Crescendo árvores…', () => veg.constroi()); await etapa(0.87, 'Preparando o horizonte…', () => veg.assa()); await etapa(0.90, 'Projetando sombras…', () => { veg.sombraPrepara({ alta: 2048, media: 1536 }[qual.id] ?? 1024); veg.sombraBase(U.uSol.value); });
  await etapa(0.92, 'Enchendo o pantanal…', () => { cena.add(veg.grupo); agua = jogo.agua = new Agua(renderer, tex); agua.pos = pos; cena.add(agua.malha); part = jogo.part = new Particulas(qual.q); cena.add(part.grupo); precip = jogo.precip = new Precipitacao(qual.q); cena.add(precip.grupo); clima = jogo.clima = new Clima(jogo); clima.aoNivel = (dy) => { veg.nivel(dy); if (fauna.nav?.nivel()) jogo.sombraForcada = true; }; vulcao = jogo.vulcao = new Vulcao(jogo, qual.q); cena.add(vulcao.grupo); detalhes = jogo.detalhes = new Detalhes(jogo); cena.add(detalhes.grupo); covil = jogo.covil = new Covil(jogo); cena.add(covil.grupo); miud = jogo.miudezas = new Miudezas(jogo); cena.add(miud.grupo); abismo = jogo.abismo = new Abismo(qual.q); cena.add(abismo.grupo); });
  await etapa(0.94, 'Acordando o crocodilo…', () => { cena.add(modelo.raiz); anim = criaAnimadorCroc(modelo); ctl = new Controlador(modelo, anim, alturaEm); ctl.poe(inicio.x, inicio.z, inicio.rumo); cam = jogo.cam = new CameraJogo(innerWidth / innerHeight); cam.alinha(inicio.rumo + 2.45); jogo.ctl = ctl; jogo.anim = anim; jogo.modelo = modelo; modelo.pinta(corDe(modelo.id)); jog = jogo.jogador = new Jogador(jogo, est, salva); ctl.poe(inicio.x, inicio.z, inicio.rumo); mapa = jogo.mapa = new Mapa(est); mis = jogo.missoes = new Missoes(est, salva); pressao = jogo.pressao = new Pressao(jogo); ligaEventos(); });
  await etapa(0.946, 'Afinando as vozes…', () => audio.preparaVozes());
  await etapa(0.948, 'Povoando rio e lagoas…', () => { { const M = mundoDe(est.sel); fauna.prepara(jog, M.s, M.c); M.c = fauna.mundo.casa; habita(); ctl.poe(inicio.x, inicio.z, inicio.rumo); cam.alinha(inicio.rumo + 2.45); } cena.add(fauna.grupo); fam = jogo.familia = new Familia(jogo, est, salva); onca = jogo.onca = new VidaOnca(jogo, est, salva); peixe = jogo.peixe = new VidaPeixe(jogo); vis = jogo.vis = new Visualizador(jogo); vit = jogo.vit = new Vitrine(jogo); ligaAvatares(); nasc = jogo.nasc = new Nascimento(jogo); ligaNascimento(); rede = jogo.rede = new Rede(jogo); sala = jogo.sala = new Sala(rede, est, salva, { comeca: comecaSala, mudou: mudouSala, recados: abreRecados, modo: () => (jogo.rp ? 'roleplay' : jogandoAgora() ? 'sobrevivencia' : est.modo), jogando: () => jogandoAgora() }); ligaRede(); });
  qual.aoMudar = (W, H, w, h) => { cam.cam.aspect = W / H; cam.cam.updateProjectionMatrix(); agua.aplicaQualidade(qual.q, w, h); pos.aplicaQualidade(qual.q, w, h); };
  await etapa(0.955, 'Compilando materiais…', () => aplicaQualidade(est.qualidade)); await pausa();
  passo(1 / 60, true); try { await Promise.race([renderer.compileAsync(cena, cam.cam), new Promise((r) => setTimeout(r, 12000))]); } catch {} ui.progresso(0.985, 'Aquecendo o motor gráfico…'); await pausa();
  { const y = cam.pos.y; U.uSubmerso.value = 1; part.malha.visible = part.susp.visible = part.raios.visible = precip.chuva.visible = precip.flocos.visible = precip.batida.visible = abismo.grupo.visible = true; renderer.render(cena, cam.cam); visao.aplica(0, true); U.uSubmerso.value = 0; abismo.grupo.visible = false; cam.pos.y = y; } // pré-compila o que só aparece debaixo d'água
  ent = jogo.ent = new Entrada(tela, document.querySelector('#hud')); ent.sens = est.sens; ent.inverterY = est.inv; if (det.movel) { ent.toque = true; document.body.classList.add('toque'); }
  diag = jogo.diag = new Diagnostico(jogo, { sai: () => vaiMenu() }); ligaInterface(det); ui.progresso(1, 'Pronto'); await pausa(); vaiMenu(); ui.fimCarga(); audio.volume(est.vol); audio.volumeAmbiente(est.amb);
  let ant = performance.now(); const laco = (t) => { requestAnimationFrame(laco); if (jogo.manual || jogo.estado === 'perdido') { ant = t; return; } const dt = Math.min(0.25, Math.max(0.001, (t - ant) / 1000)); ant = t; if (document.hidden) return; quadro(dt); }; requestAnimationFrame(laco);
  addEventListener('resize', () => qual.dimensiona()); jogo.pronto = true; setTimeout(guardaRelevo, 2500);
}

/** praia de areia perto da curva do rio, de frente para a água */
let PRAIA = null;
function escolheInicio() { let m = null; for (let z = -80; z < 40; z += 2) for (let x = -40; x < 110; x += 2) { const h = alturaEm(x, z), mg = margemEm(x, z); if (h < 0.35 || h > 0.75 || mg < 3 || mg > 9 || praiaEm(x, z) < 0.6) continue; const gx = margemEm(x + 3, z) - margemEm(x - 3, z), gz = margemEm(x, z + 3) - margemEm(x, z - 3), r = Math.atan2(-gx, -gz), f = alturaEm(x + Math.sin(r) * 14, z + Math.cos(r) * 14), s = praiaEm(x, z) * 2 - Math.hypot(x - 30, z + 18) * 0.03 - Math.max(0, f + 2.5) - mataEm(x, z); if (!m || s > m.s) m = { x, z, rumo: r + 0.35, s }; } return m ?? { x: 0, z: 0, rumo: 0 }; }

// ------------------------------------------------------------------ um mundo para cada vida
/** semente e água de casa da vida atual do animal; quem já vivia antes da 1.4 continua no Poço da Ilha */
const vivida = (id) => { const v = est.vidas[id]; return !!v && (v.pts > 6 || v.dias > 0 || !!v.nasceu || !!v.toca); };
function mundoDe(id) { const velho = vivida(id) && !felino(id); return (est.mundos[id] ??= { s: sementeDiferente(fauna.mundo, velho ? 0 : null), c: velho ? 0 : undefined }); }
/** praia onde a vida começa, perto da água de casa sorteada: areia, sem árvore, com água funda à frente */
function partida(casa) {
  if (!casa) return PRAIA; const T = TERRITORIOS[casa], H = habitatDe(casa).id, raso = T.savana, alt = (x, z) => alturaEm(x, z) - TERRA.dy; let m = null; for (let a = 0; a < 72; a++) for (let d = 6; d < 74; d += 2) { const x = T.x + Math.cos(a / 72 * 6.2832) * d, z = T.z + Math.sin(a / 72 * 6.2832) * d, h = alt(x, z), mg = margemEm(x, z); if (h < 0.35 || h > 0.8 || mg < 2.6 || mg > 9) continue; const gx = margemEm(x + 3, z) - margemEm(x - 3, z), gz = margemEm(x, z + 3) - margemEm(x, z - 3), r = Math.atan2(-gx, -gz), f = alt(x + Math.sin(r) * 14, z + Math.cos(r) * 14); if (f > (raso ? -0.5 : -0.9) || colide(x, z, 4.2, h - 0.5, h + 2, _c0)) continue; const s = praiaEm(x, z) * 2 - d * 0.012 - Math.max(0, f + 2.5) - mataEm(x, z) * 1.2 + (biomaEm(x, z) === H ? 3 : 0); if (!m || s > m.s) m = { x, z, rumo: r + 0.35, s }; }
  return m && (raso || fauna.nav.agua(Math.random, { x: m.x, z: m.z, r: 30 })) ? m : PRAIA;
}
const _c0 = { x: 0, z: 0 };
/** deixa o resto do jogo de acordo com o mundo sorteado: praia, clima e caldeira habitada */
function habita() { const M = fauna.mundo; inicio = partida(M.casa); if (inicio === PRAIA) M.casa = 0; semeiaClima(M.semente); covil?.habita(M.titan.covil, M.titan.fase === 5 ? 1.25 : 1); fauna.base = { x: inicio.x, z: inicio.z }; }
/** troca o mundo se a vida que vai começar for de outra semente; no Roleplay o mundo é sempre inédito */
function entraMundo(id, rp = false) { if (rede.temMundo) return entraNaSala(id, rp); const M = rp ? { s: sementeDiferente(fauna.mundo, jogo.onde?.casa ?? null), c: jogo.onde?.casa } : mundoDe(id); if (!fauna.renova(M.s, M.c)) return false; M.c = fauna.mundo.casa; habita(); ctl.e.x = inicio.x; ctl.e.z = inicio.z; fauna.povoa(inicio); ctl.poe(inicio.x, inicio.z, inicio.rumo); jogo.sombraForcada = true; veg.ultima.x = 1e9; if (!rp) salva(); jogo.mundoNovo = true; return true; }
/** a troca de mundo leva um instante: mostra o aviso antes de começar */
function comMundo(id, rp, faz) { if (rede.temMundo) return faz(); const Q = mundoDe(id), muda = rp || Q.s !== fauna.mundo.semente || (Q.c !== undefined && Q.c !== fauna.mundo.casa); if (!muda) return faz(); if (jogo.criandoMundo) return; jogo.criandoMundo = true; ui.mundo(true); setTimeout(() => { try { entraMundo(id, rp); } finally { jogo.criandoMundo = false; } const q = faz(); Promise.resolve(q).finally(() => ui.mundo(false)); }, 90); }
/** habitat em que a vida salva deste animal está */
const habitatAtual = (id) => (!vivida(id) ? null : felino(id) ? est.mundos[id]?.h ?? ORIGEM[id] : habitatDe(est.mundos[id]?.c ?? 0).id);
/** aplica a escolha do habitat à vida salva: vida nova já nasce lá, em um mundo inédito; vida em andamento se muda */
function fixaHabitat(id, hid) {
  const k = classe(id), h = habitat(hid), M = est.mundos[id]; if (vivida(id)) { if (!h || hid === habitatAtual(id)) return; const Q = mundoDe(id); Q.h = hid; if (k === 'croc') Q.c = aguaDe(h, k, Q.c); else { Q.b = aguaDe(h, k, Q.b); const v = est.vidas[id]; if (v) v.toca = null; } return; }
  if (!h) { if (M?.h) delete est.mundos[id]; return; } if (M?.h === hid) return; const casa = aguaDe(h, k); est.mundos[id] = k === 'croc' ? { s: sementeDiferente(fauna.mundo, casa), c: casa, h: hid } : { s: sementeDiferente(fauna.mundo), h: hid, b: casa };
}
/** antes de toda partida, nos dois modos: o mapa com os habitats. `segue` começa o jogo */
function abreHabitat(id, rp, segue) {
  if (jogo.criandoMundo || trancado(id)) return; if (rede.convidado && !rede.temMundo) return ui.aviso('Espere o anfitrião entrar no mundo', 3); const k = classe(id), at = rp ? null : habitatAtual(id), c = TODOS[id], nome = c.curto ?? c.nome, L = habitatsDe(k).map((h) => ({ id: h.id, texto: h.id === 'Terras de Gargantula' && id !== 'orodormeu' ? h.perigo : h.texto, cor: h.cor, ...centroDe(h, k), pontos: (k === 'peixe' ? h.fundas : h.aguas).map((i) => TERRITORIOS[i]), selo: h.id === at ? 'Você está aqui' : h.id === ORIGEM[id] ? 'Origem da espécie' : '' }));
  const H = (jogo.hab = { sel: at ?? (rp && L.some((h) => h.id === est.rp.hab) ? est.rp.hab : ''), segue: () => { const s = jogo.hab.sel; fechaHabitat(); if (rp) { est.rp.hab = s; salva(); const h = habitat(s) ?? (k === 'croc' ? null : habitat(ORIGEM[id])), i = h ? aguaDe(h, k) : null; jogo.onde = { casa: k === 'croc' ? i : null, agua: i }; } else { fixaHabitat(id, s); salva(); jogo.onde = { agua: est.mundos[id]?.b ?? null }; } segue(); }, pinta: () => { const s = H.sel; ui.habitat({ lista: L, sel: s, surpresa: !at, sub: at ? `${nome}: vida em andamento` : `${nome}: ${rede.ativa ? 'você entra no mundo da sala' : rp ? 'escolha onde a partida começa' : 'uma vida nova, em um mundo novo'}`, nota: at && s !== at ? est.vidas[id]?.toca ? 'Mudar de habitat deixa a toca para trás. Tamanho, fase e moedas continuam.' : 'Você vai se mudar para outro habitat. Tamanho, fase e moedas continuam.' : s === 'Terras de Gargantula' && id !== 'orodormeu' ? 'Cuidado: lava, cinza e um gigante.' : s === 'Savana' && k === 'croc' ? 'Água rasa e muitos leões por perto.' : '', vai: at && s === at ? 'Continuar' : s ? `Começar ${habitat(s).em}` : 'Começar' }, (cv) => mapa.escolha(cv, L, s)); } }); jogo.tapado = true; H.pinta();
}
function fechaHabitat() { jogo.hab = null; jogo.tapado = false; ui.habitat(null); }

// ------------------------------------------------------------------ Hypergigas: a classe que se desbloqueia com moedas
/** quem encontrou o Orodormeu no vulcão continua podendo ser ele no Roleplay */
const trancado = (ui.trancado = (id) => !!MODELOS[id]?.preco && !est.hyper.includes(id) && !(est.modo === 'roleplay' && est.segredos[id]));
/** deixa o botão principal de acordo com o animal escolhido */
function tranca() { if (!rede) return; const espera = rede.convidado && !rede.temMundo; document.querySelector('#b-amigos').textContent = rede.ativa ? `Sala · ${rede.jogs.size} de 4` : 'Jogar com amigos'; const id = est.modo === 'roleplay' ? est.rp.animal : est.sel, m = MODELOS[id]; ui.tranca(trancado(id) ? { nome: m.curto ?? m.nome, preco: m.preco, falta: Math.max(0, m.preco - est.moedas) } : null, espera); ui.hypergigas('#m-animal', '#c-animal', '#cr-animal'); }
function desbloqueia(id) { const m = MODELOS[id]; if (!trancado(id) || est.moedas < m.preco) return false; est.moedas -= m.preco; est.hyper.push(id); salva(); ui.moedas(est.moedas); audio.inicia(); audio.missao(); setTimeout(() => audio.moeda(6), 300); vibra([30, 40, 30, 40, 200]); ui.premio('Hypergiga desbloqueado', `${m.nome} é seu na Sobrevivência e no Roleplay`, 0, 6); tranca(); return true; }
// ------------------------------------------------------------------ multiplayer local: o mundo é um só para a sala toda
/** o mundo já existe (é o da sala): só escolhe a praia onde este jogador nasce */
function entraNaSala(id, rp) { const k = classe(id), c = k === 'croc' ? (rp ? jogo.onde?.casa : est.mundos[id]?.c) : null, C = c ?? fauna.mundo.casa; inicio = partida(C); fauna.base = { x: inicio.x, z: inicio.z }; ctl.poe(inicio.x, inicio.z, inicio.rumo); jogo.sombraForcada = true; veg.ultima.x = 1e9; if (!rp) salva(); return true; }
/** o relógio da sala vale mais que o da vida de cada um */
function acertaRelogio(dia, h) { tempo.dia = dia; tempo.define(h); tempoDeNinho(); clima.define(tempoDoDia(dia), true); vulcao.novoDia(dia, h); jogo.sombraForcada = true; }
/** fim da entrada no mundo: o anfitrião abre as portas; os outros recebem este corpo */
function entrouNoMundo(o, id, antes) { if (!rede.ativa) return; if (rede.temMundo) acertaRelogio(antes.dia, antes.h); else if (rede.anfitriao) { semeiaClima(fauna.mundo.semente); rede.abreMundo(); } rede.corpo(o, TODOS[id].curto ?? TODOS[id].nome); }
const relogioDaSala = () => ({ dia: tempo.dia, h: tempo.h });
const jogandoAgora = () => ['jogando', 'pausado', 'derrota'].includes(jogo.estado);
/** criou ou entrou em uma sala; dá para abrir a sala no meio de uma partida: o mundo dela passa a ser o da sala */
function mudouSala() { if (rede.anfitriao && !rede.temMundo && jogandoAgora()) { rede.abreMundo(); const A = av(), id = A?.esp ?? jogo.rp?.animal ?? modelo.id; rede.corpo(eu(), TODOS[id].curto ?? TODOS[id].nome); } else if (rede.convidado && jogo.estado !== 'menu') { document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); if (jogo.estado === 'criar') fechaCriar(); else vaiMenu(); } tranca(); }
/** todos escolheram a sala: agora cada um escolhe o seu animal no menu */
function comecaSala() { if (jogandoAgora()) return retoma(); est.modo = rede.modo; ui.marcaModo?.(est.modo); salva(); tranca(); if (est.modo === 'roleplay' && (rede.anfitriao || rede.temMundo)) abreCriar(); else ui.aviso('Escolha o seu animal e toque em Começar', 4); }
function abreRecados() { if (jogo.estado !== 'jogando' || !rede.ativa) return; if (jogo.roda === 'recado') return fecharRoda(); jogo.roda = 'recado'; ui.roda(RECADOS.map((t, i) => [i, t]), null, (i) => { fecharRoda(); rede.fala(i); }); }
function ligaRede() {
  rede.eventos = {
    sala: () => { sala.pinta(); if (rede.convidado && est.modo !== rede.modo) { est.modo = rede.modo; ui.marcaModo?.(est.modo); } tranca(); }, chegou: (p) => { ui.aviso(`${p.nome} entrou na sala`, 3.4); audio.moeda?.(1); vibra(30); }, saiu: (p) => ui.aviso(`${p.nome} saiu da sala`, 3.4),
    mundo: () => { semeiaClima(fauna.mundo.semente); covil.habita(fauna.mundo.titan.covil, fauna.mundo.titan.fase === 5 ? 1.25 : 1); acertaRelogio(rede.relogio.dia, rede.relogio.h); inicio = partida(fauna.mundo.casa); fauna.base = { x: inicio.x, z: inicio.z }; if (jogo.estado === 'menu') { ctl.poe(inicio.x, inicio.z, inicio.rumo); enquadraMenu(); vitrineMenu(); } veg.ultima.x = 1e9; sala.pinta(); tranca(); ui.aviso('O mundo está aberto. Pode entrar!', 4); },
    relogio: acertaRelogio, mudo: (m) => (m ? ui.aviso('Esperando o anfitrião…', 40) : ui.aviso('O anfitrião voltou', 2)), fala: (p, t, eu_) => { if (!eu_) { ui.aviso(`${p.nome}: ${t}`, 4); audio.moeda?.(1); vibra([20, 30, 20]); } },
    ev: (n, c, x) => { if (!c) return; if (n === 'notado') { if (eu() === jog) jog.notado?.(c, x); } else if (n === 'ameacado') jog.ameacado(c); else fauna.eventos[n]?.(c, eu(), x); },
    fim: (motivo, tinha) => { sala.sv?.sai(); if (tinha) { if (jogo.estado === 'criar') fechaCriar(); fechaHabitat(); document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); if (jogo.estado !== 'menu') vaiMenu(); ui.mundo(true); setTimeout(() => { try { entraMundo(est.sel); vaiMenu(); } finally { ui.mundo(false); } if (motivo) ui.aviso(motivo, 6); }, 90); } else if (motivo) ui.aviso(motivo, 6); if (sala.aberta) sala.vai('inicio'); tranca(); },
  };
}
/** a sala continua viva enquanto o anfitrião está em outra tela (menu, criação, pausa) */
function mundoDaSala(dt, relogio = true) { if (!rede.temMundo) return; if (relogio) { tempo.atualiza(dt); clima.atualiza(dt); vulcao.atualiza(dt, true); } fauna.atualiza(dt, cam.cam, cam.submersa); rede.atualiza(dt); }
const terras = () => (jog.v.terr ??= []);

function aplicaQualidade(id) {
  const q = QUALIDADES[id]; est.qualidade = id; qual.id = id; renderer.shadowMap.type = id === 'alta' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; ceu.configuraSombra(q); terreno.aplicaQualidade(q); veg.aplicaQualidade(q); part.aplicaQualidade(q); precip.aplicaQualidade(q); vulcao.aplicaQualidade(q); detalhes.aplicaQualidade(q); miud.aplicaQualidade(q); abismo.aplicaQualidade(q); modelo.detalhe(q.jogador); fauna.aplicaQualidade(q); qual.define(id); agua.aplicaQualidade(q, qual.larg, qual.alt); veg.ultima.x = 1e9; jogo.sombraForcada = true;
}

/** cor comprada em uso para a espécie (ou natural) */
const corDe = (id) => { if (jogo.rp?.animal === id) return jogo.rp.skin ?? null; const s = est.skins.uso[id]; return s && est.skins.compradas.includes(`${id}:${s}`) ? s : null; };
async function trocaAnimal(id, previa = false) {
  if (modelo.id === id || jogo.trocando) return; jogo.trocando = true; ui.aviso(`Carregando ${MODELOS[id].nome}…`, 30);
  try { const n = await Modelo.carrega(id, undefined, qual.q.aniso); n.detalhe(qual.q.jogador); n.pinta(corDe(id)); if (!previa) { fam?.guarda(); fam?.desfaz(); } jog.salva(); modelo.raiz.removeFromParent(); const velho = modelo; modelo = jogo.modelo = n; cena.add(n.raiz); anim = jogo.anim = criaAnimadorCroc(n); ctl.troca(n, anim); jog.trocou(); ctl.poe(ctl.e.x, ctl.e.z, ctl.e.rumo); ligaAnim(); velho.descarta(); resumo(); ui.garras(!!n.cfg.garras); if (!previa) { est.animal = id; if (!jogo.rp) { est.sel = id; ui.marcaAnimal?.(id); resumo(); } salva(); if (jogo.estado === 'jogando' || jogo.estado === 'pausado') { if (!jogo.rp && fauna.mundo.semente !== mundoDe(id).s) { ui.aviso('Um mundo novo está nascendo…', 30); await pausa(); entraMundo(id); tempo.dia = jog.v.dias + 1; clima.define(tempoDoDia(tempo.dia), true); vulcao.novoDia(tempo.dia, tempo.h); } fam?.reune(); nasc.limpa(); jogo.nascer = jog.fase < 2; } } ui.aviso(MODELOS[id].nome); cam.pronta = false; diag?.trocouModelo(); } catch (e) { ui.aviso(e.message, 5); ui.marcaAnimal?.(modelo.id); } finally { jogo.trocando = false; }
}

// ------------------------------------------------------------------ eventos → som, partículas e ondas
function solo(x, z) { const h = alturaEm(x, z); if (h < 0.02) return 'agua'; if (h < 0.35) return praiaEm(x, z) > 0.5 ? 'areia' : 'lama'; return 'capim'; }
function ligaAnim() {
  anim.eventos.bufa = (p, k) => { if (ctl.meio !== 'mergulho' && jogo.estado !== 'menu') { part.bafo(p.x, p.y, p.z, Math.sin(ctl.e.rumo), Math.cos(ctl.e.rumo), k * jog.S); audio.bufo(0.4 * k); } };
  anim.eventos.pisar = (l, x, z, f) => { if (modelo.cfg.titan && ctl.e.submerso < 0.5) { const S = Math.min(1, jog.S), q = 0.42 * f * S * S; cam.treme(q * 1.6); audio.abalo(0.75 * S, f); if (!estudio()) { part.poeira(x, alturaEm(x, z) + 0.1, z, 2 + Math.round(6 * f * S), 0.6 * jog.S * f); if (l) detalhes.pegada(x, z, ctl.e.rumo, 0.62 * jog.S, 1, true); } if (alturaEm(x, z) > 0) return; } const s = diag?.ativo ? 'areia' : solo(x, z); if (ctl.e.submerso > 0.5) { part.lodo(x, alturaEm(x, z), z, 3); return; } if (!diag?.ativo) detalhes.pegada(x, z, ctl.e.rumo, 0.30 * jog.corpo, 1); const pq = Math.min(1, jog.S); audio.passo(s, f * pq); if (s === 'agua') { const p = -alturaEm(x, z); if (p < 0.6 * pq) { agua.ondas?.gota(x, z, 0.16, -0.05 - 0.05 * f, 0.10 * f); for (let i = 0; i < 3 + 8 * f; i++) part.borrifo(x, z, ctl.e.vx * 0.5, ctl.e.vz * 0.5, 0.5 + f * 0.5); } } if (f > 0.8 && s !== 'agua') cam.treme(0.35 * pq * pq); };
  anim.eventos.estalo = () => { const T = anim.tresPontos.focinho, ag = T.y < 0.12 && ctl.meio !== 'terra' && !estudio(); if (modelo.cfg.titan) audio.mordidaTitan(); else audio.mordida(ag && ctl.e.submerso < 0.5); cam.treme(modelo.cfg.titan ? 1.8 : 1); if (ag) { if (ctl.e.submerso > 0.5) part.bolhas(T.x, T.y, T.z, 26, 0.2); else { part.respingo(T.x, T.z, 0.35); agua.ondas?.gota(T.x, T.z, 0.3, 0.16, 0.5); } } if (!estudio() && jogo.estado === 'jogando') { const m = fauna.morde(jog); if (m) { cam.treme(1.3); vibra(25); } } };
  anim.eventos.garra = (l, tipo) => { cam.treme(0.8); if (diag?.ativo) return tipo ? audio.abalo(0.9, 1.4) : audio.garra(0.7); if (jogo.estado === 'jogando' && fauna.arranha(jog, l, tipo)) { cam.treme(1.3); vibra([18, 20, 18]); } };
  anim.eventos.rugido = () => { cam.treme(0.7 + 0.5 * Math.min(1, jog.S)); vibra([30, 20, 60, 20, 90]); if (diag?.ativo) audio.rugido(jog.comprimento, 0.8, 4); else fauna.rugido(jog); };
  anim.eventos.respirar = (f) => { if (ctl.meio !== 'mergulho' && jogo.estado !== 'menu') audio.respira(f); };
}
jogo.pisada = (x, z, f) => { const s = solo(x, z); audio.passo(s, f); if (s === 'agua') { agua.ondas?.gota(x, z, 0.14, -0.05 * f, 0.08); part.borrifo(x, z, 0, 0, 0.3); } };
const vibra = (n) => { if (ent?.toque) try { navigator.vibrate?.(n); } catch {} };
const felino = (id) => !!FERAS[id], comArtigo = (c) => c.pessoa ? c.pessoa.nome : c.tipo === 'onca' ? (c.sexo === 'F' && c.c.umaF) || c.c.um : c.tipo === 'gigante' ? `Um ${c.nome}` : `Um ${c.nome}${c.dominante ? ' dominante' : c.alfa ? ' alfa' : ''}`, metros = (v) => v.toFixed(1).replace('.', ',') + ' m', quilos = (k) => (k < 1000 ? `${Math.max(1, Math.round(k))} kg` : `${(k / 1000).toFixed(1).replace('.', ',')} t`);
/** linha do menu: fase, tamanho e dias vividos do animal escolhido */
function resumo() { if (felino(est.sel)) { const v = est.vidas[est.sel] ?? { pts: 0, dias: 0 }, p = porteOnca(v.pts), c = FERAS[est.sel], L = c.comprimento * c.escala * p.S; return ui.resumoVida(`Animal · ${FASES_ONCA[p.fase].nome}, ${metros(L)}, ${quilos(c.kg * (c.escala * p.S) ** 3)}, ${v.dias ? `${v.dias} ${v.dias > 1 ? 'dias vividos' : 'dia vivido'}` : 'primeiro dia'}`); } const v = est.vidas[est.animal] ?? { pts: 0, dias: 0 }, c = MODELOS[est.animal], p = porteDe(c, v.pts); ui.resumoVida(`Animal · ${FASES[p.fase].nome}, ${metros(c.comprimento * p.S)}, ${quilos(pesoDe(c, c.comprimento * p.S))}, ${v.dias ? `${v.dias} ${v.dias > 1 ? 'dias vividos' : 'dia vivido'}` : 'primeiro dia'}`); }
function ligaJogo() { // vida, missões e notícias da fauna
  jog.eventos = {
    ferido: (d, de) => { ui.dor(); audio.dor(); cam.treme(1.5); vibra([40, 30, 40]); },
    comeu: (p, h, pt) => { const g = `${h >= 1 ? ` · +${Math.round(h)} HP` : ''} · +${pt < 10 ? pt.toFixed(1).replace('.', ',') : Math.round(pt)} crescimento`; ui.aviso(engoleInteira(jog, p) ? `${p.nome} engolido${g}` : p.fora ? `Refeição completa${g}` : `Comendo ${p.tipo === 'croc' ? 'a carcaça' : `o ${p.nome}`}${g}`, 1.8); if (p.especie === 'mawsonia' && mis.prog('caca') >= 1) mis.soma('caca', 1); },
    capturou: (b, guarda) => { cam.treme(0.8); vibra(25); if (guarda) ui.aviso(`${b.nome} na boca: coma ou leve para o filhote`, 3); if (b.especie === 'mawsonia') mis.soma('caca', 1, true); },
    cresceu: (f) => { const F = FASES[f], m = 20 + 10 * f; audio.cresceu(); vibra([30, 40, 30, 40, 90]); ui.premio(`Nova fase: ${F.nome}`, F.dica, paga(m), 7); salva(); },
    derrota: (de) => { ctl.e.morto = 1; audio.derrota(); ent.solta(); visao.alterna(false); ui.visao(false); jogo.tDerrota = 3.6; jogo.algoz = de; fam.guarda(); if (jog.grupo) for (const c of [...jog.grupo.membros]) if (!c.def.familia) { c.grupo = null; jog.grupo.membros = jog.grupo.membros.filter((m) => m !== c); if (c.vivo) c.muda('patrulha'); } for (const c of fauna.npcs) if (c.alvo === jog && c.grupo !== jog.grupo) c.muda('vitoria'); },
  };
  jog.notado = (c, bote) => { if (bote) { ui.aviso(`${comArtigo(c)} deu o bote! Fuja, esconda-se ou vá para o raso`, 3.4); audio.preparaMordida(); vibra([60, 40, 60]); } else { ui.aviso('Algo se aproxima em silêncio…', 3.4); vibra(30); } };
  tempo.eventos = {
    amanhece: () => { const A = av(), t = jogo.rp || A ? 0 : terras().length, on = A?.tipo === 'onca'; { const d = (A ? A.amanhece() : ++jog.v.dias) + 1; if (!rede.temMundo) tempo.dia = d; } if (jogo.viuAnoitecer && eu().vivo) { mis.soma('noite', 1); if (on) mis.soma({ leao: 'dialeao', parda: 'diaparda', lobo: 'dialobo' }[onca.esp] ?? 'diaonca', 1); } jogo.viuAnoitecer = false; paga(10 * t); tempoDeNinho(); clima.novoDia(tempo.dia); vulcao.novoDia(tempo.dia, 6); if (fauna.epoca) audio.cresceu(); ui.premio(`Dia ${tempo.dia} · ${clima.nome}`, A ? 'O sol nasceu' : fauna.epoca ? (jog.fase >= 4 ? 'Ruja para chamar uma fêmea' : 'Os adultos rugem mais e fazem ninhos') : t ? `Seus territórios renderam ${10 * t} moedas` : 'O sol nasceu', t ? 10 * t : 0, 3.6); salva(); },
    anoitece: () => { jogo.viuAnoitecer = true; ui.premio('Anoiteceu', ent.toque ? 'A noite é muito escura. Toque em Noturna para enxergar.' : 'A noite é muito escura. Aperte N para enxergar.', 0, 5); },
  };
  fauna.eventos = {
    apaga: () => { jogo._tr = 0; },
    abalo: (x, z, f, at) => { const k = abalo(Math.hypot(x - cam.pos.x, z - cam.pos.z), f); if (k < 0.03) return; cam.treme(k * 2.1); audio.abalo(Math.min(1, k * 1.3), Math.min(1.5, 0.6 + f)); if (k > 0.35) vibra(Math.round(30 + 60 * k)); },
    acordou: (c, b) => { if (b === eu()) { ui.aviso('Ele acordou. Recue devagar ou corra', 4); vibra([80, 60, 160]); } },
    ordem: (g, o) => { if (g.lider === eu()) { const n = g.membros.filter((m) => m !== g.lider && m.vivo).length; ui.premio(`Ordem: ${{ seguir: 'seguir', cacar: 'caçar', patrulhar: 'patrulhar', proteger: 'proteger' }[o]}`, { seguir: `${n > 1 ? `${n} seguidores andam` : 'Seu seguidor anda'} junto com você`, cacar: 'O grupo procura comida e traz para você', patrulhar: 'O grupo ronda este lugar e afasta quem entrar', proteger: 'O grupo fecha um anel em volta de você' }[o], 0, 3.4); vibra([20, 30, 20]); } },
    ameaca: (c, a) => { if (a === eu()) ui.aviso(c.dono ? `${comArtigo(c)} avisa: esta água tem dono. Afaste-se devagar` : `${comArtigo(c)} quer espaço. Afaste-se`, 4); },
    abate: (p, at) => { if (at !== jog) return; ui.aviso(`${p.nome} abatido · chegue perto e use Comer`, 3.4); if (p.especie === 'mawsonia') mis.soma('caca', 1, true); },
    derrota: (c, de, morte) => { if (de === eu()) { ui.premio(morte ? `${c.nome} abatido` : `${c.nome} recuou`, morte ? 'O corpo serve de alimento: chegue perto e use Comer' : c.dominante ? 'O dominante perdeu o território' : 'Você venceu a disputa', 0, 3.4); if (c.dominante) mis.soma('duelo', 1); if (c.titan && morte) { const m = paga(2000); audio.missao(); setTimeout(() => audio.moeda(12), 500); vibra([80, 40, 80, 40, 80, 40, 400]); ui.premio('O gigante caiu', 'Você derrotou o Orodormeu Giganteus, o maior animal do jogo', m, 10); est.segredos.venceu = 1; salva(); } } else if (de?.tipo === 'onca') { if (jog_d(c) < 45) ui.aviso(morte ? `${comArtigo(de)} abateu ${comArtigo(c).replace(/^U/, 'u')}` : `${comArtigo(c)} fugiu de ${comArtigo(de).replace(/^U/, 'u')}`, 3); } else if (de && Math.min(jog_d(c), jog_d(de)) < 45) ui.aviso(`${de.nome}${de.dominante ? ' dominante' : ''} venceu a disputa por território`, 3); },
    entregou: (c, b, de) => {
      if (de === jog) { ui.premio('Filhote alimentado', `${b.nome} entregue ao filhote de ${c.nome}`, 0, 3); audio.moeda(2); mis.soma('alimentar', 1); }
      else if (c === jog) { ui.premio('Trouxeram comida', `Um ${de.nome} adulto largou ${b.nome} para você. Use Comer.`, 0, 4.5); vibra([20, 30, 20]); }
      else if (jog_d(c) < 30) ui.aviso(`Um ${de.nome} alimentou o filhote`, 2.6);
    },
    tubarao: (g, a) => { if (a !== jog || jogo._tb > fauna.t) return; jogo._tb = fauna.t + 60; ui.premio('Tubarão-amarelo', 'Ele sentiu você. Saia da água funda ou prepare-se para lutar', 0, 5); vibra([60, 40, 60, 40, 120]); audio.ronco(0.5); },
    gigante: (g, de) => {
      const meu = de === eu() || (de?.grupo && de.grupo === jog.grupo) || g.danoJog > 0.35 * g.hpMax; if (!meu) { if (jog_d(g) < 60) ui.aviso(`${de ? comArtigo(de) : 'Algo'} abateu um ${g.nome}`, 3.4); return; }
      if (g.especie === 'tubarao') { const m = paga(1000); audio.missao(); setTimeout(() => audio.moeda(12), 500); vibra([80, 40, 80, 40, 80, 40, 260]); ui.premio('Tubarão-amarelo derrotado!', 'Você venceu o senhor do mar', m, 9); mis.soma('tubarao', 1); salva(); }
      else { ui.premio('Dangion abatido', 'Carne para vários dias: chegue perto e use Comer', 0, 5); mis.soma('dangion', 1); } },
    oncaEspreita: (o, d) => { if (jogo._oe > fauna.t) return; jogo._oe = fauna.t + 45; ui.aviso(`Algo se move ${o.c.onde}… você está sendo observado`, 4); vibra(30); },
    casalOnca: (a) => { if (jog_d(a) < 60) ui.aviso(`Dois ${a.c.varios === 'leões' ? 'leões' : 'felinos'} formaram um casal`, 3.4); },
    tocaNova: (t) => { if (jog_d(t) < 80) ui.aviso(`Um casal de ${(t.pai ?? t.mae).c.varios} fez uma toca por perto`, 3.6); },
    nasceuOnca: (t, o) => { if (t.meu) return; if (jog_d(o) < 60) ui.premio(`Nasceu um ${o.c.filho}`, 'A mãe cuida dele e o pai sai para caçar', 0, 4.5); },
    oncaAtaca: (o) => { ui.aviso(`${o.c.nome}! Corra para a água funda`, 3.2); vibra([40, 30, 60]); audio.preparaMordida(); },
    oncaAbatida: (o, de) => { if (de === eu()) { ui.premio(`${o.c.nome} ${o.c.genero === 'f' ? 'abatida' : 'abatido'}`, 'O corpo serve de alimento: chegue perto e use Comer', 0, 5); mis.soma({ leao: 'leao', parda: 'parda', lobo: 'lobo' }[o.especie] ?? 'onca', 1); } else if (jog_d(o) < 45 && de) ui.aviso(`${comArtigo(de)} abateu ${comArtigo(o).replace(/^U/, 'u')}`, 3); },
    presaAbatida: (b, de) => { if (de === eu()) { ui.premio(`${b.nome} ${b.t.nome === 'Gazela' ? 'abatida' : 'abatido'}`, 'Chegue perto e use Comer', 0, 3.2); mis.soma('manada', 1); } else if (de?.tipo === 'onca' && jog_d(b) < 50) ui.aviso(`${comArtigo(de)} pegou ${b.tp === 'gazela' ? 'uma gazela' : 'um veado'}`, 3); },
    protegeu: (b, de, n) => { ui.premio(n > 1 ? `${n} ${b.nome}s vieram proteger você` : `${comArtigo(b)} veio proteger você`, `Eles avançam sobre ${comArtigo(de).replace(/^U/, 'u')}`, 0, 4); },
    adotou: (b) => { ui.premio('Você foi adotado', `Um ${b.nome} ${b.alfa ? 'alfa' : FASES[b.fase].nome.toLowerCase()} vai caçar e trazer comida para você`, 0, 5); audio.cresceu(); },
    alianca: (b, minha) => { if (!minha) { if (jog_d(b) < 60) ui.aviso(`O grupo do ${b.nome} fez uma aliança com outro grupo`, 3.4); return; } ui.premio('Aliança formada', `O grupo do ${b.nome} alfa agora ajuda o seu`, 0, 4.5); audio.cresceu(); },
    ninhoNpc: (n, L) => { if (jog_d(n) < 60) ui.aviso(`Um grupo de ${L.nome} está fazendo um ninho por perto`, 3.4); },
    ninhoComida: (n, b, v, de) => { if (de === jog || (n.meu && jog_d(n) < 60)) ui.aviso(`${b.nome} no ninho: +${Math.round(v * 100)}%${de === jog ? '' : ', trazido pelo seu par'}`, 3); if (de === jog) audio.moeda(2); },
    chocando: (n) => { if (n.meu) ui.premio('Os ovos estão abrindo', 'Fique por perto', 0, 4); else if (jog_d(n) < 40) ui.aviso('Os ovos de um ninho estão abrindo', 3); },
    nasceu: (n, c) => { if (n.meu) { const m = paga(40); ui.premio('Nasceu um filhote', `Seu grupo agora tem ${jog.grupo?.membros.length ?? 1} ${(jog.grupo?.membros.length ?? 1) > 1 ? 'membros' : 'membro'}. Cace e leve comida na boca para ele crescer.`, m, 6.5); audio.cresceu(); vibra([20, 30, 20, 30, 80]); mis.soma('ninhada', 100, true); fam.guarda(); salva(); } else if (jog_d(c) < 40) ui.aviso(`Nasceu um filhote de ${c.nome}`, 3); if (jog_d(c) < 40) setTimeout(() => audio.rugido(c.comprimento, 0.6, 3, 0, true), 700); },
    sumiu: (c) => { if (c.def.familia) { ui.aviso(c.def.parceiro ? 'Você perdeu o seu par' : 'Você perdeu um filhote', 4); setTimeout(() => { fam.guarda(); salva(); }, 0); } },
    rugiuJogador: () => fam.chama(),
    respondeu: (c, p, d) => { if (p === jog) ui.premio('Uma fêmea respondeu', `${c.nome} a ${Math.round(d)} m. Espere ou vá ao encontro dela.`, 0, 5); },
    femeaChegou: (c) => fam.comecaCorte(c),
    equipe: (c, b, n) => { if (b === jog) { ui.aviso(`${n} crocodilos se juntaram contra você`, 3.4); vibra([40, 30, 40]); } else if (c === jog || (c.grupo && c.grupo === jog.grupo)) ui.aviso(`Seu grupo avança sobre ${comArtigo(b).replace(/^U/, 'u')}`, 3); else if (jog_d(c) < 45) ui.aviso(`${n} crocodilos se juntaram para expulsar ${comArtigo(b).replace(/^U/, 'u')}`, 3.4); },
    espantado: (c, n, de) => { if (de === jog || (de.grupo && de.grupo === jog.grupo)) { ui.premio('Força em grupo', `${comArtigo(c)} fugiu do seu grupo`, 0, 3.4); audio.missao(); } else if (jog_d(c) < 50) ui.aviso(`${comArtigo(c)} foi espantado por ${n} crocodilos`, 3); },
    roubo: (n, l, resta) => { if (n.meu && l !== jog) { fam.alarme = fauna.t + 25; ui.premio('Ladrão no ninho', `${comArtigo(l)} pegou um ovo. ${resta === 1 ? 'Resta 1' : `Restam ${resta}`}. Corra para defender!`, 0, 5); audio.dor(); vibra([60, 40, 60, 40, 60]); } },
    ninhoPerdido: (n, l) => { if (n.meu) { ui.premio('Ninho destruído', 'Os ovos foram devorados. Você precisa fazer outro ninho.', 0, 6); audio.derrota(); setTimeout(() => { fam.guarda(); salva(); }, 0); } else if (l === jog) ui.aviso('Você levou todos os ovos deste ninho', 3); },
    novoAlfa: (c) => { if (jog_d(c) < 70) ui.aviso(`${c.nome}: o grupo tem um novo alfa`, 3); },
    cresceu: (c, f) => { if (jog_d(c) < 45) ui.aviso(`Um ${c.nome} chegou à fase ${FASES[f].nome.toLowerCase()}`, 3); },
    rugiu: (c, d) => { cam.treme(clamp(1.1 - d / 45, 0.2, 1)); if (c.titan && !fauna.mundo.achou) ui.aviso('Alguma coisa gigantesca urrou no vulcão', 4); else if (c.dominante || c.alfa) ui.aviso(`${comArtigo(c)} rugiu por perto`, 2.4); },
    intimidou: (c) => ui.aviso(`${c.nome} recuou com o seu rugido`, 2.2),
    queimou: () => { ui.aviso('Lava! Saia daí', 2); vibra([80, 30, 80]); audio.dor(); },
    seguidor: (c, n) => { ui.premio(n === 1 ? 'Você agora é um alfa' : `Grupo com ${n} seguidores`, `Um ${c.nome} passou a seguir você`, 0, 3.4); audio.cresceu(); },
    socorro: (n) => ui.aviso(n > 1 ? `${n} adultos da sua espécie vieram proteger você` : 'Um adulto da sua espécie veio proteger você', 3.2),
    conquista: (T) => { if (!jogo.rp && !av() && !rede.convidado && jog.fase >= 3 && !terras().includes(T.i)) { terras().push(T.i); salva(); setTimeout(() => ui.premio('Território conquistado', `${T.nome} agora é seu: 10 moedas por dia`, 0, 4.5), 3300); } },
    grupo: (c, g) => { if (jog_d(c) < 40) ui.aviso(`${c.nome} entrou em um grupo`, 2.6); },
    invasao: (a, b) => { if (Math.min(jog_d(a), jog_d(b)) < 70) ui.aviso(`Disputa de território: ${a.nome} avança sobre ${b.territorio?.nome ?? 'o vizinho'}`, 3.6); },
  };
  clima.eventos = {
    mudou: (t, d) => { if (jogo.estado === 'jogando') ui.tempo(clima); },
    raio: (x, z, d) => { if (jogo.estado !== 'jogando') return; audio.trovao(d); if (d < 170) { setTimeout(() => cam.treme(1.6 * (1 - d / 200)), d / 0.34); vibra([30, 40, 20]); } },
  };
  vulcao.eventos = {
    tremor: () => { ui.premio('O chão tremeu', `${VULCAO.nome} vai entrar em erupção hoje. Fique longe da ilha do vulcão.`, 0, 6.5); vibra([80, 60, 120, 60, 160]); },
    erupcao: (sim) => { if (sim) { ui.premio(`${VULCAO.nome} em erupção`, 'Lava até o mar e pedras em brasa caindo do céu', 0, 6.5); vibra([200, 80, 300]); } else ui.aviso(`${VULCAO.nome} se acalmou. A lava ainda está quente.`, 5); },
  };
  mis.eventos = {
    lugar: (T) => ui.premio(T.nome, 'Água reconhecida', 0, 2.6), bioma: (b, novo) => { if (novo) ui.premio(b, { 'Floresta Amazônica': 'Mata alta e água preta: território das onças', 'Caatinga': 'Chão seco, lajedos e açudes', 'Litoral': 'Dunas, coqueiros e mar aberto', 'Cerrado': 'Chapadas, veredas e terra vermelha: o campo das onças-pardas', 'Savana': 'Capim dourado, acácias e baobás: o reino dos leões', 'Manguezal': 'Canais de maré e raízes na lama', 'Pantanal': 'Rios, lagoas e campos alagados', 'Serra das Araucárias': 'Montanhas, pinhais, lagoas frias e geada', 'Terras de Gargantula': 'Cinza, rocha negra e a Lagoa Fervente' }[b], 0, 4); else ui.aviso(b, 2.6); }, mudou: () => ui.moedas(est.moedas),
    concluida: (m, todas) => { audio.missao(); vibra([20, 40, 20, 40, 60]); ui.premio(m.nome, todas ? 'Todas as missões iniciais concluídas' : 'Missão concluída', m.moedas, 5); ui.moedas(est.moedas, true); },
  }; ui.moedas(est.moedas);
  fam.eventos = {
    pegou: (b) => { audio.pega(1); vibra(25); const m = fam.rumo(); ui.aviso(m ? `${b.nome} na boca · ${m.nome} a ${Math.round(m.d)} m` : `${b.nome} na boca`, 2.6); }, largou: () => {},
    corte: (c) => { ui.premio('Corte', 'Fique perto dela e responda aos rugidos', 0, 4); },
    corteFim: (ok, c) => { if (!ok) return ui.aviso(`${c.nome} se afastou. Tente de novo com calma.`, 3.4); audio.cresceu(); vibra([30, 40, 30, 40, 90]); ui.premio('Vocês formaram um par', 'Saia da água, ache um lugar seco e plano e faça o ninho', 0, 6.5); },
    obra: (escava) => ui.aviso(escava ? 'Escavando a toca com as patas…' : 'Juntando folhas e lama para o ninho…', 4),
    foraDeEpoca: () => ui.aviso('As fêmeas só respondem em dia de acasalamento: amanhã', 3.6),
    chamou: (c, d) => { if (!c) ui.premio('Ninguém respondeu', 'Não há fêmea da sua espécie ao alcance. Procure em outra água e ruja de novo.', 0, 5); else ui.dica('Seu chamado ecoou pela água…', 4); },
    roubou: (n) => { ui.aviso(`Ovo na boca: coma antes que a família volte`, 3.4); vibra(25); mis.soma('ladrao', 1); }, ninho: () => { audio.missao(); { const s = fam.ninho?.sub; ui.premio(s ? 'Toca pronta' : 'Ninho pronto', s ? 'Escondida dos ladrões. Traga comida até 100% para nascer um filhote.' : 'Traga comida até 100% para nascer um filhote. Vigie: bichos menores roubam ovos.', 0, 7); } },
  };
}
/** dias pares são de acasalamento */
function tempoDeNinho() { fauna.epoca = tempo.dia % 2 === 0; }
const jog_d = (c) => Math.hypot(c.e.x - ctl.e.x, c.e.z - ctl.e.z); // quando o jogador é onça ou peixe, ctl.e acompanha o animal dele
function renasce() { ui.mostra('derrota', false); { const A = av(); if (A) { A.renasce(); cam.muda(0, A.o.e.rumo); cam.alinha(A.o.e.rumo); jogo.sombraForcada = true; jogo.estado = 'jogando'; ent.ativo = true; audio.pausa(false); return; } } jog.recomeca(); const P = nasc.pais, orfao = jog.fase < 2 && !(P?.pai.vivo && P?.mae.vivo); ctl.carrega = 1; ctl.poe(inicio.x, inicio.z, inicio.rumo); ctl.oxigenio = 1; ctl.exausto = false; jog.restaura(); anim.mo = 0; cam.muda(0, inicio.rumo); cam.alinha(inicio.rumo); jogo.tDerrota = 0; jog.submisso = 14; jogo.viuAnoitecer = false; resumo(); for (const c of fauna.npcs) if (c.alvo === jog) c.muda('patrulha'); jogo.estado = 'jogando'; ent.ativo = true; audio.pausa(false); if (orfao) nasc.reencontra(); }
// ---- loja de skins: o próprio animal, na praia inicial, serve de vitrine
const ADULTO = { S: 1, robusto: 0, infantil: 0 };
function abreLoja() {
  if (rede.temMundo) return ui.aviso('A loja não abre durante a partida com amigos', 3);
  if (av()) return ui.aviso('Abra a loja pelo menu principal', 3); if (nasc.ativo) nasc.pula(); fam.guarda(); fam.desfaz(); jog.boca.larga(); jog.boca.para(); const de = jogo.estado; if (de === 'jogando') pausaJogo(false); const e = ctl.e, L = (jogo.loja = { de: de === 'menu' ? 'menu' : 'pausado', animal: est.animal, onde: { x: e.x, z: e.z, rumo: e.rumo }, ox: ctl.oxigenio, hora: tempo.h, especie: felino(est.sel) ? est.sel : SKINS[modelo.id] ? modelo.id : 'asiatico', vendo: null, msg: '' });
  ui.mostra('pausa', false); ui.mostra('menu', false); ui.mostra('hud', false); ui.mostra('loja', true); jogo.estado = 'loja'; jog.imune = true; jog.mostra(ADULTO); tempo.define(9.4); visao.alterna(false); ui.visao(false); ctl.poe(inicio.x, inicio.z, inicio.rumo); cam.modo = 0; cam.lateral = innerWidth > innerHeight ? 1.7 : 0; cam.alinha(inicio.rumo + 2.2); cam.pitch = 0.16; cam.dist = 5; audio.pausa(false); especieLoja(L.especie);
}
async function especieLoja(id) { const L = jogo.loja; L.especie = id; L.vendo = corDe(id); L.msg = ''; if (felino(id)) { vit.mostra(id, inicio); modelo.raiz.visible = false; return pintaLoja(); } vit.esconde(); modelo.raiz.visible = true; pintaLoja(); if (modelo.id !== id) { while (jogo.trocando) await pausa(); await trocaAnimal(id, true); if (jogo.loja !== L) return; ctl.poe(inicio.x, inicio.z, inicio.rumo); if (L.especie !== id) return especieLoja(L.especie); } pintaLoja(); }
function pintaLoja() {
  const L = jogo.loja, on = felino(L.especie); cam.dist = on ? 5.4 * ({ leao: 1.2, parda: 0.9, lobo: 0.95 }[L.especie] ?? 1) : 3.4 + 0.42 * MODELOS[modelo.id].comprimento; const S = est.skins, nome = (s) => SKINS[L.especie].cores.find((c) => c.id === s)?.nome ?? 'Cor natural'; if (on) vit.b?.pinta(L.vendo); else if (modelo.id === L.especie) modelo.pinta(L.vendo);
  const usa = (s) => { if (s) S.uso[L.especie] = s; else delete S.uso[L.especie]; L.vendo = s; if (est.sel !== L.especie) { est.sel = L.especie; if (!on) est.animal = L.especie; ui.marcaAnimal?.(L.especie); } salva(); };
  ui.loja({ especie: L.especie, vendo: L.vendo, moedas: est.moedas, compradas: S.compradas, uso: S.uso, msg: L.msg }, {
    especie: (id) => { if (id !== L.especie) especieLoja(id); }, ve: (s) => { L.vendo = s; L.msg = ''; pintaLoja(); },
    usa: (s) => { usa(s); L.msg = `${nome(s)} em uso: ${TODOS[L.especie].nome}.`; pintaLoja(); },
    compra: (s) => { const k = `${L.especie}:${s}`, preco = precoDe(SKINS[L.especie].cores.find((c) => c.id === s)); if (est.moedas < preco || S.compradas.includes(k)) return; est.moedas -= preco; S.compradas.push(k); usa(s); ui.moedas(est.moedas); audio.inicia(); audio.moeda(4); vibra([15, 30, 15]); L.msg = `${nome(s)} desbloqueada e em uso.`; pintaLoja(); },
  });
}
async function fechaLoja() {
  const L = jogo.loja; if (!L) return; jogo.loja = null; vit.esconde(); modelo.raiz.visible = true; ui.mostra('loja', false); if (modelo.id !== est.animal) { while (jogo.trocando) await pausa(); await trocaAnimal(est.animal); } modelo.pinta(corDe(modelo.id)); jog.mostra(null); tempo.define(L.hora);
  if (L.de === 'menu') return vaiMenu(); cam.lateral = 0; ctl.poe(L.onde.x, L.onde.z, L.onde.rumo); ctl.oxigenio = L.ox; if (L.animal !== est.animal) { nasc.limpa(); jogo.nascer = jog.fase < 2; } cam.muda(0, L.onde.rumo); cam.alinha(L.onde.rumo); jogo.sombraForcada = true; fam.reune(); ui.mostra('hud', true); jogo.estado = 'jogando'; ent.ativo = true; jog.imune = false; jog.submisso = 5; pausaJogo();
}
function abreMapa() {
  const foi = jogo.estado === 'jogando'; if (foi) { jogo.soConfig = true; pausaJogo(false); } ui.abre('mapa'); const m = mis.atual, a = m && mis.rumo(jog, fauna), perto = (c) => c.vivo && jog_d(c) < 60;
  const A = av(), O = A?.tipo === 'onca' ? A : null; mapa.abre({ eu: ctl.e, toca: O ? O.lar : A ? A.lar : inicio, alvo: A ? null : a, aguas: fauna.donos().map((o) => ({ T: o.T, dono: o.dono?.nome, alfa: o.alfa?.nome, meu: !av() && terras().includes(o.i) && !o.dono })), erupcao: vulcao.ativo, ninhos: [...fauna.ninhos.L.filter((n) => n.meu || mapa.viu(n.e.x, n.e.z)).map((n) => ({ x: n.e.x, z: n.e.z, meu: n.meu, p: n.p })), ...(O?.o.toca?.meu ? [{ x: O.o.toca.x, z: O.o.toca.z, meu: true, p: O.o.toca.p }] : [])], amigos: rede.ativa ? rede.amigos.map((a) => ({ x: a.x, z: a.z, nome: a.nome, cor: a.cor })) : [], aliados: A ? [] : fauna.npcs.filter((c) => c.vivo && c.grupo !== jog.grupo && fauna.amigos(c, jog)).map((c) => c.e), grupo: (O ? [...O.bando, ...(O.o.par?.vivo ? [O.o.par] : [])] : jog.grupo?.membros ?? []).map((c) => c.e), perto: [...fauna.npcs.filter((c) => perto(c) && c.grupo !== (jog.grupo ?? 0)).map((c) => ({ x: c.e.x, z: c.e.z, cor: c.dominante ? '#f0a050' : c.alfa ? '#8fd6c2' : '#c9b98a' })), ...fauna.oncas.filter((o) => perto(o) && !o.humano && !fauna.irmas(o, O?.o)).map((o) => ({ x: o.e.x, z: o.e.z, cor: '#e08a3c' }))] });
  ui.previsao(Array.from({ length: 5 }, (_, i) => { const d = tempo.dia + i, t = i ? tempoDoDia(d) : clima.tipo; return { dia: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : `Dia ${d}`, tipo: t, nome: TEMPOS[t].nome, graus: TEMPOS[t].graus, erupcao: temErupcao(d) }; }), VULCAO.nome);
  document.querySelector('#mp-info').textContent = `${tempo.texto} · Dia ${tempo.dia} · ${A ? `${A.painel.faseNome}, ${metros(A.o.comprimento)}` : `${jog.faseNome}, ${metros(jog.comprimento)} e ${quilos(pesoDe(jog.m.cfg, jog.comprimento))}`} · ${Math.round(mapa.explorado * 100)}% explorado`;
}
function abreMissoes() { if (jogo.rp && jogo.estado === 'jogando') return abreRoda('gesto'); const foi = jogo.estado === 'jogando'; if (foi) { jogo.soConfig = true; pausaJogo(false); } const mostra = () => ui.listaMissoes(MISSOES, mis, (id) => { mis.segue(id); mostra(); }); mostra(); ui.abre('missoes'); }
function ligaEventos() {
  ligaAnim(); ctl.eventos = {
    aviso: (t) => ui.aviso(t), batida: (f) => { audio.batida(f); cam.treme(0.8); },
    respingo: (x, z, f) => { part.respingo(x, z, f); audio.respingo(f); agua.ondas?.gota(x, z, 0.55, -0.22 * f, 0.9); cam.treme(f * 0.7); },
    imersao: (d) => { const T = anim.tresPontos.cabeca; if (d) { part.bolhas(T.x, T.y, T.z, 40, 0.35); audio.bolhas(8); } else { audio.bufa(); part.respingo(T.x, T.z, 0.3); } },
    meio: (m) => { if (m === 'funda' && !jogo.dicaMergulho) { jogo.dicaMergulho = true; ui.dica(ent?.toque ? 'Mergulhar desce, Superfície sobe para respirar' : 'Ctrl ou Q para mergulhar, Espaço para subir'); } },
  }; part.aoCair = (x, z) => agua.ondas?.gota(x, z, 0.10, 0.02);
}

// ------------------------------------------------------------------ nascimento
function ligaNascimento() {
  nasc.eventos = { legenda: (t, s) => ui.cena(true, t, s), fim: (r) => { ui.cena(false); ui.mostra('hud', true); ent.ativo = true; jog.submisso = 26; jog.restaura(); cam.muda(0, r); cam.alinha(r); cam.pitch = 0.24; jogo.sombraForcada = true; salva(); ui.premio('Você nasceu', 'O pai caça e traz comida. A mãe protege. Fique por perto até crescer', 0, 7); setTimeout(() => { if (jogo.estado === 'jogando') ui.dica(FASES[jog.fase].dica, 7); }, 8000); } };
}
/** primeira vida de uma espécie: a cena do ninho; vida de filhote já começada: os pais esperam por perto */
function berco() { nasc.limpa(); if (nasc.devido && nasc.comeca(inicio)) { tempo.define(6.75); ui.mostra('hud', false); ui.cena(true, '', ''); ent.ativo = false; ent.solta(); return true; } nasc.reencontra(); return false; }

// ------------------------------------------------------------------ outros corpos: felinos (vida completa) e peixes gigantes (Roleplay)
function ligaAvatares() {
  const ferido = (d, de) => { ui.dor(); audio.dor(); cam.treme(1.4); vibra([40, 30, 40]); if (de && !(jogo._fo > fauna.t)) { jogo._fo = fauna.t + 9; ui.aviso(`${comArtigo(de)} acertou você`, 3); } }, morreu = (de) => { ent.solta(); audio.derrota(); visao.alterna(false); ui.visao(false); jogo.algoz = de; jogo.tDerrota = 3; };
  pressao.eventos = {
    zona: (z, m, a) => { audio.missao(); ui.premio(z.nome, `${Math.round(m)} m · ${Math.round(a)} atmosferas · ${z.texto}`, 0, 6); vibra([30, 60, 30]); },
    alta: (L) => { ui.aviso(`A pressão está alta. Seu corpo aguenta até ${Math.round(L)} m`, 3.6); vibra(40); }, demais: () => { ui.aviso('Pressão demais! Suba antes que ela esmague você', 3.6); vibra([60, 40, 60]); },
    esmaga: (a, d) => { ui.dor(); audio.dor?.(); cam.treme(1); vibra(50); jogo.algoz = null; a.fere(d, null, Math.random() < 0.5 ? 1 : -1); },
  };
  onca.eventos = {
    ferido, morreu, dica: (t) => ui.aviso(t, 3.4), apanhou: (b) => { ui.aviso(`${b.nome} na boca: ${onca.o.toca?.meu ? 'leve para a toca ou use Comer' : 'use Comer'}`, 3.2); vibra(25); }, garra: () => { cam.treme(0.9); vibra([18, 20, 18]); }, afiou: () => { ui.aviso('Garras afiadas: golpes 30% mais fortes por um tempo', 3.4); audio.moeda(1); },
    comeu: () => ui.aviso('Você comeu e recuperou as forças', 2), presente: (de) => { ui.premio('Trouxeram comida', 'Alguém do bando dividiu a caça com você', 0, 3.6); vibra([20, 30, 20]); }, entregou: () => { audio.moeda(2); ui.aviso(`Toca em ${Math.floor((onca.o.toca?.p ?? 0) * 100)}%`, 2.6); mis.soma('alimentar', 1); }, alimentou: () => { audio.moeda(2); ui.premio('Cria alimentada', 'Ela vai crescer mais rápido', 0, 3); mis.soma('alimentar', 1); },
    cresceu: (f) => { const F = FASES_ONCA[f]; audio.cresceu(); vibra([30, 40, 30, 40, 90]); ui.premio(`Nova fase: ${F.nome}`, F.dica, paga(20 + 10 * f), 7); mis.soma('crescer', Math.min(2, f), true); salva(); },
    respondeu: (p, d) => ui.premio(`${p.sexo === 'F' ? 'Uma fêmea' : 'Um macho'} respondeu`, `Está a ${Math.round(d)} m e vem ao seu encontro`, 0, 5), semResposta: () => ui.dica('Sua voz ecoou longe, mas ninguém respondeu', 4), vem: (n) => ui.premio(n > 1 ? `${n} ${onca.cfg.varios} ouviram você` : `${onca.cfg.uma} ouviu você`, 'Espere: vêm para o seu bando', 0, 4),
    par: () => { audio.cresceu(); vibra([30, 40, 30, 40, 90]); ui.premio('Vocês formaram um par', `Procure um ${onca.cfg.canto}, seco, e use Fazer toca`, 0, 6); mis.soma('chamado', 1, true); }, bando: (x, n) => { if (onca.cfg.canideo) { mis.soma('alcateia', n, true); mis.soma('bando', Math.min(2, n), true); if (n % 5 && n < onca.cfg.bando) return ui.aviso(`${x.sexo === 'F' ? 'Uma loba' : 'Um lobo'} entrou na alcateia: agora são ${n}`, 2.4); audio.cresceu(); return ui.premio(`Alcateia com ${n} lobos`, n >= 20 ? 'Uma alcateia enorme. Use Comandos para caçar juntos' : 'Uive de novo para chamar mais', 0, 5); } audio.cresceu(); ui.premio(`Bando com ${n} ${n > 1 ? onca.cfg.varios : onca.cfg.uma.replace(/^Uma? /, '')}`, 'Use Comandos para dar ordens', 0, 4.5); mis.soma('bando', Math.min(2, n), true); },
    obra: () => ui.aviso('Arrumando a toca…', 5), toca: () => { audio.missao(); ui.premio('Toca pronta', 'Leve comida até 100% para nascer um filhote', 0, 6); }, nasceu: () => { audio.missao(); vibra([20, 30, 20, 30, 80]); ui.premio('Nasceu o seu filhote', 'Ele segue você. Dê comida a ele com o botão Dar à cria', paga(100), 7); mis.soma('ninhada', 100, true); salva(); },
  };
  peixe.eventos = { ferido, morreu, dica: (t) => ui.aviso(t, 3), comeu: (p) => ui.aviso('Você comeu', 1.6) };
  fauna.maluquices.eventos = { comecou: (t, n) => { if (jog_d(n) < 60) ui.aviso(t, 3.6); }, dica: (t) => ui.aviso(t, 2.6), coro: () => ui.aviso('Você entrou no coral!', 2.6), presente: (n) => { const q = eu(); if (q === jog) { jog.v.fome = 1; jog.hp = jog.hpMax; } else { q.fome = 0; q.hp = q.hpMax; } audio.moeda(3); ui.premio('Presente recebido', n.tipo === 'onca' ? `${n.c.uma} dividiu o lanche com você` : `${n.m.cfg.curto ?? n.nome} trouxe um lanche para você`, 0, 4); } };
}
/** entra no mundo no corpo da onça ou de um peixe; `rp` são as escolhas do Roleplay */
function entraAvatar(A, op) {
  if (A.tipo === 'onca') A.esp = op.rp?.animal ?? op.especie ?? 'onca';
  audio.inicia(); telaCheia(); fam.guarda(); fam.desfaz(); nasc.limpa(); vit.esconde(); jog.boca.larga(); jog.boca.para(); const antes = relogioDaSala(); jog.imune = true; jog.fantasma = true; modelo.raiz.visible = false; const dias = op.rp ? 0 : onca.v.dias ?? 0; tempo.dia = dias + 1; tempo.define(6.3); tempoDeNinho(); clima.define(tempoDoDia(tempo.dia), true); vulcao.novoDia(tempo.dia, tempo.h); A.comeca(op); jogo.viuAnoitecer = false; jogo.tDerrota = 0;
  ui.mostra('menu', false); ui.mostra('hud', true); ui.corpoDe(A.tipo, op.rp, A.cfg); jogo.estado = 'jogando'; ent.ativo = true; cam.lateral = 0; const r = A.o.e.rumo; cam.muda(0, r); cam.alinha(r); cam.pitch = 0.2; jogo.sombraForcada = true; ui.orientacao(true); entrouNoMundo(A.o, op.rp?.animal ?? A.esp, antes);
}
function jogaOnca(id = felino(est.sel) ? est.sel : 'onca') {
  jogo.rp = null; entraMundo(id); ligaModo(); entraAvatar(onca, { especie: id, skin: corDe(id), onde: est.mundos[id]?.b ?? null }); const C = onca.cfg; const f = onca.o.fase, F = FASES_ONCA[f]; ui.premio(f || onca.v.dias ? `${F.nome} · ${C.berco}` : 'Você nasceu', f < 2 ? (C.social ? `Você nasceu em ${C.canideo ? 'uma alcateia' : 'um bando'}: a mãe cuida e o alfa protege` : 'Sua mãe cuida de você e seu pai traz comida para a toca') : F.dica, 0, 7); setTimeout(() => { if (onca.ativo && !jogo.rp) ui.dica(ent.toque ? `Agachar esconde você ${C.onde}, Pular alcança a presa e Garras acerta de perto` : 'Q agacha, Espaço pula, V usa as garras e o clique morde', 8); }, 7800);
}
/** volta para o corpo de crocodilo que serve de base ao jogo */
function saiAvatar() { pressao?.zera(); ui.pressao(null); const A = av(); if (A) { A.termina(); jog.fantasma = false; } modelo.raiz.visible = true; ui.corpoDe('croc', null); fecharRoda(); }
function passoAvatar(dt, E) {
  const A = av(), o = A.o, on = A.tipo === 'onca'; if (on) { if (E.mergulhar && !A._m) A.agachar(!o.agachaH); A._m = E.mergulhar; if (E.subir && !A._s) A.pular(); A._s = E.subir; } if (!o.vivo) { Object.assign(E, vazio, { dx: E.dx, dy: E.dy }); if (jogo.tDerrota > 0 && (jogo.tDerrota -= dt) <= 0) { fimAvatar(A); if (!rede.temMundo) return; } } A.comanda(dt, E, cam.yaw); tempo.atualiza(dt); clima.atualiza(dt); vulcao.atualiza(dt, true); cam.atualiza(dt, A.ctl, E, innerWidth < innerHeight ? 1.45 : 1); if (jogo.camFixa) fixa(); fauna.atualiza(dt, cam.cam, cam.submersa); if (!A.ativo) return; if (rede.ativa) { rede.atualiza(dt); if (!A.ativo) return; sala.hud(dt, o.e, cam.yawS); } A.depois(dt); mapa.anda(dt, o.e.x, o.e.z, 40); passoPressao(dt, o, on ? (o.e.nadar ? 0.5 : 0) : -o.e.y, o.c, on ? o.R : o.S, null); if (!jogo.rp) mis.lugares(dt, ctl);
  { const T = o.anim.tresPontos, P = on ? [['focinho', 0.2], ['cabeca', 0.3], ['peito', 0.42], ['meio', 0.42], ['quadril', 0.42], ['caudaMeio', 0.2], ['ponta', 0.15]] : [['focinho', 0.1], ['boca', 0.2], ['cabeca', 0.4], ['branquias', 0.4], ['meio', 0.4], ['caudaMeio', 0.2], ['ponta', 0.1]]; let i = 0; for (const [k, r] of P) U.uCroc.value[i++].set(T[k].x, T[k].y - (on ? 0.25 : 0), T[k].z, r); if (on && o.e.nadar && agua.ondas) agua.ondas.corpo('onca', T.peito.x, T.peito.z, 0.28, 0.10, 0.10 * suave(0.3, 1.4, o.e.vel)); }
  ambiente(dt, A.ctl.e, 0); renderiza(dt); ui.hud(dt, A.ctl, qual.fps, est.fps); ui.vida(o); ui.placas(fauna.placas); alerta(dt, o); if ((tH -= dt) > 0) return; tH = 0.12; ui.corpo(A.painel, tempo); ui.tempo(clima); ui.comandos(A.podeMandar); ui.acao(A.acao(), on ? !!o.carne_ || o.estado === 'come' || (o.vivo && onca.temCarcaca) : A.come);
  { const q = A.objetivo(), a = mapa.marca ? { ...mapa.marca, nome: 'Marcador', d: Math.hypot(mapa.marca.x - o.e.x, mapa.marca.z - o.e.z) } : q.alvo; if (mapa.marca && a.d < 7) mapa.marca = null; ui.missao(jogo.rp ? { nome: 'Roleplay livre', meta: 1, texto: 'Toque para ver os gestos' } : { nome: q.nome, meta: q.meta, un: q.un, texto: '' }, q.prog, jogo.rp && !mapa.marca ? null : a, a ? anguloCurto(cam.yawS - Math.atan2(a.x - o.e.x, a.z - o.e.z)) : 0); }
}
function fimAvatar(A) { document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); jogo.estado = 'derrota'; ent.ativo = false; if (document.pointerLockElement) document.exitPointerLock(); const q = jogo.algoz, F = A.tipo === 'onca' ? FASES_ONCA[A.o.fase].nome.toLowerCase() : ''; ui.derrota(jogo.rp ? 'No Roleplay ninguém perde nada. Volte e continue a brincadeira.' : `${q ? `${comArtigo(q)} foi mais forte.` : 'A fome e a sede venceram.'} Você volta como ${F}, sem o que tinha juntado nesta fase. Moedas, skins e missões continuam.`); }

// ------------------------------------------------------------------ modos de jogo
/** regras que mudam entre a Sobrevivência e o Roleplay */
function ligaModo() { const rp = !!jogo.rp; mis.bloq = rp; fauna.maluquices.liga(rp); document.body.classList.toggle('rp', rp); if (!rp) jog.rp = null; }
/** tela de criação do Roleplay, com o visualizador 3D */
/** Sobrevivência: escolhe o habitat e entra no mundo desta vida */
function comecaVida(id) { abreHabitat(id, false, () => comMundo(id, false, () => (felino(id) ? jogaOnca() : joga()))); }
function abreCriar() { if (jogo.estado !== 'menu') vaiMenu(); vit.esconde(); const c = est.rp; if (!TODOS[c.animal]) c.animal = 'onca'; c.fase = clamp(c.fase ?? 4, 0, 6); jogo.estado = 'criar'; ui.mostra('menu', false); ui.mostra('criar', true); audio.inicia(); vis.abre(c.animal, c.fase, c.skin, c.sexo); ent.ativo = true; pintaCriar(); }
function pintaCriar() {
  setTimeout(tranca, 0);
  const c = est.rp, f = ficha(c.animal, c.fase, c.sexo), T = TODOS[c.animal], muda = (o) => { if (o.animal && o.animal !== c.animal) c.skin = null; Object.assign(c, o); salva(); vis.escolhe(c.animal, c.fase, c.skin, c.sexo); pintaCriar(); };
  ui.criar({ ...c, classe: classe(c.animal), pose: vis.b.pose, dados: [['Tamanho', metros(f.L)], ['Peso', quilos(f.peso)], ['Vida', String(f.hp)], ['Mordida', String(f.dano)], ...(f.garra ? [[FERAS[c.animal]?.canideo ? 'Dentada' : 'Garras', String(f.garra)]] : [])], T }, { animal: (id) => muda({ animal: id }), fase: (i) => muda({ fase: i }), skin: (s) => muda({ skin: s }), sexo: (s) => muda({ sexo: s }), pose: (p) => { vis.b.toca(p); if (p === 'ruge' || p === 'garra') vis.b.t = 9; pintaCriar(); } });
}
function fechaCriar(menu = true) { fechaHabitat(); vis.fecha(); ui.mostra('criar', false); ent.ativo = false; ent.solta(); if (menu) vaiMenu(); }
/** começa o Roleplay com o personagem criado: fase fixa, nada se perde e nada mexe na vida salva */
async function jogaRP() {
  const c = est.rp, id = c.animal, k = classe(id); fechaCriar(true); entraMundo(id, true); jogo.rp = { animal: id, fase: c.fase, skin: c.skin ?? null }; ligaModo(); if (k !== 'croc') { const rp = { ...jogo.rp, pts: ptsOnca(c.fase), fome: 0.9, sede: 0.9, dias: 0, sexo: c.sexo ?? 'M', tam: c.fase > 5 ? 1.08 : 1, bando: FERAS[id]?.canideo ? (c.fase > 5 ? 24 : c.fase === 5 ? 20 : 0) : c.fase > 5 ? 5 : c.fase === 5 ? 3 : 0, fase: c.fase, animal: id }; entraAvatar(k === 'onca' ? onca : peixe, { rp, skin: jogo.rp.skin, onde: jogo.onde?.agua ?? null }); }
  else {
    ui.mostra('menu', false); if (modelo.id !== id) { while (jogo.trocando) await pausa(); await trocaAnimal(id); } modelo.pinta(jogo.rp.skin); jog.rp = { pts: ptsCroc(c.fase), fome: 1, calor: 0.8, dias: 0, nasceu: true }; ctl.poe(inicio.x, inicio.z, inicio.rumo); fam.ativa = true; entraCroc(); jog.mostra(null); if (c.fase === 5 || c.fase === 6) for (let i = 0; i < (c.fase > 5 ? 4 : 3); i++) { const a = inicio.rumo + 1.7 + i * 1.1, d = 4.5 + modelo.cfg.comprimento * 0.8 + i; fauna.familiar({ esp: id, pts: [300, 440, 180, 500][i], sexo: i & 1 ? 'M' : 'F', x: ctl.e.x + Math.sin(a) * d, z: ctl.e.z + Math.cos(a) * d }); } jog.mostra(null); jog.hp = jog.hpMax;
  }
  ui.premio(`${TODOS[id].nome} · ${FASES_RP[c.fase]}`, 'Aqui você é o que quiser. Os bichos também aprontam.', 0, 6); setTimeout(() => { if (jogo.rp && jogo.estado === 'jogando') ui.dica(ent.toque ? 'Toque em Gestos para brincar com os outros animais' : 'Tecla T abre os gestos', 7); }, 6800);
}
// ---- roda de ações: ordens do alfa e gestos do Roleplay
const ORDENS = [['cacar', 'Caçar'], ['patrulhar', 'Patrulhar'], ['seguir', 'Seguir'], ['proteger', 'Proteger']], GESTOS = { lobo: [['ruge', 'Uivar'], ['convida', 'Chamar para brincar'], ['fareja', 'Farejar'], ['espreguica', 'Espreguiçar'], ['coca', 'Coçar-se'], ['cava', 'Cavar'], ['sacode', 'Sacudir-se'], ['rola', 'Rolar no chão'], ['senta', 'Sentar'], ['dorme', 'Dormir']], onca: [['ruge', 'Esturrar'], ['espreguica', 'Espreguiçar'], ['coca', 'Coçar-se'], ['rola', 'Rolar no chão'], ['senta', 'Sentar'], ['deita', 'Deitar'], ['lambe', 'Banho de língua'], ['dorme', 'Dormir'], ['ameaca', 'Fazer cara feia'], ['afia', 'Afiar garras']], peixe: [['ameaca', 'Abrir a boca'], ['pula', 'Saltar da água'], ['gira', 'Dar um giro']], croc: [['ruge', 'Rugir'], ['deita', 'Tomar sol'], ['boca', 'Abrir a boca'], ['ameaca', 'Fazer cara feia'], ['giro', 'Giro na água'], ['danca', 'Dançar']] };
const podeMandar = () => { const A = av(); return A ? A.podeMandar : jog.vivo && jog.fase >= 4 && (jog.grupo?.membros ?? []).some((m) => m.vivo && m.fase > 1); };
function fecharRoda() { ui.roda(null); jogo.roda = null; }
function abreRoda(tipo) { if (jogo.estado !== 'jogando' || jogo.roda === tipo) return fecharRoda(); if (tipo === 'ordem' && !podeMandar()) return ui.aviso(jog_alfa() ? 'Seu grupo ainda não tem quem obedeça' : 'Só um alfa com seguidores pode dar ordens', 2.6); jogo.roda = tipo; const A = av(), g = A ? A.o.grupo : jog.grupo; ui.roda(tipo === 'ordem' ? ORDENS : A?.tipo === 'onca' ? (A.cfg.canideo ? GESTOS.lobo : GESTOS.onca).map(([i, n]) => [i, i === 'ruge' ? A.cfg.fala : n]) : GESTOS[A?.tipo ?? 'croc'], tipo === 'ordem' ? g?.ordem ?? 'seguir' : null, (id) => { fecharRoda(); if (tipo === 'ordem') manda(id); else gesto(id); }); }
const jog_alfa = () => { const A = av(); return A ? A.o.fase >= 5 : jog.fase >= 4; };
function manda(o) { const A = av(); if (A) A.ordena(o); else if (podeMandar()) { fauna.ordena(jog.grupo, o); ctl.rugir(); } }
function gesto(id) { const A = av(); if (A) { A.gesto(id); if (id === 'ruge') fauna.maluquices.rugiu(A.o); return; } if (!jog.vivo || jog.boca.ocupada) return; if (id === 'ruge') { if (ctl.rugir()) fauna.maluquices.rugiu(jog); } else jogo.gesto = { id, t: { deita: 14, boca: 5, ameaca: 4, giro: 2.6, danca: 9 }[id] ?? 4 }; }
/** gestos do crocodilo que duram alguns segundos */
function passoGesto(dt, E) { const g = jogo.gesto; if (!g) return; const e = ctl.e; if ((g.t -= dt) <= 0 || !jog.vivo || (Math.hypot(E.mx, E.my) > 0.35 && g.id !== 'giro')) { jogo.gesto = null; e.ameaca = e.abrirBoca = 0; return; } if (g.id === 'deita') anim.ocioso = Math.max(anim.ocioso, 30); else if (g.id === 'boca') e.abrirBoca = 0.42; else if (g.id === 'ameaca') e.ameaca = 1; else if (g.id === 'danca') { E.mx = Math.sin(g.t * 2.2) * 0.4; E.my = 0.12; e.abrirBoca = 0.2 + 0.2 * Math.sin(g.t * 6); } else if (g.id === 'giro') { E.mx = 1; E.my = 0.25; E.correr = e.nadar > 0.5; } }

// ------------------------------------------------------------------ interface
function ligaInterface(det) {
  ui.escolhas(est, { animal: escolheAnimal, modo: (m) => { est.modo = m; salva(); tranca(); }, qualidade: (id) => { ui.aviso('Aplicando qualidade…', 1.5); setTimeout(() => { aplicaQualidade(id); salva(); info(); }, 30); }, ajuste: (k, v) => { est[k] = v; if (k === 'auto') { qual.auto = v; if (!v) qual.define(qual.id); } else if (k === 'vol') audio.volume(v); else if (k === 'amb') audio.volumeAmbiente(v); else if (k === 'sens') ent.sens = v; else if (k === 'inv') ent.inverterY = v; salva(); } });
  ligaJogo(); const info = () => ui.info(`${VERSAO} · ${det.nome || 'GPU não informada'} · ${qual.larg}×${qual.alt} px`); info();
  qual.aoRebaixar = (id) => { aplicaQualidade(id); ui.marcaQualidade(id); ui.aviso(`Qualidade ajustada para ${QUALIDADES[id].nome} para manter a fluidez`, 4); salva(); };
  Object.assign(ui.cb, {
    jogar: () => { const id = est.sel; if (est.modo === 'roleplay') return abreCriar(); if (trancado(id)) return desbloqueia(id); comecaVida(id); }, habitatVolta: () => fechaHabitat(), habitatVai: () => jogo.hab?.segue(), habitatMarca: (id) => { if (jogo.hab) { jogo.hab.sel = id; jogo.hab.pinta(); } }, criarVolta: () => fechaCriar(), criarEntra: () => { const id = est.rp.animal; if (jogo.criandoMundo) return; if (trancado(id)) return desbloqueia(id); abreHabitat(id, true, () => { ui.mundo(true); setTimeout(() => jogaRP().finally(() => ui.mundo(false)), 90); }); }, trocaPersonagem: () => { ui.fecha('pausa'); vaiMenu(); if (est.modo === 'roleplay') abreCriar(); }, ordem: () => abreRoda('ordem'), gesto: () => abreRoda('gesto'), pulaCena: () => nasc.pula(), mapa: abreMapa, novaVida: () => { const jogava = jogo.estado !== 'menu', id = est.sel; ui.fecha('config'); ui.fecha('pausa'); ui.mostra('derrota', false); if (jogava) vaiMenu(); if (felino(id)) onca.novaVida(id); else { fam.desfaz(); jog.novaVida(); } delete est.mundos[id]; salva(); resumo(); if (jogava) return comecaVida(id); ui.aviso(`${TODOS[id].nome}: nova vida de filhote`, 3); }, novaDerrota: () => ui.cb.novaVida(), loja: abreLoja, fechaLoja, amigos: () => sala.abre(), missoes: abreMissoes, renascer: renasce, pausa: pausaJogo, continuar: retoma, config: () => { if (jogo.estado === 'jogando') { jogo.soConfig = true; pausaJogo(false); } info(); ui.abre('config'); }, controles: () => ui.abre('ajuda'), menu: () => { ui.mostra('derrota', false); ui.fecha('pausa'); vaiMenu(); }, diag: () => { ui.fecha('pausa'); entraDiag(); }, interface: () => { ui.alternaUI(); if (ui.visivel && cam.def.cinema) { cam.muda(0, ctl.e.rumo); jogo.uiCinema = false; } }, ocultar: () => { retoma(); if (ui.visivel) ui.alternaUI(); },
    reposicionar: () => { { const A = av(); if (A) { Object.assign(A.o.e, { x: A.lar.x + 2, z: A.lar.z + 2, vel: 0 }); return retoma(); } } ctl.poe(inicio.x, inicio.z, inicio.rumo); ctl.oxigenio = 1; cam.muda(0, inicio.rumo); cam.alinha(inicio.rumo); retoma(); },
    fechou: () => { if (jogo.soConfig && !ui.aberto().length && jogo.estado === 'pausado') { jogo.soConfig = false; retoma(); } },
  });
  Object.assign(ent.acoes, {
    ordem: () => abreRoda('ordem'), gesto: () => { if (jogo.rp) abreRoda('gesto'); }, numero: (n) => { if (jogo.roda) ui.escolheRoda(n); }, garra: () => { { const A = av(); if (A) return A.garras(); } if (!jog.vivo || !modelo.cfg.garras) return; if (jog.boca.ocupada) return ui.aviso('Termine com a presa antes de atacar', 1.6); if (ctl.garra(fauna.mira(jog, 3.2))) audio.preparaMordida(); },
    missoes: abreMissoes, mapa: abreMapa, rugir: () => { { const A = av(); if (A) { A.rugir(); return fauna.maluquices.rugiu(A.o); } } if (!jog.vivo) return; if (jog.boca.ocupada) return ui.aviso(jog.boca.carga ? 'Com a boca ocupada não dá para rugir' : 'Termine de comer para rugir', 1.8); if (ctl.rugir()) { audio.preparaMordida(); fauna.maluquices.rugiu(jog); } }, acao: () => { if (jogo.estado === 'jogando') { const A = av(); if (A) A.faz(); else fam.faz(); tH = 0; } }, visao: () => { const l = visao.alterna(); ui.visao(l); audio.tubo(l); if (l && tempo.escuro < 0.3) ui.aviso('A visão noturna estoura com a luz do dia', 2.6); }, morder: () => { fecharRoda(); { const A = av(); if (A) return A.morder(); } if (!jog.vivo) return; const c = oQueComer(); if (c) { jog.guarda = true; jog.boca.come(c); tH = 0; } else if (!jog.boca.ocupada && ctl.morder(fauna.mira(jog))) audio.preparaMordida(); }, camera: () => { const d = cam.muda(undefined, eu().e.rumo); ui.aviso(`Câmera: ${d.nome}`, 1.6); if (d.cinema && ui.visivel) { ui.alternaUI(); jogo.uiCinema = true; } else if (!d.cinema && jogo.uiCinema && !ui.visivel) { ui.alternaUI(); jogo.uiCinema = false; } }, interface: () => { ui.alternaUI(); jogo.uiCinema = false; },
    pausa: () => { if (jogo.estado === 'loja') return fechaLoja(); if (jogo.estado === 'criar') return fechaCriar(); if (jogo.roda) return fecharRoda(); if (diag.ativo) return diag.fecha(); const a = ui.aberto(); if (a.length && a.at(-1) !== 'pausa') return ui.fecha(a.at(-1)); if (jogo.estado === 'jogando') pausaJogo(); else if (jogo.estado === 'pausado') retoma(); }, destravou: () => { if (jogo.estado === 'jogando') pausaJogo(); },
  });
  addEventListener('beforeunload', (e) => { if (jogo.estado === 'jogando' && !det.movel) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { salva(); if (jogo.estado === 'jogando' && !rede.temMundo) pausaJogo(); audio.pausa(true); } else audio.pausa(jogo.estado === 'pausado' && !rede.temMundo); });
}
/** o botão principal come quando há comida na boca ou ao alcance e nenhuma briga por perto */
function oQueComer() { const B = jog.boca; if (!B || B.prato || anim.comendo) return null; if (B.carga) return B.carga; if (jog.combate > 0 && jog.ultimo?.vivo && jog.ultimo.distancia(jog) < 7) return null; return fauna.comida(jog); }
async function telaCheia() { if (!matchMedia('(pointer: coarse)').matches) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {} try { await screen.orientation?.lock?.('landscape'); } catch {} try { jogo.wl = await navigator.wakeLock?.request('screen'); } catch {} }
/** animal da Sobrevivência; trocar no meio do jogo leva direto para a outra vida */
async function escolheAnimal(id) {
  if (id === est.sel || jogo.trocando) return; const jogando = ['jogando', 'pausado'].includes(jogo.estado), solto = !trancado(id); if (jogando) { ui.fecha('config'); vaiMenu(); } est.sel = id; ui.marcaAnimal?.(id); salva(); if (felino(id)) { vitrineMenu(); resumo(); } else { vit.esconde(); modelo.raiz.visible = true; enquadraMenu(); if (modelo.id !== id) await trocaAnimal(id); else { est.animal = id; salva(); resumo(); } } tranca(); if (jogando && solto) comecaVida(id);
}
function vitrineMenu() { const id = est.sel; if (!felino(id) || jogo.estado !== 'menu') return; vit.mostra(id, inicio, porteOnca(est.vidas[id]?.pts ?? 0).fase, est.vidas[id]?.sexo ?? 'M'); vit.b.pinta(corDe(id)); modelo.raiz.visible = false; cam.lateral = innerWidth > innerHeight ? 1.25 : 0; cam.dist = 5.4 * (id === 'leao' ? 1.15 : id === 'parda' ? 0.92 : 1); }
function enquadraMenu() { cam.modo = 0; cam.alinha(ctl.e.rumo + 2.5); cam.pitch = 0.09; cam.dist = 5.2; cam.lateral = innerWidth > innerHeight ? 1.25 * Math.max(0.3, Math.min(1.7, jog.comprimento / 4.6)) : 0; }
function joga() { jogo.rp = null; if (est.sel !== est.animal && !felino(est.sel)) est.sel = est.animal; entraMundo(est.animal); ligaModo(); jog.mostra(null); entraCroc(); fam.reune(); if (berco()) { jogo.dica1 = true; return; } if (!jogo.dica1) { jogo.dica1 = true; ui.dica(ent.toque ? 'Analógico para andar, arraste à direita para olhar' : 'WASD para andar, mouse para olhar, clique para morder', 7); setTimeout(() => { if (jogo.estado === 'jogando') ui.dica(FASES[jog.fase].dica, 7); }, 8500); } }
function entraCroc() { const antes = relogioDaSala(); audio.inicia(); telaCheia(); vit.esconde(); modelo.raiz.visible = true; ui.mostra('menu', false); ui.mostra('hud', true); ui.corpoDe('croc', jogo.rp); ui.garras(!!modelo.cfg.garras); jogo.estado = 'jogando'; jog.imune = false; jog.submisso = jog.fase < 2 ? 22 : 8; tempo.dia = jog.v.dias + 1; tempoDeNinho(); clima.define(tempoDoDia(tempo.dia), true); vulcao.novoDia(tempo.dia, tempo.h); tempo.define(6); jogo.viuAnoitecer = false; ent.ativo = true; cam.lateral = 0; cam.muda(0, ctl.e.rumo); cam.pitch = 0.24; ui.orientacao(true); entrouNoMundo(jog, modelo.id, antes); }
function pausaJogo(janela = true) { if (jogo.estado !== 'jogando') return; if (rede.temMundo) ui.dica('O mundo não para: seus amigos continuam jogando', 4); fecharRoda(); jogo.estado = 'pausado'; ent.ativo = false; ent.solta(); if (document.pointerLockElement) document.exitPointerLock(); if (!rede.temMundo) audio.pausa(true); if (janela !== false) ui.abre('pausa'); }
function retoma() { document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); jogo.soConfig = false; if (jogo.estado === 'pausado') { jogo.estado = 'jogando'; ent.ativo = !nasc?.ativo; audio.pausa(false); if (jogo.nascer) { jogo.nascer = false; ctl.poe(inicio.x, inicio.z, inicio.rumo); berco(); } } }
function vaiMenu() { const naSala = rede?.temMundo; rede?.corpo(null); fauna.maluquices?.liga(false); saiAvatar(); nasc?.limpa(); jogo.gesto = null; ui.cena(false); if (!naSala) { clima.define('sol', true); vulcao.para(); } if (jog && !jog.vivo) jog.recomeca(); if (fam) { if (jogo.estado === 'pausado' || jogo.estado === 'jogando' || jogo.estado === 'derrota') fam.guarda(); fam.desfaz(); jog.boca.larga(); jog.boca.para(); ctl.carrega = 1; } if (jogo.rp) { jogo.rp = null; ligaModo(); if (jog.grupo) fauna.dissolve(jog.grupo); jog.mostra(null); modelo.pinta(corDe(modelo.id)); } salva(); jogo.estado = 'menu'; visao.alterna(false); ui.visao(false); if (!naSala) tempo.define(6.35); if (jog.grupo) fauna.dissolve(jog.grupo); resumo(); ent.ativo = false; ent.solta(); if (!ui.visivel) ui.alternaUI(); ui.mostra('hud', false); ui.mostra('menu', true); ui.orientacao(false); audio.pausa(false); ctl.poe(inicio.x, inicio.z, inicio.rumo); jog.restaura(); jog.imune = true; jogo.tDerrota = 0; anim.mo = 0; ui.moedas(est.moedas); enquadraMenu(); vitrineMenu(); jogo.giroMenu = 0; tranca(); }
function entraDiag() { if (rede.temMundo) return ui.aviso('O diagnóstico não abre durante a partida com amigos', 3); cam.lateral = 0; audio.inicia(); jogo.estado = 'diagnostico'; ui.mostra('menu', false); ui.mostra('hud', false); ui.orientacao(true); ent.ativo = true; diag.abre(); }
jogo.partida = partida; jogo.entraMundo = entraMundo; jogo.acoes = { jogaOnca, jogaRP, abreCriar, fechaCriar, escolheAnimal, abreRoda, manda, gesto, abreMapa, abreLoja, fechaLoja, renasce, abreMissoes, joga, pausaJogo, retoma, vaiMenu, entraDiag, trocaAnimal, aplicaQualidade };

// ------------------------------------------------------------------ laço principal
const vazio = { mx: 0, my: 0, correr: false, mergulhar: false, subir: false, dx: 0, dy: 0, zoom: 0 }, dirC = new THREE.Vector3();
function quadro(dt) { qual.mede(dt); passo(dt); }
function passo(dt, primeira) {
  let es = jogo.estado; if (jogo.tapado) return mundoDaSala(dt, !vis?.ativo); const fora = es === 'pausado' || es === 'derrota'; if (fora && !rede?.temMundo) { renderiza(0); return; } if (fora) es = 'jogando'; /* com amigos, o mundo não para */ const E = jogo.entradaTeste ? { ...vazio, ...jogo.entradaTeste } : ent?.ativo ? ent.le() : { ...vazio };
  U.uTempo.value += dt; U.uTempoV.value += dt * (0.55 + 0.45 * U.uVento.value); if (diag?.ativo) { diag.atualiza(dt, E); renderiza(dt); return; } if (vis?.ativo) { vis.atualiza(dt, E); if (rede.anfitriao) { mundoDaSala(dt, false); if (rede.temMundo) vis.ant.hora = (vis.ant.hora + dt / 60) % 24; } renderiza(dt); return; }
  if (es === 'jogando' && av()) return passoAvatar(dt, E); if (jogo.gesto && es === 'jogando') passoGesto(dt, E);
  if (nasc?.ativo && es === 'jogando') { nasc.passo(dt); clima.atualiza(dt); vulcao.atualiza(dt, false); fauna.atualiza(dt, cam.cam, false); if (rede.temMundo) { tempo.atualiza(dt); rede.atualiza(dt); } ambiente(dt, ctl.e, 0); renderiza(dt); return; }
  if (!jog.vivo) { Object.assign(E, vazio, { dx: E.dx, dy: E.dy }); ctl.e.morto = 1; if (jogo.tDerrota > 0 && (jogo.tDerrota -= dt) <= 0) { const q = jogo.algoz; fecharRoda(); document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); jogo.estado = 'derrota'; ent.ativo = false; if (document.pointerLockElement) document.exitPointerLock(); ui.derrota(jogo.rp ? 'No Roleplay ninguém perde nada. Volte e continue a brincadeira.' : `${q ? `${comArtigo(q)} de ${metros(q.comprimento)} foi mais forte.` : pressao.q > 1 ? 'A pressão do fundo do mar venceu.' : 'A fome venceu.'} Você volta como ${jog.faseNome.toLowerCase()}, sem o que tinha juntado nesta fase. Moedas, skins e missões continuam.`); } }
  if (es === 'menu' || es === 'loja' || primeira) { E.mx = E.my = 0; cam.livre = 9; E.dx = -dt * (es === 'loja' ? 0.16 : 0.05); }
  if (jog.boca?.prato && Math.hypot(E.mx, E.my) > 0.35 && jog.boca.parvel) jog.boca.para(); // andar interrompe a refeição
  // física em passos ≤ 1/30 s para manter estabilidade em quadros lentos
  const n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n, def = cam.def; const ref = def.frente || def.cinema ? ctl.e.rumo : cam.yaw; for (let i = 0; i < n; i++) ctl.atualiza(h, E, ref, cam.pitch - 0.24);
  if (es === 'jogando') passoPressao(dt, jog, ctl.e.nadar > 0.5 ? Math.max(0, -ctl.e.y - modelo.info.dorso * modelo.escala) : 0, modelo.cfg, jog.S, ctl);
  if ((es === 'jogando' && jog.vivo) || rede?.temMundo) { tempo.atualiza(dt); clima.atualiza(dt); } vulcao.atualiza(dt, es === 'jogando'); if (vit?.ativa) vit.passo(dt); cam.atualiza(dt, vit?.ativa ? vit.ctl : ctl, E, innerWidth < innerHeight ? 1.45 : 1); if (jogo.camFixa) fixa(); jog.atualiza(dt, ctl, tempo, es === 'jogando'); jog.submisso = Math.max(0, jog.submisso - dt); if (es !== 'loja') fauna.atualiza(dt, cam.cam, cam.submersa); if (es === 'jogando') { nasc.atualiza(dt); fam.atualiza(dt); mis.atualiza(dt, jog, ctl, fauna); mapa.anda(dt, ctl.e.x, ctl.e.z, tempo.escuro > 0.6 && !visao.ligada ? 26 : 40); }
  if (rede?.ativa) { rede.atualiza(dt); sala.hud(dt, es === 'jogando' ? ctl.e : null, cam.yawS); }
  efeitos(dt); renderiza(dt); ui.hud(dt, ctl, qual.fps, est.fps); if (es === 'jogando') hudJogo(dt);
}

/** pressão da água sobre quem mergulha: medidor, avisos, dano além do limite e as duas missões do fundo */
function passoPressao(dt, alvo, prof, cfg, porte, C) {
  pressao.atualiza(dt, alvo, -prof, cfg, porte, C); ui.pressao(prof > 4 || pressao.sente > 0.02 ? pressao : null);
  if (prof > 1000) mis.soma('abismo', 1); if (C && !jogo.rp) { if (prof > 40) jogo.foiFundo = true; else if (prof < 0.6 && jogo.foiFundo && jog.vivo) { jogo.foiFundo = false; mis.soma('pressao', 1); } }
}
/** câmera parada em um ponto, usada nos testes e capturas */
function fixa() { const [x, y, z, yaw, pit, fov] = jogo.camFixa, c = cam.cam; c.fov = fov; c.updateProjectionMatrix(); c.position.set(x, y, z); cam.pos.set(x, y, z); c.lookAt(x + Math.sin(yaw) * Math.cos(pit), y + Math.sin(pit), z + Math.cos(yaw) * Math.cos(pit)); c.updateMatrixWorld(); cam.submersa = y < 0; }

let tH = 0, tCor = 0;
/** aviso de quem está de olho no jogador; na perseguição o coração dispara e a lente abre */
function alerta(dt, quem = jog) { const A = fauna.justica.atencao(dt, quem), q = A.de?.e; ui.atencao(A, q ? anguloCurto(cam.yawS - Math.atan2(q.x - quem.e.x, q.z - quem.e.z)) : 0); const p = A.nivel === 3 ? 1 : A.nivel === 2 ? 0.25 : 0; cam.tensao = lerp(cam.tensao ?? 0, p, 1 - Math.exp(-(p > (cam.tensao ?? 0) ? 3 : 0.7) * dt)); if (cam.tensao > 0.5 && (tCor -= dt) < 0) { tCor = lerp(0.95, 0.52, clamp(1.4 - A.d / 18, 0, 1)); audio.coracao(0.5 * cam.tensao); } }
function hudJogo(dt) { ui.vida(jog); ui.placas(fauna.placas); alerta(dt); { const g = fauna.gigantes.find((g) => g.especie === 'tubarao' && g.vivo && ((g.alvo === jog && g.estado !== 'patrulha') || (g.danoJog > 0 && g.tHit < 20)) && jog_d(g) < 95) ?? (() => { const t = fauna.titan; return t?.vivo && (t.alvo === jog || t.agressor === jog) && t.tHit < 25 && jog_d(t) < 60 ? t : null; })(); ui.chefe(g ?? null); } tH -= dt; if (tH > 0) return; tH = 0.12; ui.corpo(jog, tempo); ui.tempo(clima); ui.acao(fam.acao(), !!oQueComer() || !!jog.boca.prato); ui.comandos(podeMandar()); { const q = fam.rumo(); if (q) return ui.missao({ nome: q.titulo, meta: 1, texto: '' }, 0, q, anguloCurto(cam.yawS - Math.atan2(q.x - ctl.e.x, q.z - ctl.e.z))); } if (mapa.marca) { const q = mapa.marca, d = Math.hypot(q.x - ctl.e.x, q.z - ctl.e.z); if (d < 7) { mapa.marca = null; ui.aviso('Você chegou ao marcador', 2.4); } else return ui.missao({ nome: 'Marcador do mapa', meta: 1, texto: '' }, 0, { ...q, d }, anguloCurto(cam.yawS - Math.atan2(q.x - ctl.e.x, q.z - ctl.e.z))); } if (jogo.rp) return ui.missao({ nome: 'Roleplay livre', meta: 1, texto: 'Toque para ver os gestos' }, 0, null, 0); const m = mis.atual, a = m && mis.rumo(jog, fauna); ui.missao(m, m ? mis.prog(m.id) : 0, a, a ? anguloCurto(cam.yawS - Math.atan2(a.x - ctl.e.x, a.z - ctl.e.z)) : 0); }

const pts = [['focinho', 0.12, 0.05, 0.25], ['cabeca', 0.22, 0.09, 0.42], ['peito', 0.32, 0.10, 0.5], ['meio', 0.36, 0.10, 0.55], ['quadril', 0.32, 0.09, 0.5], ['caudaMeio', 0.18, 0.10, 0.34], ['ponta', 0.13, 0.09, 0.26]]; let tBolha = 3;
function efeitos(dt) {
  const T = anim.tresPontos, e = ctl.e, S = jog.S, sf = Math.min(1, S); let i = 0; for (const [k, r, f, cr] of pts) {
    const p = T[k]; U.uCroc.value[i++].set(p.x, p.y, p.z, cr * S); if (!agua.ondas || alturaEm(p.x, p.z) > 0.05) continue; const s = Math.exp(-((p.y + 0.02) * (p.y + 0.02)) / (0.05 * sf)); if (s < 0.04) continue; const v = k === 'ponta' || k === 'caudaMeio' ? e.vel * 0.8 : e.vel; agua.ondas.corpo(k, p.x, p.z, Math.max(0.09, r * S), f * s * sf, sf * s * suave(1.4, 4.6, v) * (k === 'peito' || k === 'caudaMeio' ? 0.10 : 0.045));
  }
  if (e.nadar > 0.5 && e.submerso < 0.4 && e.vel > 2.4) { const p = T.peito; if (Math.random() < dt * 22 * (e.vel / 5)) for (const l of [-1, 1]) part.borrifo(p.x + Math.cos(e.rumo) * 0.32 * l * S, p.z - Math.sin(e.rumo) * 0.32 * l * S, e.vx * 0.5 + Math.cos(e.rumo) * l, e.vz * 0.5 - Math.sin(e.rumo) * l, 0.5); if (T.caudaMeio.y > -0.35 && Math.random() < dt * 14) part.borrifo(T.caudaMeio.x, T.caudaMeio.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.7); }
  if (e.submerso > 0.5) { tBolha -= dt * (1 + e.vel * 0.3); if (tBolha < 0) { tBolha = 2 + Math.random() * 3; part.bolhas(T.focinho.x, T.focinho.y, T.focinho.z, 5 + Math.random() * 9, 0.07); if (Math.random() < 0.6) audio.bolhas(3); } if (e.vel > 2.2 && Math.random() < dt * 16) part.bolhas(T.meio.x, T.meio.y + 0.1, T.meio.z, 1, 0.3); const g = alturaEm(T.caudaMeio.x, T.caudaMeio.z); if (T.caudaMeio.y - g < 0.55 && e.vel > 0.7 && Math.random() < dt * 7) part.lodo(T.caudaMeio.x, g, T.caudaMeio.z, 3); }
  ambiente(dt, e, anim.faseNado);
}
/** o segredo do vulcão: rumores, pegadas, tremores e, para quem insistir, o encontro */
function segredo(dt) {
  if (jogo.estado !== 'jogando' || (jogo._ts = (jogo._ts ?? 0) - dt) > 0) return; jogo._ts = 0.4; const T = fauna.titan, J = eu(), M = fauna.mundo; if (!T || !J?.vivo) return; const C = M.titan.covil, d = Math.hypot(J.e.x - T.e.x, J.e.z - T.e.z), dC = Math.hypot(J.e.x - C.x, J.e.z - C.z), S = est.segredos;
  if (T.vivo && !M.achou && d < 52 && T.dCam < 60 && T.m.raiz.visible && (J.e.submerso ?? 0) < 0.6) { M.achou = true; const novo = !S.orodormeu && !jogo.rp; audio.missao(); vibra([120, 80, 120, 80, 400]); cam.treme(0.8); if (novo) { S.orodormeu = 1; ui.premio('Segredo: Orodormeu Giganteus', `${metros(T.comprimento)}, 30 toneladas. O maior animal do jogo mora aqui. ${est.hyper.includes('orodormeu') ? 'Um Hypergiga como você' : 'Agora você pode ser ele no Roleplay'}`, paga(500), 11); salva(); } else ui.premio('Orodormeu Giganteus', `${metros(T.comprimento)} · ${T.alfa ? 'alfa' : T.faseNome.toLowerCase()} · ${C.nome}`, 0, 7); return; }
  if (M.achou || !T.vivo) return; if (dC < 62 && !M.pista2) { M.pista2 = true; ui.aviso('Pegadas de mais de um metro. Isso não é de crocodilo nenhum que você conheça', 5.5); vibra(60); } else if (dC < 260 && vulcanicoEm(J.e.x, J.e.z) > 0.4 && !((jogo._tr ?? 0) > fauna.t)) { jogo._tr = fauna.t + 55 + 50 * Math.random(); if (!M.pista1) { M.pista1 = true; ui.aviso('O chão tremeu de leve, como se alguém pesado demais andasse por aqui…', 5.5); } const v = clamp(1.1 - dC / 280, 0.15, 0.8); for (let i = 0; i < 3; i++) setTimeout(() => { audio.abalo(v, 0.9); cam.treme(0.35 * v); }, i * 1100); }
}
/** chuva, partículas soltas no ar e na água e som do lugar */
function ambiente(dt, e, faseNado) {
  abismo.atualiza(dt, cam.pos, cam.submersa, qual.alt, e); covil.atualiza(dt, cam.pos); segredo(dt);
  detalhes.atualiza(dt, cam.pos, cam.submersa); miud.atualiza(dt, cam.pos, cam.submersa); precip.atualiza(dt, clima, cam.pos, cam.submersa); part.atualiza(dt, cam.submersa, -cam.pos.y, qual.alt); audio.atualiza(dt, { submersa: cam.submersa, prof: Math.max(0, -cam.pos.y), distAgua: Math.max(0, margemEm(cam.pos.x, cam.pos.z)), mata: mataEm(cam.pos.x, cam.pos.z), vel: e.vel, nadar: e.nadar, faseNado, escuro: tempo.escuro, h: tempo.h, calor: tempo.calor, mar: pertoDoMar(cam.pos), ondas: MAR.a, chuva: clima.v.chuva, vento: clima.v.vento, neve: clima.v.neve, cerrado: Math.max(cerradoEm(cam.pos.x, cam.pos.z), savanaEm(cam.pos.x, cam.pos.z)), mangue: mangueEm(cam.pos.x, cam.pos.z) });
}

/** 0…1: o quanto se ouve o mar daqui (costa do continente e ilhas) */
const pertoDoMar = (p) => { let m = marEm(p.x, p.z); if (m < 0.95) for (const [a, b] of [[32, 0], [-32, 0], [0, 32], [0, -32], [70, 0], [0, 70], [0, -70]]) m = Math.max(m, marEm(p.x + a, p.z + b) * (Math.abs(a + b) > 40 ? 0.35 : 0.75)); return m * Math.exp(-Math.max(0, p.y - 2) * 0.05); };
const AR = { cor: new THREE.Color(0.052, 0.058, 0.026), ext: new THREE.Vector3(1.05, 0.80, 1.25) }, SUB = { cor: new THREE.Color(0.205, 0.232, 0.092), ext: new THREE.Vector3(0.150, 0.108, 0.215) }; let nq = 0;
/** cor da água e do ar conforme o bioma em que a câmera está: água preta na Amazônia, barrenta na Caatinga, clara no mar */
const bioCam = { am: 0, ca: 0, li: 0, se: 0, vu: 0, sa: 0, ok: false }, TOM = { am: { cor: [0.42, 0.20, 0.08], ext: [1.45, 2.2, 2.0] }, ca: { cor: [2.0, 1.45, 1.5], ext: [1.25, 1.4, 1.15] }, li: { cor: [0.42, 1.75, 4.2], ext: [0.46, 0.22, 0.13] }, se: { cor: [0.62, 1.05, 1.9], ext: [0.80, 0.62, 0.50] }, vu: { cor: [1.5, 3.1, 5.2], ext: [1.3, 1.0, 0.9] }, sa: { cor: [1.75, 1.35, 1.5], ext: [1.15, 1.25, 1.05] } }, corA = new THREE.Color(), corB = new THREE.Color(), extA = new THREE.Vector3();
function aguaDoLugar(base, dt) {
  const p = cam.pos, f = bioCam.ok ? 1 - Math.exp(-0.9 * dt) : 1; bioCam.ok = true; bioCam.am = lerp(bioCam.am, amazoniaEm(p.x, p.z), f); bioCam.ca = lerp(bioCam.ca, caatingaEm(p.x, p.z), f); bioCam.li = lerp(bioCam.li, Math.max(litoralEm(p.x, p.z), marEm(p.x, p.z)), f); bioCam.se = lerp(bioCam.se, serraEm(p.x, p.z) * (1 - marEm(p.x, p.z)), f); bioCam.vu = lerp(bioCam.vu, vulcanicoEm(p.x, p.z) * (1 - marEm(p.x, p.z)), f); bioCam.sa = lerp(bioCam.sa, savanaEm(p.x, p.z), f); jogo.bioCam = bioCam;
  corA.copy(base.cor); extA.copy(base.ext); for (const k of ['am', 'ca', 'li', 'se', 'vu', 'sa']) { const w = bioCam[k], t = TOM[k]; if (w < 0.004) continue; corA.r *= lerp(1, t.cor[0], w); corA.g *= lerp(1, t.cor[1], w); corA.b *= lerp(1, t.cor[2], w); extA.x *= lerp(1, t.ext[0], w); extA.y *= lerp(1, t.ext[1], w); extA.z *= lerp(1, t.ext[2], w); }
  if (cam.submersa) { const az = marEm(p.x, p.z) * suave(14, 170, -p.y); corA.r *= 1 - 0.78 * az; corA.g *= 1 - 0.58 * az; corA.b *= 1 + 0.10 * az; } /* o vermelho e o verde somem primeiro: quanto mais fundo, mais azul */
  U.uAguaCor.value.copy(corA).multiply(U.uDia.value); { const tb = clima ? clima.v.chuva * (1 - 0.75 * bioCam.li) : 0; extA.multiplyScalar(1 + 0.8 * tb); corA.r *= 1 + 0.9 * tb; corA.g *= 1 + 0.45 * tb; } U.uAguaExt.value.copy(extA); { const m = marEm(p.x, p.z), d = Math.max(0, -p.y), piso = m * suave(45, 240, d) * 0.20, B = U.uBreu.value; B.x = lerp(0.16, 0.021, m); B.y = piso; B.z = Math.exp(-d * B.x) + piso; B.w = m * suave(110, 320, d); if (B.w > 0) U.uAguaExt.value.multiplyScalar(1 - 0.60 * B.w); if (B.w > 0) U.uAguaCor.value.lerp(corB.copy(corA).multiplyScalar(0.85), B.w); /* lá embaixo tanto faz se é dia ou noite */ } U.kNevoa.value = 1 + 0.35 * bioCam.am - 0.34 * bioCam.ca - 0.30 * bioCam.li - 0.36 * bioCam.sa;
}
/** diagnóstico ou visualizador: o mundo fica escondido */
const estudio = () => !!(diag?.ativo || vis?.ativo);
function renderiza(dt) {
  renderer.info.reset(); const sub = cam.submersa && !estudio(); if (sub !== jogo.sub) { jogo.sub = sub; U.uSubmerso.value = sub ? 1 : 0; ui.submerso(sub); }
  if (!estudio()) { aguaDoLugar(sub ? SUB : AR, dt); ceu.atualiza(); if (veg.sombraBase(U.uSol.value)) veg.ultima.x = 1e9; }
  if (!estudio()) { cam.cam.getWorldDirection(dirC); terreno.atualiza(cam.pos); veg.atualiza(cam.pos, dirC, cam.cam.fov, cam.cam.aspect, ctl.e); agua.atualiza(dt, jogo._foco ??= new THREE.Vector3(), cam.pos, cam.cam); jogo._foco.set(ctl.e.x, ctl.e.y, ctl.e.z); }
  if (jogo.semDesenho) return; ceu.segue(jogo._foco ?? cam.alvo); cena.updateMatrixWorld(); cena.matrixWorldAutoUpdate = false; const q = qual.q; if (!estudio() && q.reflexo && !sub) agua.reflete(cena, cam.cam); else agua.u.uTemRefl.value = 0;
  renderer.shadowMap.needsUpdate = (nq++ % q.sombraCada === 0 && !(sub && cam.pos.y < -60)) || jogo.sombraForcada; jogo.sombraForcada = false; visao.prepara(dt); if (sub && U.uBreu.value.w > 0) U.uIV.value = Math.max(U.uIV.value, 2.6 * U.uBreu.value.w); /* no breu, os sentidos do animal desenham o que está perto */ const hdr = pos.ligado && !estudio(); if (hdr) pos.abre(); renderer.render(cena, cam.cam); if (hdr) pos.fecha(dt, cam.cam, clima ? clima.seca * clima.v.sol : 0); visao.aplica(dt); cena.matrixWorldAutoUpdate = true;
}
jogo.__alt = alturaEm; jogo.MAR = MAR; jogo.ondaEm = ondaEm; jogo.passo = (dt = 1 / 30) => passo(dt); jogo.estat = () => ({ chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, programas: renderer.info.programs.length, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures, res: [qual.larg, qual.alt], fps: qual.fps, ...veg.estat });

inicia().catch((e) => { console.error(e); jogo.erros.push(String(e.message)); ui.erro(`${e.message} — verifique a conexão e recarregue a página. Se abriu o arquivo direto do aparelho, use a versão "arquivo único" ou o servidor local descritos no LEIA-ME.`); });
