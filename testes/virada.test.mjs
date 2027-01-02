// A virada do ano e os pedaços do ano (v45): "ano que vem", "a segunda quinzena de janeiro", "depois do carnaval". Até a v44, o que o app não conhecia virava hoje, e a "segunda quinzena" virava uma segunda-feira.
// O relógio é o do dia em que isso apareceu: sábado, 26 de dezembro de 2026, às 15 h. Compromissos de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const plano = (x) => JSON.parse(JSON.stringify(x)), N = carregarNucleo(), AGORA = new Date(2026, 11, 26, 15, 0), CATS = [{ id: 'pessoal', nome: 'Pessoal' }];
const t = (id, titulo, data, hora, fim, x = {}) => ({ id, titulo, data, hora, ...(fim ? { fim } : {}), cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...x });
const TAREFAS = [t('a', 'Almoço de Natal', '2026-12-25', '12:00', '15:00', { feito: true }), t('b', 'Reunião com fornecedor', '2026-12-28', '15:00', '16:00'), t('c', 'Consulta com a dentista', '2026-12-29', '14:00', '14:45'), t('d', 'Ensaio', '2026-12-30', '19:00', '21:00'),
  t('e', 'Festa de Ano-Novo', '2026-12-31', '21:00'), t('f', 'Exame de sangue', '2027-01-04', '07:30', '08:00'), t('g', 'Reunião de equipe', '2027-01-12', '09:00', '10:00')];
const op = (agora = AGORA, tarefas = TAREFAS) => ({ tarefas, listas: [], cats: CATS, agora, palpite: true }), pede = (f, o = op()) => N.entenderPedido(f, o), diz = (f, o = op()) => N.respostaDaPergunta(pede(f, o), o).titulo;

test('a pergunta sobre um pedaço do ano responde por ele, com as datas, e não por hoje', () => {
  for (const [frase, de, ate, rotulo] of [
    ['o que eu tenho ano que vem', '2027-01-01', '2027-12-31', 'Ano que vem'],
    ['como está meu ano que vem', '2027-01-01', '2027-12-31', 'Ano que vem'],
    ['o que eu tenho em 2027', '2027-01-01', '2027-12-31', '2027'],
    ['o que eu tenho o ano todo', '2026-12-26', '2026-12-31', 'Este ano'],
    ['o que eu tenho no primeiro trimestre do ano que vem', '2027-01-01', '2027-03-31', 'De janeiro a março de 2027'],
    ['o que eu tenho de janeiro a março', '2027-01-01', '2027-03-31', 'De janeiro a março de 2027'],
    ['o que eu tenho na primeira semana de janeiro', '2027-01-01', '2027-01-07', 'De 1 a 7 de janeiro de 2027'],
    ['o que eu tenho na primeira quinzena de janeiro', '2027-01-01', '2027-01-15', 'De 1 a 15 de janeiro de 2027'],
    ['o que eu tenho no começo do mês que vem', '2027-01-01', '2027-01-10', 'De 1 a 10 de janeiro de 2027'],
    ['o que eu tenho em meados de fevereiro', '2027-02-11', '2027-02-20', 'De 11 a 20 de fevereiro de 2027'],
    ['o que eu tenho no primeiro fim de semana de janeiro', '2027-01-02', '2027-01-03', 'De 2 a 3 de janeiro de 2027'],
    ['o que eu tenho na última semana do ano', '2026-12-26', '2026-12-31', 'De 26 a 31 de dezembro'],
    ['o que eu tenho até a primeira semana de janeiro', '2026-12-26', '2027-01-07', 'Até quinta, 7 de janeiro de 2027'],
    ['o que eu tenho nos próximos três meses', '2026-12-26', '2027-03-25', 'Próximos 3 meses'],
    ['o que eu tenho na semana do carnaval', '2027-02-08', '2027-02-14', 'De 8 a 14 de fevereiro de 2027'],
    ['o que eu tenho depois do ano novo', '2027-01-02', '2027-02-01', 'De 2 de janeiro a 1 de fevereiro de 2027'],
    ['o que eu tenho antes do carnaval', '2026-12-26', '2027-02-07', 'Até domingo, 7 de fevereiro de 2027'],
    ['o que eu fiz no primeiro semestre', '2026-01-01', '2026-06-30', 'De janeiro a junho'],
    ['o que eu fiz na última semana de novembro', '2026-11-24', '2026-11-30', 'De 24 a 30 de novembro'],
  ]) { const p = pede(frase); assert.deepEqual([p.tipo, p.de, p.ate, p.rotulo], ['agenda', de, ate, rotulo], frase); }
  assert.equal(diz('quantas reuniões eu tenho no ano que vem'), 'Ano que vem: Reunião de equipe, terça, 12 de janeiro de 2027, das 09:00 às 10:00.');
  assert.equal(diz('quando é a primeira reunião do ano que vem'), 'Reunião de equipe: terça, 12 de janeiro de 2027, das 09:00 às 10:00.');
  assert.equal(diz('qual o último compromisso do ano'), 'Este ano: o último é Festa de Ano-Novo, quinta, 31 de dezembro, às 21:00.');
  assert.equal(diz('qual o primeiro compromisso do ano que vem'), 'Ano que vem: o primeiro é Exame de sangue, segunda, 4 de janeiro de 2027, das 07:30 às 08:00.');
});

