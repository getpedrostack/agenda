import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v36: `ida`, os minutos para chegar ao lugar. A hora de sair ocupa o dia, e é dela que o aviso se adianta.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-16', AGORA = new Date(2026, 11, 16, 10, 20), CTX = { hoje: HOJE, agora: '10:20' };
let n = 0;
const tar = (titulo, data, hora = null, fim = null, extra = {}) => Object.assign({ id: 'i' + ++n, titulo, data, hora, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: n }, fim ? { fim } : {}, extra);
const dentista = (x = {}) => tar('Dentista', HOJE, '14:00', '14:45', Object.assign({ onde: 'Rua do Futuro, 120', ida: 40 }, x));

test('ida: a hora de sair, no mesmo dia ou de véspera; sem hora ou sem valor, nenhuma', () => {
  assert.deepEqual(plano(N.saidaDe(dentista())), { hora: '13:20', vespera: false });
  assert.deepEqual(plano(N.saidaDe(dentista({ hora: '00:30', fim: '01:00' }))), { hora: '23:50', vespera: true });
  assert.equal(N.saidaDe(dentista({ hora: null })), null);
  assert.equal(N.saidaDe(tar('X', HOJE, '14:00')), null);
  assert.equal(N.textoDaSaida(dentista()), 'Sair às 13:20');
  assert.equal(N.textoDaSaida(dentista({ hora: '00:30' })), 'Sair às 23:50 da véspera');
  assert.equal(N.textoDaSaida(tar('X', HOJE, '14:00')), '');
});

test('ida: um valor que não vale sai só ele, ao abrir a agenda e ao ler um backup', () => {
  for (const ruim of [0, -5, 7.5, '40', null, 5000, true]) {
    const e = N.carregar(JSON.stringify({ versao: 1, tarefas: [plano(dentista({ ida: ruim }))], cats: N.CATS_PADRAO }), AGORA);
    assert.equal(e.estado.tarefas.length, 1, String(ruim));
    assert.ok(!('ida' in e.estado.tarefas[0]), String(ruim));
  }
  assert.equal(N.carregar(JSON.stringify({ versao: 1, tarefas: [plano(dentista())], cats: N.CATS_PADRAO }), AGORA).estado.tarefas[0].ida, 40);
});

test('ida: nasce com o compromisso, vai na cópia e em toda a série', () => {
  const base = { titulo: 'Ensaio', data: HOJE, hora: '20:00', fim: '22:00', cat: 'forro', onde: 'Casa Amarela', ida: 30 };
  assert.equal(N.novaTarefa(base, AGORA).ida, 30);
  assert.ok(!('ida' in N.novaTarefa(Object.assign({}, base, { ida: 0 }), AGORA)));
  assert.equal(N.copiaPara(N.novaTarefa(base, AGORA), '2026-12-20').ida, 30);
  const serie = N.criarSerie(base, { freq: 'semana', dias: [3], intervalo: 1, fim: { tipo: 'nunca' } }, HOJE, AGORA);
  assert.ok(serie.length > 40 && serie.every((t) => t.ida === 30));
  // "Este e os próximos" leva; "Só este" não
  const alvo = serie[2].id, prox = N.editarOcorrencia(serie, alvo, { ida: 45 }, { modo: 'proximos' }, HOJE, AGORA).tarefas, so = N.editarOcorrencia(serie, alvo, { ida: 45 }, { modo: 'so' }, HOJE, AGORA).tarefas;
  assert.deepEqual([1, 2, 3].map((i) => prox.find((t) => t.serie.indice === i && t.serie.id === prox.find((x) => x.id === serie[i].id || x.data === serie[i].data).serie.id && t.data === serie[i].data)?.ida ?? prox.find((t) => t.data === serie[i].data).ida), [30, 45, 45]);
  assert.deepEqual([1, 2, 3].map((i) => so.find((t) => t.data === serie[i].data).ida), [30, 45, 30]);
});

