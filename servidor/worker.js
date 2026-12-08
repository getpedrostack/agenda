// Servidor de avisos da Agenda: Cloudflare Worker em ES module, sem dependências e sem build.
//
// Acorda o celular com Web Push na hora dos avisos. Guarda só o endereço de push do
// aparelho e os instantes (epoch ms) em que deve acordá-lo. O push vai sem conteúdo:
// o service worker do app lê o espelho local e mostra o aviso.
//
// Ambiente:
//   AVISOS         KV. "d:<dispositivo>" guarda o registro; "indice", a lista de aparelhos.
//   VAPID_PRIVADA  secret com a JWK privada P-256 em JSON.
//   VAPID_PUBLICA  var com a chave pública não comprimida (65 bytes) em base64url.
//   VAPID_SUB      var opcional com o "sub" do JWT (padrão: SUB_PADRAO).
//   ORIGENS        var opcional com origens extras do CORS, separadas por vírgula.

const VERSAO = '1.0.0';

const ORIGEM_APP = 'https://getpedrostack.github.io';
const SUB_PADRAO = 'https://getpedrostack.github.io/agenda/';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const DIA = 24 * 60 * MINUTO;

const LIMITE_CORPO = 64 * 1024; // bytes; acima disso, 413
const MAX_HORARIOS = 500;
const MAX_APARELHOS = 20;
const JANELA_PASSADO = DIA; // horários aceitos de agora − 1 dia...
const JANELA_FUTURO = 40 * DIA; // ...até agora + 40 dias, com as duas pontas
const ANTECEDENCIA = 30 * SEGUNDO; // devido: enviadoAte < h ≤ agora + 30 s
const DESISTENCIA = 30 * MINUTO; // o devido mais antigo falhando há mais de 30 min: desiste
const PODA = DIA; // ao gravar depois de um envio, tira os horários < agora − 1 dia
const VALIDADE_JWT = 12 * 60 * 60; // segundos: exp = agora + 12 h
const CONEXOES = 6; // conexões simultâneas por invocação no Workers
const PRAZO_PUSH = 10 * SEGUNDO;
const MAX_ENDPOINT = 2048;

const CHAVE_INDICE = 'indice';
const CABECALHOS_PUSH = { TTL: '1800', Urgency: 'high', Topic: 'agenda' };
const METODOS_CORS = 'GET, PUT, POST, DELETE, OPTIONS';

const RE_DISPOSITIVO = /^[a-f0-9]{32}$/;
const RE_CHAVE = /^[a-f0-9]{64}$/;
const RE_HASH = /^[a-f0-9]{64}$/;
const RE_B64URL = /^[A-Za-z0-9_-]+={0,2}$/;
const RE_ENDPOINT = /^[\x21-\x7e]+$/; // ASCII visível: sem espaço, CR, LF nem caractere de controle
const RE_SUB = /^(https:\/\/|mailto:)\S+$/;

// Hosts dos serviços de push aceitos. Qualquer outro host é recusado, para o Worker
// não servir de proxy para uma URL qualquer.
const HOSTS_PUSH = new Set(['fcm.googleapis.com', 'web.push.apple.com']);
const SUFIXOS_PUSH = ['.push.services.mozilla.com', '.notify.windows.com'];

class ErroHttp extends Error {
  constructor(status, corpo) {
    super(corpo.erro);
    this.status = status;
    this.corpo = corpo;
  }
}

// Configuração VAPID ausente ou errada. A mensagem nunca traz pedaço da chave.
class ErroConfig extends Error {}

const invalido = (detalhe) => new ErroHttp(400, { ok: false, erro: 'invalido', detalhe });
const erroChave = () => new ErroHttp(403, { ok: false, erro: 'chave' });
const erroTamanho = () =>
  new ErroHttp(413, { ok: false, erro: 'tamanho', detalhe: `o corpo passa de ${LIMITE_CORPO} bytes` });

export default {
  async fetch(request, env) {
    return atender(request, env);
  },

  // O cron roda a cada minuto. "Agora" é o minuto agendado, não o relógio da execução.
  async scheduled(event, env) {
    await rodarCron(env, Number(event?.scheduledTime));
  },
};

// ---------------------------------------------------------------- HTTP

const ROTAS = new Map([
  ['/v1/dispositivo', new Map([['PUT', registrar], ['DELETE', remover]])],
  ['/v1/teste', new Map([['POST', testar]])],
  ['/v1/saude', new Map([['GET', saude]])],
]);

