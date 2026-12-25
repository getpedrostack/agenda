// v35: o que dura vários dias (uma viagem, uma feira). No app são uma série diária com fim; estas contas dizem em que dia dela se está e
// põem os dias dela numa faixa só da grade do computador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const regra = (inicio, fim, mais = {}) => Object.assign({ freq: 'dia', intervalo: 1, inicio, fim }, mais);
const t = (id, data, sid, r, mais = {}) => Object.assign({ id, titulo: id, data, hora: null, feito: false, criadoEm: 1, ...(sid ? { serie: { id: sid, regra: r, indice: 0, ate: '2027-12-31', campos: true } } : {}) }, mais);
const ate = (data) => ({ tipo: 'data', data });

test('uma viagem de 24 a 27 diz em que dia dela se está, pela data', () => {
  const r = regra('2026-12-24', ate('2026-12-27'));
  assert.deepEqual(plano(N.diaDeVarios(t('v', '2026-12-24', 's', r))), { dia: 1, de: 4 });
  assert.deepEqual(plano(N.diaDeVarios(t('v', '2026-12-27', 's', r))), { dia: 4, de: 4 });
  assert.equal(N.textoDeVarios(N.diaDeVarios(t('v', '2026-12-25', 's', r))), 'dia 2 de 4');
  assert.deepEqual(plano(N.diaDeVarios(t('v', '2026-12-26', 's', regra('2026-12-24', { tipo: 'vezes', n: 5 })))), { dia: 3, de: 5 });
});

test('atravessa o mês e o ano sem errar a conta', () => {
  const r = regra('2026-12-28', ate('2027-01-02'));
  assert.deepEqual(plano(N.diaDeVarios(t('v', '2027-01-01', 's', r))), { dia: 5, de: 6 });
});

test('não é "de vários dias" o que não dura vários dias: sem série, sem fim, de semana em semana, dia sim, dia não, de um dia só, mudado à parte e o hábito de mais de um mês', () => {
  const nada = (x, por) => assert.equal(N.diaDeVarios(x), null, por);
  nada(t('a', '2026-12-24'), 'sem série');
  nada(null, 'nada');
  nada(t('a', '2026-12-24', 's', regra('2026-12-24', { tipo: 'nunca' })), 'sem fim');
  nada(t('a', '2026-12-24', 's', { freq: 'semana', intervalo: 1, dias: [4], inicio: '2026-12-24', fim: ate('2027-01-07') }), 'semanal');
  nada(t('a', '2026-12-24', 's', regra('2026-12-24', ate('2026-12-28'), { mais: { cada: 2 } })), 'dia sim, dia não');
  nada(t('a', '2026-12-24', 's', regra('2026-12-24', ate('2026-12-24'))), 'um dia só');
  nada(t('a', '2026-12-24', 's', regra('2026-12-01', ate('2027-01-20'))), 'mais de um mês');
  nada(t('a', '2026-12-30', 's', regra('2026-12-24', ate('2026-12-27'))), 'fora do período');
  const solta = t('a', '2026-12-25', 's', regra('2026-12-24', ate('2026-12-27'))); solta.serie.solta = true;
  nada(solta, 'mudada à parte');
  assert.equal(N.textoDeVarios(null), '');
});

test('o que a fala cria ("de 24 a 27") já sai como vários dias', () => {
  const agora = new Date(2026, 11, 20, 10, 0), r = N.entenderPedido('viagem de 24 a 27 de dezembro', { agora, tarefas: [], listas: [], cats: [] });
  assert.equal(r.data, '2026-12-24');
  assert.deepEqual([r.rep.tipo, r.rep.fim], ['dia', '2026-12-27']);
});

// A viagem A vai de seg a qui; a feira B, de qua a sex; um aniversário, na qua.
const DIAS = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];
const A = regra('2026-12-21', ate('2026-12-24')), B = regra('2026-12-23', ate('2026-12-25'));
const semana = () => DIAS.map((d) => [
  ...(d <= '2026-12-25' && d >= '2026-12-23' ? [t('b' + d, d, 'B', B)] : []),
  ...(d === '2026-12-23' ? [t('aniversario', d)] : []),
  ...(d <= '2026-12-24' ? [t('a' + d, d, 'A', A)] : []),
]);

