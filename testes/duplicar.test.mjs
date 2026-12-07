import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-07'; // segunda

test('destinosDuplicar: compromisso futuro conta do dia dele', () => {
  assert.deepEqual(plano(N.destinosDuplicar('2026-12-10', HOJE)), { semana: '2026-12-17', duasSemanas: '2026-12-24', mes: '2027-01-10' });
  // virada do ano nas semanas
  assert.deepEqual(plano(N.destinosDuplicar('2026-12-28', HOJE)), { semana: '2027-01-04', duasSemanas: '2027-01-11', mes: '2027-01-28' });
});

test('destinosDuplicar: compromisso de hoje conta de hoje', () => {
  assert.deepEqual(plano(N.destinosDuplicar(HOJE, HOJE)), { semana: '2026-12-14', duasSemanas: '2026-12-21', mes: '2027-01-07' });
});

test('destinosDuplicar: atrasado (dia passado, não feito) conta as semanas de hoje', () => {
  const d = N.destinosDuplicar('2026-11-20', HOJE);
  assert.equal(d.semana, '2026-12-14');
  assert.equal(d.duasSemanas, '2026-12-21');
  const antigo = N.destinosDuplicar('2025-03-02', HOJE);
  assert.equal(antigo.semana, '2026-12-14');
  assert.equal(antigo.duasSemanas, '2026-12-21');
});

test('destinosDuplicar: feito=false explícito é o mesmo que ausente (atrasado conta de hoje)', () => {
  for (const iso of ['2026-12-03', '2026-11-20', '2025-03-02']) {
    assert.deepEqual(plano(N.destinosDuplicar(iso, HOJE, false)), plano(N.destinosDuplicar(iso, HOJE)));
  }
});

test('destinosDuplicar: feito de dia passado conta do dia dele, no mesmo dia da semana', () => {
  // qui 03/12 feito → qui 10/12 e qui 17/12 (não seg 14/12)
  assert.deepEqual(plano(N.destinosDuplicar('2026-12-03', HOJE, true)), { semana: '2026-12-10', duasSemanas: '2026-12-17', mes: '2027-01-03' });
  // sáb 05/12 feito → sáb 12/12
  assert.equal(N.destinosDuplicar('2026-12-05', HOJE, true).semana, '2026-12-12');
  assert.equal(N.destinosDuplicar('2026-12-05', HOJE, true).duasSemanas, '2026-12-19');
  // ontem (dom 06/12) feito → dom 13/12
  assert.equal(N.destinosDuplicar('2026-12-06', HOJE, true).semana, '2026-12-13');
  assert.equal(N.destinosDuplicar('2026-12-06', HOJE, true).duasSemanas, '2026-12-20');
});

test('destinosDuplicar: feito antigo avança semanas até hoje ou depois, sem cair no passado', () => {
  // seg 30/11 feito: +1 semana é hoje (seg 07/12), e hoje vale
  assert.deepEqual(plano(N.destinosDuplicar('2026-11-30', HOJE, true)), { semana: '2026-12-07', duasSemanas: '2026-12-14', mes: '2026-12-30' });
  // seg 16/11 (3 semanas): 23/11 e 30/11 passaram → seg 07/12
  assert.equal(N.destinosDuplicar('2026-11-16', HOJE, true).semana, '2026-12-07');
  // sex 20/11: 27/11 e 04/12 passaram → sex 11/12, depois sex 18/12
  assert.equal(N.destinosDuplicar('2026-11-20', HOJE, true).semana, '2026-12-11');
  assert.equal(N.destinosDuplicar('2026-11-20', HOJE, true).duasSemanas, '2026-12-18');
  // dom 02/03/2025: o primeiro domingo a partir de hoje é 13/12/2026; virada do ano no +2
  assert.equal(N.destinosDuplicar('2025-03-02', HOJE, true).semana, '2026-12-13');
  assert.equal(N.destinosDuplicar('2026-12-03', '2026-12-29', true).semana, '2026-12-31');
  assert.equal(N.destinosDuplicar('2026-12-03', '2026-12-29', true).duasSemanas, '2027-01-07');
});

test('destinosDuplicar: feito de hoje ou do futuro conta do dia dele, como qualquer um', () => {
  for (const iso of [HOJE, '2026-12-10', '2026-12-28']) {
    assert.deepEqual(plano(N.destinosDuplicar(iso, HOJE, true)), plano(N.destinosDuplicar(iso, HOJE, false)));
  }
});

test('destinosDuplicar: feito no passado mantém o dia da semana, cai na primeira semana que ainda vem', () => {
  const dow = (iso) => N.deIso(iso).getDay();
  for (let n = 1; n <= 400; n++) {
    const iso = N.somaDias(HOJE, -n);
    const d = N.destinosDuplicar(iso, HOJE, true);
    assert.equal(dow(d.semana), dow(iso), iso);
    assert.ok(d.semana >= HOJE && d.semana < N.somaDias(HOJE, 7), iso + ' → ' + d.semana);
    assert.equal(d.duasSemanas, N.somaDias(d.semana, 7), iso);
    assert.notEqual(d.semana, iso);
  }
});

