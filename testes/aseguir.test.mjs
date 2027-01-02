import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// T1 (Onda 4): U13, o que vem a seguir no topo (aSeguir, textoASeguir); U14, a faixa de hoje (faixaDoDia, livreHoje); P3, o
// bloco Atrasados (faixaDosAtrasados).
const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-12'; // sábado
const AMANHA = '2026-12-13';
let seq = 0;
const t = (titulo, data, hora = null, extra = {}) => ({ id: 'k' + (++seq), titulo, data, hora, cat: 'forro', nota: '', fotos: [], feito: false, criadoEm: 1000 + seq, ...extra });

// ---------- aSeguir ----------
test('aSeguir: a hora igual é "agora"; 1 e 59 minutos antes, "em"; 60 minutos antes, "próximo"', () => {
  const d = t('Dentista', HOJE, '15:00');
  assert.deepEqual(plano(N.aSeguir([d], HOJE, '15:00')), { tipo: 'agora', id: d.id, data: HOJE, hora: '15:00', titulo: 'Dentista', min: 0, fim: null });
  assert.deepEqual(plano(N.aSeguir([d], HOJE, '14:59')), { tipo: 'em', id: d.id, data: HOJE, hora: '15:00', titulo: 'Dentista', min: 1 });
  assert.deepEqual(plano(N.aSeguir([d], HOJE, '14:01')), { tipo: 'em', id: d.id, data: HOJE, hora: '15:00', titulo: 'Dentista', min: 59 });
  assert.deepEqual(plano(N.aSeguir([d], HOJE, '14:00')), { tipo: 'proximo', id: d.id, data: HOJE, hora: '15:00', titulo: 'Dentista', min: 60 });
  assert.equal(N.aSeguir([d], HOJE, '06:30').tipo, 'proximo');
  assert.equal(N.aSeguir([d], HOJE, '06:30').min, 510);
  // v19: enquanto acontece (1 h, sem término dito), continua sendo o de agora; depois, sem outro hoje, vale amanhã (livre)
  assert.equal(N.aSeguir([d], HOJE, '15:59').tipo, 'agora');
  assert.deepEqual(plano(N.aSeguir([d], HOJE, '16:00')), { tipo: 'amanhaLivre', id: null, data: AMANHA, hora: null, titulo: null, min: null });
});

test('aSeguir: o primeiro pela hora e, na mesma hora, pela ordem da Linha (a de criação); a ordem de entrada não conta', () => {
  const a = t('Torra', HOJE, '19:00', { criadoEm: 5 });
  const b = t('Ensaio de xote', HOJE, '19:00', { criadoEm: 2 });
  const c = t('Baile', HOJE, '21:00');
  const cedo = t('Feira', HOJE, '07:00'); // já passou
  for (const lista of [[a, b, c, cedo], [c, cedo, b, a], [cedo, c, a, b]]) {
    const r = N.aSeguir(lista, HOJE, '17:40');
    assert.equal(r.id, b.id);
    assert.equal(r.tipo, 'proximo');
    assert.equal(r.min, 80);
  }
  // v19: às 19:01, o que está acontecendo; o Baile só toma o lugar quando faltar menos de 1 h
  assert.equal(N.aSeguir([a, b, c], HOJE, '19:01').tipo, 'agora');
  assert.equal(N.aSeguir([a, b, c], HOJE, '20:00').id, c.id);
  assert.equal(N.aSeguir([a, b, c], HOJE, '20:00').tipo, 'proximo');
  assert.equal(N.aSeguir([a, b, c], HOJE, '20:30').tipo, 'em');
  assert.equal(N.aSeguir([a, b, c], HOJE, '20:30').min, 30);
});

test('aSeguir: feito, "não rolou" e lixeira ficam fora; o atrasado de ontem e o de outro dia também', () => {
  const feito = t('Feito', HOJE, '19:00', { feito: true });
  const nr = t('Não rolou', HOJE, '19:30', { estado: 'naoRolou' });
  const lixo = t('Apagado', HOJE, '19:45', { apagadoEm: 1765500000000 });
  const ontem = t('Ontem', '2026-12-11', '20:00');
  const depois = t('Depois de amanhã', '2026-12-14', '08:00');
  const bom = t('Baile', HOJE, '21:00');
  assert.equal(N.aSeguir([feito, nr, lixo, ontem, depois, bom], HOJE, '18:10').id, bom.id);
  // sem o baile: nada em aberto hoje nem amanhã (o de depois de amanhã não conta)
  assert.equal(N.aSeguir([feito, nr, lixo, ontem, depois], HOJE, '18:10').tipo, 'amanhaLivre');
  // o mesmo vale amanhã: feito, não rolou e lixeira não fazem o "amanhã"
  const af = t('Feito amanhã', AMANHA, '08:00', { feito: true });
  const al = t('Apagado amanhã', AMANHA, '09:00', { apagadoEm: 1765500000000 });
  const an = t('Não rolou amanhã', AMANHA, '10:00', { estado: 'naoRolou' }); // não existe pela tela, mas um backup pode trazer
  assert.equal(N.aSeguir([af, al, an], HOJE, '18:10').tipo, 'amanhaLivre');
  // dado estranho não derruba
  assert.equal(N.aSeguir([null, 3, 'x', [], bom], HOJE, '18:10').id, bom.id);
  assert.equal(N.aSeguir(undefined, HOJE, '18:10').tipo, 'amanhaLivre');
});

