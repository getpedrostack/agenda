// v32: mudar o que já está na agenda, falando. Até a v31, "muda a reunião pras 11" criava "Muda a reunião para 11", "das 10 pras 11" era lido
// como dez para as onze (10:50), e "o dentista não é mais quinta, é sexta" deixava dois dentistas. O secretário sempre confirma antes de mudar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const AGORA = new Date(2026, 11, 20, 20, 20); // domingo, 20/12/2026
const tar = (id, titulo, data, hora, extra = {}) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);
const TAREFAS = [
  tar('reu', 'Reunião com João', '2026-12-21', '10:00', { fim: '11:30' }), tar('cafe', 'Café com a Ana', '2026-12-21', '16:00'), tar('den', 'Dentista', '2026-12-24', '15:00'),
  tar('baile', 'Baile no Clube das Pás', '2026-12-26', '22:00'), tar('ens', 'Ensaio com o trio', '2026-12-20', '21:00', { fim: '22:30' }), tar('reu2', 'Reunião de vendas', '2026-12-21', '15:00'),
];
const pede = (f) => JSON.parse(JSON.stringify(N.entenderPedido(f, { tarefas: TAREFAS, listas: [], agora: AGORA, cats: [] })));
const vai = (f) => { const p = pede(f); return p.tipo === 'mover' && p.destinos ? p.itens[0] + ' ' + p.destinos[0].data + ' ' + p.destinos[0].hora : p.tipo + ' ' + (p.titulo || ''); };

