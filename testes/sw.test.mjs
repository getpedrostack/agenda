import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarSW, ESCOPO } from './sw.mjs';
import { carregarNucleo } from './nucleo.mjs';

// T9 (Onda 3): avisos, parte 2: o service worker. O sw.js roda num contexto de Node (testes/sw.mjs), e os tratadores
// de push, de clique e de troca de assinatura rodam com simulações do banco, do registro, dos clients, do pushManager e
// do fetch. Os textos e as regras que o service worker repete do núcleo (o relativo, os horários do PUT, o corpo do PUT,
// o base64url) são conferidos contra o próprio núcleo. As horas são locais: os testes valem em qualquer fuso.
const N = carregarNucleo();
const { AvisosSW: S, ouvintes, valor } = carregarSW();
const plano = (x) => JSON.parse(JSON.stringify(x));
const MIN = 60000;
const DIA = 86400000;
const MS = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const AGORA = MS(2026, 12, 8, 14, 30); // terça
const aviso = (id, quando, extra = {}) => Object.assign({ chave: id + '@' + quando, tipo: 'aviso', quando, id, titulo: 'Compromisso ' + id, corpo: '15:00 · Saúde · em 30 min', data: '2026-12-08' }, extra);
const resumo = (dia, quando) => ({ chave: 'resumo@' + quando, tipo: 'resumo', quando, titulo: 'Hoje: 2 compromissos', corpo: '08:00 Torra · DAS', data: dia });
const espelho = (itens) => ({ versao: 1, geradoEm: AGORA - 60 * MIN, itens });
const DEV = 'a'.repeat(32), CH = 'b'.repeat(64), CONVITE = 'convite_de-teste_T9_0123456789ABCDEF';
const CHAVE_PUB = 'BCkfh7Vj4C7IsSiBkX5W5ZGcM9MIRItOvPa-qGPMWKyWlhJbzHTxi5IPDJEPsX-KPgueGNGtUa2G9hXCs0HkDE0';
const CFG = { versao: 1, ativo: true, servidor: 'https://agenda-avisos.agenda-avisos.workers.dev', chavePublica: CHAVE_PUB, dispositivo: DEV, chave: CH, convite: CONVITE };

// ---- simulações ----
function bancoFalso({ esp = null, mostrados = [], cfg = null, falhar = {} } = {}) {
  const b = {
    esp, cfg, marcacoes: [],
    mostrados: new Map(mostrados.map((m) => [m.chave, m])),
    lerEspelho: async () => { if (falhar.espelho) throw new Error('banco'); return b.esp; },
    lerCfg: async () => { if (falhar.cfg) throw new Error('banco'); return b.cfg; },
    lerMostrados: async () => { if (falhar.mostrados) throw new Error('banco'); return [...b.mostrados].map(([chave, v]) => ({ chave, valor: v })); },
    marcar: async (novos, velhas) => {
      if (falhar.marcar) throw new Error('banco');
      b.marcacoes.push(plano({ novos, velhas }));
      for (const k of velhas) b.mostrados.delete(k);
      for (const m of novos) b.mostrados.set(m.chave, plano(m));
    },
  };
  return b;
}
function registroFalso({ recusar = () => false } = {}) {
  const r = {
    chamadas: [],          // cada showNotification: { titulo, opcoes }
    abertas: new Map(),    // tag → a notificação na bandeja
    showNotification: async (titulo, opcoes) => {
      const o = plano(opcoes);
      if (recusar(titulo, o)) throw new TypeError('No notification permission has been granted for this origin.');
      r.chamadas.push({ titulo, opcoes: o });
      r.abertas.set(o.tag, Object.assign({ title: titulo }, o));
    },
    getNotifications: async () => [...r.abertas.values()],
  };
  return r;
}
function janela(url, extra = {}) {
  const j = Object.assign({ url, type: 'window', frameType: 'top-level', focused: false, visibilityState: 'hidden', mensagens: [], focos: 0 }, extra);
  j.focus = async () => { j.focos++; if (extra.semFoco) throw new Error('InvalidAccessError: Not allowed to focus a window.'); return j; };
  j.postMessage = (m) => j.mensagens.push(plano(m));
  return j;
}
function clientsFalsos(lista, { abrirFalha = false } = {}) {
  const c = {
    lista, abertas: [], pedidos: [],
    matchAll: async (o) => { c.pedidos.push(plano(o)); return lista; },
    openWindow: async (url) => { c.abertas.push(url); if (abrirFalha) throw new Error('InvalidAccessError: Not allowed to open a window.'); return null; },
  };
  return c;
}
function b64url(bytes) { return Buffer.from(bytes).toString('base64url'); }
const P256 = b64url([4].concat(Array(64).fill(7)));
const AUTH = b64url(Array(16).fill(9));
function assinaturaFalsa(endpoint) {
  return { endpoint, unsubscribe: async () => { assinaturaFalsa.saidas.push(endpoint); return true; }, toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: P256, auth: AUTH } }) };
}
assinaturaFalsa.saidas = [];
function pushManagerFalso({ atual = null, falhar = false } = {}) {
  const pm = {
    atual, inscricoes: [],
    getSubscription: async () => pm.atual,
    subscribe: async (o) => {
      pm.inscricoes.push({ userVisibleOnly: o.userVisibleOnly, chave: Array.from(o.applicationServerKey) });
      if (falhar) throw new Error('AbortError: Registration failed - push service error');
      pm.atual = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/t9-nova-' + pm.inscricoes.length);
      return pm.atual;
    },
  };
  return pm;
}
function pedirFalso(respostas = [200, 200]) {
  const p = (url, init) => {
    p.pedidos.push({ url, init: plano(init), corpo: JSON.parse(init.body) });
    const s = respostas[Math.min(p.pedidos.length - 1, respostas.length - 1)];
    if (s === 0) return Promise.reject(new TypeError('Failed to fetch'));
    return Promise.resolve({ status: s, ok: s >= 200 && s < 300 });
  };
  p.pedidos = [];
  return p;
}

// ---------- o arquivo ----------
test('sw.js: CACHE agenda-shell-v47 (abre da cópia guardada), o badge nos ASSETS e um ouvinte de cada evento', () => {
  assert.equal(valor('CACHE'), 'agenda-shell-v47');
  assert.equal(valor('PREFIXO'), 'agenda-shell-');
  const assets = plano(valor('ASSETS'));
  assert.ok(assets.includes('./badge-96.png'), 'o badge vai para o cache');
  for (const a of ['./', './index.html', './manifest.webmanifest', './icon-any-192.png']) assert.ok(assets.includes(a), a);
  for (const tipo of ['install', 'activate', 'fetch', 'push', 'notificationclick', 'pushsubscriptionchange', 'message']) {
    assert.equal((ouvintes[tipo] || []).length, 1, tipo);
  }
  assert.equal(S.ICONE, 'icon-any-192.png');
  assert.equal(S.BADGE, 'badge-96.png');
  assert.equal(S.ANTES_MS, 45 * MIN);
  assert.equal(S.DEPOIS_MS, 90 * 1000, 'a mesma cobertura do servidor (C + 90 s)');
  assert.equal(S.GUARDA_MS, 2 * DIA);
  assert.equal(S.SEGUNDO_PUT_MS, 2 * MIN);
});

// ---------- push: o que mostrar ----------
test('aMostrar: a janela [agora − 45 min, agora + 90 s], com as duas pontas', () => {
  const itens = [
    aviso('velho', AGORA - 45 * MIN - 1), aviso('ponta-antes', AGORA - 45 * MIN), aviso('agora', AGORA),
    aviso('ponta-depois', AGORA + 90 * 1000), aviso('cedo', AGORA + 90 * 1000 + 1), aviso('dois-min', AGORA + 2 * MIN), aviso('amanha', AGORA + DIA), aviso('ontem', AGORA - DIA),
  ];
  assert.deepEqual(plano(S.aMostrar(espelho(itens), [], AGORA).map((i) => i.id)), ['ponta-antes', 'agora', 'ponta-depois']);
});

test('aMostrar: o que já foi mostrado não volta; a chave repetida aparece uma vez; em ordem de quando (e de chave)', () => {
  const itens = [aviso('b', AGORA), aviso('c', AGORA - 10 * MIN), aviso('a', AGORA), aviso('b', AGORA), aviso('d', AGORA + MIN), resumo('2026-12-08', AGORA - 5 * MIN)];
  const mostrados = [{ chave: 'd@' + (AGORA + MIN), quando: AGORA + MIN, em: AGORA - MIN }];
  const r = S.aMostrar(espelho(itens), mostrados, AGORA);
  assert.deepEqual(plano(r.map((i) => i.chave)), ['c@' + (AGORA - 10 * MIN), 'resumo@' + (AGORA - 5 * MIN), 'a@' + AGORA, 'b@' + AGORA]);
  // o mesmo compromisso com outra hora (outra chave) é outro aviso
  const mudou = S.aMostrar(espelho([aviso('d', AGORA)]), mostrados, AGORA);
  assert.deepEqual(plano(mudou.map((i) => i.chave)), ['d@' + AGORA]);
});

test('aMostrar: itens estragados ficam de fora sem derrubar os bons; espelho ausente ou estragado: nada', () => {
  const bom = aviso('bom', AGORA);
  const ruins = [null, 'x', 7, [], {}, Object.assign({}, bom, { chave: '' }), Object.assign({}, bom, { chave: 5 }), Object.assign({}, bom, { tipo: 'outro' }),
    Object.assign({}, bom, { quando: 'agora' }), Object.assign({}, bom, { quando: NaN }), Object.assign({}, bom, { titulo: null }),
    Object.assign({}, bom, { id: '' }), Object.assign({}, bom, { id: undefined }), Object.assign(resumo('2026-12-8', AGORA), {}), Object.assign(resumo(null, AGORA), {})];
  assert.deepEqual(plano(S.aMostrar(espelho([...ruins, bom]), [], AGORA).map((i) => i.chave)), [bom.chave]);
  for (const e of [null, undefined, 'x', [], {}, { itens: null }, { itens: 'x' }]) assert.deepEqual(plano(S.aMostrar(e, [], AGORA)), [], JSON.stringify(e));
  // mostrados estragados não atrapalham
  assert.equal(S.aMostrar(espelho([bom]), [null, 'x', { chave: 1 }], AGORA).length, 1);
});