test('na grade, cada viagem fica na mesma linha em todos os dias, mesmo com outra começando no meio ou vindo antes na lista', () => {
  const g = N.faixasDeVarios(semana()), linha = (sid) => g.map((d) => d.faixas.findIndex((x) => x && x.t.serie.id === sid));
  assert.deepEqual(linha('A'), [0, 0, 0, 0, -1]);
  assert.deepEqual(linha('B'), [-1, -1, 1, 1, 1]);
  assert.equal(g[4].faixas[0], null, 'a linha de A fica vazia na sexta: B não sobe');
  assert.deepEqual(plano(g[2].outros.map((x) => x.id)), ['aniversario']);
});

test('cada dia da faixa sabe se ela continua na coluna do lado e em que dia está', () => {
  const g = N.faixasDeVarios(semana()), a = g.map((d) => d.faixas.find((x) => x && x.t.serie.id === 'A')).filter(Boolean);
  assert.deepEqual(plano(a.map((x) => [x.dia, x.de, x.antes, x.depois])), [[1, 4, false, true], [2, 4, true, true], [3, 4, true, true], [4, 4, true, false]]);
});

test('a linha que vagou é usada por outra viagem, e um dia apagado no meio não junta os pedaços', () => {
  const C = regra('2026-12-25', ate('2026-12-26'));
  const dias = DIAS.map((d) => [...(d <= '2026-12-22' ? [t('a' + d, d, 'A', regra('2026-12-21', ate('2026-12-22')))] : []), ...(d === '2026-12-25' ? [t('c', d, 'C', C)] : [])]);
  assert.equal(N.faixasDeVarios(dias)[4].faixas[0].t.id, 'c');
  const furada = semana().map((d, i) => (i === 1 ? [] : d)), a = N.faixasDeVarios(furada).map((d) => d.faixas.find((x) => x && x.t.serie.id === 'A')).filter(Boolean);
  assert.deepEqual(plano(a.map((x) => [x.dia, x.antes, x.depois])), [[1, false, false], [3, false, true], [4, true, false]]);
});

test('sem nada de vários dias, a lista sai como entrou', () => {
  const dias = [[t('x', DIAS[0]), t('y', DIAS[0])], []], g = N.faixasDeVarios(dias);
  assert.deepEqual(plano(g.map((d) => [d.faixas, d.outros.map((x) => x.id)])), [[[], ['x', 'y']], [[], []]]);
});

// ---- v36: no Mês ----
const naSemana = (...ts) => { const dias = Array.from({ length: 7 }, (_, i) => N.somaDias('2026-12-20', i)); return dias.map((d) => N.ordenarDia(ts.flat(2).filter((x) => x.data === d))); };
const viagem = (sid, de, a, mais) => { const r = regra(de, ate(a)), out = []; for (let d = de; d <= a; d = N.somaDias(d, 1)) out.push(t(sid + d.slice(8), d, sid, r, mais)); return out; };

test('no Mês, a viagem é uma faixa no alto da célula, na mesma linha todos os dias, e o nome corre pelos dias dela', () => {
  const r = N.semanaDoMes(naSemana(viagem('serra', '2026-12-18', '2026-12-22'), viagem('feira', '2026-12-22', '2026-12-29'), t('Dentista', '2026-12-22', null, null, { hora: '08:00' })), 4);
  assert.deepEqual(plano(r.map((d) => d.faixas.map((x) => (x ? [x.t.serie.id, x.dia, x.n || 0] : null)))), [
    [['serra', 3, 3]], [['serra', 4, 0]], [['serra', 5, 0], ['feira', 1, 5]], [null, ['feira', 2, 0]], [null, ['feira', 3, 0]], [null, ['feira', 4, 0]], [null, ['feira', 5, 0]],
  ], 'a que vem da semana passada recomeça com o nome; a de baixo não sobe quando a de cima acaba');
  assert.deepEqual(plano(r[2].outros.map((x) => x.titulo)), ['Dentista']);
  assert.deepEqual(plano(r.map((d) => d.sobram)), [0, 0, 0, 0, 0, 0, 0]);
});

