import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// C4 (Onda 3): "Não rolou", o terceiro estado. feito: true ⇔ feito; não rolou ⇒ feito: false, estado: 'naoRolou'.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
const AGORA = new Date(2026, 11, 8, 10, 0);
const tar = (id, data, extra = {}) => ({ id, titulo: id, data, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const NR = { estado: 'naoRolou' };
const R = (o) => Object.assign({ intervalo: 1, fim: { tipo: 'nunca' } }, o);
const remedio = (data = '2026-12-01') => N.criarSerie({ titulo: 'Remédio', data, hora: '08:00', cat: 'saude', nota: '', fotos: [] },
  R({ freq: 'dia', inicio: data }), HOJE, AGORA);

// ---------- estadoDe, aplicarEstado, comEstado, aceitaNaoRolou ----------
test('estadoDe: feito manda; não rolou só com feito falso; o resto é aberto', () => {
  assert.equal(N.estadoDe(tar('a', HOJE)), 'aberto');
  assert.equal(N.estadoDe(tar('a', HOJE, { feito: true })), 'feito');
  assert.equal(N.estadoDe(tar('a', HOJE, NR)), 'naoRolou');
  assert.equal(N.estadoDe(tar('a', HOJE, { feito: true, estado: 'naoRolou' })), 'feito', 'feito: true com naoRolou é feito');
  assert.equal(N.estadoDe(tar('a', HOJE, { estado: 'feito' })), 'aberto', 'quem diz feito é o `feito`');
  assert.equal(N.estadoDe(tar('a', HOJE, { estado: 'cancelado' })), 'aberto');
  const semCampos = { id: 'x', titulo: 'x', data: HOJE };
  assert.equal(N.estadoDe(semCampos), 'aberto', 'dado antigo, sem feito');
  assert.equal(N.estadoDe(null), 'aberto');
});

test('comEstado devolve uma cópia com os dois campos coerentes; aplicarEstado muda a própria tarefa', () => {
  const t = tar('a', '2026-12-05', { feito: true });
  const nr = N.comEstado(t, 'naoRolou');
  assert.deepEqual([nr.feito, nr.estado], [false, 'naoRolou']);
  assert.deepEqual([t.feito, 'estado' in t], [true, false], 'a entrada não muda');
  const f = N.comEstado(nr, 'feito');
  assert.deepEqual([f.feito, 'estado' in f], [true, false], 'feito: o `estado` sai (o feito fica só no `feito`)');
  const ab = N.comEstado(nr, 'aberto');
  assert.deepEqual([ab.feito, 'estado' in ab], [false, false]);
  // sem estado pedido: a cópia coerente do que a tarefa já diz
  const mista = N.comEstado(tar('m', HOJE, { feito: true, estado: 'naoRolou' }));
  assert.deepEqual([mista.feito, 'estado' in mista], [true, false]);
  const lixo = N.comEstado(tar('l', HOJE, { estado: 'cancelado' }));
  assert.deepEqual([lixo.feito, 'estado' in lixo], [false, false]);
  // o resto da tarefa fica igual
  assert.deepEqual(plano(Object.assign({}, nr, { feito: true, estado: undefined })), plano(t));
  assert.throws(() => N.comEstado(t, 'talvez'), /estado/);
  const m = tar('m', HOJE);
  assert.equal(N.aplicarEstado(m, 'naoRolou'), m, 'devolve a própria tarefa');
  assert.equal(m.estado, 'naoRolou');
  assert.throws(() => N.aplicarEstado(m, ''), /estado/);
});

test('aceitaNaoRolou: só hoje e dias passados', () => {
  assert.equal(N.aceitaNaoRolou(HOJE, HOJE), true);
  assert.equal(N.aceitaNaoRolou('2026-12-07', HOJE), true);
  assert.equal(N.aceitaNaoRolou('2025-12-31', HOJE), true);
  assert.equal(N.aceitaNaoRolou('2026-12-09', HOJE), false);
  assert.equal(N.aceitaNaoRolou(undefined, HOJE), false);
});

// ---------- Atrasados e Linha ----------
test('não rolou sai de Atrasados e fica no dia dele, uma vez só', () => {
  const ts = [
    tar('atr', '2026-12-05'),
    tar('nr', '2026-12-05', NR),
    tar('nrSo', '2026-12-06', NR),
    tar('f', '2026-12-06', { feito: true }),
    tar('nrHoje', HOJE, NR),
  ];
  assert.equal(N.ehAtrasado(ts[1], HOJE), false);
  assert.equal(N.ehAtrasado(ts[0], HOJE), true);
  const { atrasados, resto } = N.separarAtrasados(ts, HOJE);
  assert.deepEqual(plano(atrasados.map((t) => t.id)), ['atr']);
  assert.deepEqual(plano(resto.map((t) => t.id).sort()), ['f', 'nr', 'nrHoje', 'nrSo']);
  const L = N.montarLinha(resto, HOJE, atrasados);
  const vistos = L.filter((i) => i.tipo === 'dia').flatMap((i) => i.tarefas.map((t) => t.id));
  assert.deepEqual(plano(vistos.slice().sort()), ['f', 'nr', 'nrHoje', 'nrSo'], 'cada um uma vez, no seu dia');
  assert.deepEqual(plano(L.find((i) => i.data === '2026-12-05').tarefas.map((t) => t.id)), ['nr'], 'o atrasado do mesmo dia fica só no bloco');
  assert.ok(!L.some((i) => i.tipo === 'atrasado' && i.data === '2026-12-05'));
});

test('limparAtrasados e idsATrazer não tocam no não rolou (nem trazer nem marcar); Desfazer exato', () => {
  const ts = [tar('atr', '2026-12-05', { hora: '09:00' }), tar('nr', '2026-12-05', NR), tar('nr2', '2026-12-01', { hora: '21:00', estado: 'naoRolou' })];
  assert.deepEqual([...N.idsATrazer(ts, HOJE)], ['atr']);
  for (const modo of ['hoje', 'feitos']) {
    const orig = plano(ts);
    const r = N.limparAtrasados(ts, HOJE, modo);
    assert.equal(r.n, 1, modo);
    assert.equal(r.tarefas[1], ts[1], modo + ': o não rolou é o mesmo objeto');
    assert.equal(r.tarefas[2], ts[2], modo);
    assert.deepEqual(plano(r.desfazer.map((d) => d.id)), ['atr']);
    assert.deepEqual(plano(N.desfazerLimpeza(r.tarefas, r.desfazer).tarefas), orig, modo);
  }
  // só não rolou: nada a fazer
  const so = [tar('nr', '2026-12-05', NR)];
  assert.equal(N.limparAtrasados(so, HOJE, 'hoje').tarefas, so);
  assert.equal(N.limparAtrasados(so, HOJE, 'feitos').n, 0);
});

test('compactasHoje: o não rolou de hoje encolhe como o feito', () => {
  const ts = [
    tar('nr', HOJE, NR),
    tar('nrDepois', HOJE, { hora: '20:00', estado: 'naoRolou' }),
    tar('aberto', HOJE),
    tar('abertoDepois', HOJE, { hora: '20:00' }),
    tar('nrOntem', '2026-12-07', NR),
  ];
  assert.deepEqual(N.compactasHoje(ts, HOJE, '10:00').sort(), ['nr', 'nrDepois']);
});

// U18 (Onda 4): os pontos passaram a dizer o estado de cada um (estados), no lugar de só marcar o não rolou (naoRolou).
test('pontosDia e pontosRegua dizem qual ponto é de um não rolou (e, U18, de um feito), na ordem do dia', () => {
  const cats = [{ id: 'pessoal', nome: 'P', cor: '#111111' }, { id: 'forro', nome: 'F', cor: '#222222' }];
  const ts = [tar('b', HOJE, { hora: '21:00', cat: 'forro', estado: 'naoRolou' }), tar('a', HOJE, { hora: '08:00' }), tar('c', HOJE, { feito: true })];
  assert.deepEqual(plano(N.pontosDia(ts, HOJE, cats)), { cores: ['#111111', '#111111', '#222222'], mais: false, estados: ['feito', 'aberto', 'naoRolou'] });
  assert.deepEqual(plano(N.pontosRegua(ts, cats)), { cores: ['#111111', '#111111', '#222222'], mais: false, estados: ['feito', 'aberto', 'naoRolou'] });
  const cinco = ts.concat([tar('d', HOJE, { hora: '22:00' }), tar('e', HOJE, { hora: '23:00', estado: 'naoRolou' })]);
  assert.deepEqual(plano(N.pontosRegua(cinco, cats).estados), ['feito', 'aberto'], 'com mais de 3, só os 2 primeiros');
  assert.deepEqual(plano(N.pontosDia(cinco, HOJE, cats).estados), ['feito', 'aberto', 'naoRolou']);
});

test('textoEstado: os avisos de cada troca', () => {
  assert.equal(N.textoEstado('feito', 'aberto', HOJE, HOJE), 'Marcado como feito');
  assert.equal(N.textoEstado('feito', 'naoRolou', '2026-12-01', HOJE), 'Marcado como feito');
  assert.equal(N.textoEstado('aberto', 'feito', HOJE, HOJE), 'Marcado como não feito');
  assert.equal(N.textoEstado('naoRolou', 'aberto', HOJE, HOJE), 'Marcado como não rolou');
  assert.equal(N.textoEstado('naoRolou', 'feito', '2026-12-01', HOJE), 'Marcado como não rolou');
  assert.equal(N.textoEstado('aberto', 'naoRolou', '2026-12-01', HOJE), 'De volta aos atrasados');
  assert.equal(N.textoEstado('aberto', 'naoRolou', HOJE, HOJE), 'De volta para hoje');
  assert.equal(N.textoEstado('aberto', 'naoRolou', '2026-12-09', HOJE), 'De volta para amanhã');
});

// ---------- normalização: carregar, validarBackup, backup ----------
const MISTURA = () => [
  tar('nr', '2026-12-01', NR),                                // fica
  tar('invalido', '2026-12-01', { estado: 'cancelado' }),     // valor inválido: sai, o compromisso fica (aberto)
  tar('numero', '2026-12-01', { estado: 42 }),
  tar('nulo', '2026-12-01', { estado: null }),
  tar('ambos', '2026-12-01', { feito: true, estado: 'naoRolou' }), // vira feito
  tar('feitoDuplo', '2026-12-01', { feito: true, estado: 'feito' }), // feito; o `estado` não diz nada a mais
  tar('feitoSoNoEstado', '2026-12-01', { estado: 'feito' }),  // feito: false manda: aberto
  tar('semEstado', '2026-12-01'),
];
const confereMistura = (ts) => {
  const porId = new Map(ts.map((t) => [t.id, t]));
  assert.equal(ts.length, 8, 'nenhum compromisso perdido');
  assert.deepEqual(plano(ts.map((t) => [t.id, N.estadoDe(t)])), [['nr', 'naoRolou'], ['invalido', 'aberto'], ['numero', 'aberto'], ['nulo', 'aberto'],
    ['ambos', 'feito'], ['feitoDuplo', 'feito'], ['feitoSoNoEstado', 'aberto'], ['semEstado', 'aberto']]);
  assert.equal(porId.get('nr').estado, 'naoRolou');
  assert.equal(porId.get('nr').feito, false);
  for (const id of ['invalido', 'numero', 'nulo', 'ambos', 'feitoDuplo', 'feitoSoNoEstado', 'semEstado']) assert.equal('estado' in porId.get(id), false, id);
  assert.equal(porId.get('ambos').feito, true);
  assert.equal(porId.get('invalido').titulo, 'invalido', 'só o campo sai');
};

test('carregar: estado inválido sai só dele (o compromisso fica, sem corrupção); feito + naoRolou vira feito', () => {
  const entrada = MISTURA();
  const txt = JSON.stringify({ tarefas: entrada });
  const r = N.carregar(txt);
  assert.equal(r.corrompido, false);
  confereMistura(r.estado.tarefas);
  assert.equal(JSON.stringify({ tarefas: entrada }), txt, 'a entrada não muda');
  // um compromisso inválido por outro motivo continua derrubando como antes (o estado bom não o salva)
  assert.equal(N.carregar(JSON.stringify({ tarefas: [tar('x', '08/12/2026', NR)] })).corrompido, true);
});

test('validarBackup (v1, v2 e v3) aceita o estado e faz a mesma limpeza; o backup v3 leva o não rolou de volta', () => {
  for (const versao of [1, 2, 3]) {
    const obj = { app: 'agenda', versao, tarefas: MISTURA() };
    if (versao > 1) obj.fotos = {};
    const v = N.validarBackup(obj);
    assert.equal(v.ok, true, 'versão ' + versao);
    confereMistura(v.tarefas);
    assert.equal(v.seriesDescartadas, 0);
  }
  assert.equal(N.validarBackup({ app: 'agenda', versao: 3, fotos: {}, tarefas: [tar('x', 'ontem', NR)] }).erro, 'Backup com compromisso inválido.');
  // ida e volta: exportar → validar → juntar
  const est = { tarefas: [tar('nr', '2026-12-05', NR), tar('f', '2026-12-05', { feito: true }), tar('a', '2026-12-05')], cats: N.estadoInicial().cats };
  const v = N.validarBackup(JSON.parse(N.exportar(est, AGORA).conteudo));
  assert.equal(v.ok, true);
  assert.deepEqual(plano(v.tarefas), plano(est.tarefas));
  const j = N.juntar({ tarefas: [tar('f', '2026-12-05')], cats: est.cats }, v);
  assert.deepEqual(plano(j.tarefas.map((t) => [t.id, N.estadoDe(t)])), [['f', 'aberto'], ['nr', 'naoRolou'], ['a', 'aberto']], 'juntar: o daqui fica; o novo entra com o estado');
});

test('série com estado inválido numa ocorrência: sai só o estado (a série e o compromisso ficam)', () => {
  const s = remedio();
  s[3] = Object.assign({}, s[3], { estado: 'sim' });
  s[4] = N.comEstado(s[4], 'naoRolou');
  const r = N.carregar(JSON.stringify({ tarefas: s }));
  assert.equal(r.corrompido, false);
  assert.equal(r.estado.tarefas.length, s.length);
  assert.equal('estado' in r.estado.tarefas[3], false);
  assert.ok(r.estado.tarefas[3].serie && r.estado.tarefas[4].serie);
  assert.equal(N.estadoDe(r.estado.tarefas[4]), 'naoRolou');
});

// ---------- mudanças (folha), Mover, Duplicar ----------
test('camposMudados: o não rolou que entra, sai ou continua num dia novo vai como `estado`; aberto ↔ feito continua só `feito`', () => {
  const ed = { id: 'a1', titulo: 'Baile', nota: '', data: '2026-12-05', hora: '21:00', cat: 'forro', feito: false, naoRolou: false, fotos: [] };
  const com = (o) => Object.assign({}, ed, o);
  assert.deepEqual(plano(N.camposMudados(ed, com({ naoRolou: true }))), { estado: 'naoRolou' });
  assert.deepEqual(plano(N.camposMudados(com({ naoRolou: true }), ed)), { estado: 'aberto' });
  assert.deepEqual(plano(N.camposMudados(com({ naoRolou: true }), com({ feito: true }))), { feito: true, estado: 'feito' });
  assert.deepEqual(plano(N.camposMudados(com({ feito: true }), com({ naoRolou: true }))), { feito: false, estado: 'naoRolou' });
  assert.deepEqual(plano(N.camposMudados(ed, com({ feito: true }))), { feito: true }, 'como sempre foi');
  assert.deepEqual(plano(N.camposMudados(com({ feito: true }), ed)), { feito: false });
  assert.deepEqual(plano(N.camposMudados(com({ naoRolou: true }), com({ naoRolou: true, data: '2026-12-04' }))), { data: '2026-12-04', estado: 'naoRolou' },
    'marcado de novo no dia novo: o pedido vai explícito');
  assert.deepEqual(plano(N.camposMudados(com({ naoRolou: true }), com({ data: '2026-12-09' }))), { data: '2026-12-09', estado: 'aberto' });
  assert.deepEqual(plano(N.camposMudados(com({ naoRolou: true }), com({ naoRolou: true, titulo: 'Baile no clube' }))), { titulo: 'Baile no clube' });
  assert.deepEqual(plano(N.camposMudados(ed, com({ data: '2026-12-09' }))), { data: '2026-12-09' });
  // retrato antigo, sem naoRolou: igual ao falso
  const antigo = Object.assign({}, ed);
  delete antigo.naoRolou;
  assert.deepEqual(plano(N.camposMudados(antigo, ed)), {});
  assert.equal(N.folhaSuja(ed, com({ naoRolou: true })), true);
  assert.equal(N.folhaSuja(com({ naoRolou: true }), com({ naoRolou: true })), false);
});

test('aplicarOuDesfazer: estado pedido vira os dois campos; mudar a data limpa o não rolou; falhou, volta inteiro', () => {
  const lista = [tar('b', '2026-12-05', NR)];
  // a data muda sem pedir estado: o não rolou sai
  let r = N.aplicarOuDesfazer(lista, { id: 'b', campos: { data: '2026-12-10' } }, () => true);
  assert.equal(r.ok, true);
  assert.deepEqual([lista[0].data, lista[0].feito, 'estado' in lista[0]], ['2026-12-10', false, false]);
  // de volta, com o estado pedido junto com a data: fica
  r = N.aplicarOuDesfazer(lista, { id: 'b', campos: { data: '2026-12-04', estado: 'naoRolou' } }, () => true);
  assert.deepEqual([lista[0].data, N.estadoDe(lista[0]), lista[0].estado], ['2026-12-04', 'naoRolou', 'naoRolou']);
  // feito: true tira o não rolou
  N.aplicarOuDesfazer(lista, { id: 'b', campos: { feito: true } }, () => true);
  assert.deepEqual([lista[0].feito, 'estado' in lista[0]], [true, false]);
  // aberto
  N.aplicarOuDesfazer(lista, { id: 'b', campos: { feito: false, estado: 'aberto' } }, () => true);
  assert.deepEqual([lista[0].feito, 'estado' in lista[0]], [false, false]);
  // não gravou: volta exatamente (o estado também)
  N.aplicarOuDesfazer(lista, { id: 'b', campos: { estado: 'naoRolou' } }, () => true);
  const antes = plano(lista[0]);
  r = N.aplicarOuDesfazer(lista, { id: 'b', campos: { data: '2026-12-11', titulo: 'outro' } }, () => false);
  assert.equal(r.ok, false);
  assert.deepEqual(plano(lista[0]), antes);
  // o mesmo dia não conta como mudar a data
  N.aplicarOuDesfazer(lista, { id: 'b', campos: { data: '2026-12-04', nota: 'choveu' } }, () => true);
  assert.equal(N.estadoDe(lista[0]), 'naoRolou');
});

test('copiaPara (Duplicar): a cópia nasce aberta; destinosDuplicar conta o não rolou do dia dele, como o feito', () => {
  const t = tar('baile', '2026-12-03', { hora: '21:00', cat: 'forro', estado: 'naoRolou' });
  const c = N.copiaPara(t, '2026-12-10');
  assert.equal('estado' in c, false);
  assert.equal('feito' in c, false);
  assert.equal(N.estadoDe(N.novaTarefa(c, AGORA)), 'aberto');
  // qui 03/12 não rolou → +1 semana é qui 10/12 (do dia dele), não ter 15/12 (de hoje, como o atrasado)
  assert.equal(N.destinosDuplicar(t.data, HOJE, N.estadoDe(t) !== 'aberto').semana, '2026-12-10');
  assert.equal(N.destinosDuplicar(t.data, HOJE, N.estadoDe(tar('x', '2026-12-03')) !== 'aberto').semana, '2026-12-15');
});

// ---------- séries ----------
test('séries: no "Este e os próximos", ocorrência não rolou conta como dado próprio (nunca é apagada nem refeita)', () => {
  const s = remedio(); // todo dia a partir de ter 01/12
  const sid = s[0].serie.id;
  const id = (i) => sid + '-' + i;
  // 03/12 (índice 2) e 06/12 (índice 5) não rolaram; 05/12 (índice 4) feito
  const lista = s.map((t) => ([2, 5].includes(t.serie.indice) ? N.comEstado(t, 'naoRolou') : t.serie.indice === 4 ? N.comEstado(t, 'feito') : t));
  // regra nova a partir de qua 02/12: dias úteis
  const r = N.editarSerie(lista, id(1), { regra: R({ freq: 'diasUteis', inicio: '2026-12-02' }) }, 'proximos', HOJE, AGORA);
  assert.deepEqual(plano(r.mantidas).sort(), [id(2), id(4), id(5)].sort());
  assert.ok(!r.removidas.some((t) => [id(2), id(5)].includes(t.id)), 'não rolou nunca é apagado');
  assert.ok(r.removidas.some((t) => t.id === id(3)), 'a ocorrência limpa sai, como sempre');
  for (const i of [2, 5]) {
    const t = r.tarefas.find((x) => x.id === id(i));
    assert.equal(N.estadoDe(t), 'naoRolou', String(i));
    assert.equal(t.serie.id, sid);
    assert.equal(t.serie.solta, true);
    assert.equal(t.data, s[i].data);
  }
  const nid = r.tarefas.find((t) => t.id === id(1)).serie.id;
  const novas = r.tarefas.filter((t) => t.serie && t.serie.id === nid);
  assert.ok(!novas.some((t) => t.data === '2026-12-03'), 'a série nova não refaz o dia do não rolou');
  assert.ok(novas.some((t) => t.data === '2026-12-04'), 'mas gera no dia livre');
  assert.ok(novas.every((t) => N.estadoDe(t) === 'aberto'));
  assert.deepEqual(plano(N.desfazerSerie(r.tarefas, r.desfazer)), plano(lista), 'Desfazer exato');
  // "Não repete" deste em diante: o não rolou também fica
  const e = N.editarSerie(lista, id(1), { regra: null }, 'proximos', HOJE, AGORA);
  assert.ok(e.mantidas.includes(id(2)) && e.mantidas.includes(id(5)));
  assert.equal(N.estadoDe(e.tarefas.find((t) => t.id === id(5))), 'naoRolou');
  // e o completar não recria nada em cima
  const c = N.completarSeries(r.tarefas, '2027-01-08', AGORA);
  assert.equal(new Set(c.tarefas.map((t) => t.id)).size, c.tarefas.length);
});

test('séries: o estado é por ocorrência (Só este não solta, Este e os próximos não espalha, a série nova fica com o de X)', () => {
  const s = remedio();
  const sid = s[0].serie.id;
  const id = (i) => sid + '-' + i;
  const lista = s.map((t) => (t.serie.indice === 5 ? N.comEstado(t, 'naoRolou') : t));
  // Só este: marcar não rolou não solta a ocorrência
  const so = N.editarSerie(lista, id(3), { estado: 'naoRolou' }, 'so', HOJE, AGORA);
  const x3 = so.tarefas.find((t) => t.id === id(3));
  assert.equal(N.estadoDe(x3), 'naoRolou');
  assert.equal(x3.serie.solta, undefined);
  assert.equal(so.tarefas.filter((t) => N.estadoDe(t) === 'naoRolou').length, 2);
  // Este e os próximos só com título e o estado de X: o título vai para as próximas, o estado não
  const px = N.editarSerie(lista, id(3), { titulo: 'Remédio da manhã', estado: 'naoRolou' }, 'proximos', HOJE, AGORA);
  assert.equal(N.estadoDe(px.tarefas.find((t) => t.id === id(3))), 'naoRolou');
  assert.equal(N.estadoDe(px.tarefas.find((t) => t.id === id(4))), 'aberto');
  assert.equal(N.estadoDe(px.tarefas.find((t) => t.id === id(5))), 'naoRolou', 'o não rolou de outra ocorrência fica');
  assert.equal(px.tarefas.find((t) => t.id === id(5)).titulo, 'Remédio da manhã');
  // estado inválido no pedido lança
  assert.throws(() => N.editarSerie(lista, id(3), { estado: 'talvez' }, 'so', HOJE, AGORA), /estado/);
  // Só este mudando o dia (sem pedir estado): o não rolou sai
  const mv = N.editarSerie(lista, id(5), { data: '2026-12-20' }, 'so', HOJE, AGORA);
  const x5 = mv.tarefas.find((t) => t.id === id(5));
  assert.deepEqual([x5.data, N.estadoDe(x5), x5.serie.solta], ['2026-12-20', 'aberto', true]);
  assert.deepEqual(plano(N.desfazerSerie(mv.tarefas, mv.desfazer)), plano(lista));
});

test('séries: dia novo com o não rolou pedido de novo (editarOcorrencia em dois passos) fica; a regra que leva X para outro dia o tira', () => {
  const s = remedio();
  const sid = s[0].serie.id;
  const id = (i) => sid + '-' + i;
  const lista = s.map((t) => (t.serie.indice === 3 ? N.comEstado(t, 'naoRolou') : t));
  // título para as próximas + X em outro dia passado, marcado não rolou de novo na folha
  const r = N.editarOcorrencia(lista, id(3), { titulo: 'Remédio novo', data: '2026-11-30', estado: 'naoRolou' }, { modo: 'proximos' }, HOJE, AGORA);
  const x = r.tarefas.find((t) => t.id === id(3));
  assert.deepEqual([x.data, N.estadoDe(x), x.titulo], ['2026-11-30', 'naoRolou', 'Remédio novo']);
  assert.equal(r.tarefas.find((t) => t.id === id(4)).titulo, 'Remédio novo');
  // sem pedir: o dia novo tira o não rolou
  const r2 = N.editarOcorrencia(lista, id(3), { titulo: 'Remédio novo', data: '2026-11-30' }, { modo: 'proximos' }, HOJE, AGORA);
  assert.equal(N.estadoDe(r2.tarefas.find((t) => t.id === id(3))), 'aberto');
  // toda terça a partir de 01/12; hoje (ter 08/12) não rolou; a regra vira "toda quinta": X vai sozinha para qui 10/12
  // (futuro) e o não rolou sai, mesmo que a folha o tenha pedido
  const semana = N.criarSerie({ titulo: 'Aula', data: '2026-12-01', hora: '19:00', cat: 'forro', nota: '', fotos: [] },
    R({ freq: 'semana', dias: [2], inicio: '2026-12-01' }), HOJE, AGORA);
  const X = semana[1];
  assert.equal(X.data, HOJE);
  const ls = semana.map((t) => (t === X ? N.comEstado(t, 'naoRolou') : t));
  for (const pedido of [{}, { estado: 'naoRolou' }]) {
    const m = N.editarOcorrencia(ls, X.id, pedido, { modo: 'proximos', regra: R({ freq: 'semana', dias: [4], inicio: HOJE }) }, HOJE, AGORA);
    const y = m.tarefas.find((t) => t.id === X.id);
    assert.equal(m.movida, '2026-12-10');
    assert.deepEqual([y.data, N.estadoDe(y), 'estado' in y], ['2026-12-10', 'aberto', false], JSON.stringify(pedido));
  }
  // regra nova sem levar X: o não rolou de X fica
  const fica = N.editarOcorrencia(ls, X.id, {}, { modo: 'proximos', regra: R({ freq: 'semana', dias: [2, 4], inicio: HOJE }) }, HOJE, AGORA);
  assert.equal(N.estadoDe(fica.tarefas.find((t) => t.id === X.id)), 'naoRolou');
});

test('séries: avulso não rolou que passa a repetir leva o estado; as geradas nascem abertas; desfazerSerieNova mantém o não rolou', () => {
  const av = tar('av', '2026-12-04', { hora: '07:00', estado: 'naoRolou' });
  const r = N.editarOcorrencia([av], 'av', {}, { modo: 'so', regra: R({ freq: 'semana', dias: [5], inicio: '2026-12-04' }) }, HOJE, AGORA);
  const x = r.tarefas.find((t) => t.id === 'av');
  assert.equal(N.estadoDe(x), 'naoRolou');
  assert.ok(x.serie);
  assert.ok(r.tarefas.filter((t) => t.id !== 'av').every((t) => N.estadoDe(t) === 'aberto'));
  // série nova; uma ocorrência gerada ganhou "não rolou" antes do Desfazer: ela fica (avulsa)
  const s = remedio();
  const sid = s[0].serie.id;
  const retratos = Object.fromEntries(s.slice(1).map((t) => [t.id, N.retratoSemAte(t)]));
  const lista = s.map((t) => (t.serie.indice === 2 ? N.comEstado(t, 'naoRolou') : t));
  const d = N.desfazerSerieNova(lista, sid, retratos);
  assert.deepEqual(plano(d.mantidas), [sid + '-2']);
  const fica = d.tarefas.find((t) => t.id === sid + '-2');
  assert.equal(N.estadoDe(fica), 'naoRolou');
  assert.equal('serie' in fica, false);
  // sem retrato (o completar acrescentou depois): não rolou também fica
  const d2 = N.desfazerSerieNova(lista, sid, {});
  assert.ok(d2.mantidas.includes(sid + '-2'));
});
