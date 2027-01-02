import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const t = (id, data, hora = null, criadoEm = 0, cat = 'pessoal') =>
  ({ id, titulo: id, data, hora, cat, feito: false, criadoEm });

test('isoDia usa a data local (fuso de São Paulo, offset negativo)', () => {
  const nucleo = new URL('./nucleo.mjs', import.meta.url).href;
  const codigo = `import(${JSON.stringify(nucleo)}).then(({carregarNucleo}) => {
    const d = new Date(2026, 10, 19, 23, 30);
    console.log(JSON.stringify([d.getTimezoneOffset(), carregarNucleo().isoDia(d)]));
  });`;
  const r = spawnSync(process.execPath, ['-e', codigo], { env: { ...process.env, TZ: 'America/Sao_Paulo' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const [offset, iso] = JSON.parse(r.stdout);
  assert.ok(offset > 0, 'TZ não foi aplicado: offset ' + offset);
  assert.equal(iso, '2026-11-19');
});

test('deIso devolve meia-noite local', () => {
  const d = N.deIso('2026-11-19');
  assert.equal([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()].join(','), '2026,10,19,0');
});

test('somaDias', () => {
  assert.equal(N.somaDias('2026-11-30', 1), '2026-12-01');
  assert.equal(N.somaDias('2026-03-01', -1), '2026-02-28');
});

test('inicioSemana é o domingo', () => {
  assert.equal(N.inicioSemana('2026-11-19'), '2026-11-15');
  assert.equal(N.inicioSemana('2026-11-15'), '2026-11-15');
});

test('ordenarDia: sem hora primeiro, depois hora, desempate por criadoEm', () => {
  const entrada = [{ id: 'a', hora: '14:30' }, { id: 'b', hora: null }, { id: 'c', hora: '08:00' }];
  assert.deepEqual(N.ordenarDia(entrada).map((x) => x.hora), [null, '08:00', '14:30']);
  assert.equal(entrada[0].id, 'a');
  const emp = [{ id: 'x', hora: '09:00', criadoEm: 2 }, { id: 'y', hora: '09:00', criadoEm: 1 }];
  assert.deepEqual(N.ordenarDia(emp).map((x) => x.id), ['y', 'x']);
});

// U15 (Onda 4): a Linha ganhou o divisor de mês ({ tipo: 'mes', ano, mes }) antes do primeiro item de cada mês; os
// testes de antes, que olham os dias, os "livres" e os atrasados, olham a lista sem os divisores (semMeses), e os
// divisores têm os testes deles em testes/meses.test.mjs.
const semMeses = (L) => L.filter((i) => i.tipo !== 'mes');

test('montarLinha vazia mostra só hoje (com o divisor do mês dele)', () => {
  assert.deepEqual(plano(N.montarLinha([], '2026-11-19')), [{ tipo: 'mes', ano: 2026, mes: 11 }, { tipo: 'dia', data: '2026-11-19', tarefas: [] }]);
});

test('montarLinha com buraco curto', () => {
  const L = semMeses(plano(N.montarLinha([t('a', '2026-11-19'), t('b', '2026-11-20'), t('c', '2026-11-24')], '2026-11-19')));
  assert.deepEqual(L.map((i) => i.tipo), ['dia', 'dia', 'livres', 'dia']);
  assert.equal(L[0].data, '2026-11-19');
  assert.equal(L[1].data, '2026-11-20');
  assert.deepEqual(L[2], { tipo: 'livres', de: '2026-11-21', ate: '2026-11-23', n: 3 });
  assert.equal(L[3].data, '2026-11-24');
});

test('montarLinha com compromisso daqui a meses tem um único livres', () => {
  const L = semMeses(plano(N.montarLinha([t('a', '2026-11-19'), t('b', '2027-06-01')], '2026-11-19')));
  assert.equal(L.length, 3);
  assert.equal(L[1].tipo, 'livres');
  assert.equal(L[1].n, 193);
});

test('separarAtrasados: só dia passado e não feito; ordem por data e depois no dia', () => {
  const hoje = '2026-11-20';
  const feitoOntem = { ...t('f', '2026-11-19', '08:00'), feito: true };
  const entrada = [
    t('hoje', hoje, '07:00'),
    t('b', '2026-11-19', '10:00', 2),
    feitoOntem,
    t('a', '2026-11-17', '15:00'),
    t('c', '2026-11-19', null, 5),
    t('d', '2026-11-19', '10:00', 1),
    t('fut', '2026-11-25'),
  ];
  const { atrasados, resto } = N.separarAtrasados(entrada, hoje);
  assert.deepEqual(plano(atrasados.map((x) => x.id)), ['a', 'c', 'd', 'b']);
  assert.deepEqual(plano(resto.map((x) => x.id)), ['hoje', 'f', 'fut']);
  assert.equal(entrada[0].id, 'hoje', 'não mexe na entrada');
});

test('separarAtrasados + montarLinha: cada tarefa aparece uma única vez', () => {
  const hoje = '2026-11-20';
  const entrada = [
    t('a', '2026-11-17'), { ...t('b', '2026-11-17'), feito: true }, t('c', '2026-11-18'),
    t('d', hoje), t('e', '2026-11-22'),
  ];
  const { atrasados, resto } = N.separarAtrasados(entrada, hoje);
  const L = semMeses(plano(N.montarLinha(resto, hoje)));
  const naLinha = L.filter((i) => i.tipo === 'dia').flatMap((i) => i.tarefas.map((x) => x.id));
  const todos = naLinha.concat(atrasados.map((x) => x.id)).sort();
  assert.deepEqual(todos, ['a', 'b', 'c', 'd', 'e']);
  // o dia 17 continua na linha por causa do feito; o 18 (só atrasado) sai e vira livre
  assert.deepEqual(L.filter((i) => i.tipo === 'dia').map((i) => i.data), ['2026-11-17', hoje, '2026-11-22']);
  assert.equal(L[1].tipo, 'livres');
  // marcar feito devolve ao seu dia
  const feito = entrada.map((x) => (x.id === 'c' ? { ...x, feito: true } : x));
  const s2 = N.separarAtrasados(feito, hoje);
  assert.deepEqual(plano(s2.atrasados.map((x) => x.id)), ['a']);
  assert.ok(N.montarLinha(s2.resto, hoje).some((i) => i.tipo === 'dia' && i.data === '2026-11-18' && i.tarefas[0].id === 'c'));
});

test('separarAtrasados sem atrasados', () => {
  const r = N.separarAtrasados([t('a', '2026-11-20'), { ...t('b', '2026-11-01'), feito: true }], '2026-11-20');
  assert.equal(r.atrasados.length, 0);
  assert.equal(r.resto.length, 2);
});

test('dataCurta: dia da semana até 6 dias atrás, depois dia e mês', () => {
  assert.equal(N.dataCurta('2026-11-17', '2026-11-20'), 'ter 17');
  assert.equal(N.dataCurta('2026-11-14', '2026-11-20'), 'sáb 14');
  assert.equal(N.dataCurta('2026-11-13', '2026-11-20'), '13 nov');
  assert.equal(N.dataCurta('2026-10-30', '2026-11-02'), 'sex 30');
  assert.equal(N.dataCurta('2026-01-05', '2026-11-20'), '5 jan');
});

test('dataCurta: o ano só quando faz falta, noutro ano e a 300 dias ou mais', () => {
  assert.equal(N.dataCurta('2025-12-31', '2026-11-20'), '31 dez 2025');
  assert.equal(N.dataCurta('2024-03-01', '2026-11-20'), '1 mar 2024');
  assert.equal(N.dataCurta('2026-03-08', '2027-01-01'), '8 mar');
  assert.equal(N.dataCurta('2026-03-07', '2027-01-01'), '7 mar 2026');
  // Até a v51, a virada do ano usava sempre dia, mês e ano ("31 dez 2025", e não "qua 31"), mesmo a 2 dias. Em 1º de janeiro, todo atrasado repetia o ano: no computador a hora passava por
  // cima do nome, e no celular cada linha tinha três. No resto do ano nunca foi assim: em 2 de novembro, 30 de outubro é "sex 30" (v52).
  assert.equal(N.dataCurta('2025-12-31', '2026-01-02'), 'qua 31');
  assert.equal(N.dataCurta('2025-12-20', '2026-01-02'), '20 dez');
});

test('dataCurta: o ano corrente vem de hojeIso, não do relógio', () => {
  assert.equal(N.dataCurta('2030-06-10', '2030-06-12'), 'seg 10');
  assert.equal(N.dataCurta('2030-01-10', '2030-06-12'), '10 jan');
  assert.equal(N.dataCurta('2029-02-10', '2030-01-01'), '10 fev 2029');
  assert.equal(N.dataCurta('2029-12-30', '2030-01-01'), 'dom 30');
});

test('livresEmPartes: o que vai na coluna das horas (os dias) e o que vai na dos textos', () => {
  const p = (...a) => ({ ...N.livresEmPartes(...a) });
  assert.deepEqual(p('2026-11-22', '2026-11-22', 1), { dias: '22', texto: 'Domingo livre' });
  assert.deepEqual(p('2026-11-22', '2026-11-23', 2), { dias: '22–23', texto: 'Domingo e segunda livres' });
  assert.deepEqual(p('2026-11-22', '2026-11-24', 3), { dias: '22–24', texto: 'Domingo a terça livres' });
  assert.deepEqual(p('2026-11-22', '2026-11-28', 7), { dias: '22–28', texto: 'Domingo a sábado livres' });
  // com mais de uma semana, ou atravessando o mês, o nome dos dias não diz mais nada: quantos são, e até quando
  assert.deepEqual(p('2026-11-21', '2026-11-28', 8), { dias: '21', texto: '8 dias livres, até 28 de novembro' });
  assert.deepEqual(p('2026-11-29', '2026-12-02', 4), { dias: '29', texto: '4 dias livres, até 2 de dezembro' });
  assert.deepEqual(p('2026-12-27', '2027-01-08', 13), { dias: '27', texto: '13 dias livres, até 8 de janeiro' });
});

test('semana tem 7 dias com tarefas ordenadas', () => {
  const S = plano(N.semana([t('a', '2026-11-16', '10:00'), t('b', '2026-11-16', null)], '2026-11-15'));
  assert.equal(S.length, 7);
  assert.equal(S[0].data, '2026-11-15');
  assert.equal(S[6].data, '2026-11-21');
  assert.deepEqual(S[1].tarefas.map((x) => x.id), ['b', 'a']);
});

test('gradeMes de novembro de 2026', () => {
  const G = plano(N.gradeMes(2026, 10));
  assert.equal(G.length, 35);
  assert.deepEqual(G[0], { data: '2026-11-01', doMes: true });
  assert.deepEqual(G[34], { data: '2026-12-05', doMes: false });
});

test('gradeMes com 42 células', () => {
  assert.equal(N.gradeMes(2026, 7).length, 42); // ago/2026 começa no sábado
});

test('pontosDia limita a 3 cores e marca mais', () => {
  const cats = [{ id: 'pessoal', nome: 'Pessoal', cor: '#111111' }, { id: 'forro', nome: 'Forró', cor: '#222222' }];
  const ts = ['a', 'b', 'c', 'd', 'e'].map((id, i) => t(id, '2026-11-19', '0' + i + ':00', i, i < 2 ? 'forro' : 'pessoal'));
  const p = plano(N.pontosDia(ts, '2026-11-19', cats));
  assert.equal(p.cores.length, 3);
  assert.equal(p.mais, true);
  assert.deepEqual(p.cores, ['#222222', '#222222', '#111111']);
});

test('pontosDia: categoria ausente usa a cor padrão', () => {
  const p = plano(N.pontosDia([t('a', '2026-11-19', null, 0, 'sumiu')], '2026-11-19', []));
  // C8: a cor padrão (sem categoria, ou categoria que não existe mais) é o cinza neutro, fora da paleta
  assert.deepEqual(p, { cores: ['#718384'], mais: false, estados: ['aberto'] });
  assert.equal(N.COR_PADRAO, '#718384');
});

test('gradeMes de mês de 28 dias começando no domingo tem 35 células', () => {
  const G = plano(N.gradeMes(2026, 1));
  assert.equal(G.length, 35);
  assert.deepEqual(G[0], { data: '2026-02-01', doMes: true });
  assert.deepEqual(G[34], { data: '2026-03-07', doMes: false });
});
