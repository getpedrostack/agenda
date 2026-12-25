import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// O secretário (19/12/2026): o que a pessoa fala ou escreve, e o que ela quer com isso. Sábado, 19/12/2026, 16:10.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const AGORA = new Date(2026, 11, 19, 16, 10), HOJE = '2026-12-19';
const tar = (id, titulo, data, hora = null, extra = {}) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);
const TAREFAS = [tar('den', 'Dentista', '2026-12-24', '15:00'), tar('ens', 'Ensaio com o trio', '2026-12-20', '19:00'), tar('luz', 'Pagar conta de luz', '2026-12-18'), tar('reu', 'Reunião com João', '2026-12-21', '10:00'),
  tar('velho', 'Dentista', '2026-11-03', '09:00', { feito: true }), tar('z1', 'Aula de zabumba', '2026-12-23', '19:00', { serie: { id: 'z', indice: 1 } }), tar('z2', 'Aula de zabumba', '2026-12-30', '19:00', { serie: { id: 'z', indice: 2 } })];
const lista = (id, nome, ...itens) => ({ id, nome, itens: itens.map((texto, i) => ({ id: id + i, texto, feito: false })), vinculos: [], criadaEm: 1, mudadaEm: 1 });
const LISTAS = [lista('fe', 'Feira', 'Arroz', 'Café', 'Leite'), lista('ma', 'Mala de viagem', 'Chinelo')];
const pede = (t, o = {}) => plano(N.entenderPedido(t, { tarefas: TAREFAS, listas: LISTAS, agora: AGORA, ...o }));
// [titulo, data, hora] do compromisso entendido
const marca = (t) => { const r = pede(t); return r.tipo === 'compromisso' ? [r.titulo, r.data, r.hora] : r; };

// Os títulos vêm sem artigo desde 23/12/2026 (ver a nota em fala-natural.test.mjs).
test('marcar: a frase falada vira título, dia e hora', () => {
  const casos = {
    'dentista quinta às 15h': ['Dentista', '2026-12-24', '15:00'],
    'marca um dentista para quinta-feira às três da tarde': ['Dentista', '2026-12-24', '15:00'],
    'por favor, agenda uma reunião com a Ana amanhã às dez horas': ['Reunião com Ana', '2026-12-20', '10:00'],
    'tenho médico segunda às 8 e meia da manhã': ['Médico', '2026-12-21', '08:30'],
    'reunião sexta 10 horas no escritório': ['Reunião no escritório', '2026-12-25', '10:00'],
    'tenho que ligar pro Antônio amanhã': ['Ligar para Antônio', '2026-12-20', null],
    'eu preciso entregar o café dia vinte e seis': ['Entregar café', '2026-12-26', null],
    'anota aí: show no Clube das Pás dia 31 às nove da noite': ['Show no Clube das Pás', '2026-12-31', '21:00'],
    'ensaio daqui a três dias às sete e quinze da noite': ['Ensaio', '2026-12-22', '19:15'],
    'consulta daqui a duas semanas às 9 horas': ['Consulta', '2027-01-02', '09:00'],
    'vou viajar dia 2 de janeiro': ['Viajar', '2027-01-02', null],
    'dentista quinta às três': ['Dentista', '2026-12-24', '15:00'],
    'almoço com a família domingo ao meio-dia': ['Almoço com a família', '2026-12-20', '12:00'],
    'ligar pro João': ['Ligar para João', null, null],
    'tirar o bolo do forno às 17h': ['Tirar bolo do forno', '2026-12-19', '17:00'],
    'café com Ana às 9h': ['Café com Ana', '2026-12-20', '09:00'],
    'cancelar a assinatura da Netflix amanhã': ['Cancelar assinatura da Netflix', '2026-12-20', null],
    'passar na farmácia amanhã às 18h': ['Passar na farmácia', '2026-12-20', '18:00'],
    'levar o carro para revisão terça às 8h': ['Levar carro para revisão', '2026-12-22', '08:00'],
    'ver o jogo domingo às 16h': ['Ver jogo', '2026-12-20', '16:00'],
    'comprar pão amanhã': ['Comprar pão', '2026-12-20', null],
    'coloca na minha agenda corrida sábado que vem às 6 da manhã': ['Corrida', '2026-12-26', '06:00'],
    'amanhã eu tenho que levar o carro na oficina às nove horas da manhã': ['Levar carro à oficina', '2026-12-20', '09:00'],
    'quinta-feira às duas e meia da tarde dentista': ['Dentista', '2026-12-24', '14:30'],
    'show do trio sexta-feira às vinte e duas horas no Clube das Pás': ['Show do trio', '2026-12-25', '22:00'], // o lugar vai no "onde" (conferido abaixo)
    'aniversário da minha mãe dia 5 de março': ['Aniversário da minha mãe', '2027-03-05', null],
    'reunião dia 22 das 14 às 16': ['Reunião', '2026-12-22', '14:00'], // o término vai no campo dele (termino.test.mjs)
    'eu queria marcar uma consulta pra próxima quarta às 11': ['Consulta', '2026-12-23', '11:00'],
    'amanhã às 10 eu tenho uma reunião com o contador': ['Reunião com contador', '2026-12-20', '10:00'],
    'cobrar o João em 3 dias': ['Cobrar João', '2026-12-22', null],
    'marca pra mim dentista dia 23 às 14 horas': ['Dentista', '2026-12-23', '14:00'],
    'entregar 5 quilos de café pro Empório terça às 10': ['Entregar 5 quilos de café para Empório', '2026-12-22', '10:00'],
    'show com João e Maria amanhã às 20h': ['Show com João e Maria', '2026-12-20', '20:00'],
    'reunião com Ana, Beto e Carla terça às 9h': ['Reunião com Ana, Beto e Carla', '2026-12-22', '09:00'],
    'me acorda amanhã às 6': ['Acordar', '2026-12-20', '06:00'],
    'marca 10 horas': ['', '2026-12-20', '10:00'],
  };
  for (const [frase, esperado] of Object.entries(casos)) assert.deepEqual(marca(frase), esperado, frase);
  assert.equal(pede('show do trio sexta-feira às vinte e duas horas no Clube das Pás').onde, 'Clube das Pás');
  for (const [f, titulo, periodo] of [['corte de cabelo amanhã de tarde', 'Corte de cabelo', 'tarde'], ['ensaio hoje à noite', 'Ensaio', 'noite']]) assert.deepEqual([pede(f).titulo, pede(f).hora, pede(f).periodo], [titulo, null, periodo], f);
});

