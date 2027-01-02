import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// T3 (Onda 4): U7, a busca. O núcleo: normalizarBusca (sem acento, minúsculo, pontuação vira espaço), as palavras da
// consulta, buscar (título, anotação e "Onde", pelo começo das palavras, todas juntas; a lixeira fora; o filtro das
// categorias; de hoje em diante e depois o passado; grupos por mês; o limite), o trecho e o realce, e os textos da
// tela. E as guardas da interface (a lupa no cabeçalho, o campo de busca, o realce sem innerHTML, a espera da tecla).
const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-16'; // quarta
let seq = 0;
const t = (titulo, data, hora = null, extra = {}) => ({ id: 'b' + String(++seq).padStart(4, '0'), titulo, data, hora, cat: 'forro', nota: '', fotos: [], feito: false, criadoEm: 1000 + seq, ...extra });
const busca = (ts, q, o = {}) => N.buscar(ts, q, { hojeIso: HOJE, ...o });
const ids = (r) => plano(r.grupos.flatMap((g) => g.itens.map((i) => i.id))); // plano: os arrays do núcleo são de outro contexto
const itens = (r) => plano(r.grupos.flatMap((g) => g.itens));

// Um gerador de números pseudo-aleatórios com semente (mulberry32): as baterias sorteadas são sempre as mesmas.
function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const PEDACOS = ['a', 'B', 'ç', 'Ç', 'ã', 'Ã', 'é', 'Ó', 'ü', 'ñ', 'ã', 'é', 'ố', '1', '9', 'º', ' ', '  ', '\n', '\t', ',', '.', '—', '-', '(', ')', '!', '?', '"', "'", '…',
  '😀', '🎶', 'Σ', 'ς', 'σ', 'Ω', 'İ', 'ı', 'ǅ', 'ẞ', 'ß', 'ﬁ', 'Ⅻ', 'x', 'Z', 'q', 'São', 'JOÃO', 'xote', '14h', 'pé-de-serra'];
function textoSorteado(r, n) {
  let s = '';
  for (let i = 0; i < n; i++) s += PEDACOS[Math.floor(r() * PEDACOS.length)];
  return s;
}

// ---------- normalizarBusca e as palavras ----------
test('normalizarBusca: sem acentos, em minúsculas, a pontuação vira um espaço só, sem espaços nas pontas', () => {
  assert.equal(N.normalizarBusca('São João!'), 'sao joao');
  assert.equal(N.normalizarBusca('  SÃO   JOÃO  '), 'sao joao');
  assert.equal(N.normalizarBusca('Forró pé-de-serra, às 14h.'), 'forro pe de serra as 14h');
  assert.equal(N.normalizarBusca('Açaí & Café — Ç'), 'acai cafe c');
  assert.equal(N.normalizarBusca('linha1\nlinha2\tfim'), 'linha1 linha2 fim');
  assert.equal(N.normalizarBusca('São João'), 'sao joao'); // o acento escrito em duas partes
  assert.equal(N.normalizarBusca('🎶 xote 🎶'), 'xote');
  assert.equal(N.normalizarBusca('(Casa de Tião, Várzea)'), 'casa de tiao varzea');
  for (const v of ['', '   ', '!!! …', null, undefined, 42, {}, []]) assert.equal(N.normalizarBusca(v), '', JSON.stringify(v));
});

test('normalizadoComMapa: o mesmo texto de normalizarBusca, e o mapa aponta, no original, o caractere de cada letra', () => {
  const r = sorteio(7);
  const casos = ['São João!', '  ÁGUA, café (e pão)  ', 'São', 'Ensaio de xote — 19h', 'ΟΔΟΣ ὁδός', 'İstanbul', 'a😀b', 'ǅemal', 'Straße ẞ', '...', ''];
  for (let i = 0; i < 400; i++) casos.push(textoSorteado(r, 1 + Math.floor(r() * 14)));
  for (const s of casos) {
    const { norm, mapa } = N.normalizadoComMapa(s);
    assert.equal(norm, N.normalizarBusca(s), JSON.stringify(s));
    assert.equal(mapa.length, norm.length, JSON.stringify(s));
    for (let i = 0; i < norm.length; i++) {
      assert.ok(mapa[i] >= 0 && mapa[i] < s.length && (i === 0 || mapa[i] >= mapa[i - 1]), JSON.stringify(s) + ' ' + i);
      if (norm[i] !== ' ') assert.ok(N.normalizarBusca(String.fromCodePoint(s.codePointAt(mapa[i]))).includes(norm[i]), JSON.stringify(s) + ' ' + i);
    }
  }
});

test('palavrasDaBusca e buscaComTexto: as palavras normalizadas, sem repetir; uma letra sozinha não busca', () => {
  assert.deepEqual(plano(N.palavrasDaBusca('São  joão, SAO')), ['sao', 'joao']);
  assert.deepEqual(plano(N.palavrasDaBusca('  ,  ')), []);
  assert.equal(N.MIN_BUSCA, 2);
  for (const q of ['', ' ', 'x', 'X ', 'é', '!x!', '.', null, undefined]) assert.equal(N.buscaComTexto(q), false, JSON.stringify(q));
  for (const q of ['xo', 'é1', 'a b', ' 19 ', 'São']) assert.equal(N.buscaComTexto(q), true, JSON.stringify(q));
});

// ---------- buscar ----------
test('buscar: sem acento nem maiúscula ("sao joao" acha "São João", e o contrário)', () => {
  const a = t('São João no Sítio Trindade', '2027-06-24', '20:00');
  const b = t('Sao Joao sem acento', '2027-06-23', '20:00');
  const c = t('Forró de São Pedro', '2027-06-29');
  for (const q of ['sao joao', 'SÃO JOÃO', 'São João', 'são  joão!', 'JOAO sao', 'São']) {
    assert.deepEqual(ids(busca([a, b, c], q)).filter((id) => id !== c.id), [b.id, a.id], q);
  }
  assert.deepEqual(ids(busca([a, b, c], 'sitio')), [a.id]);
  assert.deepEqual(ids(busca([a, b, c], 'forro')), [c.id]);
  assert.deepEqual(ids(busca([a, b, c], 'SAO')), [b.id, a.id, c.id]);
});

test('buscar: cada palavra da consulta é o começo de uma palavra ("xot" acha "Ensaio de xote"; "aio" não acha)', () => {
  const e = t('Ensaio de xote', '2026-12-20', '19:00');
  for (const q of ['xot', 'XOTE', 'ensaio de xote', 'ens', 'de']) assert.deepEqual(ids(busca([e], q)), [e.id], q);
  for (const q of ['aio', 'ote', 'nsaio', 'xotes', 'de-xote2', 'saio']) assert.deepEqual(ids(busca([e], q)), [], q);
  // a pontuação separa palavras: "serra" começa uma palavra de "pé-de-serra"; "14" começa "14h"; "4h", não
  const f = t('Forró pé-de-serra (14h)', '2026-12-21');
  assert.deepEqual(ids(busca([f], 'serra')), [f.id]);
  assert.deepEqual(ids(busca([f], '14')), [f.id]);
  assert.deepEqual(ids(busca([f], '4h')), []);
});