test('destinosDuplicar: "Mês que vem" não depende de feito', () => {
  for (const iso of ['2026-11-20', '2026-10-03', '2026-10-31', '2026-12-10']) {
    assert.equal(N.destinosDuplicar(iso, HOJE, true).mes, N.destinosDuplicar(iso, HOJE, false).mes);
  }
});

test('destinosDuplicar: "Mês que vem" de um compromisso passado nunca cai no passado', () => {
  // 20/11 atrasado: o mês seguinte (20/12) ainda vem
  assert.equal(N.destinosDuplicar('2026-11-20', HOJE).mes, '2026-12-20');
  // 03/10: 03/11 e 03/12 já passaram → 03/01
  assert.equal(N.destinosDuplicar('2026-10-03', HOJE).mes, '2027-01-03');
  // 07/11: o mês seguinte é hoje, e hoje vale
  assert.equal(N.destinosDuplicar('2026-11-07', HOJE).mes, '2026-12-07');
  // 31/10: 30/11 passou → 31/12
  assert.equal(N.destinosDuplicar('2026-10-31', HOJE).mes, '2026-12-31');
  // muito antigo: o mesmo dia do mês, no primeiro mês que ainda vem
  assert.equal(N.destinosDuplicar('2024-02-29', HOJE).mes, '2026-12-29');
});

test('destinosDuplicar: dia 31 (e 29/30) vira o último dia do mês seguinte', () => {
  assert.equal(N.destinosDuplicar('2027-01-31', HOJE).mes, '2027-02-28');
  assert.equal(N.destinosDuplicar('2028-01-31', HOJE).mes, '2028-02-29'); // bissexto
  assert.equal(N.destinosDuplicar('2027-01-30', HOJE).mes, '2027-02-28');
  assert.equal(N.destinosDuplicar('2027-03-31', HOJE).mes, '2027-04-30');
  assert.equal(N.destinosDuplicar('2027-08-31', HOJE).mes, '2027-09-30');
  assert.equal(N.destinosDuplicar('2026-12-31', HOJE).mes, '2027-01-31');
  // o dia não "encolhe" de vez: 31/01 passado vai a 28/02, mas o 31 é o dia de referência
  assert.equal(N.destinosDuplicar('2026-08-31', HOJE).mes, '2026-12-31');
});

test('destinosDuplicar: nenhum destino é o próprio dia nem fica antes de hoje', () => {
  for (const iso of ['2026-01-01', '2026-11-30', '2026-12-06', HOJE, '2026-12-08', '2026-12-31', '2027-02-28']) {
    for (const feito of [false, true]) {
      const d = N.destinosDuplicar(iso, HOJE, feito);
      for (const v of [d.semana, d.duasSemanas, d.mes]) {
        assert.ok(v >= HOJE, iso + (feito ? ' (feito)' : '') + ' → ' + v);
        assert.notEqual(v, iso);
      }
    }
  }
});

test('copiaPara: leva título, hora, categoria e anotação para a data escolhida', () => {
  const t = { id: 'a1', titulo: '  Ensaio com o trio ', data: '2026-12-03', hora: '19:00', cat: 'forro', nota: 'Levar a zabumba\nE o triângulo',
    fotos: ['f1', 'f2'], feito: true, criadoEm: 1700000000000, serie: { id: 's1', regra: 'semana' } };
  assert.deepEqual(plano(N.copiaPara(t, '2026-12-10')), { titulo: 'Ensaio com o trio', data: '2026-12-10', hora: '19:00', cat: 'forro', nota: 'Levar a zabumba\nE o triângulo' });
});

test('copiaPara: sem fotos, sem feito, sem id, sem série; não mexe no original', () => {
  const t = { id: 'a1', titulo: 'Torra', data: '2026-12-03', hora: '07:00', cat: 'torrefacao', nota: '', fotos: ['f1'], feito: true, criadoEm: 1, serie: { id: 's' } };
  const antes = JSON.stringify(t);
  const c = N.copiaPara(t, '2026-12-17');
  for (const k of ['id', 'fotos', 'feito', 'criadoEm', 'serie']) assert.equal(k in c, false, k);
  assert.equal(JSON.stringify(t), antes);
});

test('copiaPara: campos ausentes ou estranhos viram vazios', () => {
  assert.deepEqual(plano(N.copiaPara({ id: 'x', titulo: 'Feira', data: '2026-12-03' }, '2026-12-10')),
    { titulo: 'Feira', data: '2026-12-10', hora: null, cat: null, nota: '' });
  assert.deepEqual(plano(N.copiaPara({ id: 'x', titulo: 'Feira', data: '2026-12-03', hora: '', cat: '', nota: 3 }, '2026-12-10')),
    { titulo: 'Feira', data: '2026-12-10', hora: null, cat: null, nota: '' });
});