async function atender(request, env) {
  const origem = request.headers.get('Origin');
  const permitida = origem !== null && origensPermitidas(env).has(origem);
  const cors = { Vary: 'Origin' };
  if (permitida) cors['Access-Control-Allow-Origin'] = origem;

  try {
    // Navegador numa origem fora da lista: recusa antes de qualquer trabalho.
    // Sem Origin (curl, outro servidor) passa; o CORS só protege navegadores.
    if (origem !== null && !permitida) throw new ErroHttp(403, { ok: false, erro: 'origem' });

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Methods': METODOS_CORS,
          'Access-Control-Allow-Headers': 'content-type',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    const rota = ROTAS.get(new URL(request.url).pathname);
    if (!rota) throw new ErroHttp(404, { ok: false, erro: 'rota' });
    const manipulador = rota.get(request.method);
    if (!manipulador) {
      return responder(405, { ok: false, erro: 'metodo' }, { ...cors, Allow: [...rota.keys(), 'OPTIONS'].join(', ') });
    }
    return responder(200, await manipulador(request, env), cors);
  } catch (erro) {
    if (erro instanceof ErroHttp) return responder(erro.status, erro.corpo, cors);
    if (erro instanceof ErroConfig) {
      console.error('configuração VAPID:', erro.message);
      return responder(500, { ok: false, erro: 'vapid' }, cors);
    }
    console.error('erro interno:', descreverErro(erro));
    return responder(500, { ok: false, erro: 'interno' }, cors);
  }
}

function responder(status, corpo, extras) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extras,
    },
  });
}

function origensPermitidas(env) {
  const lista = new Set([ORIGEM_APP]);
  for (const item of String(env.ORIGENS ?? '').split(',')) {
    const texto = item.trim();
    if (!texto) continue;
    try {
      const { protocol, origin } = new URL(texto);
      if (protocol === 'https:' || protocol === 'http:') lista.add(origin);
    } catch {
      // entrada que não é URL (inclusive "*"): ignora
    }
  }
  return lista;
}

// PUT /v1/dispositivo
async function registrar(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const assinatura = dados.assinatura == null ? null : validarAssinatura(dados.assinatura);
  const horarios = validarHorarios(dados.horarios, agora);
  const kv = env.AVISOS;

  const chaveHash = await sha256Hex(chave);
  const anterior = await lerRegistro(kv, dispositivo);
  if (anterior && !igualTempoConstante(anterior.chaveHash, chaveHash)) throw erroChave();
  if (!anterior && !assinatura) throw invalido('assinatura: obrigatória para registrar um aparelho novo');

  const indice = await lerIndice(kv);
  const noIndice = indice.includes(dispositivo);
  if (!noIndice && indice.length >= MAX_APARELHOS) throw new ErroHttp(429, { ok: false, erro: 'limite' });

  const registro = {
    chaveHash,
    assinatura: assinatura ?? anterior.assinatura,
    horarios,
    // Trocar os horários não mexe em enviadoAte. Um registro novo começa em "agora":
    // horário que já passou na hora da inscrição não dispara push.
    enviadoAte: anterior ? anterior.enviadoAte : agora,
    criadoEm: anterior ? anterior.criadoEm : agora,
    atualizadoEm: agora,
  };
  // Sem mudança, não grava: o plano grátis tem só 1.000 gravações por dia.
  if (!anterior || mudou(anterior, registro)) {
    await kv.put(chaveRegistro(dispositivo), JSON.stringify(registro));
  }
  // O aparelho que sumiu do índice (corrida entre gravações) volta no próximo PUT.
  if (!noIndice) await kv.put(CHAVE_INDICE, JSON.stringify([...indice, dispositivo]));

  return { ok: true, total: horarios.length, proximo: horarios.find((h) => h > agora) ?? null };
}

// DELETE /v1/dispositivo: 200 também quando o registro não existe.
async function remover(request, env) {
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const kv = env.AVISOS;
  const chaveHash = await sha256Hex(chave);
  const registro = await lerRegistro(kv, dispositivo);
  if (registro) {
    if (!igualTempoConstante(registro.chaveHash, chaveHash)) throw erroChave();
    await apagarAparelho(kv, dispositivo);
  }
  return { ok: true };
}