test('um mês ou um ano inteiro se responde em dias, e não numa conta de espaços livres', () => {
  assert.equal(diz('estou livre em 2027'), 'Sim: em 2027, 363 dos 365 dias estão sem nada marcado.');
  assert.equal(diz('estou livre em janeiro'), 'Sim: em janeiro de 2027, 29 dos 31 dias estão sem nada marcado.');
  assert.equal(diz('minha agenda está cheia ano que vem'), 'Não: ano que vem, 2 compromissos e 1 h 30 ocupada.');
  // muitos compromissos num período longo: a conta e o mês mais cheio, e não uma lista de trinta linhas
  const muitos = Array.from({ length: 30 }, (_, i) => t('m' + i, 'Aula', N.somaDias('2027-01-05', 7 * i), '10:00', '11:00')), o = op(AGORA, muitos), r = N.respostaDaPergunta(pede('o que eu tenho ano que vem', o), o);
  assert.equal(r.titulo, 'Ano que vem: 30 compromissos');
  assert.ok(r.dias.flatMap((d) => d.itens).length <= 8, 'mostra poucos');
});

test('a semana e o mês mais livres e mais cheios', () => {
  assert.equal(diz('qual a semana mais livre de janeiro'), 'De 18 a 24 de janeiro de 2027: nada marcado.');
  assert.equal(diz('qual a semana mais cheia de janeiro'), 'De 11 a 17 de janeiro de 2027: 1 compromisso, 1 h ocupada.');
  assert.equal(diz('qual a melhor semana pra viajar em janeiro'), 'De 18 a 24 de janeiro de 2027: nada marcado.');
  assert.equal(diz('qual o mês mais livre'), 'Fevereiro de 2027: nada marcado.');
  assert.equal(diz('qual o mês mais cheio do ano que vem'), 'Janeiro de 2027: 2 compromissos, 1 h 30 ocupada.');
  assert.equal(pede('qual foi a semana mais cheia do mês passado').tipo === 'compara', false, 'as que já foram, ainda não');
});

test('o próximo feriado, a páscoa e os feriados do ano', () => {
  assert.equal(diz('qual o próximo feriado'), 'Ano-Novo é sexta, 1 de janeiro de 2027.');
  assert.equal(diz('quando é a páscoa do ano que vem'), 'Páscoa é domingo, 28 de março de 2027.');
  assert.equal(diz('quando é o carnaval de 2028'), 'Carnaval é segunda e terça, 28 e 29 de fevereiro de 2028.');
  assert.equal(diz('quantos feriados tem ano que vem'), 'Ano que vem: 17 datas');
  assert.equal(diz('quais os feriados do ano'), 'Este ano: nenhum feriado.');
  assert.match(N.respostaDaPergunta(pede('quais os feriados do ano'), op()).nota, /^O próximo é Ano-Novo/);
  assert.equal(diz('tem feriado na sexta'), 'Sexta, 1 de janeiro de 2027 é feriado: Ano-Novo.');
});

test('marcar: o período sai antes de se ler o dia, e o dia da semana dito com ele é o primeiro lá dentro', () => {
  for (const [frase, titulo, data, hora] of [
    ['consulta em janeiro na terça às nove', 'Consulta', '2027-01-05', '09:00'], // era 29 de dezembro
    ['marca consulta na segunda semana de janeiro na terça às nove', 'Consulta', '2027-01-12', '09:00'],
    ['marca reunião em 2027 dia 5 de março às dez', 'Reunião', '2027-03-05', '10:00'],
    ['reunião de começo de ano dia 5 às nove', 'Reunião de começo de ano', '2027-01-05', '09:00'],
    ['marca churrasco no próximo feriado', 'Churrasco', '2027-01-01', null],
  ]) { const p = pede(frase); assert.deepEqual([p.tipo, p.titulo, p.data, p.hora || null], ['compromisso', titulo, data, hora], frase); }
  for (const [frase, titulo, de, ate, hora = null] of [
    ['marca reunião pra segunda quinzena de janeiro', 'Reunião', '2027-01-16', '2027-01-31'], // era a segunda-feira que vem
    ['marca exame na última semana de janeiro às oito', 'Exame', '2027-01-25', '2027-01-31', '08:00'],
    ['viajar na segunda metade de janeiro', 'Viajar', '2027-01-16', '2027-01-31'],
    ['marca dentista no fim do ano que vem', 'Dentista', '2027-12-20', '2027-12-31'], // era no fim deste
    ['marca viagem no ano que vem', 'Viagem', '2027-01-01', '2027-12-31'],
    ['marca churrasco no primeiro fim de semana de janeiro', 'Churrasco', '2027-01-02', '2027-01-03'],
    ['visitar a fazenda no segundo semestre', 'Visitar fazenda', '2027-07-01', '2027-12-31'], // deste, sobram cinco dias
    ['marcar a festa de fim de ano', 'Festa de fim de ano', '2026-12-26', '2026-12-31'],
  ]) { const p = pede(frase); assert.deepEqual([p.tipo, p.titulo, p.data || null, p.vago && p.vago.de, p.vago && p.vago.ate, p.hora || null], ['compromisso', titulo, null, de, ate, hora], frase); }
});

