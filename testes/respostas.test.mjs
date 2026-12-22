import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const HOJE = '2026-12-07'; // segunda
const t = (id, data, hora = null, feito = false, criadoEm = 0) => ({ id, titulo: id, data, hora, cat: 'pessoal', feito, criadoEm });

test('U6: dia relativo — hoje, amanhã, ontem e a semana à frente sem mês', () => {
  assert.equal(N.diaRelativo('2026-12-07', HOJE), 'hoje');
  assert.equal(N.diaRelativo('2026-12-08', HOJE), 'amanhã');
  assert.equal(N.diaRelativo('2026-12-06', HOJE), 'ontem');
  assert.equal(N.diaRelativo('2026-12-09', HOJE), 'qua 9');
  assert.equal(N.diaRelativo('2026-12-12', HOJE), 'sáb 12');
  assert.equal(N.diaRelativo('2026-12-13', HOJE), 'dom 13'); // 6 dias à frente: ainda sem mês
});

test('U6: dia relativo — mais longe ou no passado leva o mês; outro ano leva o ano', () => {
  assert.equal(N.diaRelativo('2026-12-14', HOJE), 'seg 14 dez');
  assert.equal(N.diaRelativo('2026-12-05', HOJE), 'sáb 5 dez');
  assert.equal(N.diaRelativo('2027-01-02', HOJE), 'sáb 2 jan 2027');
  assert.equal(N.diaRelativo('2025-12-31', HOJE), 'qua 31 dez 2025');
  // virada do mês dentro da semana: sem mês
  assert.equal(N.diaRelativo('2026-12-01', '2026-11-28'), 'ter 1');
});

test('U6: texto do aviso do compromisso novo', () => {
  assert.equal(N.textoSalvo('2026-12-07', null, HOJE), 'Salvo para hoje');
  assert.equal(N.textoSalvo('2026-12-08', '10:00', HOJE), 'Salvo para amanhã · 10:00');
  assert.equal(N.textoSalvo('2026-12-12', null, HOJE), 'Salvo para sáb 12');
  assert.equal(N.textoSalvo('2026-12-12', '14:00', HOJE, '16:30'), 'Salvo para sáb 12 · 14:00 às 16:30');
  assert.equal(N.textoSalvo('2026-12-14', '15:00', HOJE), 'Salvo para seg 14 dez · 15:00');
});

// T10 (Onda 4): o compromisso da hora de agora fica logo abaixo do AGORA, cheio, como o próximo ("agora"), e passa
// para cima dele, encolhido, no minuto seguinte (antes, passava no minuto da própria hora).
test('U11: índice do AGORA — depois dos sem hora e dos que já começaram (v19: o da hora de agora também)', () => {
  const dia = N.ordenarDia([t('s', HOJE), t('a', HOJE, '07:00'), t('b', HOJE, '18:17'), t('c', HOJE, '19:00')]);
  assert.equal(N.indiceAgora(dia, '06:00'), 1);
  assert.equal(N.indiceAgora(dia, '06:59'), 1);
  assert.equal(N.indiceAgora(dia, '07:00'), 2);
  assert.equal(N.indiceAgora(dia, '07:01'), 2);
  assert.equal(N.indiceAgora(dia, '18:16'), 2);
  assert.equal(N.indiceAgora(dia, '18:17'), 3);
  assert.equal(N.indiceAgora(dia, '18:18'), 3);
  assert.equal(N.indiceAgora(dia, '23:59'), 4);
  assert.equal(N.indiceAgora([], '12:00'), 0);
});

test('U11: compactos de hoje — feitos e com hora que já passou; sem hora e não feito fica cheio; o que está acontecendo também', () => {
  const ts = [
    t('semHora', HOJE),
    t('semHoraFeito', HOJE, null, true),
    t('cedo', HOJE, '07:00'),
    t('agora', HOJE, '18:17'),
    t('depois', HOJE, '19:00'),
    t('depoisFeito', HOJE, '22:00', true),
    t('ontem', '2026-12-06', '07:00'),
    t('ontemFeito', '2026-12-06', '07:00', true),
    t('amanhaFeito', '2026-12-08', '07:00', true),
  ];
  assert.deepEqual(N.compactasHoje(ts, HOJE, '18:17').sort(), ['cedo', 'depoisFeito', 'semHoraFeito']);
  assert.deepEqual(N.compactasHoje(ts, HOJE, '18:18').sort(), ['cedo', 'depoisFeito', 'semHoraFeito']);
  assert.deepEqual(N.compactasHoje(ts, HOJE, '19:17').sort(), ['agora', 'cedo', 'depoisFeito', 'semHoraFeito']); // 1 h depois, terminou
  assert.deepEqual(N.compactasHoje(ts, HOJE, '06:59').sort(), ['depoisFeito', 'semHoraFeito']);
  assert.deepEqual(N.compactasHoje(ts, HOJE, '07:00').sort(), ['depoisFeito', 'semHoraFeito']);
  assert.deepEqual(N.compactasHoje([], HOJE, '12:00'), []);
});
