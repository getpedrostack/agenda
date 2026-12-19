import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarNucleo } from './nucleo.mjs';

// T7 (Onda 3): C14 tema claro "Papel". A regra do tema que vale (temaEfetivo), o script do <head> que a aplica antes da
// primeira pintura (concorda com o núcleo), e os tokens dos dois temas no CSS: o Papel tem os seus, e os contrastes
// (texto ≥ 4.5:1; elementos de interface ≥ 3:1) valem nos dois. Os esmaecidos também, sem exceção, nos dois temas:
// esmaecem pela cor, e corEsmaecida dá o tom esmaecido das categorias (o escuro, desde que o usuário escolheu, na T7).
const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
const HEX = /^#[0-9a-f]{6}$/;

// ---------- temaEfetivo ----------
test('TEMAS e COR_BARRA: as três escolhas e a cor da barra de cada tema, congeladas', () => {
  assert.deepEqual([...N.TEMAS], ['escuro', 'papel', 'auto']);
  assert.ok(Object.isFrozen(N.TEMAS) && Object.isFrozen(N.COR_BARRA));
  assert.deepEqual(Object.keys(N.COR_BARRA).sort(), ['escuro', 'papel']);
  for (const c of Object.values(N.COR_BARRA)) assert.match(c, HEX);
});

test('temaEfetivo: Escuro e Papel valem como são, com o celular claro, escuro ou sem dizer', () => {
  for (const s of [true, false, null, undefined]) {
    assert.equal(N.temaEfetivo('escuro', s), 'escuro');
    assert.equal(N.temaEfetivo('papel', s), 'papel');
  }
});

test('temaEfetivo: Automático segue o celular; sem saber o tema dele, fica o escuro (o padrão)', () => {
  assert.equal(N.temaEfetivo('auto', true), 'escuro');
  assert.equal(N.temaEfetivo('auto', false), 'papel');
  assert.equal(N.temaEfetivo('auto', null), 'escuro');
  assert.equal(N.temaEfetivo('auto', undefined), 'escuro');
  assert.equal(N.temaEfetivo('auto'), 'escuro');
  // só o "não" explícito do celular (false) vira Papel: valores estranhos não
  for (const s of [0, '', 'false', 'light']) assert.equal(N.temaEfetivo('auto', s), 'escuro', String(s));
});

test('temaEfetivo e normalizarTema: escolha ausente ou desconhecida é o escuro, com qualquer celular', () => {
  const ruins = [null, undefined, '', 'claro', 'Papel', 'PAPEL', ' papel', 'papel ', 'automatico', 'Automático', 'dark', 'light', 0, 1, true, {}, [], ['papel']];
  for (const p of ruins) {
    assert.equal(N.normalizarTema(p), 'escuro', JSON.stringify(p));
    for (const s of [true, false, null]) assert.equal(N.temaEfetivo(p, s), 'escuro', JSON.stringify(p) + ' ' + s);
  }
  for (const p of N.TEMAS) assert.equal(N.normalizarTema(p), p);
});

// ---------- o script do <head> ----------
const SCRIPT_TEMA = HTML.match(/<script id="tema">([\s\S]*?)<\/script>/);

test('o script "tema" fica no <head>, em linha, antes do CSS e do corpo: roda antes da primeira pintura', () => {
  assert.ok(SCRIPT_TEMA, 'sem <script id="tema">');
  const pos = HTML.indexOf('<script id="tema">');
  assert.ok(pos > HTML.indexOf('<head>') && pos < HTML.indexOf('</head>'));
  assert.ok(pos < HTML.indexOf('<style>') && pos < HTML.indexOf('<body>'));
  assert.ok(pos > HTML.indexOf('<meta name="theme-color"') && pos > HTML.indexOf('<meta name="color-scheme"'), 'as metas existem quando ele roda');
  assert.match(HTML.slice(pos, pos + 30), /^<script id="tema">\n/); // sem src, async, defer nem type=module
  // as metas começam no escuro, o padrão (sem o script, a página continua coerente)
  assert.match(HTML, /<meta name="theme-color" content="#0a1c20">/);
  assert.match(HTML, /<meta name="color-scheme" content="dark">/);
});