test('no Mês, a faixa só fica apagada quando todos os dias dela se resolveram', () => {
  const v = viagem('serra', '2026-12-20', '2026-12-22'), diz = () => N.semanaDoMes(naSemana(v), 4)[0].faixas[0].resolvida;
  v[0].feito = v[1].feito = true;
  assert.equal(diz(), false);
  v[2].estado = 'naoRolou';
  assert.equal(diz(), true);
});

test('no Mês, com falta de lugar: a faixa que não cabe num dia sai da semana, e o que falta fazer passa na frente', () => {
  const cheia = [viagem('a', '2026-12-20', '2026-12-24'), viagem('b', '2026-12-20', '2026-12-24'), viagem('c', '2026-12-20', '2026-12-24')], avulsos = (n) => Array.from({ length: n }, (_, i) => t('x' + i, '2026-12-22', null, null, { hora: '1' + i + ':00', feito: i < 2 }));
  const r = N.semanaDoMes(naSemana(cheia, avulsos(1)), 3);
  assert.deepEqual(plano(r.map((d) => d.faixas.length)), [2, 2, 2, 2, 2, 0, 0], 'na terça só cabem duas e o "mais": a terceira sai de todos');
  assert.deepEqual(plano(r.map((d) => d.sobram)), [1, 1, 2, 1, 1, 0, 0]);
  const s = N.semanaDoMes(naSemana(viagem('a', '2026-12-20', '2026-12-24'), avulsos(4)), 4)[2];
  assert.deepEqual(plano([s.outros.map((x) => x.titulo), s.sobram]), [['x2', 'x3'], 2]);
  const cabeJusto = (ocultos) => N.semanaDoMes(naSemana(viagem('a', '2026-12-20', '2026-12-24'), avulsos(3)), 4, ocultos)[2].sobram;
  assert.deepEqual([cabeJusto(), cabeJusto([0, 0, 1])], [0, 1], 'dizer que o filtro escondeu algo também ocupa uma linha');
});

test('no Mês, em semanas sorteadas: nada se perde, nada passa da célula, e cada faixa fica na linha dela', () => {
  let x = 12, faixas = 0;
  const r = () => (x = (x * 48271) % 2147483647) / 2147483647, ate7 = (n) => Math.floor(r() * n);
  for (let k = 0; k < 400; k++) {
    const linhas = 3 + ate7(4), ts = [];
    for (let i = ate7(5); i > 0; i--) { const de = ate7(9) - 2; ts.push(...viagem('v' + i, N.somaDias('2026-12-20', de), N.somaDias('2026-12-20', de + 1 + ate7(8)), { feito: r() < 0.3 }).filter(() => r() < 0.93)); }
    for (let i = ate7(16); i > 0; i--) ts.push(t('t' + i, N.somaDias('2026-12-20', ate7(7)), null, null, { hora: r() < 0.5 ? '09:00' : null, feito: r() < 0.5 }));
    const semana = naSemana(ts), ocultos = semana.map(() => (r() < 0.2 ? 1 : 0)), dias = N.semanaDoMes(semana, linhas, ocultos), linhaDe = new Map();
    let dias1 = 0, corre = 0;
    dias.forEach((d, i) => {
      const f = d.faixas.filter(Boolean);
      assert.equal(f.length + d.outros.length + d.sobram, semana[i].length, 'nada se perde');
      assert.ok(d.faixas.length + d.outros.length + (d.sobram || ocultos[i] ? 1 : 0) <= linhas, 'cabe na célula');
      if (d.outros.some((y) => N.estadoDe(y) !== 'aberto')) assert.ok(!semana[i].some((y) => N.estadoDe(y) === 'aberto' && !N.diaDeVarios(y) && !d.outros.includes(y)), 'o que falta fazer passa na frente');
      d.faixas.forEach((y, l) => {
        if (!y) return;
        dias1++;
        if (y.antes) assert.equal(linhaDe.get(y.t.serie.id), l, 'a mesma linha, sem buraco'); else corre += y.n;
        linhaDe.set(y.t.serie.id, l);
      });
      for (const sid of [...linhaDe.keys()]) if (!f.some((y) => y.t.serie.id === sid)) linhaDe.delete(sid);
    });
    assert.equal(corre, dias1, 'o nome cobre cada dia da faixa');
    faixas += dias1;
  }
  assert.ok(faixas > 1500, faixas + ' dias de faixa');
});
