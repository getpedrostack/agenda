// U15 (Onda 4): os meses na Linha. O montarLinha põe o divisor { tipo: 'mes', ano, mes } antes do primeiro item de cada
// mês novo (comMeses): na parte do futuro, no passado recolhido e no passado carregado ao rolar para cima (o pedaço que o
// cortarLinha deixa). Um "livres" curto (até 3 dias) que atravessa a virada é partido nela; um longo fica inteiro, e o
// divisor do mês seguinte vem logo depois dele. Hoje no dia 1: o divisor vem antes do item de hoje, e a tela põe o bloco
// Atrasados logo antes de hoje, depois dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
let k = 0;
const t = (id, data, extra = {}) => Object.assign({ id, titulo: id, data, hora: null, cat: 'pessoal', feito: false, criadoEm: k++ }, extra);
const mes = (ano, m) => ({ tipo: 'mes', ano, mes: m });
const tipos = (L) => L.map((i) => (i.tipo === 'mes' ? 'mes ' + i.ano + '-' + String(i.mes).padStart(2, '0')
  : (i.tipo === 'dia' ? 'dia ' : i.tipo === 'atrasado' ? 'atr ' : 'liv ') + (i.data || i.de + '..' + i.ate)));
// A Linha montada como a interface faz (renderLinha): os atrasados saem das faixas e vão para o bloco.
const linha = (tarefas, hoje) => {
  const { atrasados, resto } = N.separarAtrasados(tarefas, hoje);
  return plano(N.montarLinha(resto, hoje, atrasados));
};
const inicio = (i) => i.data || i.de; // o dia que decide o mês do item
const chaveMes = (iso) => iso.slice(0, 7);

// As regras do divisor, numa lista qualquer: cada divisor vem logo antes de um item do mês dele; cada item está no mês do
// último divisor; nenhum mês tem dois divisores; o primeiro item tem o seu; nenhum "livres" curto atravessa a virada.
function confereDivisores(L, msg = '') {
  const vistos = new Set();
  let atual = null;
  L.forEach((i, n) => {
    if (i.tipo === 'mes') {
      const k = i.ano + '-' + String(i.mes).padStart(2, '0');
      assert.ok(Number.isInteger(i.ano) && i.mes >= 1 && i.mes <= 12, msg + ' divisor ' + JSON.stringify(i));
      assert.ok(!vistos.has(k), msg + ' divisor repetido: ' + k);
      vistos.add(k);
      const prox = L[n + 1];
      assert.ok(prox && prox.tipo !== 'mes', msg + ' divisor ' + k + ' sem item depois');
      assert.equal(chaveMes(inicio(prox)), k, msg + ' divisor ' + k + ' antes de um item de outro mês');
      atual = k;
      return;
    }
    assert.equal(chaveMes(inicio(i)), atual, msg + ' item ' + tipos([i])[0] + ' fora do mês do divisor ' + atual);
    if (i.tipo === 'livres' && i.n <= N.LIVRES_CURTO) assert.equal(chaveMes(i.de), chaveMes(i.ate), msg + ' livres curto atravessando a virada: ' + tipos([i])[0]);
  });
  if (L.length) assert.equal(L[0].tipo, 'mes', msg + ' a lista começa pelo divisor do primeiro mês');
}

// ---------- montarLinha ----------
test('montarLinha: o divisor de cada mês vem antes do primeiro item dele, na virada do mês e do ano', () => {
  const L = linha([t('a', '2026-11-28', { feito: true }), t('b', '2026-11-30', { feito: true }), t('c', '2026-12-02'),
    t('d', '2026-12-31'), t('e', '2027-01-01'), t('f', '2027-01-02')], '2026-12-02');
  assert.deepEqual(tipos(L), [
    'mes 2026-11', 'dia 2026-11-28', 'liv 2026-11-29..2026-11-29', 'dia 2026-11-30',
    'mes 2026-12', 'liv 2026-12-01..2026-12-01', 'dia 2026-12-02', 'liv 2026-12-03..2026-12-30', 'dia 2026-12-31',
    'mes 2027-01', 'dia 2027-01-01', 'dia 2027-01-02',
  ]);
  assert.deepEqual(L.filter((i) => i.tipo === 'mes'), [mes(2026, 11), mes(2026, 12), mes(2027, 1)]);
  confereDivisores(L);
});

