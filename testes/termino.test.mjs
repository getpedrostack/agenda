import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v19 (21/12/2026): quando o compromisso termina. O término é opcional; sem ele, o app conta 1 h por dentro e nunca o mostra.
// Segunda, 21/12/2026.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const H = '2026-12-21', ONTEM = '2026-12-20', AMANHA = '2026-12-22';
const t = (id, hora, fim, extra = {}) => Object.assign({ id, titulo: id, data: H, hora, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1 }, fim ? { fim } : {}, extra);

test('duração: a dita; atravessa a meia-noite; sem término, nada', () => {
  assert.equal(N.duracaoDe(t('a', '14:00', '16:30')), 150);
  assert.equal(N.duracaoDe(t('baile', '22:00', '02:00')), 240);
  assert.equal(N.duracaoDe(t('b', '14:00')), null);
  assert.equal(N.duracaoDe(t('c', '14:00', '14:00')), null); // término igual ao começo não vale
  assert.equal(N.duracaoDe(t('d', null, '16:00')), null);    // sem hora, não há término
  assert.equal(N.fimDepoisDe('14:00', 90), '15:30');
  assert.equal(N.fimDepoisDe('23:30', 60), '00:30');
  assert.deepEqual([30, 60, 90, 120, 200].map(N.textoDuracao), ['30 min', '1 h', '1 h 30', '2 h', '3 h 20']);
});

test('acontecendo: do começo ao término; sem término, 1 h; e o que começou ontem', () => {
  const em = (x, h, hoje = H) => N.acontecendo(x, hoje, h);
  const ensaio = t('ensaio', '21:00', '22:30');
  assert.deepEqual(['20:59', '21:00', '21:05', '22:29', '22:30'].map((h) => em(ensaio, h)), [false, true, true, true, false]);
  const sem = t('ligar', '14:00');
  assert.deepEqual(['14:00', '14:59', '15:00'].map((h) => em(sem, h)), [true, true, false]);
  const baile = t('baile', '22:00', '02:00', { data: ONTEM });
  assert.deepEqual(['00:30', '01:59', '02:00'].map((h) => em(baile, h)), [true, true, false]);
  assert.equal(em(Object.assign({}, ensaio, { feito: true }), '21:05'), false); // feito não está acontecendo
  // e não está atrasado enquanto acontece
  assert.equal(N.ehAtrasado(baile, H, '00:30'), false);
  assert.equal(N.ehAtrasado(baile, H, '02:10'), true);
  assert.equal(N.ehAtrasado(baile, H), true);
});

test('as linhas de hoje: agora, próximo e passou', () => {
  const dia = [t('cafe', '08:00'), t('reuniao', '14:00', '16:00'), t('dentista', '15:30'), t('aula', '19:00')];
  const est = (h) => plano(N.linhasDoDia(dia, H, H, h)).map((l) => l.estado);
  assert.deepEqual(est('13:00'), ['passou', 'proximo', null, null]);
  assert.deepEqual(est('14:30'), ['passou', 'agora', 'proximo', null]);
  assert.deepEqual(est('15:40'), ['passou', 'agora', 'agora', 'proximo']);
  assert.deepEqual(est('16:10'), ['passou', 'passou', 'agora', 'proximo']);
  const l = plano(N.linhasDoDia(dia, H, H, '14:30'))[1];
  assert.equal(l.fim, '16:00');
  assert.equal(l.andamento, 0.25);
  assert.equal(l.relativo, 'agora, faltam 1 h 30');
  assert.equal(plano(N.linhasDoDia(dia, H, H, '15:50'))[2].relativo, 'agora'); // sem término dito, não diz quanto falta
  assert.equal(plano(N.linhasDoDia(dia, H, H, '15:50'))[2].andamento, null);
});

test('a linha de agora: depois do que já começou, e dentro de quem tem término', () => {
  const dia = N.ordenarDia([t('cafe', '08:00'), t('reuniao', '14:00', '16:00'), t('aula', '19:00')]);
  assert.deepEqual(plano(N.linhaDeAgora(dia, H, '13:00')), { indice: 1, dentro: null });
  assert.deepEqual(plano(N.linhaDeAgora(dia, H, '14:30')), { indice: 2, dentro: 'reuniao' });
  assert.deepEqual(plano(N.linhaDeAgora(dia, H, '16:00')), { indice: 2, dentro: null });
  assert.deepEqual(plano(N.linhaDeAgora(dia, H, '19:10')), { indice: 3, dentro: null }); // sem término: a linha fica embaixo
});

