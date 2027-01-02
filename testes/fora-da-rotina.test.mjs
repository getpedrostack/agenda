// v53: o que se repete toda semana recua, e o que é diferente aparece. O núcleo diz o que é da rotina (daRotina) e, com essa resposta, põe o que foge dela na frente nos pontos do mês, nos
// nomes escritos no computador, nas cores e nas contas do ano, na faixa dos atrasados e no que se ouve de cada dia. Duas coisas que não podem mudar: nada some sem ser contado, e numa agenda sem
// nada repetido todas as contas são as de sempre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2027-01-04'; // segunda
const CATS = [{ id: 'pessoal', nome: 'P', cor: '#111111' }, { id: 'forro', nome: 'F', cor: '#222222' }, { id: 'saude', nome: 'S', cor: '#333333' }];
let k = 0;
const t = (id, data, extra = {}) => Object.assign({ id, titulo: id, data, hora: null, cat: 'pessoal', feito: false, criadoEm: k++ }, extra);
const regra = (freq, mais = {}) => Object.assign({ freq, intervalo: 1, inicio: '2026-11-02', fim: { tipo: 'nunca' } }, mais);
const de = (r, mais = {}) => ({ serie: Object.assign({ id: 's-' + k, regra: r, indice: 0, ate: '2027-12-31', campos: true }, mais) });
const TODO_DIA = regra('dia');
const sempre = (id, data, extra = {}) => t(id, data, Object.assign(de(TODO_DIA), extra));

// ---------- o que é da rotina ----------
test('daRotina: todo dia, dia sim, dia não, os dias úteis e toda semana, sem fim, são da rotina', () => {
  for (const [nome, r] of Object.entries({
    'todo dia': TODO_DIA, 'dia sim, dia não': regra('dia', { intervalo: 2 }), 'de sete em sete dias': regra('dia', { intervalo: 7 }),
    'dias úteis': regra('diasUteis'), 'toda terça': regra('semana', { dias: [2] }), 'segunda, quarta e sexta': regra('semana', { dias: [1, 3, 5] }),
  })) assert.equal(N.daRotina(t('x', HOJE, de(r))), true, nome);
});

test('daRotina: o que volta de quinze em quinze dias, por mês ou por ano não é: é justamente o que se esquece', () => {
  for (const [nome, r] of Object.entries({
    'de quinze em quinze': regra('semana', { intervalo: 2, dias: [2] }), 'de dez em dez dias': regra('dia', { intervalo: 10 }), 'todo mês': regra('mes'), 'todo ano': regra('ano'),
  })) assert.equal(N.daRotina(t('x', HOJE, de(r))), false, nome);
});

test('daRotina: o avulso, a ocorrência mudada à parte e o que não se entende não são', () => {
  for (const x of [t('avulso', HOJE), t('solta', HOJE, de(TODO_DIA, { solta: true })), t('sem regra', HOJE, { serie: { id: 's' } }), t('regra torta', HOJE, { serie: { id: 's', regra: 7 } }), t('sem dias', HOJE, de(regra('semana', { dias: null }))), null, undefined, 7, 'x']) {
    assert.equal(N.daRotina(x), false, JSON.stringify(x));
  }
  // o mesmo nome escrito à mão toda quarta também não: o app não adivinha rotina por nome parecido
  const quartas = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06'].map((d) => t('Feira', d));
  assert.deepEqual(quartas.map(N.daRotina), [false, false, false, false]);
});

