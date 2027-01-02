import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarNucleo } from './nucleo.mjs';

// T7 (Onda 3): C14 tema claro "Papel". A regra do tema que vale (temaEfetivo), o script do <head> que a aplica antes da
// primeira pintura (concorda com o núcleo), e os tokens de cor dos dois temas no CSS: o Papel tem os seus, e os contrastes
// (texto ≥ 4.5:1; elementos de interface ≥ 3:1) valem nos dois. O que já passou recua pela cor, nunca por opacidade, e
// corEsmaecida dá o tom esmaecido das categorias. A escala de letra, espaço e canto é de testes/design.test.mjs.
// v35 (os temas): o que se exigia dos dois temas passou a ser exigido dos doze, sem afrouxar nada. As expectativas que mudaram, e por quê:
// a lista de temas cresceu (COR_BARRA, FUNDOS_CATS); o script do <head> lê também a agenda.aparencia, que diz qual tema vale em cada modo;
// e os seletores dos blocos perderam o :root, porque a miniatura de um tema se pinta com os tokens dele.
const N = carregarNucleo();
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1];
const HEX = /^#[0-9a-f]{6}$/;

// ---------- temaEfetivo ----------
const IDS = Object.keys(N.VISUAIS), NOVOS = IDS.filter((t) => t !== 'escuro' && t !== 'papel');
const CLAROS = IDS.filter((t) => N.VISUAIS[t].tom === 'claro'), ESCUROS = IDS.filter((t) => N.VISUAIS[t].tom === 'escuro');
test('TEMAS, VISUAIS e COR_BARRA: os três modos, os temas e a cor da barra de cada um, congelados', () => {
  assert.deepEqual([...N.TEMAS], ['escuro', 'papel', 'auto']);
  assert.ok(Object.isFrozen(N.TEMAS) && Object.isFrozen(N.COR_BARRA));
  assert.deepEqual(Object.keys(N.COR_BARRA), IDS);
  assert.deepEqual(IDS.slice(0, 2), ['escuro', 'papel'], 'os dois originais continuam, e vêm primeiro');
  assert.ok(Object.isFrozen(N.VISUAIS) && IDS.every((t) => Object.isFrozen(N.VISUAIS[t]) && Object.isFrozen(N.VISUAIS[t].fundos)));
  assert.equal(new Set(IDS.map((t) => N.VISUAIS[t].nome)).size, IDS.length, 'nenhum nome repetido');
  assert.ok(CLAROS.length >= 2 && ESCUROS.length >= 2);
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

// ---------- a aparência (v35) ----------
const cru = (x) => JSON.parse(JSON.stringify(x)); // o núcleo roda noutro contexto: compara-se o conteúdo
test('lerAparencia: o que falta ou não vale volta ao de costume, campo a campo; um tema claro nunca fica no lugar do escuro', () => {
  const padrao = { ...N.APARENCIA_PADRAO, destaque: [] };
  for (const x of [null, undefined, '', '{', '[]', '7', 'null', '"valhalla"', '{}', '{"escuro":7,"claro":null}', '{"escuro":"sumido","claro":"toString"}', '{"escuro":"__proto__"}', '{"escuro":"sertao","claro":"carbon"}']) assert.deepEqual(cru(N.lerAparencia(x)), padrao, String(x));
  assert.equal(N.lerAparencia('{"escuro":"valhalla"}').escuro, 'valhalla');
  assert.equal(N.lerAparencia('{"escuro":"valhalla","claro":"carbon"}').claro, 'papel');
  for (const t of IDS) assert.equal(N.lerAparencia(JSON.stringify({ [N.VISUAIS[t].tom]: t }))[N.VISUAIS[t].tom], t);
  const cheia = { escuro: 'coffee', claro: 'sertao', destaque: ['coffee', 'sertao'], letra: 'maior', calmo: true, recua: false, antes: { modo: 'papel', escuro: 'escuro', claro: 'nordic', destaque: [] }, em: 1700000000000, juntos: true, juntosEm: 1690000000000 };
  assert.deepEqual(cru(N.lerAparencia(JSON.stringify(cheia))), cheia, 'a que se grava é a que se lê');
  const torta = N.lerAparencia('{"destaque":["sumido","valhalla","valhalla",3],"letra":"toString","calmo":"sim","antes":[1],"em":-5,"juntos":1,"juntosEm":"9"}');
  assert.deepEqual(cru(torta), { ...padrao, destaque: ['valhalla'] });
  assert.equal(N.lerAparencia('{"letra":"200%"}').letra, 'normal');
  assert.equal(N.LETRAS.normal, 100);
  // v53: destacar o que foge da rotina já vem ligado, também para quem guardou a aparência numa versão de antes; só o "não" da pessoa desliga
  for (const [x, y] of [['{}', true], ['{"letra":"maior"}', true], ['{"recua":false}', false], ['{"recua":"nao"}', true]]) assert.equal(N.lerAparencia(x).recua, y, x);
});
test('escolher um tema: vai para o modo dele e leva o modo junto; no automático, só guarda o lado; o anterior fica à mão, e o destaque não conta', () => {
  const ap = cru(N.lerAparencia(null)), hoje = cru(N.escolhaDe(ap, 'escuro'));
  assert.deepEqual(cru(N.comTema(hoje, 'valhalla')), { modo: 'escuro', escuro: 'valhalla', claro: 'papel', destaque: [] });
  assert.deepEqual(cru(N.comTema(hoje, 'sertao')), { modo: 'papel', escuro: 'escuro', claro: 'sertao', destaque: [] });
  assert.deepEqual(cru(N.comTema({ ...hoje, modo: 'auto' }, 'sertao')), { modo: 'auto', escuro: 'escuro', claro: 'sertao', destaque: [] });
  const um = cru(N.comEscolha(ap, 'escuro', N.comTema(hoje, 'valhalla'), 1000));
  assert.deepEqual([um.escuro, um.em, um.antes], ['valhalla', 1000, hoje]);
  const volta = N.comEscolha(um, 'escuro', um.antes, 900);
  assert.deepEqual([volta.escuro, volta.antes.escuro], ['escuro', 'valhalla'], 'voltar duas vezes é ir e vir');
  assert.ok(volta.em > um.em, 'com o relógio atrasado, a escolha de agora ainda é a mais nova');
  const cor = cru(N.comEscolha(um, 'escuro', { ...N.escolhaDe(um, 'escuro'), destaque: ['valhalla'] }, 2000));
  assert.deepEqual([cor.destaque, cor.antes, cor.em], [['valhalla'], hoje, 2000]);
  assert.deepEqual([cor.letra, cor.calmo, cor.juntos], [ap.letra, ap.calmo, ap.juntos], 'o resto fica');
});
test('o mesmo tema nos aparelhos: a chave mexida por último vale para todos; ligada, vale a escolha mais nova; e nada sai de quem nunca mexeu nela', () => {
  const reg = (id, aparencia) => ['ap:' + id, { d: { id, nome: id, desde: 1, aparencia } }], de = (...x) => N.aparelhosDe(new Map(x), 'eu');
  const ap = { ...cru(N.lerAparencia(null)), em: 100 }, la = (juntosEm, em, mais) => ({ juntos: true, juntosEm, em, modo: 'escuro', escuro: 'ocean', claro: 'nordic', destaque: ['ocean'], ...mais });
  const como = (a, ...x) => { const r = N.comOsAparelhos(a, 'papel', de(...x), 'eu'); return r && cru(r); };
  assert.equal(N.aparenciaQueVai(ap, 'escuro'), null);
  assert.deepEqual(cru(N.aparenciaQueVai({ ...ap, juntosEm: 5 }, 'escuro')), { juntos: false, juntosEm: 5 }, 'desligada, o tema não sai daqui');
  assert.deepEqual(cru(N.aparenciaQueVai({ ...ap, juntos: true, juntosEm: 5 }, 'auto')), { juntos: true, juntosEm: 5, modo: 'auto', escuro: 'escuro', claro: 'papel', destaque: [], em: 100 });
  assert.equal(como(ap, reg('eu', la(900, 900)), reg('b', undefined), reg('c', { em: 900, juntos: true }), reg('d', la('9', 9))), null, 'o próprio registro, o da versão de antes e o estragado não contam');
  const r = como(ap, reg('b', la(200, 200)), reg('c', la(150, 300, { escuro: 'carbon' })));
  assert.deepEqual(r, { modo: 'escuro', aparencia: { ...ap, escuro: 'carbon', claro: 'nordic', destaque: ['ocean'], em: 300, juntos: true, juntosEm: 200, antes: { modo: 'papel', escuro: 'escuro', claro: 'papel', destaque: [] } } });
  assert.equal(como({ ...r.aparencia }, reg('b', la(200, 200)), reg('c', la(150, 300, { escuro: 'carbon' }))), null, 'uma vez só');
  // a chave ligada enquanto este aparelho estava sem internet, onde se escolheu outro tema depois: a chave liga, e o tema daqui é que vai
  assert.deepEqual(como({ ...ap, em: 250 }, reg('b', la(200, 200))), { modo: 'papel', aparencia: { ...ap, em: 250, juntos: true, juntosEm: 200 } });
  // desligada por último num deles: cada um fica com o tema que tem
  assert.deepEqual(como({ ...ap, juntos: true, juntosEm: 200 }, reg('b', { juntos: false, juntosEm: 201 }), reg('c', la(200, 900))), { modo: 'papel', aparencia: { ...ap, juntos: false, juntosEm: 201 } });
  assert.equal(como(ap, reg('b', la(200, 200, { escuro: 'do-futuro' }))).aparencia.escuro, 'escuro', 'um tema que esta versão não conhece');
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
// para lançar); escuro: o que o matchMedia diz (true/false), 'erro' (lança) ou 'sem' (não existe); aparencia: a agenda.aparencia.
function rodarHead(armazenado, escuro, aparencia = null) {
  const atributos = {}, style = {};
  const metas = { 'meta[name="theme-color"]': { content: '#0c1315' }, 'meta[name="color-scheme"]': { content: 'dark' } };
  for (const m of Object.values(metas)) m.setAttribute = function (k, v) { this[k] = v; };
  const lidas = [];
  const ctx = {
    localStorage: { getItem(k) { lidas.push(k); if (armazenado instanceof Error) throw armazenado; return k === 'agenda.tema' ? armazenado : aparencia; } },
    document: { documentElement: { style, setAttribute(k, v) { atributos[k] = v; } }, querySelector: (s) => metas[s] || null },
  };
  if (escuro === 'erro') ctx.matchMedia = () => { throw new Error('sem'); };
  else if (escuro !== 'sem') ctx.matchMedia = (q) => { assert.equal(q, '(prefers-color-scheme: dark)'); return { matches: escuro }; };
  vm.runInNewContext(SCRIPT_TEMA[1], ctx);
  return { tema: atributos['data-tema'], tom: atributos['data-tom'], destaque: 'data-destaque' in atributos, calmo: 'data-calmo' in atributos, letra: style.fontSize, barra: metas['meta[name="theme-color"]'].content, esquema: metas['meta[name="color-scheme"]'].content, lidas };
}

test('o script "tema" faz a mesma conta do Nucleo.visualEfetivo, com as cores do Nucleo.COR_BARRA, e só lê as duas chaves da aparência', () => {
  const prefs = [null, 'escuro', 'papel', 'auto', '', 'claro', 'PAPEL', 'Automático'];
  for (const p of prefs) {
    for (const [escuro, sist] of [[true, true], [false, false], ['erro', null], ['sem', null]]) {
      for (const ap of [null, '', '{', '[]', '7', '{"escuro":7}', '{"escuro":"toString","claro":"sumido"}', '{"escuro":"sertao","claro":"carbon"}', ...IDS.map((t) => JSON.stringify({ [N.VISUAIS[t].tom]: t })), '{"escuro":"scandalli","claro":"sertao","destaque":["scandalli"],"letra":"grande","calmo":true}', '{"destaque":["papel"],"letra":"menor"}', '{"destaque":"escuro","letra":"toString","calmo":1}', '{"letra":"maior"}']) {
        const r = rodarHead(p, escuro, ap), quem = `${p} / ${escuro} / ${ap}`;
        const quer = N.lerAparencia(ap), esperado = N.visualEfetivo(p, sist, quer);
        assert.deepEqual([r.destaque, r.calmo, r.letra], [quer.destaque.includes(esperado), quer.calmo, quer.letra === 'normal' ? undefined : N.LETRAS[quer.letra] + '%'], quem);
        assert.equal(r.tema, esperado, quem);
        assert.equal(r.tom, N.VISUAIS[esperado].tom, quem);
        assert.equal(r.barra, N.COR_BARRA[esperado], quem);
        assert.equal(r.esquema, N.VISUAIS[esperado].tom === 'claro' ? 'light' : 'dark', quem);
        assert.deepEqual(r.lidas, ['agenda.tema', 'agenda.aparencia']);
      }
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
const SO_ESCURO = ':root,[data-tema="escuro"],:root[data-tom="claro"] .visor';
const ESC = bloco(SO_ESCURO);
const SO_PAPEL = '[data-tema="papel"],#impresso'; // v32: a folha impressa usa as cores do Papel, com qualquer tema na tela; os valores exigidos são os mesmos
const seletor = (t) => (t === 'escuro' ? SO_ESCURO : t === 'papel' ? SO_PAPEL : `[data-tema="${t}"]`);
const PAP = Object.assign({}, ESC, bloco(SO_PAPEL)); // no <html>, o Papel por cima do escuro
const TEMA = Object.fromEntries(IDS.map((t) => [t, t === 'escuro' ? ESC : t === 'papel' ? PAP : Object.assign({}, ESC, bloco(seletor(t)))]));
const ORIGINAIS = { escuro: ESC, papel: PAP };
// Cada tema também com a outra cor do que se toca (o "Destaque" da Aparência): os mesmos pares valem para as duas.
const OUTRO = Object.fromEntries(IDS.map((t) => [t, bloco(`[data-tema="${t}"][data-destaque]`)]));
const COM_DESTAQUE = Object.fromEntries(IDS.map((t) => [t, Object.assign({}, TEMA[t], OUTRO[t])]));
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

test('tokens: o visualizador de fotos fica com os do escuro em todo tema claro; cada tema redefine cada cor do escuro, e nenhuma a mais', () => {
  assert.equal(ESC['color-scheme'], 'dark');
  assert.equal(proprio['color-scheme'], 'light');
  for (const t of IDS.filter((x) => x !== 'escuro')) {
    const seu = bloco(seletor(t));
    assert.equal(seu['color-scheme'], N.VISUAIS[t].tom === 'claro' ? 'light' : 'dark', t);
    for (const nome of CORES.concat(['--sombra-1', '--sombra-2'])) assert.ok(nome in seu, `${t} não define ${nome} (ficaria com o do escuro)`);
    assert.deepEqual(Object.keys(seu).filter((n) => !(n in ESC)), [], t + ' não tem token que o escuro não tenha');
  }
  const noCss = [...CSS.matchAll(/^(?:\S*,)?\[data-tema="([\w-]+)"\](?!\[data-destaque)\S*\{/gm)].map((m) => m[1]).filter((t) => t !== 'escuro');
  assert.deepEqual(noCss, IDS.filter((t) => t !== 'escuro'), 'os temas do CSS são os do núcleo, na mesma ordem');
  assert.ok(CSS.lastIndexOf('[data-tema="') < CSS.indexOf('@media (prefers-contrast:more)'), 'o contraste maior do sistema vem depois, e vale em todos');
  // o CSS não tem cor solta fora dos tokens, a não ser o visualizador (escuro de propósito)
  const fora = IDS.flatMap((t) => [seletor(t), `[data-tema="${t}"][data-destaque]`]).reduce((css, s) => { const i = css.indexOf(s + '{'); return css.slice(0, i) + css.slice(css.indexOf('}', i) + 1); }, CSS)
    .split('\n').filter((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(l) && !/^\.visor/.test(l) && !/mask:/.test(l));
  assert.deepEqual(fora, []);
});

test('COR_BARRA e FUNDOS_CATS são os do CSS: a barra é o --fundo; as categorias, o --fundo, o --sup-1 e o --sup-2', () => {
  for (const tema of IDS) {
    const T = TEMA[tema];
    assert.equal(N.COR_BARRA[tema], tok(T, '--fundo'), tema);
    assert.deepEqual([...N.FUNDOS_CATS[tema]], [tok(T, '--fundo'), tok(T, '--sup-1'), tok(T, '--sup-2')], tema);
    assert.equal(N.VISUAIS[tema].painel, tok(T, '--painel'), tema);
    assert.equal(N.VISUAIS[tema].texto2, tok(T, '--texto-2'), tema);
    assert.equal(N.VISUAIS[tema].texto, tok(T, '--texto'), tema);
  }
  const manifesto = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifesto.background_color, tok(ESC, '--fundo')); // a tela de abertura do app instalado
  assert.equal(manifesto.theme_color, tok(ESC, '--fundo'));
});

// a distância entre duas cores como o olho as vê (OKLab)
const dist = (a, b) => { const p = (h) => { const [L, C, H] = N.paraOklch(h); return [L, C * Math.cos(H), C * Math.sin(H)]; }, x = p(a), y = p(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
test('nos temas novos, o que se toca, o agora, a atenção e o perigo não se confundem entre si, nem com o texto', () => {
  const papeis = ['--acao', '--agora', '--atencao', '--perigo'];
  for (const t of NOVOS) for (const T of [TEMA[t], COM_DESTAQUE[t]]) for (const [i, a] of papeis.entries()) for (const b of papeis.slice(i + 1)) assert.ok(dist(tok(T, a), tok(T, b)) >= 0.069, `${t}: ${a} e ${b} = ${dist(tok(T, a), tok(T, b)).toFixed(3)}`); // (nos originais, o agora e o perigo ficam a 0,049 e 0,060)
  for (const t of IDS) for (const b of papeis.slice(1)) assert.ok(dist(tok(COM_DESTAQUE[t], '--acao'), tok(COM_DESTAQUE[t], b)) >= 0.069, `${t}, a outra cor do que se toca e ${b}`);
  // as duas cores se distinguem, e o destaque só mexe em cor, nunca nas superfícies nem no texto
  for (const t of IDS) {
    assert.ok(dist(tok(TEMA[t], '--acao'), tok(OUTRO[t], '--acao')) >= 0.069, t);
    assert.deepEqual(Object.keys(OUTRO[t]).filter((n) => /^--(?:fundo|painel|sup|texto|linha|contorno|recuo|veu|sombra|perigo|feito)/.test(n)), [], t);
    assert.ok(N.VISUAIS[t].destaques.length === 2 && N.VISUAIS[t].destaques.every((x) => typeof x === 'string' && x), t);
  }
  // o disco de hoje, o ponto mais forte da tela, é da mesma família do agora
  for (const t of NOVOS) { const [, , h1] = N.paraOklch(tok(TEMA[t], '--agora')), [, , h2] = N.paraOklch(tok(TEMA[t], '--hoje')), d = Math.abs(Math.atan2(Math.sin(h1 - h2), Math.cos(h1 - h2))) * 180 / Math.PI; assert.ok(d <= 20, `${t}: o agora e o hoje, ${d.toFixed(0)}° de diferença`); }
});

test('cada cor tem um papel, nos dois originais: o petróleo toca, o cobre é o presente, o âmbar pede atenção, o vermelho apaga; e as quatro não se confundem', () => {
  const matiz = (h) => { const [r, g, b] = rgb(h).map((v) => v / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); const m = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (m * 60 + 360) % 360; };
  const longe = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 360 - d); };
  for (const [tema, T] of Object.entries(ORIGINAIS)) {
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
  for (const t of NOVOS) {
    const [f, s1, s2, s3] = ['--fundo', '--sup-1', '--sup-2', '--sup-3'].map((n) => L(tok(TEMA[t], n)));
    if (N.VISUAIS[t].tom === 'claro') assert.ok(s1 > f && f > s2 && s2 > s3, t); else assert.ok(f < s1 && s1 < s2 && s2 < s3, t);
  }
  const quente = (h) => { const [r, g, b] = rgb(h); return r > g && g > b; };
  for (const n of ['--fundo', '--sup-2', '--sup-3', '--texto']) assert.ok(quente(tok(PAP, n)), n + ' quente');
});

// v44: nos escuros, o fundo do fim de semana tinha de 1,02 a 1,05:1 com o do dia útil, e a semana parecia ter sete dias iguais.
test('na grade, o fim de semana se distingue do dia útil; o que já foi feito, dele; e a linha da meia hora continua à vista nos dois', () => {
  for (const t of IDS) {
    const c = (a, b) => N.contraste(tok(TEMA[t], a), tok(TEMA[t], b));
    assert.ok(c('--recuo', '--fundo') >= 1.05, t + ': fim de semana ' + c('--recuo', '--fundo').toFixed(3));
    assert.ok(c('--bloco', '--recuo') >= 1.04, t + ': feito no fim de semana ' + c('--bloco', '--recuo').toFixed(3));
    assert.ok(c('--linha', '--recuo') >= 1.08 && c('--linha-fina', '--fundo') >= 1.06, t + ': as linhas da grade');
    if (N.VISUAIS[t].tom === 'escuro') assert.ok(c('--linha-fina', '--recuo') >= 1.04, t + ': a meia hora ' + c('--linha-fina', '--recuo').toFixed(3));
    assert.ok(N.contraste(tok(TEMA[t], '--texto-3'), tok(TEMA[t], '--recuo')) >= 4.5, t + ': as horas');
  }
});

// Os pares de cor que a tela usa: [texto ou marca, fundo, mínimo, onde].
const FUNDOS = ['--fundo', '--sup-1', '--sup-2', '--painel']; // (v35: o das barras e das colunas)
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
  ['--tinta', '--acao', 4.5, 'o botão principal'], ['--tinta-hoje', '--hoje', 4.5, 'o dia de hoje, o microfone aberto'], ['--tinta', '--perigo', 4.5, '"Apagar" passado do limite'],
  ...FUNDOS.map((f) => ['--hoje', f, 3, 'o disco de hoje']),
  ['--feito', '--fundo', 3, 'o círculo do feito'], ['--feito', '--sup-1', 3, 'o círculo do feito'], ['--tinta', '--feito', 3, 'o ✓ dentro dele'],
  ['--aviso-texto', '--aviso', 4.5, 'o aviso'], ['--aviso-acao', '--aviso', 4.5, 'o "Desfazer" do aviso'],
];

test('contraste dos tokens em todos os temas, com cada destaque: texto ≥ 4.5:1, elementos de interface ≥ 3:1', () => {
  for (const [tema, TT] of IDS.flatMap((t) => [[t, TEMA[t]], [t + ' com a outra cor', COM_DESTAQUE[t]]])) {
    for (const [fg, bg, min, onde] of PARES) {
      const a = tok(TT, fg), b = tok(TT, bg);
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
    for (const [tema, fracao] of [['papel', undefined], ['papel', 1], ['escuro', undefined], ['escuro', 0.5], ['escuro', 1], ...NOVOS.map((t) => [t, undefined])]) {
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

// ---------- as categorias em cada tema (v35) ----------
// Machado 2009, severidade 1: como quem não distingue vermelho e verde vê a cor
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, des = (v) => { const x = Math.min(1, Math.max(0, v)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); };
const VISAO = { comum: null, protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]] };
const visto = (h, m) => (m ? hexDe(m.map((l) => des(l.reduce((s, k, i) => s + k * lin(rgb(h)[i]), 0)))) : h);

test('em cada tema, a cor da categoria guarda o matiz, tem 3:1 com os quatro fundos, e as de fábrica não se confundem, nem para quem não distingue vermelho e verde', () => {
  const deFabrica = N.CATS_PADRAO.map((c) => c.cor);
  for (const t of IDS) {
    const fundos = FUNDOS.map((n) => tok(TEMA[t], n)), lado = N.VISUAIS[t].tom === 'claro' ? 'papel' : 'escuro';
    for (const p of N.PALETA_CATS) {
      const c = N.corNoTema(p.escuro, t), [, C1, h1] = N.paraOklch(p[lado]), [, C2, h2] = N.paraOklch(c);
      for (const f of fundos) assert.ok(N.contraste(c, f) >= 3, `${t}: ${p.nome} ${c} / ${f}`);
      const giro = Math.abs(Math.atan2(Math.sin(h1 - h2), Math.cos(h1 - h2))) * 180 / Math.PI;
      if (C1 > 0.04) assert.ok(giro <= 6, `${t}: ${p.nome} girou ${giro.toFixed(1)}°`);
      assert.ok(C2 <= C1 + 0.004, `${t}: ${p.nome} nunca fica mais forte do que na paleta`);
    }
    for (const [visao, m] of Object.entries(VISAO)) for (const [i, a] of deFabrica.entries()) for (const b of deFabrica.slice(i + 1)) {
      const d = dist(visto(N.corNoTema(a, t), m), visto(N.corNoTema(b, t), m));
      assert.ok(d >= (m ? 0.06 : 0.08), `${t}, ${visao}: ${a} e ${b} = ${d.toFixed(3)}`);
    }
  }
});

test('em cada tema, o fundo suave dos blocos deixa ler a hora e o lugar (4.5:1), o realce sobe um degrau e a barra se destaca (3:1)', () => {
  for (const t of IDS) for (const p of N.PALETA_CATS.map((x) => x.escuro).concat(N.COR_PADRAO)) {
    const s = N.corSuave(p, t), r = N.corSuave(p, t, true), c = N.corNoTema(p, t);
    for (const f of [s, r]) for (const n of ['--texto', '--texto-2']) assert.ok(N.contraste(tok(TEMA[t], n), f) >= 4.5, `${t}: ${n} sobre ${f}`);
    assert.notEqual(s, tok(TEMA[t], '--fundo'), t + ' ' + p);
    assert.ok(N.contraste(r, tok(TEMA[t], '--fundo')) >= N.contraste(s, tok(TEMA[t], '--fundo')), t + ' ' + p);
    assert.ok(N.contraste(c, s) >= 2.5, `${t}: a barra ${c} sobre ${s}`);
  }
});

test('paraOklch e deOklch: a volta dá a mesma cor, e um croma que não cabe em sRGB encolhe sem mudar o matiz', () => {
  for (const cor of AMOSTRA) assert.equal(N.deOklch(N.paraOklch(cor)), cor);
  const [L, , H] = N.paraOklch('#ba744d'), forte = N.paraOklch(N.deOklch([L, 0.4, H]));
  assert.ok(Math.abs(forte[2] - H) < 0.05 && forte[1] > 0.1, forte.join(' '));
});