test('compactas: só o que terminou', () => {
  const dia = [t('cafe', '08:00'), t('reuniao', '14:00', '16:00'), t('ligar', '14:20')];
  assert.deepEqual(plano(N.compactasHoje(dia, H, '14:30')), ['cafe']);
  assert.deepEqual(plano(N.compactasHoje(dia, H, '15:30')), ['cafe', 'ligar']);
});

test('a seguir: o que está acontecendo, a não ser que outro comece em menos de 1 h', () => {
  const s = (lista, h) => plano(N.aSeguir(lista, H, h));
  const dia = [t('reuniao', '14:00', '16:00'), t('dentista', '16:30')];
  assert.deepEqual([s(dia, '14:10').tipo, s(dia, '14:10').id, s(dia, '14:10').fim], ['agora', 'reuniao', '16:00']);
  assert.deepEqual([s(dia, '15:40').tipo, s(dia, '15:40').id, s(dia, '15:40').min], ['em', 'dentista', 50]);
  assert.equal(N.textoASeguir(N.aSeguir(dia, H, '14:10')).prefixo, 'Agora, até 16:00');
  assert.equal(N.textoASeguir(N.aSeguir([t('ligar', '14:00')], H, '14:10')).prefixo, 'Agora');
  const baile = t('baile', '22:00', '02:00', { data: ONTEM });
  assert.deepEqual([s([baile], '00:30').tipo, s([baile], '00:30').id], ['agora', 'baile']);
});

test('conflito de verdade: os intervalos se cruzam', () => {
  const lista = [t('Reunião', '14:00', '16:00'), t('Baile', '22:00', '02:00', { data: ONTEM })];
  const c = (o) => N.textoConflito(lista, Object.assign({ data: H }, o));
  assert.equal(c({ hora: '15:30' }), 'Nesse horário você já tem: Reunião, até 16:00');
  assert.equal(c({ hora: '16:00' }), '');                       // consecutivos não batem
  assert.equal(c({ hora: '13:00' }), '');
  assert.equal(c({ hora: '13:00', fim: '14:30' }), 'Nesse horário você já tem: 14:00 Reunião'); // o término foi dito: bate de verdade
  assert.equal(c({ hora: '01:00' }), 'Nesse horário você já tem: Baile, até 02:00'); // o de ontem que atravessa
  assert.equal(c({ hora: '03:00' }), '');
  assert.equal(c({ hora: '14:00' }), 'Nesse horário você já tem: Reunião');
});

test('livres e horas perto respeitam a duração', () => {
  const lista = [t('Reunião', '14:00', '17:00')];
  assert.deepEqual(plano(N.horariosLivres(lista, H, { de: '13:00', ate: '19:00' })), [['13:00', '14:00'], ['17:00', '19:00']]);
  assert.deepEqual(plano(N.horasPerto(lista, { data: H, hora: '15:00' })), ['17:00', '13:00']);
  assert.deepEqual(plano(N.horasPerto(lista, { data: H, hora: '15:00', fim: '17:00' })), ['17:00', '12:00']); // 2 h: só cabe às 12
});

test('mudar a hora leva o término junto; tirar a hora tira o término', () => {
  assert.deepEqual(plano(N.moverHora(t('a', '14:00', '16:00'), '15:00')), { hora: '15:00', fim: '17:00' });
  assert.deepEqual(plano(N.moverHora(t('a', '14:00', '16:00'), null)), { hora: null, fim: null });
  assert.deepEqual(plano(N.moverHora(t('a', '14:00'), '15:00')), { hora: '15:00', fim: null });
  const lista = [t('a', '14:00', '16:00')];
  const r = N.aplicarOuDesfazer(lista, { id: 'a', campos: { hora: '09:30' } }, () => true);
  assert.equal(r.ok, true);
  assert.deepEqual([lista[0].hora, lista[0].fim], ['09:30', '11:30']);
  N.aplicarOuDesfazer(lista, { id: 'a', campos: { fim: null } }, () => true);
  assert.equal('fim' in lista[0], false);
  N.aplicarOuDesfazer(lista, { id: 'a', campos: { fim: '10:00' } }, () => true);
  N.aplicarOuDesfazer(lista, { id: 'a', campos: { hora: null } }, () => true);
  assert.deepEqual([lista[0].hora, 'fim' in lista[0]], [null, false]);
});

