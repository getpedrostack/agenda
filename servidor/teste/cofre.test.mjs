// Testes do cofre (a sincronização entre aparelhos). Rode com: node --test servidor/teste/*.test.mjs
//
// O Durable Object é imitado com o SQLite do Node: as mesmas consultas, a mesma transação. O runtime de verdade
// (workerd) é conferido à parte, com `wrangler dev`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { Cofre } from '../worker.js';
import { ArmazemFalso } from './armazem.mjs';

const BASE = 'https://agenda-avisos.exemplo.workers.dev';
const ORIGEM = 'https://getpedrostack.github.io';
const CONVITE = 'convite_de-teste_0123456789AB';
const MIN = 60 * 1000;
const DIA = 24 * 60 * MIN;
const AGORA = Date.UTC(2026, 11, 22, 15, 0, 0);

const hex = (bytes) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString('hex');
const b64 = (texto) => Buffer.from(texto).toString('base64url');
const sha = async (texto) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))).toString('hex');
const nome = (n) => String(n).padStart(22, '0');

class EspacoFalso {
  constructor() {
    this.objetos = new Map();
    this.pedidos = 0;
    this.fora = false;
  }
  idFromName(n) {
    return n;
  }
  get(id) {
    if (!this.objetos.has(id)) {
      const storage = new ArmazemFalso();
      this.objetos.set(id, { storage, objeto: new Cofre({ storage }, {}) });
    }
    return {
      fetch: async (url, init) => {
        this.pedidos++;
        if (this.fora) throw new Error('Exceeded allowed duration in Durable Objects free tier.');
        return this.objetos.get(id).objeto.fetch(new Request(url, init));
      },
    };
  }
}

class KVFalso {
  constructor() {
    this.mapa = new Map();
    this.puts = [];
  }
  async get(k) {
    return this.mapa.has(k) ? this.mapa.get(k) : null;
  }
  async put(k, v) {
    this.puts.push(k);
    this.mapa.set(k, v);
  }
  async delete(k) {
    this.mapa.delete(k);
  }
}

const VAPID = await (async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publica = Buffer.from(await crypto.subtle.exportKey('raw', par.publicKey)).toString('base64url');
  return { publica, privada: JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey)) };
})();
const novoEnv = () => ({ AVISOS: new KVFalso(), COFRES: new EspacoFalso(), CONVITE, VAPID_PUBLICA: VAPID.publica, VAPID_PRIVADA: VAPID.privada });

function relogio(t, agora = AGORA) {
  const real = Date.now;
  const r = { agora };
  Date.now = () => r.agora;
  const erro = console.error;
  console.error = () => {};
  t.after(() => {
    Date.now = real;
    console.error = erro;
  });
  return r;
}

