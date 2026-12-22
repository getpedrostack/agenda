import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// U1b: entender a frase. Hoje = segunda, 07/12/2026.
const N = carregarNucleo();
const HOJE = '2026-12-07';
const ler = (s, hoje = HOJE) => {
  const r = N.lerFrase(s, hoje);
  return { data: r.data, hora: r.hora, titulo: r.tituloLimpo };
};
// (o núcleo roda em outro contexto do vm: os arrays dele não são deepEqual aos daqui sem passar por JSON)
const trechos = (s, hoje = HOJE) => JSON.parse(JSON.stringify(N.lerFrase(s, hoje).trechos.map((t) => [s.slice(t.ini, t.fim), t.tipo])));
const nada = (s, hoje = HOJE) => assert.deepEqual(ler(s, hoje), { data: null, hora: null, titulo: s.trim() }, s);

// ---- o caso do relatório ----
test('frase: "Amanhã 15h dentista" → amanhã, 15:00, título "Dentista"', () => {
  assert.deepEqual(ler('Amanhã 15h dentista'), { data: '2026-12-08', hora: '15:00', titulo: 'Dentista' });
});
test('frase: devolve os trechos no texto original, em ordem, com o tipo', () => {
  assert.deepEqual(trechos('Amanhã 15h dentista'), [['Amanhã', 'data'], ['15h', 'hora']]);
  const r = N.lerFrase('Dentista amanhã às 15h', HOJE);
  assert.deepEqual(JSON.parse(JSON.stringify(r.trechos)), [{ ini: 9, fim: 15, tipo: 'data' }, { ini: 16, fim: 22, tipo: 'hora' }]);
});
test('frase: sem nada para ler, tudo null e título igual (sem espaços nas pontas)', () => {
  assert.deepEqual(ler('  Torra lote Catuaí  '), { data: null, hora: null, titulo: 'Torra lote Catuaí' });
  assert.deepEqual(ler(''), { data: null, hora: null, titulo: '' });
  assert.deepEqual(JSON.parse(JSON.stringify(N.lerFrase('Ensaio', HOJE).trechos)), []);
});

// ---- datas relativas ----
test('frase: hoje, amanhã (com e sem acento) e depois de amanhã', () => {
  assert.equal(ler('Dentista hoje').data, '2026-12-07');
  assert.equal(ler('dentista amanha').data, '2026-12-08');
  assert.equal(ler('AMANHÃ dentista').data, '2026-12-08');
  assert.deepEqual(ler('Ensaio depois de amanhã'), { data: '2026-12-09', hora: null, titulo: 'Ensaio' });
});
test('frase: "amanhã" vira o mês e o ano', () => {
  assert.equal(ler('Torra amanhã', '2026-12-31').data, '2027-01-01');
  assert.equal(ler('Torra amanhã', '2027-02-28').data, '2027-03-01');
  assert.equal(ler('Torra amanhã', '2028-02-28').data, '2028-02-29');
});
test('frase: a preposição vai junto ("pra amanhã", "de hoje")', () => {
  assert.deepEqual(trechos('Remarcar pra amanhã'), [['pra amanhã', 'data']]);
  assert.equal(ler('Tarefa de hoje').titulo, 'Tarefa');
});