test('daRotina: com fim, só se dura mais de um mês: a viagem de quatro dias e o remédio de três semanas são o que há de diferente', () => {
  const ate = (data) => ({ fim: { tipo: 'data', data } }), vezes = (n) => ({ fim: { tipo: 'vezes', n } }), diz = (r) => N.daRotina(t('x', HOJE, de(r)));
  assert.equal(diz(regra('dia', { inicio: HOJE, ...ate('2027-01-07') })), false, 'quatro dias');
  assert.equal(diz(regra('dia', { inicio: HOJE, ...ate('2027-01-24') })), false, 'três semanas');
  assert.equal(diz(regra('dia', { inicio: HOJE, ...ate('2027-02-03') })), false, '31 dias');
  assert.equal(diz(regra('dia', { inicio: HOJE, ...ate('2027-02-04') })), true, '32 dias');
  assert.equal(diz(regra('dia', { inicio: HOJE, ...vezes(21) })), false, '21 vezes, todo dia');
  assert.equal(diz(regra('dia', { inicio: HOJE, ...vezes(60) })), true, '60 vezes, todo dia');
  assert.equal(diz(regra('semana', { inicio: HOJE, dias: [2], ...vezes(4) })), false, 'quatro terças');
  assert.equal(diz(regra('semana', { inicio: HOJE, dias: [2], ...vezes(10) })), true, 'dez terças');
  assert.equal(diz(regra('semana', { inicio: HOJE, dias: [1, 3, 5], ...vezes(10) })), false, 'dez sessões, três por semana');
});

// ---------- os pontos do mês ----------
test('pontosDia: o que foge da rotina vem primeiro, um ponto cada; a rotina vem depois, um por categoria', () => {
  const ts = [sempre('remédio', HOJE, { hora: '07:00', cat: 'saude' }), sempre('treino', HOJE, { hora: '08:00' }), sempre('leitura', HOJE, { hora: '09:00' }), t('vistoria', HOJE, { hora: '15:00', cat: 'forro' })];
  const p = N.pontosDia(ts, HOJE, CATS, N.daRotina);
  assert.deepEqual(plano(p.cores), ['#222222', '#333333', '#111111']);
  assert.deepEqual(plano(p.daRotina), [false, true, true]);
  assert.equal(p.mais, false, 'quatro compromissos, e nada que falte mostrar');
  assert.deepEqual(plano(p.quais.map((x) => x.id)), ['vistoria', 'remédio', 'treino']);
});

test('pontosDia: o "+" só quando falta lugar; e quem fica sem ele é a rotina', () => {
  const ts = [sempre('a', HOJE, { hora: '07:00', cat: 'saude' }), ...['b', 'c', 'd'].map((id, i) => t(id, HOJE, { hora: '1' + i + ':00' }))];
  const p = N.pontosDia(ts, HOJE, CATS, N.daRotina);
  assert.deepEqual(plano(p.daRotina), [false, false, false]);
  assert.equal(p.mais, true);
});

test('pontosDia: o ponto da rotina diz o que falta dela: aberto se um está aberto, feito se o resto foi, e só então o "não rolou"', () => {
  const estado = (...es) => N.pontosDia(es.map((e, i) => sempre('r' + i, HOJE, e)), HOJE, CATS, N.daRotina).estados[0];
  const feito = { feito: true }, nao = { estado: 'naoRolou' };
  assert.equal(estado(feito, {}, nao), 'aberto');
  assert.equal(estado(feito, nao), 'feito');
  assert.equal(estado(nao, nao), 'naoRolou');
});

test('pontosDia: sem nada repetido, os mesmos pontos de antes, com regra ou sem ela', () => {
  const ts = ['a', 'b', 'c', 'd', 'e'].map((id, i) => t(id, HOJE, { hora: '0' + (i + 1) + ':00', feito: i % 2 === 0, cat: i < 2 ? 'forro' : 'pessoal' }));
  for (const n of [0, 1, 3, 4, 5]) {
    const antes = plano(N.pontosDia(ts.slice(0, n), HOJE, CATS)), agora = plano(N.pontosDia(ts.slice(0, n), HOJE, CATS, N.daRotina));
    assert.deepEqual({ cores: agora.cores, mais: agora.mais, estados: agora.estados }, antes, n + ' compromissos');
    assert.ok(agora.daRotina.every((x) => x === false));
  }
});