test('buscar: várias palavras valem juntas (E), cada uma em qualquer campo e em qualquer ordem', () => {
  const a = t('Ensaio do trio', '2026-12-20', '19:00', { onde: 'Casa de Tião, Várzea', nota: 'Levar a zabumba nova' });
  const b = t('Ensaio de xote', '2026-12-21', '19:00');
  const ts = [a, b];
  assert.deepEqual(ids(busca(ts, 'ensaio')), [a.id, b.id]);
  assert.deepEqual(ids(busca(ts, 'ensaio trio')), [a.id]);
  assert.deepEqual(ids(busca(ts, 'trio ensaio')), [a.id]);
  assert.deepEqual(ids(busca(ts, 'ensaio tiao')), [a.id]); // o título e o lugar
  assert.deepEqual(ids(busca(ts, 'zabumba varzea trio')), [a.id]); // a anotação, o lugar e o título
  assert.deepEqual(ids(busca(ts, 'ensaio baile')), []); // uma palavra que não está em lugar nenhum
  assert.deepEqual(ids(busca(ts, 'ensaio ensaio xote')), [b.id]); // repetida conta uma vez
});

test('buscar: acha na anotação e no lugar, com o campo e o trecho; no título, sem trecho', () => {
  const a = t('Torra', '2026-12-10', '07:00', { nota: 'Separar o lote do Catuaí\npara o cupping.' });
  const b = t('Baile', '2026-12-19', '21:00', { onde: 'Clube das Pás, Casa Amarela' });
  const c = t('Catuaí amarelo', '2026-12-18');
  assert.deepEqual(itens(busca([a, b, c], 'catuai')), [
    { id: c.id, campo: 'titulo', trecho: null },
    { id: a.id, campo: 'nota', trecho: 'Separar o lote do Catuaí para o cupping.' }, // numa linha só
  ]);
  assert.deepEqual(itens(busca([a, b, c], 'clube')), [{ id: b.id, campo: 'onde', trecho: 'Clube das Pás, Casa Amarela' }]);
  assert.deepEqual(itens(busca([a, b, c], 'amarel')), [{ id: c.id, campo: 'titulo', trecho: null }, { id: b.id, campo: 'onde', trecho: 'Clube das Pás, Casa Amarela' }]);
  // a mesma palavra na anotação e no lugar: o lugar, curto, diz mais
  const d = t('Ensaio', '2026-12-22', null, { nota: 'Na casa do Tião', onde: 'Casa de Tião' });
  assert.deepEqual(itens(busca([d], 'tiao')), [{ id: d.id, campo: 'onde', trecho: 'Casa de Tião' }]);
  // mais palavras na anotação: a anotação; uma no título e outra na anotação: o trecho mostra a que falta no título
  const e = t('Ensaio', '2026-12-23', null, { nota: 'Na casa do Tião, com zabumba', onde: 'Casa de Tião' });
  assert.equal(busca([e], 'tiao zabumba').grupos[0].itens[0].campo, 'nota');
  assert.deepEqual(itens(busca([e], 'ensaio zabumba')), [{ id: e.id, campo: 'nota', trecho: 'Na casa do Tião, com zabumba' }]);
  // todas no título: o título, mesmo que a anotação também tenha
  assert.deepEqual(itens(busca([e], 'ensaio')), [{ id: e.id, campo: 'titulo', trecho: null }]);
});

test('buscar: numa anotação longa, o trecho mostra a palavra que faltou no título, e não uma do título repetida no começo', () => {
  const longa = 'Ensaio geral com o trio: chegar cedo, montar o som, passar o repertório inteiro duas vezes e combinar as entradas. '
    + 'No fim, levar a zabumba nova para o Tião ver.';
  const a = t('Ensaio', '2026-12-24', null, { nota: longa });
  const [it] = itens(busca([a], 'ensaio zabumba'));
  assert.equal(it.campo, 'nota');
  assert.ok(it.trecho.length <= 80 && it.trecho.startsWith('…'), it.trecho);
  assert.ok(N.marcasDaBusca(it.trecho, 'zabumba').some((p) => p.marca), it.trecho);
  // o trecho do texto inteiro (trechoDaBusca, que olha todas as palavras) começa no "Ensaio" do começo
  assert.ok(N.trechoDaBusca(longa, 'ensaio zabumba').startsWith('Ensaio geral'));
  // no lugar, o mesmo: "Clube" está no título e no começo do lugar; "amarela", só no fim dele
  const lugar = 'Clube das Pás, salão de cima, entrada pela rua lateral, ao lado da padaria, Casa Amarela';
  const b = t('Baile no Clube', '2026-12-26', '21:00', { onde: lugar });
  const [ib] = itens(busca([b], 'clube amarela'));
  assert.equal(ib.campo, 'onde');
  assert.ok(ib.trecho.length <= 80 && ib.trecho.endsWith('Casa Amarela'), ib.trecho);
  // uma palavra de 1 letra que faltou no título também guia o trecho (as outras já somam 2 letras)
  const [ic] = itens(busca([a], 'ensaio z'));
  assert.ok(N.marcasDaBusca(ic.trecho, 'ensaio zabumba').some((p) => p.marca && /zabumba/i.test(p.texto)), ic.trecho);
});

test('normalizarBusca guarda o que já normalizou: a mesma resposta, sem normalizar de novo, e nada errado depois do limite', () => {
  const M = carregarNucleo(); // um núcleo novo: a memória começa vazia
  // conta as normalizações de verdade: o String.prototype do contexto do núcleo (o das funções dele), com o normalize
  // embrulhado
  const protoDoNucleo = new M.normalizarBusca.constructor('return String.prototype')();
  const normalizeOriginal = protoDoNucleo.normalize;
  let feitas = 0;
  protoDoNucleo.normalize = function (...a) { feitas++; return normalizeOriginal.apply(this, a); };
  try {
    const textos = [];
    for (let i = 0; i < 3000; i++) textos.push('Ensaio de forró pé-de-serra ' + i + ' — São João');
    const r1 = textos.map((s) => M.normalizarBusca(s));
    assert.equal(feitas, 3000);
    const r2 = textos.map((s) => M.normalizarBusca(s)); // a 2ª passada vem toda da memória
    assert.equal(feitas, 3000);
    assert.deepEqual(r2, r1);
    assert.equal(r1[7], 'ensaio de forro pe de serra 7 sao joao');
    // a busca inteira também: a 2ª consulta sobre os mesmos compromissos não normaliza nada de novo
    const ts = textos.slice(0, 500).map((titulo, i) => t(titulo, '2026-12-20', null, { nota: 'Nota ' + i, onde: i % 2 ? 'Casa Amarela' : '' }));
    M.buscar(ts, 'xote', { hojeIso: HOJE });
    const depoisDa1a = feitas;
    M.buscar(ts, 'amarela', { hojeIso: HOJE });
    // v33: a consulta também é lida como um período ("sexta", "em janeiro"), o que a normaliza mais algumas vezes. A exigência é a
    // mesma: o trabalho é da consulta, e não dos 500 compromissos.
    assert.ok(feitas - depoisDa1a <= 8, feitas - depoisDa1a + ' normalizações para uma consulta de uma palavra');
    // passando do limite (1 milhão de caracteres guardados: 2.500 anotações de ~430), a memória recomeça do zero, e a
    // resposta continua a mesma
    const longo = 'Levar a zabumba nova, o triângulo e a sanfona; passar o repertório inteiro com o trio. '.repeat(5);
    for (let i = 0; i < 2500; i++) assert.equal(M.normalizarBusca(i + ' ' + longo), i + ' ' + M.normalizarBusca(longo));
    const antes = feitas;
    assert.equal(M.normalizarBusca(textos[7]), r1[7]); // saiu da memória: é normalizado de novo
    assert.equal(feitas, antes + 1);
    assert.equal(M.normalizarBusca('2499 ' + longo), '2499 ' + M.normalizarBusca(longo)); // o último ficou
    assert.equal(feitas, antes + 1);
  } finally {
    protoDoNucleo.normalize = normalizeOriginal;
  }
});