test('ida: na folha, só vai o que mudou; e trocar o lugar por fora dela tira o tempo do lugar antigo', () => {
  const abriu = { id: 'a', titulo: 'Dentista', onde: 'Rua do Futuro, 120', nota: '', data: HOJE, hora: '14:00', fim: '14:45', cat: 'saude', ida: 40, fotos: [] };
  assert.deepEqual(plano(N.camposMudados(abriu, Object.assign({}, abriu))), {});
  assert.deepEqual(plano(N.camposMudados(abriu, Object.assign({}, abriu, { ida: 20 }))), { ida: 20 });
  assert.deepEqual(plano(N.camposMudados(abriu, Object.assign({}, abriu, { ida: null }))), { ida: null });
  const ts = [dentista()], id = ts[0].id, muda = (campos) => { const l = plano(ts); N.aplicarOuDesfazer(l, { id, campos }, () => true); return l[0]; };
  assert.ok(!('ida' in muda({ onde: 'Boa Viagem' })), 'outro lugar, outro caminho');
  assert.ok(!('ida' in muda({ onde: null })));
  assert.equal(muda({ onde: 'rua do futuro,  120' }).ida, 40, 'o mesmo lugar, escrito de outro jeito');
  assert.equal(muda({ onde: 'Boa Viagem', ida: 25 }).ida, 25);
  assert.equal(muda({ titulo: 'Consulta' }).ida, 40);
  assert.ok(!('ida' in muda({ ida: null })));
});

test('ida: o app lembra o tempo de cada lugar, o da última vez', () => {
  const ts = [dentista({ data: '2026-11-02', ida: 30 }), dentista({ data: '2026-12-02', ida: 45 }), tar('Ensaio', '2026-12-10', '20:00', null, { onde: 'Casa Amarela' }), dentista({ data: '2026-12-09', ida: 60, apagadoEm: 1 })];
  assert.equal(N.idaDoLugar(ts, 'rua do futuro, 120'), 45);
  assert.equal(N.idaDoLugar(ts, 'Casa Amarela'), null);
  assert.equal(N.idaDoLugar(ts, ''), null);
});

test('ida: o caminho ocupa o dia nos horários livres, nas horas oferecidas e em "Encontrar horário"', () => {
  const ts = [dentista()];
  assert.deepEqual(plano(N.horariosLivres(ts, HOJE, { desde: '10:20', de: '08:00', ate: '18:00' })), [['10:30', '13:20'], ['14:45', '18:00']]);
  assert.ok(!plano(N.horasQueCabem(ts, { data: HOJE, hoje: HOJE, agora: '10:20', dura: 60 })).includes('13:00'));
  // e o caminho do que se quer marcar também: às 15:00, com 40 min de ida, a saída cairia dentro da consulta
  assert.ok(!plano(N.horasQueCabem(ts, { data: HOJE, hoje: HOJE, agora: '10:20', ida: 40 })).includes('15:00'));
  const vaos = plano(N.acharHorarios(ts, { inicio: HOJE, dias: 1, min: 60, de: '08:00', ate: '18:00', hoje: HOJE, agora: '10:20' }))[0].vaos;
  assert.deepEqual(vaos.map((v) => v.ate), ['13:20', '18:00']);
  // hoje, o que já não dá tempo de alcançar também não se oferece
  assert.ok(plano(N.horasQueCabem([], { data: HOJE, hoje: HOJE, agora: '10:20', ida: 120 })).every((h) => h > '12:20'));
});

test('ida: o conflito diz a hora de sair, e só fala do caminho quando os horários não coincidem', () => {
  const d = dentista(), reuniao = tar('Reunião', HOJE, '12:30', '13:30');
  assert.equal(N.textoConflito([reuniao], Object.assign({}, d)), 'Para chegar às 14:00 é preciso sair às 13:20, e Reunião vai até 13:30');
  assert.equal(N.textoConflito([d], { id: 'x', data: HOJE, hora: '12:30', fim: '13:30' }), 'Às 13:20 é hora de sair para Dentista');
  assert.equal(N.textoConflito([d], { id: 'x', data: HOJE, hora: '12:00', fim: '13:20' }), '');
  assert.match(N.textoConflito([d], { id: 'x', data: HOJE, hora: '14:10', fim: '15:00' }), /^Nesse horário você já tem: Dentista/);
  // no mesmo lugar não há caminho: quem já está lá não sai de novo
  const seguinte = tar('Raio X', HOJE, '14:45', '15:00', { onde: 'Rua do Futuro, 120', ida: 40 });
  assert.equal(N.textoConflito([d], seguinte), '');
  // sem término dito, o de antes é suposição: diz a hora dele, e não até quando vai
  assert.equal(N.textoConflito([tar('Ligação', HOJE, '13:00')], d), 'Para chegar às 14:00 é preciso sair às 13:20, e às 13:00 você tem Ligação');
});

