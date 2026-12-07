import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-07';
let seq = 0;
const t = (data, hora, titulo = 'x', extra = {}) => Object.assign({ id: 'id' + (++seq), titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: seq }, extra);
const CATS = N.CATS_PADRAO;

// ---- U2: horas frequentes ----
test('horasFrequentes: sem histórico, o padrão 08:00 · 15:00 · 19:00', () => {
  assert.deepEqual(plano(N.horasFrequentes([], HOJE, 3)), ['08:00', '15:00', '19:00']);
});

test('horasFrequentes: só entram horas usadas 2 ou mais vezes; o resto vem do padrão, em ordem crescente', () => {
  const ts = [t('2026-12-01', '07:00'), t('2026-12-02', '07:00'), t('2026-12-03', '21:00'), t('2026-12-04', '21:00'), t('2026-12-05', '10:30')];
  assert.deepEqual(plano(N.horasFrequentes(ts, HOJE, 3)), ['07:00', '08:00', '21:00']);
});

test('horasFrequentes: as mais usadas ganham; empate vai para a hora menor; padrão não repete', () => {
  const ts = [];
  for (let i = 0; i < 5; i++) ts.push(t('2026-11-1' + i, '19:00'));
  for (let i = 0; i < 3; i++) ts.push(t('2026-11-2' + i, '21:00'));
  for (let i = 0; i < 3; i++) ts.push(t('2026-10-2' + i, '07:00'));
  for (let i = 0; i < 3; i++) ts.push(t('2026-10-1' + i, '09:00'));
  // 19:00 (5), depois empate 07:00/09:00/21:00 (3): ficam 07:00 e 09:00
  assert.deepEqual(plano(N.horasFrequentes(ts, HOJE, 3)), ['07:00', '09:00', '19:00']);
  // 19:00 já é frequente: o padrão completa com 08:00 e 15:00, sem repetir 19:00
  assert.deepEqual(plano(N.horasFrequentes(ts.slice(0, 5), HOJE, 3)), ['08:00', '15:00', '19:00']);
  // frequente que coincide com o padrão: o próximo padrão (21:00) entra
  const ts2 = [t('2026-12-01', '08:00'), t('2026-12-02', '08:00'), t('2026-12-03', '06:00'), t('2026-12-04', '06:00')];
  assert.deepEqual(plano(N.horasFrequentes(ts2, HOJE, 3)), ['06:00', '08:00', '15:00']);
});

test('horasFrequentes: janela de 120 dias por t.data (o dia 120 entra, o 121 não); futuro conta', () => {
  const ts = [t('2026-08-09', '06:30'), t('2026-08-09', '06:30'), // 120 dias antes de 07/12
    t('2026-08-08', '05:00'), t('2026-08-08', '05:00'),            // 121 dias: fora
    t('2027-01-10', '22:00'), t('2027-01-17', '22:00')];           // futuro: dentro
  assert.deepEqual(plano(N.horasFrequentes(ts, HOJE, 3)), ['06:30', '08:00', '22:00']);
});

test('horasFrequentes: compromissos sem hora ou com hora estranha não contam', () => {
  const ts = [t('2026-12-01', null), t('2026-12-02', null), t('2026-12-03', ''), t('2026-12-04', ''), t('2026-12-05', 7), t('2026-12-06', 7), t('2026-12-06', '9:00'), t('2026-12-06', '9:00')];
  assert.deepEqual(plano(N.horasFrequentes(ts, HOJE, 3)), ['08:00', '15:00', '19:00']);
});

// ---- U3: sugestões da rotina ----
test('sugerirTitulos: menos de 2 letras, nada', () => {
  const ts = [t('2026-12-01', '19:00', 'Ensaio com o trio', { cat: 'forro' })];
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'E', 3, CATS)), []);
  assert.deepEqual(plano(N.sugerirTitulos(ts, '  ', 3, CATS)), []);
});

test('sugerirTitulos: ignora acento e maiúscula e casa com o começo de qualquer palavra', () => {
  const ts = [t('2026-12-01', '07:00', 'Torra lote Catuaí', { cat: 'torrefacao' }), t('2026-12-02', null, 'Educação física')];
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'cat', 3, CATS)), [{ titulo: 'Torra lote Catuaí', cat: 'torrefacao', hora: '07:00' }]);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'CATU', 3, CATS)).map((s) => s.titulo), ['Torra lote Catuaí']);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'educa', 3, CATS)).map((s) => s.titulo), ['Educação física']);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'fis', 3, CATS)).map((s) => s.titulo), ['Educação física']);
  // meio de palavra não casa ("atu" está dentro de "Catuaí")
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'atu', 3, CATS)), []);
});