test('marcar a compra já com a lista: o lugar é o título', () => {
  const c = (f) => { const r = pede(f); return [r.tipo, r.titulo, r.data, r.hora, r.itens]; };
  assert.deepEqual(c('preciso comprar café, açúcar e pão na feira amanhã'), ['compromisso', 'Feira', '2026-12-20', null, ['café', 'açúcar', 'pão']]);
  assert.deepEqual(c('feira amanhã às 8: arroz, feijão e café'), ['compromisso', 'Feira', '2026-12-20', '08:00', ['arroz', 'feijão', 'café']]);
  assert.deepEqual(c('feira domingo às 7 com banana, tomate e cebola'), ['compromisso', 'Feira', '2026-12-20', '07:00', ['banana', 'tomate', 'cebola']]);
  assert.deepEqual(c('ir ao mercado amanhã comprar leite, pão e ovos'), ['compromisso', 'Mercado', '2026-12-20', null, ['leite', 'pão', 'ovos']]);
  assert.deepEqual(c('comprar arroz e feijão amanhã'), ['compromisso', 'Compras', '2026-12-20', null, ['arroz', 'feijão']]);
});

test('dois de uma vez: cada pedaço com o seu dia ou a sua hora', () => {
  const v = (f) => { const r = pede(f); return r.tipo === 'varios' ? r.pedidos.map((p) => [p.titulo, p.data, p.hora]) : r.tipo; };
  assert.deepEqual(v('almoço com pai e mãe domingo às 12h e dentista quinta às 15h'), [['Almoço com pai e mãe', '2026-12-20', '12:00'], ['Dentista', '2026-12-24', '15:00']]);
  assert.deepEqual(v('amanhã dentista às 10 e reunião às 15'), [['Dentista', '2026-12-20', '10:00'], ['Reunião', '2026-12-20', '15:00']]);
  assert.equal(v('dentista quinta às 15h, levar o exame'), 'compromisso');
});

