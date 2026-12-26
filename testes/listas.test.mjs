import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// Listas de coisas (19/12/2026): a feira, o mercado, a mala. Soltas na aba Listas ou dentro de um compromisso.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const MS = (a, m, d, h = 0, mi = 0) => new Date(a, m - 1, d, h, mi).getTime();
const AGORA = MS(2026, 12, 19, 16, 0);
const com = (nome, ...itens) => { const d = N.listasVazias(), l = N.novaLista(nome, AGORA); d.listas.push(l); N.porItens(d, l, itens, AGORA); return { d, l }; };
const textos = (l) => plano(l.itens.map((i) => i.texto));
const tarefa = (id, data, hora, extra = {}) => Object.assign({ id, titulo: 'T ' + id, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);

test('separarItens: vários de uma vez, com vírgula, "e", quantidades, linhas, marcadores e título', () => {
  const casos = [
    ['arroz', ['arroz']],
    ['arroz, feijão e café', ['arroz', 'feijão', 'café']],
    ['1,5 kg de carne, 2 l de leite', ['1,5 kg de carne', '2 l de leite']],
    ['- arroz\n- feijão\n• café\n1. açúcar\n2) sal\n[ ] ovos\n☐ pão', ['arroz', 'feijão', 'café', 'açúcar', 'sal', 'ovos', 'pão']],
    ['Feira:\nbanana\nmaçã', ['banana', 'maçã']],
    ['Feira: banana, maçã e uva', ['banana', 'maçã', 'uva']],
    ['Remédio: 8h', ['Remédio: 8h']],
    ['arroz; feijão;', ['arroz', 'feijão']],
    ['arroz, feijão, e café.', ['arroz', 'feijão', 'café']],
    ['  ', []], ['', []], [null, []],
  ];
  for (const [entrada, saida] of casos) assert.deepEqual(plano(N.separarItens(entrada)), saida, String(entrada));
});

test('separarItens: o ditado do microfone, sem vírgulas, só quando tudo é item conhecido', () => {
  const casos = [
    ['arroz feijão macarrão café e leite', ['arroz', 'feijão', 'macarrão', 'café', 'leite']],
    ['queijo e presunto', ['queijo', 'presunto']],
    ['2 kg de arroz três caixas de leite meio quilo de carne moída', ['2 kg de arroz', 'três caixas de leite', 'meio quilo de carne moída']],
    ['arroz integral feijão carioca leite condensado papel higiênico', ['arroz integral', 'feijão carioca', 'leite condensado', 'papel higiênico']],
    ['peito de frango', ['peito de frango']],
    ['creme de leite', ['creme de leite']],
    ['frango com queijo e presunto', ['frango com queijo e presunto']],
    ['pão francês', ['pão francês']],
    ['carregador e fone', ['carregador e fone']],
    ['ligar para o banco', ['ligar para o banco']],
    ['arroz, sal e pimenta e cebola', ['arroz', 'sal', 'pimenta', 'cebola']],
  ];
  for (const [entrada, saida] of casos) assert.deepEqual(plano(N.separarItens(entrada)), saida, entrada);
});

test('pedeLista e ehDeCompras: feira sim, sexta-feira não', () => {
  for (const t of ['Feira', 'Ir ao mercado', 'Fazer compras', 'Comprar pão', 'Farmácia', 'Arrumar a mala', 'Viagem a Caruaru']) assert.equal(N.pedeLista(t), true, t);
  for (const t of ['Dentista', 'Reunião sexta-feira', 'Aula de sanfona', '']) assert.equal(N.pedeLista(t), false, t);
  assert.equal(N.ehDeCompras('Farmácia'), false);
});

test('recomecarListas: a da série, toda riscada ontem, volta para a próxima vez; pela metade, avulsa ou de hoje, não', () => {
  const s = tarefa('s-1', '2026-12-26', '08:00', { serie: { id: 's', indice: 1 } }), a = tarefa('a', '2026-12-26', '08:00');
  const monta = (v, feitos, em) => { const { d, l } = com('Feira', 'arroz', 'café'); l.vinculos = [v]; l.itens.forEach((i, n) => { i.feito = n < feitos; }); l.mudadaEm = em; return d; };
  const HOJE = '2026-12-19', ONTEM = MS(2026, 12, 18, 10);
  const feitos = (d, tarefas = [s, a]) => { const r = N.recomecarListas(d, tarefas, HOJE); return [r.length, d.listas[0].itens.filter((i) => i.feito).length]; };
  assert.deepEqual(feitos(monta('s:s', 2, ONTEM)), [1, 0]);
  assert.deepEqual(feitos(monta('s:s', 1, ONTEM)), [0, 1], 'pela metade');
  assert.deepEqual(feitos(monta('s:s', 2, AGORA)), [0, 2], 'riscada hoje');
  assert.deepEqual(feitos(monta('t:a', 2, ONTEM)), [0, 2], 'avulsa');
  assert.deepEqual(feitos(monta('s:s', 2, ONTEM), [a]), [0, 2], 'a série acabou');
});

test('chaveItem: o mesmo item com outra quantidade, acento, caixa ou plural', () => {
  for (const v of ['Arroz', '2 kg de arroz', 'arroz x2', '2x arroz', '1 pacote de arroz', 'ARROZ']) assert.equal(N.chaveItem(v), 'arroz', v);
  assert.equal(N.chaveItem('Limões'), N.chaveItem('limão'));
  assert.equal(N.chaveItem('1 dúzia de ovos'), N.chaveItem('Ovo'));
  assert.equal(N.chaveItem('dois litros de leite'), N.chaveItem('leite'));
  assert.notEqual(N.chaveItem('Leite'), N.chaveItem('Leite condensado'));
  assert.equal(N.chaveItem('1 lata de leite condensado'), N.chaveItem('leite condensado'));
  for (const v of ['2 kg', 'caixa', '7', 'x']) assert.ok(N.chaveItem(v), v + ' não fica vazio');
});

test('porItens: não repete o que já está aberto, traz de volta o que estava pronto e lembra no histórico', () => {
  const { d, l } = com('Feira', 'arroz', 'café');
  assert.deepEqual(textos(l), ['Arroz', 'Café']);
  l.itens[0].feito = true;
  const r = plano(N.porItens(d, l, ['2 kg de arroz', 'Café', 'ovos'], AGORA + 5));
  assert.deepEqual(r, { novos: ['ovos'], voltaram: ['2 kg de arroz'], repetidos: ['Café'] });
  assert.deepEqual(plano(l.itens.map((i) => [i.texto, i.feito])), [['Café', false], ['2 kg de arroz', false], ['Ovos', false]]);
  assert.equal(l.mudadaEm, AGORA + 5);
  assert.equal(d.historico.arroz.n, 2);
  assert.equal(new Set(l.itens.map((i) => i.id)).size, 3);
});

test('corredorDe: o corredor do mercado; a expressão mais comprida vence', () => {
  const casos = { 'Banana': 'Hortifruti', '2 kg de batata': 'Hortifruti', 'Batata palha': 'Mercearia', 'Leite': 'Frios e laticínios', 'Leite condensado': 'Mercearia', 'Creme de leite': 'Mercearia', 'Carne de sol': 'Carnes e peixes',
    'Queijo coalho': 'Frios e laticínios', 'Ovos': 'Frios e laticínios', 'Pão francês': 'Padaria', 'Água sanitária': 'Limpeza', 'Água com gás': 'Bebidas', 'Papel higiênico': 'Higiene', 'Papel toalha': 'Limpeza', 'Pasta de dente': 'Higiene',
    'Macaxeira': 'Hortifruti', 'Jerimum': 'Hortifruti', 'Feijão carioca': 'Mercearia', 'Cerveja': 'Bebidas', 'Sabão em pó': 'Limpeza', 'Milho de pipoca': 'Mercearia', 'Limões': 'Hortifruti', 'Polpa de acerola': 'Congelados' };
  for (const [t, c] of Object.entries(casos)) assert.equal(N.corredorDe(t), c, t);
  for (const t of ['Passaporte', 'Carregador', 'Ligar pro João', '']) assert.equal(N.corredorDe(t), null, t);
});

test('gruposDaLista: por corredor numa lista de compras; numa lista comum, um grupo só, na ordem', () => {
  const { l } = com('Feira', 'detergente', 'banana', 'arroz', 'carregador', 'tomate');
  assert.deepEqual(plano(N.gruposDaLista(l).map((g) => [g.nome, g.itens.map((i) => i.texto)])), [['Hortifruti', ['Banana', 'Tomate']], ['Mercearia', ['Arroz']], ['Limpeza', ['Detergente']], ['Outros', ['Carregador']]]);
  const mala = com('Mala de viagem', 'passaporte', 'carregador', 'escova de dente', 'camisa', 'protetor solar').l;
  assert.deepEqual(plano(N.gruposDaLista(mala).map((g) => [g.nome, g.itens.length])), [['', 5]]);
  l.itens.forEach((i) => { i.feito = true; });
  assert.deepEqual(plano(N.gruposDaLista(l)), [{ nome: '', itens: [] }]);
  const feira = com('Feira', 'banana', 'arroz', 'tomate').l; feira.itens[1].feito = true;
  assert.deepEqual(plano(N.gruposDaLista(feira)[0].itens.map((i) => i.texto)), ['Banana', 'Tomate']);
  assert.deepEqual(plano(N.gruposDaLista(feira, new Set([feira.itens[1].id]))[0].itens.map((i) => [i.texto, i.feito])), [['Banana', false], ['Arroz', true], ['Tomate', false]], 'v47: o que acabou de ser riscado na aba fica no lugar dele');
  assert.deepEqual(plano(N.gruposDaLista(com('Feira', 'banana', 'arroz').l).map((g) => g.nome)), [''], 'com poucos itens, sem títulos');
});

test('textoDoAndamento, textoListaNoAviso e textoParaEnviar', () => {
  const { l } = com('Feira', 'arroz', 'feijão', 'café');
  assert.deepEqual([N.textoDoAndamento(l), N.textoListaNoAviso(l)], ['3 itens', 'lista com 3 itens']);
  l.itens[0].feito = true;
  assert.deepEqual([N.textoDoAndamento(l), N.textoListaNoAviso(l)], ['Faltam 2 de 3', 'faltam 2 da lista']);
  assert.equal(N.textoParaEnviar(l), '*Feira*\n☐ Feijão\n☐ Café\n\n✅ Arroz');
  l.itens[1].feito = true; assert.equal(N.textoDoAndamento(l), 'Falta 1 de 3');
  l.itens[2].feito = true; assert.deepEqual([N.textoDoAndamento(l), N.textoListaNoAviso(l)], ['Tudo pronto', '']);
  assert.equal(N.textoDoAndamento(N.novaLista('x', AGORA)), 'Vazia');
});

test('sugerirItens: o que mais se compra, fora o que já está na lista; digitando, o que começa igual', () => {
  const { d } = com('Feira', 'arroz', 'café', 'manteiga');
  const outra = N.novaLista('Mercado', AGORA); d.listas.push(outra);
  N.porItens(d, outra, ['café'], AGORA); outra.itens = [];
  assert.deepEqual(plano(N.sugerirItens(d, outra, '', 4)), ['Café', 'Arroz', 'Manteiga', 'Feijão'], 'o histórico primeiro, depois o básico');
  assert.deepEqual(plano(N.sugerirItens(d, outra, 'man')), ['Manteiga']);
  N.porItens(d, outra, ['café'], AGORA);
  assert.ok(!N.sugerirItens(d, outra).includes('Café'));
  assert.deepEqual(plano(N.sugerirItens(N.listasVazias(), N.novaLista('Reunião', AGORA))), [], 'lista comum sem histórico: nada');
  assert.deepEqual(plano(N.sugerirItens(d, N.novaLista('Mala de viagem', AGORA), '', 3)), ['Documentos', 'Carregador', 'Roupas'], 'o mercado não aparece na mala');
  const f = N.novaLista('Ir à farmácia', AGORA); d.listas.push(f);
  N.porItens(d, f, ['dipirona', 'sabonete'], AGORA);
  assert.deepEqual(plano(N.sugerirItens(d, N.novaLista('Farmácia', AGORA), '', 3)), ['Dipirona', 'Sabonete', 'Curativo'], 'o que já foi posto na farmácia');
  assert.ok(!N.sugerirItens(d, outra, 'dip').length && N.sugerirItens(d, outra, 'sab').includes('Sabonete'), 'sabonete também é de mercado');
  outra.itens.forEach((i) => { i.feito = true; });
  assert.ok(!N.sugerirItens(d, outra).includes('Café') && N.sugerirItens(d, outra, 'caf').includes('Café'), 'o riscado só volta se for digitado');
});

test('toda sugestão se apaga: a do app e a aprendida somem, só naquele tipo de lista, e voltam quando a pessoa as escreve', () => {
  const { d, l } = com('Feira', 'manteiga', 'café');
  l.itens = [];
  assert.deepEqual(plano(N.sugerirItens(d, l, '', 4)), ['Café', 'Manteiga', 'Arroz', 'Feijão']);
  N.naoSugerir(d, N.tipoDeSugestao(l), ['Arroz', 'Manteiga']);
  assert.deepEqual(plano(N.sugerirItens(d, l, '', 3)), ['Café', 'Feijão', 'Leite']);
  assert.deepEqual(plano(N.sugerirItens(d, l, 'man')), [], 'nem digitando o começo');
  assert.deepEqual(plano(N.sugerirItens(d, N.novaLista('Mercado', AGORA), '', 2)), ['Café', 'Feijão'], 'feira e mercado são o mesmo tipo');
  N.naoSugerir(d, N.tipoDeSugestao(l), ['Sabonete']);
  assert.ok(N.sugerirItens(d, N.novaLista('Farmácia', AGORA)).includes('Sabonete'), 'na farmácia ele continua');
  assert.equal(N.sugestoesTiradas(d, N.tipoDeSugestao(l)).length, 3);
  N.porItens(d, l, ['2 kg de arroz'], AGORA);
  l.itens = [];
  assert.ok(N.sugerirItens(d, l).includes('2 kg de arroz') || N.sugerirItens(d, l).includes('Arroz'), 'escrito de novo, volta');
  N.voltarASugerir(d, N.tipoDeSugestao(l), ['Manteiga']);
  assert.ok(N.sugerirItens(d, l).includes('Manteiga'), 'o Desfazer devolve só ela');
  N.voltarASugerir(d, N.tipoDeSugestao(l));
  assert.deepEqual(plano(d.semSugerir), {}, 'todas de volta');
  N.naoSugerir(d, N.tipoDeSugestao(l), plano(N.sugerirItens(d, l, '', Infinity)));
  assert.deepEqual(plano(N.sugerirItens(d, l)), [], '"Tirar todas" não deixa outra no lugar');
});

test('os nomes de lista sugeridos: fora os que já existem e os que a pessoa tirou', () => {
  const { d } = com('Ir na feira');
  assert.deepEqual(plano(N.sugerirNomes(d)), ['A fazer', 'Mercado', 'Farmácia', 'Mala de viagem']);
  N.naoSugerir(d, N.SUGESTOES_DE_NOME, ['Farmácia']);
  assert.deepEqual(plano(N.sugerirNomes(d)), ['A fazer', 'Mercado', 'Mala de viagem']);
  assert.deepEqual([plano(N.sugerirNomes(d, 'ma')), plano(N.sugerirNomes(d, 'Mercado')), plano(N.sugerirNomes(d, 'xyz'))], [['Mala de viagem'], [], []]);
});

test('o que saiu das sugestões fica guardado, vai no backup e não se perde ao juntar; o estragado sai sozinho', () => {
  const { d, l } = com('Feira', 'arroz');
  N.naoSugerir(d, N.tipoDeSugestao(l), ['Café']);
  assert.deepEqual(plano(N.lerListas(JSON.stringify(d)).dados), plano(d), 'ida e volta');
  const so = N.listasVazias();
  N.naoSugerir(so, 'compras', ['Leite']);
  const estado = { tarefas: [], cats: [] };
  assert.deepEqual(JSON.parse(N.exportar(estado, new Date(AGORA), {}, so).conteudo).listas.semSugerir, { compras: ['leite'] }, 'mesmo sem nenhuma lista');
  assert.deepEqual(plano(N.juntarListas(d, so).semSugerir), { compras: ['cafe', 'leite'] });
  assert.deepEqual(plano(N.lerListas({ listas: [], semSugerir: { compras: ['arroz', 'arroz', 3, '', null], x: 'nada', y: [], z: { a: 1 } } }).dados.semSugerir), { compras: ['arroz'] });
  assert.deepEqual(plano(N.lerListas({ listas: [] }).dados.semSugerir), {}, 'dados de antes');
  const estranha = com('constructor', 'constructor'); // um nome que todo objeto já tem
  assert.deepEqual([plano(N.sugestoesTiradas(estranha.d, N.tipoDeSugestao(estranha.l))), textos(estranha.l), estranha.d.historico.constructor.n], [[], ['Constructor'], 1]);
});

test('tirarProntos: só os riscados saem; os outros ficam na ordem', () => {
  const { l } = com('Feira', 'arroz', 'café', 'ovos');
  assert.equal(N.tirarProntos(l, AGORA + 1), 0);
  assert.equal(l.mudadaEm, AGORA);
  l.itens[1].feito = true;
  assert.equal(N.tirarProntos(l, AGORA + 9), 1);
  assert.deepEqual([textos(l), l.mudadaEm], [['Arroz', 'Ovos'], AGORA + 9]);
});

test('ordenarItens: a ordem é da pessoa; só os pedidos mudam de lugar, entre os lugares deles', () => {
  const l = N.novaLista('A fazer', 1);
  l.itens = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, texto: id.toUpperCase(), feito: id === 'c' }));
  const ordem = () => l.itens.map((i) => i.id).join('');
  assert.equal(N.ordenarItens(l, ['e', 'a', 'b', 'd'], 5), true); // o pronto (c) fica onde estava
  assert.equal(ordem(), 'eacbd');
  assert.equal(l.mudadaEm, 5);
  assert.equal(N.ordenarItens(l, ['d', 'b'], 6), true); // só dois: trocam entre si
  assert.equal(ordem(), 'eacdb');
  assert.equal(N.ordenarItens(l, ['e', 'a'], 7), false); // já estava assim: nada muda
  assert.equal(N.ordenarItens(l, ['x', 'b', 'b', 'e'], 8), true); // um que não existe e um repetido não estragam nada
  assert.equal(ordem(), 'bacde');
  assert.equal(l.itens.length, 5);
  assert.equal(l.itens[2].feito, true);
  assert.deepEqual(plano(N.lerListas(JSON.stringify({ versao: 1, listas: [l] })).dados.listas[0].itens.map((i) => i.id)), ['b', 'a', 'c', 'd', 'e']);
});

