// Testes do servidor de avisos (node --test, sem dependências).
// Importam o worker.js e simulam o ambiente: um KV num Map que conta cada operação, um KV
// com atraso de consistência para as corridas, as variáveis VAPID, o CONVITE e o fetch
// global, que captura os pushes.

import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import worker from '../worker.js';

const BASE = 'https://agenda-avisos.exemplo.workers.dev';
const ORIGEM = 'https://getpedrostack.github.io';
const SUB_PADRAO = 'https://getpedrostack.github.io/agenda/';
const CONVITE = 'convite_de-teste_0123456789AB';
const SEG = 1000;
const MIN = 60 * SEG;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const VALIDADE = 45 * 24 * 60 * 60; // expirationTtl de d: e e:, em segundos
const AGORA = Date.UTC(2026, 11, 8, 15, 0, 0); // um minuto cheio, como o scheduledTime do cron
const SCRIPT_VAPID = fileURLToPath(new URL('../gerar-vapid.mjs', import.meta.url));
const SCRIPT_CONVITE = fileURLToPath(new URL('../gerar-convite.mjs', import.meta.url));

// Nenhum teste fala com a rede de verdade: quem precisa de push instala o seu fetch,
// e depois de cada teste volta esta trava.
const fetchProibido = async () => {
  throw new Error('rede real proibida nos testes');
};
globalThis.fetch = fetchProibido;
const relogioReal = Date.now;

// Os logs do worker ficam guardados aqui, fora da saída dos testes.
const logs = [];
for (const nivel of ['log', 'info', 'warn', 'error']) {
  mock.method(console, nivel, (...partes) => logs.push(`${nivel}: ${partes.map(String).join(' ')}`));
}

// Cada isolado é uma instância nova do módulo, com a memória zerada, como um isolado novo
// do Workers. Os testes que dependem da memória usam um isolado próprio.
const URL_WORKER = new URL('../worker.js', import.meta.url).href;
let isolados = 0;
async function novoIsolado() {
  isolados++;
  return (await import(`${URL_WORKER}?isolado=${isolados}`)).default;
}

// ---------------------------------------------------------------- simulações

// KV forte (o que foi gravado já se lê), que registra cada operação com as opções.
class KVFalso {
  constructor() {
    this.dados = new Map();
    this.contagem = { get: 0, put: 0, delete: 0, list: 0 };
    this.operacoes = [];
    this.falharPut = false;
    this.falharLeitura = new Set(); // chaves cuja leitura dá erro
    this.atraso = 0;
    this.sonda = null;
  }

  async #operar(tipo, chave, opcoes, acao) {
    this.contagem[tipo]++;
    this.operacoes.push({ tipo, chave, opcoes });
    this.sonda?.abrir();
    try {
      if (this.atraso) await esperar(this.atraso);
      return acao();
    } finally {
      this.sonda?.fechar();
    }
  }

  get(chave, opcoes) {
    return this.#operar('get', chave, opcoes, () => {
      if (this.falharLeitura.has(chave)) throw new Error(`KV GET failed for ${chave}: 503 Service Unavailable`);
      if (!this.dados.has(chave)) return null;
      const tipo = typeof opcoes === 'string' ? opcoes : (opcoes?.type ?? 'text');
      const texto = this.dados.get(chave);
      return tipo === 'json' ? JSON.parse(texto) : texto;
    });
  }

  put(chave, valor, opcoes) {
    return this.#operar('put', chave, opcoes, () => {
      if (this.falharPut) throw new Error('KV put() limit exceeded for the day.');
      if (typeof valor !== 'string') throw new TypeError('o worker deve gravar texto');
      this.dados.set(chave, valor);
    });
  }

  delete(chave) {
    return this.#operar('delete', chave, undefined, () => {
      this.dados.delete(chave);
    });
  }

  async list() {
    this.contagem.list++;
    throw new Error('list() não pode ser usado');
  }

  // Atalhos dos testes: não contam como operação.
  registro(dispositivo) {
    const texto = this.dados.get(`d:${dispositivo}`);
    return texto === undefined ? null : JSON.parse(texto);
  }

  enviado(dispositivo) {
    const texto = this.dados.get(`e:${dispositivo}`);
    return texto === undefined ? null : Number(texto);
  }

  indice() {
    const texto = this.dados.get('indice');
    return texto === undefined ? [] : JSON.parse(texto);
  }

  ids() {
    return this.indice().map((item) => (Array.isArray(item) ? item[0] : item));
  }

  ops(tipo, prefixo = '') {
    return this.operacoes.filter((o) => o.tipo === tipo && o.chave.startsWith(prefixo));
  }

  zerar() {
    for (const tipo of Object.keys(this.contagem)) this.contagem[tipo] = 0;
    this.operacoes = [];
  }
}

// KV com consistência eventual, no modelo da Cloudflare ("How KV works"): um armazenamento
// central e um cache por local. A leitura devolve o que está no cache do local enquanto a
// entrada tem menos que o cacheTtl da leitura que a trouxe (padrão 60 s), mesmo que o
// central já tenha mudado; a leitura negativa também fica em cache. A gravação vai para o
// central e para o cache do próprio local. Sem transação: a última gravação vence. O
// relógio é o mesmo do Date.now() do worker.
class KVNuvem {
  constructor(relogio) {
    this.relogio = relogio;
    this.central = new Map();
    this.caches = new Map();
    this.contagem = { get: 0, put: 0, delete: 0, list: 0 };
    this.porPrefixo = { get: {}, put: {}, delete: {} };
  }

  em(local) {
    return new VistaKV(this, local);
  }

  cacheDe(local) {
    if (!this.caches.has(local)) this.caches.set(local, new Map());
    return this.caches.get(local);
  }

  contar(tipo, chave) {
    this.contagem[tipo]++;
    const prefixo = chave.includes(':') ? `${chave.split(':')[0]}:` : chave;
    this.porPrefixo[tipo][prefixo] = (this.porPrefixo[tipo][prefixo] ?? 0) + 1;
  }

  zerar() {
    for (const tipo of Object.keys(this.contagem)) this.contagem[tipo] = 0;
    this.porPrefixo = { get: {}, put: {}, delete: {} };
  }

  lerCentral(chave) {
    const item = this.central.get(chave);
    if (!item) return null;
    if (item.expiraEm !== null && this.relogio.agora >= item.expiraEm) {
      this.central.delete(chave);
      return null;
    }
    return item.texto;
  }

  // Atalhos de inspeção (não contam).
  ver(chave) {
    const texto = this.lerCentral(chave);
    return texto === null ? null : JSON.parse(texto);
  }

  ids() {
    return (this.ver('indice') ?? []).map((item) => (Array.isArray(item) ? item[0] : item));
  }
}

class VistaKV {
  constructor(nuvem, local) {
    this.nuvem = nuvem;
    this.local = local;
  }

  async get(chave, opcoes) {
    const n = this.nuvem;
    n.contar('get', chave);
    const cache = n.cacheDe(this.local);
    const entrada = cache.get(chave);
    if (entrada && n.relogio.agora - entrada.lidoEm < entrada.ttl) return entrada.texto;
    const texto = n.lerCentral(chave);
    cache.set(chave, { texto, lidoEm: n.relogio.agora, ttl: (opcoes?.cacheTtl ?? 60) * SEG });
    return texto;
  }

  async put(chave, valor, opcoes) {
    const n = this.nuvem;
    n.contar('put', chave);
    if (typeof valor !== 'string') throw new TypeError('valor precisa ser texto');
    const expiraEm = opcoes?.expirationTtl ? n.relogio.agora + opcoes.expirationTtl * SEG : null;
    n.central.set(chave, { texto: valor, expiraEm });
    n.cacheDe(this.local).set(chave, { texto: valor, lidoEm: n.relogio.agora, ttl: 60 * SEG });
  }

  async delete(chave) {
    const n = this.nuvem;
    n.contar('delete', chave);
    n.central.delete(chave);
    n.cacheDe(this.local).set(chave, { texto: null, lidoEm: n.relogio.agora, ttl: 60 * SEG });
  }

  async list() {
    this.nuvem.contagem.list++;
    throw new Error('list() não pode ser usado');
  }
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const hexAleatorio = (bytes) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString('hex');
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const deB64url = (texto) => new Uint8Array(Buffer.from(texto, 'base64url'));
const sha256Hex = async (texto) =>
  Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))).toString('hex');

async function gerarParVapid() {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    publica: b64url(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))),
    // a JWK completa do WebCrypto, com key_ops e ext, como sairia de outra ferramenta
    privada: JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey)),
  };
}

const VAPID = await gerarParVapid();

function novoEnv(extras = {}) {
  return { AVISOS: new KVFalso(), VAPID_PUBLICA: VAPID.publica, VAPID_PRIVADA: VAPID.privada, CONVITE, ...extras };
}

function novaAssinatura(host = 'fcm.googleapis.com', caminho = '/fcm/send/') {
  const p256dh = crypto.getRandomValues(new Uint8Array(65));
  p256dh[0] = 0x04;
  return {
    endpoint: `https://${host}${caminho}${hexAleatorio(12)}`,
    expirationTime: null,
    keys: { p256dh: b64url(p256dh), auth: b64url(crypto.getRandomValues(new Uint8Array(16))) },
  };
}

const novoAparelho = () => ({ dispositivo: hexAleatorio(16), chave: hexAleatorio(32) });
const aparelhoCompleto = () => ({ ...novoAparelho(), assinatura: novaAssinatura() });
const contexto = () => ({ waitUntil() {}, passThroughOnException() {} });

async function chamar(env, metodo, caminho, corpo, { origem = ORIGEM, cabecalhos = {}, instancia = worker } = {}) {
  const headers = new Headers(cabecalhos);
  if (origem !== null) headers.set('origin', origem);
  const init = { method: metodo, headers };
  if (corpo !== undefined) {
    const cru = typeof corpo === 'string' || corpo instanceof Uint8Array || corpo instanceof ReadableStream;
    init.body = cru ? corpo : JSON.stringify(corpo);
    if (corpo instanceof ReadableStream) init.duplex = 'half';
    if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  }
  const resposta = await instancia.fetch(new Request(BASE + caminho, init), env, contexto());
  const texto = await resposta.text();
  return { status: resposta.status, headers: resposta.headers, texto, json: texto ? JSON.parse(texto) : null };
}

const put = (env, corpo, opcoes) => chamar(env, 'PUT', '/v1/dispositivo', corpo, opcoes);
const apagar = (env, corpo, opcoes) => chamar(env, 'DELETE', '/v1/dispositivo', corpo, opcoes);
const pedirTeste = (env, corpo, opcoes) => chamar(env, 'POST', '/v1/teste', corpo, opcoes);
const rodarCron = (env, agora, instancia = worker) =>
  instancia.scheduled({ type: 'scheduled', cron: '* * * * *', scheduledTime: agora }, env, contexto());

// Fixa o Date.now() que o worker vê nos pedidos HTTP.
function fixarRelogio(t, agora) {
  Date.now = () => agora;
  t.after(() => {
    Date.now = relogioReal;
  });
}

// Substitui o fetch global. `responder` devolve o status (ou um Error, para simular falha de rede).
function capturarPushes(t, responder = () => 201) {
  const pushes = [];
  globalThis.fetch = async (endereco, init = {}) => {
    const pedido = {
      url: String(endereco),
      metodo: init.method,
      cabecalhos: new Headers(init.headers),
      corpo: init.body,
      redirect: init.redirect,
      signal: init.signal,
      quando: Date.now(),
    };
    pushes.push(pedido);
    const resultado = await responder(pedido, pushes.length);
    if (resultado instanceof Error) throw resultado;
    return new Response(null, { status: resultado });
  };
  t.after(() => {
    globalThis.fetch = fetchProibido;
  });
  return pushes;
}

// Registra pelo PUT, como o app faria, com o convite.
async function registrarPorPut(env, { horarios, assinatura = novaAssinatura(), aparelho = novoAparelho() } = {}) {
  const resposta = await put(env, { ...aparelho, convite: CONVITE, assinatura, horarios: horarios ?? [Date.now() + HORA] });
  assert.equal(resposta.status, 200, resposta.texto);
  return { ...aparelho, assinatura };
}

