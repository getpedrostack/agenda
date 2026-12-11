// C12 (Onda 3): o traço de mão em volta do número do dia e as letras a), b), c) dos compromissos sem horário.
// O traço é estável por dia (mesma data, mesmo caminho; datas diferentes, caminhos diferentes) e tem a forma pedida:
// uma elipse levemente irregular que não fecha certinho e sobrepõe no fim. As letras seguem a ordem da lista do dia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
// os arrays do núcleo são de outro contexto (vm): compara pela forma
const pares = (m) => plano([...m]);
const MEIO = N.TRACO_CAIXA / 2;
const NUM = '-?\\d+(?:\\.\\d+)?';
// "M x y" e 14 segmentos "C x1 y1 x2 y2 x y"
const RE_CAMINHO = new RegExp('^M' + NUM + ' ' + NUM + '(?:C' + NUM + '(?: ' + NUM + '){5}){14}$');
const numeros = (d) => d.match(/-?\d+(?:\.\d+)?/g).map(Number);
const datas = (desde, n) => Array.from({ length: n }, (_, i) => N.somaDias(desde, i));
const raio = ([x, y]) => Math.hypot(x - MEIO, y - MEIO);
// O maior afastamento (px) entre os pontos e o círculo que melhor passa por eles (ajuste de Kasa, por mínimos quadrados):
// 0 num círculo certinho; numa elipse, mais quanto mais achatada.
function desvioDoCirculo(pts) {
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  for (const [x0, y0] of pts) {
    const x = x0 - mx, y = y0 - my, z = x * x + y * y;
    sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z;
  }
  const det = sxx * syy - sxy * sxy;
  const cx = (sxz * syy - syz * sxy) / det / 2, cy = (syz * sxx - sxz * sxy) / det / 2;
  const r = Math.sqrt(cx * cx + cy * cy + sz / n);
  return Math.max(...pts.map(([x, y]) => Math.abs(Math.hypot(x - mx - cx, y - my - cy) - r)));
}
// o corpo do traço: os pontos longe da entrada (os primeiros 10%) e da cauda (os últimos 16%)
const corpo = (pts) => pts.slice(2, 12);
// quanto o traço roda em volta do centro da caixa, em graus (somando o ângulo entre pontos vizinhos)
function volta(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    let d = Math.atan2(pts[i][1] - MEIO, pts[i][0] - MEIO) - Math.atan2(pts[i - 1][1] - MEIO, pts[i - 1][0] - MEIO);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    s += d;
  }
  return Math.abs(s) * 180 / Math.PI;
}

test('tracoDia: a mesma data dá sempre o mesmo caminho (também num núcleo carregado de novo)', () => {
  const outro = carregarNucleo();
  for (const iso of ['2026-12-10', '2026-01-01', '2027-02-28', '2028-02-29', '1999-12-31']) {
    const d = N.tracoDia(iso);
    assert.equal(N.tracoDia(iso), d);
    assert.equal(outro.tracoDia(iso), d, iso);
    assert.deepEqual(plano(N.pontosTraco(iso)), plano(outro.pontosTraco(iso)));
  }
});

test('tracoDia: datas diferentes dão caminhos diferentes (12 anos seguidos, todos distintos)', () => {
  const ds = datas('2020-01-01', 365 * 12);
  const caminhos = new Set(ds.map((iso) => N.tracoDia(iso)));
  assert.equal(caminhos.size, ds.length);
});

test('tracoDia: dias vizinhos não saem quase iguais (a semente muda o desenho, não só um arredondamento)', () => {
  const ds = datas('2026-01-01', 731);
  const difs = [];
  for (let i = 1; i < ds.length; i++) {
    const a = N.pontosTraco(ds[i - 1]), b = N.pontosTraco(ds[i]);
    difs.push(a.reduce((s, p, j) => s + Math.hypot(p[0] - b[j][0], p[1] - b[j][1]), 0) / a.length);
  }
  difs.sort((x, y) => x - y);
  assert.ok(difs[0] > 0.3, 'o par mais parecido difere em média ' + difs[0].toFixed(2));
  assert.ok(difs[Math.floor(difs.length / 2)] > 2, 'a mediana é ' + difs[Math.floor(difs.length / 2)].toFixed(2));
});

test('tracoDia: o caminho é uma curva só ("M" e 14 Béziers cúbicas) que passa pelos pontos do traço, com 2 casas', () => {
  for (const iso of datas('2026-12-01', 40)) {
    const d = N.tracoDia(iso);
    assert.match(d, RE_CAMINHO, iso);
    const pts = N.pontosTraco(iso);
    assert.equal(pts.length, 15);
    const v = numeros(d);
    const r2 = (x) => Math.round(x * 100) / 100;
    assert.deepEqual([v[0], v[1]], [r2(pts[0][0]), r2(pts[0][1])]);
    for (let i = 1; i < pts.length; i++) assert.deepEqual([v[2 + (i - 1) * 6 + 4], v[2 + (i - 1) * 6 + 5]], [r2(pts[i][0]), r2(pts[i][1])], iso + ' ponto ' + i);
    assert.ok(v.every((x) => Math.round(x * 100) === x * 100 || Math.abs(Math.round(x * 100) - x * 100) < 1e-6), 'no máximo 2 casas');
  }
});