test('o que é nome não é período', () => {
  for (const [frase, titulo] of [['planejar o ano que vem', 'Planejar ano que vem'], ['fazer o planejamento do ano que vem', 'Fazer planejamento do ano que vem'], ['comprar material escolar para o ano que vem', 'Comprar material escolar para ano que vem'], ['definir metas para 2027', 'Definir metas para 2027'], ['pagar o iptu de 2027', 'Pagar iptu de 2027'],
    ['fechar as contas do ano', 'Fechar contas do ano'], ['comprar presente de ano novo', 'Comprar presente de ano novo'], ['aula da segunda semana', 'Aula da segunda semana'], ['trabalhar no feriado', 'Trabalhar no feriado']]) { const p = pede(frase); assert.deepEqual([p.tipo, p.titulo, p.data || null, p.vago || null], ['compromisso', titulo, null, null], frase); }
});

test('a série que começa num mês, num ano ou numa data começa no primeiro dia dela lá dentro', () => {
  for (const [frase, titulo, data, rep] of [
    ['marca treino toda segunda a partir de janeiro às sete', 'Treino', '2027-01-04', { tipo: 'semana', dias: [1] }],
    ['marca aula toda terça às dez a partir de fevereiro', 'Aula', '2027-02-02', { tipo: 'semana', dias: [2] }],
    ['toda terça a partir do ano que vem aula de inglês às dez', 'Aula de inglês', '2027-01-05', { tipo: 'semana', dias: [2] }],
    ['pagar a escola todo dia 10 a partir de fevereiro', 'Pagar escola', '2027-02-10', { tipo: 'mes', dias: null }],
    ['pagar o aluguel todo dia 5 a partir do dia 10', 'Pagar aluguel', '2027-02-05', { tipo: 'mes', dias: null }], // virava todo dia 10
    ['marca treino toda segunda a partir de 01/01/2027 às sete', 'Treino', '2027-01-04', { tipo: 'semana', dias: [1] }],
    ['aula de sanfona toda quinta a partir de amanhã às oito da noite', 'Aula de sanfona', '2026-12-31', { tipo: 'semana', dias: [4] }],
  ]) { const p = plano(pede(frase)); assert.deepEqual([p.titulo, p.data, p.rep], [titulo, data, rep], frase); }
});

test('passar para um pedaço do ano é mudar o compromisso, e não marcar "Passar …"', () => {
  for (const [frase, id, de, ate] of [
    ['passa a consulta pra segunda semana de janeiro', 'c', '2027-01-08', '2027-01-14'],
    ['passa a consulta pra depois do carnaval', 'c', '2027-02-10', '2027-03-12'],
    ['adia a consulta para o ano que vem', 'c', '2027-01-01', '2027-12-31'],
    ['passa a reunião de equipe para o fim de janeiro', 'g', '2027-01-25', '2027-01-31'],
  ]) { const p = pede(frase); assert.deepEqual([p.tipo, plano(p.itens), p.vago && p.vago.de, p.vago && p.vago.ate], ['mover', [id], de, ate], frase); }
});