async function chamar(env, metodo, caminho, corpo) {
  const pendentes = [];
  const pedido = new Request(BASE + caminho, {
    method: metodo,
    headers: { origin: ORIGEM, 'content-type': 'application/json' },
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
  const r = await worker.fetch(pedido, env, { waitUntil: (p) => pendentes.push(p) });
  await Promise.all(pendentes);
  return { status: r.status, ...(await r.json()) };
}

const novoAparelho = () => ({ dispositivo: hex(16), chave: hex(32) });
const novoCofre = () => ({ cofre: hex(16), acesso: hex(32) });
const assinatura = () => {
  const p = crypto.getRandomValues(new Uint8Array(65));
  p[0] = 4;
  return {
    endpoint: 'https://fcm.googleapis.com/fcm/send/' + hex(12),
    keys: { p256dh: Buffer.from(p).toString('base64url'), auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') },
  };
};
async function comCofre() {
  const env = novoEnv();
  const k = novoCofre();
  assert.equal((await chamar(env, 'POST', '/v1/cofre', { ...novoAparelho(), ...k, convite: CONVITE })).status, 200);
  const sinc = (desde, mudancas = []) => chamar(env, 'POST', '/v1/cofre/sinc', { ...k, desde, mudancas });
  return { env, k, sinc };
}

test('abrir um cofre: só aparelho liberado (convite, marca ou registro de avisos), e repetir não estraga', async (t) => {
  relogio(t);
  const env = novoEnv();
  const a = novoAparelho();
  const k = novoCofre();

  const semNada = await chamar(env, 'POST', '/v1/cofre', { ...a, ...k });
  assert.deepEqual([semNada.status, semNada.erro], [403, 'convite']);
  assert.equal(env.COFRES.objetos.size, 0);

  assert.deepEqual(await chamar(env, 'POST', '/v1/cofre', { ...a, ...k, convite: CONVITE }), { status: 200, ok: true });
  assert.equal(await env.AVISOS.get('a:' + a.dispositivo), await sha(a.chave));

  // de novo, agora só com a marca: a resposta da primeira pode ter se perdido no caminho
  assert.equal((await chamar(env, 'POST', '/v1/cofre', { ...a, ...k })).status, 200);
  // o mesmo nome com outro acesso não toma o cofre
  assert.deepEqual((await chamar(env, 'POST', '/v1/cofre', { ...a, ...k, acesso: hex(32) })).erro, 'acesso');

  // quem recebe avisos desde antes das marcas: basta o registro
  const b = novoAparelho();
  await env.AVISOS.put('d:' + b.dispositivo, JSON.stringify({ chaveHash: await sha(b.chave), endpoint: 'https://fcm.googleapis.com/x', horarios: [], criadoEm: 1, atualizadoEm: 1 }));
  assert.equal((await chamar(env, 'POST', '/v1/cofre', { ...b, ...novoCofre() })).status, 200);
  assert.equal((await chamar(env, 'POST', '/v1/cofre', { ...b, chave: hex(32), ...novoCofre() })).erro, 'chave');
});

test('o acesso nunca fica guardado como veio, e sem ele nada abre', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  const { storage } = env.COFRES.objetos.get(k.cofre);
  const linha = storage.sql.exec('SELECT * FROM cofre').toArray()[0];
  assert.equal(linha.acesso, await sha(k.acesso));
  assert.ok(!JSON.stringify(linha).includes(k.acesso));

  await sinc(0, [{ n: nome(1), v: 0, c: b64('um') }]);
  for (const [metodo, rota, extra] of [
    ['POST', '/v1/cofre/sinc', { desde: 0, mudancas: [] }],
    ['POST', '/v1/cofre/codigo', { caixa: hex(16), corpo: b64('x') }],
    ['POST', '/v1/cofre/espelho', { dispositivo: hex(16) }],
    ['DELETE', '/v1/cofre', {}],
  ]) {
    const r = await chamar(env, metodo, rota, { ...k, acesso: hex(32), ...extra });
    assert.deepEqual([r.status, r.erro], [403, 'acesso'], rota);
    const outro = await chamar(env, metodo, rota, { ...novoCofre(), ...extra });
    assert.deepEqual([outro.status, outro.erro], [404, 'sem_cofre'], rota);
  }
  assert.equal((await sinc(0)).mudancas.length, 1);
});

test('sincronizar: cada um manda o que mudou e recebe o dos outros, numa ida', async (t) => {
  relogio(t);
  const { sinc } = await comCofre();
  const a = await sinc(0, [{ n: nome(1), v: 0, c: b64('um') }, { n: nome(2), v: 0, c: b64('dois') }]);
  assert.deepEqual(a, { status: 200, ok: true, seq: 2, mais: false, aceitas: [[nome(1), 1], [nome(2), 2]], mudancas: [] });

  const b = await sinc(0, [{ n: nome(3), v: 0, c: b64('três') }]);
  assert.equal(b.seq, 3);
  assert.deepEqual(b.aceitas, [[nome(3), 3]]);
  assert.deepEqual(b.mudancas, [{ n: nome(1), v: 1, c: b64('um') }, { n: nome(2), v: 2, c: b64('dois') }]);

  const a2 = await sinc(a.seq);
  assert.deepEqual(a2.mudancas, [{ n: nome(3), v: 3, c: b64('três') }]);
  assert.deepEqual((await sinc(3)).mudancas, []);
});

test('mudança dos dois lados: quem chega depois não sobrescreve, recebe a versão que ficou e manda de novo', async (t) => {
  relogio(t);
  const { sinc } = await comCofre();
  await sinc(0, [{ n: nome(1), v: 0, c: b64('base') }]);
  assert.deepEqual((await sinc(1, [{ n: nome(1), v: 1, c: b64('do celular') }])).aceitas, [[nome(1), 2]]);

  const perdeu = await sinc(1, [{ n: nome(1), v: 1, c: b64('do computador') }]);
  assert.deepEqual(perdeu.aceitas, []);
  assert.deepEqual(perdeu.mudancas, [{ n: nome(1), v: 2, c: b64('do celular') }]);

  const junta = await sinc(perdeu.seq, [{ n: nome(1), v: 2, c: b64('os dois') }]);
  assert.deepEqual(junta.aceitas, [[nome(1), 3]]);
  assert.deepEqual((await sinc(2)).mudancas, [{ n: nome(1), v: 3, c: b64('os dois') }]);
  // a mesma ida repetida (a resposta se perdeu): não duplica, e devolve a versão que já está lá
  const repetida = await sinc(perdeu.seq, [{ n: nome(1), v: 2, c: b64('os dois') }]);
  assert.deepEqual([repetida.aceitas, repetida.mudancas], [[], [{ n: nome(1), v: 3, c: b64('os dois') }]]);
});

test('muita coisa sai em páginas, sem pular nem repetir', async (t) => {
  relogio(t);
  const { sinc } = await comCofre();
  const corpo = 'x'.repeat(200 * 1024);
  for (let i = 1; i <= 7; i++) await sinc(i - 1, [{ n: nome(i), v: 0, c: corpo }]);
  const vistos = [];
  let desde = 0;
  let idas = 0;
  for (;;) {
    const r = await sinc(desde);
    vistos.push(...r.mudancas.map((m) => m.v));
    idas++;
    desde = r.seq;
    if (!r.mais) break;
  }
  assert.deepEqual(vistos, [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(idas > 1, 'idas: ' + idas);

  // pelo número de registros também
  const { sinc: outra } = await comCofre();
  for (let l = 0; l < 3; l++) await outra(0, Array.from({ length: 300 }, (_, i) => ({ n: nome(l * 300 + i), v: 0, c: 'YQ' })));
  const p1 = await outra(0);
  assert.deepEqual([p1.mais, p1.mudancas.length, p1.seq], [true, 500, 500]);
  const p2 = await outra(p1.seq);
  assert.deepEqual([p2.mais, p2.mudancas.length, p2.seq], [false, 400, 900]);
});

test('pedido malformado é recusado inteiro, sem gravar nada', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  const boa = { n: nome(1), v: 0, c: 'YQ' };
  for (const [desde, mudancas] of [
    [-1, []], [1.5, []], ['0', []], [null, []],
    [0, null], [0, {}], [0, [null]],
    [0, [boa, { ...boa, n: 'curto' }]], [0, [boa, { ...boa, n: nome(2), v: -1 }]], [0, [boa, { ...boa, n: nome(2), c: '' }]],
    [0, [boa, { ...boa, n: nome(2), c: 'com espaço' }]], [0, [boa, { ...boa, n: nome(2), c: 'x'.repeat(300 * 1024 + 1) }]],
    [0, Array.from({ length: 401 }, (_, i) => ({ ...boa, n: nome(i) }))],
  ]) {
    const r = await sinc(desde, mudancas);
    assert.deepEqual([r.status, r.erro], [400, 'invalido'], JSON.stringify([desde, mudancas]).slice(0, 80));
  }
  assert.equal((await sinc(0)).seq, 0);
  assert.equal((await chamar(env, 'POST', '/v1/cofre/sinc', { ...k, cofre: 'x', desde: 0, mudancas: [] })).status, 400);
  assert.equal((await chamar(env, 'POST', '/v1/cofre/sinc', JSON.stringify({ ...k, desde: 0, mudancas: [], sobra: 'x'.repeat(1024 * 1024) }))).status, 413);
});

test('cofre cheio recusa gravação nova, e a leitura continua', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  await sinc(0, [{ n: nome(1), v: 0, c: 'YQ' }]);
  env.COFRES.objetos.get(k.cofre).storage.tamanho = 1201 * 1024 * 1024;
  const r = await sinc(1, [{ n: nome(2), v: 0, c: 'YQ' }]);
  assert.deepEqual([r.status, r.erro], [507, 'cheio']);
  assert.equal((await sinc(0)).mudancas.length, 1);
});

// ---- as fotos ----
const bytesAoAcaso = (n) => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536)); return b; };
// Como o navegador manda: com o tamanho dito. Sem ele (dizTamanho: false), o servidor conta os bytes enquanto chegam.
async function mandarFoto(env, k, n, bytes, dizTamanho = true) {
  const body = Buffer.concat([Buffer.from(k.cofre + k.acesso + n), bytes]);
  const headers = { origin: ORIGEM, 'content-type': 'application/octet-stream', ...(dizTamanho ? { 'content-length': String(body.length) } : {}) };
  const r = await worker.fetch(new Request(BASE + '/v1/cofre/foto', { method: 'PUT', headers, body }), env, { waitUntil() {} });
  return { status: r.status, ...(await r.json()) };
}
const pedirFoto = (env, k, n) => worker.fetch(new Request(BASE + '/v1/cofre/foto', {
  method: 'POST', headers: { origin: ORIGEM, 'content-type': 'application/json' }, body: JSON.stringify({ ...k, nome: n }),
}), env, { waitUntil() {} });
const listarFotos = (env, k, mais = {}) => chamar(env, 'POST', '/v1/cofre/fotos', { ...k, ...mais });