// Roda o script do <head> com um armazenamento e um celular de mentira. armazenado: o valor de agenda.tema (ou um erro
// para lançar); escuro: o que o matchMedia diz (true/false), 'erro' (lança) ou 'sem' (não existe).
function rodarHead(armazenado, escuro) {
  const atributos = {};
  const metas = { 'meta[name="theme-color"]': { content: '#0a1c20' }, 'meta[name="color-scheme"]': { content: 'dark' } };
  for (const m of Object.values(metas)) m.setAttribute = function (k, v) { this[k] = v; };
  const lidas = [];
  const ctx = {
    localStorage: { getItem(k) { lidas.push(k); if (armazenado instanceof Error) throw armazenado; return armazenado; } },
    document: { documentElement: { setAttribute(k, v) { atributos[k] = v; } }, querySelector: (s) => metas[s] || null },
  };
  if (escuro === 'erro') ctx.matchMedia = () => { throw new Error('sem'); };
  else if (escuro !== 'sem') ctx.matchMedia = (q) => { assert.equal(q, '(prefers-color-scheme: dark)'); return { matches: escuro }; };
  vm.runInNewContext(SCRIPT_TEMA[1], ctx);
  return { tema: atributos['data-tema'], barra: metas['meta[name="theme-color"]'].content, esquema: metas['meta[name="color-scheme"]'].content, lidas };
}

test('o script "tema" faz a mesma conta do Nucleo.temaEfetivo, com as cores do Nucleo.COR_BARRA', () => {
  const prefs = [null, 'escuro', 'papel', 'auto', '', 'claro', 'PAPEL', 'Automático'];
  for (const p of prefs) {
    for (const [escuro, sist] of [[true, true], [false, false], ['erro', null], ['sem', null]]) {
      const r = rodarHead(p, escuro);
      const esperado = N.temaEfetivo(p, sist);
      assert.equal(r.tema, esperado, `${p} / ${escuro}`);
      assert.equal(r.barra, N.COR_BARRA[esperado], `${p} / ${escuro}`);
      assert.equal(r.esquema, esperado === 'papel' ? 'light' : 'dark', `${p} / ${escuro}`);
      assert.deepEqual(r.lidas, ['agenda.tema']);
    }
  }
  // sem armazenamento (erro ao ler): o padrão, sem quebrar
  const r = rodarHead(new Error('SecurityError'), false);
  assert.deepEqual([r.tema, r.barra, r.esquema], ['escuro', N.COR_BARRA.escuro, 'dark']);
});

