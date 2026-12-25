// v38: a pergunta pelo sentido, e não pela forma da frase; e a memória da conversa. Até a v37, "quanto tempo livre eu tenho amanhã?" era entendida e "amanhã ainda
// cabe alguma coisa?", que pergunta o mesmo, não; e cada pergunta começava do zero ("e depois das quinze?" não era de dia nenhum). Agenda inventada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo(), HOJE = new Date(2026, 11, 16, 10, 20); // quarta-feira, 16/12/2026, 10:20
const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'torrefacao', nome: 'Torrefação' }, { id: 'forro', nome: 'Forró' }, { id: 'saude', nome: 'Saúde' }];
let k = 0;
const tar = (titulo, data, hora, fim, cat, mais = {}) => Object.assign({ id: 't' + ++k, titulo, data, hora, cat, feito: false, criadoEm: k, nota: '', fotos: [] }, fim ? { fim } : {}, mais);
const AGENDA = [
  tar('Torra do Catuaí, lote 31', '2026-12-14', '08:30', '10:00', 'torrefacao', { feito: true }), tar('Academia', '2026-12-14', '07:00', '08:00', 'saude', { feito: true }),
  tar('Reunião com Cláudio', '2026-12-11', '15:00', '16:00', 'torrefacao', { feito: true }), tar('Enviar as notas para a contadora', '2026-12-15', null, null, 'pessoal'),
  tar('Consulta com a dentista', '2026-12-16', '14:00', '15:00', 'saude', { ida: 40, onde: 'Rua do Futuro, 120' }), tar('Aula de acordeão', '2026-12-16', '19:00', '20:00', 'forro'), tar('Comprar sacaria', '2026-12-16', null, null, 'torrefacao'),
  tar('Academia', '2026-12-17', '07:00', '08:00', 'saude'), tar('Torra do Catuaí, lote 33', '2026-12-17', '10:00', '11:30', 'torrefacao'), tar('Reunião com Cláudio', '2026-12-17', '15:00', '16:00', 'torrefacao', { onde: 'Casa Forte' }), tar('Ensaio do trio', '2026-12-17', '19:30', '20:30', 'forro'),
  tar('Degustação com clientes', '2026-12-18', '09:00', '12:00', 'torrefacao'), tar('Entregar café', '2026-12-18', '16:00', '17:00', 'torrefacao', { onde: 'Boa Viagem' }),
  tar('Feira de cafés', '2026-12-19', '08:00', '13:00', 'torrefacao', { onde: 'Olinda' }), tar('Apresentação no Mercado', '2026-12-19', '20:30', '22:30', 'forro'),
  tar('Consulta com a dermatologista', '2026-12-21', '10:00', '11:00', 'saude', { ida: 30 }), tar('Reunião com fornecedor', '2026-12-22', '09:00', '10:00', 'torrefacao'), tar('Ligar para o contador', '2026-12-22', '09:30', '10:30', 'pessoal'),
];
const puro = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
const op = (mais = {}) => Object.assign({ tarefas: structuredClone(AGENDA), listas: [], cats: CATS, agora: HOJE, comeco: 'dom', periodo: ['07:00', '22:00'] }, mais);
const LEITURA = /^(?:agenda|proximo|achar|atrasados|feriados|horas|estado|tempo|saida|planejar|naoSei|carga|compara|cabe|entre|conflitos|quantos|seSair)$/;
const pede = (frase, mais) => N.entenderPedido(frase, op(mais)), responde = (frase, mais) => N.respostaDaPergunta(pede(frase, mais), op(mais));
const semSinal = (f) => f.replace(/\?/g, '').toLowerCase(); // o microfone não escreve o "?"
// uma conversa: cada fala leva o assunto que a resposta de antes deixou
function conversa(...falas) {
  let contexto = null, i = 0;
  return falas.map((f) => {
    const mais = { contexto, agora: new Date(HOJE.getTime() + 10000 * i++) }, p = pede(f, mais);
    if (!LEITURA.test(p.tipo)) return p;
    const r = N.respostaDaPergunta(p, op(mais));
    contexto = N.contextoDe(p, r, mais.agora, contexto);
    return r.titulo;
  });
}

