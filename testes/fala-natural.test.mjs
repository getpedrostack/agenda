import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// O secretário ouvindo do jeito que se fala (20/12/2026): com "né", "tipo assim", "deixa eu ver", sem vírgula nenhuma (o
// Chrome do Android não põe), e com o porquê no meio. O título fica com o que é; a finalidade vai para a anotação; e a
// categoria sai do assunto, não da última usada. Sábado, 19/12/2026, 16:10.
const N = carregarNucleo();
const AGORA = new Date(2026, 11, 19, 16, 10);
const pede = (t, o = {}) => JSON.parse(JSON.stringify(N.entenderPedido(t, { tarefas: [], listas: [], agora: AGORA, ...o })));
const marca = (t) => { const r = pede(t); return r.tipo === 'compromisso' ? [r.titulo, r.nota || '', r.data, r.hora, r.periodo || null] : r; };

test('a fala vira um título enxuto, e a finalidade vai para a anotação', () => {
  const casos = {
    'Ó, amanhã eu preciso ir no dentista às três da tarde, né, para fazer a limpeza': ['Dentista', 'Fazer a limpeza', '2026-12-20', '15:00', null],
    'Marca aí pra mim uma reunião com o João na quinta às 10 para a gente conversar sobre o novo blend de café': ['Reunião com o João', 'Conversar sobre o novo blend de café', '2026-12-24', '10:00', null],
    'então é deixa eu ver amanhã eu tenho que levar o carro na oficina né de manhã': ['Levar o carro na oficina', '', '2026-12-20', null, 'manha'],
    'ligar para a Maria às 18h para combinar o aniversário': ['Ligar para a Maria', 'Combinar o aniversário', '2026-12-19', '18:00', null],
    'tipo assim eu queria agendar um compromisso para depois de amanhã às 10 horas que é a reunião da cooperativa': ['Reunião da cooperativa', '', '2026-12-21', '10:00', null],
    'quero ir na academia amanhã cedo': ['Academia', '', '2026-12-20', null, 'manha'],
    'amanhã às 9 eu tenho uma entrega de café para o Armazém do Bairro né': ['Entrega de café para o Armazém do Bairro', '', '2026-12-20', '09:00', null],
    'hum sábado tem forró no Clube das Pás às nove da noite tá': ['Forró no Clube das Pás', '', '2026-12-26', '21:00', null],
    'eu vou no banco segunda de manhã pra pagar o boleto do condomínio': ['Banco', 'Pagar o boleto do condomínio', '2026-12-21', null, 'manha'],
    'me lembra de tomar o remédio às 22h né': ['Tomar o remédio', '', '2026-12-19', '22:00', null],
    'a reunião com o pessoal da cooperativa é na terça às 3 da tarde para fechar o pedido de sacas': ['Reunião com o pessoal da cooperativa', 'Fechar o pedido de sacas', '2026-12-22', '15:00', null],
    'levar o carro na oficina segunda porque o freio está fazendo barulho': ['Levar o carro na oficina', 'O freio está fazendo barulho', '2026-12-21', null, null],
    // o que não é finalidade fica no título
    'comprar ração para o cachorro amanhã': ['Comprar ração para o cachorro', '', '2026-12-20', null, null],
    'sair para jantar com a Ana sexta às 20h': ['Sair para jantar com a Ana', '', '2026-12-25', '20:00', null],
    'levar o carro para lavar amanhã': ['Levar o carro para lavar', '', '2026-12-20', null, null],
    'passar na farmácia amanhã às 18h': ['Passar na farmácia', '', '2026-12-20', '18:00', null],
    // o "Né" com maiúscula pode ser gente
    'visitar Seu Né amanhã': ['Visitar Seu Né', '', '2026-12-20', null, null],
  };
  for (const [frase, esperado] of Object.entries(casos)) assert.deepEqual(marca(frase), esperado, frase);
});

test('as muletas não atrapalham as perguntas nem as listas', () => {
  assert.equal(pede('então né o que eu tenho amanhã').tipo, 'agenda');
  assert.equal(pede('tipo assim, quando é o dentista?', { tarefas: [{ id: 'd', titulo: 'Dentista', data: '2026-12-24', hora: '15:00', cat: 'saude', feito: false, criadoEm: 1, nota: '', fotos: [] }] }).tipo, 'achar');
  const l = pede('é deixa eu ver põe arroz e feijão na feira né', { listas: [{ id: 'fe', nome: 'Feira', itens: [], vinculos: [], criadaEm: 1, mudadaEm: 1 }] });
  assert.deepEqual([l.tipo, l.itens], ['lista', ['arroz', 'feijão']]);
});