test('ordenar numa lista de mercado: o item anda no corredor dele, e os corredores ficam na ordem de sempre', () => {
  const l = N.novaLista('Mercado', 1), dados = N.listasVazias();
  N.porItens(dados, l, ['Arroz', 'Banana', 'Feijão', 'Tomate', 'Café', 'Leite'], 2);
  const grupos = () => plano(N.gruposDaLista(l).map((g) => [g.nome, g.itens.map((i) => i.texto).join(' ')]));
  assert.deepEqual(grupos(), [['Hortifruti', 'Banana Tomate'], ['Frios e laticínios', 'Leite'], ['Mercearia', 'Arroz Feijão Café']]);
  const id = (t) => l.itens.find((i) => i.texto === t).id;
  N.ordenarItens(l, ['Café', 'Arroz', 'Feijão'].map(id), 3);
  assert.deepEqual(grupos(), [['Hortifruti', 'Banana Tomate'], ['Frios e laticínios', 'Leite'], ['Mercearia', 'Café Arroz Feijão']]);
});

test('o título tirado das sugestões: some só ele, some de vez, e volta quando a pessoa o usa de novo', () => {
  const T = (id, titulo, data) => ({ id, titulo, data, hora: '08:00', cat: 'pessoal', feito: false }), dados = N.listasVazias(), tipo = N.SUGESTOES_DE_TITULO;
  const ts = [T('1', 'Torra do lote 14', '2026-12-10'), T('2', 'Torra do lote 15', '2026-12-11'), T('3', 'Tórrido', '2026-12-12')];
  const sug = () => plano(N.sugerirTitulos(ts, 'torr', 3, [], '2026-12-22', N.sugestoesTiradas(dados, tipo)).map((s) => s.titulo));
  assert.deepEqual(sug(), ['Tórrido', 'Torra do lote 15', 'Torra do lote 14']);
  N.naoSugerir(dados, tipo, ['Torra do lote 15']);
  assert.deepEqual(sug(), ['Tórrido', 'Torra do lote 14']); // a 14 é outro título: fica
  const longo = 'Torra ' + 'do lote especial '.repeat(12).trim();
  N.naoSugerir(dados, tipo, [longo]);
  const lidos = N.lerListas(JSON.stringify(dados)).dados;
  assert.equal(N.sugestoesTiradas(lidos, tipo).length, 2); // um título comprido também fica guardado
  assert.deepEqual(plano(N.sugerirItens(dados, N.novaLista('Feira', 1), '', 3)), ['Arroz', 'Feijão', 'Café']); // e não mexe nas listas
  N.voltarASugerir(dados, tipo, ['torra do LOTE 15']);
  assert.deepEqual(sug(), ['Tórrido', 'Torra do lote 15', 'Torra do lote 14']);
});