test('notificacaoDe: aviso, resumo e teste (tag, data, ícone, badge, hora, renotify)', () => {
  const a = plano(S.notificacaoDe(aviso('d1', AGORA, { titulo: 'Dentista', corpo: '15:00 · Saúde · Clínica Sorriso · em 30 min' }), AGORA + 40 * 1000));
  assert.deepEqual(a, { titulo: 'Dentista', opcoes: { body: '15:00 · Saúde · Clínica Sorriso · em 30 min', tag: 'aviso-d1', data: { id: 'd1' }, icon: 'icon-any-192.png', badge: 'badge-96.png', timestamp: AGORA, renotify: true, silent: false, lang: 'pt-BR', dir: 'ltr', actions: [{ action: 'visto', title: 'Já vi' }] } });
  const r = plano(S.notificacaoDe(resumo('2026-12-09', AGORA), AGORA));
  assert.equal(r.titulo, 'Hoje: 2 compromissos');
  assert.equal(r.opcoes.body, '08:00 Torra · DAS');
  assert.equal(r.opcoes.tag, 'resumo-2026-12-09');
  assert.deepEqual(r.opcoes.data, { dia: '2026-12-09' });
  const t = plano(S.notificacaoDe(N.itemTeste(AGORA), AGORA));
  assert.equal(t.titulo, 'Teste de aviso');
  assert.equal(t.opcoes.body, 'Se você está vendo isto, os avisos funcionam.');
  assert.equal(t.opcoes.tag, 'teste');
  assert.deepEqual(t.opcoes.data, {});
  assert.equal(t.opcoes.badge, 'badge-96.png');
  for (const n of [r, t]) assert.deepEqual(n.opcoes.actions, [{ action: 'visto', title: 'Já vi' }], 'sem botão nosso, o único seria o “Cancelar inscrição” do Chrome');
  assert.equal(plano(S.notificacaoDe(aviso('x', AGORA, { titulo: '' }), AGORA)).titulo, 'Agenda', 'sem título, o nome do app');
});

test('corpoNaHora: no horário, o corpo do espelho; atrasado ou adiantado, o relativo dito de novo para agora', () => {
  const inicio = MS(2026, 12, 8, 15, 0);
  const i = aviso('d1', AGORA, { corpo: '15:00 · Saúde · Clínica · Sala 2 · em 30 min', inicio });
  assert.equal(S.corpoNaHora(i, AGORA), '15:00 · Saúde · Clínica · Sala 2 · em 30 min');
  assert.equal(S.corpoNaHora(i, AGORA + 20 * MIN), '15:00 · Saúde · Clínica · Sala 2 · em 10 min', 'o push chegou 20 min atrasado');
  assert.equal(S.corpoNaHora(i, AGORA + 30 * MIN), '15:00 · Saúde · Clínica · Sala 2 · agora');
  assert.equal(S.corpoNaHora(i, AGORA + 44 * MIN), '15:00 · Saúde · Clínica · Sala 2 · agora', 'já começou: agora');
  assert.equal(S.corpoNaHora(i, AGORA - 2 * MIN), '15:00 · Saúde · Clínica · Sala 2 · em 32 min', 'adiantado');
  assert.equal(S.corpoNaHora(i, AGORA + 20 * 1000), '15:00 · Saúde · Clínica · Sala 2 · em 30 min', 'segundos não mudam o texto');
  assert.equal(S.corpoNaHora(aviso('d1', AGORA, { corpo: 'em 30 min', inicio }), AGORA + 25 * MIN), 'em 5 min', 'só o relativo');
  assert.equal(S.corpoNaHora(aviso('d1', AGORA), AGORA + 20 * MIN), '15:00 · Saúde · em 30 min', 'sem o início: como veio');
  assert.equal(S.corpoNaHora(resumo('2026-12-08', AGORA), AGORA + 20 * MIN), '08:00 Torra · DAS');
  assert.equal(S.corpoNaHora(N.itemTeste(AGORA), AGORA + MIN), 'Se você está vendo isto, os avisos funcionam.');
  assert.equal(S.corpoNaHora(aviso('d1', AGORA, { corpo: 3, inicio }), AGORA), 'em 30 min', 'corpo estragado: só o relativo');
});

test('relativo: o mesmo texto de Nucleo.relativoAviso (minutos, horas, hoje, amanhã, dia da semana, meia-noite)', () => {
  const casos = [];
  const base = [MS(2026, 12, 8, 14, 30), MS(2026, 12, 8, 23, 50), MS(2026, 12, 9, 0, 0), MS(2026, 12, 31, 23, 59), MS(2027, 2, 28, 7, 30)];
  const deltas = [-10, 0, 0.4, 1, 10, 29.6, 30, 59, 60, 61, 90, 359, 360, 361, 600, 1439, 1440, 1441, 2880, 4320, 10080, 10081];
  for (const ag of base) for (const d of deltas) casos.push([ag + Math.round(d * MIN), ag]);
  for (const [inicio, agora] of casos) assert.equal(S.relativo(inicio, agora), N.relativoAviso(inicio, agora), new Date(inicio) + ' / ' + new Date(agora));
});

test('corpoNaHora sobre o planejamento de verdade: na hora planejada o texto é o do núcleo, item a item', () => {
  const tar = (id, data, hora, extra = {}) => Object.assign({ id, titulo: id, data, hora, cat: 'saude', nota: '', fotos: [], feito: false, criadoEm: 1, onde: 'Rua A · fundos' }, extra);
  const tarefas = [tar('a', '2026-12-08', '15:00'), tar('b', '2026-12-08', '22:00', { aviso: 0 }), tar('c', '2026-12-10', '08:00', { aviso: 1440 }),
    tar('d', '2026-12-10', '09:15', { aviso: 600 }), tar('e', '2026-12-16', '19:00', { aviso: 10080 }), tar('f', '2026-12-09', '00:10', { aviso: 10 })];
  const itens = plano(N.planejarAvisos(tarefas, MS(2026, 12, 8, 10, 0), { antecedencia: 30, resumo: { ativo: true, hora: '07:30' }, cats: N.CATS_PADRAO }));
  assert.equal(itens.filter((i) => i.tipo === 'aviso').length, 6);
  for (const i of itens) {
    assert.equal(S.corpoNaHora(i, i.quando), i.corpo, i.chave);
    if (i.tipo === 'aviso') assert.equal(i.inicio, N.instanteLocal(i.data, tarefas.find((t) => t.id === i.id).hora), 'o início é o começo do compromisso');
  }
});

test('paraPodar: tira os de mais de 2 dias (pelo quando e pela hora em que apareceu) e os estragados', () => {
  const lim = AGORA - 2 * DIA;
  const reg = (chave, quando, em) => ({ chave, valor: { chave, quando, em } });
  const r = S.paraPodar([
    reg('velho', lim - 1, lim - 1), reg('ponta', lim, lim), reg('novo', AGORA, AGORA), reg('mostrado-tarde', lim - DIA, lim + 1),
    { chave: 'ruim1', valor: null }, { chave: 'ruim2', valor: 'x' }, { chave: 'ruim3', valor: { chave: 'outra', quando: AGORA, em: AGORA } },
    reg('sem-numeros', undefined, undefined),
  ], AGORA);
  assert.deepEqual(plano(r), ['velho', 'ruim1', 'ruim2', 'ruim3', 'sem-numeros']);
  assert.deepEqual(plano(S.paraPodar([], AGORA)), []);
  assert.deepEqual(plano(S.paraPodar(null, AGORA)), []);
});

test('maisRecente e reapresentacao: a mais nova das nossas, de novo, em silêncio e com a mesma tag', () => {
  const ns = [
    { title: 'A', body: 'a', tag: 'aviso-a', data: { id: 'a' }, timestamp: AGORA - 10 * MIN, icon: ESCOPO + 'icon-any-192.png', badge: ESCOPO + 'badge-96.png', lang: 'pt-BR', dir: 'ltr' },
    { title: 'R', body: 'r', tag: 'resumo-2026-12-08', data: { dia: '2026-12-08' }, timestamp: AGORA - 5 * MIN },
    { title: 'Chrome', body: 'Este site foi atualizado em segundo plano.', tag: 'user_visible_auto_notification', timestamp: AGORA },
    { title: 'B', body: 'b', tag: 'aviso-b', data: { id: 'b' }, timestamp: AGORA - 20 * MIN },
  ];
  const n = S.maisRecente(ns);
  assert.equal(n.tag, 'resumo-2026-12-08', 'o genérico do Chrome não conta');
  assert.equal(S.maisRecente([]), null);
  assert.equal(S.maisRecente([ns[2]]), null);
  assert.equal(S.maisRecente([{ tag: 'teste', timestamp: 1 }, { tag: 'aviso-x', timestamp: 1 }]).tag, 'aviso-x', 'no empate, a última');
  assert.deepEqual(plano(S.reapresentacao({ title: 'A', tag: 'aviso-a', actions: [{ action: 'visto', title: 'Já vi', icon: '' }] }).opcoes.actions), [{ action: 'visto', title: 'Já vi' }], 'os botões voltam com ela');
  assert.equal(S.reapresentacao({ title: 'A', tag: 'aviso-a', actions: [] }).opcoes.actions, undefined);
  const r = plano(S.reapresentacao(ns[0]));
  assert.deepEqual(r, { titulo: 'A', opcoes: { body: 'a', tag: 'aviso-a', data: { id: 'a' }, silent: true, renotify: false, icon: ESCOPO + 'icon-any-192.png', badge: ESCOPO + 'badge-96.png', timestamp: AGORA - 10 * MIN, lang: 'pt-BR', dir: 'ltr' } });
});