test('a mesma pergunta, dita de jeitos diferentes, tem a mesma leitura, com ou sem o "?"', () => {
  const familias = {
    // quanto tenho de livre amanhã: a resposta traz sempre os mesmos espaços
    '08:00|2 h|3 espaços|livre': ['Quanto tempo livre tenho amanhã?', 'Amanhã ainda cabe alguma coisa?', 'O que sobra de horário amanhã?', 'Tenho algum espaço disponível amanhã?', 'Como está minha disponibilidade para amanhã?', 'Tô livre amanhã?', 'Sobrou alguma brecha amanhã?'],
    'tranquilo|cheio': ['Minha agenda amanhã está muito cheia?', 'Amanhã tá puxado?', 'Amanhã vai ser corrido?', 'Meu dia amanhã tá lotado?'],
    'Domingo, 20 de dezembro': ['Qual o dia mais livre da semana?', 'Que dia eu tô mais folgado?', 'Qual dia tem menos coisa?'],
    'Reunião com fornecedor': ['Tenho algum conflito de horário?', 'Tem alguma coisa batendo com outra?', 'Marquei duas coisas no mesmo horário?'],
  };
  for (const [quer, frases] of Object.entries(familias)) for (const f of frases) for (const dita of [f, semSinal(f)]) {
    const p = pede(dita), r = N.respostaDaPergunta(p, op()), tudo = [r.titulo, r.nota, ...r.dias.flatMap((d) => (d.livres || []).flat().concat((d.itens || []).map((t) => t.titulo)))].join(' | ');
    assert.match(p.tipo, LEITURA, dita);
    assert.notEqual(p.tipo, 'naoSei', dita);
    assert.match(tudo, new RegExp(quer), dita);
  }
});

test('as perguntas de consulta: o próximo, o último, quantas vezes, quanto tempo, onde, o que falta', () => {
  const R = {
    'Qual é meu próximo compromisso?': /^Consulta com a dentista: hoje, das 14:00 às 15:00/, 'Qual é minha próxima aula de sanfona?': /^Aula de acordeão: hoje, das 19:00/, // sanfona e acordeão são o mesmo
    'Quando foi minha última torra?': /lote 31 foi segunda, 14 de dezembro/, 'Qual foi o último compromisso com Cláudio?': /^Reunião com Cláudio foi sexta, 11 de dezembro/,
    'Quantas vezes tenho academia esta semana?': /^Esta semana: 2 vezes/, 'Tenho alguma coisa marcada para sábado à noite?': /^Sábado, 19 de dezembro à noite: 1 compromisso/,
    'Tenho duas horas disponíveis amanhã?': /^Sim: cabem 2 h amanhã, das 08:00 às 10:00/, 'Dá para encaixar um treino antes da aula de acordeão?': /^Cabe: hoje/, 'Tenho algum compromisso em Olinda?': /^Sim: Feira de cafés: sábado, 19 de dezembro/,
    'Quanto tempo reservei para a torrefação neste mês?': /^Este mês: /, 'Quais atividades estão atrasadas?': null, 'Quais compromissos ainda estão sem horário?': null,
    'Que horas preciso sair de casa?': /^Sair às 13:20 para Consulta com a dentista/,
  };
  for (const [f, quer] of Object.entries(R)) for (const dita of [f, semSinal(f)]) { const p = pede(dita); assert.match(p.tipo, LEITURA, dita); if (quer) assert.match(N.respostaDaPergunta(p, op()).titulo, quer, dita); }
  assert.deepEqual(['Quais atividades estão atrasadas?', 'Quais compromissos ainda estão sem horário?'].map((f) => pede(f).tipo), ['atrasados', 'planejar']);
});