// ---- dias da semana ----
test('frase: dia da semana é a próxima ocorrência a partir de amanhã', () => {
  assert.equal(ler('Forró sexta').data, '2026-12-11');
  assert.equal(ler('Forró sábado').data, '2026-12-12');
  assert.equal(ler('Forró sabado').data, '2026-12-12');
  assert.equal(ler('Missa domingo').data, '2026-12-13');
  assert.equal(ler('Reunião terça').data, '2026-12-08');
  assert.equal(ler('Reunião quarta').data, '2026-12-09');
  assert.equal(ler('Reunião quinta').data, '2026-12-10');
  // hoje é segunda: "segunda" é a da semana que vem
  assert.equal(ler('Reunião segunda').data, '2026-12-14');
});
test('frase: "-feira" com hífen ou espaço, com ou sem acento', () => {
  assert.equal(ler('Reunião terça-feira').data, '2026-12-08');
  assert.equal(ler('Reunião terca feira').data, '2026-12-08');
  assert.deepEqual(ler('Reunião segunda-feira 10h'), { data: '2026-12-14', hora: '10:00', titulo: 'Reunião' });
});
test('frase: abreviações sem dúvida (seg, qua, qui, sex, sáb/sab, dom), com ou sem ponto', () => {
  assert.equal(ler('Feira seg').data, '2026-12-14');
  assert.equal(ler('Feira qua').data, '2026-12-09');
  assert.equal(ler('Feira qui').data, '2026-12-10');
  assert.deepEqual(ler('sex. dentista'), { data: '2026-12-11', hora: null, titulo: 'dentista' });
  assert.equal(ler('Feira sáb').data, '2026-12-12');
  assert.equal(ler('Feira sab').data, '2026-12-12');
  assert.equal(ler('Feira dom').data, '2026-12-13');
});
test('frase: "ter" é verbo e não vira terça', () => {
  nada('ter reunião com o contador');
  nada('Ter aula');
});
test('frase: abreviação só como palavra inteira (quadro, quinta-essência não; sexo, domingueira, segurar)', () => {
  nada('Pendurar quadro');
  nada('Segurar a porta');
  nada('Domingueira no clube');
  nada('Quiabo e sexagem');
});
test('frase: "na/nesta/próxima sexta", "sexta que vem" levam a expressão inteira', () => {
  assert.deepEqual(trechos('Dentista na sexta'), [['na sexta', 'data']]);
  assert.deepEqual(trechos('Dentista nesta sexta'), [['nesta sexta', 'data']]);
  assert.deepEqual(trechos('Dentista próxima sexta'), [['próxima sexta', 'data']]);
  assert.deepEqual(trechos('Dentista na próxima sexta'), [['na próxima sexta', 'data']]);
  assert.deepEqual(trechos('Dentista sexta que vem'), [['sexta que vem', 'data']]);
  assert.equal(ler('Dentista na próxima sexta').titulo, 'Dentista');
});
test('frase: nome do dia como ordinal fica no título ("segunda via", "quinta série", "sexta vez")', () => {
  nada('Pagar segunda via do boleto');
  nada('Reunião da quinta série');
  nada('Ensaio pela sexta vez');
  // com "-feira" não há dúvida
  assert.equal(ler('Segunda-feira via expressa').data, '2026-12-14');
});
test('frase: "toda sexta" e "todo dia 5" são repetição, não data', () => {
  nada('Ensaio toda sexta');
  nada('Pagar DAS todo dia 20');
});
// D2 (Onda 4, versão mínima): depois de "toda/todo/todas/todos", nenhum dia da semana (nem os da mesma lista) e nenhum
// "dia N" vira data; o título fica inteiro e a hora ainda é lida. Antes, "Pilates toda ter e qui 18h" lia a quinta e
// gravava "Pilates toda ter e".
test('frase: "toda ter e qui", "todas as segundas", "todo sábado e domingo": a lista inteira é repetição; a hora é lida', () => {
  assert.deepEqual(ler('Pilates toda ter e qui 18h'), { data: null, hora: '18:00', titulo: 'Pilates toda ter e qui' });
  assert.deepEqual(trechos('Pilates toda ter e qui 18h'), [['18h', 'hora']]);
  nada('Pilates todas as segundas');
  nada('Pagar DAS todo dia 20');
  nada('Ensaio todas as quartas e sextas');
  assert.deepEqual(ler('Torra toda seg e qui 7h'), { data: null, hora: '07:00', titulo: 'Torra toda seg e qui' });
  assert.deepEqual(ler('Academia toda segunda, quarta e sexta 6h'), { data: null, hora: '06:00', titulo: 'Academia toda segunda, quarta e sexta' });
  assert.deepEqual(ler('Treino toda terça-feira e quinta-feira 7h'), { data: null, hora: '07:00', titulo: 'Treino toda terça-feira e quinta-feira' });
  nada('Baile todo sábado e domingo');
  nada('Feira toda ter/qui');
  nada('Missa todo domingo e toda quarta');
  nada('Pagar todo dia 5 e dia 20');
  assert.deepEqual(ler('Ensaio toda qua às 19h'), { data: null, hora: '19:00', titulo: 'Ensaio toda qua' });
  for (const s of ['Pilates toda ter e qui 18h', 'Pilates todas as segundas', 'Baile todo sábado e domingo']) assert.equal(duvida(s), null, s + ': sem "Talvez"');
});
// D2, rodada 1: a lista também se liga só pelo espaço (entre dias da semana), por "ou", "e/ou", ", e", ", ou", ";", "&"
// e "+". Antes, "Pilates toda ter qui 18h" lia a quinta e gravava «Pilates toda ter»; "Treino toda seg, qua, e sex 6h",
// que a base não lia (duas datas), passou a ler a sexta na T0 e gravar «Treino toda seg, qua, e».
test('frase: D2, a lista depois de "toda" com outros separadores (espaço, ou, e/ou, ", e", ;, &, +) não vira data', () => {
  const soHora = (s, hora) => {
    assert.deepEqual(ler(s), { data: null, hora, titulo: s.replace(/\s+\d{1,2}h$/, '') }, s);
    assert.equal(duvida(s), null, s + ': sem "Talvez"');
  };
  // só o espaço entre os dias
  soHora('Pilates toda ter qui 18h', '18:00');
  soHora('Treino toda seg qua 6h', '06:00');
  soHora('Pilates toda terça quinta 18h', '18:00');
  soHora('Treino toda seg qua sex 6h', '06:00');
  soHora('Pilates toda terça-feira quinta-feira 18h', '18:00');
  soHora('Pilates toda ter. qui. 18h', '18:00');
  soHora('Academia toda segunda quarta e sexta 6h', '06:00');
  // "ou", "e/ou", "e ou"
  soHora('Pilates toda terça ou quinta 18h', '18:00');
  soHora('Pilates toda ter e/ou qui 18h', '18:00');
  soHora('Pilates toda ter e ou qui 18h', '18:00');
  soHora('Pilates toda terça e também quinta 18h', '18:00');
  // vírgula antes do "e" e do "ou" (a regressão da T0: a base não lia data nenhuma)
  soHora('Pilates toda ter, e qui 18h', '18:00');
  soHora('Pilates toda ter, ou qui 18h', '18:00');
  soHora('Treino toda seg, qua, e sex 6h', '06:00');
  soHora('Ensaio toda ter e qui, e sáb 19h', '19:00');
  nada('Feira todo sábado, e domingo');
  // ";", "&" e "+"
  soHora('Treino toda seg e qua; sáb 8h', '08:00');
  soHora('Pilates toda ter; qui 18h', '18:00');
  nada('Feira toda ter & qui');
  nada('Feira toda ter + qui');
  assert.deepEqual(trechos('Treino toda seg, qua, e sex 6h'), [['6h', 'hora']]);
});
// D2, rodada 1: entre "toda/todo" e a lista pode vir o período de uma repetição que tem dias (semana, quinzena, fim de
// semana, mês). Assim "toda semana na sexta" fica como "toda sexta" e "todo mês no dia 20" como "todo dia 20": nada vira
// data, e o título fica inteiro (a T6 lê a repetição).
test('frase: D2, "toda semana", "toda quinzena", "todo fim de semana" e "todo mês" antes da lista', () => {
  assert.deepEqual(ler('Pilates toda semana ter e qui 18h'), { data: null, hora: '18:00', titulo: 'Pilates toda semana ter e qui' });
  assert.deepEqual(ler('Treino toda semana seg qua sex 6h'), { data: null, hora: '06:00', titulo: 'Treino toda semana seg qua sex' });
  nada('Reunião toda semana na sexta');
  nada('Reunião toda semana, na sexta');
  assert.deepEqual(ler('Reunião toda semana na sexta 10h'), { data: null, hora: '10:00', titulo: 'Reunião toda semana na sexta' });
  nada('Feira toda semana sábado');
  assert.deepEqual(ler('Ensaio todas as semanas na quinta 19h'), { data: null, hora: '19:00', titulo: 'Ensaio todas as semanas na quinta' });
  nada('Coleta toda quinzena na sexta');
  assert.deepEqual(ler('Ensaio todo fim de semana sábado 15h'), { data: null, hora: '15:00', titulo: 'Ensaio todo fim de semana sábado' });
  nada('Pagar DAS todo mês no dia 20');
  nada('Aluguel todo mês dia 5');
  nada('Pagar todos os meses no dia 10');
  // o "na", "às", "de" antes de cada dia também é da lista
  assert.deepEqual(ler('Pilates toda semana na terça e na quinta 18h'), { data: null, hora: '18:00', titulo: 'Pilates toda semana na terça e na quinta' });
  assert.deepEqual(ler('Treino toda semana de segunda e quarta 7h'), { data: null, hora: '07:00', titulo: 'Treino toda semana de segunda e quarta' });
  assert.deepEqual(ler('Pilates toda semana às terça e quinta 18h'), { data: null, hora: '18:00', titulo: 'Pilates toda semana às terça e quinta' });
  assert.deepEqual(ler('Aula toda terça, na quinta e no sábado 19h'), { data: null, hora: '19:00', titulo: 'Aula toda terça, na quinta e no sábado' });
});
// D2, rodada 2: a hora e o período do dia de cada item também são da lista. Antes, a lista parava na hora, e o dia de
// depois virava a única data: "Pilates toda ter e qui 18h e sáb" gravava «Pilates toda ter e qui e» no sábado (a base
// não lia data nenhuma: eram duas), e "Forró toda qui 21h e sáb 22h" já lia o sábado na base.
test('frase: D2, a hora e o período do dia dentro da lista não fazem o dia de depois virar data', () => {
  const lista = (s, hora, titulo) => {
    assert.deepEqual(ler(s), { data: null, hora, titulo }, s);
    assert.equal(duvida(s), null, s + ': sem "Talvez"');
  };
  // os casos do achado: a hora sai do título como sempre; duas horas diferentes não leem nenhuma
  lista('Pilates toda ter e qui 18h e sáb', '18:00', 'Pilates toda ter e qui e sáb');
  assert.deepEqual(trechos('Pilates toda ter e qui 18h e sáb'), [['18h', 'hora']]);
  nada('Forró toda qui e sex 21h, sáb 22h');
  nada('Torra toda seg e qui 7h, sáb 8h');
  lista('Pilates toda ter e qui 18h, sáb também', '18:00', 'Pilates toda ter e qui, sáb também');
  nada('Aula toda ter e qui 19h e sábado 10h');
  nada('Inglês toda ter e qui de manhã, sábado à tarde');
  nada('Feira toda sexta e sábado de manhã e domingo');
  nada('Treino toda seg, qua e sex 6h; sáb 8h');
  lista('Pilates toda ter e qui às 18h e sábado de manhã', '18:00', 'Pilates toda ter e qui e sábado de manhã');
  lista('Torra toda seg e qui de manhã, sábado 8h', '08:00', 'Torra toda seg e qui de manhã, sábado');
  // um dia só antes da hora (a base já lia o dia de depois)
  nada('Forró toda qui 21h e sáb 22h');
  nada('Pilates toda terça 18h e quinta 19h');
  nada('Missa todo domingo 10h e quarta 19h');
  nada('Pilates toda terça-feira 18h e quinta-feira 19h');
  // as formas da hora: com minutos, "às" sem "h", "e meia", "horas", meio-dia, "em ponto" e "da manhã"
  lista('Pilates toda ter 18h30 e qui', '18:30', 'Pilates toda ter e qui');
  lista('Pilates toda ter 18:30 e qui', '18:30', 'Pilates toda ter e qui');
  lista('Pilates toda ter às 18 e qui', '18:00', 'Pilates toda ter e qui');
  lista('Pilates toda ter às 10 e meia e qui', '10:30', 'Pilates toda ter e qui');
  lista('Pilates toda ter às 18 horas e qui', '18:00', 'Pilates toda ter e qui');
  nada('Pilates toda ter 18 horas e qui');
  lista('Pilates toda ter ao meio-dia e qui', '12:00', 'Pilates toda ter e qui');
  lista('Pilates toda ter às 18h em ponto e qui', '18:00', 'Pilates toda ter em ponto e qui');
  lista('Corrida toda ter às 6h da manhã e qui', '06:00', 'Corrida toda ter e qui');
  lista('Pilates toda ter 18h e qui 18h', '18:00', 'Pilates toda ter e qui');
  // o número solto de 0 a 23 também (a frase não o lê como hora, mas a lista passa por cima dele)
  nada('Pilates toda ter e qui 18 e sáb');
  nada('Torra toda seg e qui 7, sáb 8');
  // o limite: um número que não é hora (24) ou uma data (15/12) acaba a lista, como uma palavra que não é dia
  assert.equal(ler('Pilates toda ter e qui 24 e sáb').data, '2026-12-12');
  assert.equal(ler('Pilates toda ter e qui 15/12 e sáb').data, null, 'duas datas (15/12 e sáb): nenhuma');
  // as faixas, os parênteses e a vírgula antes da hora
  assert.deepEqual({ ...ler('Aula toda ter 19-21h e qui'), termina: N.lerFrase('Aula toda ter 19-21h e qui', HOJE).termina }, { data: null, hora: '19:00', titulo: 'Aula toda ter e qui', termina: '21:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Aula toda ter 19 às 21h e qui'), termina: N.lerFrase('Aula toda ter 19 às 21h e qui', HOJE).termina }, { data: null, hora: '19:00', titulo: 'Aula toda ter e qui', termina: '21:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Aula toda ter das 19 às 21 e qui'), termina: N.lerFrase('Aula toda ter das 19 às 21 e qui', HOJE).termina }, { data: null, hora: '19:00', titulo: 'Aula toda ter e qui', termina: '21:00' }); // v19: o intervalo
  nada('Aula toda ter 19 a 21 e qui');
  nada('Aula toda terça e quinta das 19h às 21h e sábado das 10h às 12h');
  lista('Aula toda ter e qui 19h-21h, sáb 10h', '10:00', 'Aula toda ter e qui 19h-21h, sáb');
  nada('Treino toda seg, qua e sex (6h) e sáb (8h)');
  lista('Aula toda ter, 18h, e qui', '18:00', 'Aula toda ter, e qui');
  // os períodos
  nada('Corrida toda ter cedo e qui');
  nada('Corrida toda ter pela manhã e qui');
  nada('Corrida toda ter de madrugada e sáb');
  nada('Feira toda sexta no fim da tarde e sábado');
  nada('Futebol toda ter e qui à noite e domingo de manhã');
  nada('Pilates toda ter de manhã e qui à tarde');
  // o "dia N", o período da repetição antes da lista e a ligação só com espaço
  nada('Pagar todo dia 5 às 10h e dia 20');
  lista('Pagar todo dia 5 10h e dia 20', '10:00', 'Pagar todo dia 5 e dia 20');
  nada('Reunião toda semana na sexta 10h e na segunda 9h');
  nada('Pilates toda ter 18h qui 19h');
  lista('Pilates toda ter 18h sáb', '18:00', 'Pilates toda ter sáb');
  // a preposição do dia na ligação só com espaço (na rodada 1, o último dia virava a data)
  nada('Forró toda qui na sexta e no sábado');
  lista('Pilates toda terça no sábado 9h e no domingo', '09:00', 'Pilates toda terça no sábado e no domingo');
  nada('Trabalho toda seg a sex e sáb');
  // o dia da semana ligado só pelo espaço a um "dia N" também é da lista, como com a vírgula ou o "e"
  nada('Pagar todo dia 5 sexta');
  nada('Pagar todo dia 5, sexta');
  lista('Aluguel todo dia 10 segunda 9h', '09:00', 'Aluguel todo dia 10 segunda');
  // depois da lista, outra palavra ainda encerra a repetição, e o "dia N" depois de um dia só com espaço é o dia dito
  assert.deepEqual(ler('Ensaio toda ter e qui 19h, show no sábado'), { data: '2026-12-12', hora: '19:00', titulo: 'Ensaio toda ter e qui, show' });
  assert.deepEqual(ler('Aula toda terça 19h, reposição sábado 10h'), { data: '2026-12-12', hora: null, titulo: 'Aula toda terça 19h, reposição 10h' });
  assert.deepEqual(ler('Pilates toda ter e qui 18h dia 15'), { data: '2026-12-15', hora: '18:00', titulo: 'Pilates toda ter e qui' });
  assert.deepEqual(ler('Pilates toda ter e qui 18h amanhã'), { data: '2026-12-08', hora: '18:00', titulo: 'Pilates toda ter e qui' });
  // sem "toda/todo", nada muda: dois dias não leem nenhum
  assert.deepEqual(ler('Torra seg 7h e qui 8h'), { data: null, hora: null, titulo: 'Torra seg 7h e qui 8h' });
  assert.deepEqual(ler('Pilates terça 18h e sábado'), { data: null, hora: '18:00', titulo: 'Pilates terça e sábado' });
});
// Cada pedaço da hora casa de um jeito só no regex da lista. Com dois jeitos (o espaço de ", " no separador ou depois
// dele; "19h às 21h" como faixa ou como duas horas), uma lista longa que não fecha levava um tempo exponencial para
// falhar: ", 18h" × 20 levava 284 ms, e cada pedaço a mais dobrava o tempo.
test('frase: D2, uma lista longa com horas que não fecha é lida logo (sem retrocesso exponencial)', () => {
  for (const pedaco of [', 18h', ' 19h às 21h', ' 19 às 21h', ', 18', ' (18h)', ' às 10 e meia', ', de manhã', ' 18h e 30']) {
    const s = 'Aula toda ter' + pedaco.repeat(24) + ' x sexta';
    const t = performance.now();
    const r = N.lerFrase(s, HOJE);
    const ms = performance.now() - t;
    assert.ok(ms < 150, `${JSON.stringify(pedaco)} × 24: ${ms.toFixed(1)} ms`);
    assert.equal(r.data, '2026-12-11', `${JSON.stringify(pedaco)} × 24: a lista acaba no "x", e a sexta é lida`);
  }
});
test('frase: sem "toda/todo", a lista de dias continua como antes; fora da lista, o dia volta a ser lido', () => {
  // "Torra seg e qui 7h": dois dias diferentes não leem nenhum, e a hora sai (como antes da Onda 4)
  assert.deepEqual(ler('Torra seg e qui 7h'), { data: null, hora: '07:00', titulo: 'Torra seg e qui' });
  assert.deepEqual(ler('Torra seg qui 7h'), { data: null, hora: '07:00', titulo: 'Torra seg qui' });
  // "todo"/"toda" que não abre uma lista de dias (nem um período dela) não tira a data de depois
  assert.deepEqual(ler('Levar todo o estoque na sexta'), { data: '2026-12-11', hora: null, titulo: 'Levar todo o estoque' });
  assert.deepEqual(ler('Toda Hora Café sexta 10h'), { data: '2026-12-11', hora: '10:00', titulo: 'Toda Hora Café' });
  assert.deepEqual(ler('Pagar toda a dívida amanhã'), { data: '2026-12-08', hora: null, titulo: 'Pagar toda a dívida' });
  assert.deepEqual(ler('Todo o pessoal no sábado'), { data: '2026-12-12', hora: null, titulo: 'Todo o pessoal' });
  assert.deepEqual(ler('Feira todo dia sexta'), { data: '2026-12-11', hora: null, titulo: 'Feira todo dia' });
  assert.deepEqual(ler('Aniversário todo ano dia 5 de maio'), { data: '2027-05-05', hora: null, titulo: 'Aniversário todo ano' });
  // o período seguido de outra palavra encerra a repetição
  assert.deepEqual(ler('Toda semana reunião na sexta'), { data: '2026-12-11', hora: null, titulo: 'Toda semana reunião' });
  assert.deepEqual(ler('Reunião toda semana com o chefe na sexta'), { data: '2026-12-11', hora: null, titulo: 'Reunião toda semana com o chefe' });
  // a lista acaba na primeira palavra que não é dia: o "sábado" de depois é lido
  assert.deepEqual(ler('Ensaio toda ter e qui, show no sábado'), { data: '2026-12-12', hora: null, titulo: 'Ensaio toda ter e qui, show' });
  // o "dia N" depois de um dia só com espaço não é da lista: é o dia dito
  assert.deepEqual(ler('Pilates toda ter e qui dia 15'), { data: '2026-12-15', hora: null, titulo: 'Pilates toda ter e qui' });
});

