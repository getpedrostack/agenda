import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// O sistema de desenho (DESIGN_SYSTEM.md), travado: tudo o que a tela mede vem dos tokens do começo do <style>. Um valor solto
// (um 13px, um canto de 10, uma cor nova, um "+" escrito com letra) faz este teste falhar, e a mensagem diz onde. Para uma
// necessidade nova de verdade: criar o token, documentar, e só então usar.
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = HTML.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
const UI = HTML.match(/<script id="ui">([\s\S]*?)<\/script>/)[1];
const CORPO = HTML.slice(HTML.indexOf('<body>'), HTML.indexOf('<script id="nucleo">'));

// as regras: [seletor, [[propriedade, valor], …]], sem os blocos de tokens (:root) e sem os @
const REGRAS = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, sel, corpo]) => [sel.trim().replace(/\s+/g, ' '), corpo.split(';').filter((d) => d.includes(':')).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()])])
  .filter(([sel]) => !/^:root|^@(property|font-face)/.test(sel));
const TOKENS = {};
for (const m of CSS.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!(m[1] in TOKENS)) TOKENS[m[1]] = m[2].trim();
// o desenho miúdo (o ✓, o ×, o anel do agora, os pontos) é geometria de ícone: não segue a régua do espaço
const desenho = (sel) => sel.split(',').every((s) => /::(before|after)$| i$|>i$|^\d+%$/.test(s.trim()));
// os pedaços de um valor separados por vírgula, sem cortar dentro dos parênteses
const partes = (v) => { const out = ['']; let n = 0; for (const c of v) { if (c === '(') n++; if (c === ')') n--; if (c === ',' && n === 0) out.push(''); else out[out.length - 1] += c; } return out.map((x) => x.trim()); };
const px = (v) => [...v.matchAll(/(?<![\w.-])(-?\d*\.?\d+)px/g)].map((m) => Number(m[1]));
const achar = (props, ruim) => REGRAS.flatMap(([sel, ds]) => ds.filter(([p, v]) => props.test(p) && ruim(v, sel)).map(([p, v]) => `${sel} { ${p}: ${v} }`));

test('as escalas: espaço em múltiplos de 4, poucos cantos, 7 tamanhos de letra, 3 pesos, linhas em múltiplos de 4', () => {
  const esp = Object.entries(TOKENS).filter(([n]) => /^--e\d+$/.test(n)).map(([, v]) => parseFloat(v)).sort((a, b) => a - b);
  assert.deepEqual(esp, [2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64]); // o 2 é só o fio de ar entre o título e a linha de baixo
  const cantos = Object.entries(TOKENS).filter(([n]) => /^--r\d$/.test(n)).map(([, v]) => parseFloat(v));
  assert.deepEqual(cantos, [2, 4, 8, 12, 16, 24]);
  const tipos = Object.entries(TOKENS).filter(([n, v]) => /^--t-/.test(n) && /rem/.test(v)).map(([n, v]) => { const m = /^(\d+) ([\d.]+)rem\/([\d.]+)rem var\(--fonte\)$/.exec(v); assert.ok(m, n + ': ' + v); return { n, peso: +m[1], tam: m[2] * 16, linha: m[3] * 16 }; });
  assert.deepEqual([...new Set(tipos.map((t) => t.tam))].sort((a, b) => a - b), [12, 13, 15, 16, 17, 22, 28]);
  assert.deepEqual([...new Set(tipos.map((t) => t.peso))].sort(), [400, 500, 600]);
  for (const t of tipos) { assert.equal(t.linha % 4, 0, t.n); assert.ok(t.linha / t.tam >= 1.14, t.n); }
  for (const n of ['--toque', '--botao', '--linha-alta']) assert.ok(parseFloat(TOKENS[n]) >= 44, n);
});

test('letra: só pelos tokens --t-* (o peso, quando muda, é um dos 3); nenhuma família, tamanho ou caixa-alta soltos', () => {
  assert.deepEqual(achar(/^font$/, (v) => !/^(var\(--t-[\w-]+\)|inherit)$/.test(v)), []);
  assert.deepEqual(achar(/^font-(size|family|stretch|style)$/, (v) => v !== '0'), []); // (0: só o ícone, nas abas da tela muito estreita)
  assert.deepEqual(achar(/^font-weight$/, (v) => !/^(400|500|600)$/.test(v)), []);
  assert.deepEqual(achar(/^text-transform$/, () => true), []);
  assert.deepEqual(achar(/^letter-spacing$/, (v) => !/^(0|var\(--junto\))$/.test(v)), []);
  const usados = new Set([...CSS.matchAll(/font:var\((--t-[\w-]+)\)/g)].map((m) => m[1]));
  for (const t of usados) assert.ok(t in TOKENS, t + ' não existe');
  for (const t of Object.keys(TOKENS)) if (/^--t-/.test(t)) assert.ok(usados.has(t), t + ' não é usado');
});

