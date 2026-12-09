// C3 (Onda 3): o passado como diário. O núcleo monta o resumo do dia recolhido (texto, contagem, ordem) e diz que
// dia recolhe; a Linha continua mostrando cada compromisso uma vez (os atrasados só no bloco).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
let k = 0;
const t = (id, data, titulo, extra = {}) => Object.assign({ id, titulo, data, hora: null, cat: 'pessoal', feito: false, criadoEm: 1000 + k++, nota: '', fotos: [] }, extra);
const feito = (id, data, titulo, extra = {}) => t(id, data, titulo, Object.assign({ feito: true }, extra));
const naoRolou = (id, data, titulo, extra = {}) => t(id, data, titulo, Object.assign({ estado: 'naoRolou' }, extra));

// A Linha montada como a interface faz (renderLinha): atrasados fora das faixas, no bloco.
const linha = (tarefas, hoje = HOJE) => {
  const { atrasados, resto } = N.separarAtrasados(tarefas, hoje);
  return { itens: plano(N.montarLinha(resto, hoje, atrasados)), atrasados: plano(atrasados) };
};

test('resumoDia: o formato do requisito, "sex 4 · ✓ Torra · ✓ Ensaio · × Baile (3)"', () => {
  const r = N.resumoDia('2026-12-04', [
    feito('a', '2026-12-04', 'Torra', { hora: '07:00' }),
    feito('b', '2026-12-04', 'Ensaio', { hora: '19:00' }),
    naoRolou('c', '2026-12-04', 'Baile', { hora: '21:00' }),
  ]);
  assert.equal(r.linha, 'sex 4 · ✓ Torra · ✓ Ensaio · × Baile (3)');
  assert.equal(r.dia, 'sex 4');
  assert.equal(r.texto, '✓ Torra · ✓ Ensaio · × Baile');
  assert.equal(r.contagem, '(3)');
  assert.equal(r.n, 3);
  assert.deepEqual(r.itens.map((i) => [i.id, i.marca, i.estado]), [['a', '✓', 'feito'], ['b', '✓', 'feito'], ['c', '×', 'naoRolou']]);
});

test('resumoDia: a ordem é a do dia (sem horário primeiro, depois a hora, e no empate quem foi criado antes), sem mexer na entrada', () => {
  const entrada = [
    naoRolou('baile', '2026-12-04', 'Baile', { hora: '21:00', criadoEm: 5 }),
    feito('torra', '2026-12-04', 'Torra', { hora: '07:00', criadoEm: 9 }),
    feito('das', '2026-12-04', 'DAS', { criadoEm: 8 }),
    feito('ensaio2', '2026-12-04', 'Ensaio B', { hora: '19:00', criadoEm: 7 }),
    feito('ensaio1', '2026-12-04', 'Ensaio A', { hora: '19:00', criadoEm: 3 }),
    naoRolou('ligar', '2026-12-04', 'Ligar pra mãe', { criadoEm: 1 }),
  ];
  const antes = plano(entrada);
  const r = N.resumoDia('2026-12-04', entrada);
  assert.deepEqual(r.itens.map((i) => i.id), ['ligar', 'das', 'torra', 'ensaio1', 'ensaio2', 'baile']);
  assert.equal(r.texto, '× Ligar pra mãe · ✓ DAS · ✓ Torra · ✓ Ensaio A · ✓ Ensaio B · × Baile');
  assert.equal(r.contagem, '(6)');
  // a mesma ordem que os cartões do dia têm quando ele abre (montarLinha/ordenarDia)
  assert.deepEqual(r.itens.map((i) => i.id), N.ordenarDia(entrada).map((x) => x.id));
  assert.deepEqual(plano(entrada), antes);
});