test('ida: na coluna do dia, "sem folga" passa a olhar o tempo de caminho', () => {
  const r = (ts) => N.resumoDoDia(ts, HOJE, CTX), a = tar('Almoço', HOJE, '12:00', '13:30', { onde: 'Casa da Lia' });
  const p = r([a, dentista()]).seguidos;
  assert.equal(p.length, 1);
  assert.equal(N.textoSemFolga(p[0][0], p[0][1]), 'Não dá tempo: Almoço acaba às 13:30, e a saída para Dentista é às 13:20');
  assert.equal(r([tar('Almoço', HOJE, '12:00', '13:10', { onde: 'Casa da Lia' }), dentista()]).seguidos.length, 0);
  // 10 min de folga num caminho de 5: cabe, e não é mais "sem folga"
  assert.equal(r([tar('Almoço', HOJE, '12:00', '13:50', { onde: 'Casa da Lia' }), dentista({ ida: 5 })]).seguidos.length, 0);
  // sem o tempo de caminho, vale o de antes
  const s = r([tar('Almoço', HOJE, '12:00', '13:50', { onde: 'Casa da Lia' }), dentista({ ida: undefined })]).seguidos;
  assert.equal(N.textoSemFolga(s[0][0], s[0][1]), 'Sem folga: Almoço acaba às 13:50, e Dentista é em outro lugar às 14:00');
});

test('ida: o aviso se adianta da hora de sair, e outro vem na hora de sair', () => {
  const as = (h, m) => new Date(2026, 11, 16, h, m).getTime(), cfg = { antecedencia: 30, cats: [{ id: 'pessoal', nome: 'Pessoal' }] };
  const r = plano(N.planejarAvisos([dentista()], as(10, 20), cfg));
  assert.deepEqual(r.map((x) => x.quando), [as(12, 50), as(13, 20)]);
  assert.equal(r[0].corpo, '14:00–14:45 · Pessoal · Rua do Futuro, 120 · sair às 13:20 · em 30 min');
  assert.equal(r[1].corpo, '14:00–14:45 · Pessoal · Rua do Futuro, 120 · sair às 13:20 · agora');
  assert.ok(r.every((x) => x.inicio === as(13, 20)), 'o relativo que o sw.js refaz é o da saída');
  assert.equal(new Set(r.map((x) => x.chave)).size, 2);
  assert.deepEqual(plano(N.planejarAvisos([dentista({ aviso: 0 })], as(10, 20), cfg)).map((x) => x.quando), [as(13, 20)], '"na hora" é a hora de sair, uma vez só');
  assert.equal(N.planejarAvisos([dentista({ aviso: false })], as(10, 20), cfg).length, 0);
  const sem = plano(N.planejarAvisos([dentista({ ida: undefined })], as(10, 20), cfg));
  assert.deepEqual(sem.map((x) => [x.quando, x.corpo]), [[as(13, 30), '14:00–14:45 · Pessoal · Rua do Futuro, 120 · em 30 min']], 'sem o tempo de ida, tudo como antes');
  assert.equal(N.textoAvisoFicha(null, 30, 40), 'Aviso: 30 min antes de sair e na hora de sair');
  assert.equal(N.textoAvisoFicha(0, 30, 40), 'Aviso: na hora de sair');
  assert.equal(N.textoAvisoFicha(null, 30), 'Aviso: 30 min antes');
});

test('ida: entre aparelhos, o lugar e o tempo até ele andam juntos, e uma versão de antes não o apaga', () => {
  const b = plano(dentista()), a = Object.assign({}, b, { onde: 'Boa Viagem', ida: 25 }), r = Object.assign({}, b, { ida: 50 });
  const j = N.juntarTarefa(b, a, r, false).d;
  assert.deepEqual([j.onde, j.ida], ['Rua do Futuro, 120', 50], 'os dois mexeram: vale o par do mais recente');
  const j2 = N.juntarTarefa(b, a, Object.assign({}, b, { titulo: 'Consulta' }), false).d;
  assert.deepEqual([j2.titulo, j2.onde, j2.ida], ['Consulta', 'Boa Viagem', 25]);
  assert.equal(N.registroLido('t:' + b.id, b).ida, 40);
});

test('ida: escolher a hora de sair no quadro dá os minutos; depois do começo é a véspera, e mais de 12 h não vale', () => {
  assert.equal(N.idaDaSaida('14:00', '13:20'), 40);
  assert.equal(N.idaDaSaida('00:30', '23:50'), 40);
  assert.equal(N.idaDaSaida('14:00', '02:00'), 720);
  for (const [h, s] of [['14:00', '14:00'], ['14:00', '14:20'], ['14:00', '01:59'], ['14:00', null], [null, '13:00']]) assert.equal(N.idaDaSaida(h, s), null, h + ' ' + s);
  assert.equal(N.textoSalvo(HOJE, '14:00', HOJE, '14:45', 40), 'Salvo para hoje · 14:00 às 14:45 · sair às 13:20');
  assert.equal(N.textoSalvo(HOJE, '14:00', HOJE, '14:45'), 'Salvo para hoje · 14:00 às 14:45');
  assert.equal(N.textoSalvo(HOJE, null, HOJE, null, 40), 'Salvo para hoje');
});