test('buscar: a lixeira fica fora; feito, "não rolou" e atrasado entram, de qualquer dia', () => {
  const vivo = t('Pagar DAS', '2026-12-20');
  const lixo = t('Pagar DAS antigo', '2026-12-21', null, { apagadoEm: 1765000000000 });
  const feito = t('Pagar DAS de novembro', '2026-11-20', null, { feito: true });
  const nr = t('Pagar DAS de outubro', '2026-10-20', null, { estado: 'naoRolou' });
  const atr = t('Pagar DAS de setembro', '2026-09-20');
  const ts = [vivo, lixo, feito, nr, atr];
  assert.deepEqual(ids(busca(ts, 'pagar das')), [vivo.id, feito.id, nr.id, atr.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: ['forro'] })), [vivo.id, feito.id, nr.id, atr.id]);
  assert.deepEqual(ids(busca(ts, 'antigo')), []);
});

test('buscar: o filtro de categorias sem texto lista tudo das ligadas (várias juntas); com texto, o que casa com os dois', () => {
  const a = t('Ensaio', '2026-12-20', null, { cat: 'forro' });
  const b = t('Torra', '2026-12-21', null, { cat: 'torrefacao' });
  const c = t('Dentista', '2026-12-22', null, { cat: 'saude' });
  const d = t('Sem nenhuma', '2026-12-23', null, { cat: null });
  const e = t('Numa apagada', '2026-12-24', null, { cat: 'cvelha' });
  const ts = [a, b, c, d, e];
  const idsCats = ['forro', 'torrefacao', 'saude'];
  assert.deepEqual(ids(busca(ts, '', { cats: ['forro'], idsCats })), [a.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: ['forro', 'saude'], idsCats })), [a.id, c.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: new Set(['torrefacao']), idsCats })), [b.id]); // um Set também vale
  // "Sem categoria" (null): sem nenhuma, ou numa que não existe mais; sem idsCats, só a sem nenhuma
  assert.deepEqual(ids(busca(ts, '', { cats: [null], idsCats })), [d.id, e.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: [null, 'forro'], idsCats })), [a.id, d.id, e.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: [null] })), [d.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: ['cvelha'], idsCats })), []); // a apagada não tem chip: é "Sem categoria"
  // com texto, as duas coisas
  assert.deepEqual(ids(busca(ts, 'ensaio', { cats: ['torrefacao'], idsCats })), []);
  assert.deepEqual(ids(busca(ts, 'ensaio', { cats: ['forro'], idsCats })), [a.id]);
  // uma letra com filtro: a letra não busca, o filtro lista
  assert.deepEqual(ids(busca(ts, 'e', { cats: ['forro'], idsCats })), [a.id]);
  // nem texto que busque nem filtro: nada
  for (const o of [{}, { cats: [] }, { cats: null }, { cats: new Set() }]) assert.deepEqual(plano(busca(ts, 'x', o)), { grupos: [], total: 0, cortados: 0 });
});

test('buscar: de hoje em diante em ordem crescente (no dia, a ordem da Linha), depois o passado do mais recente para trás', () => {
  const hojeSem = t('Treino hoje sem hora', HOJE);
  const hoje8 = t('Treino hoje 8h', HOJE, '08:00'); // a hora já pode ter passado: é de hoje, vem com o futuro
  const hoje20 = t('Treino hoje 20h', HOJE, '20:00');
  const hoje20b = t('Treino hoje 20h, criado antes', HOJE, '20:00', { criadoEm: 5 });
  const amanha = t('Treino amanhã', '2026-12-17', '09:00');
  const jan = t('Treino janeiro', '2027-01-05', '10:00');
  const ontem21 = t('Treino ontem 21h', '2026-12-15', '21:00');
  const ontem7 = t('Treino ontem 7h', '2026-12-15', '07:00');
  const ontemSem = t('Treino ontem sem hora', '2026-12-15');
  const dez1 = t('Treino dia 1', '2026-12-01', '10:00');
  const nov = t('Treino novembro', '2026-11-30', '10:00');
  const velho = t('Treino de 2025', '2025-12-31', '10:00');
  const certo = [hojeSem, hoje8, hoje20b, hoje20, amanha, jan, ontem21, ontem7, ontemSem, dez1, nov, velho];
  const r = sorteio(3);
  for (let k = 0; k < 6; k++) {
    const embaralhado = certo.slice().sort(() => r() - 0.5);
    const res = busca(embaralhado, 'treino');
    assert.deepEqual(ids(res), certo.map((x) => x.id));
    // os grupos por mês seguem a mesma ordem; dezembro vem duas vezes: de hoje em diante e, depois de janeiro, o passado
    assert.deepEqual(plano(res.grupos.map((g) => [g.ano, g.mes, g.passado, g.itens.length])), [
      [2026, 12, false, 5], [2027, 1, false, 1], [2026, 12, true, 4], [2026, 11, true, 1], [2025, 12, true, 1],
    ]);
  }
  // só o mês de hoje dos dois lados: dois grupos de dezembro, o de hoje em diante e o que já passou (sem juntar os dois)
  const so = busca([ontem7, hoje8, dez1, amanha], 'treino');
  assert.deepEqual(plano(so.grupos.map((g) => [g.ano, g.mes, g.passado, g.itens.map((i) => i.id)])), [
    [2026, 12, false, [hoje8.id, amanha.id]], [2026, 12, true, [ontem7.id, dez1.id]],
  ]);
  // a mesma hora e o mesmo criadoEm: o id desempata, para a ordem nunca depender da entrada
  const x1 = t('Treino A', '2026-12-20', '10:00', { criadoEm: 7, id: 'zz' });
  const x2 = t('Treino B', '2026-12-20', '10:00', { criadoEm: 7, id: 'aa' });
  assert.deepEqual(ids(busca([x1, x2], 'treino')), ['aa', 'zz']);
  assert.deepEqual(ids(busca([x2, x1], 'treino')), ['aa', 'zz']);
  const p1 = t('Treino A', '2026-12-10', '10:00', { criadoEm: 7, id: 'zz' });
  const p2 = t('Treino B', '2026-12-10', '10:00', { criadoEm: 7, id: 'aa' });
  assert.deepEqual(ids(busca([p2, p1], 'treino')), ['zz', 'aa']); // o passado é a ordem do dia ao contrário
});