test('me lembra: avisa na hora dita, inclusive "daqui a 40 minutos"', () => {
  const r = pede('me lembra de tirar o bolo daqui a 40 minutos');
  assert.deepEqual([r.titulo, r.data, r.hora, r.lembrete], ['Tirar bolo', HOJE, '16:50', true]);
  const s = pede('não me deixa esquecer de ligar pra minha mãe amanhã às 9');
  assert.deepEqual([s.titulo, s.data, s.hora, s.lembrete], ['Ligar para minha mãe', '2026-12-20', '09:00', true]);
  assert.equal(pede('me lembra de pagar a internet amanhã').lembrete, false, 'sem hora, não há o que avisar na hora');
  assert.equal(pede('dentista quinta às 15h').lembrete, false);
  const t = pede('me avisa daqui a duas horas do ensaio');
  assert.deepEqual([t.data, t.hora], [HOJE, '18:10']);
});

test('repetição falada: toda quarta, segunda a sexta, todo dia 10', () => {
  const rep = (f) => { const r = pede(f); return [r.titulo, r.rep && r.rep.tipo, r.rep && r.rep.dias, r.data, r.hora]; };
  assert.deepEqual(rep('aula de zabumba nova toda quarta às 19h'), ['Aula de zabumba nova', 'semana', [3], '2026-12-23', '19:00']);
  assert.deepEqual(rep('academia toda terça e quinta às 6 da manhã'), ['Academia', 'semana', [2, 4], '2026-12-22', '06:00']);
  // São 16:10. A série cuja primeira hora já passou hoje começa na próxima vez, para não nascer atrasada (23/12/2026); a confirmação diz o
  // dia em que ela começa. A que ainda vai acontecer hoje continua começando hoje.
  assert.deepEqual(rep('feira todo sábado às sete'), ['Feira', 'semana', [6], '2026-12-26', '07:00']);
  assert.deepEqual(rep('remédio todos os dias às 8h'), ['Remédio', 'dia', null, '2026-12-20', '08:00']);
  assert.deepEqual(rep('remédio todos os dias às 20h'), ['Remédio', 'dia', null, HOJE, '20:00']);
  assert.deepEqual(rep('trabalho de segunda a sexta às 8h'), ['Trabalho', 'diasUteis', null, '2026-12-21', '08:00']);
  assert.deepEqual(rep('pagar aluguel todo dia 10'), ['Pagar aluguel', 'mes', null, '2027-01-10', null]);
  assert.deepEqual(rep('ensaio às terças e quintas às 20h'), ['Ensaio', 'semana', [2, 4], '2026-12-22', '20:00']);
  assert.equal(pede('dentista quinta às 15h').rep, null);
});

test('perguntar: o dia, a semana, o próximo, o que ficou e o horário livre', () => {
  const ag = (f) => { const r = pede(f); return r.tipo === 'agenda' ? [r.de, r.ate, r.periodo, !!r.livre] : r; };
  const H = [HOJE, HOJE, null, false], A = ['2026-12-20', '2026-12-20', null, false];
  const casos = { 'o que eu tenho hoje?': H, 'o que tenho amanhã': A, 'e amanhã?': A, 'amanhã': A, 'agenda de amanhã': A, 'minha agenda': H, 'bom dia': H, 'como está meu dia': H, 'me diz o que eu tenho pra amanhã': A, 'me lembra o que eu tenho amanhã': A,
    'tenho alguma coisa sexta?': ['2026-12-25', '2026-12-25', null, false], 'compromissos de segunda': ['2026-12-21', '2026-12-21', null, false], 'o que tenho amanhã de manhã': ['2026-12-20', '2026-12-20', 'manha', false],
    'o que tenho esta semana': [HOJE, '2026-12-25', null, false], 'minha semana': [HOJE, '2026-12-25', null, false], 'o que tem semana que vem?': ['2026-12-21', '2026-12-27', null, false], 'o que tenho no fim de semana': [HOJE, '2026-12-20', null, false],
    'quais meus compromissos deste mês': [HOJE, '2026-12-31', null, false], 'estou livre amanhã à tarde?': ['2026-12-20', '2026-12-20', 'tarde', true], 'quando estou livre?': [HOJE, '2026-12-21', null, true], 'tenho horário livre segunda?': ['2026-12-21', '2026-12-21', null, true], 'eu tenho algum compromisso na quinta?': ['2026-12-24', '2026-12-24', null, false], 'o que é que eu tenho pra fazer amanhã': A,
    'me fala minha agenda da semana': [HOJE, '2026-12-25', null, false], 'quero saber o que eu tenho amanhã': A, 'quando é que eu tô livre amanhã?': ['2026-12-20', '2026-12-20', null, true], 'o que tem pra hoje': H, 'que dia é hoje': H, 'quantos compromissos tenho amanhã': A, 'e depois de amanhã?': ['2026-12-21', '2026-12-21', null, false] };
  for (const [frase, esperado] of Object.entries(casos)) assert.deepEqual(ag(frase), esperado, frase);
  for (const f of ['qual o próximo compromisso?', 'qual é o meu próximo compromisso', 'próximo compromisso', 'o que vem agora']) assert.equal(pede(f).tipo, 'proximo', f);
  for (const f of ['o que ficou para trás?', 'o que está atrasado', 'atrasados', 'tenho alguma pendência?', 'o que falta fazer']) assert.equal(pede(f).tipo, 'atrasados', f);
});

