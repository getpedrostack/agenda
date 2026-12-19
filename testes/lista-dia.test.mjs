import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// T10 (Onda 4): a lista do dia sem as letras a), b), c). A coluna da hora de cada linha (a hora, "Sem horário" no 1º sem
// horário, vazia nos seguintes e nos simultâneos), o estado de relance de hoje (o próximo, o que passou) e o relativo
// embaixo da hora ("em 2 h 50", "agora", "há 2 h"): Nucleo.linhasDoDia e Nucleo.relativoDaHora. E, no CSS, os tokens e
// os contrastes da lista nova nos dois temas.
const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-12'; // sábado, o dia da auditoria
let seq = 0;
const t = (id, hora = null, extra = {}) => ({ id, titulo: id, data: HOJE, hora, cat: 'forro', nota: '', fotos: [], feito: false, criadoEm: 1000 + ++seq, ...extra });
// o que importa de cada linha, numa forma curta: "id rótulo [junto] [estado] [marca relativo]"
const curto = (ls) => plano(ls).map((l) => [l.id, JSON.stringify(l.rotulo), l.junto ? 'junto' : '', l.estado || '', l.marca ? l.marca + ' ' + l.relativo : ''].filter(Boolean).join(' '));

// O dia da auditoria às 18:10: 2 sem horário, 3 feitos, 1 não rolou, 1 que passou em aberto, o próximo e um simultâneo a ele.
function dia() {
  seq = 0;
  return [
    t('baile', '21:00', { nota: 'Levar triângulo e zabumba.' }), t('pele'), t('feira', '07:00', { feito: true }), t('aula', '10:00', { feito: true }),
    t('antonio'), t('almoco', '12:30', { estado: 'naoRolou' }), t('entrega', '16:00'), t('levar', '21:00'), t('cafe', '09:00', { feito: true }),
  ];
}

// ---------- relativoDaHora ----------
test('relativoDaHora: "agora" na mesma hora; o que falta até o minuto; o que passou em minutos até 1 hora e depois em horas inteiras', () => {
  const r = (h, a) => plano(N.relativoDaHora(h, a));
  assert.deepEqual(r('18:10', '18:10'), { texto: 'agora', falado: 'agora' });
  assert.deepEqual(r('21:00', '18:10'), { texto: 'em 2 h 50', falado: 'em 2 horas e 50 minutos' });
  assert.deepEqual(r('19:10', '18:10'), { texto: 'em 1 h', falado: 'em 1 hora' });
  assert.deepEqual(r('20:10', '18:10'), { texto: 'em 2 h', falado: 'em 2 horas' });
  assert.deepEqual(r('19:15', '18:10'), { texto: 'em 1 h 05', falado: 'em 1 hora e 5 minutos' });
  assert.deepEqual(r('19:11', '18:10'), { texto: 'em 1 h 01', falado: 'em 1 hora e 1 minuto' });
  assert.deepEqual(r('18:55', '18:10'), { texto: 'em 45 min', falado: 'em 45 minutos' });
  assert.deepEqual(r('18:11', '18:10'), { texto: 'em 1 min', falado: 'em 1 minuto' });
  assert.deepEqual(r('19:09', '18:10'), { texto: 'em 59 min', falado: 'em 59 minutos' });
  // o que passou: "há 2 h" para as 16:00 às 18:10 (as horas inteiras, como no protótipo)
  assert.deepEqual(r('16:00', '18:10'), { texto: 'há 2 h', falado: 'há 2 horas' });
  assert.deepEqual(r('17:10', '18:10'), { texto: 'há 1 h', falado: 'há 1 hora' });
  assert.deepEqual(r('17:11', '18:10'), { texto: 'há 59 min', falado: 'há 59 minutos' });
  assert.deepEqual(r('18:09', '18:10'), { texto: 'há 1 min', falado: 'há 1 minuto' });
  assert.deepEqual(r('16:59', '18:10'), { texto: 'há 1 h', falado: 'há 1 hora' });
});

