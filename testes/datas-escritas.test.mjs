// v32: a frase escrita na folha diz o dia do mesmo jeito que a falada, e o que não dá para escolher sozinho vira pergunta, não silêncio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const HOJE = '2026-12-23', AGORA = new Date('2026-12-23T10:00:00'); // quarta-feira
const puro = (x) => JSON.parse(JSON.stringify(x));
const ler = (s, op = {}) => puro(N.lerCompromisso(s, HOJE, Object.assign({ agora: '10:00' }, op)));
const quando = (r) => [r.data, r.hora || '', r.termina ? 'até ' + r.termina : ''].filter(Boolean).join(' ');
const vezes = (r) => r.vezes && r.vezes.map(quando);
const trecho = (s, t) => t && s.slice(t.ini, t.fim).trim();
// O que o secretário entende da mesma frase: os compromissos que ele marcaria.
const falado = (s) => {
  const p = N.entenderPedido(s, { agora: AGORA, tarefas: [], listas: [], cats: [] });
  return puro(p.tipo === 'varios' ? p.pedidos : [p]).map((c) => Object.assign({}, c, { termina: c.fim }));
};

test('datas escritas: o dia dito de muitos jeitos, igual na folha e no secretário', () => {
  for (const [s, data, hora = null] of [
    ['reunião daqui a 3 semanas às 10h', '2027-01-13', '10:00'], ['reunião em 15 dias', '2027-01-07'], ['Entregar o laudo em 3 dias úteis', '2026-12-29'],
    ['prova segunda que vem às 8h', '2026-12-28', '08:00'], ['festa véspera de natal às 20h', '2026-12-24', '20:00'], ['show no réveillon às 22h', '2026-12-31', '22:00'],
    ['almoço no natal ao meio-dia', '2026-12-25', '12:00'], ['reunião 15h30min amanhã', '2026-12-24', '15:30'], ['jantar hoje às 8 da noite', '2026-12-23', '20:00'],
    ['festa sábado dia 26 às 20h', '2026-12-26', '20:00'], ['consulta 24/12 às 8 da manhã', '2026-12-24', '08:00'], ['ensaio 26.12 20h', '2026-12-26', '20:00'],
    ['aula 26-12 às 9h', '2026-12-26', '09:00'], ['Dentista 26 dez 9h', '2026-12-26', '09:00'], ['Dentista 26/dez', '2026-12-26'], ['Dentista 2026-12-26', '2026-12-26'],
    ['voo 05:40 dia 2/1', '2027-01-02', '05:40'], ['dentista 1º de fevereiro 14h', '2027-02-01', '14:00'], ['médico dia primeiro às 9h', '2027-01-01', '09:00'],
    ['Dentista 2ª feira 10h', '2026-12-28', '10:00'], ['Dentista na 5ª às 15h', '2026-12-24', '15:00'], ['Dentista ter 15h', '2026-12-29', '15:00'],
    ['reunião às 3 e meia da tarde amanhã', '2026-12-24', '15:30'], ['aniversário da Lia 14 de março', '2027-03-14'], ['prazo do imposto 31/05/2027', '2027-05-31'],
    ['visita técnica na quarta da semana que vem às 14h', '2026-12-30', '14:00'], ['almoço no domingo que vem', '2026-12-27'], ['consulta dia 5 do mês que vem às 10h', '2027-01-05', '10:00'],
    ['Pagar no quinto dia útil', '2027-01-08'], ['Entregar no 1º dia útil do mês', '2027-01-04'], ['Dentista quinta dia 31 às 10h', '2026-12-31', '10:00'],
    ['buscar encomenda daqui a 2 horas', '2026-12-23', '12:00'], ['Ligar daqui a meia hora', '2026-12-23', '10:30']]) {
    const r = ler(s), [v] = falado(s);
    assert.deepEqual([r.data, r.hora], [data, hora], 'folha: ' + s);
    assert.deepEqual([v.data, v.hora], [data, hora], 'secretário: ' + s);
    assert.ok(!/\d/.test(r.tituloLimpo), s + ' → ' + r.tituloLimpo); // o que foi lido sai do título
  }
});