test('buscar: até o limite (100, ou o pedido), com o total e quantos ficaram de fora; "Mostrar mais" continua a mesma lista', () => {
  const ts = [];
  for (let i = 0; i < 250; i++) ts.push(t('Remédio ' + i, N.somaDias(HOJE, i - 125), '07:00'));
  assert.equal(N.LIMITE_BUSCA, 100);
  const r1 = busca(ts, 'remedio');
  assert.equal(r1.total, 250);
  assert.equal(r1.cortados, 150);
  assert.equal(ids(r1).length, 100);
  const r2 = busca(ts, 'remedio', { limite: 200 });
  assert.equal(r2.cortados, 50);
  assert.deepEqual(ids(r2).slice(0, 100), ids(r1));
  const r3 = busca(ts, 'remedio', { limite: 300 });
  assert.equal(r3.cortados, 0);
  assert.equal(ids(r3).length, 250);
  assert.deepEqual(ids(r3).slice(0, 200), ids(r2));
  assert.deepEqual(ids(busca(ts, 'remedio', { limite: Infinity })), ids(r3));
  const r0 = busca(ts, 'remedio', { limite: 0 });
  assert.deepEqual([r0.grupos.length, r0.total, r0.cortados], [0, 250, 250]);
  assert.equal(ids(busca(ts, 'remedio', { limite: 2.9 })).length, 2);
  for (const l of [NaN, -5, '200', null]) assert.equal(ids(busca(ts, 'remedio', { limite: l })).length, 100, String(l));
  // os 100 primeiros: os 125 de hoje em diante vêm antes do passado
  assert.ok(ids(r1).every((id) => ts.find((x) => x.id === id).data >= HOJE));
});

test('buscar: dado estranho fica de fora sem quebrar, e a lista de entrada não muda', () => {
  const bom = t('Ensaio de xote', '2026-12-20', '19:00', { nota: 'xote', onde: 'Casa' });
  const ts = [null, 7, 'x', [], {}, { titulo: 'Ensaio' }, { id: 'q', titulo: 'Ensaio', data: '20-12-2026' }, { id: 'n', titulo: null, data: '2026-12-21', nota: 5, onde: {} }, bom];
  const antes = JSON.stringify(ts);
  assert.deepEqual(ids(busca(ts, 'ensaio')), [bom.id]);
  assert.deepEqual(ids(busca(ts, '', { cats: ['forro'] })), [bom.id]);
  assert.deepEqual(plano(N.buscar(null, 'ensaio', { hojeIso: HOJE })), { grupos: [], total: 0, cortados: 0 });
  assert.equal(JSON.stringify(ts), antes);
});

test('buscar: um ano com duas séries diárias continua rápido (a tela mede com a CPU 4x mais lenta: ≤ 50 ms)', () => {
  const hoje = '2026-12-12';
  let ts = [];
  const titulos = ['Torra lote', 'Ensaio forró', 'Dentista', 'Mercado', 'Pagar conta', 'Aula sanfona', 'Reunião', 'Entrega café'];
  let k = 0;
  for (let d = -365; d <= 60; d++) {
    for (let j = 0; j < (d < 0 ? 3 : d < 20 ? 2 : 1); j++) {
      k++;
      ts.push({ id: 'p' + k.toString(36), titulo: titulos[k % 8] + ' ' + k, data: N.somaDias(hoje, d), hora: j % 2 ? null : '08:00', cat: ['pessoal', 'torrefacao', 'saude'][k % 3],
        nota: k % 4 ? '' : 'Anotação curta do dia, com o lote e o cliente', onde: k % 5 ? '' : 'Casa Amarela', fotos: [], feito: d < 0, criadoEm: 1760000000000 + k });
    }
  }
  const ini = N.somaDias(hoje, -365);
  for (const [s, titulo] of ['Remédio', 'Academia'].entries()) {
    ts = ts.concat(N.criarSerie({ titulo, data: ini, hora: '07:00', cat: 'saude', onde: s ? 'Academia do bairro' : '' }, { freq: 'dia', intervalo: 1, inicio: ini, fim: { tipo: 'nunca' } }, ini, new Date(ini + 'T09:00:00')));
  }
  ts = N.completarSeries(ts, hoje, new Date(hoje + 'T09:00:00'), []).tarefas; // as séries até hoje + 12 meses, como no app
  assert.ok(ts.length > 2400, String(ts.length));
  const tempos = {};
  for (const [q, o] of [['ensaio', {}], ['remedio', {}], ['academia bairro', {}], ['lote cliente', {}], ['xote', {}], ['', { cats: ['saude'] }]]) {
    const ms = [];
    for (let i = 0; i < 5; i++) { const t0 = performance.now(); N.buscar(ts, q, { hojeIso: hoje, ...o }); ms.push(performance.now() - t0); }
    tempos[q || 'saude'] = Math.min(...ms);
  }
  // aqui sem a CPU mais lenta: a folga de 5 vezes pega uma regressão (um laço a mais), sem depender da carga da máquina
  for (const [q, ms] of Object.entries(tempos)) assert.ok(ms <= 25, `${q}: ${ms.toFixed(1)} ms com ${ts.length} compromissos`);
});

// ---------- o trecho e o realce ----------
test('trechoDaBusca: até 80 caracteres em volta do achado, numa linha, começando numa palavra e com "…" no lado cortado', () => {
  assert.equal(N.TRECHO_BUSCA, 80);
  assert.equal(N.trechoDaBusca('Levar a zabumba.\nE o triângulo.', 'zabumba'), 'Levar a zabumba. E o triângulo.');
  const longo = 'Chegar cedo para montar o som. Levar a zabumba nova e o triângulo do Tião; o trio toca às 23h depois do Trio Xamego, e o cachê fica com o Zé.';
  const eh = (c) => /[\p{L}\p{N}]/u.test(c || '');
  for (const q of ['chegar', 'montar', 'zabumba', 'tiao', 'toca', 'xamego', 'cache', 'ze', 'trio toca']) {
    const tr = N.trechoDaBusca(longo, q);
    assert.ok(tr.length <= 80, `${q}: ${tr.length}`);
    assert.ok(N.marcasDaBusca(tr, q).some((p) => p.marca), `${q} à vista: ${tr}`);
    const meio = tr.replace(/^…/, '').replace(/…$/, '');
    const i = longo.indexOf(meio);
    assert.ok(i >= 0, `${q}: o trecho é um pedaço do texto: ${tr}`);
    assert.equal(tr.startsWith('…'), i > 0, q);
    assert.equal(tr.endsWith('…'), i + meio.length < longo.length, q);
    if (i > 0) assert.ok(eh(longo[i]) && !eh(longo[i - 1]), `${q}: começa numa palavra: ${tr}`);
    if (tr.endsWith('…')) assert.ok(!eh(longo[i + meio.length]) || !eh(longo[i + meio.length - 1]), `${q}: termina numa palavra inteira: ${tr}`);
  }
  // o achado perto do começo: o trecho começa no começo do texto
  assert.ok(N.trechoDaBusca(longo, 'montar').startsWith('Chegar cedo'));
  // perto do fim: começa mais cedo, para usar o espaço
  const fim = N.trechoDaBusca(longo, 'ze');
  assert.ok(fim.length >= 70 && fim.startsWith('…') && fim.endsWith('com o Zé.'), fim);
  // sem consulta que busque: o começo do texto
  assert.ok(N.trechoDaBusca(longo, '').startsWith('Chegar cedo') && N.trechoDaBusca(longo, 'z').startsWith('Chegar cedo'));
  // uma "palavra" maior que o trecho (um link) é cortada no meio, sem passar de 80
  const link = 'Mapa: https://maps.app.goo.gl/' + 'x'.repeat(120) + ' e mais nada';
  assert.ok(N.trechoDaBusca(link, 'maps').length <= 80);
  for (const v of [null, undefined, 5, '']) assert.equal(N.trechoDaBusca(v, 'x'), '');
});