test('novo, cópia e série levam o término', () => {
  const agora = new Date(2026, 11, 21, 9, 0);
  const novo = N.novaTarefa({ titulo: 'Ensaio', data: H, hora: '19:00', fim: '22:00', cat: 'forro' }, agora);
  assert.equal(novo.fim, '22:00');
  assert.equal('fim' in N.novaTarefa({ titulo: 'Ensaio', data: H, hora: null, fim: '22:00', cat: 'forro' }, agora), false);
  assert.equal(N.copiaPara(novo, AMANHA).fim, '22:00');
  const regra = N.regraDoFormulario(Object.assign(N.formularioVazio(), { tipo: 'semana', dias: [3] }), '2026-12-23');
  const serie = N.criarSerie({ titulo: 'Aula', data: '2026-12-23', hora: '19:00', fim: '20:30', cat: 'forro', nota: '', fotos: [] }, regra, H, agora);
  assert.ok(serie.length > 40 && serie.every((x) => x.fim === '20:30'));
  // "Este e os próximos": a hora nova leva o término de todos
  const r = N.editarOcorrencia(serie, serie[2].id, { hora: '18:00' }, { modo: 'proximos' }, H, agora);
  assert.deepEqual([r.tarefas[1].hora, r.tarefas[1].fim, r.tarefas[2].hora, r.tarefas[2].fim, r.tarefas[9].fim], ['19:00', '20:30', '18:00', '19:30', '19:30']);
});

test('dados: término inválido sai só ele; o backup leva o término', () => {
  const salvo = JSON.stringify({ tarefas: [t('a', '14:00', '16:00'), t('b', '14:00', 'xx'), t('c', null, '16:00'), t('d', '14:00', '14:00')] });
  const lido = N.carregar(salvo);
  const ts = (lido.estado || lido).tarefas;
  assert.deepEqual(plano(ts).map((x) => [x.id, x.fim || null]), [['a', '16:00'], ['b', null], ['c', null], ['d', null]]);
  const v = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [t('a', '14:00', '16:00'), t('b', '14:00', 'xx')], fotos: {} });
  assert.equal(v.ok, true);
  assert.deepEqual(plano(v.tarefas).map((x) => x.fim || null), ['16:00', null]);
});

test('fechar o dia: o que está acontecendo ainda não ficou para trás', () => {
  const lista = [t('almoco', '12:30'), t('ensaio', '19:00', '22:00')];
  const r = N.fecharDia(lista, new Date(2026, 11, 21, 20, 0));
  assert.deepEqual(plano([r.ficaram.map((x) => x.id), r.ainda.map((x) => x.id)]), [['almoco'], ['ensaio']]);
  assert.match(N.recadoDeAgora(lista, new Date(2026, 11, 21, 20, 0)), /^Agora: ensaio, até 22:00\./);
});

test('por extenso: das tantas às tantas', () => {
  assert.equal(N.quandoPorExtenso(H, '14:00', H, '16:30'), 'Hoje, segunda, 21 de dezembro · 14:00 às 16:30');
  assert.equal(N.quandoPorExtenso(H, '14:00', H), 'Hoje, segunda, 21 de dezembro · 14:00');
});

test('o término falado', () => {
  const pede = (x) => { const r = plano(N.entenderPedido(x, { tarefas: [], listas: [], agora: new Date(2026, 11, 21, 9, 0) })); return [r.titulo, r.data, r.hora, r.fim || null]; };
  assert.deepEqual(pede('reunião amanhã das 14 às 16'), ['Reunião', AMANHA, '14:00', '16:00']);
  assert.deepEqual(pede('ensaio quarta às 19h até as 22h'), ['Ensaio', '2026-12-23', '19:00', '22:00']);
  assert.deepEqual(pede('ensaio com o trio amanhã às 7 da noite por duas horas'), ['Ensaio com o trio', AMANHA, '19:00', '21:00']);
  assert.deepEqual(pede('consulta amanhã às 10 com duração de uma hora e meia'), ['Consulta', AMANHA, '10:00', '11:30']);
  assert.deepEqual(pede('reunião rápida amanhã às 10 durante 30 minutos'), ['Reunião rápida', AMANHA, '10:00', '10:30']);
  assert.deepEqual(pede('baile sábado das dez da noite às duas da manhã'), ['Baile', '2026-12-26', '22:00', '02:00']);
  assert.deepEqual(pede('dentista amanhã às 15h'), ['Dentista', AMANHA, '15:00', null]);
  const c = (x, hora) => plano(N.correcaoDita(x, new Date(2026, 11, 21, 9, 0), { hora }));
  assert.deepEqual(c('até as 17', '15:00'), { fim: '17:00' });
  assert.deepEqual(c('por duas horas', '15:00'), { fim: '17:00' });
});

