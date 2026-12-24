// Mede o entendimento da fala contra as listas desta pasta, com uma nota para cada coisa (intenção, título, data, hora, categoria…).
//   node testes/voz/medir.mjs [--detalhe]
// O título é comparado pelo sentido: o gabarito diz os radicais que ele precisa ter e o que não pode sobrar nele, e nunca o texto exato.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carregarNucleo } from '../nucleo.mjs';

export const AGORA = new Date(2027, 2, 9, 10, 0); // terça-feira
export const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'torrefacao', nome: 'Torrefação' }, { id: 'forro', nome: 'Forró' }, { id: 'saude', nome: 'Saúde' }];
export const CONJUNTOS = [1, 2, 3, 4, 5, 6];
const op = () => ({ agora: AGORA, cats: CATS, tarefas: [], listas: [] });
const ler = (nome) => readFileSync(new URL('./' + nome, import.meta.url), 'utf8');
export const lerConjunto = (k) => JSON.parse(ler('validacao-' + k + '.json'));
const plano = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
const seco = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tem = (texto, radicais) => (radicais || []).every((r) => r.split('|').some((x) => seco(texto).includes(seco(x))));
const sobrou = (texto, radicais) => (radicais || []).filter((r) => r.split('|').some((x) => new RegExp('(?<![a-z0-9])' + seco(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(seco(texto))));
const lista = (x) => (Array.isArray(x) ? x : [x]);

// { inteiros, placar: { coisa: [certas, todas] }, falhas: [[caso, coisa, porquê]] }
export function medir(N, casos) {
  const placar = {}, falhas = [], cat = (p) => p.cat || (N.assuntoDe(p.titulo, p.nota, { cats: CATS, tarefas: [], onde: p.onde }) || {}).cat;
  const conta = (k, ok, id, porque) => { placar[k] = placar[k] || [0, 0]; placar[k][1]++; if (ok) placar[k][0]++; else falhas.push([id, k, porque]); return ok; };
  let inteiros = 0;
  for (const c of casos) {
    const antes = falhas.length;
    if (c.tipo === 'criar') medirPedido(c); else medirResposta(c);
    if (falhas.length === antes) inteiros++;
  }
  return { inteiros, placar, falhas };

  function medirPedido(c) {
    const p = plano(N.entenderPedido(c.fala, op())), itens = p.tipo === 'varios' ? p.pedidos : p.tipo === 'compromisso' ? [p] : [], quer = c.compromissos;
    if (!conta('intenção', itens.length === quer.length, c.id, p.tipo + ' ' + itens.length + ' ≠ ' + quer.length)) { for (const k of ['título', 'data', 'hora', 'categoria']) quer.forEach(() => conta(k, false, c.id, 'não separou')); return; }
    quer.forEach((q, i) => {
      const x = itens[i], tudo = [x.titulo, x.nota, x.onde, (x.itens || []).join(' ')].join(' · '), palavras = x.titulo.split(/\s+/).filter(Boolean).length, s = sobrou(x.titulo, q.titulo_nao_pode);
      conta('título', tem(x.titulo, q.titulo_precisa) && !s.length && palavras <= 8, c.id, '“' + x.titulo + '” ≠ “' + q.titulo_ref + '”' + (s.length ? ' (sobrou ' + s + ')' : ''));
      conta('data', (q.data || [null]).includes(x.data || null), c.id, x.data + ' ≠ ' + q.data);
      conta('hora', (q.hora || [null]).includes(x.hora || null), c.id, x.hora + ' ≠ ' + q.hora);
      if (q.fim) conta('término', q.fim.includes(x.fim || null), c.id, x.fim + ' ≠ ' + q.fim);
      conta('categoria', q.categoria.includes(cat(x)), c.id, cat(x) + ' ≠ ' + q.categoria + ' · ' + x.titulo);
      if (q.local_precisa && q.local_precisa.length) conta('lugar', tem([x.onde, x.titulo].join(' '), q.local_precisa), c.id, '“' + (x.onde || '') + '” ≠ ' + q.local_precisa);
      if (q.notas_precisam && q.notas_precisam.length) conta('informação guardada', tem(tudo, q.notas_precisam), c.id, '“' + tudo + '” sem ' + q.notas_precisam);
      if (q.repete) conta('repetição', !!x.rep && (x.rep.tipo === q.repete.tipo || (q.repete.tipo === 'quinzena' && x.rep.tipo === 'semana2')) && (!q.repete.dias || String((x.rep.dias || [new Date(x.data + 'T12:00').getDay()]).slice().sort()) === String(q.repete.dias.slice().sort())), c.id, JSON.stringify(x.rep) + ' ≠ ' + JSON.stringify(q.repete));
      else conta('não inventou repetição', !x.rep, c.id, JSON.stringify(x.rep));
      if (q.aviso_min !== undefined && q.aviso_min !== null) conta('aviso', x.aviso === q.aviso_min, c.id, x.aviso + ' ≠ ' + q.aviso_min);
    });
  }
  function medirResposta(c) {
    const r = c.rascunho, x = plano(N.lerResposta(c.fala, Object.assign(op(), { etapa: 'confirmacao', rascunho: r }))), mud = x.mudancas || {};
    conta('resposta: ' + c.intencao, x.tipo === c.intencao, c.id, x.tipo + ' ≠ ' + c.intencao + ' · ' + c.fala);
    conta('resposta nunca vira outro compromisso', x.tipo !== 'outro', c.id, x.tipo + ' · ' + c.fala);
    if (c.intencao !== 'corrigir') return;
    const q = c.mudancas, fica = (k) => (mud[k] === undefined ? r[k] : mud[k]), erros = [];
    for (const k of ['data', 'hora', 'cat', 'fim']) if (q[k] !== undefined && q[k] !== null && !lista(q[k]).includes(mud[k])) erros.push(k + ' ' + mud[k] + ' ≠ ' + q[k]);
    if (q.titulo_precisa && !tem(fica('titulo'), q.titulo_precisa)) erros.push('título ' + fica('titulo'));
    if (q.onde_precisa && !tem(fica('onde'), q.onde_precisa)) erros.push('onde ' + fica('onde'));
    if (q.nota_precisa && !tem([fica('titulo'), fica('nota'), fica('onde')].join(' '), q.nota_precisa)) erros.push('nota ' + fica('nota'));
    if (q.aviso_min !== undefined && q.aviso_min !== null && mud.aviso !== q.aviso_min) erros.push('aviso ' + mud.aviso);
    const pedidas = new Set(Object.keys(q).map((k) => ({ titulo_precisa: 'titulo', onde_precisa: 'onde', nota_precisa: 'nota', aviso_min: 'aviso' }[k] || k)));
    if (pedidas.has('nota')) pedidas.add('titulo');
    if (pedidas.has('titulo')) pedidas.add('nota');
    const amais = Object.keys(mud).filter((k) => !pedidas.has(k) && k !== 'periodo' && !(k === 'fim' && mud[k] === null) && r[k] !== mud[k]);
    conta('correção: o que era para mudar', !erros.length, c.id, erros.join('; ') + ' · ' + c.fala);
    conta('correção: só o que era para mudar', !amais.length, c.id, 'mudou também ' + amais + ' · ' + c.fala);
  }
}

// As respostas soltas (respostas.txt): [{ fala, esperado, veio, certa }].
const contem = (a, b) => Object.keys(a).every((k) => (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? b[k] && contem(a[k], b[k]) : JSON.stringify(a[k]) === JSON.stringify(b[k] === undefined ? null : b[k])));
export function medirRespostas(N) {
  let ultimo = '';
  return ler('respostas.txt').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
    const [ra, et, fala, esperado] = l.split('>>').map((s) => s.trim()), k = (ra === '"' ? ultimo : ra).split('|').map((s) => s.trim()), [etapa, campo, ops] = et.split(':');
    ultimo = k.join('|');
    const rascunho = Object.assign({ titulo: k[0], data: k[1] || null, hora: k[2] || null, cat: k[3] || 'pessoal', onde: k[4] || '', nota: k[5] || '' }, k[6] ? { fim: k[6] } : {}, k[7] ? { vago: { de: k[7].split('~')[0], ate: k[7].split('~')[1], rotulo: 'semana que vem' } } : {});
    const veio = plano(N.lerResposta(fala, Object.assign(op(), { etapa, campo, opcoes: (ops || '').split(',').filter(Boolean).map((o) => o.replace('h', ':')), rascunho })));
    return { fala, esperado, veio, certa: esperado[0] === '{' ? contem(JSON.parse(esperado), veio) : veio.tipo === esperado };
  });
}