// POST /v1/teste: manda agora um push sem conteúdo.
async function testar(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const kv = env.AVISOS;
  const chaveHash = await sha256Hex(chave);
  const registro = await lerRegistro(kv, dispositivo);
  if (!registro) throw new ErroHttp(404, { ok: false, erro: 'sem_registro' });
  if (!igualTempoConstante(registro.chaveHash, chaveHash)) throw erroChave();

  const vapid = await prepararVapid(env);
  const { endpoint } = registro.assinatura;
  const status = await enviarPush(endpoint, await cabecalhoVapid(vapid, new URL(endpoint).origin, agora));
  // 404/410: a inscrição morreu. Apaga como o cron faria.
  if (status === 404 || status === 410) await apagarAparelho(kv, dispositivo);
  return { ok: true, status };
}

// GET /v1/saude
async function saude() {
  return { ok: true, versao: VERSAO };
}

// ---------------------------------------------------------------- corpo e validação

async function lerJson(request) {
  const texto = await lerCorpo(request);
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw invalido('corpo: JSON inválido');
  }
  if (!eObjeto(dados)) throw invalido('corpo: precisa ser um objeto JSON');
  return dados;
}

// Lê no máximo LIMITE_CORPO bytes. Confere o Content-Length declarado e conta os bytes
// do stream: o cabeçalho pode faltar (chunked) ou mentir. Tudo antes do parse.
async function lerCorpo(request) {
  const declarado = request.headers.get('Content-Length');
  if (declarado !== null && Number(declarado) > LIMITE_CORPO) throw erroTamanho();
  if (!request.body) return '';

  const leitor = request.body.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_CORPO) {
      leitor.cancel().catch(() => {});
      throw erroTamanho();
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let posicao = 0;
  for (const parte of partes) {
    bytes.set(parte, posicao);
    posicao += parte.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw invalido('corpo: não é UTF-8 válido');
  }
}

function validarIdentidade(dados) {
  const { dispositivo, chave } = dados;
  if (typeof dispositivo !== 'string' || !RE_DISPOSITIVO.test(dispositivo)) {
    throw invalido('dispositivo: precisa ter 32 caracteres hex minúsculos');
  }
  if (typeof chave !== 'string' || !RE_CHAVE.test(chave)) {
    throw invalido('chave: precisa ter 64 caracteres hex minúsculos');
  }
  return { dispositivo, chave };
}

// Guarda só endpoint, p256dh e auth; qualquer outro campo é descartado.
function validarAssinatura(assinatura) {
  if (!eObjeto(assinatura)) throw invalido('assinatura: precisa ser um objeto');
  const { endpoint, keys } = assinatura;
  if (typeof endpoint !== 'string' || endpoint.length > MAX_ENDPOINT || !RE_ENDPOINT.test(endpoint)) {
    throw invalido('assinatura.endpoint: inválido');
  }
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw invalido('assinatura.endpoint: não é uma URL');
  }
  if (url.protocol !== 'https:') throw invalido('assinatura.endpoint: precisa ser https');
  if (url.username || url.password || url.port || url.hash) {
    throw invalido('assinatura.endpoint: sem usuário, porta ou fragmento');
  }
  if (!hostPermitido(url.hostname)) throw invalido('assinatura.endpoint: host não permitido');

  if (!eObjeto(keys)) throw invalido('assinatura.keys: precisa ser um objeto');
  const p256dh = deB64url(keys.p256dh);
  if (!p256dh || p256dh.length !== 65 || p256dh[0] !== 0x04) {
    throw invalido('assinatura.keys.p256dh: precisa ser base64url de 65 bytes começando em 0x04');
  }
  const auth = deB64url(keys.auth);
  if (!auth || auth.length !== 16) throw invalido('assinatura.keys.auth: precisa ser base64url de 16 bytes');

  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

function hostPermitido(host) {
  if (HOSTS_PUSH.has(host)) return true;
  return SUFIXOS_PUSH.some((sufixo) => host.length > sufixo.length && host.endsWith(sufixo));
}