test('a grade da semana: posição é hora, altura é duração, coincidentes lado a lado', () => {
  const dias = [{ data: H, tarefas: [t('sem', null), t('a', '09:00', '11:00'), t('b', '10:00', '10:15'), t('c', '11:00'), t('d', '14:00')] }, { data: AMANHA, tarefas: [t('baile', '22:00', '02:00', { data: AMANHA })] }];
  const g = plano(N.gradeDaSemana(dias));
  assert.deepEqual([g.de, g.ate], [7, 24]);                       // 7 às 22 no mínimo; o baile abre até a meia-noite
  assert.deepEqual(g.dias[0].semHora.map((x) => x.id), ['sem']);
  const b = Object.fromEntries(g.dias[0].blocos.map((x) => [x.t.id, x]));
  assert.deepEqual([b.a.de, b.a.dura, b.a.faixa, b.a.faixas, b.a.semFim], [2, 2, 0, 2, false]);
  assert.deepEqual([b.b.de, b.b.dura, b.b.faixa, b.b.faixas, b.b.curto], [3, 0.5, 1, 2, true]); // 15 min: a altura mínima, meia hora
  assert.deepEqual([b.c.faixa, b.c.faixas, b.c.semFim, b.c.dura], [0, 1, true, 1]);             // consecutivo não divide
  assert.deepEqual([b.d.de, b.d.faixas], [7, 1]);
  const baile = g.dias[1].blocos[0];
  assert.deepEqual([baile.de, baile.dura, baile.atravessa], [15, 2, true]);
  assert.deepEqual(plano(N.gradeDaSemana([{ data: H, tarefas: [t('cedo', '05:30')] }], 23 * 60 + 40)).de, 5);
  assert.deepEqual(plano(N.gradeDaSemana([{ data: H, tarefas: [] }], 23 * 60 + 40)).ate, 24);
});

test('a grade da semana: sem término, o bloco pode descer até o próximo começo do dia; com término, a altura é a duração', () => {
  const cabe = (tarefas, agora = null) => Object.fromEntries(plano(N.gradeDaSemana([{ data: H, tarefas }], agora)).dias[0].blocos.map((x) => [x.t.id, x.cabe]));
  assert.deepEqual(cabe([t('a', '09:00'), t('b', '11:30', '12:30'), t('c', '14:00')]), { a: 2.5, b: 1, c: 8 }); // o último vai até o pé da grade, às 22:00
  assert.deepEqual(cabe([t('a', '09:00'), t('b', '10:00')]).a, 1);                                               // consecutivo: nem um pouco a mais
  assert.deepEqual(cabe([t('a', '09:00'), t('b', '09:30'), t('c', '10:15')]), { a: 1.25, b: 12.5, c: 11.75 });   // ao lado não conta, embaixo sim
  assert.deepEqual(cabe([t('a', '23:30')]).a, 0.5);                                                              // nada passa da meia-noite
  assert.deepEqual(cabe([t('a', '09:00', '09:15'), t('b', '12:00')]).a, 0.5);                                    // com término, só a altura que se lê
});

test('a grade da semana: o último da noite, sem término, tem onde descer o nome', () => {
  const g = (...x) => { const r = plano(N.gradeDaSemana([{ data: H, tarefas: [t('a', ...x)] }])); return [r.ate, r.dias[0].blocos[0].cabe]; };
  assert.deepEqual(g('21:00'), [23, 2]);            // a grade acabava às 22:00 e o nome virava "Baile no Clube da…", com a noite livre
  assert.deepEqual(g('20:30'), [23, 2.5]);
  assert.deepEqual(g('20:00'), [22, 2]);            // já havia espaço: a grade não cresce
  assert.deepEqual(g('21:00', '22:00'), [22, 1]);   // com término, a altura é a duração: nada a abrir
  assert.deepEqual(g('23:00'), [24, 1]);            // nada passa da meia-noite
});