test('aSeguir: os sem horário de hoje não entram; amanhã, o primeiro com hora vem antes dos sem hora', () => {
  const sh = t('Comprar pele', HOJE);
  const shA = t('Pagar DAS', AMANHA, null, { criadoEm: 1 });
  const torra = t('Torra', AMANHA, '08:00');
  const almoco = t('Almoço', AMANHA, '12:00');
  const r = N.aSeguir([sh, shA, almoco, torra], HOJE, '22:00');
  assert.deepEqual(plano(r), { tipo: 'amanha', id: torra.id, data: AMANHA, hora: '08:00', titulo: 'Torra', min: null });
});

test('aSeguir: amanhã só com os sem horário dá o primeiro deles pela ordem da Linha, sem hora', () => {
  const b = t('Pagar DAS', AMANHA, null, { criadoEm: 9 });
  const a = t('Comprar sacos', AMANHA, null, { criadoEm: 3 });
  const feitoComHora = t('Feito com hora', AMANHA, '07:00', { feito: true });
  const r = N.aSeguir([b, feitoComHora, a], HOJE, '23:00');
  assert.deepEqual(plano(r), { tipo: 'amanha', id: a.id, data: AMANHA, hora: null, titulo: 'Comprar sacos', min: null });
});

test('aSeguir: nada hoje nem amanhã é "amanhaLivre"; uma agenda vazia também', () => {
  assert.deepEqual(plano(N.aSeguir([], HOJE, '10:00')), { tipo: 'amanhaLivre', id: null, data: AMANHA, hora: null, titulo: null, min: null });
  assert.equal(N.aSeguir([t('Semana que vem', '2026-12-19', '21:00')], HOJE, '10:00').tipo, 'amanhaLivre');
});

test('aSeguir: virada da meia-noite: às 23:59 o de 00:00 é de amanhã; à meia-noite, do dia novo, é "agora"', () => {
  const madrugada = t('Viagem', AMANHA, '00:00');
  const tarde = t('Último da noite', HOJE, '23:59');
  assert.equal(N.aSeguir([madrugada, tarde], HOJE, '23:58').tipo, 'em');
  assert.equal(N.aSeguir([madrugada, tarde], HOJE, '23:58').id, tarde.id);
  assert.equal(N.aSeguir([madrugada, tarde], HOJE, '23:59').tipo, 'agora');
  assert.deepEqual(plano(N.aSeguir([madrugada], HOJE, '23:59')), { tipo: 'amanha', id: madrugada.id, data: AMANHA, hora: '00:00', titulo: 'Viagem', min: null });
  assert.deepEqual(plano(N.aSeguir([madrugada], AMANHA, '00:00')), { tipo: 'agora', id: madrugada.id, data: AMANHA, hora: '00:00', titulo: 'Viagem', min: 0, fim: null });
  // na virada do mês e do ano, "amanhã" é o dia certo
  assert.equal(N.aSeguir([t('Réveillon', '2027-01-01', '00:30')], '2026-12-31', '23:00').tipo, 'amanha');
  assert.equal(N.aSeguir([t('Mês novo', '2027-02-01', '08:00')], '2027-01-31', '23:00').data, '2027-02-01');
});

test('aSeguir: série diária: a ocorrência de hoje e, depois dela, a de amanhã; feita, ela sai', () => {
  const lista = N.criarSerie({ titulo: 'Remédio da pressão', data: '2026-12-01', hora: '08:00', cat: 'saude', nota: '', fotos: [] },
    { freq: 'dia', intervalo: 1, inicio: '2026-12-01', fim: { tipo: 'nunca' } }, HOJE, new Date(2026, 11, 12, 7, 0));
  const deHoje = lista.find((x) => x.data === HOJE), deAmanha = lista.find((x) => x.data === AMANHA);
  assert.ok(deHoje && deAmanha && deHoje.serie && deHoje.serie.id === deAmanha.serie.id);
  assert.deepEqual(plano(N.aSeguir(lista, HOJE, '07:00')), { tipo: 'proximo', id: deHoje.id, data: HOJE, hora: '08:00', titulo: 'Remédio da pressão', min: 60 });
  assert.equal(N.aSeguir(lista, HOJE, '07:30').tipo, 'em');
  assert.equal(N.aSeguir(lista, HOJE, '08:01').id, deHoje.id); // v19: ainda acontecendo
  const r = N.aSeguir(lista, HOJE, '09:00');
  assert.equal(r.id, deAmanha.id);
  assert.equal(r.tipo, 'amanha');
  N.aplicarEstado(deHoje, 'feito');
  assert.equal(N.aSeguir(lista, HOJE, '07:00').id, deAmanha.id);
});

