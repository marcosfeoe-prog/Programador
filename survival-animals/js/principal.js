// SURVIVAL ANIMALS 1.0 — ponto de entrada: carga, laço principal e ligação entre os sistemas.
import * as THREE from 'three';
import { MODELOS, TEXTURAS, QUALIDADES, VERSAO, SKINS, precoDe } from './config.js';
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
import { VULCAO, geraRelevo, guardaRelevo, alturaEm, margemEm, praiaEm, mataEm, cerradoEm, mangueEm, amazoniaEm, caatingaEm, litoralEm, marEm, serraEm, vulcanicoEm, biomaEm } from './mundo/relevo.js';
import { Vegetacao } from './mundo/vegetacao.js';
import { Agua } from './mundo/agua.js';
import { MAR, ondaEm } from './mundo/ondas.js';
import { Particulas } from './mundo/particulas.js';
import { Clima, TEMPOS, tempoDoDia, temErupcao, ERUPCOES, diaDoCiclo } from './mundo/clima.js';
import { Precipitacao } from './mundo/precipitacao.js';
import { Vulcao } from './mundo/vulcao.js';
import { Modelo } from './crocodilo/modelo.js';
import { Animador } from './crocodilo/animador.js';
import { Controlador } from './crocodilo/controlador.js';
import { Audio } from './audio/audio.js';
import { Interface } from './interface/interface.js';
import { Diagnostico } from './diagnostico/diagnostico.js';
import { Fauna } from './fauna/fauna.js';
import { Jogador } from './jogo/jogador.js';
import { Missoes, MISSOES } from './jogo/missoes.js';
import { FASES, porteDe, pesoDe } from './jogo/crescimento.js';
import { Familia } from './jogo/familia.js';
import { engoleInteira } from './fauna/boca.js';
import { Mapa } from './interface/mapa.js';
import { DiaOnca, INICIO as INICIO_ONCA } from './jogo/dia_onca.js';
import { Nascimento } from './jogo/nascimento.js';

const CHAVE = 'crocsim.alpha01', /* nome antigo de propósito: mantém o progresso de quem já jogava */ ui = new Interface(), audio = new Audio();
const est = { animal: 'sentinel', qualidade: null, auto: true, vol: 0.8, amb: 1, sens: 1, inv: false, fps: true };
try { Object.assign(est, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch {} if (!MODELOS[est.animal]) est.animal = 'sentinel'; if (!est.skins?.compradas) est.skins = { compradas: [], uso: {} }; est.vidas ??= {}; est.terr ??= [];
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch {} };

const jogo = (globalThis.__jogo = { estado: 'carregando', manual: false, THREE, U, est, ui, audio, erros: [] });
addEventListener('error', (e) => jogo.erros.push(String(e.message))); addEventListener('unhandledrejection', (e) => jogo.erros.push(String(e.reason?.message ?? e.reason)));
let renderer, cena, qual, ceu, tempo, visao, terreno, veg, agua, part, modelo, anim, ctl, cam, ent, diag, inicio, fauna, jog, mis, mapa, fam, clima, precip, vulcao, pos, dia, nasc;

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
  inicio = escolheInicio(); veg = jogo.veg = new Vegetacao(renderer, tex, qual.q); veg.controle = terreno.controle;
  await etapa(0.78, 'Plantando a mata…', () => veg.planta(inicio)); await etapa(0.83, 'Crescendo árvores…', () => veg.constroi()); await etapa(0.87, 'Preparando o horizonte…', () => veg.assa()); await etapa(0.90, 'Projetando sombras…', () => { veg.sombraPrepara({ alta: 2048, media: 1536 }[qual.id] ?? 1024); veg.sombraBase(U.uSol.value); });
  await etapa(0.92, 'Enchendo o pantanal…', () => { cena.add(veg.grupo); agua = jogo.agua = new Agua(renderer, tex); agua.pos = pos; cena.add(agua.malha); part = jogo.part = new Particulas(qual.q); cena.add(part.grupo); precip = jogo.precip = new Precipitacao(qual.q); cena.add(precip.grupo); clima = jogo.clima = new Clima(jogo); clima.aoNivel = (dy) => { veg.nivel(dy); if (fauna.nav?.nivel()) jogo.sombraForcada = true; }; vulcao = jogo.vulcao = new Vulcao(jogo, qual.q); cena.add(vulcao.grupo); });
  await etapa(0.94, 'Acordando o crocodilo…', () => { cena.add(modelo.raiz); anim = new Animador(modelo); ctl = new Controlador(modelo, anim, alturaEm); ctl.poe(inicio.x, inicio.z, inicio.rumo); cam = jogo.cam = new CameraJogo(innerWidth / innerHeight); cam.alinha(inicio.rumo + 2.45); jogo.ctl = ctl; jogo.anim = anim; jogo.modelo = modelo; modelo.pinta(corDe(modelo.id)); jog = jogo.jogador = new Jogador(jogo, est, salva); ctl.poe(inicio.x, inicio.z, inicio.rumo); mapa = jogo.mapa = new Mapa(est); mis = jogo.missoes = new Missoes(est, salva); ligaEventos(); });
  await etapa(0.948, 'Povoando rio e lagoas…', () => { fauna.prepara(jog); cena.add(fauna.grupo); fam = jogo.familia = new Familia(jogo, est, salva); dia = jogo.diaOnca = new DiaOnca(jogo); ligaOnca(); nasc = jogo.nasc = new Nascimento(jogo); ligaNascimento(); });
  qual.aoMudar = (W, H, w, h) => { cam.cam.aspect = W / H; cam.cam.updateProjectionMatrix(); agua.aplicaQualidade(qual.q, w, h); pos.aplicaQualidade(qual.q, w, h); };
  await etapa(0.955, 'Compilando materiais…', () => aplicaQualidade(est.qualidade)); await pausa();
  passo(1 / 60, true); try { await Promise.race([renderer.compileAsync(cena, cam.cam), new Promise((r) => setTimeout(r, 12000))]); } catch {} ui.progresso(0.985, 'Aquecendo o motor gráfico…'); await pausa();
  { const y = cam.pos.y; U.uSubmerso.value = 1; part.malha.visible = part.susp.visible = part.raios.visible = precip.chuva.visible = precip.flocos.visible = precip.batida.visible = true; renderer.render(cena, cam.cam); visao.aplica(0, true); U.uSubmerso.value = 0; cam.pos.y = y; } // pré-compila o que só aparece debaixo d'água
  ent = jogo.ent = new Entrada(tela, document.querySelector('#hud')); ent.sens = est.sens; ent.inverterY = est.inv; if (det.movel) { ent.toque = true; document.body.classList.add('toque'); }
  diag = jogo.diag = new Diagnostico(jogo, { sai: () => vaiMenu() }); ligaInterface(det); ui.progresso(1, 'Pronto'); await pausa(); vaiMenu(); ui.fimCarga(); audio.volume(est.vol); audio.volumeAmbiente(est.amb);
  let ant = performance.now(); const laco = (t) => { requestAnimationFrame(laco); if (jogo.manual || jogo.estado === 'perdido') { ant = t; return; } const dt = Math.min(0.25, Math.max(0.001, (t - ant) / 1000)); ant = t; if (document.hidden) return; quadro(dt); }; requestAnimationFrame(laco);
  addEventListener('resize', () => qual.dimensiona()); jogo.pronto = true; setTimeout(guardaRelevo, 2500);
}

/** praia de areia perto da curva do rio, de frente para a água */
function escolheInicio() { let m = null; for (let z = -80; z < 40; z += 2) for (let x = -40; x < 110; x += 2) { const h = alturaEm(x, z), mg = margemEm(x, z); if (h < 0.35 || h > 0.75 || mg < 3 || mg > 9 || praiaEm(x, z) < 0.6) continue; const gx = margemEm(x + 3, z) - margemEm(x - 3, z), gz = margemEm(x, z + 3) - margemEm(x, z - 3), r = Math.atan2(-gx, -gz), f = alturaEm(x + Math.sin(r) * 14, z + Math.cos(r) * 14), s = praiaEm(x, z) * 2 - Math.hypot(x - 30, z + 18) * 0.03 - Math.max(0, f + 2.5) - mataEm(x, z); if (!m || s > m.s) m = { x, z, rumo: r + 0.35, s }; } return m ?? { x: 0, z: 0, rumo: 0 }; }