test('resumoDia: marca de cada estado; "feito" ganha de um "não rolou" que sobrou no dado', () => {
  const r = N.resumoDia('2026-12-06', [
    feito('a', '2026-12-06', 'Feito e com não rolou velho', { estado: 'naoRolou', hora: '08:00' }),
    naoRolou('b', '2026-12-06', 'Não rolou', { hora: '09:00' }),
    t('c', '2026-12-06', 'Em aberto (a Linha nunca põe aqui)', { hora: '10:00' }),
  ]);
  assert.deepEqual(r.itens.map((i) => i.marca), ['✓', '×', '']);
  assert.equal(r.texto, '✓ Feito e com não rolou velho · × Não rolou · Em aberto (a Linha nunca põe aqui)');
  assert.equal(r.linha, 'dom 6 · ' + r.texto + ' (3)');
});

test('resumoDia: um compromisso só; o rótulo e o texto falado (leitor de tela)', () => {
  const um = N.resumoDia('2026-11-29', [feito('a', '2026-11-29', 'Ligar pra mãe')]);
  assert.equal(um.linha, 'dom 29 · ✓ Ligar pra mãe (1)');
  assert.equal(um.rotulo, 'Domingo, 29, 1 compromisso');
  assert.equal(um.falado, 'Domingo, 29, 1 compromisso: Ligar pra mãe, feito');
  const tres = N.resumoDia('2026-12-04', [
    feito('a', '2026-12-04', 'Torra', { hora: '07:00' }),
    naoRolou('c', '2026-12-04', 'Baile', { hora: '21:00' }),
    feito('b', '2026-12-04', 'Ensaio', { hora: '19:00' }),
  ]);
  assert.equal(tres.rotulo, 'Sexta, 4, 3 compromissos');
  assert.equal(tres.falado, 'Sexta, 4, 3 compromissos: Torra, feito; Ensaio, feito; Baile, não rolou');
});

test('resumoDia: o rótulo do dia é o curto das faixas e dos "livres" (dia da semana com acento, sem mês), também em outro ano', () => {
  assert.equal(N.resumoDia('2026-12-05', [feito('a', '2026-12-05', 'x')]).dia, 'sáb 5');
  assert.equal(N.resumoDia('2026-11-30', [feito('a', '2026-11-30', 'x')]).dia, 'seg 30');
  assert.equal(N.resumoDia('2025-12-31', [feito('a', '2025-12-31', 'x')]).dia, 'qua 31');
  assert.equal(N.resumoDia('2026-12-05', [feito('a', '2026-12-05', 'x')]).rotulo, 'Sábado, 5, 1 compromisso');
  // o mesmo rótulo que o "livres" usa para o dia
  assert.equal(N.rotuloLivres('2026-12-05', '2026-12-05', 1), 'sáb 5 — livres');
});

test('resumoDia: títulos com marcas e separadores ficam como estão (a tela os põe como texto)', () => {
  const r = N.resumoDia('2026-12-04', [feito('a', '2026-12-04', '<b>Torra</b> · lote ✓', { hora: '07:00' })]);
  assert.equal(r.linha, 'sex 4 · ✓ <b>Torra</b> · lote ✓ (1)');
  assert.equal(r.itens[0].titulo, '<b>Torra</b> · lote ✓');
});

test('diaRecolhivel: só dia passado com feito ou não rolou; hoje, futuro, "livres" e "atrasado ↑" não recolhem', () => {
  const { itens } = linha([
    feito('f', '2026-12-04', 'Torra'),
    naoRolou('n', '2026-12-05', 'Baile'),
    t('a', '2026-12-03', 'DAS'),            // só atrasado: item "atrasado"
    feito('hf', HOJE, 'Feito hoje'),
    naoRolou('hn', HOJE, 'Não rolou hoje'),
    feito('ff', '2026-12-10', 'Feito no futuro'),
  ]);
  const por = Object.fromEntries(itens.filter((i) => i.data).map((i) => [i.data, i]));
  assert.equal(N.diaRecolhivel(por['2026-12-04'], HOJE), true);
  assert.equal(N.diaRecolhivel(por['2026-12-05'], HOJE), true);
  assert.equal(por['2026-12-03'].tipo, 'atrasado');
  assert.equal(N.diaRecolhivel(por['2026-12-03'], HOJE), false);
  assert.equal(N.diaRecolhivel(por[HOJE], HOJE), false);
  assert.equal(N.diaRecolhivel(por['2026-12-10'], HOJE), false);
  for (const liv of itens.filter((i) => i.tipo === 'livres')) assert.equal(N.diaRecolhivel(liv, HOJE), false);
  // a virada: o hoje de ontem passa a recolher
  assert.equal(N.diaRecolhivel(por[HOJE], N.somaDias(HOJE, 1)), true);
  // dado montado à mão: passado só com abertos não recolhe (não haveria nada de resolvido para resumir)
  assert.equal(N.diaRecolhivel({ tipo: 'dia', data: '2026-12-01', tarefas: [t('x', '2026-12-01', 'x')] }, HOJE), false);
  assert.equal(N.diaRecolhivel(null, HOJE), false);
});

