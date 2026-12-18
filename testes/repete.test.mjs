// T4 (Onda 2): a interface da recorrência — formulário "Repete", textos, pergunta "Só este / Este e os próximos",
// editarOcorrencia (mover só este, "Não repete" deste em diante, avulso que passa a repetir) e Desfazer exato.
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
const daSerie = (lista, sid) => lista.filter((t) => t.serie && t.serie.id === sid);
const semDuplicatas = (lista) => {
  assert.equal(new Set(lista.map((t) => t.id)).size, lista.length, 'ids repetidos');
  const chaves = lista.filter((t) => t.serie).map((t) => t.serie.id + '#' + t.serie.indice);
  assert.equal(new Set(chaves).size, chaves.length, 'série+índice repetidos');
};
// Série "Aula" ter/qui desde 08/12 + um avulso.
const cenario = () => [tar('avulso', { data: '2026-12-09' })].concat(N.criarSerie(base(), R({ freq: 'semana', dias: [2, 4] }), HOJE, AGORA));

// ---------- formulário ----------
test('regraDoFormulario: cada tipo vira a regra do núcleo; semana sem dia usa o dia do início', () => {
  const f = (o) => Object.assign(N.formularioVazio(), o);
  assert.equal(N.regraDoFormulario(f({}), '2026-12-08'), null);
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'dia' }), '2026-12-08')), { freq: 'dia', intervalo: 1, inicio: '2026-12-08', fim: { tipo: 'nunca' } });
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'diasUteis' }), '2026-12-08')).freq, 'diasUteis');
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'semana' }), '2026-12-08')).dias, [2]);
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'semana', dias: [4, 2, 4, 9] }), '2026-12-08')).dias, [2, 4]);
  const q = N.regraDoFormulario(f({ tipo: 'semana2', dias: [] }), '2026-12-11');
  assert.equal(q.intervalo, 2);
  assert.deepEqual(plano(q.dias), [5]);
  assert.equal(N.regraDoFormulario(f({ tipo: 'mes' }), '2026-12-12').ultimoDia, undefined);
  assert.equal(N.regraDoFormulario(f({ tipo: 'mes', ultimoDia: true }), '2026-12-12').ultimoDia, true);
  assert.equal(N.regraDoFormulario(f({ tipo: 'ano', ultimoDia: true }), '2026-12-12').ultimoDia, undefined);
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'dia', fim: { tipo: 'data', data: '2027-01-10' } }), '2026-12-08').fim), { tipo: 'data', data: '2027-01-10' });
  assert.deepEqual(plano(N.regraDoFormulario(f({ tipo: 'dia', fim: { tipo: 'vezes', n: '7' } }), '2026-12-08').fim), { tipo: 'vezes', n: 7 });
  assert.equal(N.regraDoFormulario(f({ tipo: 'dia', fim: { tipo: 'vezes', n: 0 } }), '2026-12-08').fim.n, 1);
  assert.equal(N.regraDoFormulario(f({ tipo: 'dia', fim: { tipo: 'vezes', n: 5000 } }), '2026-12-08').fim.n, 999);
  assert.equal(N.regraDoFormulario(f({ tipo: 'dia', fim: { tipo: 'vezes', n: 'x' } }), '2026-12-08').fim.n, 1);
  assert.equal(N.regraDoFormulario(f({ tipo: 'outro' }), '2026-12-08'), null);
  assert.equal(N.regraDoFormulario(f({ tipo: 'dia' }), '2026-13-40'), null);
  // toda regra montada pelo formulário é válida para o núcleo
  for (const tipo of ['dia', 'diasUteis', 'semana', 'semana2', 'mes', 'ano']) {
    for (const fim of [{ tipo: 'nunca' }, { tipo: 'data', data: '2027-06-30' }, { tipo: 'vezes', n: 3 }]) {
      assert.ok(N.regraValida(N.regraDoFormulario(f({ tipo, fim, ultimoDia: true }), '2026-12-31')), tipo + ' ' + fim.tipo);
    }
  }
});

