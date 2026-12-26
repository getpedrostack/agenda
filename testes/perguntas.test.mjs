// v32: as perguntas. Uma pergunta só responde: nunca marca nem muda nada, e a que não tem resposta diz isso. Até a v31, "qual o primeiro
// compromisso de amanhã?" virava um compromisso novo, "já paguei a luz?" marcava a conta como paga, e "o que eu fiz ontem?" mostrava hoje.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const AGORA = new Date(2026, 11, 23, 10); // quarta-feira, 23/12/2026, 10:00
const puro = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
const tar = (id, titulo, data, hora = null, extra = {}) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);
const TAREFAS = [
  tar('den1', 'Dentista', '2026-05-05', '09:00', { feito: true }), tar('den0', 'Dentista', '2026-11-03', '09:00', { feito: true }),
  tar('show0', 'Show no Clube do Sol', '2026-11-28', '21:00', { feito: true }), tar('torra', 'Torra lote Catuaí', '2026-12-10', '14:00', { feito: true }),
  tar('ens0', 'Ensaio com o trio', '2026-12-17', '19:00', { feito: true }), tar('luz', 'Pagar conta de luz', '2026-12-20'),
  tar('reu0', 'Reunião com Paulo', '2026-12-22', '10:00', { fim: '11:30', feito: true }), tar('zab', 'Aula de zabumba', '2026-12-23', '19:00'),
  tar('ens', 'Ensaio com o trio', '2026-12-24', '19:00', { fim: '21:00', onde: 'Casa Verde' }), tar('alm', 'Almoço com a família', '2026-12-25', '12:30'),
  tar('reu', 'Reunião com Paulo', '2026-12-28', '10:00', { fim: '11:30' }), tar('ofi', 'Levar o carro na oficina', '2026-12-29', '09:00'),
  tar('den', 'Dentista', '2026-12-29', '15:00', { onde: 'Rua do Futuro, 120' }), tar('show', 'Show no Clube do Sol', '2026-12-31', '22:00', { onde: 'Clube do Sol' }),
  tar('vac', 'Vacina do cachorro', '2027-01-12', '10:00'), tar('lixo', 'Ensaio velho', '2026-12-24', '08:00', { apagadoEm: 5 }),
];
const LISTAS = [
  { id: 'fe', nome: 'Feira', itens: [{ id: 'a', texto: 'Arroz', feito: false }, { id: 'b', texto: 'Café', feito: true }, { id: 'c', texto: 'Leite', feito: false }], vinculos: [], criadaEm: 1, mudadaEm: 1 },
  { id: 'ma', nome: 'Mala de viagem', itens: [{ id: 'm', texto: 'Chinelo', feito: false }], vinculos: [], criadaEm: 1, mudadaEm: 1 },
];
const CTX = { tarefas: TAREFAS, listas: LISTAS, agora: AGORA, cats: [] };
const pede = (f, o) => puro(N.entenderPedido(f, Object.assign({}, CTX, o)));
const responde = (f, o) => { const p = pede(f, o); return puro(N.respostaDaPergunta(p, Object.assign({}, CTX, o))); };
const SO_LE = /^(?:agenda|achar|feriados|temNaLista|estado|horas|naoSei|proximo|atrasados|verLista|tempo|saida|planejar|carga|compara|cabe|entre|conflitos|quantos|seSair)$/;