test('em qualquer dia do ano: o período nunca vem do avesso, não é o que já acabou e nada se marca no passado', () => {
  const perguntas = ['o que eu tenho ano que vem', 'o que eu tenho no segundo semestre', 'o que eu tenho no fim de ano', 'o que eu tenho na primeira quinzena de janeiro', 'o que eu tenho na última semana do mês', 'o que eu tenho nos próximos três meses', 'o que eu tenho na semana do carnaval', 'o que eu tenho antes do carnaval', 'o que eu tenho depois do natal',
    'o que eu tenho no próximo feriado', 'o que eu tenho de novembro a fevereiro', 'o que eu tenho no primeiro fim de semana de março', 'qual a semana mais livre', 'qual o mês mais cheio', 'estou livre no mês que vem'];
  const ordens = ['marca reunião pra segunda quinzena de janeiro', 'marca exame na última semana do mês às oito', 'marca viagem no ano que vem', 'marca a visita no segundo semestre', 'marcar a festa de fim de ano', 'consulta em março na terça às nove', 'marca treino toda segunda a partir do mês que vem às sete', 'aula toda quinta a partir de amanhã às dez', 'pagar o aluguel todo dia 5 a partir do dia 10'];
  for (const dia of ['2026-12-31', '2027-01-01', '2027-01-31', '2027-02-09', '2027-02-28', '2027-06-30', '2027-07-01', '2027-12-25', '2028-02-29', '2028-08-31']) {
    const agora = new Date(dia + 'T10:00:00'), o = op(agora, [t('x', 'Reunião', N.somaDias(dia, 3), '15:00', '16:00')]);
    for (const f of perguntas) { const p = pede(f, o); assert.ok(p.de && p.de <= p.ate && p.ate >= dia, dia + ': ' + f + ' → ' + p.de + ' a ' + p.ate); assert.doesNotMatch(JSON.stringify(plano(N.respostaDaPergunta(p, o))), /undefined|NaN/, dia + ': ' + f); }
    for (const f of ordens) { const p = pede(f, o); assert.equal(p.tipo, 'compromisso', f); assert.ok(p.vago ? p.vago.de >= dia && p.vago.de <= p.vago.ate : p.data >= dia, dia + ': ' + f + ' → ' + JSON.stringify(p.vago || p.data)); if (p.rep && p.rep.dias) assert.ok(p.rep.dias.includes(new Date(p.data + 'T12:00:00').getDay()), dia + ': ' + f + ' → ' + p.data); }
  }
});

// ---- depois das duas amostras de frases inéditas (26/12/2026): o que elas mostraram, e a prova de que perguntar, marcar e passar leem a mesma data ----
const PEDE = (f, dia = null) => { const o = dia ? op(new Date(dia + 'T07:00:00')) : op(); return plano(pede(f, o)); }, faixa = (x) => (x.de === x.ate ? x.de : x.de + '..' + x.ate), ondeCai = (p) => (p.vago ? faixa(p.vago) : p.destinos && p.destinos[0] ? p.destinos[0].data : p.data || (p.de ? faixa(p) : p.tipo));

test('as perguntas das amostras inéditas', () => {
  for (const [frase, tipo, cai] of [
    ['tem alguma coisa marcada pra começo de fevereiro', 'agenda', '2027-02-01..2027-02-10'],
    ['que que eu tenho lá pro fim de janeiro', 'agenda', '2027-01-21..2027-01-31'],
    ['até o fim de janeiro o que falta eu fazer', 'agenda', '2026-12-26..2027-01-31'],
    ['quantas consultas eu tenho no primeiro trimestre', 'quantos', '2027-01-01..2027-03-31'],
    ['tenho folga na semana do carnaval', 'agenda', '2027-02-08..2027-02-14'],
    ['o que ficou marcado pra depois das festas', 'agenda', '2027-01-02..2027-02-01'],
    ['o que eu tenho nas duas primeiras semanas de janeiro', 'agenda', '2027-01-01..2027-01-14'],
    ['quando é a quarta-feira de cinzas', 'agenda', '2027-02-10'],
    ['me mostra janeiro inteiro', 'agenda', '2027-01-01..2027-01-31'],
    ['daqui até o carnaval o que eu tenho', 'agenda', '2026-12-26..2027-02-08'],
    ['o que eu tenho em março do ano que vem', 'agenda', '2027-03-01..2027-03-31'],
    ['o que eu tenho de 10 a 20 de janeiro', 'agenda', '2027-01-10..2027-01-20'], // eram horas: "das 10:00 às 20:00"
    ['o que eu tenho até 10 de janeiro', 'agenda', '2026-12-26..2027-01-10'],
    ['o que eu tenho de hoje até sexta', 'agenda', '2026-12-26..2027-01-01'],
    ['me fala os compromissos de sexta que vem até domingo', 'agenda', '2027-01-01..2027-01-03'],
    ['tenho compromisso entre o natal e o ano novo', 'agenda', '2026-12-26..2027-01-01'], // o que já passou fica de fora
    ['tem alguma reunião na segunda quinzena', 'agenda', '2026-12-26..2026-12-31'],
    ['o que eu tenho no fim de semana do carnaval', 'agenda', '2027-02-06..2027-02-07'],
    ['tenho algo no dia seguinte ao ano novo', 'agenda', '2027-01-02'],
    ['o que eu tenho antes de sexta', 'agenda', '2026-12-26..2026-12-31'],
    ['o que eu tenho depois do dia 10', 'agenda', '2027-01-11..2027-02-10'],
    ['quando é a próxima segunda livre', 'agenda', '2027-01-11'], // dia 28 tem reunião, e dia 4, exame
    ['qual o próximo fim de semana livre', 'agenda', '2027-01-02..2027-01-03'],
    ['quando eu vou ter uma semana sem nada', 'agenda', '2027-01-18..2027-01-24'],
  ]) { const p = PEDE(frase); assert.deepEqual([p.tipo, ondeCai(p)], [tipo, cai], frase); }
  assert.equal(diz('que dia cai o feriado de tiradentes'), 'Tiradentes é quarta, 21 de abril de 2027.');
  assert.equal(diz('quando cai corpus christi ano que vem'), 'Corpus Christi é quinta, 27 de maio de 2027.');
  assert.equal(diz('que dias de janeiro eu tô livre'), 'Em janeiro de 2027, 29 dos 31 dias estão sem nada marcado.');
  assert.equal(diz('me fala os compromissos de sexta que vem até domingo'), 'De 1 a 3 de janeiro de 2027: nada marcado');
});

