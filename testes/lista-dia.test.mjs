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

test('linhasDoDia: entre dois, o próximo é o de depois de agora; do começo até 1 h depois, "agora"; aí, passou', () => {
  seq = 0;
  const lista = [t('a', '15:00'), t('b', '19:00')];
  const em = (hhmm) => curto(N.linhasDoDia(lista, HOJE, HOJE, hhmm));
  assert.deepEqual(em('14:00'), ['a "15:00" proximo proximo em 1 h', 'b "19:00"']);
  assert.deepEqual(em('15:00'), ['a "15:00" agora agora agora', 'b "19:00" proximo proximo em 4 h']);
  assert.deepEqual(em('15:59'), ['a "15:00" agora agora agora', 'b "19:00" proximo proximo em 3 h 01']);
  assert.deepEqual(em('16:00'), ['a "15:00" passou passou há 1 h', 'b "19:00" proximo proximo em 3 h']);
  assert.deepEqual(em('19:30'), ['a "15:00" passou passou há 4 h', 'b "19:00" agora agora agora']);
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
  assert.deepEqual(curto(N.linhasDoDia(sabado, HOJE, HOJE, '00:00')), ['meia "00:00" agora agora agora', 'fim "23:59" proximo proximo em 23 h 59']);
  assert.deepEqual(curto(N.linhasDoDia([t('fim2', '23:59')], HOJE, HOJE, '00:00')), ['fim2 "23:59" proximo proximo em 23 h 59']);
});

test('linhasDoDia e o AGORA: acima do traço ficam os sem horário e os que passaram; logo abaixo, o próximo (se não houver um resolvido antes dele)', () => {
  for (const hhmm of ['00:00', '06:30', '07:00', '12:30', '16:00', '18:10', '21:00', '21:01', '23:59']) {
    const ordem = N.ordenarDia(dia());
    const i = N.indiceAgora(ordem, hhmm);
    const ls = N.linhasDoDia(ordem, HOJE, HOJE, hhmm);
    // acima do AGORA: sem hora ou já começado; nenhum é o próximo
    assert.ok(ordem.slice(0, i).every((x) => !x.hora || x.hora <= hhmm), hhmm);
    assert.ok(ls.slice(0, i).every((l) => l.estado !== 'proximo'), hhmm);
    // abaixo: nenhum passou
    assert.ok(ls.slice(i).every((l) => l.estado !== 'passou'), hhmm);
    // o que passou em aberto fica acima e encolhido (compactasHoje); o próximo nunca encolhe
    const comp = new Set(N.compactasHoje(ordem, HOJE, hhmm));
    for (const l of ls) {
      if (l.estado === 'passou') assert.ok(comp.has(l.id), hhmm + ' ' + l.id);
      if (l.estado === 'proximo' || l.estado === 'agora') assert.ok(!comp.has(l.id), hhmm + ' ' + l.id);
    }
  }
});

// ---------- a tela: o estilo e o script ----------
const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
// as declarações de todas as regras com exatamente esse seletor, juntas
const regra = (sel) => {
  const ms = [...css.matchAll(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))];
  assert.ok(ms.length, sel);
  return ms.flatMap((m) => m[1].split(';').map((d) => d.trim()));
};

test('a linha em grade, nos dois eixos: a hora | a barra da categoria | o título; e o círculo com 44 px de toque', () => {
  // o eixo dos textos sai da letra da hora de fato (64 px, ou mais com a letra grande), numa conta só, herdada em px;
  // 5,2 letras: com o texto a 200%, "dom 20" (em negrito, nos atrasados) ainda fica a 6 px da barra da categoria
  assert.match(CSS, /@property --eixo\{syntax:'<length>';inherits:true;initial-value:64px\}/);
  assert.ok(regra('.corpo,.folha').includes('--eixo:max(64px,5.2ch + 16px)') && regra('.corpo,.folha').includes('font:var(--t-hora)'));
  assert.ok(regra('.task .abrir').includes('grid-template-columns:calc(var(--eixo) - 12px) 12px minmax(0,1fr)'));
  assert.ok(regra('.task .t').includes('grid-area:1/1') && regra('.task .ti').includes('grid-area:1/3'));
  const barra = regra('.task .abrir::before');
  for (const d of ['grid-area:1/2', 'width:var(--barra)', 'background:var(--c,var(--contorno))']) assert.ok(barra.includes(d), d);
  assert.ok(regra('.task .ck,.mini .ck').includes('width:var(--toque)') && regra('.task .ck,.mini .ck').includes('margin-right:var(--enc-circulo)'));
  for (const d of ['-webkit-line-clamp:2', 'font:var(--t-item)']) assert.ok(regra('.task .tt').includes(d), d);
  for (const d of ['white-space:nowrap', 'font:var(--t-meta)', 'color:var(--texto-2)']) assert.ok(regra('.mt').includes(d), d);
  // os mesmos eixos no dia, no agora, na busca e no secretário
  assert.ok(regra('.day').includes('grid-template-columns:var(--eixo) minmax(0,1fr) auto'));
  for (const s of ['.bu-item', '.fa-linha']) assert.ok(regra(s).some((d) => /^grid-template-columns:calc\(var\(--eixo\) - 12px\) 12px minmax\(0,1fr\)/.test(d)), s);
});