// ---- dia N ----
test('frase: "dia 20" exige a palavra "dia"; "no dia 20" leva a preposição', () => {
  assert.equal(ler('Consulta dia 20').data, '2026-12-20');
  assert.deepEqual(trechos('Consulta no dia 20'), [['no dia 20', 'data']]);
  assert.equal(ler('Consulta no dia 20').titulo, 'Consulta');
  nada('Consulta 20');
});
test('frase: "dia N" de hoje é hoje; que já passou vai para o mês seguinte', () => {
  assert.equal(ler('Pagar dia 7').data, '2026-12-07');
  assert.equal(ler('Pagar dia 5').data, '2027-01-05'); // virada de ano
  assert.equal(ler('Pagar dia 5', '2027-03-10').data, '2027-04-05');
});
test('frase: "dia 31" em mês sem 31 vai para o próximo mês que tenha', () => {
  assert.equal(ler('Pagar dia 31', '2027-04-10').data, '2027-05-31');
  assert.equal(ler('Pagar dia 31', '2027-01-31').data, '2027-01-31');
  assert.equal(ler('Pagar dia 30', '2027-02-01').data, '2027-03-30');
});
test('frase: "dia 29" e fevereiro: bissexto sim, comum não', () => {
  assert.equal(ler('Pagar dia 29', '2028-02-10').data, '2028-02-29');
  assert.equal(ler('Pagar dia 29', '2027-02-10').data, '2027-03-29');
});
test('frase: "dia 0", "dia 32" e "dia 15h" não são datas', () => {
  nada('Lote dia 0');
  nada('Lote dia 32');
  assert.deepEqual(ler('Bom dia 15h'), { data: null, hora: '15:00', titulo: 'Bom dia' });
});

// ---- dd/mm e "N de mês" ----
test('frase: "20/12" e "20/12/2027"', () => {
  assert.deepEqual(ler('Natal em família 20/12'), { data: '2026-12-20', hora: null, titulo: 'Natal em família' });
  assert.equal(ler('Viagem 20/12/2027').data, '2027-12-20');
  assert.equal(ler('Viagem 20/12/27').data, '2027-12-20');
  assert.equal(ler('Viagem 5/01').data, '2027-01-05'); // um dos dois com 2 dígitos basta
  nada('Viagem 5/1'); // os dois com 1 dígito: parece fração
});
test('frase: dd/mm sem ano que já passou vai para o ano seguinte; o de hoje é hoje', () => {
  assert.equal(ler('Feira 05/12').data, '2027-12-05');
  assert.equal(ler('Feira 07/12').data, '2026-12-07');
  assert.equal(ler('Feira 10/01').data, '2027-01-10');
});
test('frase: datas inválidas não são lidas (31/02, 31/04, 13/13, 00/12)', () => {
  nada('Lote 31/02');
  nada('Lote 31/04');
  nada('Lote 13/13');
  nada('Lote 00/12');
});
test('frase: 29/02 com e sem ano bissexto', () => {
  assert.equal(ler('Festa 29/02/2028').data, '2028-02-29');
  nada('Festa 29/02/2027');
  nada('Festa 29/02'); // 2027 não é bissexto e o de 2028 fica longe demais: não lê
  assert.equal(ler('Festa 29/02', '2027-03-01').data, '2028-02-29');
});
test('frase: "25 de dezembro" e "dia 3 de março de 2027"', () => {
  assert.deepEqual(ler('Natal 25 de dezembro'), { data: '2026-12-25', hora: null, titulo: 'Natal' });
  assert.equal(ler('Feira dia 3 de março de 2027').data, '2027-03-03');
  assert.equal(ler('Feira 3 de marco').data, '2027-03-03');
  nada('Feira 31 de abril');
});