// ---------- os tokens no CSS ----------
// Os tokens de um bloco (o seletor exato antes da chave), sem os comentários.
function bloco(seletor) {
  const i = CSS.indexOf(seletor + '{');
  assert.ok(i >= 0, 'bloco ' + seletor);
  const corpo = CSS.slice(i + seletor.length + 1, CSS.indexOf('}', i)).replace(/\/\*[\s\S]*?\*\//g, '');
  const t = {};
  for (const m of corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) t[m[1]] = m[2].trim();
  for (const m of corpo.matchAll(/(?:^|[;{\s])color-scheme\s*:\s*([^;]+);?/g)) t['color-scheme'] = m[1].trim();
  return t;
}
const ESC = bloco(':root,:root[data-tema="papel"] .visor');
const PAP = Object.assign({}, ESC, bloco(':root[data-tema="papel"]')); // no <html>, o Papel por cima do escuro
const TEMA = { escuro: ESC, papel: PAP };
// O valor do token no tema, seguindo os var(--x).
function tok(T, nome) {
  const v = T[nome];
  assert.ok(v !== undefined, 'token ' + nome);
  const m = /^var\((--[\w-]+)\)$/.exec(v);
  return m ? tok(T, m[1]) : v;
}
const misturar = (fg, bg, a) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(fg.slice(i, i + 2), 16) * a + parseInt(bg.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('tokens: o visualizador de fotos fica com os do escuro no Papel; o Papel redefine cada cor do escuro', () => {
  assert.match(CSS, /:root,:root\[data-tema="papel"\] \.visor\{/);
  assert.equal(ESC['color-scheme'], 'dark');
  assert.equal(bloco(':root[data-tema="papel"]')['color-scheme'], 'light');
  const proprio = bloco(':root[data-tema="papel"]');
  for (const [nome, v] of Object.entries(ESC)) {
    if (nome === 'color-scheme' || /^var\(/.test(v) || !/^(#|rgba?\(|\.?\d)/.test(v) || nome === '--abas') continue;
    assert.ok(nome in proprio, `o Papel não define ${nome} (ficaria com o do escuro)`);
  }
  // o --traco e o --traco-hoje (T6) seguem o cinza e a ação de cada tema
  assert.equal(tok(PAP, '--traco'), tok(PAP, '--cinza'));
  assert.equal(tok(PAP, '--traco-hoje'), tok(PAP, '--acao'));
  // o CSS não tem mais cor solta fora dos tokens, a não ser o visualizador (escuro de propósito)
  const fora = CSS.replace(/:root,:root\[data-tema="papel"\] \.visor\{[^}]*\}/, '').replace(/:root\[data-tema="papel"\]\{[^}]*\}/, '')
    .split('\n').filter((l) => /#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(l) && !/^\.visor/.test(l));
  assert.deepEqual(fora, []);
});

test('COR_BARRA e FUNDOS_CATS são os do CSS: a barra é o --bg; as categorias, o --bg, o --surface e o --surface-2', () => {
  for (const tema of ['escuro', 'papel']) {
    const T = TEMA[tema];
    assert.equal(N.COR_BARRA[tema], tok(T, '--bg'), tema);
    assert.deepEqual([...N.FUNDOS_CATS[tema]], [tok(T, '--bg'), tok(T, '--surface'), tok(T, '--surface-2')], tema);
  }
});

test('Papel: fundo de papel quente e claro, superfícies um pouco mais escuras, texto café escuro, ação em teal escurecido', () => {
  const L = (h) => N.contraste(h, '#000000') * 0.05 - 0.05; // a luminância relativa
  const [bg, s1, s2] = ['--bg', '--surface', '--surface-2'].map((n) => tok(PAP, n));
  assert.ok(L(bg) > 0.8, 'fundo claro');
  const quente = (h) => { const [r, g, b] = rgb(h); return r > g && g > b; };
  for (const c of [bg, s1, s2]) assert.ok(quente(c), c + ' quente');
  assert.ok(L(bg) > L(s1) && L(s1) > L(s2), 'superfícies um pouco mais escuras que o fundo');
  assert.ok(N.contraste(bg, s2) < 1.4, 'só um pouco');
  const texto = tok(PAP, '--text');
  assert.ok(quente(texto) && L(texto) < 0.03, 'texto café escuro');
  const acao = tok(PAP, '--acao'), [r, g, b] = rgb(acao);
  assert.ok(g > r && b > r && Math.abs(g - b) < 30, 'ação é um teal');
  assert.ok(L(acao) < L(tok(ESC, '--acao')), 'teal escurecido (mais escuro que o do escuro)');
  // Saúde em pêssego escurecido: o tom papel do Pêssego (a paleta da T5)
  const saude = N.CATS_PADRAO.find((c) => c.id === 'saude');
  assert.ok(L(N.corNoTema(saude.cor, 'papel')) < L(saude.cor) / 3);
});

// Os pares de cor que a tela usa: [texto ou marca, fundo, mínimo, onde].
const PARES = [
  ['--text', '--bg', 4.5, 'texto na página'], ['--text', '--surface', 4.5, 'texto no cartão e nas folhas'],
  ['--text', '--surface-2', 4.5, 'texto no chip de sugestão e na confirmação'], ['--text', '--acao-bg', 4.5, 'chip marcado'],
  ['--dim', '--bg', 4.5, 'texto atenuado na página'], ['--dim', '--surface', 4.5, 'texto atenuado no cartão'],
  ['--dim', '--surface-2', 4.5, 'texto atenuado na superfície 2'],
  ['--acao', '--bg', 4.5, '"Hoje", "Ver todos", faixa de hoje'], ['--acao', '--surface', 4.5, 'botões secundários e abas'],
  ['--acao', '--surface-2', 4.5, 'ação na superfície 2'], ['--acao', '--acao-bg', 4.5, 'chip marcado'],
  ['--caramelo', '--bg', 4.5, '"Atrasados"'], ['--caramelo', '--surface', 4.5, 'data do atrasado, "Apagar", erros'],
  ['--caramelo', '--surface-2', 4.5, '"Apagar" na confirmação'],
  ['--cobre', '--bg', 4.5, '"AGORA 10:00" e, no topo (U13, Onda 4), o "EM 43 MIN" e o "AGORA" do "a seguir"'],
  ['--tinta', '--acao', 4.5, 'botão principal, FAB, hoje na Semana e no Mês'], ['--tinta', '--caramelo', 4.5, '"Apagar" passado do limite'],
  ['--pessego', '--cafe', 4.5, '"Apagar" do arrastar'], ['--fora', '--bg', 4.5, 'dias de fora do mês'],
  ['--aviso-txt', '--aviso-bg', 4.5, 'texto do aviso'], ['--aviso-acao', '--aviso-bg', 4.5, '"Desfazer" do aviso'],
  ['--cinza', '--bg', 3, 'traço dos outros dias'], ['--cinza', '--surface', 3, 'círculo de concluir'],
  ['--cinza', '--surface-2', 3, 'círculo do "Não rolou"'], ['--traco', '--bg', 3, 'traço de mão'], ['--traco-hoje', '--bg', 3, 'traço de hoje'],
  ['--acao', '--bg', 3, 'FAB e anel de foco'], ['--acao', '--surface', 3, 'anel de foco nas folhas'],
  ['--cobre', '--surface', 3, 'sublinhado do atrasado, traço do Mês'], ['--caramelo', '--surface', 3, 'contorno do dia escolhido no Mês'],
  ['--lido', '--surface', 3, 'pontinho "lido do texto"'], ['--lido', '--acao-bg', 3, 'pontinho no chip marcado'],
  ['--aviso-acao', '--aviso-bg', 3, 'anel de foco no aviso'],
  // U18 (Onda 4): os anéis dos pontos do Mês e da régua. O do feito vai na cor da categoria (a paleta e corEsmaecida já
  // garantem 3:1 com a página e o cartão); o do não rolou, no cinza neutro; na célula e na régua de hoje, os dois sobre a ação
  ['--esm-dim', '--surface', 3, 'anel do "não rolou" na célula do Mês'], ['--esm-dim', '--bg', 3, 'anel do "não rolou" na régua e nos dias de fora do mês'],
  ['--tinta', '--acao', 3, 'anel do feito na célula e na régua de hoje'], ['--nr-hoje', '--acao', 3, 'anel do "não rolou" na célula e na régua de hoje'],
  // U7 (Onda 4): o realce do que a busca achou (<mark>), com o texto forte por cima, também no resultado feito
  ['--text', '--marca', 4.5, 'o realce da busca'],
  // T10 (Onda 4): o traço AGORA foi para dentro do cartão de hoje (o texto "AGORA 18:10" e o fio)
  ['--agora', '--surface', 4.5, 'o "AGORA 18:10" no cartão de hoje'], ['--agora', '--surface', 3, 'o fio e o ponto do AGORA'],
];

test('contraste dos tokens nos dois temas: texto ≥ 4.5:1, elementos de interface ≥ 3:1', () => {
  for (const tema of ['escuro', 'papel']) {
    const T = TEMA[tema];
    for (const [fg, bg, min, onde] of PARES) {
      const a = tok(T, fg), b = tok(T, bg);
      assert.match(a, HEX, fg);
      assert.match(b, HEX, bg);
      const c = N.contraste(a, b);
      assert.ok(c >= min, `${tema}: ${fg} ${a} sobre ${bg} ${b} = ${c.toFixed(2)} (< ${min}) · ${onde}`);
    }
  }
});

test('U18: os anéis dos pontos usam os tokens medidos acima, com 7 px, e o "não rolou" de hoje continua diferente do feito de hoje', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const regra = (sel) => { const m = css.match(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1].split(';').map((d) => d.trim()); };
  const usa = {
    '.regua .rd .pts i.vazado,.cell .pts i.vazado': ['width:7px', 'height:7px', 'background:transparent', 'box-shadow:inset 0 0 0 1.5px var(--c,var(--acao))'],
    '.regua .rd.hoje .pts i.vazado,.cell.hoje .pts i.vazado': ['background:transparent', 'box-shadow:inset 0 0 0 1.5px var(--tinta)'],
    '.regua .rd .pts i.vazado.nr,.cell .pts i.vazado.nr,.regua .rd.passado .pts i.vazado.nr,.cell.out .pts i.vazado.nr': ['box-shadow:inset 0 0 0 1.5px var(--esm-dim)'],
    '.regua .rd.hoje .pts i.vazado.nr,.cell.hoje .pts i.vazado.nr': ['box-shadow:inset 0 0 0 1.5px var(--nr-hoje)'],
  };
  for (const [sel, decls] of Object.entries(usa)) for (const d of decls) assert.ok(regra(sel).includes(d), `${sel} { ${d} }`);
  // o anel do não rolou vem depois do anel esmaecido (dia passado da régua, dia de fora do mês), que ele substitui
  assert.ok(css.indexOf('.regua .rd .pts i.vazado.nr') > css.indexOf('.regua .rd.passado .pts i.vazado,.cell.out .pts i.vazado{'));
  for (const [tema, T] of Object.entries(TEMA)) {
    const nr = tok(T, '--nr-hoje'), tinta = tok(T, '--tinta');
    assert.match(nr, HEX);
    assert.ok(N.contraste(nr, tinta) >= 2, `${tema}: o anel do não rolou de hoje (${nr}) fica longe da tinta do feito (${tinta}): ${N.contraste(nr, tinta).toFixed(2)}`);
  }
});

// ---------- os esmaecidos (T7, rodada 1) ----------
// O que está resolvido ou passou (o cartão feito, o título do mini feito, os dias passados da Semana e da régua, os
// pontos dos dias de fora do mês, a borda de categoria do feito e do não rolou) esmaece de um de dois jeitos: pela
// opacidade (os --esmaece-*) ou pela cor (os --esm-*, e o --c-esm de Nucleo.corEsmaecida). Os dois temas esmaecem só
// pela cor, com o AA garantido. Pela opacidade, o contraste fica à mercê do que está embaixo: na 1ª versão da T7, no
// Papel (0,7 e 0,8), a hora de um feito dava 3,22:1 e os pontos dos dias de fora do mês (0,5 fixo), 1,8:1; no escuro,
// como desde as Ondas 1 e 2 (0,5 e 0,6), 3,15:1 e 1,9:1, até o usuário escolher esmaecer pela cor também nele.
const OPACIDADES = ['--esmaece', '--esmaece-leve', '--esmaece-fora'];
const ESM_CORES = { '--esm-text': '--text', '--esm-dim': '--dim', '--esm-acao': '--acao', '--esm-caixa': '--surface', '--esm-caixa-borda': '--border' };
const entre = (x, a, b) => rgb(x).every((v, i) => v >= Math.min(rgb(a)[i], rgb(b)[i]) && v <= Math.max(rgb(a)[i], rgb(b)[i]));

test('esmaecidos: cada tema esmaece de um jeito só, e o núcleo concorda com o CSS: os dois pela cor (o escuro, por escolha do usuário)', () => {
  assert.ok(Object.isFrozen(N.ESMAECE_CAT));
  assert.deepEqual(Object.keys(N.ESMAECE_CAT).sort(), ['escuro', 'papel']);
  for (const tema of ['escuro', 'papel']) {
    const T = TEMA[tema];
    if (N.ESMAECE_CAT[tema] > 0) {
      // pela cor: nenhuma opacidade, a borda do resolvido é o tom esmaecido inteiro, e cada --esm-* é uma cor própria
      assert.deepEqual(OPACIDADES.map((n) => tok(T, n)), ['1', '1', '1'], tema);
      assert.equal(tok(T, '--esm-borda-cat'), '100%', tema);
      for (const [esm, normal] of Object.entries(ESM_CORES)) assert.notEqual(tok(T, esm), tok(T, normal), `${tema}: ${esm}`);
    } else {
      // pela opacidade: os --esm-* são as cores normais (a opacidade é que esmaece)
      for (const n of OPACIDADES) assert.ok(Number(tok(T, n)) < 1, `${tema}: ${n}`);
      for (const [esm, normal] of Object.entries(ESM_CORES)) assert.equal(T[esm], `var(${normal})`, `${tema}: ${esm}`);
    }
  }
  assert.ok(N.ESMAECE_CAT.papel > 0, 'o Papel esmaece pela cor');
  // o escuro também esmaece pela cor, por escolha do usuário (T7); antes, pela opacidade: 0,5 no feito, 0,6 no mini e
  // nos dias passados, 0,5 nos pontos de fora do mês, e a borda do resolvido a 45% do tom
  assert.equal(N.ESMAECE_CAT.escuro, 0.5);
  assert.deepEqual([...OPACIDADES, '--esm-borda-cat'].map((n) => ESC[n]), ['1', '1', '1', '100%']);
});

// [texto ou marca, o fundo dele, a opacidade que esmaece os dois, o que fica atrás quando o fundo também esmaece
// (null: o fundo não esmaece), mínimo, onde]
const ESMAECIDOS = [
  ['--esm-text', '--surface', '--esmaece', null, 4.5, 'título do cartão feito'],
  ['--esm-dim', '--surface', '--esmaece', null, 4.5, 'a hora, "Sem horário", a categoria, o lugar e os ícones da linha feita (e da que não rolou)'],
  ['--esm-acao', '--surface', '--esmaece', null, 3, 'círculo cheio do cartão feito'],
  ['--tinta', '--esm-acao', '--esmaece', '--surface', 3, 'o ✓ no círculo do cartão feito'],
  ['--esm-text', '--surface', '--esmaece-leve', null, 4.5, 'título do mini feito'],
  ['--esm-text', '--esm-caixa', '--esmaece-leve', '--bg', 4.5, 'número do dia passado na Semana'],
  ['--esm-dim', '--esm-caixa', '--esmaece-leve', '--bg', 4.5, 'nome do dia passado na Semana'],
  ['--esm-text', '--bg', '--esmaece-leve', null, 4.5, 'número do dia passado na régua'],
  ['--esm-dim', '--bg', '--esmaece-leve', null, 4.5, 'letra, "+" e traço de "à vista" do dia passado na régua'],
  ['--esm-dim', '--bg', '--esmaece-fora', null, 4.5, '"+" do dia de fora do mês'],
];
// O contraste que a tela mostra: a cor (e o fundo, quando ele também esmaece) com a opacidade aplicada ao grupo.
function contrasteEsmaecido(T, [fg, fundo, op, atras]) {
  const o = Number(tok(T, op)), f = tok(T, fundo), base = atras ? tok(T, atras) : f;
  return N.contraste(misturar(tok(T, fg), base, o), atras ? misturar(f, base, o) : f);
}

test('esmaecidos nos dois temas: texto ≥ 4.5:1 e marca ≥ 3:1, sem exceção, onde cada um aparece', () => {
  for (const [tema, T] of Object.entries(TEMA)) {
    for (const e of ESMAECIDOS) {
      const c = contrasteEsmaecido(T, e);
      assert.ok(c >= e[4], `${tema}: ${e[0]} sobre ${e[1]} = ${c.toFixed(2)} (< ${e[4]}) · ${e[5]}`);
    }
  }
});

test('esmaecidos nos dois temas: o mesmo tom mais perto do fundo (o resolvido e o passado aparecem menos), e a hierarquia fica', () => {
  for (const [tema, T] of Object.entries(TEMA)) {
    const s = tok(T, '--surface'), bg = tok(T, '--bg');
    const c = (n) => N.contraste(tok(T, n), s);
    for (const [esm, normal] of [['--esm-text', '--text'], ['--esm-dim', '--dim'], ['--esm-acao', '--acao']]) {
      assert.ok(entre(tok(T, esm), tok(T, normal), s), `${tema}: ${esm} ${tok(T, esm)} entre ${normal} e o cartão`);
      assert.ok(c(esm) < c(normal) - 0.5, `${tema}: ${esm} ${c(esm).toFixed(2)} esmaece ${normal} ${c(normal).toFixed(2)}`);
    }
    assert.ok(c('--esm-text') > c('--esm-dim') + 0.5, `${tema}: o título esmaecido continua acima do atenuado esmaecido`);
    // a caixa do cabeçalho do dia passado na Semana: a superfície e a borda a caminho da página
    assert.ok(entre(tok(T, '--esm-caixa'), s, bg) && tok(T, '--esm-caixa') !== s, `${tema}: --esm-caixa`);
    assert.ok(entre(tok(T, '--esm-caixa-borda'), tok(T, '--border'), bg) && tok(T, '--esm-caixa-borda') !== tok(T, '--border'), `${tema}: --esm-caixa-borda`);
  }
});

test('esmaecidos: cada um usa os tokens que o contraste acima confere (o texto, o atenuado, o círculo, a caixa e o tom de categoria)', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const regra = (sel) => { const m = css.match(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1]; };
  const usa = {
    '.task.feito>*': ['opacity:var(--esmaece)'],
    '.task.feito': ['color:var(--esm-text)', '--dim:var(--esm-dim)'],
    '.task.feito .ck i': ['background:var(--esm-acao)', 'border-color:var(--esm-acao)'],
    // T10 (Onda 4): a borda grossa de categoria do cartão virou a barra de 3 px da linha (o ::before do botão); a do
    // resolvido, no tom esmaecido
    '.task.feito .abrir::before,.task.nao-rolou .abrir::before': ['background:color-mix(in srgb,var(--c-esm,var(--c,var(--acao))) var(--esm-borda-cat),var(--surface))'],
    '.task.nao-rolou': ['color:var(--esm-text)', '--dim:var(--esm-dim)'],
    '.task.feito .t,.task.nao-rolou .t': ['color:var(--esm-dim)'],
    '.task.feito .tt,.task.nao-rolou .tt': ['color:var(--esm-text)', 'text-decoration-color:var(--esm-dim)'],
    '.mini.feito .ti': ['opacity:var(--esmaece-leve)', 'color:var(--esm-text)'],
    '.col.passado .colh': ['opacity:var(--esmaece-leve)', 'background:var(--esm-caixa)', 'border-color:var(--esm-caixa-borda)'],
    '.col.passado .colh small': ['color:var(--esm-dim)'],
    '.col.passado .colh span': ['color:var(--esm-text)'],
    '.regua .rd.passado': ['opacity:var(--esmaece-leve)', 'color:var(--esm-text)'],
    '.regua .rd.passado small,.regua .rd.passado .pts b': ['color:var(--esm-dim)'],
    '.regua .rd.passado.vista::after': ['background:var(--esm-dim)'],
    '.regua .rd.passado .pts i:not(.vazado),.cell.out .pts i:not(.vazado)': ['background:var(--c-esm,var(--c,var(--acao)))'],
    '.regua .rd.passado .pts i.vazado,.cell.out .pts i.vazado': ['box-shadow:inset 0 0 0 1.5px var(--c-esm,var(--c,var(--acao)))'],
    '.cell.out .pts': ['opacity:var(--esmaece-fora)'],
    '.cell.out .pts b': ['color:var(--esm-dim)'],
  };
  for (const [sel, decls] of Object.entries(usa)) {
    const corpo = regra(sel).split(';').map((d) => d.trim());
    for (const d of decls) assert.ok(corpo.includes(d), `${sel} { ${d} }`);
  }
});

test('nada que se lê ou se vê esmaece por uma opacidade solta: só pelos --esmaece-* (fora o inativo e o cartão levantado)', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const usadas = new Set(), soltas = [];
  for (const [, sel, corpo] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const m of corpo.matchAll(/(?:^|;)\s*opacity\s*:\s*([^;]+)/g)) {
      const v = m[1].trim(), t = /^var\((--esmaece[\w-]*)\)$/.exec(v);
      if (t) usadas.add(t[1]);
      else if (!/^[01]$/.test(v) && !sel.split(',').every((x) => /:disabled|\[inert\]|\.mini\.levantado$/.test(x.trim()))) soltas.push(`${sel.trim()} ${v}`);
    }
  }
  assert.deepEqual(soltas, []);
  assert.deepEqual([...usadas].sort(), [...OPACIDADES].sort());
});

// Os argumentos de cada chamada `nome(...)` no texto, com os parênteses de dentro.
function chamadas(texto, nome) {
  const out = [];
  for (let i = texto.indexOf(nome + '('); i >= 0; i = texto.indexOf(nome + '(', i + 1)) {
    let j = i + nome.length, n = 0;
    for (; j < texto.length; j++) { if (texto[j] === '(') n++; else if (texto[j] === ')' && --n === 0) break; }
    out.push(texto.slice(i + nome.length + 1, j));
  }
  return out;
}

test('a cor de categoria só é misturada no CSS na barra do resolvido, na força --esm-borda-cat (no Papel, o tom esmaecido inteiro)', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const comCat = chamadas(css, 'color-mix').filter((a) => /var\(--c[-,)]/.test(a));
  assert.deepEqual(comCat, ['in srgb,var(--c-esm,var(--c,var(--acao))) var(--esm-borda-cat),var(--surface)']);
  assert.ok(chamadas(css, 'color-mix').length > comCat.length, 'o teste acha as outras misturas do CSS (da ação)');
  assert.equal(tok(PAP, '--esm-borda-cat'), '100%');
});

// ---------- corEsmaecida (T7, rodada 1): o tom esmaecido de uma cor de categoria ----------
const hexDe = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const AMOSTRA = [...N.PALETA_CATS.map((p) => p.escuro), N.COR_PADRAO, '#c0ffee', '#000000', '#ffffff', '#808080', '#123456', '#5d3007', '#fffaf4'];
for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) AMOSTRA.push(hexDe([r, g, b]));
// Os passos do caminho do tom até o cartão, de 5 em 5%: o 0 é o próprio tom, o n é n × 5% do caminho.
const caminho = (base, sup, n) => Array.from({ length: n + 1 }, (_, i) => hexDe(rgb(base).map((v, j) => Math.round(v + (rgb(sup)[j] - v) * i / 20))));

