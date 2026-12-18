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

test('pontosRegua: até 3 cores na ordem do dia; com mais de 3, 2 cores e "+"', () => {
  const cats = [{ id: 'pessoal', nome: 'P', cor: '#111111' }, { id: 'forro', nome: 'F', cor: '#222222' }];
  assert.deepEqual(plano(N.pontosRegua([], cats)), { cores: [], mais: false, estados: [] });
  // ordem do dia: sem hora primeiro, depois por hora
  const tres = [t('a', 'x', { hora: '10:00', cat: 'forro' }), t('b', 'x', { hora: null }), t('c', 'x', { hora: '08:00', cat: 'sumiu' })];
  // C8: a categoria que não existe usa a cor padrão (o cinza neutro de "Sem categoria")
  assert.deepEqual(plano(N.pontosRegua(tres, cats)), { cores: ['#111111', '#718384', '#222222'], mais: false, estados: ['aberto', 'aberto', 'aberto'] });
  const quatro = tres.concat([t('d', 'x', { hora: '23:00' })]);
  assert.deepEqual(plano(N.pontosRegua(quatro, cats)), { cores: ['#111111', '#718384'], mais: true, estados: ['aberto', 'aberto'] });
  assert.equal(quatro.length, 4); // não reordena a lista recebida
  assert.equal(quatro[0].id, 'a');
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