test('marcasDaBusca: marca o pedaço que casa no começo das palavras, sem acento nem maiúscula; as partes juntas são o texto', () => {
  assert.deepEqual(plano(N.marcasDaBusca('São João no Sítio — sao joão', 'sao jo')), [
    { texto: 'São', marca: true }, { texto: ' ', marca: false }, { texto: 'Jo', marca: true }, { texto: 'ão no Sítio — ', marca: false },
    { texto: 'sao', marca: true }, { texto: ' ', marca: false }, { texto: 'jo', marca: true }, { texto: 'ão', marca: false },
  ]);
  assert.deepEqual(plano(N.marcasDaBusca('Xote', 'xo xote')), [{ texto: 'Xote', marca: true }]); // as que se sobrepõem viram uma
  assert.deepEqual(plano(N.marcasDaBusca('São', 'sa')), [{ texto: 'Sã', marca: true }, { texto: 'o', marca: false }]); // o acento solto vai junto
  assert.deepEqual(plano(N.marcasDaBusca('Ensaio', 'aio')), [{ texto: 'Ensaio', marca: false }]); // no meio da palavra, não
  assert.deepEqual(plano(N.marcasDaBusca('Ensaio de xote', 'x')), [{ texto: 'Ensaio de xote', marca: false }]); // uma letra não busca
  assert.deepEqual(plano(N.marcasDaBusca('…ensaio de xote…', 'xote')), [{ texto: '…ensaio de ', marca: false }, { texto: 'xote', marca: true }, { texto: '…', marca: false }]);
  assert.deepEqual(plano(N.marcasDaBusca('', 'xote')), []);
  assert.deepEqual(plano(N.marcasDaBusca(null, 'xote')), []);
  // sorteados: as partes juntas são o texto, sem parte vazia nem duas do mesmo tipo seguidas, e cada marca casa com a
  // consulta pelo começo
  const r = sorteio(11);
  for (let i = 0; i < 300; i++) {
    const s = textoSorteado(r, 2 + Math.floor(r() * 16));
    const q = ['sao', 'jo', 'xote', 'a', 'ç', 'σ', 'pe de', '14', 'ss'][i % 9];
    const partes = N.marcasDaBusca(s, q);
    assert.equal(partes.map((p) => p.texto).join(''), s, JSON.stringify([s, q]));
    for (let j = 0; j < partes.length; j++) {
      assert.ok(partes[j].texto.length > 0);
      if (j) assert.notEqual(partes[j].marca, partes[j - 1].marca, JSON.stringify([s, q]));
      if (partes[j].marca) assert.ok(N.palavrasDaBusca(q).some((w) => N.normalizarBusca(partes[j].texto).split(' ').some((p) => p.startsWith(w) || w.startsWith(p))), JSON.stringify([s, q, partes[j].texto]));
    }
  }
});

// ---------- os textos da tela ----------
test('diaDaBusca: "qua 16 dez", com o ano quando não é o de hoje', () => {
  assert.equal(N.diaDaBusca('2026-12-16', HOJE), 'qua 16 dez');
  assert.equal(N.diaDaBusca('2026-01-01', HOJE), 'qui 1 jan');
  assert.equal(N.diaDaBusca('2027-01-05', HOJE), 'ter 5 jan 2027');
  assert.equal(N.diaDaBusca('2025-12-16', HOJE), 'ter 16 dez 2025');
});

test('falaDaBusca: o título na frente, o dia por extenso, a hora, a categoria, o estado e o trecho, sem as reticências', () => {
  const e = t('Ensaio de xote', '2026-12-16', '19:00', { onde: 'Casa de Tião, Várzea' });
  assert.equal(N.falaDaBusca(e, HOJE, 'Forró', 'titulo', null), 'Ensaio de xote, hoje, quarta, 16 de dezembro, 19:00, Forró');
  assert.equal(N.falaDaBusca(e, HOJE, 'Forró', 'onde', 'Casa de Tião, Várzea'), 'Ensaio de xote, hoje, quarta, 16 de dezembro, 19:00, Forró. Onde: Casa de Tião, Várzea');
  const f = t('Torra', '2026-12-10', null, { feito: true });
  assert.equal(N.falaDaBusca(f, HOJE, null, 'nota', '…separar o lote do Catuaí…'), 'Torra, quinta, 10 de dezembro, sem horário, Sem categoria, feito. Anotação: separar o lote do Catuaí');
  assert.equal(N.falaDaBusca(t('Baile', '2026-12-12', '21:00', { estado: 'naoRolou' }), HOJE, 'Forró', null, null), 'Baile, sábado, 12 de dezembro, 21:00, Forró, não rolou');
  assert.equal(N.falaDaBusca(t('DAS', '2026-12-15'), HOJE, 'Pessoal', null, null), 'DAS, ontem, terça, 15 de dezembro, sem horário, Pessoal, atrasado');
  assert.equal(N.falaDaBusca(t('Natal', '2027-12-25', '20:00'), HOJE, 'Pessoal', null, null), 'Natal, sábado, 25 de dezembro de 2027, 20:00, Pessoal');
});

// Rodada 1 da revisão: a lista refeita (dados novos, "Mostrar mais", a meia-noite) só monta de novo os resultados cuja
// vista mudou. A vista tem tudo o que o botão mostra, e a chave muda quando (e só quando) algo que se vê muda.
test('vistaDaBusca: tudo o que o resultado mostra, vindo das funções da busca', () => {
  const forro = { id: 'forro', nome: 'Forró', cor: '#da9c5e' };
  const e = t('Ensaio de xote', '2026-12-20', '19:00', { onde: 'Casa de Tião, Várzea' });
  const it = { id: e.id, campo: 'onde', trecho: 'Casa de Tião, Várzea' };
  const v = plano(N.vistaDaBusca(e, it, 'xote tiao', HOJE, forro));
  assert.equal(typeof v.chave, 'string');
  delete v.chave;
  assert.deepEqual(v, { id: e.id, estado: 'aberto', atrasado: false, dia: 'dom 20 dez', hora: '19:00', titulo: 'Ensaio de xote', campo: 'onde',
    trecho: 'Casa de Tião, Várzea', cor: '#da9c5e', fala: N.falaDaBusca(e, HOJE, 'Forró', 'onde', 'Casa de Tião, Várzea') });
  // sem categoria: a cor de "Sem categoria" e o nome falado dela; sem hora; no título, sem trecho
  const s = plano(N.vistaDaBusca(t('Lembrete', '2026-12-18'), { id: 'x', campo: 'titulo', trecho: null }, 'lembrete', HOJE, null));
  assert.deepEqual([s.cor, s.hora, s.campo, s.trecho, s.fala], [N.COR_PADRAO, null, 'titulo', null, 'Lembrete, sexta, 18 de dezembro, sem horário, Sem categoria']);
  // feito, não rolou e atrasado (o atrasado só no aberto, de ontem para trás)
  const f = N.vistaDaBusca(t('Torra', '2026-12-10', null, { feito: true }), { id: 'f', campo: null, trecho: null }, '', HOJE, forro);
  const nr = N.vistaDaBusca(t('Baile', '2026-12-12', '21:00', { estado: 'naoRolou' }), { id: 'n', campo: null, trecho: null }, '', HOJE, forro);
  const at = N.vistaDaBusca(t('DAS', '2026-12-15'), { id: 'a', campo: null, trecho: null }, '', HOJE, forro);
  assert.deepEqual([f.estado, f.atrasado, nr.estado, nr.atrasado, at.estado, at.atrasado], ['feito', false, 'naoRolou', false, 'aberto', true]);
  assert.equal(N.vistaDaBusca(t('Natal', '2027-12-25', '20:00'), { id: 'z', campo: null, trecho: null }, '', HOJE, forro).dia, 'sáb 25 dez 2027');
});