test('sugerirItens em "A fazer": só o que se repete (ou o que se começa a digitar)', () => {
  const { d, l } = com('A fazer', 'Ligar pro banco', 'Regar as plantas');
  l.itens = [];
  assert.deepEqual(plano(N.sugerirItens(d, l)), []);
  N.porItens(d, l, ['Regar as plantas'], AGORA);
  l.itens = [];
  assert.deepEqual(plano(N.sugerirItens(d, l)), ['Regar as plantas']);
  assert.deepEqual(plano(N.sugerirItens(d, l, 'ban')), ['Ligar pro banco']);
});

test('lerListas: o estragado sai sozinho, sem levar o resto; o que não é uma lista é corrompido', () => {
  assert.equal(N.lerListas(null).corrompido, false);
  for (const t of ['{', '[]', '{"x":1}', 'null']) assert.equal(N.lerListas(t).corrompido, true, t);
  const { dados } = N.lerListas(JSON.stringify({ listas: [
    { id: 'a', nome: '  Feira\n ', itens: [{ id: '1', texto: ' arroz ', feito: true }, { id: '1', texto: 'repetido' }, { id: '2', texto: '' }, null, { id: '3', texto: 'x'.repeat(500) }], vinculos: ['t:9', 't:9', 'z', 4], criadaEm: 5 },
    { id: 'a', nome: 'mesmo id' }, { nome: 'sem id' }, 7], historico: { arroz: { texto: 'Arroz', n: 2, em: ['compras', 3] }, ruim: { texto: '', n: 1 }, pior: 3 } }));
  assert.equal(dados.listas.length, 1);
  assert.deepEqual(plano(dados.listas[0]), { id: 'a', nome: 'Feira', itens: [{ id: '1', texto: 'arroz', feito: true }, { id: '3', texto: 'x'.repeat(120), feito: false }], vinculos: ['t:9'], criadaEm: 5, mudadaEm: 5 });
  assert.deepEqual(plano(dados.historico), { arroz: { texto: 'Arroz', n: 2, em: ['compras'] } });
  assert.deepEqual(plano(N.lerListas(JSON.stringify(dados)).dados), plano(dados), 'ida e volta');
});