// Grava o registro (e, se pedido, o e:) direto no KV simulado, sem contar operações.
async function semear(env, { horarios, enviadoAte, assinatura = novaAssinatura(), criadoEm = AGORA - DIA }) {
  const aparelho = novoAparelho();
  const registro = {
    chaveHash: await sha256Hex(aparelho.chave),
    endpoint: assinatura.endpoint,
    horarios,
    criadoEm,
    atualizadoEm: criadoEm,
  };
  env.AVISOS.dados.set(`d:${aparelho.dispositivo}`, JSON.stringify(registro));
  if (enviadoAte !== undefined) env.AVISOS.dados.set(`e:${aparelho.dispositivo}`, String(enviadoAte));
  env.AVISOS.dados.set('indice', JSON.stringify([...env.AVISOS.indice(), [aparelho.dispositivo, criadoEm]]));
  return { ...aparelho, assinatura };
}

// Confere o JWT do VAPID: formato, assinatura ES256 com a chave de "k", aud, exp e sub.
async function conferirJwt(pedido, { endpoint, agora, sub = SUB_PADRAO, publica = VAPID.publica }) {
  const partes = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(pedido.cabecalhos.get('authorization'));
  assert.ok(partes, 'Authorization no formato "vapid t=<jwt>, k=<chave>", tudo em base64url sem preenchimento');
  const [, cabecalho, carga, assinatura, k] = partes;
  assert.equal(k, publica);
  assert.deepEqual(JSON.parse(Buffer.from(cabecalho, 'base64url')), { typ: 'JWT', alg: 'ES256' });
  const dados = JSON.parse(Buffer.from(carga, 'base64url'));
  assert.deepEqual(dados, { aud: new URL(endpoint).origin, exp: Math.floor(agora / SEG) + 12 * 60 * 60, sub });
  const bytesAssinatura = deB64url(assinatura);
  assert.equal(bytesAssinatura.length, 64, 'r||s de 64 bytes');
  const chavePublica = await crypto.subtle.importKey('raw', deB64url(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'verify',
  ]);
  const valido = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    chavePublica,
    bytesAssinatura,
    new TextEncoder().encode(`${cabecalho}.${carga}`),
  );
  assert.ok(valido, 'a assinatura do JWT verifica com a chave pública');
  return dados;
}

function novaSonda() {
  const sonda = {
    abertas: 0,
    maximo: 0,
    abrir() {
      sonda.abertas++;
      sonda.maximo = Math.max(sonda.maximo, sonda.abertas);
    },
    fechar() {
      sonda.abertas--;
    },
  };
  return sonda;
}

const rodarScript = (argumentos) => spawnSync(process.execPath, argumentos, { encoding: 'utf8' });

// ---------------------------------------------------------------- VAPID, convite e push

describe('VAPID, convite e push', () => {
  test('JWT ES256 verifica com a chave pública; aud é a origem do endpoint, exp é agora + 12 h e sub é o padrão', async (t) => {
    fixarRelogio(t, AGORA + 1234);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    const pushes = capturarPushes(t);

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.equal(resposta.status, 200);
    assert.equal(pushes.length, 1);
    await conferirJwt(pushes[0], { endpoint: aparelho.assinatura.endpoint, agora: AGORA + 1234 });
  });

  test('o push é um POST sem corpo e sem Content-Length, só com TTL, Urgency, Topic e Authorization', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 1);
    const [pedido] = pushes;
    assert.equal(pedido.url, aparelho.assinatura.endpoint);
    assert.equal(pedido.metodo, 'POST');
    assert.equal(pedido.corpo, undefined, 'sem corpo');
    assert.equal(pedido.cabecalhos.has('content-length'), false, 'o Content-Length fica por conta do runtime');
    assert.deepEqual([...pedido.cabecalhos.keys()].sort(), ['authorization', 'topic', 'ttl', 'urgency']);
    assert.equal(pedido.cabecalhos.get('ttl'), '1800');
    assert.equal(pedido.cabecalhos.get('urgency'), 'high');
    assert.equal(pedido.cabecalhos.get('topic'), 'agenda');
    assert.equal(pedido.redirect, 'manual');
    assert.ok(pedido.signal instanceof AbortSignal, 'o push tem prazo');
    await conferirJwt(pedido, { endpoint: aparelho.assinatura.endpoint, agora: AGORA });
  });

  test('VAPID_SUB configurado vai no sub; cada serviço de push recebe o próprio aud', async (t) => {
    const env = novoEnv({ VAPID_SUB: 'mailto:avisos@exemplo.com' });
    const fcm = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const mozilla = await semear(env, {
      horarios: [AGORA],
      enviadoAte: AGORA - HORA,
      assinatura: novaAssinatura('updates.push.services.mozilla.com', '/wpush/v2/'),
    });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 2);
    for (const aparelho of [fcm, mozilla]) {
      const pedido = pushes.find((p) => p.url === aparelho.assinatura.endpoint);
      await conferirJwt(pedido, { endpoint: aparelho.assinatura.endpoint, agora: AGORA, sub: 'mailto:avisos@exemplo.com' });
    }
  });

  test('VAPID mal configurado: /teste responde 500 "vapid", o cron não envia nem grava e a chave não vai para o log', async (t) => {
    const outro = await gerarParVapid();
    const casos = [
      { VAPID_PUBLICA: outro.publica }, // pública de outro par
      { VAPID_PUBLICA: 'PREENCHER_NO_DEPLOY' },
      { VAPID_PRIVADA: '{"kty":"EC","crv":"P-256","d":"SEGREDO-QUE-NAO-PODE-VAZAR"' }, // JSON quebrado
      { VAPID_PRIVADA: undefined },
      { VAPID_SUB: 'avisos@exemplo.com' }, // sem mailto:
    ];
    const pushes = capturarPushes(t);
    for (const extras of casos) {
      const env = novoEnv(extras);
      const aparelho = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
      const inicioLogs = logs.length;

      const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });
      assert.equal(resposta.status, 500, JSON.stringify(extras));
      assert.deepEqual(resposta.json, { ok: false, erro: 'vapid' });

      env.AVISOS.zerar();
      await rodarCron(env, AGORA);
      assert.equal(env.AVISOS.contagem.put, 0);
      assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA - HORA);

      const novosLogs = logs.slice(inicioLogs).join('\n');
      assert.doesNotMatch(novosLogs, /SEGREDO/);
      assert.doesNotMatch(novosLogs, new RegExp(JSON.parse(VAPID.privada).d));
    }
    assert.equal(pushes.length, 0);
  });

  test('gerar-vapid.mjs com pipe: a JWK privada sai sozinha no stdout e a pública no stderr; o par funciona', async (t) => {
    const saida = rodarScript([SCRIPT_VAPID]);
    assert.equal(saida.status, 0, saida.stderr);
    assert.equal(saida.stdout.trimEnd().split('\n').length, 1, 'o stdout tem só a JWK, numa linha');
    const jwk = JSON.parse(saida.stdout);
    assert.deepEqual(Object.keys(jwk).sort(), ['crv', 'd', 'kty', 'x', 'y']);
    assert.equal(jwk.kty, 'EC');
    assert.equal(jwk.crv, 'P-256');
    assert.ok(!saida.stderr.includes(jwk.d), 'a privada não aparece no stderr');
    const publica = saida.stderr.split(/\r?\n/).find((linha) => /^[\w-]{87}$/.test(linha));
    assert.ok(publica, 'a pública sai no stderr');
    const bytes = deB64url(publica);
    assert.equal(bytes.length, 65);
    assert.equal(bytes[0], 0x04);

    const env = novoEnv({ VAPID_PUBLICA: publica, VAPID_PRIVADA: saida.stdout });
    const aparelho = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const pushes = capturarPushes(t);
    await rodarCron(env, AGORA);
    assert.equal(pushes.length, 1);
    await conferirJwt(pushes[0], { endpoint: aparelho.assinatura.endpoint, agora: AGORA, publica });
  });

  test('gerar-vapid.mjs: --publica grava num arquivo novo e nunca sobrescreve; no terminal, recusa imprimir a privada', (t) => {
    const pasta = mkdtempSync(join(tmpdir(), 'agenda-vapid-'));
    t.after(() => rmSync(pasta, { recursive: true, force: true }));
    const arquivo = join(pasta, 'vapid-publica.txt');

    const saida = rodarScript([SCRIPT_VAPID, '--publica', arquivo]);
    assert.equal(saida.status, 0, saida.stderr);
    const publica = readFileSync(arquivo, 'utf8').trim();
    assert.match(publica, /^[\w-]{87}$/);
    assert.ok(!saida.stderr.includes(publica), 'com --publica, a chave vai só para o arquivo');
    assert.equal(b64url(deB64url(publica).subarray(1, 33)), JSON.parse(saida.stdout).x, 'o arquivo tem o par da privada');

    const deNovo = rodarScript([SCRIPT_VAPID, '--publica', arquivo]);
    assert.notEqual(deNovo.status, 0);
    assert.equal(deNovo.stdout, '', 'sem a pública gravada, a privada não sai');
    assert.equal(readFileSync(arquivo, 'utf8').trim(), publica, 'o arquivo existente fica como estava');

    assert.notEqual(rodarScript([SCRIPT_VAPID, '--publica']).status, 0);

    // stdout no terminal: simulado marcando isTTY antes de carregar o script.
    const terminal = rodarScript([
      '--input-type=module',
      '-e',
      `process.stdout.isTTY = true; await import(${JSON.stringify(pathToFileURL(SCRIPT_VAPID).href)});`,
    ]);
    assert.notEqual(terminal.status, 0);
    assert.equal(terminal.stdout, '');
    assert.match(terminal.stderr, /Recusado/);
    assert.match(terminal.stderr, /\| npx wrangler secret put VAPID_PRIVADA/);
  });

  test('gerar-convite.mjs: código de 256 bits no stdout, link no stderr, e o worker aceita o código', async (t) => {
    const primeiro = rodarScript([SCRIPT_CONVITE]);
    const segundo = rodarScript([SCRIPT_CONVITE]);
    assert.equal(primeiro.status, 0, primeiro.stderr);
    const convite = primeiro.stdout.trimEnd();
    assert.match(convite, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(Buffer.from(convite, 'base64url').length, 32, '32 bytes aleatórios');
    assert.notEqual(segundo.stdout.trimEnd(), convite);
    assert.ok(primeiro.stderr.includes(`https://getpedrostack.github.io/agenda/#convite=${convite}`));

    fixarRelogio(t, AGORA);
    const env = novoEnv({ CONVITE: primeiro.stdout }); // com a quebra de linha, como o secret pode chegar
    const comEste = await put(env, { ...novoAparelho(), convite, assinatura: novaAssinatura(), horarios: [] });
    assert.equal(comEste.status, 200);
    const comOutro = await put(env, {
      ...novoAparelho(),
      convite: segundo.stdout.trimEnd(),
      assinatura: novaAssinatura(),
      horarios: [],
    });
    assert.equal(comOutro.status, 403);
  });
});

// ---------------------------------------------------------------- TTL

describe('TTL do push', () => {
  test('TTL = clamp(min(devidos) + 43 min − C, 60 s, 1800 s)', async (t) => {
    const casos = [
      [[AGORA], 1800], // 43 min: teto
      [[AGORA - 13 * MIN], 1800], // 30 min: o teto exato
      [[AGORA - 20 * MIN], 23 * 60],
      [[AGORA - 20 * MIN, AGORA], 23 * 60], // vale o devido mais antigo
      [[AGORA - 29 * MIN - 30 * SEG], 13 * 60 + 30],
      [[AGORA - 34 * MIN], 9 * 60],
      [[AGORA - 34 * MIN - 30 * SEG], 8 * 60 + 30], // ainda na janela de leitura
      [[AGORA - 42 * MIN, AGORA], 1800], // sobra de uma parada não encurta o TTL do aviso novo
      [[AGORA - 50 * MIN, AGORA - 10 * MIN], 1800], // vale o devido recente: 33 min, no teto
    ];
    for (const [horarios, ttl] of casos) {
      const env = novoEnv();
      await semear(env, { horarios, enviadoAte: AGORA - HORA });
      const pushes = capturarPushes(t);
      await rodarCron(env, AGORA);
      assert.equal(pushes.length, 1);
      assert.equal(pushes[0].cabecalhos.get('ttl'), String(ttl), JSON.stringify(horarios.map((h) => (h - AGORA) / MIN)));
    }
  });
});

