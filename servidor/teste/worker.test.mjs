// Testes do servidor de avisos (node --test, sem dependências).
// Importam o worker.js e simulam o ambiente: KV num Map que conta cada operação,
// as variáveis VAPID e o fetch global, que captura os pushes.

import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import worker from '../worker.js';

const BASE = 'https://agenda-avisos.exemplo.workers.dev';
const ORIGEM = 'https://getpedrostack.github.io';
const SUB_PADRAO = 'https://getpedrostack.github.io/agenda/';
const SEG = 1000;
const MIN = 60 * SEG;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const AGORA = Date.UTC(2026, 11, 8, 15, 0, 0); // um minuto cheio, como o scheduledTime do cron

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

// ---------------------------------------------------------------- simulações

class KVFalso {
  constructor() {
    this.dados = new Map();
    this.contagem = { get: 0, put: 0, delete: 0, list: 0 };
    this.falharPut = false;
    this.atraso = 0;
    this.sonda = null;
  }

  async #operar(tipo, acao) {
    this.contagem[tipo]++;
    this.sonda?.abrir();
    try {
      if (this.atraso) await esperar(this.atraso);
      return acao();
    } finally {
      this.sonda?.fechar();
    }
  }

  get(chave, opcoes) {
    return this.#operar('get', () => {
      if (!this.dados.has(chave)) return null;
      const tipo = typeof opcoes === 'string' ? opcoes : (opcoes?.type ?? 'text');
      const texto = this.dados.get(chave);
      return tipo === 'json' ? JSON.parse(texto) : texto;
    });
  }

  put(chave, valor) {
    return this.#operar('put', () => {
      if (this.falharPut) throw new Error('KV: limite de gravações do dia (simulado)');
      if (typeof valor !== 'string') throw new TypeError('o worker deve gravar texto');
      this.dados.set(chave, valor);
    });
  }

  delete(chave) {
    return this.#operar('delete', () => {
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

  indice() {
    const texto = this.dados.get('indice');
    return texto === undefined ? [] : JSON.parse(texto);
  }

  zerar() {
    for (const tipo of Object.keys(this.contagem)) this.contagem[tipo] = 0;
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
  return { AVISOS: new KVFalso(), VAPID_PUBLICA: VAPID.publica, VAPID_PRIVADA: VAPID.privada, ...extras };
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
const contexto = () => ({ waitUntil() {}, passThroughOnException() {} });

async function chamar(env, metodo, caminho, corpo, { origem = ORIGEM, cabecalhos = {} } = {}) {
  const headers = new Headers(cabecalhos);
  if (origem !== null) headers.set('origin', origem);
  const init = { method: metodo, headers };
  if (corpo !== undefined) {
    const cru = typeof corpo === 'string' || corpo instanceof Uint8Array || corpo instanceof ReadableStream;
    init.body = cru ? corpo : JSON.stringify(corpo);
    if (corpo instanceof ReadableStream) init.duplex = 'half';
    if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  }
  const resposta = await worker.fetch(new Request(BASE + caminho, init), env, contexto());
  const texto = await resposta.text();
  return { status: resposta.status, headers: resposta.headers, texto, json: texto ? JSON.parse(texto) : null };
}

const put = (env, corpo, opcoes) => chamar(env, 'PUT', '/v1/dispositivo', corpo, opcoes);
const apagar = (env, corpo, opcoes) => chamar(env, 'DELETE', '/v1/dispositivo', corpo, opcoes);
const pedirTeste = (env, corpo, opcoes) => chamar(env, 'POST', '/v1/teste', corpo, opcoes);
const rodarCron = (env, agora) =>
  worker.scheduled({ type: 'scheduled', cron: '* * * * *', scheduledTime: agora }, env, contexto());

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

// Registra pelo PUT, como o app faria.
async function registrarPorPut(env, { horarios, assinatura = novaAssinatura(), aparelho = novoAparelho() } = {}) {
  const resposta = await put(env, { ...aparelho, assinatura, horarios: horarios ?? [Date.now() + HORA] });
  assert.equal(resposta.status, 200, resposta.texto);
  return { ...aparelho, assinatura };
}

// Grava o registro direto no KV simulado (sem contar operações), para os testes do cron.
async function semear(env, { horarios, enviadoAte, assinatura = novaAssinatura(), criadoEm = AGORA - DIA }) {
  const aparelho = novoAparelho();
  const registro = {
    chaveHash: await sha256Hex(aparelho.chave),
    assinatura: { endpoint: assinatura.endpoint, keys: assinatura.keys },
    horarios,
    enviadoAte,
    criadoEm,
    atualizadoEm: criadoEm,
  };
  env.AVISOS.dados.set(`d:${aparelho.dispositivo}`, JSON.stringify(registro));
  env.AVISOS.dados.set('indice', JSON.stringify([...env.AVISOS.indice(), aparelho.dispositivo]));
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

// ---------------------------------------------------------------- VAPID e push

describe('VAPID e push', () => {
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

  test('o push é um POST sem corpo com TTL, Urgency, Topic, Authorization e Content-Length: 0', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 1);
    const [pedido] = pushes;
    assert.equal(pedido.url, aparelho.assinatura.endpoint);
    assert.equal(pedido.metodo, 'POST');
    assert.equal(pedido.corpo ?? null, null);
    assert.equal(pedido.cabecalhos.get('ttl'), '1800');
    assert.equal(pedido.cabecalhos.get('urgency'), 'high');
    assert.equal(pedido.cabecalhos.get('topic'), 'agenda');
    assert.equal(pedido.cabecalhos.get('content-length'), '0');
    assert.match(pedido.cabecalhos.get('authorization'), /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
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
      assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA - HORA);

      const novosLogs = logs.slice(inicioLogs).join('\n');
      assert.doesNotMatch(novosLogs, /SEGREDO/);
      assert.doesNotMatch(novosLogs, new RegExp(JSON.parse(VAPID.privada).d));
    }
    assert.equal(pushes.length, 0);
  });

  test('gerar-vapid.mjs imprime um par (pública de 65 bytes e JWK numa linha) que o worker usa', async (t) => {
    const script = fileURLToPath(new URL('../gerar-vapid.mjs', import.meta.url));
    const saida = execFileSync(process.execPath, [script], { encoding: 'utf8' }).split(/\r?\n/);
    const publica = saida.find((linha) => /^[\w-]{87}$/.test(linha));
    const linhasJwk = saida.filter((linha) => linha.startsWith('{'));
    assert.ok(publica, 'linha com a chave pública');
    assert.equal(linhasJwk.length, 1, 'a JWK privada vem numa linha só');
    const bytes = deB64url(publica);
    assert.equal(bytes.length, 65);
    assert.equal(bytes[0], 0x04);
    const jwk = JSON.parse(linhasJwk[0]);
    assert.deepEqual(Object.keys(jwk).sort(), ['crv', 'd', 'kty', 'x', 'y']);
    assert.equal(jwk.kty, 'EC');
    assert.equal(jwk.crv, 'P-256');

    const env = novoEnv({ VAPID_PUBLICA: publica, VAPID_PRIVADA: linhasJwk[0] });
    const aparelho = await semear(env, { horarios: [AGORA], enviadoAte: AGORA - HORA });
    const pushes = capturarPushes(t);
    await rodarCron(env, AGORA);
    assert.equal(pushes.length, 1);
    await conferirJwt(pushes[0], { endpoint: aparelho.assinatura.endpoint, agora: AGORA, publica });
  });
});