test('relativoDaHora: na virada da meia-noite e nas pontas do dia; hora inválida não tem relativo', () => {
  const r = (h, a) => plano(N.relativoDaHora(h, a));
  assert.deepEqual(r('00:00', '00:00'), { texto: 'agora', falado: 'agora' });
  assert.deepEqual(r('23:59', '00:00'), { texto: 'em 23 h 59', falado: 'em 23 horas e 59 minutos' });
  assert.deepEqual(r('00:00', '23:59'), { texto: 'há 23 h', falado: 'há 23 horas' });
  assert.deepEqual(r('23:59', '23:59'), { texto: 'agora', falado: 'agora' });
  assert.deepEqual(r('00:01', '00:00'), { texto: 'em 1 min', falado: 'em 1 minuto' });
  for (const [h, a] of [[null, '18:10'], ['', '18:10'], ['7:00', '18:10'], ['25:00', '18:10'], ['18:10', null], ['18:10', '18h10'], [undefined, undefined]]) {
    assert.equal(N.relativoDaHora(h, a), null, `${h} / ${a}`);
  }
});

// ---------- linhasDoDia: a coluna da hora ----------
test('linhasDoDia: a hora em cada linha; "Sem horário" só no 1º sem horário; vazio nos seguintes e nos simultâneos depois do 1º', () => {
  const ls = N.linhasDoDia(dia(), HOJE, '2026-12-13', '08:00'); // um dia que não é hoje: sem estado
  assert.deepEqual(curto(ls), [
    'pele "Sem horário"', 'antonio "" junto', 'feira "07:00"', 'cafe "09:00"', 'aula "10:00"', 'almoco "12:30"', 'entrega "16:00"', 'baile "21:00"', 'levar "" junto',
  ]);
  // o leitor de tela ouve a hora (ou "sem horário") em cada linha, também nas do grupo
  assert.deepEqual(plano(ls.map((l) => l.fala)), ['sem horário', 'sem horário', '07:00', '09:00', '10:00', '12:30', '16:00', '21:00', '21:00']);
  assert.equal(N.ROTULO_SEM_HORA, 'Sem horário');
});

test('linhasDoDia: na ordem do dia (ordenarDia), com a entrada em qualquer ordem, sem mudá-la; o que não é compromisso fica de fora', () => {
  const a = dia(), antes = plano(a);
  const ls = N.linhasDoDia(a.slice().reverse().concat([null, 'x', 7]), HOJE, HOJE, '18:10');
  assert.deepEqual(plano(ls.map((l) => l.id)), plano(N.ordenarDia(a).map((x) => x.id)));
  assert.deepEqual(plano(a), antes);
  assert.deepEqual(plano(N.linhasDoDia([], HOJE, HOJE, '18:10')), []);
  assert.deepEqual(plano(N.linhasDoDia(undefined, HOJE, HOJE, '18:10')), []);
});

test('linhasDoDia: um sem horário só já diz "Sem horário"; sem nenhum, ninguém diz; a hora vazia ("") é sem horário', () => {
  assert.deepEqual(curto(N.linhasDoDia([t('a', '08:00'), t('b')], HOJE, null, null)), ['b "Sem horário"', 'a "08:00"']);
  assert.deepEqual(curto(N.linhasDoDia([t('a', '08:00'), t('c', '09:30')], HOJE, null, null)), ['a "08:00"', 'c "09:30"']);
  assert.deepEqual(curto(N.linhasDoDia([t('a', ''), t('b', null)], HOJE, null, null)), ['a "Sem horário"', 'b "" junto']);
});

test('linhasDoDia: o estado não muda a coluna: o feito e o não rolou sem horário continuam no grupo, e o 1º diz "Sem horário"', () => {
  seq = 0;
  const ls = N.linhasDoDia([t('fe', null, { feito: true }), t('nr', null, { estado: 'naoRolou' }), t('ab'), t('x', '10:00', { feito: true }), t('y', '10:00')], HOJE, '2026-12-13', '09:00');
  assert.deepEqual(curto(ls), ['fe "Sem horário"', 'nr "" junto', 'ab "" junto', 'x "10:00"', 'y "" junto']);
});

test('linhasDoDia: três simultâneos formam um grupo; outra hora abre outro', () => {
  seq = 0;
  const ls = N.linhasDoDia([t('a', '08:00'), t('b', '08:00'), t('c', '08:00'), t('d', '08:30'), t('e', '08:30')], HOJE, '2026-12-13', '07:00');
  assert.deepEqual(curto(ls), ['a "08:00"', 'b "" junto', 'c "" junto', 'd "08:30"', 'e "" junto']);
});

