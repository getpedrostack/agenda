// Treina o modelo do secretário com os moldes de frases.mjs e grava os pesos no index.html, entre "modelo: início" e "modelo: fim".
//   node modelo/treinar.mjs            treina, mede e grava
//   node modelo/treinar.mjs medir      treina e mede, sem gravar
// É uma regressão logística com várias saídas: cada ficha da frase (uma palavra, um par, um salto de uma palavra) tem um peso para cada assunto. As fichas saem das mesmas funções que o app
// usa (pistasDaFrase e fichasDoModelo), e o sorteio é sempre o mesmo: treinar de novo, sem mudar os moldes, dá os mesmos pesos.
import { readFileSync, writeFileSync } from 'node:fs';
import { carregarNucleo } from '../testes/nucleo.mjs';
let semente = 20261226;
Math.random = () => { semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const { PERGUNTAS, PEDIDOS, ENCHE, ANTES_DE, DEPOIS_DE, AGENDA } = await import('./frases.mjs');
const N = carregarNucleo(), so = process.argv[2] === 'medir', um = (l) => l[Math.floor(Math.random() * l.length)];
const dobrar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---- um molde vira uma frase ----
function sortear(molde) {
  let i = 0;
  const ate = (fim) => {
    const ops = [[]];
    while (i < molde.length && !fim.includes(molde[i])) {
      const c = molde[i];
      if (c === '(') { i++; ops[ops.length - 1].push(ate(')')); i++; }
      else if (c === '[') { i++; const x = ate(']'); i++; if (Math.random() < 0.45) ops[ops.length - 1].push(x); }
      else if (c === '|') { i++; ops.push([]); }
      else if (c === '{') { const f = molde.indexOf('}', i), e = ENCHE[molde.slice(i + 1, f)]; if (!e) throw new Error('sem ' + molde.slice(i, f + 1)); const v = e(); ops[ops.length - 1].push(sortear(um(typeof v === 'string' ? v.split('|') : v))); i = f + 1; }
      else { ops[ops.length - 1].push(c); i++; }
    }
    return um(ops).join('');
  };
  return ate('').replace(/\s+/g, ' ').trim();
}
const AFINS = 'da|do|de|o|a|os|as|que|e|eu|pra|para|na|no|um|uma|meu|minha|ai'.split('|');
function frase(molde, pergunta) {
  let t = sortear(molde);
  if (Math.random() < 0.35) t = um(ANTES_DE) + ' ' + t;
  if (Math.random() < 0.25) t += ' ' + um(DEPOIS_DE);
  if (Math.random() < 0.15) { const w = t.split(' '), k = Math.floor(Math.random() * w.length); if (w.length > 3 && AFINS.includes(w[k])) { w.splice(k, 1); t = w.join(' '); } }
  t = t.replace(/\s+/g, ' ').trim();
  return pergunta && Math.random() < 0.15 ? t + '?' : t;
}

// ---- as amostras ----
const CLASSES = [...Object.keys(PERGUNTAS), ...Object.keys(PEDIDOS)], POR_MOLDE = { criar: 330, ordem: 220, fora: 95, conversa: 60 };
const palavras = new Set(); // as dos moldes; as que só aparecem no que os preenche (nomes, afazeres) são "um nome qualquer"
for (const l of [...Object.values(PERGUNTAS), ...Object.values(PEDIDOS)].flat()) for (const w of dobrar(l.replace(/\{[a-z]+\}/g, ' ')).match(/[a-z][a-z0-9'-]*/g) || []) palavras.add(w);
for (const w of [...ANTES_DE, ...DEPOIS_DE].join(' ').match(/[a-z][a-z0-9'-]*/g)) palavras.add(w);
const op = { tarefas: AGENDA, agora: new Date('2026-12-16T10:20:00') }, dic = { palavras }, amostras = [], vistas = new Set();
for (const [c, moldes] of [...Object.entries(PERGUNTAS), ...Object.entries(PEDIDOS)]) {
  const ehPergunta = c in PERGUNTAS, quantas = (m) => POR_MOLDE[c] || Math.max(70, Math.round(1100 / moldes.length), Math.min(220, 9 * m.split('|').length)); // mais escolhas no molde, mais frases dele
  for (const m of moldes) for (let k = 0, n = quantas(m); k < n; k++) { const t = frase(m, ehPergunta); if (vistas.has(c + t)) continue; vistas.add(c + t); amostras.push({ t, c: CLASSES.indexOf(c), f: N.fichasDoModelo(N.pistasDaFrase(t, op), dic) }); }
}
const conta = new Map();
for (const a of amostras) for (const f of a.f) conta.set(f, (conta.get(f) || 0) + 1);

// ---- o treino ----
function treinar(fichas, dados, voltas) {
  const id = new Map(fichas.map((f, i) => [f, i])), C = CLASSES.length, W = new Float32Array(fichas.length * C), G = new Float32Array(fichas.length * C).fill(1e-6), B = new Float32Array(C), GB = new Float32Array(C).fill(1e-6), p = new Float64Array(C);
  const xs = dados.map((a) => ({ c: a.c, x: a.f.map((f) => id.get(f)).filter((i) => i !== undefined) })), porClasse = new Float64Array(C);
  for (const a of xs) porClasse[a.c]++;
  const peso = CLASSES.map((c, i) => (c === 'criar' ? 2.5 : 1) * Math.sqrt(1300 / Math.max(1, porClasse[i])));
  for (let v = 0; v < voltas; v++) {
    for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; }
    for (const { c, x: todas } of xs) {
      const x = todas.filter(() => Math.random() > 0.12); // esquece umas fichas a cada vez: nenhuma palavra decide sozinha
      const n = 1 / Math.sqrt(x.length || 1);
      p.set(B); for (const i of x) for (let k = 0; k < C; k++) p[k] += W[i * C + k] * n;
      let mx = -1e9, s = 0; for (let k = 0; k < C; k++) mx = Math.max(mx, p[k]); for (let k = 0; k < C; k++) s += p[k] = Math.exp(p[k] - mx);
      for (let k = 0; k < C; k++) {
        const alvo = k === c ? 0.94 : 0.06 / (C - 1), g = (p[k] / s - alvo) * peso[c]; // 0,94: nunca certeza inteira
        GB[k] += g * g; B[k] -= 0.12 * g / Math.sqrt(GB[k]);
        const gn = g * n; for (const i of x) { const j = i * C + k, gj = gn + 2e-5 * W[j]; G[j] += gj * gj; W[j] -= 0.12 * gj / Math.sqrt(G[j]); }
      }
    }
  }
  return { fichas, id, W, B };
}
const prever = ({ id, W, B }, f, passo = 0) => {
  const C = CLASSES.length, x = f.map((y) => id.get(y)).filter((i) => i !== undefined), n = 1 / Math.sqrt(x.length || 1), p = Array.from(B);
  for (const i of x) for (let k = 0; k < C; k++) p[k] += (passo ? Math.round(W[i * C + k] / passo) * passo : W[i * C + k]) * n;
  const mx = Math.max(...p), e = p.map((y) => Math.exp(y - mx)), s = e.reduce((a, b) => a + b, 0);
  return e.map((y) => y / s);
};
const topo = (p) => p.indexOf(Math.max(...p));
// moldes inteiros de fora: mede o que ele tira de um jeito de falar que não viu
const FORA = 0.12, moldesDe = new Map();
const comeco = Date.now();
{
  // uma medida honesta por dentro: treina sem 12% dos moldes e lê só frases deles
  const sorte = new Map(), deQual = [];
  let k = 0;
  for (const [c, moldes] of [...Object.entries(PERGUNTAS), ...Object.entries(PEDIDOS)]) for (const m of moldes) sorte.set(c + m, Math.random() < FORA && moldes.length > 5);
  const am = [];
  for (const [c, moldes] of [...Object.entries(PERGUNTAS), ...Object.entries(PEDIDOS)]) for (const m of moldes) for (let j = 0; j < 40; j++) { const t = frase(m, c in PERGUNTAS); am.push({ t, c: CLASSES.indexOf(c), fora: sorte.get(c + m), f: N.fichasDoModelo(N.pistasDaFrase(t, op), dic) }); }
  const mod = treinar([...conta].filter(([, n]) => n >= 4).map(([f]) => f), am.filter((a) => !a.fora), 6), novos = am.filter((a) => a.fora), pergs = Object.keys(PERGUNTAS).filter((c) => c !== 'conversa').map((c) => CLASSES.indexOf(c));
  let certo = 0, tipo = 0; const erros = {};
  for (const a of novos) { const p = prever(mod, a.f), t = topo(p); if (t === a.c) certo++; else { const e = CLASSES[a.c] + '→' + CLASSES[t]; erros[e] = (erros[e] || 0) + 1; } if (pergs.includes(t) === pergs.includes(a.c)) tipo++; }
  console.log('moldes nunca vistos: ' + novos.length + ' frases, o assunto certo em ' + (100 * certo / novos.length).toFixed(1) + '%, pergunta ou pedido em ' + (100 * tipo / novos.length).toFixed(1) + '%');
  console.log('  erros mais comuns: ' + Object.entries(erros).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([e, n]) => e + ' ' + n).join(', '));
}
// todos os moldes; depois só as fichas que mais pesam, e de novo. Toda palavra dos moldes fica: sem ela, "bobeira" viraria um nome qualquer, e nome qualquer puxa para um compromisso novo
let fichas = [...conta].filter(([, n]) => n >= 5).map(([f]) => f);
let mod = treinar(fichas, amostras, 4);
const LIMITE = Number(process.env.FICHAS) || 3600, C = CLASSES.length;
fichas = fichas.map((f, i) => { let s = 0; for (let k = 0; k < C; k++) s += mod.W[i * C + k] ** 2; return [f, (f.includes(' ') ? 0 : 1e9) + s * Math.sqrt(conta.get(f))]; }).sort((a, b) => b[1] - a[1]).slice(0, LIMITE).map(([f]) => f);
mod = treinar(fichas, amostras, 9);
let mx = 0; for (const w of mod.W) mx = Math.max(mx, Math.abs(w));
const passo = mx / 127;
let bom = 0; for (const a of amostras) if (topo(prever(mod, a.f, passo)) === a.c) bom++;
console.log(amostras.length + ' frases, ' + conta.size + ' fichas vistas, ' + fichas.length + ' guardadas; nas do treino, o assunto certo em ' + (100 * bom / amostras.length).toFixed(1) + '% (' + Math.round((Date.now() - comeco) / 1000) + ' s)');
// ---- guardar ----
const bytes = Buffer.alloc(fichas.length * C); for (let i = 0; i < bytes.length; i++) bytes.writeInt8(Math.max(-127, Math.min(127, Math.round(mod.W[i] / passo))), i);
const usadas = [...palavras].filter((w) => fichas.includes(w));
const texto = JSON.stringify({ classes: CLASSES, palavras: usadas.join(' '), fichas: fichas.join('|'), passo: Number(passo.toPrecision(6)), vies: Array.from(mod.B, (x) => Number(x.toFixed(4))), pesos: bytes.toString('base64') });
console.log('tamanho: ' + Math.round(texto.length / 1024) + ' KB (' + usadas.length + ' palavras)');
const pagina = new URL('../index.html', import.meta.url), html = readFileSync(pagina, 'utf8'), RE = /\/\* modelo: início \*\/[\s\S]*?\/\* modelo: fim \*\//;
if (!RE.test(html)) throw new Error('o lugar do modelo não está no index.html');
if (!so) { writeFileSync(pagina, html.replace(RE, () => '/* modelo: início */ ' + texto.replace(/<\//g, '<\\/') + ' /* modelo: fim */')); console.log('gravado no index.html'); }
