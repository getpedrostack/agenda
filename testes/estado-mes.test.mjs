// U18 (Onda 4): o Mês com estado. Cada ponto diz o estado do compromisso (pontosDia: `estados`): o pendente, inclusive o atrasado, é a bolinha cheia; o feito, o anel na cor da categoria; o "não rolou",
// o anel cinza. O nome falado do dia (falaDoDia) diz o dia por extenso, quantos compromissos, quantos feitos e quantos
// atrasados ("Quarta, 16 de dezembro: 3 compromissos, 1 feito, 2 atrasados"), e o feriado (P9). As medidas de
// contraste dos anéis ficam em testes/tema.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-18'; // sexta
let k = 0;
const t = (id, data, extra = {}) => Object.assign({ id, titulo: id, data, hora: null, cat: 'pessoal', feito: false, criadoEm: k++ }, extra);
const CATS = [{ id: 'pessoal', nome: 'P', cor: '#111111' }, { id: 'forro', nome: 'F', cor: '#222222' }];

// ---------- os pontos ----------
test('pontosDia: o estado de cada ponto, na ordem do dia: pendente, atrasado (também pendente), feito e não rolou', () => {
  const dia = '2026-12-16';
  const ts = [
    t('atr', dia, { hora: '19:00' }),                             // de dia passado e em aberto: atrasado
    t('fe', dia, { hora: '07:00', cat: 'forro', feito: true }),
    t('nr', dia, { hora: '10:00', estado: 'naoRolou' }),
  ];
  assert.equal(N.ehAtrasado(ts[0], HOJE), true);
  assert.deepEqual(plano(N.pontosDia(ts, dia, CATS)), { cores: ['#222222', '#111111', '#111111'], mais: false, estados: ['feito', 'naoRolou', 'aberto'] });
  // no futuro e hoje, o em aberto é só pendente (a mesma bolinha)
  assert.deepEqual(plano(N.pontosDia([t('a', HOJE), t('b', HOJE, { feito: true })], HOJE, CATS).estados), ['aberto', 'feito']);
  // "feito" ganha de um "não rolou" que sobrou no dado (estadoDe)
  assert.deepEqual(plano(N.pontosDia([t('x', HOJE, { feito: true, estado: 'naoRolou' })], HOJE, CATS).estados), ['feito']);
});

test('pontosDia: com mais de 3, mostra 3 e o "+"; os estados acompanham as cores', () => {
  const dia = '2026-12-20';
  const ts = ['a', 'b', 'c', 'd', 'e'].map((id, i) => t(id, dia, { hora: '0' + (i + 1) + ':00', feito: i % 2 === 0, cat: i < 2 ? 'forro' : 'pessoal' }));
  const m = plano(N.pontosDia(ts, dia, CATS));
  assert.deepEqual(m, { cores: ['#222222', '#222222', '#111111'], mais: true, estados: ['feito', 'aberto', 'feito'] });
  assert.equal(m.estados.length, m.cores.length);
  // sem nada
  assert.deepEqual(plano(N.pontosDia([], dia, CATS)), { cores: [], mais: false, estados: [] });
  // a lista recebida não muda de ordem
  assert.deepEqual(ts.map((x) => x.id), ['a', 'b', 'c', 'd', 'e']);
});

test('pontosDia: só os compromissos do dia pedido', () => {
  const ts = [t('a', '2026-12-16'), t('b', '2026-12-17', { feito: true }), t('c', '2026-12-16', { estado: 'naoRolou' })];
  assert.deepEqual(plano(N.pontosDia(ts, '2026-12-16', CATS).estados), ['aberto', 'naoRolou']);
});

// ---------- o nome falado do dia ----------
test('falaDoDia: o exemplo do requisito, "Quarta, 16 de dezembro: 3 compromissos, 1 feito, 2 atrasados"', () => {
  const dia = '2026-12-16';
  const ts = [t('a', dia, { feito: true, hora: '07:00' }), t('b', dia, { hora: '10:00' }), t('c', dia)];
  assert.equal(N.falaDoDia(dia, ts, HOJE), 'Quarta, 16 de dezembro: 3 compromissos, 1 feito, 2 atrasados');
});

