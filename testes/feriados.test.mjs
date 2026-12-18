// P9 (Onda 4): feriados e datas da festa. feriados(ano) devolve [{ data, nome, tipo }], com as datas fixas e as móveis
// contadas da Páscoa (Carnaval, Quarta-feira de Cinzas, Sexta-feira Santa e Corpus Christi). A lista é a que o usuário
// escolheu (12/12/2026): os feriados nacionais, os de Pernambuco e do Recife, os pontos facultativos nacionais e as datas
// juninas. São só leitura: não viram compromisso, não entram em contagem, Atrasados nem "livres", e não vão para o backup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const lista = (ano) => plano(N.feriados(ano)).map((f) => f.data.slice(5) + ' ' + f.nome + ' (' + f.tipo + ')');
const diaDaSemana = (iso) => N.deIso(iso).getDay();

// ---------- a Páscoa ----------
test('pascoa: o domingo de Páscoa nos anos conhecidos (e nos extremos do calendário: 22 de março e 25 de abril)', () => {
  const conhecidas = {
    1818: '1818-03-22', 1943: '1943-04-25', 2000: '2000-04-23', 2019: '2019-04-21', 2024: '2024-03-31', 2025: '2025-04-20',
    2026: '2026-04-05', 2027: '2027-03-28', 2028: '2028-04-16', 2029: '2029-04-01', 2030: '2030-04-21', 2031: '2031-04-13',
    2032: '2032-03-28', 2033: '2033-04-17', 2034: '2034-04-09', 2035: '2035-03-25', 2036: '2036-04-13', 2037: '2037-04-05',
    2038: '2038-04-25', 2039: '2039-04-10', 2040: '2040-04-01', 2285: '2285-03-22',
  };
  for (const [ano, iso] of Object.entries(conhecidas)) assert.equal(N.pascoa(Number(ano)), iso, ano);
  // sempre um domingo, entre 22 de março e 25 de abril
  for (let ano = 1583; ano <= 9999; ano += 37) {
    const p = N.pascoa(ano);
    assert.equal(diaDaSemana(p), 0, p);
    assert.ok(p.slice(5) >= '03-22' && p.slice(5) <= '04-25', p);
  }
});

// ---------- as listas de 2026 a 2028 ----------
test('feriados(2026): a lista inteira, em ordem de data, com o tipo e o rótulo curto', () => {
  assert.deepEqual(lista(2026), [
    '01-01 Ano-Novo (feriado)', '02-16 Carnaval (facultativo)', '02-17 Carnaval (facultativo)', '02-18 Cinzas (facultativo)',
    '03-06 Data Magna (feriado)', '04-03 Paixão (feriado)', '04-21 Tiradentes (feriado)', '05-01 Dia do Trabalho (feriado)',
    '06-04 Corpus Christi (facultativo)', '06-13 Santo Antônio (festa)', '06-24 São João (feriado)', '06-29 São Pedro (festa)',
    '07-16 N. Sra. do Carmo (feriado)', '09-07 Independência (feriado)', '10-12 Aparecida (feriado)', '11-02 Finados (feriado)',
    '11-15 Proclamação (feriado)', '11-20 Consciência Negra (feriado)', '12-08 Conceição (feriado)', '12-25 Natal (feriado)',
  ]);
});

test('feriados(2027): Páscoa em 28/3, o Carnaval em 8 e 9/2, a Paixão em 26/3 e Corpus Christi em 27/5', () => {
  assert.deepEqual(lista(2027), [
    '01-01 Ano-Novo (feriado)', '02-08 Carnaval (facultativo)', '02-09 Carnaval (facultativo)', '02-10 Cinzas (facultativo)',
    '03-06 Data Magna (feriado)', '03-26 Paixão (feriado)', '04-21 Tiradentes (feriado)', '05-01 Dia do Trabalho (feriado)',
    '05-27 Corpus Christi (facultativo)', '06-13 Santo Antônio (festa)', '06-24 São João (feriado)', '06-29 São Pedro (festa)',
    '07-16 N. Sra. do Carmo (feriado)', '09-07 Independência (feriado)', '10-12 Aparecida (feriado)', '11-02 Finados (feriado)',
    '11-15 Proclamação (feriado)', '11-20 Consciência Negra (feriado)', '12-08 Conceição (feriado)', '12-25 Natal (feriado)',
  ]);
});

