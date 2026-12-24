// Voltar atrás (v32): o Ctrl+Z e o "desfaz" do secretário desfazem uma mudança sobre o que há agora, e não por cima dele. E um item que
// muda de lista. Nomes inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = await carregarNucleo();
const puro = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-23', AGORA = new Date('2026-12-23T10:00:00').getTime(), MIN = 60000;
const t = (id, titulo, mais = {}) => Object.assign({ id, titulo, data: '2026-12-24', hora: '15:00', cat: 'saude', feito: false, fotos: [], criadoEm: AGORA - 60 * MIN }, mais);
const item = (id, texto, feito = false) => ({ id, texto, feito });
const lista = (id, nome, itens, mais = {}) => Object.assign({ id, nome, itens, vinculos: [], criadaEm: AGORA - 60 * MIN, mudadaEm: AGORA - 60 * MIN }, mais);
const CATS = [{ id: 'saude', nome: 'Saúde', cor: '#e0705f' }, { id: 'casa', nome: 'Casa', cor: '#7fb069' }];
const eu = (tarefas, listas = [], cats = CATS) => puro({ tarefas, cats, listas: { versao: 1, listas, apagadas: [], historico: {}, semSugerir: {} } });
const reg = (e) => N.registrosDe(e.tarefas, e.cats, e.listas);
const desfaz = (agora, depois, antes, quando = AGORA) => N.desfazerMudanca(agora, reg(depois), reg(antes), quando);

test('um compromisso mudado volta ao que era, e o que mudou nele depois fica', () => {
  const antes = eu([t('a', 'Dentista'), t('b', 'Feira')]), depois = eu([t('a', 'Dentista', { data: '2026-12-26', hora: '09:00' }), t('b', 'Feira')]);
  const r = desfaz(depois, depois, antes);
  assert.deepEqual(puro(r.tarefas), antes.tarefas);
  assert.deepEqual([...r.mudam.keys()], ['t:a']);
  const agora = eu([t('a', 'Dentista', { data: '2026-12-26', hora: '09:00', onde: 'Centro' }), t('b', 'Feira', { feito: true }), t('c', 'Novo')]);
  const s = desfaz(agora, depois, antes);
  assert.deepEqual(puro(s.tarefas.map((x) => [x.id, x.data, x.hora, x.onde || '', x.feito])), [['a', '2026-12-24', '15:00', 'Centro', false], ['b', '2026-12-24', '15:00', '', true], ['c', '2026-12-24', '15:00', '', false]]);
});

test('onde a pessoa mexeu de novo, vale o que ela fez por último', () => {
  const antes = eu([t('a', 'Dentista')]), depois = eu([t('a', 'Dentista', { data: '2026-12-26' })]), agora = eu([t('a', 'Dentista', { data: '2026-12-30' })]);
  const r = desfaz(agora, depois, antes);
  assert.equal(r.mudam.size, 0, 'nada a desfazer: o dia já é outro');
  assert.deepEqual(puro(r.tarefas), agora.tarefas);
  assert.equal(desfaz(depois, depois, depois), null, 'uma gravação que não mudou nada não é um passo');
});

test('o que acabou de nascer sai; o que tem mais de 10 minutos ou foto vai para os Apagados; o que ganhou algo depois fica', () => {
  const antes = eu([t('b', 'Feira')]), novo = t('a', 'Dentista', { criadoEm: AGORA }), depois = eu([t('b', 'Feira'), novo]);
  assert.deepEqual(puro(desfaz(depois, depois, antes, AGORA + MIN).tarefas), antes.tarefas);
  const tarde = desfaz(depois, depois, antes, AGORA + 11 * MIN).tarefas.find((x) => x.id === 'a');
  assert.equal(tarde.apagadoEm, AGORA + 11 * MIN);
  const comFoto = eu([t('b', 'Feira'), Object.assign({}, novo, { fotos: ['f1'] })]);
  assert.equal(desfaz(comFoto, comFoto, antes, AGORA + MIN).tarefas.find((x) => x.id === 'a').apagadoEm, AGORA + MIN);
  const agora = eu([t('b', 'Feira'), Object.assign({}, novo, { nota: 'levar exame' })]);
  assert.equal(desfaz(agora, depois, antes, AGORA + MIN).mudam.size, 0);
});

