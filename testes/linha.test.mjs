import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const t = (id, data, feito = false) => ({ id, titulo: id, data, hora: null, cat: 'pessoal', feito, criadoEm: 0 });
// U15 (Onda 4): o divisor de mês aparece como 'mes AAAA-MM', no lugar em que entra; semMeses é a lista sem os divisores
// (os índices dos testes de antes de U15 são os dela).
const tipos = (L) => L.map((i) => (i.tipo === 'mes' ? 'mes ' + i.ano + '-' + String(i.mes).padStart(2, '0')
  : (i.tipo === 'dia' ? 'dia ' : i.tipo === 'atrasado' ? 'atr ' : 'liv ') + (i.data || i.de + '..' + i.ate)));
const semMeses = (L) => L.filter((i) => i.tipo !== 'mes');
const datados = (L) => L.filter((i) => i.tipo === 'dia' || i.tipo === 'atrasado');

// Linha montada como a interface faz: atrasados saem das faixas e entram como dias com atrasado.
const linha = (tarefas, hoje) => {
  const { atrasados, resto } = N.separarAtrasados(tarefas, hoje);
  return plano(N.montarLinha(resto, hoje, atrasados));
};

test('A2: dia passado só com atrasados não é "livre"; vira item próprio', () => {
  // cenário da auditoria: hoje 05/12; 30/11 e 03/12 só têm atrasados
  const L = linha([t('a', '2026-11-28', true), t('b', '2026-11-30'), t('c', '2026-12-03'), t('d', '2026-12-05')], '2026-12-05');
  assert.deepEqual(tipos(L), [
    'mes 2026-11', 'dia 2026-11-28', 'liv 2026-11-29..2026-11-29', 'atr 2026-11-30', 'mes 2026-12', 'liv 2026-12-01..2026-12-02',
    'atr 2026-12-03', 'liv 2026-12-04..2026-12-04', 'dia 2026-12-05',
  ]);
  const S = semMeses(L);
  assert.deepEqual(S[2], { tipo: 'atrasado', data: '2026-11-30', n: 1 });
  assert.equal(S[1].n, 1);
  assert.equal(S[3].n, 2);
});

test('A2: vários atrasados no mesmo dia são contados; dia com feito continua faixa normal', () => {
  const L = linha([t('a', '2026-11-30'), t('b', '2026-11-30'), t('c', '2026-12-01'), t('f', '2026-12-01', true)], '2026-12-05');
  const atr = L.find((i) => i.tipo === 'atrasado');
  assert.deepEqual(atr, { tipo: 'atrasado', data: '2026-11-30', n: 2 });
  // 01/12 tem um feito: fica como dia (com o feito), sem item de atrasado repetido
  assert.equal(L.filter((i) => i.data === '2026-12-01').length, 1);
  assert.equal(L.find((i) => i.data === '2026-12-01').tipo, 'dia');
});

test('A2: atrasado no meio de um buraco longo divide os livres', () => {
  const L = linha([t('a', '2026-11-01', true), t('b', '2026-11-15')], '2026-12-05');
  // o "livres" de 19 dias atravessa a virada sem ser partido, e o divisor de dezembro vem logo depois dele (U15)
  assert.deepEqual(tipos(L), ['mes 2026-11', 'dia 2026-11-01', 'liv 2026-11-02..2026-11-14', 'atr 2026-11-15', 'liv 2026-11-16..2026-12-04', 'mes 2026-12', 'dia 2026-12-05']);
  const S = semMeses(L);
  assert.equal(S[1].n, 13);
  assert.equal(S[3].n, 19);
});

test('A2: atrasado mais antigo que tudo abre a linha', () => {
  const L = linha([t('a', '2026-12-01')], '2026-12-05');
  assert.deepEqual(tipos(L), ['mes 2026-12', 'atr 2026-12-01', 'liv 2026-12-02..2026-12-04', 'dia 2026-12-05']);
});