// ---- horas ----
test('frase: "15h", "15h30", "15:30", "15h30min", "15hs"', () => {
  assert.equal(ler('Reunião 15h').hora, '15:00');
  assert.equal(ler('Reunião 15h30').hora, '15:30');
  assert.equal(ler('Reunião 15:30').hora, '15:30');
  assert.equal(ler('Reunião 15h30min').hora, '15:30');
  assert.deepEqual(ler('aula 15hs'), { data: null, hora: '15:00', titulo: 'aula' });
  assert.equal(ler('Reunião 9h').hora, '09:00');
  assert.equal(ler('Reunião às 0h30').hora, '00:30');
});
test('frase: "às 9", "às 9h", "as 9" no fim; a preposição sai junto', () => {
  assert.deepEqual(ler('Dentista às 9'), { data: null, hora: '09:00', titulo: 'Dentista' });
  assert.deepEqual(trechos('Dentista às 9h'), [['às 9h', 'hora']]);
  assert.equal(ler('Ligar as 9').hora, '09:00');
  assert.equal(ler('Ligar às 9 horas').titulo, 'Ligar');
});
test('frase: "da manhã", "da tarde", "da noite", "da madrugada"', () => {
  assert.equal(ler('Torra 9h da manhã').hora, '09:00');
  assert.deepEqual(ler('Show 9h da noite'), { data: null, hora: '21:00', titulo: 'Show' });
  assert.equal(ler('Café às 3 da tarde').hora, '15:00');
  assert.equal(ler('Show 12h da noite').hora, '00:00');
  assert.equal(ler('Voo 3h da madrugada').hora, '03:00');
  assert.equal(ler('Show 21h da noite').hora, '21:00');
  nada('Treino 15h da manhã');
});
test('frase: "meio-dia" (e "ao meio dia"); "meio dia" sozinho é metade do dia', () => {
  assert.deepEqual(ler('Almoço ao meio-dia'), { data: null, hora: '12:00', titulo: 'Almoço' });
  assert.equal(ler('Almoço meio-dia').hora, '12:00');
  assert.equal(ler('Almoço ao meio dia').hora, '12:00');
  nada('Folga meio dia');
});
test('frase: "Plantão 24h" fica (24h não é hora de início)', () => {
  nada('Plantão 24h');
  nada('Farmácia 24hs');
  nada('Plantão 25h');
});
test('frase: quantidades ficam no título (250g, 12kg, 40 pacotes, 3 lotes, 2/3, números soltos)', () => {
  nada('Comprar 250g de café');
  nada('Torra 12kg');
  nada('Entregar 40 pacotes');
  nada('Torrar 3 lotes');
  nada('Usar 2/3 da massa');
  nada('Sala 15 bloco 2');
  nada('Ligar 15');
});
test('frase: "as 3 caixas" é quantidade; "as 9 com o Zé" é hora', () => {
  nada('Comprar as 3 caixas');
  assert.deepEqual(ler('Ligar as 9 com o Zé'), { data: null, hora: '09:00', titulo: 'Ligar com o Zé' });
  // com acento não há dúvida
  assert.equal(ler('Encontro às 3 crianças').hora, '03:00');
});
test('frase: duração não é horário ("1h30 de aula", "por 2h", "8h por dia", "em 2h", "aula de 1h")', () => {
  nada('1h30 de aula');
  nada('Estudar por 2h');
  nada('Trabalho 8h por dia');
  nada('Voltar em 2h');
  nada('Aula de 1h');
  // "de" seguido de dia não é duração (e, desde a rodada 2 da revisão final, "de sexta" vale como data mas fica no título)
  assert.deepEqual(ler('Ensaio 15h de sexta'), { data: '2026-12-11', hora: '15:00', titulo: 'Ensaio de sexta' });
});
test('frase: hora só com fronteira de palavra ("R15h", "15h2" e "a15h" não)', () => {
  nada('Modelo R15h');
  nada('Peça 15h2');
  nada('Código a15h');
});

// ---- ambiguidade e combinações ----
test('frase: duas datas diferentes não leem nenhuma; a hora continua', () => {
  assert.deepEqual(ler('Reunião de sexta remarcada para segunda 10h'), { data: null, hora: '10:00', titulo: 'Reunião de sexta remarcada para segunda' });
});
test('frase: um intervalo ("das 9h às 11h") lê o começo e o término; duas horas soltas não leem hora', () => {
  assert.deepEqual({ ...ler('Reunião das 9h às 11h'), termina: N.lerFrase('Reunião das 9h às 11h', HOJE).termina }, { data: null, hora: '09:00', titulo: 'Reunião', termina: '11:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Plantão 15h-17h'), termina: N.lerFrase('Plantão 15h-17h', HOJE).termina }, { data: null, hora: '15:00', titulo: 'Plantão', termina: '17:00' }); // v19: o intervalo
});
test('frase: a mesma data dita duas vezes ("sexta, dia 11") vale e as duas saem', () => {
  assert.deepEqual(ler('Ensaio sexta, dia 11, 15h'), { data: '2026-12-11', hora: '15:00', titulo: 'Ensaio' });
});
test('frase: data e hora em qualquer ordem e lugar', () => {
  assert.deepEqual(ler('Dentista amanhã às 15h'), { data: '2026-12-08', hora: '15:00', titulo: 'Dentista' });
  assert.deepEqual(ler('15h amanhã dentista'), { data: '2026-12-08', hora: '15:00', titulo: 'dentista' });
  assert.deepEqual(ler('Ensaio do trio no dia 20 às 19:30 na casa do Zé'), { data: '2026-12-20', hora: '19:30', titulo: 'Ensaio do trio na casa do Zé' });
});

// ---- título limpo ----
test('frase: título que ficaria vazio não perde o texto', () => {
  assert.deepEqual(ler('amanhã 15h'), { data: '2026-12-08', hora: '15:00', titulo: 'amanhã 15h' });
  assert.deepEqual(ler(' Amanhã, 15h! '), { data: '2026-12-08', hora: '15:00', titulo: 'Amanhã, 15h!' });
});
test('frase: espaços e pontuação arrumados', () => {
  assert.equal(ler('Dentista, amanhã, 15h').titulo, 'Dentista');
  assert.equal(ler('Dentista amanhã.').titulo, 'Dentista.');
  assert.equal(ler('Bate-papo amanhã - 15h').titulo, 'Bate-papo');
  assert.equal(ler('Dentista (amanhã)').titulo, 'Dentista');
  assert.equal(ler('Ensaio amanhã - trio').titulo, 'Ensaio - trio');
  assert.equal(ler('Ensaio   amanhã   com o trio').titulo, 'Ensaio com o trio');
});
test('frase: a maiúscula digitada no começo passa para a nova primeira palavra (se ela é toda minúscula); minúscula fica minúscula', () => {
  assert.equal(ler('Amanhã dentista').titulo, 'Dentista');
  assert.equal(ler('amanhã dentista').titulo, 'dentista');
  assert.equal(ler('Amanhã iPhone na assistência').titulo, 'iPhone na assistência');
  assert.equal(ler('Dentista amanhã com Dr. Zé').titulo, 'Dentista com Dr. Zé');
});
test('tirarTrechos: remove só os trechos pedidos (a data sugerida e não aceita fica)', () => {
  const s = 'Dentista sexta 15h';
  const r = N.lerFrase(s, HOJE);
  assert.equal(N.tirarTrechos(s, r.trechos.filter((t) => t.tipo === 'hora')), 'Dentista sexta');
  assert.equal(N.tirarTrechos(s, r.trechos.filter((t) => t.tipo === 'data')), 'Dentista 15h');
  assert.equal(N.tirarTrechos(s, []), s);
});
test('frase: emoji e acentos não desalinham os trechos', () => {
  const s = '🎶 Forró amanhã 22h 🎶';
  assert.deepEqual(trechos(s), [['amanhã', 'data'], ['22h', 'hora']]);
  assert.equal(ler(s).titulo, '🎶 Forró 🎶');
});
test('frase: texto que não é string não quebra', () => {
  assert.deepEqual(ler(null), { data: null, hora: null, titulo: '' });
  assert.deepEqual(ler(undefined), { data: null, hora: null, titulo: '' });
});

