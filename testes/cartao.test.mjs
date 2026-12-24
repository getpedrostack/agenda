// O cartão do compromisso no computador (v31): ao lado da coluna em que ele está, sem sair da janela nem entrar na faixa dos avisos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];

const N = carregarNucleo();
const medidas = { largura: 400, altura: 430, folga: 12 };
const lugar = (topoDoItem, coluna, janela, mais = {}) => ({ ...N.lugarDoCartao({ topoDoItem, coluna, janela: { pe: 92, ...janela }, ...medidas, ...mais }) });
const TELA = { largura: 1920, altura: 940 };

test('à direita da coluna, na altura do compromisso', () => {
  assert.deepEqual(lugar(300, { left: 292, right: 1036 }, TELA), { x: 1048, topo: 300 });
  assert.deepEqual(lugar(300.4, { left: 575.6, right: 794.2 }, TELA), { x: 806, topo: 300 });
});
test('sem espaço à direita, à esquerda; sem nenhum dos dois, na borda', () => {
  assert.equal(lugar(300, { left: 1451, right: 1670 }, TELA).x, 1451 - 12 - 400);
  assert.equal(lugar(300, { left: 292, right: 856 }, { largura: 1024, altura: 768 }).x, 1024 - 12 - 400);
  assert.equal(lugar(300, { left: 292, right: 942 }, { largura: 1366, altura: 680 }).x, 954, 'a 1366, a coluna de leitura cede e ele cabe ao lado');
});
test('uma linha de ponta a ponta (v33): embaixo dela, ou em cima, onde couber inteiro; sem caber, na altura dela e na ponta', () => {
  const linha = { left: 264, right: 1350 }, J = { largura: 1366, altura: 900 }, em = (y, janela = J) => lugar(y, linha, janela, { peDoItem: y + 40 });
  assert.deepEqual(em(100), { x: 954, topo: 152 }, 'embaixo');
  assert.deepEqual(em(700), { x: 954, topo: 258 }, 'em cima');
  assert.deepEqual(em(400), { x: 954, topo: 378 }, 'no meio de uma janela baixa: o nome e a hora, à esquerda, continuam à vista');
  assert.deepEqual(lugar(100, { left: 264, right: 900 }, J, { peDoItem: 140 }), { x: 912, topo: 100 }, 'com lugar ao lado, é ao lado');
});
test('perto do pé, sobe até caber inteiro acima da faixa dos avisos', () => {
  assert.equal(lugar(800, { left: 292, right: 1036 }, TELA).topo, 940 - 92 - 430);
  assert.equal(lugar(-40, { left: 292, right: 1036 }, TELA).topo, 12);
});
test('sem o compromisso à vista, no alto, depois da coluna ou na borda', () => {
  assert.deepEqual(lugar(null, { left: 292, right: 1036 }, TELA), { x: 1048, topo: 12 });
  assert.deepEqual(lugar(null, null, TELA), { x: 1920 - 12 - 400, topo: 12 });
});
test('em qualquer janela larga, nunca sai dela', () => {
  for (let largura = 1024; largura <= 2560; largura += 61) for (let altura = 600; altura <= 1440; altura += 97) for (let k = 0; k < 7; k++) {
    const w = (largura - 356) / 7, col = { left: 316 + k * w, right: 316 + (k + 1) * w }, alto = Math.min(430, altura - 104);
    const r = lugar(altura * .9, col, { largura, altura }, { altura: alto });
    assert.ok(r.x >= 12 && r.x + 400 <= largura - 12 && r.topo >= 12 && r.topo + alto <= altura - 92, JSON.stringify([largura, altura, k, r]));
    assert.ok(r.x >= col.right || r.x + 400 <= col.left, `${largura}: tapa o dia ${k}`);
  }
});
test('o Esc fecha o cartão sem tirar o foco de quem o Tab já levou para a agenda', () => {
  const fechar = UI.match(/function fecharCamada\([\s\S]*?\n\}/)[0];
  assert.match(fechar, /naAgenda = comCartao\(\) && \$app\.contains\(document\.activeElement\);[^\n]*\n/, 'a conta vem antes de a camada fechar');
  assert.match(fechar, /if \(devolver && !naAgenda\) devolverFoco\(\); else quemAbriu = null;/);
});
test('a duração fica junto da hora, e nunca começa uma linha nem cai na do dia', () => {
  const nos = UI.match(/function nosDoQuando\([\s\S]*?\n\}/)[0];
  assert.match(nos, /hora\.replace\(\/ \/g, '\\u00a0'\)/, '"10:00 às 11:30" se partiria no meio');
  assert.match(nos, /h\.append\(el\('span', 'fi-dura', '\\u00a0· ' \+ semPartir\(/, 'dentro da hora, e com o ponto colado nela');
  assert.equal((UI.match(/\.\.\.nosDoQuando\(/g) || []).length, 2, 'a ficha e a confirmação da conversa escrevem o "quando" pelo mesmo lugar');
});
test('o dia do "+1 semana" fica inteiro numa linha: no botão estreito, "seg" e "28" se separavam', () => {
  assert.match(UI, /\$fiSemana\.textContent = '\+1 semana · ' \+ Nucleo\.diaCurto\(destinos\.semana, hoje\)\.replace\(\/ \/g, '\\u00a0'\);/);
});

test('arrastando para cedo, a grade sobe até a primeira hora, e não até a dica do alto: as horas desceriam para longe do mouse', () => {
  const rolar = UI.slice(UI.indexOf('function autoRolar()'), UI.indexOf('function trocarSemanaArrastando()'));
  assert.match(rolar, /const topo = horas \? altoDasHoras\(\)/, 'a borda é onde as horas começam, e não o nome do dia');
  assert.match(rolar, /if \(v < 0 && horas\) v = Math\.max\(v, Math\.min\(0, horas\.getBoundingClientRect\(\)\.top - topo\)\);/);
});