function aplicaQualidade(id) {
  const q = QUALIDADES[id]; est.qualidade = id; qual.id = id; renderer.shadowMap.type = id === 'alta' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; ceu.configuraSombra(q); terreno.aplicaQualidade(q); veg.aplicaQualidade(q); part.aplicaQualidade(q); precip.aplicaQualidade(q); vulcao.aplicaQualidade(q); modelo.detalhe(q.jogador); fauna.aplicaQualidade(q); qual.define(id); agua.aplicaQualidade(q, qual.larg, qual.alt); veg.ultima.x = 1e9; jogo.sombraForcada = true;
}

/** cor comprada em uso para a espécie (ou natural) */
const corDe = (id) => { const s = est.skins.uso[id]; return s && est.skins.compradas.includes(`${id}:${s}`) ? s : null; };
async function trocaAnimal(id, previa = false) {
  if (modelo.id === id || jogo.trocando) return; jogo.trocando = true; ui.aviso(`Carregando ${MODELOS[id].nome}…`, 30);
  try { const n = await Modelo.carrega(id, undefined, qual.q.aniso); n.detalhe(qual.q.jogador); n.pinta(corDe(id)); if (!previa) { fam?.guarda(); fam?.desfaz(); } jog.salva(); modelo.raiz.removeFromParent(); const velho = modelo; modelo = jogo.modelo = n; cena.add(n.raiz); anim = jogo.anim = new Animador(n); ctl.troca(n, anim); jog.trocou(); ctl.poe(ctl.e.x, ctl.e.z, ctl.e.rumo); ligaAnim(); velho.descarta(); resumo(); ui.garras(!!n.cfg.garras); if (!previa) { est.animal = id; ui.marcaAnimal?.(id); salva(); if (jogo.estado === 'jogando' || jogo.estado === 'pausado') { fam?.reune(); nasc.limpa(); jogo.nascer = jog.fase < 2; } } ui.aviso(MODELOS[id].nome); cam.pronta = false; diag?.trocouModelo(); } catch (e) { ui.aviso(e.message, 5); ui.marcaAnimal?.(modelo.id); } finally { jogo.trocando = false; }
}