// ---------- push: o tratador ----------
test('tratarPush: mostra os devidos com tag, data e corpo; marca os mostrados (com a hora) e poda os velhos', async () => {
  const inicio = MS(2026, 12, 8, 15, 0);
  const banco = bancoFalso({
    esp: espelho([aviso('d1', AGORA, { titulo: 'Dentista', inicio }), aviso('fora', AGORA + 10 * MIN), resumo('2026-12-08', AGORA - 7 * 60 * MIN), aviso('e1', AGORA + MIN, { titulo: 'Ensaio' })]),
    mostrados: [{ chave: 'velho@1', quando: AGORA - 3 * DIA, em: AGORA - 3 * DIA }, { chave: 'ontem@1', quando: AGORA - DIA, em: AGORA - DIA }],
  });
  const reg = registroFalso();
  const r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA + 20 * 1000 }));
  assert.deepEqual(r.mostrou, ['d1@' + AGORA, 'e1@' + (AGORA + MIN)]);
  assert.deepEqual(reg.chamadas.map((c) => [c.titulo, c.opcoes.tag, c.opcoes.data, c.opcoes.body]), [
    ['Dentista', 'aviso-d1', { id: 'd1' }, '15:00 · Saúde · em 30 min'],
    ['Ensaio', 'aviso-e1', { id: 'e1' }, '15:00 · Saúde · em 30 min'],
  ]);
  assert.deepEqual(reg.chamadas.map((c) => c.opcoes.timestamp), [AGORA, AGORA + MIN], 'a hora da notificação é a do aviso, não a da chegada do push');
  assert.deepEqual(banco.marcacoes, [{ novos: [{ chave: 'd1@' + AGORA, quando: AGORA, em: AGORA + 20000 }, { chave: 'e1@' + (AGORA + MIN), quando: AGORA + MIN, em: AGORA + 20000 }], velhas: ['velho@1'] }]);
  assert.deepEqual([...banco.mostrados.keys()].sort(), ['d1@' + AGORA, 'e1@' + (AGORA + MIN), 'ontem@1'].sort());
  assert.equal(r.reapresentou, undefined);
  assert.equal(r.generico, undefined);
});

test('tratarPush: o mesmo push de novo não mostra nada novo e reapresenta em silêncio a mais recente aberta', async () => {
  const banco = bancoFalso({ esp: espelho([aviso('a', AGORA - 5 * MIN), aviso('b', AGORA)]) });
  const reg = registroFalso();
  await S.tratarPush({ banco, registro: reg, agora: AGORA });
  assert.equal(reg.chamadas.length, 2);
  const r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA + 30 * 1000 }));
  assert.deepEqual(r.mostrou, []);
  assert.equal(r.reapresentou, 'aviso-b');
  assert.equal(reg.chamadas.length, 3, 'uma chamada só: a reapresentação');
  const ultima = reg.chamadas[2];
  assert.equal(ultima.opcoes.tag, 'aviso-b');
  assert.equal(ultima.opcoes.silent, true);
  assert.equal(ultima.opcoes.renotify, false);
  assert.deepEqual(ultima.opcoes.data, { id: 'b' });
  assert.equal(ultima.opcoes.timestamp, AGORA, 'a hora fica a mesma (a ordem na bandeja não muda)');
  assert.equal(banco.marcacoes.length, 1, 'nada novo a marcar');
  assert.equal(reg.abertas.size, 2);
});

// 25/12: antes, um push sem nada a mostrar deixava o Chrome pôr o aviso dele ("atualizado em segundo plano"), que parecia defeito. Agora o
// app mostra o seu em silêncio e o fecha na hora. O critério ficou mais apertado: uma notificação só, muda, que não fica na bandeja.
test('tratarPush: nada a mostrar e nada aberto: "Agenda em dia", em silêncio, e sai sozinha', async () => {
  const reg = registroFalso();
  const mostrar = reg.showNotification;
  reg.showNotification = async (t, o) => { await mostrar(t, o); reg.abertas.get(o.tag).close = () => reg.abertas.delete(o.tag); };
  const r = plano(await S.tratarPush({ banco: bancoFalso({ esp: espelho([aviso('longe', AGORA + DIA)]) }), registro: reg, agora: AGORA }));
  assert.deepEqual(r, { mostrou: [], podou: [], generico: true });
  assert.deepEqual(reg.chamadas.map((c) => [c.titulo, c.opcoes.tag, c.opcoes.silent]), [['Agenda em dia', 'agenda-em-dia', true]]);
  assert.equal(reg.abertas.size, 0, 'nada fica na bandeja');
});


test('tratarPush: sem espelho, ou com o banco falhando, não rejeita', async () => {
  for (const banco of [bancoFalso(), bancoFalso({ falhar: { espelho: true, mostrados: true } }), bancoFalso({ esp: espelho([aviso('a', AGORA)]), falhar: { marcar: true } })]) {
    const reg = registroFalso();
    const r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA }));
    assert.ok(Array.isArray(r.mostrou));
  }
  // o banco falhou ao marcar: o aviso apareceu mesmo assim
  const reg = registroFalso();
  const r = plano(await S.tratarPush({ banco: bancoFalso({ esp: espelho([aviso('a', AGORA)]), falhar: { marcar: true } }), registro: reg, agora: AGORA }));
  assert.deepEqual(r.mostrou, ['a@' + AGORA]);
});

test('tratarPush: um aviso que o Chrome recusa não é marcado (vai na próxima), e os outros seguem', async () => {
  const banco = bancoFalso({ esp: espelho([aviso('a', AGORA), aviso('b', AGORA), aviso('c', AGORA)]) });
  const reg = registroFalso({ recusar: (t) => t === 'Compromisso b' });
  const r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA }));
  assert.deepEqual(r.mostrou, ['a@' + AGORA, 'c@' + AGORA]);
  assert.deepEqual([...banco.mostrados.keys()], ['a@' + AGORA, 'c@' + AGORA]);
  const reg2 = registroFalso();
  const r2 = plano(await S.tratarPush({ banco, registro: reg2, agora: AGORA + MIN }));
  assert.deepEqual(r2.mostrou, ['b@' + AGORA], 'no push seguinte, ele aparece');
});

test('tratarPush: o resumo do dia e o teste, cada um com a sua tag', async () => {
  const reg = registroFalso();
  const teste = N.itemTeste(AGORA);
  await S.tratarPush({ banco: bancoFalso({ esp: espelho([resumo('2026-12-08', AGORA - MIN), teste]) }), registro: reg, agora: AGORA + 5000 });
  assert.deepEqual(reg.chamadas.map((c) => [c.titulo, c.opcoes.tag, c.opcoes.data]), [
    ['Hoje: 2 compromissos', 'resumo-2026-12-08', { dia: '2026-12-08' }],
    ['Teste de aviso', 'teste', {}],
  ]);
});

// ---------- notificationclick ----------
test('alvoDoClique e urlDoAlvo: { abrir: id } (aviso), { dia } (resumo), nada (teste); a URL no escopo do app', () => {
  assert.deepEqual(plano(S.alvoDoClique({ id: 'd1' })), { abrir: 'd1' });
  assert.deepEqual(plano(S.alvoDoClique({ dia: '2026-12-09' })), { dia: '2026-12-09' });
  for (const d of [{}, null, undefined, 'd1', [], { id: '' }, { id: 5 }, { dia: '9/12' }, { dia: '' }]) assert.equal(S.alvoDoClique(d), null, JSON.stringify(d));
  assert.equal(S.urlDoAlvo({ abrir: 'd1' }, ESCOPO), ESCOPO + '?abrir=d1');
  assert.equal(S.urlDoAlvo({ abrir: 'a b&c=1#x' }, ESCOPO), ESCOPO + '?abrir=a%20b%26c%3D1%23x');
  assert.equal(S.urlDoAlvo({ dia: '2026-12-09' }, ESCOPO), ESCOPO + '?dia=2026-12-09');
  // o resumo da noite: o dia que termina vai junto, e o `dia` continua para o app antigo
  const noite = { dia: '2026-12-10', noite: '2026-12-09' };
  assert.deepEqual(plano(S.dadosDe({ tipo: 'resumo', data: '2026-12-10', noite: '2026-12-09' })), noite);
  assert.deepEqual(plano(S.dadosDe({ tipo: 'resumo', data: '2026-12-10', noite: 'x' })), { dia: '2026-12-10' });
  assert.deepEqual(plano(S.alvoDoClique(noite)), noite);
  assert.equal(S.urlDoAlvo(noite, ESCOPO), ESCOPO + '?dia=2026-12-10&noite=2026-12-09');
  assert.equal(S.urlDoAlvo(null, ESCOPO), ESCOPO);
  assert.equal(S.urlDoAlvo({ abrir: 'x' }, 'https://getpedrostack.github.io/agenda/'), 'https://getpedrostack.github.io/agenda/?abrir=x');
});

test('janelaDoApp: só as do escopo (a origem é compartilhada); a focada, a visível ou a primeira', () => {
  const brew = janela('http://localhost:8765/brew/', { focused: true });
  const a = janela(ESCOPO), b = janela(ESCOPO + 'index.html', { visibilityState: 'visible' }), c = janela(ESCOPO + '?x', { focused: true });
  const frame = janela(ESCOPO, { frameType: 'nested', focused: true });
  assert.equal(S.janelaDoApp([brew, a, b, c], ESCOPO), c);
  assert.equal(S.janelaDoApp([brew, a, b], ESCOPO), b);
  assert.equal(S.janelaDoApp([brew, a], ESCOPO), a);
  assert.equal(S.janelaDoApp([brew, frame], ESCOPO), null);
  assert.equal(S.janelaDoApp([brew], ESCOPO), null);
  assert.equal(S.janelaDoApp([], ESCOPO), null);
  assert.equal(S.janelaDoApp([janela('http://localhost:8765/agenda-velha/', { focused: true })], ESCOPO), null);
});

test('tratarClique: com o app aberto, foca a janela dele e manda { abrir: id }; o resumo manda { dia }; o teste só foca', async () => {
  const brew = janela('http://localhost:8765/brew/', { focused: true });
  const app = janela(ESCOPO);
  const cl = clientsFalsos([brew, app]);
  const r = plano(await S.tratarClique({ notificacao: { data: { id: 'd1' } }, clients: cl, escopo: ESCOPO }));
  assert.deepEqual(cl.pedidos[0], { type: 'window', includeUncontrolled: true });
  assert.equal(app.focos, 1);
  assert.equal(brew.focos, 0, 'a janela do Brew não é tocada');
  assert.deepEqual(app.mensagens, [{ abrir: 'd1' }]);
  assert.deepEqual(cl.abertas, []);
  assert.deepEqual(r, { focou: ESCOPO, alvo: { abrir: 'd1' } });
  await S.tratarClique({ notificacao: { data: { dia: '2026-12-09' } }, clients: cl, escopo: ESCOPO });
  assert.deepEqual(app.mensagens, [{ abrir: 'd1' }, { dia: '2026-12-09' }]);
  await S.tratarClique({ notificacao: { data: {} }, clients: cl, escopo: ESCOPO });
  assert.equal(app.focos, 3);
  assert.equal(app.mensagens.length, 2, 'o teste não manda mensagem');
});