test('montarLinha sem atrasados continua igual (parâmetro opcional)', () => {
  const r = [t('a', '2026-11-19'), t('c', '2026-11-24')];
  assert.deepEqual(plano(N.montarLinha(r, '2026-11-19')), plano(N.montarLinha(r, '2026-11-19', [])));
});

test('cada compromisso aparece uma vez: na faixa do dia ou no bloco, e todo dia passado com atrasado é citado', () => {
  const hoje = '2026-12-05';
  const ts = [];
  for (let i = 0; i < 60; i++) ts.push(t('x' + i, N.somaDias(hoje, (i % 23) - 15), i % 3 === 0));
  const { atrasados, resto } = N.separarAtrasados(ts, hoje);
  const L = plano(N.montarLinha(resto, hoje, atrasados));
  const naLinha = L.filter((i) => i.tipo === 'dia').flatMap((i) => i.tarefas.map((x) => x.id));
  assert.deepEqual(naLinha.concat(atrasados.map((x) => x.id)).sort(), ts.map((x) => x.id).sort());
  const citados = new Set(L.filter((i) => i.tipo !== 'livres').map((i) => i.data));
  for (const a of atrasados) assert.ok(citados.has(a.data), 'dia ' + a.data + ' sumiu');
  // nenhum livre cobre dia com compromisso ou com atrasado
  for (const i of L.filter((x) => x.tipo === 'livres')) {
    for (let k = 0; k < i.n; k++) assert.ok(!citados.has(N.somaDias(i.de, k)));
    assert.equal(N.somaDias(i.de, i.n - 1), i.ate);
  }
});

test('rotuloAtrasadoDia', () => {
  assert.deepEqual({ ...N.rotuloAtrasadoDia('2026-11-29', 1) }, { dia: 'dom 29', texto: '1 atrasado' });
  assert.deepEqual({ ...N.rotuloAtrasadoDia('2026-12-03', 3) }, { dia: 'qui 3', texto: '3 atrasados' });
});

test('cortarLinha: sem nada antes do corte, nada muda', () => {
  const L = linha([t('a', '2026-12-04', true), t('b', '2026-12-10')], '2026-12-05');
  const r = plano(N.cortarLinha(L, '2026-11-21'));
  assert.deepEqual(r, { itens: L, antes: null, depois: null });
});

test('cortarLinha: esconde o que é anterior ao corte e apara o livre que atravessa', () => {
  const L = linha([t('a', '2026-10-01', true), t('b', '2026-11-02'), t('c', '2026-11-25', true), t('d', '2026-12-05')], '2026-12-05');
  const r = plano(N.cortarLinha(L, '2026-11-21'));
  // U15: o pedaço começa com o divisor do mês do primeiro item à vista
  assert.deepEqual(tipos(r.itens), ['mes 2026-11', 'liv 2026-11-21..2026-11-24', 'dia 2026-11-25', 'liv 2026-11-26..2026-12-04', 'mes 2026-12', 'dia 2026-12-05']);
  assert.equal(semMeses(r.itens)[0].n, 4);
  assert.equal(r.antes, '2026-11-02', 'o item escondido mais recente (aqui um dia com atrasado)');
  // o corte no próprio dia mantém o dia
  const r2 = plano(N.cortarLinha(L, '2026-11-02'));
  assert.equal(semMeses(r2.itens)[0].tipo, 'atrasado');
  assert.equal(r2.antes, '2026-10-01');
});

test('cortarLinha: cortes sucessivos só acrescentam itens no começo (nada some, nada repete)', () => {
  const hoje = '2026-12-05';
  const ts = [];
  for (let i = 0; i < 200; i++) ts.push(t('y' + i, N.somaDias(hoje, -((i * 7) % 300)), i % 5 !== 0));
  const L = linha(ts, hoje);
  let desde = N.somaDias(hoje, -14), anterior = null;
  for (;;) {
    const r = plano(N.cortarLinha(L, desde));
    const chaves = datados(r.itens).map((i) => i.data);
    assert.equal(new Set(chaves).size, chaves.length);
    if (anterior) assert.deepEqual(chaves.slice(-anterior.length), anterior);
    anterior = chaves;
    if (!r.antes) { assert.deepEqual(r.itens, L); break; }
    desde = N.somaDias(desde, -28) < r.antes ? N.somaDias(desde, -28) : r.antes;
  }
});

