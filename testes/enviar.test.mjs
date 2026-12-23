import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v31: "Enviar" na ficha. O que vai para outra pessoa é só o convite: o nome, quando e onde.
const N = carregarNucleo();
const HOJE = '2026-12-16';
const t = (x) => ({ id: 'a', titulo: 'Ensaio do trio', data: '2026-12-16', hora: '19:00', nota: 'Senha do portão: 4321', fotos: ['f0abc'], cat: 'forro', ...x });
const texto = (x) => N.textoDoCompromisso(t(x), HOJE).split('\n');

test('o nome, o dia por extenso, a hora, o lugar e o mapa', () => {
  assert.deepEqual([...texto({ fim: '21:30', onde: 'Casa de Tião, Várzea' })], [
    '*Ensaio do trio*', 'Quarta, 16 de dezembro · 19:00 às 21:30', 'Casa de Tião, Várzea', 'https://www.google.com/maps/search/?api=1&query=Casa%20de%20Ti%C3%A3o%2C%20V%C3%A1rzea',
  ]);
});
test('nunca "hoje" nem "amanhã": quem recebe pode ler noutro dia', () => {
  for (const data of ['2026-12-15', '2026-12-16', '2026-12-17']) assert.doesNotMatch(texto({ data }).join(' '), /hoje|amanhã|ontem/i, data);
});
test('sem hora, sem lugar, em outro ano', () => {
  assert.deepEqual([...texto({ hora: null, data: '2027-01-08' })], ['*Ensaio do trio*', 'Sexta, 8 de janeiro de 2027']);
});
test('a anotação e as fotos não vão', () => {
  assert.doesNotMatch(texto({ onde: 'Várzea' }).join(' '), /4321|f0abc|forro/);
});