test('tratarClique: "Já vi" só fecha o aviso; não abre nem foca o app', async () => {
  const app = janela(ESCOPO), cl = clientsFalsos([app]);
  assert.deepEqual(plano(await S.tratarClique({ notificacao: { data: { id: 'd1' } }, acao: 'visto', clients: cl, escopo: ESCOPO })), { visto: true });
  assert.deepEqual([app.focos, app.mensagens, cl.abertas], [0, [], []]);
  await S.tratarClique({ notificacao: { data: { id: 'd1' } }, acao: '', clients: cl, escopo: ESCOPO });
  assert.equal(app.focos, 1, 'o toque no corpo do aviso continua abrindo');
});

test('tratarClique: sem a janela do app, abre "./?abrir=<id>" (ou "./?dia=<iso>", ou "./"); sem conseguir focar, também', async () => {
  const cl = clientsFalsos([janela('http://localhost:8765/triang/')]);
  assert.deepEqual(plano(await S.tratarClique({ notificacao: { data: { id: 'd1' } }, clients: cl, escopo: ESCOPO })), { abriu: ESCOPO + '?abrir=d1', alvo: { abrir: 'd1' } });
  await S.tratarClique({ notificacao: { data: { dia: '2026-12-09' } }, clients: cl, escopo: ESCOPO });
  await S.tratarClique({ notificacao: { data: null }, clients: cl, escopo: ESCOPO });
  await S.tratarClique({ notificacao: null, clients: cl, escopo: ESCOPO });
  assert.deepEqual(cl.abertas, [ESCOPO + '?abrir=d1', ESCOPO + '?dia=2026-12-09', ESCOPO, ESCOPO]);
  const travada = janela(ESCOPO, { semFoco: true });
  const cl2 = clientsFalsos([travada]);
  await S.tratarClique({ notificacao: { data: { id: 'x' } }, clients: cl2, escopo: ESCOPO });
  assert.equal(travada.focos, 1);
  assert.deepEqual(travada.mensagens, [], 'sem foco, nada de mensagem: o app abre no alvo');
  assert.deepEqual(cl2.abertas, [ESCOPO + '?abrir=x']);
  // matchAll falhou, openWindow falhou: não rejeita
  const cl3 = { matchAll: async () => { throw new Error('x'); }, openWindow: async () => { throw new Error('y'); } };
  assert.deepEqual(plano(await S.tratarClique({ notificacao: { data: { id: 'x' } }, clients: cl3, escopo: ESCOPO })), { abriu: ESCOPO + '?abrir=x', alvo: { abrir: 'x' } });
});

test('o ouvinte de notificationclick fecha a notificação e entrega o tratamento ao waitUntil', async () => {
  const app = janela(ESCOPO);
  const cl = clientsFalsos([app]);
  const sw = carregarSW({ clients: cl, registration: { scope: ESCOPO } });
  let fechou = 0;
  const esperas = [];
  sw.ouvintes.notificationclick[0]({ notification: { data: { id: 'd1' }, tag: 'aviso-d1', close: () => { fechou++; } }, waitUntil: (p) => esperas.push(p) });
  assert.equal(fechou, 1);
  assert.equal(esperas.length, 1);
  await esperas[0];
  assert.deepEqual(app.mensagens, [{ abrir: 'd1' }]);
});

// ---------- pushsubscriptionchange ----------
test('deB64url, assinaturaDe e corpoPut: os mesmos do núcleo; o corpo só leva dispositivo, chave, convite, assinatura, horários e o atraso aceito', () => {
  for (const s of [CHAVE_PUB, '', 'AQID', 'AQIDBA', 'AQIDBA==', '_-_-', 'a', 'ab+c', 'abc=d', null, 5]) {
    const a = S.deB64url(s), b = N.deB64url(s);
    assert.deepEqual(a === null ? null : Array.from(a), b === null ? null : Array.from(b), String(s));
  }
  const j = { endpoint: 'https://fcm.googleapis.com/fcm/send/x', expirationTime: 123, keys: { p256dh: P256, auth: AUTH, extra: 1 }, outra: 2 };
  assert.deepEqual(plano(S.assinaturaDe(j)), plano(N.assinaturaDoPush(j)));
  for (const ruim of [null, {}, { endpoint: '' }, { endpoint: 'x', keys: {} }, { endpoint: 'x', keys: { p256dh: 'a' } }]) assert.equal(S.assinaturaDe(ruim), null);
  const assinatura = S.assinaturaDe(j);
  const horarios = [AGORA + MIN, AGORA + DIA];
  const meu = plano(S.corpoPut(Object.assign({}, CFG, { titulo: 'Dentista', espelho: 'x' }), assinatura, horarios));
  const nucleo = plano(N.corpoPut({ dispositivo: DEV, chave: CH, convite: CONVITE, assinatura, horarios }));
  assert.deepEqual(meu, nucleo);
  assert.deepEqual(Object.keys(meu), ['dispositivo', 'chave', 'convite', 'assinatura', 'horarios', 'atraso']);
  assert.ok(!JSON.stringify(meu).includes('Dentista'));
  assert.deepEqual(Object.keys(plano(S.corpoPut(Object.assign({}, CFG, { convite: 'curto' }), assinatura, []))), ['dispositivo', 'chave', 'assinatura', 'horarios', 'atraso']);
  assert.deepEqual(Object.keys(plano(S.corpoPut(Object.assign({}, CFG, { convite: null }), assinatura, []))), ['dispositivo', 'chave', 'assinatura', 'horarios', 'atraso']);
});

test('horariosDoEspelho: a regra de Nucleo.horariosParaEnviar (sem o teste, só o futuro até 35 dias, sem repetidos, em ordem)', () => {
  const itens = [aviso('a', AGORA + 5 * MIN), aviso('b', AGORA), aviso('c', AGORA - MIN), aviso('d', AGORA + 35 * DIA), aviso('e', AGORA + 35 * DIA + 1),
    resumo('2026-12-09', AGORA + DIA), aviso('f', AGORA + 5 * MIN), N.itemTeste(AGORA + MIN), aviso('g', AGORA + 1.5), aviso('h', AGORA + 2 * MIN, { quando: 'x' }), null];
  const meu = plano(S.horariosDoEspelho(espelho(itens), AGORA));
  assert.deepEqual(meu, plano(N.horariosParaEnviar(itens.filter((i) => i && Number.isSafeInteger(i.quando)), AGORA)));
  assert.deepEqual(meu, [AGORA + 5 * MIN, AGORA + DIA, AGORA + 35 * DIA]);
  assert.deepEqual(plano(S.horariosDoEspelho(null, AGORA)), []);
  const muitos = Array.from({ length: 600 }, (_, k) => aviso('m' + k, AGORA + (k + 1) * MIN));
  assert.equal(S.horariosDoEspelho(espelho(muitos), AGORA).length, 500, 'no máximo 500');
});

test('cfgUtil: só a configuração ligada, com servidor, chave pública P-256 e a identidade', () => {
  assert.equal(S.cfgUtil(CFG), true);
  assert.equal(S.cfgUtil(Object.assign({}, CFG, { convite: null })), true, 'o convite é opcional (o registro já existe)');
  for (const ruim of [null, {}, Object.assign({}, CFG, { ativo: false }), Object.assign({}, CFG, { servidor: '' }), Object.assign({}, CFG, { servidor: 'ftp://x' }),
    Object.assign({}, CFG, { chavePublica: 'AQID' }), Object.assign({}, CFG, { chavePublica: null }), Object.assign({}, CFG, { dispositivo: 'x' }), Object.assign({}, CFG, { chave: 'B'.repeat(64) })]) {
    assert.equal(S.cfgUtil(ruim), false, JSON.stringify(ruim));
  }
});

test('tratarTrocaDeAssinatura: inscreve de novo com a chave guardada e faz o PUT (corpo do contrato); 2 min depois, o PUT de novo', async () => {
  const inicio = MS(2026, 12, 8, 15, 0);
  const banco = bancoFalso({ cfg: CFG, esp: espelho([aviso('d1', AGORA + 30 * MIN, { titulo: 'Dentista', inicio }), aviso('passou', AGORA - MIN), N.itemTeste(AGORA + MIN), resumo('2026-12-09', AGORA + DIA)]) });
  const velha = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/velha');
  const pm = pushManagerFalso({ atual: velha });
  const pedir = pedirFalso([200, 200]);
  let relogio = AGORA;
  const sonos = [];
  const r = plano(await S.tratarTrocaDeAssinatura({
    banco, pushManager: pm, pedir, evento: { oldSubscription: velha, newSubscription: null }, relogio: () => relogio,
    dormir: async (ms) => { sonos.push(ms); relogio += ms; banco.esp = espelho([aviso('d1', AGORA + 30 * MIN), aviso('novo', AGORA + 3 * DIA)]); },
  }));
  assert.ok(assinaturaFalsa.saidas.includes(velha.endpoint), 'a assinatura velha sai');
  assert.deepEqual(pm.inscricoes, [{ userVisibleOnly: true, chave: Array.from(N.deB64url(CHAVE_PUB)) }]);
  assert.deepEqual(sonos, [2 * MIN]);
  assert.deepEqual(r, { feito: true, endpoint: 'https://fcm.googleapis.com/fcm/send/t9-nova-1', status: [200, 200] });
  assert.equal(pedir.pedidos.length, 2);
  const [p1, p2] = pedir.pedidos;
  assert.equal(p1.url, CFG.servidor + '/v1/dispositivo');
  assert.equal(p1.init.method, 'PUT');
  assert.deepEqual(p1.init.headers, { 'content-type': 'application/json' });
  assert.equal(p1.init.credentials, 'omit');
  assert.equal(p1.init.referrerPolicy, 'no-referrer');
  assert.deepEqual(Object.keys(p1.corpo), ['dispositivo', 'chave', 'convite', 'assinatura', 'horarios', 'atraso']);
  assert.deepEqual(p1.corpo, { dispositivo: DEV, chave: CH, convite: CONVITE, assinatura: { endpoint: 'https://fcm.googleapis.com/fcm/send/t9-nova-1', keys: { p256dh: P256, auth: AUTH } }, horarios: [AGORA + 30 * MIN, AGORA + DIA], atraso: 240 });
  assert.ok(!JSON.stringify(p1.corpo).includes('Dentista') && !JSON.stringify(p1.corpo).includes('Teste'), 'nada da agenda no corpo');
  assert.deepEqual(p2.corpo.horarios, [AGORA + 30 * MIN, AGORA + 3 * DIA], 'o segundo PUT lê o espelho de novo, com o relógio de então');
  assert.deepEqual(p2.corpo.assinatura, p1.corpo.assinatura);
});

