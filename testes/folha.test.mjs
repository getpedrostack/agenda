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
    t('2027-01-10', '22:00'), t('2027-01-17', '22:00')];           // futuro: dentro (lançados)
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

// ---- Salvar da edição grava só o que a folha mudou (um Desfazer com a folha aberta não é refeito) ----
test('camposMudados: nada mexido devolve vazio, mesmo com espaços no título e quebra no fim da nota', () => {
  const ed = { id: 'a1', titulo: 'Dentista', nota: 'levar exame', data: HOJE, hora: '08:30', cat: 'saude', feito: true, fotos: ['f1'] };
  assert.deepEqual(plano(N.camposMudados(ed, Object.assign({}, ed))), {});
  assert.deepEqual(plano(N.camposMudados(ed, Object.assign({}, ed, { titulo: ' Dentista ', nota: 'levar exame\n' }))), {});
  assert.deepEqual(plano(N.camposMudados(Object.assign({}, ed, { hora: undefined }), Object.assign({}, ed, { hora: null }))), {});
});

test('camposMudados: devolve só os campos mexidos, já normalizados', () => {
  const ed = { id: 'a1', titulo: 'Dentista', nota: '', data: HOJE, hora: null, cat: 'saude', feito: false, fotos: ['f1'] };
  const m = N.camposMudados(ed, Object.assign({}, ed, { titulo: '  Dentista às 9 ', nota: 'exame  ', hora: '09:00' }));
  assert.deepEqual(plano(m), { titulo: 'Dentista às 9', nota: N.normalizarNota('exame  '), hora: '09:00' });
  assert.deepEqual(plano(N.camposMudados(ed, Object.assign({}, ed, { feito: true }))), { feito: true });
  assert.deepEqual(plano(N.camposMudados(ed, Object.assign({}, ed, { data: '2026-12-14', cat: 'forro' }))), { data: '2026-12-14', cat: 'forro' });
  assert.deepEqual(plano(N.camposMudados(ed, Object.assign({}, ed, { fotos: ['f1', 'f2'] }))), { fotos: ['f1', 'f2'] });
  assert.deepEqual(plano(N.camposMudados(Object.assign({}, ed, { hora: '08:00' }), Object.assign({}, ed, { hora: '' }))), { hora: null });
});

test('camposMudados + aplicarOuDesfazer: Desfazer depois de abrir a folha sobrevive a um Salvar que só mexeu na nota', () => {
  // A folha abriu com feito=true (marcado na ficha); o Desfazer pôs feito=false no compromisso; a folha só mudou a nota.
  const aoAbrir = { id: 'b1', titulo: 'Baile', nota: '', data: HOJE, hora: '21:00', cat: 'forro', feito: true, fotos: [] };
  const lista = [Object.assign({}, aoAbrir, { feito: false, criadoEm: 1 })];
  const campos = N.camposMudados(aoAbrir, Object.assign({}, aoAbrir, { nota: 'levar zabumba' }));
  const r = N.aplicarOuDesfazer(lista, { id: 'b1', campos }, () => true);
  assert.equal(r.ok, true);
  assert.equal(lista[0].feito, false);
  assert.equal(lista[0].nota, 'levar zabumba');
});

// ---- revisão final da onda 2: as ocorrências futuras de uma série não são lançamentos ----
test('horasFrequentes: as horas reais de lançar não somem com uma série diária e uma semanal (final-rev/integ.mjs)', () => {
  const hoje = '2026-12-08', agora = new Date(2026, 11, 8, 10);
  const ts = [];
  for (let d = -100; d < 0; d += 10) {
    ts.push(N.novaTarefa({ titulo: 'Torra ' + d, data: N.somaDias(hoje, d), hora: '15:00', cat: 'torrefacao' }, agora));
    ts.push(N.novaTarefa({ titulo: 'Ensaio', data: N.somaDias(hoje, d + 1), hora: '19:00', cat: 'forro' }, agora));
    ts.push(N.novaTarefa({ titulo: 'Reunião', data: N.somaDias(hoje, d + 2), hora: '10:00', cat: 'pessoal' }, agora));
  }
  assert.deepEqual(plano(N.horasFrequentes(ts, hoje, 3)), ['10:00', '15:00', '19:00']);
  const diaria = N.criarSerie({ titulo: 'Remédio', data: hoje, hora: '08:00', cat: 'saude' }, { freq: 'dia', intervalo: 1, inicio: hoje, fim: { tipo: 'nunca' } }, hoje, agora);
  const semanal = N.criarSerie({ titulo: 'Academia', data: hoje, hora: '06:30', cat: 'saude' }, { freq: 'semana', intervalo: 1, dias: [1, 3, 5], inicio: hoje, fim: { tipo: 'nunca' } }, hoje, agora);
  assert.deepEqual(plano(N.horasFrequentes(ts.concat(diaria, semanal), hoje, 3)), ['10:00', '15:00', '19:00']);
});