// ---------- linhasDoDia: o estado de hoje ----------
test('linhasDoDia: às 18:10 do dia da auditoria, o que passou em aberto e o próximo com o simultâneo; o resolvido e o sem horário sem estado', () => {
  const ls = N.linhasDoDia(dia(), HOJE, HOJE, '18:10');
  assert.deepEqual(curto(ls), [
    'pele "Sem horário"', 'antonio "" junto', 'feira "07:00"', 'cafe "09:00"', 'aula "10:00"', 'almoco "12:30"',
    'entrega "16:00" passou passou há 2 h', 'baile "21:00" proximo proximo em 2 h 50', 'levar "" junto proximo',
  ]);
  // o relativo falado vai em toda linha com estado (também no simultâneo, que não mostra a hora)
  const fala = Object.fromEntries(plano(ls).map((l) => [l.id, l.falaRelativo]));
  assert.deepEqual(fala, { pele: null, antonio: null, feira: null, cafe: null, aula: null, almoco: null, entrega: 'há 2 horas', baile: 'em 2 horas e 50 minutos', levar: 'em 2 horas e 50 minutos' });
});

test('linhasDoDia: agora antes de tudo, o 1º com hora é o próximo e nada passou; depois de tudo, nada é o próximo e os em aberto passaram', () => {
  const cedo = N.linhasDoDia(dia(), HOJE, HOJE, '06:30');
  // o 1º com hora em aberto (os feitos das 07:00, 09:00 e 10:00 e o não rolou das 12:30 não contam): a entrega das 16:00
  assert.deepEqual(plano(cedo.filter((l) => l.estado).map((l) => l.id + ' ' + l.estado)), ['entrega proximo']);
  assert.equal(cedo.find((l) => l.id === 'entrega').relativo, 'em 9 h 30');
  const tarde = N.linhasDoDia(dia(), HOJE, HOJE, '23:00');
  assert.deepEqual(plano(tarde.filter((l) => l.estado).map((l) => l.id + ' ' + l.estado)), ['entrega passou', 'baile passou', 'levar passou']);
  assert.deepEqual(plano(tarde.filter((l) => l.marca).map((l) => l.id + ' ' + l.relativo)), ['entrega há 7 h', 'baile há 2 h']);
});

test('linhasDoDia: entre dois, o próximo é o de depois de agora; na hora dele é "agora"; um minuto depois, passou', () => {
  seq = 0;
  const lista = [t('a', '15:00'), t('b', '19:00')];
  const em = (hhmm) => curto(N.linhasDoDia(lista, HOJE, HOJE, hhmm));
  assert.deepEqual(em('14:00'), ['a "15:00" proximo proximo em 1 h', 'b "19:00"']);
  assert.deepEqual(em('15:00'), ['a "15:00" proximo proximo agora', 'b "19:00"']);
  assert.deepEqual(em('15:01'), ['a "15:00" passou passou há 1 min', 'b "19:00" proximo proximo em 3 h 59']);
  assert.deepEqual(em('19:00'), ['a "15:00" passou passou há 4 h', 'b "19:00" proximo proximo agora']);
  assert.deepEqual(em('19:30'), ['a "15:00" passou passou há 4 h', 'b "19:00" passou passou há 30 min']);
});

test('linhasDoDia: o feito e o não rolou não têm estado nem são o próximo; o próximo pula para o 1º em aberto', () => {
  seq = 0;
  const lista = [t('f', '19:00', { feito: true }), t('n', '19:30', { estado: 'naoRolou' }), t('a', '20:00'), t('p', '07:00', { feito: true })];
  assert.deepEqual(curto(N.linhasDoDia(lista, HOJE, HOJE, '18:10')), ['p "07:00"', 'f "19:00"', 'n "19:30"', 'a "20:00" proximo proximo em 1 h 50']);
});

test('linhasDoDia: num grupo misturado, a hora do grupo leva o estado dos em aberto, também se a linha que a mostra está resolvida', () => {
  seq = 0;
  // às 18:10: o grupo das 16:00 tem um feito (o 1º, que mostra a hora) e um em aberto, que passou
  const ls = N.linhasDoDia([t('fe', '16:00', { feito: true }), t('ab', '16:00'), t('px', '21:00', { feito: true }), t('py', '21:00')], HOJE, HOJE, '18:10');
  assert.deepEqual(curto(ls), ['fe "16:00" passou há 2 h', 'ab "" junto passou', 'px "21:00" proximo em 2 h 50', 'py "" junto proximo']);
  // só resolvidos no grupo: a hora fica sem marca
  assert.deepEqual(curto(N.linhasDoDia([t('a', '16:00', { feito: true }), t('b', '16:00', { estado: 'naoRolou' })], HOJE, HOJE, '18:10')), ['a "16:00"', 'b "" junto']);
});