// [a pergunta, o título da resposta, a linha de baixo (se importa), a fala (se diz mais do que o título)]
const RESPOSTAS = [
  // o dia e o período
  ['o que eu tenho amanhã?', 'Amanhã: 1 compromisso'], ['tenho alguma coisa sexta à noite?', 'Sexta, 25 de dezembro à noite: nada marcado'],
  ['agenda de janeiro', 'Janeiro de 2027: 1 compromisso'], ['o que tenho em janeiro?', 'Janeiro de 2027: 1 compromisso'], ['o que tenho até sexta', 'Até sexta, 25 de dezembro: 3 compromissos'],
  ['agenda dos próximos 10 dias', 'Próximos 10 dias: 7 compromissos'], ['qual é minha agenda de amanhã', 'Amanhã: 1 compromisso'], ['será que eu tenho alguma coisa amanhã', 'Amanhã: 1 compromisso'],
  // o que passou: entram os feitos
  ['o que eu fiz ontem?', 'Ontem: 1 compromisso, feito'], ['o que eu tinha ontem?', 'Ontem: 1 compromisso, feito'], ['o que eu fiz na semana passada?', 'Semana passada: 2 compromissos, 1 feito'],
  ['o que eu fiz em novembro?', 'Novembro: 2 compromissos, todos feitos'], ['o que eu fiz dia 17?', 'Quinta, 17 de dezembro: 1 compromisso, feito'], ['como foi minha semana passada', 'Semana passada: 2 compromissos, 1 feito'],
  ['o que eu fiz nos últimos 5 dias', 'Últimos 5 dias: 2 compromissos, 1 feito'], ['o que aconteceu no sábado passado', 'Sábado, 19 de dezembro: nada marcado'],
  // o primeiro e o último
  ['qual o primeiro compromisso de amanhã?', 'Amanhã: o primeiro é Ensaio com o trio, das 19:00 às 21:00.'], ['que horas eu começo na terça?', 'Terça, 29 de dezembro: o primeiro é Levar o carro na oficina, às 09:00.'],
  ['que horas eu termino hoje', 'Hoje: o último é Aula de zabumba, às 19:00.'], ['até que horas eu tenho compromisso amanhã', 'Amanhã: o último é Ensaio com o trio, das 19:00 às 21:00.'],
  // um compromisso
  ['quando é o próximo ensaio?', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.', 'Onde: Casa Verde'], ['próximo ensaio', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'], ['quando é que eu tenho ensaio', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'],
  ['o ensaio é que horas', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'], ['me lembra que horas é o almoço de sexta', 'Almoço com a família: sexta, 25 de dezembro, às 12:30.'], ['que dia eu tenho que ir ao dentista', 'Dentista: terça, 29 de dezembro, às 15:00.'],
  ['quando que eu levo o carro na oficina', 'Levar o carro na oficina: terça, 29 de dezembro, às 09:00.'], ['quando eu vejo o Paulo', 'Reunião com Paulo: segunda, 28 de dezembro, das 10:00 às 11:30.'], ['quando é a viagem?', 'Não achei “viagem” na agenda.'],
  ['quando vence a conta de luz?', 'Pagar conta de luz foi domingo, 20 de dezembro.', 'Faz 3 dias. Ainda está em aberto.'], ['a reunião com o Paulo foi cancelada?', 'Reunião com Paulo: segunda, 28 de dezembro, das 10:00 às 11:30.'],
  // quanto falta, há quanto tempo, a última vez
  ['quanto falta pro show?', 'Faltam 8 dias.', 'Onde: Clube do Sol', 'Faltam 8 dias: Show no Clube do Sol, quinta, 31 de dezembro, às 22:00.'], ['quantos dias faltam pro show?', 'Faltam 8 dias.'],
  ['quanto falta pra aula de zabumba?', 'Faltam 9 h.', null, 'Faltam 9 h: Aula de zabumba, hoje, às 19:00.'], ['daqui a quanto tempo é o ensaio', 'Falta 1 dia.', null, 'Falta 1 dia: Ensaio com o trio, amanhã, das 19:00 às 21:00.'],
  ['quando foi a última vez que fui ao dentista?', 'Dentista foi terça, 3 de novembro, às 09:00.', 'Faz 50 dias.'], ['último ensaio', 'Ensaio com o trio foi quinta, 17 de dezembro, às 19:00.', 'Faz 6 dias.'], ['qual foi o último show', 'Show no Clube do Sol foi sábado, 28 de novembro, às 21:00.'],
  ['faz quanto tempo que eu fui no dentista?', 'Faz 50 dias.', null, 'Faz 50 dias: Dentista, terça, 3 de novembro, às 09:00.'], ['quando eu fui ao dentista pela última vez', 'Dentista foi terça, 3 de novembro, às 09:00.'], ['quando foi a vacina do cachorro?', 'Ainda não foi. Vacina do cachorro: terça, 12 de janeiro de 2027, às 10:00.'],
  // o término, a duração, o lugar, com quem
  ['a que horas termina a reunião com o Paulo?', 'Termina às 11:30.', null, 'Reunião com Paulo termina às 11:30.'], ['quanto tempo dura a reunião com o Paulo?', 'Dura 1 h 30.', 'Das 10:00 às 11:30.', 'Reunião com Paulo dura 1 h 30, das 10:00 às 11:30.'], ['que horas acaba o dentista', 'Não tem término marcado.', null, 'Dentista não tem término marcado. É terça, 29 de dezembro, às 15:00.'],
  ['onde é o ensaio?', 'Casa Verde', null, 'Ensaio com o trio: Casa Verde.'], ['qual o endereço do dentista?', 'Rua do Futuro, 120', null, 'Dentista: Rua do Futuro, 120.'], ['onde é a aula de zabumba', 'Não tem lugar marcado.', null, 'Aula de zabumba não tem lugar marcado. É hoje, às 19:00.'],
  ['com quem é a reunião de segunda?', 'Reunião com Paulo: segunda, 28 de dezembro, das 10:00 às 11:30.'], ['quem é que vai no almoço', 'Almoço com a família: sexta, 25 de dezembro, às 12:30.'], ['o dentista é com quem?', 'Não está escrito com quem.', null, 'Em Dentista não está escrito com quem.'],
  // quantos, e se tem
  ['eu tenho ensaio essa semana?', 'Próximos 7 dias: Ensaio com o trio, amanhã, das 19:00 às 21:00.'], ['quantas reuniões eu tenho semana que vem', 'Semana que vem: Reunião com Paulo, segunda, 28 de dezembro, das 10:00 às 11:30.'],
  ['tem show no fim de semana?', 'Fim de semana: não achei “show”.', 'O próximo é quinta, 31 de dezembro, às 22:00.'], ['o que eu tenho com o Paulo', 'Daqui em diante: Reunião com Paulo, segunda, 28 de dezembro, das 10:00 às 11:30.'],
  // a hora
  ['tenho algo às 19h amanhã?', 'Sim: amanhã, às 19:00, tem Ensaio com o trio, das 19:00 às 21:00.'], ['estou livre sexta às 15h?', 'Sim: sexta, 25 de dezembro, às 15:00, está livre.'], ['eu tô livre dia 28 às 10 horas', 'Não: segunda, 28 de dezembro, às 10:00, tem Reunião com Paulo, das 10:00 às 11:30.'],
  ['estou livre dia 29 às 14h30?', 'Terça, 29 de dezembro, às 14:30, está livre, mas às 15:00 tem Dentista.'], ['quando eu posso marcar uma reunião de 2 horas?', 'Onde cabem 2 h'], ['tenho tempo pra uma reunião de uma hora na segunda', 'Cabe: segunda, 28 de dezembro, das 08:00 às 10:00 ou das 11:30 às 20:00.'],
  // o calendário
  ['que dia é hoje?', 'Hoje é quarta, 23 de dezembro.', '1 compromisso.'], ['que dia da semana é 15 de janeiro?', '15 de janeiro de 2027 é sexta.', 'Nada marcado.'], ['dia 31 cai em que dia da semana', '31 de dezembro é quinta.'], ['amanhã é que dia', 'Amanhã é quinta, 24 de dezembro.'],
  ['que horas são?', 'Agora são 10:00.'], ['que dia cai o Natal?', 'Natal é sexta, 25 de dezembro.', 'Faltam 2 dias.'], ['quando é o carnaval?', 'Carnaval é segunda e terça, 8 e 9 de fevereiro de 2027.'], ['quando é o carnaval de 2028', 'Carnaval é segunda e terça, 28 e 29 de fevereiro de 2028.'],
  ['tem feriado semana que vem?', 'Semana que vem: Ano-Novo, sexta, 1 de janeiro de 2027.'], ['amanhã é feriado?', 'Amanhã não é feriado.', 'O próximo é Natal, sexta, 25 de dezembro.'], ['sexta é feriado?', 'Sexta, 25 de dezembro é feriado: Natal.'], ['tem feriado em agosto?', 'Agosto de 2027: nenhum feriado.'],
  // as listas
  ['tem leite na lista?', 'Sim: leite está na lista Feira.'], ['o chinelo tá na lista', 'Sim: chinelo está na lista Mala de viagem.'], ['tem macarrão na lista?', 'Não: macarrão não está em nenhuma lista.'], ['falta leite?', 'Sim: leite está na lista Feira.'],
  ['já comprei o leite?', 'Ainda não: leite continua na lista Feira.'], ['já comprei o café?', 'Sim: café está nos prontos da lista Feira.'], ['tem leite e macarrão na lista?', 'Leite está na lista Feira. Macarrão não está em nenhuma lista.'],
  // o estado
  ['já paguei a conta de luz?', 'Ainda não: está em aberto.', null, 'Ainda não: Pagar conta de luz está em aberto.'], ['eu já fiz a torra do Catuaí?', 'Sim: está feito.', null, 'Sim: Torra lote Catuaí está feito.'], ['a conta de luz foi paga?', 'Ainda não: está em aberto.'], ['já paguei o aluguel?', 'Não achei “aluguel” na agenda.'],
  // o que ele não sabe
  ['quem ganhou o jogo?', 'Isso eu não sei responder. Não marquei nada.'], ['vai chover amanhã', 'Isso eu não sei responder. Não marquei nada.'], ['quanto custa a passagem?', 'Isso eu não sei responder. Não marquei nada.'], ['o que é cupping', 'Isso eu não sei responder. Não marquei nada.'],
];

test('cada pergunta tem a sua resposta', () => {
  for (const [f, titulo, nota, fala] of RESPOSTAS) {
    const r = responde(f);
    assert.equal(r.titulo, titulo, f);
    if (nota) assert.equal(r.nota, nota, f);
    if (fala) { assert.equal(r.fala, fala, f); assert.equal(r.dias[0].itens.length, 1, f + ': a linha diz de qual compromisso é a resposta'); }
    assert.ok(r.fala && !/undefined|null|NaN/.test(r.fala + r.titulo + r.nota), f + ': ' + r.fala);
  }
});

test('uma pergunta nunca marca nem muda nada, mesmo com a agenda e as listas vazias', () => {
  const antes = JSON.stringify([TAREFAS, LISTAS]);
  for (const [f] of RESPOSTAS) for (const o of [{}, { tarefas: [], listas: [] }]) {
    const com = f.replace(/\?$/, '') + '?', p = pede(com, o);
    assert.match(p.tipo, SO_LE, com + (o.tarefas ? ' (agenda vazia)' : ''));
    assert.ok(responde(com, o).titulo || /^(?:proximo|atrasados|verLista)$/.test(p.tipo), com);
  }
  assert.equal(JSON.stringify([TAREFAS, LISTAS]), antes, 'responder não mexe na agenda nem nas listas');
});

test('o que é para marcar, pôr na lista ou dar como feito continua sendo', () => {
  const novo = {
    'tem ensaio quinta às 19h': ['Ensaio', '2026-12-24', '19:00'], 'tenho dentista sexta às 10': ['Dentista', '2026-12-25', '10:00'], 'último ensaio do ano dia 30 às 19h': ['Último ensaio do ano', '2026-12-30', '19:00'],
    'próximo ensaio é dia 30 às 19h': ['Próximo ensaio', '2026-12-30', '19:00'], 'mostra de cinema sexta às 19h': ['Mostra de cinema', '2026-12-25', '19:00'], 'feriado na sexta viajar pra praia': ['Viagem de feriado para praia', '2026-12-25', null],
    'marca dentista amanhã às 10?': ['Dentista', '2026-12-24', '10:00'], 'dentista amanhã às 10?': ['Dentista', '2026-12-24', '10:00'], 'pode marcar dentista amanhã às 10?': ['Dentista', '2026-12-24', '10:00'], 'posso marcar dentista quinta às 15h?': ['Dentista', '2026-12-24', '15:00'],
    'perguntar quando chega a encomenda': ['Perguntar quando chega a encomenda', null, null], 'ver que dia o Paulo pode': ['Ver que dia o Paulo pode', null, null], 'como foi combinado reunião quinta às 14h': ['Reunião', '2026-12-24', '14:00'],
    'o que eu tenho que fazer amanhã é ligar pro banco': ['Ligar para banco', '2026-12-24', null], 'quando for dez horas me lembra de tomar o remédio': ['Tomar remédio', '2026-12-24', '10:00'],
    'quando for 20h ligar pra Ana': ['Ligar para Ana', '2026-12-23', '20:00'], 'quando der ligar pra Ana': ['Ligar para Ana', null, null], 'quando a Ana chegar, ligar pro banco': ['Ligar para banco', null, null], 'quando eu chegar em casa ligar pro Carlos': ['Ligar para Carlos', null, null],
    'já marquei o dentista pra sexta às 10': ['Dentista', '2026-12-25', '10:00'],
  };
  for (const [f, quer] of Object.entries(novo)) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo, p.data, p.hora], ['compromisso', ...quer], f); }
  const outros = { 'já paguei a conta de luz': 'feito', 'já levei o carro na oficina': 'feito', 'a conta de luz foi paga': 'feito', 'comprei o leite': 'riscar', 'acabou o café': 'lista', 'falta leite': 'lista', 'tem que comprar leite': 'lista', 'a reunião com o Paulo ficou pra sexta': 'mover' };
  for (const [f, tipo] of Object.entries(outros)) assert.equal(pede(f).tipo, tipo, f);
});