test('uma foto vai e volta byte a byte, inclusive a que ocupa mais de um pedaço, e anda com o seq', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  assert.deepEqual(await listarFotos(env, k), { status: 200, ok: true, seq: 0, fotos: [] });
  await sinc(0, [{ n: nome(1), v: 0, c: 'YQ' }]);
  const tamanhos = [1, 400 * 1024, 1024 * 1024, 1024 * 1024 + 1, 3 * 1024 * 1024 + 7], fotos = tamanhos.map(bytesAoAcaso);
  for (const [i, f] of fotos.entries()) assert.deepEqual(await mandarFoto(env, k, nome(10 + i), f, i !== 1), { status: 200, ok: true, seq: 2 + i }); // uma delas sem o tamanho dito
  for (const [i, f] of fotos.entries()) {
    const r = await pedirFoto(env, k, nome(10 + i));
    assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('access-control-allow-origin'), r.headers.get('cache-control')], [200, 'application/octet-stream', ORIGEM, 'no-store']);
    assert.equal(Buffer.compare(Buffer.from(await r.arrayBuffer()), Buffer.from(f)), 0, 'tamanho ' + f.length);
  }
  assert.deepEqual((await listarFotos(env, k)).fotos.sort(), fotos.map((_, i) => nome(10 + i)));
  // quem só pergunta pelos compromissos (inclusive o app antigo) não recebe foto nenhuma: só vê que o número andou
  assert.deepEqual(await sinc(1), { status: 200, ok: true, seq: 6, mais: false, aceitas: [], mudancas: [] });
  // e os compromissos continuam a partir daí
  assert.deepEqual((await sinc(6, [{ n: nome(1), v: 1, c: 'Yg' }])).aceitas, [[nome(1), 7]]);
});

