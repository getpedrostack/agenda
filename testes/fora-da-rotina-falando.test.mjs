// "O que eu tenho fora da rotina?", dito ao secretário (v54). A regra do que é rotina é a do app (Nucleo.daRotina, testes/fora-da-rotina.test.mjs); aqui se confere o que ele entende e o que responde:
// só o que foge dela, no período de que se falou, com quantos ficaram do outro lado. Uma pergunta nunca marca, muda nem apaga.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { DA_ROTINA, NAO_SABE, NOMES, OUTRO_PEDIDO, PRIMEIRA, SEGUIDAS, SEGUNDA, TUDO_DE_NOVO } from './voz/rotina.mjs';

const N = carregarNucleo(), AGORA = new Date(2027, 2, 9, 10, 0), HOJE = '2027-03-09';
const CATS = [{ id: 'pessoal', nome: 'Pessoal', cor: '#8fa8e6' }, { id: 'trabalho', nome: 'Trabalho', cor: '#7fb2c8' }, { id: 'saude', nome: 'Saúde', cor: '#8fdcb0' }, { id: 'danca', nome: 'Forró', cor: '#d07fae' }];
const LISTAS = [{ id: 'l1', nome: 'Feira', itens: [{ id: 'i1', texto: 'Café', feito: false }], vinculos: [], criadaEm: 1, mudadaEm: 1 }];
const soma = (iso, n) => N.somaDias(iso, n), semana = (iso) => new Date(iso + 'T12:00').getDay();
let seq = 0;
const t = (titulo, data, hora = null, mais = {}) => ({ id: 'r' + ++seq, titulo, data, hora, cat: 'pessoal', feito: data < HOJE, nota: '', ...mais });
function serie(titulo, regra, hora, mais = {}, ate = '2027-05-31') {
  const id = 's' + ++seq, r = { intervalo: 1, inicio: '2026-11-02', fim: { tipo: 'nunca' }, ...regra }, xs = [], fim = r.fim.tipo === 'data' ? r.fim.data : ate;
  for (let d = r.inicio > '2027-02-22' ? r.inicio : '2027-02-22'; d <= fim; d = soma(d, 1)) {
    const cai = r.freq === 'dia' || (r.freq === 'diasUteis' && semana(d) % 6 > 0) || (r.freq === 'semana' && r.dias.includes(semana(d))) || (r.freq === 'mes' && d.slice(8) === r.inicio.slice(8));
    if (cai) xs.push(t(titulo, d, hora, { ...mais, serie: { id, regra: r, indice: xs.length, ate, campos: true } }));
  }
  return xs;
}
const ROTINA = [
  ...serie('Academia', { freq: 'diasUteis' }, '06:00', { fim: '07:00', cat: 'saude' }), ...serie('Regar as plantas', { freq: 'dia' }, null), ...serie('Reunião de equipe', { freq: 'semana', dias: [1] }, '09:00', { fim: '10:00', cat: 'trabalho' }),
  ...serie('Aula de cerâmica', { freq: 'semana', dias: [3] }, '19:00', { fim: '20:00' }), ...serie('Ensaio da banda', { freq: 'semana', dias: [4] }, '20:00'), ...serie('Comprar na feira', { freq: 'semana', dias: [6] }, '08:00'),
];
const FORA = [
  ...serie('Trocar o filtro', { freq: 'mes', inicio: '2026-11-20' }, '11:00'), ...serie('Fisioterapia', { freq: 'semana', dias: [2], inicio: '2027-03-16', fim: { tipo: 'data', data: '2027-03-30' } }, '17:00', { cat: 'saude' }),
  t('Consertar o portão', '2027-03-04', '09:00'), t('Pagar o boleto', '2027-03-08', '15:00'), t('Buscar a encomenda', '2027-03-09', '16:00'), t('Dentista', '2027-03-10', '14:00', { fim: '15:00', cat: 'saude' }), t('Jantar com a Lia', '2027-03-12', '20:00'),
  t('Show no parque', '2027-03-13', '21:00', { cat: 'danca' }), t('Vistoria do carro', '2027-03-15', '10:00'), t('Entregar o relatório', '2027-03-18', '15:00', { cat: 'trabalho' }), t('Revisão do contrato', '2027-03-25', '10:00', { cat: 'trabalho' }),
  t('Aniversário da Nina', '2027-04-02'), t('Curso de barista', '2027-04-17', '09:00', { fim: '12:00' }),
];
const TS = [...ROTINA, ...FORA];
const op = (mais = {}) => ({ tarefas: TS, listas: LISTAS, cats: CATS, agora: AGORA, palpite: true, comeco: 'dom', periodo: ['07:00', '22:00'], ...mais });
function diz(frase, { contexto = null, tarefas = TS } = {}) {
  const p = N.entenderPedido(frase, op({ contexto, tarefas })), r = /^(?:agenda|proximo|achar|temNaLista)$/.test(p.tipo) ? N.respostaDaPergunta(p, op({ tarefas })) : null;
  const itens = []; // desta janela, e não da do núcleo: assim os testes comparam listas iguais
  for (const d of (r && r.dias) || []) for (const x of d.itens || []) itens.push(x);
  return { p, r, itens, contexto: N.contextoDe(p, r, AGORA, contexto) };
}
const noPeriodo = (ts, [de, ate]) => ts.filter((x) => x.data >= de && x.data <= ate).sort((a, b) => (a.data + (a.hora || '99') < b.data + (b.hora || '99') ? -1 : 1));
const nomes = (ts) => ts.map((x) => x.titulo + ' ' + x.data.slice(8) + '/' + x.data.slice(5, 7));

