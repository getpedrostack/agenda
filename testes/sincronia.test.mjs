import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { Cofre } from '../servidor/cofre.js';
import { ArmazemFalso } from '../servidor/teste/armazem.mjs';

// A mesma agenda em mais de um aparelho (22/12/2026). As regras de juntar, uma a uma, e depois dois aparelhos de mentira
// mexendo ao mesmo tempo, com o cofre de verdade no meio.
const N = carregarNucleo();
const plano = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
const T0 = new Date(2026, 11, 22, 9, 0).getTime();
const tarefa = (id, extra = {}) => Object.assign({ id, titulo: 'Dentista', data: '2026-12-28', hora: '14:00', cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: T0 - 30 * DIA }, extra);
const semFotos = (t) => { const { fotos, ...r } = t; return r; };
const base = (d, v = 1, em = T0) => ({ v, d: d && semFotos(d), em });
const juntar = (b, a, n, r) => plano(N.juntarRegistro('t:' + (a || r.d || b.d).id, b, a && semFotos(a), n, { d: r.d && semFotos(r.d), em: r.em }, T0 + DIA));

test('registros: o compromisso leva os ids das fotos; o serie.ate, a ordem das chaves e o "sem foto" não contam como mudança', () => {
  const r = N.registrosDe([tarefa('a', { fotos: ['f1'] })], [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }], Object.assign(N.listasVazias(), { listas: [{ id: 'l1', nome: 'Feira', itens: [], vinculos: [], criadaEm: 1, mudadaEm: 1 }] }));
  assert.deepEqual([...r.keys()], ['t:a', 'cats', 'l:l1', 'lh', 'ls']);
  assert.deepEqual(plano(r.get('t:a').fotos), ['f1']); // até a v29, a foto ficava no aparelho em que foi posta
  assert.ok(N.igualReg(tarefa('a'), semFotos(tarefa('a'))), 'atualizar o app não manda a agenda inteira de novo');
  assert.ok(!N.igualReg(tarefa('a', { fotos: ['f1'] }), semFotos(tarefa('a'))));
  assert.ok(N.igualReg({ a: 1, b: 2 }, { b: 2, a: 1 }));
  assert.ok(N.igualReg({ serie: { id: 's', ate: '2027-01-01' } }, { serie: { id: 's', ate: '2027-02-01' } }));
  assert.ok(!N.igualReg({ serie: { id: 's', solta: true } }, { serie: { id: 's' } }));
  assert.ok(N.igualReg(null, undefined));
  assert.ok(!N.igualReg({ a: 1 }, null));
});

test('mudou só de um lado: vale quem mudou, sem perguntar', () => {
  const b = tarefa('a');
  assert.equal(juntar(base(b), b, undefined, { d: tarefa('a', { titulo: 'Dentista novo' }), em: T0 + MIN }).d.titulo, 'Dentista novo');
  // daqui mudou, e de lá só veio a mesma coisa com outra versão
  assert.equal(juntar(base(b), tarefa('a', { hora: '15:00' }), { em: T0 + MIN }, { d: b, em: T0 + HORA }).d.hora, '15:00');
});

test('mudou nos dois, em campos diferentes: ficam as duas mudanças', () => {
  const b = tarefa('a');
  const r = juntar(base(b), tarefa('a', { hora: '15:00', fim: '16:00' }), { em: T0 + MIN }, { d: tarefa('a', { nota: 'levar exame', feito: true }), em: T0 + 2 * MIN });
  assert.deepEqual([r.d.hora, r.d.fim, r.d.nota, r.d.feito, r.copia], ['15:00', '16:00', 'levar exame', true, undefined]);
});

test('mudou o mesmo campo nos dois: vale a mais recente, e a outra vai para os Apagados', () => {
  const b = tarefa('a'), aqui = tarefa('a', { data: '2026-12-29', hora: '10:00' }), la = tarefa('a', { data: '2026-12-30' });
  const venceLa = juntar(base(b), aqui, { em: T0 + MIN }, { d: la, em: T0 + 2 * MIN });
  assert.deepEqual([venceLa.d.data, venceLa.d.hora], ['2026-12-30', '14:00']); // o dia e a hora andam juntos: nunca uma mistura
  assert.deepEqual([venceLa.copia.data, venceLa.copia.hora, venceLa.copia.apagadoEm, venceLa.copia.fotos], ['2026-12-29', '10:00', T0 + DIA, []]);
  const venceAqui = juntar(base(b), aqui, { em: T0 + 3 * MIN }, { d: la, em: T0 + 2 * MIN });
  assert.deepEqual([venceAqui.d.data, venceAqui.copia.data], ['2026-12-29', '2026-12-30']);
  // a mesma perda, juntada de novo, é a mesma cópia
  assert.equal(juntar(base(b), aqui, { em: T0 + MIN }, { d: la, em: T0 + 2 * MIN }).copia.id, venceLa.copia.id);
  // a categoria e o aviso não valem uma cópia; um texto que era vazio também não
  assert.equal(juntar(base(b), tarefa('a', { cat: 'x' }), { em: T0 + MIN }, { d: tarefa('a', { cat: 'y' }), em: T0 + 2 * MIN }).copia, undefined);
  const bn = tarefa('a', { nota: 'velha' });
  assert.equal(juntar(base(bn), tarefa('a', { nota: '' }), { em: T0 + MIN }, { d: tarefa('a', { nota: 'nova' }), em: T0 + 2 * MIN }).copia, undefined);
  assert.equal(juntar(base(bn), tarefa('a', { nota: 'minha' }), { em: T0 + MIN }, { d: tarefa('a', { nota: 'nova' }), em: T0 + 2 * MIN }).copia.nota, 'minha');
});

test('fotos: entra a que entrou em qualquer lado, sai a que um tirou, e quem não fala delas não tira nenhuma', () => {
  const com = (...fotos) => tarefa('a', { fotos });
  const junta = (b, a, r, extra = {}) => plano(N.juntarRegistro('t:a', b && { v: 1, d: b, em: T0 }, a, { em: T0 + MIN }, { d: r, em: T0 + 2 * MIN }, T0 + DIA, true).d.fotos || []);
  assert.deepEqual(junta(com('f1'), com('f1', 'f2'), com('f1', 'f3')), ['f1', 'f2', 'f3']);
  assert.deepEqual(junta(com('f1', 'f2'), com('f1'), com('f1', 'f2', 'f3')), ['f1', 'f3']);
  assert.deepEqual(junta(com('f1'), com(), com('f1', 'f3')), ['f3']);
  assert.deepEqual(junta(null, com('f1'), com('f2')), ['f1', 'f2'], 'sem nada combinado: as dos dois');
  assert.deepEqual(junta(semFotos(com()), com('f1'), com('f2')), ['f1', 'f2'], 'o combinado de antes da v30 não falava de fotos');
  assert.deepEqual(junta(com('f1'), com('f1', 'f2'), semFotos(tarefa('a', { nota: 'de um app da v29' }))), ['f1', 'f2']);
  // seis de cada lado, sem rede: ficam as doze, e a agenda continua abrindo
  const seis = (x) => com(...[1, 2, 3, 4, 5, 6].map((i) => x + i)), doze = junta(com(), seis('fa'), seis('fb'));
  assert.equal(doze.length, 12);
  assert.equal(N.carregar(JSON.stringify({ versao: 1, tarefas: [com(...doze)], cats: N.CATS_PADRAO })).corrompido, false);
});

test('fotos: o compromisso mudado num app da v29 volta com as daqui, e elas vão de novo', () => {
  const t = tarefa('a', { fotos: ['f1'] }), eu = { tarefas: [t], cats: [], listas: N.listasVazias(), base: new Map([['t:a', { v: 1, d: plano(t), em: T0 }]]), notas: {} };
  const y = N.aplicarIda(eu, { enviados: new Map(), aceitas: [], chegaram: [{ k: 't:a', v: 2, d: semFotos(tarefa('a', { titulo: 'Mudado lá' })), em: T0 + MIN }], voltam: [] }, T0 + HORA);
  assert.deepEqual([y.tarefas[0].titulo, plano(y.tarefas[0].fotos)], ['Mudado lá', ['f1']]);
  const { envio } = N.paraEnviar(y.base, N.registrosDe(y.tarefas, [], null), y.notas, T0 + HORA, true);
  assert.deepEqual(plano(envio.filter((e) => e.k === 't:a').map((e) => [e.v, e.d.fotos])), [[2, ['f1']]]);
});