test('os pedidos das amostras inéditas', () => {
  for (const [frase, titulo, cai, hora = null] of [
    ['marca uma revisão do carro pra segunda semana de fevereiro', 'Revisão do carro', '2027-02-08..2027-02-14'],
    ['coloca uma reunião com o fornecedor na primeira segunda de fevereiro às dez', 'Reunião com fornecedor', '2027-02-01', '10:00'],
    ['me lembra de pagar o IPVA na segunda quinzena de janeiro', 'Pagar IPVA', '2027-01-16..2027-01-31'],
    ['marca uma viagem de dez a vinte de fevereiro', 'Viagem', '2027-02-10'],
    ['marca o aniversário da Lia dia quinze de março do ano que vem', 'Aniversário da Lia', '2027-03-15'],
    ['marca consulta dia 30 de dezembro do ano que vem às dez', 'Consulta', '2027-12-30', '10:00'], // marcava neste ano
    ['a partir de março ginástica toda terça e quinta às sete', 'Ginástica', '2027-03-02', '07:00'],
    ['viagem de hoje até domingo', 'Viagem', '2026-12-26'],
    ['quero marcar uma viagem no feriado de tiradentes', 'Viagem', '2027-04-21'],
    ['marca o exame em jejum pra terça depois do ano novo às sete', 'Exame', '2027-01-05', '07:00'],
    ['reunião com o sócio daqui a duas segundas às dez', 'Reunião com sócio', '2027-01-04', '10:00'],
    ['marca prova no último dia do ano às oito', 'Prova', '2026-12-31', '08:00'],
    ['comprar presente uma semana antes do natal', 'Comprar presente', '2027-12-18'],
    ['mandar o orçamento até a última sexta de janeiro', 'Mandar orçamento', '2027-01-29'],
    ['terminar o relatório antes de sexta', 'Terminar relatório', '2027-01-01'], // e "Antes de sexta" vai na nota
    ['eu tenho que terminar o relatório antes de sexta', 'Terminar relatório', '2027-01-01'],
    // nomes, e não dias
    ['festa de natal e ano novo', 'Festa de Natal e ano novo', 'compromisso'],
    ['pagar a segunda quinzena do ajudante', 'Pagar segunda quinzena do ajudante', 'compromisso'],
  ]) { const p = PEDE(frase); assert.deepEqual([p.tipo, p.titulo, ondeCai(p), p.hora || null], ['compromisso', titulo, cai, hora], frase); }
  for (const f of ['marca uma viagem de dez a vinte de fevereiro', 'viagem de hoje até domingo', 'viagem do natal ao ano novo']) assert.equal(PEDE(f).rep.tipo, 'dia', f);
});

test('passar, marcar e perguntar leem a mesma data', () => {
  const DESTINOS = ['a última sexta de janeiro', 'a primeira segunda de fevereiro', 'o último sábado do mês que vem', 'a primeira segunda do ano que vem', 'o primeiro dia útil de março', 'o último dia do mês que vem', 'o dia 15 do mês que vem', 'a terça depois do carnaval', 'a sexta antes do Natal',
    'a segunda depois do dia 10', 'o dia seguinte ao carnaval', 'dois dias depois do ano novo', 'a véspera do Natal', 'a segunda semana de janeiro', 'a segunda quinzena de fevereiro', 'a primeira semana do ano que vem', 'daqui a duas segundas', 'daqui a três semanas', 'o feriado de Tiradentes', 'a sexta-feira santa',
    'a quarta de cinzas', 'a sexta da semana que vem', 'a outra sexta', 'o fim de semana do carnaval', 'o ano que vem', 'o mês que vem'];
  for (const dia of ['2026-12-26', '2027-01-14', '2027-02-05', '2027-04-30', '2028-02-28']) {
    const o = op(new Date(dia + 'T07:00:00'), [t('x', 'Reunião de equipe', N.somaDias(dia, 9), '09:00', '10:00')]), le = (f) => ondeCai(plano(pede(f, o))), jaE = N.somaDias(dia, 9);
    for (const d of DESTINOS) {
      const marca = le('marca vistoria para ' + d), passa = le('passa a reunião de equipe para ' + d), pergunta = le('o que eu tenho ' + d.replace(/^a /, 'na ').replace(/^o /, 'no '));
      assert.match(marca, /^\d{4}-/, dia + ': marca ' + d);
      if (marca !== jaE) assert.equal(passa, marca, dia + ': passa para ' + d);
      assert.equal(pergunta, marca, dia + ': o que eu tenho ' + d);
    }
  }
  // o nome do dia sozinho continua contando do compromisso, que está a mais de uma semana
  assert.equal(ondeCai(PEDE('passa a reunião de equipe pra sexta')), '2027-01-15');
});