test('a mesma foto mandada de novo não duplica, não troca e não gasta nada', async (t) => {
  relogio(t);
  const { env, k } = await comCofre();
  await mandarFoto(env, k, nome(1), Buffer.from('a primeira'));
  assert.deepEqual(await mandarFoto(env, k, nome(1), Buffer.from('outra coisa')), { status: 200, ok: true, seq: 1 });
  assert.equal(await (await pedirFoto(env, k, nome(1))).text(), 'a primeira');
  assert.deepEqual((await listarFotos(env, k)).fotos, [nome(1)]);
});

test('tirar fotos: só com o cofre como o aparelho leu; quem está atrasado não tira a que outro pôs', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  await mandarFoto(env, k, nome(1), bytesAoAcaso(2 * 1024 * 1024));
  await mandarFoto(env, k, nome(2), Buffer.from('b'));
  await sinc(0, [{ n: nome(9), v: 0, c: 'YQ' }]); // seq 3: um compromisso mudou depois
  for (const seq of [2, 4, undefined, '3']) assert.deepEqual(await listarFotos(env, k, { seq, apagar: [nome(1)] }), { status: 200, ok: true, seq: 3, fotos: [nome(1), nome(2)] });
  assert.deepEqual(await listarFotos(env, k, { seq: 3, apagar: [nome(1), nome(7)] }), { status: 200, ok: true, seq: 4, fotos: [nome(2)] });
  assert.equal((await pedirFoto(env, k, nome(1))).status, 404);
  // sem nada a tirar, o número não anda: os aparelhos não ficam se acordando
  assert.equal((await listarFotos(env, k, { seq: 4, apagar: [nome(1)] })).seq, 4);
  assert.equal((await mandarFoto(env, k, nome(1), Buffer.from('voltou'))).seq, 5, 'a que saiu pode voltar (um Desfazer)');
});