test('aSeguir: a hora de agora inválida vale como 00:00; a hora de um compromisso inválida conta como sem hora', () => {
  const a = t('Cedo', HOJE, '00:30');
  assert.equal(N.aSeguir([a], HOJE, 'xx').tipo, 'em');
  assert.equal(N.aSeguir([a], HOJE, undefined).min, 30);
  const torta = t('Hora torta', HOJE, '7h');
  assert.equal(N.aSeguir([torta], HOJE, '06:00').tipo, 'amanhaLivre');
  const tortaAmanha = t('Hora torta amanhã', AMANHA, '25:00');
  assert.deepEqual(plano(N.aSeguir([tortaAmanha], HOJE, '06:00')), { tipo: 'amanha', id: tortaAmanha.id, data: AMANHA, hora: null, titulo: 'Hora torta amanhã', min: null });
});

test('aSeguir: não muda a lista de entrada', () => {
  const lista = [t('B', HOJE, '21:00'), t('A', HOJE, '19:00'), t('C', AMANHA)];
  const antes = JSON.stringify(lista);
  N.aSeguir(lista, HOJE, '18:00');
  assert.equal(JSON.stringify(lista), antes);
});

// ---------- textoASeguir ----------
// v26: o nome falado passou a começar pelo que está escrito no botão. Antes a tela dizia "Próximo, 19:00 Ensaio de xote" e o leitor de
// tela, "A seguir: Ensaio de xote, hoje às 19:00": quem comanda o celular por voz e diz o que lê não era atendido (WCAG 2.5.3).
test('textoASeguir: os seis rótulos do pedido, com o nome falado por extenso', () => {
  const x = (o) => plano(N.textoASeguir(o));
  assert.deepEqual(x({ tipo: 'proximo', id: 'a', data: HOJE, hora: '19:00', titulo: 'Ensaio de xote', min: 50 }),
    { prefixo: 'Próximo, 19:00', curto: '19:00', titulo: 'Ensaio de xote', destaque: false, falado: 'Próximo, 19:00: Ensaio de xote' });
  assert.deepEqual(x({ tipo: 'em', id: 'a', data: HOJE, hora: '15:00', titulo: 'Dentista', min: 43 }),
    { prefixo: 'Em 43 min', curto: 'Em 43 min', titulo: 'Dentista', destaque: true, falado: 'Em 43 min: Dentista, hoje às 15:00' });
  assert.equal(N.textoASeguir({ tipo: 'em', id: 'a', data: HOJE, hora: '15:00', titulo: 'Dentista', min: 1 }).falado, 'Em 1 min: Dentista, hoje às 15:00');
  assert.deepEqual(x({ tipo: 'agora', id: 'a', data: HOJE, hora: '15:00', titulo: 'Dentista', min: 0 }),
    { prefixo: 'Agora', curto: 'Agora', titulo: 'Dentista', destaque: true, falado: 'Agora: Dentista' });
  assert.deepEqual(x({ tipo: 'amanha', id: 'a', data: AMANHA, hora: '08:00', titulo: 'Torra', min: null }),
    { prefixo: 'Amanhã, 08:00', curto: 'Amanhã, 08:00', titulo: 'Torra', destaque: false, falado: 'Amanhã, 08:00: Torra' });
  assert.deepEqual(x({ tipo: 'amanha', id: 'a', data: AMANHA, hora: null, titulo: 'Pagar DAS', min: null }),
    { prefixo: 'Amanhã', curto: 'Amanhã', titulo: 'Pagar DAS', destaque: false, falado: 'Amanhã: Pagar DAS, sem horário' });
  assert.deepEqual(x({ tipo: 'amanhaLivre', id: null, data: AMANHA, hora: null, titulo: null, min: null }),
    { prefixo: 'Amanhã está livre', curto: 'Amanhã está livre', titulo: '', destaque: false, falado: 'Amanhã está livre' });
});