test('achar: quando é, que horas, onde', () => {
  const casos = { 'quando é o dentista?': ['den', 'velho'], 'que horas é a reunião com João': ['reu'], 'onde fica o ensaio': ['ens'], 'que dia é a aula de zabumba?': ['z1'], 'cadê a conta de luz': ['luz'], 'tenho dentista quinta?': ['den'], 'quando é o show?': [] };
  for (const [f, itens] of Object.entries(casos)) { const r = pede(f); assert.deepEqual([r.tipo, r.itens], ['achar', itens], f); }
  assert.equal(pede('quando é o show?').nome, 'show');
  assert.deepEqual(['quando é o próximo feriado?', 'quando é o São João', 'quando é o dentista'].map((f) => pede(f).feriado), [{ data: '2026-12-25', nome: 'Natal' }, { data: '2027-06-24', nome: 'São João' }, null]);
});

test('listas: pôr, comprar, acabou, riscar e ver', () => {
  const li = (f, o) => { const r = pede(f, o); return r.tipo === 'lista' ? [r.id, r.nome, r.itens] : r; };
  assert.deepEqual(li('põe manteiga e ovos na feira'), ['fe', 'Feira', ['manteiga', 'ovos']]);
  assert.deepEqual(li('adiciona protetor solar na lista da mala'), ['ma', 'Mala de viagem', ['protetor solar']]);
  assert.deepEqual(li('coloca sabão na lista'), ['fe', 'Feira', ['sabão']]);
  assert.deepEqual(li('comprar arroz, feijão e macarrão'), ['fe', 'Feira', ['arroz', 'feijão', 'macarrão']]);
  assert.deepEqual(li('acabou o café'), ['fe', 'Feira', ['café']]);
  assert.deepEqual(li('banana tomate e cebola'), ['fe', 'Feira', ['banana', 'tomate', 'cebola']]);
  assert.deepEqual(li('lista da farmácia: dipirona e curativo'), [null, 'Farmácia', ['dipirona', 'curativo']]);
  assert.deepEqual(li('anota leite no mercado', { listas: [] }), [null, 'Mercado', ['leite']]);
  assert.deepEqual(li('preciso comprar leite e pão', { listas: [] }), [null, 'Mercado', ['leite', 'pão']]);
  assert.equal(pede('comprar pele nova pra zabumba').tipo, 'compromisso', 'não é coisa de mercado');
  assert.equal(pede('anota reunião no mercado amanhã às 9h').tipo, 'compromisso');
  assert.deepEqual(pede('já comprei o arroz e o leite').achados.map((a) => a.texto), ['Arroz', 'Leite']);
  assert.deepEqual(pede('risca o café da feira').achados.map((a) => a.texto), ['Café']);
  assert.deepEqual([pede('comprei um carro').tipo, pede('risca o sal').tipo], ['naoAchei', 'naoAchei']);
  for (const f of ['o que falta comprar?', 'mostra a lista da feira', 'lista da feira', 'ver lista', 'o que falta na feira?']) assert.deepEqual([pede(f).tipo, pede(f).id], ['verLista', 'fe'], f);
  assert.deepEqual(li('põe na lista da feira banana e maçã'), ['fe', 'Feira', ['banana', 'maçã']]);
  assert.deepEqual(li('adicione à lista de compras detergente'), ['fe', 'Feira', ['detergente']]);
  assert.deepEqual(li('coloca aí pra comprar sabão em pó'), ['fe', 'Feira', ['sabão em pó']]);
  assert.deepEqual(li('faltou comprar ovo'), ['fe', 'Feira', ['ovo']]);
  assert.deepEqual(li('arroz'), ['fe', 'Feira', ['arroz']]);
  assert.deepEqual(li('põe no mercado arroz e feijão'), [null, 'Mercado', ['arroz', 'feijão']]);
  assert.equal(pede('café com Ana').tipo, 'compromisso');
  assert.deepEqual([pede('criar lista do churrasco'), pede('nova lista feira')], [{ tipo: 'criarLista', nome: 'Churrasco' }, { tipo: 'verLista', id: 'fe', nome: 'Feira' }]);
  assert.deepEqual([pede('lista do churrasco').id, pede('lista do churrasco').nome], [null, 'Churrasco']);
});