test('"Qual dia?" oferece os dias do período dito; de uma semana em diante, com o número', () => {
  const dias = (v, h = '2026-12-26') => plano(N.diasParaOferecer(v, h)).map((d) => d.rotulo + ' ' + d.data);
  assert.deepEqual(dias(null), ['Hoje 2026-12-26', 'Amanhã 2026-12-27', 'Segunda 2026-12-28', 'Terça 2026-12-29']);
  assert.deepEqual(dias({ de: '2027-01-16', ate: '2027-01-31' }), ['Sáb 16 2027-01-16', 'Dom 17 2027-01-17', 'Seg 18 2027-01-18', 'Ter 19 2027-01-19', 'Qua 20 2027-01-20', 'Qui 21 2027-01-21', 'Sex 22 2027-01-22']);
  assert.deepEqual(dias({ de: '2027-02-06', ate: '2027-02-07' }), ['Sáb 6 2027-02-06', 'Dom 7 2027-02-07']);
  assert.deepEqual(dias({ de: '2026-12-01', ate: '2026-12-27' }), ['Hoje 2026-12-26', 'Amanhã 2026-12-27'], 'o que já passou não se oferece');
});

test('a data de uma linha só leva o ano quando ele faz falta', () => {
  assert.equal(N.dataCurta('2027-01-12', '2026-12-26'), '12 jan');
  assert.match(N.dataCurta('2028-03-15', '2026-12-26'), /2028/);
  assert.match(N.dataCurta('2025-12-30', '2026-12-26'), /2025/, 'para trás também: há quase um ano, ele faz falta');
});

