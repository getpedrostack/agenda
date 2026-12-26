import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v36: Planejar. O que espera um horário, e até duas propostas que cabem de verdade para cada um. Nada se grava sem a pessoa escolher.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-16'; // uma quarta-feira
const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'torrefacao', nome: 'Torrefação' }, { id: 'forro', nome: 'Forró' }, { id: 'saude', nome: 'Saúde' }].map((c) => Object.assign({ cor: '#5bb8bd' }, c));
const OPC = { cats: CATS, hoje: HOJE, agora: '10:20' };
let n = 0;
const dia = (k) => N.somaDias(HOJE, k);
const tar = (titulo, data, hora = null, fim = null, extra = {}) => Object.assign({ id: 'p' + ++n, titulo, data, hora, cat: 'pessoal', nota: '', fotos: [], feito: data < HOJE, criadoEm: n }, fim ? { fim } : {}, extra);
const serie = (id, regra, extra = {}) => ({ serie: Object.assign({ id, regra, indice: 0, ate: dia(60) }, extra) });
const afazer = (...textos) => [{ id: 'L', nome: 'A fazer', itens: textos.map((texto, i) => ({ id: 'i' + i, texto, feito: false })), vinculos: [] }];
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const quem = (r) => plano(r.itens.map((x) => x.titulo));

test('plano: esperam os atrasados, os sem hora de hoje aos próximos dias e a lista "A fazer", nessa ordem', () => {
  const ts = [
    tar('Banco', HOJE, '15:00'), tar('Comprar sacaria', HOJE), tar('Contas do mês', dia(3)), tar('Longe demais', dia(7)),
    tar('Orçamento', dia(-6), '10:00', null, { feito: false }), tar('Conta de luz', dia(-1), null, null, { feito: false }), tar('Já feito', HOJE, null, null, { feito: true }),
    tar('Não rolou', HOJE, null, null, { estado: 'naoRolou' }), tar('Apagado', HOJE, null, null, { apagadoEm: Date.UTC(2026, 11, 15) }),
  ];
  const listas = [{ id: 'M', nome: 'Mercado', itens: [{ id: 'm', texto: 'Arroz', feito: false }], vinculos: [] }, ...afazer('Trocar a lâmpada')];
  listas[1].itens.push({ id: 'pronto', texto: 'Já risquei', feito: true });
  const r = N.planoDoTempo(ts, listas, OPC);
  assert.deepEqual(quem(r), ['Orçamento', 'Conta de luz', 'Comprar sacaria', 'Contas do mês', 'Trocar a lâmpada']);
  assert.deepEqual(plano(r.itens.map((x) => N.textoDaEspera(x, HOJE))), ['Atrasado, qui 10 dez às 10:00', 'Atrasado, ontem', 'Hoje, sem hora', 'Sáb 19, sem hora', 'Da lista A fazer']);
  assert.equal(r.mais, 0);
});

test('plano: uma data não é uma tarefa, e o que dura vários dias ou se repete sem hora fica como a pessoa quis', () => {
  const diaria = { freq: 'dia', intervalo: 1, inicio: dia(1), fim: { tipo: 'data', data: dia(3) } };
  const ts = [tar('Aniversário de Lia', dia(2)), tar('Feriado', dia(2)), tar('Férias', dia(1)), tar('Vencimento do boleto', dia(1)), tar('Viagem para Garanhuns', dia(4)), tar('Dia de São João', dia(2)),
    tar('Feira', dia(1), null, null, serie('v', diaria)), tar('Regar as plantas', dia(1), null, null, serie('w', { freq: 'semana', intervalo: 1, dias: [4], inicio: dia(1), fim: { tipo: 'nunca' } }))];
  assert.deepEqual(quem(N.planoDoTempo(ts, [], OPC)), []);
  assert.deepEqual(quem(N.planoDoTempo([tar('Feriar a máquina', dia(1)), tar('Comprar presente de aniversário', dia(1))], [], OPC)), ['Feriar a máquina', 'Comprar presente de aniversário'], 'só quando é o nome da data');
});

test('plano: de uma série, só o atrasado que "Trazer para hoje" traria', () => {
  const regra = { freq: 'semana', intervalo: 1, dias: [1, 2, 3], inicio: dia(-9), fim: { tipo: 'nunca' } }, s = (k) => tar('Remédio', dia(k), '08:00', null, Object.assign({ feito: false }, serie('r', regra)));
  assert.deepEqual(quem(N.planoDoTempo([s(-2), s(-1), s(0)], [], OPC)), [], 'com o de hoje na agenda, os que passaram não se empilham');
  const so = N.planoDoTempo([s(-8), s(-1)], [], OPC);
  assert.deepEqual(plano(so.itens.map((x) => x.data)), [dia(-1)]);
});

test('plano: o que já tem dia fica nele; sem lugar nele, vai para o seguinte', () => {
  const r = N.planoDoTempo([tar('Contas', dia(2))], [], OPC).itens[0];
  assert.deepEqual(plano(r.propostas.map((p) => p.data)), [dia(2), dia(2)]);
  assert.ok(Math.abs(min(r.propostas[0].hora) - min(r.propostas[1].hora)) >= 120, 'a segunda é outra parte do dia');
  const cheio = (titulo) => N.planoDoTempo([tar(titulo, dia(2)), tar('Feira', dia(2), '06:00', '23:00')], [], OPC).itens[0];
  assert.deepEqual(plano(cheio('Arrumar a estante').propostas.map((p) => p.data)), [dia(3), dia(4)]);
  // v38: a sexta está cheia, e o dia seguinte é sábado. Uma conta passa para os dois primeiros dias úteis: o nome dela diz que dia serve (era [dia(3), dia(4)])
  assert.deepEqual(plano(cheio('Contas').propostas.map((p) => p.data)), [dia(5), dia(6)]);
});