test('formularioDaRegra ida e volta: a mesma regra; regra inválida dá o formulário vazio', () => {
  const regras = [
    R({ freq: 'dia' }), R({ freq: 'diasUteis', fim: { tipo: 'vezes', n: 4 } }), R({ freq: 'semana', dias: [4, 2] }),
    R({ freq: 'semana', intervalo: 2, dias: [5], fim: { tipo: 'data', data: '2027-12-12' } }),
    R({ freq: 'mes', ultimoDia: true }), R({ freq: 'mes', ultimoDia: false }), R({ freq: 'ano' }),
  ];
  for (const r of regras) {
    const f = N.formularioDaRegra(r);
    const volta = N.regraDoFormulario(f, r.inicio);
    assert.ok(N.mesmaRegra(volta, r), JSON.stringify(r));
    assert.equal(volta.inicio, r.inicio);
  }
  assert.equal(N.formularioDaRegra(R({ freq: 'semana', intervalo: 2, dias: [5] })).tipo, 'semana2');
  assert.deepEqual(plano(N.formularioDaRegra(null)), plano(N.formularioVazio()));
  assert.deepEqual(plano(N.formularioDaRegra({ freq: 'semana' })), plano(N.formularioVazio()));
});

test('problemaDaRegra: fim antes do início e regra inválida', () => {
  assert.equal(N.problemaDaRegra(R({ freq: 'dia' })), null);
  assert.equal(N.problemaDaRegra(R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-08' } })), null); // 1 vez
  assert.equal(N.problemaDaRegra(R({ freq: 'dia', fim: { tipo: 'data', data: '2026-12-07' } })), 'fimAntes');
  assert.equal(N.problemaDaRegra(R({ freq: 'dia', fim: { tipo: 'data', data: null } })), 'invalida');
  assert.equal(N.problemaDaRegra(null), 'invalida');
});

// D1 (Onda 4): o aviso da série diz o dia e o começo ("Repete às terças, a partir de ter 15 · 52 vezes até dez/2027").
test('textoSerieCriada e regraPorExtenso', () => {
  const lista = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  assert.equal(N.textoSerieCriada(lista[0].serie.regra, lista.map((t) => t.data), HOJE), 'Repete às terças, a partir de amanhã · ' + lista.length + ' vezes até dez/2027');
  // o exemplo do relatório: "toda terça" criada no sábado 12/12 começa na terça 15
  const sab = '2026-12-12';
  const terca = N.criarSerie(base({ data: sab }), R({ freq: 'semana', dias: [2], inicio: sab }), sab, AGORA);
  assert.equal(N.textoSerieCriada(terca[0].serie.regra, terca.map((t) => t.data), sab), 'Repete às terças, a partir de ter 15 · 52 vezes até dez/2027');
  // o começo é a primeira das datas, dito como no "Salvo para" (as datas podem vir fora de ordem)
  const T = (o, datas, hoje = HOJE) => N.textoSerieCriada(R(o), datas, hoje);
  assert.equal(T({ freq: 'dia' }, ['2026-12-08']), 'Repete todo dia, a partir de amanhã · 1 vez até dez/2026');
  assert.equal(T({ freq: 'dia' }, ['2026-12-09', '2026-12-07', '2026-12-08']), 'Repete todo dia, a partir de hoje · 3 vezes até dez/2026');
  assert.equal(T({ freq: 'diasUteis' }, ['2026-12-08', '2027-01-04']), 'Repete em dias úteis, a partir de amanhã · 2 vezes até jan/2027');
  assert.equal(T({ freq: 'semana', intervalo: 2, dias: [2] }, ['2026-12-08']), 'Repete a cada 2 semanas às terças, a partir de amanhã · 1 vez até dez/2026');
  assert.equal(T({ freq: 'mes' }, ['2026-12-08']), 'Repete todo mês no dia 8, a partir de amanhã · 1 vez até dez/2026');
  assert.equal(T({ freq: 'mes', ultimoDia: true, inicio: '2026-12-31' }, ['2026-12-31']), 'Repete todo mês no último dia, a partir de qui 31 dez · 1 vez até dez/2026');
  assert.equal(T({ freq: 'ano' }, ['2026-12-08']), 'Repete todo ano em 08/12, a partir de amanhã · 1 vez até dez/2026');
  // os dias da semana como se fala, de segunda a domingo, com o artigo de cada gênero
  const dias = (ds) => T({ freq: 'semana', dias: ds }, ['2026-12-10']).split(', a partir de ')[0];
  assert.equal(dias([4, 2]), 'Repete às terças e quintas');
  assert.equal(dias([1, 3, 5]), 'Repete às segundas, quartas e sextas');
  assert.equal(dias([5, 6]), 'Repete às sextas e aos sábados');
  assert.equal(dias([0, 6]), 'Repete aos sábados e domingos');
  assert.equal(dias([0, 2]), 'Repete às terças e aos domingos');
  assert.equal(dias([6]), 'Repete aos sábados');
  assert.equal(dias([1, 2, 3, 4, 5]), 'Repete de segunda a sexta');
  assert.equal(dias([0, 1, 2, 3, 4, 5, 6]), 'Repete todos os dias');
  // o começo: ontem, longe, outro ano; sem hoje (chamada antiga), a data curta
  assert.equal(T({ freq: 'dia' }, ['2026-12-06'], HOJE).includes('a partir de ontem ·'), true);
  assert.equal(T({ freq: 'dia' }, ['2026-12-20'], HOJE).includes('a partir de dom 20 dez ·'), true);
  assert.equal(T({ freq: 'dia' }, ['2027-01-05'], HOJE).includes('a partir de ter 5 jan 2027 ·'), true);
  assert.equal(N.textoSerieCriada(R({ freq: 'dia' }), ['2026-12-08']), 'Repete todo dia, a partir de ter 8 · 1 vez até dez/2026');
  // T0, rodada 1: o avulso feito (ou "não rolou", ou de dia passado) que ficou no dia dele, fora do padrão, é o registro
  // do que aconteceu, não a repetição: o começo e a conta vão do 1º dia do padrão depois dele
  const feito = N.editarOcorrencia([tar('p', { data: '2026-12-10', feito: true })], 'p', {},
    { modo: 'so', regra: N.regraDoFormulario({ tipo: 'semana', dias: [2], fim: { tipo: 'nunca' } }, '2026-12-10') }, sab, AGORA);
  const dsFeito = daSerie(feito.tarefas, feito.tarefas[0].serie.id).map((t) => t.data);
  assert.equal(dsFeito.length, 53);
  assert.equal(N.textoSerieCriada(feito.tarefas[0].serie.regra, dsFeito, sab), 'Repete às terças, a partir de ter 15 · 52 vezes até dez/2027');
  // no padrão, ele conta (é a 1ª da repetição), mesmo no passado
  assert.equal(T({ freq: 'semana', dias: [2] }, ['2026-12-08', '2026-12-15'], sab), 'Repete às terças, a partir de ter 8 dez · 2 vezes até dez/2026');
  // só ele (o término antes da próxima terça): ele mesmo
  assert.equal(T({ freq: 'semana', dias: [2], inicio: '2026-12-10' }, ['2026-12-10'], sab), 'Repete às terças, a partir de qui 10 dez · 1 vez até dez/2026');
  assert.equal(N.textoSerieCriada(null, ['2026-12-08'], HOJE), 'Salvo');
  assert.equal(N.textoSerieCriada(R({ freq: 'dia' }), [], HOJE), 'Salvo');
  assert.equal(N.regraPorExtenso(R({ freq: 'semana', dias: [4, 2] })), 'Repete toda semana (ter, qui)');
  assert.equal(N.regraPorExtenso(R({ freq: 'diasUteis', fim: { tipo: 'data', data: '2027-12-12' } })), 'Repete em dias úteis · até 12/12/2027');
  assert.equal(N.regraPorExtenso(R({ freq: 'mes', ultimoDia: true, fim: { tipo: 'vezes', n: 3 } })), 'Repete todo mês no último dia · 3 vezes');
  assert.equal(N.regraPorExtenso(R({ freq: 'ano' })), 'Repete todo ano em 08/12');
  assert.equal(N.regraPorExtenso(null), '');
});

// ---------- pergunta ----------
test('perguntaSerie: só pergunta numa ocorrência não solta com título, hora ou categoria mudados; regra mudada só "proximos"', () => {
  const l = cenario();
  const x = l.find((t) => t.data === '2026-12-15');
  assert.equal(N.perguntaSerie(l[0], { titulo: 'Outro' }, false), null); // avulso
  assert.equal(N.perguntaSerie(x, { titulo: 'Outro' }, false), 'ambos');
  assert.equal(N.perguntaSerie(x, { hora: '20:00' }, false), 'ambos');
  assert.equal(N.perguntaSerie(x, { cat: 'saude' }, false), 'ambos');
  assert.equal(N.perguntaSerie(x, { titulo: x.titulo }, false), null); // igual não conta
  assert.equal(N.perguntaSerie(x, { data: '2026-12-16' }, false), null); // mover é só dela
  assert.equal(N.perguntaSerie(x, { nota: 'oi', fotos: ['f1'], feito: true }, false), null);
  assert.equal(N.perguntaSerie(x, {}, true), 'proximos');
  const solta = Object.assign(plano(x), { serie: Object.assign(plano(x.serie), { solta: true }) });
  assert.equal(N.perguntaSerie(solta, { titulo: 'Outro' }, false), null);
  assert.equal(N.perguntaSerie(solta, {}, true), 'proximos');
});

// ---------- editarOcorrencia ----------
test('editarOcorrencia "so" com dia novo: só ela muda e fica solta; Desfazer devolve tudo igual', () => {
  const l = cenario();
  const x = l.find((t) => t.data === '2026-12-15');
  const r = N.editarOcorrencia(l, x.id, { data: '2026-12-16', nota: 'mudou' }, { modo: 'so' }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(y.data, '2026-12-16');
  assert.equal(y.serie.solta, true);
  assert.equal(r.tarefas.filter((t) => t !== y && t.data === '2026-12-16').length, 0);
  assert.equal(r.tarefas.length, l.length);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
  // regra mudada com "Só este" é ignorada
  const s = N.editarOcorrencia(l, x.id, { titulo: 'Só aqui' }, { modo: 'so', regra: R({ freq: 'dia' }) }, HOJE, AGORA);
  assert.equal(s.tarefas.length, l.length);
  assert.equal(s.tarefas.find((t) => t.id === x.id).serie.regra.freq, 'semana');
});

test('editarOcorrencia "proximos" com dia novo e a regra igual: os campos vão para as próximas, o dia só para ela', () => {
  const l = cenario();
  const x = l.find((t) => t.data === '2026-12-15');
  const r = N.editarOcorrencia(l, x.id, { titulo: 'Aula nova', hora: '20:00', data: '2026-12-16' }, { modo: 'proximos' }, HOJE, AGORA);
  const sid = x.serie.id;
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(y.data, '2026-12-16');
  assert.equal(y.serie.solta, true);
  assert.equal(y.serie.id, sid); // não abriu série nova: mover não muda a série
  assert.equal(y.titulo, 'Aula nova');
  for (const t of daSerie(r.tarefas, sid)) {
    if (t.data >= '2026-12-15') assert.deepEqual(plano([t.titulo, t.hora]), ['Aula nova', '20:00'], t.data);
    else assert.deepEqual(plano([t.titulo, t.hora]), ['Aula', '19:00'], t.data);
  }
  // as outras continuam nos dias do padrão (ter/qui): nenhuma em quarta além de X
  assert.deepEqual(plano(daSerie(r.tarefas, sid).filter((t) => N.deIso(t.data).getDay() === 3).map((t) => t.id)), [x.id]);
  assert.equal(r.tarefas.length, l.length);
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
});

test('editarOcorrencia "proximos" com regra nova: série nova a partir do dia de X; Desfazer exato', () => {
  const l = cenario();
  const x = l.find((t) => t.data === '2026-12-15');
  const regra = N.regraDoFormulario({ tipo: 'semana', dias: [3], fim: { tipo: 'nunca' } }, '2026-12-16');
  const r = N.editarOcorrencia(l, x.id, { data: '2026-12-16' }, { modo: 'proximos', regra }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.notEqual(y.serie.id, x.serie.id);
  assert.equal(y.data, '2026-12-16');
  assert.deepEqual(plano(daSerie(r.tarefas, y.serie.id).map((t) => N.deIso(t.data).getDay()).filter((d) => d !== 3)), []);
  assert.ok(daSerie(r.tarefas, x.serie.id).every((t) => t.data < '2026-12-15'));
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
});

test('editarOcorrencia "proximos" com regra null ("Não repete"): X vira avulso, futuras limpas saem, com dados ficam', () => {
  let l = cenario();
  const sid = l[1].serie.id;
  // uma futura com anotação, uma feita e uma solta
  l = l.map((t) => (t.data === '2026-12-22' ? Object.assign(plano(t), { nota: 'levar partitura' })
    : t.data === '2026-12-24' ? Object.assign(plano(t), { feito: true })
    : t.data === '2026-12-29' ? Object.assign(plano(t), { hora: '08:00', serie: Object.assign(plano(t.serie), { solta: true }) }) : t));
  const x = l.find((t) => t.data === '2026-12-15');
  const r = N.editarOcorrencia(l, x.id, { titulo: 'Última aula' }, { modo: 'proximos', regra: null }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(y.serie, undefined);
  assert.equal(y.titulo, 'Última aula');
  const membros = daSerie(r.tarefas, sid);
  assert.deepEqual(plano(membros.map((t) => t.data).sort()), ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24', '2026-12-29']);
  assert.deepEqual(plano(r.mantidas.slice().sort()), plano(membros.filter((t) => t.data >= '2026-12-15').map((t) => t.id).sort()));
  assert.ok(membros.every((t) => t.serie.regra.fim.tipo === 'data' && t.serie.regra.fim.data === '2026-12-14'));
  assert.ok(membros.filter((t) => t.data >= '2026-12-15').every((t) => t.serie.solta === true));
  assert.ok(r.removidas.every((t) => t.data > '2026-12-15' && !t.nota && !t.feito));
  // o completar não gera mais nada, nem meses depois
  assert.equal(N.completarSeries(r.tarefas, '2027-06-01', AGORA).acrescentadas, 0);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
  // na primeira ocorrência: a série inteira acaba (fica só o que tem dados)
  const p = l.find((t) => t.data === '2026-12-08');
  const r0 = N.editarOcorrencia(l, p.id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
  assert.equal(r0.tarefas.find((t) => t.id === p.id).serie, undefined);
  assert.deepEqual(plano(daSerie(r0.tarefas, sid).map((t) => t.data).sort()), ['2026-12-22', '2026-12-24', '2026-12-29']);
  assert.deepEqual(plano(N.desfazerSerie(r0.tarefas, r0.desfazer)), plano(l));
});

test('editarOcorrencia num avulso com regra: ele vira a 1ª da série, com o id, as fotos e o feito dele', () => {
  const l = [tar('a', { data: '2026-12-09', titulo: 'Torra', hora: '08:00', fotos: ['f1'], nota: 'lote 3', feito: true, criadoEm: 5 }), tar('b')];
  const regra = N.regraDoFormulario({ tipo: 'semana', dias: null, fim: { tipo: 'vezes', n: 4 } }, '2026-12-09');
  const r = N.editarOcorrencia(l, 'a', { hora: '09:00' }, { modo: 'so', regra }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === 'a');
  assert.equal(y.serie.indice, 0);
  assert.deepEqual(plano([y.hora, y.nota, y.feito, y.criadoEm]), ['09:00', 'lote 3', true, 5]);
  assert.deepEqual(plano(y.fotos), ['f1']);
  const membros = daSerie(r.tarefas, y.serie.id);
  assert.deepEqual(plano(membros.map((t) => t.data)), ['2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30']);
  assert.ok(membros.slice(1).every((t) => t.hora === '09:00' && t.titulo === 'Torra' && !t.feito && !t.fotos.length && t.nota === ''));
  semDuplicatas(r.tarefas);
  assert.equal(N.completarSeries(r.tarefas, '2027-03-01', AGORA).acrescentadas, 0); // 4 vezes
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
  // sem regra, é só editar (nada de série)
  const s = N.editarOcorrencia(l, 'a', { titulo: 'Torra 2' }, { modo: 'so' }, HOJE, AGORA);
  assert.equal(s.tarefas.find((t) => t.id === 'a').serie, undefined);
  assert.equal(s.tarefas.find((t) => t.id === 'a').titulo, 'Torra 2');
  assert.throws(() => N.editarOcorrencia(l, 'zz', {}, {}, HOJE, AGORA), /id/);
});

test('desfazerSerie tira o que o completar gerou na série nova depois da edição (virada com o aviso na tela)', () => {
  const l = N.criarSerie(base({ data: '2026-12-07' }), R({ freq: 'dia', inicio: '2026-12-07' }), HOJE, AGORA);
  const x = l.find((t) => t.data === '2026-12-10');
  const regra = N.regraDoFormulario({ tipo: 'dia', fim: { tipo: 'nunca' } }, '2026-12-10');
  regra.fim = { tipo: 'nunca' };
  const r = N.editarOcorrencia(l, x.id, { titulo: 'Novo' }, { modo: 'proximos', regra: Object.assign({}, regra, { freq: 'diasUteis' }) }, HOJE, AGORA);
  const depois = N.completarSeries(r.tarefas, '2026-12-08', AGORA); // virou o dia
  assert.ok(depois.acrescentadas > 0);
  const volta = N.desfazerSerie(depois.tarefas, r.desfazer);
  semDuplicatas(volta);
  assert.equal(volta.length, l.length);
  assert.deepEqual(plano(volta).map((t) => t.id).sort(), plano(l).map((t) => t.id).sort());
  // e o tornarSerie também
  const a = [tar('a', { data: '2026-12-07' })];
  const t = N.tornarSerie(a, 'a', {}, R({ freq: 'dia', inicio: '2026-12-07' }), HOJE, AGORA);
  const c = N.completarSeries(t.tarefas, '2026-12-09', AGORA);
  assert.deepEqual(plano(N.desfazerSerie(c.tarefas, t.desfazer)), plano(a));
});

// ---------- T4, rodada 1: o dia fixo de "Todo mês no dia N" e "Todo ano" (base) ----------
// Série "Todo mês no dia 9" desde 09/12 (e "Todo ano em 09/12"): a ocorrência de 09/01/2027 é editada.
const serieDia9 = (freq = 'mes', o = {}) => N.criarSerie(base({ data: '2026-12-09' }), Object.assign(R({ freq, inicio: '2026-12-09' }), o), HOJE, AGORA);

test('base: datasDaRegra, regraValida e descreverRegra seguem o dia da base a partir do início', () => {
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2027-01-10', base: '2026-12-09' }), '2027-04-30')),
    ['2027-01-10', '2027-02-09', '2027-03-09', '2027-04-09']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2027-01-08', base: '2026-12-09' }), '2027-02-28')),
    ['2027-01-08', '2027-01-09', '2027-02-09']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'mes', inicio: '2027-02-28', base: '2027-01-31' }), '2027-05-31')),
    ['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'ano', inicio: '2027-01-10', base: '2026-12-09' }), '2029-01-01')),
    ['2027-01-10', '2027-12-09', '2028-12-09']);
  assert.deepEqual(plano(N.datasDaRegra(R({ freq: 'ano', inicio: '2029-01-05', base: '2028-02-29' }), '2032-03-01')),
    ['2029-01-05', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
  assert.ok(N.regraValida(R({ freq: 'mes', base: '2026-12-09' })));
  assert.ok(N.regraValida(R({ freq: 'ano', base: '2026-12-09' })));
  for (const r of [R({ freq: 'semana', dias: [2], base: '2026-12-09' }), R({ freq: 'dia', base: '2026-12-09' }),
    R({ freq: 'mes', ultimoDia: true, base: '2026-12-09' }), R({ freq: 'mes', base: '2026-02-30' }), R({ freq: 'ano', base: null })]) {
    assert.equal(N.regraValida(r), false, JSON.stringify(r));
  }
  assert.equal(N.descreverRegra(R({ freq: 'mes', inicio: '2027-01-10', base: '2026-12-09' })), 'Todo mês no dia 9');
  assert.equal(N.descreverRegra(R({ freq: 'ano', inicio: '2027-01-10', base: '2026-12-09' })), 'Todo ano em 09/12');
});

test('mesmaRegra conta o dia fixo: "no dia 9" não é "no dia 10"; o início sozinho não conta', () => {
  assert.equal(N.mesmaRegra(R({ freq: 'mes', inicio: '2026-12-09' }), R({ freq: 'mes', inicio: '2027-01-10' })), false);
  assert.equal(N.mesmaRegra(R({ freq: 'mes', inicio: '2026-12-09' }), R({ freq: 'mes', inicio: '2027-01-09' })), true);
  assert.equal(N.mesmaRegra(R({ freq: 'mes', inicio: '2026-12-09' }), R({ freq: 'mes', inicio: '2027-01-10', base: '2026-12-09' })), true);
  assert.equal(N.mesmaRegra(R({ freq: 'ano', inicio: '2026-12-09' }), R({ freq: 'ano', inicio: '2027-12-09' })), true);
  assert.equal(N.mesmaRegra(R({ freq: 'ano', inicio: '2026-12-09' }), R({ freq: 'ano', inicio: '2027-01-10' })), false);
  assert.equal(N.mesmaRegra(R({ freq: 'mes', ultimoDia: true, inicio: '2026-12-09' }), R({ freq: 'mes', ultimoDia: true, inicio: '2027-01-10' })), true);
  assert.equal(N.mesmaRegra(R({ freq: 'semana', dias: [2], inicio: '2026-12-08' }), R({ freq: 'semana', dias: [2], inicio: '2026-12-15' })), true);
});

test('formulário na edição de "Todo mês no dia 9" com a data da folha em 10/01: os dois dias, e só o dia novo muda a regra', () => {
  const orig = serieDia9()[0].serie.regra;
  const f = N.formularioDaRegra(orig);
  assert.deepEqual(plano(f.ancora), { tipo: 'mes', data: '2026-12-09', usar: true });
  // a data da folha no dia da série: uma escolha só
  assert.deepEqual(plano(N.escolhasDoDia(f, '2027-01-09')), []);
  // fora do dia: o da série (marcado) e o da data
  assert.deepEqual(plano(N.escolhasDoDia(f, '2027-01-10')), [
    { rotulo: 'No dia 9', usar: true, marcado: true }, { rotulo: 'No dia 10', usar: false, marcado: false }]);
  const igual = N.regraDoFormulario(f, '2027-01-10');
  assert.equal(igual.base, '2026-12-09');
  assert.ok(N.mesmaRegra(igual, orig)); // mudar só a data é mover só esta
  assert.equal(N.descreverRegra(igual), 'Todo mês no dia 9');
  f.ancora.usar = false; // tocou "No dia 10"
  const nova = N.regraDoFormulario(f, '2027-01-10');
  assert.equal(nova.base, undefined);
  assert.equal(N.mesmaRegra(nova, orig), false);
  assert.equal(N.descreverRegra(nova), 'Todo mês no dia 10');
  assert.deepEqual(plano(N.escolhasDoDia(f, '2027-01-10').map((e) => e.marcado)), [false, true]);
  // "Todo ano" e de volta para "Todo mês": a escolha continua a mesma
  f.tipo = 'ano';
  assert.deepEqual(plano(N.escolhasDoDia(f, '2027-01-10')), []); // a âncora é do "Todo mês"
  assert.equal(N.descreverRegra(N.regraDoFormulario(f, '2027-01-10')), 'Todo ano em 10/01');
  f.tipo = 'mes';
  f.ancora.usar = true;
  assert.ok(N.mesmaRegra(N.regraDoFormulario(f, '2027-01-10'), orig));
  // "No último dia" não usa a âncora
  f.ultimoDia = true;
  assert.equal(N.regraDoFormulario(f, '2027-01-10').base, undefined);
  // na data do dia da série a base é desnecessária e sai
  f.ultimoDia = false;
  assert.equal(N.regraDoFormulario(f, '2027-02-09').base, undefined);
  // compromisso novo: sem âncora, segue a data
  assert.deepEqual(plano(N.escolhasDoDia(Object.assign(N.formularioVazio(), { tipo: 'mes' }), '2027-01-10')), []);
  // ida e volta de uma regra com base
  const comBase = R({ freq: 'mes', inicio: '2027-01-10', base: '2026-12-09', fim: { tipo: 'vezes', n: 5 } });
  const volta = N.regraDoFormulario(N.formularioDaRegra(comBase), comBase.inicio);
  assert.ok(N.mesmaRegra(volta, comBase));
  assert.equal(volta.base, '2026-12-09');
});

test('"Todo ano": a ocorrência com a data da folha noutro dia oferece "Em 09/12" e "Em 10/01"', () => {
  const orig = serieDia9('ano')[0].serie.regra;
  const f = N.formularioDaRegra(orig);
  assert.deepEqual(plano(N.escolhasDoDia(f, '2027-01-10').map((e) => e.rotulo)), ['Em 09/12', 'Em 10/01']);
  assert.ok(N.mesmaRegra(N.regraDoFormulario(f, '2027-01-10'), orig));
  f.ancora.usar = false;
  assert.equal(N.mesmaRegra(N.regraDoFormulario(f, '2027-01-10'), orig), false);
  assert.equal(N.descreverRegra(N.regraDoFormulario(f, '2027-01-10')), 'Todo ano em 10/01');
});

test('editarOcorrencia na série "Todo mês no dia 9": mover é só esta; o dia novo muda a série deste em diante', () => {
  const l = serieDia9();
  const sid = l[0].serie.id;
  const x = l.find((t) => t.data === '2027-01-09');
  const f = N.formularioDaRegra(x.serie.regra);
  // só a data: "Só este", a série fica no dia 9
  const mv = N.editarOcorrencia(l, x.id, { data: '2027-01-10' }, { modo: 'so' }, HOJE, AGORA);
  assert.equal(mv.tarefas.find((t) => t.id === x.id).serie.solta, true);
  assert.ok(daSerie(mv.tarefas, sid).filter((t) => t.id !== x.id).every((t) => N.deIso(t.data).getDate() === 9));
  // "No dia 10" (Este e os próximos): série nova no dia 10 a partir de 10/01; as de antes ficam no dia 9
  f.ancora.usar = false;
  const regra = N.regraDoFormulario(f, '2027-01-10');
  const r = N.editarOcorrencia(l, x.id, { data: '2027-01-10' }, { modo: 'proximos', regra }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.notEqual(y.serie.id, sid);
  assert.equal(N.descreverRegra(y.serie.regra), 'Todo mês no dia 10');
  assert.ok(daSerie(r.tarefas, y.serie.id).every((t) => N.deIso(t.data).getDate() === 10));
  assert.deepEqual(plano(daSerie(r.tarefas, sid).map((t) => t.data)), ['2026-12-09']);
  semDuplicatas(r.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(l));
  // a data em 10/01, o dia 9 mantido e o término mudado: a série nova continua no dia 9
  f.ancora.usar = true;
  f.fim = { tipo: 'vezes', data: null, n: 4 };
  const r2 = N.editarOcorrencia(l, x.id, { data: '2027-01-10' }, { modo: 'proximos', regra: N.regraDoFormulario(f, '2027-01-10') }, HOJE, AGORA);
  const y2 = r2.tarefas.find((t) => t.id === x.id);
  assert.equal(N.descreverRegra(y2.serie.regra), 'Todo mês no dia 9 · 4 vezes');
  assert.deepEqual(plano(daSerie(r2.tarefas, y2.serie.id).map((t) => t.data)), ['2027-01-10', '2027-02-09', '2027-03-09', '2027-04-09']);
  semDuplicatas(r2.tarefas);
  assert.deepEqual(plano(N.desfazerSerie(r2.tarefas, r2.desfazer)), plano(l));
  // o completar respeita a base (meses depois, nada fora do dia 9)
  const c = N.completarSeries(r.tarefas, '2027-06-01', AGORA);
  assert.ok(daSerie(c.tarefas, y.serie.id).every((t) => N.deIso(t.data).getDate() === 10));
});

test('"Todo mês no dia 31": mudar o término na ocorrência de fevereiro (28) não muda o dia da série', () => {
  const l = N.criarSerie(base({ data: '2027-01-31' }), R({ freq: 'mes', inicio: '2027-01-31' }), HOJE, AGORA);
  const x = l.find((t) => t.data === '2027-02-28');
  const f = N.formularioDaRegra(x.serie.regra);
  assert.deepEqual(plano(N.escolhasDoDia(f, x.data).map((e) => e.rotulo)), ['No dia 31', 'No dia 28']);
  f.fim = { tipo: 'data', data: '2027-06-30', n: 10 };
  const regra = N.regraDoFormulario(f, x.data);
  const r = N.editarOcorrencia(l, x.id, {}, { modo: 'proximos', regra }, HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.deepEqual(plano(daSerie(r.tarefas, y.serie.id).map((t) => t.data)), ['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']);
  assert.equal(N.descreverRegra(y.serie.regra), 'Todo mês no dia 31 · até 30/06/2027');
});

test('criarSerie tira a base que não muda nada; editarSerie sem regra leva o dia fixo junto com X (como na semana)', () => {
  const l = N.criarSerie(base({ data: '2026-12-09' }), R({ freq: 'mes', inicio: '2026-12-09', base: '2025-03-09' }), HOJE, AGORA);
  assert.equal(l[0].serie.regra.base, undefined);
  const x = l.find((t) => t.data === '2027-01-09');
  const r = N.editarSerie(l, x.id, { data: '2027-01-10' }, 'proximos', HOJE, AGORA);
  const y = r.tarefas.find((t) => t.id === x.id);
  assert.equal(y.serie.regra.base, undefined);
  assert.equal(N.descreverRegra(y.serie.regra), 'Todo mês no dia 10');
});