// ---------------------------------------------------------------- PUT /v1/dispositivo

describe('PUT /v1/dispositivo', () => {
  test('registro novo exige convite e assinatura; grava só o hash da chave, o endpoint e os horários, com expiração de 45 dias', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();
    const assinatura = novaAssinatura();

    const semAssinatura = await put(env, { ...aparelho, convite: CONVITE, horarios: [AGORA + HORA] });
    assert.equal(semAssinatura.status, 400);
    assert.equal(semAssinatura.json.erro, 'invalido');
    assert.match(semAssinatura.json.detalhe, /assinatura/);
    assert.equal(env.AVISOS.contagem.put, 0);

    const resposta = await put(env, {
      ...aparelho,
      convite: CONVITE,
      assinatura,
      horarios: [AGORA + 2 * HORA, AGORA + HORA],
      titulo: 'Dentista', // campo estranho: ignorado
    });
    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, total: 2, proximo: AGORA + HORA });

    assert.deepEqual(env.AVISOS.registro(aparelho.dispositivo), {
      chaveHash: await sha256Hex(aparelho.chave),
      endpoint: assinatura.endpoint,
      horarios: [AGORA + HORA, AGORA + 2 * HORA],
      criadoEm: AGORA,
      atualizadoEm: AGORA,
    });
    assert.deepEqual(env.AVISOS.indice(), [[aparelho.dispositivo, AGORA]]);
    assert.deepEqual(
      env.AVISOS.ops('put').map((o) => [o.chave, o.opcoes]),
      [
        [`d:${aparelho.dispositivo}`, { expirationTtl: VALIDADE }],
        ['indice', undefined],
      ],
      'o PUT grava d: (com expiração) e o índice, e nunca e:',
    );
    const tudo = [...env.AVISOS.dados.values()].join('\n');
    for (const segredo of [aparelho.chave, 'Dentista', assinatura.keys.p256dh, assinatura.keys.auth, CONVITE]) {
      assert.ok(!tudo.includes(segredo), `${segredo.slice(0, 12)}… não é guardado`);
    }
  });

  test('registro novo sem convite ou com convite errado: 403 "convite", sem gravar nada', async () => {
    const env = novoEnv();
    const casos = [
      undefined,
      '',
      null,
      42,
      ['x'],
      { convite: CONVITE },
      CONVITE.slice(0, -1),
      `${CONVITE}x`,
      `${CONVITE.slice(0, -1)}C`,
      CONVITE.toLowerCase(),
      'x'.repeat(5000),
    ];
    for (const convite of casos) {
      const corpo = { ...novoAparelho(), assinatura: novaAssinatura(), horarios: [] };
      if (convite !== undefined) corpo.convite = convite;
      const resposta = await put(env, corpo);
      assert.equal(resposta.status, 403, String(convite).slice(0, 40));
      assert.deepEqual(resposta.json, { ok: false, erro: 'convite' });
    }
    assert.equal(env.AVISOS.contagem.put, 0);
    assert.equal(env.AVISOS.contagem.get, casos.length, 'só a leitura do registro, que não existe');

    const comEspacos = await put(env, { ...novoAparelho(), convite: ` ${CONVITE}\n`, assinatura: novaAssinatura(), horarios: [] });
    assert.equal(comEspacos.status, 200, 'espaço em volta do código colado não atrapalha');
  });

  test('sem um CONVITE válido no servidor, nenhum registro novo entra (500 "interno") e os que existem continuam', async () => {
    const envBom = novoEnv();
    const existente = await registrarPorPut(envBom);
    for (const valor of [undefined, '', 'curto', 'tem espaço no meio 0123456789', 'á'.repeat(30), 'x'.repeat(65)]) {
      const env = { ...envBom, CONVITE: valor };
      const inicioLogs = logs.length;
      const novo = await put(env, { ...novoAparelho(), convite: valor ?? CONVITE, assinatura: novaAssinatura(), horarios: [] });
      assert.equal(novo.status, 500, String(valor));
      assert.deepEqual(novo.json, { ok: false, erro: 'interno' });
      assert.match(logs.slice(inicioLogs).join('\n'), /CONVITE ausente ou fora do formato/);

      const atualiza = await put(env, {
        dispositivo: existente.dispositivo,
        chave: existente.chave,
        assinatura: existente.assinatura,
        horarios: [Date.now() + 2 * HORA],
      });
      assert.equal(atualiza.status, 200);
    }
  });

  test('registro que já existe ignora o convite (ausente, errado, malformado ou depois de trocado no servidor)', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    for (const convite of [undefined, 'errado', 123, { a: 1 }]) {
      const corpo = { dispositivo: aparelho.dispositivo, chave: aparelho.chave, assinatura: aparelho.assinatura, horarios: [] };
      if (convite !== undefined) corpo.convite = convite;
      assert.equal((await put(env, corpo)).status, 200, String(convite));
    }
    const trocado = await put(
      { ...env, CONVITE: 'outro-convite-0123456789abcdef' },
      { ...aparelho, convite: CONVITE, horarios: [] },
    );
    assert.equal(trocado.status, 200);
  });

  test('ordena, tira os repetidos e responde o próximo horário depois de agora (ou null)', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();

    const resposta = await put(env, {
      ...aparelho,
      convite: CONVITE,
      assinatura: novaAssinatura(),
      horarios: [AGORA + 3 * HORA, AGORA - HORA, AGORA + HORA, AGORA + 3 * HORA, AGORA, AGORA + HORA],
    });
    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, total: 4, proximo: AGORA + HORA });
    assert.deepEqual(env.AVISOS.registro(aparelho.dispositivo).horarios, [
      AGORA - HORA,
      AGORA,
      AGORA + HORA,
      AGORA + 3 * HORA,
    ]);

    const soPassado = await put(env, { ...aparelho, horarios: [AGORA, AGORA - MIN] });
    assert.deepEqual(soPassado.json, { ok: true, total: 2, proximo: null });

    const vazio = await put(env, { ...aparelho, horarios: [] });
    assert.deepEqual(vazio.json, { ok: true, total: 0, proximo: null });
  });

  test('atualização sem assinatura troca os horários, mantém o endpoint e não mexe em e:', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    env.AVISOS.dados.set(`e:${aparelho.dispositivo}`, String(AGORA - 5 * MIN)); // como se o cron já tivesse avisado

    fixarRelogio(t, AGORA + MIN);
    env.AVISOS.zerar();
    const resposta = await put(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave, horarios: [AGORA + 2 * HORA] });

    assert.equal(resposta.status, 200);
    const registro = env.AVISOS.registro(aparelho.dispositivo);
    assert.deepEqual(registro.horarios, [AGORA + 2 * HORA]);
    assert.equal(registro.endpoint, aparelho.assinatura.endpoint);
    assert.equal(registro.criadoEm, AGORA);
    assert.equal(registro.atualizadoEm, AGORA + MIN);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA - 5 * MIN);
    assert.deepEqual(
      env.AVISOS.ops('put').map((o) => o.chave),
      [`d:${aparelho.dispositivo}`],
    );
    assert.equal(env.AVISOS.contagem.delete, 0);
  });

  test('assinatura nova num registro existente troca o endpoint; chaves novas com o mesmo endpoint não gravam', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [] });
    const mesmaComChavesNovas = { ...novaAssinatura(), endpoint: aparelho.assinatura.endpoint };
    env.AVISOS.zerar();

    const igual = await put(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave, assinatura: mesmaComChavesNovas, horarios: [] });
    assert.equal(igual.status, 200);
    assert.equal(env.AVISOS.contagem.put, 0, 'p256dh e auth não são guardados, então não contam como mudança');

    const nova = novaAssinatura('web.push.apple.com', '/QK');
    const resposta = await put(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave, assinatura: nova, horarios: [] });
    assert.equal(resposta.status, 200);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).endpoint, nova.endpoint);
  });

  test('chave errada: 403 e nada muda', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const antes = env.AVISOS.dados.get(`d:${aparelho.dispositivo}`);
    env.AVISOS.zerar();

    const resposta = await put(env, {
      dispositivo: aparelho.dispositivo,
      chave: hexAleatorio(32),
      convite: CONVITE,
      assinatura: novaAssinatura(),
      horarios: [],
    });

    assert.equal(resposta.status, 403);
    assert.deepEqual(resposta.json, { ok: false, erro: 'chave' });
    assert.equal(env.AVISOS.dados.get(`d:${aparelho.dispositivo}`), antes);
    assert.equal(env.AVISOS.contagem.put, 0);
  });

  test('PUT igual não grava; passados mais de 7 dias da última gravação, regrava para renovar a expiração', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const horarios = [AGORA + 8 * DIA, AGORA + 9 * DIA];
    const aparelho = await registrarPorPut(env, { horarios });
    const igual = { ...aparelho, horarios: [...horarios].reverse() };

    env.AVISOS.zerar();
    assert.equal((await put(env, igual)).status, 200);
    assert.equal(env.AVISOS.contagem.put, 0);

    fixarRelogio(t, AGORA + 7 * DIA); // 7 dias exatos: ainda não
    assert.equal((await put(env, igual)).status, 200);
    assert.equal(env.AVISOS.contagem.put, 0);

    fixarRelogio(t, AGORA + 7 * DIA + 1);
    assert.equal((await put(env, igual)).status, 200);
    assert.deepEqual(
      env.AVISOS.ops('put').map((o) => [o.chave, o.opcoes]),
      [[`d:${aparelho.dispositivo}`, { expirationTtl: VALIDADE }]],
    );
    const registro = env.AVISOS.registro(aparelho.dispositivo);
    assert.equal(registro.atualizadoEm, AGORA + 7 * DIA + 1);
    assert.equal(registro.criadoEm, AGORA);

    env.AVISOS.zerar();
    assert.equal((await put(env, igual)).status, 200);
    assert.equal(env.AVISOS.contagem.put, 0, 'renovado, volta a não gravar');
  });

  test('índice: quem sumiu volta no PUT; a lista antiga, só de strings, é aceita e passa a pares', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const primeiro = await registrarPorPut(env);
    const segundo = await registrarPorPut(env);
    env.AVISOS.dados.set('indice', JSON.stringify([[segundo.dispositivo, AGORA]]));

    const resposta = await put(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave, horarios: [] });
    assert.equal(resposta.status, 200);
    assert.deepEqual(env.AVISOS.indice(), [
      [segundo.dispositivo, AGORA],
      [primeiro.dispositivo, AGORA],
    ]);

    env.AVISOS.dados.set('indice', JSON.stringify([segundo.dispositivo, primeiro.dispositivo]));
    assert.equal((await put(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave, horarios: [] })).status, 200);
    assert.deepEqual(env.AVISOS.indice(), [
      [segundo.dispositivo, 0],
      [primeiro.dispositivo, AGORA],
    ]);
  });

  test('aparelho apagado que se registra de novo ganha o criadoEm novo, também no índice', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    env.AVISOS.dados.delete(`d:${aparelho.dispositivo}`); // 410 no cron: o índice ainda o tem

    fixarRelogio(t, AGORA + 5 * MIN);
    const resposta = await put(env, { ...aparelho, convite: CONVITE, horarios: [] });
    assert.equal(resposta.status, 200);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).criadoEm, AGORA + 5 * MIN);
    assert.deepEqual(env.AVISOS.indice(), [[aparelho.dispositivo, AGORA + 5 * MIN]]);
  });

  test('faixa dos horários: aceita agora − 1 dia e agora + 40 dias e recusa 1 ms além, com o pedido inteiro', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();

    const pontas = await put(env, {
      ...aparelho,
      convite: CONVITE,
      assinatura: novaAssinatura(),
      horarios: [AGORA - DIA, AGORA + 40 * DIA],
    });
    assert.equal(pontas.status, 200);
    assert.equal(pontas.json.total, 2);

    for (const fora of [AGORA - DIA - 1, AGORA + 40 * DIA + 1]) {
      env.AVISOS.zerar();
      const resposta = await put(env, { ...aparelho, horarios: [AGORA + HORA, fora] });
      assert.equal(resposta.status, 400);
      assert.equal(resposta.json.erro, 'invalido');
      assert.match(resposta.json.detalhe, /horarios\[1\]: fora da faixa/);
      assert.equal(env.AVISOS.contagem.get, 0, 'recusa antes de ler o KV');
    }
    assert.deepEqual(env.AVISOS.registro(aparelho.dispositivo).horarios, [AGORA - DIA, AGORA + 40 * DIA]);
  });

  test('horários inválidos: lista que não é lista, NaN, Infinity, decimal, texto, null → 400', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    const prefixo = `{"dispositivo":"${aparelho.dispositivo}","chave":"${aparelho.chave}"`;
    const h = AGORA + HORA;
    const casos = [
      [`${prefixo}}`, /horarios: precisa ser uma lista/], // ausente
      [`${prefixo},"horarios":null}`, /horarios: precisa ser uma lista/],
      [`${prefixo},"horarios":{"0":${h}}}`, /horarios: precisa ser uma lista/],
      [`${prefixo},"horarios":"${h}"}`, /horarios: precisa ser uma lista/],
      [`${prefixo},"horarios":${h}}`, /horarios: precisa ser uma lista/],
      [`${prefixo},"horarios":[1e400]}`, /horarios\[0\]: precisa ser um inteiro/], // Infinity
      [`${prefixo},"horarios":[-1e400]}`, /horarios\[0\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[${h}.5]}`, /horarios\[0\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[${h},"${h}"]}`, /horarios\[1\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[null]}`, /horarios\[0\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[true]}`, /horarios\[0\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[[${h}]]}`, /horarios\[0\]: precisa ser um inteiro/],
      [`${prefixo},"horarios":[1e300]}`, /horarios\[0\]: precisa ser um inteiro/], // inteiro, mas não seguro
      [`${prefixo},"horarios":[NaN]}`, /JSON inválido/], // JSON não tem NaN
    ];
    env.AVISOS.zerar();
    for (const [corpo, detalhe] of casos) {
      const resposta = await put(env, corpo);
      assert.equal(resposta.status, 400, corpo);
      assert.equal(resposta.json.ok, false);
      assert.equal(resposta.json.erro, 'invalido');
      assert.match(resposta.json.detalhe, detalhe, corpo);
    }
    assert.equal(env.AVISOS.contagem.put, 0);
  });

  test('até 500 horários; 501 volta 400', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = { ...novoAparelho(), convite: CONVITE };
    const lista = Array.from({ length: 501 }, (_, i) => AGORA + (i + 1) * MIN);

    const excesso = await put(env, { ...aparelho, assinatura: novaAssinatura(), horarios: lista });
    assert.equal(excesso.status, 400);
    assert.match(excesso.json.detalhe, /no máximo 500/);

    const limite = await put(env, { ...aparelho, assinatura: novaAssinatura(), horarios: lista.slice(0, 500) });
    assert.equal(limite.status, 200);
    assert.equal(limite.json.total, 500);
  });

  test('dispositivo e chave fora do formato: 400, antes do convite e do KV', async () => {
    const env = novoEnv();
    const valido = novoAparelho();
    const casos = [
      { dispositivo: valido.dispositivo.toUpperCase(), chave: valido.chave },
      { dispositivo: valido.dispositivo.slice(1), chave: valido.chave },
      { dispositivo: `${valido.dispositivo}0`, chave: valido.chave },
      { dispositivo: `${valido.dispositivo.slice(1)}g`, chave: valido.chave },
      { dispositivo: 12345, chave: valido.chave },
      { chave: valido.chave },
      { dispositivo: valido.dispositivo, chave: valido.chave.toUpperCase() },
      { dispositivo: valido.dispositivo, chave: valido.chave.slice(2) },
      { dispositivo: valido.dispositivo, chave: [valido.chave] },
      { dispositivo: valido.dispositivo },
      { dispositivo: `${valido.dispositivo}\n`, chave: valido.chave },
    ];
    for (const caso of casos) {
      const resposta = await put(env, { ...caso, convite: CONVITE, assinatura: novaAssinatura(), horarios: [] });
      assert.equal(resposta.status, 400, JSON.stringify(caso));
      assert.match(resposta.json.detalhe, /^(dispositivo|chave):/);
    }
    assert.equal(env.AVISOS.contagem.get, 0);
  });

  test('hosts de push aceitos: FCM, Mozilla, Windows e Apple', async () => {
    const env = novoEnv();
    for (const [host, caminho] of [
      ['fcm.googleapis.com', '/fcm/send/'],
      ['updates.push.services.mozilla.com', '/wpush/v2/'],
      ['wns2-par02p.notify.windows.com', '/w/?token='],
      ['web.push.apple.com', '/Qx'],
    ]) {
      const resposta = await put(env, {
        ...novoAparelho(),
        convite: CONVITE,
        assinatura: novaAssinatura(host, caminho),
        horarios: [],
      });
      assert.equal(resposta.status, 200, host);
    }
  });

  test('assinatura inválida ou fora dos hosts permitidos: 400 e nada é lido nem gravado', async () => {
    const env = novoEnv();
    const boa = novaAssinatura();
    const comEndpoint = (endpoint) => ({ ...boa, endpoint });
    const p256dh = deB64url(boa.keys.p256dh);
    const comprimida = Uint8Array.from(p256dh);
    comprimida[0] = 0x02;
    const casos = [
      [comEndpoint('http://fcm.googleapis.com/fcm/send/x'), /https/],
      [comEndpoint('https://evil.example.com/fcm/send/x'), /host não permitido/],
      [comEndpoint('https://fcm.googleapis.com.evil.example.com/x'), /host não permitido/],
      [comEndpoint('https://push.services.mozilla.com/wpush/v2/x'), /host não permitido/],
      [comEndpoint('https://evilpush.services.mozilla.com/wpush/v2/x'), /host não permitido/],
      [comEndpoint('https://evilnotify.windows.com/w/?token=x'), /host não permitido/],
      [comEndpoint('https://fcm.googleapis.com./fcm/send/x'), /host não permitido/],
      [comEndpoint('https://xfcm.googleapis.com/fcm/send/x'), /host não permitido/],
      [comEndpoint('https://notify.windows.com.evil.example.com/x'), /host não permitido/],
      [comEndpoint('https://evilnotify.windows.com.example/x'), /host não permitido/],
      [comEndpoint('https://127.0.0.1/x'), /host não permitido/],
      [comEndpoint('https://localhost/x'), /host não permitido/],
      [comEndpoint('https://fcm.googleapis.com@evil.example.com/x'), /sem usuário/],
      [comEndpoint('https://fcm.googleapis.com:8443/fcm/send/x'), /sem usuário, porta/],
      [comEndpoint('https://fcm.googleapis.com/fcm/send/x#frag'), /fragmento/],
      [comEndpoint('https://fcm.googleapis.com/fcm/send/x\r\nX-Injetado: 1'), /endpoint: inválido/],
      [comEndpoint('https://fcm.googleapis.com/fcm/send/ x'), /endpoint: inválido/],
      [comEndpoint(`https://fcm.googleapis.com/fcm/send/${'a'.repeat(2100)}`), /endpoint: inválido/],
      [comEndpoint('fcm.googleapis.com/fcm/send/x'), /não é uma URL/],
      [comEndpoint(42), /endpoint: inválido/],
      [{ ...boa, keys: { ...boa.keys, p256dh: b64url(p256dh.subarray(0, 64)) } }, /p256dh/],
      [{ ...boa, keys: { ...boa.keys, p256dh: b64url(comprimida) } }, /p256dh/],
      [{ ...boa, keys: { ...boa.keys, p256dh: Buffer.from(p256dh).toString('base64').replace(/=+$/, '') + '+/' } }, /p256dh/],
      [{ ...boa, keys: { ...boa.keys, auth: b64url(new Uint8Array(15)) } }, /auth/],
      [{ ...boa, keys: { ...boa.keys, auth: b64url(new Uint8Array(17)) } }, /auth/],
      [{ ...boa, keys: { p256dh: boa.keys.p256dh } }, /auth/],
      [{ endpoint: boa.endpoint }, /keys/],
      ['https://fcm.googleapis.com/fcm/send/x', /assinatura: precisa ser um objeto/],
      [[boa], /assinatura: precisa ser um objeto/],
    ];
    for (const [assinatura, detalhe] of casos) {
      const resposta = await put(env, { ...novoAparelho(), convite: CONVITE, assinatura, horarios: [] });
      assert.equal(resposta.status, 400, JSON.stringify(assinatura).slice(0, 120));
      assert.equal(resposta.json.erro, 'invalido');
      assert.match(resposta.json.detalhe, detalhe);
    }
    assert.equal(env.AVISOS.contagem.put, 0);
    assert.equal(env.AVISOS.contagem.get, 0);
  });

  test('corpo que não é JSON, não é objeto, está vazio ou não é UTF-8: 400', async () => {
    const env = novoEnv();
    const casos = [
      ['{"dispositivo":', /JSON inválido/],
      ['', /JSON inválido/],
      ['[]', /precisa ser um objeto/],
      ['null', /precisa ser um objeto/],
      ['"texto"', /precisa ser um objeto/],
      ['42', /precisa ser um objeto/],
      [new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]), /UTF-8/],
    ];
    for (const [corpo, detalhe] of casos) {
      const resposta = await put(env, corpo);
      assert.equal(resposta.status, 400, String(corpo));
      assert.deepEqual(Object.keys(resposta.json), ['ok', 'erro', 'detalhe']);
      assert.match(resposta.json.detalhe, detalhe);
    }
    assert.equal(env.AVISOS.contagem.get, 0);
  });

  test('413: Content-Length acima de 64 KB e corpo em stream acima de 64 KB, antes de qualquer parse', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();

    const declarado = await put(env, '{}', { cabecalhos: { 'content-length': String(64 * 1024 + 1) } });
    assert.equal(declarado.status, 413);
    assert.equal(declarado.json.erro, 'tamanho');

    // Sem Content-Length: conta os bytes do stream e para no primeiro que passa do limite.
    let entregues = 0;
    const stream = new ReadableStream({
      pull(controle) {
        if (entregues >= 10) return controle.close();
        entregues++;
        controle.enqueue(new Uint8Array(16 * 1024).fill(0x20));
      },
    });
    const emStream = await put(env, stream);
    assert.equal(emStream.status, 413);
    assert.ok(entregues < 10, 'parou de ler o stream ao passar do limite');

    // Exatamente 64 KB passa; um byte a mais, não.
    const aparelho = novoAparelho();
    const json = JSON.stringify({ ...aparelho, convite: CONVITE, assinatura: novaAssinatura(), horarios: [AGORA + HORA] });
    const exato = json + ' '.repeat(64 * 1024 - Buffer.byteLength(json));
    assert.equal((await put(env, `${exato} `)).status, 413);
    assert.equal(env.AVISOS.contagem.get, 0, 'nenhum 413 chegou ao KV');
    assert.equal((await put(env, exato)).status, 200);
  });

  test('429 com 20 aparelhos; antes, o PUT libera a vaga de quem perdeu o registro há mais de 10 min de criado', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelhos = [];
    for (let i = 0; i < 20; i++) aparelhos.push(await registrarPorPut(env));
    const vigesimoPrimeiro = { ...novoAparelho(), convite: CONVITE, assinatura: novaAssinatura(), horarios: [] };

    env.AVISOS.zerar();
    const cheio = await put(env, vigesimoPrimeiro);
    assert.equal(cheio.status, 429);
    assert.deepEqual(cheio.json, { ok: false, erro: 'limite' });
    assert.equal(env.AVISOS.contagem.put, 0);
    assert.equal(env.AVISOS.contagem.get, 2, 'ninguém passou da carência: nem lê os registros dos outros');

    const [primeiro, segundo, terceiro] = aparelhos;
    const atualiza = await put(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave, horarios: [] });
    assert.equal(atualiza.status, 200, 'quem está no índice continua atualizando');

    env.AVISOS.dados.delete(`d:${segundo.dispositivo}`); // expirados ou apagados por 410
    env.AVISOS.dados.delete(`d:${terceiro.dispositivo}`);
    fixarRelogio(t, AGORA + 10 * MIN); // 10 min exatos de criados: ainda protegidos
    assert.equal((await put(env, vigesimoPrimeiro)).status, 429);

    fixarRelogio(t, AGORA + 10 * MIN + 1);
    env.AVISOS.zerar();
    const agoraCabe = await put(env, vigesimoPrimeiro);
    assert.equal(agoraCabe.status, 200);
    assert.equal(env.AVISOS.contagem.get, 2 + 20, 'o próprio registro, o índice e um registro por aparelho do índice');
    assert.equal(env.AVISOS.contagem.put, 2);
    const ids = env.AVISOS.ids();
    assert.equal(ids.length, 19);
    assert.ok(ids.includes(vigesimoPrimeiro.dispositivo));
    assert.ok(!ids.includes(segundo.dispositivo) && !ids.includes(terceiro.dispositivo));
  });
});