test('"quando é" mostra os que ainda vêm; o que já passou só aparece na pergunta sobre o que passou', () => {
  const ids = (f) => responde(f).dias[0].itens.map((t) => t.id);
  assert.deepEqual([ids('quando é o ensaio?'), ids('quando foi o ensaio?'), ids('quando é a reunião com o Paulo?')], [['ens'], ['ens0'], ['reu']]);
});

test('a que não tem resposta tem saída: "Marcar assim mesmo"', () => {
  const p = pede('o Paulo vem jantar amanhã?');
  assert.equal(p.tipo, 'naoSei');
  assert.deepEqual(responde('o Paulo vem jantar amanhã?').acoes, [{ tipo: 'assim', rotulo: 'Marcar assim mesmo', texto: 'o Paulo vem jantar amanhã?' }]);
  const q = pede(p.texto, { semPergunta: true });
  assert.deepEqual([q.tipo, q.data], ['compromisso', '2026-12-24']);
});

test('o que passou leva o círculo de feito; o que falta, o botão que resolve', () => {
  assert.deepEqual(responde('o que eu fiz na semana passada?').dias.map((d) => [d.rotulo, d.marcar, d.itens.map((t) => t.id)]), [['Quinta, 17 de dezembro', true, ['ens0']], ['Domingo, 20 de dezembro', true, ['luz']]]);
  assert.equal(responde('o que eu tenho amanhã?').dias[0].marcar, false);
  const acao = (f) => responde(f).acoes.map((a) => [a.tipo, a.rotulo, a.id || a.data || null]);
  assert.deepEqual(acao('já paguei a conta de luz?'), [['feito', 'Já fiz', 'luz']]);
  assert.deepEqual(acao('quando vence a conta de luz?'), [['feito', 'Já fiz', 'luz']]);
  assert.deepEqual(acao('eu já fiz a torra do Catuaí?'), []);
  assert.deepEqual(acao('tem macarrão na lista?'), [['por', 'Pôr na lista Feira', 'fe']]);
  assert.deepEqual(acao('estou livre sexta às 15h?'), [['marcar', 'Marcar às 15:00', '2026-12-25']]);
  const quebrada = responde('cabe uma hora livre hoje?', { tarefas: [tar('cur', 'Curso', '2026-12-23', '08:00', { fim: '13:05' })] });
  assert.deepEqual([quebrada.acoes[0].rotulo, quebrada.acoes[0].hora, quebrada.acoes[0].fim], ['Marcar às 13:15', '13:15', '14:15'], 'livre desde as 13:05: a hora oferecida é redonda');
  assert.deepEqual(acao('quando é a viagem de sexta?'), [['marcar', 'Marcar', '2026-12-25']], 'o dia perguntado vai no botão');
  assert.deepEqual(responde('quando eu posso marcar uma reunião de 2 horas?').dias.map((d) => d.livres[0]), [['10:00', '19:00'], ['08:00', '19:00'], ['08:00', '12:30'], ['08:00', '20:00']]);
});

