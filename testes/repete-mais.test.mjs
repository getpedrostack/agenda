// v32: a regra que diz mais do que "todo dia", "toda semana", "todo mês" e "todo ano": de N em N ("a cada 3 meses") e a 1ª (2ª, última)
// segunda do mês. Ela vai em `regra.mais`, e o resto da regra continua válido para a versão de antes, que não a entende: o `fim` que
// ela lê é o último dia já gerado, e ela não inventa nem apaga nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const HOJE = '2026-12-23', AGORA = new Date(2026, 11, 23, 10); // quarta-feira
const puro = (x) => JSON.parse(JSON.stringify(x));
const regra = (extra) => Object.assign({ freq: 'mes', intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, extra);
const datas = (extra, ate) => puro(N.datasDaRegra(regra(extra), ate));
const criar = (extra, base = {}) => puro(N.criarSerie(Object.assign({ titulo: 'Reunião', data: HOJE, hora: '19:00', cat: 'pessoal' }, base), regra(extra), HOJE, AGORA));
const dias = (lista) => lista.map((t) => t.data);

test('de N em N: conta do dia, da semana, do mês ou do ano em que a série começa', () => {
  assert.deepEqual(datas({ freq: 'dia', mais: { cada: 3 } }, '2027-01-02'), ['2026-12-23', '2026-12-26', '2026-12-29', '2027-01-01']);
  assert.deepEqual(datas({ freq: 'semana', dias: [1, 3], mais: { cada: 3 } }, '2027-02-10'), ['2026-12-23', '2027-01-11', '2027-01-13', '2027-02-01', '2027-02-03']);
  assert.deepEqual(datas({ mais: { cada: 2 }, inicio: '2026-12-31' }, '2027-07-01'), ['2026-12-31', '2027-02-28', '2027-04-30', '2027-06-30']);
  assert.deepEqual(datas({ mais: { cada: 6 }, ultimoDia: true, inicio: '2026-12-31' }, '2028-01-01'), ['2026-12-31', '2027-06-30', '2027-12-31']);
  assert.deepEqual(datas({ freq: 'ano', mais: { cada: 4 }, inicio: '2024-02-29' }, '2033-01-01'), ['2024-02-29', '2028-02-29', '2032-02-29']);
});

test('a 1ª, a 2ª ou a última do mês, em qualquer mês e de N em N', () => {
  assert.deepEqual(datas({ mais: { ordem: { n: 1, dia: 1 } }, inicio: '2027-01-04' }, '2027-05-31'), ['2027-01-04', '2027-02-01', '2027-03-01', '2027-04-05', '2027-05-03']);
  assert.deepEqual(datas({ mais: { ordem: { n: -1, dia: 5 } }, inicio: '2026-12-25' }, '2027-04-30'), ['2026-12-25', '2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30']);
  assert.deepEqual(datas({ mais: { cada: 3, ordem: { n: 2, dia: 6 } }, inicio: '2027-01-09' }, '2027-12-31'), ['2027-01-09', '2027-04-10', '2027-07-10', '2027-10-09']);
  // todo mês de 4 anos tem as quatro primeiras e uma última, no dia certo
  for (let k = 0; k < 48; k++) for (let dia = 0; dia < 7; dia++) {
    const a = 2027 + Math.floor(k / 12), m = k % 12, todas = [];
    for (let d = new Date(a, m, 1); d.getMonth() === m; d.setDate(d.getDate() + 1)) if (d.getDay() === dia) todas.push(N.isoDia(d));
    const lidas = [1, 2, 3, 4, -1].map((n) => N.inicioDaSerieNova(regra({ mais: { ordem: { n, dia } } }), N.isoDia(new Date(a, m, 1))));
    assert.deepEqual(lidas, [...todas.slice(0, 4), todas[todas.length - 1]], a + '-' + (m + 1) + ' dia ' + dia);
  }
});

test('a série começa no 1º dia do padrão a partir do dia escolhido', () => {
  assert.equal(criar({ mais: { ordem: { n: 1, dia: 1 } } })[0].data, '2027-01-04');
  assert.equal(criar({ freq: 'semana', dias: [5], mais: { cada: 3 } })[0].data, '2026-12-25');
  assert.equal(criar({ freq: 'dia', mais: { cada: 10 } })[0].data, HOJE);
});

test('a regra gravada continua válida para a versão de antes, que não gera nada além do que já existe', () => {
  for (const extra of [{ freq: 'dia', mais: { cada: 3 } }, { freq: 'semana', dias: [2, 4], mais: { cada: 3 } }, { mais: { cada: 6 } }, { mais: { ordem: { n: -1, dia: 5 } } }, { freq: 'ano', mais: { cada: 2 } },
    { mais: { cada: 3 }, fim: { tipo: 'vezes', n: 3 } }, { freq: 'dia', mais: { cada: 3 }, fim: { tipo: 'data', data: '2027-02-20' } }]) {
    const serie = criar(extra), r = serie[0].serie.regra, velha = Object.assign({}, r);
    delete velha.mais; // o que a versão de antes entende dela
    assert.ok(N.regraValida(velha), JSON.stringify(extra));
    assert.equal(velha.fim.tipo, 'data');
    assert.ok(velha.fim.data >= serie[serie.length - 1].data, 'a última que existe cabe no fim');
    assert.ok(velha.fim.data <= serie[0].serie.ate, 'e o fim não passa do que já foi gerado');
    assert.deepEqual(puro(N.fimDaRegra(r)), extra.fim || { tipo: 'nunca' }, 'o término de verdade está guardado');
  }
});

test('completar um ano depois segue de N em N, sem mudar a regra das que já existem', () => {
  const serie = criar({ mais: { cada: 5 } }), regraAntes = JSON.stringify(serie[0].serie.regra);
  assert.deepEqual(dias(serie), ['2026-12-23', '2027-05-23', '2027-10-23']);
  const r = N.completarSeries(serie, '2027-11-01', new Date(2027, 10, 1, 9)), todas = puro(r.tarefas);
  assert.deepEqual(dias(todas).sort(), ['2026-12-23', '2027-05-23', '2027-10-23', '2028-03-23', '2028-08-23']);
  assert.ok(todas.every((t) => JSON.stringify(t.serie.regra) === regraAntes));
  // com término, para nele
  const curta = criar({ mais: { cada: 5 }, fim: { tipo: 'vezes', n: 4 } });
  assert.equal(N.completarSeries(curta, '2030-01-01', new Date(2030, 0, 1)).tarefas.length, 4);
});

test('o corte feito pela versão de antes vale: o fim que ela muda passa a ser o da série', () => {
  const serie = criar({ mais: { cada: 2 } }), cortada = serie.slice(0, 2).map((t) => Object.assign({}, t, { serie: Object.assign({}, t.serie, { regra: Object.assign({}, t.serie.regra, { fim: { tipo: 'data', data: '2027-04-01' } }) }) }));
  assert.deepEqual(puro(N.fimDaRegra(cortada[0].serie.regra)), { tipo: 'data', data: '2027-04-01' });
  assert.equal(N.completarSeries(cortada, '2028-01-01', new Date(2028, 0, 1)).acrescentadas, 0);
  // e com cópias que divergem (uma cortada, outra não), vale a que termina antes
  assert.equal(N.completarSeries([cortada[0], serie[1]], '2028-01-01', new Date(2028, 0, 1)).acrescentadas, 0);
});

test('"Este e os próximos": mudar o dia, a regra ou o término, e parar de repetir', () => {
  const serie = criar({ mais: { ordem: { n: 1, dia: 1 } }, fim: { tipo: 'vezes', n: 8 } }), x = serie[3];
  // só o título: a série é a mesma
  const nome = puro(N.editarOcorrencia(serie, x.id, { titulo: 'Assembleia' }, { modo: 'proximos' }, HOJE, AGORA).tarefas);
  assert.deepEqual(dias(nome), dias(serie));
  assert.deepEqual(nome.map((t) => t.titulo), serie.map((t, i) => (i < 3 ? 'Reunião' : 'Assembleia')));
  // outra regra: a antiga para na véspera, e a nova segue dela
  const f = N.formularioDaRegra(x.serie.regra);
  assert.deepEqual([f.tipo, puro(f.ordem), puro(f.fim)], ['mes', { n: 1, dia: 1 }, { tipo: 'vezes', data: null, n: 8 }]);
  f.ordem = { n: -1, dia: 5 };
  const outra = puro(N.editarOcorrencia(serie, x.id, {}, { modo: 'proximos', regra: N.regraDoFormulario(f, x.data) }, HOJE, AGORA).tarefas);
  assert.deepEqual(dias(outra), ['2027-01-04', '2027-02-01', '2027-03-01', '2027-04-30', '2027-05-28', '2027-06-25', '2027-07-30', '2027-08-27'], 'as 5 que faltavam das 8');
  // "Não repete" deste em diante, e o Desfazer
  const fim = N.editarOcorrencia(serie, x.id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
  assert.deepEqual(dias(puro(fim.tarefas)), dias(serie).slice(0, 4));
  assert.equal(N.completarSeries(fim.tarefas, '2028-01-01', new Date(2028, 0, 1)).acrescentadas, 0);
  assert.deepEqual(puro(N.desfazerSerie(fim.tarefas, fim.desfazer)), serie);
});

test('apagar "Este e os próximos" e restaurar devolvem a mesma série', () => {
  const serie = criar({ freq: 'dia', mais: { cada: 10 } }), x = serie[5];
  const r = N.apagarSerie(serie, x.id, 'proximos', HOJE);
  assert.equal(N.completarSeries(puro(r.tarefas), '2028-01-01', new Date(2028, 0, 1)).acrescentadas, 0);
  assert.deepEqual(puro(N.desfazerSerie(r.tarefas, r.desfazer)), serie);
});

test('a folha: o formulário e a regra dizem o mesmo, e um rascunho de antes (sem os campos novos) continua valendo', () => {
  const ida = (f, inicio = HOJE) => N.regraDoFormulario(Object.assign(N.formularioVazio(), f), inicio);
  for (const f of [{ tipo: 'dia', cada: 3, outro: true }, { tipo: 'semana', cada: 4, outro: true, dias: [2] }, { tipo: 'mes', cada: 3, outro: true }, { tipo: 'mes', ordem: { n: -1, dia: 5 } }, { tipo: 'mes', cada: 2, outro: true, ordem: { n: 1, dia: 1 } }, { tipo: 'ano', cada: 2, outro: true }]) {
    const r = ida(f), volta = N.formularioDaRegra(r);
    assert.ok(N.regraValida(r), JSON.stringify(f));
    assert.ok(N.mesmaRegra(N.regraDoFormulario(volta, HOJE), r), JSON.stringify(f));
  }
  assert.deepEqual(puro(ida({ tipo: 'semana', cada: 2, outro: true, dias: [3] })), puro(ida({ tipo: 'semana2', dias: [3] })), 'a cada 2 semanas é a regra de sempre');
  assert.equal(ida({ tipo: 'mes', cada: 5, outro: false }).mais, undefined, 'sem o "Outro intervalo…", o número não conta');
  assert.equal(ida({ tipo: 'mes', cada: 500, outro: true }).mais.cada, N.LIMITE_CADA);
  assert.deepEqual(puro(N.regraDoFormulario({ tipo: 'mes', dias: null, ultimoDia: false, fim: { tipo: 'nunca' }, ancora: null }, HOJE)), { freq: 'mes', intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } });
});

test('a folha: os dias que o "Todo mês" oferece para uma data', () => {
  const r = (d, atual) => puro(N.ordensDoDia(d, atual)).map((x) => x.rotulo);
  assert.deepEqual(r('2026-12-23'), ['Na 4ª quarta']);
  assert.deepEqual(r('2026-12-25'), ['Na 4ª sexta', 'Na última sexta']);
  assert.deepEqual(r('2026-12-31'), ['Na última quinta'], 'uma 5ª quinta não vem todo mês');
  assert.deepEqual(r('2027-01-02'), ['No 1º sábado']);
  assert.deepEqual(r('2027-01-05', { n: 1, dia: 1 }), ['Na 1ª segunda', 'Na 1ª terça'], 'a que a série já tem vem na frente');
  assert.deepEqual(r('nada'), []);
});

test('como a regra é dita', () => {
  const diz = (extra) => N.descreverRegra(regra(extra));
  assert.equal(diz({ freq: 'dia', mais: { cada: 3 } }), 'A cada 3 dias');
  assert.equal(diz({ freq: 'semana', dias: [2, 4], mais: { cada: 3 } }), 'A cada 3 semanas (ter, qui)');
  assert.equal(diz({ mais: { cada: 6 } }), 'A cada 6 meses no dia 23');
  assert.equal(diz({ mais: { ordem: { n: 1, dia: 1 } } }), 'Todo mês na 1ª segunda');
  assert.equal(diz({ mais: { cada: 3, ordem: { n: -1, dia: 0 } }, fim: { tipo: 'vezes', n: 4 } }), 'A cada 3 meses no último domingo · 4 vezes');
  assert.equal(diz({ freq: 'ano', mais: { cada: 2 } }), 'A cada 2 anos em 23/12');
  const r = regra({ mais: { ordem: { n: 1, dia: 1 } } }), serie = criar({ mais: { ordem: { n: 1, dia: 1 } } });
  assert.equal(N.textoSerieCriada(r, dias(serie), HOJE), 'Repete todo mês na 1ª segunda, a partir de seg 4 jan 2027 · 12 vezes até dez/2027');
});

test('um `mais` que esta versão não entende não derruba a série: vale a regra de sempre', () => {
  for (const mais of [{ cada: 0 }, { cada: 1.5 }, { cada: 100 }, { ordem: { n: 5, dia: 1 } }, { ordem: { n: 1, dia: 9 } }, 'x', null, { algoNovo: 1 }]) {
    const r = regra({ mais });
    assert.ok(N.regraValida(r), JSON.stringify(mais));
    assert.deepEqual(puro(N.datasDaRegra(r, '2027-02-28')), ['2026-12-23', '2027-01-23', '2027-02-23'], JSON.stringify(mais));
  }
});

test('os dois aparelhos: a regra vai e volta inteira', () => {
  const serie = criar({ mais: { cada: 3, ordem: { n: 1, dia: 1 } } }), regs = N.registrosDe(serie, [], N.listasVazias());
  const eu = { tarefas: [], cats: [], listas: N.listasVazias(), base: new Map(), notas: {} };
  const r = N.aplicarIda(eu, { enviados: new Map(), aceitas: [], chegaram: [...regs].filter(([k]) => k.startsWith('t:')).map(([k, d]) => ({ k, v: 1, d: puro(d), em: AGORA.getTime() })), voltam: [] }, AGORA.getTime());
  assert.deepEqual(puro(r.tarefas).map((t) => [t.id, t.data, t.serie.regra]).sort(), serie.map((t) => [t.id, t.data, t.serie.regra]).sort());
});
