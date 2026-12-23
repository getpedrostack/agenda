import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const t = (id, data, extra = {}) => ({ id, titulo: id, data, hora: null, cat: 'pessoal', feito: false, criadoEm: 0, ...extra });

test('ehAtrasado: só dia anterior a hoje e não feito', () => {
  assert.equal(N.ehAtrasado(t('a', '2026-12-06'), '2026-12-07'), true);
  assert.equal(N.ehAtrasado(t('b', '2026-12-06', { feito: true }), '2026-12-07'), false);
  assert.equal(N.ehAtrasado(t('c', '2026-12-07', { hora: '00:01' }), '2026-12-07'), false); // hoje com hora passada não é atrasado
  assert.equal(N.ehAtrasado(t('d', '2026-12-08'), '2026-12-07'), false);
  assert.equal(N.ehAtrasado(t('e', '2025-12-31'), '2026-01-01'), true); // virada de ano
});

test('separarAtrasados continua usando a mesma regra', () => {
  const tarefas = [t('a', '2026-12-06'), t('b', '2026-12-06', { feito: true }), t('c', '2026-12-07')];
  const { atrasados, resto } = N.separarAtrasados(tarefas, '2026-12-07');
  assert.deepEqual(plano(atrasados.map((x) => x.id)), tarefas.filter((x) => N.ehAtrasado(x, '2026-12-07')).map((x) => x.id));
  assert.deepEqual(plano(resto.map((x) => x.id)), ['b', 'c']);
});

test('diasEntre: quantos dias de uma data a outra (a Semana anda de 7 em 7 a partir de hoje)', () => {
  assert.equal(N.diasEntre('2026-12-20', '2026-12-20'), 0);
  assert.equal(N.diasEntre('2026-12-20', '2026-12-27'), 7);
  assert.equal(N.diasEntre('2026-12-20', '2026-12-19'), -1);
  assert.equal(N.diasEntre('2026-12-28', '2027-01-04'), 7); // virada do ano
});

test('velocidadeBorda: zero fora da zona, devagar ao entrar e no máximo colado na borda', () => {
  const v = (x) => N.velocidadeBorda(x, 0, 360, 40, 8);
  assert.equal(v(180), 0);
  assert.equal(v(40), 0);
  assert.equal(v(320), 0);
  assert.equal(v(39), -1);          // acabou de entrar: o mínimo de 1 px por quadro
  assert.equal(v(321), 1);
  assert.equal(v(20), -2);          // meio da zona: (0,5)² × 8 = 2
  assert.equal(v(340), 2);
  assert.equal(v(0), -8);
  assert.equal(v(360), 8);
  assert.equal(v(-30), -8);         // fora da faixa continua no máximo
  assert.equal(v(400), 8);
  // nunca mais rápida que a antiga (12 px por quadro) e cresce com a profundidade
  let antes = 0;
  for (let x = 320; x <= 360; x++) { const a = v(x); assert.ok(a >= antes && a <= 8); antes = a; }
});

test('colunaComHisterese: escolhe a coluna sob o dedo e o vão até a folga', () => {
  const cols = [{ esq: 0, dir: 122 }, { esq: 130, dir: 252 }, { esq: 260, dir: 382 }];
  const c = (x, atual = null) => N.colunaComHisterese(cols, x, atual, 12);
  assert.equal(c(60), 0);
  assert.equal(c(126), 0);          // no vão, vale a mais próxima
  assert.equal(c(127), 1);
  assert.equal(c(-12), 0);
  assert.equal(c(-13), null);       // longe demais da faixa
  assert.equal(c(394), 2);
  assert.equal(c(395), null);
  assert.equal(N.colunaComHisterese([], 10, null, 12), null);
});

test('colunaComHisterese: só troca quando o dedo está 12 px para dentro da nova', () => {
  const cols = [{ esq: 0, dir: 122 }, { esq: 130, dir: 252 }, { esq: 260, dir: 382 }];
  const c = (x, atual) => N.colunaComHisterese(cols, x, atual, 12);
  assert.equal(c(130, 0), 0);       // na divisa: fica na escolhida
  assert.equal(c(141, 0), 0);
  assert.equal(c(142, 0), 1);       // 12 px para dentro: troca
  assert.equal(c(120, 1), 1);       // voltando: também precisa entrar 12 px
  assert.equal(c(110, 1), 0);
  assert.equal(c(250, 1), 1);
  assert.equal(c(262, 1), 1);
  assert.equal(c(272, 1), 2);
  assert.equal(c(-20, 1), null);    // saiu da faixa: nenhum alvo
  assert.equal(c(60, 5), 0);        // escolhida que não existe mais: vale a de baixo do dedo
});

test('colunaComHisterese: dedo parado e faixa rolando (A7) não pula para o vizinho na divisa', () => {
  // o dedo fica em x = 340; a cada passo a faixa anda 2 px para a esquerda
  const larg = 122, vao = 8;
  let atual = null;
  const trocas = [];
  for (let rolado = 0; rolado <= 160; rolado += 2) {
    const cols = [0, 1, 2, 3].map((i) => ({ esq: i * (larg + vao) - rolado, dir: i * (larg + vao) + larg - rolado }));
    const novo = N.colunaComHisterese(cols, 340, atual, 12);
    if (novo !== atual) trocas.push([rolado, novo]);
    atual = novo;
  }
  // começa na coluna 2 (260..382) e só passa para a 3 quando a esquerda dela (390 - rolado) fica a 12 px do dedo
  assert.deepEqual(trocas, [[0, 2], [62, 3]]);
});

test('horaNaGrade: a hora em que cai um bloco levado na grade, de 15 em 15 minutos, sem sair dela', () => {
  const h = (y) => N.horaNaGrade(y, 720, 7, 22); // 48 px por hora
  assert.equal(h(0), '07:00');
  assert.equal(h(48 * 3), '10:00');
  assert.equal(h(48 * 3 + 5), '10:00', 'o mais perto');
  assert.equal(h(48 * 3 + 7), '10:15');
  assert.equal(h(48 * 8.25), '15:15');
  assert.equal(h(-30), '07:00', 'puxado para cima da grade, para no começo dela');
  assert.equal(h(9999), '21:45', 'e, para baixo, no último quarto de hora');
  assert.equal(N.horaNaGrade(24 * 40, 24 * 40, 0, 24), '23:45', 'a grade do dia inteiro nunca dá 24:00');
});