test('a hora de agora conta: o de hoje que já passou não é o próximo, e o que ainda vem não é o último', () => {
  const hoje = [tar('cedo', 'Corrida', '2026-12-23', '06:00'), tar('noite', 'Corrida', '2026-12-23', '18:00'), tar('ont', 'Corrida', '2026-12-21', '06:00', { feito: true })], o = { tarefas: hoje };
  assert.deepEqual([pede('quando é a próxima corrida?', o).itens[0], pede('quando é a corrida?', o).itens[0], pede('quando foi a última corrida?', o).itens[0]], ['noite', 'noite', 'cedo']);
  assert.equal(responde('quando foi a última corrida?', o).titulo, 'Corrida foi hoje, às 06:00.');
  const so = { tarefas: [hoje[2]] };
  assert.deepEqual([responde('quando é a próxima corrida?', so).titulo, responde('quando é a próxima corrida?', so).nota], ['Corrida foi segunda, 21 de dezembro, às 06:00.', 'Daqui em diante não há outro marcado.']);
  // o que está acontecendo não terminou
  const agora = { tarefas: [tar('ja', 'Reunião geral', '2026-12-23', '09:30', { fim: '11:00' })] };
  assert.equal(responde('quanto falta pra reunião geral?', agora).titulo, 'É agora, até 11:00.');
});

