import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// v25 (22/12/2026): o quadro de horas do app no lugar do relógio do aparelho, que aparecia com o "Definir" cortado na borda.
const N = carregarNucleo();
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('a hora, os minutos e outra hora, que guarda os minutos', () => {
  assert.equal(N.mexerHora(null, { h: 13 }), '13:00');
  assert.equal(N.mexerHora('13:00', { m: 30 }), '13:30');
  assert.equal(N.mexerHora('13:30', { h: 9 }), '09:30');
  assert.equal(N.mexerHora('13:34', { m: 5 }), '13:05');
  assert.equal(N.mexerHora(null, { h: 0 }), '00:00');
  assert.equal(N.mexerHora(null, { m: 30 }), null); // primeiro a hora
  assert.equal(N.mexerHora(null, { passo: 1 }), null);
});

test('um minuto a mais ou a menos, também na volta da meia-noite', () => {
  assert.equal(N.mexerHora('13:35', { passo: -1 }), '13:34');
  assert.equal(N.mexerHora('13:59', { passo: 1 }), '14:00');
  assert.equal(N.mexerHora('23:59', { passo: 1 }), '00:00');
  assert.equal(N.mexerHora('00:00', { passo: -1 }), '23:59');
});

test('o término: na própria hora do começo, só o que vem depois dele', () => {
  const ate = (antes, toque) => N.mexerHora(antes, toque, '14:30');
  assert.equal(ate(null, { h: 14 }), '14:45');
  assert.equal(ate('16:00', { h: 14 }), '14:45'); // 14:00 já passou do começo
  assert.equal(ate('16:55', { h: 14 }), '14:55'); // os minutos servem: ficam
  assert.equal(ate(null, { h: 16 }), '16:00');
  assert.equal(ate(null, { h: 2 }), '02:00'); // atravessa a meia-noite
  assert.deepEqual([15, 30, 35].map((m) => ate('14:45', { m })), [null, null, '14:35']);
  assert.equal(ate('14:45', { passo: -1 }), '14:44');
  assert.equal(ate('14:31', { passo: -1 }), null);
  // o que falta da hora: de 15 em 15, de 5 em 5, de 1 em 1; às 14:59, nada mais cabe nela
  assert.deepEqual(['14:00', '14:45', '14:55', '14:59'].map((i) => N.mexerHora(null, { h: 14 }, i)), ['14:15', '14:50', '14:56', null]);
});

test('todo toque que vale dá uma hora de verdade e um término possível', () => {
  const toques = [];
  for (let h = 0; h < 24; h++) toques.push({ h });
  for (let m = 0; m < 60; m += 5) toques.push({ m });
  toques.push({ passo: 1 }, { passo: -1 });
  const p2 = (n) => String(n).padStart(2, '0');
  let valem = 0;
  for (let i = 0; i < 1440; i += 7) {
    const inicio = p2(Math.floor(i / 60)) + ':' + p2(i % 60);
    for (let a = 0; a < 1440; a += 61) {
      for (const antes of [null, p2(Math.floor(a / 60)) + ':' + p2(a % 60)]) for (const toque of toques) {
        const fim = N.mexerHora(antes, toque, inicio);
        if (fim === null) continue;
        valem++;
        assert.match(fim, /^([01]\d|2[0-3]):[0-5]\d$/);
        assert.ok(N.duracaoDe({ hora: inicio, fim }) > 0, `${inicio} até ${fim}`);
      }
    }
  }
  assert.ok(valem > 100000);
});

test('as horas prontas são sempre 5: "Sem hora", elas e "Outra hora…" (que vale por duas) fecham duas filas de 4', () => {
  const HOJE = '2026-12-22', t = (hora, n) => ({ id: hora + n, titulo: 'x', data: HOJE, hora });
  assert.deepEqual([...N.horasFrequentes([], HOJE, 5)], ['08:00', '10:00', '15:00', '19:00', '21:00']);
  // antes, quem repetia só horas que já eram do padrão ficava com 4, e sobrava um vão ao lado de "Outra hora…"
  for (const usadas of [['08:00'], ['19:00', '21:00'], ['07:30'], ['07:30', '08:00', '10:00', '20:20', '21:00', '23:00']]) {
    assert.equal(N.horasFrequentes(usadas.flatMap((h) => [t(h, 1), t(h, 2)]), HOJE, 5).length, 5, usadas.join());
  }
});

// v36: entrou o "Sair às…" (a hora de sair, no tempo até o lugar): mais um botão que abre o quadro, e a regra é a mesma
// v38: também as horas do Planejar, as do aparelho e as de cada categoria ("Das…" e "Até…" nos Ajustes): bDe e bAte, duas vezes
test('nenhum campo abre o relógio do aparelho: "Outra hora…", "Até…", "Sair às…" e a hora do resumo abrem o quadro', () => {
  assert.doesNotMatch(html, /type="time"|\.type = 'time'/);
  assert.deepEqual([...html.matchAll(/=> \{[^{}]*?abrirQuadro\((\$?\w+)|=> abrirQuadro\((\w+)|^  abrirQuadro\((\$\w+)/gm)].map((m) => m[1] || m[2] || m[3]).sort(), ['$outraHoraBt', '$outraIdaBt', '$outroFimBt', 'bAte', 'bAte', 'bDe', 'bDe', 'bOutra']);
});