test('o que não está na agenda ele não inventa: diz que não achou, ou que não sabe', () => {
  assert.match(responde('Tenho algum compromisso em Garanhuns?').titulo, /^(?:Não|Nada)/);
  assert.match(responde('Quanto tempo leva até a reunião com Cláudio?').titulo, /^Não sei quanto tempo leva/); // sem o tempo anotado, nem palpite
  assert.match(responde('Que horas eu saio para a reunião com Cláudio?').titulo, /^Não sei quanto tempo leva/);
  assert.equal(responde('Quanto tempo leva até a dentista?').titulo, 'A 40 min daqui, como você anotou.');
  assert.equal(pede('será que chove no sábado?').tipo, 'naoSei');
  // a palavra que é lugar só vale dita como lugar: "a viagem" não é a entrega em Boa Viagem
  assert.match(responde('quando é a viagem?').titulo, /^Não achei/);
  assert.match(responde('tenho alguma coisa em Boa Viagem?').titulo, /Entregar café/);
});

test('uma hora de sair e um desfecho já perguntam, com qualquer verbo; e "chego atrasado?" tem o sim do atraso', () => {
  const R = {
    'se eu sair às 14h dá tempo de chegar no dentista': 'Não', 'saindo às duas da tarde dá tempo de chegar no dentista': 'Não', 'dá pra chegar no dentista saindo às duas da tarde': 'Não',
    'dá tempo de chegar no dentista se eu sair uma e quinze': 'Sim', 'se a gente sair uma e quinze dá pra chegar no dentista': 'Sim', 'consigo chegar no dentista saindo à uma da tarde': 'Sim',
    'se eu partir à uma da tarde daria tempo pro dentista': 'Sim', 'saindo só às duas ainda chego': 'Não',
    'saindo de casa uma e vinte eu chego atrasado no dentista': 'Não', 'se eu sair de casa à uma e meia eu me atraso pro dentista': 'Sim',
  };
  for (const [f, quer] of Object.entries(R)) { const p = pede(f); assert.equal(p.tipo, 'seSair', f); assert.ok(N.respostaDaPergunta(p, op()).titulo.startsWith(quer + ': saindo às '), f + ' → ' + N.respostaDaPergunta(p, op()).titulo); }
  for (const f of ['sair às duas da tarde pra chegar cedo no centro', 'saindo às duas da tarde passar no mercado', 'sair de casa às 14h', 'se eu sair cedo passar no mercado']) assert.equal(pede(f).tipo, 'compromisso', f);
  for (const f of ['tem alguma coisa em cima da outra essa semana', 'marquei alguma coisa por cima de outra']) assert.equal(pede(f).tipo, 'conflitos', f);
});

test('uma pergunta nunca muda a agenda, e uma afirmação não vira pergunta', () => {
  const antes = JSON.stringify(AGENDA), op1 = Object.assign(op(), { tarefas: AGENDA });
  for (const f of ['Amanhã ainda cabe alguma coisa?', 'Dá para encaixar um treino antes da aula de acordeão?', 'Tenho algum conflito de horário?', 'e se eu sair uma e meia, chego na dentista?']) N.respostaDaPergunta(N.entenderPedido(f, op1), op1);
  assert.equal(JSON.stringify(AGENDA), antes);
  // sem o "?", o verbo no meio conta uma coisa; na frente, pergunta
  for (const f of ['baile há 2 h', 'na terça só cabem duas', 'a última que existe cabe no fim', 'eu não tenho ensaio amanhã', 'ver que dia o Paulo pode', 'quando eu sair do serviço passo na farmácia']) assert.doesNotMatch(pede(f).tipo, /^(?:agenda|cabe|achar|carga|compara|seSair)$/, f);
  // "dá pra mudar…?" é um pedido, com educação; "dá pra encaixar…?" é uma pergunta; "eu posso faltar?" ele não sabe
  assert.deepEqual(['dá pra mudar a dentista pra sexta?', 'dá pra encaixar uma reunião de uma hora na sexta?', 'eu posso faltar no ensaio?'].map((f) => pede(f).tipo), ['mover', 'cabe', 'naoSei']);
});