test('datas escritas: "das 8 ao meio-dia", "19h às 21h", e "1h40 às 20h", que é quanto dura', () => {
  for (const [s, dito] of [['trabalho das 8 ao meio-dia amanhã', '2026-12-24 08:00 até 12:00'], ['ensaio quinta, 19h às 21h', '2026-12-24 19:00 até 21:00'], ['Ensaio amanhã de 19 às 21h', '2026-12-24 19:00 até 21:00'],
    ['Festa amanhã das 22h à meia-noite', '2026-12-24 22:00 até 00:00'], ['Filme 1h40 às 20h amanhã', '2026-12-24 20:00 até 21:40'], ['Aula das 19:00 às 21:00 amanhã', '2026-12-24 19:00 até 21:00']]) {
    assert.equal(quando(ler(s)), dito, 'folha: ' + s);
    assert.equal(quando(falado(s)[0]), dito, 'secretário: ' + s);
  }
  assert.equal(quando(ler('Turno das 1h às 13h')), '01:00 até 13:00'); // com o "das", é de uma hora até a outra
});

test('datas escritas: do primeiro ao último dia, todo dia', () => {
  for (const [s, de, ate, titulo] of [['Viagem de 26 a 30/12', '2026-12-26', '2026-12-30', 'Viagem'], ['Férias de 4 a 15 de janeiro', '2027-01-04', '2027-01-15', 'Férias'], ['Viagem 26/12 a 2/1', '2026-12-26', '2027-01-02', 'Viagem'],
    ['Viagem do dia 26 ao dia 30', '2026-12-26', '2026-12-30', 'Viagem'], ['Viagem de 28 a 3/1', '2026-12-28', '2027-01-03', 'Viagem'], ['Curso de 4 a 8 de janeiro das 9h às 17h', '2027-01-04', '2027-01-08', 'Curso'],
    ['Festival de sexta a domingo', '2026-12-25', '2026-12-27', 'Festival'], ['Festival sexta a domingo 20h', '2026-12-25', '2026-12-27', 'Festival']]) {
    const r = ler(s), [v] = falado(s);
    assert.deepEqual([r.repete.tipo, r.data, r.repete.fim, r.tituloLimpo], ['dia', de, ate, titulo], s);
    assert.deepEqual([v.rep.tipo, v.data, v.rep.fim], ['dia', de, ate], 'secretário: ' + s);
  }
  // já começou: vale de hoje em diante
  assert.deepEqual([ler('Feira de 20 a 30/12').data, ler('Feira de 20 a 30/12').repete.fim], [HOJE, '2026-12-30']);
  // comprida demais para um compromisso por dia: fica no primeiro, e o título diz até quando
  const longa = ler('Contrato de 1/1 a 30/6');
  assert.deepEqual([longa.data, longa.repete, longa.tituloLimpo], ['2027-01-01', null, 'Contrato de 1/1 a 30/6']);
  // "toda terça de 5/1 a 28/3": o começo e o fim da repetição
  const aula = ler('Aula toda terça de 5/1 a 28/3');
  assert.deepEqual([aula.data, aula.repete.tipo, aula.repete.dias, aula.repete.fim, aula.tituloLimpo], ['2027-01-05', 'semana', [2], '2027-03-28', 'Aula']);
  assert.deepEqual([ler('Ensaio toda quarta até o Natal').repete.fim, ler('Ensaio toda quarta até o Natal').tituloLimpo], ['2026-12-25', 'Ensaio']);
});