// ---------- o que se ouve de um dia ----------
test('falaDoDia: diz quantos são da rotina, e o dela que ficou por marcar não é um atrasado', () => {
  const ontem = '2027-01-03', fala = (ts) => N.falaDoDia(ontem, ts, HOJE, { rotina: N.daRotina });
  assert.equal(fala([sempre('a', ontem), sempre('b', ontem), t('c', ontem)]), 'Domingo, 3 de janeiro: 3 compromissos, 2 da rotina, 1 atrasado');
  assert.equal(fala([sempre('a', ontem), sempre('b', ontem)]), 'Domingo, 3 de janeiro: 2 compromissos, todos da rotina');
  assert.equal(fala([sempre('a', ontem)]), 'Domingo, 3 de janeiro: 1 compromisso, da rotina');
  // sem a regra, como sempre foi
  assert.equal(N.falaDoDia(ontem, [sempre('a', ontem), t('c', ontem)], HOJE), 'Domingo, 3 de janeiro: 2 compromissos, 2 atrasados');
});

// ---------- o ano ----------
test('resumoDoAno: as cores do dia são as do que foge da rotina; o dia que só tem rotina fica com as dela, e diz isso', () => {
  const ts = [sempre('a', '2027-03-10', { cat: 'saude' }), t('b', '2027-03-10', { cat: 'forro' }), sempre('c', '2027-03-11', { cat: 'saude' }), t('d', '2027-04-01')];
  const r = N.resumoDoAno(ts, 2027, CATS, N.daRotina), dia = (iso) => plano(r.dias.get(iso));
  assert.equal(r.n, 4);
  assert.equal(r.fora, 2);
  assert.deepEqual(plano(r.meses.slice(2, 4)), [{ iso: '2027-03-01', n: 3, fora: 1 }, { iso: '2027-04-01', n: 1, fora: 1 }]);
  assert.deepEqual(dia('2027-03-10').cats, ['forro']);
  assert.ok(!dia('2027-03-10').daRotina);
  assert.deepEqual(dia('2027-03-11').cats, ['saude']);
  assert.equal(dia('2027-03-11').daRotina, true);
  assert.equal(dia('2027-03-10').n, 2, 'a conta do dia continua inteira');
});

test('resumoDoAno: sem nada repetido no ano, a resposta é igual à de sempre', () => {
  const ts = [t('a', '2027-03-10', { cat: 'saude' }), t('b', '2027-03-10'), t('c', '2027-07-01')], dir = (r) => ({ ...plano(r), dias: plano([...r.dias]), porCat: plano(r.porCat) });
  assert.deepEqual(dir(N.resumoDoAno(ts, 2027, CATS, N.daRotina)), dir(N.resumoDoAno(ts, 2027, CATS)));
});

// ---------- os nomes escritos no mês do computador ----------
test('semanaDoMes: faltando lugar, a rotina sai inteira e as linhas ficam para o que é diferente', () => {
  const dias = [0, 1, 2, 3, 4, 5, 6].map((i) => N.somaDias('2027-01-03', i));
  const semana = dias.map((d, i) => [sempre('remédio', d, { hora: '07:00' }), sempre('treino', d, { hora: '08:00' }), sempre('leitura', d, { hora: '21:00' })].concat(i === 2 ? [t('vistoria', d, { hora: '15:00' })] : []));
  const [, , terca] = N.semanaDoMes(semana, 3, semana.map(() => 0), N.daRotina), seg = N.semanaDoMes(semana, 3, semana.map(() => 0), N.daRotina)[1];
  assert.deepEqual(plano(terca.outros.map((x) => x.titulo)), ['vistoria']);
  assert.equal(terca.sobram, 3);
  assert.equal(terca.daRotina, true);
  // um dia só de rotina, com lugar para todos, mostra todos
  assert.deepEqual(plano(seg.outros.map((x) => x.titulo)), ['remédio', 'treino', 'leitura']);
  assert.ok(!seg.daRotina);
  // e sem lugar para todos, mostra o que couber: o dia não fica só com um número
  const apertado = N.semanaDoMes(semana, 2, semana.map(() => 0), N.daRotina)[1];
  assert.equal(apertado.outros.length + apertado.sobram, 3);
  assert.ok(apertado.outros.length >= 1);
});