// Inteiros em epoch ms dentro de [agora − 1 dia, agora + 40 dias]. Qualquer valor fora
// (inclusive NaN, Infinity, decimal ou texto) recusa o pedido inteiro. Volta ordenada e
// sem repetidos.
function validarHorarios(horarios, agora) {
  if (!Array.isArray(horarios)) throw invalido('horarios: precisa ser uma lista de números');
  if (horarios.length > MAX_HORARIOS) throw invalido(`horarios: no máximo ${MAX_HORARIOS}`);
  const minimo = agora - JANELA_PASSADO;
  const maximo = agora + JANELA_FUTURO;
  for (let i = 0; i < horarios.length; i++) {
    const h = horarios[i];
    if (typeof h !== 'number' || !Number.isSafeInteger(h)) {
      throw invalido(`horarios[${i}]: precisa ser um inteiro em epoch ms`);
    }
    if (h < minimo || h > maximo) {
      throw invalido(`horarios[${i}]: fora da faixa de agora − 1 dia a agora + 40 dias`);
    }
  }
  const ordenados = [...horarios].sort((a, b) => a - b);
  return ordenados.filter((h, i) => i === 0 || h !== ordenados[i - 1]);
}

// ---------------------------------------------------------------- KV

const chaveRegistro = (dispositivo) => `d:${dispositivo}`;

async function lerRegistro(kv, dispositivo) {
  const texto = await kv.get(chaveRegistro(dispositivo));
  if (texto === null) return null;
  let registro = null;
  try {
    registro = JSON.parse(texto);
  } catch {
    // cai na conferência abaixo
  }
  if (!registroValido(registro)) {
    console.error('registro corrompido, ignorado:', abreviar(dispositivo));
    return null;
  }
  return registro;
}

function registroValido(r) {
  return (
    eObjeto(r) &&
    typeof r.chaveHash === 'string' &&
    RE_HASH.test(r.chaveHash) &&
    eObjeto(r.assinatura) &&
    typeof r.assinatura.endpoint === 'string' &&
    eObjeto(r.assinatura.keys) &&
    typeof r.assinatura.keys.p256dh === 'string' &&
    typeof r.assinatura.keys.auth === 'string' &&
    Array.isArray(r.horarios) &&
    r.horarios.every((h) => Number.isSafeInteger(h)) &&
    Number.isFinite(r.enviadoAte) &&
    Number.isFinite(r.criadoEm)
  );
}

// Nunca usa list(): o plano grátis só permite 1.000 por dia, e o cron roda 1.440 vezes.
async function lerIndice(kv) {
  const texto = await kv.get(CHAVE_INDICE);
  if (texto === null) return [];
  let lista;
  try {
    lista = JSON.parse(texto);
  } catch {
    lista = null;
  }
  if (!Array.isArray(lista)) {
    console.error('índice corrompido, tratado como vazio');
    return [];
  }
  return [...new Set(lista.filter((id) => typeof id === 'string' && RE_DISPOSITIVO.test(id)))];
}

async function tirarDoIndice(kv, dispositivos) {
  const indice = await lerIndice(kv);
  const restante = indice.filter((id) => !dispositivos.has(id));
  if (restante.length !== indice.length) await kv.put(CHAVE_INDICE, JSON.stringify(restante));
}

async function apagarAparelho(kv, dispositivo) {
  await kv.delete(chaveRegistro(dispositivo));
  enviadosNaMemoria.delete(dispositivo);
  await tirarDoIndice(kv, new Set([dispositivo]));
}

function mudou(anterior, novo) {
  const a = anterior.assinatura;
  const b = novo.assinatura;
  return (
    a.endpoint !== b.endpoint ||
    a.keys?.p256dh !== b.keys.p256dh ||
    a.keys?.auth !== b.keys.auth ||
    anterior.horarios.length !== novo.horarios.length ||
    anterior.horarios.some((h, i) => h !== novo.horarios[i])
  );
}

// ---------------------------------------------------------------- cron

// Último enviadoAte entregue por aparelho, só nesta instância do Worker. É uma proteção
// de melhor esforço: se a gravação no KV falhar (cota esgotada) ou a leitura vier
// atrasada (o KV é eventualmente consistente), o minuto seguinte não repete o push.
const enviadosNaMemoria = new Map();

function lembrarEnvio(dispositivo, enviadoAte) {
  if (enviadosNaMemoria.size >= 1000) enviadosNaMemoria.clear();
  enviadosNaMemoria.set(dispositivo, Math.max(enviadoAte, enviadosNaMemoria.get(dispositivo) ?? -Infinity));
}

