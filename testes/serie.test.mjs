import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-07'; // segunda
const AGORA = new Date(2026, 11, 7, 10, 0);
const R = (o) => Object.assign({ intervalo: 1, inicio: '2026-12-08', fim: { tipo: 'nunca' } }, o);
const base = (o = {}) => Object.assign({ titulo: 'Aula', data: '2026-12-08', hora: '19:00', cat: 'forro', nota: '', fotos: [] }, o);
const tar = (id, extra = {}) => ({ id, titulo: id, data: '2026-12-07', hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const ordenar = (lista) => plano(lista).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const daSerie = (lista, sid) => lista.filter((t) => t.serie && t.serie.id === sid);
const porData = (lista) => lista.slice().sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
const semDuplicatas = (lista) => {
  assert.equal(new Set(lista.map((t) => t.id)).size, lista.length, 'ids repetidos');
  const chaves = lista.filter((t) => t.serie).map((t) => t.serie.id + '#' + t.serie.indice);
  assert.equal(new Set(chaves).size, chaves.length, 'série+índice repetidos');
};

// ---------- datasDaRegra ----------
test('datasDaRegra: todo dia, até o limite, com fim por data e por vezes', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia' }), '2026-12-11')), ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-09' } }), '2027-12-31')), ['2026-12-08', '2026-12-09']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia', fim: { tipo: 'vezes', n: 3 } }), '2027-12-31')), ['2026-12-08', '2026-12-09', '2026-12-10']);
  // atravessa a virada do ano e o horário de verão sem pular nem repetir
  const ds = N.datasDaRegra(R({ freq: 'dia', inicio: '2026-01-01' }), '2027-12-31');
  assert.equal(ds.length, 365 + 365);
  assert.equal(new Set(ds).size, ds.length);
});

test('datasDaRegra: dias úteis pulam sábado e domingo; início no sábado é a ocorrência 0', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'diasUteis', inicio: '2026-12-10' }), '2026-12-16')),
    ['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'diasUteis', inicio: '2026-12-12' }), '2026-12-15')), ['2026-12-12', '2026-12-14', '2026-12-15']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'diasUteis', fim: { tipo: 'vezes', n: 5 } }), '2027-12-31')),
    ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14']);
});

test('datasDaRegra: toda semana com vários dias (ordem dos dias não importa) e a cada 2 semanas', () => {
  const esperado = ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22'];
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', dias: [2, 4] }), '2026-12-22')), esperado);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', dias: [4, 2] }), '2026-12-22')), esperado);
  // a cada 2 semanas conta da semana (dom-sáb) do início
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', intervalo: 2, dias: [5], inicio: '2026-12-11' }), '2027-01-31')),
    ['2026-12-11', '2026-12-25', '2027-01-08', '2027-01-22']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', intervalo: 2, dias: [1, 5], inicio: '2026-12-07' }), '2026-12-31')),
    ['2026-12-07', '2026-12-11', '2026-12-21', '2026-12-25']);
  // início fora do padrão (segunda com ter/qui): a segunda é a 0, depois o padrão
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', dias: [2, 4], inicio: '2026-12-07' }), '2026-12-10')), ['2026-12-07', '2026-12-08', '2026-12-10']);
  // domingo (0) e sábado (6)
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', dias: [0, 6], inicio: '2026-12-12' }), '2026-12-20')), ['2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20']);
});

test('datasDaRegra: todo mês no dia 31, 30 e 29 cai no último dia dos meses curtos e volta ao dia certo', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2027-01-31' }), '2027-05-31')),
    ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2027-12-30' }), '2028-03-30')),
    ['2027-12-30', '2028-01-30', '2028-02-29', '2028-03-30']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2026-12-29' }), '2027-03-29')),
    ['2026-12-29', '2027-01-29', '2027-02-28', '2027-03-29']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2026-12-12', fim: { tipo: 'vezes', n: 3 } }), '2030-01-01')),
    ['2026-12-12', '2027-01-12', '2027-02-12']);
});

test('datasDaRegra: último dia do mês, começando no meio do mês ou já no último dia', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', ultimoDia: true, inicio: '2026-12-12' }), '2027-03-31')),
    ['2026-12-12', '2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', ultimoDia: true, inicio: '2028-02-29' }), '2028-05-31')),
    ['2028-02-29', '2028-03-31', '2028-04-30', '2028-05-31']);
  // ultimoDia false é o mesmo que ausente
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', ultimoDia: false, inicio: '2026-12-12' }), '2027-01-12')), ['2026-12-12', '2027-01-12']);
});

test('datasDaRegra: todo ano; 29/02 cai em 28/02 nos anos não bissextos', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'ano', inicio: '2026-12-12' }), '2029-12-12')), ['2026-12-12', '2027-12-12', '2028-12-12', '2029-12-12']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'ano', inicio: '2028-02-29' }), '2032-12-31')),
    ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
});

test('datasDaRegra: limites — fim antes do início, limite antes do início, 1 vez, regra inválida', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-07' } }), '2027-12-31')), []);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia' }), '2026-12-07')), []);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'semana', dias: [3], fim: { tipo: 'vezes', n: 1 } }), '2027-12-31')), ['2026-12-08']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia' }), '2026-12-08')), ['2026-12-08']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'nada' }), '2027-12-31')), []);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'dia' }), 'lixo')), []);
  assert.deepEqual(plano(N.datasDaRegra(null, '2027-12-31')), []);
});

test('datasDaRegra: sempre em ordem, sem repetir, todas ≤ limite', () => {
  const regras = [R({ freq: 'dia' }), R({ freq: 'diasUteis' }), R({ freq: 'semana', dias: [6, 0, 3] }), R({ freq: 'semana', intervalo: 2, dias: [1, 2] }),
    R({ freq: 'mes', inicio: '2026-01-31' }), R({ freq: 'mes', ultimoDia: true }), R({ freq: 'ano', inicio: '2024-02-29' })];
  for (const r of regras) {
    const ds = N.datasDaRegra(r, '2028-06-30');
    assert.equal(ds[0], r.inicio);
    for (let i = 1; i < ds.length; i++) assert.ok(ds[i - 1] < ds[i], r.freq + ' ' + ds[i]);
    assert.ok(ds[ds.length - 1] <= '2028-06-30');
  }
});

// ---------- validação ----------
test('regraValida aceita as formas do design', () => {
  for (const r of [R({ freq: 'dia' }), R({ freq: 'diasUteis' }), R({ freq: 'semana', dias: [2] }), R({ freq: 'semana', intervalo: 2, dias: [0, 6] }),
    R({ freq: 'mes' }), R({ freq: 'mes', ultimoDia: true }), R({ freq: 'mes', ultimoDia: false }), R({ freq: 'ano' }),
    R({ freq: 'dia', fim: { tipo: 'data', data: '2027-12-12' } }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 1 } }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 999 } }),
    R({ freq: 'dia', fim: { tipo: 'data', data: '2020-01-01' } })]) {
    assert.equal(N.regraValida(r), true, JSON.stringify(r));
  }
});

test('regraValida recusa formas inválidas', () => {
  const ruins = [
    null, [], 'dia', {}, R({ freq: 'hora' }), R({ freq: 'mes', intervalo: 2 }), R({ freq: 'dia', intervalo: 2 }), R({ freq: 'semana', intervalo: 3, dias: [1] }),
    R({ freq: 'dia', intervalo: 0 }), R({ freq: 'dia', intervalo: '1' }), R({ freq: 'dia', intervalo: undefined }),
    R({ freq: 'semana' }), R({ freq: 'semana', dias: [] }), R({ freq: 'semana', dias: [7] }), R({ freq: 'semana', dias: [-1] }), R({ freq: 'semana', dias: [1, 1] }),
    R({ freq: 'semana', dias: [1.5] }), R({ freq: 'semana', dias: '1' }), R({ freq: 'dia', dias: [1] }), R({ freq: 'semana', dias: [1], ultimoDia: true }),
    R({ freq: 'mes', ultimoDia: 'sim' }), R({ freq: 'dia', inicio: '2026-02-30' }), R({ freq: 'dia', inicio: '2026-2-3' }), R({ freq: 'dia', inicio: null }),
    R({ freq: 'dia', fim: null }), R({ freq: 'dia', fim: { tipo: 'sempre' } }), R({ freq: 'dia', fim: { tipo: 'data' } }), R({ freq: 'dia', fim: { tipo: 'data', data: '2027-13-01' } }),
    R({ freq: 'dia', fim: { tipo: 'vezes', n: 0 } }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 1000 } }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 2.5 } }), R({ freq: 'dia', fim: { tipo: 'vezes', n: '3' } }),
  ];
  for (const r of ruins) assert.equal(N.regraValida(r), false, JSON.stringify(r));
});

test('serieValida e tarefaValida (via validarBackup): série boa passa; série malformada sai só do compromisso', () => {
  const s = { id: 'sabc', regra: R({ freq: 'dia' }), indice: 0, ate: '2027-12-07' };
  assert.equal(N.serieValida(s), true);
  assert.equal(N.serieValida({ ...s, solta: true }), true);
  assert.equal(N.serieValida({ ...s, ate: undefined }), true);
  assert.equal(N.serieValida({ ...s, extra: 'ignorado' }), true);
  for (const ruim of [null, 'x', { ...s, id: '' }, { ...s, id: 5 }, { ...s, id: 'x'.repeat(65) }, { ...s, indice: -1 }, { ...s, indice: 1.5 }, { ...s, indice: '0' },
    { ...s, solta: 'sim' }, { ...s, ate: '2027-02-30' }, { ...s, regra: R({ freq: 'hora' }) }, { ...s, regra: undefined }]) {
    assert.equal(N.serieValida(ruim), false, JSON.stringify(ruim));
    const r = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [tar('a', { serie: ruim })], fotos: {} });
    assert.equal(r.ok, true, JSON.stringify(ruim));
    assert.equal(r.tarefas.length, 1);
    assert.equal('serie' in r.tarefas[0], false, 'o compromisso fica, sem a série');
    assert.equal(r.seriesDescartadas, 1);
  }
  const ok = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [tar('a', { serie: s })], fotos: {} });
  assert.equal(ok.ok, true);
  assert.deepEqual(plano(ok.tarefas[0].serie), s);
});

test('carregar: série malformada sai só do compromisso (ele fica); o resto não muda', () => {
  const s = { id: 'sabc', regra: R({ freq: 'dia' }), indice: 0, ate: '2027-12-07' };
  const texto = JSON.stringify({ tarefas: [tar('a', { serie: s }), tar('b', { serie: { id: 'x', regra: 'lixo', indice: 0 } }), tar('c', { serie: null }), tar('d')], cats: N.CATS_PADRAO });
  const r = N.carregar(texto);
  assert.equal(r.corrompido, false);
  assert.deepEqual(plano(r.estado.tarefas.map((t) => t.id)), ['a', 'b', 'c', 'd']);
  assert.deepEqual(plano(r.estado.tarefas[0].serie), s);
  assert.equal('serie' in r.estado.tarefas[1], false);
  assert.equal('serie' in r.estado.tarefas[2], false);
  assert.equal(r.estado.tarefas[1].titulo, 'b');
  // compromisso quebrado de verdade continua corrompendo (proteção de antes)
  assert.equal(N.carregar(JSON.stringify({ tarefas: [tar('a', { serie: s }), { id: 'z' }] })).corrompido, true);
});

