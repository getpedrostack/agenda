// A segunda leitura (v44): um modelo pequeno, dentro da página, diz sobre o que é a frase que as regras não souberam ler. Ela só escolhe entre as perguntas que o app já sabe responder: nunca marca,
// muda nem apaga; e a pergunta escolhida passa pelas mesmas regras. As frases estão em testes/voz/palpites.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';
import { TAREFAS, LISTAS, CATS, PEDIDOS as PEDIDOS_CONSULTAS } from './voz/consultas.mjs';
import { A, B, ACHADAS, NAO_SABE, PEDIDOS, MUDAM, CONVERSAS } from './voz/palpites.mjs';

const N = carregarNucleo(), AGORA = new Date(2026, 11, 16, 10, 20), op = (x = {}) => ({ tarefas: structuredClone(TAREFAS), listas: structuredClone(LISTAS), cats: CATS, agora: AGORA, palpite: true, ...x });
const SO_RESPONDE = new Set('agenda achar proximo carga compara cabe entre conflitos quantos atrasados planejar tempo saida feriados estado seSair duvida conversa naoSei ajuda'.split(' '));
const DA_TELA = /^(?:atrasados|planejar|duvida|naoSei|conversa|ajuda)$/; // quem escreve a resposta destes é a tela
const resposta = (p) => (DA_TELA.test(p.tipo) ? '' : N.respostaDaPergunta(p, op()).titulo), titulo = (id) => TAREFAS.find((t) => t.id === id).titulo;