test('textoASeguir: o título fica numa linha; o que o aSeguir devolve vira texto sem falhar em nenhum tipo', () => {
  assert.equal(N.textoASeguir({ tipo: 'proximo', hora: '19:00', titulo: '  Ensaio\n de   xote ', min: 80 }).titulo, 'Ensaio de xote');
  const lista = [t('Agora', HOJE, '10:00'), t('Em', HOJE, '10:20'), t('Prox', HOJE, '12:00'), t('Amanhã', AMANHA, '09:00')];
  for (const h of ['10:00', '10:01', '10:30', '12:01', '00:00']) {
    const tx = N.textoASeguir(N.aSeguir(lista, HOJE, h));
    assert.ok(tx.prefixo && tx.falado.startsWith(tx.prefixo + ': ' + tx.titulo), h);
  }
});

// ---------- faixaDoDia ----------
// T10 (Onda 4): em hoje, a contagem e a situação da T1 ("7 compromissos" e "faltam 4") viraram uma forma só, "4 de 7
// pendentes", com o número de pendentes (o destaque) no texto forte.
test('faixaDoDia: hoje diz quantos de quantos estão pendentes, com e sem hora ("1 de 2 pendente" no singular)', () => {
  const lista = [t('a', HOJE), t('b', HOJE, '07:00', { feito: true }), t('c', HOJE, '10:00', { feito: true }), t('d', HOJE, '12:30', { feito: true }),
    t('e', HOJE, '16:00'), t('f', HOJE, '21:00'), t('g', HOJE)];
  assert.deepEqual(plano(N.faixaDoDia(HOJE, lista, HOJE)), { etiqueta: 'hoje', contagem: '4 de 7 pendentes', destaque: '4' });
  const um = [t('a', HOJE, '09:00', { feito: true }), t('b', HOJE, '21:00')];
  assert.deepEqual(plano(N.faixaDoDia(HOJE, um, HOJE)), { etiqueta: 'hoje', contagem: '1 de 2 pendente', destaque: '1' });
  // v50: nenhum resolvido ainda, só o número. Até a v49 era "1 de 1 pendente" e "2 de 2 pendentes": dizia duas vezes a mesma coisa, todo dia de manhã,
  // e num feriado, com a letra grande, passava por cima do tempo livre. O "de" volta com o primeiro resolvido, quando ele passa a dizer algo.
  assert.deepEqual(plano(N.faixaDoDia(HOJE, [t('só', HOJE)], HOJE)), { etiqueta: 'hoje', contagem: '1 pendente', destaque: '1' });
  assert.equal(N.faixaDoDia(HOJE, [t('a', HOJE), t('b', HOJE, '08:00')], HOJE).contagem, '2 pendentes');
  // o destaque é sempre o começo da contagem (a tela põe ele em negrito e o resto depois)
  for (const x of [lista, um, [t('só', HOJE)]]) {
    const fx = N.faixaDoDia(HOJE, x, HOJE);
    assert.ok(fx.contagem.startsWith(fx.destaque + ' '), fx.contagem);
  }
});

test('faixaDoDia: hoje com todos feitos é "tudo feito"; sem nenhum em aberto e algum "não rolou", "nada pendente"', () => {
  const feitos = [t('a', HOJE, '07:00', { feito: true }), t('b', HOJE, null, { feito: true })];
  assert.deepEqual(plano(N.faixaDoDia(HOJE, feitos, HOJE)), { etiqueta: 'hoje', contagem: 'tudo feito', destaque: null });
  const comNr = [t('a', HOJE, '07:00', { feito: true }), t('b', HOJE, '09:00', { estado: 'naoRolou' })];
  assert.equal(N.faixaDoDia(HOJE, comNr, HOJE).contagem, 'nada pendente');
  assert.equal(N.faixaDoDia(HOJE, [t('b', HOJE, '09:00', { estado: 'naoRolou' })], HOJE).contagem, 'nada pendente');
  // um em aberto ainda é pendente; o não rolou conta no total
  assert.equal(N.faixaDoDia(HOJE, comNr.concat(t('c', HOJE)), HOJE).contagem, '1 de 3 pendente');
});

test('faixaDoDia: hoje sem compromisso não diz nada; amanhã ganha a etiqueta e só a contagem', () => {
  assert.deepEqual(plano(N.faixaDoDia(HOJE, [], HOJE)), { etiqueta: 'hoje', contagem: '', destaque: null });
  const am = [t('a', AMANHA, '12:00'), t('b', AMANHA, '17:00', { feito: true })];
  assert.deepEqual(plano(N.faixaDoDia(AMANHA, am, HOJE)), { etiqueta: 'amanhã', contagem: '2 compromissos', destaque: null });
  assert.deepEqual(plano(N.faixaDoDia(AMANHA, [], HOJE)), { etiqueta: 'amanhã', contagem: '', destaque: null });
});