// ---------- descreverRegra ----------
test('descreverRegra', () => {
  const casos = [
    [R({ freq: 'semana', dias: [4, 2] }), 'Toda semana (ter, qui)'],
    [R({ freq: 'mes', inicio: '2026-12-12' }), 'Todo mês no dia 12'],
    [R({ freq: 'mes', ultimoDia: true }), 'Todo mês no último dia'],
    [R({ freq: 'semana', intervalo: 2, dias: [5] }), 'A cada 2 semanas (sex)'],
    [R({ freq: 'dia' }), 'Todo dia'],
    [R({ freq: 'diasUteis' }), 'Dias úteis'],
    [R({ freq: 'ano', inicio: '2026-12-12' }), 'Todo ano em 12/12'],
    [R({ freq: 'ano', inicio: '2027-03-05' }), 'Todo ano em 05/03'],
    [R({ freq: 'semana', dias: [6, 0] }), 'Toda semana (dom, sáb)'],
    [R({ freq: 'dia', fim: { tipo: 'data', data: '2027-12-12' } }), 'Todo dia · até 12/12/2027'],
    [R({ freq: 'mes', inicio: '2026-12-12', fim: { tipo: 'vezes', n: 10 } }), 'Todo mês no dia 12 · 10 vezes'],
    [R({ freq: 'diasUteis', fim: { tipo: 'vezes', n: 1 } }), 'Dias úteis · 1 vez'],
    [R({ freq: 'hora' }), ''],
  ];
  for (const [r, s] of casos) assert.equal(N.descreverRegra(r), s);
});

// ---------- criarSerie ----------
test('criarSerie: do início até hoje + 12 meses; a 1ª é a do formulário; ids determinísticos', () => {
  const lista = N.criarSerie(base({ nota: 'Levar a sanfona', fotos: ['f1'] }), R({ freq: 'semana', dias: [2, 4] }), HOJE, AGORA);
  const datas = N.datasDaRegra(R({ freq: 'semana', dias: [2, 4] }), '2027-12-07');
  assert.deepEqual(plano(lista.map((t) => t.data)), plano(datas));
  assert.equal(lista[lista.length - 1].data <= '2027-12-07', true);
  assert.equal(lista.length, 105);
  const sid = lista[0].serie.id;
  assert.match(sid, /^s[0-9a-z]+$/);
  lista.forEach((t, i) => {
    assert.equal(t.id, sid + '-' + i);
    // correção final da Onda 3: toda ocorrência feita por este app leva a marca `campos` (ver acertarSeries)
    assert.deepEqual(plano(t.serie), { id: sid, regra: { intervalo: 1, inicio: '2026-12-08', fim: { tipo: 'nunca' }, freq: 'semana', dias: [2, 4] }, indice: i, ate: '2027-12-07', campos: true });
    assert.equal(t.titulo, 'Aula');
    assert.equal(t.hora, '19:00');
    assert.equal(t.cat, 'forro');
    assert.equal(t.feito, false);
    assert.equal(t.criadoEm, AGORA.getTime());
  });
  assert.equal(lista[0].nota, 'Levar a sanfona');
  assert.deepEqual(plano(lista[0].fotos), ['f1']);
  assert.ok(lista.slice(1).every((t) => t.nota === '' && t.fotos.length === 0), 'anotação e fotos só na primeira');
  // tudo passa no carregar sem perder a série
  const r = N.carregar(JSON.stringify({ tarefas: lista }));
  assert.equal(r.corrompido, false);
  assert.ok(r.estado.tarefas.every((t) => t.serie));
});

test('criarSerie: o dia do formulário manda no início (se está no padrão); vezes; início além do horizonte; início no passado', () => {
  const l1 = N.criarSerie(base({ data: '2026-12-10' }), R({ freq: 'dia', inicio: '2026-01-01', fim: { tipo: 'vezes', n: 10 } }), HOJE, AGORA);
  assert.equal(l1.length, 10);
  assert.equal(l1[0].data, '2026-12-10');
  assert.equal(l1[0].serie.regra.inicio, '2026-12-10');
  const l2 = N.criarSerie(base({ data: '2028-05-01' }), R({ freq: 'mes' }), HOJE, AGORA);
  assert.equal(l2.length, 1);
  assert.equal(l2[0].serie.ate, '2028-05-01', 'ate nunca fica antes do início (senão a 1ª voltaria depois de apagada)');
  const l3 = N.criarSerie(base({ data: '2026-11-30' }), R({ freq: 'semana', dias: [1] }), HOJE, AGORA);
  assert.equal(l3[0].data, '2026-11-30');
  assert.equal(l3[1].data, '2026-12-07');
  // "Todo mês no último dia" num dia 8: começa no dia 31, sem a ocorrência extra no dia 8 (D1, Onda 4; antes, a 1ª
  // ficava no dia 8 e a 2ª no dia 31)
  const l4 = N.criarSerie(base(), R({ freq: 'mes', dias: undefined, ultimoDia: true }), HOJE, AGORA);
  assert.deepEqual(plano(l4.slice(0, 3).map((t) => t.data)), ['2026-12-31', '2027-01-31', '2027-02-28']);
  assert.equal(l4[0].serie.regra.inicio, '2026-12-31');
});