test('montarLinha: um "livres" curto (até 3 dias) que atravessa a virada é partido nela, com o divisor entre as partes', () => {
  // 3 dias (30 nov a 2 dez): partido em 30 nov | 1 e 2 dez
  let L = linha([t('a', '2026-11-29'), t('b', '2026-12-03')], '2026-11-29');
  assert.deepEqual(tipos(L), ['mes 2026-11', 'dia 2026-11-29', 'liv 2026-11-30..2026-11-30', 'mes 2026-12', 'liv 2026-12-01..2026-12-02', 'dia 2026-12-03']);
  assert.deepEqual(L.filter((i) => i.tipo === 'livres').map((i) => i.n), [1, 2]);
  assert.equal(N.rotuloLivres('2026-11-30', '2026-11-30', 1), 'seg 30 — livres');
  assert.equal(N.rotuloLivres('2026-12-01', '2026-12-02', 2), 'ter 1 · qua 2 — livres');
  // 2 dias na virada do ano (31 dez e 1 jan): uma parte em cada ano
  L = linha([t('a', '2026-12-30'), t('b', '2027-01-02')], '2026-12-30');
  assert.deepEqual(tipos(L), ['mes 2026-12', 'dia 2026-12-30', 'liv 2026-12-31..2026-12-31', 'mes 2027-01', 'liv 2027-01-01..2027-01-01', 'dia 2027-01-02']);
  // 1 dia que é o último do mês: não atravessa, nada é partido, e o divisor vem com o item seguinte
  L = linha([t('a', '2026-11-29'), t('b', '2026-12-01')], '2026-11-29');
  assert.deepEqual(tipos(L), ['mes 2026-11', 'dia 2026-11-29', 'liv 2026-11-30..2026-11-30', 'mes 2026-12', 'dia 2026-12-01']);
});

test('montarLinha: um "livres" longo fica inteiro, e o divisor do mês seguinte vem logo depois dele', () => {
  // 4 dias (29 nov a 2 dez): o menor longo, inteiro
  let L = linha([t('a', '2026-11-28'), t('b', '2026-12-03')], '2026-11-28');
  assert.deepEqual(tipos(L), ['mes 2026-11', 'dia 2026-11-28', 'liv 2026-11-29..2026-12-02', 'mes 2026-12', 'dia 2026-12-03']);
  assert.equal(N.rotuloLivres('2026-11-29', '2026-12-02', 4), '29 nov – 2 dez · 4 dias livres');
  // meses inteiros sem nada: nenhum divisor para eles; o próximo item traz o dele
  L = linha([t('a', '2026-11-19'), t('b', '2027-06-01')], '2026-11-19');
  assert.deepEqual(tipos(L), ['mes 2026-11', 'dia 2026-11-19', 'liv 2026-11-20..2027-05-31', 'mes 2027-06', 'dia 2027-06-01']);
  assert.equal(L[2].n, 193);
  confereDivisores(L);
});