test('o dia que tem nome: é a data dele, e o que ele não conhece nunca vira hoje (v44)', () => {
  const ag = { tarefas: [{ id: 'c', titulo: 'Consulta com o cardiologista', data: '2026-12-21', hora: '10:00', cat: 'pessoal' }], listas: [], cats: CATS, agora: new Date(2026, 11, 16, 10, 20), palpite: true };
  const pede = (f) => N.entenderPedido(f, ag);
  for (const [f, data] of [['o que eu tenho no dia das crianças', '2027-10-12'], ['o que eu tenho no dia das mães?', '2027-05-09'], ['tem alguma coisa no dia dos pais', '2027-08-08'], ['estou livre no dia dos namorados', '2027-06-12'], ['o que eu tenho no dia de finados', '2027-11-02'],
    ['o que eu tenho na quarta de cinzas', '2027-02-10'], ['estou de folga no dia de todos os santos', '2027-11-01']]) { const p = pede(f); assert.deepEqual([p.tipo, p.de, p.ate], ['agenda', data, data], f); }
  for (const f of ['o que eu tenho no dia do meu aniversário', 'o que eu tenho no dia do músico?', 'estou livre no dia do meu aniversário']) {
    const p = pede(f), r = N.respostaDaPergunta(p, Object.assign({ comeco: 'dom', periodo: ['07:00', '22:00'] }, ag));
    assert.equal(p.tipo, 'naoSei', f); assert.match(r.titulo, /^Não sei quando é o dia do (?:meu aniversário|músico)\.$/);
  }
  for (const [f, dia] of [['quando é o dia das mães?', 'Dia das Mães é domingo, 9 de maio de 2027.'], ['que dia cai o dia dos pais', 'Dia dos Pais é domingo, 8 de agosto de 2027.']]) assert.equal(N.respostaDaPergunta(pede(f), Object.assign({ comeco: 'dom', periodo: ['07:00', '22:00'] }, ag)).titulo, dia);
  // marcar: a data de quem tem data; de quem não tem, ele pergunta em vez de marcar para hoje
  for (const [f, titulo, data, hora] of [['almoço no dia das mães ao meio-dia', 'Almoço', '2027-05-09', '12:00'], ['marca churrasco no dia dos pais', 'Churrasco', '2027-08-08', null], ['reunião no dia da entrega às dez', 'Reunião no dia da entrega', null, '10:00'], ['comprar presente do dia das mães', 'Comprar presente do dia das mães', null, null]]) {
    const p = pede(f); assert.deepEqual([p.tipo, p.titulo, p.data, p.hora], ['compromisso', titulo, data, hora], f);
  }
  assert.deepEqual([pede('passa a consulta pro dia das crianças').tipo, pede('passa a consulta pro dia das crianças').destinos[0].data], ['mover', '2027-10-12']);
  assert.equal(pede('passa a consulta pro natal').tipo, 'mover', 'a festa também é um destino');
  assert.equal(pede('tenho um jogo sábado').tipo, 'compromisso', 'quem conta o que vai haver está marcando');
});
test('o dia da semana e o fim de semana contados em semanas: até a v43, a pergunta respondia por hoje', () => {
  const periodo = (f) => { const p = pede(f); return [p.tipo, p.de, p.ate]; };
  for (const [f, de, ate] of [
    ['o que eu tenho na sexta daqui a duas semanas', '2027-01-08', '2027-01-08'], ['daqui a duas semanas, na sexta, eu tenho o quê?', '2027-01-08', '2027-01-08'], ['o que tenho no fim de semana daqui a três semanas', '2027-01-16', '2027-01-17'],
    ['daqui a duas semanas tenho alguma coisa no fim de semana?', '2027-01-09', '2027-01-10'], ['o que tenho no outro fim de semana', '2027-01-02', '2027-01-03'], ['como está o fim de semana depois do próximo', '2027-01-02', '2027-01-03'],
    ['o que tem no fim de semana do dia 9 de janeiro', '2027-01-09', '2027-01-10'], ['o que tenho no fim de semana', '2026-12-26', '2026-12-27'], ['o que tenho no fim de semana que vem', '2026-12-26', '2026-12-27'], ['o que tenho daqui a três semanas', '2027-01-13', '2027-01-13'],
  ]) assert.deepEqual(periodo(f), ['agenda', de, ate], f);
  assert.equal(responde('o que eu tenho na terça daqui a três semanas').titulo, 'Terça, 12 de janeiro de 2027: 1 compromisso');
  // e quem marca ou passa cai no mesmo dia; "pra" continua sendo mudança, e o fim de semana com data não é nome
  const den = [tar('den', 'Dentista', '2026-12-29', '15:00')];
  for (const [f, data] of [['passa o dentista pra sexta daqui a duas semanas', '2027-01-08'], ['passa o dentista pra semana que vem na quinta', '2026-12-31'], ['passa o dentista pro outro sábado', '2027-01-02']]) {
    const p = pede(f, { tarefas: den });
    assert.deepEqual([p.tipo, p.itens, p.destinos && p.destinos[0].data], ['mover', ['den'], data], f);
  }
  for (const [f, titulo, data] of [['churrasco no fim de semana daqui a três semanas', 'Churrasco', '2027-01-16'], ['marca churrasco no fim de semana do dia 9 de janeiro', 'Churrasco', '2027-01-09'], ['ensaio daqui a duas semanas na quinta às 19h', 'Ensaio', '2027-01-07']]) {
    const p = pede(f);
    assert.deepEqual([p.tipo, p.titulo, p.data], ['compromisso', titulo, data], f);
  }
});
test('de uma série, todos os do período são contados; "não rolou" não é feito', () => {
  const serie = ['24', '26', '28', '30'].map((d) => tar('s' + d, 'Treino', '2026-12-' + d, '06:00', { serie: { id: 'x' } })), o = { tarefas: serie.concat(tar('n', 'Aula', '2026-12-22', '08:00', { estado: 'naoRolou' })) };
  const r = responde('quantos treinos eu tenho esse mês?', o);
  assert.deepEqual([r.titulo, r.dias[0].itens.length, r.dias[0].comDia], ['Este mês: 4 com “treinos” no nome.', 4, true]);
  assert.equal(responde('o que eu fiz ontem?', o).titulo, 'Ontem: nada marcado');
});

test('no meio de uma conversa, a pergunta nova é respondida, e a resposta ao que está na mesa continua valendo', () => {
  const op = Object.assign({ etapa: 'confirmacao', rascunho: { titulo: 'Corte de cabelo', data: '2026-12-26', hora: '09:00' } }, CTX), le = (f) => puro(N.lerResposta(f, op));
  for (const [f, tipo] of [['quantas horas livres eu tenho amanhã?', 'tempo'], ['a que horas eu tenho que sair pro show?', 'saida'], ['quanto falta pro show?', 'achar'], ['tem feriado semana que vem?', 'feriados'], ['que horas eu termino hoje?', 'agenda'], ['tem leite na lista?', 'temNaLista'], ['já paguei a conta de luz?', 'estado'], ['faz quanto tempo que eu fui no dentista', 'achar']]) {
    const r = le(f);
    assert.deepEqual([r.tipo, r.pedido && r.pedido.tipo], ['pergunta', tipo], f);
  }
  assert.equal(le('pode marcar').tipo, 'confirmar');
  assert.equal(le('não, às dez').tipo, 'corrigir');
  assert.notEqual(le('quem ganhou o jogo?').tipo, 'confirmar', 'a pergunta sem resposta não é um sim');
});