test('plano: aprende com o nome, sem os números: a hora, a duração e o dia de sempre', () => {
  const lotes = [21, 22, 23].map((k, i) => tar('Torra do Catuaí, lote ' + k, dia(-7 * (i + 1)), '09:30', '10:45', { cat: 'torrefacao' }));
  const r = N.planoDoTempo([...lotes, tar('Torra do Catuaí, lote 24', dia(1), null, null, { cat: 'torrefacao' })], [], OPC).itens[0];
  const { motivos, ...primeira } = plano(r.propostas[0]); // v38: os motivos por extenso vêm junto, para quem quiser vê-los
  assert.deepEqual(primeira, { data: dia(1), hora: '09:30', fim: '10:45', porque: 'a hora de sempre' });
  assert.deepEqual(motivos, ['Das últimas 3 vezes, todas foram às 09:30.', 'O dia está livre.']);
  // três segundas seguidas: a hora de sempre, ainda hoje; ou na segunda, que é o dia dele
  const entregas = [1, 2, 3].map((k) => tar('Entregar no Mercado', dia(-2 - 7 * k), '15:00', '16:00', { cat: 'torrefacao' }));
  const e = N.planoDoTempo([...entregas, tar('Entregar no Mercado', dia(-2), '15:00', '16:00', { cat: 'torrefacao', feito: false })], [], OPC).itens[0];
  assert.deepEqual(plano(e.propostas.map((p) => [p.data, p.hora, p.fim])), [[HOJE, '15:00', '16:00'], [dia(5), '15:00', '16:00']]);
  assert.equal(N.familiaDoTitulo('Torra do Catuaí, lote 24'), N.familiaDoTitulo('torra do catuai  lote 7'));
  assert.equal(N.familiaDoTitulo('Reunião 2ª fase'), 'reuniao fase');
});

test('plano: o que ficou em aberto não ensina hora; o término só vem quando se sabe a duração', () => {
  const r = N.planoDoTempo([tar('Orçamento', dia(-6), '10:00', null, { feito: false })], [], OPC).itens[0];
  // v38: um orçamento é coisa de horário comercial, e a proposta diz isso no lugar de "dia livre"; o palpite aparece como palpite nos motivos
  const { motivos, ...primeira } = plano(r.propostas[0]);
  assert.deepEqual(primeira, { data: HOJE, hora: '11:00', fim: null, porque: 'horário comercial' }, 'hoje ainda, e não a mesma hora daqui a uma semana');
  assert.ok(motivos.includes('Pelo nome, parece coisa de dia útil, em horário comercial.'));
  assert.equal(r.dura, null);
  assert.equal(N.planoDoTempo([tar('Orçamento', dia(-6), '10:00', '10:30', { feito: false })], [], OPC).itens[0].propostas[0].fim, '11:30');
});

test('plano: "da última vez" é só a última; das outras, diz que foi uma delas', () => {
  const foi = (h, k) => tar('Visita ao fornecedor', dia(-k), h, null, { feito: true }), pede = tar('Visita ao fornecedor', dia(1));
  const de = (...antes) => N.planoDoTempo([...antes, pede], [], OPC).itens[0].propostas.map((p) => [p.hora, p.porque, p.motivos[0]]);
  assert.deepEqual(plano(de(foi('14:00', 7))[0]), ['14:00', 'como da última vez', 'Da última vez que você marcou isso, foi às 14:00.']);
  const varias = plano(de(foi('14:00', 7), foi('09:00', 14), foi('16:00', 21)));
  for (const [hora, porque, motivo] of varias.filter((x) => ['09:00', '16:00'].includes(x[0]))) assert.deepEqual([porque, motivo], ['como de outra vez', 'Uma das últimas 3 vezes foi às ' + hora + '.']);
  assert.deepEqual(varias.map((x) => x[1]), ['como da última vez', 'como de outra vez'], 'a mais nova vem primeiro');
});

test('plano: o costume e a preferência dizem o dia da semana, e não que o feriado sirva', () => {
  const vespera = (cats, ...ts) => N.planoDoTempo(ts, [], { cats, hoje: '2026-12-24', agora: '21:30' }).itens[0], antes = (titulo, hora, k) => [1, 2, 3].map((n) => tar(titulo, N.somaDias('2026-12-25', -7 * n - k), hora, null, { feito: true }));
  for (const [titulo, hora, k] of [['Aula de acordeão', '19:00', 0], ['Academia', '07:00', 0], ['Reunião com Cláudio', '15:00', 0], ['Aula de acordeão', '19:00', 2]]) {
    const x = vespera(CATS, ...antes(titulo, hora, k), tar(titulo, '2026-12-23', null, null, { feito: false }));
    assert.ok(x.propostas.length === 2 && x.propostas.every((p) => p.data !== '2026-12-25'), titulo + ': ' + JSON.stringify(plano(x.propostas)));
  }
  const naSexta = vespera(comPlano({ pessoal: { dias: [5] } }), tar('Pagar conta de luz', '2026-12-23', null, null, { feito: false }));
  assert.notEqual(naSexta.propostas[0].data, '2026-12-25', JSON.stringify(plano(naSexta.propostas)));
  // para o que é de feriado, ele serve, e a explicação diz qual é
  const almoco = vespera(CATS, tar('Almoço com a família', '2026-12-25'));
  assert.ok(almoco.propostas[0].data === '2026-12-25' && almoco.propostas[0].motivos.includes('Este dia é feriado: Natal.'), JSON.stringify(plano(almoco.propostas)));
});

test('plano: as duas opções de um mesmo item são uma ou outra: a segunda não diz que vem depois da primeira', () => {
  for (const titulo of ['Arrumar a estante', 'Visita ao fornecedor']) {
    const [a, b] = N.planoDoTempo([tar(titulo, dia(1))], [], OPC).itens[0].propostas;
    assert.equal(a.data, b.data, 'as duas no dia que a pessoa escolheu');
    for (const p of [a, b]) assert.ok(!/livre (desde|até)|intervalo/.test(p.porque) && p.motivos.includes('O dia está livre.') && !p.motivos.some((m) => m.includes(titulo)), JSON.stringify(plano(p)));
  }
});

test('plano: a hora de costume da categoria pede três vezes, e um título repetido não vale por todos', () => {
  const dela = (h, k) => tar('Assunto ' + 'abcdefgh'[k], dia(-1 - k), h, null, { cat: 'torrefacao' });
  const com = N.planoDoTempo([dela('14:00', 1), dela('14:00', 2), dela('14:00', 5), tar('Sacaria', dia(1), null, null, { cat: 'torrefacao' })], [], OPC).itens[0].propostas[0];
  assert.deepEqual(plano([com.hora, com.porque]), ['14:00', 'hora de costume']);
  assert.ok(com.motivos.includes('Você costuma marcar Torrefação às 14:00.'), 'e "Por quê?" diz de onde veio: ' + com.motivos); // v39
  assert.ok(!com.motivos.some((m) => /^Às \d/.test(m)), 'na tela, a frase vem depois de "Amanhã às 14:00"'); // v40
  const repetido = Array.from({ length: 8 }, (_, k) => tar('Aula', dia(-7 * (k + 1)), '19:00', '20:00', { cat: 'forro' })).concat(tar('Estudo', dia(1), null, null, { cat: 'forro' }));
  assert.doesNotMatch(N.planoDoTempo(repetido, [], OPC).itens[0].propostas.map((p) => p.porque).join(), /como d|sempre|costume/, 'o costume da Aula não é o do Estudo nem o do Forró inteiro');
});