test('tratarTrocaDeAssinatura: usa a newSubscription do evento quando ela é nova; sem convite guardado, o PUT vai sem ele', async () => {
  const nova = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/do-navegador');
  const pm = pushManagerFalso();
  const pedir = pedirFalso([200]);
  const r = plano(await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: Object.assign({}, CFG, { convite: null }), esp: espelho([]) }), pushManager: pm, pedir, evento: { oldSubscription: assinaturaFalsa('https://fcm.googleapis.com/fcm/send/velha'), newSubscription: nova }, relogio: () => AGORA, dormir: async () => {} }));
  assert.equal(pm.inscricoes.length, 0, 'não inscreve de novo');
  assert.equal(r.endpoint, nova.endpoint);
  assert.deepEqual(Object.keys(pedir.pedidos[0].corpo), ['dispositivo', 'chave', 'assinatura', 'horarios', 'atraso']);
  assert.deepEqual(pedir.pedidos[0].corpo.horarios, []);
  // a "nova" igual à velha: inscreve de novo
  const igual = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/mesma');
  const pm2 = pushManagerFalso({ atual: igual });
  await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: CFG, esp: null }), pushManager: pm2, pedir: pedirFalso(), evento: { oldSubscription: igual, newSubscription: igual }, relogio: () => AGORA, dormir: async () => {} });
  assert.equal(pm2.inscricoes.length, 1);
});

test('tratarTrocaDeAssinatura: desligados, sem configuração, configuração estragada ou banco falhando: nada', async () => {
  for (const banco of [bancoFalso({ cfg: Object.assign({}, CFG, { ativo: false }) }), bancoFalso({ cfg: null }), bancoFalso({ cfg: Object.assign({}, CFG, { dispositivo: null }) }), bancoFalso({ cfg: CFG, falhar: { cfg: true } })]) {
    const pm = pushManagerFalso();
    const pedir = pedirFalso();
    const r = plano(await S.tratarTrocaDeAssinatura({ banco, pushManager: pm, pedir, evento: {}, relogio: () => AGORA, dormir: async () => {} }));
    assert.deepEqual(r, { feito: false, motivo: 'desligados' });
    assert.equal(pm.inscricoes.length + pedir.pedidos.length, 0);
  }
});

test('tratarTrocaDeAssinatura: o subscribe falha: nenhum PUT; sem rede: status 0, sem rejeitar', async () => {
  const pedir = pedirFalso();
  const r = plano(await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: CFG }), pushManager: pushManagerFalso({ falhar: true }), pedir, evento: null, relogio: () => AGORA, dormir: async () => {} }));
  assert.deepEqual(r, { feito: false, motivo: 'assinatura' });
  assert.equal(pedir.pedidos.length, 0);
  const semRede = pedirFalso([0, 500]);
  const r2 = plano(await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: CFG }), pushManager: pushManagerFalso(), pedir: semRede, evento: undefined, relogio: () => AGORA, dormir: async () => {} }));
  assert.deepEqual(r2.status, [0, 500]);
});

test('o ouvinte de pushsubscriptionchange entrega o tratamento ao waitUntil (sem IndexedDB aqui: não faz nada e não rejeita)', async () => {
  const sw = carregarSW({ registration: { scope: ESCOPO, pushManager: pushManagerFalso() } });
  const esperas = [];
  sw.ouvintes.pushsubscriptionchange[0]({ oldSubscription: null, newSubscription: null, waitUntil: (p) => esperas.push(p) });
  assert.equal(esperas.length, 1);
  assert.deepEqual(plano(await esperas[0]), { feito: false, motivo: 'desligados' });
});

test('o ouvinte de push: um de cada vez, e entrega o tratamento ao waitUntil (sem IndexedDB aqui: nada a mostrar)', async () => {
  const reg = registroFalso();
  const sw = carregarSW({ registration: Object.assign({ scope: ESCOPO }, reg) });
  const esperas = [];
  sw.ouvintes.push[0]({ data: null, waitUntil: (p) => esperas.push(p) });
  sw.ouvintes.push[0]({ data: null, waitUntil: (p) => esperas.push(p) });
  assert.equal(esperas.length, 2);
  const [a, b] = (await Promise.all(esperas)).map(plano);
  assert.equal(a.generico, true);
  assert.equal(b.generico, true);
  assert.ok(sw.avisos.some((x) => x.includes('espelho')), 'avisou no console que não leu o espelho');
});

// ---------- a agenda dividida com outro aparelho (22/12/2026) ----------
async function cofreFalso(esp, { rotulo = 'espelho:' + DEV } = {}) {
  const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(rotulo) }, chave, new TextEncoder().encode(JSON.stringify(esp)));
  return { cofre: { cofre: 'c'.repeat(32), acesso: 'd'.repeat(64), chave }, corpo: Buffer.concat([iv, Buffer.from(c)]).toString('base64url') };
}
const { AvisosSW: SC, avisos: avisosSC } = carregarSW({ TextEncoder, TextDecoder, AbortController });
const pedirEspelho = (corpo, { ok = true, espera = 0 } = {}) => {
  const p = async (url, init) => { p.pedidos.push({ url, metodo: init.method, corpo: JSON.parse(init.body) }); if (espera) await new Promise((r) => setTimeout(r, espera)); return { ok, json: async () => ({ ok, corpo }) }; };
  p.pedidos = [];
  return p;
};
const comCofre = (banco, cofre) => Object.assign(banco, { lerCofre: async () => cofre });

test('espelhoDaVez: o espelho que o outro aparelho deixou, se é mais novo que o daqui; o teste daqui continua', async () => {
  const daqui = espelho([aviso('velho', AGORA), aviso('t', AGORA, { tipo: 'teste', chave: 'teste@1' })]);
  const deLa = { versao: 1, geradoEm: daqui.geradoEm + 1, itens: [aviso('novo', AGORA)] };
  const { cofre, corpo } = await cofreFalso(deLa), pedir = pedirEspelho(corpo), banco = comCofre(bancoFalso({ esp: daqui, cfg: CFG }), cofre);
  const r = plano(await SC.espelhoDaVez({ banco, pedir, subtle: crypto.subtle }));
  assert.deepEqual(r.itens.map((i) => i.chave), ['novo@' + AGORA, 'teste@1']);
  assert.deepEqual(pedir.pedidos, [{ url: CFG.servidor + '/v1/cofre/espelho', metodo: 'POST', corpo: { cofre: cofre.cofre, acesso: cofre.acesso, dispositivo: DEV } }]);
  // e o push mostra o que veio de lá
  const registro = registroFalso();
  await SC.tratarPush({ banco: Object.assign({}, banco, { lerEspelho: () => SC.espelhoDaVez({ banco, pedir, subtle: crypto.subtle }) }), registro, agora: AGORA });
  assert.deepEqual(registro.chamadas.map((c) => c.titulo).includes('Compromisso novo'), true);
  assert.deepEqual(registro.chamadas.map((c) => c.titulo).includes('Compromisso velho'), false, 'apagado lá, não avisa aqui');
});

test('espelhoDaVez: o daqui vale se é o mais novo, se nada veio, se não abre, sem rede, com demora ou sem agenda dividida', async () => {
  const daqui = espelho([aviso('a', AGORA)]);
  const caso = async (deLa, op = {}, cfg = CFG, rotulo) => {
    const { cofre, corpo } = await cofreFalso(deLa, rotulo ? { rotulo } : {}), pedir = op.pedir || pedirEspelho('corpo' in op ? op.corpo : corpo, op);
    const r = plano(await SC.espelhoDaVez({ banco: comCofre(bancoFalso({ esp: daqui, cfg }), op.semCofre ? null : cofre), pedir, subtle: crypto.subtle, prazoMs: 60 }));
    return [JSON.stringify(r) === JSON.stringify(plano(daqui)), pedir.pedidos ? pedir.pedidos.length : 0];
  };
  const novo = { versao: 1, geradoEm: AGORA, itens: [] }, velho = { versao: 1, geradoEm: daqui.geradoEm - 1, itens: [] };
  assert.deepEqual(await caso(velho), [true, 1], 'o de lá é mais velho');
  assert.deepEqual(await caso(novo, { corpo: null }), [true, 1], 'ninguém deixou nada');
  assert.deepEqual(await caso(novo, { corpo: 'AAAA' }), [true, 1], 'curto demais');
  assert.deepEqual(await caso(novo, {}, CFG, 'espelho:' + 'f'.repeat(32)), [true, 1], 'o de outro aparelho não abre aqui');
  assert.deepEqual(await caso({ versao: 1, geradoEm: AGORA }), [true, 1], 'sem itens');
  assert.deepEqual(await caso(novo, { ok: false }), [true, 1], 'o servidor recusou');
  assert.deepEqual(await caso(novo, { espera: 300 }), [true, 1], 'demorou');
  assert.deepEqual(await caso(novo, { pedir: async () => { throw new TypeError('Failed to fetch'); } }), [true, 0], 'sem rede');
  assert.deepEqual(await caso(novo, { semCofre: true }), [true, 0], 'agenda só deste aparelho: nenhum pedido');
  assert.deepEqual(await caso(novo, {}, Object.assign({}, CFG, { ativo: false })), [true, 0], 'avisos desligados');
  assert.ok(avisosSC.length && avisosSC.every((x) => !/[0-9a-f]{32}/.test(x)), 'o console não diz nada da ligação');
});