test('o apagado volta; o que saiu de vez depois não ressuscita', () => {
  const antes = eu([t('a', 'Dentista'), t('b', 'Feira')]), depois = eu([t('b', 'Feira'), t('a', 'Dentista', { apagadoEm: AGORA })]);
  const r = desfaz(depois, depois, antes);
  assert.equal('apagadoEm' in r.tarefas.find((x) => x.id === 'a'), false);
  assert.equal(desfaz(eu([t('b', 'Feira')]), depois, antes).mudam.size, 0);
});

test('refazer é desfazer o desfeito, inclusive o que foi para os Apagados', () => {
  const antes = eu([t('b', 'Feira')]), depois = eu([t('b', 'Feira'), t('a', 'Dentista', { criadoEm: AGORA })]);
  const voltou = desfaz(depois, depois, antes, AGORA + 11 * MIN), agora = puro({ tarefas: voltou.tarefas, cats: voltou.cats, listas: voltou.listas });
  assert.deepEqual(puro(desfaz(agora, agora, depois, AGORA + 12 * MIN).tarefas), depois.tarefas);
});

test('a categoria apagada volta com os compromissos dela', () => {
  const antes = eu([t('a', 'Dentista'), t('b', 'Feira', { cat: 'casa' })]), depois = eu([t('a', 'Dentista', { cat: null }), t('b', 'Feira', { cat: 'casa' })], [], [CATS[1]]);
  const r = desfaz(depois, depois, antes);
  assert.deepEqual(puro([r.tarefas, r.cats]), [antes.tarefas, antes.cats]);
});

test('numa lista, volta só o que aquela mudança mudou: o item riscado depois continua riscado', () => {
  const L = (itens) => eu([], [lista('m', 'Mercado', itens)]);
  const antes = L([item('1', 'Arroz'), item('2', 'Feijão'), item('3', 'Café')]), depois = L([item('2', 'Feijão'), item('3', 'Café')]);
  assert.deepEqual(puro(desfaz(depois, depois, antes).listas.listas[0].itens), antes.listas.listas[0].itens, 'sem nada depois, volta no lugar');
  const r = desfaz(L([item('2', 'Feijão', true), item('3', 'Café'), item('4', 'Leite')]), depois, antes).listas.listas[0].itens;
  assert.deepEqual(puro(r.map((i) => [i.texto, i.feito]).sort()), [['Arroz', false], ['Café', false], ['Feijão', true], ['Leite', false]]);
});

test('um item muda de lista com o texto e o risco dele; um igual que já está lá não se repete', () => {
  const D = () => eu([], [lista('m', 'Mercado', [item('1', 'Arroz'), item('2', 'iogurte sem lactose', true), item('3', 'Café')]), lista('f', 'Feira', [item('9', 'Coentro'), item('8', 'café', true)])]).listas;
  const itens = (d, id) => puro(d.listas.find((l) => l.id === id).itens.map((i) => [i.texto, i.feito]));
  let d = D();
  assert.equal(N.levarItem(d, 'm', 'f', '1', AGORA), 'foi');
  assert.deepEqual([itens(d, 'm'), itens(d, 'f')], [[['iogurte sem lactose', true], ['Café', false]], [['Coentro', false], ['café', true], ['Arroz', false]]]);
  assert.ok(d.listas.every((l) => l.mudadaEm === AGORA) && new Set(d.listas.flatMap((l) => l.itens.map((i) => i.id))).size === 5);
  assert.equal(N.levarItem(d, 'm', 'f', '2', AGORA), 'foi');
  assert.deepEqual(itens(d, 'f').at(-1), ['iogurte sem lactose', true], 'o texto como a pessoa escreveu, e riscado');
  assert.equal(N.levarItem(d, 'm', 'f', '3', AGORA), 'foi');
  assert.deepEqual(itens(d, 'f').filter(([x]) => /caf/i.test(x)), [['Café', false]], 'o de lá, que estava pronto, volta a faltar');
  d = D();
  d.listas[1].itens = Array.from({ length: 400 }, (_, k) => item('x' + k, 'Coisa ' + k));
  assert.equal(N.levarItem(d, 'm', 'f', '1', AGORA), 'cheia');
  assert.equal(d.listas[0].itens.length, 3);
  assert.equal(N.levarItem(d, 'm', 'nenhuma', '1', AGORA), '');
  assert.equal(N.levarItem(d, 'm', 'm', '1', AGORA), '');
});