test('montarLinha: hoje no dia 1, o divisor fica antes de hoje e depois dos dias do mês anterior (o bloco Atrasados entra logo antes de hoje, embaixo dele)', () => {
  const hoje = '2026-12-01';
  const ts = [t('atr1', '2026-11-27'), t('atr2', '2026-11-30', { hora: '10:00' }), t('f', '2026-11-29', { feito: true }), t('h', hoje), t('am', '2026-12-02')];
  const { atrasados, resto } = N.separarAtrasados(ts, hoje);
  const L = plano(N.montarLinha(resto, hoje, atrasados));
  assert.deepEqual(tipos(L), ['mes 2026-11', 'atr 2026-11-27', 'liv 2026-11-28..2026-11-28', 'dia 2026-11-29', 'atr 2026-11-30', 'mes 2026-12', 'dia 2026-12-01', 'dia 2026-12-02']);
  // na ordem da tela (renderLinha põe o bloco Atrasados logo antes do item de hoje): … divisor, Atrasados, hoje
  const tela = [];
  for (const i of L) {
    if (i.tipo === 'dia' && i.data === hoje && atrasados.length) tela.push('Atrasados (' + atrasados.length + ')');
    tela.push(tipos([i])[0]);
  }
  const d = tela.indexOf('mes 2026-12');
  assert.deepEqual(tela.slice(d, d + 3), ['mes 2026-12', 'Atrasados (2)', 'dia 2026-12-01']);
  // sem atrasados, o divisor fica logo antes de hoje
  const L2 = linha([t('f', '2026-11-29', { feito: true }), t('h', hoje)], hoje);
  assert.deepEqual(tipos(L2).slice(-2), ['mes 2026-12', 'dia 2026-12-01']);
  // com hoje vazio e nada antes: só o divisor e hoje
  assert.deepEqual(tipos(linha([], hoje)), ['mes 2026-12', 'dia 2026-12-01']);
});

test('montarLinha: o passado recolhido (dias resolvidos) também ganha os divisores, e cada compromisso continua aparecendo uma vez só', () => {
  const hoje = '2026-12-08';
  const ts = [];
  for (let d = -75; d < 0; d += 2) ts.push(t('f' + d, N.somaDias(hoje, d), { feito: true }), t('n' + d, N.somaDias(hoje, d), { estado: 'naoRolou', hora: '20:00' }));
  ts.push(t('atr', '2026-11-03'), t('h', hoje), t('fut', '2027-01-04'));
  const { atrasados, resto } = N.separarAtrasados(ts, hoje);
  const L = plano(N.montarLinha(resto, hoje, atrasados));
  confereDivisores(L);
  assert.deepEqual(L.filter((i) => i.tipo === 'mes').map((i) => i.ano + '-' + i.mes), ['2026-9', '2026-10', '2026-11', '2026-12', '2027-1']);
  // os dias passados que recolhem continuam recolhendo, e o divisor não entra no resumo de nenhum
  const recolhidos = L.filter((i) => N.diaRecolhivel(i, hoje));
  assert.ok(recolhidos.length >= 30);
  assert.ok(!L.some((i) => i.tipo === 'mes' && N.diaRecolhivel(i, hoje)));
  // cada compromisso uma vez: nas faixas (os divisores não têm compromisso) ou no bloco
  const vistos = L.filter((i) => i.tipo === 'dia').flatMap((i) => i.tarefas.map((x) => x.id)).concat(atrasados.map((x) => x.id));
  assert.deepEqual(vistos.slice().sort(), ts.map((x) => x.id).sort());
  assert.ok(L.filter((i) => i.tipo === 'mes').every((i) => Object.keys(i).sort().join() === 'ano,mes,tipo'));
});

test('montarLinha: nenhum divisor duplicado juntando o passado e o futuro do mesmo mês em volta de hoje', () => {
  const hoje = '2026-12-15';
  const L = linha([t('p', '2026-12-03', { feito: true }), t('a', '2026-12-10'), t('h', hoje), t('f', '2026-12-20'), t('g', '2026-12-31'), t('j', '2027-01-15')], hoje);
  assert.deepEqual(L.filter((i) => i.tipo === 'mes'), [mes(2026, 12), mes(2027, 1)]);
  confereDivisores(L);
});