test('vistaDaBusca: a chave muda com tudo o que se vê (e a consulta, que decide o realce), e não muda com o que não se vê', () => {
  const forro = { id: 'forro', nome: 'Forró', cor: '#da9c5e' };
  const e = t('Ensaio de xote', '2026-12-20', '19:00', { nota: 'Levar a zabumba', onde: 'Casa de Tião, Várzea' });
  const it = { id: e.id, campo: 'onde', trecho: 'Casa de Tião, Várzea' };
  const chave = (x = e, i = it, q = 'xote tiao', hoje = HOJE, cat = forro) => N.vistaDaBusca(x, i, q, hoje, cat).chave;
  const c0 = chave();
  const mudam = {
    titulo: chave({ ...e, titulo: 'Ensaio de baião' }),
    data: chave({ ...e, data: '2026-12-21' }),
    hora: chave({ ...e, hora: '20:00' }),
    semHora: chave({ ...e, hora: null }),
    feito: chave({ ...e, feito: true }),
    naoRolou: chave({ ...e, estado: 'naoRolou' }),
    campo: chave(e, { id: e.id, campo: 'titulo', trecho: null }),
    trecho: chave(e, { id: e.id, campo: 'onde', trecho: 'Casa de Tião' }),
    nota: chave(e, { id: e.id, campo: 'nota', trecho: 'Levar a zabumba' }),
    consulta: chave(e, it, 'xote'),
    nomeCat: chave(e, it, 'xote tiao', HOJE, { ...forro, nome: 'Forró pé de serra' }),
    corCat: chave(e, it, 'xote tiao', HOJE, { ...forro, cor: '#5bb8bd' }),
    semCat: chave(e, it, 'xote tiao', HOJE, null),
    amanha: chave(e, it, 'xote tiao', '2026-12-19'), // "amanhã" no nome falado
    hoje: chave(e, it, 'xote tiao', '2026-12-20'),
    outroAno: chave(e, it, 'xote tiao', '2027-01-02'), // "dom 20 dez 2026" e o atrasado
  };
  for (const [k, c] of Object.entries(mudam)) assert.notEqual(c, c0, k);
  assert.equal(new Set(Object.values(mudam)).size, Object.keys(mudam).length);
  // o que não se vê: a anotação (o achado é no lugar), as fotos, o aviso, a série, o criadoEm; e o dia que anda longe
  // da data (nem hoje, nem amanhã, nem ontem, no mesmo ano)
  for (const x of [{ ...e, nota: 'outra' }, { ...e, fotos: ['f1'] }, { ...e, aviso: 30 }, { ...e, serie: { id: 's1' } }, { ...e, criadoEm: 99 }]) assert.equal(chave(x), c0);
  assert.equal(chave(e, it, 'xote tiao', '2026-12-17'), c0);
  // o atrasado: o mesmo aberto de ontem, antes e depois da meia-noite
  const d = t('DAS', '2026-12-14');
  const i2 = { id: d.id, campo: null, trecho: null };
  assert.notEqual(N.vistaDaBusca(d, i2, '', '2026-12-14', null).chave, N.vistaDaBusca(d, i2, '', '2026-12-15', null).chave);
});

test('textoBusca: o convite antes de buscar, "Nada encontrado para “…”." com o texto escrito, e a contagem', () => {
  const vazio = { grupos: [], total: 0, cortados: 0 };
  for (const q of ['', ' ', 'x', null]) assert.equal(N.textoBusca(q, [], vazio), 'Digite ao menos 2 letras ou escolha uma categoria.');
  assert.equal(N.textoBusca('  baile   do  zé ', [], vazio), 'Nada encontrado para “baile do zé”.');
  assert.equal(N.textoBusca('xote', ['Aulas'], vazio), 'Nada encontrado para “xote” em Aulas.');
  assert.equal(N.textoBusca('xote', ['Aulas', 'Saúde'], vazio), 'Nada encontrado para “xote” nas categorias escolhidas.');
  assert.equal(N.textoBusca('', ['Aulas'], vazio), 'Nenhum compromisso em Aulas.');
  assert.equal(N.textoBusca('x', ['Aulas', 'Saúde'], vazio), 'Nenhum compromisso nas categorias escolhidas.');
  assert.equal(N.textoBusca('xote', [], { total: 1, cortados: 0 }), '1 compromisso');
  assert.equal(N.textoBusca('xote', [], { total: 37, cortados: 0 }), '37 compromissos');
  assert.equal(N.textoBusca('', ['Saúde'], { total: 337, cortados: 237 }), '100 de 337 compromissos');
  assert.equal(N.textoMostrarMais(237), 'Mostrar mais 100');
  assert.equal(N.textoMostrarMais(37), 'Mostrar mais 37');
});

test('temSemCategoria: só quando algum compromisso fora da lixeira está sem uma, ou numa que não existe mais', () => {
  const ids_ = ['forro', 'saude'];
  assert.equal(N.temSemCategoria([t('a', HOJE), t('b', HOJE, null, { cat: 'saude' })], ids_), false);
  assert.equal(N.temSemCategoria([t('a', HOJE, null, { cat: null })], ids_), true);
  assert.equal(N.temSemCategoria([t('a', HOJE, null, { cat: 'cvelha' })], ids_), true);
  assert.equal(N.temSemCategoria([t('a', HOJE, null, { cat: null, apagadoEm: 1765000000000 })], ids_), false);
  assert.equal(N.temSemCategoria(null, ids_), false);
});