test('faixaDoDia: os outros dias (o diário do passado, o futuro) ficam como eram: só a contagem, sem etiqueta', () => {
  const passado = [t('a', '2026-12-04', '07:00', { feito: true }), t('b', '2026-12-04', null, { estado: 'naoRolou' })];
  assert.deepEqual(plano(N.faixaDoDia('2026-12-04', passado, HOJE)), { etiqueta: null, contagem: '2 compromissos', destaque: null });
  assert.deepEqual(plano(N.faixaDoDia('2026-12-11', [t('a', '2026-12-11')], HOJE)), { etiqueta: null, contagem: '1 compromisso', destaque: null });
  assert.equal(N.faixaDoDia('2026-12-19', [t('a', '2026-12-19', '21:00')], HOJE).contagem, '1 compromisso');
});

test('faixaDoDia: conta só os do dia pedido, fora da lixeira; a virada do mês acerta o "amanhã"', () => {
  const lista = [t('a', HOJE), t('b', HOJE, '09:00', { apagadoEm: 1765500000000 }), t('c', AMANHA), t('d', '2026-12-11'), null, 'x'];
  assert.equal(N.faixaDoDia(HOJE, lista, HOJE).contagem, '1 pendente'); // v50: era "1 de 1 pendente" (ver acima)
  assert.equal(N.faixaDoDia(AMANHA, lista, HOJE).etiqueta, 'amanhã');
  assert.equal(N.faixaDoDia('2027-01-01', [], '2026-12-31').etiqueta, 'amanhã');
  assert.equal(N.faixaDoDia('2026-12-31', [], '2027-01-01').etiqueta, null); // ontem não ganha etiqueta
  assert.equal(N.faixaDoDia(HOJE, undefined, HOJE).contagem, '');
});

// ---------- P3 ----------
// Até a v37, o bloco Atrasados abria com os cartões que coubessem e um "Ver os N" (textoVerAtrasados e cartoesQueCabem, que mediam os cartões antes de
// pintar): a intenção era o dia de hoje não sair da primeira tela. Na v38 o bloco é uma faixa da altura das outras, com os nomes, que abre no lugar: não
// há o que medir, e as duas funções saíram. A intenção continua cobrada, agora na tela (testes/tela/celular.py, "hoje").
test('faixaDosAtrasados: os nomes do mais perto de hoje para trás; aberta, desde quando; falada, as duas coisas', () => {
  const l = [t('Pagar a conta\nda luz', '2026-12-08'), t('Orçamento', '2026-12-10', '10:00'), t('Banco', '2026-12-11')];
  assert.deepEqual(plano(N.faixaDosAtrasados(l, HOJE)), { nomes: 'Banco, Orçamento, Pagar a conta da luz', desde: 'desde ter 8', falado: '3 atrasados: Banco, Orçamento, Pagar a conta da luz' });
  assert.equal(N.faixaDosAtrasados([t('x', '2026-11-30')], HOJE).desde, 'desde 30 nov');
  assert.equal(N.faixaDosAtrasados([t('x', '2026-12-29')], '2027-01-01').desde, 'desde ter 29'); // o ano virou, e o que ficou é de três dias antes
  assert.equal(l[0].data, '2026-12-08'); // a lista de quem chamou não é virada
});

test('livreHoje: os vãos de meia hora ou mais, de agora ao fim do dia de costume, sem o que está marcado nem o caminho', () => {
  const op = (agora, x = {}) => ({ hoje: HOJE, agora, ...x }), livre = (l, agora, x) => plano(N.livreHoje(l, op(agora, x)));
  const almoco = t('Almoço', HOJE, '12:00', { fim: '13:00' });
  assert.deepEqual(livre([almoco], '10:00'), { min: 660, texto: '11 h livres', falado: '11 h livres até as 22:00' });
  assert.equal(livre([almoco], '11:40').min, 540);                                      // os 20 min antes do almoço não contam
  assert.equal(livre([almoco], '12:30').min, 540);                                      // o que está acontecendo ocupa até o fim
  assert.equal(livre([t('Médico', HOJE, '15:00', { fim: '16:00', ida: 40 })], '14:00').min, 360);  // de 14:00 às 14:20 não dá meia hora; a saída é às 14:20
  assert.equal(livre([almoco], '10:00', { ate: '18:00' }).falado, '7 h livres até as 18:00');      // o dia de costume é o de cada pessoa
  assert.equal(livre([t('Baile', HOJE, '18:00', { fim: '23:30' })], '17:45').texto, 'nada livre');
  assert.equal(livre([], '20:30').texto, '1 h 30 livre');
  assert.equal(N.livreHoje([], op('21:31')), null);                                     // o dia de costume acabou: não há o que dizer
  assert.equal(N.livreHoje([], op('23:10')), null);
});