test('semanaDoMes: nada some sem ser contado, com qualquer mistura de rotina e de avulsos', () => {
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let volta = 0; volta < 300; volta++) {
    const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => Array.from({ length: Math.floor(r() * 7) }, (_, j) => (r() < 0.5 ? sempre : t)('x' + i + j, N.somaDias('2027-01-03', i), { hora: '0' + j + ':00', feito: r() < 0.3 })));
    const linhas = 2 + Math.floor(r() * 5), ocultos = semana.map(() => (r() < 0.2 ? 1 : 0));
    N.semanaDoMes(semana, linhas, ocultos, N.daRotina).forEach((d, i) => {
      assert.equal(d.outros.length + d.sobram, semana[i].length, 'à vista mais os de fora dão o dia inteiro');
      if (d.daRotina) assert.ok(semana[i].filter((x) => !d.outros.includes(x)).every(N.daRotina), 'quando diz "da rotina", só ela ficou de fora');
      const fora = semana[i].filter((x) => !N.daRotina(x));
      if (d.sobram && fora.length && d.outros.length) assert.ok(d.outros.every((x) => !N.daRotina(x)), 'com algo de diferente no dia, a rotina não toma a linha dele');
    });
  }
});

// ---------- a faixa dos atrasados ----------
test('faixaComRotina: conta e nomeia o que ficou para trás; a rotina por marcar vem no fim, com o nome dela', () => {
  const ontem = '2027-01-03', antes = '2026-12-30', ts = [t('Devolver a furadeira', antes), sempre('Chá', ontem), sempre('Treino', ontem)];
  const f = N.faixaComRotina(ts, HOJE, N.daRotina);
  assert.equal(f.titulo, 'Atrasados');
  assert.equal(f.n, 1);
  assert.equal(f.nomes, 'Devolver a furadeira');
  assert.equal(f.mais, 'e 2 da rotina', 'à parte, para não sumir quando os nomes não cabem');
  assert.equal(f.desde, 'desde qua 30');
  assert.equal(f.falado, '1 atrasado: Devolver a furadeira. E 2 da rotina sem marcar: Treino, Chá');
  assert.deepEqual(plano([f.reais.map((x) => x.id), f.deSempre.map((x) => x.id)]), [['Devolver a furadeira'], ['Chá', 'Treino']]);
});