test('Linha: dia com feito e atrasado resume só o feito; o atrasado fica só no bloco', () => {
  const { itens, atrasados } = linha([
    feito('f', '2026-12-04', 'Torra', { hora: '07:00' }),
    t('a', '2026-12-04', 'Entrega café', { hora: '10:00' }),
    naoRolou('n', '2026-12-04', 'Baile', { hora: '21:00' }),
  ]);
  const dia = itens.find((i) => i.data === '2026-12-04');
  assert.equal(dia.tipo, 'dia');
  assert.equal(N.resumoDia(dia.data, dia.tarefas).linha, 'sex 4 · ✓ Torra · × Baile (2)');
  assert.deepEqual(atrasados.map((x) => x.id), ['a']);
});

test('Linha: cada compromisso aparece uma vez (num resumo do passado, no bloco Atrasados ou num dia de hoje em diante)', () => {
  const ts = [];
  for (let i = 0; i < 90; i++) {
    const data = N.somaDias(HOJE, (i % 31) - 20);
    const e = i % 4;
    ts.push(e === 0 ? feito('x' + i, data, 'T' + i) : e === 1 ? naoRolou('x' + i, data, 'T' + i) : e === 2 ? t('x' + i, data, 'T' + i) : feito('x' + i, data, 'T' + i, { hora: String(6 + (i % 12)).padStart(2, '0') + ':00' }));
  }
  const { itens, atrasados } = linha(ts);
  const vistos = [];
  for (const it of itens) {
    if (it.tipo !== 'dia') continue;
    if (N.diaRecolhivel(it, HOJE)) {
      const r = N.resumoDia(it.data, it.tarefas);
      assert.equal(r.n, it.tarefas.length);
      assert.ok(r.itens.every((x) => x.estado !== 'aberto'), 'dia ' + it.data + ' resumiu um em aberto');
      vistos.push(...r.itens.map((x) => x.id));
    } else {
      assert.ok(it.data >= HOJE, 'dia passado ' + it.data + ' não recolheu');
      vistos.push(...it.tarefas.map((x) => x.id));
    }
  }
  vistos.push(...atrasados.map((x) => x.id));
  assert.deepEqual(vistos.slice().sort(), ts.map((x) => x.id).sort());
  assert.equal(new Set(vistos).size, vistos.length);
});

test('Linha cortada (passado sob demanda): o corte só tira dias inteiros, e o resumo de um dia é o mesmo com ou sem corte', () => {
  const ts = [];
  for (let d = -60; d < 0; d += 3) ts.push(feito('f' + d, N.somaDias(HOJE, d), 'F' + d), naoRolou('n' + d, N.somaDias(HOJE, d), 'N' + d, { hora: '20:00' }));
  const { itens } = linha(ts);
  const inteiro = new Map(itens.filter((i) => N.diaRecolhivel(i, HOJE)).map((i) => [i.data, N.resumoDia(i.data, i.tarefas).linha]));
  for (const desde of [N.somaDias(HOJE, -14), N.somaDias(HOJE, -42), N.somaDias(HOJE, -70)]) {
    const { itens: cortados } = N.cortarLinha(itens, desde);
    for (const it of cortados.filter((i) => N.diaRecolhivel(i, HOJE))) {
      assert.ok(it.data >= desde);
      assert.equal(N.resumoDia(it.data, it.tarefas).linha, inteiro.get(it.data));
    }
  }
});