test('a lista no compromisso: avulso pelo id, série inteira pela série; achar pelo nome', () => {
  const d = N.listasVazias(), t = tarefa('x1', '2026-12-20', '08:00'), s = (n) => tarefa('s-' + n, '2026-12-2' + n, '08:00', { serie: { id: 's', indice: n } });
  d.listas.push(N.novaLista('Feira', AGORA, N.vinculoDe(t)), N.novaLista('Semana', AGORA, N.vinculoDe(s(0))));
  assert.equal(N.listaDoCompromisso(d.listas, t).nome, 'Feira');
  assert.equal(N.listaDoCompromisso(d.listas, s(3)).nome, 'Semana', 'todas as ocorrências usam a mesma lista');
  assert.equal(N.listaDoCompromisso(d.listas, tarefa('outro', '2026-12-20', null)), null);
  for (const q of ['Feira', 'feira', 'Fazer feira', 'Fazer a feira', 'Ir na feira']) assert.equal(N.listaPeloNome(d.listas, q)?.nome, 'Feira', q);
  for (const q of ['Feira orgânica do João', 'Reunião', '', 'fazer a']) assert.equal(N.listaPeloNome(d.listas, q), null, q);
});

test('backup: as listas vão e voltam; um backup antigo não tem listas; juntar só acrescenta', () => {
  const { d, l } = com('Feira', 'arroz');
  const estado = { tarefas: [], cats: [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }] };
  const r = N.validarBackup(JSON.parse(N.exportar(estado, new Date(AGORA), {}, d).conteudo));
  assert.equal(r.ok, true); assert.deepEqual(plano(r.listas), plano(d));
  assert.equal(N.validarBackup(JSON.parse(N.exportar(estado, new Date(AGORA)).conteudo)).listas, null);
  const aqui = N.listasVazias(); aqui.listas.push(Object.assign(plano(l), { nome: 'A daqui' }));
  const la = plano(d); la.listas.push(N.novaLista('Outra', AGORA));
  assert.deepEqual(plano(N.juntarListas(aqui, la).listas.map((x) => x.nome)), ['A daqui', 'Outra']);
});