test('faixaComRotina: só com a rotina, a faixa é dela, e não dos atrasados; o mesmo nome em três dias aparece uma vez', () => {
  const ts = ['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => sempre('Chá', d));
  const f = N.faixaComRotina(ts, HOJE, N.daRotina);
  assert.deepEqual([f.titulo, f.n, f.nomes, f.desde], ['Rotina sem marcar', 3, 'Chá', 'desde sex 1']);
  assert.equal(f.reais.length, 0);
});

test('faixaComRotina: sem nada repetido, os mesmos textos de antes', () => {
  const ts = [t('a', '2026-12-30'), t('b', '2027-01-03')], f = plano(N.faixaComRotina(ts, HOJE, N.daRotina)), antes = plano(N.faixaDosAtrasados(ts, HOJE));
  assert.deepEqual({ nomes: f.nomes, desde: f.desde, falado: f.falado }, antes);
  assert.deepEqual([f.titulo, f.n, f.mais], ['Atrasados', 2, '']);
  // e sem nenhum atrasado, nada a dizer
  assert.deepEqual(plano(N.faixaComRotina([], HOJE, N.daRotina)), { reais: [], deSempre: [], titulo: 'Atrasados', n: 0, mais: '', nomes: '', desde: '', falado: '' });
});

test('rotuloAtrasadoDia: o dia passado diz o que ficou para trás e, à parte, o da rotina', () => {
  const diz = (n, dela) => N.rotuloAtrasadoDia('2027-01-03', n, dela).texto;
  assert.deepEqual([diz(1), diz(3), diz(3, 2), diz(4, 1), diz(2, 2), diz(1, 1)], ['1 atrasado', '3 atrasados', '1 atrasado e 2 da rotina', '3 atrasados e 1 da rotina', '2 da rotina, sem marcar', '1 da rotina, sem marcar']);
});

test('contagemComRotina: com rotina no período, a barra conta o que foge dela, e a fala diz os dois números', () => {
  const diz = (n, fora) => plano(N.contagemComRotina(n, fora));
  assert.deepEqual(diz(96, 18), { texto: '18 fora da rotina', falado: '96 compromissos, 18 fora da rotina' });
  assert.deepEqual(diz(5, 0), { texto: 'Só a rotina', falado: '5 compromissos, todos da rotina' });
  assert.deepEqual(diz(1, 0), { texto: 'Só a rotina', falado: '1 compromisso, da rotina' });
  // sem nada repetido, o de sempre
  assert.deepEqual([diz(0).texto, diz(1).texto, diz(7, 7).texto], ['Nenhum compromisso', '1 compromisso', '7 compromissos']);
});

test('a busca: o da rotina que ficou por marcar não sai como atrasado', () => {
  const x = sempre('Chá', '2027-01-03'), it = { id: 'Chá', campo: 'titulo', trecho: null }, v = (rotina) => N.vistaDaBusca(x, it, 'cha', HOJE, CATS[0], rotina);
  assert.deepEqual([v(false).atrasado, v(false).semMarcar], [true, undefined]);
  assert.match(v(false).fala, /, atrasado$/);
  assert.deepEqual([v(true).atrasado, v(true).semMarcar], [false, true]);
  assert.match(v(true).fala, /, sem marcar$/);
  assert.notEqual(v(true).chave, v(false).chave, 'mudou a preferência, o botão é montado de novo');
});

test('limparAtrasados: com `so`, mexe só nos que ele aceita', () => {
  const ontem = '2027-01-03', ts = [t('conta', ontem), sempre('chá', ontem)];
  const r = N.limparAtrasados(ts, HOJE, 'feitos', null, N.daRotina);
  assert.equal(r.n, 1);
  assert.deepEqual(plano(r.tarefas.map((x) => [x.id, x.feito])), [['conta', false], ['chá', true]]);
  const q = N.limparAtrasados(ts, HOJE, 'hoje', null, (x) => !N.daRotina(x));
  assert.deepEqual(plano(q.tarefas.map((x) => [x.id, x.data])), [['conta', HOJE], ['chá', ontem]]);
});

test('limparAtrasados: "Não rolaram" marca a rotina como não rolou, cada um no seu dia, e o Desfazer devolve exatamente o de antes', () => {
  const ts = [t('conta', '2027-01-03'), sempre('chá do 2', '2027-01-02'), sempre('chá do 3', '2027-01-03'), sempre('treino', '2027-01-01', { feito: true }), sempre('chá de hoje', HOJE)], antes = plano(ts);
  const r = N.limparAtrasados(ts, HOJE, 'naoRolaram', null, N.daRotina);
  assert.equal(r.n, 2);
  assert.deepEqual(plano(r.tarefas.map((x) => [x.data, N.estadoDe(x)])), [['2027-01-03', 'aberto'], ['2027-01-02', 'naoRolou'], ['2027-01-03', 'naoRolou'], ['2027-01-01', 'feito'], [HOJE, 'aberto']]);
  assert.deepEqual(plano(r.tarefas.map((x) => !!(x.serie && x.serie.solta))), [false, false, false, false, false], 'o estado é de cada dia e não solta nada da série');
  assert.deepEqual(plano(ts), antes, 'não muda a lista que recebe');
  assert.deepEqual(plano(N.desfazerLimpeza(r.tarefas, r.desfazer).tarefas), antes);
  // mudou depois (marcou um deles como feito): o Desfazer não passa por cima
  const dela = r.tarefas.map((x) => (x.data === '2027-01-02' ? N.comEstado(x, 'feito') : x)), d = N.desfazerLimpeza(dela, r.desfazer);
  assert.equal(d.mantidos, 1);
  assert.deepEqual(plano(d.tarefas.map((x) => N.estadoDe(x))), ['aberto', 'feito', 'aberto', 'feito', 'aberto']);
});

test('o que se diz da rotina que ficou para trás: sem marcar, nunca atrasada', () => {
  const ontem = '2027-01-03';
  assert.equal(N.textoEstado('aberto', 'naoRolou', ontem, HOJE), 'De volta aos atrasados');
  assert.equal(N.textoEstado('aberto', 'naoRolou', ontem, HOJE, true), 'De novo sem marcar');
  assert.equal(N.textoEstado('aberto', 'naoRolou', HOJE, HOJE, true), 'De volta para hoje');
  const x = { tipo: 'atrasado', data: ontem, hora: '07:00' };
  assert.equal(N.textoDaEspera(x, HOJE), 'Atrasado, ontem às 07:00');
  assert.equal(N.textoDaEspera(x, HOJE, undefined, true), 'Sem marcar, ontem às 07:00');
});

test('a busca: de cada série da rotina vem uma data só, a próxima, e as outras são contadas', () => {
  const dias = (de, n) => Array.from({ length: n }, (_, k) => N.somaDias(de, k)), serie = (id, titulo, datas, extra = {}) => { const x = de(TODO_DIA, { id }); return datas.map((d) => t(titulo, d, Object.assign({ id: id + d }, x, extra))); };
  const cha = serie('s1', 'Chá', dias('2027-01-01', 40)), velho = serie('s2', 'Chá preto', dias('2026-11-01', 9)), um = t('Chá de panela', '2027-01-20');
  const ts = [...cha, ...velho, um], junta = (q, o = {}) => N.buscar(ts, q, { hojeIso: HOJE, junta: N.daRotina, ...o }), ids = (r) => plano(r.grupos.flatMap((g) => g.itens.map((i) => [i.id, i.mais || 0])));
  const r = junta('cha');
  // a que ainda vem mostra a próxima (hoje conta); a que acabou, a última que passou; a que só acontece uma vez, ela mesma
  assert.deepEqual(ids(r), [['s12027-01-04', 39], ['Chá de panela', 0], ['s22026-11-09', 8]]);
  assert.deepEqual([r.total, r.cortados, r.juntas], [3, 0, 47]);
  assert.equal(r.total + r.juntas, N.buscar(ts, 'cha', { hojeIso: HOJE }).total, 'nenhuma data se perde na conta');
  // sem `junta` (a chave desligada, ou "Mostrar todas as datas"), tudo como antes
  assert.deepEqual([N.buscar(ts, 'cha', { hojeIso: HOJE }).total, 'juntas' in N.buscar(ts, 'cha', { hojeIso: HOJE })], [50, false]);
  // só pelo filtro, ou pelos "Que se repetem", a mesma regra
  assert.deepEqual(ids(junta('', { repete: true })), [['s12027-01-04', 39], ['s22026-11-09', 8]]);
  // perguntando por um período, é de datas que se fala
  const jan = junta('chá em janeiro');
  assert.equal(jan.total, 32);
  assert.equal('juntas' in jan, false);
});

test('a busca: o que se diz da linha que junta', () => {
  assert.deepEqual([N.textoMaisDatas(1), N.textoMaisDatas(265)], ['mais 1 data', 'mais 265 datas']);
  const x = sempre('Chá', HOJE, { onde: 'Casa da praça' }), v = (it) => N.vistaDaBusca(x, Object.assign({ id: 'Chá', campo: 'titulo', trecho: null }, it), 'cha', HOJE, CATS[0], true);
  assert.equal(v({}).mais, undefined);
  assert.equal(v({ mais: 3 }).mais, 3);
  assert.match(v({ mais: 3 }).fala, /, P, repete, mais 3 datas$/);
  assert.match(v({ mais: 3, campo: 'onde', trecho: 'Casa da praça' }).fala, /\. Onde: Casa da praça\. Repete, mais 3 datas$/);
  assert.notEqual(v({ mais: 3 }).chave, v({ mais: 2 }).chave);
});