test('o que se repete igual todo mês se diz de uma vez', () => {
  const conta = (ms, por = 1) => ms.flatMap((m) => Array.from({ length: por }, (_, k) => t('p' + m + k, 'Pagar aluguel', '2027-' + String(m).padStart(2, '0') + '-0' + (5 + k), null))), nota = (ts) => N.respostaDaPergunta(pede('o que eu tenho no ano que vem', op(AGORA, ts)), op(AGORA, ts)).nota;
  assert.equal(nota(conta([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), 'Um por mês, de janeiro a dezembro. Mostro os 8 primeiros.');
  assert.equal(nota(conta([3, 4, 5, 6, 7], 2)), '2 por mês, de março a julho. Mostro os 8 primeiros.');
  assert.match(nota(conta([1, 2, 3, 4, 5, 6, 7, 8, 10, 11])), /^Por mês: janeiro, 1; /); // falta setembro: não é todo mês
  assert.equal(nota(Array.from({ length: 9 }, (_, k) => t('f' + k, 'Aula', '2027-02-0' + (1 + k), null))), 'Todos em fevereiro. Mostro os 8 primeiros.', 'num mês só, não há o que repartir');
});

test('o mês mais cheio só é dito quando há um', () => {
  const de = (n, mes) => Array.from({ length: n }, (_, i) => t(mes + i, 'Aula', '2027-' + mes + '-' + String(2 + i).padStart(2, '0'), '10:00', '11:00')), diga = (l) => { const o = op(AGORA, l), r = N.respostaDaPergunta(pede('o que eu tenho ano que vem', o), o); return r.fala + ' ' + (r.nota || ''); };
  assert.match(diga([...de(9, '03'), ...de(3, '05')]), /março/i);
  assert.doesNotMatch(diga([...de(6, '03'), ...de(6, '05')]), /mais chei[oa]/i, 'empatados: nenhum');
});

test('de um dia em diante é dali por um mês, e não só aquele dia; "a partir das dez" é hora', () => {
  for (const [frase, cai] of [
    ['o que eu tenho a partir de segunda', '2026-12-28..2027-01-27'],
    ['o que eu tenho do dia 10 em diante', '2027-01-10..2027-02-09'],
    ['o que eu tenho de amanhã em diante', '2026-12-27..2027-01-26'],
    ['o que eu tenho a partir do carnaval', '2027-02-08..2027-03-10'],
    ['estou livre a partir de quinta?', '2026-12-31..2027-01-30'],
    ['o que eu tenho amanhã a partir das dez', '2026-12-27'],
    // o que já foi, com começo e fim: ficava do avesso ("de 26 a 4 de dezembro")
    ['o que eu tive de 28 de novembro a 4 de dezembro', '2026-11-28..2026-12-04'],
    ['o que eu tenho de 28 de novembro a 4 de dezembro de 2026', '2026-11-28..2026-12-04'],
  ]) assert.equal(ondeCai(PEDE(frase)), cai, frase);
});

test('a série que diz onde começa e onde acaba', () => {
  for (const [frase, titulo, data, rep, hora = null] of [
    ['aula toda terça de 5/1 a 28/3', 'Aula', '2027-01-05', { tipo: 'semana', dias: [2], fim: '2027-03-28' }], // marcava em 28 de março, com "de 5/1" no título
    ['aula toda terça do dia 5 de janeiro ao dia 28 de março', 'Aula', '2027-01-05', { tipo: 'semana', dias: [2], fim: '2027-03-28' }],
    ['aula toda terça entre 5 de janeiro e 28 de março', 'Aula', '2027-01-05', { tipo: 'semana', dias: [2], fim: '2027-03-28' }],
    ['natação todo dia de 5 a 20 de janeiro', 'Natação', '2027-01-05', { tipo: 'dia', dias: null, fim: '2027-01-20' }],
    ['ensaio toda quarta e sexta do dia 10 ao dia 30 às oito da noite', 'Ensaio', '2027-01-13', { tipo: 'semana', dias: [3, 5], fim: '2027-01-30' }, '20:00'],
    ['aula toda terça no primeiro semestre', 'Aula', '2027-01-05', { tipo: 'semana', dias: [2], fim: '2027-06-30' }],
    ['treino toda segunda no ano que vem às sete', 'Treino', '2027-01-04', { tipo: 'semana', dias: [1], fim: '2027-12-31' }, '07:00'], // perdia a repetição
    ['aula toda terça depois do carnaval', 'Aula', '2027-02-16', { tipo: 'semana', dias: [2] }],
    ['aula toda terça a partir do carnaval', 'Aula', '2027-02-09', { tipo: 'semana', dias: [2] }],
    ['treino de segunda a sexta depois do carnaval', 'Treino', '2027-02-10', { tipo: 'diasUteis', dias: null }], // na v44, sumiam o dia e a repetição
    ['aula toda segunda e quarta depois do carnaval', 'Aula', '2027-02-10', { tipo: 'semana', dias: [1, 3] }],
    ['reunião toda primeira segunda do mês depois do carnaval', 'Reunião', '2027-03-01', { tipo: 'mes', dias: null, ordem: { n: 1, dia: 1 } }],
    ['reunião toda primeira segunda do mês de fevereiro a dezembro', 'Reunião', '2027-02-01', { tipo: 'mes', dias: null, ordem: { n: 1, dia: 1 }, fim: '2027-12-31' }],
    ['treino de segunda a sexta no ano que vem', 'Treino', '2027-01-01', { tipo: 'diasUteis', dias: null, fim: '2027-12-31' }],
    ['tomar remédio todo dia do dia 5 de janeiro ao dia 28 de março', 'Tomar remédio', '2027-01-05', { tipo: 'dia', dias: null, fim: '2027-03-28' }],
    ['aula toda terça antes do carnaval', 'Aula', '2026-12-29', { tipo: 'semana', dias: [2], fim: '2027-02-02' }],
    ['aula toda terça depois do almoço', 'Aula', '2026-12-29', { tipo: 'semana', dias: [2] }],
    ['treino de segunda a sexta às sete', 'Treino', '2026-12-28', { tipo: 'diasUteis', dias: null }, '07:00'],
  ]) { const p = PEDE(frase); assert.deepEqual([p.titulo, p.data, p.rep, p.hora || null], [titulo, data, rep, hora], frase); }
  for (const f of ['planejar todo o ano que vem', 'quero planejar cada mês do ano que vem']) assert.equal(PEDE(f).rep || null, null, f);
});

test('uma série nunca acaba antes de começar: o período dela é o que ainda tem um dia dela', () => {
  for (const [frase, titulo, data, rep, hora = null] of [
    ['pagar o aluguel todo dia 5 até dezembro', 'Pagar aluguel', '2027-01-05', { tipo: 'mes', dias: null, fim: '2027-12-31' }], // no dia 26 de dezembro, acabava neste, antes do primeiro dia 5
    ['pagar o aluguel todo dia 5 até 31 de dezembro', 'Pagar aluguel', '2027-01-05', { tipo: 'mes', dias: null, fim: '2027-12-31' }],
    ['ensaio toda sexta até o fim do ano', 'Ensaio', '2027-01-01', { tipo: 'semana', dias: [5], fim: '2027-12-31' }],
    ['ensaio toda terça até o fim do ano', 'Ensaio', '2026-12-29', { tipo: 'semana', dias: [2], fim: '2026-12-31' }], // ainda há uma terça
    ['ensaio toda sexta em dezembro', 'Ensaio', '2027-12-03', { tipo: 'semana', dias: [5], fim: '2027-12-31' }],
    ['ensaio toda terça em dezembro', 'Ensaio', '2026-12-29', { tipo: 'semana', dias: [2], fim: '2026-12-31' }],
    // "todo dia 10 de fevereiro a dezembro" é todo mês, e não todo ano em 10 de fevereiro
    ['pagar a escola todo dia 10 de fevereiro a dezembro', 'Pagar escola', '2027-02-10', { tipo: 'mes', dias: null, fim: '2027-12-31' }],
    ['pagar a escola de fevereiro a dezembro todo dia 10', 'Pagar escola', '2027-02-10', { tipo: 'mes', dias: null, fim: '2027-12-31' }],
    ['pagar o seguro todo dia 10 de janeiro', 'Pagar seguro', '2027-01-10', { tipo: 'ano', dias: null }],
    ['pagar o aluguel todo dia 5 do ano que vem', 'Pagar aluguel', '2027-01-05', { tipo: 'mes', dias: null, fim: '2027-12-31' }],
    ['reunião toda primeira segunda do mês em 2027', 'Reunião', '2027-01-04', { tipo: 'mes', dias: null, ordem: { n: 1, dia: 1 }, fim: '2027-12-31' }],
    ['aula às terças de 2027', 'Aula', '2027-01-05', { tipo: 'semana', dias: [2], fim: '2027-12-31' }],
    ['aula toda terça no ano de 2028', 'Aula', '2028-01-04', { tipo: 'semana', dias: [2], fim: '2028-12-31' }],
    ['aula toda terça em março de 2028', 'Aula', '2028-03-07', { tipo: 'semana', dias: [2], fim: '2028-03-31' }],
    ['aula toda terça a partir de março de 2028', 'Aula', '2028-03-07', { tipo: 'semana', dias: [2] }],
    ['aula toda terça de novembro a fevereiro', 'Aula', '2026-12-29', { tipo: 'semana', dias: [2], fim: '2027-02-28' }], // já começou
    ['aula toda terça da primeira quinzena de fevereiro', 'Aula', '2027-02-02', { tipo: 'semana', dias: [2], fim: '2027-02-15' }],
    ['tomar remédio todo dia de 3 a 10 de janeiro às oito da manhã', 'Tomar remédio', '2027-01-03', { tipo: 'dia', dias: null, fim: '2027-01-10' }, '08:00'], // começava amanhã, e não acabava
  ]) { const p = PEDE(frase); assert.deepEqual([p.titulo, p.data, p.rep, p.hora || null], [titulo, data, rep, hora], frase); }
  // em março, "de fevereiro a junho" é o que está correndo, e não o do ano seguinte
  const marco = N.lerCompromisso('aula toda terça de fevereiro a junho', '2027-03-10');
  assert.deepEqual(plano([marco.data, marco.repete.fim]), ['2027-03-16', '2027-06-30']);
});

test('no formulário, a série escrita também não acaba antes de começar', () => {
  for (const [frase, data, tipo, fim] of [
    ['aluguel todo dia 5 até dezembro', null, 'mes', '2027-12-31'],
    ['ensaio toda sexta até 31/12', null, 'semana', '2027-12-31'],
    ['ensaio toda terça até 31/12', null, 'semana', '2026-12-31'],
    ['aluguel todo dia 5 até 31/12/2026', null, 'mes', '2026-12-31'], // o ano escrito vale: a tela avisa que acaba antes
    ['ensaio toda sexta em dezembro', '2027-12-03', 'semana', '2027-12-31'],
    ['ensaio toda sexta até o fim do mês', null, 'semana', '2026-12-31'],
    ['escola todo dia 10 de fevereiro a dezembro', '2027-02-10', 'mes', '2027-12-31'],
    ['seguro todo dia 10 de janeiro', '2027-01-10', 'ano', null],
  ]) { const r = N.lerCompromisso(frase, '2026-12-26'); assert.deepEqual(plano([r.data, r.repete.tipo, r.repete.fim]), [data, tipo, fim], frase); }
});

test('em qualquer época do ano, uma série falada começa de hoje em diante e nunca acaba antes de começar', () => {
  const quem = ['aula toda terça', 'ensaio toda sexta e sábado', 'pagar o aluguel todo dia 5', 'reunião toda primeira segunda do mês', 'treino de segunda a sexta'];
  const quando = ['até dezembro', 'até o fim do ano', 'até março', 'em 2028', 'no ano que vem', 'no segundo semestre', 'de fevereiro a dezembro', 'de novembro a fevereiro', 'a partir de março', 'depois do carnaval'];
  for (const dia of ['2026-12-10', '2026-12-26', '2026-12-31', '2027-01-01', '2027-02-10', '2027-06-29', '2027-10-31', '2028-02-28']) for (const q of quem) for (const w of quando) {
    const p = pede(q + ' ' + w, op(new Date(dia + 'T10:00:00'), [])), dito = dia + ': ' + q + ' ' + w;
    assert.ok(p.tipo === 'compromisso' && p.rep, dito + ': perdeu a repetição');
    assert.ok(p.data >= dia && (!p.rep.fim || p.rep.fim >= p.data), dito + ': ' + p.data + ' a ' + p.rep.fim);
    assert.doesNotMatch(p.titulo, /\d|ano|semestre|dezembro|mar[cç]o|fevereiro|carnaval|partir/i, dito);
  }
});