test('tracoDia: a forma pedida, em 4 anos de datas: não fecha certinho, sobrepõe no fim e é levemente irregular', () => {
  for (const iso of datas('2025-01-01', 365 * 4)) {
    const pts = N.pontosTraco(iso);
    const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1];
    // não fecha: o fim não cai em cima do começo
    assert.ok(Math.hypot(x1 - x0, y1 - y0) >= 2, iso + ': o fim encosta no começo');
    // sobrepõe: roda mais que uma volta inteira, mas pouco (13° a 30° além)
    const g = volta(pts);
    assert.ok(g > 370 && g < 390, iso + ': volta de ' + g.toFixed(1) + '°');
    // perto do círculo de antes (30 px, raio ~14): a elipse não encosta no número nem sai da caixa
    const rs = pts.map(raio);
    assert.ok(Math.min(...rs) > 10 && Math.max(...rs) < 17, iso + ': raios de ' + Math.min(...rs).toFixed(2) + ' a ' + Math.max(...rs).toFixed(2));
    // levemente irregular: nem um círculo perfeito, nem torto (o raio em volta da caixa varia pouco, e o corpo do traço,
    // fora da entrada e da cauda, nunca é um arco de círculo certinho: ~0,2 a ~0,9 px do círculo mais próximo)
    const irr = Math.max(...rs) - Math.min(...rs);
    assert.ok(irr > 0.5 && irr < 5, iso + ': irregularidade ' + irr.toFixed(2));
    const dc = desvioDoCirculo(corpo(pts));
    assert.ok(dc > 0.12 && dc < 1.2, iso + ': o corpo fica a ' + dc.toFixed(3) + ' px do círculo mais próximo');
    // o caminho inteiro (com os pontos de controle) e a espessura do traço de hoje (2,4) cabem na caixa
    const v = numeros(N.tracoDia(iso));
    assert.ok(Math.min(...v) > 1.2 && Math.max(...v) < N.TRACO_CAIXA - 1.2, iso + ': fora da caixa');
  }
});

test('tracoDia: o fim sai do começo para dentro ou para fora, e cada lado acontece (não é sempre igual)', () => {
  let dentro = 0, fora = 0;
  for (const iso of datas('2026-01-01', 365)) {
    const pts = N.pontosTraco(iso);
    const r0 = raio(pts[0]), r1 = raio(pts[pts.length - 1]);
    // a ponta se afasta de onde o traço começou (cruza o começo, não passa por cima dele de novo)
    assert.ok(Math.abs(r1 - r0) > 0.3, iso + ': o fim fica a ' + Math.abs(r1 - r0).toFixed(2) + ' do raio do começo');
    if (r1 < r0) dentro++; else fora++;
  }
  assert.ok(dentro > 100 && fora > 100, dentro + ' para dentro, ' + fora + ' para fora');
});

test('desvioDoCirculo (a régua do teste acima): 0 num círculo, a metade do achatamento numa elipse', () => {
  const arco = (rx, ry) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 - i * 0.42; return [MEIO + rx * Math.cos(a), MEIO + ry * Math.sin(a)]; });
  assert.ok(desvioDoCirculo(arco(14, 14)) < 1e-9);
  const e = desvioDoCirculo(arco(14.5, 13.5));
  assert.ok(e > 0.3 && e < 0.7, 'elipse 14,5 × 13,5: ' + e.toFixed(3));
});

test('letraDe: a, b … z, e depois aa, ab … (como as colunas de uma planilha)', () => {
  const casos = { 0: 'a', 1: 'b', 2: 'c', 25: 'z', 26: 'aa', 27: 'ab', 51: 'az', 52: 'ba', 701: 'zz', 702: 'aaa' };
  for (const [i, l] of Object.entries(casos)) assert.equal(N.letraDe(Number(i)), l, 'posição ' + i);
  const vistas = new Set(Array.from({ length: 800 }, (_, i) => N.letraDe(i)));
  assert.equal(vistas.size, 800);
});

let k = 0;
const t = (id, titulo, extra = {}) => Object.assign({ id, titulo, data: '2026-12-10', hora: null, cat: 'pessoal', feito: false, criadoEm: 1000 + k++, nota: '', fotos: [] }, extra);