test('horasFrequentes: cada série conta uma vez só (pela ocorrência mais recente até hoje), mesmo com um mês de passado', () => {
  const ini = N.somaDias(HOJE, -40);
  const serie = N.criarSerie({ titulo: 'Remédio', data: ini, hora: '08:00', cat: 'saude' }, { freq: 'dia', intervalo: 1, inicio: ini, fim: { tipo: 'nunca' } }, ini, new Date(2026, 9, 28, 8));
  const outra = N.criarSerie({ titulo: 'Remédio da noite', data: ini, hora: '08:00', cat: 'saude' }, { freq: 'dia', intervalo: 1, inicio: ini, fim: { tipo: 'nunca' } }, ini, new Date(2026, 9, 28, 8));
  const lancados = [t('2026-12-01', '21:00'), t('2026-12-02', '21:00')];
  // uma série: 08:00 conta 1 (não chega a 2); duas séries com a mesma hora: 08:00 conta 2
  assert.deepEqual(plano(N.horasFrequentes(lancados.concat(serie), HOJE, 3)), ['08:00', '15:00', '21:00']);
  assert.deepEqual(plano(N.horasFrequentes(lancados.concat(serie), HOJE, 1)), ['21:00']);
  assert.deepEqual(plano(N.horasFrequentes(lancados.concat(serie, outra), HOJE, 2)), ['08:00', '21:00']);
});

test('sugerirTitulos com hoje: o futuro não conta e uma série conta uma vez, com a hora dos lançamentos de verdade', () => {
  const hoje = '2026-12-08', agora = new Date(2026, 11, 8, 10);
  const ts = [N.novaTarefa({ titulo: 'Reunião', data: '2026-12-01', hora: '10:00', cat: 'pessoal' }, agora),
    N.novaTarefa({ titulo: 'Reunião', data: '2026-11-20', hora: '10:00', cat: 'pessoal' }, agora)];
  const diaria = N.criarSerie({ titulo: 'Remédio', data: hoje, hora: '08:00', cat: 'saude' }, { freq: 'dia', intervalo: 1, inicio: hoje, fim: { tipo: 'nunca' } }, hoje, agora);
  // a série de hoje em diante: sem `hoje`, as 366 ocorrências futuras vinham como "as mais recentes"
  const sem = plano(N.sugerirTitulos(ts.concat(diaria), 'Re', 3, CATS));
  assert.deepEqual(sem.map((s) => s.titulo), ['Remédio', 'Reunião']);
  const com = plano(N.sugerirTitulos(ts.concat(diaria), 'Re', 3, CATS, hoje));
  assert.deepEqual(com.map((s) => s.titulo), ['Remédio', 'Reunião'], 'a ocorrência de hoje conta (uma vez)');
  // série que começa amanhã: a 1ª ocorrência (o lançamento) conta, as geradas depois dela não passam na frente
  const futura = N.criarSerie({ titulo: 'Rega das plantas', data: N.somaDias(hoje, 1), hora: '07:00', cat: 'pessoal' }, { freq: 'dia', intervalo: 1, inicio: N.somaDias(hoje, 1), fim: { tipo: 'nunca' } }, hoje, agora);
  const outraFutura = N.novaTarefa({ titulo: 'Revisão do carro', data: N.somaDias(hoje, 3), hora: '09:00', cat: 'pessoal' }, agora);
  assert.deepEqual(plano(N.sugerirTitulos(ts.concat(futura, [outraFutura]), 'Re', 3, CATS, hoje)).map((s) => s.titulo), ['Revisão do carro', 'Rega das plantas', 'Reunião'],
    'o avulso lançado para daqui a 3 dias e a série que começa amanhã contam; a ordem não é a das 365 geradas');
  // a hora de um título que é série e também lançamento: a série conta uma vez
  const misto = [N.novaTarefa({ titulo: 'Treino', data: '2026-12-01', hora: '18:00', cat: 'pessoal' }, agora),
    N.novaTarefa({ titulo: 'Treino', data: '2026-12-03', hora: '18:00', cat: 'pessoal' }, agora)]
    .concat(N.criarSerie({ titulo: 'Treino', data: '2026-11-01', hora: '06:00', cat: 'pessoal' }, { freq: 'dia', intervalo: 1, inicio: '2026-11-01', fim: { tipo: 'nunca' } }, '2026-11-01', agora));
  assert.equal(plano(N.sugerirTitulos(misto, 'tre', 3, CATS, hoje))[0].hora, '18:00');
});

test('horasFrequentes: o lançamento no futuro conta (avulso ou a 1ª da série); as geradas depois de hoje não', () => {
  const amanha = N.somaDias(HOJE, 1);
  const serie = N.criarSerie({ titulo: 'Fisioterapia', data: amanha, hora: '15:00', cat: 'saude' }, { freq: 'semana', intervalo: 1, dias: [N.deIso(amanha).getDay()], inicio: amanha, fim: { tipo: 'nunca' } }, HOJE, new Date(2026, 11, 7, 10));
  const avulso = t(N.somaDias(HOJE, 5), '15:00');
  // a série conta uma vez (a 1ª, amanhã) e o avulso de daqui a 5 dias também: 15:00 duas vezes
  assert.deepEqual(plano(N.horasFrequentes(serie.concat([avulso]), HOJE, 1)), ['15:00']);
  // só a série (52 geradas adiante): 15:00 uma vez, não é frequente
  assert.deepEqual(plano(N.horasFrequentes(serie, HOJE, 1)), ['08:00']);
});