// ---- revisão da T1 (rodada 1) ----
test('frase: vírgula que sobra antes do ponto final some ("Dentista, amanhã." → "Dentista.")', () => {
  assert.equal(ler('Dentista, amanhã.').titulo, 'Dentista.');
  assert.equal(ler('Dentista amanhã, às 15h.').titulo, 'Dentista.');
  assert.equal(ler('Ir ao dentista amanhã, 15h.').titulo, 'Ir ao dentista.');
  assert.equal(ler('Dentista, amanhã!').titulo, 'Dentista!');
  assert.equal(ler('Dentista (amanhã, 15h)').titulo, 'Dentista');
  assert.equal(ler('Ligar. Amanhã, levar o lote').titulo, 'Ligar. levar o lote');
  assert.equal(ler('Dentista; amanhã: 15h?').titulo, 'Dentista?');
  assert.equal(ler('Show (sexta, 21h).').titulo, 'Show.');
});
test('frase: faixa de horas é lida inteira (começo e término); sem cara de hora, ou de dias, não é lida pela ponta final', () => {
  assert.deepEqual({ ...ler('Ensaio das 8 às 10'), termina: N.lerFrase('Ensaio das 8 às 10', HOJE).termina }, { data: null, hora: '08:00', titulo: 'Ensaio', termina: '10:00' }); // v19: o intervalo
  nada('Ensaio 8 às 10');
  nada('Baile 22 às 2');
  assert.deepEqual({ ...ler('Ensaio de 8h a 10h'), termina: N.lerFrase('Ensaio de 8h a 10h', HOJE).termina }, { data: null, hora: '08:00', titulo: 'Ensaio', termina: '10:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Torra 7 às 9h'), termina: N.lerFrase('Torra 7 às 9h', HOJE).termina }, { data: null, hora: '07:00', titulo: 'Torra', termina: '09:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Aula 14 às 16h'), termina: N.lerFrase('Aula 14 às 16h', HOJE).termina }, { data: null, hora: '14:00', titulo: 'Aula', termina: '16:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Ensaio 8h a 10'), termina: N.lerFrase('Ensaio 8h a 10', HOJE).termina }, { data: null, hora: '08:00', titulo: 'Ensaio', termina: '10:00' }); // v19: o intervalo
  assert.deepEqual({ ...ler('Ensaio 8-10h'), termina: N.lerFrase('Ensaio 8-10h', HOJE).termina }, { data: null, hora: '08:00', titulo: 'Ensaio', termina: '10:00' }); // v19: o intervalo
  nada('Viagem Caruaru 20 a 25/06');
  nada('Viagem 20/06 a 25');
  nada('Férias 20 a 25 de junho');
  nada('Viagem dia 20 a 25');
  nada('Festival 20 até 22/12');
});
test('frase: número de data antes de "às" não é faixa ("dia 20 às 19h", "20/12 às 15h")', () => {
  assert.deepEqual(ler('Ensaio dia 20 às 19h'), { data: '2026-12-20', hora: '19:00', titulo: 'Ensaio' });
  assert.deepEqual(ler('Dentista 20/12 às 15h'), { data: '2026-12-20', hora: '15:00', titulo: 'Dentista' });
  assert.deepEqual(ler('Show 25 de dezembro às 20h'), { data: '2026-12-25', hora: '20:00', titulo: 'Show' });
});
test('frase: "DAS" em maiúsculas é a guia do Simples; "das N" sem "h" não é lido', () => {
  nada('Pagar DAS 20');
  nada('Pagar o DAS 15');
  nada('Bloco das 10');
  nada('Ônibus das 6');
  nada('Separar AS 3');
  // com "h", acento ou período continua hora
  assert.equal(ler('Ônibus das 6h').hora, '06:00');
  assert.equal(ler('Ônibus das 6 da manhã').hora, '06:00');
  assert.equal(ler('Ligar ÀS 9').hora, '09:00');
  assert.equal(ler('Ligar as 9').hora, '09:00');
});
test('frase: "seg" depois de número são segundos', () => {
  nada('Descanso 30 seg entre lotes');
  nada('Torra 9 min 30 seg');
  nada('Teste torra: 1º crack 45 seg');
  assert.equal(ler('Feira seg').data, '2026-12-14');
});
test('frase: "Dom" nome próprio e "dom" substantivo não são domingo', () => {
  nada('Visita Dom Hélder Câmara');
  nada('Café com Seu Dom Pedro');
  nada('Ensaiar dom de tocar');
  nada('Agradecer o dom');
  assert.deepEqual(ler('Entrega na Dom Bosco 15h'), { data: null, hora: '15:00', titulo: 'Entrega na Dom Bosco' });
  assert.equal(ler('Feira dom 9h').data, '2026-12-13');
  assert.equal(ler('Feira dom de manhã').data, '2026-12-13');
});
test('frase: nome do dia como ordinal na música ("segunda voz", "sexta corda", "a quinta faixa")', () => {
  nada('Ensaio segunda voz');
  nada('Trocar sexta corda');
  nada('Afinar quarta corda do violão');
  nada('Gravar a segunda sanfona');
  nada('Segunda guitarra no ensaio');
  nada('Sexta música do show');
  nada('Tocar a quinta faixa');
  // com preposição de data continua dia
  assert.equal(ler('Ensaio na quinta').data, '2026-12-10');
  assert.equal(ler('Ensaio quinta com a segunda voz').data, '2026-12-10');
});
test('frase: "quinta da semana que vem" é a da semana seguinte (semana de domingo a sábado, como na aba Semana)', () => {
  assert.deepEqual(ler('Ensaio quinta da semana que vem'), { data: '2026-12-17', hora: null, titulo: 'Ensaio' });
  assert.deepEqual(ler('Show sexta da outra semana'), { data: '2026-12-18', hora: null, titulo: 'Show' });
  assert.equal(ler('Show sexta da próxima semana').data, '2026-12-18');
  assert.equal(ler('Show na sexta-feira da semana que vem').data, '2026-12-18');
  assert.equal(ler('Feira qui da semana que vem').data, '2026-12-17');
  // no sábado, a segunda da semana que vem é depois de amanhã
  assert.equal(ler('Banco segunda da semana que vem', '2026-12-12').data, '2026-12-14');
  // "sexta que vem" continua a próxima sexta
  assert.equal(ler('Show sexta que vem').data, '2026-12-11');
});
test('frase: "Nh" de 0 a 5 sem "às" nem período é duração ("Aula de zabumba 1h30", "Torra 1h")', () => {
  nada('Aula de zabumba 1h30');
  nada('Torra 1h');
  nada('Torra 1h15');
  nada('Viagem 5h');
  assert.equal(ler('Torra às 5h').hora, '05:00');
  assert.equal(ler('Torra 5h da manhã').hora, '05:00');
  assert.equal(ler('Reunião às 0h30').hora, '00:30');
  assert.equal(ler('Torra 6h').hora, '06:00');
});
test('frase: abreviação com ponto antes de maiúscula ainda é dia ("Sex. Dentista"); conectores de faixa não pegam data com hora ("20/12 - 15h")', () => {
  assert.deepEqual(ler('Sex. Dentista'), { data: '2026-12-11', hora: null, titulo: 'Dentista' });
  assert.deepEqual(ler('Dentista 20/12 - 15h'), { data: '2026-12-20', hora: '15:00', titulo: 'Dentista' });
  assert.deepEqual(ler('Ensaio dia 20 - 19h'), { data: '2026-12-20', hora: '19:00', titulo: 'Ensaio' });
  assert.deepEqual({ ...ler('Ensaio 19h às 22h'), termina: N.lerFrase('Ensaio 19h às 22h', HOJE).termina }, { data: null, hora: '19:00', titulo: 'Ensaio', termina: '22:00' }); // v19: o intervalo
  nada('Pagar DAS 15h');
});

// ---- rodada 2: "e meia" / "e N" depois da hora; emoticons no título ----
test('frase: "às 10 e meia", "meio-dia e meia", "15h e meia", "às 9 e 15" leem os minutos e saem inteiros do título', () => {
  assert.deepEqual(ler('Ensaio às 10 e meia'), { data: null, hora: '10:30', titulo: 'Ensaio' });
  assert.deepEqual(ler('Almoço meio-dia e meia'), { data: null, hora: '12:30', titulo: 'Almoço' });
  assert.deepEqual(ler('Ensaio 15h e meia'), { data: null, hora: '15:30', titulo: 'Ensaio' });
  assert.deepEqual(ler('Ensaio às 9 e 15'), { data: null, hora: '09:15', titulo: 'Ensaio' });
  assert.deepEqual(ler('Ensaio às 10 e meia com Zé'), { data: null, hora: '10:30', titulo: 'Ensaio com Zé' });
  assert.deepEqual(trechos('Ensaio às 10 e meia com Zé'), [['às 10 e meia', 'hora']]);
});
test('frase: minutos por extenso, com "min", sem acento e com período', () => {
  assert.equal(ler('Ligar às 9 e quinze').hora, '09:15');
  assert.equal(ler('Ligar às 9 e quarenta e cinco').hora, '09:45');
  assert.equal(ler('Ligar às 9 e 05').hora, '09:05');
  assert.equal(ler('Ligar às 9 e 15 min').hora, '09:15');
  assert.deepEqual(ler('Ligar as 10 e meia amanhã'), { data: '2026-12-08', hora: '10:30', titulo: 'Ligar' });
  assert.deepEqual(ler('Forró às 9 e meia da noite'), { data: null, hora: '21:30', titulo: 'Forró' });
  assert.deepEqual(ler('Torra 7h e meia da manhã'), { data: null, hora: '07:30', titulo: 'Torra' });
  assert.deepEqual(ler('Ensaio amanhã às 10h e meia no teatro'), { data: '2026-12-08', hora: '10:30', titulo: 'Ensaio no teatro' });
});
test('frase: "e N" que não dá para ler como minutos deixa a hora em dúvida (nada de hora errada com lixo no título)', () => {
  nada('Ensaio às 9 e 15 pessoas');
  nada('Reunião às 10 e meia dúzia de gente');
  nada('Torra às 9h e 15h');
  nada('Ensaio 15:30 e meia');
  nada('Ensaio 15h30 e meia');
  nada('Ligar às 9 e 75');
  // a data da frase continua lida
  assert.deepEqual(ler('Ensaio amanhã às 9 e 15 pessoas'), { data: '2026-12-08', hora: null, titulo: 'Ensaio às 9 e 15 pessoas' });
  // duração e faixa continuam fora
  nada('Torra 1h e meia');
  nada('Estudo 2h e meia de aula');
  nada('Ensaio das 9 e meia às 11');
  nada('Ensaio às 10 e meia às 12');
});
test('frase: emoticons longe (ou perto) do trecho ficam como foram digitados', () => {
  assert.equal(ler('Festa amanhã :)').titulo, 'Festa :)');
  assert.equal(ler('Festa :) amanhã').titulo, 'Festa :)');
  assert.equal(ler('Churrasco amanhã ;)').titulo, 'Churrasco ;)');
  assert.equal(ler('Festa:) amanhã').titulo, 'Festa:)');
  assert.equal(ler('Prova amanhã :( ').titulo, 'Prova :(');
  assert.equal(ler('Festa amanhã :D').titulo, 'Festa :D');
  // a pontuação deixada pelo corte continua arrumada
  assert.equal(ler('Dentista, amanhã.').titulo, 'Dentista.');
  assert.equal(ler('Show (dentista, sexta)').titulo, 'Show (dentista)');
});
test('frase: "e meia" seguido de outra palavra ainda é hora; "e meia-noite" e "e meia hora" não', () => {
  assert.deepEqual(ler('Amanhã às 10 e meia ensaio geral'), { data: '2026-12-08', hora: '10:30', titulo: 'Ensaio geral' });
  nada('Ensaio 10h e meia-noite');
  nada('Estudar às 9 e meia hora de leitura');
  nada('Show às 21h e meia entrada');
});