// ---------- a interface ----------
const HEADER = HTML.match(/<header class="top">([\s\S]*?)<\/header>/)[1];
const regraCss = (sel) => { const css = CSS.replace(/\/\*[\s\S]*?\*\//g, ''); const m = css.match(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1]; };
const trechoUI = (de, ate) => { const i = UI.indexOf(de); assert.ok(i >= 0, de); const j = UI.indexOf(ate, i); assert.ok(j > i, ate); return UI.slice(i, j); };

test('a lupa fica no cabeçalho entre o "Hoje" e os Ajustes: botão "Buscar", um ícone da família e o alvo de toque', () => {
  const ordem = ['id="bt-hoje"', 'id="bt-buscar"', 'id="bt-ajustes"'].map((s) => HEADER.indexOf(s));
  assert.ok(ordem.every((i) => i >= 0) && ordem[0] < ordem[1] && ordem[1] < ordem[2], String(ordem));
  const lupa = HEADER.match(/<button[^>]*id="bt-buscar"[^>]*>([\s\S]*?)<\/button>/);
  assert.match(lupa[0], /type="button"/);
  assert.match(lupa[0], /aria-label="Buscar"/);
  assert.match(lupa[0], /class="bt-ic"/);
  assert.match(lupa[1], /^<svg class="i" aria-hidden="true"><use href="#i-lupa"\/><\/svg>$/);
  assert.match(regraCss('.bt-ic'), /width:var\(--toque\);height:var\(--toque\)/);
  assert.match(UI, /getElementById\('bt-buscar'\)\.addEventListener\('click', \(\) => abrirBusca\(\)\)/);
});

test('o painel da busca: um diálogo com campo type=search (enterkeyhint "search"), abaixo da folha e da ficha, que abrem por cima', () => {
  const painel = HTML.match(/<div class="folha busca" id="busca"[^>]*>[\s\S]*?\n<\/div>/)[0];
  assert.match(painel, /role="dialog" aria-modal="true" aria-labelledby="busca-titulo"/);
  const campo = painel.match(/<input[^>]*id="bu-q"[^>]*>/)[0];
  for (const a of ['type="search"', 'enterkeyhint="search"', 'aria-label="Buscar"']) assert.ok(campo.includes(a), a);
  assert.ok(HTML.indexOf('id="busca"') < HTML.indexOf('id="folha"') && HTML.indexOf('id="busca"') < HTML.indexOf('id="ficha"') && HTML.indexOf('id="veu"') < HTML.indexOf('id="busca"'));
  assert.match(regraCss('.busca'), /z-index:var\(--z-busca\)/);
  // o foco vai para o campo dentro do próprio toque (sem esperar), para o teclado abrir
  assert.match(trechoUI('function abrirBusca()', 'function descartarBusca()'), /abrirPainel\(\$busca, \{\}, \$buQ\);/);
  assert.doesNotMatch(trechoUI('function abrirBusca()', 'function descartarBusca()'), /setTimeout|requestAnimationFrame/);
});

test('a busca espera 150 ms depois da última tecla, refaz com outra janela e nunca monta o realce com innerHTML', () => {
  assert.match(UI, /const ESPERA_BUSCA_MS = 150;/);
  assert.match(UI, /busca\.timer = setTimeout\(buscarJa, ESPERA_BUSCA_MS\)/);
  const bloco = trechoUI('// ---- U7 (Onda 4): a busca ----', '// ---- C1: receber o texto compartilhado').replace(/\/\/.*$/gm, ''); // sem os comentários
  assert.doesNotMatch(bloco, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.match(bloco, /p\.marca \? el\('mark', '', p\.texto\) : document\.createTextNode\(p\.texto\)/);
  // outra janela: a busca não fecha (o render() a refaz)
  assert.match(UI, /else if \(painel && painel !== \$ficha && painel !== \$busca && painel !== \$lista && painel !== \$rotina && painel !== \$planejar\) while \(painel\) fecharPainel\(\);/); // a folha da lista também só acompanha; a Rotina (v35), que só lê, idem
  assert.match(trechoUI('function render() {', '// ---- navegação ----'), /acompanharBusca\(\);/);
});

test('o realce da busca usa o token --marca dos dois temas, com o texto forte por cima', () => {
  assert.match(regraCss('.bu-item mark'), /background:var\(--marca\);color:var\(--texto\)/);
});

test('uma busca nova desenha os primeiros de cara e o resto depois do quadro; a lista refeita volta pelo resultado de cima', () => {
  const desenhar = trechoUI('function desenharBusca(', 'function blocosDaBusca(');
  assert.match(UI, /const PRIMEIROS_BUSCA = \d+;/);
  assert.ok(Number(UI.match(/const PRIMEIROS_BUSCA = (\d+);/)[1]) >= 16, 'mais que uma tela de 915 px');
  // a busca nova: do começo, os primeiros de cara
  assert.match(desenhar, /if \(doTopo\) \{\n\s*\$buLista\.replaceChildren\(\);\n\s*\$buLista\.scrollTop = 0;[\s\S]*?acertarLista\(n > PRIMEIROS_BUSCA \? primeirosBlocos\(blocos, PRIMEIROS_BUSCA\) : blocos, q, hoje\);/);
  // o resto: depois do quadro pintado (o setTimeout dentro do requestAnimationFrame), só se a busca ainda for a mesma
  assert.match(desenhar, /requestAnimationFrame\(\(\) => \{\n\s*restoBusca\.timer = setTimeout\(\(\) => \{[\s\S]*?if \(busca !== minha\) return;\n\s*acertarLista\(blocos, q, hoje\);/);
  // uma busca nova, um redesenho ou fechar cancelam o resto que esperava
  assert.match(desenhar, /if \(!busca\) return;\n\s*pararRestoBusca\(\);/);
  assert.match(trechoUI('function descartarBusca()', 'function fecharLeitura()'), /pararRestoBusca\(\);/);
  // a lista refeita (sem doTopo) volta pelo resultado de cima, sem tirar o que está na tela
  assert.match(desenhar, /\} else \{\n\s*const ancora = ancoraDaBusca\(\);\n\s*acertarLista\(blocos, q, hoje\);\n\s*if \(ancora\) voltarAncora\(ancora\);/);
  assert.equal((desenhar.match(/replaceChildren/g) || []).length, 1, 'só a busca nova esvazia a lista');
  // o mês preso no alto da lista, sem z-index (o esmaecido da busca por baixo da ficha fica por cima dele)
  const mes = regraCss('.bu-mes');
  assert.match(mes, /position:sticky;top:/);
  assert.doesNotMatch(mes, /z-index/);
});

// Rodada 1 da revisão: o custo da lista não cresce com o que já está à vista.
test('a lista refeita só troca o que mudou: o "Mostrar mais" acrescenta, e cada resultado fica se a vista dele não mudou', () => {
  // o "Mostrar mais" pede mais ao núcleo e refaz sem doTopo (acertarLista: os que já estão ficam)
  assert.match(trechoUI('function mostrarMaisBusca()', '// Um toque num resultado'), /busca\.limite \+= Nucleo\.LIMITE_BUSCA;\n\s*desenharBusca\(\);/);
  // cada resultado é montado da vista do núcleo (feita só quando a lista precisa dela), e um <li> fica quando a chave
  // dele é a da vista pedida. v53: a vista recebe também se o compromisso é da rotina (o de ontem está "sem marcar", e não atrasado)
  assert.match(trechoUI('function vistaDe(', 'function acertarLista('), /return x\.v \|\| \(x\.v = Nucleo\.vistaDaBusca\(x\.t, x\.it, q, hoje, catDe\(x\.t\), ehRotina\(x\.t\)\)\);/);
  const itens = trechoUI('function acertarItens(', 'function tirarDaLista(');
  assert.match(itens, /if \(li && chaveNaBusca\.get\(li\) === v\.chave\) \{\n\s*if \(li === ref\) \{ ref = ref\.nextElementSibling; continue; \}/);
  assert.match(itens, /li\.append\(elResultado\(v, q\)\);\n\s*chaveNaBusca\.set\(li, v\.chave\);/);
  // o botão sai só da vista (nada do estado da agenda nele)
  const botao = trechoUI('function elResultado(v, q) {', 'function elRealce(');
  assert.doesNotMatch(botao, /estado\.|catDe|Nucleo\.(falaDaBusca|diaDaBusca|estadoDe|ehAtrasado)/);
  // os meses longe da tela não são desenhados (content-visibility), e o resultado de cima é achado mês a mês
  assert.match(regraCss('.bu-grupo'), /content-visibility:auto;contain-intrinsic-size:auto \d+px/);
  assert.match(trechoUI('function ancoraDaBusca()', 'function voltarAncora('), /querySelectorAll\(':scope > \.bu-grupo'\)/);
});

test('com a busca aberta, a agenda por baixo espera ela fechar; a meia-noite refaz a lista uma vez só', () => {
  // render(): com a busca aberta, só a ficha e a busca acompanham, e a agenda fica pendente
  const render = trechoUI('function render() {', '// ---- navegação ----');
  assert.match(render, /^function render\(\) \{\n(\s*\/\/.*\n)*\s*if \(busca && !naMesa\(\)\) \{[^\n]*\n\s*agendaPendente = true;\n\s*if \(ficha && painel === \$ficha\) desenharFicha\(\);\n\s*acompanharBusca\(\);\n\s*return;\n\s*\}\n\s*agendaPendente = false;/);
  assert.ok(render.indexOf('if (busca && !naMesa()) {') < render.indexOf('renderLinha()'));
  // v33: no computador a busca fica ao lado da agenda, à vista: a agenda acompanha na hora, e a busca, depois dela
  assert.match(render.slice(render.indexOf('renderLinha()')), /if \(busca\) acompanharBusca\(\);/);
  // a busca fechou: a agenda é redesenhada antes do próximo quadro (a virada pendente já redesenha)
  assert.match(trechoUI('function fecharCamada(', 'function devolverFoco()'), /if \(viradaPendente\) \{\n\s*viradaPendente = false;\n\s*virar\(\);\n\s*\} else if \(agendaPendente\) \{[\s\S]*?requestAnimationFrame\(\(\) => \{ if \(agendaPendente\) render\(\); \}\);/);
  // o aviso do Feito / não rolou conta do hoje de verdade (com a busca aberta, diaAtual é o da agenda, que espera)
  // (v53: o aviso também sabe se é da rotina; o que este teste segura, o hoje de verdade, continua igual)
  assert.match(UI, /toast\(Nucleo\.textoEstado\(novo, antes, dia, hojeIso\(\), ehRotina\(t\)\)/);
  // a meia-noite: o tique só refaz a busca quando o dia dela mudou
  assert.match(trechoUI('function tique() {', 'function agendarMinuto()'), /acompanharDiaBusca\(\);/);
  assert.match(UI, /function acompanharDiaBusca\(\) \{\n\s*if \(busca && busca\.dia !== hojeIso\(\)\) acompanharBusca\(\);\n\}/);
  assert.match(trechoUI('function desenharBusca(', 'function blocosDaBusca('), /busca\.dia = hoje;/);
});

// ---------- v47: antes da primeira letra ----------
const voltam = (ts, n, fora) => plano(N.nomesQueVoltam(ts, HOJE, n, fora));
test('nomesQueVoltam: o começo que os nomes têm em comum, os que mais voltam primeiro, escritos como da última vez', () => {
  const ts = [t('Torra do Catuaí, lote 25', '2026-12-17'), t('Torra do Bourbon Amarelo, lote 24', '2026-12-16'), t('torra do Mundo Novo', '2026-11-02'),
    t('consulta com a dentista', '2026-08-03'), t('Consulta com a dentista', '2026-12-29'), t('Reunião com a cooperativa', '2026-12-10'), t('Reunião com cafeteria', '2026-12-21'),
    t('Levar o carro à oficina', '2026-12-11')];
  assert.deepEqual(voltam(ts), ['Torra', 'Consulta com a dentista', 'Reunião'], 'uma vez só não entra; no empate, o mais recente');
  assert.deepEqual(voltam(ts, 1), ['Torra']);
});
test('nomesQueVoltam: a série conta uma vez; a lixeira, o que passou de 180 dias e o que a pessoa tirou das sugestões não contam', () => {
  const regra = { freq: 'dia', intervalo: 1, inicio: '2026-12-14', fim: { tipo: 'nunca' } };
  const serie = [0, 1, 2, 3].map((k) => t('Musculação', '2026-12-' + (14 + k), '06:30', { serie: { id: 's1', regra, indice: k } }));
  assert.deepEqual(voltam(serie), []);
  assert.deepEqual(voltam([...serie, t('Musculação', '2026-12-20')]), ['Musculação']);
  assert.deepEqual(voltam([t('Ensaio', '2026-12-20'), t('Ensaio', '2026-12-10', null, { apagadoEm: 5 })]), []);
  assert.deepEqual(voltam([t('Ensaio', '2026-05-01'), t('Ensaio', '2026-05-08')]), []);
  assert.deepEqual(voltam([t('Ensaio', '2026-12-01'), t('Ensaio', '2026-12-08')], 6, ['ensaio']), []);
});
test('nomesQueVoltam: artigo na frente não conta, a ligação do fim sai, e um nome comprido para numa palavra inteira', () => {
  assert.deepEqual(voltam([t('A reunião do bairro', '2026-12-01'), t('Reunião da escola', '2026-12-02')]), ['Reunião']);
  assert.deepEqual(voltam([t('Entregar café em Boa Viagem', '2026-12-01'), t('Entregar café na Torre', '2026-12-02')]), ['Entregar café']);
  const longo = 'Passagem de som e montagem do palco com a banda inteira';
  assert.deepEqual(voltam([t(longo, '2026-12-01'), t(longo, '2026-12-02')]), ['Passagem de som e montagem']);
  assert.deepEqual(voltam([t('Pé', '2026-12-01'), t('Pé', '2026-12-02'), t('—', '2026-12-02'), t('—', '2026-12-03')]), ['Pé']);
});
test('nomesQueVoltam: o que ele oferece, a busca acha, em todos do grupo', () => {
  const r = sorteio(47), palavras = ['Torra', 'do', 'Catuaí,', 'lote', '25', 'Ensaio', 'com', 'o', 'trio', 'pé-de-serra', 'Consulta', '(retorno)', 'Boa', 'Viagem', 'Reunião:', 'café', 'São', 'João'];
  for (let k = 0; k < 300; k++) {
    const ts = Array.from({ length: 12 }, () => t(Array.from({ length: 1 + Math.floor(r() * 5) }, () => palavras[Math.floor(r() * palavras.length)]).join(' '), '2026-12-' + String(1 + Math.floor(r() * 28)).padStart(2, '0')));
    for (const nome of voltam(ts)) assert.ok(busca(ts, nome).total >= 2, nome + ' em ' + ts.map((x) => x.titulo).join(' | '));
  }
});