// ---------- D1 (Onda 4): a série nova começa no 1º dia do padrão ----------
// Hoje = sábado, 12/12/2026 (o dia do relatório): ter 15, qui 17, seg 14.
const SAB = '2026-12-12';
const AG_SAB = new Date(2026, 11, 12, 18, 10);
const nova = (data, o) => N.criarSerie(base({ data }), R(Object.assign({ inicio: data }, o)), SAB, AG_SAB);
const datas = (l, n = 4) => plano(l.slice(0, n).map((t) => t.data));
test('D1: "toda semana (ter)" criada num sábado começa na terça e não ganha o sábado; a 1ª, a do formulário, vai junto', () => {
  const l = N.criarSerie(base({ data: SAB, nota: 'levar a sanfona', fotos: ['f1'] }), R({ freq: 'semana', dias: [2], inicio: SAB }), SAB, AG_SAB);
  assert.deepEqual(datas(l), ['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05']);
  assert.ok(l.every((t) => N.deIso(t.data).getDay() === 2), 'nenhuma fora da terça');
  assert.equal(l[0].serie.regra.inicio, '2026-12-15');
  assert.equal(l[0].serie.indice, 0);
  assert.equal(l[0].nota, 'levar a sanfona');
  assert.deepEqual(plano(l[0].fotos), ['f1']);
  assert.equal(l.length, 52);
  // ter e qui
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', dias: [2, 4] })), ['2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24']);
  // num dia do meio da semana, o próximo dia escolhido dela: qua 16 com (seg, sex) começa na sex 18
  assert.deepEqual(datas(nova('2026-12-16', { freq: 'semana', dias: [1, 5] })), ['2026-12-18', '2026-12-21', '2026-12-25', '2026-12-28']);
  // com 'vezes', as N contam do 1º dia do padrão
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', dias: [2], fim: { tipo: 'vezes', n: 3 } }), 9), ['2026-12-15', '2026-12-22', '2026-12-29']);
});
test('D1: "a cada 2 semanas" fora dos dias marcados começa no próximo dia marcado e conta as semanas a partir dele', () => {
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', intervalo: 2, dias: [2] })), ['2026-12-15', '2026-12-29', '2027-01-12', '2027-01-26']);
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', intervalo: 2, dias: [1, 4] })), ['2026-12-14', '2026-12-17', '2026-12-28', '2026-12-31']);
  // num domingo, a semana dele é a 1ª: (seg) começa no dia seguinte
  assert.deepEqual(datas(nova('2026-12-13', { freq: 'semana', intervalo: 2, dias: [1] }), 2), ['2026-12-14', '2026-12-28']);
});
test('D1: "dias úteis" num sábado ou num domingo começa na segunda', () => {
  assert.deepEqual(datas(nova(SAB, { freq: 'diasUteis' }), 6), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21']);
  assert.deepEqual(datas(nova('2026-12-13', { freq: 'diasUteis' }), 1), ['2026-12-14']);
});
test('D1: o início que já está no padrão não muda (semana, dias úteis, todo dia, todo mês e todo ano)', () => {
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', dias: [6] }), 2), ['2026-12-12', '2026-12-19']);
  assert.deepEqual(datas(nova(SAB, { freq: 'semana', dias: [2, 6] }), 3), ['2026-12-12', '2026-12-15', '2026-12-19']);
  assert.deepEqual(datas(nova('2026-12-15', { freq: 'semana', intervalo: 2, dias: [2] }), 2), ['2026-12-15', '2026-12-29']);
  assert.deepEqual(datas(nova('2026-12-14', { freq: 'diasUteis' }), 2), ['2026-12-14', '2026-12-15']);
  assert.deepEqual(datas(nova(SAB, { freq: 'dia' }), 2), ['2026-12-12', '2026-12-13']);
  // todo mês no dia N e todo ano seguem o próprio dia: sempre casam
  assert.deepEqual(datas(nova(SAB, { freq: 'mes' }), 3), ['2026-12-12', '2027-01-12', '2027-02-12']);
  assert.deepEqual(datas(nova('2027-01-31', { freq: 'mes' }), 3), ['2027-01-31', '2027-02-28', '2027-03-31']);
  assert.deepEqual(datas(nova(SAB, { freq: 'ano' }), 2), ['2026-12-12', '2027-12-12']);
  assert.deepEqual(datas(N.criarSerie(base({ data: '2028-02-29' }), R({ freq: 'ano', inicio: '2028-02-29' }), '2028-02-29', AG_SAB), 2), ['2028-02-29', '2029-02-28']);
  // todo mês no último dia: o último dia já casa; outro dia vai para o último do mês
  assert.deepEqual(datas(nova('2026-12-31', { freq: 'mes', ultimoDia: true }), 2), ['2026-12-31', '2027-01-31']);
  assert.deepEqual(datas(nova(SAB, { freq: 'mes', ultimoDia: true }), 2), ['2026-12-31', '2027-01-31']);
});
test('D1: inicioDaSerieNova e regraDaSerieNova; o término antes do 1º dia do padrão é "fimAntes" (e criarSerie lança "regra")', () => {
  const ter = R({ freq: 'semana', dias: [2], inicio: SAB });
  assert.equal(N.inicioDaSerieNova(ter, SAB), '2026-12-15');
  assert.equal(N.inicioDaSerieNova(ter, '2026-12-15'), '2026-12-15');
  assert.equal(N.inicioDaSerieNova(R({ freq: 'diasUteis' }), '2026-12-13'), '2026-12-14');
  assert.equal(N.inicioDaSerieNova(R({ freq: 'mes', ultimoDia: true }), '2027-02-10'), '2027-02-28');
  assert.equal(N.inicioDaSerieNova(null, SAB), null);
  assert.equal(N.inicioDaSerieNova(R({ freq: 'semana', dias: [] }), SAB), null);
  // o término não muda o 1º dia: quem confere é problemaDaRegra
  const ateDomingo = R({ freq: 'semana', dias: [2], inicio: SAB, fim: { tipo: 'data', data: '2026-12-13' } });
  assert.equal(N.inicioDaSerieNova(ateDomingo, SAB), '2026-12-15');
  assert.equal(N.problemaDaRegra(ateDomingo), null, 'a regra da folha, no sábado, ainda passa');
  assert.equal(N.problemaDaRegra(N.regraDaSerieNova(ateDomingo)), 'fimAntes');
  assert.throws(() => N.criarSerie(base({ data: SAB }), ateDomingo, SAB, AG_SAB), { message: 'regra' });
  assert.equal(N.regraDaSerieNova(ateDomingo).inicio, '2026-12-15');
  assert.equal(ateDomingo.inicio, SAB, 'não muta a regra recebida');
  const jaCasa = R({ freq: 'semana', dias: [6], inicio: SAB });
  assert.equal(N.regraDaSerieNova(jaCasa), jaCasa, 'no padrão: a mesma regra');
  assert.equal(N.problemaDaRegra(N.regraDaSerieNova(R({ freq: 'semana', dias: [2], inicio: SAB, fim: { tipo: 'data', data: '2026-12-15' } }))), null);
});
// O avulso que passa a se repetir (Editar → Repete), "toda terça", no sábado 12/12: o resultado de editarOcorrencia.
const TER = N.regraDoFormulario({ tipo: 'semana', dias: [2], fim: { tipo: 'nunca' } }, SAB);
const tornar = (t, mud = {}, regra = TER, outros = []) => {
  const antes = [t].concat(outros);
  const r = N.editarOcorrencia(antes, t.id, mud, { modo: 'so', regra }, SAB, AG_SAB);
  const y = r.tarefas.find((x) => x.id === t.id);
  const membros = porData(daSerie(r.tarefas, y.serie.id));
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(antes), t.id + ': o Desfazer devolve tudo como era');
  return { y, membros, datas: membros.map((x) => x.data), estado: N.estadoDe(y) };
};
test('D1: o avulso em aberto, de hoje em diante, que passa a se repetir vai para o 1º dia do padrão, com id, anotação e fotos; Desfazer devolve', () => {
  const av = tar('av', { data: SAB, titulo: 'Aula de sanfona', hora: '19:00', nota: 'trazer o método', fotos: ['f1'], criadoEm: 7 });
  const a = tornar(av, {}, TER, [tar('outro')]);
  assert.deepEqual(plano([a.y.data, a.y.serie.indice, a.y.serie.regra.inicio, a.y.nota, a.y.criadoEm, a.estado]), ['2026-12-15', 0, '2026-12-15', 'trazer o método', 7, 'aberto']);
  assert.deepEqual(plano(a.y.fotos), ['f1']);
  assert.ok(a.membros.every((t) => N.deIso(t.data).getDay() === 2), 'nenhuma no sábado');
  assert.equal(a.datas.filter((d) => d === '2026-12-15').length, 1, 'uma só na terça 15');
  assert.equal(a.membros.length, 52);
  // de um dia futuro (qua 16): vai para a ter 22
  const fut = tornar(tar('fut', { data: '2026-12-16' }));
  assert.deepEqual(plano([fut.y.data, fut.datas.slice(0, 2)]), ['2026-12-22', ['2026-12-22', '2026-12-29']]);
  // o dia trocado na própria edição (de qui 10, passado, para hoje) conta: em aberto e hoje, vai para a terça
  const trocado = tornar(tar('tr', { data: '2026-12-10' }), { data: SAB });
  assert.deepEqual(plano([trocado.y.data, trocado.estado]), ['2026-12-15', 'aberto']);
  // no padrão, fica onde está
  const ter = tornar(tar('t15', { data: '2026-12-15' }));
  assert.deepEqual(plano(ter.datas.slice(0, 2)), ['2026-12-15', '2026-12-22']);
});
// Rodada 1 da T0: o feito, o "não rolou" e o de dia passado são o registro do que aconteceu. Na T0, eles iam para o 1º
// dia do padrão: o feito de qui 10 aparecia feito na ter 15 (e a qui 10 sumia do diário), e o "não rolou" ia em aberto.
test('D1: o avulso feito, "não rolou" ou de dia passado fica no dia dele, como a ocorrência 0, e as próximas seguem o padrão', () => {
  const regra = TER;
  const fica = (t, mud, esperado) => {
    const r = tornar(t, mud, regra);
    const [data, estado] = esperado;
    assert.deepEqual(plano([r.y.data, r.estado, r.y.serie.indice, r.y.serie.regra.inicio]), [data, estado, 0, data], t.id);
    assert.equal(r.datas[0], data, t.id + ': ele é a 1ª da série');
    assert.ok(r.membros.slice(1).every((x) => N.deIso(x.data).getDay() === 2 && x.data > data && N.estadoDe(x) === 'aberto'), t.id + ': as próximas, todas terças em aberto');
    assert.equal(r.datas.filter((d) => d === data).length, 1, t.id + ': uma só no dia dele');
    return r;
  };
  // feito na qui 10 (o caso do achado), com a anotação e as fotos: fica na qui 10, feito; a série segue na ter 15
  const fe = fica(tar('fe', { data: '2026-12-10', titulo: 'Pilates', hora: '18:00', nota: 'aula boa, alongar mais', fotos: ['f1'], feito: true }), {}, ['2026-12-10', 'feito']);
  assert.deepEqual(plano([fe.y.nota, fe.y.fotos, fe.datas.slice(0, 3), fe.membros.length]), ['aula boa, alongar mais', ['f1'], ['2026-12-10', '2026-12-15', '2026-12-22'], 53]);
  // "não rolou" na sex 11: fica, com o "não rolou"
  fica(tar('nr', { data: '2026-12-11', estado: 'naoRolou' }), {}, ['2026-12-11', 'naoRolou']);
  // atrasado (em aberto, qui 10): fica no dia dele
  fica(tar('at', { data: '2026-12-10' }), {}, ['2026-12-10', 'aberto']);
  // de hoje, feito; e de hoje com o "não rolou" (ou o feito) pedido na mesma edição: fica no sábado
  fica(tar('hf', { data: SAB, feito: true }), {}, [SAB, 'feito']);
  fica(tar('hn', { data: SAB }), { estado: 'naoRolou' }, [SAB, 'naoRolou']);
  fica(tar('hf2', { data: SAB }), { feito: true }, [SAB, 'feito']);
  // feito num dia futuro (qua 16): fica
  fica(tar('ff', { data: '2026-12-16', feito: true }), {}, ['2026-12-16', 'feito']);
  // com o término antes da próxima terça, a série é só ele (a base lia assim)
  const so = tornar(tar('so', { data: '2026-12-10', feito: true }), {}, Object.assign({}, regra, { fim: { tipo: 'data', data: '2026-12-13' } }));
  assert.deepEqual(plano(so.datas), ['2026-12-10']);
  // "dias úteis" e "todo mês no último dia" com o feito de sábado: fica, e as próximas seguem o padrão
  const du = tornar(tar('du', { data: SAB, feito: true }), {}, N.regraDoFormulario({ tipo: 'diasUteis', fim: { tipo: 'nunca' } }, SAB));
  assert.deepEqual(plano(du.datas.slice(0, 3)), [SAB, '2026-12-14', '2026-12-15']);
  const ud = tornar(tar('ud', { data: SAB, feito: true }), {}, N.regraDoFormulario({ tipo: 'mes', ultimoDia: true, fim: { tipo: 'nunca' } }, SAB));
  assert.deepEqual(plano(ud.datas.slice(0, 3)), [SAB, '2026-12-31', '2027-01-31']);
});
test('avulsoVaiProPadrao: só o avulso em aberto, de hoje em diante', () => {
  assert.equal(N.avulsoVaiProPadrao(tar('a', { data: SAB }), SAB), true);
  assert.equal(N.avulsoVaiProPadrao(tar('a', { data: '2026-12-20' }), SAB), true);
  assert.equal(N.avulsoVaiProPadrao(tar('a', { data: '2026-12-11' }), SAB), false, 'dia passado');
  assert.equal(N.avulsoVaiProPadrao(tar('a', { data: SAB, feito: true }), SAB), false, 'feito');
  assert.equal(N.avulsoVaiProPadrao(tar('a', { data: SAB, estado: 'naoRolou' }), SAB), false, 'não rolou');
  assert.equal(N.avulsoVaiProPadrao({ data: SAB, feito: false, estado: undefined }, SAB), true, 'o retrato da folha');
  assert.equal(N.avulsoVaiProPadrao(null, SAB), false);
  assert.equal(N.avulsoVaiProPadrao({ data: 'x' }, SAB), false);
});
test('criarSerie com noDia: a 1ª fica no dia dado, mesmo fora do padrão, e as outras seguem o padrão; sem ele, a D1', () => {
  const l = N.criarSerie(base({ data: '2026-12-10' }), R({ freq: 'semana', dias: [2], inicio: '2026-12-10' }), SAB, AG_SAB, { noDia: true });
  assert.deepEqual(datas(l, 3), ['2026-12-10', '2026-12-15', '2026-12-22']);
  assert.equal(l[0].serie.regra.inicio, '2026-12-10');
  // a mesma regra lida de novo dá as mesmas datas (o completar não muda nada)
  assert.deepEqual(plano(N.datasDaRegra(l[0].serie.regra, l[0].serie.ate)), plano(l.map((t) => t.data)));
  assert.equal(N.completarSeries(l, SAB, AG_SAB).acrescentadas, 0);
  assert.deepEqual(datas(N.criarSerie(base({ data: '2026-12-10' }), R({ freq: 'semana', dias: [2], inicio: '2026-12-10' }), SAB, AG_SAB), 2), ['2026-12-15', '2026-12-22']);
  assert.throws(() => N.criarSerie(base({ data: '2026-12-10' }), R({ freq: 'semana', dias: [] }), SAB, AG_SAB, { noDia: true }), { message: 'regra' });
});
test('D1: as séries que já existem não mudam: uma série antiga com o 1º dia fora do padrão continua igual ao completar e ao carregar', () => {
  // gravada antes da correção: "toda terça" criada num sábado, com o sábado na ocorrência 0
  const regra = { freq: 'semana', intervalo: 1, dias: [2], inicio: SAB, fim: { tipo: 'nunca' } };
  const ate = '2027-01-12';
  const antigas = N.datasDaRegra(regra, ate).map((data, i) => tar('sv-' + i, { data, serie: { id: 'sv', regra, indice: i, ate, campos: true } }));
  assert.equal(antigas[0].data, SAB);
  const c = N.carregar(JSON.stringify({ tarefas: antigas }));
  assert.equal(c.corrompido, false);
  assert.deepEqual(plano(c.estado.tarefas), plano(antigas));
  const r = N.completarSeries(c.estado.tarefas, '2027-02-01', new Date(2027, 1, 1, 10));
  assert.ok(r.acrescentadas > 0);
  const todas = r.tarefas.filter((t) => t.serie && t.serie.id === 'sv');
  assert.equal(todas[0].data, SAB, 'o sábado gravado fica');
  assert.ok(todas.slice(1).every((t) => N.deIso(t.data).getDay() === 2));
  assert.deepEqual(plano(todas.map((t) => t.serie.indice)), plano(todas.map((t, i) => i)), 'os índices seguem a regra gravada');
});