test('fotos: o que mandar, o que buscar, o que esperar e o que sobra', () => {
  const base = new Map([['t:a', { v: 1, d: tarefa('a', { fotos: ['f1', 'f2'] }) }], ['t:b', { v: 2, d: tarefa('b', { fotos: ['f2', 'f3'], apagadoEm: T0 }) }], ['t:c', { v: 3, d: null }],
    ['t:d', { v: 4, d: { id: 'd', titulo: 7, fotos: ['f4'] }, fora: true }], ['cats', { v: 5, d: [] }], ['t:e', { v: 6, d: semFotos(tarefa('e')) }], ['x:y', { v: 7, d: { fotos: 'x' }, fora: true }]]);
  const querem = plano(N.fotosDoCombinado(base));
  assert.deepEqual(querem.sort(), ['f1', 'f2', 'f3', 'f4'], 'uma vez cada; as dos Apagados e as do que o app não entende também');
  const nomes = new Map(querem.map((id) => [id, 'n' + id]));
  const p = N.planoFotos(querem, new Set(['f1', 'f2', 'f9']), new Set(['nf2', 'nf4', 'nf8']), nomes);
  assert.deepEqual(plano(p), { vao: ['f1'], vem: ['f4'], esperam: ['f3'], sobram: ['nf8'] });
  assert.deepEqual(plano(N.planoFotos(querem, new Set(querem), new Set(), nomes).vao), ['f4', 'f3', 'f2', 'f1'], 'a mais nova primeiro');
  assert.deepEqual(plano(N.planoFotos([], new Set(['f1']), new Set(), new Map())), { vao: [], vem: [], esperam: [], sobram: [] });
});

test('uma foto que falha espera a vez dela, sem segurar as outras', () => {
  const t = new Map(), prox = (ids, agora = T0, naTela) => N.proximaFoto(ids, t, agora, naTela);
  assert.equal(prox(['f1', 'f3', 'f2']), 'f3', 'a mais nova primeiro');
  assert.equal(prox([]), null);
  assert.equal(prox(['f1', 'f3', 'f2'], T0, (id) => id === 'f1'), 'f1', 'a que está na tela passa na frente');
  t.set('f3', { vezes: 1, depois: T0 + 5000 });
  assert.equal(prox(['f1', 'f3', 'f2']), 'f2', 'a que falhou espera');
  assert.equal(prox(['f1', 'f3', 'f2'], T0 + 5000), 'f2', 'e, passada a espera, as outras ainda vão antes');
  assert.equal(prox(['f3']), null, 'só ela, e ainda esperando: nada a fazer agora');
  assert.equal(prox(['f3'], T0, () => true), null, 'nem por estar na tela (abrir a ficha é que zera a espera)');
  assert.equal(prox(['f3'], T0 + 5000), 'f3');
  t.set('f2', { vezes: 3, depois: T0 });
  assert.equal(prox(['f2', 'f3'], T0 + 5000), 'f3', 'das que falharam, a que falhou menos');
});

test('o que chegou e foi mexido em seguida vai de volta: o combinado não muda junto com a agenda', () => {
  const L = { id: 'l1', nome: 'Feira', itens: [{ id: 'i1', texto: 'Banana', feito: false }], vinculos: [], criadaEm: T0, mudadaEm: T0 }, serie = { id: 's1', regra: { freq: 'dia', intervalo: 1, inicio: '2026-12-28', fim: { tipo: 'nunca' } }, indice: 0 };
  const chegaram = [['l:l1', L], ['t:a', tarefa('a', { serie })], ['cats', N.estadoInicial().cats], ['ls', { 'categoria:cafe': ['leite'] }]].map(([k, d], i) => ({ k, v: i + 1, d: plano(d), em: T0 }));
  const eu = { tarefas: [], cats: [], listas: N.listasVazias(), base: new Map(), notas: {} };
  const y = N.aplicarIda(eu, { enviados: new Map(), aceitas: [], chegaram, voltam: [] }, T0 + MIN);
  const falta = () => plano(N.paraEnviar(y.base, N.registrosDe(y.tarefas, y.cats, y.listas), {}, T0 + HORA, true).envio.map((e) => e.k).filter((k) => k !== 'lh')).sort();
  assert.deepEqual(falta(), []);
  // a tela muda no lugar: risca o item, passa a série para outro dia, troca a cor, tira uma sugestão
  y.listas.listas[0].itens[0].feito = true;
  y.tarefas[0].serie.indice = 3;
  y.cats[0].cor = '#000000';
  y.listas.semSugerir['categoria:cafe'].push('pão');
  assert.deepEqual(falta(), ['cats', 'l:l1', 'ls', 't:a']);
});

test('apagado de um lado e mexido do outro: vale o que aconteceu por último', () => {
  const b = tarefa('a');
  const apagado = tarefa('a', { apagadoEm: T0 + 5 * MIN }), mexido = tarefa('a', { hora: '16:00' });
  // apagou depois de o outro mexer: vai para os Apagados, com a mudança
  let r = juntar(base(b), apagado, { em: T0 + 5 * MIN }, { d: mexido, em: T0 + MIN }).d;
  assert.deepEqual([r.apagadoEm, r.hora], [T0 + 5 * MIN, '16:00']);
  // mexeu depois de o outro apagar: continua na agenda
  r = juntar(base(b), mexido, { em: T0 + 9 * MIN }, { d: apagado, em: T0 + 5 * MIN }).d;
  assert.deepEqual([r.apagadoEm, r.hora], [undefined, '16:00']);
  // restaurar ganha
  const bx = base(apagado);
  assert.equal(juntar(bx, tarefa('a'), { em: T0 + 6 * MIN }, { d: Object.assign({}, apagado, { nota: 'x' }), em: T0 + 9 * MIN }).d.apagadoEm, undefined);
});

test('tirado de vez de um lado: só some o que podia sumir', () => {
  const b = tarefa('a'), sumiu = { d: null, em: T0 + MIN };
  // já estava nos Apagados: sai
  assert.equal(juntar(base(tarefa('a', { apagadoEm: T0 })), tarefa('a', { apagadoEm: T0 }), undefined, sumiu).d, null);
  // na agenda, sem passar pelos Apagados: fica nos Apagados daqui
  assert.equal(juntar(base(b), b, undefined, sumiu).d.apagadoEm, T0 + DIA);
  // acabou de nascer (o Desfazer do marcar) ou é ocorrência de série (o "Este e os próximos" as refaz): sai
  const novo = tarefa('a', { criadoEm: T0 });
  assert.equal(juntar(base(novo), novo, undefined, sumiu).d, null);
  const serie = { id: 's1', regra: { freq: 'dia', intervalo: 1, inicio: '2026-12-28', fim: { tipo: 'nunca' } }, indice: 0, ate: '2027-12-22' };
  const oc = tarefa('s1-0', { serie });
  assert.equal(juntar(base(oc), oc, undefined, sumiu).d, null);
  // a ocorrência com foto neste aparelho vai para os Apagados, com a foto
  assert.equal(N.juntarRegistro('t:s1-0', base(oc), semFotos(oc), undefined, sumiu, T0 + DIA, true).d.apagadoEm, T0 + DIA);
  // mexido aqui: fica, e não repete mais sozinho
  const mexido = juntar(base(oc), tarefa('s1-0', { serie, nota: 'minha' }), { em: T0 }, sumiu).d;
  assert.deepEqual([mexido.nota, mexido.serie], ['minha', undefined]);
  // tirado aqui de vez, e mexido lá: volta com a mudança; nos Apagados de lá, não
  assert.equal(juntar(base(b), undefined, { em: T0 + HORA, saiu: true }, { d: tarefa('a', { nota: 'x' }), em: T0 + MIN }).d.nota, 'x');
  assert.equal(juntar(base(b), undefined, { em: T0 + HORA, saiu: true }, { d: tarefa('a', { apagadoEm: T0 }), em: T0 + MIN }).d, null);
});

test('o que o app fez sozinho nunca passa por cima do que a pessoa fez no outro', () => {
  // a feira, toda riscada ontem: este aparelho a recomeçou ao abrir; no celular, a pessoa já tinha recomeçado e riscado de novo
  const lista = (feitos, extra) => Object.assign({ id: 'l1', nome: 'Feira', itens: ['arroz', 'café', 'uva'].map((t, i) => ({ id: 'i' + i, texto: t, feito: feitos.includes(i) })), vinculos: ['s:s1'], criadaEm: 1, mudadaEm: 1 }, extra);
  const b = { v: 3, d: lista([0, 1, 2]), em: T0 };
  const aqui = lista([]), la = lista([0, 1], { itens: lista([0, 1]).itens.concat({ id: 'i9', texto: 'pão', feito: false }) });
  const auto = N.juntarRegistro('l:l1', b, aqui, { em: T0 + 9 * HORA, auto: true }, { d: la, em: T0 + HORA }, T0 + DIA).d;
  assert.deepEqual(plano(auto.itens.map((i) => i.feito)), [true, true, false, false]);
  // e a nota: o automático não apaga a da pessoa, e a da pessoa apaga a do automático
  const j = (o) => new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)]));
  let ns = N.anotarMudancas(j({ a: { x: 1 } }), j({ a: { x: 2 }, b: { x: 1 } }), {}, 100, true);
  assert.deepEqual(plano(ns), { a: { em: 100, auto: true }, b: { em: 100, auto: true } });
  ns = N.anotarMudancas(j({ a: { x: 2 } }), j({ a: { x: 3 } }), ns, 200);
  assert.deepEqual(plano(ns.a), { em: 200 });
  ns = N.anotarMudancas(j({ a: { x: 3 } }), j({ a: { x: 4 } }), ns, 300, true);
  assert.deepEqual(plano(ns.a), { em: 200 });
  ns = N.anotarMudancas(j({ a: { x: 4 } }), j({}), ns, 400, true);
  assert.deepEqual(plano(ns.a), { em: 200, saiu: true });
  // só o ate da série, ou nada: as mesmas notas
  const mesma = {};
  assert.equal(N.anotarMudancas(j({ a: { serie: { ate: '1' } } }), j({ a: { serie: { ate: '2' } } }), mesma, 1), mesma);
});