test('plano: o caminho conta: a saída não pode já ter passado nem cair em cima de outro', () => {
  const dentista = tar('Dentista', dia(-1), '08:00', '09:00', { feito: false, onde: 'Rua do Futuro, 120', ida: 60 });
  const r = N.planoDoTempo([dentista, tar('Reunião', HOJE, '11:00', '13:30', { onde: 'Cooperativa' })], [], OPC).itens[0];
  for (const p of r.propostas) if (p.data === HOJE) assert.ok(min(p.hora) - 60 >= min('13:30'), p.hora);
  assert.equal(r.propostas[0].data, HOJE);
});

// Agendas sorteadas: qualquer que seja a semana, uma proposta nunca cai no passado, em cima de algo ou em cima de outra proposta.
const AGENDAS = Number(process.env.AGENDAS) || 60; // AGENDAS=300 para uma volta mais longa
test('plano: um feriado só é proposto a quem já está nele ou não tem outro dia; a festa que não é folga não conta', () => {
  const opc = (hoje, agora = '10:20') => ({ cats: CATS, hoje, agora }), dias = (r) => plano(r.itens.flatMap((x) => x.propostas.map((p) => p.data)));
  const luz = tar('Pagar conta de luz', '2026-12-23', null, null, { feito: false });
  const r = N.planoDoTempo([luz], afazer('Trocar a lâmpada', 'Ligar para a operadora'), opc('2026-12-24', '21:30'));
  assert.equal(dias(r).length, 6);
  assert.ok(!dias(r).includes('2026-12-25'), 'no Natal, não: ' + dias(r));
  // v38: o Natal cai numa sexta. A conta de luz e a operadora esperam a segunda, o primeiro dia útil; a lâmpada não precisa (antes, tudo ia para o sábado)
  const de = (t) => plano(r.itens.find((x) => x.titulo === t).propostas.map((p) => p.data));
  assert.equal(de('Pagar conta de luz')[0], '2026-12-28', 'o próximo dia útil');
  assert.equal(r.itens[0].propostas[0].porque, 'próximo dia útil');
  assert.equal(de('Ligar para a operadora')[0], '2026-12-28');
  assert.equal(de('Trocar a lâmpada')[0], '2026-12-26', 'o dia seguinte serve');
  const sempreNaSexta = [1, 2, 3].map((k) => tar('Lavar a cafeteira', N.somaDias('2026-12-25', -7 * k), '09:00', null, { feito: true }));
  assert.ok(!dias(N.planoDoTempo([...sempreNaSexta, tar('Lavar a cafeteira', '2026-12-23', null, null, { feito: false })], [], opc('2026-12-24'))).includes('2026-12-25'), 'nem o que é sempre na sexta');
  assert.equal(N.planoDoTempo([tar('Assar o peru', '2026-12-25')], [], opc('2026-12-24')).itens[0].propostas[0].data, '2026-12-25', 'a pessoa já o tinha posto lá');
  const cheia = [24, 26, 27, 28, 29, 30].map((d) => tar('Feira ' + d, '2026-12-' + d, '07:00', '22:00'));
  assert.equal(N.planoDoTempo([...cheia, luz], [], opc('2026-12-24')).itens[0].propostas[0].data, '2026-12-25', 'só sobrou ele');
  assert.equal(N.feriadoDe('2028-06-13').tipo, 'festa');
  assert.equal(dias(N.planoDoTempo([tar('Pagar conta de luz', '2028-06-11', null, null, { feito: false })], [], opc('2028-06-12', '21:30')))[0], '2028-06-13', 'Santo Antônio não é folga');
});

test('plano: em agendas sorteadas, toda proposta cabe, e marcar todas de uma vez não cria conflito', () => {
  let x = 20261224, quantas = 0, vazias = 0;
  const r = () => (x = (x * 48271) % 2147483647) / 2147483647, de = (l) => l[Math.floor(r() * l.length)], hh = (m) => N.relogio(((m % 1440) + 1440) % 1440);
  for (let k = 0; k < AGENDAS; k++) {
    const agora = hh(Math.floor(r() * 1440)), ts = [], quantos = 3 + Math.floor(r() * 60);
    for (let i = 0; i < quantos; i++) {
      const m = 300 + 15 * Math.floor(r() * 72), sem = r() < 0.25, lugar = de(['', '', 'Cooperativa', 'Teatro']);
      ts.push(tar(de(['Torra', 'Entrega', 'Reunião', 'Ensaio', 'Treino', 'Consulta']) + ' ' + (i % 5), dia(Math.floor(r() * 14) - 5), sem ? null : hh(m), !sem && r() < 0.7 ? hh(m + de([15, 30, 60, 90, 180, 360])) : null,
        Object.assign({ cat: de(CATS).id, feito: r() < 0.4 }, lugar ? { onde: lugar } : {}, lugar && !sem && r() < 0.5 ? { ida: de([15, 40, 90]) } : {})));
    }
    const listas = afazer(...Array.from({ length: Math.floor(r() * 6) }, (_, i) => 'Coisa ' + i)), res = N.planoDoTempo(ts, listas, Object.assign({}, OPC, { agora })), vistas = [];
    assert.equal(JSON.stringify(res.itens.map((i) => i.chave)), JSON.stringify([...new Set(res.itens.map((i) => i.chave))]));
    for (const i of res.itens) {
      if (!i.propostas.length) vazias++;
      for (const p of i.propostas) {
        quantas++;
        const onde = [k, i.titulo, p.data, p.hora].join(' ');
        assert.ok(p.data >= HOJE && p.data <= dia(6), onde);
        assert.ok(p.data > HOJE || min(p.hora) - (i.ida || 0) >= min(agora) + 15, 'já passou: ' + onde);
        assert.equal(N.textoConflito(ts, { id: i.id || null, data: p.data, hora: p.hora, fim: p.fim, onde: i.onde, ida: i.ida }), '', onde);
        const a = min(p.hora), b = a + i.min;
        for (const v of vistas) assert.ok(v.data !== p.data || a >= v.b || b <= v.a, 'duas no mesmo lugar: ' + onde);
        vistas.push({ data: p.data, a, b });
      }
    }
    const escolhas = res.itens.filter((i) => i.propostas.length).map((i) => ({ x: i, p: i.propostas[0] })), antes = JSON.stringify([ts, listas]);
    const m = N.marcarNoPlano(ts, listas, escolhas, new Date(2026, 11, 16, 10, 20));
    assert.equal(JSON.stringify([ts, listas]), antes, 'não muda o que recebeu');
    assert.equal(m.ids.length, escolhas.length);
    assert.equal(m.tarefas.length, ts.length + escolhas.filter((e) => e.x.itemId).length);
    for (const id of m.ids) { const t = m.tarefas.find((y) => y.id === id); assert.equal(N.textoConflito(m.tarefas, t), '', k + ' ' + t.titulo); }
    assert.equal(N.carregar(JSON.stringify({ versao: 1, tarefas: m.tarefas, cats: CATS }), new Date(2026, 11, 16)).estado.tarefas.length, m.tarefas.length, 'todas valem');
  }
  assert.ok(quantas > 10 * AGENDAS, quantas + ' propostas');
  assert.ok(vazias < quantas / 50, vazias + ' sem proposta');
});