test('sugerirTitulos: mais recente primeiro, sem repetir título, no máximo n', () => {
  const ts = [
    t('2026-11-01', '19:00', 'Ensaio com o trio', { cat: 'forro' }),
    t('2026-12-05', '08:30', 'Encontro na torrefação', { cat: 'torrefacao' }),
    t('2026-11-20', '19:00', 'ensaio  com o Trio', { cat: 'forro' }),
    t('2026-10-01', null, 'Entrega café'),
    t('2026-09-01', null, 'Enxoval'),
  ];
  const s = plano(N.sugerirTitulos(ts, 'en', 3, CATS));
  assert.deepEqual(s.map((x) => x.titulo), ['Encontro na torrefação', 'ensaio  com o Trio', 'Entrega café']);
});

test('sugerirTitulos: hora mais comum do título (empate: a mais recente) e sem hora também vale', () => {
  const ts = [
    t('2026-12-01', '19:00', 'Ensaio', { cat: 'forro' }),
    t('2026-11-24', '19:00', 'Ensaio', { cat: 'forro' }),
    t('2026-12-06', '20:00', 'Ensaio', { cat: 'forro' }),
    t('2026-12-03', '09:00', 'Dentista', { cat: 'saude' }),
    t('2026-11-03', '10:00', 'Dentista', { cat: 'saude' }),
    t('2026-12-02', null, 'Feira'), t('2026-11-02', null, 'Feira'), t('2026-10-02', '06:00', 'Feira'),
  ];
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'ens', 3, CATS)), [{ titulo: 'Ensaio', cat: 'forro', hora: '19:00' }]);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'den', 3, CATS)), [{ titulo: 'Dentista', cat: 'saude', hora: '09:00' }]);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'fei', 3, CATS)), [{ titulo: 'Feira', cat: 'pessoal', hora: null }]);
});

test('sugerirTitulos: categoria que não existe mais é descartada (vale a mais recente que existe, ou null)', () => {
  const ts = [
    t('2026-12-05', '07:00', 'Torra', { cat: 'apagada' }),
    t('2026-12-01', '07:00', 'Torra', { cat: 'torrefacao' }),
    t('2026-12-04', null, 'Treino', { cat: 'sumiu' }),
  ];
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'tor', 3, CATS)), [{ titulo: 'Torra', cat: 'torrefacao', hora: '07:00' }]);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'tre', 3, CATS)), [{ titulo: 'Treino', cat: null, hora: null }]);
});

test('sugerirTitulos: texto igual a um título já usado esconde as sugestões', () => {
  const ts = [t('2026-12-01', '19:00', 'Ensaio', { cat: 'forro' }), t('2026-12-02', '19:00', 'Ensaio geral', { cat: 'forro' })];
  assert.equal(N.sugerirTitulos(ts, 'ensaio', 3, CATS).length, 0);
  assert.equal(N.sugerirTitulos(ts, 'Ensaio ', 3, CATS).length, 0);
  assert.equal(N.sugerirTitulos(ts, 'ensai', 3, CATS).length, 2);
});

// ---- U26: gravação que falha não deixa fantasma ----
test('aplicarOuDesfazer: novo gravado fica na lista; novo que não gravou sai', () => {
  const lista = [t('2026-12-01', null, 'A')];
  const nova = t('2026-12-02', '10:00', 'Novo');
  const r1 = N.aplicarOuDesfazer(lista, { nova }, () => true);
  assert.equal(r1.ok, true);
  assert.equal(lista.length, 2);
  const outra = t('2026-12-03', null, 'Fantasma');
  const r2 = N.aplicarOuDesfazer(lista, { nova: outra }, () => false);
  assert.equal(r2.ok, false);
  assert.deepEqual(lista.map((x) => x.titulo), ['A', 'Novo']);
});