// ---------------------------------------------------------------- DELETE, teste, saúde, rotas

describe('DELETE /v1/dispositivo', () => {
  test('apaga d: e e:, tira do índice e repetir continua 200', async () => {
    const env = novoEnv();
    const fica = await registrarPorPut(env);
    const sai = await registrarPorPut(env);
    env.AVISOS.dados.set(`e:${sai.dispositivo}`, String(AGORA));

    for (let vez = 0; vez < 2; vez++) {
      const resposta = await apagar(env, { dispositivo: sai.dispositivo, chave: sai.chave });
      assert.equal(resposta.status, 200);
      assert.deepEqual(resposta.json, { ok: true });
    }
    assert.equal(env.AVISOS.registro(sai.dispositivo), null);
    assert.equal(env.AVISOS.enviado(sai.dispositivo), null);
    assert.deepEqual(env.AVISOS.ids(), [fica.dispositivo]);
    assert.notEqual(env.AVISOS.registro(fica.dispositivo), null);
  });

  test('aparelho que nunca existiu: 200 sem gravar nada', async () => {
    const env = novoEnv();
    const resposta = await apagar(env, novoAparelho());
    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true });
    assert.equal(env.AVISOS.contagem.put + env.AVISOS.contagem.delete, 0);
  });

  test('chave errada: 403 e o registro fica; corpo inválido: 400', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);

    const errada = await apagar(env, { dispositivo: aparelho.dispositivo, chave: hexAleatorio(32) });
    assert.equal(errada.status, 403);
    assert.deepEqual(errada.json, { ok: false, erro: 'chave' });
    assert.notEqual(env.AVISOS.registro(aparelho.dispositivo), null);

    const invalido = await apagar(env, { dispositivo: aparelho.dispositivo });
    assert.equal(invalido.status, 400);
  });
});