test('o intervalo escrito: "das 14h às 16h", "19:00-22:00"; e o que não é intervalo', () => {
  const l = (x) => { const r = N.lerFrase(x, H); return [r.data, r.hora, r.termina || null, r.tituloLimpo]; };
  assert.deepEqual(l('Reunião amanhã das 14h às 16h'), [AMANHA, '14:00', '16:00', 'Reunião']);
  assert.deepEqual(l('Ensaio 19:00-22:00'), [null, '19:00', '22:00', 'Ensaio']);
  assert.deepEqual(l('Ensaio quarta 19h até 22h30'), ['2026-12-23', '19:00', '22:30', 'Ensaio']);
  assert.deepEqual(l('Reunião das 14 às 16 amanhã'), [AMANHA, '14:00', '16:00', 'Reunião']);
  assert.deepEqual(l('Baile sábado 22h às 2h'), ['2026-12-26', '22:00', '02:00', 'Baile']);
  assert.deepEqual(l('Churrasco das 9 às 3'), [null, '09:00', '15:00', 'Churrasco']);
  assert.deepEqual(l('Comprar 10 a 12 ovos'), [null, null, null, 'Comprar 10 a 12 ovos']);
  assert.deepEqual(l('Mesa na sala 10-12'), [null, null, null, 'Mesa na sala 10-12']);
  assert.deepEqual(l('Dentista 15h'), [null, '15:00', null, 'Dentista']);
});

test('um número e uma hora não são um intervalo; "das 10 da manhã às 2 da tarde" começa às 10', () => {
  const l = (x) => { const r = N.lerFrase(x, H); return [r.data, r.hora, r.termina || null, r.tituloLimpo]; };
  assert.deepEqual(l('Dentista dia 5 às 10h'), ['2027-01-05', '10:00', null, 'Dentista']);
  assert.deepEqual(l('Dentista dia 5-10h'), ['2027-01-05', '10:00', null, 'Dentista']);
  for (const x of ['Sala 3 às 14h', 'Turma 2 às 9h', 'Aula 3 às 14h', 'Sala 3 - 14h', 'Show 20h a 5 reais', 'Almoço 12h a 15 reais', 'Churrasco 12h até 20 pessoas', 'Dentista sexta 11 às 15h']) assert.equal(l(x)[1], null, x);
  assert.deepEqual(l('Dentista dia 5 das 10h às 11h'), ['2027-01-05', '10:00', '11:00', 'Dentista']);
  assert.deepEqual(l('Reunião das 10 da manhã às 2 da tarde'), [null, '10:00', '14:00', 'Reunião']);
  assert.deepEqual(l('Baile das 10 da noite às 2 da manhã'), [null, '22:00', '02:00', 'Baile']);
  assert.deepEqual(l('Reunião das 2 às 4 da tarde'), [null, '14:00', '16:00', 'Reunião']);
  assert.deepEqual(l('Aula das 7h às 9h da noite amanhã'), [AMANHA, '19:00', '21:00', 'Aula']);
  assert.deepEqual(l('Expediente das 8 às 6'), [null, '08:00', '18:00', 'Expediente']);
  assert.deepEqual(l('Café das 5 às 7'), [null, '17:00', '19:00', 'Café']);
  assert.deepEqual(l('Aula 14h-15h e 16h-17h'), [null, null, null, 'Aula 14h-15h e 16h-17h'], 'dois intervalos: ambíguo');
  assert.deepEqual(l('Dentista 5-10h'), [null, '05:00', '10:00', 'Dentista']);
  assert.deepEqual(l('Reunião das 2 às 4h'), [null, '14:00', '16:00', 'Reunião']);
  assert.deepEqual(l('Loja 9h às 3h'), [null, '09:00', '15:00', 'Loja']);
  assert.equal(l('Reunião 10h às 10h')[1], null, 'a mesma hora duas vezes não é um intervalo');
});

test('conflito: com o término dito, o que começa no meio está nesse horário; sem ele, fica "perto disso"', () => {
  const T = [t('Dentista', '15:00', null, { data: AMANHA })];
  assert.equal(N.textoConflito(T, { data: AMANHA, hora: '14:00', fim: '16:30' }), 'Nesse horário você já tem: 15:00 Dentista');
  assert.equal(N.textoConflito(T, { data: AMANHA, hora: '14:30' }), 'Perto disso você já tem: 15:00 Dentista');
  assert.equal(N.textoConflito(T, { data: AMANHA, hora: '14:00', fim: '15:00' }), '', 'um termina quando o outro começa');
});