const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'torrefacao', nome: 'Torrefação' }, { id: 'forro', nome: 'Forró' }, { id: 'saude', nome: 'Saúde' }];
const tar = (titulo, cat) => ({ id: titulo, titulo, data: '2026-12-01', hora: null, cat, feito: false, criadoEm: 1, nota: '', fotos: [] });

test('a categoria sai do assunto', () => {
  const casos = [
    ['Dentista', 'Fazer a limpeza', 'saude'], ['Reunião com o João', 'Conversar sobre o novo blend de café', 'torrefacao'], ['Levar o carro na oficina', '', 'pessoal'],
    ['Ligar para a Maria', 'Combinar o aniversário', 'pessoal'], ['Reunião da cooperativa', '', 'torrefacao'], ['Academia', '', 'saude'],
    ['Entrega de café para o Armazém do Bairro', '', 'torrefacao'], ['Forró no Clube das Pás', '', 'forro'], ['Ensaiar com o trio', '', 'forro'],
    ['Torrar o lote do café do sítio', '', 'torrefacao'], ['Exame de sangue em jejum', '', 'saude'], ['Café da manhã com a família', '', 'pessoal'],
    ['Aula de zabumba', '', 'forro'], ['Degustação com os clientes do restaurante', '', 'torrefacao'], ['Banco', 'Pagar o boleto do condomínio', 'pessoal'],
    ['Tomar o remédio', '', 'saude'], ['Consulta com a cardiologista', '', 'saude'], ['Passar o som no São João de Caruaru', '', 'forro'],
  ];
  for (const [titulo, nota, cat] of casos) assert.equal(N.assuntoDe(titulo, nota, { cats: CATS, tarefas: [] }).cat, cat, titulo);
});

test('sem pista nenhuma, a categoria é a pessoal (e não a última usada)', () => {
  const r = N.assuntoDe('Pegar a encomenda', '', { cats: CATS, tarefas: [] });
  assert.deepEqual([r.cat, r.certeza], ['pessoal', 'baixa']);
  // sem uma categoria "pessoal", a primeira
  assert.equal(N.assuntoDe('Pegar a encomenda', '', { cats: [{ id: 'x', nome: 'Casa e família' }, { id: 'y', nome: 'Torra' }], tarefas: [] }).cat, 'x');
  assert.equal(N.assuntoDe('Pegar a encomenda', '', { cats: [{ id: 'y', nome: 'Torra' }, { id: 'z', nome: 'Outros' }], tarefas: [] }).cat, 'y');
});

test('o que a pessoa já marcou ensina: os nomes e lugares dela', () => {
  const tarefas = [tar('Jantar no Clube das Pás', 'forro'), tar('Baile no Clube das Pás', 'forro'), tar('Ligar para Seu Antônio', 'torrefacao'), tar('Visita ao Seu Antônio', 'torrefacao'), tar('Ensaio com o trio', 'forro')];
  assert.equal(N.assuntoDe('Clube das Pás', '', { cats: CATS, tarefas }).cat, 'forro');
  assert.equal(N.assuntoDe('Almoço com Seu Antônio', '', { cats: CATS, tarefas }).cat, 'torrefacao');
  // o mesmo compromisso de sempre fica na categoria de sempre, mesmo contra o dicionário
  assert.equal(N.assuntoDe('Café com Ana', '', { cats: CATS, tarefas: [tar('Café com Ana', 'pessoal'), tar('Café com Ana', 'pessoal')] }).cat, 'pessoal');
  // os apagados não ensinam
  const apagada = Object.assign(tar('Clube das Pás', 'saude'), { apagadoEm: Date.now() });
  assert.equal(N.assuntoDe('Clube das Pás', '', { cats: CATS, tarefas: [apagada] }).cat, 'pessoal');
});

test('categorias com outros nomes: o assunto acha a delas', () => {
  const cats = [{ id: 'c1', nome: 'Trabalho' }, { id: 'c2', nome: 'Música' }, { id: 'c3', nome: 'Médico' }, { id: 'c4', nome: 'Casa' }];
  const cat = (t) => N.assuntoDe(t, '', { cats, tarefas: [] }).cat;
  assert.equal(cat('Ensaio com a banda'), 'c2');
  assert.equal(cat('Reunião com o cliente'), 'c1');
  assert.equal(cat('Exame de vista'), 'c3');
  assert.equal(cat('Pagar o aluguel'), 'c4');
  assert.equal(cat('Pegar a encomenda'), 'c1'); // sem "pessoal" nem pista: a primeira
});

test('a certeza: alta com assunto claro, baixa sem pista', () => {
  assert.equal(N.assuntoDe('Torra do lote 14', '', { cats: CATS, tarefas: [] }).certeza, 'alta');
  assert.equal(N.assuntoDe('Café com Ana', '', { cats: CATS, tarefas: [] }).certeza, 'media');
});