describe('POST /v1/teste', () => {
  test('manda um push agora, com TTL de 1800 s, responde o status e não mexe em e:', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const pushes = capturarPushes(t, () => 201);
    env.AVISOS.zerar();

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, status: 201 });
    assert.equal(pushes.length, 1);
    assert.equal(pushes[0].url, aparelho.assinatura.endpoint);
    assert.equal(pushes[0].cabecalhos.get('ttl'), '1800');
    assert.equal(pushes[0].corpo, undefined);
    assert.equal(env.AVISOS.contagem.put + env.AVISOS.contagem.delete, 0);
  });

  test('404 sem registro e 403 com a chave errada, sem push', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const pushes = capturarPushes(t);

    const semRegistro = await pedirTeste(env, novoAparelho());
    assert.equal(semRegistro.status, 404);
    assert.deepEqual(semRegistro.json, { ok: false, erro: 'sem_registro' });

    const chaveErrada = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: hexAleatorio(32) });
    assert.equal(chaveErrada.status, 403);
    assert.deepEqual(chaveErrada.json, { ok: false, erro: 'chave' });

    assert.equal(pushes.length, 0);
  });

  test('410 do serviço de push apaga d: e e: e tira do índice', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    env.AVISOS.dados.set(`e:${aparelho.dispositivo}`, String(AGORA));
    capturarPushes(t, () => 410);

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.deepEqual(resposta.json, { ok: true, status: 410 });
    assert.equal(env.AVISOS.registro(aparelho.dispositivo), null);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), null);
    assert.deepEqual(env.AVISOS.indice(), []);
  });

  test('sem resposta do serviço de push: status 0 e o registro fica', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    capturarPushes(t, () => new TypeError('fetch failed'));

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.deepEqual(resposta.json, { ok: true, status: 0 });
    assert.notEqual(env.AVISOS.registro(aparelho.dispositivo), null);
  });

  test('no máximo um teste a cada 10 s por aparelho; a chave errada não gasta a vez e outro aparelho não espera', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const a = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    const b = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    const pushes = capturarPushes(t);
    const identidade = (ap) => ({ dispositivo: ap.dispositivo, chave: ap.chave });

    assert.equal((await pedirTeste(env, { dispositivo: a.dispositivo, chave: hexAleatorio(32) })).status, 403);
    assert.equal((await pedirTeste(env, identidade(a))).status, 200);

    fixarRelogio(t, AGORA + 10 * SEG - 1);
    const repetido = await pedirTeste(env, identidade(a));
    assert.equal(repetido.status, 429);
    assert.deepEqual(repetido.json, { ok: false, erro: 'limite', detalhe: 'no máximo um teste a cada 10 s' });
    assert.equal((await pedirTeste(env, identidade(b))).status, 200);

    fixarRelogio(t, AGORA + 10 * SEG);
    assert.equal((await pedirTeste(env, identidade(a))).status, 200);
    assert.equal(pushes.length, 3);
  });
});

describe('saúde, rotas e erros', () => {
  test('GET /v1/saude responde ok, a versão 2.1.0 e a configuração válida, sem tocar no KV', async () => {
    const env = novoEnv();
    const resposta = await chamar(env, 'GET', '/v1/saude');
    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, versao: '2.1.0', config: { vapid: true, convite: true } });
    assert.match(resposta.headers.get('content-type'), /^application\/json/);
    assert.equal(resposta.headers.get('cache-control'), 'no-store');
    assert.deepEqual(env.AVISOS.contagem, { get: 0, put: 0, delete: 0, list: 0 });
  });

  test('GET /v1/saude acusa VAPID ou CONVITE errados só com booleanos, sem vazar valores', async () => {
    const semConvite = await chamar(novoEnv({ CONVITE: undefined }), 'GET', '/v1/saude');
    assert.deepEqual(semConvite.json.config, { vapid: true, convite: false });
    const conviteCurto = await chamar(novoEnv({ CONVITE: 'curto' }), 'GET', '/v1/saude');
    assert.equal(conviteCurto.json.config.convite, false);
    const outra = await gerarParVapid();
    const parTrocado = await chamar(novoEnv({ VAPID_PRIVADA: outra.privada }), 'GET', '/v1/saude');
    assert.deepEqual(parTrocado.json.config, { vapid: false, convite: true });
    const vazia = await chamar(novoEnv({ VAPID_PRIVADA: '' }), 'GET', '/v1/saude');
    assert.equal(vazia.json.config.vapid, false);
    for (const r of [semConvite, conviteCurto, parTrocado, vazia]) {
      assert.equal(r.status, 200);
      assert.doesNotMatch(r.texto, new RegExp(CONVITE + '|' + JSON.parse(VAPID.privada).d));
    }
  });

  test('rota desconhecida: 404; método errado: 405 com Allow', async () => {
    const env = novoEnv();
    const desconhecida = await chamar(env, 'GET', '/v1/outra');
    assert.equal(desconhecida.status, 404);
    assert.deepEqual(desconhecida.json, { ok: false, erro: 'rota' });

    const metodo = await chamar(env, 'GET', '/v1/dispositivo');
    assert.equal(metodo.status, 405);
    assert.deepEqual(metodo.json, { ok: false, erro: 'metodo' });
    assert.equal(metodo.headers.get('allow'), 'PUT, DELETE, OPTIONS');

    assert.equal((await chamar(env, 'POST', '/v1/saude', {})).status, 405);
    assert.equal((await chamar(env, 'GET', '/v1/teste')).status, 405);
  });

  test('erro inesperado vira 500 em JSON, sem stack e sem a mensagem interna', async () => {
    const env = novoEnv({
      AVISOS: {
        async get() {
          throw new Error('detalhe interno que não pode sair');
        },
      },
    });
    const resposta = await put(env, { ...novoAparelho(), convite: CONVITE, assinatura: novaAssinatura(), horarios: [] });
    assert.equal(resposta.status, 500);
    assert.deepEqual(resposta.json, { ok: false, erro: 'interno' });
    assert.doesNotMatch(resposta.texto, /detalhe interno|\bat\b/);
  });
});

// ---------------------------------------------------------------- CORS

describe('CORS', () => {
  test('origem permitida recebe a própria origem de volta, com Vary: Origin', async () => {
    const env = novoEnv();
    const resposta = await chamar(env, 'GET', '/v1/saude');
    assert.equal(resposta.headers.get('access-control-allow-origin'), ORIGEM);
    assert.match(resposta.headers.get('vary'), /Origin/);

    const erro = await put(env, '{');
    assert.equal(erro.headers.get('access-control-allow-origin'), ORIGEM, 'erros também levam CORS');
  });

  test('origem fora da lista: 403 sem Access-Control-Allow-Origin e sem tocar no KV', async () => {
    const env = novoEnv();
    for (const origem of ['https://evil.example.com', 'null', 'https://getpedrostack.github.io.evil.example.com']) {
      const resposta = await chamar(env, 'PUT', '/v1/dispositivo', { ...novoAparelho(), horarios: [] }, { origem });
      assert.equal(resposta.status, 403, origem);
      assert.deepEqual(resposta.json, { ok: false, erro: 'origem' });
      assert.equal(resposta.headers.get('access-control-allow-origin'), null);
      assert.match(resposta.headers.get('vary'), /Origin/);
    }
    assert.equal(env.AVISOS.contagem.get, 0);
  });

  test('preflight: 204 com métodos, cabeçalho content-type e Vary; origem negada não recebe nada', async () => {
    const env = novoEnv();
    const cabecalhos = { 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type' };

    const permitido = await chamar(env, 'OPTIONS', '/v1/dispositivo', undefined, { cabecalhos });
    assert.equal(permitido.status, 204);
    assert.equal(permitido.headers.get('access-control-allow-origin'), ORIGEM);
    const metodos = permitido.headers.get('access-control-allow-methods').split(/,\s*/).sort();
    assert.deepEqual(metodos, ['DELETE', 'GET', 'OPTIONS', 'POST', 'PUT']);
    assert.equal(permitido.headers.get('access-control-allow-headers'), 'content-type');
    assert.match(permitido.headers.get('vary'), /Origin/);

    const negado = await chamar(env, 'OPTIONS', '/v1/dispositivo', undefined, {
      cabecalhos,
      origem: 'https://evil.example.com',
    });
    assert.equal(negado.status, 403);
    assert.equal(negado.headers.get('access-control-allow-origin'), null);
    assert.equal(negado.headers.get('access-control-allow-methods'), null);
  });

  test('ORIGENS acrescenta origens (aceita espaço e barra no fim) e ignora "*" e lixo', async () => {
    const env = novoEnv({ ORIGENS: ' http://localhost:8080/ , https://teste.exemplo.com,*,lixo,' });
    for (const origem of ['http://localhost:8080', 'https://teste.exemplo.com', ORIGEM]) {
      const resposta = await chamar(env, 'GET', '/v1/saude', undefined, { origem });
      assert.equal(resposta.status, 200, origem);
      assert.equal(resposta.headers.get('access-control-allow-origin'), origem);
    }
    for (const origem of ['*', 'https://outra.exemplo.com', 'http://localhost:8081']) {
      const resposta = await chamar(env, 'GET', '/v1/saude', undefined, { origem });
      assert.equal(resposta.status, 403, origem);
    }
  });

  test('sem Origin (curl): responde, sem cabeçalho CORS', async () => {
    const resposta = await chamar(novoEnv(), 'GET', '/v1/saude', undefined, { origem: null });
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('access-control-allow-origin'), null);
  });
});