test('feriados(2028): ano bissexto, a terça de Carnaval é 29/2 e a Quarta-feira de Cinzas, 1/3', () => {
  assert.deepEqual(lista(2028), [
    '01-01 Ano-Novo (feriado)', '02-28 Carnaval (facultativo)', '02-29 Carnaval (facultativo)', '03-01 Cinzas (facultativo)',
    '03-06 Data Magna (feriado)', '04-14 Paixão (feriado)', '04-21 Tiradentes (feriado)', '05-01 Dia do Trabalho (feriado)',
    '06-13 Santo Antônio (festa)', '06-15 Corpus Christi (facultativo)', '06-24 São João (feriado)', '06-29 São Pedro (festa)',
    '07-16 N. Sra. do Carmo (feriado)', '09-07 Independência (feriado)', '10-12 Aparecida (feriado)', '11-02 Finados (feriado)',
    '11-15 Proclamação (feriado)', '11-20 Consciência Negra (feriado)', '12-08 Conceição (feriado)', '12-25 Natal (feriado)',
  ]);
});

test('feriados: as móveis caem no dia da semana certo (segunda e terça de Carnaval, quarta de Cinzas, sexta da Paixão, quinta de Corpus Christi)', () => {
  const esperado = { Carnaval: [1, 2], Cinzas: [3], 'Paixão': [5], 'Corpus Christi': [4] };
  for (let ano = 1583; ano <= 9999; ano += 13) {
    const fs = N.feriados(ano);
    for (const [nome, dias] of Object.entries(esperado)) {
      const achados = plano(fs.filter((f) => f.nome.split(' e ').includes(nome)));
      assert.deepEqual(achados.map((f) => diaDaSemana(f.data)), dias, `${ano} ${nome}`);
    }
  }
});

test('feriados: os tipos são os da escolha do usuário; o facultativo e a festa nunca dizem "feriado"', () => {
  const fs = plano(N.feriados(2026));
  const de = (tipo) => fs.filter((f) => f.tipo === tipo).map((f) => f.nome);
  assert.deepEqual(de('facultativo'), ['Carnaval', 'Carnaval', 'Cinzas', 'Corpus Christi']);
  assert.deepEqual(de('festa'), ['Santo Antônio', 'São Pedro']);
  assert.equal(de('feriado').length, 14);
  assert.ok(fs.every((f) => N.TIPOS_FERIADO.includes(f.tipo)));
  assert.ok(fs.every((f) => !/feriado/i.test(f.nome)));
  // o aniversário do Recife (12/3) não entra
  assert.equal(N.feriadoDe('2026-03-12'), null);
});

test('feriados: rótulos curtos, que cabem na faixa do dia em 360 px (no máximo 17 letras, a da Consciência Negra)', () => {
  const nomes = new Set();
  for (let ano = 2026; ano <= 2036; ano++) for (const f of N.feriados(ano)) if (!f.nome.includes(' e ')) nomes.add(f.nome);
  for (const nome of nomes) assert.ok(nome.length <= 17, nome);
  assert.equal(Math.max(...[...nomes].map((n) => n.length)), 'Consciência Negra'.length);
});

test('feriados: a Consciência Negra é nacional a partir de 2024 (Lei 14.759/2023) e a Data Magna, a partir de 2018 (Lei 16.059/2017)', () => {
  assert.equal(N.feriadoDe('2023-11-20'), null);
  assert.equal(N.feriadoDe('2024-11-20').nome, 'Consciência Negra');
  assert.equal(N.feriadoDe('2017-03-06'), null);
  assert.equal(N.feriadoDe('2018-03-06').nome, 'Data Magna');
});

test('feriados: duas datas no mesmo dia viram uma só, com o tipo mais forte e os dois nomes (2030: Data Magna e Cinzas; 2038: São João e Corpus Christi)', () => {
  assert.deepEqual(plano(N.feriadoDe('2030-03-06')), { data: '2030-03-06', nome: 'Data Magna e Cinzas', tipo: 'feriado' });
  assert.deepEqual(plano(N.feriadoDe('2038-06-24')), { data: '2038-06-24', nome: 'São João e Corpus Christi', tipo: 'feriado' });
  for (let ano = 1583; ano <= 9999; ano += 7) {
    const datas = plano(N.feriados(ano)).map((f) => f.data);
    assert.deepEqual(datas, [...new Set(datas)].sort(), String(ano));
  }
});

test('feriados: fora de 1583 a 9999, ou com um ano que não é inteiro, nenhum; a lista de cada ano é a mesma, congelada', () => {
  for (const a of [1582, 10000, -1, 0, 2026.5, NaN, '2026', null, undefined]) assert.deepEqual(plano(N.feriados(a)), [], String(a));
  const a = N.feriados(2026);
  assert.equal(N.feriados(2026), a);
  assert.ok(Object.isFrozen(a) && a.every((f) => Object.isFrozen(f)));
  assert.throws(() => { 'use strict'; a[0].nome = 'x'; });
  assert.equal(N.feriados(2026)[0].nome, 'Ano-Novo');
});