test('mover: para o dia, para a hora, por dias; só o que existe', () => {
  const mv = (f) => { const r = pede(f); return r.tipo === 'mover' ? [r.itens[0], r.destinos && r.destinos[0].data, r.destinos && r.destinos[0].hora] : r; };
  const casos = { 'passa o dentista para sexta às 16h': ['den', '2026-12-25', '16:00'], 'remarcar a reunião com o João pra terça': ['reu', '2026-12-22', '10:00'], 'muda o ensaio para as oito da noite': ['ens', '2026-12-20', '20:00'],
    'adia o dentista uma semana': ['den', '2026-12-31', '15:00'], 'adiar o dentista em 2 dias': ['den', '2026-12-26', '15:00'], 'passa o dentista para a semana que vem': ['den', '2026-12-31', '15:00'], 'antecipa o ensaio uma hora': ['ens', '2026-12-20', '18:00'],
    'passa a conta de luz pra hoje': ['luz', HOJE, null], 'adia a reunião': ['reu', null, null], 'passa o dentista de quinta para sexta': ['den', '2026-12-25', '15:00'],
    'muda o horário do dentista para 4 da tarde': ['den', '2026-12-24', '16:00'], 'mudar o dentista pra 16 e 30': ['den', '2026-12-24', '16:30'], 'bota o ensaio pra domingo às 18h': ['ens', '2026-12-20', '18:00'], 'adia o ensaio pra próxima semana': ['ens', '2026-12-27', '19:00'] };
  for (const [f, esperado] of Object.entries(casos)) assert.deepEqual(mv(f), esperado, f);
  const tudo = pede('passa tudo de segunda para terça');
  assert.deepEqual([tudo.tipo, tudo.todos, tudo.itens, tudo.destinos], ['mover', true, ['reu'], [{ data: '2026-12-22', hora: '10:00' }]]);
  assert.equal(pede('passa tudo de hoje para amanhã').tipo, 'naoAchei', 'hoje não tem nada em aberto');
  assert.equal(pede('passar na casa da minha mãe para almoçar domingo').tipo, 'compromisso');
  assert.equal(pede('trocar o óleo do carro para sexta').tipo, 'compromisso');
});