test('o que falta mandar, e o que sumiu sem ninguém tirar volta', () => {
  const b = new Map([['t:a', base(tarefa('a'), 4)], ['t:b', base(tarefa('b'), 5)], ['t:c', base(tarefa('c'), 6)], ['t:d', base(null, 7)], ['ap:x', { v: 8, d: { nome: 'Celular' }, em: 1 }], ['t:f', { v: 9, d: { estranho: 1 }, em: 1, fora: true }]]);
  const locais = N.registrosDe([tarefa('a', { nota: 'mudou' }), tarefa('n')], null, null);
  const notas = { 't:a': { em: 50 }, 't:b': { em: 60, saiu: true }, 't:n': { em: 70, auto: true } };
  const r = N.paraEnviar(b, locais, notas, 999, false);
  assert.deepEqual(plano(r.envio.map((e) => [e.k, e.v, e.d && e.d.nota, e.em])), [['t:a', 4, 'mudou', 50], ['t:b', 5, null, 60]]);
  assert.deepEqual(plano(r.voltam), ['t:c']);
  assert.deepEqual(plano(N.paraEnviar(b, locais, notas, 999, true).envio.map((e) => [e.k, e.v])), [['t:a', 4], ['t:n', 0], ['t:b', 5]]);
});

test('listas: item a item, com o que cada um pôs, riscou e tirou', () => {
  const it = (id, texto, feito = false) => ({ id, texto, feito });
  const l = (nome, itens, extra = {}) => Object.assign({ id: 'l1', nome, itens, vinculos: [], criadaEm: 5, mudadaEm: 10 }, extra);
  const b = { v: 1, d: l('Feira', [it('1', 'arroz'), it('2', 'café'), it('3', 'uva')]), em: T0 };
  const aqui = l('Feira', [it('1', 'arroz', true), it('3', 'uva'), it('4', 'pão')], { vinculos: ['t:a'], mudadaEm: 20 });
  const la = l('Feira de sábado', [it('1', 'arroz'), it('2', 'café', true), it('3', 'uva', true), it('5', 'leite')], { mudadaEm: 30 });
  const r = plano(N.juntarRegistro('l:l1', b, aqui, { em: T0 + MIN }, { d: la, em: T0 + 2 * MIN }, T0).d);
  assert.equal(r.nome, 'Feira de sábado');
  // arroz riscado aqui; café tirado aqui, mas riscado lá: fica; uva riscada lá; leite e pão entram
  assert.deepEqual(r.itens.map((i) => [i.texto, i.feito]), [['arroz', true], ['café', true], ['uva', true], ['leite', false], ['pão', false]]);
  assert.deepEqual([r.vinculos, r.criadaEm, r.mudadaEm], [['t:a'], 5, 30]);
});

test('histórico e sugestões: a conta soma, e o que foi tirado continua fora', () => {
  const h = (n, em = ['compras']) => ({ texto: 'Arroz', n, em });
  const r = plano(N.juntarRegistro('lh', { v: 1, d: { arroz: h(3) }, em: 1 }, { arroz: h(5), uva: h(1) }, { em: 9 }, { d: { arroz: h(4), pao: h(2) }, em: 8 }, T0).d);
  assert.deepEqual([r.arroz.n, r.uva.n, r.pao.n], [6, 1, 2]);
  const s = plano(N.juntarRegistro('ls', { v: 1, d: { feira: ['a', 'b'] }, em: 1 }, { feira: ['a', 'b', 'c'] }, { em: 9 }, { d: { feira: ['a'], x: ['z'] }, em: 8 }, T0).d);
  assert.deepEqual(s, { feira: ['a', 'c'], x: ['z'] });
});

test('categorias: as novas dos dois lados entram, e a que um tirou sai', () => {
  const c = (id, nome = id, cor = '#5bb8bd') => ({ id, nome, cor });
  const b = { v: 1, d: [c('p', 'Pessoal'), c('e', 'Estudo'), c('t', 'Trabalho')], em: 1 };
  const r = plano(N.juntarRegistro('cats', b, [c('p', 'Pessoal'), c('t', 'Trabalho'), c('s', 'Saúde')], { em: 9 }, { d: [c('t', 'Café'), c('p', 'Pessoal'), c('e', 'Estudo'), c('f', 'Forró')], em: 20 }, T0).d);
  assert.deepEqual(r.map((x) => x.nome), ['Café', 'Pessoal', 'Forró', 'Saúde']);
});

test('um registro que este app não entende fica guardado, sem entrar na tela nem ser mandado de volta', () => {
  const r = N.receber(new Map(), new Map(), {}, [{ k: 't:x', v: 3, d: { id: 'x', titulo: 7 }, em: 1 }, { k: 't:y', v: 4, d: semFotos(tarefa('outro')), em: 1 }, { k: 'cats', v: 5, d: [], em: 1 }], T0);
  assert.equal(r.mudam.size, 0);
  assert.deepEqual([...r.base.values()].map((x) => x.fora), [true, true, true]);
  assert.deepEqual(plano(N.paraEnviar(r.base, new Map(), {}, T0, true)), { envio: [], voltam: [] });
  // um campo opcional estragado sai só ele, como no abrir do app
  const m = N.receber(new Map(), new Map(), {}, [{ k: 't:a', v: 1, d: Object.assign(semFotos(tarefa('a')), { fim: '14:00', novidade: { x: 1 } }), em: 1 }], T0).mudam.get('t:a');
  assert.deepEqual([m.fim, plano(m.novidade)], [undefined, { x: 1 }]);
});

test('o código: 10 letras e números, sem confusão, do jeito que a pessoa digitar', () => {
  assert.equal(N.lerCodigo('abcde fghjk'), 'ABCDEFGHJK');
  assert.equal(N.lerCodigo(' 0o1il-23456 '), '0011123456'.slice(0, 10));
  for (const ruim of ['', null, 'ABCDE', 'ABCDEFGHJKM', 'ABCDE FGHJU', 'ABCDE FGHJ*']) assert.equal(N.lerCodigo(ruim), null, String(ruim));
  const c = N.codigoDosBytes(new Uint8Array(10).map((_, i) => i * 27));
  assert.equal(N.lerCodigo(c), c);
  assert.equal(N.codigoVisivel('ABCDEFGHJK'), 'ABCDE FGHJK');
  assert.equal(N.lerLigacao('x'), null);
  assert.equal(N.lerLigacao(JSON.stringify({ segredo: 'a'.repeat(63), aparelho: 'abcdefgh' })), null);
  assert.deepEqual(plano(N.lerLigacao(JSON.stringify({ segredo: 'a'.repeat(64), aparelho: 'abcdefgh', nome: 'Celular' }))), { segredo: 'a'.repeat(64), aparelho: 'abcdefgh', nome: 'Celular', desde: 0 });
});

test('um aparelho parado e religado não ressuscita o que foi apagado no outro', () => {
  // sem base (o religar começa do zero), vivo aqui e já tirado de vez lá: vai para os Apagados daqui, com volta
  assert.equal(juntar(undefined, tarefa('a'), undefined, { d: null, em: T0 }).d.apagadoEm, T0 + DIA);
  // mudado aqui depois de religar (há nota): fica
  assert.equal(juntar(undefined, tarefa('a'), { em: T0 }, { d: null, em: T0 }).d.apagadoEm, undefined);
});