test('espaço: margens, recuos e vãos vêm da régua (o encosto óptico dos ícones também é token)', () => {
  assert.deepEqual(achar(/^(padding|margin|gap|row-gap|column-gap)(-|$)/, (v, sel) => !desenho(sel) && px(v).some((n) => n !== 0)), []);
});

test('cantos, camadas, sombras e tempos: só pelos tokens', () => {
  assert.deepEqual(achar(/^border(-\w+)*-radius$/, (v) => !/^(0|inherit|var\(--r[0-5c]\))( (0|var\(--r[0-5c]\)))*$/.test(v)), []);
  assert.deepEqual(achar(/^z-index$/, (v) => !/^(1|var\(--z-[\w-]+\))$/.test(v)), []);
  // uma sombra é um token de elevação; o resto são anéis (sem desfoque)
  assert.deepEqual(achar(/^box-shadow$/, (v) => v !== 'none' && !/^var\(--sombra-[12]\)$/.test(v) && !partes(v).every((s) => /^(inset )?(var\(--barra\)|-?\d+(px)?) -?\d+(px)? 0( (\d+px|var\(--traco\)))? /.test(s))), []);
  assert.deepEqual(achar(/^transition$/, (v) => /(?<![\w.-])\.?\d+m?s/.test(v.replace(/\b0s\b/g, ''))), []);
  assert.deepEqual(achar(/^text-shadow$/, () => true), []);
});