test('apagar a lista inteira, ou um item dela', () => {
  for (const f of ['apaga a lista da feira', 'apagar a lista de feira', 'apague a lista feira', 'exclui a lista da feira', 'deleta a lista da feira', 'remove a lista da feira', 'pode apagar a lista da feira', 'quero apagar a lista da feira', 'eu quero apagar a minha lista da feira',
    'joga fora a lista da feira', 'limpa a lista da feira', 'tira a lista da feira', 'cancela a lista da feira', 'apaga a lista inteira da feira', 'apagar lista de compras']) assert.deepEqual(pede(f), { tipo: 'apagarLista', ids: ['fe'] }, f);
  for (const f of ['apaga a lista', 'apagar lista', 'apaga essa lista']) assert.deepEqual(pede(f), { tipo: 'apagarLista', ids: ['fe', 'ma'] }, f + ': a tela pergunta qual');
  assert.deepEqual(pede('apaga a lista da festa'), { tipo: 'naoAchei', nome: 'festa', onde: 'nas suas listas' });
  const it = (f) => { const r = pede(f); return [r.tipo, r.achados && r.achados.map((a) => a.texto)]; };
  for (const f of ['apaga o café da lista da feira', 'tira o café da feira', 'remove o café da lista', 'exclui o café da feira', 'tira o café']) assert.deepEqual(it(f), ['tirarItem', ['Café']], f);
  assert.deepEqual(it('tira o arroz e o leite da feira'), ['tirarItem', ['Arroz', 'Leite']]);
  assert.deepEqual(it('risca o café da feira'), ['riscar', ['Café']], 'riscar continua sendo riscar');
  assert.deepEqual(pede('apaga o sal da lista da feira'), { tipo: 'naoAchei', nome: 'sal', onde: 'na lista Feira' });
  assert.deepEqual(pede('apaga o dentista'), { tipo: 'desmarcar', itens: ['den'] }, 'o compromisso continua sendo desmarcado');
  assert.equal(pede('limpar a casa sábado').tipo, 'compromisso');
  assert.equal(pede('tirar o passaporte segunda').tipo, 'compromisso');
  assert.equal(pede('entregar a lista de convidados amanhã').tipo, 'compromisso');
});

test('fechar o dia: pelo pedido, e o que entra nele', () => {
  for (const f of ['fechar o dia', 'fecha o dia', 'vamos fechar o dia', 'encerrar o dia', 'fechar meu dia', 'resumo da noite', 'como foi meu dia', 'o que ficou de hoje', 'o que faltou hoje?', 'o que eu não fiz hoje', 'o que ficou em aberto hoje', 'o que sobrou de hoje']) assert.deepEqual(pede(f), { tipo: 'fecharDia' }, f);
  assert.equal(pede('fechar').tipo, 'fechar');
  assert.equal(pede('o que ficou para trás').tipo, 'atrasados');
  assert.equal(pede('o que eu tenho hoje').tipo, 'agenda');
  const serie = (id, data, extra = {}) => tar(id, 'Remédio', data, '08:00', Object.assign({ serie: { id: 'r', indice: 1 } }, extra));
  const T = [tar('a', 'Comprar pão', HOJE), tar('b', 'Almoço', HOJE, '12:30'), tar('c', 'Baile', HOJE, '21:00'), tar('d', 'Feito', HOJE, '09:00', { feito: true }), tar('e', 'Velho', '2026-12-17'), tar('f', 'Reunião', '2026-12-20', '10:00'),
    serie('r1', HOJE), serie('r2', '2026-12-20'), tar('x', 'Lixo', HOJE, null, { apagadoEm: 1 })];
  const ids = (l) => plano(l.map((t) => t.id)), ver = (r) => [r.dia, r.para, ids(r.ficaram), ids(r.ainda), ids(r.vem), plano(r.passar)];
  assert.deepEqual(ver(N.fecharDia(T, new Date(2026, 11, 19, 20, 5))), [HOJE, '2026-12-20', ['a', 'r1', 'b'], ['c'], ['r2', 'f'], ['a', 'b']], 'o remédio de amanhã já existe: não vira dois');
  assert.deepEqual(ver(N.fecharDia(T, new Date(2026, 11, 20, 7, 0), HOJE)), [HOJE, '2026-12-20', ['a', 'r1', 'b', 'c'], [], ['r2', 'f'], ['a', 'b', 'c']], 'na manhã seguinte: ontem, e o que ficou vem para hoje');
  assert.deepEqual(ver(N.fecharDia([], new Date(2026, 11, 19, 20, 5))), [HOJE, '2026-12-20', [], [], [], []]);
  assert.equal(N.fecharDia(T, new Date(2026, 11, 19, 20, 5), '2027-01-01').dia, HOJE, 'um dia que ainda não veio não vale');
});

test('desmarcar e feito', () => {
  for (const f of ['desmarca o dentista', 'cancela o dentista de quinta', 'apaga o dentista', 'não vou mais no dentista']) assert.deepEqual(pede(f), { tipo: 'desmarcar', itens: ['den'] }, f);
  assert.deepEqual(pede('desmarca o show'), { tipo: 'naoAchei', nome: 'show', onde: 'na agenda' });
  for (const f of ['já paguei a conta de luz', 'paguei a luz', 'marca a conta de luz como feita']) assert.deepEqual(pede(f), { tipo: 'feito', itens: ['luz'] }, f);
});

