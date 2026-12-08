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

test('textoSerieCriada e regraPorExtenso', () => {
  const lista = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  assert.equal(N.textoSerieCriada(lista[0].serie.regra, lista.map((t) => t.data)), 'Repete toda semana · ' + lista.length + ' vezes até dez/2027');
  assert.equal(N.textoSerieCriada(R({ freq: 'dia' }), ['2026-12-08']), 'Repete todo dia · 1 vez até dez/2026');
  assert.equal(N.textoSerieCriada(R({ freq: 'diasUteis' }), ['2026-12-08', '2027-01-04']), 'Repete em dias úteis · 2 vezes até jan/2027');
  assert.equal(N.textoSerieCriada(R({ freq: 'semana', intervalo: 2, dias: [2] }), ['2026-12-08']), 'Repete a cada 2 semanas · 1 vez até dez/2026');
  assert.equal(N.textoSerieCriada(R({ freq: 'mes' }), ['2026-12-08']).startsWith('Repete todo mês'), true);
  assert.equal(N.textoSerieCriada(R({ freq: 'ano' }), ['2026-12-08']).startsWith('Repete todo ano'), true);
  assert.equal(N.regraPorExtenso(R({ freq: 'semana', dias: [4, 2] })), 'Repete toda semana (ter, qui)');
  assert.equal(N.regraPorExtenso(R({ freq: 'diasUteis', fim: { tipo: 'data', data: '2027-12-12' } })), 'Repete em dias úteis, até 12/12/2027');
  assert.equal(N.regraPorExtenso(R({ freq: 'mes', ultimoDia: true, fim: { tipo: 'vezes', n: 3 } })), 'Repete todo mês no último dia, 3 vezes');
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
