// v47: a forma do tempo. O fio de um dia (na faixa dele) e o mapa da semana (no celular): o que está marcado, no lugar da hora dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const D = '2026-12-16', ONTEM = '2026-12-15', AMANHA = '2026-12-17';
const t = (id, hora, fim, extra = {}) => ({ id, titulo: id, data: D, hora, ...(fim ? { fim } : {}), cat: 'pessoal', feito: false, criadoEm: 0, ...extra });
const fio = (ts, dia = D) => plano(N.fioDoDia(ts, dia)).map((x) => [x.t.id, x.de, x.ate, x.faixa, x.faixas, !!x.resto]);
const mapa = (ts, agora = null, n = 7) => plano(N.mapaDaSemana(N.semana(ts, D, n), agora));

test('fio: cada compromisso no lugar da hora dele, na ordem do dia', () => {
  assert.deepEqual(fio([t('b', '14:00', '15:30'), t('a', '08:00', '09:00')]), [['a', 480, 540, 0, 1, false], ['b', 840, 930, 0, 1, false]]);
  assert.deepEqual(fio([]), []);
  assert.deepEqual(fio(null), []);
});
test('fio: sem término, uma marca e nenhuma duração inventada', () => {
  assert.deepEqual(fio([t('a', '08:00')]), [['a', 480, 480, 0, 1, false]]);
});
test('fio: sem hora, na lixeira ou não rolou, não entra; o feito entra', () => {
  assert.deepEqual(fio([t('sem', null), t('lixo', '08:00', '09:00', { apagadoEm: 5 }), t('nr', '10:00', '11:00', { estado: 'naoRolou' }), t('ok', '12:00', '13:00', { feito: true })]).map((x) => x[0]), ['ok']);
});
test('fio: o que passa da meia-noite vai até o fim e continua no começo do dia seguinte', () => {
  const baile = t('baile', '22:00', '02:00');
  assert.deepEqual(fio([baile]), [['baile', 1320, 1440, 0, 1, false]]);
  assert.deepEqual(fio([baile], AMANHA), [['baile', 0, 120, 0, 1, true]]);
  assert.deepEqual(fio([t('ate', '22:00', '00:00')], AMANHA), []); // acaba à meia-noite em ponto: nada no dia seguinte
  assert.deepEqual(fio([t('sem', '23:50')], AMANHA), []); // sem término, ninguém disse que atravessa
  assert.deepEqual(fio([baile], ONTEM), []);
});
test('fio: o que coincide fica em faixas, e encostar não é coincidir', () => {
  assert.deepEqual(fio([t('a', '08:00', '10:00'), t('b', '09:00', '09:30')]).map((x) => x.slice(0, 5)), [['a', 480, 600, 0, 2], ['b', 540, 570, 1, 2]]);
  assert.deepEqual(fio([t('a', '08:00', '09:00'), t('b', '09:00', '10:00')]).map((x) => x.slice(3, 5)), [[0, 1], [0, 1]]);
  assert.deepEqual(fio([t('a', '08:00'), t('b', '08:00')]).map((x) => x.slice(3, 5)), [[0, 2], [1, 2]]); // dois sem término na mesma hora: as duas marcas à vista
  // a faixa que vagou é usada de novo, e o grupo só fecha quando ninguém mais está correndo
  assert.deepEqual(fio([t('a', '08:00', '12:00'), t('b', '08:30', '09:00'), t('c', '10:00', '11:00'), t('d', '13:00', '14:00')]).map((x) => x.slice(3, 5)), [[0, 2], [1, 2], [1, 2], [0, 1]]);
});

test('mapa: das 6 às 24, com os sete dias, também os livres', () => {
  const m = mapa([t('a', '08:00', '09:00')]);
  assert.deepEqual([m.de, m.ate, m.dias.length], [360, 1440, 7]);
  assert.deepEqual(m.dias.map((d) => d.trechos.length), [1, 0, 0, 0, 0, 0, 0]);
  assert.equal(m.dias[6].data, '2026-12-22');
});
test('mapa: abre para o que começa cedo, para o que passa da meia-noite e para a hora de agora', () => {
  assert.equal(mapa([t('a', '05:30', '06:30')]).de, 300);
  assert.equal(mapa([t('a', '00:10')]).de, 0);
  const festa = mapa([t('festa', '22:00', '01:30')]);
  assert.equal(festa.ate, 1560);
  assert.deepEqual([festa.dias[0].trechos[0].de, festa.dias[0].trechos[0].ate, festa.dias[1].trechos.length], [1320, 1530, 0]); // inteira na coluna do dia dela
  assert.equal(mapa([t('a', '22:00', '20:00')]).ate, 1800); // quase um dia inteiro: até as 6 da manhã seguinte, e não mais
  assert.equal(mapa([], 3 * 60 + 20).de, 180);
  assert.equal(mapa([], 9 * 60).de, 360);
});
test('mapa: o que não tem hora vai à parte, e o que não rolou não ocupa o dia', () => {
  const m = mapa([t('sem', null), t('nr', '10:00', '11:00', { estado: 'naoRolou' }), t('ok', '12:00', '13:00', { feito: true })]);
  assert.deepEqual(m.dias[0].semHora.map((x) => x.id), ['sem']);
  assert.deepEqual(m.dias[0].trechos.map((x) => x.t.id), ['ok']);
});
test('as duas contas não mexem nos compromissos', () => {
  const ts = [t('b', '14:00', '15:30'), t('a', '08:00', '09:00')], antes = JSON.stringify(ts);
  N.fioDoDia(ts, D); N.mapaDaSemana(N.semana(ts, D), 600);
  assert.equal(JSON.stringify(ts), antes);
});