test('ida: o "a seguir" chama pela hora de sair, mesmo com algo acontecendo; antes dela, só a diz', () => {
  const ts = [dentista()], em = (h, l = ts) => { const a = N.aSeguir(l, HOJE, h), t = N.textoASeguir(a); return [a.tipo, a.min, t.prefixo, t.destaque]; };
  assert.deepEqual(em('10:20'), ['proximo', 220, 'Próximo, 14:00', false]);
  assert.equal(N.textoASeguir(N.aSeguir(ts, HOJE, '10:20')).falado, 'Próximo, 14:00: Dentista, sair às 13:20');
  assert.deepEqual(em('12:37'), ['sair', 43, 'Sair em 43 min', true]);
  assert.deepEqual(em('13:20'), ['sair', 0, 'Sair agora', true]);
  assert.deepEqual(em('13:24'), ['sair', -4, 'Sair agora', true]);
  assert.deepEqual(em('13:25'), ['em', 35, 'Em 35 min', true], 'passados 5 min, volta a contar o começo');
  const almoco = tar('Almoço', HOJE, '12:00', '13:10', { onde: 'Casa da Lia' });
  assert.deepEqual(em('12:10', [almoco, ts[0]]), ['agora', 0, 'Agora, até 13:10', true]);
  assert.deepEqual(em('12:30', [almoco, ts[0]]), ['sair', 50, 'Sair em 50 min', true]);
  // o de depois, com caminho longo, chama antes do de antes
  assert.equal(N.aSeguir([tar('Ligação', HOJE, '15:00'), dentista({ hora: '15:30', fim: '16:00', ida: 60 })], HOJE, '14:10').titulo, 'Dentista');
});

test('ida: o recado de agora diz a hora da saída do próximo, enquanto ela não passou', () => {
  const agora = (h, m) => new Date(2026, 11, 16, h, m), r = (h, m, l) => N.recadoDeAgora(l, agora(h, m));
  assert.match(r(10, 20, [dentista()]), /^Hoje ainda tem Dentista, às 14:00\. A saída é às 13:20\. /);
  assert.match(r(10, 20, [dentista(), tar('Banco', HOJE, '17:00')]), /^Hoje ainda tem 2; o próximo é Dentista, às 14:00\. A saída é às 13:20\. /);
  assert.match(r(13, 30, [dentista()]), /^Hoje ainda tem Dentista, às 14:00\. Amanhã/);
  assert.doesNotMatch(r(10, 20, [tar('Banco', HOJE, '17:00')]), /saída/);
});

test('ida: na grade, o maior trecho do caminho que fica à vista', () => {
  const noDia = (d, outros, op = { inteira: true }) => { const b = N.gradeDaSemana([{ data: HOJE, tarefas: [d, ...outros] }], null, op).dias[0].blocos, r = N.caminhoLivre(b.find((x) => x.t === d), b); return [Math.round(r.pula * 60), Math.round(r.livre * 60)]; };
  const livre = (...outros) => noDia(dentista(), outros);
  assert.deepEqual(livre(), [0, 40]);
  assert.deepEqual(livre(tar('Almoço', HOJE, '12:00', '13:20')), [0, 40]);
  assert.deepEqual(livre(tar('Almoço', HOJE, '12:00', '13:30')), [10, 30], 'o texto desce para onde o almoço acaba');
  assert.deepEqual(livre(tar('Banco', HOJE, '13:30', '13:45')), [0, 10], 'o bloco de 15 min é desenhado com meia hora');
  assert.deepEqual(livre(tar('Oficina', HOJE, '12:00', '14:00')), [0, 0]);
  assert.deepEqual(livre(tar('Feira', HOJE, '08:00', '20:00')), [0, 0], 'dentro de outro: o caminho fica atrás dele');
  assert.deepEqual(livre(tar('Reunião', HOJE, '14:00', '15:00')), [0, 40], 'o que começa junto não cobre o caminho');
  assert.deepEqual(noDia(dentista({ ida: 120 }), [tar('Banco', HOJE, '12:30', '13:00')]), [60, 60], 'dos dois trechos, o maior');
  // sem as 24 horas (o celular deitado e o tablet), o lugar de cada um é a faixa dele
  assert.deepEqual(noDia(dentista(), [tar('Almoço', HOJE, '12:00', '13:30')], {}), [10, 30]);
  // de madrugada, a saída da véspera não sobe além do alto da grade
  assert.deepEqual(noDia(dentista({ hora: '00:20', fim: '01:00' }), []), [0, 20]);
});