test('apagar uma lista: 30 dias nos Apagados, e volta como era', () => {
  const { d, l } = com('Mercado', 'arroz', 'leite');
  l.vinculos = ['t:a'];
  d.listas.push(N.novaLista('Feira', AGORA));
  const antes = plano(d);
  assert.equal(N.apagarLista(d, 'nao-existe', AGORA), null);
  assert.equal(N.apagarLista(d, l.id, AGORA).nome, 'Mercado');
  assert.deepEqual([d.listas.map((x) => x.nome), d.apagadas.map((x) => [x.nome, x.apagadaEm, x.itens.length])].map(plano), [['Feira'], [['Mercado', AGORA, 2]]]);
  assert.deepEqual(plano(N.lerListas(JSON.stringify(d)).dados), plano(d), 'gravada e lida, continua lá');
  const e = plano(N.entradaDaLista(d.apagadas[0]));
  assert.deepEqual([e.titulo, e.lista, e.ids], ['Mercado', l.id, []]);
  assert.deepEqual(plano(N.textosEntrada(e, '2026-12-19')), { quando: 'Lista · 2 itens', prazo: 'apagada hoje · some em 30 dias' });
  assert.equal(N.textosEntrada(e, '2026-12-22').prazo, 'apagada há 3 dias · some em 27 dias');
  N.restaurarLista(d, l.id, 0);
  assert.deepEqual(plano(d), antes, 'o Desfazer devolve tudo, no lugar');
  // o compromisso já ganhou outra lista: a antiga volta solta
  N.apagarLista(d, l.id, AGORA);
  d.listas[0].vinculos = ['t:a'];
  assert.deepEqual(plano(N.restaurarLista(d, l.id).vinculos), []);
  // o prazo
  N.apagarLista(d, l.id, AGORA);
  const DIA = 86400000;
  assert.deepEqual([N.limparListasApagadas(d, AGORA + 30 * DIA), d.apagadas.length, N.limparListasApagadas(d, AGORA + 30 * DIA + 1), d.apagadas.length], [0, 1, 1, 0]);
});