test('os textos: o estado numa frase, e por que não ligou', () => {
  const agora = new Date(2026, 11, 22, 14, 40).getTime(), as = (h, m) => new Date(2026, 11, 22, h, m).getTime();
  assert.deepEqual(plano(N.textoSinc({ okEm: as(14, 32), erro: null }, false, agora)), { texto: 'Tudo em dia · hoje 14:32', alerta: false });
  assert.deepEqual(plano(N.textoSinc({}, true, agora)), { texto: 'Mandando a agenda…', alerta: false });
  assert.equal(N.textoSinc({ okEm: as(14, 32), erro: 'rede' }, false, agora).alerta, false); // sem internet não é defeito (por um dia: pede.test.mjs)
  assert.equal(N.textoSinc({ okEm: 1, erro: 'interno' }, false, agora).alerta, true);
  const comFotos = (f, s = { okEm: as(14, 32), erro: null }) => plano(N.textoSinc(s, false, agora, f));
  assert.deepEqual(comFotos({ vao: 0, vem: 0, esperam: 0 }), { texto: 'Tudo em dia · hoje 14:32', alerta: false });
  assert.deepEqual(comFotos({ vao: 2, vem: 1, esperam: 4 }), { texto: 'Agenda em dia · 3 fotos a caminho', alerta: false });
  assert.deepEqual(comFotos({ vao: 0, vem: 0, esperam: 1 }), { texto: 'Agenda em dia · 1 foto ainda no outro aparelho', alerta: false });
  assert.match(comFotos({ vao: 3, erro: 'cheio' }).texto, /não cabem mais.*só neste aparelho/);
  assert.equal(comFotos({ vem: 1, erro: 'aparelho' }).alerta, true);
  assert.match(comFotos({ vao: 3 }, { okEm: as(14, 32), erro: 'rede' }).texto, /Sem internet/, 'sem rede, isso vem antes');
  assert.equal(N.textoSemFotos(1), 'sem 1 foto que ainda não chegou do outro aparelho');
  assert.equal(N.textoSemFotos(3), 'sem 3 fotos que ainda não chegaram do outro aparelho');
  assert.equal(N.textoPararSinc(0), 'Ela continua inteira em cada aparelho. O que mudar em um só deixa de aparecer no outro.');
  assert.match(N.textoPararSinc(1), /^Ainda falta chegar 1 foto do outro aparelho, e ela não virá mais\. O resto da agenda continua inteiro/);
  assert.match(N.textoPararSinc(2), /^Ainda faltam chegar 2 fotos/);
  assert.match(N.textoErroLigar('codigo'), /já venceu/);
  assert.match(N.textoErroLigar('qualquer'), /não respondeu/);
});