test('datas escritas: mais de um quando na frase é um compromisso para cada, na folha e no secretário', () => {
  for (const [s, titulo, ...quandos] of [
    ['Reunião dias 14 e 20 às 10h', 'Reunião', '2027-01-14 10:00', '2027-01-20 10:00'], ['Congresso dias 14, 15 e 16 de janeiro', 'Congresso', '2027-01-14', '2027-01-15', '2027-01-16'],
    ['Feira nos dias 9 e 10 de janeiro das 8h às 17h', 'Feira', '2027-01-09 08:00 até 17:00', '2027-01-10 08:00 até 17:00'], ['Reunião 26/12 e 2/1 às 10h', 'Reunião', '2026-12-26 10:00', '2027-01-02 10:00'],
    ['Festival 26 e 27/12', 'Festival', '2026-12-26', '2026-12-27'], ['Reunião seg 9h e qua 10h', 'Reunião', '2026-12-28 09:00', '2026-12-30 10:00'], ['Ensaio ter 19h, qui 20h e sáb 9h', 'Ensaio', '2026-12-24 20:00', '2026-12-26 09:00', '2026-12-29 19:00'],
    ['Aula segunda das 14h às 16h e quarta às 10h', 'Aula', '2026-12-28 14:00 até 16:00', '2026-12-30 10:00'], ['Festival sexta e sábado 20h', 'Festival', '2026-12-25 20:00', '2026-12-26 20:00'],
    ['Curso terça e quinta que vem', 'Curso', '2026-12-29', '2026-12-31'], ['Viagem quinta e sexta santa', 'Viagem', '2027-03-25', '2027-03-26'], ['Remédio amanhã 8h e 20h', 'Remédio', '2026-12-24 08:00', '2026-12-24 20:00'],
    ['Reunião dia 14 e 20 às 10h', 'Reunião', '2027-01-14 10:00', '2027-01-20 10:00']]) {
    const r = ler(s), f = falado(s);
    assert.deepEqual(vezes(r), quandos, 'folha: ' + s);
    assert.equal(r.tituloLimpo, titulo, s);
    assert.equal(quando(r), quandos[0], s); // o dia e a hora da folha são os do primeiro
    assert.deepEqual(f.map(quando), quandos, 'secretário: ' + s);
    assert.deepEqual([...new Set(f.map((c) => c.titulo))], [titulo], 'secretário: ' + s);
  }
  assert.deepEqual(vezes(ler('Remédio 8h e 20h')), ['08:00', '20:00']); // sem o dia, vale o da folha
  // ficar só com um deles
  const s = 'Reunião dias 14 e 20 às 10h', um = ler(s, { qual: '2027-01-20T10:00' });
  assert.deepEqual([quando(um), um.vezes, um.escolhida, um.tituloLimpo], ['2027-01-20 10:00', undefined, true, 'Reunião']);
  assert.deepEqual(vezes(ler(s, { qual: '2027-02-02T' })), vezes(ler(s))); // opção que não está mais na frase
});

test('datas escritas: o que não dá para escolher sozinho vira pergunta, e nada sai do título até a resposta', () => {
  const opcoes = (r) => r.maisDeUm.opcoes.map(quando);
  for (const [s, de, dito, ...qs] of [['Show dia 10 ou dia 12', 'data', 'dia 10 ou dia 12', '2027-01-10', '2027-01-12'], ['Dentista quinta dia 30', 'data', 'quinta dia 30', '2026-12-30', '2026-12-24'],
    ['Reunião 20 e 28/12', 'data', '20 e 28/12', '2026-12-28'], ['Levar o carro sexta 8h, buscar sábado 10h', 'data', 'sexta 8h, buscar sábado 10h', '2026-12-25 08:00', '2026-12-26 10:00'],
    ['Show 21h, passagem de som 18h', 'hora', '21h, passagem de som 18h', '21:00', '18:00']]) {
    const r = ler(s);
    assert.deepEqual([r.data, r.vezes, r.maisDeUm.de, trecho(s, r.maisDeUm), r.tituloLimpo], [null, undefined, de, dito, s], s);
    assert.deepEqual(opcoes(r), qs, s);
  }
  // o nome e o número que não batem: também na fala, ele pergunta
  assert.equal(ler('Dentista quinta dia 30').maisDeUm.naoBate, true);
  assert.deepEqual([falado('Dentista quinta, dia 30').length, falado('Dentista quinta, dia 30')[0].data], [1, null]);
  // escolhida uma, sai do título o que era dela, e o resto fica
  assert.equal(ler('Show dia 10 ou dia 12', { qual: '2027-01-12T' }).tituloLimpo, 'Show');
  const som = ler('Show 21h, passagem de som 18h', { qual: 'T21:00' });
  assert.deepEqual([som.hora, som.tituloLimpo], ['21:00', 'Show, passagem de som 18h']);
  // o dia que não existe
  for (const [s, dito] of [['Pagar 31/02', '31/02'], ['Reunião 31 de fevereiro', '31 de fevereiro'], ['Prova 30/02/2027', '30/02/2027'], ['Prova 29/02', '29/02'], ['Voo dia 32', 'dia 32']]) {
    const r = ler(s);
    assert.deepEqual([r.data, trecho(s, r.invalida), r.tituloLimpo], [null, dito, s], s);
  }
});