test('aplicarOuDesfazer: edição que não gravou volta inteira (inclusive campos que não existiam)', () => {
  const orig = t('2026-12-01', null, 'A', { nota: 'n' });
  const lista = [orig];
  const antesJson = JSON.stringify(orig);
  let vista = null;
  const r = N.aplicarOuDesfazer(lista, { id: orig.id, campos: { titulo: 'B', hora: '09:00', fotos: ['f1'], feito: true } }, () => { vista = Object.assign({}, lista[0]); return false; });
  assert.equal(r.ok, false);
  assert.equal(vista.titulo, 'B'); // durante a gravação, a lista já tinha a mudança
  assert.equal(JSON.stringify(lista[0]), antesJson);
  assert.equal(lista[0], orig); // o mesmo objeto
  assert.equal('fotos' in lista[0], false);
});

test('aplicarOuDesfazer: edição gravada devolve a cópia de antes; gravar que lança desfaz e repassa o erro', () => {
  const orig = t('2026-12-01', null, 'A', { fotos: ['f1', 'f2'] });
  const lista = [orig];
  const r = N.aplicarOuDesfazer(lista, { id: orig.id, campos: { fotos: ['f2'] } }, () => true);
  assert.equal(r.ok, true);
  assert.deepEqual(plano(r.antes.fotos), ['f1', 'f2']);
  assert.deepEqual(plano(lista[0].fotos), ['f2']);
  assert.throws(() => N.aplicarOuDesfazer(lista, { id: orig.id, campos: { titulo: 'Z' } }, () => { throw new Error('cota'); }), /cota/);
  assert.equal(lista[0].titulo, 'A');
  const nova = t('2026-12-09', null, 'N');
  assert.throws(() => N.aplicarOuDesfazer(lista, { nova }, () => { throw new Error('cota'); }), /cota/);
  assert.equal(lista.length, 1);
  // retorno que não é exatamente true conta como falha
  N.aplicarOuDesfazer(lista, { nova: t('2026-12-09', null, 'M') }, () => undefined);
  assert.equal(lista.length, 1);
  // id que sumiu: nada muda
  assert.equal(N.aplicarOuDesfazer(lista, { id: 'nao-existe', campos: { titulo: 'Q' } }, () => true).ok, false);
});

// ---- U28: folha com algo que se perderia ----
const novo = { id: null, titulo: '', nota: '', data: HOJE, hora: null, cat: 'pessoal', feito: false, fotos: [] };
test('folhaSuja: compromisso novo só conta título, anotação ou fotos', () => {
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo)), false);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { titulo: '   ' })), false);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { data: '2026-12-08', hora: '19:00', cat: 'forro' })), false);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { titulo: 'Ensaio' })), true);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { nota: ' lembrar ' })), true);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { nota: '  \n ' })), false);
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { fotos: ['f1'] })), true);
});

test('folhaSuja: edição compara título aparado, nota normalizada, data, hora, categoria, feito e fotos', () => {
  const ed = { id: 'a1', titulo: 'Dentista', nota: 'levar exame', data: HOJE, hora: '08:30', cat: 'saude', feito: false, fotos: ['f1', 'f2'] };
  const igual = (m) => Object.assign({}, ed, m);
  assert.equal(N.folhaSuja(ed, igual({})), false);
  assert.equal(N.folhaSuja(ed, igual({ titulo: ' Dentista  ', nota: 'levar exame\n' })), false);
  assert.equal(N.folhaSuja(ed, igual({ titulo: 'Dentista 2' })), true);
  assert.equal(N.folhaSuja(ed, igual({ nota: 'outra' })), true);
  assert.equal(N.folhaSuja(ed, igual({ data: '2026-12-08' })), true);
  assert.equal(N.folhaSuja(ed, igual({ hora: null })), true);
  assert.equal(N.folhaSuja(igual({ hora: undefined }), igual({ hora: null })), false);
  assert.equal(N.folhaSuja(ed, igual({ cat: 'forro' })), true);
  assert.equal(N.folhaSuja(ed, igual({ feito: true })), true);
  assert.equal(N.folhaSuja(ed, igual({ fotos: ['f2', 'f1'] })), true);
  assert.equal(N.folhaSuja(ed, igual({ fotos: ['f1'] })), true);
  assert.equal(N.folhaSuja(ed, igual({ fotos: ['f1', 'f2', 'f3'] })), true);
});