// ---------- o feriado de um dia ----------
test('feriadoDe: o feriado ou a data da festa do dia; null nos outros dias e com data inválida', () => {
  assert.deepEqual(plano(N.feriadoDe('2026-12-25')), { data: '2026-12-25', nome: 'Natal', tipo: 'feriado' });
  assert.deepEqual(plano(N.feriadoDe('2027-02-09')), { data: '2027-02-09', nome: 'Carnaval', tipo: 'facultativo' });
  assert.deepEqual(plano(N.feriadoDe('2028-06-29')), { data: '2028-06-29', nome: 'São Pedro', tipo: 'festa' });
  assert.equal(N.feriadoDe('2026-12-24'), null);
  for (const x of [null, undefined, '', '2026-12-25T00:00', '25/12/2026', 20261225, '2026-13-01', '1500-12-25']) assert.equal(N.feriadoDe(x), null, String(x));
});

test('falaFeriado: "Natal, feriado"; "Carnaval, ponto facultativo"; a data da festa, só o nome', () => {
  assert.equal(N.falaFeriado(N.feriadoDe('2026-12-25')), 'Natal, feriado');
  assert.equal(N.falaFeriado(N.feriadoDe('2026-02-16')), 'Carnaval, ponto facultativo');
  assert.equal(N.falaFeriado(N.feriadoDe('2026-06-13')), 'Santo Antônio');
  assert.equal(N.falaFeriado(null), '');
});

// ---------- só leitura ----------
const tar = (id, data, extra = {}) => Object.assign({ id, titulo: id, data, hora: null, cat: 'pessoal', feito: false, criadoEm: 0 }, extra);
test('só leitura: o feriado não vira compromisso nem conta (faixa do dia, Linha, "livres" e Atrasados ficam como sem ele)', () => {
  const hoje = '2026-12-28';
  // o Natal sem nada continua "livre", e o dia 24 com um atrasado continua só no bloco
  const ts = [tar('a', '2026-12-23', { feito: true }), tar('atr', '2026-12-24'), tar('h', hoje)];
  const { atrasados, resto } = N.separarAtrasados(ts, hoje);
  assert.deepEqual(plano(atrasados.map((x) => x.id)), ['atr']);
  const L = plano(N.montarLinha(resto, hoje, atrasados)).filter((i) => i.tipo !== 'mes');
  assert.deepEqual(L.map((i) => i.tipo + ' ' + (i.data || i.de + '..' + i.ate)), ['dia 2026-12-23', 'atrasado 2026-12-24', 'livres 2026-12-25..2026-12-27', 'dia 2026-12-28']);
  // a faixa do Natal com um compromisso conta 1, e sem nenhum não diz nada
  assert.equal(N.faixaDoDia('2026-12-25', [tar('x', '2026-12-25')], hoje).contagem, '1 compromisso');
  assert.equal(N.faixaDoDia('2026-12-25', [], hoje).contagem, '');
  // nenhuma função do núcleo põe o feriado nos dados: o backup sai igual
  const estado = { tarefas: [tar('n', '2026-12-25', { titulo: 'Ceia' })], cats: N.CATS_PADRAO };
  const antes = JSON.stringify(estado);
  N.feriados(2026); N.feriadoDe('2026-12-25'); N.falaDoDia('2026-12-25', estado.tarefas, hoje);
  assert.equal(JSON.stringify(estado), antes);
  assert.doesNotMatch(N.exportar(estado, new Date(2026, 11, 28, 10)).conteudo, /Natal|feriado/i);
});

test('resumoDia: com o feriado, a faixa do dia aberto diz o nome ("Sexta, 25, Natal, feriado, 1 compromisso"); a linha recolhida, não', () => {
  const ts = [tar('a', '2026-12-25', { titulo: 'Forró de Natal', feito: true })];
  const r = N.resumoDia('2026-12-25', ts, N.feriadoDe('2026-12-25'));
  assert.equal(r.rotulo, 'Sexta, 25, Natal, feriado, 1 compromisso');
  assert.equal(r.falado, 'Sexta, 25, 1 compromisso: Forró de Natal, feito');
  assert.equal(r.linha, 'sex 25 · ✓ Forró de Natal (1)');
  // sem o feriado (ou num dia comum), como sempre foi
  assert.equal(N.resumoDia('2026-12-25', ts).rotulo, 'Sexta, 25, 1 compromisso');
  assert.equal(N.resumoDia('2027-06-13', [tar('b', '2027-06-13')], N.feriadoDe('2027-06-13')).rotulo, 'Domingo, 13, Santo Antônio, 1 compromisso');
});