test('plano: marcar leva só o dia e a hora; a ocorrência fica solta; o item vira compromisso e sai da lista', () => {
  const t = tar('Dentista', dia(-1), '08:00', '09:00', { feito: false, onde: 'Clínica', ida: 30, nota: 'levar o exame', fotos: ['f1'], aviso: 60 }), s = tar('Aula', dia(-1), '19:00', '20:00', Object.assign({ feito: false }, serie('a', { freq: 'semana', intervalo: 1, dias: [2], inicio: dia(-8), fim: { tipo: 'nunca' } })));
  const listas = afazer('Trocar a lâmpada', 'Ligar para a operadora'), r = N.planoDoTempo([t, s], listas, OPC), de = (nome) => r.itens.find((x) => x.titulo === nome);
  const m = N.marcarNoPlano([t, s], listas, ['Dentista', 'Aula', 'Trocar a lâmpada'].map((nome) => ({ x: de(nome), p: { data: dia(1), hora: '11:00', fim: nome === 'Trocar a lâmpada' ? null : '12:00' } })), new Date(2026, 11, 16, 10, 20));
  assert.deepEqual(plano(m.tarefas[0]), plano(Object.assign({}, t, { data: dia(1), hora: '11:00', fim: '12:00' })));
  assert.equal(m.tarefas[1].serie.solta, true);
  assert.equal(s.serie.solta, undefined);
  assert.deepEqual(plano([m.tarefas[2].titulo, m.tarefas[2].data, m.tarefas[2].hora, m.tarefas[2].cat, 'fim' in m.tarefas[2]]), ['Trocar a lâmpada', dia(1), '11:00', de('Trocar a lâmpada').cat, false]);
  assert.deepEqual(plano(m.listas[0].itens.map((i) => i.texto)), ['Ligar para a operadora']);
  assert.equal(listas[0].itens.length, 2);
  // sem o término conhecido, o de antes não fica para trás
  assert.ok(!('fim' in N.marcarNoPlano([t], [], [{ x: de('Dentista'), p: { data: dia(1), hora: '11:00', fim: null } }], new Date()).tarefas[0]));
});

test('plano: no máximo vinte de uma vez, e o resto é contado', () => {
  const r = N.planoDoTempo([], afazer(...Array.from({ length: 33 }, (_, i) => 'Coisa ' + i)), OPC);
  assert.equal(r.itens.length, 20);
  assert.equal(r.mais, 13);
});

test('plano: a lista de um compromisso que ainda vem não espera horário; passado ele, o que sobrou volta a esperar', () => {
  const festa = tar('Festa junina', dia(3), '18:00'), lista = afazer('Comprar bandeirinhas');
  lista[0].vinculos = ['t:' + festa.id];
  assert.deepEqual(quem(N.planoDoTempo([festa], lista, OPC)), [], 'a hora dela é a da festa');
  assert.deepEqual(quem(N.planoDoTempo([Object.assign({}, festa, { data: dia(-1), feito: true })], lista, OPC)), ['Comprar bandeirinhas']);
  assert.deepEqual(quem(N.planoDoTempo([], lista, OPC)), ['Comprar bandeirinhas'], 'apagada a festa, também');
});

test('plano: a proposta por extenso e a do botão', () => {
  const diz = (n, curto) => N.textoDaProposta({ data: dia(n), hora: '15:00' }, HOJE, curto);
  assert.deepEqual([0, 1, 2, 6, 9].map((n) => diz(n)), ['Hoje às 15:00', 'Amanhã às 15:00', 'Sexta às 15:00', 'Terça às 15:00', 'Sex 25 dez às 15:00']);
  assert.deepEqual([0, 1, 2].map((n) => diz(n, true)), ['Hoje, 15:00', 'Amanhã, 15:00', 'Sexta, 15:00']);
});

test('plano: marcar devolve os ids na ordem das escolhas, e nada para quem já não está lá', () => {
  const conta = tar('Contas', dia(1)), lista = afazer('Trocar a lâmpada', 'Regar'), r = N.planoDoTempo([conta], lista, OPC);
  const escolhas = r.itens.map((x) => ({ x, p: x.propostas[0] }));
  lista[0].itens.splice(0, 1); // a lâmpada saiu da lista enquanto o plano estava aberto
  const m = N.marcarNoPlano([conta], lista, escolhas, new Date(2026, 11, 16, 10, 20));
  assert.deepEqual(plano([m.ids[0] === conta.id, m.ids[1], typeof m.ids[2]]), [true, null, 'string']);
  assert.deepEqual(plano(m.tarefas.map((t) => t.titulo)), ['Contas', 'Regar']);
});

