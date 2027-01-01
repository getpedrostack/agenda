// O ano (v50): o que há em cada dia de um ano inteiro (resumoDoAno) e quantos dias seguidos cada feriado dá (folgasDoAno, textoDaFolga). As duas só
// leem: contam o que está na agenda e o que está no calendário, e não marcam nem mudam nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { GENTIS, NAO_SABE, NOMES, PERGUNTAS, SEMANA } from './voz/ano.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const CATS = [{ id: 'pessoal', nome: 'Pessoal', cor: '#8fa8e6' }, { id: 'torra', nome: 'Torrefação', cor: '#c97c5d' }, { id: 'danca', nome: 'Forró', cor: '#d07fae' }, { id: 'saude', nome: 'Saúde', cor: '#8fdcb0' }];
let seq = 0;
const t = (data, cat = 'pessoal', mais = {}) => ({ id: 'a' + ++seq, titulo: 'x', data, hora: '10:00', cat, feito: false, ...mais });

// ---------- o que há em cada dia ----------
test('resumoDoAno: conta por dia, por mês, por categoria e no ano, e só o que é dele', () => {
  const ts = [t('2026-12-31'), t('2027-01-01'), t('2027-01-01', 'torra'), t('2027-03-10', 'torra'), t('2027-12-31', 'saude'), t('2028-01-01')];
  const r = N.resumoDoAno(ts, 2027, CATS);
  assert.equal(r.ano, 2027);
  assert.equal(r.n, 4);
  assert.deepEqual(plano(r.meses.map((m) => m.n)), [2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(plano(r.meses.map((m) => m.iso)), Array.from({ length: 12 }, (_, i) => '2027-' + String(i + 1).padStart(2, '0') + '-01'));
  assert.deepEqual(plano(r.porCat), { pessoal: 1, torra: 2, saude: 1 });
  assert.deepEqual([...r.dias.keys()].sort(), ['2027-01-01', '2027-03-10', '2027-12-31']);
  assert.equal(r.dias.get('2027-01-01').n, 2);
});
test('resumoDoAno: as cores do dia vêm na ordem das categorias da pessoa, e não na da hora', () => {
  const r = N.resumoDoAno([t('2027-02-01', 'danca', { hora: '08:00' }), t('2027-02-01', 'pessoal', { hora: '20:00' }), t('2027-02-02', 'pessoal'), t('2027-02-02', 'danca')], 2027, CATS);
  assert.deepEqual(plano(r.dias.get('2027-02-01').cats), ['pessoal', 'danca']);
  assert.deepEqual(plano(r.dias.get('2027-02-02').cats), ['pessoal', 'danca']); // a mesma altura no quadrado, dia após dia
});
test('resumoDoAno: com mais de três categorias, ficam as três de mais compromissos, ainda na ordem da pessoa', () => {
  const dia = ['pessoal', 'torra', 'danca', 'danca', 'saude', 'saude'].map((c) => t('2027-05-05', c));
  const r = N.resumoDoAno(dia, 2027, CATS);
  assert.equal(N.CORES_NO_DIA, 3);
  assert.deepEqual(plano(r.dias.get('2027-05-05').cats), ['pessoal', 'danca', 'saude']); // pessoal e torra empatam com 1: vale a que vem primeiro
  assert.equal(r.dias.get('2027-05-05').n, 6);
});
test('resumoDoAno: o que está na lixeira não conta; a categoria apagada é a sem nome; o feito e o que não rolou contam, como no Mês', () => {
  const ts = [t('2027-06-01', 'pessoal', { apagadoEm: 1800000000000 }), t('2027-06-01', 'sumiu'), t('2027-06-02', 'torra', { feito: true }), t('2027-06-03', 'torra', { naoRolou: true })];
  const r = N.resumoDoAno(ts, 2027, CATS);
  assert.equal(N.naLixeira(ts[0]), true);
  assert.equal(r.dias.get('2027-06-01').n, 1);
  assert.deepEqual(plano(r.dias.get('2027-06-01').cats), ['']);
  assert.equal(r.porCat.torra, 2);
  assert.equal(r.n, 3);
});
test('resumoDoAno: aguenta uma agenda vazia, um item quebrado e não mexe em nada', () => {
  const ts = [null, 7, { id: 'q' }, t('2027-01-05')], antes = JSON.stringify(ts);
  const r = N.resumoDoAno(ts, 2027, CATS);
  assert.equal(r.n, 1);
  assert.equal(JSON.stringify(ts), antes);
  assert.equal(N.resumoDoAno([], 2027, CATS).n, 0);
  assert.equal(N.resumoDoAno(null, 2027, null).meses.length, 12);
});

// ---------- os feriados e os dias seguidos ----------
const linha = (x) => x.data.slice(5) + ' ' + x.nome + ': ' + N.textoDaFolga(x);
test('folgasDoAno: 2027 inteiro', () => {
  assert.deepEqual(plano(N.folgasDoAno(2027)).map(linha), [
    '01-01 Ano-Novo: Sexta a domingo, 3 dias',
    '02-08 Carnaval e Cinzas: Sábado a quarta, 5 dias',
    '03-06 Data Magna: Sábado',
    '03-26 Paixão: Sexta a domingo, 3 dias',
    '04-21 Tiradentes: Quarta',
    '05-01 Dia do Trabalho: Sábado',
    '05-27 Corpus Christi: Quinta; com a sexta, 4 dias',
    '06-24 São João: Quinta; com a sexta, 4 dias',
    '07-16 N. Sra. do Carmo: Sexta a domingo, 3 dias',
    '09-07 Independência: Terça; com a segunda, 4 dias',
    '10-12 Aparecida: Terça; com a segunda, 4 dias',
    '11-02 Finados: Terça; com a segunda, 4 dias',
    '11-15 Proclamação: Sábado a segunda, 3 dias',
    '11-20 Consciência Negra: Sábado',
    '12-08 Conceição: Quarta',
    '12-25 Natal: Sábado',
  ]);
});
test('folgasDoAno: o trecho pode atravessar a virada do ano', () => {
  const x = N.folgasDoAno(2029)[0]; // 01/01/2029 é segunda
  assert.equal(x.de, '2028-12-30');
  assert.equal(x.ate, '2029-01-01');
  assert.equal(N.textoDaFolga(x), 'Sábado a segunda, 3 dias');
});
test('folgasDoAno: a data da festa não entra, e o ponto facultativo diz que é', () => {
  for (const ano of [2026, 2027, 2028, 2029]) {
    const r = plano(N.folgasDoAno(ano));
    assert.ok(!r.some((x) => /Santo Antônio|São Pedro/.test(x.nome)), String(ano));
    assert.equal(r.find((x) => /Carnaval/.test(x.nome)).tipo, 'facultativo');
  }
  const x = N.folgasDoAno(2030).find((f) => /Carnaval/.test(f.nome)); // as Cinzas de 2030 caem na Data Magna: o trecho tem um feriado de lei
  assert.equal(x.tipo, 'feriado');
  assert.equal(x.nome, 'Carnaval, Data Magna e Cinzas');
});
// Em qualquer ano: os trechos vêm em ordem, não se encostam, cada feriado está em um só, e as contas batem com o calendário.
test('folgasDoAno: de 2024 a 2060, cada feriado está num trecho só, e todo dia do trecho é fim de semana ou feriado', () => {
  for (let ano = 2024; ano <= 2060; ano++) {
    const r = plano(N.folgasDoAno(ano)), parado = (iso) => { const f = N.feriadoDe(iso); return N.deIso(iso).getDay() % 6 === 0 || (!!f && f.tipo !== 'festa'); };
    for (const f of N.feriados(ano)) if (f.tipo !== 'festa') assert.equal(r.filter((x) => x.de <= f.data && f.data <= x.ate).length, 1, f.data);
    r.forEach((x, i) => {
      if (i) assert.ok(x.de > r[i - 1].ate, x.data);
      assert.equal(x.dias, N.diasEntre(x.de, x.ate) + 1);
      for (let d = x.de; d <= x.ate; d = N.somaDias(d, 1)) assert.ok(parado(d), d);
      assert.ok(!parado(N.somaDias(x.de, -1)) && !parado(N.somaDias(x.ate, 1)), x.data);
      if (!x.ponte) return;
      assert.ok(!parado(x.ponte.data), x.ponte.data); // o que falta é um dia de trabalho, e só um
      assert.ok(x.ponte.dias >= x.dias + 2 && x.ponte.de <= x.data && x.data <= x.ponte.ate, x.data);
      for (let d = x.ponte.de; d <= x.ponte.ate; d = N.somaDias(d, 1)) assert.ok(parado(d) || d === x.ponte.data, d);
    });
  }
});
test('folgasDoAno: fora do calendário gregoriano, nenhum', () => {
  assert.deepEqual(plano(N.folgasDoAno(1500)), []);
  assert.deepEqual(plano(N.folgasDoAno(NaN)), []);
});

// ---------- a cor de um dia, no computador ----------
test('corDoDia: em todo tema e com toda cor da paleta, o número do dia se lê por cima dela (4,5:1), e a cor é mais forte que o fundo de um bloco', () => {
  for (const tema of Object.keys(N.VISUAIS)) for (const { escuro: cor, nome } of N.PALETA_CATS) {
    const dia = N.corDoDia(cor, tema), fundo = N.FUNDOS_CATS[tema][0];
    assert.ok(N.contraste(dia, N.VISUAIS[tema].texto) >= 4.5, tema + ' ' + nome);
    assert.ok(N.contraste(dia, fundo) > N.contraste(N.corSuave(cor, tema), fundo), tema + ' ' + nome);
  }
  assert.equal(N.corDoDia('#7f9ff0', 'nao-existe'), N.corDoDia('#7f9ff0', 'escuro'));
});

// ---------- o ano, pedido ao secretário (as frases estão em testes/voz/ano.mjs) ----------
const ler = (f, agora = new Date(2027, 0, 1, 10, 0), tarefas = []) => N.entenderPedido(f, { agora, tarefas, cats: CATS, listas: [] });
test('o ano, dito sozinho, é este, e nunca hoje; um número de quatro algarismos é aquele ano', () => {
  for (const [rotulo, frases] of Object.entries(PERGUNTAS)) for (const f of frases) {
    const p = ler(f), a = rotulo === '2028' ? '2028' : '2027';
    assert.match(p.tipo, /^(?:agenda|carga)$/, f);
    assert.deepEqual([p.rotulo, p.de, p.ate], [rotulo, a + '-01-01', a + '-12-31'], f);
  }
  for (const f of GENTIS) { const p = ler(f); assert.deepEqual([p.rotulo, p.ate], ['Este ano', '2027-12-31'], f); }
  const p = ler('mostra o ano', new Date(2027, 2, 16, 10, 0));
  assert.deepEqual([p.rotulo, p.de, p.ate], ['Este ano', '2027-03-16', '2027-12-31'], 'no meio dele, o que ainda vem');
  for (const f of NAO_SABE) assert.equal(ler(f).tipo, 'naoSei', f);
});
test('"como anda a semana?" e "dar uma olhada no mês" são perguntas, e não compromissos', () => {
  for (const [f, rotulo] of SEMANA) { const p = ler(f); assert.deepEqual([p.tipo, p.rotulo], ['agenda', rotulo], f); }
});
test('o que só tem "ano" no nome continua sendo um compromisso', () => {
  for (const [f, titulo] of NOMES) { const p = ler(f); assert.deepEqual([p.tipo, p.titulo], ['compromisso', titulo], f); }
});
test('a resposta sobre um ano inteiro leva à tela dele; a de um mês, a de uma semana e a de um nome, não', () => {
  const ts = [t('2027-03-26', 'saude', { titulo: 'Consulta' }), t('2027-05-04', 'torra', { titulo: 'Torra' })], agora = new Date(2027, 0, 1, 10, 0);
  const botoes = (f) => { const p = ler(f, agora, ts); return plano(N.respostaDaPergunta(p, { tarefas: ts, agora, cats: CATS }).acoes); };
  for (const f of ['mostra o ano', 'o ano tá cheio?', 'o que eu tenho esse ano?', 'que feriados tem esse ano?']) assert.deepEqual(botoes(f)[0], { tipo: 'ano', rotulo: 'Ver o ano', data: '2027-12-31' }, f);
  assert.equal(botoes('o que eu tenho no ano que vem?')[0].data, '2028-12-31');
  assert.equal(botoes('mostra o ano')[1].tipo, 'abrir', 'e a agenda continua a um toque');
  for (const f of ['como está o mês?', 'o que eu tenho essa semana?', 'quando é a consulta?', 'quais são os próximos feriados?', 'quantas torras eu tenho esse ano?']) assert.ok(!botoes(f).some((a) => a.tipo === 'ano'), f);
});