// ---------------------------------------------------------------- cron

describe('cron', () => {
  test('devidos são base < h ≤ C + 30 s, num push só; depois do envio, e: cobre o que vence até C + 90 s', async (t) => {
    const env = novoEnv();
    const enviadoAte = AGORA - 10 * MIN;
    const aparelho = await semear(env, {
      enviadoAte,
      horarios: [
        enviadoAte - MIN, // já avisado
        enviadoAte, // já avisado (a ponta de baixo fica de fora)
        enviadoAte + 1,
        AGORA - MIN,
        AGORA,
        AGORA + 30 * SEG, // a ponta de cima entra
        AGORA + 30 * SEG + 1, // não é devido, mas o push de agora o cobre
        AGORA + 90 * SEG, // coberto
        AGORA + 90 * SEG + 1, // fora da cobertura
        AGORA + HORA,
      ],
    });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA, await novoIsolado());
    assert.equal(pushes.length, 1);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA + 90 * SEG);

    await rodarCron(env, AGORA + MIN, await novoIsolado());
    assert.equal(pushes.length, 1, 'o que vence até C + 90 s não pede outro push');

    await rodarCron(env, AGORA + 2 * MIN, await novoIsolado());
    assert.equal(pushes.length, 2, 'C + 90 s + 1 ms sai dois minutos depois');
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA + 90 * SEG + 1);
  });

  test('a base é max(e:, criadoEm, memória): horário até criadoEm nunca sai, e: vale e a memória segura o isolado', async (t) => {
    const env = novoEnv();
    const recemCriado = await semear(env, { criadoEm: AGORA - 5 * MIN, horarios: [AGORA - 10 * MIN, AGORA - 5 * MIN] });
    const jaAvisado = await semear(env, { enviadoAte: AGORA - 2 * MIN, horarios: [AGORA - 3 * MIN, AGORA - 2 * MIN] });
    const comMemoria = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - MIN] });
    const pushes = capturarPushes(t);
    const instancia = await novoIsolado();

    await rodarCron(env, AGORA, instancia);
    assert.deepEqual(
      pushes.map((p) => p.url),
      [comMemoria.assinatura.endpoint],
    );
    assert.equal(env.AVISOS.enviado(recemCriado.dispositivo), null, 'nada devido: nem grava');
    assert.equal(env.AVISOS.enviado(jaAvisado.dispositivo), AGORA - 2 * MIN);

    env.AVISOS.dados.delete(`e:${comMemoria.dispositivo}`); // e: perdido (gravação que não pegou)
    await rodarCron(env, AGORA + MIN, instancia);
    assert.equal(pushes.length, 1, 'a memória do isolado segura o push repetido');
    await rodarCron(env, AGORA + 2 * MIN, await novoIsolado());
    assert.equal(pushes.length, 2, 'num isolado novo, só o KV vale');
  });

  test('o cron só grava e: (com expiração de 45 dias), nunca d:, e lê tudo com cacheTtl de 30 s', async (t) => {
    const env = novoEnv();
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - MIN, AGORA + MIN] });
    const desistente = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - 31 * MIN, AGORA] });
    const removido = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    capturarPushes(t, (pedido) =>
      pedido.url === desistente.assinatura.endpoint ? 503 : pedido.url === removido.assinatura.endpoint ? 410 : 201,
    );
    env.AVISOS.zerar();

    await rodarCron(env, AGORA, await novoIsolado());

    const gravacoes = env.AVISOS.ops('put');
    assert.equal(gravacoes.length, 3);
    for (const operacao of gravacoes) {
      assert.match(operacao.chave, /^e:/);
      assert.deepEqual(operacao.opcoes, { expirationTtl: VALIDADE });
    }
    const leituras = env.AVISOS.ops('get');
    assert.ok(leituras.length > 0);
    for (const operacao of leituras) assert.deepEqual(operacao.opcoes, { cacheTtl: 30 }, operacao.chave);
    assert.deepEqual(
      env.AVISOS.ops('delete').map((o) => o.chave).sort(),
      [`d:${removido.dispositivo}`, `e:${removido.dispositivo}`].sort(),
    );
  });

  test('leitura preguiçosa: e: só é lido com horário em (C − 35 min, C + 30 s] acima de criadoEm e da memória', async (t) => {
    capturarPushes(t);
    const casos = [
      [[AGORA - 35 * MIN], false],
      [[AGORA - 35 * MIN + 1], true],
      [[AGORA + 30 * SEG], true],
      [[AGORA + 30 * SEG + 1], false],
      [[AGORA - 2 * HORA, AGORA + HORA], false],
      [[], false],
    ];
    for (const [horarios, le] of casos) {
      const env = novoEnv();
      await semear(env, { horarios, enviadoAte: horarios.length ? Math.max(...horarios) : AGORA }); // já avisado
      env.AVISOS.zerar();
      await rodarCron(env, AGORA, await novoIsolado());
      assert.equal(env.AVISOS.ops('get', 'e:').length, le ? 1 : 0, JSON.stringify(horarios.map((h) => (h - AGORA) / MIN)));
    }

    const ateCriadoEm = novoEnv();
    await semear(ateCriadoEm, { criadoEm: AGORA - MIN, horarios: [AGORA - 2 * MIN, AGORA - MIN] });
    ateCriadoEm.AVISOS.zerar();
    await rodarCron(ateCriadoEm, AGORA, await novoIsolado());
    assert.equal(ateCriadoEm.AVISOS.ops('get', 'e:').length, 0, 'horário até criadoEm não conta');

    const env = novoEnv();
    await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const instancia = await novoIsolado();
    await rodarCron(env, AGORA, instancia);
    env.AVISOS.zerar();
    await rodarCron(env, AGORA + MIN, instancia);
    assert.equal(env.AVISOS.ops('get', 'e:').length, 0, 'a memória do isolado dispensa reler e:');
    await rodarCron(env, AGORA + 2 * MIN, await novoIsolado());
    assert.equal(env.AVISOS.ops('get', 'e:').length, 1, 'num isolado novo, relê');

    // Isolado que nasce com o horário já avisado: lê e: uma vez e guarda o valor lido.
    const jaAvisado = novoEnv();
    await semear(jaAvisado, { horarios: [AGORA - 5 * MIN], enviadoAte: AGORA - 5 * MIN });
    const recemNascido = await novoIsolado();
    for (let minuto = 0; minuto < 5; minuto++) await rodarCron(jaAvisado, AGORA + minuto * MIN, recemNascido);
    assert.equal(jaAvisado.AVISOS.ops('get', 'e:').length, 1, 'o e: lido também vai para a memória');
  });

  test('nada devido: nenhum push e nenhuma gravação; lê só o índice e um registro por aparelho, sem list()', async (t) => {
    const env = novoEnv();
    await semear(env, { enviadoAte: AGORA, horarios: [AGORA - 2 * HORA, AGORA + HORA] });
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA + 31 * SEG] });
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [] });
    const pushes = capturarPushes(t);

    for (let minuto = -2; minuto <= 0; minuto++) await rodarCron(env, AGORA + minuto * MIN, await novoIsolado());

    assert.equal(pushes.length, 0);
    assert.deepEqual(env.AVISOS.contagem, { get: 3 * 4, put: 0, delete: 0, list: 0 });
  });

  test('índice vazio ou ausente: uma leitura e mais nada', async (t) => {
    const pushes = capturarPushes(t);
    const ausente = novoEnv();
    await rodarCron(ausente, AGORA);
    assert.deepEqual(ausente.AVISOS.contagem, { get: 1, put: 0, delete: 0, list: 0 });

    const vazio = novoEnv();
    vazio.AVISOS.dados.set('indice', '[]');
    await rodarCron(vazio, AGORA);
    assert.deepEqual(vazio.AVISOS.contagem, { get: 1, put: 0, delete: 0, list: 0 });
    assert.equal(pushes.length, 0);
  });

  test('410 e 404 apagam d: e e:; o aparelho sai do índice na execução seguinte, numa gravação só', async (t) => {
    const env = novoEnv();
    const fica = await semear(env, { enviadoAte: AGORA, horarios: [AGORA + HORA] });
    const sumiu410 = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const sumiu404 = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    capturarPushes(t, (pedido) => (pedido.url === sumiu410.assinatura.endpoint ? 410 : 404));
    env.AVISOS.zerar();

    await rodarCron(env, AGORA);

    for (const sumiu of [sumiu410, sumiu404]) {
      assert.equal(env.AVISOS.registro(sumiu.dispositivo), null);
      assert.equal(env.AVISOS.enviado(sumiu.dispositivo), null);
    }
    assert.equal(env.AVISOS.contagem.delete, 4);
    assert.equal(env.AVISOS.contagem.put, 0, 'o índice não é regravado com a cópia lida antes do push');
    assert.equal(env.AVISOS.ids().length, 3);

    env.AVISOS.zerar();
    await rodarCron(env, AGORA + MIN);
    assert.deepEqual(env.AVISOS.indice(), [[fica.dispositivo, AGORA - DIA]]);
    assert.deepEqual(
      env.AVISOS.ops('put').map((o) => o.chave),
      ['indice'],
    );
  });

  test('sem d:, o aparelho só sai do índice depois de 10 min de criado (pode ser só atraso do KV)', async (t) => {
    capturarPushes(t);
    const env = novoEnv();
    const id = novoAparelho().dispositivo;
    env.AVISOS.dados.set('indice', JSON.stringify([[id, AGORA - 10 * MIN]]));

    await rodarCron(env, AGORA);
    assert.deepEqual(env.AVISOS.ids(), [id], 'com 10 min exatos, fica');
    await rodarCron(env, AGORA + MIN);
    assert.deepEqual(env.AVISOS.indice(), []);
  });

  test('429, 5xx e erro de rede: tenta de novo a cada minuto e desiste só dos devidos com mais de 30 min', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA, AGORA + 10 * MIN, AGORA + HORA] });
    const pushes = capturarPushes(t, () => 500);
    const instancia = await novoIsolado();

    for (let minuto = 0; minuto <= 30; minuto++) await rodarCron(env, AGORA + minuto * MIN, instancia);
    assert.equal(pushes.length, 31, 'uma tentativa por minuto');
    assert.equal(env.AVISOS.ops('put').length, 0, 'enquanto nenhum devido passa de 30 min, não grava');

    await rodarCron(env, AGORA + 31 * MIN, instancia); // o das 15:00 passou de 30 min; o das 15:10, não
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA);
    for (let minuto = 32; minuto <= 41; minuto++) await rodarCron(env, AGORA + minuto * MIN, instancia);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA + 10 * MIN);
    assert.equal(pushes.length, 42, 'o das 15:10 continuou sendo tentado até passar de 30 min');
    await rodarCron(env, AGORA + 42 * MIN, instancia);
    assert.equal(pushes.length, 42, 'depois de desistir, não insiste');
    assert.equal(env.AVISOS.ops('put').length, 2);

    for (const resposta of [429, 503, new TypeError('fetch failed')]) {
      const outro = novoEnv();
      const ap = await semear(outro, { enviadoAte: AGORA - HORA, horarios: [AGORA - 31 * MIN, AGORA] });
      const tentativas = capturarPushes(t, () => resposta);
      const iso = await novoIsolado();
      await rodarCron(outro, AGORA, iso);
      assert.equal(outro.AVISOS.enviado(ap.dispositivo), AGORA - 31 * MIN, String(resposta));
      await rodarCron(outro, AGORA + MIN, iso);
      assert.equal(tentativas.length, 2, `${resposta}: o devido recente é tentado de novo`);
    }
  });

  test('outros 4xx (400, 401, 403, 413): desiste na hora, avançando e: até o maior devido', async (t) => {
    for (const status of [400, 401, 403, 413]) {
      const env = novoEnv();
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - MIN, AGORA, AGORA + 60 * SEG] });
      const pushes = capturarPushes(t, () => status);
      const instancia = await novoIsolado();
      await rodarCron(env, AGORA, instancia);
      assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA, `${status}: sem cobertura, só os devidos`);
      await rodarCron(env, AGORA + MIN, await novoIsolado());
      assert.equal(pushes.length, 2, `${status}: o horário seguinte ainda sai`);
      await rodarCron(env, AGORA + 2 * MIN, await novoIsolado());
      assert.equal(pushes.length, 2, `${status}: nada é repetido`);
    }
  });

  test('3xx e 2xx fora de 200–202 não contam como entrega: tenta de novo', async (t) => {
    for (const status of [302, 203, 204]) {
      const env = novoEnv();
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
      const pushes = capturarPushes(t, () => status);
      await rodarCron(env, AGORA, await novoIsolado());
      await rodarCron(env, AGORA + MIN, await novoIsolado());
      assert.equal(pushes.length, 2, String(status));
      assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA - HORA);
    }
    for (const status of [200, 201, 202]) {
      const env = novoEnv();
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
      capturarPushes(t, () => status);
      await rodarCron(env, AGORA, await novoIsolado());
      assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA, String(status));
    }
  });

  test('vários aparelhos: a falha de um não atrapalha os outros; sem d: e fora da carência, sai do índice', async (t) => {
    const env = novoEnv();
    const ok = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - MIN] });
    const falha = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const quieto = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA + HORA] });
    const corrompido = novoAparelho().dispositivo;
    env.AVISOS.dados.set(`d:${corrompido}`, '{não é json');
    const fantasma = novoAparelho().dispositivo; // no índice, sem registro
    const recente = novoAparelho().dispositivo; // sem registro, mas criado há 5 min
    env.AVISOS.dados.set(
      'indice',
      JSON.stringify([...env.AVISOS.indice(), [corrompido, AGORA - DIA], [fantasma, AGORA - DIA], [recente, AGORA - 5 * MIN]]),
    );
    const pushes = capturarPushes(t, (pedido) => (pedido.url === falha.assinatura.endpoint ? 503 : 201));
    env.AVISOS.zerar();

    await rodarCron(env, AGORA, await novoIsolado());

    assert.deepEqual(pushes.map((p) => p.url).sort(), [ok.assinatura.endpoint, falha.assinatura.endpoint].sort());
    assert.equal(env.AVISOS.enviado(ok.dispositivo), AGORA - MIN);
    assert.equal(env.AVISOS.enviado(falha.dispositivo), AGORA - HORA);
    assert.equal(env.AVISOS.enviado(quieto.dispositivo), AGORA - HORA);
    assert.deepEqual(env.AVISOS.ids(), [ok.dispositivo, falha.dispositivo, quieto.dispositivo, recente]);
    assert.equal(env.AVISOS.contagem.get, 1 + 6 + 2, 'índice, um registro por aparelho e e: de quem tinha horário na janela');
    assert.equal(env.AVISOS.contagem.put, 2, 'e: de quem recebeu e o índice');
  });

  test('leitura de d: que falha: o aparelho fica no índice e os outros seguem', async (t) => {
    const env = novoEnv();
    const instavel = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const ok = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    env.AVISOS.falharLeitura.add(`d:${instavel.dispositivo}`);
    const pushes = capturarPushes(t);
    const inicioLogs = logs.length;

    await rodarCron(env, AGORA, await novoIsolado());

    assert.deepEqual(
      pushes.map((p) => p.url),
      [ok.assinatura.endpoint],
    );
    assert.deepEqual(env.AVISOS.ids(), [instavel.dispositivo, ok.dispositivo]);
    const novosLogs = logs.slice(inicioLogs).join('\n');
    assert.match(novosLogs, /"erros":\{"Error: KV GET failed for d:…: 503 Service Unavailable":1\}/);
    assert.ok(!novosLogs.includes(instavel.dispositivo), 'a mensagem do erro perde o identificador');

    env.AVISOS.falharLeitura.clear();
    await rodarCron(env, AGORA + MIN, await novoIsolado());
    assert.equal(pushes.length, 2, 'no minuto seguinte, sai');
  });

  test('no máximo 6 conexões abertas ao mesmo tempo, com 20 aparelhos devidos', async (t) => {
    const env = novoEnv();
    for (let i = 0; i < 20; i++) await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const sonda = novaSonda();
    env.AVISOS.sonda = sonda;
    env.AVISOS.atraso = 2;
    const pushes = capturarPushes(t, async () => {
      sonda.abrir();
      await esperar(5);
      sonda.fechar();
      return 201;
    });

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 20);
    assert.ok(sonda.maximo <= 6, `máximo de ${sonda.maximo} conexões`);
    assert.ok(sonda.maximo >= 2, 'os aparelhos são processados em paralelo');
    assert.equal(env.AVISOS.contagem.put, 20);
  });

  test('usa o scheduledTime como agora, não o relógio da máquina', async (t) => {
    fixarRelogio(t, AGORA + 10 * DIA);
    const env = novoEnv();
    const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA, AGORA + HORA] });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 1);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA);
    await conferirJwt(pushes[0], { endpoint: aparelho.assinatura.endpoint, agora: AGORA });
  });

  test('se a gravação de e: falhar depois do push, o minuto seguinte não repete o push (mesmo isolado)', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA, AGORA + 2 * MIN] });
    const pushes = capturarPushes(t);
    const instancia = await novoIsolado();
    env.AVISOS.falharPut = true;
    const inicioLogs = logs.length;

    await rodarCron(env, AGORA, instancia);
    await rodarCron(env, AGORA + MIN, instancia);

    assert.equal(pushes.length, 1);
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA - HORA, 'o KV ficou para trás');
    assert.match(logs.slice(inicioLogs).join('\n'), /"erros":\{"Error: KV put\(\) limit exceeded for the day\.":1\}/);

    env.AVISOS.falharPut = false;
    await rodarCron(env, AGORA + 2 * MIN, instancia);
    assert.equal(pushes.length, 2, 'o horário seguinte sai normalmente');
    assert.equal(env.AVISOS.enviado(aparelho.dispositivo), AGORA + 2 * MIN);
  });

  test('aparelho recém-registrado pelo PUT recebe o push no minuto do horário', async (t) => {
    fixarRelogio(t, AGORA - 5 * MIN);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [AGORA - 10 * MIN, AGORA] });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA - MIN);
    assert.equal(pushes.length, 0, 'o horário anterior à inscrição não dispara');

    await rodarCron(env, AGORA);
    assert.equal(pushes.length, 1);
    assert.equal(pushes[0].url, aparelho.assinatura.endpoint);
  });

  test('índice no formato antigo (lista de strings): o cron envia e tira quem não tem registro', async (t) => {
    const env = novoEnv();
    const vivo = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const morto = novoAparelho().dispositivo;
    env.AVISOS.dados.set('indice', JSON.stringify([vivo.dispositivo, morto, 42, 'lixo']));
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 1);
    assert.deepEqual(env.AVISOS.indice(), [[vivo.dispositivo, 0]]);
  });

  test('o log do cron só tem contagens por status, sem identificador nem endereço', async (t) => {
    const env = novoEnv();
    const respostas = new Map();
    for (const resposta of [201, 201, 410, 500, new TypeError('fetch failed')]) {
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
      respostas.set(aparelho.assinatura.endpoint, resposta);
    }
    const corrompido = novoAparelho().dispositivo;
    env.AVISOS.dados.set(`d:${corrompido}`, `{"chaveHash":"${hexAleatorio(32)}"`);
    env.AVISOS.dados.set('indice', JSON.stringify([...env.AVISOS.indice(), [corrompido, AGORA - DIA]]));
    capturarPushes(t, (pedido) => respostas.get(pedido.url));
    const inicioLogs = logs.length;

    await rodarCron(env, AGORA, await novoIsolado());

    const novos = logs.slice(inicioLogs);
    const linhas = novos.filter((linha) => linha.startsWith('log: '));
    assert.equal(linhas.length, 1);
    assert.deepEqual(JSON.parse(linhas[0].slice('log: '.length)), {
      cron: new Date(AGORA).toISOString(),
      status: { 0: 1, 201: 2, 410: 1, 500: 1 },
      semPush: 0,
      foraDoIndice: 1,
      erros: {},
    });
    const texto = novos.join('\n');
    assert.doesNotMatch(texto, /[0-9a-f]{16,}/i, 'nenhum identificador');
    assert.doesNotMatch(texto, /https?:|googleapis/, 'nenhum endereço');
  });
});