test('espelhoDaVez: sem espelho daqui, o de lá; com o banco falhando, quem chama trata', async () => {
  const { cofre, corpo } = await cofreFalso({ versao: 1, geradoEm: 5, itens: [aviso('x', AGORA)] });
  const r = plano(await SC.espelhoDaVez({ banco: comCofre(bancoFalso({ esp: null, cfg: CFG }), cofre), pedir: pedirEspelho(corpo), subtle: crypto.subtle }));
  assert.equal(r.itens.length, 1);
  await assert.rejects(SC.espelhoDaVez({ banco: comCofre(bancoFalso({ cfg: CFG, falhar: { espelho: true } }), cofre), pedir: pedirEspelho(corpo), subtle: crypto.subtle }));
});

// ---------- correção final da Onda 3: o que não é GET não passa pelo service worker ----------
// O PUT que o app manda ao sair (keepalive, no pagehide) se perdia numa navegação para fora do app com a página
// controlada: o Chromium o entregava a este service worker, e a navegação o descartava. As regras da Static Routing API
// mandam PUT, POST e DELETE direto para a rede; recusadas (ou sem a API), a instalação segue como antes.
test('install: PUT, POST e DELETE direto para a rede (addRoutes), sem derrubar a instalação', async () => {
  const sw = carregarSW({
    caches: { open: async () => ({ addAll: async () => {} }) },
    Request: function Request(u, o) { this.url = u; this.opcoes = o; },
  });
  const evento = (addRoutes) => {
    const esperas = [];
    return { e: Object.assign({ waitUntil: (p) => esperas.push(p) }, addRoutes ? { addRoutes } : {}), esperas };
  };
  let regras = null;
  const a = evento(async (r) => { regras = plano(r); });
  sw.ouvintes.install[0](a.e);
  await Promise.all(a.esperas);
  assert.deepEqual(regras, ['PUT', 'POST', 'DELETE'].map((m) => ({ condition: { requestMethod: m }, source: 'network' })));
  assert.equal(a.esperas.length, 2, 'as regras e o cache');
  // recusadas (um navegador sem a condição requestMethod): a instalação não falha
  const b = evento(async () => { throw new TypeError('condição desconhecida'); });
  sw.ouvintes.install[0](b.e);
  await assert.doesNotReject(Promise.all(b.esperas));
  // addRoutes que lança na hora, e sem a API: só o cache
  const c = evento(() => { throw new TypeError('fora do install'); });
  assert.doesNotThrow(() => sw.ouvintes.install[0](c.e));
  await assert.doesNotReject(Promise.all(c.esperas));
  assert.equal(c.esperas.length, 1);
  const d = evento(null);
  sw.ouvintes.install[0](d.e);
  await Promise.all(d.esperas);
  assert.equal(d.esperas.length, 1, 'sem a API, só o cache');
});

// ---------- a letra (v22) ----------
// O Google responde à mesma folha de estilo ora com um arquivo, ora com outro. Buscada de novo a cada abertura, a folha trocava de
// arquivo sem o app perceber, e sem internet ele abria com a letra do sistema.
const FOLHA_A = '/* latin-ext */\n@font-face {\n  src: url(https://fonts.gstatic.com/s/ibmplexsans/v23/ext.woff2) format(\'woff2\');\n  unicode-range: U+0100-02BA;\n}\n/* latin */\n@font-face {\n  src: url(https://fonts.gstatic.com/s/ibmplexsans/v23/latina.woff2) format(\'woff2\');\n  unicode-range: U+0000-00FF, U+0131;\n}\n';
const FOLHA_B = FOLHA_A.replace('s/ibmplexsans/v23/ext.woff2', 'l/font?kit=ext&v=v23').replace('s/ibmplexsans/v23/latina.woff2', 'l/font?kit=latina&v=v23');
const ARQ_A = 'https://fonts.gstatic.com/s/ibmplexsans/v23/latina.woff2', ARQ_B = 'https://fonts.gstatic.com/l/font?kit=latina&v=v23';
function swComLetra({ guardado = {}, rede, extra = {} }) {
  const caches = new Map(Object.entries(guardado).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const pedidos = [];
  const abrir = (k) => {
    if (!caches.has(k)) caches.set(k, new Map());
    const c = caches.get(k), url = (r) => (typeof r === 'string' ? r : r.url);
    return { addAll: async () => {}, match: async (r) => c.get(url(r)), put: async (r, v) => { c.set(url(r), v); }, keys: async () => [...c.keys()].map((u) => ({ url: u })) };
  };
  const sw = carregarSW({
    ...extra,
    caches: { open: async (k) => abrir(k), keys: async () => [...caches.keys()], delete: async (k) => caches.delete(k) },
    clients: { claim: async () => {} },
    Request: function Request(u, o) { this.url = u; this.opcoes = o; },
    Response: { error: () => 'erro' },
    fetch: async (r) => { const u = typeof r === 'string' ? r : r.url; pedidos.push(u); return rede(u); },
  });
  const passar = async (tipo, extra = {}) => {
    const esperas = []; let dada;
    sw.ouvintes[tipo][0](Object.assign({ waitUntil: (p) => esperas.push(p), respondWith: (p) => { dada = p; } }, extra));
    await Promise.all(esperas); return dada;
  };
  const LETRA = sw.valor("typeof LETRA === 'undefined' ? null : LETRA"), CACHE = sw.valor('CACHE');
  const pedir = (url) => passar('fetch', { request: { url, method: 'GET', mode: 'no-cors', destination: '' } });
  return { passar, pedir, pedidos, LETRA, CACHE, chaves: () => [...(caches.get(CACHE) || new Map()).keys()].sort(), caches: () => [...caches.keys()].sort() };
}
const texto = (corpo, extra = {}) => Object.assign({ ok: true, status: 200, type: 'cors', corpo, text: async () => corpo, clone() { return this; } }, extra);

test('a letra: a instalação guarda a folha do Google e o arquivo que ela pede, juntos, seja qual for o arquivo', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [folha, arquivo] of [[FOLHA_A, ARQ_A], [FOLHA_B, ARQ_B]]) {
    const s = swComLetra({ rede: (u) => texto(u.includes('googleapis') ? folha : 'letra') });
    assert.ok(s.LETRA && html.includes('<link href="' + s.LETRA + '" rel="stylesheet">'), 'a mesma folha que a página pede');
    await s.passar('install');
    assert.deepEqual(s.chaves(), [arquivo, s.LETRA].sort());
  }
});

test('a letra: guardada, não é buscada de novo; sem ela, vem da rede e fica', async () => {
  let folha = FOLHA_A;
  const s = swComLetra({ rede: (u) => texto(u.includes('googleapis') ? folha : 'letra') });
  await s.passar('install');
  s.pedidos.length = 0; folha = FOLHA_B; // o Google passou a mandar a outra
  assert.equal((await s.pedir(s.LETRA)).corpo, FOLHA_A);
  assert.equal((await s.pedir(ARQ_A)).corpo, 'letra');
  assert.deepEqual(s.pedidos, [], 'nada foi à rede');
  assert.deepEqual(s.chaves(), [ARQ_A, s.LETRA].sort());
  const EXT = 'https://fonts.gstatic.com/s/ibmplexsans/v23/ext.woff2'; // um nome com uma letra de fora do português
  assert.equal((await s.pedir(EXT)).corpo, 'letra');
  assert.deepEqual(s.pedidos, [EXT]);
  assert.ok(s.chaves().includes(EXT));
});

test('a letra: sem o Google na instalação, nada trava, e a da versão de antes vem junto (com qualquer dos endereços)', async () => {
  for (const [folha, arquivo] of [[FOLHA_A, ARQ_A], [FOLHA_B, ARQ_B]]) {
    const s0 = swComLetra({ rede: () => { throw new TypeError('sem rede'); } });
    const s = swComLetra({
      guardado: { 'agenda-shell-v1': { [s0.LETRA]: texto(folha), [arquivo]: texto('letra'), 'https://fonts.gstatic.com/s/outra/v1/x.woff2': texto('outra') }, 'brew-shell-v9': {} },
      rede: () => { throw new TypeError('sem rede'); },
    });
    await assert.doesNotReject(s.passar('install'));
    await s.passar('activate');
    assert.deepEqual(s.chaves(), [arquivo, s.LETRA].sort());
    assert.deepEqual(s.caches(), ['brew-shell-v9', s.CACHE].sort(), 'só o cache velho da Agenda saiu');
  }
  // com o par novo já guardado, o velho não vem junto
  const s = swComLetra({ guardado: { 'agenda-shell-v1': { [ARQ_B]: texto('velha') } }, rede: (u) => texto(u.includes('googleapis') ? FOLHA_A : 'letra') });
  await s.passar('install'); await s.passar('activate');
  assert.deepEqual(s.chaves(), [ARQ_A, s.LETRA].sort());
});

test('a letra: o Google que não responde não segura a instalação', async () => {
  const prazos = [];
  const s = swComLetra({ rede: () => new Promise(() => {}), extra: { setTimeout: (f, ms) => { prazos.push(ms); return setTimeout(f, 1); } } });
  await s.passar('install');
  assert.deepEqual(prazos, [8000]);
});

test('a letra: um arquivo que não vem não deixa a folha sozinha no cache', async () => {
  const s = swComLetra({ rede: (u) => (u.includes('googleapis') ? texto(FOLHA_A) : texto('', { ok: false, status: 503 })) });
  await s.passar('install');
  assert.deepEqual(s.chaves(), []);
});

// ---------- correção dos avisos (18/12/2026): o recibo, a versão, a troca de assinatura e o teste agendado ----------
test('tratarPush: com algo mostrado, devolve os tipos e a chave do teste (o recibo os usa)', async () => {
  const reg = registroFalso();
  const teste = N.itemTeste(AGORA);
  const r = plano(await S.tratarPush({ banco: bancoFalso({ esp: espelho([aviso('a', AGORA), teste]) }), registro: reg, agora: AGORA + 2000 }));
  assert.deepEqual(r.tipos.sort(), ['aviso', 'teste']);
  assert.equal(r.teste, teste.chave);
  const s = plano(await S.tratarPush({ banco: bancoFalso({ esp: espelho([aviso('b', AGORA)]) }), registro: registroFalso(), agora: AGORA }));
  assert.equal(s.teste, null);
});