test('livreHoje: é o mesmo número do resumo do dia, e o filtro das categorias não o muda', () => {
  const l = [t('a', HOJE, '09:00', { fim: '10:30' }), t('b', HOJE, '14:00', { fim: '15:00', ida: 30 }), t('c', HOJE, '19:00', { fim: '21:00' }), t('d', AMANHA, '08:00', { fim: '20:00' }), t('e', HOJE)];
  for (const agora of ['06:10', '09:40', '13:20', '16:05', '20:40']) {
    const r = N.resumoDoDia(l, HOJE, { hoje: HOJE, agora, de: '07:00', ate: '22:00' }), soma = plano(r.livres).reduce((n, [x, y]) => n + (Number(y.slice(0, 2)) * 60 + Number(y.slice(3))) - (Number(x.slice(0, 2)) * 60 + Number(x.slice(3))), 0);
    assert.equal(N.livreHoje(l, { hoje: HOJE, agora }).min, soma, agora);
  }
});

// v44: "5 h 45 livres" dizia quanto, e não onde. A lista de hoje mostra os vãos que ainda vêm.
test('vaosDeHoje: uma hora ou mais entre um compromisso e o seguinte, dos que ainda vêm, com o lugar e a hora redonda de marcar', () => {
  const vaos = (l, agora, x = {}) => plano(N.vaosDeHoje(l, { hoje: HOJE, agora, ...x }));
  const a = t('Torra', HOJE, '11:00', { fim: '12:15' }), b = t('Dentista', HOJE, '14:00', { fim: '14:45' }), c = t('Aula', HOJE, '19:00', { fim: '20:00' });
  assert.deepEqual(vaos([c, a, b], '10:20'), [
    { antes: b.id, de: '12:15', ate: '14:00', marcar: '12:15', texto: '1 h 45 livre', falado: 'Livre das 12:15 às 14:00' },
    { antes: c.id, de: '14:45', ate: '19:00', marcar: '14:45', texto: '4 h 15 livres', falado: 'Livre das 14:45 às 19:00' }]);
  assert.deepEqual(vaos([a, b, c], '12:14').map((v) => v.de), ['12:15', '14:45']);
  assert.deepEqual(vaos([a, b, c], '12:15').map((v) => v.de), ['14:45']);                 // já começou: a linha do próximo diz quanto falta
  assert.deepEqual(vaos([a, b, c], '20:30'), []);
  assert.deepEqual(vaos([a], '08:00'), []);                                               // nem antes do primeiro, nem depois do último: isso a conta de cima já diz
  assert.deepEqual(vaos([], '08:00'), []);
  assert.deepEqual(vaos([t('x', HOJE, '09:00', { fim: '10:00' }), t('y', HOJE, '10:45')], '08:00'), []); // 45 min não é lugar para um compromisso
  assert.equal(vaos([t('Remédio', HOJE, '13:00', { fim: '13:05' }), b, t('z', HOJE, '15:30')], '10:00', { min: 45 })[0].marcar, '13:15');
});

test('vaosDeHoje: o caminho até o próximo não é tempo livre; o que está feito não ocupa; o que coincide conta uma vez', () => {
  const vaos = (l, agora = '08:00', x = {}) => plano(N.vaosDeHoje(l, { hoje: HOJE, agora, ...x }));
  const a = t('Torra', HOJE, '09:00', { fim: '12:15' }), longe = t('Dentista', HOJE, '14:00', { fim: '14:45', ida: 40, onde: 'Rua do Futuro' });
  assert.deepEqual(vaos([a, longe])[0], { antes: longe.id, de: '12:15', ate: '13:20', marcar: '12:15', texto: '1 h 05 livre, até sair às 13:20', falado: 'Livre das 12:15 às 13:20, a hora de sair' });
  const feito = t('Almoço', HOJE, '13:00', { fim: '13:30', feito: true, estado: 'feito' }), perto = t('Banco', HOJE, '15:00');
  assert.deepEqual(vaos([a, feito, perto]).map((v) => [v.antes, v.de, v.ate]), [[feito.id, '12:15', '15:00']]); // o vão fica no lugar dele, antes da linha do que já foi feito
  assert.deepEqual(vaos([a, t('b', HOJE, '10:00', { fim: '13:00' }), perto]).map((v) => [v.de, v.ate]), [['13:00', '15:00']]);
  assert.deepEqual(vaos([a, t('Baile', HOJE, '22:00'), ]).map((v) => [v.de, v.ate]), [['12:15', '22:00']]);
  assert.deepEqual(vaos([a, t('Baile', HOJE, '23:00')]), []);                              // depois do dia de costume, o que há antes dele não é um vão entre dois
  assert.deepEqual(vaos([a, perto], '08:00', { de: '13:00' }), []);                        // o dia de costume começa no meio do vão: não há compromisso colado nele
});