test('o nome do aparelho', () => {
  const and = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 ';
  assert.equal(N.nomeDoAparelho(and + 'Mobile Safari/537.36', 5), 'Celular');
  assert.equal(N.nomeDoAparelho(and + 'Safari/537.36', 5), 'Tablet');
  assert.equal(N.nomeDoAparelho('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), 'Celular');
  assert.equal(N.nomeDoAparelho('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'Tablet');
  assert.equal(N.nomeDoAparelho('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), 'Computador');
  assert.equal(N.nomeDoAparelho('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10), 'Computador');
});

test('base64url: ida e volta, igual ao do Node', () => {
  for (const n of [0, 1, 2, 3, 4, 31, 32, 200]) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 73 + 251) & 255), t = N.paraB64url(b);
    assert.equal(t, Buffer.from(b).toString('base64url'));
    assert.deepEqual([...N.deB64url(t)], [...b]);
  }
});

test('o PUT dos avisos só fala da agenda dividida quando há o que dizer', () => {
  const p = { dispositivo: 'd', chave: 'c', assinatura: { endpoint: 'e', keys: { p256dh: 'p', auth: 'a' } }, horarios: [1] };
  assert.equal('cofre' in N.corpoPut(p), false);
  assert.equal(N.corpoPut(Object.assign({ cofre: null }, p)).cofre, null);
  assert.deepEqual(plano(N.corpoPut(Object.assign({ cofre: { cofre: 'x', acesso: 'y', chave: 'nunca' } }, p)).cofre), { cofre: 'x', acesso: 'y' });
});

test('entrar numa agenda que já existe: o repetido fica um só, a série repetida não volta a crescer, e as categorias se acham', () => {
  const hoje = '2026-12-22', agora = new Date(2026, 11, 22, 9);
  const regra = { freq: 'semana', intervalo: 1, dias: [2], inicio: hoje, fim: { tipo: 'nunca' } };
  const deLa = N.criarSerie({ titulo: 'Aula', data: hoje, hora: '19:00', cat: 'c9' }, regra, hoje, agora);
  const daqui = N.criarSerie({ titulo: 'aula', data: hoje, hora: '19:00', cat: 'minha' }, regra, hoje, agora);
  const passada = Object.assign({}, daqui[0], { id: daqui[0].serie.id + '-x', data: '2026-12-15', feito: true });
  const outra = N.criarSerie({ titulo: 'Remédio', data: hoje, hora: '08:00', cat: 'pessoal' }, regra, hoje, agora);
  const la = N.registrosDe(deLa.concat([tarefa('z')]), [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }, { id: 'c9', nome: 'Dança', cor: '#5bb8bd' }], null);
  const cats = [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }, { id: 'minha', nome: 'dança', cor: '#5791ae' }, { id: 'usada', nome: 'Casa', cor: '#5791ae' }, { id: 'sem-uso', nome: 'Estudo', cor: '#5791ae' }];
  const meus = [passada, ...daqui, ...outra, tarefa('igual', { titulo: 'DENTISTA' }), tarefa('com-nota', { nota: 'só aqui' }), tarefa('só', { titulo: 'Só aqui', cat: 'usada' })];
  const r = N.prepararEntrada(meus, cats, la, hoje);
  assert.equal(r.repetidos, daqui.length + 1);
  const ids = r.tarefas.map((t) => t.id);
  assert.ok(!ids.includes('igual') && ids.includes('com-nota') && ids.includes('só') && ids.includes(passada.id));
  assert.equal(r.tarefas.find((t) => t.id === passada.id).serie, undefined);
  assert.equal(r.tarefas.find((t) => t.id === passada.id).cat, 'c9');
  assert.equal(r.tarefas.filter((t) => t.serie && t.serie.id === outra[0].serie.id).length, outra.length);
  assert.deepEqual(plano(r.cats.map((c) => c.nome)), ['Pessoal', 'Dança', 'Casa']);
});

test('os aparelhos da agenda: este primeiro, a frase deles, e como cada um quer ser avisado (só o que vale)', () => {
  const D1 = 'a'.repeat(32), base = new Map([
    ['ap:pc', { v: 1, d: { id: 'pc', nome: 'Computador', desde: 2, avisos: null } }],
    ['ap:cel', { v: 1, d: { id: 'cel', nome: 'Celular', desde: 1, avisos: { dispositivo: D1, antecedencia: 60, resumo: '07:00', vespera: 'x', chave: 'segredo' } } }],
    ['ap:velho', { v: 3, d: null }],
    ['ap:cel2', { v: 1, d: { id: 'cel2', nome: 'Celular', desde: 3, avisos: { dispositivo: 'nada' } } }],
    ['t:1', { v: 1, d: tarefa('1') }],
  ]);
  const vistos = plano(N.aparelhosDe(base, 'pc'));
  assert.deepEqual(vistos.map((x) => x.id), ['pc', 'cel', 'cel2']);
  assert.equal(vistos[1].avisos.dispositivo, D1);
  assert.equal(vistos[1].avisos.antecedencia, 60);
  assert.deepEqual(Object.keys(vistos[1].avisos).sort(), ['antecedencia', 'dispositivo', 'resumo', 'vespera'], 'nada além do que o planejamento usa');
  assert.equal(vistos[2].avisos, null, 'sem um dispositivo que valha, não há o que avisar');
  const frase = (ids, meu) => N.textoAparelhos(vistos.filter((x) => ids.includes(x.id)), meu);
  assert.equal(frase(['pc', 'cel'], 'pc'), 'Este computador e o celular têm a mesma agenda.');
  assert.equal(frase(['pc', 'cel'], 'cel'), 'Este celular e o computador têm a mesma agenda.');
  assert.equal(frase(['cel', 'cel2'], 'cel'), 'Este celular e outro celular têm a mesma agenda.');
  assert.equal(frase(['pc', 'cel', 'cel2'], 'pc'), 'Este computador, o celular e outro celular têm a mesma agenda.');
  assert.equal(frase(['pc'], 'pc'), 'Falta ligar o outro aparelho.');
  assert.equal(frase([], 'pc'), 'Falta ligar o outro aparelho.');
});

test('entrar na agenda: vem tudo de lá, o daqui se junta, e o que ainda não foi lá fica para mandar', () => {
  const la = [
    { k: 't:c1', v: 4, em: T0, d: semFotos(tarefa('c1', { titulo: 'Torra', cat: 'k' })) },
    { k: 't:c2', v: 5, em: T0, d: null },
    { k: 'cats', v: 1, em: T0, d: [{ id: 'k', nome: 'Café', cor: '#2A9D8F' }] },
  ];
  const eu = { tarefas: [tarefa('p1', { titulo: 'Mercado' }), tarefa('p2', { titulo: 'torra', data: '2026-12-28', hora: '14:00' })], cats: N.estadoInicial().cats, listas: N.listasVazias(), notas: {} };
  const antes = JSON.stringify(eu), y = N.entrarNaAgenda(eu, la, '2026-12-22', T0 + MIN);
  assert.equal(JSON.stringify(eu), antes, 'não mexe no que recebe');
  assert.deepEqual(plano(y.tarefas.map((t) => t.id).sort()), ['c1', 'p1'], 'o mesmo compromisso escrito nos dois fica um só');
  assert.equal(y.repetidos, 1);
  assert.ok(y.cats.some((c) => c.id === 'k') && y.cats.some((c) => c.id === 'pessoal'), 'a categoria de lá e a que o daqui usa');
  assert.deepEqual([...y.base.keys()].sort(), ['cats', 't:c1', 't:c2']);
  const falta = N.paraEnviar(y.base, N.registrosDe(y.tarefas, y.cats, y.listas), y.notas, T0 + MIN, true);
  assert.ok(falta.envio.some((e) => e.k === 't:p1' && e.v === 0));
  assert.equal(falta.voltam.length, 0);
});

test('entrar deixando de fora o que havia aqui: vai para os Apagados, e nada dele volta a crescer', () => {
  const hoje = '2026-12-22', agora = new Date(2026, 11, 22, 9), ligou = agora.getTime();
  const la = [
    { k: 't:c1', v: 4, em: T0, d: semFotos(tarefa('c1', { titulo: 'Torra', cat: 'k' })) },
    { k: 'cats', v: 1, em: T0, d: [{ id: 'k', nome: 'Café', cor: '#2A9D8F' }] },
    { k: 'l:l1', v: 2, em: T0, d: { id: 'l1', nome: 'Feira', itens: [], vinculos: [], criadaEm: T0, mudadaEm: T0 } },
  ];
  const serie = N.criarSerie({ titulo: 'Aula de teste', data: hoje, hora: '19:00', cat: 'pessoal' }, { freq: 'semana', intervalo: 1, dias: [2], inicio: hoje, fim: { tipo: 'nunca' } }, hoje, new Date(ligou - DIA));
  const L = (id, criadaEm) => ({ id, nome: id, itens: [{ id: 'i', texto: 'x', feito: false }], vinculos: [], criadaEm, mudadaEm: criadaEm });
  const eu = {
    tarefas: [tarefa('velho', { criadoEm: ligou - DIA, fotos: ['f1'] }), tarefa('igual', { titulo: 'torra', criadoEm: ligou - DIA }), tarefa('depois', { titulo: 'Marcado já ligado', criadoEm: ligou + 5 }), ...serie],
    cats: N.estadoInicial().cats, listas: Object.assign(N.listasVazias(), { listas: [L('velha', ligou - DIA), L('nova', ligou + 5)], historico: { ovo: { n: 3 } } }), notas: {},
  };
  const antes = JSON.stringify(eu), y = N.entrarNaAgenda(eu, la, hoje, ligou + MIN, ligou);
  assert.equal(JSON.stringify(eu), antes, 'não mexe no que recebe');
  const vivas = y.tarefas.filter((t) => !N.naLixeira(t));
  assert.deepEqual(plano(vivas.map((t) => t.id).sort()), ['c1', 'depois']);
  const velho = y.tarefas.find((t) => t.id === 'velho');
  assert.equal(velho.apagadoEm, ligou + MIN);
  assert.deepEqual(plano(velho.fotos), ['f1'], 'nos Apagados, com a foto');
  assert.equal(y.tarefas.filter((t) => t.serie && N.naLixeira(t)).length, serie.length, 'a série inteira nos Apagados');
  assert.deepEqual(plano(y.cats.map((c) => c.nome)), ['Café'], 'as categorias são as de lá');
  assert.deepEqual(plano(y.listas.listas.map((l) => l.id).sort()), ['l1', 'nova']);
  assert.deepEqual(plano(y.listas.apagadas.map((l) => [l.id, l.apagadaEm])), [['velha', ligou + MIN]]);
  assert.deepEqual(plano(y.listas.historico), {}, 'as sugestões de lá, sem as daqui');
  const fora = y.tarefas.filter(N.naLixeira).map((t) => t.id);
  assert.equal(N.completarSeries(vivas, '2027-02-01', new Date(2027, 1, 1), fora).acrescentadas, 0, 'a série deixada de fora não renasce');
});

test('a ligação guardada: o que deixar de fora só vale até a primeira entrada, e o que não presta não liga', () => {
  const boa = { segredo: 'a'.repeat(64), aparelho: 'abcdef0123456789', nome: 'Computador', desde: T0 };
  assert.deepEqual(plano(N.lerLigacao(JSON.stringify(boa))), boa);
  assert.deepEqual(plano(N.lerLigacao(JSON.stringify(Object.assign({ deFora: T0 }, boa)))), Object.assign({ deFora: T0 }, boa));
  for (const x of [0, -1, 'x', null]) assert.equal('deFora' in N.lerLigacao(JSON.stringify(Object.assign({}, boa, { deFora: x }))), false);
  for (const x of [null, '', '{', '{}', JSON.stringify(Object.assign({}, boa, { segredo: 'curto' })), JSON.stringify(Object.assign({}, boa, { aparelho: 'A B' }))]) assert.equal(N.lerLigacao(x), null);
});

test('entrar de novo com a agenda daqui perdida: o que estava anotado para ir não se perde', () => {
  const la = [{ k: 't:c1', v: 4, em: T0, d: semFotos(tarefa('c1')) }];
  const eu = { tarefas: [tarefa('c1', { hora: '16:00' })], cats: N.estadoInicial().cats, listas: N.listasVazias(), notas: { 't:c1': { em: T0 + HORA } } };
  const y = N.entrarNaAgenda(eu, la, '2026-12-22', T0 + 2 * HORA);
  assert.equal(y.tarefas.find((t) => t.id === 'c1').hora, '16:00', 'a mudança daqui é a mais nova');
});

test('"Substituir tudo" com a agenda dividida: o que sai passa pelos Apagados', () => {
  const L = (id, extra = {}) => Object.assign({ id, nome: id, itens: [], vinculos: [], criadaEm: T0, mudadaEm: T0 }, extra), listas = (vivas, apagadas = []) => Object.assign(N.listasVazias(), { listas: vivas, apagadas });
  const antes = { tarefas: [tarefa('fica'), tarefa('sai'), tarefa('ja', { apagadoEm: T0 })], listas: listas([L('lf'), L('ls')], [L('la', { apagadaEm: T0 })]) };
  const r = plano(N.comSubstituidos(antes, { tarefas: [tarefa('fica', { titulo: 'Do arquivo' }), tarefa('nova')], listas: listas([L('lf', { nome: 'Do arquivo' })]) }, T0 + DIA));
  assert.deepEqual(r.tarefas.map((t) => [t.id, t.titulo, t.apagadoEm || 0]), [['fica', 'Do arquivo', 0], ['nova', 'Dentista', 0], ['sai', 'Dentista', T0 + DIA], ['ja', 'Dentista', T0]]);
  assert.deepEqual(r.listas.listas.map((l) => l.nome), ['Do arquivo']);
  assert.deepEqual(r.listas.apagadas.map((l) => [l.id, l.apagadaEm]), [['ls', T0 + DIA], ['la', T0]]);
  assert.equal(antes.tarefas[1].apagadoEm, undefined, 'não mexe no que recebe');
  assert.equal(N.comSubstituidos(antes, { tarefas: [], listas: null }, T0).listas, null, 'um backup sem listas não mexe nas daqui');
});

// ---- dois aparelhos de mentira, com o cofre de verdade ----
// O motor daqui é o da tela sem a rede, a tranca e o relógio: as mesmas funções do núcleo, na mesma ordem.
function novoServidor() {
  const c = new Cofre({ storage: new ArmazemFalso() });
  const pedir = async (op, dados) => (await c.fetch(new Request('https://cofre/' + op, { method: 'POST', body: JSON.stringify(dados) }))).json();
  const pronto = pedir('criar', { acesso: 'x', agora: 1 });
  const n = (k) => Buffer.from(k).toString('base64url').padEnd(22, '_').slice(-22); // (as chaves do teste cabem)
  const servidor = async (desde, mudancas) => {
    await pronto;
    const r = await pedir('sinc', { acesso: 'x', desde, mudancas: mudancas.map((m) => ({ n: n(m.k), v: m.v, c: Buffer.from(JSON.stringify({ k: m.k, em: m.em, d: m.d })).toString('base64url') })) });
    assert.equal(r.ok, true, JSON.stringify(r));
    const de = new Map(mudancas.map((m) => [n(m.k), m.k]));
    return { seq: r.seq, mais: r.mais, aceitas: r.aceitas.map(([x, v]) => [de.get(x), v]), chegaram: r.mudancas.map((m) => Object.assign({ v: m.v }, JSON.parse(Buffer.from(m.c, 'base64url').toString()))) };
  };
  servidor.nomeFoto = (id) => n('foto:' + id);
  servidor.fotos = (mais = {}) => pedir('fotos', { acesso: 'x', ...mais });
  servidor.porFoto = async (nome, texto) => (await c.fetch(new Request('https://cofre/porFoto?acesso=x&nome=' + nome, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.from(texto) }))).json();
  servidor.lerFoto = async (nome) => { const r = await c.fetch(new Request('https://cofre/lerFoto', { method: 'POST', body: JSON.stringify({ acesso: 'x', nome }) })); return r.ok ? r.text() : null; };
  return servidor;
}
class Aparelho {
  constructor(nome, servidor, relogio) {
    Object.assign(this, { nome, servidor, relogio, tarefas: [], cats: N.estadoInicial().cats, listas: N.listasVazias(), base: new Map(), notas: {}, seq: 0, fotos: new Map() });
    this.fotografia = this.foto();
  }
  foto() { return new Map([...N.registrosDe(this.tarefas, this.cats, this.listas)].map(([k, d]) => [k, JSON.stringify(d)])); }
  salvar(auto = false) {
    const agora = this.foto();
    this.notas = plano(N.anotarMudancas(this.fotografia, agora, this.notas, this.relogio(), auto));
    this.fotografia = agora;
  }
  abrirDia(iso) { // o que o app faz sozinho ao abrir
    const r = N.completarSeries(this.tarefas, iso, new Date(this.relogio()));
    this.tarefas = r.tarefas;
    N.recomecarListas(this.listas, this.tarefas, iso);
    this.salvar(true);
  }
  // o app mudou de versão: tudo o que há lá é relido, como na lerBase da tela
  trocarDeVersao() {
    for (const [k, x] of this.base) if (x.fora) this.base.delete(k); else x.v = 0;
    this.seq = 0;
  }
  achar(id) { return this.tarefas.find((t) => t.id === id); }
  porFoto(t, id) { this.fotos.set(id, 'imagem ' + id); t.fotos = (t.fotos || []).concat(id); }
  // as fotos que ninguém daqui cita saem do aparelho (o que a tela faz ao abrir)
  limparFotos() { const usam = new Set(N.idsFotos(this.tarefas)); for (const id of this.fotos.keys()) if (!usam.has(id)) this.fotos.delete(id); }
  // o que a tela faz depois de cada ida, com as mesmas funções do núcleo
  async levarFotos() {
    const s = this.servidor, { seq, fotos } = await s.fotos(), querem = N.fotosDoCombinado(this.base), nomes = new Map(querem.map((id) => [id, s.nomeFoto(id)]));
    const p = N.planoFotos(querem, new Set(this.fotos.keys()), new Set(fotos), nomes);
    for (const id of p.vao) assert.equal((await s.porFoto(nomes.get(id), this.fotos.get(id))).ok, true);
    for (const id of p.vem) this.fotos.set(id, await s.lerFoto(nomes.get(id)));
    if (p.sobram.length && seq === this.seq) await s.fotos({ seq, apagar: p.sobram });
  }
  async sinc(noMeio = null) {
    for (let volta = 0; volta < 20; volta++) {
      const agora = this.relogio();
      const { envio, voltam } = N.paraEnviar(this.base, N.registrosDe(this.tarefas, this.cats, this.listas), this.notas, agora, volta > 0);
      const lote = envio.slice(0, 40);
      const r = await this.servidor(this.seq, lote);
      if (noMeio) { noMeio(); noMeio = null; }
      const ida = { enviados: new Map(lote.map((e) => [e.k, { d: plano(e.d), em: e.em }])), aceitas: r.aceitas, chegaram: r.chegaram, voltam };
      const y = N.aplicarIda(this, ida, agora);
      this.tarefas = plano(y.tarefas); this.cats = plano(y.cats); this.listas = plano(y.listas); this.notas = plano(y.notas);
      for (const [k, b] of y.base) this.base.set(k, b);
      this.seq = r.seq;
      this.fotografia = this.foto();
      if (!r.mais && volta > 0 && !lote.length) return;
    }
    assert.fail(this.nome + ' não sossegou');
  }
  retrato() {
    const r = N.registrosDe(this.tarefas, this.cats, this.listas);
    return Object.fromEntries([...r].map(([k, d]) => [k, JSON.parse(JSON.stringify(d, (c, v) => (c === 'ate' || c === 'mudadaEm' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)))]).sort());
  }
}
const dupla = () => {
  let t = T0;
  const relogio = () => (t += 1000), servidor = novoServidor();
  return { a: new Aparelho('celular', servidor, relogio), b: new Aparelho('computador', servidor, relogio), passar: (ms) => { t += ms; }, hoje: () => N.isoDia(new Date(t)) };
};
const iguais = (a, b) => assert.deepEqual(b.retrato(), a.retrato());

test('dois aparelhos: marcar, mudar e apagar num aparece no outro, com as fotos', async () => {
  const { a, b } = dupla();
  a.tarefas.push(tarefa('x'), tarefa('y', { titulo: 'Torra' }));
  a.porFoto(a.achar('x'), 'f1');
  a.salvar();
  await a.sinc();
  await b.sinc();
  iguais(a, b);
  // o compromisso chega primeiro, e a foto dele depois: até lá, o lugar dela está marcado
  await b.levarFotos();
  assert.deepEqual([b.achar('x').fotos, b.fotos.size], [['f1'], 0]);
  await a.levarFotos(); await b.levarFotos();
  assert.equal(b.fotos.get('f1'), 'imagem f1');
  b.achar('x').feito = true;
  b.achar('y').apagadoEm = T0;
  b.salvar();
  await b.sinc();
  await a.sinc();
  iguais(a, b);
  assert.deepEqual([a.achar('x').feito, a.achar('x').fotos, a.achar('y').apagadoEm], [true, ['f1'], T0]);
  // tirado de vez dos Apagados: sai dos dois, e não volta
  a.tarefas = a.tarefas.filter((t) => t.id !== 'y');
  a.salvar();
  await a.sinc(); await b.sinc(); await a.sinc();
  assert.equal(b.achar('y'), undefined);
  iguais(a, b);
});

// v34 (24/12/2026): a v33 trocava as cores de fábrica ao abrir, e a releitura da troca de versão trazia as de antes de volta.
const FABRICA_V32 = () => [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }, { id: 'torrefacao', nome: 'Torrefação', cor: '#8a5a2b' }, { id: 'forro', nome: 'Forró', cor: '#da9c5e' }];
const cores = (x) => x.cats.map((c) => c.cor);
test('trocar de versão relê tudo, e o que o app mudou sozinho ao abrir não se desfaz: as cores e a limpeza dos Apagados', async () => {
  const { a, b } = dupla();
  a.cats = FABRICA_V32(); b.cats = FABRICA_V32();
  a.tarefas.push(tarefa('x'), tarefa('velho', { apagadoEm: T0 - 40 * DIA }));
  a.salvar();
  await a.sinc(); await b.sinc(); await a.sinc();
  iguais(a, b);
  b.trocarDeVersao();
  b.cats = N.coresDeFabrica(b.cats);
  b.tarefas = b.tarefas.filter((t) => t.id !== 'velho');
  b.salvar(true);
  await b.sinc();
  const novas = ['#7f9ff0', '#8a5a2b', '#c4659a'];
  assert.deepEqual([cores(b), b.achar('velho')], [novas, undefined]);
  await a.sinc();
  assert.deepEqual([cores(a), a.achar('velho')], [novas, undefined], 'o outro, ainda na versão de antes, recebe');
  iguais(a, b);
  a.trocarDeVersao();
  await a.sinc(); await b.sinc();
  assert.deepEqual([cores(a), cores(b), a.notas, b.notas], [novas, novas, {}, {}]);
});

test('trocar de versão: o que a pessoa fez no outro aparelho ainda vale mais do que o que o app mudou sozinho', async () => {
  const { a, b } = dupla();
  a.cats = FABRICA_V32(); b.cats = FABRICA_V32();
  a.salvar();
  await a.sinc(); await b.sinc(); await a.sinc();
  a.cats = a.cats.map((c) => (c.id === 'forro' ? { ...c, nome: 'Forró e dança', cor: '#c35c51' } : c));
  a.salvar();
  await a.sinc();
  b.trocarDeVersao();
  b.cats = N.coresDeFabrica(b.cats);
  b.salvar(true);
  await b.sinc(); await a.sinc();
  assert.deepEqual([b.cats[2].nome, b.cats[2].cor], ['Forró e dança', '#c35c51']);
  iguais(a, b);
});

// v49 (pedido de 27/12/2026): cada aparelho põe a categoria Trabalho ao abrir a versão nova, uma vez, por conta própria. O id é o mesmo nos dois.
const abrirV49 = (x) => { x.trocarDeVersao(); const c = N.comTrabalho(x.cats); if (c) x.cats = c; x.salvar(true); };
const comQuatro = async () => {
  const d = dupla();
  for (const x of [d.a, d.b]) x.cats = plano(N.CATS_PADRAO.slice(0, 4));
  d.a.tarefas.push(tarefa('x'));
  d.a.salvar();
  for (const x of [d.a, d.b, d.a]) await x.sinc();
  return d;
};
test('a categoria Trabalho chega aos dois aparelhos em qualquer ordem, e é uma só', async () => {
  const cinco = plano(N.CATS_PADRAO), ids = (x) => x.cats.map((c) => c.id);
  { // um de cada vez: o que ainda está na versão de antes recebe a do outro, e ao trocar de versão não põe outra
    const { a, b } = await comQuatro();
    abrirV49(a); await a.sinc(); await b.sinc();
    assert.deepEqual(plano(b.cats), cinco);
    abrirV49(b); await b.sinc(); await a.sinc();
    assert.deepEqual([plano(a.cats), plano(b.cats), a.notas, b.notas], [cinco, cinco, {}, {}]);
    iguais(a, b);
    // apagada num, sai do outro
    a.cats = a.cats.filter((c) => c.id !== 'trabalho'); a.salvar();
    await a.sinc(); await b.sinc();
    assert.deepEqual([ids(a), ids(b)], [ids({ cats: cinco.slice(0, 4) }), ids({ cats: cinco.slice(0, 4) })]);
  }
  { // os dois sem rede, ao mesmo tempo
    const { a, b } = await comQuatro();
    abrirV49(a); abrirV49(b);
    await b.sinc(); await a.sinc(); await b.sinc();
    assert.deepEqual([plano(a.cats), plano(b.cats)], [cinco, cinco]);
    iguais(a, b);
  }
});

test('a categoria Trabalho: o que a pessoa fez com ela vale mais do que a que o app põe no outro aparelho', async () => {
  for (const antes of ['quem mudou', 'quem abriu']) {
    const { a, b } = await comQuatro();
    abrirV49(a);
    a.cats = a.cats.map((c) => (c.id === 'trabalho' ? { ...c, nome: 'Embarcado', cor: '#c35c51' } : c)); a.salvar();
    a.tarefas.push(tarefa('t', { titulo: 'Embarque', cat: 'trabalho' })); a.salvar();
    abrirV49(b);
    for (const x of antes === 'quem mudou' ? [a, b, a, b] : [b, a, b, a]) await x.sinc();
    assert.deepEqual([b.cats.length, b.cats[4].nome, b.cats[4].cor, b.achar('t').cat], [5, 'Embarcado', '#c35c51', 'trabalho'], antes);
    iguais(a, b);
  }
});

test('o que chega igual ao combinado não é mudança de ninguém: a daqui fica, e a do app continua sendo do app', () => {
  const antes = FABRICA_V32(), novas = N.coresDeFabrica(antes);
  const eu = { tarefas: [], cats: novas, listas: N.listasVazias(), base: new Map([['cats', { v: 0, d: antes, em: T0 }]]), notas: { cats: { em: T0 + DIA, auto: true } } };
  const y = N.aplicarIda(eu, { enviados: new Map(), aceitas: [], chegaram: [{ k: 'cats', v: 2, d: antes, em: T0 }], voltam: [] }, T0 + DIA);
  assert.deepEqual(plano([y.cats, y.notas, y.mudou]), plano([novas, { cats: { em: T0 + DIA, auto: true } }, false]));
  // chegou outra coisa: a pessoa mexeu lá, e a de lá vale
  const deLa = antes.map((c) => ({ ...c, nome: c.nome + '!' }));
  assert.deepEqual(plano(N.aplicarIda(eu, { enviados: new Map(), aceitas: [], chegaram: [{ k: 'cats', v: 3, d: deLa, em: T0 }], voltam: [] }, T0 + DIA).cats), deLa);
});

test('dois aparelhos: a foto tirada num sai do outro e do servidor; a posta enquanto isso fica', async () => {
  const { a, b } = dupla();
  a.tarefas.push(tarefa('x'));
  a.porFoto(a.achar('x'), 'f1');
  a.salvar();
  const tudo = async () => { for (const ap of [a, b, a, b, a, b]) { await ap.sinc(); await ap.levarFotos(); } };
  await tudo();
  a.achar('x').fotos = []; a.limparFotos(); a.salvar();
  b.porFoto(b.achar('x'), 'f2'); b.salvar();
  await tudo();
  iguais(a, b);
  assert.deepEqual([plano(a.achar('x').fotos), a.fotos.get('f2')], [['f2'], 'imagem f2']);
  assert.deepEqual((await a.servidor.fotos()).fotos, [a.servidor.nomeFoto('f2')], 'nada do que foi tirado fica no servidor');
  // quem está atrasado não tira a foto que o outro acabou de pôr
  a.porFoto(a.achar('x'), 'f3'); a.salvar();
  await a.sinc(); await a.levarFotos();
  await b.levarFotos();
  assert.equal((await a.servidor.fotos()).fotos.length, 2);
  // o servidor perdeu as fotos, ou um deles tirou antes de um Desfazer: quem tem manda de novo
  const { seq, fotos } = await a.servidor.fotos();
  await a.servidor.fotos({ seq, apagar: fotos });
  b.fotos.clear();
  await tudo();
  assert.deepEqual([...b.fotos.keys()].sort(), ['f2', 'f3']);
});

test('mexer enquanto a resposta vem: a mudança do meio não se perde', async () => {
  const { a, b } = dupla();
  a.tarefas.push(tarefa('x'));
  a.salvar();
  await a.sinc(() => { a.achar('x').titulo = 'Dentista às pressas'; a.salvar(); });
  await b.sinc();
  assert.equal(b.achar('x').titulo, 'Dentista às pressas');
  iguais(a, b);
});

test('parado há dias: as repetições geradas por conta própria não ressuscitam o que foi encerrado ou apagado', async () => {
  const { a, b, passar } = dupla();
  const regra = { freq: 'semana', intervalo: 1, dias: [2], inicio: '2026-12-22', fim: { tipo: 'nunca' } };
  a.tarefas = plano(N.criarSerie({ titulo: 'Aula', data: '2026-12-22', hora: '19:00', cat: 'pessoal' }, regra, '2026-12-22', new Date(T0)));
  const total = a.tarefas.length;
  a.salvar();
  await a.sinc(); await b.sinc();
  assert.equal(b.tarefas.length, total);
  // no celular, um mês depois: mais ocorrências, uma apagada de vez, e a série encerrada em junho
  passar(30 * DIA);
  a.abrirDia('2027-01-21');
  const extra = a.tarefas.length - total;
  assert.ok(extra >= 4, 'extra ' + extra);
  const sumida = a.tarefas[a.tarefas.length - 1].id;
  a.tarefas = a.tarefas.filter((t) => t.id !== sumida);
  a.salvar();
  await a.sinc();
  // o computador, que só abriu agora, gera as mesmas sozinho e mais uma semana à frente
  b.abrirDia('2027-01-28');
  assert.ok(b.achar(sumida));
  const corte = N.apagarSerie(a.tarefas, a.tarefas.find((t) => t.data >= '2027-06-01').id, 'proximos');
  a.tarefas = plano(corte.tarefas.concat(N.grupoParaLixeira(corte.removidas, T0 + 30 * DIA, '2027-06-01')));
  a.salvar();
  await a.sinc();
  await b.sinc();
  await a.sinc();
  iguais(a, b);
  const vivas = b.tarefas.filter((t) => !t.apagadoEm);
  assert.ok(vivas.every((t) => t.data < '2027-06-01'), vivas.map((t) => t.data).filter((d) => d >= '2027-06-01').join());
  // e continuam assim nos dias seguintes
  passar(DIA);
  b.abrirDia('2027-02-10'); await b.sinc(); await a.sinc();
  assert.ok(a.tarefas.filter((t) => !t.apagadoEm).every((t) => t.data < '2027-06-01'));
  iguais(a, b);
});

test('o armazenamento de um aparelho se perdeu: nada é apagado no outro, e tudo volta', async () => {
  const { a, b } = dupla();
  a.tarefas.push(tarefa('x'), tarefa('y'));
  a.salvar();
  await a.sinc(); await b.sinc();
  b.tarefas = [];
  b.fotografia = b.foto(); // abriu vazio, sem ninguém ter apagado nada
  await b.sinc(); await a.sinc();
  assert.equal(a.tarefas.length, 2);
  iguais(a, b);
});

test('mil e tantas mudanças ao acaso nos dois: terminam iguais, e nada some sem alguém ter tirado', async () => {
  let semente = Number(process.env.SEMENTE || 20261222);
  const sorte = (n) => { semente = (Math.imul(semente, 1103515245) + 12345) >>> 0; return (semente >>> 8) % n; };
  const escolher = (x) => x[sorte(x.length)];
  for (let rodada = 0; rodada < Number(process.env.RODADAS || 5); rodada++) {
    const { a, b, passar, hoje } = dupla();
    const criados = new Set(), tirados = new Set(), postas = new Set(), tiradas = new Set();
    const perder = (t) => (t.fotos || []).forEach((f) => tiradas.add(f)); // apagado num, e tirado de vez no outro: a foto vai junto
    let n = 0;
    a.abrirDia(hoje());
    await a.sinc(); await b.sinc();
    const agir = (ap) => {
      const vivas = ap.tarefas.filter((t) => !t.apagadoEm), lixo = ap.tarefas.filter((t) => t.apagadoEm), l = escolher(ap.listas.listas.concat(null));
      switch (sorte(20)) {
        case 17: case 18: if (vivas.length) { const t = escolher(vivas), id = 'f' + rodada + '-' + n++; if (t.fotos === undefined || t.fotos.length < 6) { ap.porFoto(t, id); postas.add(id); } } break;
        case 19: { const t = escolher(vivas.filter((x) => (x.fotos || []).length).concat(null)); if (t) { const f = escolher(t.fotos); tiradas.add(f); t.fotos = t.fotos.filter((x) => x !== f); ap.limparFotos(); } break; }
        case 0: case 1: { const id = 'n' + rodada + '-' + n++; criados.add(id); ap.tarefas.push(tarefa(id, { titulo: 'Item ' + n, criadoEm: T0 - DIA })); break; }
        case 2: if (vivas.length) escolher(vivas).titulo = 'Título ' + n++; break;
        case 3: if (vivas.length) { const t = escolher(vivas); t.data = '2027-01-' + String(10 + sorte(18)); t.hora = escolher(['08:00', '15:30', null]); delete t.fim; } break;
        case 4: if (vivas.length) escolher(vivas).nota = 'Nota ' + n++; break;
        case 5: if (vivas.length) { const t = escolher(vivas); t.feito = !t.feito; } break;
        case 6: if (vivas.length) { const t = escolher(vivas); t.apagadoEm = ap.relogio(); perder(t); } break;
        case 7: if (lixo.length) { const r = N.restaurarDaLixeira(vivas, lixo, [escolher(lixo).id]); ap.tarefas = plano(r.vivas.concat(r.lixeira)); } break;
        case 8: if (lixo.length) { const t = escolher(lixo); tirados.add(t.id); perder(t); ap.tarefas = ap.tarefas.filter((x) => x !== t); } break;
        case 9: ap.listas.listas.unshift({ id: 'l' + n, nome: 'Lista ' + n++, itens: [], vinculos: [], criadaEm: T0 + n, mudadaEm: T0 + n }); break;
        case 10: if (l) l.itens.push({ id: 'i' + n, texto: 'coisa ' + n++, feito: false }); break;
        case 11: { // uma repetição nova
          const dia = hoje(), regra = { freq: escolher(['semana', 'mes']), intervalo: 1, inicio: dia, fim: escolher([{ tipo: 'nunca' }, { tipo: 'vezes', n: 6 }]) };
          if (regra.freq === 'semana') regra.dias = [sorte(7)];
          ap.tarefas = ap.tarefas.concat(plano(N.criarSerie({ titulo: 'Série ' + n++, data: dia, hora: '19:00', cat: 'pessoal' }, regra, dia, new Date(T0 + n))));
          break;
        }
        case 12: case 13: { // mudar ou apagar deste em diante
          const t = vivas.filter((x) => x.serie && x.data >= hoje())[0];
          if (!t) break;
          if (sorte(2)) {
            const r = N.apagarSerie(ap.tarefas, t.id, 'proximos');
            r.removidas.forEach(perder);
            ap.tarefas = plano(r.tarefas.concat(N.grupoParaLixeira(r.removidas, ap.relogio(), t.data)));
          } else ap.tarefas = plano(N.editarSerie(ap.tarefas, t.id, sorte(2) ? { hora: '20:00' } : { titulo: 'Série ' + n++, regra: { freq: 'semana', intervalo: 1, dias: [sorte(7)], inicio: t.data, fim: { tipo: 'nunca' } } }, 'proximos', hoje(), new Date(T0 + n)).tarefas);
          break;
        }
        case 14: { // categorias
          if (sorte(2) || ap.cats.length < 3) ap.cats = ap.cats.concat({ id: 'c' + n, nome: 'Cat ' + n++, cor: '#5bb8bd' });
          else ap.cats = ap.cats.filter((c) => c !== ap.cats[ap.cats.length - 1]);
          break;
        }
        case 15: case 16: passar(sorte(12) * DIA); ap.abrirDia(hoje()); ap.limparFotos(); return; // dias depois, o app aberto de novo
        default: if (l && l.itens.length) { const i = escolher(l.itens); if (sorte(3)) i.feito = !i.feito; else l.itens = l.itens.filter((x) => x !== i); }
      }
      ap.salvar();
    };
    for (let i = 0; i < 100; i++) {
      agir(escolher([a, b]));
      passar(sorte(5) * MIN);
      if (!sorte(6)) { const ap = escolher([a, b]); await ap.sinc(sorte(2) ? null : () => agir(a)); if (sorte(3)) await ap.levarFotos(); }
    }
    for (const ap of [a, b, a, b]) { ap.abrirDia(hoje()); await ap.sinc(); }
    iguais(a, b);
    // as fotos: as que ninguém tirou continuam nos compromissos e estão nos dois aparelhos; no servidor, só as que alguém cita
    for (const ap of [a, b, a, b, a, b]) { await ap.sinc(); await ap.levarFotos(); }
    const citadas = new Set(N.idsFotos(a.tarefas)), noServidor = new Set((await a.servidor.fotos()).fotos);
    for (const id of postas) if (!tiradas.has(id)) assert.ok(citadas.has(id) && a.fotos.get(id) === 'imagem ' + id && b.fotos.get(id) === 'imagem ' + id && noServidor.has(a.servidor.nomeFoto(id)), 'sumiu a foto ' + id);
    assert.deepEqual([...noServidor].filter((x) => ![...citadas].some((id) => a.servidor.nomeFoto(id) === x)), [], 'sobrou foto no servidor');
    const antes = JSON.stringify(a.retrato());
    a.abrirDia(hoje()); // nada mais a fazer sozinho: ninguém ressuscita nem duplica
    assert.equal(JSON.stringify(a.retrato()), antes);
    const ha = new Set(a.tarefas.map((t) => t.id));
    for (const id of criados) assert.ok(ha.has(id) || tirados.has(id), 'sumiu: ' + id);
    for (const ap of [a, b]) assert.deepEqual(ap.notas, {}, ap.nome);
  }
});

test('categorias: o que se prefere ao planejar viaja com elas, e quem muda a cor ou o nome no outro aparelho não o apaga (v38)', () => {
  const c = (extra) => Object.assign({ id: 's', nome: 'Saúde', cor: '#5bb8bd' }, extra), p1 = { de: '18:00', ate: '21:00' }, p2 = { dias: [1, 3], margem: 15 };
  const junta = (b, a, n, r) => plano(N.juntarRegistro('cats', b && { v: 1, d: [b], em: T0 }, [a], n, { d: [r], em: T0 + HORA }, T0 + DIA).d);
  assert.deepEqual(plano(N.registroLido('cats', [c({ plano: p1 })])), [c({ plano: p1 })]);
  // lá, uma versão de antes, que não sabe o que é `plano`, trocou o nome: ela copia a categoria inteira
  assert.deepEqual(junta(c({ plano: p1 }), c({ plano: p1 }), undefined, c({ nome: 'Corpo', plano: p1 })), [c({ nome: 'Corpo', plano: p1 })]);
  // aqui as preferências, lá a cor: ficam as duas coisas
  assert.deepEqual(junta(c(), c({ plano: p1 }), { em: T0 + MIN }, c({ cor: '#ba744d' })), [c({ cor: '#ba744d', plano: p1 })]);
  // as duas mudaram as preferências: a mais nova vale inteira, sem misturar metade de cada uma
  assert.deepEqual(junta(c({ plano: p1 }), c({ plano: { de: '06:00', ate: '08:00' } }), { em: T0 + MIN }, c({ plano: p2 })), [c({ plano: p2 })]);
  // tiradas lá, saem aqui
  assert.deepEqual(junta(c({ plano: p1 }), c({ plano: p1 }), undefined, c()), [c()]);
});