test('criarSerie lança "titulo" e "regra"', () => {
  assert.throws(() => N.criarSerie(base({ titulo: '  ' }), R({ freq: 'dia' }), HOJE, AGORA), { message: 'titulo' });
  assert.throws(() => N.criarSerie(base(), R({ freq: 'mes', intervalo: 2 }), HOJE, AGORA), { message: 'regra' });
  assert.throws(() => N.criarSerie(base(), R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-01' } }), HOJE, AGORA), { message: 'regra' });
  assert.throws(() => N.criarSerie(base(), null, HOJE, AGORA), { message: 'regra' });
});

// ---------- completarSeries ----------
const umaSerie = (regra = R({ freq: 'semana', dias: [2] }), b = base()) => N.criarSerie(b, regra, HOJE, AGORA);

test('completarSeries: no mesmo dia não faz nada (mesma lista); um mês depois só acrescenta o que falta', () => {
  const lista = [tar('avulso')].concat(umaSerie());
  const r0 = N.completarSeries(lista, HOJE, AGORA);
  assert.equal(r0.acrescentadas, 0);
  assert.equal(r0.tarefas, lista);
  const r1 = N.completarSeries(lista, '2027-01-07', AGORA);
  const sid = lista[1].serie.id;
  // terças em (2027-12-07, 2028-01-07]: 14, 21, 28 dez e 4 jan
  assert.equal(r1.acrescentadas, 4);
  assert.deepEqual(plano(r1.tarefas.slice(-4).map((t) => t.data)), ['2027-12-14', '2027-12-21', '2027-12-28', '2028-01-04']);
  assert.deepEqual(plano(r1.tarefas.slice(-4).map((t) => t.id)), [53, 54, 55, 56].map((i) => sid + '-' + i));
  assert.ok(daSerie(r1.tarefas, sid).every((t) => t.serie.ate === '2028-01-07'), 'ate igual em todas');
  assert.equal(r1.tarefas[0], lista[0], 'avulso intacto');
  assert.equal(lista[1].serie.ate, '2027-12-07', 'a entrada não é mutada');
  const r2 = N.completarSeries(r1.tarefas, '2027-01-07', AGORA);
  assert.equal(r2.acrescentadas, 0, 'idempotente');
  semDuplicatas(r1.tarefas);
});

test('completarSeries: dia sem data nova da regra não grava nada (ate não precisa andar)', () => {
  const lista = umaSerie();
  const r = N.completarSeries(lista, '2026-12-08', AGORA); // horizonte 2027-12-08 (quarta): nenhuma terça nova
  assert.equal(r.acrescentadas, 0);
  assert.equal(r.tarefas, lista);
  const r2 = N.completarSeries(lista, '2026-12-14', AGORA);
  assert.equal(r2.acrescentadas, 1);
  assert.equal(r2.tarefas[r2.tarefas.length - 1].data, '2027-12-14');
});

test('completarSeries nunca recria ocorrência apagada (no meio e a última)', () => {
  const lista = umaSerie();
  const sid = lista[0].serie.id;
  const sem = lista.filter((t) => t.id !== sid + '-3' && t.id !== sid + '-52'); // 29/12 e a última (07/12/2027)
  const r = N.completarSeries(sem, '2027-02-01', AGORA);
  assert.equal(r.tarefas.some((t) => t.id === sid + '-3' || t.id === sid + '-52'), false);
  assert.equal(r.acrescentadas, 8);
  // todas apagadas: a série acabou
  assert.equal(N.completarSeries([tar('x')], '2027-06-01', AGORA).acrescentadas, 0);
});

test('completarSeries: duas janelas completando o mesmo estado gravam o mesmo texto; juntar + completar não duplica', () => {
  const lista = umaSerie().concat(umaSerie(R({ freq: 'dia' }), base({ titulo: 'Academia', hora: '07:00' })));
  const a = N.completarSeries(lista, '2027-03-01', new Date(2027, 2, 1, 0, 0));
  const b = N.completarSeries(lista, '2027-03-01', new Date(2027, 2, 1, 0, 1));
  assert.equal(JSON.stringify(a.tarefas), JSON.stringify(b.tarefas));
  const junto = N.juntar({ tarefas: a.tarefas, cats: [] }, { tarefas: b.tarefas.concat(lista), cats: [] });
  assert.equal(junto.tarefas.length, a.tarefas.length);
  const c = N.completarSeries(junto.tarefas, '2027-03-01', AGORA);
  assert.equal(c.acrescentadas, 0);
  semDuplicatas(c.tarefas);
});

test('completarSeries usa a não solta de maior índice como modelo e respeita vezes e data de fim', () => {
  let lista = umaSerie();
  const sid = lista[0].serie.id;
  lista = lista.map((t) => (t.serie.indice === 52 ? { ...t, titulo: 'Aula nova', hora: '20:00' }
    : t.serie.indice === 51 ? { ...t, titulo: 'Solta', serie: { ...t.serie, solta: true } } : t));
  const r = N.completarSeries(lista, '2026-12-21', AGORA);
  const novas = r.tarefas.slice(lista.length);
  assert.deepEqual(plano(novas.map((t) => [t.titulo, t.hora, t.nota, t.feito])), [['Aula nova', '20:00', '', false], ['Aula nova', '20:00', '', false]]);
  assert.ok(novas.every((t) => t.serie.id === sid && !t.serie.solta));
  const fim = umaSerie(R({ freq: 'semana', dias: [2], fim: { tipo: 'vezes', n: 60 } }));
  assert.equal(fim.length, 53);
  const rf = N.completarSeries(fim, '2027-06-01', AGORA);
  assert.equal(rf.acrescentadas, 7);
  assert.equal(N.completarSeries(rf.tarefas, '2028-06-01', AGORA).acrescentadas, 0);
  const ate = umaSerie(R({ freq: 'dia', fim: { tipo: 'data', data: '2027-12-10' } }));
  assert.equal(N.completarSeries(ate, '2027-06-01', AGORA).acrescentadas, 3);
});

test('completarSeries: sem ate (dado de fora) não recria o que foi apagado até a maior data existente', () => {
  const lista = umaSerie().map((t) => { const c = plano(t); delete c.serie.ate; return c; });
  const sid = lista[0].serie.id;
  const sem = lista.filter((t) => t.id !== sid + '-10');
  const r = N.completarSeries(sem, HOJE, AGORA);
  assert.equal(r.acrescentadas, 0);
  assert.equal(r.tarefas.some((t) => t.id === sid + '-10'), false);
});

test('completarSeries: com regras divergentes (backup antigo juntado), vale a que termina antes', () => {
  const lista = umaSerie();
  const cortada = lista.map((t, i) => (i < 5 ? { ...t, serie: { ...t.serie, regra: { ...t.serie.regra, fim: { tipo: 'data', data: '2027-01-04' } } } } : t));
  const r = N.completarSeries(cortada, '2027-06-01', AGORA);
  assert.equal(r.acrescentadas, 0);
});

// ---------- editarSerie: Só este ----------
test('editarSerie "so": muda só ela e a marca solta; só anotação/feito não solta; Desfazer devolve tudo igual', () => {
  const lista = [tar('avulso')].concat(umaSerie());
  const sid = lista[1].serie.id;
  const alvo = sid + '-2';
  const r = N.editarSerie(lista, alvo, { titulo: ' Aula extra ', data: '2026-12-23' }, 'so', HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === alvo);
  assert.equal(y.titulo, 'Aula extra');
  assert.equal(y.data, '2026-12-23');
  assert.equal(y.serie.solta, true);
  assert.equal(y.serie.id, sid);
  assert.equal(r.tarefas.length, lista.length);
  assert.ok(r.tarefas.every((t, i) => t.id === alvo || t === lista[i]), 'as outras são as mesmas');
  assert.equal(lista[3].titulo, 'Aula', 'entrada intacta');
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  const n = N.editarSerie(lista, alvo, { nota: 'só uma nota', feito: true }, 'so', HOJE, AGORA);
  assert.equal(n.tarefas.find((t) => t.id === alvo).serie.solta, undefined);
  const igual = N.editarSerie(lista, alvo, { titulo: 'Aula', hora: '19:00' }, 'so', HOJE, AGORA);
  assert.equal(igual.tarefas.find((t) => t.id === alvo).serie.solta, undefined);
  // compromisso sem série: edição simples
  const av = N.editarSerie(lista, 'avulso', { titulo: 'Outro' }, 'proximos', HOJE, AGORA);
  assert.equal(av.tarefas[0].titulo, 'Outro');
  assert.equal('serie' in av.tarefas[0], false);
});

test('editarSerie lança id, titulo, data e regra', () => {
  const lista = umaSerie();
  const id = lista[3].id;
  assert.throws(() => N.editarSerie(lista, 'nao-existe', {}, 'so', HOJE, AGORA), { message: 'id' });
  assert.throws(() => N.editarSerie(lista, id, { titulo: ' ' }, 'proximos', HOJE, AGORA), { message: 'titulo' });
  assert.throws(() => N.editarSerie(lista, id, { data: '2026-02-30' }, 'so', HOJE, AGORA), { message: 'data' });
  assert.throws(() => N.editarSerie(lista, id, { regra: R({ freq: 'mes', intervalo: 2 }) }, 'proximos', HOJE, AGORA), { message: 'regra' });
  assert.throws(() => N.editarSerie(lista, id, { regra: R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-01' } }) }, 'proximos', HOJE, AGORA), { message: 'regra' });
});

// ---------- editarSerie: Este e os próximos, sem mudar a regra ----------
test('editarSerie "proximos" sem mudar a regra: título/hora/categoria nas futuras não soltas, sem gerar nem remover', () => {
  let lista = umaSerie();
  const sid = lista[0].serie.id;
  lista = lista.map((t) => (t.serie.indice === 6 ? { ...t, titulo: 'Remarcada', data: '2027-01-14', serie: { ...t.serie, solta: true } }
    : t.serie.indice === 7 ? { ...t, nota: 'levar partitura' } : t));
  const X = sid + '-4'; // 05/01/2027
  const r = N.editarSerie(lista, X, { titulo: 'Aula de sanfona', hora: '20:00', cat: 'pessoal', nota: 'só na X', regra: plano(lista[4].serie.regra) }, 'proximos', HOJE, AGORA);
  assert.equal(r.tarefas.length, lista.length);
  assert.deepEqual(plano(r.removidas), []);
  const s = daSerie(r.tarefas, sid);
  for (const t of s) {
    const nova = t.data >= '2027-01-05' && !t.serie.solta;
    assert.equal(t.titulo, nova ? 'Aula de sanfona' : t.serie.solta ? 'Remarcada' : 'Aula', t.id);
    assert.equal(t.hora, nova ? '20:00' : '19:00', t.id);
    assert.equal(t.cat, nova ? 'pessoal' : 'forro', t.id);
  }
  assert.equal(r.tarefas.find((t) => t.id === X).nota, 'só na X');
  assert.equal(r.tarefas.find((t) => t.id === sid + '-7').nota, 'levar partitura', 'anotação é de cada uma');
  assert.equal(r.tarefas.find((t) => t.id === sid + '-7').titulo, 'Aula de sanfona', 'com anotação mas não solta: recebe o título');
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  // e a próxima completada já usa o título novo
  const c = N.completarSeries(r.tarefas, '2026-12-21', AGORA);
  assert.ok(c.tarefas.slice(-2).every((t) => t.titulo === 'Aula de sanfona' && t.hora === '20:00'));
});

// ---------- editarSerie: Este e os próximos, mudando a regra ----------
function cenario() {
  // Toda terça a partir de 08/12/2026, com: 2 passadas feitas, uma futura com anotação, uma com foto, uma feita
  // adiantada, uma solta (movida), uma apagada.
  const lista = [tar('avulso', { data: '2027-01-12' })].concat(umaSerie());
  const sid = lista[1].serie.id;
  const id = (i) => sid + '-' + i;
  const mod = {
    [id(0)]: { feito: true },
    [id(1)]: { feito: true },
    [id(6)]: { nota: 'trazer o pandeiro' },             // 19/01/2027
    [id(7)]: { fotos: ['fx'] },                           // 26/01
    [id(8)]: { feito: true },                             // 02/02
  };
  let l = lista.map((t) => (mod[t.id] ? { ...t, ...mod[t.id] } : t));
  l = l.map((t) => (t.id === id(9) ? { ...t, data: '2027-02-04', titulo: 'Aula remarcada', serie: { ...t.serie, solta: true } } : t)); // 09/02 → qui 04/02
  l = l.filter((t) => t.id !== id(10)); // 16/02 apagada
  return { lista: l, sid, id };
}

test('editarSerie "proximos" mudando a regra: passadas cortadas, futuras limpas trocadas, com dados e soltas ficam', () => {
  const { lista, sid, id } = cenario();
  const X = id(4); // 05/01/2027 (D)
  const nova = R({ freq: 'semana', dias: [2, 4] });
  const r = N.editarSerie(lista, X, { regra: nova, titulo: 'Aula (ter e qui)' }, 'proximos', HOJE, AGORA);
  semDuplicatas(r.tarefas);
  // passadas (data < D) ficam, com a regra terminando na véspera de D
  const velhas = daSerie(r.tarefas, sid);
  for (const i of [0, 1, 2, 3]) {
    const t = r.tarefas.find((x) => x.id === id(i));
    assert.equal(t.serie.id, sid);
    assert.deepEqual(plano(t.serie.regra.fim), { tipo: 'data', data: '2027-01-04' });
    assert.equal(t.titulo, 'Aula');
  }
  assert.equal(r.tarefas.find((t) => t.id === id(0)).feito, true);
  // futuras com algo próprio e a solta ficam como estavam, marcadas solta, na série antiga
  assert.deepEqual(plano(r.mantidas).sort(), [id(6), id(7), id(8), id(9)].sort());
  for (const i of [6, 7, 8, 9]) {
    const t = r.tarefas.find((x) => x.id === id(i));
    assert.equal(t.serie.id, sid);
    assert.equal(t.serie.solta, true);
    assert.notEqual(t.titulo, 'Aula (ter e qui)');
  }
  assert.equal(r.tarefas.find((t) => t.id === id(9)).data, '2027-02-04');
  // futuras limpas saíram e estão na lista para o Desfazer
  const removidas = r.removidas.map((t) => t.id);
  assert.ok(removidas.includes(id(5)) && removidas.includes(id(11)) && removidas.includes(id(52)));
  assert.ok(!removidas.some((rid) => [id(6), id(7), id(8), id(9)].includes(rid)));
  assert.equal(velhas.length, 4 + 4);
  // X abre a série nova: mantém id, feito/anotação/fotos; índice 0; sem solta
  const y = r.tarefas.find((t) => t.id === X);
  const nid = y.serie.id;
  assert.notEqual(nid, sid);
  assert.deepEqual(plano(y.serie), { id: nid, regra: { ...nova, inicio: '2027-01-05' }, indice: 0, ate: '2027-12-07', campos: true }); // a marca: correção final da Onda 3
  assert.equal(y.titulo, 'Aula (ter e qui)');
  // a série nova: ter e qui a partir de 05/01, menos nas datas ocupadas (19/01, 26/01, 02/02 com dados, 09/02 original
  // da solta, 04/02 onde a solta está, 16/02 apagada)
  const ns = porData(daSerie(r.tarefas, nid));
  const datas = ns.map((t) => t.data);
  for (const d of ['2027-01-19', '2027-01-26', '2027-02-02', '2027-02-04', '2027-02-09', '2027-02-16']) assert.ok(!datas.includes(d), d);
  for (const d of ['2027-01-05', '2027-01-07', '2027-01-12', '2027-01-14', '2027-01-21', '2027-02-11', '2027-02-18', '2027-12-07']) assert.ok(datas.includes(d), d);
  assert.ok(ns.every((t) => t.titulo === 'Aula (ter e qui)' && t.hora === '19:00'));
  assert.ok(ns.slice(1).every((t) => t.id === nid + '-' + t.serie.indice && t.serie.ate === '2027-12-07'));
  assert.equal(new Set(r.tarefas.map((t) => t.data + t.titulo)).size, r.tarefas.length, 'nenhum dia com a mesma aula duas vezes');
  // o avulso é o mesmo objeto
  assert.equal(r.tarefas.find((t) => t.id === 'avulso'), lista[0]);
  // Desfazer devolve exatamente a lista de antes
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  // completar depois: a antiga não cresce, a nova cresce sem duplicar
  const c = N.completarSeries(r.tarefas, '2027-02-07', AGORA);
  assert.ok(c.tarefas.slice(r.tarefas.length).every((t) => t.serie.id === nid));
  assert.equal(c.acrescentadas, 17); // ter e qui de 08/12/2027 a 07/02/2028
  semDuplicatas(c.tarefas);
  assert.equal(N.completarSeries(c.tarefas, '2027-02-07', AGORA).acrescentadas, 0);
});

test('editarSerie "proximos" mudando o dia de X sem regra: toda semana troca o dia; vezes conta o que falta', () => {
  const lista = umaSerie(R({ freq: 'semana', dias: [2], fim: { tipo: 'vezes', n: 10 } }));
  const sid = lista[0].serie.id;
  assert.equal(lista.length, 10);
  const r = N.editarSerie(lista, sid + '-3', { data: '2026-12-30' }, 'proximos', HOJE, AGORA); // ter 29 → qua 30
  const y = r.tarefas.find((t) => t.id === sid + '-3');
  assert.deepEqual(plano(y.serie.regra), { intervalo: 1, inicio: '2026-12-30', fim: { tipo: 'vezes', n: 7 }, freq: 'semana', dias: [3] });
  const nova = porData(daSerie(r.tarefas, y.serie.id));
  assert.equal(nova.length, 7);
  assert.ok(nova.every((t) => N.deIso(t.data).getDay() === 3));
  assert.equal(N.descreverRegra(y.serie.regra), 'Toda semana (qua) · 7 vezes');
  const velhas = daSerie(r.tarefas, sid);
  assert.equal(velhas.length, 3);
  assert.ok(velhas.every((t) => N.descreverRegra(t.serie.regra) === 'Toda semana (ter) · 3 vezes'));
  assert.equal(r.tarefas.length, 10);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
});

test('editarSerie "proximos" na primeira ocorrência: a série antiga fica só com o que tem dados', () => {
  let lista = umaSerie(R({ freq: 'semana', dias: [2] }));
  const sid = lista[0].serie.id;
  lista = lista.map((t) => (t.serie.indice === 2 ? { ...t, nota: 'x' } : t));
  const r = N.editarSerie(lista, sid + '-0', { regra: R({ freq: 'semana', dias: [4] }), data: '2026-12-10' }, 'proximos', HOJE, AGORA);
  const velhas = daSerie(r.tarefas, sid);
  assert.deepEqual(plano(velhas.map((t) => t.id)), [sid + '-2']);
  assert.equal(velhas[0].serie.solta, true);
  assert.deepEqual(plano(N.datasDaRegra(velhas[0].serie.regra, '2030-01-01')), []);
  assert.equal(N.completarSeries(r.tarefas, '2027-05-01', AGORA).tarefas.filter((t) => t.serie.id === sid).length, 1);
  // a 1ª (X) leva o id antigo para a série nova, e a 2ª semana pula a data da que ficou (22/12)... que é terça: não colide
  const y = r.tarefas.find((t) => t.id === sid + '-0');
  assert.equal(y.data, '2026-12-10');
  assert.equal(y.serie.indice, 0);
});

test('editarSerie "proximos" com regra de vezes igual à antiga conta o que falta', () => {
  const lista = umaSerie(R({ freq: 'semana', dias: [2], fim: { tipo: 'vezes', n: 10 } }));
  const sid = lista[0].serie.id;
  const r = N.editarSerie(lista, sid + '-4', { regra: R({ freq: 'semana', dias: [2, 5], fim: { tipo: 'vezes', n: 10 } }) }, 'proximos', HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === sid + '-4');
  assert.deepEqual(plano(y.serie.regra.fim), { tipo: 'vezes', n: 6 });
  assert.equal(daSerie(r.tarefas, y.serie.id).length, 6);
});

// ---------- editarSerie: X movida para antes de D ----------
const naData = (lista, d) => lista.filter((t) => t.data === d);

test('editarSerie "proximos" com X movida para antes de D não recria a apagada (toda semana)', () => {
  let lista = umaSerie(R({ freq: 'semana', dias: [2, 4] })); // ter 08, qui 10, ter 15, qui 17, ...
  const sid = lista[0].serie.id;
  lista = lista.filter((t) => t.data !== '2026-12-15'); // o usuário apagou a terça 15/12
  const X = naData(lista, '2026-12-17')[0];
  const r = N.editarSerie(lista, X.id, { data: '2026-12-14' }, 'proximos', HOJE, AGORA); // qui 17 → seg 14
  const y = r.tarefas.find((t) => t.id === X.id);
  assert.deepEqual(plano(y.serie.regra.dias), [1, 2]);
  assert.equal(naData(r.tarefas, '2026-12-15').length, 0); // a apagada não volta
  assert.equal(naData(r.tarefas, '2026-12-21').length, 1);
  assert.equal(naData(r.tarefas, '2026-12-22').length, 1);
  assert.deepEqual(plano(porData(daSerie(r.tarefas, sid)).map((t) => t.data)), ['2026-12-08', '2026-12-10']);
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  const c = N.completarSeries(r.tarefas, '2027-02-07', AGORA);
  assert.equal(naData(c.tarefas, '2026-12-15').length, 0);
  semDuplicatas(c.tarefas);
});

test('editarSerie "proximos" com X movida para antes de D não recria apagada passada (todo dia)', () => {
  let lista = umaSerie(R({ freq: 'dia' })); // 08/12 em diante
  lista = lista.filter((t) => t.data !== '2026-12-10'); // apagada
  const X = naData(lista, '2026-12-15')[0];
  const r = N.editarSerie(lista, X.id, { data: '2026-12-09', hora: '20:00' }, 'proximos', HOJE, AGORA);
  assert.equal(naData(r.tarefas, '2026-12-10').length, 0);
  for (const d of ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-16', '2026-12-17']) {
    assert.equal(naData(r.tarefas, d).length, 1, d);
  }
  // 09/12: a antiga dela e X (o dia que o usuário escolheu); nenhuma gerada pela série nova
  assert.equal(naData(r.tarefas, '2026-12-09').length, 2);
  const nid = r.tarefas.find((t) => t.id === X.id).serie.id;
  assert.ok(daSerie(r.tarefas, nid).every((t) => t.id === X.id || t.data >= '2026-12-16'));
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  assert.equal(naData(N.completarSeries(r.tarefas, '2027-01-07', AGORA).tarefas, '2026-12-10').length, 0);
});

test('editarSerie "proximos" não duplica a ocorrência futura movida com "Só este" para antes de D', () => {
  let lista = umaSerie(R({ freq: 'semana', dias: [2, 4] }));
  const sid = lista[0].serie.id;
  const movida = naData(lista, '2026-12-22')[0];
  lista = N.editarSerie(lista, movida.id, { data: '2026-12-09' }, 'so', HOJE, AGORA).tarefas; // 22/12 → 09/12
  const X = naData(lista, '2026-12-15')[0];
  const r = N.editarSerie(lista, X.id, { regra: R({ freq: 'semana', dias: [2, 4], fim: { tipo: 'vezes', n: 50 } }) }, 'proximos', HOJE, AGORA);
  assert.equal(naData(r.tarefas, '2026-12-22').length, 0); // a vaga dela continua representada pela movida
  const m = r.tarefas.find((t) => t.id === movida.id);
  assert.equal(m.data, '2026-12-09');
  assert.equal(m.serie.id, sid);
  assert.equal(m.serie.solta, true);
  assert.equal(naData(r.tarefas, '2026-12-17').length, 1);
  assert.equal(naData(r.tarefas, '2026-12-24').length, 1);
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  assert.equal(naData(N.completarSeries(r.tarefas, '2027-06-07', AGORA).tarefas, '2026-12-22').length, 0);
});

// ---------- apagarSerie ----------
test('apagarSerie "so": só ela; completar não a recria; Desfazer devolve igual', () => {
  const lista = [tar('a')].concat(umaSerie());
  const sid = lista[1].serie.id;
  const r = N.apagarSerie(lista, sid + '-5', 'so');
  assert.equal(r.tarefas.length, lista.length - 1);
  assert.deepEqual(plano(r.removidas.map((t) => t.id)), [sid + '-5']);
  assert.equal(N.completarSeries(r.tarefas, '2027-03-01', AGORA).tarefas.some((t) => t.id === sid + '-5'), false);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  // sem série
  assert.deepEqual(plano(N.apagarSerie(lista, 'a', 'proximos').removidas.map((t) => t.id)), ['a']);
  assert.throws(() => N.apagarSerie(lista, 'zz', 'so'), { message: 'id' });
});

test('apagarSerie "proximos": remove todas ≥ D (até com anotação, fotos, feito e soltas); passadas ficam e terminam antes', () => {
  const { lista, sid, id } = cenario();
  const r = N.apagarSerie(lista, id(4), 'proximos');
  const ficam = daSerie(r.tarefas, sid);
  assert.deepEqual(plano(ficam.map((t) => t.id)), [id(0), id(1), id(2), id(3)]);
  assert.ok(ficam.every((t) => t.serie.regra.fim.tipo === 'data' && t.serie.regra.fim.data === '2027-01-04'));
  const rem = r.removidas.map((t) => t.id);
  for (const i of [4, 5, 6, 7, 8, 9, 52]) assert.ok(rem.includes(id(i)), String(i));
  assert.deepEqual(plano(r.removidas.find((t) => t.id === id(7)).fotos), ['fx'], 'a foto vai junto para o Desfazer');
  assert.equal(r.tarefas.find((t) => t.id === 'avulso'), lista[0]);
  assert.equal(N.completarSeries(r.tarefas, '2027-06-01', AGORA).acrescentadas, 0);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista));
  // apagar a partir da primeira acaba com a série
  const tudo = N.apagarSerie(lista, id(0), 'proximos');
  assert.equal(daSerie(tudo.tarefas, sid).length, 0);
  assert.equal(N.completarSeries(tudo.tarefas, '2027-06-01', AGORA).acrescentadas, 0);
});

test('apagarSerie "proximos" com vezes: as que ficam dizem quantas são', () => {
  const lista = umaSerie(R({ freq: 'mes', fim: { tipo: 'vezes', n: 12 } }));
  const r = N.apagarSerie(lista, lista[5].id, 'proximos');
  assert.equal(r.tarefas.length, 5);
  assert.ok(r.tarefas.every((t) => N.descreverRegra(t.serie.regra) === 'Todo mês no dia 8 · 5 vezes'));
});

test('desfazerSerie com outra mudança no meio: devolve as tarefas sem perder a outra', () => {
  const lista = umaSerie();
  const r = N.apagarSerie(lista, lista[2].id, 'proximos');
  const meio = r.tarefas.concat([tar('nova')]);
  const d = N.desfazerSerie(meio, r.desfazer);
  assert.equal(d.length, lista.length + 1);
  assert.ok(d.some((t) => t.id === 'nova'));
  assert.deepEqual(ordenar(d.filter((t) => t.id !== 'nova')), ordenar(lista));
});

// ---------- backup v3 ----------
test('backup v3: exportar → validar → juntar → completar não duplica; v1 e v2 continuam aceitos', () => {
  const est = { tarefas: [tar('a')].concat(umaSerie()), cats: plano(N.CATS_PADRAO) };
  const obj = JSON.parse(N.exportar(est, AGORA, {}).conteudo);
  assert.equal(obj.versao, 3);
  const v = N.validarBackup(obj);
  assert.equal(v.ok, true);
  assert.deepEqual(plano(v.tarefas), plano(est.tarefas));
  const j = N.juntar(est, v);
  assert.equal(j.tarefas.length, est.tarefas.length);
  const c = N.completarSeries(j.tarefas, '2027-01-07', AGORA);
  semDuplicatas(c.tarefas);
  assert.equal(N.completarSeries(N.juntar({ tarefas: c.tarefas, cats: [] }, v).tarefas, '2027-01-07', AGORA).acrescentadas, 0);
  // backup antigo, de antes de completar, juntado depois: nada repete
  const velho = N.validarBackup(JSON.parse(N.exportar({ tarefas: est.tarefas, cats: est.cats }, AGORA).conteudo));
  const j2 = N.juntar({ tarefas: c.tarefas, cats: est.cats }, velho);
  assert.equal(j2.tarefas.length, c.tarefas.length);
  for (const versao of [1, 2, 3, undefined]) {
    const b = { app: 'agenda', tarefas: [tar('x')], fotos: {} };
    if (versao !== undefined) b.versao = versao;
    assert.equal(N.validarBackup(b).ok, true, String(versao));
  }
  // v3 exige o mapa de fotos como a v2
  assert.deepEqual(plano(N.validarBackup({ app: 'agenda', versao: 3, tarefas: [] })), { ok: false, erro: 'Backup com foto inválida.' });
});

// ---------- revisão final da onda 2: juntar depois de "Este e os próximos" e backup com série quebrada ----------
const CATS1 = [{ id: 'c1', nome: 'X', cor: '#112233' }];
const porSemana = (lista) => {
  const m = new Map();
  for (const t of lista) { const w = N.inicioSemana(t.data); m.set(w, (m.get(w) || 0) + 1); }
  return [...m].filter(([, n]) => n > 1);
};

test('juntar: backup de antes de "Este e os próximos" com regra nova não duplica a série (perda-node/a2.mjs)', () => {
  // a reprodução da revisão, com hoje = terça 08/12/2026
  const hoje = '2026-12-08', ag = new Date(2026, 11, 8, 10);
  const regra = { freq: 'semana', intervalo: 1, dias: [2], inicio: hoje, fim: { tipo: 'nunca' } };
  let ts = N.criarSerie({ titulo: 'Ensaio', data: hoje, hora: '19:00', cat: 'c1', nota: '', fotos: [] }, regra, hoje, ag);
  const sidVelha = ts[0].serie.id;
  const backup = N.validarBackup(JSON.parse(N.exportar({ tarefas: ts, cats: CATS1 }, ag, {}).conteudo));
  assert.equal(backup.ok, true);
  const r = N.editarOcorrencia(ts, ts[2].id, { titulo: 'Ensaio', data: '2026-12-23' }, { modo: 'proximos', regra: Object.assign({}, regra, { dias: [3] }) }, hoje, ag);
  ts = r.tarefas;
  assert.equal(r.removidas.length, 50);
  const j = N.juntar({ tarefas: ts, cats: CATS1 }, backup);
  assert.equal(j.tarefas.length, ts.length, 'nada do backup volta: as ocorrências antigas depois do corte ficam de fora');
  const c = N.completarSeries(j.tarefas, hoje, ag);
  assert.deepEqual(plano(porSemana(c.tarefas)), [], 'nenhuma semana com dois "Ensaio"');
  semDuplicatas(c.tarefas);
  assert.equal(daSerie(c.tarefas, sidVelha).length, 2, 'a série antiga fica só com as de antes do corte (08 e 15/12)');
  // um mês depois, completar continua sem duplicar
  assert.deepEqual(plano(porSemana(N.completarSeries(c.tarefas, '2027-01-08', new Date(2027, 0, 8, 10)).tarefas)), []);
});

test('juntar: série cortada por vezes e por "Apagar este e os próximos" também não volta depois do fim', () => {
  // vezes: a série de 20 vezes vira "8 vezes" com regra nova na 9ª
  const dez = umaSerie(R({ freq: 'semana', dias: [2], fim: { tipo: 'vezes', n: 20 } }));
  const backup = N.validarBackup(JSON.parse(N.exportar({ tarefas: dez, cats: CATS1 }, AGORA, {}).conteudo));
  const r = N.editarSerie(dez, dez[8].id, { regra: R({ freq: 'semana', dias: [4], fim: { tipo: 'vezes', n: 20 } }) }, 'proximos', HOJE, AGORA);
  const velha = daSerie(r.tarefas, dez[0].serie.id);
  assert.deepEqual(plano(velha[0].serie.regra.fim), { tipo: 'vezes', n: 8 });
  const j = N.juntar({ tarefas: r.tarefas, cats: CATS1 }, backup);
  assert.equal(j.tarefas.length, r.tarefas.length);
  // apagar este e os próximos a partir da 5ª: as de depois não voltam; uma apagada antes do corte volta (é o Juntar)
  const s = umaSerie();
  const bk = N.validarBackup(JSON.parse(N.exportar({ tarefas: s, cats: CATS1 }, AGORA, {}).conteudo));
  const a = N.apagarSerie(s, s[4].id, 'proximos');
  const semA2 = a.tarefas.filter((t) => t.id !== s[2].id);
  const j2 = N.juntar({ tarefas: semA2, cats: CATS1 }, bk);
  assert.deepEqual(plano(j2.tarefas.map((t) => t.id).sort()), plano(a.tarefas.map((t) => t.id).sort()));
});

test('juntar: avulsos e séries que não existem aqui entram como antes; a mesma série sem corte também', () => {
  const s = umaSerie();
  const bk = N.validarBackup(JSON.parse(N.exportar({ tarefas: s.concat([tar('avulso-velho')]), cats: CATS1 }, AGORA, {}).conteudo));
  // aqui: nada da série (apagada inteira) e outro avulso
  const j = N.juntar({ tarefas: [tar('meu')], cats: CATS1 }, bk);
  assert.equal(j.tarefas.length, 1 + s.length + 1, 'a série inteira e o avulso do backup entram');
  // aqui: a mesma série, sem corte, faltando três do meio (apagadas): voltam, como sempre no Juntar
  const faltando = s.filter((_, i) => i < 10 || i > 12);
  const j2 = N.juntar({ tarefas: faltando, cats: CATS1 }, bk);
  assert.equal(j2.tarefas.length, s.length + 1);
  semDuplicatas(j2.tarefas);
});

test('validarBackup: série malformada vira compromisso avulso e é contada uma vez por série; o resto do arquivo entra', () => {
  const s = umaSerie().slice(0, 3);
  const quebrada = s.map((t) => Object.assign({}, t, { serie: Object.assign({}, t.serie, { regra: { freq: 'hora' } }) }));
  const outra = [tar('o1', { serie: null }), tar('o2', { serie: 'lixo' })];
  const r = N.validarBackup({ app: 'agenda', versao: 3, tarefas: quebrada.concat(outra, [tar('boa')], umaSerie().slice(0, 2)), fotos: {} });
  assert.equal(r.ok, true);
  assert.equal(r.tarefas.length, 8);
  assert.equal(r.seriesDescartadas, 3, 'a série quebrada (3 compromissos) conta 1; cada compromisso sem id de série conta 1');
  assert.ok(r.tarefas.slice(0, 5).every((t) => !('serie' in t)));
  assert.equal(r.tarefas[0].titulo, 'Aula');
  assert.ok(r.tarefas.slice(6).every((t) => N.serieValida(t.serie)), 'as séries boas ficam');
  assert.equal(N.validarBackup({ app: 'agenda', versao: 3, tarefas: [tar('a')], fotos: {} }).seriesDescartadas, 0);
  // compromisso quebrado de outro jeito continua recusando o arquivo
  assert.deepEqual(plano(N.validarBackup({ app: 'agenda', versao: 3, tarefas: [tar('a', { serie: null }), { id: 'z' }], fotos: {} })), { ok: false, erro: 'Backup com compromisso inválido.' });
  assert.equal(N.textoSeriesDescartadas(0), '');
  assert.equal(N.textoSeriesDescartadas(1), '1 série com defeito virou compromissos que não repetem.');
  assert.equal(N.textoSeriesDescartadas(2), '2 séries com defeito viraram compromissos que não repetem.');
});

test('desfazerSerieNova: a 1ª fica avulsa com anotação e fotos; saem só as geradas intactas; as mudadas ficam avulsas', () => {
  const s = N.criarSerie({ titulo: 'Remédio', data: '2026-12-08', hora: '08:00', cat: 'saude', nota: 'tomar com água', fotos: ['f1234567ab'] },
    R({ freq: 'dia' }), HOJE, AGORA);
  const sid = s[0].serie.id;
  const retratos = Object.fromEntries(s.slice(1).map((t) => [t.id, N.retratoSemAte(t)]));
  const outras = [tar('avulso')];
  // nesse meio-tempo: a 3ª ganhou feito, a 4ª uma anotação, a 5ª foi movida (só este); a meia-noite acrescentou uma
  let ts = outras.concat(s).map((t) => (t.id === sid + '-2' ? { ...t, feito: true } : t.id === sid + '-3' ? { ...t, nota: 'levar receita' }
    : t.id === sid + '-4' ? { ...t, data: '2026-12-20', serie: { ...t.serie, solta: true } } : t));
  ts = N.completarSeries(ts, '2026-12-08', AGORA).tarefas;
  const ultima = ts[ts.length - 1];
  assert.equal(ultima.serie.id, sid);
  const antes = plano(ts);
  const r = N.desfazerSerieNova(ts, sid, retratos);
  assert.deepEqual(plano(ts), antes, 'não muta');
  assert.equal(r.tarefas.length, 5, 'avulso + a 1ª + três mudadas');
  assert.ok(r.tarefas.every((t) => !t.serie || t.serie.id !== sid), 'nada mais da série');
  const primeira = r.tarefas.find((t) => t.id === sid + '-0');
  assert.equal(primeira.nota, 'tomar com água');
  assert.deepEqual(plano(primeira.fotos), ['f1234567ab']);
  assert.ok(!('serie' in primeira));
  assert.deepEqual(plano(r.mantidas).sort(), [sid + '-2', sid + '-3', sid + '-4'].sort());
  assert.ok(r.removidas.some((t) => t.id === ultima.id), 'a acrescentada pela meia-noite, intacta, sai');
  assert.equal(r.tarefas[0], ts[0], 'o resto é o mesmo objeto');
  // completar depois não recria nada
  assert.equal(N.completarSeries(r.tarefas, '2027-01-08', AGORA).acrescentadas, 0);
  // série que não existe mais: a mesma lista
  const nada = N.desfazerSerieNova(outras, sid, retratos);
  assert.equal(nada.tarefas, outras);
});

test('retratoSemAte: ignora o serie.ate e a ordem das chaves; qualquer outro campo conta', () => {
  const [t] = umaSerie();
  const c = N.completarSeries([t], '2027-02-07', AGORA).tarefas[0];
  assert.notEqual(c.serie.ate, t.serie.ate);
  assert.equal(N.retratoSemAte(c), N.retratoSemAte(t));
  assert.equal(N.retratoSemAte(Object.fromEntries(Object.entries(plano(t)).reverse())), N.retratoSemAte(t));
  assert.notEqual(N.retratoSemAte({ ...t, nota: 'x' }), N.retratoSemAte(t));
  assert.notEqual(N.retratoSemAte({ ...t, serie: { ...t.serie, solta: true } }), N.retratoSemAte(t));
});

// ---------- revisão final da onda 2, rodada 2: juntar depois de mudar a série a partir da 1ª ocorrência; trocar o dia
// da série leva X junto. Hoje = terça 08/12/2026, "Ensaio" toda terça desde hoje.
const HOJE2 = '2026-12-08', AG2 = new Date(2026, 11, 8, 10);
const REG2 = { freq: 'semana', intervalo: 1, dias: [2], inicio: HOJE2, fim: { tipo: 'nunca' } };
const ensaios = () => N.criarSerie({ titulo: 'Ensaio', data: HOJE2, hora: '19:00', cat: 'c1', nota: '', fotos: [] }, REG2, HOJE2, AG2);
const bkDe = (ts) => N.validarBackup(JSON.parse(N.exportar({ tarefas: ts, cats: CATS1 }, AG2, {}).conteudo));
const semSemanaDupla = (ts, msg) => {
  assert.deepEqual(plano(porSemana(N.completarSeries(ts, HOJE2, AG2).tarefas)), [], msg);
  assert.deepEqual(plano(porSemana(N.completarSeries(ts, '2027-12-08', new Date(2027, 11, 8, 10)).tarefas)), [], msg + ' (um ano depois)');
};

test('juntar: "Este e os próximos" a partir da 1ª ocorrência (regra nova, "Após N vezes", "Não repete") não traz a série antiga de volta', () => {
  const qua = Object.assign({}, REG2, { dias: [3] });
  const casos = {
    'regra nova (qua)': (ts) => N.editarOcorrencia(ts, ts[0].id, {}, { modo: 'proximos', regra: qua }, HOJE2, AG2),
    'regra nova (qua) e X na quarta': (ts) => N.editarOcorrencia(ts, ts[0].id, { data: '2026-12-09' }, { modo: 'proximos', regra: qua }, HOJE2, AG2),
    'Após 10 vezes': (ts) => N.editarOcorrencia(ts, ts[0].id, {}, { modo: 'proximos', regra: Object.assign({}, REG2, { fim: { tipo: 'vezes', n: 10 } }) }, HOJE2, AG2),
    'Não repete': (ts) => N.editarOcorrencia(ts, ts[0].id, {}, { modo: 'proximos', regra: null }, HOJE2, AG2),
    'Desfazer da série nova': (ts) => N.desfazerSerieNova(ts, ts[0].serie.id, {}),
  };
  for (const [nome, editar] of Object.entries(casos)) {
    const ts = ensaios();
    const sid = ts[0].serie.id;
    const backup = bkDe(ts);
    const depois = editar(ts).tarefas;
    assert.equal(daSerie(depois, sid).length, 0, nome + ': a série antiga não tem mais ocorrência aqui');
    assert.ok(depois.some((t) => t.id === ts[0].id), nome + ': X ficou com o id');
    const j = N.juntar({ tarefas: depois, cats: CATS1 }, backup);
    assert.equal(j.tarefas.length, depois.length, nome + ': nada do backup volta (antes: 52 a mais)');
    semDuplicatas(j.tarefas);
    semSemanaDupla(j.tarefas, nome + ': nenhuma semana com dois "Ensaio"');
  }
});

test('juntar: duas mudanças seguidas com o backup tirado entre elas não duplicam (nem com o backup de antes das duas)', () => {
  const ts0 = ensaios();
  const b0 = bkDe(ts0);
  const r1 = N.editarOcorrencia(ts0, ts0[5].id, {}, { modo: 'proximos', regra: Object.assign({}, REG2, { dias: [3] }) }, HOJE2, AG2);
  const ts1 = r1.tarefas;
  const b1 = bkDe(ts1);
  const x = ts1.find((t) => t.id === ts0[5].id); // a 1ª da série nova (quarta)
  assert.equal(x.serie.indice, 0);
  const ts2 = N.editarOcorrencia(ts1, x.id, {}, { modo: 'proximos', regra: Object.assign({}, x.serie.regra, { dias: [4] }) }, HOJE2, AG2).tarefas;
  for (const [nome, b] of [['backup entre as duas', b1], ['backup de antes das duas', b0]]) {
    const j = N.juntar({ tarefas: ts2, cats: CATS1 }, b);
    assert.equal(j.tarefas.length, ts2.length, nome);
    semDuplicatas(j.tarefas);
    semSemanaDupla(j.tarefas, nome);
  }
});

test('juntar: a série do backup sem ocorrência aqui volta inteira só sem nenhum id dela aqui; as de antes de X voltam terminando antes dele', () => {
  const ts = ensaios();
  const backup = bkDe(ts);
  // apagada inteira aqui ("Apagar este e os próximos" na 1ª): volta inteira, é o Juntar
  const apagada = N.apagarSerie(ts, ts[0].id, 'proximos').tarefas;
  assert.equal(apagada.length, 0);
  assert.equal(N.juntar({ tarefas: apagada, cats: CATS1 }, backup).tarefas.length, ts.length);
  // aqui só X (a 4ª, 29/12), avulsa, e as de antes dela apagadas: voltam as 3 de antes, que terminam na véspera de X;
  // as de depois não voltam, e o completar não faz a série antiga crescer de novo
  const so = plano(ts[3]);
  delete so.serie;
  const j = N.juntar({ tarefas: [so], cats: CATS1 }, backup);
  assert.deepEqual(plano(j.tarefas.map((t) => t.id)), [ts[3].id, ts[0].id, ts[1].id, ts[2].id]);
  assert.ok(j.tarefas.slice(1).every((t) => t.serie.regra.fim.tipo === 'data' && t.serie.regra.fim.data === '2026-12-28'));
  assert.equal(N.completarSeries(j.tarefas, '2027-12-08', new Date(2027, 11, 8, 10)).acrescentadas, 0);
  // o backup não muda
  assert.deepEqual(plano(backup.tarefas[0].serie.regra), plano(REG2));
});

test('editarOcorrencia: trocar o dia da série só pela regra leva X ao 1º dia novo (com id, anotação, fotos e feito); Desfazer exato', () => {
  const ts = ensaios().map((t) => (t.serie.indice === 2 ? Object.assign(plano(t), { nota: 'levar a zabumba', fotos: ['fz12345678'], feito: true }) : t));
  const x = ts[2]; // ter 22/12
  const qua = N.regraDoFormulario({ tipo: 'semana', dias: [3], fim: { tipo: 'nunca' } }, x.data); // a folha: o Dia é o mesmo
  const r = N.editarOcorrencia(ts, x.id, {}, { modo: 'proximos', regra: qua }, HOJE2, AG2);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(r.movida, '2026-12-23');
  assert.deepEqual(plano([y.data, y.nota, y.fotos, y.feito, y.serie.indice, y.serie.regra.inicio]), ['2026-12-23', 'levar a zabumba', ['fz12345678'], true, 0, '2026-12-23']);
  assert.ok(daSerie(r.tarefas, y.serie.id).every((t) => N.deIso(t.data).getDay() === 3));
  assert.deepEqual(plano(porSemana(r.tarefas)), [], 'a semana de X não fica com dois "Ensaio" (antes: terça 22 e quarta 23)');
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(ts));
  // a 1ª ocorrência também (o p2_k0): vai para a quarta 09/12
  const ts0 = ensaios();
  const r0 = N.editarOcorrencia(ts0, ts0[0].id, {}, { modo: 'proximos', regra: N.regraDoFormulario({ tipo: 'semana', dias: [3], fim: { tipo: 'nunca' } }, ts0[0].data) }, HOJE2, AG2);
  assert.equal(r0.movida, '2026-12-09');
  assert.deepEqual(plano(porSemana(r0.tarefas)), []);
  assert.deepEqual(plano(N.desfazerSerie(r0.tarefas, r0.desfazer)), plano(ts0));
});

test('editarOcorrencia: X só vai sozinha quando o dia dela sai do padrão novo; o Dia escolhido na folha vale; data ocupada não recebe X', () => {
  const ts = ensaios();
  const x = ts[2]; // ter 22/12
  const form = (o) => N.regraDoFormulario(Object.assign({ tipo: 'semana', fim: { tipo: 'nunca' } }, o), x.data);
  // o Dia mudado na folha (qui 24) com a regra nova (qua): vale o Dia escolhido
  const r1 = N.editarOcorrencia(ts, x.id, { data: '2026-12-24' }, { modo: 'proximos', regra: N.regraDoFormulario({ tipo: 'semana', dias: [3], fim: { tipo: 'nunca' } }, '2026-12-24') }, HOJE2, AG2);
  assert.equal(r1.movida, null);
  assert.equal(r1.tarefas.find((t) => t.id === x.id).data, '2026-12-24');
  // o dia de X continua na regra nova (ter → ter e qui): X fica
  const r2 = N.editarOcorrencia(ts, x.id, {}, { modo: 'proximos', regra: form({ dias: [2, 4] }) }, HOJE2, AG2);
  assert.equal(r2.movida, null);
  assert.equal(r2.tarefas.find((t) => t.id === x.id).data, '2026-12-22');
  // só o término mudou numa X movida antes com "Só este" (qui 24, fora do padrão): X fica onde o usuário pôs
  const movida = N.editarOcorrencia(ts, x.id, { data: '2026-12-24' }, { modo: 'so' }, HOJE2, AG2).tarefas;
  const r3 = N.editarOcorrencia(movida, x.id, {}, { modo: 'proximos', regra: N.regraDoFormulario({ tipo: 'semana', dias: [2], fim: { tipo: 'vezes', n: 5 } }, '2026-12-24') }, HOJE2, AG2);
  assert.equal(r3.movida, null);
  assert.equal(r3.tarefas.find((t) => t.id === x.id).data, '2026-12-24');
  // ter e qui → só qui, com a quinta 24/12 anotada (fica): X não vai para cima dela, fica na terça
  const tq = N.criarSerie({ titulo: 'Ensaio', data: HOJE2, hora: '19:00', cat: 'c1' }, Object.assign({}, REG2, { dias: [2, 4] }), HOJE2, AG2)
    .map((t) => (t.data === '2026-12-24' ? Object.assign(plano(t), { nota: 'ensaio aberto' }) : t));
  const xt = tq.find((t) => t.data === '2026-12-22');
  const r4 = N.editarOcorrencia(tq, xt.id, {}, { modo: 'proximos', regra: N.regraDoFormulario({ tipo: 'semana', dias: [4], fim: { tipo: 'nunca' } }, xt.data) }, HOJE2, AG2);
  assert.equal(r4.movida, null);
  assert.equal(r4.tarefas.filter((t) => t.data === '2026-12-24').length, 1, 'na quinta 24, só a anotada');
  semDuplicatas(r4.tarefas);
  // "Todo mês no dia 8" → "no último dia": a de 08/01 vai para 31/01
  const mes = N.criarSerie({ titulo: 'Conta', data: HOJE2, hora: null, cat: 'c1' }, { freq: 'mes', intervalo: 1, inicio: HOJE2, fim: { tipo: 'nunca' } }, HOJE2, AG2);
  const xm = mes[1];
  const r5 = N.editarOcorrencia(mes, xm.id, {}, { modo: 'proximos', regra: N.regraDoFormulario({ tipo: 'mes', ultimoDia: true, fim: { tipo: 'nunca' } }, xm.data) }, HOJE2, AG2);
  assert.equal(r5.movida, '2027-01-31');
  const nova = daSerie(r5.tarefas, r5.tarefas.find((t) => t.id === xm.id).serie.id).map((t) => t.data).sort();
  assert.deepEqual(plano(nova.slice(0, 3)), ['2027-01-31', '2027-02-28', '2027-03-31']);
  assert.deepEqual(plano(N.desfazerSerie(r5.tarefas, r5.desfazer)), plano(mes));
});

// ---------- desempenho e espaço ----------
test('desempenho: 3 séries diárias de um ano + 1.300 compromissos abrem rápido e cabem com folga', (t) => {
  const inicio = '2025-12-07';
  let tarefas = [];
  for (let i = 0; i < 1300; i++) {
    tarefas.push({ id: 'm' + i.toString(36) + 'abcdef', titulo: 'Compromisso número ' + i, data: N.somaDias('2025-06-01', i % 700), hora: i % 3 ? '15:00' : null,
      cat: 'pessoal', nota: i % 5 ? '' : 'Uma anotação curta de exemplo', fotos: [], feito: i % 2 === 0, criadoEm: 1760000000000 + i });
  }
  // séries criadas há um ano (com 12 meses à frente na época) e completadas até hoje + 12 meses
  const haUmAno = new Date(2025, 11, 7, 9, 0);
  for (const titulo of ['Academia', 'Remédio', 'Estudar sanfona']) {
    tarefas = tarefas.concat(N.criarSerie({ titulo, data: inicio, hora: '07:00', cat: 'saude' }, R({ freq: 'dia', inicio }), '2025-12-07', haUmAno));
  }
  const texto0 = JSON.stringify({ tarefas, cats: N.CATS_PADRAO });
  const t0 = performance.now();
  const r = N.carregar(texto0);
  const t1 = performance.now();
  const c = N.completarSeries(r.estado.tarefas, HOJE, AGORA);
  const t2 = performance.now();
  const texto = JSON.stringify({ tarefas: c.tarefas, cats: N.CATS_PADRAO });
  const t3 = performance.now();
  N.completarSeries(c.tarefas, HOJE, AGORA);
  const t4 = performance.now();
  t.diagnostic(`compromissos: ${c.tarefas.length} (${c.acrescentadas} acrescentados); carregar ${(t1 - t0).toFixed(1)} ms; completar ${(t2 - t1).toFixed(1)} ms; completar sem nada novo ${(t4 - t3).toFixed(1)} ms`);
  t.diagnostic(`JSON: ${texto.length} caracteres (${(texto.length / 1048576).toFixed(2)} Mi; em UTF-16 ${(texto.length * 2 / 1048576).toFixed(2)} MiB)`);
  assert.equal(c.acrescentadas, 3 * 365);
  assert.equal(c.tarefas.length, 1300 + 3 * (365 * 2 + 1));
  assert.ok(t2 - t0 < 1000, 'carregar + completar abaixo de 1 s');
  assert.ok(texto.length < 1.5 * 1048576, 'JSON abaixo de 1,5 Mi caracteres');
});