// ---------- o rótulo do topo, no HTML, no CSS e no relógio da tela ----------
test('o alto da tela: o título é o h1, e o "a seguir" é um botão embaixo dele, sem aria-live', () => {
  const topo = HTML.match(/<header class="top">([\s\S]*?)<\/header>/)[1];
  assert.match(topo, /<h1 class="top-titulo" id="rotulo-mes"><\/h1>/);
  assert.match(topo, /<button type="button" class="a-seguir aba" id="rotulo-aba">Agenda<\/button>/);
  assert.ok(topo.indexOf('id="rotulo-mes"') < topo.indexOf('id="rotulo-aba"'));
  assert.doesNotMatch(topo, /aria-live/);
  assert.doesNotMatch(UI, /rotulo-aba[^\n]*aria-live|\$aSeguir\.setAttribute\('aria-live'/);
});

test('o "a seguir" no estilo: uma linha só com reticências, a área de toque maior que o desenho e o cobre do presente no que corre', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const regra = (sel) => [...css.matchAll(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))].map((m) => m[1]).join(';');
  for (const d of ['white-space:nowrap', 'overflow:hidden', 'text-overflow:ellipsis', 'max-width:100%']) assert.ok(regra('.a-seguir').includes(d), d);
  // v35: os 44 de toque (28 de linha e 8 de cada lado) são o próprio botão. Até a v34 eram um ::after que saía dele, e o overflow:hidden das
  // reticências o cortava: o teste lia a regra, e no aparelho o alvo tinha 28. Quem mede no navegador é testes/tela/celular.py.
  assert.match(regra('.a-seguir'), /margin:calc\(-1\*var\(--e2\)\) 0;padding:var\(--e3\) 0/);
  assert.equal(regra('.a-seguir::after'), '');
  assert.match(regra('.a-seguir.destaque .as-pre'), /color:var\(--agora\)/);
});