test('plano: o que atravessa a meia-noite guarda também a madrugada do dia seguinte', () => {
  const vezes = (titulo, hora, fim) => [2, 9, 16].map((k) => tar(titulo, dia(-k), hora, fim, { cat: 'forro' }));
  const ts = [...vezes('Baile', '22:00', '03:00'), ...vezes('Vigília', '01:00', '02:00'), tar('Baile', dia(2), null, null, { cat: 'forro' }), tar('Vigília', dia(3), null, null, { cat: 'forro' })];
  const [baile, vigilia] = N.planoDoTempo(ts, [], OPC).itens;
  assert.deepEqual(plano([baile.propostas[0].data, baile.propostas[0].hora, baile.propostas[0].fim]), [dia(2), '22:00', '03:00']);
  assert.ok(vigilia.propostas.length && vigilia.propostas.every((p) => p.data !== dia(3) || min(p.hora) >= 180), JSON.stringify(vigilia.propostas));
});

// ---- v38: a categoria, o dia, o respiro e o porquê ----
const comPlano = (mapa) => CATS.map((c) => (mapa[c.id] ? Object.assign({}, c, { plano: mapa[c.id] }) : c));

test('plano: que dia serve, pelo nome: conta é dia útil, compra é até sábado, baile e viagem são qualquer dia', () => {
  const tipos = { util: ['Pagar conta de luz', 'Cartório', 'Renovar a CNH', 'Ligar para o contador', 'Orçamento da caldeira', 'Reunião com o fornecedor', 'Consulta com o dentista', 'Exame de sangue'],
    loja: ['Comprar filtro', 'Mercado', 'Cortar o cabelo no barbeiro', 'Peça do moedor', 'Passar na farmácia', 'Compras no mercado'], livre: ['Baile na casa de Lia', 'Viagem para Garanhuns', 'Treino de perna', 'Estudar sanfona', 'Almoço com a família', 'Aniversário de Bento'],
    '': ['Trocar a lâmpada', 'Sacaria', 'Torra do Catuaí', 'Apresentação no Mercado'] };
  for (const [tipo, nomes] of Object.entries(tipos)) for (const nome of nomes) assert.equal(N.tipoDeDia(nome), tipo, nome);
});

test('plano: uma compra não é proposta com as lojas fechadas; muda de dia, e diz por quê', () => {
  const opc = { cats: CATS, hoje: '2026-12-16', agora: '10:00' }, semHora = (t) => tar(t, '2026-12-16', null, null, { feito: false }), cheio = tar('Curso', '2026-12-16', '10:30', '19:30', { feito: false });
  const de = (t, ts) => N.planoDoTempo([...ts, semHora(t)], [], opc).itens.find((x) => x.titulo === t).propostas;
  const [a, b] = de('Comprar filtro', [cheio]);
  assert.equal(a.data, '2026-12-17'); assert.equal(a.porque, 'hoje não coube');
  assert.equal(a.motivos[0], 'Hoje não sobrou um horário com o comércio aberto.');
  for (const p of [a, b]) assert.ok(p.hora >= '08:00' && p.hora <= '19:00', p.hora);
  assert.equal(de('Arrumar a estante', [cheio])[0].data, '2026-12-16', 'o que não é compra fica no dia escolhido');
  assert.equal(de('Comprar filtro', [])[0].data, '2026-12-16', 'cabendo com a loja aberta, também');
  // quem sempre compra às 21h, ou escolheu essa hora para a categoria, sabe o que faz
  const sempre = [1, 2, 3].map((k) => tar('Comprar filtro', N.somaDias('2026-12-16', -7 * k), '21:00', '21:30'));
  assert.deepEqual([de('Comprar filtro', [cheio, ...sempre])[0].data, de('Comprar filtro', [cheio, ...sempre])[0].hora], ['2026-12-16', '21:00']);
});

test('plano: o Natal não serve para pagar uma conta, e serve para um baile, um treino e uma viagem', () => {
  const opc = { cats: CATS, hoje: '2026-12-25', agora: '08:00' }, primeiro = (t) => N.planoDoTempo([], afazer(t), opc).itens[0].propostas[0];
  assert.equal(primeiro('Pagar a conta de luz').data, '2026-12-28');
  assert.equal(primeiro('Pagar a conta de luz').porque, 'próximo dia útil');
  for (const t of ['Ensaiar para o baile', 'Treino de perna', 'Arrumar as malas da viagem']) assert.equal(primeiro(t).data, '2026-12-25', t);
  const h = primeiro('Pagar a conta de luz').hora;
  assert.ok(h >= '08:00' && h <= '17:00', h);
  // o costume da pessoa vale mais do que o palpite pelo nome: quem sempre faz isso no domingo continua no domingo
  const noDomingo = [1, 2, 3].map((k) => tar('Contas da casa', N.somaDias('2026-12-27', -7 * k), '20:00', '20:30'));
  const p = N.planoDoTempo([...noDomingo, tar('Contas da casa', '2026-12-20', null, null, { feito: false })], [], { cats: CATS, hoje: '2026-12-26', agora: '09:00' }).itens[0].propostas[0];
  assert.deepEqual([p.data, p.hora], ['2026-12-27', '20:00']);
});

// Visto no site em 25/12/2026: a conta marcada para hoje dizia "dia livre" e, por extenso, "nele não coube", com o dia inteiro livre
test('plano: a conta que está num dia que não é útil diz isso; "não coube" é só de um dia cheio', () => {
  const de = (hoje, agora, ...mais) => { const r = N.planoDoTempo([tar('Pagar conta de luz', hoje, null, null, { feito: false }), ...mais], [], { cats: CATS, hoje, agora }), p = r.itens.find((x) => x.titulo === 'Pagar conta de luz').propostas[0]; return [p.data, p.porque, p.motivos[p.motivos.length - 1]]; };
  assert.deepEqual(plano(de('2026-12-25', '07:24')), ['2026-12-25', 'é feriado', 'Pelo nome, parece coisa de dia útil, e este dia é feriado: Natal.']);
  assert.deepEqual(plano(de('2026-12-26', '09:00')), ['2026-12-26', 'não é dia útil', 'Pelo nome, parece coisa de dia útil, e este dia não é.']);
  assert.equal(de(HOJE, '10:20')[2], 'Pelo nome, parece coisa de dia útil, em horário comercial.');
  const noite = de(HOJE, '18:30');
  if (noite[0] === HOJE) assert.equal(noite[2], 'Pelo nome, parece coisa de horário comercial, e o de hoje já passou.');
  const cheio = de(HOJE, '07:00', tar('Feira', HOJE, '07:30', '18:00', { feito: false }));
  if (cheio[0] === HOJE) assert.equal(cheio[2], 'Pelo nome, parece coisa de horário comercial, e nele não coube.');
  assert.ok(noite[0] === HOJE || cheio[0] === HOJE, 'ao menos um dos dois fica em hoje: ' + noite + ' / ' + cheio);
  // quem sempre faz isso no domingo não ouve que domingo não é dia útil
  const noDomingo = [1, 2, 3].map((k) => tar('Contas da casa', N.somaDias('2026-12-27', -7 * k), '20:00', '20:30', { feito: true }));
  for (const p of N.planoDoTempo([...noDomingo, tar('Contas da casa', '2026-12-27', null, null, { feito: false })], [], { cats: CATS, hoje: '2026-12-27', agora: '09:00' }).itens[0].propostas.filter((x) => x.data === '2026-12-27'))
    assert.ok(p.porque !== 'não é dia útil' && !p.motivos.some((m) => /não é\.|não coube/.test(m)), JSON.stringify(plano(p)));
});