// ---------------------------------------------------------------- PUT /v1/dispositivo

describe('PUT /v1/dispositivo', () => {
  test('registro novo exige assinatura; com ela grava só o hash da chave, a assinatura limpa, os horários e o índice', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();
    const assinatura = novaAssinatura();

    const semAssinatura = await put(env, { ...aparelho, horarios: [AGORA + HORA] });
    assert.equal(semAssinatura.status, 400);
    assert.equal(semAssinatura.json.erro, 'invalido');
    assert.match(semAssinatura.json.detalhe, /assinatura/);
    assert.equal(env.AVISOS.contagem.put, 0);

    const resposta = await put(env, {
      ...aparelho,
      assinatura,
      horarios: [AGORA + 2 * HORA, AGORA + HORA],
      titulo: 'Dentista', // campo estranho: ignorado
    });
    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, total: 2, proximo: AGORA + HORA });

    const registro = env.AVISOS.registro(aparelho.dispositivo);
    assert.deepEqual(registro, {
      chaveHash: await sha256Hex(aparelho.chave),
      assinatura: { endpoint: assinatura.endpoint, keys: assinatura.keys },
      horarios: [AGORA + HORA, AGORA + 2 * HORA],
      enviadoAte: AGORA, // horário que já passou na inscrição não dispara push
      criadoEm: AGORA,
      atualizadoEm: AGORA,
    });
    assert.deepEqual(env.AVISOS.indice(), [aparelho.dispositivo]);
    const tudo = [...env.AVISOS.dados.values()].join('\n');
    assert.ok(!tudo.includes(aparelho.chave), 'a chave em si nunca é guardada');
    assert.ok(!tudo.includes('Dentista'));
  });

  test('ordena, tira os repetidos e responde o próximo horário depois de agora (ou null)', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();
    const assinatura = novaAssinatura();

    const resposta = await put(env, {
      ...aparelho,
      assinatura,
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

  test('atualização sem assinatura troca os horários e não mexe em enviadoAte nem na assinatura', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = await registrarPorPut(env, { horarios: [AGORA + HORA] });
    const guardado = env.AVISOS.registro(aparelho.dispositivo);
    guardado.enviadoAte = AGORA - 5 * MIN; // como se o cron já tivesse enviado
    env.AVISOS.dados.set(`d:${aparelho.dispositivo}`, JSON.stringify(guardado));

    fixarRelogio(t, AGORA + MIN);
    const resposta = await put(env, {
      dispositivo: aparelho.dispositivo,
      chave: aparelho.chave,
      horarios: [AGORA + 2 * HORA],
    });

    assert.equal(resposta.status, 200);
    const registro = env.AVISOS.registro(aparelho.dispositivo);
    assert.deepEqual(registro.horarios, [AGORA + 2 * HORA]);
    assert.equal(registro.enviadoAte, AGORA - 5 * MIN);
    assert.deepEqual(registro.assinatura, guardado.assinatura);
    assert.equal(registro.criadoEm, AGORA);
    assert.equal(registro.atualizadoEm, AGORA + MIN);
  });

  test('assinatura nova num registro existente substitui a anterior', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const nova = novaAssinatura('web.push.apple.com', '/QK');

    const resposta = await put(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave, assinatura: nova, horarios: [] });

    assert.equal(resposta.status, 200);
    assert.deepEqual(env.AVISOS.registro(aparelho.dispositivo).assinatura, { endpoint: nova.endpoint, keys: nova.keys });
  });

  test('chave errada: 403 e nada muda', async () => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const antes = env.AVISOS.dados.get(`d:${aparelho.dispositivo}`);
    env.AVISOS.zerar();

    const resposta = await put(env, {
      dispositivo: aparelho.dispositivo,
      chave: hexAleatorio(32),
      assinatura: novaAssinatura(),
      horarios: [],
    });

    assert.equal(resposta.status, 403);
    assert.deepEqual(resposta.json, { ok: false, erro: 'chave' });
    assert.equal(env.AVISOS.dados.get(`d:${aparelho.dispositivo}`), antes);
    assert.equal(env.AVISOS.contagem.put, 0);
  });

  test('PUT igual ao que já está guardado não grava de novo', async () => {
    const env = novoEnv();
    const horarios = [Date.now() + HORA, Date.now() + 2 * HORA];
    const aparelho = await registrarPorPut(env, { horarios });
    env.AVISOS.zerar();

    const resposta = await put(env, { ...aparelho, horarios: [...horarios].reverse() });

    assert.equal(resposta.status, 200);
    assert.equal(env.AVISOS.contagem.put, 0);
  });

  test('aparelho que sumiu do índice (corrida entre gravações) volta no próximo PUT', async () => {
    const env = novoEnv();
    const primeiro = await registrarPorPut(env);
    const segundo = await registrarPorPut(env);
    env.AVISOS.dados.set('indice', JSON.stringify([segundo.dispositivo]));

    const resposta = await put(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave, horarios: [] });

    assert.equal(resposta.status, 200);
    assert.deepEqual(env.AVISOS.indice(), [segundo.dispositivo, primeiro.dispositivo]);
  });

  test('faixa dos horários: aceita agora − 1 dia e agora + 40 dias e recusa 1 ms além, com o pedido inteiro', async (t) => {
    fixarRelogio(t, AGORA);
    const env = novoEnv();
    const aparelho = novoAparelho();
    const assinatura = novaAssinatura();

    const pontas = await put(env, { ...aparelho, assinatura, horarios: [AGORA - DIA, AGORA + 40 * DIA] });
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
    const aparelho = novoAparelho();
    const lista = Array.from({ length: 501 }, (_, i) => AGORA + (i + 1) * MIN);

    const excesso = await put(env, { ...aparelho, assinatura: novaAssinatura(), horarios: lista });
    assert.equal(excesso.status, 400);
    assert.match(excesso.json.detalhe, /no máximo 500/);

    const limite = await put(env, { ...aparelho, assinatura: novaAssinatura(), horarios: lista.slice(0, 500) });
    assert.equal(limite.status, 200);
    assert.equal(limite.json.total, 500);
  });

  test('dispositivo e chave fora do formato: 400', async () => {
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
      const resposta = await put(env, { ...caso, assinatura: novaAssinatura(), horarios: [] });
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
      const resposta = await put(env, { ...novoAparelho(), assinatura: novaAssinatura(host, caminho), horarios: [] });
      assert.equal(resposta.status, 200, host);
    }
  });

  test('assinatura inválida ou fora dos hosts permitidos: 400 e nada é gravado', async () => {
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
      const resposta = await put(env, { ...novoAparelho(), assinatura, horarios: [] });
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
    const json = JSON.stringify({ ...aparelho, assinatura: novaAssinatura(), horarios: [AGORA + HORA] });
    const exato = json + ' '.repeat(64 * 1024 - Buffer.byteLength(json));
    assert.equal((await put(env, `${exato} `)).status, 413);
    assert.equal(env.AVISOS.contagem.get, 0, 'nenhum 413 chegou ao KV');
    assert.equal((await put(env, exato)).status, 200);
  });

  test('429 quando já há 20 aparelhos; quem está no índice continua atualizando; apagar libera a vaga', async () => {
    const env = novoEnv();
    const aparelhos = [];
    for (let i = 0; i < 20; i++) aparelhos.push(await registrarPorPut(env));
    assert.equal(env.AVISOS.indice().length, 20);

    const vigesimoPrimeiro = novoAparelho();
    const cheio = await put(env, { ...vigesimoPrimeiro, assinatura: novaAssinatura(), horarios: [] });
    assert.equal(cheio.status, 429);
    assert.deepEqual(cheio.json, { ok: false, erro: 'limite' });
    assert.equal(env.AVISOS.registro(vigesimoPrimeiro.dispositivo), null);
    assert.equal(env.AVISOS.indice().length, 20);

    const [primeiro] = aparelhos;
    const atualiza = await put(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave, horarios: [] });
    assert.equal(atualiza.status, 200);

    assert.equal((await apagar(env, { dispositivo: primeiro.dispositivo, chave: primeiro.chave })).status, 200);
    const agoraCabe = await put(env, { ...vigesimoPrimeiro, assinatura: novaAssinatura(), horarios: [] });
    assert.equal(agoraCabe.status, 200);
    assert.equal(env.AVISOS.indice().length, 20);
  });
});

