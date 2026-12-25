import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v35: a Rotina, para onde vai o tempo de uma semana. O que está aqui não pode virar outra coisa na tela: planejado é o que está na agenda com
// hora; feito é só o que a pessoa marcou; o que passou sem resposta não vira feito; o livre é uma estimativa, no período de costume.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const S = '2026-12-20'; // domingo
const dia = (n) => N.somaDias(S, n);
const cats = [{ id: 'torra', nome: 'Torrefação', cor: '#111111' }, { id: 'pes', nome: 'Pessoal', cor: '#222222' }, { id: 'forro', nome: 'Forró', cor: '#333333' }];
const t = (id, n, hora, fim, extra = {}) => ({ id, titulo: id, data: dia(n), hora, ...(fim ? { fim } : {}), cat: 'torra', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const r = (ts, op = {}) => plano(N.rotinaDaSemana(ts, S, { cats, hoje: S, agora: '06:00', ...op }));

test('uma semana vazia: zero de tudo, sete dias, e o tempo livre inteiro', () => {
  const x = r([]);
  assert.deepEqual([x.de, x.ate, x.n, x.semHora, x.planejado, x.feito, x.semResposta, x.coincide], [S, dia(6), 0, 0, 0, 0, 0, 0]);
  assert.deepEqual([x.cats, x.repetem, x.cheios], [[], [], []], 'nenhuma categoria, nada que se repete, nenhum dia cheio');
  assert.deepEqual(x.dias.map((d) => [d.data, d.min, d.feito]), [0, 1, 2, 3, 4, 5, 6].map((i) => [dia(i), 0, 0]));
  assert.equal(x.livre, 7 * 15 * 60, 'das 7 às 22, sete dias');
});
test('planejado: a união dos horários, e nunca a soma do que coincide', () => {
  const x = r([t('a', 1, '08:00', '12:00'), t('b', 1, '10:00', '11:00', { cat: 'pes' }), t('c', 1, '11:30', '13:00')]);
  assert.equal(x.planejado, 300, 'das 8 às 13');
  assert.deepEqual(x.cats.map((c) => [c.id, c.n, c.min]), [['torra', 2, 300], ['pes', 1, 60]], 'cada categoria com o seu, sem contar em dobro o que coincide nela');
  // era 60, a sobra da soma das categorias sobre o total: deixava de fora o que coincide na mesma categoria, e a tela fala do tempo com mais de um
  assert.equal(x.coincide, 90, 'das 10 às 11 com outra categoria, e das 11h30 às 12 na mesma');
  assert.equal(x.dias[1].min, 300);
});
test('com mais de um ao mesmo tempo: três juntos contam uma vez, encostar não é coincidir, e sem término dito não se afirma nada', () => {
  assert.equal(r([t('a', 1, '09:00', '11:00'), t('b', 1, '10:00', '10:30'), t('c', 1, '10:15', '12:00')]).coincide, 60, 'das 10 às 11');
  assert.equal(r([t('a', 1, '09:00', '10:00'), t('b', 1, '10:00', '11:00')]).coincide, 0);
  assert.equal(r([t('a', 1, '10:00'), t('b', 1, '10:30', '11:30')]).coincide, 0, 'a hora do primeiro é suposição do app');
  assert.equal(r([t('a', 1, '22:00', '02:00'), t('b', 2, '01:00', '03:00')]).coincide, 60, 'depois da meia-noite');
});
test('feito é só o que a pessoa marcou: o que passou não vira feito', () => {
  const ts = [t('a', 0, '08:00', '10:00', { feito: true }), t('b', 0, '14:00', '15:00'), t('c', 1, '09:00', '10:00'), t('d', 3, '09:00', '12:00'), t('e', 0, '16:00', '18:00', { estado: 'naoRolou' })];
  const x = r(ts, { hoje: dia(1), agora: '09:30' });
  assert.equal(x.planejado, 120 + 60 + 60 + 180, 'o que não rolou sai da conta');
  assert.equal(x.feito, 120);
  assert.equal(x.semResposta, 60, 'só o das 14 às 15 de ontem: o de hoje, às 9, ainda está acontecendo');
  assert.equal(x.n, 4);
  assert.deepEqual(x.cats.map((c) => [c.id, c.n, c.min, c.feito]), [['torra', 4, 420, 120]]);
  assert.deepEqual(x.dias.slice(0, 2).map((d) => [d.min, d.feito]), [[180, 120], [60, 0]]);
  assert.equal(r(ts, { hoje: dia(1), agora: '10:00' }).semResposta, 120, 'acabou às 10 e ninguém disse nada');
});
test('sem hora: é contado, e não inventa duração; sem término, a hora que o app reserva', () => {
  const x = r([t('a', 2, null), t('b', 2, '09:00')]);
  assert.deepEqual([x.n, x.semHora, x.planejado], [2, 1, 60]);
  assert.deepEqual(x.cats, [{ id: 'torra', n: 2, min: 60, feito: 0 }]);
  assert.deepEqual(r([t('a', 2, null)]).cats, [{ id: 'torra', n: 1, min: 0, feito: 0 }]);
});
test('o que atravessa a meia-noite conta inteiro na semana em que começa; nos dias, reparte-se entre os dois', () => {
  const show = t('show', 5, '22:00', '02:00', { cat: 'forro' }), x = r([show]);
  assert.deepEqual([x.planejado, x.dias[5].min, x.dias[6].min], [240, 120, 120]);
  assert.deepEqual(x.dias.map((d) => d.min), [0, 1, 2, 3, 4, 5, 6].map((i) => N.minutosOcupados([show], dia(i))), 'o mesmo número que está no alto do dia, na Semana');
  assert.equal(r([t('s', 6, '22:00', '02:00')]).planejado, 240, 'o do último dia também, como na coluna das categorias');
  assert.deepEqual([r([t('s', -1, '22:00', '02:00')]).planejado, r([t('s', -1, '22:00', '02:00')]).dias[0].min], [0, 120], 'o da véspera é da semana passada, e ocupa o domingo até as duas');
  assert.equal(plano(N.tempoPorCategoria([show], S, dia(6), cats)).forro.min, x.cats[0].min, 'a mesma conta nos dois lugares');
});
test('fora da semana, na lixeira ou estragado, não entra', () => {
  const x = r([t('a', 7, '09:00', '10:00'), t('b', 1, '09:00', '10:00', { apagadoEm: 5 }), null, { id: 'x' }]);
  assert.deepEqual([x.n, x.planejado], [0, 0]);
});
test('as categorias vêm da que leva mais tempo para a que leva menos; a que não existe mais é a "Sem categoria"', () => {
  const x = r([t('a', 1, '09:00', '10:00', { cat: 'forro' }), t('b', 2, '09:00', '12:00', { cat: 'pes' }), t('c', 3, '09:00', '11:00', { cat: 'apagada' })]);
  assert.deepEqual(x.cats.map((c) => [c.id, c.min]), [['pes', 180], ['', 120], ['forro', 60]]);
});
test('os dias mais cheios e os mais livres: os mais livres, só daqui em diante', () => {
  const ts = [t('a', 1, '08:00', '18:00'), t('b', 3, '08:00', '12:00'), t('c', 4, '08:00', '09:00'), t('d', 5, '08:00', '12:00'), t('e', 6, '08:00', '14:00')];
  const x = r(ts, { hoje: dia(3), agora: '07:00' });
  assert.deepEqual(x.cheios, [dia(1)]);
  assert.deepEqual(x.folgas, [dia(4)], 'domingo está vazio, mas já passou');
  assert.deepEqual(r([t('a', 1, '08:00', '10:00'), t('b', 2, '08:00', '10:00')]).cheios, [dia(1), dia(2)], 'dois dias iguais: os dois');
  assert.deepEqual(r([t('a', 1, '08:00', '10:00')], { hoje: dia(9) }).folgas, [], 'semana que passou: não há o que esteja livre');
  assert.deepEqual(r([]).folgas, [], 'tudo igual: nenhum é o mais livre');
  assert.deepEqual(r([t('a', 6, '08:00', '10:00')], { hoje: dia(6) }).folgas, [], 'só resta um dia: não há com o que comparar');
});
test('livre: o período de costume menos o que está em aberto, de agora em diante; o feito já não ocupa', () => {
  const ts = [t('a', 1, '08:00', '12:00'), t('b', 1, '15:00', '16:00', { feito: true })];
  const x = r(ts, { hoje: dia(1), agora: '10:00', de: '08:00', ate: '18:00', min: 60 });
  assert.equal(x.livre, 6 * 60 + 5 * 600, 'segunda das 12 às 18, e cinco dias inteiros');
  assert.deepEqual(x.vaos[0], { data: dia(1), de: '12:00', ate: '18:00', min: 360 }, 'os vãos, na ordem do tempo');
  assert.equal(x.vaos.length, 6);
  assert.deepEqual([r(ts, { hoje: dia(8) }).livre, r(ts, { hoje: dia(8) }).vaos], [0, []], 'a semana que passou não tem tempo livre');
  assert.equal(r([t('a', 0, '08:00', '17:30')], { de: '08:00', ate: '18:00', min: 60 }).vaos.some((v) => v.data === S), false, 'meia hora é menos do que o mínimo pedido');
});
test('uma categoria só: os dias, as semanas e o que se repete mudam; o total e as outras continuam à vista', () => {
  const ts = [t('a', 1, '09:00', '12:00'), t('b', 1, '14:00', '15:00', { cat: 'pes' }), t('c', -6, '09:00', '10:00', { cat: 'pes' })];
  const x = r(ts, { so: 'pes' });
  assert.equal(x.planejado, 240, 'o total é da semana inteira');
  assert.equal(x.cats.length, 2);
  assert.equal(x.dias[1].min, 60);
  assert.deepEqual(x.semanas.filter((s) => s.min).map((s) => [s.inicio, s.min]), [[dia(-7), 60], [S, 60]]);
  assert.equal(x.livre, r(ts).livre, 'esconder uma categoria não faz um horário ocupado parecer livre');
});
test('as semanas em volta, com a mesma conta, e o feito de cada uma', () => {
  const ts = [t('a', -7, '09:00', '11:00', { feito: true }), t('b', -4, '09:00', '10:00'), t('c', 2, '09:00', '10:00'), t('d', 8, '09:00', '13:00')];
  const x = r(ts, { antes: 2, depois: 1 });
  assert.deepEqual(x.semanas, [{ inicio: dia(-14), min: 0, feito: 0 }, { inicio: dia(-7), min: 180, feito: 120 }, { inicio: S, min: 60, feito: 0 }, { inicio: dia(7), min: 240, feito: 0 }]);
  assert.equal(r(ts).semanas.find((s) => s.inicio === S).min, r(ts).planejado);
});
test('o que se repete: cada série uma vez, com os dias dela e o tempo que leva', () => {
  const s = (id, n, hora, fim, serie, extra) => t(id, n, hora, fim, { titulo: serie, serie: { id: serie, regra: { cada: 'semana', dias: [1] }, indice: 0, ate: dia(60) }, ...extra });
  const ts = [s('m1', 2, '06:00', '07:00', 'Musculação'), s('m2', 3, '06:00', '07:00', 'Musculação'), s('m3', 6, '06:00', '07:00', 'Musculação', { estado: 'naoRolou' }), s('a1', 3, '19:00', '20:30', 'Acordeão', { cat: 'pes' }), t('avulso', 4, '09:00', '10:00')];
  const x = r(ts);
  assert.deepEqual(x.repetem, [{ id: 'Musculação', titulo: 'Musculação', cat: 'torra', dias: [dia(2), dia(3)], min: 120 }, { id: 'Acordeão', titulo: 'Acordeão', cat: 'pes', dias: [dia(3)], min: 90 }]);
  assert.deepEqual(r(ts, { so: 'pes' }).repetem.map((y) => y.titulo), ['Acordeão']);
});
test('a conta não mexe na agenda', () => {
  const ts = [t('a', 1, '08:00', '12:00'), t('b', 1, '10:00', '11:00', { cat: 'pes', feito: true })], antes = JSON.stringify(ts);
  r(ts, { so: 'pes' });
  assert.equal(JSON.stringify(ts), antes);
});
test('textoDaRotina: a semana numa frase, para quem ouve e para quem lê', () => {
  const f = (ts, op) => N.textoDaRotina(N.rotinaDaSemana(ts, S, { cats, hoje: S, agora: '06:00', ...op }), cats);
  assert.equal(f([]), 'Nada com hora marcada nesta semana.');
  assert.equal(f([t('a', 1, '08:00', '12:00')]), '4 h planejadas, tudo em Torrefação.');
  assert.equal(f([t('a', 1, '08:00', '12:00'), t('b', 2, '10:00', '11:00', { cat: 'pes' })]), '5 h planejadas: Torrefação 4 h, Pessoal 1 h.');
  assert.equal(f([t('a', 0, '08:00', '09:00', { feito: true }), t('b', 0, '10:00', '11:00', { cat: 'pes' })], { hoje: dia(1) }), '2 h planejadas: Torrefação 1 h, Pessoal 1 h. 1 h marcada como feita e 1 h sem resposta.');
});