test('falaDoDia: singular e plural, nenhum, e só o que há (feitos, atrasados e não rolou)', () => {
  const dia = '2026-12-16';
  assert.equal(N.falaDoDia(dia, [], HOJE), 'Quarta, 16 de dezembro: nenhum compromisso');
  assert.equal(N.falaDoDia(dia, [t('a', dia)], HOJE), 'Quarta, 16 de dezembro: 1 compromisso, 1 atrasado');
  assert.equal(N.falaDoDia(dia, [t('a', dia, { feito: true }), t('b', dia, { feito: true })], HOJE), 'Quarta, 16 de dezembro: 2 compromissos, 2 feitos');
  assert.equal(N.falaDoDia(dia, [t('a', dia, { estado: 'naoRolou' })], HOJE), 'Quarta, 16 de dezembro: 1 compromisso, 1 não rolou');
  assert.equal(N.falaDoDia(dia, [t('a', dia, { feito: true }), t('b', dia, { estado: 'naoRolou' }), t('c', dia)], HOJE),
    'Quarta, 16 de dezembro: 3 compromissos, 1 feito, 1 atrasado, 1 não rolou');
  // hoje e o futuro em aberto não são atrasados
  assert.equal(N.falaDoDia(HOJE, [t('a', HOJE), t('b', HOJE, { feito: true })], HOJE), 'Sexta, 18 de dezembro: 2 compromissos, 1 feito');
  assert.equal(N.falaDoDia('2026-12-23', [t('a', '2026-12-23')], HOJE), 'Quarta, 23 de dezembro: 1 compromisso');
});

test('falaDoDia: a Semana diz "hoje" logo depois da data; conta só os do dia, fora da lixeira', () => {
  const ts = [t('a', HOJE), t('b', '2026-12-17'), t('lix', HOJE, { apagadoEm: 1765000000000 }), null, 'x'];
  assert.equal(N.falaDoDia(HOJE, ts, HOJE, { hoje: true }), 'Sexta, 18 de dezembro, hoje: 1 compromisso');
  assert.equal(N.falaDoDia(HOJE, undefined, HOJE), 'Sexta, 18 de dezembro: nenhum compromisso');
});

test('falaDoDia: o feriado e a data da festa entram depois da data, e não contam como compromisso (P9)', () => {
  assert.equal(N.falaDoDia('2026-12-25', [t('a', '2026-12-25', { hora: '20:00' })], HOJE), 'Sexta, 25 de dezembro, Natal, feriado: 1 compromisso');
  assert.equal(N.falaDoDia('2026-12-25', [], HOJE), 'Sexta, 25 de dezembro, Natal, feriado: nenhum compromisso');
  // v26: num ano que não é o de hoje, a frase diz o ano. Nos calendários, 22 de dezembro de 2026 e de 2027 soavam iguais.
  assert.equal(N.falaDoDia('2027-02-08', [], HOJE, { hoje: true }), 'Segunda, 8 de fevereiro de 2027, hoje, Carnaval, ponto facultativo: nenhum compromisso');
  assert.equal(N.falaDoDia('2027-06-13', [], HOJE), 'Domingo, 13 de junho de 2027, Santo Antônio: nenhum compromisso');
});

// ---------- a tela ----------
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];
test('a tela usa o núcleo: a célula do Mês e o dia da Semana falam por falaDoDia, e os pontos vêm dos estados (anel .vazado e .vazado.nr)', () => {
  // v26: no Mês e nos calendários o dia de hoje diz "hoje" do mesmo jeito que na Semana (antes, só o aria-current, que nem todo leitor fala)
  // v53: as telas passam todas por uma função só (falaDoDia, na tela), que diz ao núcleo quem é da rotina; nenhuma fala o dia por conta própria
  assert.match(UI, /const falaDoDia = \(iso, tarefas, hoje = diaAtual\) => Nucleo\.falaDoDia\(iso, tarefas, hoje, \{ hoje: iso === hoje, rotina: ehRotina \}\);/);
  assert.equal(UI.match(/Nucleo\.falaDoDia\(/g).length, 1);
  assert.match(UI, /b\.setAttribute\('aria-label', falaDoDia\(c\.data, doDia\)\)/); // a célula do Mês
  assert.match(UI, /b\.setAttribute\('aria-label', falaDoDia\(c\.data, doDia, hoje\)\)/); // o calendário das folhas, com o hoje do relógio
  assert.match(UI, /col\.setAttribute\('aria-label', falaDoDia\(dia\.data, dia\.tarefas\)\)/); // o dia da Semana
  assert.match(UI, /\[e === 'feito' \? 'vazado' : e === 'naoRolou' \? 'vazado nr' : '', p\.daRotina && p\.daRotina\[i\] \? 'rot' : ''\]/);
  assert.doesNotMatch(UI, /function rotuloCelula/);
});