test('as listas apagadas no backup: vão junto, e a apagada aqui não volta viva', () => {
  const { d, l } = com('Mercado', 'arroz');
  N.apagarLista(d, l.id, AGORA);
  const b = N.validarBackup(JSON.parse(N.exportar({ tarefas: [], cats: [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }] }, new Date(AGORA), {}, d).conteudo));
  assert.deepEqual(plano(b.listas.apagadas.map((x) => x.nome)), ['Mercado'], 'mesmo sem nenhuma lista viva');
  const viva = com('Mercado', 'arroz');
  viva.l.id = l.id;
  const j = N.juntarListas(d, viva.d);
  assert.deepEqual([j.listas.length, j.apagadas.length], [0, 1]);
  const k = N.juntarListas(N.listasVazias(), d);
  assert.deepEqual([k.listas.length, plano(k.apagadas.map((x) => x.nome))], [0, ['Mercado']]);
  // o formato antigo (v10 e v11), sem `apagadas`, e o estragado
  assert.deepEqual(plano(N.lerListas({ listas: [] }).dados.apagadas), []);
  assert.deepEqual(plano(N.lerListas({ listas: [], apagadas: [{ id: 'a', nome: 'X', itens: [] }, null, { id: 'b', nome: 'Y', itens: [], apagadaEm: 5 }] }).dados.apagadas.map((x) => x.id)), ['b']);
});