test('plano: um vão só vale pelo que sobra dele: a hora de sair, o respiro e o lugar do vizinho contam', () => {
  // o exemplo do pedido: das 14 às 15, e às 16 com 40 minutos de caminho; sobram 20 minutos
  const cheio = [tar('Manhã toda', HOJE, '07:00', '14:00'), tar('Reunião', HOJE, '14:00', '15:00'), tar('Entrega', HOJE, '16:00', '21:30', { onde: 'Cooperativa', ida: 40 })];
  const p = N.planoDoTempo([...cheio, tar('Separar amostras', HOJE)], [], OPC).itens[0].propostas;
  assert.ok(p.length && p.every((x) => x.data !== HOJE), 'uma hora não cabe em vinte minutos: ' + JSON.stringify(plano(p)));
  // a aula às 19 em outro lugar: o treino não termina na hora dela, nem na hora de sair para ela
  for (const extra of [{ onde: 'Escola de música' }, { onde: 'Escola de música', ida: 40 }]) {
    const tarde = [tar('Expediente', HOJE, '07:00', '16:00'), tar('Aula de acordeão', HOJE, '19:00', '20:00', extra)];
    for (const x of N.planoDoTempo([...tarde, tar('Treino', HOJE, null, null, { cat: 'saude' })], [], OPC).itens[0].propostas.filter((y) => y.data === HOJE && y.hora < '19:00'))
      assert.ok(min('19:00') - (extra.ida || 0) - (min(x.hora) + 60) >= 15, x.hora);
  }
});

test('plano: o respiro de uma categoria vale antes e depois, e contra o de quem está ao lado', () => {
  const dia1 = [tar('Entrega', dia(1), '09:00', '10:00', { cat: 'torrefacao' }), tar('Reunião', dia(1), '14:00', '15:00', { cat: 'pessoal' })];
  for (const [cats, folga] of [[comPlano({ saude: { margem: 30 } }), 30], [comPlano({ torrefacao: { margem: 60 }, pessoal: { margem: 60 } }), 60]]) {
    const ps = N.planoDoTempo([...dia1, tar('Treino', dia(1), null, null, { cat: 'saude' })], [], { ...OPC, cats }).itens[0].propostas.filter((p) => p.data === dia(1));
    assert.ok(ps.length);
    for (const p of ps) for (const o of dia1) assert.ok(min(p.hora) - min(o.fim) >= folga || min(o.hora) - (min(p.hora) + 60) >= folga, folga + ': ' + p.hora);
  }
});

test('plano: preferir é um peso, e obrigar é um limite', () => {
  const treino = tar('Treino', dia(1), null, null, { cat: 'saude' }), noite = tar('Aula', dia(1), '18:00', '21:30', { cat: 'forro' });
  const com = (p, ...mais) => N.planoDoTempo([treino, ...mais], [], { ...OPC, cats: comPlano({ saude: p }) }).itens[0].propostas;
  const p = { de: '18:00', ate: '21:00' };
  assert.deepEqual([com(p)[0].data, com(p)[0].hora, com(p)[0].porque], [dia(1), '18:00', 'hora que você prefere']);
  assert.ok(com(p)[0].motivos.includes('Nas horas que você escolheu para Saúde.'));
  // a noite do dia dele está tomada: preferindo, fica no dia, em outra hora, e diz; obrigando, vai para a noite de outro dia
  const fora = com(p, noite)[0];
  assert.equal(fora.data, dia(1));
  assert.ok(fora.motivos.includes('Fora das horas que você prefere para Saúde: nelas não coube.'), JSON.stringify(plano(fora)));
  for (const x of com({ ...p, firme: true }, noite)) assert.ok(x.data !== dia(1) && x.hora >= '18:00' && min(x.hora) + 60 <= min('21:00'), x.data + ' ' + x.hora);
  // os dias: terça e quinta
  for (const x of N.planoDoTempo([], afazer('Treino de perna'), { ...OPC, cats: comPlano({ saude: { dias: [2, 4], firme: true } }) }).itens[0].propostas) if (N.assuntoDe('Treino de perna', '', { cats: CATS, tarefas: [] }).cat === 'saude') assert.ok([2, 4].includes(N.deIso(x.data).getDay()), x.data);
  assert.deepEqual(plano(com({ de: '05:00', ate: '05:30', firme: true })), [], 'onde não cabe, não se inventa');
});