test('as letras "a)", "b)", "c)" não voltam: nem no estilo, nem no núcleo, nem na tela', () => {
  assert.doesNotMatch(CSS, /\.letra\b|\.letrada\b|\.legenda\b|\.leg\b|\.so-leg\b/);
  assert.doesNotMatch(UI, /letrasDoDia|letraDe|falaSemHora|letrada|legenda/);
  assert.equal(N.letraDe, undefined);
  assert.equal(N.letrasDoDia, undefined);
  assert.equal(N.falaSemHora, undefined);
  // a agenda e a lista do dia do Mês usam as mesmas linhas
  assert.match(UI, /function elDia\(item, hoje\) \{[\s\S]*?Nucleo\.linhasDoDia\(item\.tarefas, item\.data, hoje, ehHoje \? horaAgora\(\) : null\)/);
  assert.match(UI, /function elListaDia\(iso\) \{[\s\S]*?Nucleo\.linhasDoDia\(doDia, iso, diaAtual, horaAgora\(\)\)/);
});

test('o presente é a única superfície erguida; o que passou em aberto fica em âmbar, e a cor vale mais que a do resolvido', () => {
  assert.ok(regra(':is(.acontece,.proximo)').includes('background:var(--presente)') && regra(':is(.acontece,.proximo)').includes('box-shadow:var(--sombra-1)')); // v38: a cor dele é um token próprio, que no escuro sobe dois degraus (THEMES.md)
  assert.ok(regra('.mt .rel').includes('color:var(--agora)'));
  assert.ok(regra('.task .t.atencao,.atrasada .t,.vencida .t').includes('color:var(--atencao)'));
  assert.ok(css.indexOf('.task .t.atencao,.atrasada .t,.vencida .t{') > css.indexOf('.feito .t,.nao-rolou .t,.feito .tt,.nao-rolou .tt{'));
  assert.ok(regra('.agora').includes('color:var(--agora)'));
  // a prévia da anotação só no próximo (e na linha marcada que a guarda), nunca na compacta
  assert.ok(regra('.pv').includes('display:none'));
  assert.ok(regra(':is(.acontece,.proximo) .pv,.fica .pv').includes('display:block'));
  assert.ok(css.indexOf('.compacta .pv,.task .mk-c{') > css.indexOf(':is(.acontece,.proximo) .pv,.fica .pv{'));
  // o "Em 40 min" vai na linha secundária, e a coluna da hora só tem horas
  const hora = UI.match(/function elHora\(l\) \{([\s\S]*?)\n\}/)[1];
  assert.doesNotMatch(hora, /'rel'|small/);
  assert.match(UI, /function porRelativo\(mt, l\) \{/);
});

test('o toque, o foco e a animação: a superfície sobe um tom, o anel por dentro, e nada se mexe com a redução de movimento', () => {
  assert.match(css, /\.task:has\(>\.abrir:active\),[^{]*\{background-color:var\(--sup-2\)\}/);
  const foco = regra('.task .abrir:focus-visible,.task .ck:focus-visible,.mini .abrir:focus-visible,.mini .ck:focus-visible');
  assert.ok(foco.includes('outline-offset:-2px'));
  assert.ok(regra(':focus-visible').includes('outline:2px solid var(--acao)'));
  assert.ok(regra('.ck.marcou i').includes('animation:marcar var(--lento) var(--curva)'));
  const reduz = css.match(/@media \(prefers-reduced-motion:reduce\)\{([\s\S]*?\})\s*\}/)[1];
  assert.match(reduz, /\*,::before,::after\{transition:none!important;animation:none!important\}/); // nenhuma: com uma de .01ms, quem mede a tela logo depois lê a medida velha
  assert.match(reduz, /\.realce\{background-color:var\(--acao-suave\)/); // "Ver" continua dizendo aonde a tela foi
});