// ---- revisão final da onda 2: nome de lugar e de festa não vira data (um falso positivo tira texto do título e
// joga o compromisso meses à frente; um falso negativo só deixa o dia por escolher). Hoje = segunda, 07/12/2026.
const duvida = (s, hoje = HOJE) => { const r = N.lerFrase(s, hoje); return r.duvida ? JSON.parse(JSON.stringify(r.duvida)) : null; };
test('frase: "N de <mês>" logo depois de palavra de lugar ou instituição não é lido; vira só sugestão e o título fica', () => {
  // (rodada 2: com o mês em minúscula, só quando a data passa de ~2 meses; "Reunião Escola 15 de dezembro", que era
  // sugestão, agora é lida — ver o teste dos falsos negativos)
  const casos = [
    ['Feira na Av. 7 de Setembro', '2027-09-07', '7 de Setembro'],
    ['Ato na Praça 15 de Novembro', '2027-11-15', '15 de Novembro'],
    ['Loja na Rua 25 de Março', '2027-03-25', '25 de Março'],
    ['Hospital 9 de Julho exame', '2027-07-09', '9 de Julho'],
    ['Encontro na R. 15 de novembro', '2027-11-15', '15 de novembro'],
    ['Feira na Avenida 7 de setembro', '2027-09-07', '7 de setembro'],
    ['Visita ao Edifício 25 de Janeiro', '2027-01-25', '25 de Janeiro'],
  ];
  for (const [s, data, trecho] of casos) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    const d = duvida(s);
    assert.equal(d.data, data, s);
    assert.deepEqual(d.trechos.map((x) => s.slice(x.ini, x.fim)), [trecho], s);
  }
});
test('frase: "Colégio 7 de Setembro 14h" lê só a hora; a data fica como sugestão e o nome no título', () => {
  assert.deepEqual(ler('Colégio 7 de Setembro 14h'), { data: null, hora: '14:00', titulo: 'Colégio 7 de Setembro' });
  assert.equal(duvida('Colégio 7 de Setembro 14h').data, '2027-09-07');
});
test('frase: mês em maiúscula logo depois de outra palavra em maiúscula (que não abre o título) é nome', () => {
  assert.deepEqual(ler('Reunião na Escola Estadual 15 de Novembro'), { data: null, hora: null, titulo: 'Reunião na Escola Estadual 15 de Novembro' });
  assert.equal(duvida('Reunião na Escola Estadual 15 de Novembro').data, '2027-11-15');
  assert.equal(duvida('Show no Teatro Guaíra 15 de Novembro').data, '2027-11-15');
  // a primeira palavra do título não conta (o teclado já põe maiúscula): continua data
  assert.deepEqual(ler('Aniversário 25 de Dezembro'), { data: '2026-12-25', hora: null, titulo: 'Aniversário' });
  // mês minúsculo depois de nome próprio: data
  assert.equal(ler('Aniversário da Ana 25 de dezembro').data, '2026-12-25');
});
test('frase: dia da semana em maiúscula no meio do título seguido de palavra em maiúscula é nome ("Sábado Maluco")', () => {
  assert.deepEqual(ler('Show do Sábado Maluco'), { data: null, hora: null, titulo: 'Show do Sábado Maluco' });
  assert.equal(duvida('Show do Sábado Maluco').data, '2026-12-12');
  // no fim do título (sem "do"/"da" antes, que desde a rodada 2 fazem de "Show do Sábado" um nome), ou seguido de
  // minúscula ou de hora: continua o dia
  assert.equal(ler('Show no Sábado').data, '2026-12-12');
  assert.equal(ler('Reunião Sexta-Feira 10h').data, '2026-12-11');
  assert.equal(ler('Sábado Maluco no Pátio').data, '2026-12-12', 'na primeira palavra, o teclado pôs a maiúscula');
});
test('frase: "sexta-feira santa", "da paixão" e outras festas não são lidas nem sugeridas', () => {
  for (const s of ['Sexta-feira santa', 'Sexta-feira da paixão', 'Missa sexta santa', 'Quarta-feira de cinzas', 'Sábado de Aleluia', 'Almoço domingo de Páscoa', 'Bloco terça de carnaval']) {
    const r = N.lerFrase(s, HOJE);
    assert.equal(r.data, null, s);
    assert.equal(r.duvida, null, s);
    assert.equal(r.tituloLimpo, s, s);
  }
  assert.deepEqual(ler('Missa sexta-feira santa 19h'), { data: null, hora: '19:00', titulo: 'Missa sexta-feira santa' });
});
test('frase: faixa de dias da semana ("seg a sex", "de segunda a sexta") é rotina, não um dia', () => {
  assert.deepEqual(ler('Seg a sex 8h academia'), { data: null, hora: '08:00', titulo: 'Seg a sex academia' });
  assert.deepEqual(ler('Plantão de segunda a sexta'), { data: null, hora: null, titulo: 'Plantão de segunda a sexta' });
  assert.equal(ler('Aula seg-sex 7h').data, null);
  assert.equal(ler('Obra de segunda-feira até sexta-feira').data, null);
  assert.equal(N.lerFrase('Seg a sex 8h academia', HOJE).duvida, null);
  // "até sexta" sozinho continua sendo o dia (prazo)
  assert.equal(ler('Entregar até sexta').data, '2026-12-11');
});
test('frase: uma data dita sem dúvida vale e a do nome fica no título ("Feira na Av. 7 de Setembro amanhã")', () => {
  assert.deepEqual(ler('Feira na Av. 7 de Setembro amanhã'), { data: '2026-12-08', hora: null, titulo: 'Feira na Av. 7 de Setembro' });
  assert.equal(duvida('Feira na Av. 7 de Setembro amanhã'), null, 'sem sugestão: o dia já foi dito');
  assert.deepEqual(ler('Reunião na Escola 15 de Novembro sexta'), { data: '2026-12-11', hora: null, titulo: 'Reunião na Escola 15 de Novembro' });
});
test('frase: os positivos de antes continuam ("dentista 15 de dezembro", "dia 7 de setembro reunião", "ensaio sexta 19h")', () => {
  assert.deepEqual(ler('dentista 15 de dezembro'), { data: '2026-12-15', hora: null, titulo: 'dentista' });
  assert.deepEqual(ler('dia 7 de setembro reunião'), { data: '2027-09-07', hora: null, titulo: 'reunião' });
  assert.deepEqual(ler('ensaio sexta 19h'), { data: '2026-12-11', hora: '19:00', titulo: 'ensaio' });
  assert.deepEqual(ler('Dentista 15 de dezembro'), { data: '2026-12-15', hora: null, titulo: 'Dentista' });
  assert.deepEqual(ler('Ato na praça no dia 15 de novembro'), { data: '2027-11-15', hora: null, titulo: 'Ato na praça' }, '"no dia" deixa claro que é data');
  assert.equal(duvida('dentista 15 de dezembro'), null);
});