test('a agenda inventada: a regra do app separa a rotina do resto', () => {
  assert.ok(ROTINA.every((x) => N.daRotina(x)) && !FORA.some((x) => N.daRotina(x)));
});

for (const [qual, lista] of [['primeira', PRIMEIRA], ['segunda', SEGUNDA]]) test('a ' + qual + ' lista: só o que foge da rotina, no período de que se falou', () => {
  for (const [frase, quando, jeito] of lista) {
    const { p, r, itens } = diz(frase);
    assert.ok(r, frase + ' → ' + p.tipo);
    if (jeito === 'proximo') { assert.deepEqual(nomes(itens), ['Buscar a encomenda 09/03'], frase); continue; }
    assert.deepEqual([p.de, p.ate], quando, frase);
    const meu = (x) => (jeito !== 'trabalho' || x.cat === 'trabalho') && (jeito !== 'manha' || (x.hora && x.hora >= '06:00' && x.hora < '12:00')), quer = noPeriodo(FORA, quando).filter(meu), rotina = noPeriodo(ROTINA, quando).filter(meu);
    assert.deepEqual(nomes(itens), nomes(quer), frase);
    if (jeito === 'normal' || jeito === 'foge') assert.match(r.titulo, (quer.length > 0) === (jeito === 'foge') ? /^Sim: / : /^Não: /, frase);
    if (quer.length) { assert.ok(r.titulo.includes(quer.length + ' fora da rotina'), frase + ' → ' + r.titulo); assert.equal(r.nota, rotina.length ? 'E ' + rotina.length + ' da rotina.' : '', frase); }
    else assert.match(r.titulo, /: nada fora da rotina$/, frase);
  }
});
test('a conversa continua: o filtro vai junto, e o período de que se falava também', () => {
  for (const [antes, frase, quando] of SEGUIDAS) {
    const { p, itens } = diz(frase, { contexto: diz(antes).contexto });
    assert.deepEqual([p.so, p.de, p.ate], ['fora', ...quando], antes + ' / ' + frase);
    assert.deepEqual(nomes(itens), nomes(noPeriodo(FORA, quando)), antes + ' / ' + frase);
  }
});
test('"e os da rotina?": o outro lado, com quantos ficaram fora dela; e "mostra tudo" junta os dois', () => {
  for (const [antes, frase, quando] of DA_ROTINA) {
    const { p, r, itens } = diz(frase, { contexto: antes ? diz(antes).contexto : null }), fora = noPeriodo(FORA, quando).length;
    assert.deepEqual([p.so, p.de, p.ate], ['rotina', ...quando], frase);
    assert.deepEqual(nomes(itens).sort(), nomes(noPeriodo(ROTINA, quando)).sort(), frase);
    assert.ok(r.titulo.endsWith(': ' + itens.length + ' da rotina') && r.nota === (fora ? 'E ' + fora + ' fora dela.' : ''), frase + ' → ' + r.titulo + ' | ' + r.nota);
  }
  const { contexto } = diz('o que eu tenho fora da rotina amanhã?');
  for (const frase of TUDO_DE_NOVO) { const { r, itens } = diz(frase, { contexto }); assert.deepEqual([r.titulo, itens.length], ['Amanhã: 4 compromissos', 4], frase); }
  assert.notEqual(diz('mostra tudo').p.tipo, 'agenda'); // sem nada antes, não é essa pergunta
});
test('nada fora da rotina: diz o que há, e o primeiro que vem depois', () => {
  const r = diz('o que não é rotina na quinta?').r;
  assert.deepEqual([r.titulo, r.nota], ['Quinta, 11 de março: nada fora da rotina', 'Só o de sempre: Academia, Ensaio da banda e Regar as plantas. Depois disso, o primeiro fora da rotina é Jantar com a Lia, sexta, 12 de março, às 20:00.']);
  assert.equal(r.fala, r.titulo + '. ' + r.nota); // a voz diz tudo
  assert.deepEqual([diz('quinta é um dia comum?').r.titulo, diz('quinta é um dia diferente?').r.titulo], ['Sim: quinta, 11 de março, só tem o de sempre.', 'Não: quinta, 11 de março, só tem o de sempre.']);
});
test('o próximo nunca pula ninguém: havendo algo no mesmo dia em outro horário, é dele que se fala', () => {
  // A primeira versão dizia "o próximo fora da rotina é o jantar, sexta", com o dentista marcado para as duas da tarde do mesmo dia
  assert.equal(diz('tem coisa fora da rotina de manhã amanhã?').r.nota, 'Só o de sempre: Academia. Em outro horário, há Dentista, amanhã, das 14:00 às 15:00.');
  assert.equal(diz('tem algo fora da rotina amanhã às 7h?').r.nota, 'Em outro horário, há Dentista, amanhã, das 14:00 às 15:00.');
  const semHoje = TS.filter((x) => x.titulo !== 'Buscar a encomenda');
  assert.match(diz('o que eu tenho fora da rotina hoje?', { tarefas: semHoje }).r.nota, /O próximo fora da rotina é Dentista, amanhã/); // a contar de hoje, "o próximo" é verdade
});
test('a hora e a parte do dia: o que ocupa essa hora, e cada dia do período', () => {
  assert.deepEqual(nomes(diz('tem algo fora da rotina sexta às 20h?').itens), ['Jantar com a Lia 12/03']);
  assert.deepEqual(nomes(diz('tem algo fora da rotina amanhã às 14:30?').itens), ['Dentista 10/03']); // já começou, e ainda ocupa
  assert.deepEqual(nomes(diz('tem algo fora da rotina depois das 18h essa semana?').itens), ['Jantar com a Lia 12/03', 'Show no parque 13/03']);
  const noite = diz('tem algo fora da rotina à noite essa semana?');
  assert.deepEqual([noite.r.titulo, nomes(noite.itens)], ['Próximos 7 dias à noite: 2 fora da rotina', ['Jantar com a Lia 12/03', 'Show no parque 13/03']]);
  assert.deepEqual(nomes(diz('tem algo fora da rotina semana que vem de manhã?').itens), ['Vistoria do carro 15/03', 'Trocar o filtro 20/03']);
});
test('de quem se fala: a categoria e o nome', () => {
  assert.equal(diz('o que eu tenho fora da rotina no trabalho esse mês?').r.titulo, 'Este mês, em Trabalho: 2 fora da rotina');
  const r = diz('tem reunião fora da rotina essa semana?').r;
  assert.deepEqual([r.titulo, r.nota], ['Próximos 7 dias, com “reunião”: nada fora da rotina', 'Só o de sempre: Reunião de equipe.']);
  const mes = diz('o que eu tenho fora da rotina no trabalho esse mês?'), abril = diz('e mês que vem?', { contexto: mes.contexto });
  assert.equal(abril.r.titulo, 'Mês que vem, em Trabalho: nada fora da rotina'); // a categoria e o filtro continuam valendo
});
test('a voz diz os oito primeiros, quantos faltam e quantos são da rotina', () => {
  const { r } = diz('o que eu tenho fora da rotina?');
  assert.equal(r.titulo, 'Próximos 30 dias: 12 fora da rotina');
  assert.match(r.fala, /^Nos próximos 30 dias você tem 12 compromissos fora da rotina\. Hoje: às 16 horas, Buscar a encomenda\. Amanhã: das 14:00 às 15:00, Dentista\. /);
  assert.match(r.fala, / E mais 4 depois\. E 69 da rotina\.$/);
  const ano = diz('o que tem de diferente esse ano?').r;
  assert.match(ano.nota, /^E \d+ da rotina\. Por mês: março, 11; abril, 3; maio, 1\. Mostro os 8 primeiros\.$/);
});
test('sem nada que se repita, ele diz que são todos, e não inventa uma rotina', () => {
  const so = FORA.filter((x) => !x.serie), r = (f) => { const x = diz(f, { tarefas: so }).r; return [x.titulo, x.nota]; };
  assert.deepEqual(r('o que eu tenho fora da rotina essa semana?'), ['Próximos 7 dias: 5 compromissos', 'Nada na agenda é de rotina, então são todos.']);
  assert.deepEqual(r('hoje é um dia normal?'), ['Hoje: 1 compromisso', 'Nada na agenda é de rotina: não tenho com o que comparar.']);
  assert.deepEqual(r('qual é a minha rotina?'), ['Nada na agenda é de rotina.', 'Chamo de rotina o que se repete toda semana, por mais de um mês.']);
  assert.deepEqual(r('tem algo fora da rotina quinta?'), ['Quinta, 11 de março: nada marcado', '']);
});
test('o próximo conta também o que não tem hora, e diz quando acabou', () => {
  const r = (ts) => diz('qual é a próxima coisa fora da rotina?', { tarefas: ts }).r.titulo;
  assert.equal(r([...ROTINA, t('Aniversário da Nina', '2027-04-02')]), 'Aniversário da Nina: sexta, 2 de abril.');
  assert.equal(r(ROTINA), 'Nada fora da rotina daqui para a frente.');
});
test('nomes e ordens com as mesmas palavras continuam como eram', () => {
  for (const [frase, titulo, data, hora] of NOMES) { const { p } = diz(frase); assert.deepEqual([p.tipo, p.data, p.hora], ['compromisso', data, hora], frase); if (titulo) assert.equal(p.titulo, titulo, frase); }
  for (const [frase, tipo] of OUTRO_PEDIDO) { const { p } = diz(frase); assert.deepEqual([p.tipo, p.so], [tipo, undefined], frase); }
  const comNome = [...TS, t('Fora do comum', '2027-03-20', '21:00')];
  assert.deepEqual(nomes(diz('quando é o Fora do comum?', { tarefas: comNome }).itens), ['Fora do comum 20/03']); // um compromisso com esse nome se acha pelo nome
});
test('uma palavra sem explicação: não sabe, em vez de mostrar a rotina', () => {
  for (const frase of NAO_SABE) assert.equal(diz(frase).p.tipo, 'naoSei', frase);
});
test('a data de cada linha: nos próximos seis dias, pelo dia da semana; depois, pelo mês', () => {
  const d = (iso, hoje = HOJE) => N.dataDaResposta(iso, hoje);
  assert.deepEqual(['2027-03-08', HOJE, '2027-03-10', '2027-03-15', '2027-03-16', '2027-04-02', '2028-03-10'].map((x) => d(x)), ['seg 8', 'ter 9', 'qua 10', 'seg 15', '16 mar', '2 abr', '10 mar 2028']);
  assert.deepEqual([d('2027-01-02', '2026-12-30'), d('2026-12-31', '2027-01-01')], ['sáb 2', 'qui 31']); // a virada do ano não atrapalha
});
test('a pergunta só lê: nada na agenda muda', () => {
  const antes = JSON.stringify(TS);
  for (const [frase] of [...PRIMEIRA, ...SEGUNDA]) { const { p } = diz(frase); assert.ok(/^(?:agenda|proximo)$/.test(p.tipo) && p.so === 'fora', frase); }
  assert.equal(JSON.stringify(TS), antes);
});