test('comMeses: refaz os divisores de qualquer lista, e aplicar de novo não muda nada', () => {
  const hoje = '2026-12-08';
  const L = linha([t('a', '2026-10-30', { feito: true }), t('b', '2026-11-02'), t('c', '2026-12-30'), t('d', '2027-01-01')], hoje);
  assert.deepEqual(plano(N.comMeses(L)), L);
  const sem = L.filter((i) => i.tipo !== 'mes');
  assert.deepEqual(plano(N.comMeses(sem)), L);
  // divisores errados ou repetidos na entrada são descartados
  const baguncada = [mes(2030, 5), ...sem.slice(0, 2), mes(2026, 1), mes(2026, 1), ...sem.slice(2)];
  assert.deepEqual(plano(N.comMeses(baguncada)), L);
  assert.deepEqual(plano(N.comMeses([])), []);
});

// Uma agenda sorteada (com semente) em volta de hoje: dias com feitos, não rolou, atrasados e futuro, com buracos de
// todos os tamanhos (para ter "livres" curtos e longos nas viradas).
function agenda(semente, hoje) {
  let s = semente;
  const sorte = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const ts = [];
  for (let d = -400; d <= 400;) {
    d += 1 + Math.floor(sorte() * (sorte() < 0.2 ? 30 : 5));
    const iso = N.somaDias(hoje, d);
    const r = sorte();
    ts.push(t('s' + semente + '_' + d, iso, d < 0 ? (r < 0.5 ? { feito: true } : r < 0.75 ? { estado: 'naoRolou' } : {}) : {}));
  }
  return ts;
}

test('montarLinha: as regras valem em agendas sorteadas (dias, "livres" e atrasados em todas as viradas)', () => {
  for (const [semente, hoje] of [[1, '2026-12-01'], [7, '2026-12-31'], [42, '2027-01-01'], [99, '2026-02-28'], [5, '2028-02-29']]) {
    const ts = agenda(semente, hoje);
    const { atrasados, resto } = N.separarAtrasados(ts, hoje);
    const L = plano(N.montarLinha(resto, hoje, atrasados));
    confereDivisores(L, `semente ${semente}:`);
    // os "livres" cobrem exatamente os dias sem item, sem buraco nem sobreposição, e partes de um mesmo buraco só
    // existem quando ele é curto e atravessa a virada
    const semMes = L.filter((i) => i.tipo !== 'mes');
    for (let n = 1; n < semMes.length; n++) {
      const a = semMes[n - 1], b = semMes[n];
      assert.equal(N.somaDias(a.ate || a.data, 1), b.de || b.data, `semente ${semente}: buraco entre ${tipos([a])} e ${tipos([b])}`);
      if (a.tipo === 'livres' && b.tipo === 'livres') {
        const total = a.n + b.n;
        assert.ok(total <= N.LIVRES_CURTO && chaveMes(a.de) !== chaveMes(b.de), `semente ${semente}: partes de um livres que não precisava ser partido`);
      }
    }
    // os longos que atravessam ficam inteiros
    assert.ok(semMes.some((i) => i.tipo === 'livres' && i.n > N.LIVRES_CURTO && chaveMes(i.de) !== chaveMes(i.ate)), `semente ${semente}: o sorteio tem um longo na virada`);
  }
});

// ---------- cortarLinha ----------
test('cortarLinha: o pedaço à vista começa pelo divisor do mês do primeiro item, mesmo com o começo do mês escondido', () => {
  const hoje = '2026-12-18';
  const L = linha([t('a', '2026-12-01', { feito: true }), t('b', '2026-12-02', { feito: true }), t('c', '2026-12-05', { feito: true }), t('h', hoje)], hoje);
  const r = plano(N.cortarLinha(L, '2026-12-04'));
  assert.deepEqual(tipos(r.itens), ['mes 2026-12', 'liv 2026-12-04..2026-12-04', 'dia 2026-12-05', 'liv 2026-12-06..2026-12-17', 'dia 2026-12-18']);
  assert.equal(r.antes, '2026-12-02');
  // carregado mais (o "Mostrar semanas anteriores"), o divisor volta para antes do dia 1, uma vez só
  const r2 = plano(N.cortarLinha(L, '2026-11-20'));
  assert.deepEqual(r2, { itens: L, antes: null, depois: null });
  assert.deepEqual(tipos(r2.itens).slice(0, 2), ['mes 2026-12', 'dia 2026-12-01']);
});