async function rodarCron(env, agora) {
  if (!Number.isFinite(agora)) throw new Error('scheduledTime inválido');
  const kv = env.AVISOS;
  const indice = await lerIndice(kv);
  if (indice.length === 0) return;

  // A chave VAPID só é preparada se algum aparelho tiver horário devido, e o JWT
  // é assinado uma vez por serviço de push (aud) em cada execução.
  let vapid = null;
  const autorizacoes = new Map();
  const autorizacao = (endpoint) => {
    vapid ??= prepararVapid(env);
    const aud = new URL(endpoint).origin;
    if (!autorizacoes.has(aud)) autorizacoes.set(aud, vapid.then((v) => cabecalhoVapid(v, aud, agora)));
    return autorizacoes.get(aud);
  };

  const resumo = { enviados: 0, falhas: 0, desistencias: 0, apagados: 0, erros: 0 };
  const apagados = new Set();
  let erroConfig = null;

  await emParalelo(indice, CONEXOES, async (dispositivo) => {
    try {
      const resultado = await processarAparelho(kv, dispositivo, agora, autorizacao);
      if (resultado === 'enviado') resumo.enviados++;
      else if (resultado === 'falhou') resumo.falhas++;
      else if (resultado === 'desistiu') resumo.desistencias++;
      else if (resultado === 'apagado') {
        resumo.apagados++;
        apagados.add(dispositivo);
      }
    } catch (erro) {
      if (erro instanceof ErroConfig) {
        erroConfig = erro.message;
      } else {
        resumo.erros++;
        console.error('cron, aparelho', abreviar(dispositivo), descreverErro(erro));
      }
    }
  });

  // Uma gravação só no índice para todos os apagados desta execução.
  if (apagados.size > 0) await tirarDoIndice(kv, apagados);
  if (erroConfig) console.error('configuração VAPID: nenhum push enviado:', erroConfig);
  if (Object.values(resumo).some((n) => n > 0)) {
    console.log(JSON.stringify({ cron: new Date(agora).toISOString(), ...resumo }));
  }
}

async function processarAparelho(kv, dispositivo, agora, autorizacao) {
  const registro = await lerRegistro(kv, dispositivo);
  if (!registro) return 'ausente'; // fica no índice: pode ser só atraso do KV

  const base = Math.max(registro.enviadoAte, enviadosNaMemoria.get(dispositivo) ?? -Infinity);
  const limite = agora + ANTECEDENCIA;
  const devidos = registro.horarios.filter((h) => h > base && h <= limite);
  if (devidos.length === 0) return 'nada'; // sem gravação

  const { endpoint } = registro.assinatura;
  const status = await enviarPush(endpoint, await autorizacao(endpoint));
  if (status === 200 || status === 201 || status === 202) {
    await avancar(kv, dispositivo, registro, devidos, agora);
    return 'enviado';
  }
  if (status === 404 || status === 410) {
    await kv.delete(chaveRegistro(dispositivo));
    enviadosNaMemoria.delete(dispositivo);
    return 'apagado';
  }
  // 429, 5xx, outro status ou erro de rede: não avança e o próximo minuto tenta de novo.
  // Se o devido mais antigo já passou de 30 minutos, avança mesmo assim, desistindo dele.
  if (agora - Math.min(...devidos) > DESISTENCIA) {
    await avancar(kv, dispositivo, registro, devidos, agora);
    return 'desistiu';
  }
  return 'falhou';
}

async function avancar(kv, dispositivo, registro, devidos, agora) {
  const enviadoAte = Math.max(...devidos);
  lembrarEnvio(dispositivo, enviadoAte);
  const novo = {
    chaveHash: registro.chaveHash,
    assinatura: registro.assinatura,
    horarios: registro.horarios.filter((h) => h >= agora - PODA),
    enviadoAte,
    criadoEm: registro.criadoEm,
    atualizadoEm: registro.atualizadoEm,
  };
  await kv.put(chaveRegistro(dispositivo), JSON.stringify(novo));
}

async function emParalelo(itens, limite, tarefa) {
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length) await tarefa(itens[proximo++]);
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
}

// ---------------------------------------------------------------- Web Push e VAPID

// Push sem corpo. Devolve o status HTTP, ou 0 quando não houve resposta (rede, prazo).
async function enviarPush(endpoint, autorizacao) {
  let resposta;
  try {
    resposta = await fetch(endpoint, {
      method: 'POST',
      headers: { ...CABECALHOS_PUSH, Authorization: autorizacao, 'Content-Length': '0' },
      redirect: 'manual', // redirecionamento não leva o push para fora dos hosts permitidos
      signal: AbortSignal.timeout(PRAZO_PUSH),
    });
  } catch (erro) {
    console.warn('push sem resposta:', erro?.name ?? 'Erro');
    return 0;
  }
  resposta.body?.cancel().catch(() => {});
  return resposta.status;
}