// As conversas inteiras (conversas.txt), só com o núcleo: o pedido, as respostas, e o que ficou marcado no fim.
export function medirConversas(N) {
  const cat = (p) => (p.cat ? { cat: p.cat, certeza: 'alta' } : N.assuntoDe(p.titulo, p.nota, { cats: CATS, tarefas: [], onde: p.onde }));
  const conversa = (falas) => {
    let ps = null, perg = null, fim = '', marcados = [];
    const pergunta = () => { perg = N.proximaPergunta(ps, { agora: AGORA, catDe: (p) => { const c = cat(p); return { nome: CATS.find((x) => x.id === c.cat).nome, palpite: c.certeza === 'baixa' }; } }); };
    for (const f of falas) {
      if (fim) { marcados.push({ titulo: 'falou depois do fim' }); break; }
      if (!ps) { const p = N.entenderPedido(f, op()); if (/^(?:compromisso|varios)$/.test(p.tipo)) { ps = p.pedidos || [p]; pergunta(); } continue; }
      const c = Object.assign(op(), { etapa: perg.etapa, campo: perg.campo, opcoes: perg.opcoes, rascunho: ps[perg.i || 0], rascunhos: ps }), todos = ps.length > 1 && perg.etapa === 'confirmacao';
      const r = todos ? N.lerRespostaDeVarios(f, c) : N.lerResposta(f, c), i = r.i !== undefined ? r.i : perg.i || 0;
      if (r.tipo === 'confirmar') { marcados = ps; fim = 'marcado'; } else if (r.tipo === 'cancelar') fim = 'cancelado';
      else if (r.tipo === 'corrigir' || r.tipo === 'completar') {
        ps = ps.map((p, k) => ((r.i === undefined && todos) || k === i ? N.aplicarMudancas(p, r.mudancas, AGORA) : p));
        pergunta();
        if (r.confirmar && perg.etapa === 'confirmacao') { marcados = ps; fim = 'marcado'; }
      } else if (r.tipo === 'outro') { ps = ps.concat(r.pedido.pedidos || [r.pedido]); pergunta(); }
      else if (r.tipo === 'tirar') { ps = ps.filter((x, k) => k !== r.i); pergunta(); } else if (r.tipo === 'so') { ps = [ps[r.i]]; pergunta(); }
      else if (r.tipo === 'rejeitar') perg = { etapa: 'mudar', i: 0 }; else if (r.tipo === 'perguntar') perg = { etapa: 'campo', campo: r.campo === 'dia' ? 'data' : r.campo, i: 0, opcoes: [] };
    }
    return plano(marcados.map((p) => Object.assign({}, p, { cat: cat(p).cat })));
  };
  return ler('conversas.txt').split(/\n(?=# )/).map((bloco) => {
    const ls = bloco.split(/\r?\n/).filter((l) => l.trim()), falas = ls.filter((l) => l.startsWith('> ')).map((l) => l.slice(2)), esperado = (ls.find((l) => l.startsWith('= ')) || '').slice(2);
    const veio = falas.length ? conversa(falas) : [], e = esperado === 'nada' ? [] : JSON.parse(esperado || '[]');
    return { nome: ls[0].slice(2), falas, esperado, veio, certa: e.length === veio.length && e.every((x, i) => contem(x, veio[i])) };
  }).filter((x) => x.falas.length);
}