test('corEsmaecida: o tom esmaecido tem ≥ 3:1 com a página e com o cartão, no Papel e no escuro (com qualquer fração)', () => {
  for (const cor of AMOSTRA) {
    for (const [tema, fracao] of [['papel', undefined], ['papel', 1], ['escuro', undefined], ['escuro', 0.5], ['escuro', 1]]) {
      const e = N.corEsmaecida(cor, tema, fracao), [bg, sup] = N.FUNDOS_CATS[tema];
      assert.match(e, HEX, cor);
      assert.ok(N.contraste(e, bg) >= N.CONTRASTE_CAT && N.contraste(e, sup) >= N.CONTRASTE_CAT, `${cor} → ${e} (${tema}, ${fracao})`);
    }
  }
});

test('corEsmaecida: é o tom do tema a caminho do cartão, de 5 em 5% até a fração, o mais esmaecido que ainda tem 3:1', () => {
  assert.equal(N.ESMAECE_CAT.papel, 0.5);
  const andou = { papel: 0, escuro: 0 };
  for (const cor of AMOSTRA) {
    for (const [tema, fracao] of [['papel', undefined], ['escuro', 0.5]]) {
      const base = N.corNoTema(cor, tema), [bg, sup] = N.FUNDOS_CATS[tema];
      const n = Math.round((fracao === undefined ? N.ESMAECE_CAT[tema] : fracao) * 20), cam = caminho(base, sup, n);
      const ok = (h) => N.contraste(h, bg) >= 3 && N.contraste(h, sup) >= 3;
      const e = N.corEsmaecida(cor, tema, fracao), i = cam.indexOf(e);
      assert.ok(i >= 0, `${cor} (${tema}) → ${e}: no caminho de ${base} até o cartão ${sup}, em até ${n} passos`);
      assert.ok(cam.slice(0, i + 1).every(ok), `${cor} (${tema}): todos os passos até ele têm 3:1`);
      assert.ok(i === n || !ok(cam[i + 1]), `${cor} (${tema}) → ${e}: o passo seguinte já perderia o 3:1`);
      if (N.PALETA_CATS.some((p) => p.escuro === cor) && i >= 2) andou[tema]++;
    }
  }
  // esmaece de verdade: cada tom da paleta anda ao menos 10% do caminho, no Papel e no escuro com 0,5
  assert.deepEqual(andou, { papel: N.PALETA_CATS.length, escuro: N.PALETA_CATS.length });
});

