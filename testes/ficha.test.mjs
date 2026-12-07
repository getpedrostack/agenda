import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));

test('quandoPorExtenso: ontem, hoje e amanhã na frente, com dia da semana e mês por extenso', () => {
  const hoje = '2026-12-07'; // segunda
  assert.equal(N.quandoPorExtenso('2026-12-07', '15:00', hoje), 'Hoje, segunda, 7 de dezembro · 15:00');
  assert.equal(N.quandoPorExtenso('2026-12-08', null, hoje), 'Amanhã, terça, 8 de dezembro · sem horário');
  assert.equal(N.quandoPorExtenso('2026-12-06', '08:30', hoje), 'Ontem, domingo, 6 de dezembro · 08:30');
});

test('quandoPorExtenso: outros dias começam com maiúscula; outro ano ganha "de AAAA"', () => {
  const hoje = '2026-12-07';
  assert.equal(N.quandoPorExtenso('2026-12-25', '19:30', hoje), 'Sexta, 25 de dezembro · 19:30');
  assert.equal(N.quandoPorExtenso('2026-03-01', null, hoje), 'Domingo, 1 de março · sem horário');
  assert.equal(N.quandoPorExtenso('2027-01-01', '00:00', hoje), 'Sexta, 1 de janeiro de 2027 · 00:00');
  assert.equal(N.quandoPorExtenso('2025-12-31', null, hoje), 'Quarta, 31 de dezembro de 2025 · sem horário');
  // amanhã na virada do ano: o relativo vem na frente e o ano continua
  assert.equal(N.quandoPorExtenso('2027-01-01', null, '2026-12-31'), 'Amanhã, sexta, 1 de janeiro de 2027 · sem horário');
});

test('destinosMover: Amanhã conta de hoje; +1 semana conta do dia do compromisso', () => {
  assert.deepEqual(plano(N.destinosMover('2026-12-01', '2026-12-07')), { amanha: '2026-12-08', semana: '2026-12-08' });
  assert.deepEqual(plano(N.destinosMover('2026-12-28', '2026-12-07')), { amanha: '2026-12-08', semana: '2027-01-04' });
  assert.deepEqual(plano(N.destinosMover('2026-02-26', '2026-02-28')), { amanha: '2026-03-01', semana: '2026-03-05' });
});