test('véspera: o que vem amanhã e o que ficou de hoje; leva ao dia certo; desligada, nada', () => {
  const cfg = { antecedencia: 30, resumo: { ativo: false, hora: '07:30' }, vespera: { ativo: true, hora: '20:00' }, cats: [] };
  const T = [tarefa('h1', '2026-12-19', '10:00'), tarefa('h2', '2026-12-19', '21:00'), tarefa('a1', '2026-12-20', '08:00'), tarefa('a2', '2026-12-20', null), tarefa('f', '2026-12-20', '09:00', { feito: true })];
  const v = (t, c = cfg) => plano(N.planejarAvisos(t, AGORA, c)).filter((i) => i.chave.startsWith('vespera@'));
  const [hoje, amanha] = v(T);
  assert.equal(hoje.quando, MS(2026, 12, 19, 20, 0));
  assert.deepEqual([hoje.tipo, hoje.titulo, hoje.data], ['resumo', 'Amanhã: 2 compromissos', '2026-12-20']);
  assert.equal(hoje.corpo, '08:00 T a1 · T a2. De hoje ficou 1 em aberto', 'o das 21:00 ainda vai acontecer: não conta como ficou');
  assert.deepEqual([amanha.titulo, amanha.data], ['De hoje ficaram 2 em aberto', '2026-12-20'], 'sem nada no dia seguinte, o que ficou');
  assert.deepEqual([hoje.noite, amanha.noite], ['2026-12-19', '2026-12-20'], 'o dia que termina: o toque abre o Fechar o dia');
  assert.equal(v(T, { ...cfg, vespera: { ativo: false, hora: '20:00' } }).length, 0);
  assert.equal(v([]).length, 0, 'sem nada, o celular não toca');
  assert.deepEqual(plano(N.cfgAvisos({}).vespera), { ativo: true, hora: '20:00' });
  assert.deepEqual(plano(N.cfgAvisos({ vespera: { ativo: false, hora: '25:00' } }).vespera), { ativo: false, hora: '20:00' });
});