// 45 perguntas escritas antes do código e medidas uma vez só, no fim da rodada: 6 certas na v31, 38 na v32. As que faltaram, e parecidas com elas.
test('as que a medição às cegas pegou: "em que lugar", "faltam quantos dias pro Carnaval", "tá livre dia 30?", "posso marcar algo sexta?"', () => {
  for (const [f, titulo] of [
    ['em que lugar vai ser o ensaio?', 'Casa Verde'], ['em qual horário é o ensaio?', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'], ['que horário é o dentista', 'Dentista: terça, 29 de dezembro, às 15:00.'],
    ['quantos dias faltam pro carnaval?', 'Faltam 47 dias.'], ['faltam quantos dias pro réveillon?', 'Faltam 8 dias.'], ['quanto falta para o natal?', 'Faltam 2 dias.'], ['quanto falta pra amanhã?', 'Falta 1 dia.'],
    ['qual foi o último show que eu fiz?', 'Show no Clube do Sol foi sábado, 28 de novembro, às 21:00.'], ['qual foi a última torra que a gente fez?', 'Torra lote Catuaí foi quinta, 10 de dezembro, às 14:00.'],
    ['tá livre dia 30 de tarde?', 'Sim: quarta, 30 de dezembro à tarde está livre, das 12:00 às 18:00.'], ['está livre amanhã?', 'Sim: amanhã tem 1 espaço livre, das 08:00 às 19:00.'], // v38: a pergunta de sim ou não tem a resposta no título
    ['amanhã às 15h tá livre', 'Sim: amanhã, às 15:00, está livre.'], ['amanhã às 20h tá livre?', 'Não: amanhã, às 20:00, tem Ensaio com o trio, das 19:00 às 21:00.'],
    ['posso marcar algo sexta de manhã?', 'Sexta, 25 de dezembro de manhã: seus horários livres'], ['dá pra marcar alguma coisa amanhã às 20h?', 'Não: amanhã, às 20:00, tem Ensaio com o trio, das 19:00 às 21:00.'], ['posso marcar mais alguma coisa às 9h?', 'Sim: amanhã, às 09:00, está livre.'], ['tem como marcar outra coisa hoje', 'Hoje: seus horários livres'],
  ]) { assert.match(pede(f).tipo, SO_LE, f); assert.equal(responde(f).titulo, titulo, f); }
  assert.equal(responde('quantos dias faltam pro carnaval?').fala, 'Faltam 47 dias. 8 de fevereiro de 2027 é segunda. Carnaval.');
  // de outra pessoa ou de outra coisa, ele não sabe
  for (const f of ['o João está livre amanhã?', 'a sala está livre amanhã?']) assert.equal(pede(f).tipo, 'naoSei', f);
  // com o nome do que é, continua um pedido (e o secretário confere antes de marcar)
  for (const f of ['posso marcar uma reunião sexta às 15h?', 'dá pra marcar uma reunião sexta às 15h?', 'pode marcar uma reunião sexta às 15h?']) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo, p.data, p.hora], ['compromisso', 'Reunião', '2026-12-25', '15:00'], f); }
});