test('cortarLinha: um mês todo escondido não deixa divisor, e um "livres" longo aparado que ficou curto na virada é partido nela', () => {
  const hoje = '2026-12-18';
  // 10 nov e depois só 3 dez: o buraco de 11 nov a 2 dez é longo e inteiro na Linha
  const L = linha([t('a', '2026-11-10', { feito: true }), t('b', '2026-12-03', { feito: true }), t('h', hoje)], hoje);
  assert.deepEqual(tipos(L).slice(0, 5), ['mes 2026-11', 'dia 2026-11-10', 'liv 2026-11-11..2026-12-02', 'mes 2026-12', 'dia 2026-12-03']);
  // aparado em 30 nov, sobram 3 dias (30 nov a 2 dez): curto, partido na virada, como qualquer outro curto
  let r = plano(N.cortarLinha(L, '2026-11-30'));
  assert.deepEqual(tipos(r.itens).slice(0, 5), ['mes 2026-11', 'liv 2026-11-30..2026-11-30', 'mes 2026-12', 'liv 2026-12-01..2026-12-02', 'dia 2026-12-03']);
  confereDivisores(r.itens);
  // aparado em 1 dez: novembro sumiu inteiro, e não fica divisor dele
  r = plano(N.cortarLinha(L, '2026-12-01'));
  assert.deepEqual(tipos(r.itens).slice(0, 3), ['mes 2026-12', 'liv 2026-12-01..2026-12-02', 'dia 2026-12-03']);
  assert.ok(!r.itens.some((i) => i.tipo === 'mes' && i.mes === 11));
  // aparado em 20 nov: o resto continua longo e inteiro, com o divisor de dezembro depois dele
  r = plano(N.cortarLinha(L, '2026-11-20'));
  assert.deepEqual(tipos(r.itens).slice(0, 4), ['mes 2026-11', 'liv 2026-11-20..2026-12-02', 'mes 2026-12', 'dia 2026-12-03']);
});

test('cortarLinha: o corte do futuro ("Mostrar mais semanas") só leva divisor de mês que tem item à vista', () => {
  const hoje = '2026-12-18';
  const L = linha([t('h', hoje), t('a', '2027-01-29'), t('b', '2027-02-20'), t('c', '2027-03-10')], hoje);
  let r = plano(N.cortarLinha(L, '2026-12-04', '2027-01-29'));
  assert.deepEqual(tipos(r.itens), ['mes 2026-12', 'dia 2026-12-18', 'liv 2026-12-19..2027-01-28', 'mes 2027-01', 'dia 2027-01-29']);
  assert.equal(r.depois, '2027-02-20');
  // um "livres" aparado no fim, curto e na virada: partido, com o divisor de fevereiro antes da parte dele
  r = plano(N.cortarLinha(L, '2026-12-04', '2027-02-01'));
  assert.deepEqual(tipos(r.itens).slice(-4), ['dia 2027-01-29', 'liv 2027-01-30..2027-01-31', 'mes 2027-02', 'liv 2027-02-01..2027-02-01']);
  confereDivisores(r.itens);
});