// ------------------------------------------------------------------ eventos → som, partículas e ondas
function solo(x, z) { const h = alturaEm(x, z); if (h < 0.02) return 'agua'; if (h < 0.35) return praiaEm(x, z) > 0.5 ? 'areia' : 'lama'; return 'capim'; }
function ligaAnim() {
  anim.eventos.pisar = (l, x, z, f) => { const s = diag?.ativo ? 'areia' : solo(x, z); if (ctl.e.submerso > 0.5) { part.lodo(x, alturaEm(x, z), z, 3); return; } const pq = Math.min(1, jog.S); audio.passo(s, f * pq); if (s === 'agua') { const p = -alturaEm(x, z); if (p < 0.6 * pq) { agua.ondas?.gota(x, z, 0.16, -0.05 - 0.05 * f, 0.10 * f); for (let i = 0; i < 3 + 8 * f; i++) part.borrifo(x, z, ctl.e.vx * 0.5, ctl.e.vz * 0.5, 0.5 + f * 0.5); } } if (f > 0.8 && s !== 'agua') cam.treme(0.35 * pq * pq); };
  anim.eventos.estalo = () => { const T = anim.tresPontos.focinho, ag = T.y < 0.12 && ctl.meio !== 'terra' && !diag?.ativo; audio.mordida(ag && ctl.e.submerso < 0.5); cam.treme(1); if (ag) { if (ctl.e.submerso > 0.5) part.bolhas(T.x, T.y, T.z, 26, 0.2); else { part.respingo(T.x, T.z, 0.35); agua.ondas?.gota(T.x, T.z, 0.3, 0.16, 0.5); } } if (!diag?.ativo && jogo.estado === 'jogando') { const m = fauna.morde(jog); if (m) { cam.treme(1.3); vibra(25); } } };
  anim.eventos.garra = (l) => { cam.treme(0.8); if (diag?.ativo) return audio.garra(0.7); if (jogo.estado === 'jogando' && fauna.arranha(jog, l)) { cam.treme(1.3); vibra([18, 20, 18]); } };
  anim.eventos.rugido = () => { cam.treme(0.7 + 0.5 * Math.min(1, jog.S)); vibra([30, 20, 60, 20, 90]); if (diag?.ativo) audio.rugido(jog.comprimento, 0.8, 4); else fauna.rugido(jog); };
  anim.eventos.respirar = (f) => { if (ctl.meio !== 'mergulho' && jogo.estado !== 'menu') audio.respira(f); };
}
const vibra = (n) => { if (ent?.toque) try { navigator.vibrate?.(n); } catch {} };
const comArtigo = (c) => c.tipo === 'onca' ? 'Uma onça-pintada' : c.tipo === 'gigante' ? `Um ${c.nome}` : `Um ${c.nome}${c.dominante ? ' dominante' : c.alfa ? ' alfa' : ''}`, metros = (v) => v.toFixed(1).replace('.', ',') + ' m', quilos = (k) => (k < 1000 ? `${Math.max(1, Math.round(k))} kg` : `${(k / 1000).toFixed(1).replace('.', ',')} t`);
/** linha do menu: fase, tamanho e dias vividos do animal escolhido */
function resumo() { const v = est.vidas[est.animal] ?? { pts: 0, dias: 0 }, c = MODELOS[est.animal], p = porteDe(c, v.pts); ui.resumoVida(`Animal · ${FASES[p.fase].nome}, ${metros(c.comprimento * p.S)}, ${quilos(pesoDe(c, c.comprimento * p.S))}, ${v.dias ? `${v.dias} ${v.dias > 1 ? 'dias vividos' : 'dia vivido'}` : 'primeiro dia'}`); }
function ligaJogo() { // vida, missões e notícias da fauna
  jog.eventos = {
    ferido: (d, de) => { ui.dor(); audio.dor(); cam.treme(1.5); vibra([40, 30, 40]); },
    comeu: (p, h, pt) => { const g = `${h >= 1 ? ` · +${Math.round(h)} HP` : ''} · +${pt < 10 ? pt.toFixed(1).replace('.', ',') : Math.round(pt)} crescimento`; ui.aviso(engoleInteira(jog, p) ? `${p.nome} engolido${g}` : p.fora ? `Refeição completa${g}` : `Comendo ${p.tipo === 'croc' ? 'a carcaça' : `o ${p.nome}`}${g}`, 1.8); if (p.especie === 'mawsonia' && mis.prog('caca') >= 1) mis.soma('caca', 1); },
    capturou: (b, guarda) => { cam.treme(0.8); vibra(25); if (guarda) ui.aviso(`${b.nome} na boca: coma ou leve para o filhote`, 3); if (b.especie === 'mawsonia') mis.soma('caca', 1, true); },
    cresceu: (f) => { const F = FASES[f], m = 20 + 10 * f; audio.cresceu(); vibra([30, 40, 30, 40, 90]); est.moedas += m; ui.premio(`Nova fase: ${F.nome}`, F.dica, m, 7); ui.moedas(est.moedas, true); salva(); },
    derrota: (de) => { ctl.e.morto = 1; audio.derrota(); ent.solta(); visao.alterna(false); ui.visao(false); jogo.tDerrota = 3.6; jogo.algoz = de; fam.guarda(); if (jog.grupo) for (const c of [...jog.grupo.membros]) if (!c.def.familia) { c.grupo = null; jog.grupo.membros = jog.grupo.membros.filter((m) => m !== c); if (c.vivo) c.muda('patrulha'); } for (const c of fauna.npcs) if (c.alvo === jog && c.grupo !== jog.grupo) c.muda('vitoria'); },
  };
  jog.notado = (c, bote) => { if (bote) { ui.aviso(`${comArtigo(c)} deu o bote! Fuja, esconda-se ou vá para o raso`, 3.4); audio.preparaMordida(); vibra([60, 40, 60]); } else { ui.aviso('Algo se aproxima em silêncio…', 3.4); vibra(30); } };
  tempo.eventos = {
    amanhece: () => { const v = jog.v, t = est.terr.length; v.dias++; tempo.dia = v.dias + 1; if (jogo.viuAnoitecer && jog.vivo) mis.soma('noite', 1); jogo.viuAnoitecer = false; if (t) { est.moedas += 10 * t; ui.moedas(est.moedas, true); } tempoDeNinho(); clima.novoDia(tempo.dia); vulcao.novoDia(tempo.dia, 6); if (fauna.epoca) audio.cresceu(); ui.premio(`Dia ${tempo.dia} · ${clima.nome}`, fauna.epoca ? (jog.fase >= 4 ? 'Ruja para chamar uma fêmea' : 'Os adultos rugem mais e fazem ninhos') : t ? `Seus territórios renderam ${10 * t} moedas` : 'O sol nasceu', t ? 10 * t : 0, 3.6); salva(); },
    anoitece: () => { jogo.viuAnoitecer = true; ui.premio('Anoiteceu', ent.toque ? 'A noite é muito escura. Toque em Noturna para enxergar.' : 'A noite é muito escura. Aperte N para enxergar.', 0, 5); },
  };
  fauna.eventos = {
    ameaca: (c, a) => { if (a === jog) ui.aviso(c.dono ? `${comArtigo(c)} avisa: esta água tem dono. Afaste-se devagar` : `${comArtigo(c)} quer espaço. Afaste-se`, 4); },
    abate: (p, at) => { if (at !== jog) return; ui.aviso(`${p.nome} abatido · chegue perto e use Comer`, 3.4); if (p.especie === 'mawsonia') mis.soma('caca', 1, true); },
    derrota: (c, de, morte) => { if (de === jog) { ui.premio(morte ? `${c.nome} abatido` : `${c.nome} recuou`, morte ? 'O corpo serve de alimento: chegue perto e use Comer' : c.dominante ? 'O dominante perdeu o território' : 'Você venceu a disputa', 0, 3.4); if (c.dominante) mis.soma('duelo', 1); } else if (de?.tipo === 'onca') { if (jog_d(c) < 45) ui.aviso(morte ? `Uma onça-pintada abateu ${comArtigo(c).replace(/^U/, 'u')}` : `${comArtigo(c)} fugiu de uma onça-pintada`, 3); } else if (de && Math.min(jog_d(c), jog_d(de)) < 45) ui.aviso(`${de.nome}${de.dominante ? ' dominante' : ''} venceu a disputa por território`, 3); },
    entregou: (c, b, de) => {
      if (de === jog) { ui.premio('Filhote alimentado', `${b.nome} entregue ao filhote de ${c.nome}`, 0, 3); audio.moeda(2); mis.soma('alimentar', 1); }
      else if (c === jog) { ui.premio('Trouxeram comida', `Um ${de.nome} adulto largou ${b.nome} para você. Use Comer.`, 0, 4.5); vibra([20, 30, 20]); }
      else if (jog_d(c) < 30) ui.aviso(`Um ${de.nome} alimentou o filhote`, 2.6);
    },
    tubarao: (g, a) => { if (a !== jog || jogo._tb > fauna.t) return; jogo._tb = fauna.t + 60; ui.premio('Tubarão-amarelo', 'Ele sentiu você. Saia da água funda ou prepare-se para lutar', 0, 5); vibra([60, 40, 60, 40, 120]); audio.ronco(0.5); },
    gigante: (g, de) => {
      const meu = de === jog || (de?.grupo && de.grupo === jog.grupo) || g.danoJog > 0.35 * g.hpMax; if (!meu) { if (jog_d(g) < 60) ui.aviso(`${de ? comArtigo(de) : 'Algo'} abateu um ${g.nome}`, 3.4); return; }
      if (g.especie === 'tubarao') { est.moedas += 1000; ui.moedas(est.moedas, true); audio.missao(); setTimeout(() => audio.moeda(12), 500); vibra([80, 40, 80, 40, 80, 40, 260]); ui.premio('Tubarão-amarelo derrotado!', 'Você venceu o senhor do mar', 1000, 9); mis.soma('tubarao', 1); salva(); }
      else { ui.premio('Dangion abatido', 'Carne para vários dias: chegue perto e use Comer', 0, 5); mis.soma('dangion', 1); } },
    oncaEspreita: (o, d) => { if (jogo._oe > fauna.t) return; jogo._oe = fauna.t + 45; ui.aviso('Algo se move na mata… você está sendo observado', 4); vibra(30); },
    casalOnca: (a) => { if (jog_d(a) < 60) ui.aviso('Duas onças-pintadas formaram um casal', 3.4); },
    tocaNova: (t) => { if (jog_d(t) < 80) ui.aviso('Um casal de onças fez uma toca por perto', 3.6); },
    nasceuOnca: (t, o) => { if (t.meu) return; if (jog_d(o) < 60) ui.premio('Nasceu um filhote de onça', 'A mãe cuida dele e o pai sai para caçar', 0, 4.5); },
    oncaAtaca: () => { ui.aviso('Onça-pintada! Corra para a água funda', 3.2); vibra([40, 30, 60]); audio.preparaMordida(); },
    oncaAbatida: (o, de) => { if (de === jog) { ui.premio('Onça-pintada abatida', 'O corpo serve de alimento: chegue perto e use Comer', 0, 5); mis.soma('onca', 1); } else if (jog_d(o) < 45 && de) ui.aviso(`${comArtigo(de)} abateu uma onça-pintada`, 3); },
    protegeu: (b, de, n) => { ui.premio(n > 1 ? `${n} ${b.nome}s vieram proteger você` : `${comArtigo(b)} veio proteger você`, `Eles avançam sobre ${comArtigo(de).replace(/^U/, 'u')}`, 0, 4); },
    adotou: (b) => { ui.premio('Você foi adotado', `Um ${b.nome} ${b.alfa ? 'alfa' : FASES[b.fase].nome.toLowerCase()} vai caçar e trazer comida para você`, 0, 5); audio.cresceu(); },
    alianca: (b, minha) => { if (!minha) { if (jog_d(b) < 60) ui.aviso(`O grupo do ${b.nome} fez uma aliança com outro grupo`, 3.4); return; } ui.premio('Aliança formada', `O grupo do ${b.nome} alfa agora ajuda o seu`, 0, 4.5); audio.cresceu(); },
    ninhoNpc: (n, L) => { if (jog_d(n) < 60) ui.aviso(`Um grupo de ${L.nome} está fazendo um ninho por perto`, 3.4); },
    ninhoComida: (n, b, v, de) => { if (de === jog || (n.meu && jog_d(n) < 60)) ui.aviso(`${b.nome} no ninho: +${Math.round(v * 100)}%${de === jog ? '' : ', trazido pelo seu par'}`, 3); if (de === jog) audio.moeda(2); },
    chocando: (n) => { if (n.meu) ui.premio('Os ovos estão abrindo', 'Fique por perto', 0, 4); else if (jog_d(n) < 40) ui.aviso('Os ovos de um ninho estão abrindo', 3); },
    nasceu: (n, c) => { if (n.meu) { est.moedas += 40; ui.moedas(est.moedas, true); ui.premio('Nasceu um filhote', `Seu grupo agora tem ${jog.grupo?.membros.length ?? 1} ${(jog.grupo?.membros.length ?? 1) > 1 ? 'membros' : 'membro'}. Cace e leve comida na boca para ele crescer.`, 40, 6.5); audio.cresceu(); vibra([20, 30, 20, 30, 80]); mis.soma('ninhada', 100, true); fam.guarda(); salva(); } else if (jog_d(c) < 40) ui.aviso(`Nasceu um filhote de ${c.nome}`, 3); if (jog_d(c) < 40) setTimeout(() => audio.rugido(c.comprimento, 0.6, 3, 0, true), 700); },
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
    rugiu: (c, d) => { cam.treme(clamp(1.1 - d / 45, 0.2, 1)); if (c.dominante || c.alfa) ui.aviso(`${comArtigo(c)} rugiu por perto`, 2.4); },
    intimidou: (c) => ui.aviso(`${c.nome} recuou com o seu rugido`, 2.2),
    queimou: () => { ui.aviso('Lava! Saia daí', 2); vibra([80, 30, 80]); audio.dor(); },
    seguidor: (c, n) => { ui.premio(n === 1 ? 'Você agora é um alfa' : `Grupo com ${n} seguidores`, `Um ${c.nome} passou a seguir você`, 0, 3.4); audio.cresceu(); },
    socorro: (n) => ui.aviso(n > 1 ? `${n} adultos da sua espécie vieram proteger você` : 'Um adulto da sua espécie veio proteger você', 3.2),
    conquista: (T) => { if (jog.fase >= 3 && !est.terr.includes(T.i)) { est.terr.push(T.i); salva(); setTimeout(() => ui.premio('Território conquistado', `${T.nome} agora é seu: 10 moedas por dia`, 0, 4.5), 3300); } },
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
    lugar: (T) => ui.premio(T.nome, 'Água reconhecida', 0, 2.6), bioma: (b, novo) => { if (novo) ui.premio(b, { 'Floresta Amazônica': 'Mata alta e água preta: território das onças', 'Caatinga': 'Chão seco, lajedos e açudes', 'Litoral': 'Dunas, coqueiros e mar aberto', 'Cerrado': 'Chapadas, veredas e terra vermelha', 'Manguezal': 'Canais de maré e raízes na lama', 'Pantanal': 'Rios, lagoas e campos alagados', 'Serra das Araucárias': 'Montanhas, pinhais, lagoas frias e geada', 'Terras de Gargantula': 'Cinza, rocha negra e a Lagoa Fervente' }[b], 0, 4); else ui.aviso(b, 2.6); }, mudou: () => ui.moedas(est.moedas),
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
const jog_d = (c) => Math.hypot(c.e.x - ctl.e.x, c.e.z - ctl.e.z); // no dia de onça, ctl.e acompanha a onça
function renasce() { ui.mostra('derrota', false); jog.recomeca(); const P = nasc.pais, orfao = jog.fase < 2 && !(P?.pai.vivo && P?.mae.vivo); ctl.carrega = 1; ctl.poe(inicio.x, inicio.z, inicio.rumo); ctl.oxigenio = 1; ctl.exausto = false; jog.restaura(); anim.mo = 0; cam.muda(0, inicio.rumo); cam.alinha(inicio.rumo); jogo.tDerrota = 0; jog.submisso = 14; jogo.viuAnoitecer = false; resumo(); for (const c of fauna.npcs) if (c.alvo === jog) c.muda('patrulha'); jogo.estado = 'jogando'; ent.ativo = true; audio.pausa(false); if (orfao) nasc.reencontra(); }
// ---- loja de skins: o próprio animal, na praia inicial, serve de vitrine
const ADULTO = { S: 1, robusto: 0, infantil: 0 };
function abreLoja() {
  if (nasc.ativo) nasc.pula(); fam.guarda(); fam.desfaz(); jog.boca.larga(); jog.boca.para(); const de = jogo.estado; if (de === 'jogando') pausaJogo(false); const e = ctl.e, L = (jogo.loja = { de: de === 'menu' ? 'menu' : 'pausado', animal: est.animal, onde: { x: e.x, z: e.z, rumo: e.rumo }, ox: ctl.oxigenio, hora: tempo.h, especie: SKINS[modelo.id] ? modelo.id : 'asiatico', vendo: null, msg: '' });
  ui.mostra('pausa', false); ui.mostra('menu', false); ui.mostra('hud', false); ui.mostra('loja', true); jogo.estado = 'loja'; jog.imune = true; jog.mostra(ADULTO); tempo.define(9.4); visao.alterna(false); ui.visao(false); ctl.poe(inicio.x, inicio.z, inicio.rumo); cam.modo = 0; cam.lateral = innerWidth > innerHeight ? 1.7 : 0; cam.alinha(inicio.rumo + 2.2); cam.pitch = 0.16; cam.dist = 5; audio.pausa(false); especieLoja(L.especie);
}
async function especieLoja(id) { const L = jogo.loja; L.especie = id; L.vendo = corDe(id); L.msg = ''; pintaLoja(); if (modelo.id !== id) { while (jogo.trocando) await pausa(); await trocaAnimal(id, true); if (jogo.loja !== L) return; ctl.poe(inicio.x, inicio.z, inicio.rumo); if (L.especie !== id) return especieLoja(L.especie); } pintaLoja(); }
function pintaLoja() {
  cam.dist = 3.4 + 0.42 * MODELOS[modelo.id].comprimento; const L = jogo.loja, S = est.skins, nome = (s) => SKINS[L.especie].cores.find((c) => c.id === s)?.nome ?? 'Cor natural'; if (modelo.id === L.especie) modelo.pinta(L.vendo);
  const usa = (s) => { if (s) S.uso[L.especie] = s; else delete S.uso[L.especie]; L.vendo = s; if (est.animal !== L.especie) { est.animal = L.especie; ui.marcaAnimal?.(L.especie); } salva(); };
  ui.loja({ especie: L.especie, vendo: L.vendo, moedas: est.moedas, compradas: S.compradas, uso: S.uso, msg: L.msg }, {
    especie: (id) => { if (id !== L.especie) especieLoja(id); }, ve: (s) => { L.vendo = s; L.msg = ''; pintaLoja(); },
    usa: (s) => { usa(s); L.msg = `${nome(s)} em uso no ${MODELOS[L.especie].nome}.`; pintaLoja(); },
    compra: (s) => { const k = `${L.especie}:${s}`, preco = precoDe(SKINS[L.especie].cores.find((c) => c.id === s)); if (est.moedas < preco || S.compradas.includes(k)) return; est.moedas -= preco; S.compradas.push(k); usa(s); ui.moedas(est.moedas); audio.inicia(); audio.moeda(4); vibra([15, 30, 15]); L.msg = `${nome(s)} desbloqueada e em uso.`; pintaLoja(); },
  });
}
async function fechaLoja() {
  const L = jogo.loja; if (!L) return; jogo.loja = null; ui.mostra('loja', false); if (modelo.id !== est.animal) { while (jogo.trocando) await pausa(); await trocaAnimal(est.animal); } modelo.pinta(corDe(modelo.id)); jog.mostra(null); tempo.define(L.hora);
  if (L.de === 'menu') return vaiMenu(); cam.lateral = 0; ctl.poe(L.onde.x, L.onde.z, L.onde.rumo); ctl.oxigenio = L.ox; if (L.animal !== est.animal) { nasc.limpa(); jogo.nascer = jog.fase < 2; } cam.muda(0, L.onde.rumo); cam.alinha(L.onde.rumo); jogo.sombraForcada = true; fam.reune(); ui.mostra('hud', true); jogo.estado = 'jogando'; ent.ativo = true; jog.imune = false; jog.submisso = 5; pausaJogo();
}
function abreMapa() {
  const foi = jogo.estado === 'jogando'; if (foi) { jogo.soConfig = true; pausaJogo(false); } ui.abre('mapa'); const m = mis.atual, a = m && mis.rumo(jog, fauna), perto = (c) => c.vivo && jog_d(c) < 60;
  mapa.abre({ eu: ctl.e, toca: inicio, alvo: a, aguas: fauna.donos().map((o) => ({ T: o.T, dono: o.dono?.nome, alfa: o.alfa?.nome, meu: est.terr.includes(o.i) && !o.dono })), erupcao: vulcao.ativo, ninhos: fauna.ninhos.L.filter((n) => n.meu || mapa.viu(n.e.x, n.e.z)).map((n) => ({ x: n.e.x, z: n.e.z, meu: n.meu, p: n.p })), aliados: fauna.npcs.filter((c) => c.vivo && c.grupo !== jog.grupo && fauna.amigos(c, jog)).map((c) => c.e), grupo: (jog.grupo?.membros ?? []).map((c) => c.e), perto: fauna.npcs.filter((c) => perto(c) && c.grupo !== (jog.grupo ?? 0)).map((c) => ({ x: c.e.x, z: c.e.z, cor: c.dominante ? '#f0a050' : c.alfa ? '#8fd6c2' : '#c9b98a' })) });
  ui.previsao(Array.from({ length: 5 }, (_, i) => { const d = tempo.dia + i, t = i ? tempoDoDia(d) : clima.tipo; return { dia: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : `Dia ${d}`, tipo: t, nome: TEMPOS[t].nome, graus: TEMPOS[t].graus, erupcao: temErupcao(d) }; }), VULCAO.nome);
  document.querySelector('#mp-info').textContent = `${tempo.texto} · Dia ${tempo.dia} · ${jog.faseNome}, ${metros(jog.comprimento)} e ${quilos(pesoDe(jog.m.cfg, jog.comprimento))} · ${Math.round(mapa.explorado * 100)}% explorado`;
}
function abreMissoes() { const foi = jogo.estado === 'jogando'; if (foi) { jogo.soConfig = true; pausaJogo(false); } const mostra = () => ui.listaMissoes(MISSOES, mis, (id) => { mis.segue(id); mostra(); }); mostra(); ui.abre('missoes'); }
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

// ------------------------------------------------------------------ um dia como onça (experimental)
function ligaOnca() {
  dia.eventos = {
    ferido: (d, de) => { ui.dor(); audio.dor(); cam.treme(1.4); vibra([40, 30, 40]); if (de && !(jogo._fo > fauna.t)) { jogo._fo = fauna.t + 9; ui.aviso(`${comArtigo(de)} acertou você. Suba na mata ou revide`, 3); } },
    apanhou: (b) => { ui.aviso(`${b.nome} na boca: leve para a toca ou use Comer`, 3.4); vibra(25); }, comeu: () => ui.aviso('Você comeu e recuperou as forças', 2.6), dica: (t) => ui.aviso(t, 3.4),
    nasceu: () => { est.moedas += 300; ui.moedas(est.moedas, true); audio.missao(); vibra([20, 30, 20, 30, 80]); ui.premio('Nasceu o seu filhote', 'A toca chegou a 100% antes do anoitecer', 300, 7); salva(); },
    morreu: (de) => { ent.solta(); audio.derrota(); setTimeout(() => fimDaOnca(`${de ? comArtigo(de) : 'O calor da mata'} foi mais forte que você.`, false), 3000); }, fim: () => fimDaOnca('A noite caiu e o dia de onça terminou.', true),
  };
}
function jogaOnca() {
  audio.inicia(); telaCheia(); fam.guarda(); fam.desfaz(); jog.boca.larga(); jog.boca.para(); tempo.define(INICIO_ONCA); tempo.dia = 1; clima.define('sol', true); vulcao.para(); if (!dia.comeca()) return ui.aviso('Não achei uma mata boa para a toca. Tente de novo.', 4);
  jog.imune = true; jog.fantasma = true; modelo.raiz.visible = false; ui.mostra('menu', false); ui.mostra('hud', true); ui.modoOnca(true); jogo.estado = 'jogando'; ent.ativo = true; cam.lateral = 0; cam.muda(0, dia.o.e.rumo); cam.alinha(dia.o.e.rumo); cam.pitch = 0.2; ui.orientacao(true); ui.premio('Um dia como onça', 'Cace e leve comida para a toca até 100% antes do anoitecer', 0, 7); setTimeout(() => { if (dia.ativo) ui.dica('Agache para chegar perto sem ser visto e use Pular para atacar', 8); }, 7500);
}
function saiOnca() { if (!dia?.ativo) return; dia.termina(); jog.fantasma = false; modelo.raiz.visible = true; ui.modoOnca(false); }
function fimDaOnca(motivo, completo) {
  if (!dia.ativo) return; const c = dia.cont, p = Math.floor((dia.toca?.p ?? 0) * 100), n = dia.nasceu, m = 10 * c.presas + 15 * c.entregas + (completo ? 60 : 0); est.moedas += m; est.diaOnca = { vezes: (est.diaOnca?.vezes ?? 0) + 1, melhor: Math.max(est.diaOnca?.melhor ?? 0, p) }; if (completo) mis.soma('diaonca', 1); salva(); ent.ativo = false; if (document.pointerLockElement) document.exitPointerLock();
  jogo.estado = 'derrota'; ui.fimOnca({ motivo, linhas: [['Presas caçadas', c.presas], ['Entregas na toca', c.entregas], ['Toca alimentada', `${p}%`], ['Filhote', n ? 'nasceu' : 'ainda não'], ['Moedas', `+${m + (n ? 300 : 0)}`]] }); ui.moedas(est.moedas);
}
function passoOnca(dt, E) {
  const n = Math.max(1, Math.ceil(dt / 0.034)), o = dia.o; if (E.mergulhar && !dia._m) dia.agachar(!o.agachaH); dia._m = E.mergulhar; if (E.subir && !dia._s) dia.pular(); dia._s = E.subir; dia.comanda(dt, E, cam.yaw); tempo.atualiza(dt); clima.atualiza(dt); vulcao.atualiza(dt, true); cam.atualiza(dt, dia.ctl, E, innerWidth < innerHeight ? 1.45 : 1); if (jogo.camFixa) fixa(); for (let i = 0; i < 1; i++) fauna.atualiza(dt, cam.cam, cam.submersa); if (!dia.ativo) return; dia.depois(dt); mapa.anda(dt, o.e.x, o.e.z, 40);
  { const T = o.anim.tresPontos; let i = 0; for (const [k, r] of [['focinho', 0.2], ['cabeca', 0.3], ['peito', 0.42], ['meio', 0.42], ['quadril', 0.42], ['caudaMeio', 0.2], ['ponta', 0.15]]) U.uCroc.value[i++].set(T[k].x, T[k].y - 0.25, T[k].z, r); if (o.e.nadar && agua.ondas) agua.ondas.corpo('onca', T.peito.x, T.peito.z, 0.28, 0.10, 0.10 * suave(0.3, 1.4, o.e.vel)); }
  ambiente(dt, dia.ctl.e, 0); renderiza(dt); ui.hud(dt, dia.ctl, qual.fps, est.fps); ui.vida(o); ui.placas(fauna.placas); alerta(dt, o); if ((tH -= dt) > 0) return; tH = 0.12; ui.corpo(dia.painel, tempo); ui.tempo(clima); ui.acao(dia.acao(), !!o.carne_); const q = dia.rumo(), t = dia.toca; ui.missao({ nome: o.carne_ ? 'Leve a comida para a toca' : dia.nasceu ? 'Proteja a sua cria' : 'Cace para a toca', meta: 100, un: '%', texto: '' }, Math.floor(t.p * 100), q, q ? anguloCurto(cam.yawS - Math.atan2(q.x - o.e.x, q.z - o.e.z)) : 0);
}

// ------------------------------------------------------------------ interface
function ligaInterface(det) {
  ui.escolhas(est, { animal: trocaAnimal, qualidade: (id) => { ui.aviso('Aplicando qualidade…', 1.5); setTimeout(() => { aplicaQualidade(id); salva(); info(); }, 30); }, ajuste: (k, v) => { est[k] = v; if (k === 'auto') { qual.auto = v; if (!v) qual.define(qual.id); } else if (k === 'vol') audio.volume(v); else if (k === 'amb') audio.volumeAmbiente(v); else if (k === 'sens') ent.sens = v; else if (k === 'inv') ent.inverterY = v; salva(); } });
  ligaJogo(); const info = () => ui.info(`${VERSAO} · ${det.nome || 'GPU não informada'} · ${qual.larg}×${qual.alt} px`); info();
  qual.aoRebaixar = (id) => { aplicaQualidade(id); ui.marcaQualidade(id); ui.aviso(`Qualidade ajustada para ${QUALIDADES[id].nome} para manter a fluidez`, 4); salva(); };
  Object.assign(ui.cb, {
    jogar: joga, pulaCena: () => nasc.pula(), onca: jogaOnca, fimOnca: () => { ui.mostra('fim-onca', false); vaiMenu(); }, mapa: abreMapa, novaVida: () => { fam.desfaz(); jog.novaVida(); if (jogo.estado === 'pausado') { fam.reune(); jogo.nascer = true; } resumo(); ui.aviso(`${MODELOS[modelo.id].nome}: nova vida de filhote`, 3); }, loja: abreLoja, fechaLoja, missoes: abreMissoes, renascer: renasce, pausa: pausaJogo, continuar: retoma, config: () => { if (jogo.estado === 'jogando') { jogo.soConfig = true; pausaJogo(false); } info(); ui.abre('config'); }, controles: () => ui.abre('ajuda'), menu: () => { ui.mostra('derrota', false); ui.fecha('pausa'); vaiMenu(); }, diag: () => { ui.fecha('pausa'); entraDiag(); }, interface: () => { ui.alternaUI(); if (ui.visivel && cam.def.cinema) { cam.muda(0, ctl.e.rumo); jogo.uiCinema = false; } }, ocultar: () => { retoma(); if (ui.visivel) ui.alternaUI(); },
    reposicionar: () => { ctl.poe(inicio.x, inicio.z, inicio.rumo); ctl.oxigenio = 1; cam.muda(0, inicio.rumo); cam.alinha(inicio.rumo); retoma(); },
    fechou: () => { if (jogo.soConfig && !ui.aberto().length && jogo.estado === 'pausado') { jogo.soConfig = false; retoma(); } },
  });
  Object.assign(ent.acoes, {
    garra: () => { if (dia.ativo) return dia.pular(); if (!jog.vivo || !modelo.cfg.garras) return; if (jog.boca.ocupada) return ui.aviso('Termine com a presa antes de atacar', 1.6); if (ctl.garra(fauna.mira(jog, 3.2))) audio.preparaMordida(); },
    missoes: abreMissoes, mapa: abreMapa, rugir: () => { if (dia.ativo) return dia.rugir(); if (!jog.vivo) return; if (jog.boca.ocupada) return ui.aviso(jog.boca.carga ? 'Com a boca ocupada não dá para rugir' : 'Termine de comer para rugir', 1.8); if (ctl.rugir()) audio.preparaMordida(); }, acao: () => { if (jogo.estado === 'jogando') { if (dia.ativo) dia.faz(); else fam.faz(); tH = 0; } }, visao: () => { const l = visao.alterna(); ui.visao(l); audio.tubo(l); if (l && tempo.escuro < 0.3) ui.aviso('A visão noturna estoura com a luz do dia', 2.6); }, morder: () => { if (dia.ativo) return dia.morder(); if (!jog.vivo) return; const c = oQueComer(); if (c) { jog.guarda = true; jog.boca.come(c); tH = 0; } else if (!jog.boca.ocupada && ctl.morder(fauna.mira(jog))) audio.preparaMordida(); }, camera: () => { const d = cam.muda(undefined, dia.ativo ? dia.o.e.rumo : ctl.e.rumo); ui.aviso(`Câmera: ${d.nome}`, 1.6); if (d.cinema && ui.visivel) { ui.alternaUI(); jogo.uiCinema = true; } else if (!d.cinema && jogo.uiCinema && !ui.visivel) { ui.alternaUI(); jogo.uiCinema = false; } }, interface: () => { ui.alternaUI(); jogo.uiCinema = false; },
    pausa: () => { if (jogo.estado === 'loja') return fechaLoja(); if (diag.ativo) return diag.fecha(); const a = ui.aberto(); if (a.length && a.at(-1) !== 'pausa') return ui.fecha(a.at(-1)); if (jogo.estado === 'jogando') pausaJogo(); else if (jogo.estado === 'pausado') retoma(); }, destravou: () => { if (jogo.estado === 'jogando') pausaJogo(); },
  });
  addEventListener('beforeunload', (e) => { if (jogo.estado === 'jogando' && !det.movel) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { salva(); if (jogo.estado === 'jogando') pausaJogo(); audio.pausa(true); } else audio.pausa(jogo.estado === 'pausado'); });
}
/** o botão principal come quando há comida na boca ou ao alcance e nenhuma briga por perto */
function oQueComer() { const B = jog.boca; if (!B || B.prato || anim.comendo) return null; if (B.carga) return B.carga; if (jog.combate > 0 && jog.ultimo?.vivo && jog.ultimo.distancia(jog) < 7) return null; return fauna.comida(jog); }
async function telaCheia() { if (!matchMedia('(pointer: coarse)').matches) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {} try { await screen.orientation?.lock?.('landscape'); } catch {} try { jogo.wl = await navigator.wakeLock?.request('screen'); } catch {} }
function joga() { audio.inicia(); telaCheia(); ui.mostra('menu', false); ui.mostra('hud', true); ui.garras(!!modelo.cfg.garras); jogo.estado = 'jogando'; jog.imune = false; jog.submisso = jog.fase < 2 ? 22 : 8; tempo.dia = jog.v.dias + 1; tempoDeNinho(); clima.define(tempoDoDia(tempo.dia), true); vulcao.novoDia(tempo.dia, tempo.h); fam.reune(); tempo.define(6); jogo.viuAnoitecer = false; ent.ativo = true; cam.lateral = 0; cam.muda(0, ctl.e.rumo); cam.pitch = 0.24; ui.orientacao(true); if (berco()) { jogo.dica1 = true; return; } if (!jogo.dica1) { jogo.dica1 = true; ui.dica(ent.toque ? 'Analógico para andar, arraste à direita para olhar' : 'WASD para andar, mouse para olhar, clique para morder', 7); setTimeout(() => { if (jogo.estado === 'jogando') ui.dica(FASES[jog.fase].dica, 7); }, 8500); } }
function pausaJogo(janela = true) { if (jogo.estado !== 'jogando') return; jogo.estado = 'pausado'; ent.ativo = false; ent.solta(); if (document.pointerLockElement) document.exitPointerLock(); audio.pausa(true); if (janela !== false) ui.abre('pausa'); }
function retoma() { document.querySelectorAll('.modal').forEach((m) => m.classList.add('oculto')); jogo.soConfig = false; if (jogo.estado === 'pausado') { jogo.estado = 'jogando'; ent.ativo = !nasc?.ativo; audio.pausa(false); if (jogo.nascer) { jogo.nascer = false; ctl.poe(inicio.x, inicio.z, inicio.rumo); berco(); } } }
function vaiMenu() { saiOnca(); nasc?.limpa(); ui.cena(false); clima.define('sol', true); vulcao.para(); if (jog && !jog.vivo) jog.recomeca(); if (fam) { if (jogo.estado === 'pausado' || jogo.estado === 'jogando' || jogo.estado === 'derrota') fam.guarda(); fam.desfaz(); jog.boca.larga(); jog.boca.para(); ctl.carrega = 1; } salva(); jogo.estado = 'menu'; visao.alterna(false); ui.visao(false); tempo.define(6.35); if (jog.grupo) fauna.dissolve(jog.grupo); resumo(); ent.ativo = false; ent.solta(); if (!ui.visivel) ui.alternaUI(); ui.mostra('hud', false); ui.mostra('menu', true); ui.orientacao(false); audio.pausa(false); ctl.poe(inicio.x, inicio.z, inicio.rumo); jog.restaura(); jog.imune = true; jogo.tDerrota = 0; anim.mo = 0; ui.moedas(est.moedas); cam.modo = 0; cam.alinha(ctl.e.rumo + 2.5); cam.pitch = 0.09; cam.dist = 5.2; cam.lateral = innerWidth > innerHeight ? 1.25 * Math.max(0.3, Math.min(1.7, jog.comprimento / 4.6)) : 0; jogo.giroMenu = 0; }
function entraDiag() { cam.lateral = 0; audio.inicia(); jogo.estado = 'diagnostico'; ui.mostra('menu', false); ui.mostra('hud', false); ui.orientacao(true); ent.ativo = true; diag.abre(); }
jogo.acoes = { jogaOnca, abreMapa, abreLoja, fechaLoja, renasce, abreMissoes, joga, pausaJogo, retoma, vaiMenu, entraDiag, trocaAnimal, aplicaQualidade };

// ------------------------------------------------------------------ laço principal
const vazio = { mx: 0, my: 0, correr: false, mergulhar: false, subir: false, dx: 0, dy: 0, zoom: 0 }, dirC = new THREE.Vector3();
function quadro(dt) { qual.mede(dt); passo(dt); }
function passo(dt, primeira) {
  const es = jogo.estado; if (es === 'pausado' || es === 'derrota') { renderiza(0); return; } const E = jogo.entradaTeste ? { ...vazio, ...jogo.entradaTeste } : ent?.ativo ? ent.le() : { ...vazio };
  U.uTempo.value += dt; U.uTempoV.value += dt * (0.55 + 0.45 * U.uVento.value); if (diag?.ativo) { diag.atualiza(dt, E); renderiza(dt); return; }
  if (dia?.ativo && es === 'jogando') return passoOnca(dt, E);
  if (nasc?.ativo && es === 'jogando') { nasc.passo(dt); clima.atualiza(dt); vulcao.atualiza(dt, false); fauna.atualiza(dt, cam.cam, false); ambiente(dt, ctl.e, 0); renderiza(dt); return; }
  if (!jog.vivo) { Object.assign(E, vazio, { dx: E.dx, dy: E.dy }); ctl.e.morto = 1; if (jogo.tDerrota > 0 && (jogo.tDerrota -= dt) <= 0) { const q = jogo.algoz; jogo.estado = 'derrota'; ent.ativo = false; if (document.pointerLockElement) document.exitPointerLock(); ui.derrota(`${q ? `${comArtigo(q)} de ${metros(q.comprimento)} foi mais forte.` : 'A fome venceu.'} Você volta como ${jog.faseNome.toLowerCase()}, sem o que tinha juntado nesta fase. Moedas, skins e missões continuam.`); } }
  if (es === 'menu' || es === 'loja' || primeira) { E.mx = E.my = 0; cam.livre = 9; E.dx = -dt * (es === 'loja' ? 0.16 : 0.05); }
  if (jog.boca?.prato && Math.hypot(E.mx, E.my) > 0.35 && jog.boca.parvel) jog.boca.para(); // andar interrompe a refeição
  // física em passos ≤ 1/30 s para manter estabilidade em quadros lentos
  const n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n, def = cam.def; const ref = def.frente || def.cinema ? ctl.e.rumo : cam.yaw; for (let i = 0; i < n; i++) ctl.atualiza(h, E, ref, cam.pitch - 0.24);
  if (es === 'jogando' && jog.vivo) { tempo.atualiza(dt); clima.atualiza(dt); } vulcao.atualiza(dt, es === 'jogando'); cam.atualiza(dt, ctl, E, innerWidth < innerHeight ? 1.45 : 1); if (jogo.camFixa) fixa(); jog.atualiza(dt, ctl, tempo, es === 'jogando'); jog.submisso = Math.max(0, jog.submisso - dt); if (es !== 'loja') fauna.atualiza(dt, cam.cam, cam.submersa); if (es === 'jogando') { nasc.atualiza(dt); fam.atualiza(dt); mis.atualiza(dt, jog, ctl, fauna); mapa.anda(dt, ctl.e.x, ctl.e.z, tempo.escuro > 0.6 && !visao.ligada ? 26 : 40); }
  efeitos(dt); renderiza(dt); ui.hud(dt, ctl, qual.fps, est.fps); if (es === 'jogando') hudJogo(dt);
}

/** câmera parada em um ponto, usada nos testes e capturas */
function fixa() { const [x, y, z, yaw, pit, fov] = jogo.camFixa, c = cam.cam; c.fov = fov; c.updateProjectionMatrix(); c.position.set(x, y, z); cam.pos.set(x, y, z); c.lookAt(x + Math.sin(yaw) * Math.cos(pit), y + Math.sin(pit), z + Math.cos(yaw) * Math.cos(pit)); c.updateMatrixWorld(); cam.submersa = y < 0; }

let tH = 0, tCor = 0;
/** aviso de quem está de olho no jogador; na perseguição o coração dispara e a lente abre */
function alerta(dt, quem = jog) { const A = fauna.justica.atencao(dt, quem), q = A.de?.e; ui.atencao(A, q ? anguloCurto(cam.yawS - Math.atan2(q.x - quem.e.x, q.z - quem.e.z)) : 0); const p = A.nivel === 3 ? 1 : A.nivel === 2 ? 0.25 : 0; cam.tensao = lerp(cam.tensao ?? 0, p, 1 - Math.exp(-(p > (cam.tensao ?? 0) ? 3 : 0.7) * dt)); if (cam.tensao > 0.5 && (tCor -= dt) < 0) { tCor = lerp(0.95, 0.52, clamp(1.4 - A.d / 18, 0, 1)); audio.coracao(0.5 * cam.tensao); } }
function hudJogo(dt) { ui.vida(jog); ui.placas(fauna.placas); alerta(dt); { const g = fauna.gigantes.find((g) => g.especie === 'tubarao' && g.vivo && ((g.alvo === jog && g.estado !== 'patrulha') || (g.danoJog > 0 && g.tHit < 20)) && jog_d(g) < 95); ui.chefe(g ?? null); } tH -= dt; if (tH > 0) return; tH = 0.12; ui.corpo(jog, tempo); ui.tempo(clima); ui.acao(fam.acao(), !!oQueComer() || !!jog.boca.prato); { const q = fam.rumo(); if (q) return ui.missao({ nome: q.titulo, meta: 1, texto: '' }, 0, q, anguloCurto(cam.yawS - Math.atan2(q.x - ctl.e.x, q.z - ctl.e.z))); } if (mapa.marca) { const q = mapa.marca, d = Math.hypot(q.x - ctl.e.x, q.z - ctl.e.z); if (d < 7) { mapa.marca = null; ui.aviso('Você chegou ao marcador', 2.4); } else return ui.missao({ nome: 'Marcador do mapa', meta: 1, texto: '' }, 0, { ...q, d }, anguloCurto(cam.yawS - Math.atan2(q.x - ctl.e.x, q.z - ctl.e.z))); } const m = mis.atual, a = m && mis.rumo(jog, fauna); ui.missao(m, m ? mis.prog(m.id) : 0, a, a ? anguloCurto(cam.yawS - Math.atan2(a.x - ctl.e.x, a.z - ctl.e.z)) : 0); }

const pts = [['focinho', 0.12, 0.05, 0.25], ['cabeca', 0.22, 0.09, 0.42], ['peito', 0.32, 0.10, 0.5], ['meio', 0.36, 0.10, 0.55], ['quadril', 0.32, 0.09, 0.5], ['caudaMeio', 0.18, 0.10, 0.34], ['ponta', 0.13, 0.09, 0.26]]; let tBolha = 3;
function efeitos(dt) {
  const T = anim.tresPontos, e = ctl.e, S = jog.S, sf = Math.min(1, S); let i = 0; for (const [k, r, f, cr] of pts) {
    const p = T[k]; U.uCroc.value[i++].set(p.x, p.y, p.z, cr * S); if (!agua.ondas || alturaEm(p.x, p.z) > 0.05) continue; const s = Math.exp(-((p.y + 0.02) * (p.y + 0.02)) / (0.05 * sf)); if (s < 0.04) continue; const v = k === 'ponta' || k === 'caudaMeio' ? e.vel * 0.8 : e.vel; agua.ondas.corpo(k, p.x, p.z, Math.max(0.09, r * S), f * s * sf, sf * s * suave(1.4, 4.6, v) * (k === 'peito' || k === 'caudaMeio' ? 0.10 : 0.045));
  }
  if (e.nadar > 0.5 && e.submerso < 0.4 && e.vel > 2.4) { const p = T.peito; if (Math.random() < dt * 22 * (e.vel / 5)) for (const l of [-1, 1]) part.borrifo(p.x + Math.cos(e.rumo) * 0.32 * l * S, p.z - Math.sin(e.rumo) * 0.32 * l * S, e.vx * 0.5 + Math.cos(e.rumo) * l, e.vz * 0.5 - Math.sin(e.rumo) * l, 0.5); if (T.caudaMeio.y > -0.35 && Math.random() < dt * 14) part.borrifo(T.caudaMeio.x, T.caudaMeio.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.7); }
  if (e.submerso > 0.5) { tBolha -= dt * (1 + e.vel * 0.3); if (tBolha < 0) { tBolha = 2 + Math.random() * 3; part.bolhas(T.focinho.x, T.focinho.y, T.focinho.z, 5 + Math.random() * 9, 0.07); if (Math.random() < 0.6) audio.bolhas(3); } if (e.vel > 2.2 && Math.random() < dt * 16) part.bolhas(T.meio.x, T.meio.y + 0.1, T.meio.z, 1, 0.3); const g = alturaEm(T.caudaMeio.x, T.caudaMeio.z); if (T.caudaMeio.y - g < 0.55 && e.vel > 0.7 && Math.random() < dt * 7) part.lodo(T.caudaMeio.x, g, T.caudaMeio.z, 3); }
  ambiente(dt, e, anim.faseNado);
}
/** chuva, partículas soltas no ar e na água e som do lugar */
function ambiente(dt, e, faseNado) {
  precip.atualiza(dt, clima, cam.pos, cam.submersa); part.atualiza(dt, cam.submersa, -cam.pos.y, qual.alt); audio.atualiza(dt, { submersa: cam.submersa, distAgua: Math.max(0, margemEm(cam.pos.x, cam.pos.z)), mata: mataEm(cam.pos.x, cam.pos.z), vel: e.vel, nadar: e.nadar, faseNado, escuro: tempo.escuro, h: tempo.h, calor: tempo.calor, mar: pertoDoMar(cam.pos), ondas: MAR.a, chuva: clima.v.chuva, vento: clima.v.vento, neve: clima.v.neve, cerrado: cerradoEm(cam.pos.x, cam.pos.z), mangue: mangueEm(cam.pos.x, cam.pos.z) });
}

/** 0…1: o quanto se ouve o mar daqui (costa do continente e ilhas) */
const pertoDoMar = (p) => { let m = marEm(p.x, p.z); if (m < 0.95) for (const [a, b] of [[32, 0], [-32, 0], [0, 32], [0, -32], [70, 0], [0, 70], [0, -70]]) m = Math.max(m, marEm(p.x + a, p.z + b) * (Math.abs(a + b) > 40 ? 0.35 : 0.75)); return m * Math.exp(-Math.max(0, p.y - 2) * 0.05); };
const AR = { cor: new THREE.Color(0.052, 0.058, 0.026), ext: new THREE.Vector3(1.05, 0.80, 1.25) }, SUB = { cor: new THREE.Color(0.205, 0.232, 0.092), ext: new THREE.Vector3(0.150, 0.108, 0.215) }; let nq = 0;
/** cor da água e do ar conforme o bioma em que a câmera está: água preta na Amazônia, barrenta na Caatinga, clara no mar */
const bioCam = { am: 0, ca: 0, li: 0, se: 0, vu: 0, ok: false }, TOM = { am: { cor: [0.42, 0.20, 0.08], ext: [1.45, 2.2, 2.0] }, ca: { cor: [2.0, 1.45, 1.5], ext: [1.25, 1.4, 1.15] }, li: { cor: [0.42, 1.75, 4.2], ext: [0.46, 0.22, 0.13] }, se: { cor: [0.62, 1.05, 1.9], ext: [0.80, 0.62, 0.50] }, vu: { cor: [1.5, 3.1, 5.2], ext: [1.3, 1.0, 0.9] } }, corA = new THREE.Color(), extA = new THREE.Vector3();
function aguaDoLugar(base, dt) {
  const p = cam.pos, f = bioCam.ok ? 1 - Math.exp(-0.9 * dt) : 1; bioCam.ok = true; bioCam.am = lerp(bioCam.am, amazoniaEm(p.x, p.z), f); bioCam.ca = lerp(bioCam.ca, caatingaEm(p.x, p.z), f); bioCam.li = lerp(bioCam.li, Math.max(litoralEm(p.x, p.z), marEm(p.x, p.z)), f); bioCam.se = lerp(bioCam.se, serraEm(p.x, p.z) * (1 - marEm(p.x, p.z)), f); bioCam.vu = lerp(bioCam.vu, vulcanicoEm(p.x, p.z) * (1 - marEm(p.x, p.z)), f); jogo.bioCam = bioCam;
  corA.copy(base.cor); extA.copy(base.ext); for (const k of ['am', 'ca', 'li', 'se', 'vu']) { const w = bioCam[k], t = TOM[k]; if (w < 0.004) continue; corA.r *= lerp(1, t.cor[0], w); corA.g *= lerp(1, t.cor[1], w); corA.b *= lerp(1, t.cor[2], w); extA.x *= lerp(1, t.ext[0], w); extA.y *= lerp(1, t.ext[1], w); extA.z *= lerp(1, t.ext[2], w); }
  U.uAguaCor.value.copy(corA).multiply(U.uDia.value); { const tb = clima ? clima.v.chuva * (1 - 0.75 * bioCam.li) : 0; extA.multiplyScalar(1 + 0.8 * tb); corA.r *= 1 + 0.9 * tb; corA.g *= 1 + 0.45 * tb; } U.uAguaExt.value.copy(extA); U.kNevoa.value = 1 + 0.35 * bioCam.am - 0.34 * bioCam.ca - 0.30 * bioCam.li;
}
function renderiza(dt) {
  renderer.info.reset(); const sub = cam.submersa && !diag?.ativo; if (sub !== jogo.sub) { jogo.sub = sub; U.uSubmerso.value = sub ? 1 : 0; ui.submerso(sub); }
  if (!diag?.ativo) { aguaDoLugar(sub ? SUB : AR, dt); ceu.atualiza(); if (veg.sombraBase(U.uSol.value)) veg.ultima.x = 1e9; }
  if (!diag?.ativo) { cam.cam.getWorldDirection(dirC); terreno.atualiza(cam.pos); veg.atualiza(cam.pos, dirC, cam.cam.fov, cam.cam.aspect, ctl.e); agua.atualiza(dt, jogo._foco ??= new THREE.Vector3(), cam.pos, cam.cam); jogo._foco.set(ctl.e.x, ctl.e.y, ctl.e.z); }
  if (jogo.semDesenho) return; ceu.segue(jogo._foco ?? cam.alvo); cena.updateMatrixWorld(); cena.matrixWorldAutoUpdate = false; const q = qual.q; if (!diag?.ativo && q.reflexo && !sub) agua.reflete(cena, cam.cam); else agua.u.uTemRefl.value = 0;
  renderer.shadowMap.needsUpdate = nq++ % q.sombraCada === 0 || jogo.sombraForcada; jogo.sombraForcada = false; visao.prepara(dt); const hdr = pos.ligado && !diag?.ativo; if (hdr) pos.abre(); renderer.render(cena, cam.cam); if (hdr) pos.fecha(dt, cam.cam, clima ? clima.seca * clima.v.sol : 0); visao.aplica(dt); cena.matrixWorldAutoUpdate = true;
}
jogo.__alt = alturaEm; jogo.MAR = MAR; jogo.ondaEm = ondaEm; jogo.passo = (dt = 1 / 30) => passo(dt); jogo.estat = () => ({ chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, programas: renderer.info.programs.length, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures, res: [qual.larg, qual.alt], fps: qual.fps, ...veg.estat });

inicia().catch((e) => { console.error(e); jogo.erros.push(String(e.message)); ui.erro(`${e.message} — verifique a conexão e recarregue a página. Se abriu o arquivo direto do aparelho, use a versão "arquivo único" ou o servidor local descritos no LEIA-ME.`); });