test('a conversa continua: o dia, o compromisso e o que se queria encaixar', () => {
  const [a, b, c] = conversa('O que tenho amanhã?', 'E depois das quinze?', 'Então coloca estudo de sanfona às quatro.');
  assert.deepEqual([a, b], ['Amanhã: 4 compromissos', 'Amanhã, depois das 15:00: 2 compromissos']);
  assert.deepEqual([c.tipo, c.titulo, c.data, c.hora], ['compromisso', 'Estudo de sanfona', '2026-12-17', '16:00']);
  assert.deepEqual(conversa('Quando é minha próxima consulta?', 'E que horas tenho que sair?', 'e a próxima depois dela?'),
    ['Consulta com a dentista: hoje, das 14:00 às 15:00.', 'Sair às 13:20 para Consulta com a dentista.', 'Consulta com a dermatologista: segunda, 21 de dezembro, das 10:00 às 11:00.']);
  assert.deepEqual(conversa('o que eu tenho amanhã?', 'e na sexta?', 'e de manhã?'), ['Amanhã: 4 compromissos', 'Sexta, 18 de dezembro: 2 compromissos', 'Sexta, 18 de dezembro de manhã: 1 compromisso']);
  const treino = conversa('dá pra encaixar um treino amanhã?', 'pode marcar')[1], outra = conversa('dá pra encaixar um treino amanhã?', 'então marca às cinco')[1];
  assert.deepEqual([treino.tipo, treino.titulo, treino.data, treino.hora], ['compromisso', 'Treino', '2026-12-17', '08:00']);
  assert.deepEqual([outra.titulo, outra.data, outra.hora, outra.fim], ['Treino', '2026-12-17', '17:00', '18:00']);
});

test('"ela", "isso", "nesse dia": a ordem vale para o que está na mesa, e continua sendo um pedido a confirmar', () => {
  const id = AGENDA.find((t) => t.titulo === 'Consulta com a dentista').id, com = (f) => conversa('quando é minha próxima consulta?', f)[1];
  assert.deepEqual(puro([com('muda ela pras quatro').tipo, com('muda ela pras quatro').itens, com('muda ela pras quatro').destinos]), ['mover', [id], [{ data: '2026-12-16', hora: '16:00' }]]);
  assert.deepEqual(puro([com('desmarca isso').tipo, com('desmarca isso').itens]), ['desmarcar', [id]]);
  assert.deepEqual(puro(com('passa pra sexta às dez').destinos), [{ data: '2026-12-18', hora: '10:00' }]);
  assert.deepEqual(puro([com('adia').tipo, com('adia').itens, com('adia').destinos]), ['mover', [id], null]); // "Para quando?"
  const p = conversa('estou livre amanhã às quatro?', 'marca dentista nesse horário')[1];
  assert.deepEqual([p.titulo, p.data, p.hora], ['Dentista', '2026-12-17', '16:00']);
});

test('assunto novo não herda o velho, e a conversa esfria em três minutos', () => {
  const [, pao] = conversa('quando é a reunião com Cláudio?', 'comprar pão às cinco');
  assert.deepEqual([pao.titulo, pao.data], ['Comprar pão', '2026-12-16']); // o dia da reunião não é o do pão
  const [, dia] = conversa('o que eu tenho amanhã?', 'marca dentista sexta às nove');
  assert.equal(dia.data, '2026-12-18');
  const p = pede('o que eu tenho amanhã?'), contexto = N.contextoDe(p, N.respostaDaPergunta(p, op()), HOJE), dali = (min) => pede('marca dentista às duas', { contexto, agora: new Date(HOJE.getTime() + min * 60000) }).data;
  assert.deepEqual([dali(2), dali(4)], ['2026-12-17', '2026-12-16']);
  // uma resposta que não achou nada não apaga o assunto
  assert.equal(N.contextoDe({ tipo: 'naoSei' }, {}, HOJE, contexto), contexto);
});

test('com um rascunho na mesa, a pergunta é sobre o dia dele, e não o altera', () => {
  const rascunho = { titulo: 'Dentista', data: '2026-12-17', hora: '14:00' }, le = (f) => N.lerResposta(f, op({ etapa: 'confirmacao', rascunho, rascunhos: [rascunho] }));
  for (const f of ['o que mais eu tenho?', 'cabe antes das três?', 'tem algum conflito?']) assert.equal(le(f).tipo, 'pergunta', f);
  assert.equal(le('o que mais eu tenho nesse dia?').pedido.de, '2026-12-17');
  assert.deepEqual(le('às três').mudancas.hora, '15:00');
});