// ---- revisão final da onda 2, rodada 2: nome próprio com dia da semana (falsos positivos) e mês em maiúscula sem
// lugar (falsos negativos). Hoje = segunda, 07/12/2026: sex 11, sáb 12, dom 13, seg 14.
const lido = (s, hoje = HOJE) => JSON.parse(JSON.stringify(N.lerFrase(s, hoje)));
test('frase: "do"/"da" + dia da semana sem hora logo depois é nome — no máximo a sugestão, e o texto fica no título', () => {
  for (const [s, data] of [['Bar do Sábado', '2026-12-12'], ['Feira da Sexta', '2026-12-11'], ['Forró do Domingo', '2026-12-13'],
    ['bar do sábado', '2026-12-12'], ['Forró do Domingo no Sítio', '2026-12-13'], ['Feira do sáb', '2026-12-12']]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    const d = duvida(s);
    assert.equal(d.data, data, s);
    assert.deepEqual(d.trechos.map((x) => s.slice(x.ini, x.fim)), [s.match(/(?:do|da) (\S+)/)[1]], s + ': a sugestão mostra só o dia');
  }
  // outra data dita vale e o nome fica, com ou sem hora logo depois do dia (sem outra data, "Bar do Sábado 20h" vale
  // como "de": veja a T0 da Onda 3)
  assert.deepEqual(ler('Feira da Sexta amanhã'), { data: '2026-12-08', hora: null, titulo: 'Feira da Sexta' });
  assert.deepEqual(ler('Bar do Sábado 20h amanhã'), { data: '2026-12-08', hora: '20:00', titulo: 'Bar do Sábado' });
  // "da sexta que vem", "do sábado da semana que vem": é a data
  assert.deepEqual(ler('Ensaio da sexta que vem'), { data: '2026-12-11', hora: null, titulo: 'Ensaio' });
  assert.equal(ler('Baile do sábado da semana que vem').data, '2026-12-19');
});
test('frase: "de" + dia da semana aplica a data, mas o trecho fica no título', () => {
  assert.deepEqual(ler('Pagode de Sábado'), { data: '2026-12-12', hora: null, titulo: 'Pagode de Sábado' });
  assert.deepEqual(ler('Missa de Domingo 10h'), { data: '2026-12-13', hora: '10:00', titulo: 'Missa de Domingo' });
  assert.deepEqual(ler('Pelada de quarta'), { data: '2026-12-09', hora: null, titulo: 'Pelada de quarta' });
  assert.deepEqual(ler('Corrida de dom 6h'), { data: '2026-12-13', hora: '06:00', titulo: 'Corrida de dom' });
  // o trecho é lido (a faixa o mostra) com `fica`; tirarTrechos não o tira, a hora sai
  const r = lido('Missa de Domingo 10h');
  assert.deepEqual(r.trechos.map((t) => ['Missa de Domingo 10h'.slice(t.ini, t.fim), t.tipo, !!t.fica]), [['de Domingo', 'data', true], ['10h', 'hora', false]]);
  assert.equal(N.tirarTrechos('Missa de Domingo 10h', r.trechos), 'Missa de Domingo');
  assert.equal(r.duvida, null);
  // duas datas diferentes continuam sem ler nenhuma
  assert.deepEqual(ler('Reunião de sexta remarcada para segunda 10h'), { data: null, hora: '10:00', titulo: 'Reunião de sexta remarcada para segunda' });
});
test('frase: dia da semana em maiúscula logo depois de palavra de lugar em maiúscula ("Cine Sexta") é nome; "Dentista Sexta 14h" e "Reunião Segunda" são o dia', () => {
  // ("Ensaio com Trio Domingo" saiu desta lista na T0 da Onda 3: nome que não é de lugar deixa o dia ser lido)
  for (const [s, data] of [['Cine Sexta', '2026-12-11'], ['Filme no Cine Sexta', '2026-12-11'], ['Bloco Segunda Sem Lei', '2026-12-14']]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    assert.equal(duvida(s).data, data, s);
  }
  // a 1ª palavra do título (maiúscula do teclado) só conta se é de lugar ("Cine"): estes continuam lidos
  assert.deepEqual(ler('Dentista Sexta 14h'), { data: '2026-12-11', hora: '14:00', titulo: 'Dentista' });
  assert.deepEqual(ler('Reunião Segunda'), { data: '2026-12-14', hora: null, titulo: 'Reunião' });
  assert.deepEqual(ler('Médico Terça 9h'), { data: '2026-12-08', hora: '09:00', titulo: 'Médico' });
  assert.deepEqual(ler('Jantar Sábado'), { data: '2026-12-12', hora: null, titulo: 'Jantar' });
  // seguido de hora (mesmo "Às 14h") não é nome: só vira sugestão no fim do título ou antes de outra maiúscula
  assert.deepEqual(ler('Dentista Sexta Às 14h'), { data: '2026-12-11', hora: '14:00', titulo: 'Dentista' });
  assert.deepEqual(ler('Cine Sexta 19h'), { data: '2026-12-11', hora: '19:00', titulo: 'Cine' });
});
test('frase: "no", "na", "neste", "nesta", "próximo", "próxima" e o dia sozinho continuam lidos e saem do título', () => {
  assert.deepEqual(ler('Bar no Sábado'), { data: '2026-12-12', hora: null, titulo: 'Bar' });
  assert.deepEqual(ler('Show na sexta'), { data: '2026-12-11', hora: null, titulo: 'Show' });
  assert.deepEqual(ler('Missa neste domingo'), { data: '2026-12-13', hora: null, titulo: 'Missa' });
  assert.deepEqual(ler('Feira nesta sexta'), { data: '2026-12-11', hora: null, titulo: 'Feira' });
  assert.deepEqual(ler('Baile próximo sábado'), { data: '2026-12-12', hora: null, titulo: 'Baile' });
  assert.deepEqual(ler('Reunião próxima segunda'), { data: '2026-12-14', hora: null, titulo: 'Reunião' });
  assert.deepEqual(ler('Ensaio sexta 19h'), { data: '2026-12-11', hora: '19:00', titulo: 'Ensaio' });
  for (const s of ['Bar no Sábado', 'Show na sexta', 'Ensaio sexta 19h']) assert.equal(duvida(s), null, s);
});
test('frase: mês em maiúscula sem palavra de lugar é data ("Aniversário do João 15 de Março", "Prova Final 15 de Dezembro 14h")', () => {
  assert.deepEqual(ler('Aniversário do João 15 de Março'), { data: '2027-03-15', hora: null, titulo: 'Aniversário do João' });
  assert.deepEqual(ler('Festa da Maria 12 de Dezembro 20h'), { data: '2026-12-12', hora: '20:00', titulo: 'Festa da Maria' });
  assert.deepEqual(ler('Prova Final 15 de Dezembro 14h'), { data: '2026-12-15', hora: '14:00', titulo: 'Prova Final' });
  assert.deepEqual(ler('Consulta Dr. Paulo 3 de Fevereiro 9h'), { data: '2027-02-03', hora: '09:00', titulo: 'Consulta Dr. Paulo' });
  for (const s of ['Aniversário do João 15 de Março', 'Festa da Maria 12 de Dezembro 20h', 'Prova Final 15 de Dezembro 14h', 'Consulta Dr. Paulo 3 de Fevereiro 9h']) {
    assert.equal(duvida(s), null, s);
  }
  // com palavra de lugar até 2 palavras antes do número ("de", "da", "do" não contam), continua sugestão
  for (const [s, data] of [['Escola Estadual 15 de Novembro', '2027-11-15'], ['Praça da Bandeira 15 de Novembro', '2027-11-15'],
    ['Missa na Igreja 24 de Dezembro', '2026-12-24'], ['Cine 7 de Setembro', '2027-09-07']]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    assert.equal(duvida(s).data, data, s);
  }
  // "dia" antes do número já diz que é data
  assert.deepEqual(ler('Ato na Praça dia 15 de Novembro'), { data: '2027-11-15', hora: null, titulo: 'Ato na Praça' });
});
test('frase: palavra de lugar + mês em minúscula só é dúvida quando a data passa de ~2 meses à frente', () => {
  assert.deepEqual(ler('Missa na Igreja 24 de dezembro 22h'), { data: '2026-12-24', hora: '22:00', titulo: 'Missa na Igreja' });
  assert.deepEqual(ler('Reunião Escola 15 de dezembro'), { data: '2026-12-15', hora: null, titulo: 'Reunião Escola' });
  assert.deepEqual(ler('Casamento na Igreja 12 de janeiro 16h'), { data: '2027-01-12', hora: '16:00', titulo: 'Casamento na Igreja' });
  // o limite: hoje + 2 meses (07/02/2027) ainda é data; 08/02 já é sugestão
  assert.deepEqual(ler('Festa no Clube 7 de fevereiro'), { data: '2027-02-07', hora: null, titulo: 'Festa no Clube' });
  assert.deepEqual(ler('Festa no Clube 8 de fevereiro'), { data: null, hora: null, titulo: 'Festa no Clube 8 de fevereiro' });
  assert.equal(duvida('Festa no Clube 8 de fevereiro').data, '2027-02-08');
  for (const s of ['Missa na Igreja 24 de dezembro 22h', 'Reunião Escola 15 de dezembro', 'Festa no Clube 7 de fevereiro']) assert.equal(duvida(s), null, s);
});

// ---- Onda 3, T0: dois ajustes finos (sobras da re-revisão da Onda 2). Hoje = segunda, 07/12/2026: ter 8, qua 9,
// sex 11, sáb 12, dom 13, seg 14.
test('frase: nome em maiúscula antes do dia (pessoa, time, grupo) não faz do dia um nome: o dia é lido e sai do título', () => {
  for (const [s, data, titulo] of [
    // os 5 da T0
    ['Reunião com Ana Sexta', '2026-12-11', 'Reunião com Ana'], ['Almoço com a Mãe Domingo', '2026-12-13', 'Almoço com a Mãe'],
    ['Jogo do Sport Domingo', '2026-12-13', 'Jogo do Sport'], ['Ensaio com Trio Domingo', '2026-12-13', 'Ensaio com Trio'],
    ['Visita à Vovó Sábado', '2026-12-12', 'Visita à Vovó'],
    // a mesma forma, na bateria da re-revisão da Onda 2
    ['Almoço com Pedro Domingo', '2026-12-13', 'Almoço com Pedro'], ['Ligar para Maria Segunda', '2026-12-14', 'Ligar para Maria'],
    ['Aula com Prof. Carlos Quarta', '2026-12-09', 'Aula com Prof. Carlos'], ['Ensaio Trio Pé de Serra Sábado', '2026-12-12', 'Ensaio Trio Pé de Serra'],
    // abreviado, com "-Feira", e o lugar que não está logo antes do dia ("Bar do Zé")
    ['Reunião com Ana Sex', '2026-12-11', 'Reunião com Ana'], ['Reunião com Ana Sexta-Feira', '2026-12-11', 'Reunião com Ana'],
    ['Bar do Zé Sábado', '2026-12-12', 'Bar do Zé'],
  ]) {
    assert.deepEqual(ler(s), { data, hora: null, titulo }, s);
    assert.equal(duvida(s), null, s);
  }
  assert.deepEqual(trechos('Reunião com Ana Sexta'), [['Sexta', 'data']]);
  assert.deepEqual(ler('Reunião com Ana Sexta 10h'), { data: '2026-12-11', hora: '10:00', titulo: 'Reunião com Ana' });
});
test('frase: dia em maiúscula no fim, logo depois de palavra de lugar em maiúscula, continua só sugestão ("Cine Sexta", "Bar Sábado")', () => {
  for (const [s, data] of [['Cine Sexta', '2026-12-11'], ['Filme no Cine Sexta', '2026-12-11'], ['Bar Sábado', '2026-12-12'],
    ['Visita ao Sítio Sábado', '2026-12-12'], ['Encontro na Av. Sexta', '2026-12-11']]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    const d = duvida(s);
    assert.equal(d.data, data, s);
    assert.deepEqual(d.trechos.map((x) => s.slice(x.ini, x.fim)), [s.split(' ').at(-1)], s + ': a sugestão mostra só o dia');
  }
});
test('frase: "do"/"da" + dia com hora logo depois vale como "de": a data vale e o trecho fica no título', () => {
  for (const [s, data, hora, titulo] of [
    // os 3 da T0
    ['Consulta da sexta 14h', '2026-12-11', '14:00', 'Consulta da sexta'], ['Treino da terça 7h', '2026-12-08', '07:00', 'Treino da terça'],
    ['Missa do domingo 10h', '2026-12-13', '10:00', 'Missa do domingo'],
    // a mesma forma: na bateria ("Aula da quarta 15h"), com "às", "ao meio-dia", "14:30", maiúscula e abreviado
    ['Aula da quarta 15h', '2026-12-09', '15:00', 'Aula da quarta'], ['Consulta da sexta às 14h', '2026-12-11', '14:00', 'Consulta da sexta'],
    ['Almoço do domingo ao meio-dia', '2026-12-13', '12:00', 'Almoço do domingo'], ['Consulta da Sexta 14:30', '2026-12-11', '14:30', 'Consulta da Sexta'],
    ['Treino da qua 7h', '2026-12-09', '07:00', 'Treino da qua'],
    // "Bar do Sábado" sem hora é só sugestão (abaixo); com hora, vale como "de"
    ['Bar do Sábado 20h', '2026-12-12', '20:00', 'Bar do Sábado'],
  ]) {
    assert.deepEqual(ler(s), { data, hora, titulo }, s);
    assert.equal(duvida(s), null, s);
  }
  // o trecho do dia é lido com `fica` (tirarTrechos o deixa); a hora sai
  const r = lido('Consulta da sexta 14h');
  assert.deepEqual(r.trechos.map((t) => ['Consulta da sexta 14h'.slice(t.ini, t.fim), t.tipo, !!t.fica]), [['da sexta', 'data', true], ['14h', 'hora', false]]);
  assert.equal(N.tirarTrechos('Consulta da sexta 14h', r.trechos), 'Consulta da sexta');
  // uma hora que não chega a ser lida (a faixa "8h às 20h") não basta (Onda 4: só uma hora lida de fato): o dia fica na
  // dúvida, como "Bar do Sábado"
  assert.deepEqual({ ...ler('Plantão do sábado 8h às 20h'), termina: N.lerFrase('Plantão do sábado 8h às 20h', HOJE).termina }, { data: '2026-12-12', hora: '08:00', titulo: 'Plantão do sábado', termina: '20:00' }); // v19: o intervalo
  // sem hora, continuam só sugestão
  for (const [s, data] of [['Bar do Sábado', '2026-12-12'], ['Feira da Sexta', '2026-12-11'], ['Reunião da segunda', '2026-12-14']]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    assert.equal(duvida(s).data, data, s);
  }
  // o número de uma data já lida não é hora: a data dita vale e o nome fica, como antes
  assert.deepEqual(ler('Feira da Sexta 15 de novembro'), { data: '2027-11-15', hora: null, titulo: 'Feira da Sexta' });
  assert.deepEqual(ler('Feira da Sexta 15/12 9h'), { data: '2026-12-15', hora: '09:00', titulo: 'Feira da Sexta' });
  // nem o de uma data na dúvida (nome de lugar): nada é lido, como antes (só aqui a guarda decide; acima, a data fraca
  // cederia de qualquer jeito)
  assert.deepEqual(ler('Feira na Praça da Sexta 15 de Novembro'), { data: null, hora: null, titulo: 'Feira na Praça da Sexta 15 de Novembro' });
  assert.equal(duvida('Feira na Praça da Sexta 15 de Novembro'), null);
  // nome logo depois do dia continua nome, mesmo com hora
  assert.deepEqual(ler('Show do Sábado Maluco 20h'), { data: null, hora: '20:00', titulo: 'Show do Sábado Maluco' });
  assert.equal(duvida('Show do Sábado Maluco 20h').data, '2026-12-12');
});
// Revisão da T0, rodada 1: o dia de "do"/"da" + hora vale só quando é a única data. Antes, com outra data na frase,
// as duas datas diferentes não liam nenhuma, e o compromisso ia para hoje sem "Talvez".
test('frase: "do"/"da" + dia + hora cede a outra data dita na frase, em qualquer ordem, e o nome fica no título', () => {
  for (const [s, data, hora, titulo] of [
    ['Forró da Sexta 22h dia 18', '2026-12-18', '22:00', 'Forró da Sexta'], ['Forró da Sexta dia 18 22h', '2026-12-18', '22:00', 'Forró da Sexta'],
    ['Consulta da sexta 14h 18/12', '2026-12-18', '14:00', 'Consulta da sexta'], ['Amanhã Forró do Domingo 21h', '2026-12-08', '21:00', 'Forró do Domingo'],
    ['Bar do Sábado 20h amanhã', '2026-12-08', '20:00', 'Bar do Sábado'], ['Feira da Sexta 8h no sábado', '2026-12-12', '08:00', 'Feira da Sexta'],
    ['Forró do Domingo 19h 20 de dezembro', '2026-12-20', '19:00', 'Forró do Domingo'], ['Bar do Sábado 20h depois de amanhã', '2026-12-09', '20:00', 'Bar do Sábado'],
    ['Consulta da sexta às 14h dia 15', '2026-12-15', '14:00', 'Consulta da sexta'], ['Forró do Domingo 21h hoje', '2026-12-07', '21:00', 'Forró do Domingo'],
    ['Feira da Sexta 9h 15/12', '2026-12-15', '09:00', 'Feira da Sexta'], ['Treino da qua 7h no sábado', '2026-12-12', '07:00', 'Treino da qua'],
  ]) {
    assert.deepEqual(ler(s), { data, hora, titulo }, s);
    assert.equal(duvida(s), null, s + ': sem "Talvez" (a data foi dita)');
  }
  // o dia do nome não vira trecho lido: a faixa mostra só a hora e a outra data
  assert.deepEqual(trechos('Forró da Sexta 22h dia 18'), [['22h', 'hora'], ['dia 18', 'data']]);
  assert.deepEqual(trechos('Amanhã Forró do Domingo 21h'), [['Amanhã', 'data'], ['21h', 'hora']]);
  // dois desses dias, diferentes e sem outra data: nenhum é lido, como quaisquer duas datas diferentes
  assert.deepEqual(ler('Consulta da sexta 14h e Treino do sábado 8h'), { data: null, hora: null, titulo: 'Consulta da sexta 14h e Treino do sábado 8h' });
  assert.equal(duvida('Consulta da sexta 14h e Treino do sábado 8h'), null);
});

