import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// T8 (Onda 3): avisos, parte 1. O campo `aviso` da tarefa (dados, série, Duplicar, folha), a configuração e o convite,
// o planejamento (planejarAvisos, horariosDe), a decisão do PUT, os textos e o corpo do PUT (privacidade).
// As horas são locais (new Date(a, m, d, h, min)): os testes valem em qualquer fuso.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
const AGORA = new Date(2026, 11, 8, 10, 0);
const MS = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const AGORA_MS = AGORA.getTime();
const MIN = 60000;
const DIA = 86400000;
const tar = (id, extra = {}) => ({ id, titulo: id, data: HOJE, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const R = (o) => Object.assign({ intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, o);
const base = (o = {}) => Object.assign({ titulo: 'Baile', data: HOJE, hora: '21:00', cat: 'forro', nota: '', fotos: [] }, o);
const temAviso = (t) => Object.prototype.hasOwnProperty.call(t, 'aviso');
const CFG = { antecedencia: 30, resumo: { ativo: false, hora: '07:30' }, cats: N.CATS_PADRAO };
const planejar = (tarefas, agora = AGORA_MS, cfg = CFG) => plano(N.planejarAvisos(tarefas, agora, cfg));
const so = (itens, tipo) => itens.filter((i) => i.tipo === tipo);

// ---------- o campo `aviso`: validação e leitura ----------
test('normalizarAviso e LIMITE_AVISO: minutos inteiros de 0 a 10080 ou false; o resto vira null (o padrão)', () => {
  assert.equal(N.LIMITE_AVISO, 10080);
  for (const v of [0, 1, 10, 30, 60, 1440, 10080, false]) assert.equal(N.normalizarAviso(v), v, String(v));
  for (const v of [undefined, null, true, -1, 10081, 1.5, NaN, Infinity, '30', '', [], {}, [30]]) assert.equal(N.normalizarAviso(v), null, JSON.stringify(v));
});

test('carregar: aviso válido fica; inválido sai só ele e o compromisso fica; nada vira corrompido', () => {
  const tarefas = [
    tar('zero', { aviso: 0 }), tar('dez', { aviso: 10 }), tar('nao', { aviso: false }), tar('max', { aviso: 10080 }),
    tar('acima', { aviso: 10081 }), tar('neg', { aviso: -5 }), tar('frac', { aviso: 2.5 }), tar('texto', { aviso: '30' }),
    tar('true', { aviso: true }), tar('nulo', { aviso: null }), tar('obj', { aviso: { min: 30 } }), tar('sem'),
  ];
  const r = N.carregar(JSON.stringify({ tarefas }));
  assert.equal(r.corrompido, false);
  const ts = r.estado.tarefas;
  assert.equal(ts.length, tarefas.length, 'nenhum compromisso some');
  const av = (id) => ts.find((t) => t.id === id);
  assert.equal(av('zero').aviso, 0);
  assert.equal(av('dez').aviso, 10);
  assert.equal(av('nao').aviso, false);
  assert.equal(av('max').aviso, 10080);
  for (const id of ['acima', 'neg', 'frac', 'texto', 'true', 'nulo', 'obj', 'sem']) assert.equal(temAviso(av(id)), false, id);
  assert.deepEqual(plano(av('acima')), plano(tar('acima')), 'o resto do compromisso não muda');
});

test('validarBackup e exportar: o aviso vai e volta; inválido sai só dele; v1 e v2 sem aviso valem; o app antigo ignora', () => {
  const est = { tarefas: [tar('a', { aviso: 60 }), tar('b', { aviso: 'x' }), tar('c', { aviso: false }), tar('d')], cats: N.CATS_PADRAO };
  const bk = JSON.parse(N.exportar(est, AGORA).conteudo);
  assert.equal(bk.versao, 3);
  assert.equal(bk.tarefas[0].aviso, 60);
  const v = N.validarBackup(bk);
  assert.equal(v.ok, true);
  assert.equal(v.tarefas.length, 4);
  assert.equal(v.tarefas.find((t) => t.id === 'a').aviso, 60);
  assert.equal(temAviso(v.tarefas.find((t) => t.id === 'b')), false);
  assert.equal(v.tarefas.find((t) => t.id === 'c').aviso, false);
  for (const versao of [1, 2]) {
    const antigo = { app: 'agenda', versao, tarefas: [tar('x')], cats: N.CATS_PADRAO, fotos: {} };
    if (versao === 1) delete antigo.fotos;
    assert.equal(N.validarBackup(antigo).ok, true, 'v' + versao);
  }
  // juntar leva o aviso dos que entram e não mexe no dos que ficam
  const j = N.juntar({ tarefas: [tar('a', { aviso: 10 })], cats: N.CATS_PADRAO }, { tarefas: [tar('a', { aviso: 60 }), tar('e', { aviso: 0 })], cats: N.CATS_PADRAO });
  assert.equal(j.tarefas.find((t) => t.id === 'a').aviso, 10);
  assert.equal(j.tarefas.find((t) => t.id === 'e').aviso, 0);
});

test('novaTarefa: aviso válido entra (0 e false também); null, ausente ou inválido ficam sem o campo', () => {
  for (const v of [0, 10, 1440, false]) assert.equal(N.novaTarefa({ titulo: 'x', data: HOJE, hora: '10:00', cat: 'pessoal', aviso: v }, AGORA).aviso, v);
  for (const v of [null, undefined, -1, '10', true]) assert.equal(temAviso(N.novaTarefa({ titulo: 'x', data: HOJE, hora: '10:00', cat: 'pessoal', aviso: v }, AGORA)), false, String(v));
});

test('copiaPara (Duplicar): copia o aviso (0 e false também); sem aviso, a cópia fica sem o campo', () => {
  assert.equal(N.copiaPara(tar('a', { hora: '10:00', aviso: 1440 }), '2026-12-15').aviso, 1440);
  assert.equal(N.copiaPara(tar('a', { hora: '10:00', aviso: 0 }), '2026-12-15').aviso, 0);
  assert.equal(N.copiaPara(tar('a', { hora: '10:00', aviso: false }), '2026-12-15').aviso, false);
  assert.equal(temAviso(N.copiaPara(tar('a', { hora: '10:00' }), '2026-12-15')), false);
  assert.equal(temAviso(N.copiaPara(tar('a', { hora: '10:00', aviso: 'x' }), '2026-12-15')), false);
});

// ---------- o aviso é da série ----------
test('criarSerie: o aviso do formulário vai para todas as ocorrências; sem ele, nenhuma tem o campo', () => {
  const s = N.criarSerie(base({ aviso: 10 }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  assert.ok(s.length > 40);
  assert.ok(s.every((t) => t.aviso === 10));
  const nao = N.criarSerie(base({ aviso: false }), R({ freq: 'dia' }), HOJE, AGORA);
  assert.ok(nao.every((t) => t.aviso === false));
  const sem = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  assert.ok(sem.every((t) => !temAviso(t)));
});

test('completarSeries: as ocorrências novas copiam o aviso do modelo', () => {
  const s = N.criarSerie(base({ aviso: 60 }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const r = N.completarSeries(s, '2027-03-02', AGORA);
  assert.ok(r.acrescentadas > 0);
  assert.ok(r.tarefas.every((t) => t.aviso === 60));
});

test('editarOcorrencia "Este e os próximos": o aviso vai para esta e as próximas não soltas; null volta ao padrão', () => {
  const s = N.criarSerie(base({ aviso: 10 }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const x = s[2];
  assert.equal(N.perguntaSerie(x, { aviso: 60 }, false), 'ambos', 'mudar o aviso pergunta "Só este / Este e os próximos"');
  assert.equal(N.perguntaSerie(x, { aviso: 10 }, false), null, 'o mesmo aviso não pergunta');
  const r = N.editarOcorrencia(s, x.id, { aviso: 60 }, { modo: 'proximos' }, HOJE, AGORA);
  const depois = r.tarefas;
  for (const t of depois) assert.equal(t.aviso, t.data >= x.data ? 60 : 10, t.id);
  assert.deepEqual(N.desfazerSerie(depois, r.desfazer), s, 'o Desfazer devolve tudo como era');
  // de volta ao padrão: o campo sai das próximas
  const p = N.editarOcorrencia(depois, x.id, { aviso: null }, { modo: 'proximos' }, HOJE, AGORA);
  for (const t of p.tarefas) assert.equal(temAviso(t), t.data < x.data, t.id);
  // 0 ("na hora") e false ("não avisar") também vão
  const z = N.editarOcorrencia(s, x.id, { aviso: 0 }, { modo: 'proximos' }, HOJE, AGORA);
  assert.ok(z.tarefas.filter((t) => t.data >= x.data).every((t) => t.aviso === 0));
  const f = N.editarOcorrencia(s, x.id, { aviso: false }, { modo: 'proximos' }, HOJE, AGORA);
  assert.ok(f.tarefas.filter((t) => t.data >= x.data).every((t) => t.aviso === false));
});

test('editarOcorrencia "Só este": o aviso muda só nela, que fica solta; "Este e os próximos" depois não a toca', () => {
  const s = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const x = s[3];
  const r = N.editarOcorrencia(s, x.id, { aviso: 1440 }, { modo: 'so' }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(y.aviso, 1440);
  assert.equal(y.serie.solta, true);
  assert.equal(r.tarefas.filter((t) => temAviso(t)).length, 1);
  const p = N.editarOcorrencia(r.tarefas, s[1].id, { aviso: 10 }, { modo: 'proximos' }, HOJE, AGORA);
  assert.equal(p.tarefas.find((t) => t.id === x.id).aviso, 1440, 'a solta fica como ficou');
  assert.ok(p.tarefas.filter((t) => t.data >= s[1].data && t.id !== x.id).every((t) => t.aviso === 10));
});

test('editarOcorrencia com regra nova: a série nova a partir desta leva o aviso dela', () => {
  const s = N.criarSerie(base({ aviso: 10 }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const x = s[2];
  const r = N.editarOcorrencia(s, x.id, { aviso: 60 }, { modo: 'proximos', regra: R({ freq: 'semana', dias: [2, 4], inicio: x.data }) }, HOJE, AGORA);
  const nova = r.tarefas.filter((t) => t.serie && t.serie.id !== x.serie.id);
  assert.ok(nova.length > 10);
  assert.ok(nova.every((t) => t.aviso === 60));
  assert.ok(r.tarefas.filter((t) => t.serie && t.serie.id === x.serie.id).every((t) => t.aviso === 10), 'as de antes ficam');
});

test('tornarSerie: o avulso que passa a se repetir leva o aviso para a série', () => {
  const t = tar('solo', { hora: '09:00', aviso: 0 });
  const r = N.editarOcorrencia([t], 'solo', {}, { modo: 'so', regra: R({ freq: 'dia' }) }, HOJE, AGORA);
  assert.ok(r.tarefas.length > 300);
  assert.ok(r.tarefas.every((x) => x.aviso === 0));
});

test('restaurarDaLixeira: a solta "igual à série" compara também o aviso (é campo da série)', () => {
  // só o contrato: o aviso entra na igualdade dos campos da série
  const s = N.criarSerie(base({ aviso: 10 }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const ap = N.apagarSerie(s, s[2].id, 'proximos');
  const apagadoEm = AGORA_MS;
  const lixeira = ap.removidas.map((t) => Object.assign(plano(t), { apagadoEm }));
  const r = N.restaurarDaLixeira(ap.tarefas, lixeira, lixeira.map((t) => t.id));
  assert.equal(r.modo, 'exato');
  assert.ok(r.vivas.every((t) => t.aviso === 10));
});

// ---------- a folha: alterações ----------
test('camposMudados e folhaSuja: mudar o aviso conta na edição (0, false, minutos e o padrão); no novo, só o aviso não', () => {
  const ab = { id: 'a', titulo: 'X', onde: '', nota: '', data: HOJE, hora: '10:00', cat: 'pessoal', feito: false, fotos: [] };
  assert.deepEqual(plano(N.camposMudados(ab, Object.assign({}, ab, { aviso: null }))), {}, 'sem a chave e null: o mesmo padrão');
  assert.deepEqual(plano(N.camposMudados(ab, Object.assign({}, ab, { aviso: 0 }))), { aviso: 0 });
  assert.deepEqual(plano(N.camposMudados(ab, Object.assign({}, ab, { aviso: false }))), { aviso: false });
  assert.deepEqual(plano(N.camposMudados(Object.assign({}, ab, { aviso: 10 }), Object.assign({}, ab, { aviso: null }))), { aviso: null }, 'volta ao padrão');
  assert.deepEqual(plano(N.camposMudados(Object.assign({}, ab, { aviso: 10 }), Object.assign({}, ab, { aviso: 10 }))), {});
  assert.deepEqual(plano(N.camposMudados(Object.assign({}, ab, { aviso: 'x' }), Object.assign({}, ab, { aviso: null }))), {}, 'inválido vale o padrão');
  assert.equal(N.folhaSuja(ab, Object.assign({}, ab, { aviso: 60 })), true);
  const novo = Object.assign({}, ab, { id: null, titulo: '' });
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { aviso: 60 })), false, 'compromisso novo: só o aviso não conta');
  // aplicar as mudanças: null tira o campo, 0 e false ficam
  const t = tar('a', { hora: '10:00', aviso: 10 });
  const ts = [t];
  const r = N.aplicarOuDesfazer(ts, { id: 'a', campos: { aviso: null } }, () => true);
  assert.equal(r.ok, true);
  assert.equal(temAviso(ts[0]), false);
  N.aplicarOuDesfazer(ts, { id: 'a', campos: { aviso: 0 } }, () => true);
  assert.equal(ts[0].aviso, 0);
  // gravar falhou: volta como era
  N.aplicarOuDesfazer(ts, { id: 'a', campos: { aviso: false } }, () => false);
  assert.equal(ts[0].aviso, 0);
});

// ---------- textos ----------
test('duracaoAviso, rotuloAntecedencia: "10 min", "1 h", "1 h 30 min", "25 h", "1 dia antes", "Na hora"', () => {
  assert.equal(N.duracaoAviso(10), '10 min');
  assert.equal(N.duracaoAviso(60), '1 h');
  assert.equal(N.duracaoAviso(90), '1 h 30 min');
  assert.equal(N.duracaoAviso(1500), '25 h');
  assert.equal(N.duracaoAviso(1440), '1 dia');
  assert.equal(N.duracaoAviso(2880), '2 dias');
  assert.deepEqual(plano(N.ANTECEDENCIAS.map(N.rotuloAntecedencia)), ['Na hora', '10 min', '30 min', '1 h', '1 dia antes']);
  assert.equal(N.rotuloAntecedencia(10080), '7 dias antes');
});

test('opcoesAviso: os chips da folha, "Padrão (X)" e "Não avisar" e as antecedências menos a padrão, em ordem', () => {
  const r = (p, a) => plano(N.opcoesAviso(p, a).map((o) => o.rotulo));
  assert.deepEqual(r(30, null), ['Padrão (30 min)', 'Não avisar', 'Na hora', '10 min', '1 h', '1 dia antes']);
  assert.deepEqual(r(60, null), ['Padrão (1 h)', 'Não avisar', 'Na hora', '10 min', '30 min', '1 dia antes']);
  assert.deepEqual(r(0, null), ['Padrão (na hora)', 'Não avisar', '10 min', '30 min', '1 h', '1 dia antes']);
  assert.deepEqual(r(1440, null), ['Padrão (1 dia antes)', 'Não avisar', 'Na hora', '10 min', '30 min', '1 h']);
  // a do compromisso fora da lista (ou igual à padrão, explícita) ganha o chip dela, no lugar certo
  assert.deepEqual(r(30, 45), ['Padrão (30 min)', 'Não avisar', 'Na hora', '10 min', '45 min', '1 h', '1 dia antes']);
  assert.deepEqual(r(30, 30), ['Padrão (30 min)', 'Não avisar', 'Na hora', '10 min', '30 min', '1 h', '1 dia antes']);
  assert.deepEqual(plano(N.opcoesAviso(30, null).slice(0, 2).map((o) => o.valor)), [null, false]);
  assert.deepEqual(plano(N.opcoesAviso(30, null).slice(2).map((o) => o.valor)), [0, 10, 60, 1440]);
});

test('textoAvisoFolha e textoAvisoFicha', () => {
  assert.equal(N.textoAvisoFolha(null, 30), 'Padrão (30 min)');
  assert.equal(N.textoAvisoFolha(undefined, 60), 'Padrão (1 h)');
  assert.equal(N.textoAvisoFolha(false, 30), 'Não avisar');
  assert.equal(N.textoAvisoFolha(0, 30), 'Na hora');
  assert.equal(N.textoAvisoFolha(10, 30), '10 min antes');
  assert.equal(N.textoAvisoFolha(1440, 30), '1 dia antes');
  assert.equal(N.textoAvisoFicha(undefined, 30), 'Aviso: 30 min antes');
  assert.equal(N.textoAvisoFicha(null, 0), 'Aviso: na hora');
  assert.equal(N.textoAvisoFicha(60, 30), 'Aviso: 1 h antes');
  assert.equal(N.textoAvisoFicha(1440, 30), 'Aviso: 1 dia antes');
  assert.equal(N.textoAvisoFicha(false, 30), 'Sem aviso');
  assert.equal(N.textoAvisoFicha('lixo', 10), 'Aviso: 10 min antes');
});

// ---------- configuração e convite ----------
test('cfgAvisos: o padrão (desligado, 30 min, resumo às 07:30) e o que é inválido vira o padrão', () => {
  assert.deepEqual(plano(N.cfgAvisos(null)), { ativo: false, antecedencia: 30, resumo: { ativo: true, hora: '07:30' }, vespera: { ativo: true, hora: '20:00' }, convite: null, dispositivo: null, chave: null, chavePublica: null });
  const dev = 'a'.repeat(32), ch = 'b'.repeat(64), cv = 'Convite_de-teste_0123456789';
  const c = N.cfgAvisos({ ativo: true, antecedencia: 1440, resumo: { ativo: false, hora: '06:45' }, convite: cv, dispositivo: dev, chave: ch, chavePublica: 'BCkf-_9' });
  assert.deepEqual(plano(c), { ativo: true, antecedencia: 1440, resumo: { ativo: false, hora: '06:45' }, vespera: { ativo: true, hora: '20:00' }, convite: cv, dispositivo: dev, chave: ch, chavePublica: 'BCkf-_9' });
  const ruim = N.cfgAvisos({ ativo: 'sim', antecedencia: 45, resumo: { ativo: 1, hora: '7:30' }, convite: 'curto', dispositivo: 'A'.repeat(32), chave: ch, chavePublica: 'x y' });
  assert.deepEqual(plano(ruim), { ativo: false, antecedencia: 30, resumo: { ativo: true, hora: '07:30' }, vespera: { ativo: true, hora: '20:00' }, convite: null, dispositivo: null, chave: null, chavePublica: null });
  // dispositivo e chave valem juntos
  assert.equal(N.cfgAvisos({ dispositivo: dev, chave: 'curta' }).dispositivo, null);
  assert.equal(N.cfgAvisos({ dispositivo: dev }).chave, null);
  for (const h of ['24:00', '12:60', '1230', 7]) assert.equal(N.cfgAvisos({ resumo: { hora: h } }).resumo.hora, '07:30', String(h));
  assert.deepEqual([...N.HORAS_RESUMO], ['07:00', '07:30', '08:00']);
  assert.ok(Object.isFrozen(N.ANTECEDENCIAS) && Object.isFrozen(N.HORAS_RESUMO) && Object.isFrozen(N.RESUMO_PADRAO));
});

test('convite: 22 a 64 caracteres [A-Za-z0-9_-]; colado (com espaços ou o link inteiro) ou no fragmento da URL', () => {
  const cv = 'X7_b-' + 'a'.repeat(20);
  assert.equal(N.conviteValido(cv), true);
  for (const v of ['a'.repeat(21), 'a'.repeat(65), 'a'.repeat(21) + '!', 'a'.repeat(21) + ' ', 'ç'.repeat(22), null, 7]) assert.equal(N.conviteValido(v), false, String(v));
  assert.equal(N.conviteValido('a'.repeat(22)), true);
  assert.equal(N.conviteValido('a'.repeat(64)), true);
  assert.equal(N.conviteDoTexto('  ' + cv + '\n'), cv);
  assert.equal(N.conviteDoTexto(cv.slice(0, 10) + ' ' + cv.slice(10)), cv, 'quebrado ao colar: os espaços saem');
  assert.equal(N.conviteDoTexto('https://getpedrostack.github.io/agenda/#convite=' + cv), cv);
  assert.equal(N.conviteDoTexto('Abra: https://getpedrostack.github.io/agenda/#convite=' + cv + ' (é seu)'), cv);
  assert.equal(N.conviteDoTexto('curto'), null);
  assert.equal(N.conviteDoTexto(''), null);
  assert.deepEqual(plano(N.conviteDoFragmento('#convite=' + cv)), { achou: true, convite: cv });
  assert.deepEqual(plano(N.conviteDoFragmento('#x=1&convite=' + cv + '&y=2')), { achou: true, convite: cv });
  assert.deepEqual(plano(N.conviteDoFragmento('#convite=ruim')), { achou: true, convite: null }, 'inválido: a URL é limpa assim mesmo');
  assert.deepEqual(plano(N.conviteDoFragmento('#convite')), { achou: true, convite: null });
  for (const h of ['', '#', '#outra=1', '#convites=' + cv, null]) assert.deepEqual(plano(N.conviteDoFragmento(h)), { achou: false, convite: null }, String(h));
});

// ---------- planejarAvisos ----------
test('planejarAvisos: o item do aviso (chave, tipo, quando, id, título, corpo, data e, da T9, o início) com a antecedência padrão', () => {
  const t = tar('t1', { titulo: 'Torra', hora: '15:00', cat: 'torrefacao' });
  const [i] = planejar([t]);
  assert.deepEqual(i, { chave: 't1@' + MS(2026, 12, 8, 14, 30), tipo: 'aviso', quando: MS(2026, 12, 8, 14, 30), id: 't1', titulo: 'Torra', corpo: '15:00 · Torrefação · em 30 min', data: HOJE, inicio: MS(2026, 12, 8, 15, 0) });
  // sem cfg (ou antecedência inválida): 30 min
  assert.equal(plano(N.planejarAvisos([t], AGORA_MS))[0].quando, MS(2026, 12, 8, 14, 30));
  assert.equal(plano(N.planejarAvisos([t], AGORA_MS, { antecedencia: -1 }))[0].quando, MS(2026, 12, 8, 14, 30));
  // a categoria e o onde no corpo; sem categoria (ou uma que não existe), ela fica de fora
  const [b] = planejar([tar('t2', { titulo: 'Ensaio', hora: '19:00', cat: 'forro', onde: '  Clube das Pás ' })]);
  assert.equal(b.corpo, '19:00 · Forró · Clube das Pás · em 30 min');
  assert.equal(planejar([tar('t3', { hora: '19:00', cat: 'nao-existe' })])[0].corpo, '19:00 · em 30 min');
  assert.equal(planejar([tar('t4', { hora: '19:00', cat: null, onde: 'Recife' })])[0].corpo, '19:00 · Recife · em 30 min');
});

test('planejarAvisos: o aviso do compromisso passa por cima da antecedência padrão; false não avisa', () => {
  const casos = [[undefined, 30], [0, 0], [10, 10], [60, 60], [1440, 1440], ['lixo', 30], [null, 30]];
  for (const [aviso, ant] of casos) {
    const t = tar('x', { data: '2026-12-15', hora: '15:00' });
    if (aviso !== undefined) t.aviso = aviso;
    const itens = planejar([t]);
    assert.equal(itens.length, 1, String(aviso));
    assert.equal(itens[0].quando, MS(2026, 12, 15, 15, 0) - ant * MIN, String(aviso));
  }
  assert.deepEqual(planejar([tar('x', { data: '2026-12-15', hora: '15:00', aviso: false })]), []);
  // a padrão dos Ajustes vale para quem não tem aviso
  assert.equal(planejar([tar('x', { data: '2026-12-15', hora: '15:00' })], AGORA_MS, Object.assign({}, CFG, { antecedencia: 60 }))[0].quando, MS(2026, 12, 15, 14, 0));
  assert.equal(planejar([tar('x', { data: '2026-12-15', hora: '15:00', aviso: 10 })], AGORA_MS, Object.assign({}, CFG, { antecedencia: 60 }))[0].quando, MS(2026, 12, 15, 14, 50));
});

test('planejarAvisos: o relativo do corpo, dito na hora do aviso', () => {
  const rel = (aviso, data = '2026-12-15', hora = '15:00') => planejar([tar('x', { data, hora, aviso })])[0].corpo.split(' · ').pop();
  assert.equal(rel(0), 'agora');
  assert.equal(rel(10), 'em 10 min');
  assert.equal(rel(30), 'em 30 min');
  assert.equal(rel(60), 'em 1 h');
  assert.equal(rel(90), 'em 1 h 30 min');
  assert.equal(rel(359), 'em 5 h 59 min');
  assert.equal(rel(360), 'hoje às 15:00', 'de 6 h antes em diante, a hora');
  assert.equal(rel(1440, '2026-12-15', '08:00'), 'amanhã às 08:00');
  assert.equal(rel(20, '2026-12-15', '00:10'), 'em 20 min', 'perto da meia-noite: ainda "em N min"');
  assert.equal(rel(2880, '2026-12-18', '08:00'), 'sex 18 às 08:00', '2 dias antes: o dia da semana e o dia');
  assert.equal(rel(10080, '2026-12-18', '08:00'), 'sex 18 às 08:00');
});

test('planejarAvisos: ficam de fora a lixeira, feito, não rolou, sem hora, hora ou data inválida e aviso: false', () => {
  const d = '2026-12-15';
  const fora = [
    tar('lx', { data: d, hora: '15:00', apagadoEm: AGORA_MS - 1000 }),
    tar('feito', { data: d, hora: '15:00', feito: true }),
    tar('nr', { data: d, hora: '15:00', estado: 'naoRolou' }),
    tar('semhora', { data: d, hora: null }),
    tar('hora-ruim', { data: d, hora: '25:00' }),
    tar('hora-ruim2', { data: d, hora: '9:00' }),
    tar('data-ruim', { data: '2026-02-30', hora: '15:00' }),
    tar('nao', { data: d, hora: '15:00', aviso: false }),
    null, 7, { titulo: 'sem id', data: d, hora: '15:00' },
  ];
  assert.deepEqual(planejar(fora), []);
  assert.equal(planejar([tar('ok', { data: d, hora: '15:00' })]).length, 1, 'o controle entra');
  // o estado "feito" só no campo estado (dado de fora) não conta: quem diz feito é o `feito`
  assert.equal(planejar([tar('est', { data: d, hora: '15:00', estado: 'feito' })]).length, 1);
});

test('planejarAvisos: só agora < quando ≤ agora + 35 dias (as duas pontas)', () => {
  // quando exatamente agora: fora; um minuto depois: dentro
  assert.deepEqual(planejar([tar('a', { hora: '10:30' })]), []);
  assert.equal(planejar([tar('a', { hora: '10:31' })]).length, 1);
  // o compromisso de agora com "na hora": quando = agora, fora
  assert.deepEqual(planejar([tar('a', { hora: '10:00', aviso: 0 })]), []);
  // o passado nunca
  assert.deepEqual(planejar([tar('a', { data: '2026-12-07', hora: '23:00' })]), []);
  // o fim: agora + 35 dias = 12/01/2027 10:00
  const fim = AGORA_MS + 35 * DIA;
  assert.equal(fim, MS(2027, 1, 12, 10, 0));
  assert.equal(planejar([tar('b', { data: '2027-01-12', hora: '10:30' })]).length, 1, 'quando = fim: dentro');
  assert.deepEqual(planejar([tar('b', { data: '2027-01-12', hora: '10:31' })]), [], 'um minuto além: fora');
  // longe, mas com 1 dia (ou 7) de antecedência, cai dentro do horizonte
  assert.equal(planejar([tar('c', { data: '2027-01-13', hora: '09:00', aviso: 1440 })]).length, 1);
  assert.equal(planejar([tar('c', { data: '2027-01-19', hora: '09:00', aviso: 10080 })]).length, 1);
  assert.deepEqual(planejar([tar('c', { data: '2027-01-19', hora: '11:00', aviso: 10080 })]), []);
});

test('planejarAvisos: série diária, um aviso por dia no horizonte; a ocorrência solta usa o aviso dela', () => {
  const s = N.criarSerie(base({ titulo: 'Remédio', hora: '08:00', cat: 'saude' }), R({ freq: 'dia' }), HOJE, AGORA);
  const itens = planejar(s);
  // hoje às 07:30 já passou; amanhã até o dia em que 07:30 ≤ agora + 35 d (12/01 07:30)
  assert.equal(itens.length, 35);
  assert.equal(itens[0].data, '2026-12-09');
  assert.equal(itens[34].data, '2027-01-12');
  assert.ok(itens.every((i, k) => i.quando === MS(2026, 12, 9, 7, 30) + k * DIA));
  assert.ok(itens.every((i) => i.corpo === '08:00 · Saúde · em 30 min' && i.titulo === 'Remédio'));
  // uma ocorrência mudada só ela (Só este) avisa 1 h antes; outra não avisa
  const r1 = N.editarOcorrencia(s, s[5].id, { aviso: 60 }, { modo: 'so' }, HOJE, AGORA).tarefas;
  const r2 = N.editarOcorrencia(r1, s[6].id, { aviso: false }, { modo: 'so' }, HOJE, AGORA).tarefas;
  const it2 = planejar(r2);
  assert.equal(it2.length, 34);
  assert.equal(it2.find((i) => i.id === s[5].id).quando, MS(2026, 12, 13, 7, 0));
  assert.equal(it2.find((i) => i.id === s[6].id), undefined);
});

test('T9: o aviso leva o início do compromisso (com qualquer antecedência e na série); o resumo e o teste não', () => {
  const cfg = Object.assign({}, CFG, { resumo: { ativo: true, hora: '07:30' } });
  const tarefas = [tar('na-hora', { data: '2026-12-09', hora: '09:00', aviso: 0 }), tar('dia-antes', { data: '2026-12-10', hora: '08:15', aviso: 1440 }),
    tar('semana', { data: '2026-12-15', hora: '19:00', aviso: 10080 }), tar('padrao', { data: '2026-12-09', hora: '23:59' })];
  const itens = planejar(tarefas, AGORA_MS, cfg);
  const avisos = so(itens, 'aviso');
  assert.equal(avisos.length, 4);
  for (const i of avisos) {
    const t = tarefas.find((x) => x.id === i.id);
    assert.equal(i.inicio, N.instanteLocal(t.data, t.hora), i.id);
    assert.equal(i.quando, i.inicio - (t.aviso === undefined ? 30 : t.aviso) * MIN, i.id);
    assert.equal(i.corpo.split(' · ').pop(), N.relativoAviso(i.inicio, i.quando), 'o relativo do corpo é o de relativoAviso(inicio, quando)');
  }
  assert.ok(so(itens, 'resumo').length >= 1 && so(itens, 'resumo').every((i) => !('inicio' in i)));
  assert.equal('inicio' in N.itemTeste(AGORA_MS), false);
  const s = N.criarSerie(base({ titulo: 'Remédio', hora: '08:00', cat: 'saude' }), R({ freq: 'dia' }), HOJE, AGORA);
  assert.ok(planejar(s).every((i) => i.inicio === i.quando + 30 * MIN && i.inicio === N.instanteLocal(i.data, '08:00')));
  // o relativo dito para outra hora (o que o service worker faz quando o push atrasa)
  const inicio = MS(2026, 12, 8, 15, 0);
  assert.equal(N.relativoAviso(inicio, MS(2026, 12, 8, 14, 50)), 'em 10 min');
  assert.equal(N.relativoAviso(inicio, MS(2026, 12, 8, 15, 5)), 'agora');
});

test('planejarAvisos: o resumo do dia (dias com algo em aberto, às `hora`, depois de agora, título e corpo)', () => {
  const cfg = Object.assign({}, CFG, { resumo: { ativo: true, hora: '07:30' } });
  const t = [
    tar('torra', { data: '2026-12-09', titulo: 'Torra', hora: '08:00', criadoEm: 3 }),
    tar('das', { data: '2026-12-09', titulo: 'DAS', hora: null, criadoEm: 1 }),
    tar('ensaio', { data: '2026-12-09', titulo: 'Ensaio', hora: '19:00', criadoEm: 2, aviso: false }),
    tar('feito', { data: '2026-12-09', titulo: 'Feito', hora: '09:00', feito: true }),
    tar('nr', { data: '2026-12-09', titulo: 'Não rolou', hora: '09:00', estado: 'naoRolou' }),
    tar('lx', { data: '2026-12-09', titulo: 'Lixeira', hora: '09:00', apagadoEm: 5 }),
    tar('so-feito', { data: '2026-12-10', titulo: 'Só feito', hora: '09:00', feito: true }),
    tar('hoje', { data: HOJE, titulo: 'Hoje', hora: '20:00' }),
    tar('um', { data: '2026-12-11', titulo: 'Sozinho', hora: null }),
  ];
  const res = so(planejar(t, AGORA_MS, cfg), 'resumo');
  // hoje às 07:30 já passou; 10/12 só tem feito: sem resumo
  assert.deepEqual(res.map((i) => i.data), ['2026-12-09', '2026-12-11']);
  assert.deepEqual(res[0], { chave: 'resumo@' + MS(2026, 12, 9, 7, 30), tipo: 'resumo', quando: MS(2026, 12, 9, 7, 30), titulo: 'Hoje: 3 compromissos', corpo: '08:00 Torra · 19:00 Ensaio · DAS', data: '2026-12-09' });
  assert.equal(res[1].titulo, 'Hoje: 1 compromisso');
  assert.equal(res[1].corpo, 'Sozinho');
  // desligado, ou com hora inválida: nenhum resumo
  assert.deepEqual(so(planejar(t, AGORA_MS, Object.assign({}, CFG, { resumo: { ativo: false, hora: '07:30' } })), 'resumo'), []);
  assert.deepEqual(so(planejar(t, AGORA_MS, Object.assign({}, CFG, { resumo: { ativo: true, hora: '7:30' } })), 'resumo'), []);
  // às 21:00 o de hoje ainda vem (depois de agora)
  const noite = so(planejar(t, AGORA_MS, Object.assign({}, CFG, { resumo: { ativo: true, hora: '21:00' } })), 'resumo');
  assert.equal(noite[0].data, HOJE);
  assert.equal(noite[0].corpo, '20:00 Hoje');
});

test('planejarAvisos: o corpo do resumo é cortado em ~120 caracteres, com reticências', () => {
  const cfg = Object.assign({}, CFG, { resumo: { ativo: true, hora: '07:30' } });
  const muitos = Array.from({ length: 12 }, (_, k) => tar('m' + k, { data: '2026-12-09', titulo: 'Compromisso número ' + k, hora: '1' + (k % 10) + ':00', criadoEm: k }));
  const [r] = so(planejar(muitos, AGORA_MS, cfg), 'resumo');
  assert.equal(r.titulo, 'Hoje: 12 compromissos');
  assert.ok(r.corpo.length <= 120, String(r.corpo.length));
  assert.ok(r.corpo.endsWith('…'));
  assert.ok(r.corpo.startsWith('10:00 Compromisso número 0 · 10:00 Compromisso número 10'));
  // não parte um emoji ao meio
  const emoji = [tar('e', { data: '2026-12-09', titulo: 'a'.repeat(118) + '😀😀', hora: null })];
  const [re] = so(planejar(emoji, AGORA_MS, cfg), 'resumo');
  assert.equal(re.corpo, 'a'.repeat(118) + '…');
});

test('planejarAvisos: em ordem de quando (e de chave), sem chaves repetidas, os 500 mais próximos', () => {
  const t = [
    tar('b', { data: '2026-12-10', hora: '09:00' }),
    tar('a', { data: '2026-12-10', hora: '09:00' }),
    tar('c', { data: '2026-12-09', hora: '09:00' }),
    tar('c', { data: '2026-12-09', hora: '09:00' }), // o mesmo id e o mesmo quando (dado de fora): um só
  ];
  const itens = planejar(t, AGORA_MS, Object.assign({}, CFG, { resumo: { ativo: true, hora: '08:30' } }));
  // 09/12 08:30: o aviso de "c" e o resumo; 10/12 08:30: os de "a" e "b" e o resumo. No empate, a chave.
  assert.deepEqual(itens.map((i) => i.chave.split('@')[0]), ['c', 'resumo', 'a', 'b', 'resumo']);
  assert.deepEqual(itens.map((i) => i.quando), [MS(2026, 12, 9, 8, 30), MS(2026, 12, 9, 8, 30), MS(2026, 12, 10, 8, 30), MS(2026, 12, 10, 8, 30), MS(2026, 12, 10, 8, 30)]);
  assert.equal(itens.filter((i) => i.id === 'c').length, 1, 'o mesmo id no mesmo quando: um só');
  assert.equal(itens[1].titulo, 'Hoje: 2 compromissos', 'o resumo conta o que veio repetido (como a Linha mostra)');
  // limite: 600 avisos → os 500 mais próximos (sem o resumo, para conferir com a lista inteira montada por partes)
  const muitos = [];
  for (let k = 0; k < 600; k++) {
    const dia = N.somaDias('2026-12-09', Math.floor(k / 20));
    muitos.push(tar('m' + k, { data: dia, hora: String(8 + (k % 12)).padStart(2, '0') + ':' + (k % 2 ? '30' : '00') }));
  }
  assert.equal(N.LIMITE_AVISOS, 500);
  const lim = planejar(muitos);
  assert.equal(lim.length, 500);
  const inteira = [];
  for (let k = 0; k < 600; k += 100) inteira.push(...planejar(muitos.slice(k, k + 100)));
  assert.equal(inteira.length, 600);
  inteira.sort((a, b) => a.quando - b.quando || (a.chave < b.chave ? -1 : 1));
  assert.deepEqual(lim, inteira.slice(0, 500), 'exatamente os 500 mais próximos, em ordem');
  // com o resumo de cada dia, também 500 (os resumos disputam o lugar pela hora)
  const comResumo = planejar(muitos, AGORA_MS, Object.assign({}, CFG, { resumo: { ativo: true, hora: '07:30' } }));
  assert.equal(comResumo.length, 500);
  assert.ok(comResumo.some((i) => i.tipo === 'resumo'));
  for (let k = 1; k < comResumo.length; k++) assert.ok(comResumo[k - 1].quando <= comResumo[k].quando);
});

test('planejarAvisos: a virada do dia (23:50 e 00:00)', () => {
  const noite = MS(2026, 12, 8, 23, 50);
  const cfg = Object.assign({}, CFG, { resumo: { ativo: true, hora: '07:30' } });
  const t = [
    tar('cedo', { data: '2026-12-09', hora: '00:10' }),      // 30 min antes = 23:40 de hoje: já passou
    tar('meia', { data: '2026-12-09', hora: '00:30' }),      // 30 min antes = 00:00 de amanhã
    tar('dez', { data: '2026-12-09', hora: '00:05', aviso: 10 }), // 23:55 de hoje
    tar('amanha', { data: '2026-12-09', hora: '09:00' }),
  ];
  const itens = planejar(t, noite, cfg);
  assert.deepEqual(itens.map((i) => i.id || i.tipo), ['dez', 'meia', 'resumo', 'amanha']);
  assert.equal(itens[0].corpo, '00:05 · Pessoal · em 10 min');
  assert.equal(itens[1].quando, MS(2026, 12, 9, 0, 0));
  assert.equal(itens[1].corpo, '00:30 · Pessoal · em 30 min');
  assert.equal(itens[2].data, '2026-12-09');
  assert.equal(itens[2].titulo, 'Hoje: 4 compromissos', 'o "cedo" é de amanhã e ainda está em aberto');
  // à meia-noite em ponto: o aviso de 00:00 já é "agora" (fora), o resumo de hoje vem
  const meia = MS(2026, 12, 9, 0, 0);
  const it2 = planejar(t, meia, cfg);
  assert.deepEqual(it2.map((i) => i.id || i.tipo), ['resumo', 'amanha']);
  assert.equal(it2[0].quando, MS(2026, 12, 9, 7, 30));
});

test('horariosDe e horariosParaEnviar: únicos e em ordem; o PUT só leva o futuro até 35 dias, sem o teste', () => {
  const itens = [{ quando: 30 }, { quando: 10 }, { quando: 30 }, { quando: 20 }, { quando: 1.5 }, null, { quando: '40' }];
  assert.deepEqual(plano(N.horariosDe(itens)), [10, 20, 30]);
  assert.deepEqual(plano(N.horariosDe(null)), []);
  const ag = AGORA_MS;
  const lista = [
    { tipo: 'aviso', quando: ag - 1 }, { tipo: 'aviso', quando: ag }, { tipo: 'aviso', quando: ag + 1 },
    { tipo: 'resumo', quando: ag + 5 }, { tipo: 'teste', quando: ag + 2 }, { tipo: 'aviso', quando: ag + 35 * DIA },
    { tipo: 'aviso', quando: ag + 35 * DIA + 1 },
  ];
  assert.deepEqual(plano(N.horariosParaEnviar(lista, ag)), [ag + 1, ag + 5, ag + 35 * DIA]);
});

test('precisaPut: abertura, forçado, erro, endpoint novo, 12 h, horários futuros diferentes; o que passou não pede PUT', () => {
  const ag = AGORA_MS;
  const s = { enviados: [ag - 5 * MIN, ag + 10 * MIN, ag + 60 * MIN], endpoint: 'E', okEm: ag - 3600e3, erro: null };
  const a = { horarios: [ag + 10 * MIN, ag + 60 * MIN], endpoint: 'E', agoraMs: ag, abertura: false, forcar: false };
  assert.equal(N.precisaPut(s, a), false, 'nada mudou (só passou um horário)');
  assert.equal(N.precisaPut(s, Object.assign({}, a, { abertura: true })), true);
  assert.equal(N.precisaPut(s, Object.assign({}, a, { forcar: true })), true);
  assert.equal(N.precisaPut(Object.assign({}, s, { erro: 'rede' }), a), true, 'a última falhou: tenta de novo');
  assert.equal(N.precisaPut(s, Object.assign({}, a, { endpoint: 'F' })), true);
  assert.equal(N.precisaPut(Object.assign({}, s, { okEm: ag - 12 * 3600e3 - 1 }), a), true, 'mais de 12 h');
  assert.equal(N.precisaPut(Object.assign({}, s, { okEm: ag - 12 * 3600e3 }), a), false, '12 h em ponto ainda não');
  assert.equal(N.precisaPut(s, Object.assign({}, a, { horarios: [ag + 10 * MIN] })), true, 'um saiu');
  assert.equal(N.precisaPut(s, Object.assign({}, a, { horarios: [ag + 10 * MIN, ag + 60 * MIN, ag + 90 * MIN] })), true, 'um entrou');
  assert.equal(N.precisaPut(null, a), true, 'nunca sincronizou');
  assert.equal(N.precisaPut({}, a), true);
});

test('sincronizarAoVoltar: mais de 6 h, erro ou horários futuros diferentes', () => {
  const ag = AGORA_MS;
  const s = { enviados: [ag - MIN, ag + 10 * MIN], sincEm: ag - 3600e3, erro: null };
  assert.equal(N.sincronizarAoVoltar(s, [ag + 10 * MIN], ag), false);
  assert.equal(N.sincronizarAoVoltar(Object.assign({}, s, { sincEm: ag - 6 * 3600e3 - 1 }), [ag + 10 * MIN], ag), true);
  assert.equal(N.sincronizarAoVoltar(Object.assign({}, s, { erro: 'interno' }), [ag + 10 * MIN], ag), true);
  assert.equal(N.sincronizarAoVoltar(s, [ag + 10 * MIN, ag + 20 * MIN], ag), true);
  assert.equal(N.sincronizarAoVoltar(null, [], ag), true);
});

// ---------- textos de estado ----------
test('textoProximoAviso: "Próximo aviso: hoje 14:30 · Dentista", o resumo, outro dia, nenhum', () => {
  const ag = AGORA_MS;
  assert.equal(N.textoProximoAviso([{ tipo: 'aviso', quando: MS(2026, 12, 8, 14, 30), titulo: 'Dentista' }], ag), 'Próximo aviso: hoje 14:30 · Dentista');
  assert.equal(N.textoProximoAviso([{ tipo: 'resumo', quando: MS(2026, 12, 9, 7, 30), titulo: 'Hoje: 2 compromissos' }], ag), 'Próximo aviso: amanhã 07:30 · Resumo do dia');
  assert.equal(N.textoProximoAviso([{ tipo: 'aviso', quando: MS(2026, 12, 11, 9, 0), titulo: 'X' }], ag), 'Próximo aviso: sex 11 09:00 · X');
  // o teste e o que já passou não contam; o mais cedo vale mesmo fora de ordem
  const lista = [{ tipo: 'teste', quando: ag + MIN, titulo: 'Teste' }, { tipo: 'aviso', quando: ag - MIN, titulo: 'Passou' },
    { tipo: 'aviso', quando: MS(2026, 12, 8, 18, 0), titulo: 'Depois' }, { tipo: 'aviso', quando: MS(2026, 12, 8, 12, 0), titulo: 'Antes' }];
  assert.equal(N.textoProximoAviso(lista, ag), 'Próximo aviso: hoje 12:00 · Antes');
  assert.equal(N.textoProximoAviso([], ag), 'Nenhum aviso nos próximos 35 dias');
  assert.equal(N.textoProximoAviso(null, ag), 'Nenhum aviso nos próximos 35 dias');
});

test('textoErroAvisos: uma mensagem humana para cada código; o convite com o texto do contrato', () => {
  assert.equal(N.textoErroAvisos('convite'), 'Falta liberar este aparelho. Assim que ele for liberado, os avisos começam sozinhos.');
  assert.equal(N.textoErroAvisos('bloqueadoChrome'), 'As notificações da Agenda estão bloqueadas no Chrome. Toque em ⋮ › Configurações › Configurações do site › Notificações › getpedrostack.github.io e permita.');
  assert.equal(N.textoErroAvisos('bloqueado'), 'As notificações da Agenda estão bloqueadas. Toque e segure o ícone dela › Informações do app › Notificações › Permitir.');
  const codigos = ['invalido', 'chave', 'convite', 'origem', 'sem_registro', 'tamanho', 'limite', 'vapid', 'interno', 'rede', 'push', 'sw', 'banco', 'negado', 'semConvite', 'semPermissao', 'semRede'];
  const textos = codigos.map((c) => N.textoErroAvisos(c));
  assert.equal(new Set(textos).size, codigos.length, 'cada código tem a sua');
  for (const t of textos) assert.match(t, /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/u);
  assert.equal(N.textoErroAvisos('rota', 404), 'O servidor de avisos respondeu com erro (404). Tento de novo na próxima vez.');
  assert.equal(N.textoErroAvisos(undefined, 0), 'O servidor de avisos respondeu com erro. Tento de novo na próxima vez.');
  assert.equal(N.textoErroAvisos('toString'), 'O servidor de avisos respondeu com erro. Tento de novo na próxima vez.', 'nada herdado do Object');
});

// Correção dos avisos (18/12): 2xx é "aceito pelo serviço de push", não "enviado ao celular" (quem diz que chegou é o
// recibo do aparelho, a 3ª etapa do teste).
test('textoTesteAviso: 200 a 202 "Aceito pelo serviço de push", 0 "Sem resposta do serviço de push", outro status, erros', () => {
  for (const s of [200, 201, 202]) assert.equal(N.textoTesteAviso({ ok: true, status: 200, dados: { ok: true, status: s } }), 'Aceito pelo serviço de push');
  assert.equal(N.textoTesteAviso({ ok: true, status: 200, dados: { ok: true, status: 0 } }), 'Sem resposta do serviço de push');
  assert.equal(N.textoTesteAviso({ ok: true, status: 200, dados: { ok: true, status: 410 } }), 'O serviço de push recusou (status 410)');
  assert.equal(N.textoTesteAviso({ ok: false, status: 429, erro: 'limite' }), 'Espere alguns segundos antes de testar de novo.');
  assert.equal(N.textoTesteAviso({ ok: false, status: 404, erro: 'sem_registro' }), N.textoErroAvisos('sem_registro'));
  assert.equal(N.textoTesteAviso({ ok: false, status: 0, erro: 'rede' }), N.textoErroAvisos('rede'));
  assert.equal(N.textoTesteAviso(null), N.textoErroAvisos('rede'));
});

// ---------- o corpo do PUT: privacidade ----------
// 25/12: o corpo leva também até quantos minutos de atraso este aparelho sabe mostrar um aviso (um número, nada da agenda).
test('corpoPut: só dispositivo, chave, convite (se houver), assinatura, horários e o atraso aceito; nunca título, anotação, categoria ou lugar', () => {
  const dev = 'a'.repeat(32), ch = 'b'.repeat(64), cv = 'Convite_de-teste_0123456789';
  const tarefas = [tar('seg', { titulo: 'Consulta secreta', hora: '15:00', nota: 'anotação íntima', onde: 'Clínica Sigilo', cat: 'saude' })];
  const itens = N.planejarAvisos(tarefas, AGORA_MS, { antecedencia: 30, resumo: { ativo: true, hora: '07:30' }, cats: N.CATS_PADRAO });
  const assinatura = N.assinaturaDoPush({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', expirationTime: null, keys: { p256dh: 'BPx', auth: 'au' }, extra: 1 });
  const corpo = N.corpoPut({ dispositivo: dev, chave: ch, convite: cv, assinatura, horarios: N.horariosParaEnviar(itens, AGORA_MS), titulo: 'Consulta secreta' });
  assert.deepEqual(plano(Object.keys(corpo)), ['dispositivo', 'chave', 'convite', 'assinatura', 'horarios', 'atraso']);
  assert.deepEqual(plano(Object.keys(corpo.assinatura)), ['endpoint', 'keys']);
  assert.deepEqual(plano(Object.keys(corpo.assinatura.keys)), ['p256dh', 'auth']);
  assert.deepEqual(plano(corpo.horarios), [MS(2026, 12, 8, 14, 30)]);
  const json = JSON.stringify(corpo);
  for (const segredo of ['Consulta', 'secreta', 'anotação', 'íntima', 'Clínica', 'Sigilo', 'Saúde', 'saude', 'seg', '15:00', 'Hoje']) assert.ok(!json.includes(segredo), segredo);
  assert.ok(corpo.horarios.every((h) => Number.isSafeInteger(h)));
  // sem convite (ou inválido): a chave não vai
  assert.deepEqual(plano(Object.keys(N.corpoPut({ dispositivo: dev, chave: ch, convite: null, assinatura, horarios: [] }))), ['dispositivo', 'chave', 'assinatura', 'horarios', 'atraso']);
  assert.deepEqual(plano(Object.keys(N.corpoPut({ dispositivo: dev, chave: ch, convite: 'curto', assinatura, horarios: [] }))), ['dispositivo', 'chave', 'assinatura', 'horarios', 'atraso']);
  // v41: o aparelho que volta diz como tinha saído, e mais nada
  const volta = N.corpoPut({ dispositivo: dev, chave: ch, assinatura, horarios: [], volta: 'permissao', instalada: true });
  assert.deepEqual([volta.volta, volta.instalada], ['permissao', true]);
  assert.equal('volta' in N.corpoPut({ dispositivo: dev, chave: ch, assinatura, horarios: [], volta: null, instalada: true }), false);
});

test('assinaturaDoPush: { endpoint, keys: { p256dh, auth } } de PushSubscription.toJSON(); faltando algo, null', () => {
  const j = { endpoint: 'https://fcm.googleapis.com/fcm/send/x', expirationTime: 123, keys: { p256dh: 'P', auth: 'A', outra: 'Z' } };
  assert.deepEqual(plano(N.assinaturaDoPush(j)), { endpoint: j.endpoint, keys: { p256dh: 'P', auth: 'A' } });
  for (const ruim of [null, {}, { endpoint: '' , keys: { p256dh: 'P', auth: 'A' } }, { endpoint: 'x' }, { endpoint: 'x', keys: { p256dh: 'P' } }, { endpoint: 'x', keys: { p256dh: '', auth: 'A' } }]) {
    assert.equal(N.assinaturaDoPush(ruim), null, JSON.stringify(ruim));
  }
});

test('itemTeste e espelhoDe: o teste com quando = agora e o espelho { versao: 1, geradoEm, itens } (cópias)', () => {
  const i = N.itemTeste(AGORA_MS);
  assert.deepEqual(plano(i), { chave: 'teste@' + AGORA_MS, tipo: 'teste', quando: AGORA_MS, titulo: 'Teste de aviso', corpo: 'Se você está vendo isto, os avisos funcionam.', data: HOJE });
  const itens = [{ chave: 'a@1', quando: 1 }];
  const e = N.espelhoDe(itens, AGORA_MS);
  assert.deepEqual(plano(e), { versao: 1, geradoEm: AGORA_MS, itens: [{ chave: 'a@1', quando: 1 }] });
  e.itens[0].quando = 2;
  assert.equal(itens[0].quando, 1, 'o espelho leva cópias');
});

test('deB64url e paraHex: a chave pública do servidor (65 bytes, 0x04) e a identidade em hex', () => {
  const chave = 'BCkfh7Vj4C7IsSiBkX5W5ZGcM9MIRItOvPa-qGPMWKyWlhJbzHTxi5IPDJEPsX-KPgueGNGtUa2G9hXCs0HkDE0';
  const b = N.deB64url(chave);
  assert.equal(b.length, 65);
  assert.equal(b[0], 4);
  assert.equal(Buffer.from(b).toString('base64url'), chave);
  for (const s of ['', 'QQ', 'QUI', 'QUJD', 'QUJDRA==', '-_-_']) {
    const esperado = Buffer.from(s.replace(/=+$/, ''), 'base64url');
    assert.deepEqual([...N.deB64url(s)], [...esperado], s);
  }
  for (const ruim of ['a', 'ab$c', 'a b', 'QQ===', null, 7]) assert.equal(N.deB64url(ruim), null, String(ruim));
  assert.equal(N.paraHex(new Uint8Array([0, 15, 16, 255])), '000f10ff');
  assert.equal(N.paraHex(new Uint8Array(16)).length, 32);
});