test('reciboDe: só tipos conhecidos, a contagem, a chave do teste válida, o genérico e a hora do aparelho; nunca título', () => {
  assert.deepEqual(plano(S.reciboDe({ mostrou: ['a@1', 'teste@2'], tipos: ['aviso', 'teste', 'outro'], teste: 'teste@2' }, AGORA + 0.4)),
    { tipos: ['aviso', 'teste'], mostrou: 2, teste: 'teste@2', generico: false, emAparelho: AGORA });
  assert.deepEqual(plano(S.reciboDe({ mostrou: [], podou: [], generico: true }, AGORA)), { tipos: [], mostrou: 0, teste: null, generico: true, emAparelho: AGORA });
  assert.equal(S.reciboDe({ mostrou: [], teste: 'x'.repeat(60) }, AGORA).teste, null);
  assert.equal(S.reciboDe({ mostrou: [], teste: 'teste@1<script>' }, AGORA).teste, null);
  assert.deepEqual(plano(S.reciboDe(null, AGORA)), { tipos: [], mostrou: 0, teste: null, generico: false, emAparelho: AGORA });
});

function bancoRecibo(cfg, falhar = {}) {
  const b = { cfg, recibos: [],
    lerCfg: async () => { if (falhar.cfg) throw new Error('banco'); return b.cfg; },
    gravarRecibo: async (r) => { if (falhar.gravar) throw new Error('banco'); b.recibos.push(plano(r)); } };
  return b;
}
test('confirmarRecebimento: as janelas do app recebem { avisoRecebido }, o banco guarda o recibo e o servidor recebe o POST', async () => {
  const recibo = S.reciboDe({ mostrou: ['teste@1'], tipos: ['teste'], teste: 'teste@1' }, AGORA);
  const doApp = janela(ESCOPO + '?x'), outroApp = janela('http://localhost:8765/brew/');
  const banco = bancoRecibo(CFG);
  const pedir = pedirFalso([200]);
  const st = await S.confirmarRecebimento({ recibo, banco, clients: clientsFalsos([doApp, outroApp]), escopo: ESCOPO, pedir });
  assert.equal(st, 200);
  assert.deepEqual(doApp.mensagens, [{ avisoRecebido: plano(recibo) }]);
  assert.deepEqual(outroApp.mensagens, [], 'a origem é compartilhada: só as janelas do escopo');
  assert.deepEqual(banco.recibos, [plano(recibo)]);
  assert.equal(pedir.pedidos.length, 1);
  const p = pedir.pedidos[0];
  assert.equal(p.url, CFG.servidor + '/v1/recebido');
  assert.equal(p.init.method, 'POST');
  assert.equal(p.init.credentials, 'omit');
  assert.equal(p.init.referrerPolicy, 'no-referrer');
  assert.deepEqual(Object.keys(p.corpo), ['dispositivo', 'chave', 'tipos', 'mostrou', 'teste', 'generico', 'emAparelho']);
  assert.deepEqual(p.corpo, { dispositivo: DEV, chave: CH, tipos: ['teste'], mostrou: 1, teste: 'teste@1', generico: false, emAparelho: AGORA });
});

test('confirmarRecebimento: desligados ou sem configuração, nada vai ao servidor; falhas e demora nunca rejeitam', async () => {
  const recibo = S.reciboDe({ mostrou: ['a@1'], tipos: ['aviso'] }, AGORA);
  for (const cfg of [null, Object.assign({}, CFG, { ativo: false }), Object.assign({}, CFG, { chave: 'curta' })]) {
    const pedir = pedirFalso();
    assert.equal(await S.confirmarRecebimento({ recibo, banco: bancoRecibo(cfg), clients: clientsFalsos([]), escopo: ESCOPO, pedir }), null);
    assert.equal(pedir.pedidos.length, 0);
  }
  // o banco falha ao gravar e ao ler; clients sem matchAll; o servidor sem rede
  assert.equal(await S.confirmarRecebimento({ recibo, banco: bancoRecibo(CFG, { gravar: true, cfg: true }), clients: {}, escopo: ESCOPO, pedir: pedirFalso() }), null);
  assert.equal(await S.confirmarRecebimento({ recibo, banco: bancoRecibo(CFG), clients: clientsFalsos([]), escopo: ESCOPO, pedir: pedirFalso([0]) }), 0);
  // o servidor que não responde: o prazo encerra
  const lento = () => new Promise(() => {});
  const t0 = Date.now();
  assert.equal(await S.confirmarRecebimento({ recibo, banco: bancoRecibo(CFG), clients: clientsFalsos([]), escopo: ESCOPO, pedir: lento, prazoMs: 30 }), 0);
  assert.ok(Date.now() - t0 < 2000);
  // uma janela que fecha no meio (postMessage lança) não impede o resto
  const quebrada = janela(ESCOPO);
  quebrada.postMessage = () => { throw new Error('InvalidStateError'); };
  const pedir = pedirFalso([200]);
  assert.equal(await S.confirmarRecebimento({ recibo, banco: bancoRecibo(CFG), clients: clientsFalsos([quebrada]), escopo: ESCOPO, pedir }), 200);
});

test('o ouvinte de push: o recibo vai depois de mostrar e o waitUntil devolve o que tratarPush fez', async () => {
  const reg = registroFalso();
  const pedidos = [];
  const doApp = janela(ESCOPO);
  const sw = carregarSW({
    registration: Object.assign({ scope: ESCOPO }, reg), clients: clientsFalsos([doApp]),
    fetch: async (url, init) => { pedidos.push(url); return { status: 200 }; },
  });
  const esperas = [];
  sw.ouvintes.push[0]({ data: null, waitUntil: (p) => esperas.push(p) });
  const r = plano(await esperas[0]);
  assert.equal(r.generico, true, 'sem IndexedDB aqui: nada a mostrar');
  assert.deepEqual(doApp.mensagens.map((m) => Object.keys(m)), [['avisoRecebido']]);
  assert.equal(doApp.mensagens[0].avisoRecebido.generico, true);
  assert.deepEqual(pedidos, [], 'sem configuração no banco: nada ao servidor');
});

test('o ouvinte de message: { pergunta: "versao" } responde a versão pela porta (ou a quem perguntou); o resto é ignorado', () => {
  const respostas = [];
  const porta = { postMessage: (m) => respostas.push(['porta', m]) };
  const fonte = { postMessage: (m) => respostas.push(['fonte', m]) };
  ouvintes.message[0]({ data: { pergunta: 'versao' }, ports: [porta], source: fonte });
  ouvintes.message[0]({ data: { pergunta: 'versao' }, ports: [], source: fonte });
  ouvintes.message[0]({ data: { abrir: 'x' }, ports: [porta], source: fonte });
  ouvintes.message[0]({ data: null, ports: [porta] });
  assert.deepEqual(plano(respostas), [['porta', { versao: 'agenda-shell-v47' }], ['fonte', { versao: 'agenda-shell-v47' }]]);
});

test('tratarTrocaDeAssinatura: a atual que não é a velha fica e é usada (o navegador já trocou); a velha sai', async () => {
  const velha = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/velha-2');
  const boa = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/ja-trocada');
  const pm = pushManagerFalso({ atual: boa });
  assinaturaFalsa.saidas.length = 0;
  const pedir = pedirFalso([200, 200]);
  const r = plano(await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: CFG, esp: espelho([]) }), pushManager: pm, pedir, evento: { oldSubscription: velha, newSubscription: null }, relogio: () => AGORA, dormir: async () => {} }));
  assert.equal(r.endpoint, boa.endpoint);
  assert.equal(pm.inscricoes.length, 0, 'não inscreve de novo');
  assert.deepEqual(assinaturaFalsa.saidas, [], 'a assinatura boa não é cancelada');
  // sem a velha no evento e com uma atual: usa a atual
  const pm2 = pushManagerFalso({ atual: boa });
  const r2 = plano(await S.tratarTrocaDeAssinatura({ banco: bancoFalso({ cfg: CFG, esp: null }), pushManager: pm2, pedir: pedirFalso([200, 200]), evento: {}, relogio: () => AGORA, dormir: async () => {} }));
  assert.equal(r2.endpoint, boa.endpoint);
  assert.equal(pm2.inscricoes.length, 0);
});

test('tratarTrocaDeAssinatura: o segundo PUT relê a configuração e a assinatura; desligados no meio, não manda', async () => {
  const banco = bancoFalso({ cfg: CFG, esp: espelho([aviso('d1', AGORA + 30 * MIN)]) });
  const pm = pushManagerFalso();
  const pedir = pedirFalso([200, 200]);
  const r = plano(await S.tratarTrocaDeAssinatura({ banco, pushManager: pm, pedir, evento: null, relogio: () => AGORA,
    dormir: async () => { banco.cfg = Object.assign({}, CFG, { ativo: false }); } }));
  assert.deepEqual(r.status, [200]);
  assert.equal(pedir.pedidos.length, 1);
  // a assinatura trocou de novo no meio: o segundo PUT leva a atual
  const banco2 = bancoFalso({ cfg: CFG, esp: espelho([]) });
  const pm2 = pushManagerFalso();
  const pedir2 = pedirFalso([200, 200]);
  await S.tratarTrocaDeAssinatura({ banco: banco2, pushManager: pm2, pedir: pedir2, evento: null, relogio: () => AGORA,
    dormir: async () => { pm2.atual = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/outra-no-meio'); } });
  assert.equal(pedir2.pedidos[1].corpo.assinatura.endpoint, 'https://fcm.googleapis.com/fcm/send/outra-no-meio');
});

test('horariosDoEspelho: o teste agendado ("com o app fechado") vai, como em Nucleo.horariosParaEnviar', () => {
  const q = AGORA + 60 * 1000;
  const itens = [N.itemTeste(AGORA), N.itemTesteFechado(q), aviso('a', AGORA + 30 * MIN)];
  assert.deepEqual(plano(S.horariosDoEspelho(espelho(itens), AGORA)), [q, AGORA + 30 * MIN]);
  assert.deepEqual(plano(S.horariosDoEspelho(espelho(itens), AGORA)), plano(N.horariosParaEnviar(itens, AGORA)));
});

// ---------- 25/12/2026: o aviso que chega tarde, o histórico e o que anda com o app fechado ----------
test('o aviso que chega tarde: o que ainda serve aparece com som; até quando, conforme o tipo', async () => {
  const H = 60 * MIN, inicio = AGORA + 40 * MIN;
  assert.equal(S.valeAte(aviso('a', AGORA - 2 * H, { inicio })), inicio, 'o aviso serve até o compromisso começar');
  assert.equal(S.valeAte(aviso('a', AGORA)), AGORA + 45 * MIN, 'sem o começo, 45 min');
  assert.equal(S.valeAte(resumo('2026-12-08', AGORA)), AGORA + 4 * H, 'o resumo, 4 h');
  assert.equal(S.valeAte(N.itemTeste(AGORA)), AGORA + 45 * MIN);
  const banco = bancoFalso({ esp: espelho([aviso('dentista', AGORA - 2 * H, { titulo: 'Dentista', inicio }), resumo('2026-12-08', AGORA - 3 * H), aviso('passou', AGORA - 2 * H, { inicio: AGORA - H })]) });
  const reg = registroFalso(), r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA }));
  assert.deepEqual(r.mostrou, ['resumo@' + (AGORA - 3 * H), 'dentista@' + (AGORA - 2 * H)]);
  assert.equal(reg.chamadas[1].opcoes.body, '15:00 · Saúde · em 40 min', 'o relativo é o de agora');
  assert.equal(reg.chamadas[1].opcoes.silent, false);
  assert.deepEqual(r.itens.map((i) => i.titulo), ['Hoje: 2 compromissos', 'Dentista'], 'o histórico sabe o que apareceu');
});