test('o aviso do compromisso diz quantos itens faltam na lista dele, antes do "em 30 min"', () => {
  const t = tarefa('x', '2026-12-20', '08:00', { onde: 'Ceasa' }), d = N.listasVazias(), l = N.novaLista('Feira', AGORA, N.vinculoDe(t));
  d.listas.push(l); N.porItens(d, l, ['arroz', 'café'], AGORA);
  const corpo = (listas) => N.planejarAvisos([t], AGORA, { antecedencia: 30, cats: [], listas })[0].corpo;
  assert.equal(corpo(d.listas), '08:00 · Ceasa · lista com 2 itens · em 30 min');
  l.itens.forEach((i) => { i.feito = true; });
  assert.equal(corpo(d.listas), '08:00 · Ceasa · em 30 min');
  assert.equal(corpo(undefined), '08:00 · Ceasa · em 30 min');
});

test('textoConflito: o mesmo horário e o que está a menos de 1 h; feito, outro dia e ele mesmo não contam', () => {
  const T = [tarefa('a', '2026-12-20', '15:00'), tarefa('b', '2026-12-20', '15:40'), tarefa('c', '2026-12-20', '15:00', { feito: true }), tarefa('d', '2026-12-21', '15:00'), tarefa('e', '2026-12-20', null)];
  const q = (hora, id = null, data = '2026-12-20') => N.textoConflito(T, { id, data, hora });
  assert.equal(q('15:00'), 'Nesse horário você já tem: T a (e mais 1)');
  assert.equal(q('16:30'), 'Perto disso você já tem: 15:40 T b');
  assert.equal(q('15:40', 'b'), 'Perto disso você já tem: 15:00 T a');
  for (const x of [q('14:00'), q('17:00'), q(null), q('15:00', 'd', '2026-12-21'), q('15:00', null, null)]) assert.equal(x, '');
});

test('o script da tela não tem duas funções com o mesmo nome (a segunda tomaria o lugar da primeira, sem erro nenhum)', async () => {
  const { readFileSync } = await import('node:fs');
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['nucleo', 'ui']) {
    const i = h.indexOf('<script id="' + id + '">'), js = h.slice(i, h.indexOf('</script>', i));
    const nomes = [...js.matchAll(id === 'ui' ? /^(?:async )?function ([\w$]+)/gm : /^ {2}(?:async )?function ([\w$]+)/gm)].map((m) => m[1]);
    assert.ok(nomes.length > 50);
    assert.deepEqual(nomes.filter((n, k) => nomes.indexOf(n) !== k), []);
  }
});

test('repartirListas: cada lista na coluna mais curta, na ordem, e quem já tem coluna não sai dela', () => {
  const q = (alturas, n, lugar) => plano(N.repartirListas(alturas.map((a, i) => ['l' + i, a]), n, lugar));
  assert.deepEqual(q([], 3), {});
  assert.deepEqual(q([4, 4, 11, 7, 16], 3), { l0: 0, l1: 1, l2: 2, l3: 0, l4: 1 }, 'a comprida não abre um buraco embaixo das curtas');
  assert.deepEqual(q([4, 4, 5], 1), { l0: 0, l1: 0, l2: 0 });
  assert.deepEqual(q([16, 4, 4, 4, 4, 4], 2), { l0: 0, l1: 1, l2: 1, l3: 1, l4: 1, l5: 0 });
  assert.deepEqual(q([4, 4, 4, 7, 16], 3, { l0: 0, l1: 1, l2: 2, l3: 0, l4: 1 }), { l0: 0, l1: 1, l2: 2, l3: 0, l4: 1 }, 'riscada até o fim, a do meio continua na coluna dela');
  assert.deepEqual(q([4, 4, 4], 2, { l0: 0, l1: 1, l2: 2 }), { l0: 0, l1: 1, l2: 0 }, 'a coluna que deixou de existir (janela mais estreita)');
});