test('linhasDoDia: só hoje tem estado: o dia de ontem e o de amanhã, não; sem a hora de agora, também não', () => {
  const ontem = dia().map((x) => ({ ...x, data: '2026-12-11' }));
  assert.ok(N.linhasDoDia(ontem, '2026-12-11', HOJE, '18:10').every((l) => !l.estado && !l.marca && !l.relativo && !l.falaRelativo));
  const amanha = dia().map((x) => ({ ...x, data: '2026-12-13' }));
  assert.ok(N.linhasDoDia(amanha, '2026-12-13', HOJE, '18:10').every((l) => !l.estado && !l.marca));
  assert.ok(N.linhasDoDia(dia(), HOJE, HOJE, null).every((l) => !l.estado && !l.marca));
  assert.ok(N.linhasDoDia(dia(), HOJE, HOJE, '18h10').every((l) => !l.estado && !l.marca));
});

test('linhasDoDia: na virada da meia-noite, o dia que acabou perde o estado e o novo começa com "agora" e "em 23 h 59"', () => {
  seq = 0;
  const sexta = [t('tarde', '23:59'), t('cedo', '00:30')].map((x) => ({ ...x, data: '2026-12-11' }));
  // às 23:58 da sexta, a sexta é hoje: o das 00:30 passou, o das 23:59 é o próximo
  assert.deepEqual(curto(N.linhasDoDia(sexta, '2026-12-11', '2026-12-11', '23:58')), ['cedo "00:30" passou passou há 23 h', 'tarde "23:59" proximo proximo em 1 min']);
  // à meia-noite, a sexta virou ontem: sem estado nenhum
  assert.deepEqual(curto(N.linhasDoDia(sexta, '2026-12-11', HOJE, '00:00')), ['cedo "00:30"', 'tarde "23:59"']);
  // o sábado começa: o das 00:00 é "agora" e o das 23:59 vem depois
  const sabado = [t('meia', '00:00'), t('fim', '23:59')];
  assert.deepEqual(curto(N.linhasDoDia(sabado, HOJE, HOJE, '00:00')), ['meia "00:00" proximo proximo agora', 'fim "23:59"']);
  assert.deepEqual(curto(N.linhasDoDia([t('fim2', '23:59')], HOJE, HOJE, '00:00')), ['fim2 "23:59" proximo proximo em 23 h 59']);
});

test('linhasDoDia e o AGORA: acima do traço ficam os sem horário e os que passaram; logo abaixo, o próximo (se não houver um resolvido antes dele)', () => {
  for (const hhmm of ['00:00', '06:30', '07:00', '12:30', '16:00', '18:10', '21:00', '21:01', '23:59']) {
    const ordem = N.ordenarDia(dia());
    const i = N.indiceAgora(ordem, hhmm);
    const ls = N.linhasDoDia(ordem, HOJE, HOJE, hhmm);
    // acima do AGORA: sem hora ou hora antes de agora; nenhum é o próximo
    assert.ok(ordem.slice(0, i).every((x) => !x.hora || x.hora < hhmm), hhmm);
    assert.ok(ls.slice(0, i).every((l) => l.estado !== 'proximo'), hhmm);
    // abaixo: nenhum passou
    assert.ok(ls.slice(i).every((l) => l.estado !== 'passou'), hhmm);
    // o que passou em aberto fica acima e encolhido (compactasHoje); o próximo nunca encolhe
    const comp = new Set(N.compactasHoje(ordem, HOJE, hhmm));
    for (const l of ls) {
      if (l.estado === 'passou') assert.ok(comp.has(l.id), hhmm + ' ' + l.id);
      if (l.estado === 'proximo') assert.ok(!comp.has(l.id), hhmm + ' ' + l.id);
    }
  }
});