// ---- Onda 4, T0: resíduos da Onda 3 na frase (Menores da revisão da T0 da Onda 3). Hoje = segunda, 07/12/2026: ter 8,
// qua 9, qui 10, sex 11, sáb 12, dom 13, ter 15.
test('frase: "do"/"da" + dia + número que não é hora lida fica como antes da Onda 3: hoje, com o "Talvez", e o título inteiro', () => {
  for (const [s, data] of [
    // os do achado
    ['Sobra da sexta 2 pacotes', '2026-12-11'], ['Lote da sexta 3 sacos', '2026-12-11'], ['Pagamento da quinta 300 reais', '2026-12-10'],
    ['Ingressos do sábado 2', '2026-12-12'], ['Ensaio do sábado 20 dezembro', '2026-12-12'],
    // a mesma classe: o número que parece hora mas não é lido (faixa, duração até 5h, "10 horas" e "9 e meia" sem "às")
    ['Torra do sábado 2 lotes', '2026-12-12'], ['Treino da terça 5h', '2026-12-08'], ['Missa do domingo 10 horas', '2026-12-13'],
    ['Culto do domingo 9 e meia', '2026-12-13'],
  ]) {
    assert.deepEqual(ler(s), { data: null, hora: null, titulo: s }, s);
    assert.equal(duvida(s).data, data, s);
  }
  // "Ensaio do sábado 20 dezembro" não vai mais para o próximo sábado
  assert.equal(N.lerFrase('Ensaio do sábado 20 dezembro', HOJE).data, null);
});
test('frase: "da próxima terça", "do próximo sábado" são a data, com ou sem hora, e saem do título', () => {
  assert.deepEqual(ler('Treino da próxima terça'), { data: '2026-12-08', hora: null, titulo: 'Treino' });
  assert.deepEqual(ler('Treino da próxima terça 7h'), { data: '2026-12-08', hora: '07:00', titulo: 'Treino' });
  assert.deepEqual(ler('Baile do próximo sábado'), { data: '2026-12-12', hora: null, titulo: 'Baile' });
  assert.deepEqual(ler('Reunião da próxima sexta às 10h'), { data: '2026-12-11', hora: '10:00', titulo: 'Reunião' });
  assert.deepEqual(ler('Feira da próxima qua'), { data: '2026-12-09', hora: null, titulo: 'Feira' });
  assert.deepEqual(trechos('Treino da próxima terça'), [['da próxima terça', 'data']]);
  assert.equal(duvida('Treino da próxima terça'), null);
  // é data forte: outra data diferente dita na frase anula as duas, como quaisquer duas datas
  assert.equal(ler('Treino da próxima terça dia 20').data, null);
});
test('frase: a hora logo antes do dia, ou depois de uma vírgula, também faz o "do"/"da" + dia valer (fraco, e o trecho fica)', () => {
  for (const [s, data, hora, titulo] of [
    ['Missa das 10h do domingo', '2026-12-13', '10:00', 'Missa do domingo'], ['Consulta 14h da sexta', '2026-12-11', '14:00', 'Consulta da sexta'],
    ['Consulta da sexta, 14h', '2026-12-11', '14:00', 'Consulta da sexta'], ['Culto às 19h da quarta', '2026-12-09', '19:00', 'Culto da quarta'],
    ['Almoço ao meio-dia do domingo', '2026-12-13', '12:00', 'Almoço do domingo'], ['Consulta da sexta, às 14h30', '2026-12-11', '14:30', 'Consulta da sexta'],
    // a vírgula entre os dois que ficam no título fica, como em qualquer trecho tirado (tirarTrechos)
    ['Consulta 14h, da sexta', '2026-12-11', '14:00', 'Consulta, da sexta'],
  ]) {
    assert.deepEqual(ler(s), { data, hora, titulo }, s);
    assert.equal(duvida(s), null, s);
  }
  const r = lido('Missa das 10h do domingo');
  assert.deepEqual(r.trechos.map((t) => ['Missa das 10h do domingo'.slice(t.ini, t.fim), t.tipo, !!t.fica]), [['das 10h', 'hora', false], ['do domingo', 'data', true]]);
  // a hora longe do dia não conta: "Consulta da sexta com o Dr. Paulo 14h" fica na dúvida (a hora é lida)
  assert.deepEqual(ler('Consulta da sexta com o Dr. Paulo 14h'), { data: null, hora: '14:00', titulo: 'Consulta da sexta com o Dr. Paulo' });
  assert.equal(duvida('Consulta da sexta com o Dr. Paulo 14h').data, '2026-12-11');
});
test('frase: a regra da Onda 3 continua: o "do"/"da" + dia com hora é data fraca, e outra data dita vence, em qualquer ordem', () => {
  for (const [s, data, hora, titulo] of [
    ['Missa das 10h do domingo dia 20', '2026-12-20', '10:00', 'Missa do domingo'], ['Amanhã Consulta 14h da sexta', '2026-12-08', '14:00', 'Consulta da sexta'],
    ['Consulta da sexta, 14h, 18/12', '2026-12-18', '14:00', 'Consulta da sexta'], ['Culto às 19h da quarta no sábado', '2026-12-12', '19:00', 'Culto da quarta'],
  ]) {
    assert.deepEqual(ler(s), { data, hora, titulo }, s);
    assert.equal(duvida(s), null, s);
  }
  // dois dias fracos diferentes, sem outra data: nenhum
  assert.deepEqual(ler('Missa das 10h do domingo e Feira da sexta 8h'), { data: null, hora: null, titulo: 'Missa das 10h do domingo e Feira da sexta 8h' });
});