test('datas escritas: o dia provável é só sugerido, e a palavra fica no título', () => {
  for (const [s, data] of [['Pagar o aluguel no fim do mês', '2026-12-31'], ['Churrasco no fim de semana', '2026-12-26'], ['Dentista semana que vem', '2026-12-28'], ['Almoço de Natal', '2026-12-25'], ['Ceia de Natal', '2026-12-24'],
    ['Réveillon na praia', '2026-12-31'], ['Almoço de ano novo', '2027-01-01']]) {
    const r = ler(s);
    assert.deepEqual([r.data, r.duvida && r.duvida.data, r.tituloLimpo], [null, data, s], s);
  }
});

test('datas escritas: o que não é data não vira data', () => {
  for (const s of ['Comprar 2.5 kg de café', 'Comprar 10.12 kg de café', 'Almoço 10-12 pessoas', 'Atualizar versão 3.12', 'Sala 10-12', 'Ligar 99812-3456', 'Turma de 8 a 12 anos', 'Prova capítulos 3 e 4', 'Comprar 3 e 4 parafusos',
    'Voo para Natal', 'Voo Natal Recife', 'Show em Natal', 'Lista de compras de Natal', 'Ter a segunda via', 'Aula na 5ª série', 'Pegar a 2ª via da conta', 'Prova na 2ª fase', 'Corrida 5 km', 'Placar 2 a 1', 'Bolo para 10 a 12 pessoas',
    'Torra em 12 minutos', 'Aula em 3 partes', 'Pagar 3 de 12', 'Pilates 3 set de exercícios', 'Mesa para 4 e 6', 'Dom Casmurro']) {
    const r = ler(s);
    assert.deepEqual([r.data, r.hora, r.repete, r.duvida, r.maisDeUm, r.invalida, r.tituloLimpo], [null, null, null, null, undefined, undefined, s], s);
  }
  // o número depois do dia que é de outra coisa
  assert.deepEqual([ler('Comprar pão dia 14 e 20 ovos').data, ler('Comprar pão dia 14 e 20 ovos').tituloLimpo], ['2027-01-14', 'Comprar pão e 20 ovos']);
  assert.deepEqual([ler('Prova capítulos 3, 4 e 5 dia 10/1').data, ler('Prova capítulos 3, 4 e 5 dia 10/1').tituloLimpo], ['2027-01-10', 'Prova capítulos 3, 4 e 5']);
  assert.equal(ler('Prova dia 14 e 15h na escola').tituloLimpo, 'Prova na escola'); // o "e" só ligava os dois
  assert.deepEqual([ler('Vou ter às 19h uma reunião').data, ler('Vou ter às 19h uma reunião').hora], [null, '19:00']); // o verbo
  // sem o relógio, "daqui a 2 horas" não é adivinhado
  assert.deepEqual([ler('Ligar daqui a 2 horas', { agora: null }).hora, ler('Ligar daqui a 2 horas', { agora: null }).tituloLimpo], [null, 'Ligar daqui a 2 horas']);
  assert.deepEqual(quando(ler('Ligar daqui a 2 horas', { agora: '23:10' })), '2026-12-24 01:10'); // passa da meia-noite
});