test('U13: um temporizador só no minuto cheio para o tique e o "a seguir" (sem o setInterval de antes)', () => {
  assert.doesNotMatch(UI, /setInterval\(\s*tique/);
  const f = UI.match(/function agendarMinuto\(\) \{([\s\S]*?)\n\}/)[1];
  assert.match(f, /^\s*clearTimeout\(timerMinuto\);/);
  assert.equal((f.match(/setTimeout\(/g) || []).length, 1);
  assert.match(f, /tique\(\);\s*atualizarASeguir\(\);\s*conferirVersao\(\);\s*trocarDeVersao\(\);\s*agendarMinuto\(\);/); // v31: a versão nova também espera este relógio
  // o render() redesenha o "a seguir"; a volta ao app reagenda o relógio
  assert.match(UI.match(/function render\(\) \{([\s\S]*?)\n\}/)[1], /atualizarASeguir\(\);/);
  assert.match(UI.match(/document\.addEventListener\('visibilitychange', \(\) => \{\n  if \(document\.visibilityState !== 'visible'\) \{ avisosParaOFundo\(\); trocarDeVersao\(\); return; \}([\s\S]*?)\n\}\);/)[1], /atualizarASeguir\(\);[^\n]*\n\s*agendarMinuto\(\);/);
});

// ---------- o encaixe do "Próximo" (revisão da T1, rodada 1) ----------
// O código do rótulo (atualizarASeguir e encaixarASeguir), tirado do index.html, roda sobre um rótulo de mentira: o texto
// mede 7 px por letra e o rótulo tem 222 px, como em 360 px de tela. Conta as medidas (as leituras do scrollWidth).
function rotuloDeMentira() {
  const no = (classe, texto) => ({ className: classe || '', textContent: String(texto) });
  const r = {
    largura: 222, medidas: 0, filhos: [], className: 'aba', disabled: true, atributos: {},
    setAttribute(k, v) { this.atributos[k] = String(v); },
    removeAttribute(k) { delete this.atributos[k]; },
    get textContent() { return this.filhos.map((f) => f.textContent).join(''); },
    set textContent(v) { this.filhos = [no('', v)]; },
    replaceChildren(...n) { this.filhos = n.map((x) => (typeof x === 'string' ? no('', x) : x)); },
    querySelector(sel) { return this.filhos.find((f) => f.className && '.' + f.className === sel) || null; },
    get scrollWidth() { this.medidas++; return this.textContent.length * 7; },
    get clientWidth() { return this.largura; },
    get pre() { const p = this.querySelector('.as-pre'); return p ? p.textContent : null; },
  };
  return { r, el: (tag, classe, texto) => no(classe, texto) };
}
function montarASeguir(tarefas, quando) {
  const { r, el } = rotuloDeMentira();
  const relogio = { ms: new Date(quando).getTime() };
  class Relogio extends Date { constructor(...a) { if (a.length) super(...a); else super(relogio.ms); } }
  const bloco = UI.match(/\/\/ ---- U13 \(Onda 4\): o que vem a seguir, no topo ----\n([\s\S]*?)\n\/\/ O toque no "a seguir"/)[1];
  const estado = { tarefas };
  const fabrica = new Function('document', 'Nucleo', 'el', 'Date', 'ROTULO_ABA', 'estado',
    'let leituraFalhou = false; const aba = "linha", naMesa = () => false;\n' + bloco + // o celular; o encaixe na barra do computador (v38) é medido em testes/tela/computador.py
    '\nreturn { atualizarASeguir, encaixarASeguir, falhar: (v) => { leituraFalhou = v; } };');
  const f = fabrica({ getElementById: () => r }, N, el, Relogio, { linha: 'Agenda', semana: 'Semana', mes: 'Mês' }, estado);
  return { r, estado, relogio, ...f };
}

test('U13: "Próximo, 21:00" vira "21:00" também na volta de um rótulo que não encolhe (A → B → A), e o mesmo não é medido de novo', () => {
  const baile = t('Baile de forró no Clube das Pás', HOJE, '21:00');
  const almoco = t('Almoço na casa da mãe', AMANHA, '12:00');
  const x = montarASeguir([baile, almoco], HOJE + 'T18:10:00');
  x.atualizarASeguir();
  // "PRÓXIMO 21:00 · Baile de forró no Clube das Pás" (329 px) não cabe em 222: o prefixo encolhe, o título fica
  assert.equal(x.r.pre, '21:00');
  assert.equal(x.r.textContent, '21:00 Baile de forró no Clube das Pás');
  // o mesmo texto não é medido de novo (cada render() passa por aqui)
  const m = x.r.medidas;
  x.atualizarASeguir(); x.atualizarASeguir();
  assert.equal(x.r.medidas, m);
  assert.equal(x.r.pre, '21:00');
  // feito e desmarcado (pelo círculo, pela outra janela, ou apagado e desfeito): B é "Amanhã, 12:00", que não encolhe
  baile.feito = true; x.atualizarASeguir();
  assert.equal(x.r.pre, 'Amanhã, 12:00');
  baile.feito = false; x.atualizarASeguir();
  assert.equal(x.r.pre, '21:00', 'a volta redesenha o prefixo inteiro, que é medido de novo');
  // um "Em" no meio, só com o tempo passando: "Café" às 18:12 é "Em 2 min"; às 18:12 ele começa e fica como "Agora" por 1 h; às 19:12 o baile volta, como "21:00"
  x.estado.tarefas.push(t('Café', HOJE, '18:12'));
  x.atualizarASeguir();
  assert.equal(x.r.pre, 'Em 2 min');
  x.relogio.ms = new Date(HOJE + 'T18:13:00').getTime(); x.atualizarASeguir();
  assert.equal(x.r.pre, 'Agora');
  x.relogio.ms = new Date(HOJE + 'T19:12:00').getTime(); x.atualizarASeguir();
  assert.equal(x.r.pre, '21:00');
  x.relogio.ms = new Date(HOJE + 'T19:30:00').getTime(); x.atualizarASeguir();
  assert.equal(x.r.pre, '21:00');
  // a leitura da agenda falhando (o nome da aba) e voltando
  x.falhar(true); x.atualizarASeguir();
  assert.equal(x.r.textContent, 'Agenda');
  x.falhar(false); x.atualizarASeguir();
  assert.equal(x.r.pre, '21:00');
  // outra largura (resize): com lugar, "Próximo, 21:00" volta; sem lugar de novo, "21:00"
  x.r.largura = 400; x.encaixarASeguir(true);
  assert.equal(x.r.pre, 'Próximo, 21:00');
  x.r.largura = 222; x.encaixarASeguir(true);
  assert.equal(x.r.pre, '21:00');
  // um título curto cabe com o "Próximo", também na volta
  const y = montarASeguir([t('Ensaio de xote', HOJE, '19:30'), t('Baile', HOJE, '21:00')], HOJE + 'T18:10:00');
  y.atualizarASeguir();
  assert.equal(y.r.textContent, 'Próximo, 19:30 Ensaio de xote');
  y.estado.tarefas[0].feito = true; y.atualizarASeguir();
  y.estado.tarefas[0].feito = false; y.atualizarASeguir();
  assert.equal(y.r.textContent, 'Próximo, 19:30 Ensaio de xote');
});