// ---- futuro sob demanda: a Linha desenha até `ate` (hoje + N semanas) e o resto vem com "Mostrar mais semanas" ----
test('cortarLinha com ate: esconde o que vem depois e apara o livre que atravessa', () => {
  const L = linha([t('a', '2026-12-05'), t('b', '2026-12-10'), t('c', '2027-01-20'), t('d', '2027-03-01')], '2026-12-05');
  const r = plano(N.cortarLinha(L, '2026-11-21', '2027-01-16'));
  assert.deepEqual(tipos(r.itens), ['mes 2026-12', 'dia 2026-12-05', 'liv 2026-12-06..2026-12-09', 'dia 2026-12-10', 'liv 2026-12-11..2027-01-16']);
  assert.equal(semMeses(r.itens)[3].n, 37);
  assert.equal(r.depois, '2027-01-20', 'o primeiro item escondido depois do corte');
  assert.equal(r.antes, null);
  // o corte no próprio dia mantém o dia; sem nada depois, depois = null
  const r2 = plano(N.cortarLinha(L, '2026-11-21', '2027-01-20'));
  assert.equal(r2.itens[r2.itens.length - 1].data, '2027-01-20');
  assert.equal(r2.depois, '2027-03-01');
  const r3 = plano(N.cortarLinha(L, '2026-11-21', '2027-03-01'));
  assert.deepEqual(r3, { itens: L, antes: null, depois: null });
});

test('cortarLinha com desde e ate juntos: um livre que atravessa os dois cortes fica só no meio', () => {
  const L = linha([t('a', '2026-10-01', true), t('d', '2027-03-01')], '2026-12-05');
  const r = plano(N.cortarLinha(L, '2026-11-21', '2027-01-16'));
  assert.deepEqual(tipos(r.itens), ['mes 2026-11', 'liv 2026-11-21..2026-12-04', 'mes 2026-12', 'dia 2026-12-05', 'liv 2026-12-06..2027-01-16']);
  assert.equal(r.antes, '2026-10-01');
  assert.equal(r.depois, '2027-03-01');
});

test('cortarLinha: avançar o corte do futuro (como "Mostrar mais semanas") só acrescenta no fim e cada dia aparece uma vez', () => {
  const hoje = '2026-12-05';
  const ts = [];
  for (let i = 0; i < 300; i++) ts.push(t('z' + i, N.somaDias(hoje, (i * 3) % 400)));
  for (let i = 0; i < 20; i++) ts.push(t('p' + i, N.somaDias(hoje, -i), i % 2 === 0));
  const L = linha(ts, hoje);
  const desde = N.somaDias(hoje, -14);
  let ate = N.somaDias(hoje, 42), anterior = null, voltas = 0;
  for (;;) {
    const r = plano(N.cortarLinha(L, desde, ate));
    const chaves = datados(r.itens).map((i) => i.data);
    assert.equal(new Set(chaves).size, chaves.length, 'nenhum dia repetido');
    assert.ok(chaves.every((d) => d >= desde && d <= ate));
    if (anterior) assert.deepEqual(chaves.slice(0, anterior.length), anterior, 'o que já estava continua, na mesma ordem');
    anterior = chaves;
    voltas++;
    if (!r.depois) { assert.deepEqual(r.itens, plano(N.cortarLinha(L, desde)).itens); break; }
    const mais = N.somaDias(ate, 28);
    ate = mais > r.depois ? mais : r.depois; // sempre ao menos até o próximo escondido
  }
  assert.ok(voltas > 3);
});
