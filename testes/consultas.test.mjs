// As consultas ao secretário e os pedidos com o caminho, frase por frase, contra uma agenda inventada (testes/voz/consultas.mjs). Regressão, e não prova de que ele generaliza:
// a medida de cada amostra, na primeira vez, está no ASSISTENTE_DE_VOZ.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { CAMINHOS, CONSULTAS, medirConsultas, medirPedidos, PEDIDOS } from './voz/consultas.mjs';

const N = carregarNucleo();
for (const [nome, frases] of Object.entries(CONSULTAS)) {
  test('consultas (' + nome + '): a resposta traz o que tem de trazer, escrita e como o microfone entrega', () => {
    for (const semSinal of [false, true]) {
      const r = medirConsultas(N, frases, semSinal);
      assert.deepEqual(r.viraram, [], 'uma pergunta não vira compromisso');
      assert.deepEqual(r.falhas, [], semSinal ? 'sem o "?"' : 'com o "?"');
    }
  });
}
test('os pedidos: marcar, passar para outro dia e desmarcar', () => { assert.deepEqual(medirPedidos(N, PEDIDOS.map(([, f, q]) => [f, q])).falhas, []); });
test('o caminho, a folga, a duração e o aviso, ditos junto do pedido', () => { assert.deepEqual(medirPedidos(N, CAMINHOS).falhas, []); });