test('cortarLinha: juntando o passado (rolar para cima) e o futuro (Mostrar mais semanas), nenhum divisor repete nem some', () => {
  for (const [semente, hoje] of [[3, '2026-12-18'], [11, '2026-12-01'], [23, '2027-01-01']]) {
    const ts = agenda(semente, hoje);
    const { atrasados, resto } = N.separarAtrasados(ts, hoje);
    const L = plano(N.montarLinha(resto, hoje, atrasados));
    const todos = L.filter((i) => i.tipo === 'dia' || i.tipo === 'atrasado').map((i) => i.data);
    let desde = N.somaDias(hoje, -14), ate = N.somaDias(hoje, 42);
    for (let volta = 0; volta < 60; volta++) {
      const r = plano(N.cortarLinha(L, desde, ate));
      confereDivisores(r.itens, `semente ${semente}, ${desde}..${ate}:`);
      // os itens com data são os da Linha inteira dentro do corte, na mesma ordem
      const datas = r.itens.filter((i) => i.tipo === 'dia' || i.tipo === 'atrasado').map((i) => i.data);
      assert.deepEqual(datas, todos.filter((d) => d >= desde && d <= ate));
      // fora do primeiro, cada divisor do pedaço é um divisor da Linha inteira, antes do mesmo item; a exceção é o
      // "livres" longo aparado num dos cortes que ficou curto e atravessa a virada (partido nela, como qualquer curto):
      // ali o divisor vem antes da parte do mês novo, que começa no dia 1
      r.itens.forEach((i, n) => {
        if (i.tipo !== 'mes' || n === 0) return;
        const j = L.findIndex((x) => x.tipo === 'mes' && x.ano === i.ano && x.mes === i.mes);
        assert.ok(j >= 0, `divisor ${i.ano}-${i.mes} que a Linha inteira não tem`);
        const prox = r.itens[n + 1];
        if (inicio(L[j + 1]) === inicio(prox)) return;
        const parte = r.itens[n - 1];
        const aparado = (n === 2 && parte.de === desde) || (n + 2 === r.itens.length && prox.ate === ate);
        assert.ok(prox.tipo === 'livres' && prox.de.slice(8) === '01' && parte.tipo === 'livres' && aparado &&
          parte.n + prox.n <= N.LIVRES_CURTO, `semente ${semente}, ${desde}..${ate}: divisor ${i.ano}-${i.mes} antes de ${tipos([prox])}`);
      });
      if (r.antes === null && r.depois === null) { assert.deepEqual(r.itens, L); break; }
      if (r.antes !== null) desde = N.somaDias(desde, -28) < r.antes ? N.somaDias(desde, -28) : r.antes;
      if (r.depois !== null) ate = N.somaDias(ate, 28) > r.depois ? N.somaDias(ate, 28) : r.depois;
    }
  }
});

// ---------- o divisor escrito ----------
test('rotuloMes: "DEZEMBRO" no ano de hoje; "JANEIRO 2027" (e "DEZEMBRO 2025") em outro ano; falado sempre com o ano', () => {
  assert.deepEqual(plano(N.rotuloMes(2026, 12, '2026-12-18')), { texto: 'DEZEMBRO', falado: 'Dezembro de 2026' });
  assert.deepEqual(plano(N.rotuloMes(2027, 1, '2026-12-18')), { texto: 'JANEIRO 2027', falado: 'Janeiro de 2027' });
  assert.deepEqual(plano(N.rotuloMes(2025, 12, '2026-01-02')), { texto: 'DEZEMBRO 2025', falado: 'Dezembro de 2025' });
  assert.deepEqual(plano(N.rotuloMes(2026, 3, '2026-12-18')), { texto: 'MARÇO', falado: 'Março de 2026' });
  // o ano atual vem de hojeIso, não do relógio
  assert.equal(N.rotuloMes(2030, 6, '2030-01-01').texto, 'JUNHO');
  const nomes = Array.from({ length: 12 }, (_, i) => N.rotuloMes(2026, i + 1, '2026-06-01').texto);
  assert.deepEqual(nomes, ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']);
});

test('LIVRES_CURTO é o mesmo limite do rótulo dos "livres": até 3 dias pelo nome, 4 ou mais pelo intervalo', () => {
  assert.equal(N.LIVRES_CURTO, 3);
  assert.match(N.rotuloLivres('2026-12-01', '2026-12-03', 3), /— livres$/);
  assert.match(N.rotuloLivres('2026-12-01', '2026-12-04', 4), /dias livres$/);
});