test('foto: sem a prova de acesso nada entra nem sai, e pedido malformado não grava', async (t) => {
  relogio(t);
  const { env, k } = await comCofre();
  await mandarFoto(env, k, nome(1), Buffer.from('x'));
  const alheio = { ...k, acesso: hex(32) };
  assert.deepEqual(await mandarFoto(env, alheio, nome(2), Buffer.from('x')), { status: 403, ok: false, erro: 'acesso' });
  assert.equal((await pedirFoto(env, alheio, nome(1))).status, 403);
  assert.equal((await listarFotos(env, alheio, { seq: 1, apagar: [nome(1)] })).status, 403);
  assert.equal((await mandarFoto(env, novoCofre(), nome(2), Buffer.from('x'))).erro, 'sem_cofre');
  assert.equal((await pedirFoto(env, k, nome(2))).status, 404);
  for (const n of ['curto', nome(1).slice(1) + '/', '../'.padEnd(22, 'a')]) assert.equal((await pedirFoto(env, k, n)).status, 400, n);
  assert.equal((await mandarFoto(env, k, nome(1).slice(1) + ' ', Buffer.from('x'))).status, 400);
  assert.equal((await mandarFoto(env, k, nome(3), Buffer.alloc(0))).status, 400, 'vazia');
  assert.equal((await mandarFoto(env, { cofre: 'x', acesso: '' }, '', Buffer.alloc(0))).status, 400, 'só o começo');
  for (const apagar of [null, 'x', [nome(1), 'curto'], Array.from({ length: 501 }, (_, i) => nome(i))]) assert.equal((await listarFotos(env, k, { seq: 1, apagar })).status, 400);
  assert.equal((await mandarFoto(env, k, nome(3), bytesAoAcaso(8 * 1024 * 1024 + 1))).status, 413);
  assert.deepEqual((await listarFotos(env, k)).fotos, [nome(1)]);
});

test('o espaço das fotos acaba antes do da agenda: a foto nova é recusada, e os compromissos continuam indo', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  await mandarFoto(env, k, nome(1), Buffer.from('x'));
  env.COFRES.objetos.get(k.cofre).storage.tamanho = 1000 * 1024 * 1024;
  assert.deepEqual(await mandarFoto(env, k, nome(2), Buffer.from('y')), { status: 507, ok: false, erro: 'cheio' });
  assert.equal((await sinc(1, [{ n: nome(5), v: 0, c: 'YQ' }])).aceitas.length, 1);
  assert.equal(await (await pedirFoto(env, k, nome(1))).text(), 'x');
});

test('apagar o cofre leva as fotos', async (t) => {
  relogio(t);
  const { env, k } = await comCofre();
  await mandarFoto(env, k, nome(1), Buffer.from('x'));
  assert.equal((await chamar(env, 'DELETE', '/v1/cofre', k)).status, 200);
  assert.equal((await pedirFoto(env, k, nome(1))).status, 404);
  assert.deepEqual(env.COFRES.objetos.get(k.cofre).storage.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table'").toArray(), []);
});

test('o código: guardado por quem é da agenda, entregue uma vez, por 10 minutos', async (t) => {
  const r = relogio(t);
  const { env, k } = await comCofre();
  const caixa = hex(16);
  const guardar = (c = caixa) => chamar(env, 'POST', '/v1/cofre/codigo', { ...k, caixa: c, corpo: b64('segredo trancado') });
  const entrar = (c = caixa) => chamar(env, 'POST', '/v1/cofre/entrar', { caixa: c });

  assert.deepEqual(await guardar(), { status: 200, ok: true, ate: AGORA + 10 * MIN });
  assert.equal(env.COFRES.objetos.get('caixa:' + caixa).storage.alarme, AGORA + 10 * MIN);
  assert.equal((await guardar()).erro, 'ocupado');
  assert.equal((await entrar(hex(16))).erro, 'codigo');
  assert.deepEqual(await entrar(), { status: 200, ok: true, corpo: b64('segredo trancado') });
  assert.deepEqual([(await entrar()).status, (await entrar()).erro], [404, 'codigo']);

  const outra = hex(16);
  await guardar(outra);
  r.agora += 10 * MIN;
  assert.equal((await entrar(outra)).erro, 'codigo');

  // ninguém buscou: o alarme limpa sozinho, e só a caixa
  const terceira = hex(16);
  await guardar(terceira);
  const { objeto, storage } = env.COFRES.objetos.get('caixa:' + terceira);
  await objeto.alarm();
  assert.equal(storage.sql.exec("SELECT count(*) AS n FROM sqlite_master").toArray()[0].n, 0);
  await env.COFRES.objetos.get(k.cofre).objeto.alarm();
  assert.equal((await chamar(env, 'POST', '/v1/cofre/sinc', { ...k, desde: 0, mudancas: [] })).status, 200);
  assert.equal((await entrar('../x')).status, 400);
});

test('apagar o cofre: some tudo, e quem tenta sincronizar fica sabendo', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  await sinc(0, [{ n: nome(1), v: 0, c: 'YQ' }]);
  assert.deepEqual(await chamar(env, 'DELETE', '/v1/cofre', k), { status: 200, ok: true });
  assert.deepEqual([(await sinc(1)).status, (await sinc(1)).erro], [404, 'sem_cofre']);
  assert.equal(env.COFRES.objetos.get(k.cofre).storage.sql.exec("SELECT count(*) AS n FROM sqlite_master").toArray()[0].n, 0);
});

