import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarNucleo } from './nucleo.mjs';

// T7 (Onda 3): C14 tema claro "Papel". A regra do tema que vale (temaEfetivo), o script do <head> que a aplica antes da
// primeira pintura (concorda com o núcleo), e os tokens dos dois temas no CSS: o Papel tem os seus, e os contrastes
// (texto ≥ 4.5:1; elementos de interface ≥ 3:1) valem nos dois.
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
  ['--cobre', '--bg', 4.5, '"AGORA 10:00"'],
  ['--tinta', '--acao', 4.5, 'botão principal, FAB, hoje na Semana e no Mês'], ['--tinta', '--caramelo', 4.5, '"Apagar" passado do limite'],
  ['--pessego', '--cafe', 4.5, '"Apagar" do arrastar'], ['--fora', '--bg', 4.5, 'dias de fora do mês'],
  ['--aviso-txt', '--aviso-bg', 4.5, 'texto do aviso'], ['--aviso-acao', '--aviso-bg', 4.5, '"Desfazer" do aviso'],
  ['--cinza', '--bg', 3, 'traço dos outros dias'], ['--cinza', '--surface', 3, 'círculo de concluir'],
  ['--cinza', '--surface-2', 3, 'círculo do "Não rolou"'], ['--traco', '--bg', 3, 'traço de mão'], ['--traco-hoje', '--bg', 3, 'traço de hoje'],
  ['--acao', '--bg', 3, 'FAB e anel de foco'], ['--acao', '--surface', 3, 'anel de foco nas folhas'],
  ['--cobre', '--surface', 3, 'sublinhado do atrasado, traço do Mês'], ['--caramelo', '--surface', 3, 'contorno do dia escolhido no Mês'],
  ['--lido', '--surface', 3, 'pontinho "lido do texto"'], ['--lido', '--acao-bg', 3, 'pontinho no chip marcado'],
  ['--aviso-acao', '--aviso-bg', 3, 'anel de foco no aviso'],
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

test('esmaecidos (feito, dias passados): o Papel fica ao menos tão legível quanto o escuro, e nunca abaixo de 3:1', () => {
  const medir = (T) => {
    const e = Number(tok(T, '--esmaece')), l = Number(tok(T, '--esmaece-leve'));
    const s = tok(T, '--surface'), bg = tok(T, '--bg'), tx = tok(T, '--text'), dim = tok(T, '--dim');
    return {
      'título do cartão feito': N.contraste(misturar(tx, s, e), s), 'categoria do cartão feito': N.contraste(misturar(dim, s, e), s),
      'título do mini feito': N.contraste(misturar(tx, s, l), s), 'dia passado na Semana': N.contraste(misturar(dim, s, l), s),
      'dia passado na régua': N.contraste(misturar(dim, bg, l), bg),
    };
  };
  const esc = medir(ESC), pap = medir(PAP);
  for (const k of Object.keys(esc)) {
    assert.ok(pap[k] >= esc[k] - 0.01, `${k}: papel ${pap[k].toFixed(2)} < escuro ${esc[k].toFixed(2)}`);
    assert.ok(pap[k] >= 3 && esc[k] >= 3, `${k}: ${esc[k].toFixed(2)} / ${pap[k].toFixed(2)}`);
  }
  // o escuro continua como era (0,5 e 0,6)
  assert.deepEqual([tok(ESC, '--esmaece'), tok(ESC, '--esmaece-leve')], ['.5', '.6']);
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