test('plano: o que a pessoa escolheu para uma categoria é lido com cuidado, dito por extenso e guardado sem perder nada', () => {
  assert.equal(N.planoDaCat({}), null);
  assert.equal(N.planoDaCat({ plano: { de: '18:00', ate: '09:00' } }), null, 'ao contrário não vale');
  assert.deepEqual(plano(N.planoDaCat({ plano: { de: '08:00', ate: '17:00', dias: [5, 1, 9, 1, 'x'], margem: 15, firme: true, novidade: 3 } })), { de: '08:00', ate: '17:00', dias: [1, 5], margem: 15, firme: true });
  assert.deepEqual(plano(N.planoDaCat({ plano: { margem: 10, firme: true } })), { margem: 10 }, 'sem hora nem dia, não há o que obrigar');
  assert.equal(N.textoDoPlanoDaCat({ plano: { de: '08:00', ate: '17:00', dias: [1, 2, 3, 4, 5] } }), 'De preferência das 08:00 às 17:00, seg a sex');
  assert.equal(N.textoDoPlanoDaCat({ plano: { dias: [6, 0], margem: 15, firme: true } }), 'Só sáb e dom · 15 min de respiro');
  assert.equal(N.nomesDosDias([1, 3, 5]), 'seg, qua e sex');
  assert.equal(N.nomesDosDias([5, 6, 0]), 'sex a dom');
  const cats = comPlano({ saude: { de: '18:00', ate: '21:00' } });
  const nome = N.salvarCat(cats, { id: 'saude', nome: 'Corpo', cor: '#5bb8bd' });
  assert.deepEqual(plano(nome.cat.plano), { de: '18:00', ate: '21:00' }, 'mudar o nome não apaga o que foi escolhido');
  assert.deepEqual(plano(N.salvarCat(cats, { id: 'saude', nome: 'Corpo', cor: '#5bb8bd', plano: { dias: [1] } }).cat.plano), { dias: [1] });
  assert.equal('plano' in N.salvarCat(cats, { id: 'saude', nome: 'Corpo', cor: '#5bb8bd', plano: null }).cat, false);
});

test('plano: o prazo e a pressa ditos no nome', () => {
  assert.equal(N.prazoDito('Entregar o orçamento até dia 20', HOJE), '2026-12-20');
  assert.equal(N.prazoDito('Boleto vence 18/12', HOJE), '2026-12-18');
  assert.equal(N.prazoDito('Boleto vence dia 5', HOJE), '2027-01-05');
  assert.equal(N.prazoDito('Enviar amostras até sexta', HOJE, HOJE), '2026-12-18');
  assert.equal(N.prazoDito('Enviar amostras até sexta', HOJE), null, 'sem saber de que semana se falava, não se adivinha');
  for (const t of ['Ficar até 20 pessoas', 'Esperar até 10h', 'Torra do Catuaí, lote 20', 'Ir até a feira']) assert.equal(N.prazoDito(t, HOJE, HOJE), null, t);
  const cheia = [0, 1, 2].map((k) => tar('Feira', dia(k), '07:00', '21:30'));
  const r = N.planoDoTempo(cheia, afazer('Separar amostras até dia 21', 'Trocar a lâmpada (urgente)'), OPC).itens;
  for (const p of r[0].propostas) assert.ok(p.data <= '2026-12-21', p.data);
  assert.ok(r[0].propostas[0].motivos.some((m) => m.startsWith('Dentro do prazo')));
  assert.equal(r[1].propostas[0].data, dia(3), 'a pressa escolhe primeiro');
  assert.ok(r[0].propostas.every((p) => p.porque !== 'depois do prazo'));
  // nada cabe até o prazo: a proposta que passa dele diz isso no próprio botão, antes de qualquer outro motivo
  const [tarde] = N.planoDoTempo(cheia.concat(tar('Feira', dia(3), '07:00', '21:30')), afazer('Separar amostras até dia ' + Number(dia(3).slice(8))), OPC).itens;
  assert.ok(tarde.propostas.length && tarde.propostas.every((p) => p.data > dia(3) && p.porque === 'depois do prazo'), JSON.stringify(tarde.propostas));
});

test('plano: "até sexta" não é "na sexta": o dia vira limite, e a proposta vem antes dele (v44)', () => {
  const ag = { agora: new Date(2026, 11, 16, 10, 20), tarefas: [], listas: [], cats: CATS }, pede = (f) => N.entenderPedido(f, ag);
  for (const [f, titulo, data, nota] of [['mandar o orçamento até segunda', 'Mandar orçamento', '2026-12-21', 'Até segunda, 21/12'], ['tenho que pagar o boleto até dia 28', 'Pagar boleto', '2026-12-28', 'Até segunda, 28/12'],
    ['renovar a carteira, o prazo é sexta', 'Renovar carteira', '2026-12-18', 'Até sexta, 18/12'], ['terminar a planilha no máximo até segunda', 'Terminar planilha', '2026-12-21', 'Até segunda, 21/12']]) {
    const p = pede(f);
    assert.deepEqual([p.titulo, p.data, p.hora, p.nota], [titulo, data, null, nota], f);
    assert.equal(N.prazoDe({ titulo: p.titulo, nota: p.nota }, HOJE), data, 'o que o secretário escreve, o Planejar lê');
  }
  assert.equal(pede('mandar o orçamento na segunda').nota, undefined, 'dito "na segunda", o dia é aquele');
  assert.equal(pede('entregar as amostras até sexta às 15h').nota, undefined, 'com a hora dita, não há o que planejar');
  const m = N.aplicarMudancas(pede('mandar o orçamento até sexta'), N.lerResposta('não, até segunda', { fase: 'confirmacao', rascunho: pede('mandar o orçamento até sexta'), tarefas: [], listas: [], cats: CATS, agora: ag.agora }).mudancas, ag.agora);
  assert.deepEqual([m.data, m.nota], ['2026-12-21', 'Até segunda, 21/12'], 'a correção leva o prazo escrito junto');
  // na agenda: com prazo, propõe antes do último dia; sem prazo, o dia escolhido fica
  const cheia = [tar('Feira', dia(5), '07:00', '11:30')], com = tar('Mandar orçamento', dia(5), null, null, { nota: 'Até segunda, 21/12' }), sem = tar('Mandar orçamento', dia(5));
  const [a] = N.planoDoTempo([...cheia, com], [], OPC).itens, [b] = N.planoDoTempo([...cheia, sem], [], OPC).itens;
  assert.ok(a.propostas.length === 2 && a.propostas.every((p) => p.data < dia(5)), JSON.stringify(a.propostas.map((p) => p.data)));
  assert.ok(b.propostas.every((p) => p.data === dia(5)), JSON.stringify(b.propostas.map((p) => p.data)));
  assert.equal(N.textoDaEspera(a, HOJE), 'Até seg 21'); assert.equal(N.textoDaEspera(b, HOJE), 'Seg 21, sem hora');
  assert.ok(a.propostas[0].motivos.some((x) => x.startsWith('Dentro do prazo')));
  // passado para outro dia, o dia novo é escolha, e o prazo continua sendo o que foi dito
  const [c] = N.planoDoTempo([tar('Mandar orçamento', dia(1), null, null, { nota: 'Até segunda, 21/12' })], [], OPC).itens;
  assert.ok(c.propostas.every((p) => p.data === dia(1)));
  assert.equal(N.prazoDe({ titulo: 'Boleto', nota: 'Pagar no banco. Vence dia 20' }, HOJE), '2026-12-20');
  assert.equal(N.prazoDe({ titulo: 'Loja', nota: 'Fica aberta até dia 20' }, HOJE), null, 'só a frase que começa pelo prazo');
});
test('plano: depois de uma noite que entrou pela madrugada, a manhã espera', () => {
  const baile = tar('Baile', HOJE, '21:00', '02:00', { cat: 'forro' });
  const p = N.planoDoTempo([baile, tar('Arrumar a estante', dia(1))], [], OPC).itens[0].propostas[0];
  assert.deepEqual([p.data, p.hora >= '10:00'], [dia(1), true], p.hora);
});