test('todo token usado existe, e todo token da escala é usado', () => {
  // postos pelo script, por elemento: a cor da categoria, o andamento, e o lugar de cada bloco na grade de horas da semana
  const doScript = new Set(['--c', '--c-esm', '--p', '--alt', '--n', '--h', '--de', '--dura', '--cabe', '--faixa', '--faixas', '--linhas', '--hora-h', '--sem', '--preso',
    // v33, a grade do computador: os tons da categoria (Nucleo.corSuave), quantos dias, o lugar de cada bloco (Nucleo.disporBlocos) e o período de costume
    '--c-suave', '--c-realce', '--dias', '--x', '--rx', '--l', '--rl', '--real', '--uso-de', '--uso-ate',
    '--f', // v35, a Rotina: a parte de uma barra que foi marcada como feita
    '--c-dia', // v50, o ano no computador: o fundo de um dia, na cor da categoria (Nucleo.corDoDia)
    '--y', '--agora-em', // v47, a forma do tempo: a hora de cada bloco no mapa da semana, e a de agora no fio do dia
    '--pula']); // v36, o caminho até o compromisso: quanto depois da hora de sair começa o trecho livre dele (Nucleo.caminhoLivre)
  for (const m of CSS.matchAll(/var\((--[\w-]+)/g)) assert.ok(m[1] in TOKENS || doScript.has(m[1]), m[1] + ' não existe');
  const lidoPeloScript = (t) => UI.includes("px('" + t + "')"); // as medidas da grade de horas, que o script lê para dividir a tela
  for (const t of Object.keys(TOKENS)) assert.ok(CSS.includes('var(' + t + ')') || CSS.includes('var(' + t + ',') || lidoPeloScript(t) || /^--e\d+$/.test(t), t + ' não é usado'); // (a régua do espaço fica inteira)
});

test('ícones: uma família só, no alto do <body>; a tela só pede os que existem, e nenhum sobra', () => {
  const existem = [...CORPO.matchAll(/<symbol id="i-([\w]+)" viewBox="0 0 24 24">/g)].map((m) => m[1]);
  assert.equal(new Set(existem).size, existem.length);
  const pedidos = new Set([...CORPO.matchAll(/href="#i-(\w+)"/g)].map((m) => m[1]));
  for (const nome of existem) if (new RegExp("['\"]" + nome + "['\"]").test(UI)) pedidos.add(nome);
  for (const m of UI.matchAll(/icone\('(\w+)'/g)) assert.ok(existem.includes(m[1]), 'ícone ' + m[1] + ' não existe');
  assert.deepEqual(existem.filter((n) => !pedidos.has(n)), [], 'sobram');
  // nenhum desenho solto: fora dos símbolos, um <svg> só aponta para eles
  const fora = CORPO.replace(/<svg hidden[\s\S]*?<\/svg>/, '');
  for (const m of fora.matchAll(/<svg[^>]*>([\s\S]*?)<\/svg>/g)) assert.match(m[1], /^<use href="#i-\w+"\/>$/);
});

test('nenhum símbolo escrito com letra no lugar de um ícone ("+", "×", "‹", "›", "✓", "↑"), nem emoji', () => {
  assert.doesNotMatch(UI, /el\('(?:button|i|span)', '[^']*', '[+×✕✗‹›←→↑↓✓✔•]'\)/);
  for (const m of CORPO.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)) assert.doesNotMatch(m[1].replace(/<[^>]+>/g, ''), /^\s*[+×✕‹›←→↑↓✓✔]\s*$/, m[0].slice(0, 80));
  assert.doesNotMatch(UI.replace(/\/\/.*$/gm, ''), /\p{Extended_Pictographic}(?<![✓✔↑↓←→])/u);
});

test('toda folha tem o fechar no mesmo canto, e todo botão só de ícone tem nome', () => {
  const folhas = [...CORPO.matchAll(/<div class="folha-topo" id="([\w-]+)">([\s\S]*?)<\/div>(?=\s*\n)/g)];
  assert.equal(folhas.length, 8); // a sétima é a Rotina (v35); a oitava, o Planejar (v36)
  for (const [, id, dentro] of folhas) assert.match(dentro, /<button type="button" class="bt-ic" (?:data-fecha|id="aj-fechar") aria-label="Fechar">/, id);
  for (const m of CORPO.matchAll(/<button([^>]*)>\s*<svg[^>]*><use[^>]*\/><\/svg>\s*<\/button>/g)) assert.match(m[1], /aria-label="/, m[0].slice(0, 90));
});

test('o sistema está documentado: DESIGN_SYSTEM.md existe e cita cada token e cada componente', () => {
  const doc = new URL('../DESIGN_SYSTEM.md', import.meta.url);
  assert.ok(existsSync(doc), 'falta o DESIGN_SYSTEM.md');
  const texto = readFileSync(doc, 'utf8');
  const faltam = Object.keys(TOKENS).filter((t) => !/^--(c|c-esm|p|alt)$/.test(t) && !texto.includes('`' + t + '`'));
  assert.deepEqual(faltam, [], 'tokens sem documentação');
});

test('foco do teclado: quem rola com algo preso por cima tem scroll-padding, e a folga da linha é do botão', () => {
  const de = (sel, prop) => REGRAS.filter(([s]) => s === sel).flatMap(([, ds]) => ds.filter(([p]) => p === prop).map(([, v]) => v));
  for (const sel of ['.corpo', '#lista-corpo']) assert.ok(de(sel, 'scroll-padding').length, sel + ' sem scroll-padding');
  for (const sel of ['.task', '.mini']) for (const v of de(sel, 'padding')) assert.match(v, /^0( var\(--sangra\) 0 0)?$/, sel + ': ' + v);
  for (const sel of ['.task .abrir', '.mini .abrir']) assert.ok(de(sel, 'padding').length, sel + ' sem folga para o anel');
});

test('o título não anda de uma aba para a outra: no computador e nos iPads, a leitura começa na margem da Semana e do Mês', () => {
  // v26: com a coluna de leitura centrada, o título e as horas pulavam 151 px em 1366, 428 em 1920 e 25 no iPad de 834.
  const mesa = CSS.slice(CSS.indexOf('@media (min-width:1024px),(min-width:640px) and (min-height:360px) and (hover:hover) and (pointer:fine){\n  #app{')); // v33: o computador é também a janela estreita com mouse; a exigência é a mesma
  assert.match(mesa, /\.corpo:is\(\[data-vista="linha"\],\[data-vista="listas"\]\)\{--m-esq:var\(--margem\);/);
  assert.doesNotMatch(mesa, /\.top:has\([^{]*data-vista="linha"/);
  assert.match(CSS, /@media \(min-width:768px\)\{:root\{--margem:32px\}\}/);
  for (const largura of [768, 820, 834]) assert.ok((largura - parseFloat(TOKENS['--med-leitura'])) / 2 <= 32, `${largura}: a leitura começaria depois da margem`);
});

test('teclado do celular aberto: a página encolhe, e o campo em que se escreve volta à vista', () => {
  assert.match(HTML, /<meta name="viewport"[^>]*interactive-widget=resizes-content/, 'sem isto o teclado cobre a folha em vez de encolher a página');
  assert.ok(REGRAS.some(([s, ds]) => s === '.folha-campos' && ds.some(([p]) => p === 'scroll-padding-block')), 'o anel do campo fica cortado na borda de quem rola');
  assert.match(UI.match(/function acompanharTeclado\(\) \{[\s\S]*?\n\}/)[0], /requestAnimationFrame\(\(\) => campo\.scrollIntoView\(\{ block: 'nearest' \}\)\)/);
});

test('Semana em horas: sem término dito, o nome desce no espaço livre; com o mouse ou o teclado, todo nome aparece inteiro', () => {
  const livre = REGRAS.find(([s]) => s === '.bloco.sem-fim:not(.curto)');
  assert.ok(livre && /var\(--cabe\)/.test(livre[1].find(([p]) => p === 'height')[1]), 'o bloco sem término não cresce, ou cresce por cima do de baixo');
  // v26: o seletor ganhou o ":not(.sem-abrir)", porque o Esc recolhe o bloco aberto (WCAG 1.4.13); a exigência é a mesma
  // v31: e o ".na-ficha", porque com o cartão do compromisso ao lado o nome inteiro está nele, e o bloco aberto entraria por baixo do cartão
  const aberto = REGRAS.find(([s]) => s === '.horas .bloco.bloco.bloco:is(:hover,:focus-within):not(.sem-abrir,.na-ficha) .ti');
  assert.ok(!REGRAS.some(([s]) => /\.bloco\.bloco\.bloco/.test(s) && !/:not\(\.sem-abrir,\.na-ficha\)/.test(s)), 'uma parte do bloco continuaria aberta depois do Esc, ou debaixo do cartão');
  assert.ok(aberto && aberto[1].some(([p, v]) => p === 'line-clamp' && v === 'none') && aberto[1].some(([p, v]) => p === 'white-space' && v === 'normal'));
  assert.match(UI, /document\.fonts\.addEventListener\('loadingdone', medirGrade\)/, 'com a letra chegando depois, um nome no limite da linha ficaria cortado');
  // v27: o rótulo do alto da régua fica abaixo da linha dele, e não no meio; a conta que os supunha todos no meio abria a semana com ele cortado
  assert.match(UI.match(/function mostrarAgoraNaGrade\(\) \{[\s\S]*?\n\}/)[0], /'\.regua-horas span:not\(\.ag\)'\)\]\.map\(\(e\) => e\.getBoundingClientRect\(\)\)/, 'a semana pode abrir com o primeiro rótulo de hora cortado');
});

test('letra muito grande: o modo empilhado vale para a tela estreita (o zoom do Android) e para a letra que cresce sozinha', () => {
  assert.ok(REGRAS.some(([s, ds]) => s === '#app' && ds.some(([p, v]) => p === 'container' && v === 'app/inline-size')));
  const modo = CSS.match(/@container app \(\(max-width:299px\) or \(max-width:23ch\)\)\{([\s\S]*?)\n\}/);
  assert.ok(modo, 'o modo empilhado perdeu uma das duas condições');
  for (const sel of ['.task .t', '.task .ti', '.mini .ti', '.li-and', '.top-titulo']) assert.ok(modo[1].includes(sel), 'o modo empilhado esqueceu ' + sel);
  assert.ok(!/\.tabs button\{[^}]*font-size:0/.test(CSS), 'as abas nunca perdem o nome');
  // um título enorme rola dentro da folha: as ações nunca saem da tela
  assert.ok(REGRAS.some(([s, ds]) => s === '#ficha h2' && ds.some(([p, v]) => p === 'max-height' && v === '40dvh') && ds.some(([p, v]) => p === 'overflow-y' && v === 'auto')));
  assert.ok(REGRAS.some(([s, ds]) => s === '.folha' && ds.some(([p, v]) => p === 'container' && v === 'painel/inline-size')));
});

test('o que se escolhe aparece inteiro: a data em que a repetição termina e o nome da categoria não acabam em "…"', () => {
  // (22/12/2026: "Toda semana (qua) · até 31/0…" não dizia até quando)
  const valor = REGRAS.filter(([s]) => s === '.rep-txt>:last-child').flatMap(([, ds]) => ds);
  assert.ok(valor.length && !valor.some(([p, v]) => p === 'text-overflow' || p === 'overflow' || (p === 'white-space' && v === 'nowrap')));
  const linha = UI.match(/function desenharRepete\(\) \{[\s\S]*?\n\}/)[0];
  assert.ok(linha.includes("'rep-fim'") && REGRAS.some(([s, ds]) => s === '.rep-fim' && ds.some(([p, v]) => p === 'display' && v === 'block')), 'o término tem uma linha só dele');
  assert.ok(REGRAS.some(([s, ds]) => s === '.grade-2 .cn' && ds.some(([p, v]) => p === 'white-space' && v === 'normal')));
  const grande = CSS.match(/@container folha \(\(max-width:266px\) or \(max-width:22ch\)\)\{([\s\S]*?)\n\}/)[1];
  for (const sel of ['.rep-txt', '.cats', '.fa-conf-cats', '.st']) assert.ok(grande.includes(sel), 'com a letra grande, ' + sel);
});

test('calendários com letra grande ou tela estreita: o círculo de um dia não cobre o número vizinho, e os pontos de dois dias não se emendam', () => {
  // (22/12/2026: com a letra em 200%, o círculo do 20 media 44 px mais o anel numa casa de 41, e o "21" perdia o começo)
  assert.match(CSS, /\.cell \.dn,\.cal-dias \.n\{[^}]*;width:min\(100% - var\(--e1\),max\(28px,2ch \+ 10px\)\);min-height:0;aspect-ratio:1;/, 'o disco para na largura da casa, e continua redondo');
  assert.ok(CSS.includes('@media (max-width:347px){.pts{gap:var(--e0)}}'), 'casa estreita: os pontos do mesmo dia mais juntos');
  const dois = CSS.match(/@media \(max-width:239px\)\{(.*)\}\n/)[1];
  assert.ok(dois.includes('.pts>:nth-child(n+3){display:none}') && dois.includes('i:nth-child(2):not(:last-child){border-radius:0;background:var(--mais);box-shadow:none}'), 'com lugar para dois, três ou mais são o primeiro e o "+"');
});

test('compromisso não salvo, com letra grande: o "Recuperar" desce em vez de cobrir o texto', () => {
  // (22/12/2026: em 200%, "compromissos" passava por baixo do botão; nenhuma conferência olhava texto sobre texto)
  assert.match(CSS, /\.guardado\{display:flex;flex-wrap:wrap;/, 'a linha pode quebrar');
  assert.match(CSS, /\.guardado p\{flex:1;min-width:min-content;/, 'e quebra quando a palavra mais comprida não cabe ao lado');
});

test('listas: editar não esconde o "Adicionar item", e tudo o que o app sugere tem o × dela', () => {
  // (22/12/2026: na edição não dava para incluir, e as palavras prontas não saíam de jeito nenhum)
  for (const [sel, ds] of REGRAS) if (/\.editando/.test(sel)) assert.ok(!(/\.li-add/.test(sel) && ds.some(([p]) => p === 'display' || p === 'visibility')), sel);
  const pinta = UI.slice(UI.indexOf('function desenharSugestoes('), UI.indexOf('function tirarSugestoes('));
  assert.ok(pinta.includes("'Não sugerir mais '") && pinta.includes("'Tirar todas'"), 'o × de cada uma e o "Tirar todas"');
  const quem = [...UI.matchAll(/Nucleo\.sugerir(?:Itens|Nomes)\(/g)].map((m) => UI.lastIndexOf('\nfunction ', m.index)).map((i) => /function (\w+)/.exec(UI.slice(i))[1]);
  assert.deepEqual([...new Set(quem)].sort(), ['desenharNomes', 'desenharSugestoesLista'], 'sugestão de lista só pelo componente que tem o ×');
  assert.ok(/semSugerir/.test(UI) && UI.includes("'Trazer de volta '"), 'e o caminho de volta');
  const titulo = UI.match(/function elSugestao\(s\) \{[\s\S]*?\n\}/)[0]; // a do título do compromisso também se apaga
  assert.ok(titulo.includes("'Não sugerir mais '") && titulo.includes('tirarSugestoes('));
});

test('listas: a ordem se muda com o dedo, com um toque e com o teclado, e a alça tem o tamanho de um dedo', () => {
  // arrastar nunca é o único caminho (WCAG 2.5.7): o toque leva para o começo, as setas levam um passo
  const alca = UI.match(/function elAlcaDoItem\(l, i, grupo\) \{[\s\S]*?\n\}/)[0];
  for (const x of ["'click'", "'ArrowUp'", "'ArrowDown'", 'comDesfazerLista(', 'arrastarItem(', "'aria-label'"]) assert.ok(alca.includes(x), x);
  const ds = new Map(REGRAS.find(([sel]) => sel === '.li-alca')[1]);
  assert.equal(ds.get('width'), 'var(--toque)');
  assert.equal(ds.get('min-height'), 'var(--toque)');
  assert.equal(ds.get('touch-action'), 'none', 'sem isto, arrastar a alça rolaria a folha');
});
