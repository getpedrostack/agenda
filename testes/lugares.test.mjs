import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v31: os lugares já usados, oferecidos no "Onde".
const N = carregarNucleo();
const HOJE = '2026-12-23';
let i = 0;
const t = (onde, data = '2026-12-20', mais = {}) => ({ id: 'l' + i++, titulo: 'X', data, onde, criadoEm: i, ...mais });
const lugares = (tarefas, texto = '', n) => [...N.lugaresUsados(tarefas, texto, HOJE, n)];

test('os mais usados primeiro; no empate, o mais recente', () => {
  const ts = [t('Várzea', '2026-12-01'), t('Casa Amarela', '2026-12-10'), t('Várzea', '2026-12-02'), t('Boa Viagem', '2026-12-18')];
  assert.deepEqual(lugares(ts), ['Várzea', 'Boa Viagem', 'Casa Amarela']);
});
test('o mesmo lugar escrito de outro jeito conta junto, e vale a última escrita', () => {
  assert.deepEqual(lugares([t('casa amarela', '2026-12-01'), t(' Casa  Amarela ', '2026-12-10'), t('Várzea', '2026-12-11')]), ['Casa Amarela', 'Várzea']);
});
test('com texto, o começo de qualquer palavra, sem acento; o que já está escrito inteiro não aparece', () => {
  const ts = [t('Casa de Tião, Várzea'), t('Boa Viagem'), t('Avarandado')];
  assert.deepEqual(lugares(ts, 'var'), ['Casa de Tião, Várzea']);
  assert.deepEqual(lugares(ts, 'Boa viagem'), []);
});
test('só os dos últimos 180 dias em diante, até quatro', () => {
  assert.deepEqual(lugares([t('Antigo', '2026-06-25'), t('Ainda vale', '2026-06-26'), t('Futuro', '2027-02-01')]), ['Futuro', 'Ainda vale']);
  assert.equal(lugares(['A1', 'B1', 'C1', 'D1', 'E1'].map((x) => t(x))).length, 4);
});
test('a série conta uma vez; a lixeira e quem não tem lugar não contam', () => {
  const serie = Array.from({ length: 20 }, (_, k) => t('Academia', '2027-01-' + String(k + 1).padStart(2, '0'), { serie: { id: 's1', regra: {}, indice: k } }));
  assert.deepEqual(lugares([...serie, t('Várzea', '2026-12-01'), t('Várzea', '2026-12-02'), t('Sumiu', HOJE, { apagadoEm: Date.now() }), t(''), t(undefined), null]), ['Várzea', 'Academia']);
});