test('plano: antes de gravar, as escolhas todas são conferidas de novo, com a agenda de agora e umas com as outras', () => {
  const ts = [tar('Sacaria', dia(1)), tar('Contas', dia(1))], it = N.planoDoTempo(ts, afazer('Trocar a lâmpada'), OPC).itens, escolhas = it.map((x) => ({ x, p: x.propostas[0] })), onde = { hoje: HOJE, agora: '10:21', cats: CATS };
  assert.deepEqual([N.conferirPlano(ts, escolhas, onde).boas.length, N.conferirPlano(ts, escolhas, onde).caidas.length], [3, 0]);
  // o outro aparelho ocupou a hora da primeira
  const { data, hora } = escolhas[0].p, chegou = tar('Marcado no outro aparelho', data, hora, N.fimDepoisDe(hora, 60));
  const c = N.conferirPlano(ts.concat(chegou), escolhas, onde);
  assert.deepEqual(quem({ itens: c.caidas.map((e) => e.x) }), [escolhas[0].x.titulo]);
  const outra = N.planoDoTempo(ts.concat(chegou), afazer('Trocar a lâmpada'), OPC).itens[0].propostas[0];
  assert.notEqual(outra.data + outra.hora, data + hora, 'e a proposta nova é outra');
  // resolvido, apagado ou já com hora no outro aparelho; e a hora que passou com a folha aberta
  for (const y of [{ feito: true }, { apagadoEm: 1 }, { hora: '09:00' }]) assert.equal(N.conferirPlano([Object.assign({}, ts[0], y), ts[1]], escolhas, onde).caidas[0].x.id, ts[0].id, JSON.stringify(y));
  assert.equal(N.conferirPlano(ts, escolhas, { ...onde, hoje: dia(1), agora: '23:00' }).boas.every((e) => e.p.data > dia(1)), true);
  // duas escolhas para a mesma hora: só a primeira fica
  assert.equal(N.conferirPlano(ts, [escolhas[0], { x: escolhas[1].x, p: escolhas[0].p }], onde).caidas.length, 1);
});

test('plano: o costume de uma categoria é mostrado, com a conta; pouca coisa não faz costume', () => {
  const dela = (n, de = '18:00', ate = '19:30') => Array.from({ length: n }, (_, k) => tar('Treino', dia(-7 * Math.floor(k / 2) - (k % 2 ? 2 : 1)), de, ate, { cat: 'saude' }));
  assert.equal(N.habitoDaCat(dela(5), 'saude', HOJE), null);
  const h = N.habitoDaCat(dela(12), 'saude', HOJE);
  assert.deepEqual(plano(h), { n: 12, de: '18:00', ate: '19:30', dias: [1, 2] });
  assert.equal(N.textoDoHabito(h), 'Na agenda, costuma ser das 18:00 às 19:30, seg e ter (12 vezes em 4 meses).');
  assert.equal(N.habitoDaCat(dela(12).map((t) => Object.assign(t, { feito: false })), 'saude', HOJE), null, 'o que ficou em aberto no passado não conta como feito');
});

test('plano: por que esta hora, em poucas palavras', () => {
  const vao = (extra) => N.planoDoTempo([tar('Manhã', dia(1), '07:00', '13:00'), tar('Entrega', dia(1), '15:30', '21:30', extra), tar('Separar amostras', dia(1), null, null)], [], OPC).itens[0].propostas[0];
  assert.equal(vao({}).porque, 'intervalo de 2 h 30');
  assert.equal(vao({ onde: 'Cooperativa', ida: 40 }).porque, 'antes de sair às 14:50');
  assert.ok(vao({ onde: 'Cooperativa', ida: 40 }).motivos.includes('Livre das 13:00 às 14:50, a hora de sair para Entrega.'), JSON.stringify(plano(vao({ onde: 'Cooperativa', ida: 40 }))));
});

test('plano: o secretário procura nas mesmas horas que o Planejar', () => {
  const agora = new Date(2026, 11, 16, 10, 20), ts = [tar('Treino', dia(-2), '18:00', '19:00', { cat: 'saude' }), tar('Reunião', dia(1), '10:00', '11:00')];
  const diz = (f, p) => { const ctx = { tarefas: ts, listas: [], cats: p ? comPlano({ saude: p }) : CATS, agora, periodo: ['07:00', '22:00'] }, r = N.respostaDaPergunta(N.entenderPedido(f, ctx), ctx); return [r.titulo, r.nota.trim(), r.acoes[0] && r.acoes[0].hora, r.acoes[0] && r.acoes[0].data]; };
  assert.deepEqual(diz('dá para encaixar um treino amanhã?').slice(0, 1), ['Cabe: amanhã, das 08:00 às 10:00 ou das 11:00 às 20:00.']);
  assert.deepEqual(diz('dá para encaixar um treino amanhã?', { de: '18:00', ate: '21:00' }), ['Cabe: amanhã, das 18:00 às 21:00.', 'Contei 1 h, a duração de costume. Saúde: de preferência das 18:00 às 21:00.', '18:00', dia(1)]);
  // só seg e qua: não amanhã, e o outro dia que ele oferece é um dos dois
  const [titulo, nota, hora, quando] = diz('dá para encaixar um treino amanhã?', { dias: [1, 3], firme: true });
  assert.match(titulo, /^Não cabe/);
  assert.match(nota, /Saúde: só seg e qua\. Cabe segunda/);
  assert.deepEqual([hora, quando], ['08:00', '2026-12-21']);
});