test('"pras" é hora: muda o que existe, com ou sem o dia', () => {
  for (const [f, quer] of [
    ['muda o dentista pras 16h', 'den 2026-12-24 16:00'], ['passa o café pras cinco da tarde', 'cafe 2026-12-21 17:00'], ['joga o café pras cinco', 'cafe 2026-12-21 17:00'], ['quero mudar o dentista pras 10', 'den 2026-12-24 10:00'],
    ['muda o ensaio de hoje pras 22h', 'ens 2026-12-20 22:00'], ['passa o dentista pra sexta às 9', 'den 2026-12-25 09:00'], ['o café passou pras 5 da tarde', 'cafe 2026-12-21 17:00'], ['altera o horário do dentista para 16h', 'den 2026-12-24 16:00'],
  ]) assert.equal(vai(f), quer, f);
});
test('"das 10 pras 11": de uma hora para a outra, e o das 10 é que muda', () => {
  for (const f of ['muda a reunião das 10 pras 11', 'mudou a reunião das 10 pras 11', 'a Ana mudou a reunião das 10 pras 11', 'a reunião das 10 mudou pras 11', 'a reunião das dez ficou pras onze']) assert.equal(vai(f), 'reu 2026-12-21 11:00', f);
  assert.equal(vai('muda a reunião das 15 pras 16'), 'reu2 2026-12-21 16:00');
  const nova = pede('oficina das 10 pras 11 amanhã'); // marcando, é o começo e o fim
  assert.deepEqual([nova.titulo, nova.data, nova.hora, nova.fim], ['Oficina', '2026-12-21', '10:00', '11:00']);
  assert.equal(pede('ligar pro banco amanhã quinze pras quatro').hora, '15:45');
});
test('contar a mudança muda: "não é mais… é", "agora é", "vai ser às", "pediu pra passar"', () => {
  for (const [f, quer] of [
    ['o dentista não é mais quinta, é sexta', 'den 2026-12-25 15:00'], ['o baile não é mais dia 26, é dia 27', 'baile 2026-12-27 22:00'], ['o dentista agora é às 16', 'den 2026-12-24 16:00'], ['o dentista vai ser às 16h', 'den 2026-12-24 16:00'],
    ['o café de amanhã vai ser ao meio-dia', 'cafe 2026-12-21 12:00'], ['a Ana pediu pra passar o café pras 17', 'cafe 2026-12-21 17:00'],
    ['põe o dentista mais cedo, às 14', 'den 2026-12-24 14:00'], ['atrasa o café meia hora', 'cafe 2026-12-21 16:30'], ['adianta o dentista uma hora', 'den 2026-12-24 14:00'], ['atrasa o café em meia hora', 'cafe 2026-12-21 16:30'],
  ]) assert.equal(vai(f), quer, f);
  // com o dia, ou sem estar na agenda, é um compromisso novo
  assert.deepEqual([pede('o jantar vai ser às 20h').tipo, pede('o ensaio vai ser sexta às 20h').tipo, pede('a senha agora é 1234').tipo, pede('a Ana pediu pra comprar pão amanhã').tipo], ['compromisso', 'compromisso', 'compromisso', 'compromisso']);
});
test('a conta não é a hora: "as duas caixas" são duas caixas', () => {
  for (const [f, titulo, data, hora] of [
    ['pegar as duas caixas amanhã', 'Pegar duas caixas', '2026-12-21', null], ['moer as duas receitas às 8', 'Moer duas receitas', '2026-12-21', '08:00'], ['fazer as 10 entregas de sábado', 'Fazer 10 entregas', '2026-12-26', null],
    ['reservar as 2 mesas pro baile', 'Reservar 2 mesas para baile', null, null], ['dentista às duas amanhã', 'Dentista', '2026-12-21', '14:00'], ['levar o carro as 9 amanhã', 'Levar carro', '2026-12-21', '09:00'],
  ]) { const p = pede(f); assert.deepEqual([p.titulo, p.data, p.hora], [titulo, data, hora], f); }
});
test('no formulário, o mesmo: "pras 16h" é a hora e sai do título; a conta fica nele', () => {
  const le = (f) => { const p = N.lerCompromisso(f, '2026-12-20'); return [p.tituloLimpo, p.hora]; };
  for (const [f, titulo, hora] of [
    ['Dentista pras 16h', 'Dentista', '16:00'], ['Dentista amanhã para as 10', 'Dentista', '10:00'], ['Jantar para as 8 da noite', 'Jantar', '20:00'], ['Bolo para as 20h', 'Bolo', '20:00'],
    ['Presente pras 3 meninas', 'Presente pras 3 meninas', null], ['Bolo para as 20 pessoas', 'Bolo para as 20 pessoas', null], ['Ligar 15 pras 4', 'Ligar 15 pras 4', null],
  ]) assert.deepEqual(le(f), [titulo, hora], f);
});
test('o que não está na agenda: diz que não achou, em vez de marcar "Apaga o balé"; com o dia novo, marca o balé', () => {
  for (const f of ['apaga o balé', 'cancela o balé de quinta', 'adia o balé', 'você apaga o balé?', 'desmarca o balé']) { const p = pede(f); assert.deepEqual([p.tipo, p.nome, p.onde], ['naoAchei', 'balé', 'na agenda'], f); }
  for (const [f, quer] of [
    ['muda o balé pras 11', 'Balé 2026-12-21 11:00'], ['remarca o balé pra sexta às 10', 'Balé 2026-12-25 10:00'], ['altera o horário do balé para 16h', 'Balé 2026-12-21 16:00'], ['muda a aula das 10 pras 11', 'Aula 2026-12-21 11:00'],
    ['a aula das dez ficou pras onze', 'Aula 2026-12-21 11:00'], ['quero mudar o balé pras 10', 'Balé 2026-12-21 10:00'],
  ]) { const p = pede(f); assert.equal([p.titulo, p.data, p.hora].join(' '), quer, f); }
  // com o dia ou a hora, ou no infinitivo, é uma tarefa; e "Marcar assim mesmo" marca o que foi dito
  assert.deepEqual(['apaga a luz do quintal hoje às 22', 'cancela a assinatura da revista amanhã', 'cancelar a assinatura da revista', 'tira o lixo hoje às 21'].map((f) => pede(f).tipo), ['compromisso', 'compromisso', 'compromisso', 'compromisso']);
  assert.equal(N.entenderPedido(pede('apaga a luz').texto, { tarefas: TAREFAS, listas: [], agora: AGORA, cats: [], semPergunta: true }).tipo, 'compromisso');
});
test('"a consulta de terça", e nesta terça não há: a da terça mais perto', () => {
  const com = TAREFAS.concat([tar('con', 'Consulta com a nutricionista', '2026-12-29', '14:00'), tar('con2', 'Consulta com a nutricionista', '2027-01-05', '14:00')]);
  const p = (f) => JSON.parse(JSON.stringify(N.entenderPedido(f, { tarefas: com, listas: [], agora: AGORA, cats: [] })));
  assert.deepEqual([p('apaga a consulta de terça').tipo, p('apaga a consulta de terça').itens], ['desmarcar', ['con']]);
  // até a v41 daria 23/12, a quarta mais perto de hoje e seis dias antes da consulta; de terça, 29, para quarta é o dia seguinte (v42, diaPerto)
  assert.deepEqual(p('muda a consulta de terça pra quarta').destinos, [{ data: '2026-12-30', hora: '14:00' }]);
  assert.equal(p('apaga a consulta de amanhã').tipo, 'naoAchei');
});
test('pedir para mudar sem dizer para quando: pergunta, em vez de marcar "Muda o dentista"', () => {
  for (const f of ['muda o dentista', 'muda o horário do dentista', 'altera o dentista', 'antecipa o dentista', 'adianta o dentista', 'mude a hora do dentista', 'adia o dentista']) {
    const p = pede(f); assert.deepEqual([p.tipo, p.itens, p.destinos], ['mover', ['den'], null], f);
  }
  // o que não está na agenda, ou já se chama assim, continua sendo a tarefa que é
  assert.equal(pede('muda a senha do wifi').tipo, 'compromisso');
  const com = TAREFAS.concat([tar('sen', 'Mudar a senha do wifi', '2026-12-24', null)]);
  for (const f of ['mudar a senha do wifi', 'muda a senha do wifi']) assert.equal(N.entenderPedido(f, { tarefas: com, listas: [], agora: AGORA, cats: [] }).tipo, 'compromisso', f);
});
test('mudar para onde ele já está: diz quando é, em vez de perguntar', () => {
  for (const f of ['muda o dentista pras 15h', 'o dentista vai ser às 15h', 'o dentista mudou pra quinta']) { const p = pede(f); assert.deepEqual([p.tipo, p.itens], ['achar', ['den']], f); }
});
test('"cancela tudo de amanhã": tudo de uma vez não sabe; diz isso e mostra o dia, sem marcar "Cancela tudo"', () => {
  for (const f of ['cancela tudo de amanhã', 'apaga meus compromissos de amanhã', 'cancela todos os compromissos de amanhã']) {
    const p = pede(f), r = N.respostaDaPergunta(p, { tarefas: TAREFAS, listas: [], agora: AGORA });
    assert.deepEqual([p.tipo, p.de, p.semTudo, r.titulo, r.dias[0].itens.length], ['agenda', '2026-12-21', true, 'Amanhã: 3 compromissos', 3], f);
    assert.match(r.nota, /^Desmarcar tudo de uma vez eu não sei\./);
    assert.match(r.fala, /^Desmarcar tudo de uma vez eu não sei\./);
  }
  assert.equal(pede('passa tudo de amanhã pra terça').todos, true, 'passar tudo ele sabe');
});