test('o item levado volta para a lista dele, e o que entrou na outra depois fica', () => {
  const antes = eu([], [lista('m', 'Mercado', [item('1', 'Arroz'), item('2', 'Feijão')]), lista('f', 'Feira', [item('9', 'Coentro')])]), depois = puro(antes);
  N.levarItem(depois.listas, 'm', 'f', '1', AGORA);
  const agora = puro(depois);
  agora.listas.listas[1].itens.push(item('7', 'Cebola'));
  const r = desfaz(agora, depois, antes).listas.listas;
  assert.deepEqual(puro(r.map((l) => l.itens.map((i) => i.texto))), [['Arroz', 'Feijão'], ['Coentro', 'Cebola']]);
});

test('o aviso diz o que voltou, e para quando', () => {
  const diz = (depois, antes, quando = AGORA) => N.textoDoDesfeito(desfaz(depois, depois, antes, quando).mudam, depois, HOJE);
  const a = (mais) => eu([t('a', 'Dentista', mais)]);
  assert.equal(diz(a({ data: '2026-12-30' }), a()), 'Dentista voltou para amanhã, 15:00');
  assert.equal(diz(a({ hora: '09:00' }), a({ data: '2026-12-31' })), 'Dentista voltou para qui 31 dez, 15:00');
  assert.equal(diz(a({ feito: true }), a()), 'Dentista voltou a ficar em aberto');
  assert.equal(diz(a(), a({ feito: true })), 'Dentista voltou a ficar feito');
  assert.equal(diz(a({ titulo: 'Dentista da Ana' }), a()), 'Dentista voltou ao que era');
  assert.equal(diz(a({ apagadoEm: AGORA }), a()), 'Dentista voltou para a agenda: amanhã, 15:00');
  assert.equal(diz(a({ criadoEm: AGORA }), eu([])), 'Dentista saiu da agenda');
  assert.equal(diz(eu([t('a', 'Um', { feito: true }), t('b', 'Dois', { feito: true })]), eu([t('a', 'Um'), t('b', 'Dois')])), '2 compromissos voltaram ao que eram');
  assert.equal(diz(eu([t('a', 'Um', { criadoEm: AGORA }), t('b', 'Dois', { criadoEm: AGORA })]), eu([])), '2 compromissos saíram da agenda');
  const L = (...ls) => eu([], ls);
  assert.equal(diz(L(lista('m', 'Mercado', [])), L(lista('m', 'Mercado', [item('1', 'Arroz')]))), 'A lista Mercado voltou ao que era');
  assert.equal(diz(L(lista('m', 'Mercado', [], { criadaEm: AGORA })), L()), 'A lista Mercado saiu');
  assert.equal(diz(L(lista('m', 'Mercado', []), lista('f', 'Feira', [item('1', 'Arroz')])), L(lista('m', 'Mercado', [item('1', 'Arroz')]), lista('f', 'Feira', []))), 'As listas voltaram ao que eram');
  assert.equal(diz(eu([], [], [CATS[0]]), eu([])), 'As categorias voltaram ao que eram');
});

test('o secretário entende quando a pessoa quer voltar atrás, e não confunde com um compromisso', () => {
  const pede = (f) => { const p = N.entenderPedido(f, { agora: new Date(AGORA) }); return p.tipo + (p.refazer ? ' de novo' : ''); };
  for (const f of ['desfaz', 'desfazer', 'desfaz isso', 'volta atrás', 'desfaz o último', 'desfaz a última coisa', 'desfaz a última mudança', 'desfaz o que eu fiz', 'desfaz o que eu acabei de fazer', 'desfaz essa mudança', 'volta como estava', 'volta como era antes', 'pode desfazer', 'me enganei, desfaz']) assert.equal(pede(f), 'desfazer', f);
  for (const f of ['refaz', 'refazer', 'refaz isso']) assert.equal(pede(f), 'desfazer de novo', f);
  for (const f of ['desfazer a mala', 'desfazer a árvore de natal sábado', 'refazer o orçamento do Beto', 'voltar no dentista quinta às 15h']) assert.equal(pede(f), 'compromisso', f);
});