test('ditado com a lista aberta: só os itens, sem o pedido em volta', () => {
  const casos = { 'arroz, feijão e café': ['arroz', 'feijão', 'café'], 'arroz feijão e café': ['arroz', 'feijão', 'café'], 'põe leite e ovos': ['leite', 'ovos'], 'coloca aí banana na lista': ['banana'], 'preciso comprar sabão em pó e detergente': ['sabão em pó', 'detergente'],
    'acabou o papel higiênico': ['papel higiênico'], 'também pão': ['pão'], 'protetor solar': ['protetor solar'], 'dois quilos de arroz': ['dois quilos de arroz'], '': [] };
  for (const [f, esperado] of Object.entries(casos)) assert.deepEqual(plano(N.itensDoDitado(f)), esperado, f);
});

test('buscarListas: pelo nome ou pelo item, pelo começo das palavras, sem acento', () => {
  const b = (q) => plano(N.buscarListas(LISTAS, q));
  assert.deepEqual(b('cafe'), [{ id: 'fe', nome: 'Feira', itens: ['Café'] }]);
  assert.deepEqual(b('mala'), [{ id: 'ma', nome: 'Mala de viagem', itens: [] }]);
  assert.deepEqual(b('chi'), [{ id: 'ma', nome: 'Mala de viagem', itens: ['Chinelo'] }]);
  assert.deepEqual([b(''), b('c'), b('eite'), b('xyz')], [[], [], [], []]);
});

test('conversa: vazio, obrigado, desfazer, ajuda', () => {
  assert.deepEqual([pede('').tipo, pede('  ?').tipo, pede(null).tipo], ['vazio', 'vazio', 'vazio']);
  assert.deepEqual(['obrigado', 'deixa pra lá', 'desfaz', 'o que você faz?'].map((f) => pede(f).tipo), ['fechar', 'fechar', 'desfazer', 'ajuda']);
  for (const f of ['sim', 'pode', 'isso mesmo', 'pode sim', 'ok', 'quero']) assert.deepEqual(pede(f), { tipo: 'sim' }, f + ': responde à pergunta de antes');
});

test('parecidoCom: a categoria vem do compromisso mais parecido', () => {
  const T = [tar('a', 'Ensaio', '2026-12-01', null, { cat: 'forro' }), tar('b', 'Dentista', '2026-11-10', null, { cat: 'saude' }), tar('c', 'Dentista', '2026-12-10', null, { cat: 'novo' }), tar('d', 'Aula de zabumba', '2026-12-02', null, { cat: 'forro' })];
  const cat = (t) => { const x = N.parecidoCom(T, t); return x && x.cat; };
  assert.deepEqual(['Ensaio com o trio', 'Dentista', 'Aula de triângulo', 'Comprar ração', ''].map(cat), ['forro', 'novo', 'forro', null, null]);
});

test('textoOuvido: o Android repete o começo em cada pedaço; o computador soma', () => {
  assert.equal(N.textoOuvido(['dentista', 'dentista quinta', 'Dentista quinta às 15h']), 'Dentista quinta às 15h');
  assert.equal(N.textoOuvido(['dentista quinta ', ' às 15h']), 'dentista quinta às 15h');
  assert.equal(N.textoOuvido(['dentista quinta às 15h', 'às 15h']), 'dentista quinta às 15h');
  assert.equal(N.textoOuvido([]), '');
});

test('horários livres e as horas mais perto de um conflito', () => {
  const T = [tar('a', 'A', '2026-12-21', '10:00'), tar('b', 'B', '2026-12-21', '14:00'), tar('c', 'C', '2026-12-21', null), tar('d', 'D', '2026-12-21', '16:00', { feito: true })];
  assert.deepEqual(plano(N.horariosLivres(T, '2026-12-21')), [['08:00', '10:00'], ['11:00', '14:00'], ['15:00', '20:00']]);
  assert.deepEqual(plano(N.horariosLivres(T, '2026-12-21', { desde: '11:40' })), [['12:00', '14:00'], ['15:00', '20:00']]);
  assert.deepEqual(plano(N.horariosLivres([], '2026-12-21', { desde: '19:30' })), []);
  assert.deepEqual(plano(N.horasPerto(T, { data: '2026-12-21', hora: '10:00' })), ['11:00', '09:00']);
  assert.deepEqual(plano(N.horasPerto(T, { data: '2026-12-21', hora: '14:30' })), ['15:00', '13:00']);
  assert.deepEqual(plano(N.horasPerto(T, { data: '2026-12-21', hora: '10:00', desde: '10:30' })), ['11:00', '11:30']);
  assert.deepEqual(plano(N.horasPerto(T, { data: '2026-12-21', hora: null })), []);
});