export const tabela = (placar) => Object.entries(placar).map(([k, [a, b]]) => k.padEnd(40) + String(a).padStart(4) + '/' + String(b).padEnd(4) + String(Math.floor(100 * a / b)).padStart(4) + '%').join('\n');
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const N = carregarNucleo(), soma = {}, detalhe = process.argv.includes('--detalhe');
  for (const k of CONJUNTOS) {
    const casos = lerConjunto(k), r = medir(N, casos);
    console.log('validacao-' + k + ': ' + r.inteiros + ' de ' + casos.length + ' casos inteiros certos');
    for (const [q, [a, b]] of Object.entries(r.placar)) { soma[q] = soma[q] || [0, 0]; soma[q][0] += a; soma[q][1] += b; }
    if (detalhe) r.falhas.forEach((f) => console.log('  ✗ ' + f.join(' | ')));
  }
  console.log('\n' + tabela(soma));
  for (const [nome, xs] of [['respostas', medirRespostas(N)], ['conversas', medirConversas(N)]]) { console.log(nome.padEnd(40) + String(xs.filter((x) => x.certa).length).padStart(4) + '/' + xs.length); if (detalhe) xs.filter((x) => !x.certa).forEach((x) => console.log('  ✗ ' + JSON.stringify(x))); }
}