// ---------------------------------------------------------------- corridas do KV

// Reproduções da revisão (rev-servidor/corridas.mjs) contra o worker de agora, num KV com
// atraso de consistência. "GRU" é o local do celular; "Y" e "Z", os das máquinas do cron.
describe('corridas do KV (consistência eventual)', () => {
  const T0 = Date.UTC(2026, 11, 8, 17, 0, 0); // 14:00 em Brasília

  function montarNuvem(t) {
    const relogio = { agora: T0 };
    Date.now = () => relogio.agora;
    t.after(() => {
      Date.now = relogioReal;
    });
    const nuvem = new KVNuvem(relogio);
    const envEm = (local) => ({
      AVISOS: nuvem.em(local),
      VAPID_PUBLICA: VAPID.publica,
      VAPID_PRIVADA: VAPID.privada,
      CONVITE,
    });
    // O relógio do KV anda até a hora da execução; a lógica usa o scheduledTime.
    const cron = (instancia, env, minuto, atraso = 2 * SEG) => {
      relogio.agora = minuto + atraso;
      return rodarCron(env, minuto, instancia);
    };
    return { relogio, nuvem, envEm, cron };
  }

  const putEm = (instancia, env, aparelho, horarios) =>
    chamar(env, 'PUT', '/v1/dispositivo', { ...aparelho, convite: CONVITE, horarios }, { instancia });

  test('PUT durante o push: o cron não regrava d:, e o horário novo sai na hora', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const y = envEm('Y');
    const app = await novoIsolado();
    const isoCron = await novoIsolado();
    const aparelho = aparelhoCompleto();
    assert.equal((await putEm(app, gru, aparelho, [T0 + 30 * MIN, T0 + 6 * HORA])).status, 200);

    const novos = [T0 + 30 * MIN, T0 + 45 * MIN, T0 + 6 * HORA];
    const pushes = capturarPushes(t, async () => {
      if (relogio.agora < T0 + 31 * MIN) {
        const antes = relogio.agora;
        relogio.agora = T0 + 30 * MIN + 3 * SEG; // o usuário salva um compromisso com aviso às 14:45
        assert.equal((await putEm(app, gru, aparelho, novos)).status, 200);
        relogio.agora = antes + 4 * SEG;
      }
      return 201;
    });
    for (let m = 30; m <= 46; m++) await cron(isoCron, y, T0 + m * MIN);

    assert.deepEqual(nuvem.ver(`d:${aparelho.dispositivo}`).horarios, novos);
    assert.deepEqual(
      pushes.map((p) => p.quando),
      [T0 + 30 * MIN + 2 * SEG, T0 + 45 * MIN + 2 * SEG],
    );
    assert.equal(nuvem.porPrefixo.put['d:'], 2, 'só os PUTs gravaram d:');
  });

  test('PUT pouco antes do push, lido velho no local do cron: o horário novo não se perde', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const y = envEm('Y');
    const app = await novoIsolado();
    const isoCron = await novoIsolado();
    const aparelho = aparelhoCompleto();
    await putEm(app, gru, aparelho, [T0 + 30 * MIN, T0 + 6 * HORA]);
    const pushes = capturarPushes(t);

    for (let m = 1; m <= 28; m++) await cron(isoCron, y, T0 + m * MIN);
    await cron(isoCron, y, T0 + 29 * MIN, 50 * SEG); // execução atrasada: lê d: às 14:29:50
    relogio.agora = T0 + 29 * MIN + 55 * SEG;
    const novos = [T0 + 30 * MIN, T0 + 45 * MIN, T0 + 6 * HORA];
    assert.equal((await putEm(app, gru, aparelho, novos)).status, 200);
    await cron(isoCron, y, T0 + 30 * MIN, SEG); // lê às 14:30:01, com o cache de 11 s
    const vistoPeloCron = JSON.parse(nuvem.cacheDe('Y').get(`d:${aparelho.dispositivo}`).texto).horarios;
    assert.deepEqual(vistoPeloCron, [T0 + 30 * MIN, T0 + 6 * HORA], 'o cron leu o registro velho');
    for (let m = 31; m <= 46; m++) await cron(isoCron, y, T0 + m * MIN);

    assert.deepEqual(nuvem.ver(`d:${aparelho.dispositivo}`).horarios, novos);
    assert.deepEqual(
      pushes.map((p) => p.quando),
      [T0 + 30 * MIN + SEG, T0 + 45 * MIN + 2 * SEG],
    );
  });

  test('PUT logo depois do push não faz o push se repetir num isolado novo, noutro local', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const app = await novoIsolado();
    const aparelho = aparelhoCompleto();
    await putEm(app, gru, aparelho, [T0 + 30 * MIN, T0 + 6 * HORA]);
    relogio.agora = T0 + 29 * MIN + 50 * SEG;
    await putEm(app, gru, aparelho, [T0 + 30 * MIN, T0 + 2 * HORA, T0 + 6 * HORA]);
    const pushes = capturarPushes(t);

    await cron(await novoIsolado(), envEm('Y'), T0 + 30 * MIN); // envia o das 14:30
    relogio.agora = T0 + 30 * MIN + 30 * SEG; // o usuário abre o aviso e acrescenta um compromisso
    await putEm(app, gru, aparelho, [T0 + 30 * MIN, T0 + 2 * HORA, T0 + 3 * HORA, T0 + 6 * HORA]);
    for (let m = 31; m <= 40; m++) await cron(await novoIsolado(), envEm(m % 2 ? 'Z' : 'Y'), T0 + m * MIN);

    assert.equal(pushes.length, 1);
    assert.equal(Number(nuvem.lerCentral(`e:${aparelho.dispositivo}`)), T0 + 30 * MIN);
    assert.equal(nuvem.porPrefixo.put['e:'], 1, 'só o cron gravou e:, uma vez');
  });

  test('410 no cron e inscrição nova no mesmo instante: o aparelho novo fica no índice e recebe o push', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const app = await novoIsolado();
    const velho = aparelhoCompleto();
    const outro = aparelhoCompleto();
    const novo = aparelhoCompleto();
    await putEm(app, gru, velho, [T0 + 10 * MIN]);
    await putEm(app, gru, outro, [T0 + 6 * HORA]);

    const pushes = capturarPushes(t, async (pedido) => {
      if (pedido.url === velho.assinatura.endpoint) {
        const antes = relogio.agora;
        relogio.agora = T0 + 10 * MIN + 3 * SEG; // um celular novo se inscreve durante o push
        assert.equal((await putEm(app, gru, novo, [T0 + 20 * MIN])).status, 200);
        relogio.agora = antes + 4 * SEG;
        return 410;
      }
      return 201;
    });
    const isoCron = await novoIsolado();
    for (let m = 10; m <= 21; m++) await cron(isoCron, envEm('Y'), T0 + m * MIN);

    assert.deepEqual(nuvem.ids().sort(), [outro.dispositivo, novo.dispositivo].sort());
    assert.equal(nuvem.lerCentral(`d:${velho.dispositivo}`), null);
    assert.deepEqual(
      pushes.filter((p) => p.url === novo.assinatura.endpoint).map((p) => p.quando),
      [T0 + 20 * MIN + 2 * SEG],
    );
  });

  test('PUT com índice velho que ressuscita um aparelho apagado: o cron o tira de novo no minuto seguinte', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const app = await novoIsolado();
    const isoCron = await novoIsolado();
    const velho = aparelhoCompleto();
    const outro = aparelhoCompleto();
    await putEm(app, gru, velho, [T0 + 10 * MIN]);
    await putEm(app, gru, outro, [T0 + 6 * HORA]);
    capturarPushes(t, (pedido) => (pedido.url === velho.assinatura.endpoint ? 410 : 201));

    await cron(isoCron, envEm('Y'), T0 + 10 * MIN); // 410: apaga d: e e: do velho
    relogio.agora = T0 + 10 * MIN + 50 * SEG;
    await putEm(app, gru, outro, [T0 + 6 * HORA, T0 + 7 * HORA]); // GRU guarda o índice [velho, outro]
    await cron(isoCron, envEm('Y'), T0 + 11 * MIN); // tira o velho do índice
    assert.deepEqual(nuvem.ids(), [outro.dispositivo]);

    relogio.agora = T0 + 11 * MIN + 10 * SEG;
    const novo = aparelhoCompleto();
    await putEm(app, gru, novo, [T0 + HORA]); // GRU ainda tem o índice de 20 s atrás
    assert.deepEqual(nuvem.ids(), [velho.dispositivo, outro.dispositivo, novo.dispositivo], 'o velho voltou');

    await cron(isoCron, envEm('Y'), T0 + 12 * MIN);
    assert.deepEqual(nuvem.ids(), [outro.dispositivo, novo.dispositivo]);
    nuvem.zerar();
    for (let m = 13; m < 60; m++) await cron(isoCron, envEm('Y'), T0 + m * MIN);
    assert.deepEqual(nuvem.ids(), [outro.dispositivo, novo.dispositivo]);
    assert.equal(nuvem.contagem.get, 47 * 3, 'cada minuto lê o índice e os dois registros, sem fantasma');
    assert.equal(nuvem.contagem.put, 0);
  });

  test('aparelho apagado que se inscreve logo de novo não sai do índice por uma leitura negativa velha', async (t) => {
    const { relogio, nuvem, envEm, cron } = montarNuvem(t);
    const gru = envEm('GRU');
    const y = envEm('Y');
    const app = await novoIsolado();
    const isoCron = await novoIsolado();
    const aparelho = aparelhoCompleto();
    await putEm(app, gru, aparelho, [T0 + 10 * MIN, T0 + HORA]);
    let primeiro = true;
    const pushes = capturarPushes(t, () => {
      const status = primeiro ? 410 : 201;
      primeiro = false;
      return status;
    });

    await cron(isoCron, y, T0 + 10 * MIN); // 410: Y guarda "d: ausente" em cache
    relogio.agora = T0 + 10 * MIN + 20 * SEG;
    const reinscrito = { ...aparelho, assinatura: novaAssinatura() };
    assert.equal((await putEm(app, gru, reinscrito, [T0 + 15 * MIN, T0 + HORA])).status, 200);
    assert.deepEqual(nuvem.ver('indice'), [[aparelho.dispositivo, T0 + 10 * MIN + 20 * SEG]]);

    await cron(isoCron, y, T0 + 11 * MIN, SEG); // Y ainda vê o d: ausente de 59 s atrás
    assert.deepEqual(nuvem.ids(), [aparelho.dispositivo], 'a carência conta do criadoEm novo');
    for (let m = 12; m <= 15; m++) await cron(isoCron, y, T0 + m * MIN);
    assert.deepEqual(
      pushes.map((p) => p.url),
      [aparelho.assinatura.endpoint, reinscrito.assinatura.endpoint],
    );
  });

  test('estranho sem convite não ocupa vaga nem gasta gravação; vagas de registros expirados se liberam', async (t) => {
    const { relogio, nuvem, envEm } = montarNuvem(t);
    const instancia = await novoIsolado();
    const atacante = envEm('ATK');
    for (let i = 0; i < 25; i++) {
      const resposta = await chamar(atacante, 'PUT', '/v1/dispositivo', { ...aparelhoCompleto(), horarios: [] }, { origem: null, instancia });
      assert.equal(resposta.status, 403);
    }
    const chute = await chamar(
      atacante,
      'PUT',
      '/v1/dispositivo',
      { ...aparelhoCompleto(), convite: 'chute_0123456789abcdefghij', horarios: [] },
      { origem: null, instancia },
    );
    assert.equal(chute.status, 403);
    assert.equal(nuvem.contagem.put, 0);
    assert.equal(nuvem.contagem.delete, 0);

    // 20 celulares registrados e abandonados: 46 dias depois, os registros expiraram.
    const gru = envEm('GRU');
    for (let i = 0; i < 20; i++) await putEm(instancia, gru, aparelhoCompleto(), [T0 + HORA]);
    relogio.agora = T0 + 46 * DIA;
    nuvem.zerar();
    const celular = aparelhoCompleto();
    const resposta = await putEm(instancia, gru, celular, [T0 + 46 * DIA + HORA]);
    assert.equal(resposta.status, 200);
    assert.deepEqual(nuvem.ids(), [celular.dispositivo]);
    assert.equal(nuvem.contagem.get, 22);
    assert.equal(nuvem.contagem.put, 2);
  });

  test('custo de um dia (15 avisos e o resumo por aparelho, 30 mudanças no principal) cabe no plano grátis', async (t) => {
    const relogio = { agora: T0 };
    Date.now = () => relogio.agora;
    t.after(() => {
      Date.now = relogioReal;
      globalThis.fetch = fetchProibido;
    });
    let pushes = 0;
    globalThis.fetch = async () => {
      pushes++;
      return new Response(null, { status: 201 });
    };
    const inicioDia = Date.UTC(2026, 11, 9, 0, 0, 0);
    const avisos = (k) =>
      [
        inicioDia + 10.5 * HORA, // resumo das 07:30 em Brasília
        ...Array.from({ length: 15 }, (_, i) => inicioDia + (8 + i) * HORA + ((k * 7 + i * 13) % 60) * MIN),
      ].sort((a, b) => a - b);

    async function medir(n, frio) {
      relogio.agora = inicioDia - HORA;
      pushes = 0;
      const nuvem = new KVNuvem(relogio);
      const envEm = (local) => ({ AVISOS: nuvem.em(local), VAPID_PUBLICA: VAPID.publica, VAPID_PRIVADA: VAPID.privada, CONVITE });
      const gru = envEm('GRU');
      const app = await novoIsolado();
      const aparelhos = Array.from({ length: n }, aparelhoCompleto);
      for (const [k, aparelho] of aparelhos.entries()) await putEm(app, gru, aparelho, avisos(k));
      nuvem.zerar();
      // Frio: um rodízio de 40 isolados. Cada um volta 40 min depois, quando a memória dele
      // já não alcança a janela de 35 min, e por isso se comporta como um isolado novo.
      const rodizio = [];
      for (let i = 0; i < (frio ? 40 : 1); i++) rodizio.push(await novoIsolado());
      const extras = [];
      for (let m = 0; m < 1440; m++) {
        const minuto = inicioDia + m * MIN;
        if (m % 48 === 7) {
          relogio.agora = minuto + 20 * SEG;
          extras.push(minuto + 2 * HORA);
          const lista = [...avisos(0), ...extras].filter((h) => h > relogio.agora && h <= relogio.agora + 35 * DIA);
          assert.equal((await putEm(app, gru, aparelhos[0], lista)).status, 200);
        }
        relogio.agora = minuto + 2 * SEG;
        await rodarCron(envEm('Y'), minuto, rodizio[m % rodizio.length]);
      }
      return { ...nuvem.contagem, porPrefixo: nuvem.porPrefixo, pushes };
    }

    for (const [n, frio] of [
      [1, false],
      [3, false],
      [3, true],
      [20, false],
      [20, true],
    ]) {
      const c = await medir(n, frio);
      t.diagnostic(
        `N=${n} ${frio ? 'isolado frio' : 'isolado quente'}: leituras ${c.get} (e: ${c.porPrefixo.get['e:'] ?? 0}), ` +
          `gravações ${c.put} (d: ${c.porPrefixo.put['d:'] ?? 0}, e: ${c.porPrefixo.put['e:'] ?? 0}), exclusões ${c.delete}, pushes ${c.pushes}`,
      );
      assert.equal(c.list, 0);
      assert.equal(c.delete, 0);
      assert.equal(c.porPrefixo.put['d:'], 30, 'd: só nas 30 mudanças');
      assert.equal(c.porPrefixo.put.indice, undefined, 'o índice não muda');
      assert.equal(c.porPrefixo.put['e:'], c.pushes, 'uma gravação de e: por push');
      assert.ok(c.pushes <= 16 * n + 30 && c.pushes >= 16 * n, 'no máximo um push por horário (vizinhos de 90 s dividem)');
      assert.ok(c.get - (c.porPrefixo.get['e:'] ?? 0) <= 1440 * (1 + n) + 60, 'índice e registros: 1.440·(1+N), mais os PUTs');
      assert.ok(c.get < 100_000 && c.put < 1_000, 'dentro do plano grátis');
    }
  });
});