async function cabecalhoVapid(vapid, aud, agora) {
  const jwt = await assinarJwt(vapid.chave, {
    aud,
    exp: Math.floor(agora / SEGUNDO) + VALIDADE_JWT,
    sub: vapid.sub,
  });
  return `vapid t=${jwt}, k=${vapid.publica}`;
}

// JWT ES256. O WebCrypto já devolve a assinatura no formato r||s de 64 bytes.
async function assinarJwt(chavePrivada, carga) {
  const codificador = new TextEncoder();
  const cabecalho = paraB64url(codificador.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const corpo = paraB64url(codificador.encode(JSON.stringify(carga)));
  const entrada = `${cabecalho}.${corpo}`;
  const assinatura = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    chavePrivada,
    codificador.encode(entrada),
  );
  return `${entrada}.${paraB64url(new Uint8Array(assinatura))}`;
}

let vapidEmCache = null;

async function prepararVapid(env) {
  const privada = env.VAPID_PRIVADA;
  const publicaTexto = env.VAPID_PUBLICA;
  const sub = env.VAPID_SUB || SUB_PADRAO;
  if (
    vapidEmCache &&
    vapidEmCache.privada === privada &&
    vapidEmCache.publicaTexto === publicaTexto &&
    vapidEmCache.sub === sub
  ) {
    return vapidEmCache;
  }

  if (typeof privada !== 'string' || privada === '') throw new ErroConfig('VAPID_PRIVADA ausente');
  let jwk;
  try {
    jwk = JSON.parse(privada);
  } catch {
    // Sem a mensagem original: ela poderia trazer um pedaço da chave para o log.
    throw new ErroConfig('VAPID_PRIVADA não é JSON');
  }
  const x = eObjeto(jwk) ? deB64url(jwk.x) : null;
  const y = eObjeto(jwk) ? deB64url(jwk.y) : null;
  const d = eObjeto(jwk) ? deB64url(jwk.d) : null;
  if (jwk?.kty !== 'EC' || jwk?.crv !== 'P-256' || x?.length !== 32 || y?.length !== 32 || d?.length !== 32) {
    throw new ErroConfig('VAPID_PRIVADA não é uma JWK privada P-256');
  }
  const publica = deB64url(publicaTexto);
  if (!publica || publica.length !== 65 || publica[0] !== 0x04) {
    throw new ErroConfig('VAPID_PUBLICA não é uma chave P-256 não comprimida em base64url');
  }
  if (!mesmosBytes(publica.subarray(1, 33), x) || !mesmosBytes(publica.subarray(33), y)) {
    throw new ErroConfig('VAPID_PUBLICA não é o par da VAPID_PRIVADA');
  }
  if (!RE_SUB.test(sub)) throw new ErroConfig('VAPID_SUB precisa começar com https:// ou mailto:');

  let chave;
  try {
    chave = await crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    );
  } catch {
    throw new ErroConfig('VAPID_PRIVADA recusada pelo WebCrypto');
  }
  // "k" sai sempre recodificado em base64url sem preenchimento.
  vapidEmCache = { privada, publicaTexto, sub, chave, publica: paraB64url(publica) };
  return vapidEmCache;
}

// ---------------------------------------------------------------- utilitários

const eObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

async function sha256Hex(texto) {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Compara sem sair no primeiro byte diferente.
function igualTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  let diferenca = ba.length ^ bb.length;
  const n = Math.max(ba.length, bb.length);
  for (let i = 0; i < n; i++) diferenca |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  return diferenca === 0;
}

function mesmosBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0;
}

function paraB64url(bytes) {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Base64url (com ou sem preenchimento) para bytes; null se não for válido.
function deB64url(texto) {
  if (typeof texto !== 'string' || !RE_B64URL.test(texto)) return null;
  const limpo = texto.replace(/=+$/, '');
  if (limpo.length % 4 === 1) return null;
  const base64 = limpo.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (limpo.length % 4)) % 4);
  let binario;
  try {
    binario = atob(base64);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

const abreviar = (dispositivo) => `${String(dispositivo).slice(0, 6)}…`;

function descreverErro(erro) {
  return `${erro?.name ?? 'Erro'}: ${String(erro?.message ?? '').slice(0, 200)}`;
}