test('letrasDoDia: os sem horário ganham a, b, c na ordem do dia (por criação); os com hora ficam sem letra; a entrada não muda', () => {
  const entrada = [
    t('torra', 'Torra', { hora: '07:00', criadoEm: 1 }),
    t('planilha', 'Revisar planilha', { criadoEm: 30 }),
    t('ensaio', 'Ensaio', { hora: '19:00', criadoEm: 2 }),
    t('ligar', 'Ligar pra mãe', { criadoEm: 10 }),
    t('das', 'Pagar DAS', { criadoEm: 20 }),
  ];
  const antes = plano(entrada);
  const r = N.letrasDoDia(entrada);
  assert.deepEqual(pares(r.letras), [['ligar', 'a'], ['das', 'b'], ['planilha', 'c']]);
  assert.equal(r.legenda, 'ligar');
  assert.deepEqual(plano(entrada), antes);
  // a mesma ordem dos cartões na tela (ordenarDia): as letras vão de cima para baixo
  const ordem = N.ordenarDia(entrada).filter((x) => r.letras.has(x.id)).map((x) => r.letras.get(x.id));
  assert.deepEqual(ordem, ['a', 'b', 'c']);
});

test('letrasDoDia: feito e não rolou continuam com a letra (ela é a posição na lista, não o estado); hora vazia é sem horário', () => {
  const r = N.letrasDoDia([
    t('x', 'Feito', { feito: true, criadoEm: 1 }),
    t('y', 'Não rolou', { estado: 'naoRolou', criadoEm: 2 }),
    t('z', 'Aberto', { hora: '', criadoEm: 3 }),
  ]);
  assert.deepEqual(pares(r.letras), [['x', 'a'], ['y', 'b'], ['z', 'c']]);
});

test('letrasDoDia: a legenda "sem horário" vai no primeiro com letra que está inteiro; todos encolhidos, no primeiro', () => {
  const lista = [t('a1', 'A', { criadoEm: 1 }), t('b1', 'B', { criadoEm: 2 }), t('c1', 'C', { criadoEm: 3 }), t('h', 'H', { hora: '09:00' })];
  assert.equal(N.letrasDoDia(lista).legenda, 'a1');
  assert.equal(N.letrasDoDia(lista, new Set()).legenda, 'a1');
  assert.equal(N.letrasDoDia(lista, new Set(['a1', 'h'])).legenda, 'b1');
  assert.equal(N.letrasDoDia(lista, new Set(['a1', 'b1'])).legenda, 'c1');
  assert.equal(N.letrasDoDia(lista, new Set(['a1', 'b1', 'c1'])).legenda, 'a1');
  // encolher não muda as letras
  assert.deepEqual(pares(N.letrasDoDia(lista, new Set(['a1', 'b1'])).letras), [['a1', 'a'], ['b1', 'b'], ['c1', 'c']]);
});

test('letrasDoDia: dia sem nenhum sem horário (ou vazio) não tem letra nem legenda', () => {
  assert.deepEqual(pares(N.letrasDoDia([t('h1', 'H', { hora: '08:00' }), t('h2', 'I', { hora: '10:00' })]).letras), []);
  assert.equal(N.letrasDoDia([t('h1', 'H', { hora: '08:00' })]).legenda, null);
  assert.equal(N.letrasDoDia([]).legenda, null);
  assert.equal(N.letrasDoDia([]).letras.size, 0);
});

test('letrasDoDia: com mais de 26 sem horário, depois do z vem aa, ab…', () => {
  const lista = Array.from({ length: 30 }, (_, i) => t('s' + i, 'S' + i, { criadoEm: i }));
  const r = N.letrasDoDia(lista.slice().reverse());
  assert.deepEqual(lista.map((x) => r.letras.get(x.id)), [...'abcdefghijklmnopqrstuvwxyz', 'aa', 'ab', 'ac', 'ad']);
});

test('letrasDoDia: as letras são da lista que a tela desenha: no dia passado da Linha (sem os atrasados, que ficam no bloco), e no Mês (o dia inteiro)', () => {
  const hoje = '2026-12-10';
  const dia = '2026-12-07';
  const tarefas = [
    t('atr', 'Atrasado sem hora', { data: dia, criadoEm: 1 }),
    t('fe', 'Feito sem hora', { data: dia, feito: true, criadoEm: 2 }),
    t('nr', 'Não rolou sem hora', { data: dia, estado: 'naoRolou', criadoEm: 3 }),
    t('fh', 'Feito com hora', { data: dia, feito: true, hora: '09:00' }),
  ];
  const { atrasados, resto } = N.separarAtrasados(tarefas, hoje);
  const item = N.montarLinha(resto, hoje, atrasados).find((i) => i.data === dia);
  assert.deepEqual(plano(item.tarefas.map((x) => x.id)), ['fe', 'nr', 'fh']);
  assert.deepEqual(pares(N.letrasDoDia(item.tarefas).letras), [['fe', 'a'], ['nr', 'b']]);
  // no Mês a lista do dia tem todos, e o atrasado vem antes
  assert.deepEqual(pares(N.letrasDoDia(tarefas.filter((x) => x.data === dia)).letras), [['atr', 'a'], ['fe', 'b'], ['nr', 'c']]);
});

test('falaSemHora: o que o leitor de tela ouve no lugar da letra', () => {
  assert.equal(N.falaSemHora('a'), 'sem horário, item a');
  assert.equal(N.falaSemHora('aa'), 'sem horário, item aa');
});
