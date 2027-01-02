import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// U5: limpar os atrasados de uma vez (trazer para hoje ou marcar como feitos), com Desfazer exato.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-07';
const AGORA = new Date(2026, 11, 7, 10, 0);
const tar = (id, data, extra = {}) => ({ id, titulo: id, data, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const R = (o) => Object.assign({ intervalo: 1, fim: { tipo: 'nunca' } }, o);

const amostra = () => [
  tar('a', '2026-12-01', { hora: '09:00' }),
  tar('b', '2026-12-05'),
  tar('c', '2026-12-06', { feito: true }), // passado feito: não é atrasado
  tar('d', '2026-12-07', { hora: '08:00' }), // hoje
  tar('e', '2026-12-09'),                    // futuro
  tar('f', '2025-12-31', { hora: '23:00', nota: 'x', fotos: ['f1234567'] }),
];

test('limparAtrasados hoje: todos os atrasados (não só 3) vão para hoje com a mesma hora; o resto fica igual', () => {
  const ts = amostra();
  for (let i = 0; i < 5; i++) ts.push(tar('m' + i, '2026-11-2' + i));
  const orig = plano(ts);
  const r = N.limparAtrasados(ts, HOJE, 'hoje');
  assert.equal(r.n, 8);
  assert.deepEqual(plano(ts), orig, 'não muta a entrada');
  const porId = new Map(r.tarefas.map((t) => [t.id, t]));
  for (const id of ['a', 'b', 'f', 'm0', 'm4']) assert.equal(porId.get(id).data, HOJE, id);
  assert.equal(porId.get('a').hora, '09:00');
  assert.equal(porId.get('f').hora, '23:00');
  assert.equal(porId.get('f').nota, 'x');
  assert.deepEqual(plano(porId.get('f').fotos), ['f1234567']);
  assert.equal(porId.get('a').feito, false);
  assert.equal(porId.get('c').data, '2026-12-06');
  // os que não mudaram são o mesmo objeto; a ordem da lista é a mesma
  for (const id of ['c', 'd', 'e']) assert.equal(porId.get(id), ts.find((t) => t.id === id));
  assert.deepEqual(r.tarefas.map((t) => t.id), ts.map((t) => t.id));
  assert.equal(N.separarAtrasados(r.tarefas, HOJE).atrasados.length, 0);
});

test('limparAtrasados feitos: ficam feitos no dia deles', () => {
  const ts = amostra();
  const r = N.limparAtrasados(ts, HOJE, 'feitos');
  assert.equal(r.n, 3);
  const porId = new Map(r.tarefas.map((t) => [t.id, t]));
  assert.equal(porId.get('a').feito, true);
  assert.equal(porId.get('a').data, '2026-12-01');
  assert.equal(porId.get('f').data, '2025-12-31');
  assert.equal(porId.get('d').feito, false, 'hoje não é atrasado');
  assert.equal(porId.get('e').feito, false);
  assert.equal(N.separarAtrasados(r.tarefas, HOJE).atrasados.length, 0);
});

test('limparAtrasados sem atrasados: a mesma lista e n = 0; modo desconhecido lança', () => {
  const ts = [tar('d', HOJE), tar('c', '2026-12-01', { feito: true })];
  const r = N.limparAtrasados(ts, HOJE, 'hoje');
  assert.equal(r.n, 0);
  assert.equal(r.tarefas, ts);
  assert.deepEqual(plano(r.desfazer), []);
  assert.throws(() => N.limparAtrasados(ts, HOJE, 'apagar'), /modo/);
});

test('desfazerLimpeza devolve exatamente a lista de antes (hoje e feitos)', () => {
  for (const modo of ['hoje', 'feitos']) {
    const ts = amostra();
    const orig = plano(ts);
    const r = N.limparAtrasados(ts, HOJE, modo);
    const d = N.desfazerLimpeza(r.tarefas, r.desfazer);
    assert.deepEqual(plano(d.tarefas), orig, modo);
    assert.deepEqual(plano(d.desfeitos).sort(), ['a', 'b', 'f'], modo);
    assert.equal(d.mantidos, 0);
    assert.equal(N.textoDesfazerLimpeza(d.desfeitos.length, d.mantidos), null);
  }
});

test('séries: sem ocorrência hoje, só a atrasada mais recente vem para hoje e fica solta (só este); Desfazer devolve o solta de antes', () => {
  const serie = N.criarSerie({ titulo: 'Aula', data: '2026-12-01', hora: '19:00', cat: 'forro', nota: '', fotos: [] },
    R({ freq: 'dia', inicio: '2026-12-01' }), '2026-12-01', new Date(2026, 11, 1, 8, 0));
  const sid = serie[0].serie.id;
  // a de hoje (07/12) foi apagada; a de 06/12 tinha solta: false explícito; a de 03/12 já era solta (movida antes)
  // (antes da revisão final, os 6 atrasados vinham para hoje e empilhavam cópias; agora só o mais recente vem)
  const ts = serie.filter((t) => t.data !== HOJE).map((t) => (t.data === '2026-12-03' ? { ...t, serie: { ...t.serie, solta: true } }
    : t.data === '2026-12-06' ? { ...t, serie: { ...t.serie, solta: false } } : t));
  const orig = plano(ts);
  const r = N.limparAtrasados(ts, HOJE, 'hoje');
  assert.equal(r.n, 1);
  const trazidas = r.tarefas.filter((t) => t.serie.id === sid && t.data === HOJE);
  assert.equal(trazidas.length, 1);
  assert.equal(trazidas[0].id, sid + '-5', 'a de 06/12, a mais recente');
  assert.equal(trazidas[0].serie.solta, true);
  assert.equal(trazidas[0].hora, '19:00');
  assert.equal(N.separarAtrasados(r.tarefas, HOJE).atrasados.length, 5, 'as outras cinco continuam no bloco');
  assert.equal(r.tarefas.find((t) => t.data === '2026-12-03').serie.solta, true, 'a que ficou não é tocada');
  // o id e o índice ficam: completar não recria nada no dia de origem
  const c = N.completarSeries(r.tarefas, HOJE, AGORA);
  assert.equal(c.tarefas.filter((t) => t.serie && t.serie.id === sid && t.data === '2026-12-06').length, 0);
  const ids = c.tarefas.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  // Desfazer exato, inclusive solta: false
  const d = N.desfazerLimpeza(r.tarefas, r.desfazer);
  assert.deepEqual(plano(d.tarefas), orig);
  assert.equal(d.tarefas.find((t) => t.data === '2026-12-06').serie.solta, false);
  // de novo: a série já tem ocorrência hoje (a trazida), então nada mais vem
  assert.equal(N.limparAtrasados(r.tarefas, HOJE, 'hoje').n, 0);
});

test('séries: marcar como feitos não solta a ocorrência', () => {
  const serie = N.criarSerie({ titulo: 'Aula', data: '2026-12-05', hora: '19:00', cat: 'forro', nota: '', fotos: [] },
    R({ freq: 'dia', inicio: '2026-12-05' }), '2026-12-05', new Date(2026, 11, 5, 8, 0));
  const r = N.limparAtrasados(serie, HOJE, 'feitos');
  assert.equal(r.n, 2);
  for (const t of r.tarefas.filter((x) => x.data < HOJE)) {
    assert.equal(t.feito, true);
    assert.ok(!('solta' in t.serie));
  }
});

test('desfazerLimpeza não passa por cima do que mudou depois (outra janela, edição, feito, apagado)', () => {
  const ts = amostra();
  ts.push(tar('g', '2026-12-02'), tar('h', '2026-12-03'));
  const r = N.limparAtrasados(ts, HOJE, 'hoje');
  // outra janela: adota o texto dela (objetos novos), mudou o título de 'a', marcou 'b' feito, moveu 'g' e apagou 'h'
  const outra = plano(r.tarefas)
    .map((t) => (t.id === 'a' ? { ...t, titulo: 'A editado' } : t.id === 'b' ? { ...t, feito: true } : t.id === 'g' ? { ...t, data: '2026-12-10' } : t))
    .filter((t) => t.id !== 'h');
  const d = N.desfazerLimpeza(outra, r.desfazer);
  const porId = new Map(d.tarefas.map((t) => [t.id, t]));
  assert.deepEqual(plano(d.desfeitos), ['f']);
  assert.equal(d.mantidos, 4);
  assert.equal(porId.get('a').titulo, 'A editado');
  assert.equal(porId.get('a').data, HOJE);
  assert.equal(porId.get('b').feito, true);
  assert.equal(porId.get('b').data, HOJE);
  assert.equal(porId.get('g').data, '2026-12-10');
  assert.ok(!porId.has('h'), 'o apagado não volta');
  assert.equal(porId.get('f').data, '2025-12-31');
  assert.equal(N.textoDesfazerLimpeza(1, 4), 'Desfeito em parte: 4 mudaram depois e ficaram como estão.');
  assert.equal(N.textoDesfazerLimpeza(2, 1), 'Desfeito em parte: 1 mudou depois e ficou como está.');
  // nada a desfazer: a mesma lista
  const tudo = plano(r.tarefas).map((t) => ({ ...t, nota: 'mudou' }));
  const d2 = N.desfazerLimpeza(tudo, r.desfazer);
  assert.equal(d2.tarefas, tudo);
  assert.equal(d2.desfeitos.length, 0);
  assert.equal(N.textoDesfazerLimpeza(0, 3), 'Os compromissos mudaram depois; nada foi desfeito.');
  assert.equal(N.textoDesfazerLimpeza(0, 1), 'O compromisso mudou depois; nada foi desfeito.');
});

test('desfazerLimpeza ignora a ordem das chaves (texto de outra janela) e o serie.ate avançado pela meia-noite', () => {
  // a ocorrência de hoje foi apagada: a série não tem ninguém hoje, e a atrasada mais recente (06/12) vem
  const serie = N.criarSerie({ titulo: 'Aula', data: '2026-12-05', hora: '19:00', cat: 'forro', nota: '', fotos: [] },
    R({ freq: 'dia', inicio: '2026-12-05' }), HOJE, AGORA).filter((t) => t.data !== HOJE);
  const r = N.limparAtrasados(serie, HOJE, 'hoje');
  assert.equal(r.n, 1);
  // a meia-noite: o completar acrescenta o novo fim do horizonte e avança o `ate` de todas
  const c = N.completarSeries(r.tarefas, '2026-12-08', new Date(2026, 11, 8, 0, 1));
  assert.equal(c.acrescentadas, 1);
  const ateNovo = c.tarefas[0].serie.ate;
  assert.notEqual(ateNovo, serie[0].serie.ate);
  // e as chaves chegam em outra ordem (texto gravado por outra janela)
  const reordenada = c.tarefas.map((t) => Object.fromEntries(Object.entries(plano(t)).reverse()));
  const d = N.desfazerLimpeza(reordenada, r.desfazer);
  assert.equal(d.desfeitos.length, 1);
  assert.equal(d.mantidos, 0);
  const volta = d.tarefas.find((t) => t.id === serie[1].id);
  assert.equal(volta.data, '2026-12-06');
  assert.ok(!('solta' in volta.serie));
  assert.equal(volta.serie.ate, ateNovo, 'o ate avançado fica');
  assert.equal(d.tarefas.length, serie.length + 1, 'a ocorrência acrescentada fica');
});

test('virada da meia-noite: "hoje" é o dia passado na chamada; o que era de ontem passa a contar', () => {
  const ts = [tar('ontem', '2026-12-07', { hora: '10:00' }), tar('antes', '2026-12-06')];
  // ainda dia 07: só 'antes' é atrasado
  assert.equal(N.limparAtrasados(ts, '2026-12-07', 'hoje').n, 1);
  // virou para 08: os dois, e ambos vão para 08
  const r = N.limparAtrasados(ts, '2026-12-08', 'hoje');
  assert.equal(r.n, 2);
  assert.deepEqual(r.tarefas.map((t) => t.data), ['2026-12-08', '2026-12-08']);
  assert.equal(r.tarefas[0].hora, '10:00');
  // trazidos no dia 07 e a meia-noite passou antes do Desfazer: voltam ao dia deles (que de novo são atrasados)
  const r7 = N.limparAtrasados(ts, '2026-12-07', 'hoje');
  const d = N.desfazerLimpeza(r7.tarefas, r7.desfazer);
  assert.deepEqual(plano(d.tarefas), plano(ts));
  // virada no meio de "trazidos para 07": depois da meia-noite eles são atrasados de novo e uma nova limpeza os leva para 08
  const r8 = N.limparAtrasados(r7.tarefas, '2026-12-08', 'hoje');
  assert.equal(r8.n, 2);
});

test('textosLimpar: singular e plural', () => {
  // v53: a rotina que ficou por marcar ganhou uma terceira saída, "Não rolaram". As quatro de antes não mudaram.
  assert.deepEqual(plano(N.textosLimpar(6)), {
    trazer: 'Trazer os 6 para hoje', feitos: 'Marcar os 6 como feitos', naoRolaram: 'Não rolaram',
    trazidos: '6 trazidos para hoje', marcados: '6 marcados como feitos', perdidos: '6 marcados como não rolou',
  });
  assert.deepEqual(plano(N.textosLimpar(1)), {
    trazer: 'Trazer para hoje', feitos: 'Marcar como feito', naoRolaram: 'Não rolou',
    trazidos: '1 trazido para hoje', marcados: '1 marcado como feito', perdidos: '1 marcado como não rolou',
  });
});

// ---- revisão final da onda 2: "Trazer para hoje" não empilha cópias de uma série em hoje ----
test('trazer: série diária atrasada há 10 dias, com a ocorrência de hoje, não vem para hoje (final-rev/integ.mjs)', () => {
  const hoje = '2026-12-08';
  const ini = N.somaDias(hoje, -10);
  const s3 = N.criarSerie({ titulo: 'Remédio', data: ini, hora: '08:00', cat: 'saude' }, R({ freq: 'dia', inicio: ini }), ini, new Date(ini + 'T09:00:00'));
  assert.equal(N.separarAtrasados(s3, hoje).atrasados.length, 10);
  assert.equal(N.idsATrazer(s3, hoje).size, 0);
  const r = N.limparAtrasados(s3, hoje, 'hoje');
  assert.equal(r.n, 0);
  assert.equal(r.tarefas, s3, 'nada a trazer: a mesma lista');
  assert.equal(r.tarefas.filter((t) => t.data === hoje).length, 1, 'um "Remédio" só em hoje');
  // "marcar como feitos" continua valendo para todos
  assert.equal(N.limparAtrasados(s3, hoje, 'feitos').n, 10);
});

test('trazer: avulsos vêm todos; de uma série sem ocorrência hoje, só a atrasada mais recente; o resto fica no bloco', () => {
  const hoje = HOJE; // segunda 07/12
  const diaria = N.criarSerie({ titulo: 'Remédio', data: '2026-12-01', hora: '08:00', cat: 'saude' }, R({ freq: 'dia', inicio: '2026-12-01' }), '2026-12-01', new Date(2026, 11, 1, 8));
  // toda semana sex e sáb, desde 27/11: atrasadas 27, 28/11, 04 e 05/12; nenhuma hoje (segunda)
  const semanal = N.criarSerie({ titulo: 'Ensaio', data: '2026-11-27', hora: '19:00', cat: 'forro' }, R({ freq: 'semana', dias: [5, 6], inicio: '2026-11-27' }), '2026-11-27', new Date(2026, 10, 27, 8));
  const ts = [tar('a1', '2026-12-02'), tar('a2', '2026-11-30', { hora: '10:00' })].concat(diaria, semanal);
  const atr = N.separarAtrasados(ts, hoje).atrasados;
  assert.equal(atr.length, 2 + 6 + 4);
  const ids = N.idsATrazer(ts, hoje);
  const sab = semanal.find((t) => t.data === '2026-12-05');
  assert.deepEqual(plano([...ids].sort()), ['a1', 'a2', sab.id].sort());
  const r = N.limparAtrasados(ts, hoje, 'hoje');
  assert.equal(r.n, 3);
  const deHoje = r.tarefas.filter((t) => t.data === hoje);
  assert.equal(deHoje.filter((t) => t.titulo === 'Remédio').length, 1, 'a diária não empilha');
  assert.equal(deHoje.filter((t) => t.titulo === 'Ensaio').length, 1, 'da semanal, só a de 05/12');
  assert.equal(r.tarefas.find((t) => t.id === sab.id).serie.solta, true);
  const sobra = N.separarAtrasados(r.tarefas, hoje).atrasados;
  assert.equal(sobra.length, 9, 'os outros atrasados de série continuam no bloco');
  assert.ok(sobra.every((t) => t.serie));
  // de novo: nada mais pode vir (as duas séries têm ocorrência hoje)
  assert.equal(N.idsATrazer(r.tarefas, hoje).size, 0);
  // Desfazer exato
  assert.deepEqual(plano(N.desfazerLimpeza(r.tarefas, r.desfazer).tarefas), plano(ts));
});

test('trazer: ocorrência de série já feita hoje também conta como "tem hoje"; empate no mesmo dia leva a de hora mais tarde', () => {
  const hoje = HOJE;
  const s = N.criarSerie({ titulo: 'Aula', data: '2026-12-05', hora: '19:00', cat: 'forro' }, R({ freq: 'dia', inicio: '2026-12-05' }), '2026-12-05', new Date(2026, 11, 5, 8));
  const feitaHoje = s.map((t) => (t.data === hoje ? { ...t, feito: true } : t));
  assert.equal(N.idsATrazer(feitaHoje, hoje).size, 0);
  // sem a de hoje e com duas da série no mesmo dia passado (uma movida para lá): vem a de hora mais tarde
  const semHoje = s.filter((t) => t.data !== hoje).map((t) => (t.data === '2026-12-05' ? { ...t, data: '2026-12-06', hora: '21:00', serie: { ...t.serie, solta: true } } : t));
  const ids = [...N.idsATrazer(semHoje, hoje)];
  assert.equal(ids.length, 1);
  assert.equal(semHoje.find((t) => t.id === ids[0]).hora, '21:00');
});

test('textosLimpar: "Trazer 1 para hoje" quando há mais atrasados no bloco', () => {
  assert.equal(N.textosLimpar(1, 5).trazer, 'Trazer 1 para hoje');
  assert.equal(N.textosLimpar(1, 1).trazer, 'Trazer para hoje');
  assert.equal(N.textosLimpar(3, 12).trazer, 'Trazer os 3 para hoje');
  assert.equal(N.textosLimpar(3, 12).trazidos, '3 trazidos para hoje');
});
