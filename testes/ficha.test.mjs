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

// D4/P2 (Onda 4): "Hoje" fora de hoje; +1 semana de um dia que já passou conta de hoje (nunca deixa no passado).
test('destinosMover: Hoje só fora de hoje; Amanhã conta de hoje; +1 semana conta do dia, ou de hoje se ele já passou', () => {
  const hoje = '2026-12-12'; // sábado
  // atrasado antigo (sex 4): +1 semana não vai para sex 11, que ainda é passado
  assert.deepEqual(plano(N.destinosMover('2026-12-04', hoje)), { hoje: '2026-12-12', amanha: '2026-12-13', semana: '2026-12-19' });
  // ontem
  assert.deepEqual(plano(N.destinosMover('2026-12-11', hoje)), { hoje: '2026-12-12', amanha: '2026-12-13', semana: '2026-12-19' });
  // hoje: sem "Hoje"
  assert.deepEqual(plano(N.destinosMover('2026-12-12', hoje)), { amanha: '2026-12-13', semana: '2026-12-19' });
  assert.equal('hoje' in N.destinosMover(hoje, hoje), false);
  // futuro: +1 semana conta do dia dele, e "Hoje" traz para hoje
  assert.deepEqual(plano(N.destinosMover('2026-12-20', hoje)), { hoje: '2026-12-12', amanha: '2026-12-13', semana: '2026-12-27' });
  assert.deepEqual(plano(N.destinosMover('2026-12-13', hoje)), { hoje: '2026-12-12', amanha: '2026-12-13', semana: '2026-12-20' });
  // virada de mês e de ano
  assert.deepEqual(plano(N.destinosMover('2026-12-28', '2026-12-07')), { hoje: '2026-12-07', amanha: '2026-12-08', semana: '2027-01-04' });
  assert.deepEqual(plano(N.destinosMover('2026-02-26', '2026-02-28')), { hoje: '2026-02-28', amanha: '2026-03-01', semana: '2026-03-07' });
  assert.deepEqual(plano(N.destinosMover('2026-12-01', '2026-12-31')), { hoje: '2026-12-31', amanha: '2027-01-01', semana: '2027-01-07' });
});
test('diaCurto: o destino do botão ("+1 semana · sáb 19"), com o mês e o ano só quando não são os de hoje', () => {
  assert.equal(N.diaCurto('2026-12-19', '2026-12-12'), 'sáb 19');
  assert.equal(N.diaCurto('2026-12-01', '2026-12-31'), 'ter 1');
  assert.equal(N.diaCurto('2027-02-03', '2027-01-30'), 'qua 3 fev');
  assert.equal(N.diaCurto('2026-11-30', '2026-12-12'), 'seg 30 nov');
  assert.equal(N.diaCurto('2027-01-04', '2026-12-28'), 'seg 4 jan 2027');
});