// Medido em 24/12/2026 com frases escritas antes de olhar o código: de 45 perguntas com verbo no meio, 39 viravam compromisso na v31. O “?” agora vale
// pelo que ele é; continua pedido o que manda ("marca…?", "muda…?"), o nome sem verbo ("dentista amanhã às 10?"), o "pode ser?" no fim e o convite.
const COM_INTERROGACAO = [
  ['o ensaio foi remarcado?', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'], ['será que o dentista ainda tá marcado?', 'Dentista: terça, 29 de dezembro, às 15:00.'],
  ['aquela reunião com o Paulo ainda tá valendo?', 'Reunião com Paulo: segunda, 28 de dezembro, das 10:00 às 11:30.'], ['o Paulo confirmou a reunião?', 'Reunião com Paulo: segunda, 28 de dezembro, das 10:00 às 11:30.'],
  ['preciso confirmar a vacina?', 'Vacina do cachorro: terça, 12 de janeiro de 2027, às 10:00.'], ['eu já fui na oficina?', 'Ainda não: está em aberto.'],
  ['o ensaio acabou?', 'Ensaio com o trio: amanhã, das 19:00 às 21:00.'], ['já passou o dentista?', 'Ainda não foi. Dentista: terça, 29 de dezembro, às 15:00.'],
  ['a conta de luz venceu?', 'Pagar conta de luz foi domingo, 20 de dezembro.'], ['o show vai até que horas?', 'Show no Clube do Sol: quinta, 31 de dezembro, às 22:00.'], ['falta quanto tempo pro show?', 'Faltam 8 dias.'],
  // v38: "tá cheia?" pede uma resposta, e não só a lista; ela vem com os números de onde saiu
  ['essa semana tá cheia?', 'Não: nos próximos 7 dias, 6 compromissos e 7 h 30 ocupadas.'], ['tá muito corrido amanhã?', 'Não: amanhã está tranquilo, com 1 compromisso, 2 h ocupadas.'], ['tá tudo certo pra amanhã?', 'Amanhã: 1 compromisso'], ['hoje eu tenho que fazer mais o quê?', 'Hoje: 1 compromisso'],
  ['sexta é dia 25?', 'Sexta, 25 de dezembro: 1 compromisso'], ['o que vem depois da reunião?', 'Depois de Reunião com Paulo: mais nada na segunda, dia 28.'] /* v44: diz o que há depois dela, e não só a lista do dia */, ['o que eu preciso fazer amanhã?', 'Amanhã: 1 compromisso'],
  ['posso ir ao cinema sábado às 20h?', 'Sim: sábado, 26 de dezembro, às 20:00, está livre.'], ['dá pra viajar sexta?', 'Sexta, 25 de dezembro: 2 espaços livres, o maior de 6 h 30.'], ['que dia eu tô mais tranquilo?', 'Sábado, 26 de dezembro, e domingo, 27 de dezembro: nada marcado.'],
  ['a gente ficou de almoçar com quem na sexta?', 'Almoço com a família: sexta, 25 de dezembro, às 12:30.'], // v38: "almoçar" acha o almoço; até a v37 a resposta era "não sei"
  ['o arroz acabou?', 'Sim: arroz está na lista Feira.'],
];
const SEM_RESPOSTA = ['dá pra eu ir na oficina e no dentista no mesmo dia?', 'será que chove no dia do show?', 'o que eu preciso levar no dentista?', 'por que você não me avisou do ensaio?',
  'isso que eu falei ficou salvo?', 'você tá me ouvindo?', 'vai chover amanhã?', 'quanto custa o dentista?', 'o Paulo gosta de café?', 'eu posso faltar no ensaio?', 'vale a pena marcar o dentista cedo?', 'eu marquei duas vezes o dentista?',
  'consegue me passar o horário do dentista?', 'você marca o quê?', 'você passou o show pra que horas?'];
test('com o “?”, é pergunta: responde o que sabe, diz que não sabe o resto, e nunca marca', () => {
  for (const [f, titulo] of COM_INTERROGACAO) assert.equal(responde(f).titulo, titulo, f);
  for (const f of SEM_RESPOSTA) assert.equal(pede(f).tipo, 'naoSei', f);
});
test('o “?” que continua um pedido: o que manda, o nome sem verbo, o "pode ser?" e o convite', () => {
  const tipo = (f) => { const p = pede(f); return p.tipo + (p.data ? ' ' + p.data : '') + (p.hora ? ' ' + p.hora : '') + (p.itens && p.destinos ? ' ' + p.itens[0] + ' ' + p.destinos[0].data + ' ' + p.destinos[0].hora : ''); };
  for (const [f, quer] of [
    ['dentista amanhã às 10?', 'compromisso 2026-12-24 10:00'], ['dentista amanhã às 10, pode ser?', 'compromisso 2026-12-24 10:00'], ['vamos ao cinema sábado às 20h?', 'compromisso 2026-12-26 20:00'],
    ['você marca dentista quinta às 10?', 'compromisso 2026-12-24 10:00'], ['dá pra marcar vacina quinta às 10?', 'compromisso 2026-12-24 10:00'], ['você me lembra de pagar a água amanhã?', 'compromisso 2026-12-24'],
    ['dá pra mudar o dentista pra sexta?', 'mover den 2026-12-25 15:00'], ['você muda o dentista pra sexta?', 'mover den 2026-12-25 15:00'], ['consegue mudar o dentista pra sexta?', 'mover den 2026-12-25 15:00'],
    ['tem como passar a reunião pras 9?', 'mover reu 2026-12-28 09:00'], ['você passa a reunião pras 14?', 'mover reu 2026-12-28 14:00'],
  ]) assert.equal(tipo(f), quer, f);
  assert.deepEqual(['dá pra desmarcar o ensaio?', 'você apaga o ensaio?', 'bota feijão na lista?', 'dá pra botar feijão na lista?'].map((f) => pede(f).tipo), ['desmarcar', 'desmarcar', 'lista', 'lista']);
});
test('sem o “?”, só vira resposta o que fala do que está na agenda; o resto continua como era', () => {
  assert.equal(responde('já passou o dentista').titulo, 'Ainda não foi. Dentista: terça, 29 de dezembro, às 15:00.');
  assert.deepEqual([pede('já foi paga a conta de luz').tipo, pede('eu não tenho um ensaio amanhã').tipo, pede('já acabou o café').tipo], ['feito', 'desmarcar', 'lista']);
});
test('as listas: todas, uma pelo nome, e a que não existe', () => {
  for (const f of ['cadê minhas listas?', 'quais listas eu tenho?', 'mostra minhas listas', 'minhas listas']) { const p = pede(f); assert.deepEqual([p.tipo, p.todas], ['verLista', true], f); }
  for (const f of ['cadê a lista da feira?', 'onde tá a lista da feira?', 'a lista da feira tá pronta?']) { const p = pede(f); assert.deepEqual([p.tipo, p.id], ['verLista', 'fe'], f); }
  for (const f of ['cadê a lista do mercado?', 'a lista do mercado tá pronta?']) { const p = pede(f); assert.deepEqual([p.tipo, p.nome, p.onde], ['naoAchei', 'mercado', 'nas suas listas'], f); }
  assert.deepEqual([pede('minhas listas', { listas: LISTAS.slice(0, 1) }).id, pede('teve alguma coisa que eu deixei passar?').tipo], ['fe', 'atrasados']);
});

// ---- v36: o tempo, a saída e o que espera um horário. As frases foram escritas antes do código; na segunda leva, 27 das 36 foram entendidas de primeira.
const CATS = [['pessoal', 'Pessoal'], ['torra', 'Torrefação'], ['forro', 'Forró'], ['saude', 'Saúde']].map(([id, nome]) => ({ id, nome, cor: '#5bb8bd' }));
const SEMANA = [ // a semana do calendário: de domingo, 20, a sábado, 26 de dezembro. Hoje é quarta, 23, às 10:00
  tar('m1', 'Musculação', '2026-12-21', '06:30', { fim: '07:30', cat: 'saude', feito: true }), tar('m2', 'Musculação', '2026-12-23', '06:30', { fim: '07:30', cat: 'saude' }), tar('m3', 'Musculação', '2026-12-25', '06:30', { fim: '07:30', cat: 'saude' }),
  tar('m4', 'Musculação', '2026-12-22', '06:30', { fim: '07:30', cat: 'saude', estado: 'naoRolou' }), tar('m5', 'Musculação', '2026-12-28', '06:30', { fim: '08:00', cat: 'saude' }), tar('m0', 'Musculação', '2026-12-02', '06:30', { fim: '07:30', cat: 'saude', feito: true }),
  tar('t1', 'Torra do Catuaí', '2026-12-23', '14:00', { fim: '16:00', cat: 'torra' }), tar('t2', 'Torra do Bourbon', '2026-12-23', '15:00', { fim: '17:00', cat: 'torra' }), tar('t3', 'Pedir sacaria', '2026-12-24', null, { cat: 'torra' }), tar('t4', 'Visita do técnico do torrador', '2026-12-24', '09:00', { fim: '10:00', cat: 'pessoal' }),
  tar('d1', 'Dentista', '2026-12-24', '15:00', { fim: '16:00', cat: 'saude', onde: 'Rua do Futuro, 120', ida: 40 }), tar('v1', 'Voo para o Sul', '2026-12-26', '00:30', { ida: 90 }), tar('e1', 'Ensaio com o trio', '2026-12-26', '19:00', { cat: 'forro', onde: 'Casa Verde' }),
];
const conta = (f, o) => { const c = Object.assign({ tarefas: SEMANA, cats: CATS }, o), r = responde(f, c); return [r.titulo, r.nota]; };

test('quanto tempo: soma o que está na agenda, com as contas da Rotina', () => {
  const casos = {
    'quantas horas de musculação eu tenho essa semana?': ['Esta semana: 3 h de musculação.', '3 compromissos: 1 h marcada como feita e 1 h sem resposta.'], // o que não rolou fica de fora
    'eu tenho quantas horas de musculação semana que vem': ['Semana que vem: 1 h 30 de musculação.', '1 compromisso.'], 'quantas horas de musculação eu fiz esse mês': ['Este mês: 5 h 30 de musculação.', '5 compromissos: 2 h marcadas como feitas e 1 h sem resposta.'],
    'quantas horas de torra eu tenho hoje': ['Hoje: 3 h de torra.', '2 compromissos.'], // das 14 às 17: o que coincide não conta duas vezes
    'quanto do meu tempo vai pra torrefação essa semana': ['Esta semana: 3 h em Torrefação.', '2 compromissos. Sem hora, 1 fica fora da soma.'],
    'quantas horas eu treinei essa semana': ['Esta semana: 3 h.', 'Contei Musculação. 3 compromissos: 1 h marcada como feita e 1 h sem resposta.'], // v38: musculação é treino, e o dentista (também Saúde) não entra mais na conta
    'quanto tempo a gente passou ensaiando essa semana': ['Esta semana: 1 h.', '1 compromisso.'], 'soma as horas de torra da semana': ['Esta semana: 3 h de torra.', '2 compromissos.'], 'quantas horas de xadrez essa semana': ['Esta semana: não achei “xadrez”.', ''],
    'quanto tempo eu tenho ocupado hoje': ['Hoje: 4 h com compromisso.', '9 h livres até as 22:00.'], 'quantas horas livres eu tenho amanhã?': ['Amanhã: 12 h 20 livres.', 'Entre 07:00 e 22:00.'], 'quanto tempo livre me sobra hoje': ['Hoje: 9 h livres.', 'De agora até as 22:00.'],
  };
  for (const [f, quer] of Object.entries(casos)) assert.deepEqual(conta(f), quer, f);
});

test('quanto tempo: a semana é a do calendário, e os números são os da Rotina e do resumo do dia', () => {
  const r = N.rotinaDaSemana(SEMANA, '2026-12-20', { cats: CATS, hoje: '2026-12-23', agora: '10:00' }), saude = r.cats.find((c) => c.id === 'saude');
  assert.equal(conta('quantas horas de saúde eu tenho essa semana')[0], 'Esta semana: ' + N.textoDuracao(saude.min) + ' em Saúde.');
  assert.equal(conta('quantas horas livres eu tenho essa semana')[0], 'Esta semana: ' + N.textoDuracao(r.livre) + ' livres.');
  assert.deepEqual([conta('quantas horas de musculação essa semana', { comeco: 'dom' })[0], conta('quantas horas de musculação semana que vem', { comeco: 'seg' })[0]], ['Esta semana: 3 h de musculação.', 'Semana que vem: 1 h 30 de musculação.']);
  const botoes = (f) => responde(f, { tarefas: SEMANA, cats: CATS }).acoes.map((a) => [a.tipo, a.data, a.cat || null]);
  assert.deepEqual([botoes('quantas horas de saúde semana que vem'), botoes('quantas horas de torra eu tenho hoje')], [[['rotina', '2026-12-27', 'saude']], []]);
});

test('a hora de sair: lê a que há, e sem o tempo até lá diz que não sabe', () => {
  const casos = {
    'a que horas eu tenho que sair pro dentista?': ['Sair às 14:20 para Dentista.', 'Amanhã, das 15:00 às 16:00, a 40 min daqui.'], 'preciso sair que horas amanhã': ['Sair às 14:20 para Dentista.', 'Amanhã, das 15:00 às 16:00, a 40 min daqui.'],
    'que horas eu saio pro voo': ['Sair às 23:00 da véspera para Voo para o Sul.', 'Sábado, 26 de dezembro, às 00:30, a 1 h 30 daqui.'],
    'que horas a gente tem que sair pra chegar no ensaio': ['Não sei quanto tempo leva até lá.', 'Ensaio com o trio é sábado, 26 de dezembro, às 19:00. Com o tempo até lá, eu digo a hora de sair e aviso antes dela.'],
    'que horas eu tenho que sair pro teatro': ['Não achei “teatro” com hora marcada.', ''], 'que horas eu tenho que sair domingo': ['Domingo, 27 de dezembro: nada mais com hora marcada.', ''],
  };
  for (const [f, quer] of Object.entries(casos)) assert.deepEqual(conta(f), quer, f);
  assert.deepEqual(responde('que horas eu tenho que sair pro ensaio', { tarefas: SEMANA }).acoes.map((a) => [a.tipo, a.id]), [['ida', 'e1']]);
  assert.deepEqual(pede('que horas eu saio hoje?').ponta, 'ultimo', 'sem dizer para onde, é o fim do dia');
});

test('o que espera um horário, e o que só parece pergunta de tempo', () => {
  for (const f of ['planejar a semana', 'me ajuda a organizar a semana', 'quero organizar meu dia', 'o que está esperando horário?', 'o que ainda tá sem horário', 'quais tarefas estão sem hora', 'abre o planejar', 'arruma um horário pras coisas atrasadas']) assert.equal(pede(f).tipo, 'planejar', f);
  const marca = { 'planejar a semana sexta às 18h': 'Planejar semana', 'planejar a festa de Lia sábado às 10': 'Planejar festa de Lia', 'organizar a despensa sábado': 'Organizar despensa', 'sair pra jantar amanhã às 20h': 'Sair para jantar', 'somar as horas extras da equipe sexta': 'Somar horas extras da equipe', 'treino de 2 horas amanhã às 6': 'Treino' }; // v38: as duas horas saem do título e viram o fim
  for (const [f, titulo] of Object.entries(marca)) assert.deepEqual([pede(f).tipo, pede(f).titulo], ['compromisso', titulo], f);
  assert.deepEqual([pede('treino de 2 horas amanhã às 6').hora, pede('treino de 2 horas amanhã às 6').fim], ['18:00', '20:00']);
  assert.deepEqual(['quantas horas faltam pro show?', 'quanto tempo dura a reunião com o Paulo?', 'faz quanto tempo que eu fui no dentista?', 'quantos ensaios eu tenho esse mês?', 'quando tenho horário livre essa semana?', 'quantas horas são?'].map((f) => pede(f).tipo), ['achar', 'achar', 'achar', 'quantos', 'agenda', 'horas']); // v38: "quantos ensaios" tem conta própria
});
