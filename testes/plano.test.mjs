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
  const cheio = N.planoDoTempo([tar('Contas', dia(2)), tar('Feira', dia(2), '06:00', '23:00')], [], OPC).itens[0];
  assert.deepEqual(plano(cheio.propostas.map((p) => p.data)), [dia(3), dia(4)]);
});

test('plano: aprende com o nome, sem os números: a hora, a duração e o dia de sempre', () => {
  const lotes = [21, 22, 23].map((k, i) => tar('Torra do Catuaí, lote ' + k, dia(-7 * (i + 1)), '09:30', '10:45', { cat: 'torrefacao' }));
  const r = N.planoDoTempo([...lotes, tar('Torra do Catuaí, lote 24', dia(1), null, null, { cat: 'torrefacao' })], [], OPC).itens[0];
  assert.deepEqual(plano(r.propostas[0]), { data: dia(1), hora: '09:30', fim: '10:45', porque: 'a hora de sempre' });
  // três segundas seguidas: a hora de sempre, ainda hoje; ou na segunda, que é o dia dele
  const entregas = [1, 2, 3].map((k) => tar('Entregar no Mercado', dia(-2 - 7 * k), '15:00', '16:00', { cat: 'torrefacao' }));
  const e = N.planoDoTempo([...entregas, tar('Entregar no Mercado', dia(-2), '15:00', '16:00', { cat: 'torrefacao', feito: false })], [], OPC).itens[0];
  assert.deepEqual(plano(e.propostas.map((p) => [p.data, p.hora, p.fim])), [[HOJE, '15:00', '16:00'], [dia(5), '15:00', '16:00']]);
  assert.equal(N.familiaDoTitulo('Torra do Catuaí, lote 24'), N.familiaDoTitulo('torra do catuai  lote 7'));
  assert.equal(N.familiaDoTitulo('Reunião 2ª fase'), 'reuniao fase');
});

test('plano: o que ficou em aberto não ensina hora; o término só vem quando se sabe a duração', () => {
  const r = N.planoDoTempo([tar('Orçamento', dia(-6), '10:00', null, { feito: false })], [], OPC).itens[0];
  assert.deepEqual(plano(r.propostas[0]), { data: HOJE, hora: '11:00', fim: null, porque: 'dia livre' }, 'hoje ainda, e não a mesma hora daqui a uma semana');
  assert.equal(r.dura, null);
  assert.equal(N.planoDoTempo([tar('Orçamento', dia(-6), '10:00', '10:30', { feito: false })], [], OPC).itens[0].propostas[0].fim, '11:30');
});

test('plano: a hora de costume da categoria pede três vezes, e um título repetido não vale por todos', () => {
  const dela = (h, k) => tar('Assunto ' + 'abcdefgh'[k], dia(-1 - k), h, null, { cat: 'torrefacao' });
  const com = N.planoDoTempo([dela('14:00', 1), dela('14:00', 2), dela('14:00', 5), tar('Sacaria', dia(1), null, null, { cat: 'torrefacao' })], [], OPC).itens[0].propostas[0];
  assert.deepEqual(plano([com.hora, com.porque]), ['14:00', 'hora de costume']);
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
  assert.equal(dias(r)[0], '2026-12-26', 'o dia seguinte serve');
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