test('vários de uma vez: um compromisso para cada quando; o Desfazer deixa o primeiro; o texto do que vai ser marcado', () => {
  const base = { titulo: 'Reunião', data: '2027-01-14', hora: '10:00', fim: null, cat: 'c1', onde: 'Casa Verde', nota: 'levar o projeto', aviso: 30, fotos: ['f1'] };
  const vs = ler('Reunião dias 14 e 20 às 10h').vezes, ts = N.criarVarios(base, vs, AGORA), j = puro(ts);
  assert.deepEqual(j.map((t) => [t.titulo, t.data, t.hora, t.onde, t.nota, t.aviso, t.fotos.length]), [['Reunião', '2027-01-14', '10:00', 'Casa Verde', 'levar o projeto', 30, 1], ['Reunião', '2027-01-20', '10:00', 'Casa Verde', 'levar o projeto', 30, 0]]);
  assert.equal(new Set(j.map((t) => t.id)).size, 2);
  assert.ok(j.every((t) => !t.serie)); // independentes: mudar um não muda o outro
  assert.deepEqual(puro(N.criarVarios(base, ler('Aula segunda das 14h às 16h e quarta às 10h').vezes, AGORA)).map((t) => t.fim || null), ['16:00', null]);
  const outro = { id: 'x', titulo: 'Outro', data: HOJE, hora: null, cat: 'c1', nota: '', fotos: [], feito: false, criadoEm: 1 };
  const retratos = { [ts[1].id]: N.retratoSemAte(ts[1]) };
  assert.deepEqual(puro(N.desfazerVarios([outro, ...ts], retratos)), { tarefas: puro([outro, ts[0]]), mantidas: [] });
  const mudou = Object.assign({}, ts[1], { nota: 'trocar a sala' }); // o que a pessoa mexeu nesse meio-tempo fica
  assert.deepEqual(puro(N.desfazerVarios([ts[0], mudou], retratos)), { tarefas: puro([ts[0], mudou]), mantidas: [mudou.id] });
  const texto = (s) => N.textoDasVezes(ler(s).vezes, HOJE);
  assert.equal(texto('Reunião dias 14 e 20 às 10h'), 'qui 14 e qua 20 jan 2027, 10:00');
  assert.equal(texto('Reunião 28/12 e 2/1'), 'seg 28 e sáb 2 jan 2027');
  assert.equal(texto('Remédio amanhã 8h e 20h'), 'amanhã, 08:00 e 20:00');
  assert.equal(texto('Reunião seg 9h e qua 10h'), 'seg 28 09:00 e qua 30 dez 10:00');
});

test('"dia de Natal" é uma data; "Almoço de Natal" e "05-01" só sugerem, e pela voz o dia é perguntado, em vez de virar hoje', () => {
  for (const [s, titulo, data] of [['Almoço dia de Natal 13h', 'Almoço', '2026-12-25'], ['Almoço do dia de Natal 13h', 'Almoço', '2026-12-25'], ['Churrasco no dia de Natal 13h', 'Churrasco', '2026-12-25'], ['Ceia dia de ano novo 13h', 'Ceia', '2027-01-01']]) {
    const r = ler(s), v = puro(N.entenderPedido(s, { agora: AGORA }));
    assert.deepEqual([r.tituloLimpo, r.data, r.hora, r.duvida], [titulo, data, '13:00', null], s);
    assert.deepEqual([v.titulo, v.data, v.hora], [titulo, data, '13:00'], 'pela voz: ' + s);
  }
  for (const [s, data] of [['Pagar o IPTU no fim de janeiro', '2027-01-31'], ['Viagem no final de dezembro', '2026-12-31'], ['Prova no fim de fevereiro', '2027-02-28']]) { const r = ler(s); assert.deepEqual([r.data, r.duvida.data, r.tituloLimpo], [null, data, s], s); }
  for (const s of ['Almoço de Natal às 13h', 'Ceia de Natal às 21h', 'Exame 05-01 às 7h', 'Réveillon na praia às 22h']) { const v = puro(N.entenderPedido(s, { agora: AGORA })); assert.deepEqual([v.tipo, v.data], ['compromisso', null], s); assert.equal(puro(N.oQueFalta(v)).campo, 'data', s); }
  assert.equal(puro(N.entenderPedido('Voo para Natal às 18h', { agora: AGORA })).data, '2026-12-23', 'a cidade não é festa');
});