// ---------------------------------------------------------------- DELETE, teste, saúde, rotas

describe('DELETE /v1/dispositivo', () => {
  test('apaga o registro e tira do índice; repetir continua 200', async () => {
    const env = novoEnv();
    const fica = await registrarPorPut(env);
    const sai = await registrarPorPut(env);

    for (let vez = 0; vez < 2; vez++) {
      const resposta = await apagar(env, { dispositivo: sai.dispositivo, chave: sai.chave });
      assert.equal(resposta.status, 200);
      assert.deepEqual(resposta.json, { ok: true });
    }
    assert.equal(env.AVISOS.registro(sai.dispositivo), null);
    assert.deepEqual(env.AVISOS.indice(), [fica.dispositivo]);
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
  test('manda um push agora e responde o status do serviço de push', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    const pushes = capturarPushes(t, () => 201);

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.json, { ok: true, status: 201 });
    assert.equal(pushes.length, 1);
    assert.equal(pushes[0].url, aparelho.assinatura.endpoint);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, env.AVISOS.registro(aparelho.dispositivo).criadoEm);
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

  test('410 do serviço de push apaga o registro e tira do índice', async (t) => {
    const env = novoEnv();
    const aparelho = await registrarPorPut(env);
    capturarPushes(t, () => 410);

    const resposta = await pedirTeste(env, { dispositivo: aparelho.dispositivo, chave: aparelho.chave });

    assert.deepEqual(resposta.json, { ok: true, status: 410 });
    assert.equal(env.AVISOS.registro(aparelho.dispositivo), null);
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
});

describe('saúde, rotas e erros', () => {
  test('GET /v1/saude responde ok e a versão, sem tocar no KV', async () => {
    const env = novoEnv();
    const resposta = await chamar(env, 'GET', '/v1/saude');
    assert.equal(resposta.status, 200);
    assert.deepEqual(Object.keys(resposta.json), ['ok', 'versao']);
    assert.equal(resposta.json.ok, true);
    assert.equal(typeof resposta.json.versao, 'string');
    assert.match(resposta.headers.get('content-type'), /^application\/json/);
    assert.equal(resposta.headers.get('cache-control'), 'no-store');
    assert.deepEqual(env.AVISOS.contagem, { get: 0, put: 0, delete: 0, list: 0 });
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
    const resposta = await put(env, { ...novoAparelho(), assinatura: novaAssinatura(), horarios: [] });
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
  test('devidos são enviadoAte < h ≤ agora + 30 s, e vários devidos saem num push só', async (t) => {
    const env = novoEnv();
    const enviadoAte = AGORA - 10 * MIN;
    const aparelho = await semear(env, {
      enviadoAte,
      horarios: [
        enviadoAte - MIN, // já enviado
        enviadoAte, // já enviado (a ponta de baixo fica de fora)
        enviadoAte + 1,
        AGORA - MIN,
        AGORA,
        AGORA + 30 * SEG, // a ponta de cima entra
        AGORA + 30 * SEG + 1, // fica para o próximo minuto
        AGORA + HORA,
      ],
    });
    const pushes = capturarPushes(t);

    await rodarCron(env, AGORA);

    assert.equal(pushes.length, 1);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA + 30 * SEG);

    await rodarCron(env, AGORA + MIN);
    assert.equal(pushes.length, 2, 'o horário de agora + 30 s + 1 ms sai no minuto seguinte');
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA + 30 * SEG + 1);
  });

  test('enviadoAte avança para o maior devido e a gravação tira os horários com mais de 1 dia', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, {
      enviadoAte: AGORA - 2 * MIN,
      horarios: [AGORA - 2 * DIA, AGORA - DIA - 1, AGORA - DIA, AGORA - 3 * MIN, AGORA - MIN, AGORA, AGORA + HORA],
    });
    capturarPushes(t);

    await rodarCron(env, AGORA);

    const registro = env.AVISOS.registro(aparelho.dispositivo);
    assert.equal(registro.enviadoAte, AGORA);
    assert.deepEqual(registro.horarios, [AGORA - DIA, AGORA - 3 * MIN, AGORA - MIN, AGORA, AGORA + HORA]);
    assert.equal(registro.chaveHash, await sha256Hex(aparelho.chave));
    assert.equal(env.AVISOS.contagem.put, 1);
  });

  test('nada devido: nenhum push e nenhuma gravação; só lê o índice e um registro por aparelho, sem list()', async (t) => {
    const env = novoEnv();
    await semear(env, { enviadoAte: AGORA, horarios: [AGORA - MIN, AGORA, AGORA + HORA] });
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA + 31 * SEG] });
    await semear(env, { enviadoAte: AGORA - HORA, horarios: [] });
    const pushes = capturarPushes(t);

    for (let minuto = -2; minuto <= 0; minuto++) await rodarCron(env, AGORA + minuto * MIN);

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

  test('410 e 404 apagam o registro e o tiram do índice, numa gravação só do índice', async (t) => {
    const env = novoEnv();
    const fica = await semear(env, { enviadoAte: AGORA, horarios: [AGORA + HORA] });
    const sumiu410 = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const sumiu404 = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    capturarPushes(t, (pedido) => (pedido.url === sumiu410.assinatura.endpoint ? 410 : 404));

    await rodarCron(env, AGORA);

    assert.equal(env.AVISOS.registro(sumiu410.dispositivo), null);
    assert.equal(env.AVISOS.registro(sumiu404.dispositivo), null);
    assert.deepEqual(env.AVISOS.indice(), [fica.dispositivo]);
    assert.equal(env.AVISOS.contagem.delete, 2);
    assert.equal(env.AVISOS.contagem.put, 1);
  });

  test('500 não avança e tenta de novo a cada minuto; com o devido mais antigo passado de 30 min, desiste', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA, AGORA + 10 * MIN, AGORA + HORA] });
    const pushes = capturarPushes(t, () => 500);

    for (let minuto = 0; minuto <= 30; minuto++) await rodarCron(env, AGORA + minuto * MIN);

    assert.equal(pushes.length, 31, 'uma tentativa por minuto');
    assert.equal(env.AVISOS.contagem.put, 0, 'falha não grava');
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA - HORA);

    await rodarCron(env, AGORA + 31 * MIN); // o devido mais antigo passou de 30 min
    assert.equal(pushes.length, 32);
    assert.equal(env.AVISOS.contagem.put, 1);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA + 10 * MIN);

    await rodarCron(env, AGORA + 32 * MIN);
    assert.equal(pushes.length, 32, 'depois de desistir, não insiste');
  });

  test('429, outros 4xx, 3xx e erro de rede também não avançam; 200 e 202 avançam', async (t) => {
    for (const resposta of [429, 400, 403, 413, 302, 503, new TypeError('fetch failed')]) {
      const env = novoEnv();
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
      const pushes = capturarPushes(t, () => resposta);
      await rodarCron(env, AGORA);
      assert.equal(pushes.length, 1);
      assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA - HORA, String(resposta));
      assert.equal(env.AVISOS.contagem.put, 0);
    }
    for (const resposta of [200, 202]) {
      const env = novoEnv();
      const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
      capturarPushes(t, () => resposta);
      await rodarCron(env, AGORA);
      assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA, String(resposta));
    }
  });

  test('vários aparelhos: cada um recebe o seu push e a falha de um não atrapalha os outros', async (t) => {
    const env = novoEnv();
    const ok = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA - MIN] });
    const falha = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA] });
    const quieto = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA + HORA] });
    const corrompido = novoAparelho().dispositivo;
    env.AVISOS.dados.set(`d:${corrompido}`, '{não é json');
    const fantasma = novoAparelho().dispositivo; // no índice, sem registro
    env.AVISOS.dados.set('indice', JSON.stringify([...env.AVISOS.indice(), corrompido, fantasma]));
    const pushes = capturarPushes(t, (pedido) => (pedido.url === falha.assinatura.endpoint ? 503 : 201));

    await rodarCron(env, AGORA);

    assert.deepEqual(pushes.map((p) => p.url).sort(), [ok.assinatura.endpoint, falha.assinatura.endpoint].sort());
    assert.equal(env.AVISOS.registro(ok.dispositivo).enviadoAte, AGORA - MIN);
    assert.equal(env.AVISOS.registro(falha.dispositivo).enviadoAte, AGORA - HORA);
    assert.equal(env.AVISOS.registro(quieto.dispositivo).enviadoAte, AGORA - HORA);
    assert.equal(env.AVISOS.indice().length, 5, 'o fantasma e o corrompido continuam no índice');
    assert.equal(env.AVISOS.contagem.get, 6);
    assert.equal(env.AVISOS.contagem.put, 1);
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
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA);
    await conferirJwt(pushes[0], { endpoint: aparelho.assinatura.endpoint, agora: AGORA });
  });

  test('se a gravação falhar depois do push, o minuto seguinte não repete o push (mesma instância)', async (t) => {
    const env = novoEnv();
    const aparelho = await semear(env, { enviadoAte: AGORA - HORA, horarios: [AGORA, AGORA + 2 * MIN] });
    const pushes = capturarPushes(t);
    env.AVISOS.falharPut = true;

    await rodarCron(env, AGORA);
    await rodarCron(env, AGORA + MIN);

    assert.equal(pushes.length, 1);
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA - HORA, 'o KV ficou para trás');

    env.AVISOS.falharPut = false;
    await rodarCron(env, AGORA + 2 * MIN);
    assert.equal(pushes.length, 2, 'o horário seguinte sai normalmente');
    assert.equal(env.AVISOS.registro(aparelho.dispositivo).enviadoAte, AGORA + 2 * MIN);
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
});
