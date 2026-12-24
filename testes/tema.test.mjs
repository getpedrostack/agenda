import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarNucleo } from './nucleo.mjs';

// T7 (Onda 3): C14 tema claro "Papel". A regra do tema que vale (temaEfetivo), o script do <head> que a aplica antes da
// primeira pintura (concorda com o núcleo), e os tokens de cor dos dois temas no CSS: o Papel tem os seus, e os contrastes
// (texto ≥ 4.5:1; elementos de interface ≥ 3:1) valem nos dois. O que já passou recua pela cor, nunca por opacidade, e
// corEsmaecida dá o tom esmaecido das categorias. A escala de letra, espaço e canto é de testes/design.test.mjs.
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
  assert.match(HTML, /<meta name="theme-color" content="#0c1315">/);
  assert.match(HTML, /<meta name="color-scheme" content="dark">/);
});

// Roda o script do <head> com um armazenamento e um celular de mentira. armazenado: o valor de agenda.tema (ou um erro
// para lançar); escuro: o que o matchMedia diz (true/false), 'erro' (lança) ou 'sem' (não existe).
function rodarHead(armazenado, escuro) {
  const atributos = {};
  const metas = { 'meta[name="theme-color"]': { content: '#0c1315' }, 'meta[name="color-scheme"]': { content: 'dark' } };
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
const SO_PAPEL = ':root[data-tema="papel"],#impresso'; // v32: a folha impressa usa as cores do Papel, com qualquer tema na tela; os valores exigidos são os mesmos
const PAP = Object.assign({}, ESC, bloco(SO_PAPEL)); // no <html>, o Papel por cima do escuro
const TEMA = { escuro: ESC, papel: PAP };
// O valor do token no tema, seguindo os var(--x).
function tok(T, nome) {
  const v = T[nome];
  assert.ok(v !== undefined, 'token ' + nome);
  const m = /^var\((--[\w-]+)\)$/.exec(v);
  return m ? tok(T, m[1]) : v;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const CORES = Object.keys(ESC).filter((n) => /^(#|rgba?\()/.test(ESC[n]));
const proprio = bloco(SO_PAPEL);

test('tokens: o visualizador de fotos fica com os do escuro no Papel; o Papel redefine cada cor do escuro', () => {
  assert.match(CSS, /:root,:root\[data-tema="papel"\] \.visor\{/);
  assert.equal(ESC['color-scheme'], 'dark');
  assert.equal(proprio['color-scheme'], 'light');
  for (const nome of CORES.concat(['--sombra-1', '--sombra-2'])) assert.ok(nome in proprio, `o Papel não define ${nome} (ficaria com o do escuro)`);
  assert.deepEqual(Object.keys(proprio).filter((n) => !(n in ESC)), [], 'o Papel não tem token que o escuro não tenha');
  // o CSS não tem cor solta fora dos tokens, a não ser o visualizador (escuro de propósito)
  const fora = CSS.replace(/:root,:root\[data-tema="papel"\] \.visor\{[^}]*\}/, '').replace(/:root\[data-tema="papel"\],#impresso\{[^}]*\}/, '')
    .split('\n').filter((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(l) && !/^\.visor/.test(l) && !/mask:/.test(l));
  assert.deepEqual(fora, []);
});

test('COR_BARRA e FUNDOS_CATS são os do CSS: a barra é o --fundo; as categorias, o --fundo, o --sup-1 e o --sup-2', () => {
  for (const tema of ['escuro', 'papel']) {
    const T = TEMA[tema];
    assert.equal(N.COR_BARRA[tema], tok(T, '--fundo'), tema);
    assert.deepEqual([...N.FUNDOS_CATS[tema]], [tok(T, '--fundo'), tok(T, '--sup-1'), tok(T, '--sup-2')], tema);
  }
  const manifesto = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifesto.background_color, tok(ESC, '--fundo')); // a tela de abertura do app instalado
  assert.equal(manifesto.theme_color, tok(ESC, '--fundo'));
});

test('cada cor tem um papel: o petróleo toca, o cobre é o presente, o âmbar pede atenção, o vermelho apaga; e as quatro não se confundem', () => {
  const matiz = (h) => { const [r, g, b] = rgb(h).map((v) => v / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); const m = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (m * 60 + 360) % 360; };
  const longe = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 360 - d); };
  for (const [tema, T] of Object.entries(TEMA)) {
    const m = Object.fromEntries(['--acao', '--agora', '--atencao', '--perigo'].map((n) => [n, matiz(tok(T, n))]));
    assert.ok(m['--acao'] > 170 && m['--acao'] < 200, `${tema}: a ação é um petróleo (${m['--acao'].toFixed(0)}°)`);
    assert.ok(m['--agora'] > 12 && m['--agora'] < 30, `${tema}: o presente é cobre (${m['--agora'].toFixed(0)}°)`);
    assert.ok(m['--atencao'] > 34 && m['--atencao'] < 50, `${tema}: a atenção é âmbar (${m['--atencao'].toFixed(0)}°)`);
    assert.ok(m['--perigo'] < 10 || m['--perigo'] > 350, `${tema}: o perigo é vermelho (${m['--perigo'].toFixed(0)}°)`);
    for (const [a, b] of [['--agora', '--atencao'], ['--agora', '--perigo']]) assert.ok(longe(m[a], m[b]) >= 12, `${tema}: ${a} e ${b}`);
  }
});

test('as superfícies sobem em degraus: no escuro, cada uma mais clara; no Papel, o papel embaixo e o branco no que está mais alto', () => {
  const L = (h) => N.contraste(h, '#000000') * 0.05 - 0.05; // a luminância relativa
  const e = ['--fundo', '--sup-1', '--sup-2', '--sup-3'].map((n) => L(tok(ESC, n)));
  for (let i = 1; i < e.length; i++) assert.ok(e[i] > e[i - 1], 'escuro: degrau ' + i);
  const [f, s1, s2, s3] = ['--fundo', '--sup-1', '--sup-2', '--sup-3'].map((n) => L(tok(PAP, n)));
  assert.ok(s1 > f && f > s2 && s2 > s3, 'papel');
  const quente = (h) => { const [r, g, b] = rgb(h); return r > g && g > b; };
  for (const n of ['--fundo', '--sup-2', '--sup-3', '--texto']) assert.ok(quente(tok(PAP, n)), n + ' quente');
});

// Os pares de cor que a tela usa: [texto ou marca, fundo, mínimo, onde].
const FUNDOS = ['--fundo', '--sup-1', '--sup-2'];
const PARES = [
  ['--agora', '--decorrido', 4.5, 'a hora do que está acontecendo, na parte que já passou'], ['--texto', '--decorrido', 4.5, 'o nome dele'], ['--texto-2', '--decorrido', 4.5, 'o lugar dele'],
  ...FUNDOS.concat(['--sup-3', '--acao-suave', '--marca']).map((f) => ['--texto', f, 4.5, 'o texto principal']),
  ...FUNDOS.concat(['--sup-3', '--acao-suave']).map((f) => ['--texto-2', f, 4.5, 'o texto secundário']),
  ...FUNDOS.map((f) => ['--texto-3', f, 4.5, 'o texto auxiliar e o que já passou']),
  ...FUNDOS.map((f) => ['--contorno', f, 3, 'o círculo de concluir e o trilho da chave']),
  ...FUNDOS.concat(['--acao-suave']).map((f) => ['--acao', f, 4.5, 'o que se toca e o que está escolhido']),
  ...FUNDOS.concat(['--acao-suave']).map((f) => ['--agora', f, 4.5, 'o dia de hoje, a hora de agora, "Em 40 min"']),
  ...FUNDOS.concat(['--acao-suave']).map((f) => ['--atencao', f, 4.5, 'a hora do atrasado e o conflito']),
  ...FUNDOS.concat(['--perigo-suave']).map((f) => ['--perigo', f, 4.5, 'apagar e os erros']),
  ['--tinta', '--acao', 4.5, 'o botão principal'], ['--tinta', '--agora', 4.5, 'hoje no Mês, o microfone aberto'], ['--tinta', '--perigo', 4.5, '"Apagar" passado do limite'],
  ['--feito', '--fundo', 3, 'o círculo do feito'], ['--feito', '--sup-1', 3, 'o círculo do feito'], ['--tinta', '--feito', 3, 'o ✓ dentro dele'],
  ['--aviso-texto', '--aviso', 4.5, 'o aviso'], ['--aviso-acao', '--aviso', 4.5, 'o "Desfazer" do aviso'],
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

test('a hierarquia do texto: principal, secundário e auxiliar, cada um com menos contraste que o de cima', () => {
  for (const [tema, T] of Object.entries(TEMA)) for (const f of FUNDOS) {
    const [a, b, c] = ['--texto', '--texto-2', '--texto-3'].map((n) => N.contraste(tok(T, n), tok(T, f)));
    assert.ok(a > b + 1 && b > c + 1, `${tema} sobre ${f}: ${a.toFixed(1)} / ${b.toFixed(1)} / ${c.toFixed(1)}`);
  }
});

test('o que já passou recua pela cor: o título, a hora, a linha secundária e a barra, com os tokens que o contraste acima confere', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const regra = (sel) => { const m = css.match(new RegExp('(?:^|})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1].split(';').map((d) => d.trim()); };
  const usa = {
    '.feito .t,.nao-rolou .t,.feito .tt,.nao-rolou .tt': ['color:var(--texto-3)'],
    '.feito,.nao-rolou': ['--texto-2:var(--texto-3)'],
    '.feito .abrir::before,.nao-rolou .abrir::before': ['background:var(--c-esm,var(--contorno))'],
    '.cell.out .pts i:not(.vazado)': ['background:var(--c-esm,var(--contorno))'],
    '.pts i.vazado': ['background:none', 'box-shadow:inset 0 0 0 var(--traco) var(--c,var(--contorno))'],
    '.pts i.vazado.nr': ['box-shadow:inset 0 0 0 var(--traco) var(--texto-3)'],
    // no fundo do que está marcado (o cartão do computador), o cinza do meio: o --texto-3 não tem 4,5:1 ali. O inherit é por causa do
    // `.feito` acima: um --texto-2 que aponta para o --texto-3, e este para aquele, anula os dois, e o feito volta à cor forte
    '#corpo .na-ficha': ['--texto-2:inherit', '--texto-3:var(--texto-2)'],
  };
  for (const [sel, decls] of Object.entries(usa)) for (const d of decls) assert.ok(regra(sel).includes(d), `${sel} { ${d} }`);
});

test('nada que se lê ou se vê esmaece por opacidade (fora o inativo, o cartão levantado e o que entra e sai)', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, ''), soltas = [];
  for (const [, sel, corpo] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const m of corpo.matchAll(/(?:^|;)\s*opacity\s*:\s*([^;]+)/g)) {
      const v = m[1].trim();
      if (!/^[01]$/.test(v) && !sel.split(',').every((x) => /:disabled|\[aria-disabled="true"\]|\[inert\]|\.mini\.levantado$/.test(x.trim()))) soltas.push(`${sel.trim()} ${v}`);
    }
  }
  assert.deepEqual(soltas, []);
});

test('a cor de categoria nunca é misturada no CSS: ela vem pronta do núcleo, no tom do tema e no esmaecido', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/color-mix\([^;]*/g)) assert.doesNotMatch(m[0], /--c[-,)]/);
});

// ---------- corEsmaecida (T7, rodada 1): o tom esmaecido de uma cor de categoria ----------
const entre = (x, a, b) => rgb(x).every((v, i) => v >= Math.min(rgb(a)[i], rgb(b)[i]) && v <= Math.max(rgb(a)[i], rgb(b)[i]));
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
  const fundos = FUNDOS.map((n) => tok(PAP, n));
  for (const p of N.PALETA_CATS) for (const f of fundos) assert.ok(N.contraste(p.papel, f) >= 3, `${p.nome} ${p.papel} / ${f}`);
  // a cor de "Sem categoria" e uma cor de fora da paleta também (a variante calculada)
  for (const cor of [N.COR_PADRAO, '#5cb8bd', '#ffffff', '#fad9b9']) {
    const v = N.corNoTema(cor, 'papel');
    for (const f of fundos) assert.ok(N.contraste(v, f) >= 3, `${cor} → ${v} / ${f}`);
  }
});