test('o modelo vem dentro da página, é pequeno e lê sempre igual', () => {
  const m = /\/\* modelo: início \*\/([\s\S]*?)\/\* modelo: fim \*\//.exec(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
  assert.ok(m, 'os pesos estão na página: nada é baixado para ler uma frase');
  assert.ok(m[1].length < 260_000, 'os pesos têm ' + m[1].length + ' letras');
  const f = 'bora ver a semana que vem', a = N.lerPeloModelo(f, op()), b = N.lerPeloModelo(f, op());
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  assert.ok(Math.abs(a.reduce((s, x) => s + x.p, 0) - 1) < 1e-6, 'as chances somam 1');
  assert.ok(a.every((x, i) => !i || a[i - 1].p >= x.p), 'da maior para a menor');
});
for (const [nome, frases] of [['A', A], ['B', B]]) test('a amostra ' + nome + ' de 26/12, frase por frase', () => {
  for (const [f, tipo, trecho] of frases) { const p = N.entenderPedido(f, op()); assert.equal(p.tipo, tipo, f); assert.ok(resposta(p).includes(trecho), f + ' → ' + resposta(p)); }
});
test('as que a coleta de fora e a comparação com a v43 mostraram lidas errado', () => {
  for (const [f, tipo, trecho] of ACHADAS) { const p = N.entenderPedido(f, op()); assert.equal(p.tipo, tipo, f); const r = tipo === 'compromisso' ? p.titulo : resposta(p); assert.ok(r.includes(trecho), f + ' → ' + r); }
});
test('o que a agenda não sabe, ela diz que não sabe', () => {
  for (const f of NAO_SABE) assert.equal(N.entenderPedido(f, op()).tipo, 'naoSei', f);
});
test('um pedido continua pedido, com a hora, o meio-dia e a duração no lugar', () => {
  for (const [f, tipo, campos] of PEDIDOS) { const p = N.entenderPedido(f, op()); assert.equal(p.tipo, tipo, f); for (const [k, v] of Object.entries(campos)) assert.equal(p[k] === undefined ? null : p[k], v, f + ': ' + k); }
});
test('o que já existe muda, em vez de virar outro', () => {
  for (const [f, tipo, qual, para] of MUDAM) {
    const p = N.entenderPedido(f, op());
    assert.equal(p.tipo, tipo, f); assert.equal(p.itens.map(titulo).join('; '), qual, f);
    if (para) for (const [k, v] of Object.entries(para)) assert.equal((p.mudancas || p.destinos[0])[k], v, f + ': ' + k);
  }
});
test('a conversa lembra do que se falava', () => {
  for (const conversa of CONVERSAS) {
    let contexto = null;
    for (const [f, tipo, trecho] of conversa) {
      const p = N.entenderPedido(f, op({ contexto })), dito = conversa.map((x) => x[0]).join(' / ') + ' · ' + f;
      assert.equal(p.tipo, tipo, dito);
      const r = p.tipo === 'compromisso' ? null : N.respostaDaPergunta(p, op());
      assert.ok((r ? r.titulo : p.titulo).toLowerCase().includes(trecho.toLowerCase()), dito + ' → ' + (r ? r.titulo : p.titulo));
      contexto = N.contextoDe(p, r, AGORA, contexto);
    }
  }
});
test('"marca outra", falando de um compromisso só, é a mesma coisa de novo; "igual" traz a hora também', () => {
  const de = (...falas) => { let contexto = null, p = null; for (const f of falas) { p = N.entenderPedido(f, op({ contexto })); contexto = N.contextoDe(p, p.tipo === 'compromisso' ? null : N.respostaDaPergunta(p, op()), AGORA, contexto); } return [p.tipo, p.titulo, p.data, p.hora || null, p.fim || null]; };
  assert.deepEqual(de('quando é a reunião com o fornecedor', 'marca outra na segunda'), ['compromisso', 'Reunião com fornecedor', '2026-12-21', null, null]);
  assert.deepEqual(de('quando é a reunião com o fornecedor', 'marca mais uma na segunda às dez'), ['compromisso', 'Reunião com fornecedor', '2026-12-21', '10:00', '11:00']);
  assert.deepEqual(de('qual é o próximo ensaio', 'marca outro igual na quarta'), ['compromisso', 'Ensaio do trio', '2026-12-23', '19:30', '20:30']);
  assert.deepEqual(de('qual é o próximo ensaio', 'marca outro igual na quarta às oito da noite'), ['compromisso', 'Ensaio do trio', '2026-12-23', '20:00', '21:00']);
  // falando de vários, ou pedindo outra coisa, não se adivinha qual
  for (const falas of [['o que tenho amanhã', 'marca outro na sexta'], ['quando é a reunião com o fornecedor', 'marca outro compromisso na sexta']]) assert.equal(de(...falas)[1], '', falas.join(' / '));
});
test('a segunda leitura só responde: nenhuma frase passa a marcar, mudar ou apagar por causa dela', () => {
  const frases = [...A, ...B, ...ACHADAS, ...PEDIDOS, ...MUDAM].map((x) => x[0]).concat(NAO_SABE, PEDIDOS_CONSULTAS.map((x) => x[1]));
  for (const f of frases) { const a = N.entenderPedido(f, op({ palpite: false })), b = N.entenderPedido(f, op()); if (JSON.stringify(a) !== JSON.stringify(b)) assert.ok(SO_RESPONDE.has(b.tipo), f + ' → ' + b.tipo); }
});
test('na dúvida ela pergunta: até duas opções, e cada uma é uma pergunta que as regras sabem ler', () => {
  for (const f of ['sexta à noite eu tô livre ou tem ensaio', 'sábado à noite eu tô livre ou tem forró', 'saindo agora eu chego na hora da dentista']) {
    const p = N.entenderPedido(f, op());
    assert.equal(p.tipo, 'duvida', f); assert.ok(p.opcoes.length >= 1 && p.opcoes.length <= 2, f);
    for (const o of p.opcoes) assert.ok(SO_RESPONDE.has(N.entenderPedido(o, op({ palpite: false })).tipo) && N.entenderPedido(o, op({ palpite: false })).tipo !== 'naoSei', f + ' → ' + o);
  }
});
test('os pedidos de marcar das outras provas não viram resposta', () => {
  const frases = new Set(PEDIDOS_CONSULTAS.map((x) => x[1]));
  for (const k of [1, 2, 3, 4, 5, 6]) for (const x of JSON.parse(readFileSync(new URL('./voz/validacao-' + k + '.json', import.meta.url), 'utf8'))) if (/criar|marcar|compromisso/.test(x.tipo || '')) frases.add(x.fala);
  assert.ok(frases.size > 100, 'há pedidos para conferir: ' + frases.size);
  const viraram = [...frases].filter((f) => { const a = N.entenderPedido(f, op({ palpite: false })); return /^(?:compromisso|varios)$/.test(a.tipo) && N.entenderPedido(f, op()).tipo !== a.tipo; });
  assert.deepEqual(viraram, []);
});
test('nenhuma função tem o nome de outra: a de baixo ganharia calada, e a de cima deixaria de existir', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), ui = html.indexOf('<script id="ui">');
  for (const [onde, codigo, recuo] of [['núcleo', html.slice(html.indexOf('<script id="nucleo">'), ui), '  '], ['tela', html.slice(ui), '']]) {
    const vezes = {};
    for (const [, nome] of codigo.matchAll(new RegExp('^' + recuo + '(?:async )?function\\*? ([\\w$]+)', 'gm'))) vezes[nome] = (vezes[nome] || 0) + 1;
    assert.ok(Object.keys(vezes).length > 100, onde);
    assert.deepEqual(Object.keys(vezes).filter((n) => vezes[n] > 1), [], onde);
  }
});