test('avisos ligados ao cofre: o outro aparelho entra sem convite, e o app antigo não perde a ligação', async (t) => {
  const r = relogio(t);
  const { env, k } = await comCofre();
  const pc = novoAparelho();
  const put = (a, extra = {}) => chamar(env, 'PUT', '/v1/dispositivo', { ...a, horarios: [], ...extra });

  assert.equal((await put(pc, { assinatura: assinatura() })).erro, 'convite');
  assert.equal((await put(pc, { assinatura: assinatura(), cofre: { ...k, acesso: hex(32) } })).erro, 'convite');
  const entrou = await put(pc, { assinatura: assinatura(), cofre: k });
  assert.deepEqual([entrou.status, entrou.ligado], [200, true]);
  assert.equal(await env.AVISOS.get('a:' + pc.dispositivo), await sha(pc.chave));
  const registro = () => JSON.parse(env.AVISOS.mapa.get('d:' + pc.dispositivo));
  assert.equal(registro().cofre, await sha(k.cofre));
  assert.ok(!JSON.stringify(registro()).includes(k.cofre));

  // sem o campo, fica; com o mesmo cofre, nem pergunta de novo; null desliga
  r.agora += MIN;
  const semCampo = await put(pc, { horarios: [AGORA + DIA] });
  assert.equal('ligado' in semCampo, false);
  assert.equal(registro().cofre, await sha(k.cofre));
  const antes = env.COFRES.pedidos;
  assert.equal((await put(pc, { cofre: k })).ligado, true);
  assert.equal(env.COFRES.pedidos, antes);
  assert.equal((await put(pc, { cofre: null })).ligado, false);
  assert.equal('cofre' in registro(), false);

  // o cofre fora do ar não derruba os avisos
  env.COFRES.fora = true;
  const fora = await put(pc, { cofre: k, horarios: [AGORA + DIA] });
  assert.deepEqual([fora.status, fora.ligado, fora.total], [200, false, 1]);
});