test('as horas a oferecer para o que ficou sem hora: as do período, só as livres', () => {
  const T = [tar('a', 'A', '2026-12-20', '15:00')];
  assert.deepEqual(plano(N.horasParaOferecer(T, { data: '2026-12-20', periodo: 'tarde', hoje: HOJE })), ['14:00', '16:00', '17:00']);
  assert.deepEqual(plano(N.horasParaOferecer(T, { data: HOJE, periodo: 'noite', hoje: HOJE, desde: '19:10' })), ['20:00', '21:00']);
});

test('respostaAgenda e recadoDeAgora: o que aparece e o que é dito', () => {
  const r = plano(N.respostaAgenda(TAREFAS, { de: '2026-12-20', ate: '2026-12-20', rotulo: 'Amanhã', periodo: null }, AGORA));
  assert.deepEqual([r.titulo, r.fala, r.dias.length], ['Amanhã: 1 compromisso', 'Amanhã você tem 1 compromisso. às 19 horas, Ensaio com o trio.', 1]);
  assert.equal(N.respostaAgenda(TAREFAS, { de: '2026-12-26', ate: '2026-12-26', rotulo: 'Sábado, 26 de dezembro', periodo: null }, AGORA).titulo, 'Sábado, 26 de dezembro: nada marcado');
  const s = plano(N.respostaAgenda(TAREFAS, pede('minha semana'), AGORA));
  assert.deepEqual([s.titulo, s.dias.map((d) => d.rotulo)], ['Próximos 7 dias: 4 compromissos', ['Amanhã', 'Segunda, 21 de dezembro', 'Quarta, 23 de dezembro', 'Quinta, 24 de dezembro']]);
  const l = plano(N.respostaAgenda(TAREFAS, pede('estou livre segunda?'), AGORA));
  const sim = 'Sim: segunda, 21 de dezembro tem 2 espaços livres, das 08:00 às 10:00 e das 11:00 às 20:00.'; // v38: perguntou "estou livre?", a resposta começa por sim ou não
  assert.deepEqual([l.titulo, l.dias[0].livres, l.fala], [sim, [['08:00', '10:00'], ['11:00', '20:00']], sim]);
  assert.equal(N.recadoDeAgora(TAREFAS, AGORA), 'Nada mais para hoje. Amanhã: 1 compromisso, a partir das 19:00.');
  assert.equal(N.recadoDeAgora([tar('x', 'Baile', HOJE, '21:00')], AGORA), 'Hoje ainda tem Baile, às 21:00. Amanhã está livre.');
  assert.equal(N.recadoDeAgora([tar('x', 'Baile', HOJE, '21:00'), tar('y', 'Ligar', HOJE), tar('w', 'Cedo', HOJE, '08:00')], AGORA), 'Hoje ainda tem 2; o próximo é Baile, às 21:00. Cedo, das 08:00, ficou em aberto. Amanhã está livre.'); // v26: a frase é lida em voz alta; "é 21:00 Baile" era de telegrama
  // v26: e diz o que ficou em aberto. A faixa do dia mostra "3 de 3 pendentes"; sem isto o secretário dizia 2, e a pessoa ficava sem saber qual dos dois errou
  assert.equal(N.recadoDeAgora([tar('w', 'Cedo', HOJE, '08:00'), tar('z', 'Banco', HOJE, '10:00')], AGORA), 'Nada mais para hoje. 2 ficaram em aberto. Amanhã está livre.');
  assert.equal(N.recadoDeAgora([Object.assign(tar('w', 'Cedo', HOJE, '08:00'), { feito: true })], AGORA), 'Nada mais para hoje. Amanhã está livre.');
});