// ---------- a tela: o CSS e o script ----------
// O valor do token num bloco de tema (o escuro, e o Papel por cima dele), seguindo os var(--x).
function bloco(seletor) {
  const i = CSS.indexOf(seletor + '{');
  assert.ok(i >= 0, seletor);
  const corpo = CSS.slice(i + seletor.length + 1, CSS.indexOf('}', i)).replace(/\/\*[\s\S]*?\*\//g, '');
  const tk = {};
  for (const m of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) tk[m[1]] = m[2].trim();
  return tk;
}
const ESC = bloco(':root,:root[data-tema="papel"] .visor');
const TEMA = { escuro: ESC, papel: Object.assign({}, ESC, bloco(':root[data-tema="papel"]')) };
function tok(T, nome) {
  const v = T[nome];
  assert.ok(v !== undefined, nome);
  const m = /^var\((--[\w-]+)\)$/.exec(v);
  return m ? tok(T, m[1]) : v;
}
const misturar = (fg, bg, a) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * a + parseInt(bg.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('');
const semComentarios = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
// as declarações de todas as regras com exatamente esse seletor, juntas
const regra = (sel) => {
  const ms = [...semComentarios.matchAll(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))];
  assert.ok(ms.length, sel);
  return ms.flatMap((m) => m[1].split(';').map((d) => d.trim()));
};

test('CSS: a linha em grade, com a coluna da hora de 54 px que cresce com a letra da hora, a barra de 3 px e o círculo de 44 px', () => {
  // a largura sai da letra de fato no cartão: 3,6 em (54 px) ou 5,7 algarismos, o que for maior (o celular aumenta o texto de dois jeitos)
  assert.ok(regra('.tarefas').includes('--col-hora:max(3.6em,5.7ch)') && regra('.tarefas').includes('font-size:var(--t-hora)'));
  assert.ok(regra(':root').includes('--t-hora:15px'));
  assert.equal(15 * 3.6, 54);
  for (const d of ['display:flex', 'padding:10px var(--vao) 10px var(--esq)', 'min-height:62px']) assert.ok(regra('.task .abrir').includes(d), d);
  assert.ok(regra('.task .t').includes('width:var(--col-hora)') && regra('.task .t').includes('flex:none'));
  for (const d of ['font-size:var(--t-hora)', 'font-weight:600', 'font-variant-numeric:tabular-nums', 'color:var(--text)']) assert.ok(regra('.task .t').includes(d), d);
  for (const d of ['font-size:var(--t-rotulo)', 'color:var(--dim)', 'white-space:normal']) assert.ok(regra('.task .t.sh').includes(d), d);
  // a barra é o ::before do botão, entre a hora (order 0) e o texto (order 2), com o vão de 12 px de cada lado
  const barra = regra('.task .abrir::before');
  for (const d of ['order:1', 'width:3px', 'align-self:stretch', 'border-radius:3px', 'margin:3px var(--vao)', 'background:var(--c,var(--acao))']) assert.ok(barra.includes(d), d);
  assert.ok(regra('.task .ti').includes('order:2'));
  assert.ok(regra('.tarefas').includes('--vao:12px') && regra('.tarefas').includes('--esq:14px'));
  assert.ok(regra('.task .ck').includes('width:44px'));
  for (const d of ['-webkit-line-clamp:2', 'font-size:var(--t-titulo)', 'font-weight:600']) assert.ok(regra('.task .tt').includes(d), d);
  for (const d of ['white-space:nowrap', 'font-size:var(--t-meta)', 'font-weight:500', 'color:var(--dim)']) assert.ok(regra('.task .mt').includes(d), d);
  assert.ok(regra('.tarefas').includes('border-radius:16px') && regra('.tarefas').includes('overflow:clip'));
  // o fio entre as linhas começa depois da barra (a mesma conta da grade)
  assert.ok(regra('.task::before').includes('left:calc(var(--esq) + var(--col-hora) + var(--vao) + 3px)'));
});

test('CSS: as letras saíram (nem .letra, nem .legenda, nem .leg, nem .so-leg), e a tela não chama mais o que sumiu do núcleo', () => {
  assert.doesNotMatch(CSS, /\.letra\b|\.letrada\b|\.legenda\b|\.leg\b|\.so-leg\b/);
  assert.doesNotMatch(UI, /letrasDoDia|letraDe|falaSemHora|letrada|legenda/);
  assert.equal(N.letraDe, undefined);
  assert.equal(N.letrasDoDia, undefined);
  assert.equal(N.falaSemHora, undefined);
  // a Linha e a lista do dia do Mês usam as mesmas linhas
  assert.match(UI, /function elDia\(item, hoje\) \{[\s\S]*?Nucleo\.linhasDoDia\(item\.tarefas, item\.data, hoje, ehHoje \? horaAgora\(\) : null\)/);
  assert.match(UI, /function elListaDia\(iso\) \{[\s\S]*?Nucleo\.linhasDoDia\(doDia, iso, diaAtual, horaAgora\(\)\)/);
});

test('CSS: o próximo no fundo tingido (a ação a 9% sobre o cartão), a hora na cor de ação; o que passou no caramelo', () => {
  assert.ok(regra('.task.proximo').includes('background:color-mix(in srgb,var(--acao) 9%,var(--surface))'));
  assert.ok(regra('.task .t.prox').includes('color:var(--acao)'));
  assert.ok(regra('.task .t.atencao').includes('color:var(--caramelo)'));
  // a cor da hora do grupo vem depois das regras do resolvido (que pintam a hora esmaecida)
  assert.ok(semComentarios.indexOf('.task .t.prox{') > semComentarios.indexOf('.task.feito .t,.task.nao-rolou .t{'));
  // a prévia da anotação só no próximo (e na linha marcada que a guarda), nunca na compacta
  assert.ok(regra('.task .pv').includes('display:none'));
  assert.ok(regra('.task.proximo .pv,.task.fica .pv').includes('display:block'));
  assert.ok(semComentarios.indexOf('.task.compacta .pv{') > semComentarios.indexOf('.task.proximo .pv,.task.fica .pv{'));
});

test('contraste no fundo tingido do próximo, nos dois temas: o texto, o atenuado e a hora ≥ 4,5:1; o círculo e as barras das categorias ≥ 3:1', () => {
  for (const [tema, T] of Object.entries(TEMA)) {
    const fundo = misturar(tok(T, '--acao'), tok(T, '--surface'), 0.09);
    for (const [nome, min] of [['--text', 4.5], ['--dim', 4.5], ['--acao', 4.5], ['--cinza', 3]]) {
      const c = N.contraste(tok(T, nome), fundo);
      assert.ok(c >= min, `${tema}: ${nome} sobre o próximo ${fundo} = ${c.toFixed(2)}`);
    }
    for (const cor of [...N.PALETA_CATS.map((p) => p.escuro), N.COR_PADRAO]) {
      const c = N.contraste(N.corNoTema(cor, tema), fundo);
      assert.ok(c >= 3, `${tema}: a barra de ${cor} (${N.corNoTema(cor, tema)}) sobre o próximo = ${c.toFixed(2)}`);
    }
  }
});

test('contraste dos estados no cartão, nos dois temas: "há 2 h" e a hora do que passou, a hora e o título resolvidos, o AGORA', () => {
  for (const [tema, T] of Object.entries(TEMA)) {
    const s = tok(T, '--surface');
    for (const [nome, min, onde] of [['--caramelo', 4.5, 'a hora e o "há 2 h" do que passou'], ['--esm-dim', 4.5, 'a hora do feito e do não rolou'],
      ['--esm-text', 4.5, 'o título do feito e do não rolou'], ['--agora', 4.5, 'o "AGORA 18:10"'], ['--dim', 4.5, '"Sem horário" e a linha secundária']]) {
      const c = N.contraste(tok(T, nome), s);
      assert.ok(c >= min, `${tema}: ${nome} = ${c.toFixed(2)} · ${onde}`);
    }
  }
  assert.ok(regra('.agora').includes('color:var(--agora)'));
  // o cobre sobre o cartão do escuro não passaria: por isso o --agora
  assert.ok(N.contraste(tok(TEMA.escuro, '--cobre'), tok(TEMA.escuro, '--surface')) < 4.5);
});

test('CSS: o toque, o foco e a animação: pressionado no --surface-2, anel por dentro, e nada com a redução de movimento', () => {
  assert.ok(regra('.task:has(>.abrir:active)').includes('background:var(--surface-2)'));
  const foco = regra('.task .abrir:focus-visible,.task .ck:focus-visible');
  assert.ok(foco.includes('outline:2px solid var(--acao)') && foco.includes('outline-offset:-2px'));
  assert.ok(regra('.task .ck.marcou i').some((d) => /^animation:marcar \.2s/.test(d)));
  const reduz = CSS.match(/@media \(prefers-reduced-motion:reduce\)\{\.veu,[\s\S]*?\}\}/)[0];
  assert.match(reduz, /\.task \.ck\.marcou i\{animation:none\}/);
  assert.match(reduz, /\.task\.realce\{box-shadow:inset 0 0 0 2px var\(--acao\)\}/);
});