test('o aviso que já não serve diz, em silêncio, que chegou atrasado: um só, o mais recente, e nenhum volta depois', async () => {
  const H = 60 * MIN, banco = bancoFalso({ esp: espelho([aviso('cedo', AGORA - 3 * H, { inicio: AGORA - 2.5 * H }), aviso('tarde', AGORA - 2 * H, { titulo: 'Dentista', inicio: MS(2026, 12, 8, 13, 0) }), aviso('antigo', AGORA - 5 * H, { inicio: AGORA - 5 * H })]) });
  const reg = registroFalso(), r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA }));
  assert.deepEqual(reg.chamadas.map((c) => [c.titulo, c.opcoes.body, c.opcoes.silent, c.opcoes.tag]), [['Dentista', 'Era às 13:00. Este aviso chegou atrasado.', true, 'aviso-tarde']]);
  assert.deepEqual(r.mostrou, [], 'não conta como avisado na hora');
  assert.deepEqual(r.atrasados.map((i) => i.chave), ['cedo@' + (AGORA - 3 * H), 'tarde@' + (AGORA - 2 * H)], 'o de 5 h atrás passou do atraso aceito');
  const de_novo = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA + MIN }));
  assert.equal(de_novo.atrasados, undefined);
});

test('local (o app aberto pede): mostra o compromisso que o push não trouxe, uma vez; sem nada, não faz nada; o resumo e o teste não', async () => {
  const banco = bancoFalso({ esp: espelho([aviso('a', AGORA - MIN), resumo('2026-12-08', AGORA - MIN), N.itemTeste(AGORA - MIN)]) }), reg = registroFalso();
  const r = plano(await S.tratarPush({ banco, registro: reg, agora: AGORA, local: true }));
  assert.deepEqual(reg.chamadas.map((c) => c.opcoes.tag), ['aviso-a'], 'o teste nunca passa por recebido sem um push');
  assert.deepEqual(r.mostrou, ['a@' + (AGORA - MIN)]);
  assert.deepEqual(plano(await S.tratarPush({ banco, registro: reg, agora: AGORA, local: true })), { mostrou: [], podou: [] });
  assert.equal(reg.chamadas.length, 1);
});

test('local: abrir a Agenda pouco antes da hora não adianta o aviso; quem o mostra é o push, na hora e com som', async () => {
  const quando = AGORA + 60 * 1000, banco = bancoFalso({ esp: espelho([aviso('a', quando), aviso('b', quando + 30 * 1000)]) }), reg = registroFalso();
  for (const falta of [90, 60, 20, 1]) assert.deepEqual(plano(await S.tratarPush({ banco, registro: reg, agora: quando - falta * 1000, local: true })), { mostrou: [], podou: [] }, falta + ' s antes');
  assert.equal(reg.chamadas.length, 0);
  // o push das 17:45 de 26/12/2026 chegou a um celular que já tinha mostrado o aviso: o recibo dizia "nada"
  const veio = await S.tratarPush({ banco, registro: reg, agora: quando + 12 * 1000 });
  assert.deepEqual(plano(S.reciboDe(veio, quando)).mostrou, 2, 'o push continua cobrindo os 90 s seguintes');
  assert.ok(reg.chamadas.every((c) => c.opcoes.silent === false));
  // na hora, sem o push, o app aberto mostra o que venceu, e só ele
  const outro = bancoFalso({ esp: espelho([aviso('a', quando), aviso('b', quando + 30 * 1000)]) }), reg2 = registroFalso();
  assert.deepEqual(plano(await S.tratarPush({ banco: outro, registro: reg2, agora: quando + 25 * 1000, local: true })).mostrou, ['a@' + quando]);
});

test('o histórico: o que cada push fez, sem crescer para sempre (7 dias, 60 anotações)', () => {
  const c = plano(S.chegadaDe({ mostrou: ['a@1'], itens: [{ chave: 'a@1', quando: 1, tipo: 'aviso', titulo: 'A' }] }, AGORA));
  assert.deepEqual(c, { em: AGORA, itens: [{ chave: 'a@1', quando: 1, tipo: 'aviso', titulo: 'A' }], atrasados: [], nada: false, local: false });
  assert.deepEqual(plano(S.chegadaDe({ mostrou: [], generico: true }, AGORA)), { em: AGORA, itens: [], atrasados: [], nada: true, local: false });
  assert.equal(S.chegadaDe({ mostrou: [], itens: [] }, AGORA, true).local, true);
  const velha = { em: AGORA - 8 * DIA, itens: [] }, muitas = Array.from({ length: 70 }, (_, i) => ({ em: AGORA - i, itens: [] }));
  assert.equal(S.juntarChegada([velha], c, AGORA).length, 1);
  assert.equal(S.juntarChegada(muitas, c, AGORA).length, 60);
  assert.equal(S.juntarChegada('estragado', c, AGORA).length, 1);
});

test('reporHorarios: com o app fechado, manda os horários do espelho; a inscrição que morreu é refeita, só com a permissão dada', async () => {
  const reposto = [], banco = (x) => Object.assign(bancoFalso(x), { gravarReposto: async (r) => { reposto.push(plano(r)); } });
  const esp = espelho([aviso('a', AGORA + 60 * MIN), aviso('passou', AGORA - MIN)]);
  const viva = assinaturaFalsa('https://fcm.googleapis.com/fcm/send/viva'), pm = pushManagerFalso({ atual: viva }), pedir = pedirFalso([200]);
  assert.deepEqual(plano(await S.reporHorarios({ banco: banco({ cfg: CFG, esp }), pushManager: pm, permissao: 'granted', pedir, relogio: () => AGORA })), { feito: true, nova: false, status: 200 });
  assert.deepEqual(pedir.pedidos.map((p) => [p.init.method, p.corpo.assinatura.endpoint, p.corpo.horarios, p.corpo.atraso]), [['PUT', viva.endpoint, [AGORA + 60 * MIN], 240]]);
  assert.deepEqual(reposto, [{ em: AGORA, feito: true, nova: false, status: 200 }]);
  // sem inscrição: refaz com a permissão; sem ela, não insiste
  const morta = pushManagerFalso(), p2 = pedirFalso([200]);
  assert.equal(plano(await S.reporHorarios({ banco: banco({ cfg: CFG, esp }), pushManager: morta, permissao: 'granted', pedir: p2, relogio: () => AGORA })).nova, true);
  assert.equal(morta.inscricoes.length, 1);
  assert.deepEqual([pedir.pedidos[0].corpo.volta, p2.pedidos[0].corpo.volta], [undefined, 'fundo'], 'a volta diz quem a fez');
  const p3 = pedirFalso([200]);
  assert.deepEqual(plano(await S.reporHorarios({ banco: banco({ cfg: CFG, esp }), pushManager: pushManagerFalso(), permissao: 'denied', pedir: p3, relogio: () => AGORA })), { feito: false, motivo: 'assinatura' });
  assert.equal(p3.pedidos.length, 0);
});

test('reporHorarios: desligados, ou sem conseguir ler o espelho, nada vai (uma lista vazia apagaria os horários do servidor); sem rede, status 0', async () => {
  const viva = () => pushManagerFalso({ atual: assinaturaFalsa('https://fcm.googleapis.com/fcm/send/v') });
  for (const x of [{ cfg: null }, { cfg: Object.assign({}, CFG, { ativo: false }) }, { cfg: CFG, esp: null }, { cfg: CFG, falhar: { espelho: true } }]) {
    const pedir = pedirFalso([200]);
    assert.equal((await S.reporHorarios({ banco: bancoFalso(x), pushManager: viva(), permissao: 'granted', pedir, relogio: () => AGORA })).feito, false);
    assert.equal(pedir.pedidos.length, 0, JSON.stringify(x));
  }
  assert.deepEqual(plano(await S.reporHorarios({ banco: bancoFalso({ cfg: CFG, esp: espelho([]) }), pushManager: viva(), permissao: 'granted', pedir: pedirFalso([0]), relogio: () => AGORA })), { feito: false, nova: false, status: 0 });
});

test('os ouvintes de sync e periodicsync só atendem o nosso nome; message { pedido: "mostrar" } fica no waitUntil', async () => {
  const sw = carregarSW(), esperas = [], ev = (x) => Object.assign({ waitUntil: (p) => esperas.push(p) }, x);
  sw.ouvintes.sync[0](ev({ tag: 'outro-app' }));
  sw.ouvintes.periodicsync[0](ev({ tag: 'outro-app' }));
  assert.equal(esperas.length, 0);
  sw.ouvintes.message[0](ev({ data: { pedido: 'mostrar' }, ports: [] }));
  assert.equal(esperas.length, 1);
  assert.deepEqual(plano(await esperas[0]).mostrou, []);
});
