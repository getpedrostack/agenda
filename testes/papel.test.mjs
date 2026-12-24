// v32: a aba impressa (Ctrl+P). O título diz o período por extenso; a tela é conferida em testes/tela/papel.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('no papel: o período por extenso, sem repetir o mês nem o ano, e com o ano sempre (a folha fica guardada)', () => {
  for (const [de, ate, dito] of [['2026-12-21', '2026-12-27', '21 a 27 de dezembro de 2026'], ['2026-11-28', '2026-12-04', '28 de novembro a 4 de dezembro de 2026'],
    ['2026-12-28', '2027-01-03', '28 de dezembro de 2026 a 3 de janeiro de 2027'], ['2026-12-23', '2026-12-23', '23 de dezembro de 2026'], ['2026-01-05', '2027-01-05', '5 de janeiro de 2026 a 5 de janeiro de 2027']]) {
    assert.equal(N.periodoPorExtenso(de, ate), dito);
  }
});

test('no papel: a tela só some quando a folha impressa existe, e a folha sai depois de imprimir', () => {
  assert.match(HTML, /body:has\(>#impresso\)>:not\(#impresso\)\{display:none\}/); // sem ela, o navegador imprime a tela, e não uma página em branco
  assert.match(HTML, /addEventListener\('afterprint', tirarImpresso\)/);
  assert.match(HTML, /\n\[data-tema="papel"\],#impresso\{/); // as cores do papel, com qualquer tema na tela (v35: o bloco do Papel perdeu o :root; a exigência é a mesma)
});