test('corEsmaecida: sem fração, cada tema usa a sua (ESMAECE_CAT), e o escuro esmaece cada tom da paleta como o Papel', () => {
  for (const cor of AMOSTRA) {
    for (const tema of ['escuro', 'papel']) assert.equal(N.corEsmaecida(cor, tema), N.corEsmaecida(cor, tema, N.ESMAECE_CAT[tema]), `${cor} (${tema})`);
  }
  for (const p of N.PALETA_CATS) assert.notEqual(N.corEsmaecida(p.escuro, 'escuro'), N.corNoTema(p.escuro, 'escuro'), p.nome);
});

test('corEsmaecida: cor inválida é a cor padrão, tema desconhecido é o escuro, fração inválida é a do tema, e a resposta não muda', () => {
  for (const x of [undefined, null, 7, '', 'azul', '#12345']) {
    for (const tema of ['escuro', 'papel']) assert.equal(N.corEsmaecida(x, tema), N.corEsmaecida(N.COR_PADRAO, tema), String(x));
  }
  assert.equal(N.corEsmaecida('#BA744D', 'papel'), N.corEsmaecida('#ba744d', 'papel'));
  assert.equal(N.corEsmaecida('#ba744d', 'outro', 0.5), N.corEsmaecida('#ba744d', 'escuro', 0.5));
  for (const f of [-0.1, 1.5, NaN, '0.5', null]) assert.equal(N.corEsmaecida('#ba744d', 'papel', f), N.corEsmaecida('#ba744d', 'papel'), String(f));
  assert.equal(N.corEsmaecida('#ba744d', 'papel', 0), N.corNoTema('#ba744d', 'papel'));
  assert.equal(N.corEsmaecida('#ba744d', 'papel'), N.corEsmaecida('#ba744d', 'papel'));
  // parte do tom do tema, não do guardado: no Papel, do tom papel da paleta
  const cobre = N.PALETA_CATS.find((p) => p.nome === 'Cobre');
  const e = N.corEsmaecida(cobre.escuro, 'papel');
  assert.ok(e !== cobre.papel && entre(e, cobre.papel, N.FUNDOS_CATS.papel[1]), e);
});

test('a paleta das categorias tem ≥ 3:1 com os fundos do Papel de verdade (os do CSS)', () => {
  const fundos = ['--bg', '--surface', '--surface-2'].map((n) => tok(PAP, n));
  for (const p of N.PALETA_CATS) for (const f of fundos) assert.ok(N.contraste(p.papel, f) >= 3, `${p.nome} ${p.papel} / ${f}`);
  // a cor de "Sem categoria" e uma cor de fora da paleta também (a variante calculada)
  for (const cor of [N.COR_PADRAO, '#5cb8bd', '#ffffff', '#fad9b9']) {
    const v = N.corNoTema(cor, 'papel');
    for (const f of fundos) assert.ok(N.contraste(v, f) >= 3, `${cor} → ${v} / ${f}`);
  }
});