test('um aparelho avisa no outro: horários em o:, o conteúdo trancado no cofre, e o endereço de push intocado', async (t) => {
  const r = relogio(t);
  const { env, k } = await comCofre();
  const celular = novoAparelho();
  const sub = assinatura();
  await chamar(env, 'PUT', '/v1/dispositivo', { ...celular, assinatura: sub, horarios: [AGORA + 60 * MIN], cofre: k });
  const avisar = (extra = {}) => chamar(env, 'POST', '/v1/cofre/avisos', { ...k, dispositivo: celular.dispositivo, horarios: [AGORA + 5 * MIN], espelho: b64('espelho'), ...extra });
  const guardado = (c) => JSON.parse(env.AVISOS.mapa.get(c + celular.dispositivo) ?? 'null');

  r.agora += MIN;
  assert.deepEqual(await avisar(), { status: 200, ok: true, total: 1, proximo: AGORA + 5 * MIN });
  assert.deepEqual(guardado('o:'), { em: AGORA + MIN, horarios: [AGORA + 5 * MIN] });
  assert.deepEqual([guardado('d:').horarios, guardado('d:').endpoint], [[AGORA + 60 * MIN], sub.endpoint]);
  assert.deepEqual(await chamar(env, 'POST', '/v1/cofre/espelho', { ...k, dispositivo: celular.dispositivo }), { status: 200, ok: true, corpo: b64('espelho') });
  assert.equal((await chamar(env, 'POST', '/v1/cofre/espelho', { ...k, dispositivo: hex(16) })).corpo, null);

  // o cron usa os do outro aparelho
  const pushes = [];
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (url) => (pushes.push(String(url)), new Response(null, { status: 201 }));
  t.after(() => { globalThis.fetch = fetchReal; });
  const cron = (agora) => worker.scheduled({ scheduledTime: agora }, env, {});
  const log = console.log;
  console.log = () => {};
  t.after(() => { console.log = log; });
  await cron(AGORA + 4 * MIN);
  assert.deepEqual(pushes, []);
  await cron(AGORA + 5 * MIN);
  assert.deepEqual(pushes, [sub.endpoint]);
  assert.equal((await chamar(env, 'POST', '/v1/estado', celular)).total, 1);

  // os mesmos horários de novo: o espelho renova, o KV não é tocado
  const puts = env.AVISOS.puts.length;
  await avisar({ espelho: b64('mais novo') });
  assert.equal(env.AVISOS.puts.length, puts);
  assert.equal((await chamar(env, 'POST', '/v1/cofre/espelho', { ...k, dispositivo: celular.dispositivo })).corpo, b64('mais novo'));

  // o próprio aparelho volta a mandar, mesmo que com os horários que ele tinha mandado antes: valem os dele
  r.agora += 10 * MIN;
  await chamar(env, 'PUT', '/v1/dispositivo', { ...celular, horarios: [AGORA + 60 * MIN], cofre: k });
  assert.equal(guardado('d:').atualizadoEm, r.agora);
  assert.equal((await chamar(env, 'POST', '/v1/estado', celular)).proximo, AGORA + 60 * MIN);

  // sem abrir a agenda no celular por mais de uma semana, o registro é renovado pelo outro
  r.agora += 8 * DIA;
  await avisar({ horarios: [r.agora + DIA] });
  assert.deepEqual([guardado('d:').atualizadoEm, guardado('d:').horarios, guardado('d:').endpoint], [r.agora, [r.agora + DIA], sub.endpoint]);

  // desligar os avisos apaga também o o:
  await avisar({ horarios: [r.agora + 2 * DIA] });
  assert.ok(guardado('o:'));
  await chamar(env, 'DELETE', '/v1/dispositivo', celular);
  assert.equal(guardado('o:'), null);
});

test('avisar em aparelho que não é da agenda: recusado, e nada muda', async (t) => {
  relogio(t);
  const { env, k } = await comCofre();
  const { k: alheio } = { k: novoCofre() };
  await chamar(env, 'POST', '/v1/cofre', { ...novoAparelho(), ...alheio, convite: CONVITE });
  const celular = novoAparelho();
  await chamar(env, 'PUT', '/v1/dispositivo', { ...celular, assinatura: assinatura(), horarios: [], cofre: k });
  const corpo = { dispositivo: celular.dispositivo, horarios: [AGORA + MIN], espelho: 'YQ' };
  const antes = env.AVISOS.puts.length;
  for (const quem of [alheio, { ...k, acesso: hex(32) }]) {
    const r = await chamar(env, 'POST', '/v1/cofre/avisos', { ...quem, ...corpo });
    assert.ok(r.status === 404 || r.status === 403, String(r.status));
  }
  assert.equal((await chamar(env, 'POST', '/v1/cofre/avisos', { ...k, ...corpo, dispositivo: hex(16) })).erro, 'sem_registro');
  assert.equal((await chamar(env, 'POST', '/v1/cofre/avisos', { ...k, ...corpo, horarios: [1] })).erro, 'invalido');
  assert.equal((await chamar(env, 'POST', '/v1/cofre/avisos', { ...k, ...corpo, espelho: 'não é b64' })).erro, 'invalido');
  assert.deepEqual(env.AVISOS.puts.slice(antes).filter((c) => c !== 'falhas'), []);
});

test('a cota do dia acabou: erro interno sem segredo, e nada se perde', async (t) => {
  relogio(t);
  const { env, k, sinc } = await comCofre();
  await sinc(0, [{ n: nome(1), v: 0, c: 'YQ' }]);
  env.COFRES.fora = true;
  const r = await sinc(1, [{ n: nome(2), v: 0, c: 'YQ' }]);
  assert.deepEqual([r.status, r.erro], [500, 'interno']);
  assert.ok(!String(env.AVISOS.mapa.get('falhas')).includes(k.cofre));
  env.COFRES.fora = false;
  assert.equal((await sinc(0)).seq, 1);
});
