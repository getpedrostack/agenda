// Servidor de avisos da Agenda: Cloudflare Worker em ES module, sem dependências e sem build.
//
// Acorda o celular com Web Push na hora dos avisos. Guarda só o endereço de push do
// aparelho e os instantes (epoch ms) em que deve acordá-lo. O push vai sem conteúdo:
// o service worker do app lê o espelho local e mostra o aviso.
//
// Ambiente:
//   AVISOS         KV. "d:<dispositivo>" é o registro e só o PUT grava; "e:<dispositivo>" diz
//                  até onde o aparelho já foi avisado e só o cron grava; "indice" lista os
//                  aparelhos como pares [dispositivo, criadoEm].
//   VAPID_PRIVADA  secret com a JWK privada P-256 em JSON.
//   CONVITE        secret exigido para criar um registro (22 a 64 caracteres [A-Za-z0-9_-]).
//   VAPID_PUBLICA  var com a chave pública não comprimida (65 bytes) em base64url.
//   VAPID_SUB      var opcional com o "sub" do JWT (padrão: SUB_PADRAO).
//   ORIGENS        var opcional com origens extras do CORS, separadas por vírgula.

const VERSAO = '2.1.0';

const ORIGEM_APP = 'https://getpedrostack.github.io';
const SUB_PADRAO = 'https://getpedrostack.github.io/agenda/';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const DIA = 24 * 60 * MINUTO;

// Pedidos
const LIMITE_CORPO = 64 * 1024; // bytes; acima disso, 413
const MAX_HORARIOS = 500;
const MAX_APARELHOS = 20;
const JANELA_PASSADO = DIA; // horários aceitos de agora − 1 dia...
const JANELA_FUTURO = 40 * DIA; // ...até agora + 40 dias, com as duas pontas
const MAX_ENDPOINT = 2048;
const INTERVALO_TESTE = 10 * SEGUNDO; // /v1/teste: no máximo um a cada 10 s por aparelho

// KV
const VALIDADE = 45 * 24 * 60 * 60; // segundos: d: e e: somem sozinhos 45 dias depois da última gravação
const RENOVAR = 7 * DIA; // o PUT igual regrava d: quando a última gravação tem mais de 7 dias
const CARENCIA_INDICE = 10 * MINUTO; // aparelho sem d: só sai do índice 10 min depois de criado
const LEITURA = { cacheTtl: 30 }; // o mínimo do KV: uma leitura velha dura no máximo 30 s no local
const GRAVACAO = { expirationTtl: VALIDADE };

// Cron. C é o scheduledTime.
const ANTECEDENCIA = 30 * SEGUNDO; // devidos: base < h ≤ C + 30 s
const COBERTURA = 90 * SEGUNDO; // envio aceito: e: = max{h : base < h ≤ C + 90 s}
const JANELA_E = 35 * MINUTO; // só lê e: se houver horário em (C − 35 min, C + 30 s]
const FORA_DO_SW = 40 * MINUTO; // devidos todos antes de C − 40 min: não manda push
const DESISTENCIA = 30 * MINUTO; // 429, 5xx ou rede: desiste dos devidos com mais de 30 min
const MARGEM_TTL = 43 * MINUTO; // TTL = clamp(min(devidos) + 43 min − C, 60 s, 1800 s)
const TTL_MINIMO = 60; // segundos
const TTL_MAXIMO = 1800; // segundos
const VALIDADE_JWT = 12 * 60 * 60; // segundos: exp = C + 12 h
const CONEXOES = 6; // conexões simultâneas por invocação no Workers
const PRAZO_PUSH = 10 * SEGUNDO;
const MAX_MEMORIA = 1000; // entradas em cada mapa de memória do isolado

const CHAVE_INDICE = 'indice';
const METODOS_CORS = 'GET, PUT, POST, DELETE, OPTIONS';

const RE_DISPOSITIVO = /^[a-f0-9]{32}$/;
const RE_CHAVE = /^[a-f0-9]{64}$/;
const RE_HASH = /^[a-f0-9]{64}$/;
const RE_CONVITE = /^[A-Za-z0-9_-]{22,64}$/;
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
const erroConvite = () => new ErroHttp(403, { ok: false, erro: 'convite' });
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

// PUT /v1/dispositivo. Nunca grava e:, que é só do cron.
async function registrar(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const endpoint = dados.assinatura == null ? null : validarAssinatura(dados.assinatura);
  const horarios = validarHorarios(dados.horarios, agora);
  const kv = env.AVISOS;

  const chaveHash = await sha256Hex(chave);
  const anterior = await lerRegistro(kv, dispositivo);
  if (anterior) {
    // Registro que já existe: o convite é ignorado.
    if (!igualTempoConstante(anterior.chaveHash, chaveHash)) throw erroChave();
  } else {
    await conferirConvite(env, dados.convite);
    if (!endpoint) throw invalido('assinatura: obrigatória para registrar um aparelho novo');
  }

  const registro = {
    chaveHash,
    endpoint: endpoint ?? anterior.endpoint,
    horarios,
    // Um registro novo começa agora: horário anterior à inscrição não dispara push.
    criadoEm: anterior ? anterior.criadoEm : agora,
    atualizadoEm: agora,
  };

  // O aparelho tem de estar no índice com o criadoEm deste registro. Quem sumiu de lá
  // (corrida entre gravações) volta aqui; quem foi apagado e se registrou de novo ganha o
  // criadoEm novo, que o protege da carência de 10 min do cron.
  let indice = await lerIndice(kv);
  const entrada = indice.find(([id]) => id === dispositivo);
  if (!entrada && indice.length >= MAX_APARELHOS) {
    indice = await liberarVaga(kv, indice, agora);
    if (indice.length >= MAX_APARELHOS) throw new ErroHttp(429, { ok: false, erro: 'limite' });
  }

  // Sem mudança, não grava: o plano grátis tem só 1.000 gravações por dia. A exceção
  // renova a expiração de 45 dias.
  if (!anterior || mudou(anterior, registro) || agora - anterior.atualizadoEm > RENOVAR) {
    await kv.put(chaveRegistro(dispositivo), JSON.stringify(registro), GRAVACAO);
  }
  if (!entrada || entrada[1] !== registro.criadoEm) {
    await gravarIndice(kv, [...indice.filter(([id]) => id !== dispositivo), [dispositivo, registro.criadoEm]]);
  }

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
    await tirarDoIndice(kv, dispositivo);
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

  // No máximo um teste a cada 10 s por aparelho. A conta fica na memória deste isolado:
  // é de melhor esforço, e só conta o teste que chegou a mandar push.
  const ultimo = testesNaMemoria.get(dispositivo);
  if (ultimo !== undefined && agora - ultimo < INTERVALO_TESTE) {
    throw new ErroHttp(429, { ok: false, erro: 'limite', detalhe: 'no máximo um teste a cada 10 s' });
  }
  const vapid = await prepararVapid(env);
  lembrar(testesNaMemoria, dispositivo, agora);

  const { endpoint } = registro;
  const autorizacao = await cabecalhoVapid(vapid, new URL(endpoint).origin, agora);
  const status = await enviarPush(endpoint, autorizacao, calcularTtl(agora, agora));
  // 404/410: a inscrição morreu. Apaga como o DELETE.
  if (status === 404 || status === 410) {
    await apagarAparelho(kv, dispositivo);
    await tirarDoIndice(kv, dispositivo);
  }
  return { ok: true, status };
}

// GET /v1/saude
// config diz só se a VAPID e o CONVITE estão válidos (booleanos, nunca os valores), para o
// deploy conferir a configuração sem depender de log.
async function saude(request, env) {
  let vapid = true;
  try {
    await prepararVapid(env);
  } catch {
    vapid = false;
  }
  const convite = typeof env.CONVITE === 'string' && RE_CONVITE.test(env.CONVITE.trim());
  return { ok: true, versao: VERSAO, config: { vapid, convite } };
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

// Confere a assinatura inteira e devolve só o endpoint. Um push sem corpo não usa
// p256dh nem auth, então as chaves são validadas e descartadas.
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

  return endpoint;
}

function hostPermitido(host) {
  if (HOSTS_PUSH.has(host)) return true;
  return SUFIXOS_PUSH.some((sufixo) => host.length > sufixo.length && host.endsWith(sufixo));
}

// Inteiros em epoch ms dentro de [agora − 1 dia, agora + 40 dias]. Qualquer valor fora
// (inclusive NaN, Infinity, decimal ou texto) recusa o pedido inteiro. Volta ordenada e
// sem repetidos. Como o registro inteiro é trocado pela lista nova, o PUT é a poda.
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

// O convite só é exigido para criar um registro. Compara os resumos SHA-256, de tamanho
// fixo, sem sair no primeiro byte diferente.
async function conferirConvite(env, convite) {
  const esperado = typeof env.CONVITE === 'string' ? env.CONVITE.trim() : '';
  if (!RE_CONVITE.test(esperado)) {
    // Falha fechada: sem um CONVITE válido no servidor, ninguém se registra.
    console.error('configuração: CONVITE ausente ou fora do formato; nenhum registro novo é aceito');
    throw new ErroHttp(500, { ok: false, erro: 'interno' });
  }
  const recebido = typeof convite === 'string' ? convite.trim() : '';
  const [a, b] = await Promise.all([sha256Hex(recebido), sha256Hex(esperado)]);
  if (!igualTempoConstante(a, b)) throw erroConvite();
}

// ---------------------------------------------------------------- KV

const chaveRegistro = (dispositivo) => `d:${dispositivo}`;
const chaveEnviado = (dispositivo) => `e:${dispositivo}`;

async function lerRegistro(kv, dispositivo) {
  const texto = await kv.get(chaveRegistro(dispositivo), LEITURA);
  if (texto === null) return null;
  let registro = null;
  try {
    registro = JSON.parse(texto);
  } catch {
    // cai na conferência abaixo
  }
  if (!registroValido(registro)) {
    console.error('registro corrompido, tratado como ausente');
    return null;
  }
  return registro;
}

function registroValido(r) {
  return (
    eObjeto(r) &&
    typeof r.chaveHash === 'string' &&
    RE_HASH.test(r.chaveHash) &&
    typeof r.endpoint === 'string' &&
    r.endpoint.startsWith('https://') &&
    Array.isArray(r.horarios) &&
    r.horarios.every((h) => Number.isSafeInteger(h)) &&
    Number.isFinite(r.criadoEm) &&
    Number.isFinite(r.atualizadoEm)
  );
}

// e:<dispositivo>: até onde o aparelho já foi avisado. Ausente ou ilegível vale null.
async function lerEnviado(kv, dispositivo) {
  const texto = await kv.get(chaveEnviado(dispositivo), LEITURA);
  const valor = texto === null ? NaN : Number(texto);
  return Number.isFinite(valor) ? valor : null;
}

// O índice é uma lista de pares [dispositivo, criadoEm], com no máximo 20. A lista antiga,
// só de dispositivos, também é aceita: cada um vale como criado em 0.
// Nunca usa list(): o plano grátis só permite 1.000 por dia, e o cron roda 1.440 vezes.
async function lerIndice(kv) {
  const texto = await kv.get(CHAVE_INDICE, LEITURA);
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
  const indice = [];
  const vistos = new Set();
  for (const item of lista) {
    const [id, criadoEm] = typeof item === 'string' ? [item, 0] : Array.isArray(item) ? item : [];
    if (typeof id !== 'string' || !RE_DISPOSITIVO.test(id) || !Number.isFinite(criadoEm) || vistos.has(id)) continue;
    vistos.add(id);
    indice.push([id, criadoEm]);
  }
  return indice;
}

const gravarIndice = (kv, indice) => kv.put(CHAVE_INDICE, JSON.stringify(indice));

async function tirarDoIndice(kv, dispositivo) {
  const indice = await lerIndice(kv);
  const restante = indice.filter(([id]) => id !== dispositivo);
  if (restante.length !== indice.length) await gravarIndice(kv, restante);
}

// Antes do 429: tira do índice quem não tem mais registro (apagado, expirado ou corrompido)
// e passou da carência. Lê no máximo um registro por aparelho do índice.
async function liberarVaga(kv, indice, agora) {
  const ausentes = new Set();
  await emParalelo(indice, CONEXOES, async ([id, criadoEm]) => {
    if (agora - criadoEm > CARENCIA_INDICE && (await lerRegistro(kv, id)) === null) ausentes.add(id);
  });
  return indice.filter(([id]) => !ausentes.has(id));
}

// Apaga d: e e:. Quem chama decide o que fazer com o índice.
async function apagarAparelho(kv, dispositivo) {
  await kv.delete(chaveRegistro(dispositivo));
  await kv.delete(chaveEnviado(dispositivo));
  enviadosNaMemoria.delete(dispositivo);
}

function mudou(anterior, novo) {
  return (
    anterior.endpoint !== novo.endpoint ||
    anterior.horarios.length !== novo.horarios.length ||
    anterior.horarios.some((h, i) => h !== novo.horarios[i])
  );
}

// ---------------------------------------------------------------- memória do isolado

// Melhor esforço: some quando o isolado é reciclado, e cada isolado tem a sua.
// - enviadosNaMemoria: o maior e: lido ou gravado por aparelho. Se a gravação de e: falhar
//   (cota esgotada) ou a leitura vier atrasada, o minuto seguinte não repete o push; e o
//   cron deixa de ler e: enquanto nada passa do que já foi avisado.
// - testesNaMemoria: a hora do último POST /v1/teste que mandou push, por aparelho.
const enviadosNaMemoria = new Map();
const testesNaMemoria = new Map();

function lembrar(mapa, dispositivo, valor) {
  if (mapa.size >= MAX_MEMORIA && !mapa.has(dispositivo)) mapa.clear();
  mapa.set(dispositivo, Math.max(valor, mapa.get(dispositivo) ?? -Infinity));
}

// ---------------------------------------------------------------- cron

async function rodarCron(env, agora) {
  if (!Number.isFinite(agora)) throw new Error('scheduledTime inválido');
  const kv = env.AVISOS;
  const indice = await lerIndice(kv);
  if (indice.length === 0) return;

  // O log só tem contagens: quantos pushes por status, quantos saíram do índice, quantos
  // avanços sem push e quantos erros por tipo. Nenhum identificador.
  const resumo = { status: {}, semPush: 0, foraDoIndice: 0, erros: {} };

  // 1. O registro de cada aparelho, antes de qualquer push. Quem não tem registro (apagado,
  //    expirado ou corrompido) e foi criado há mais de 10 min sai do índice aqui, numa
  //    gravação só, feita com o índice que acabou de ser lido. O 404/410 de um push não mexe
  //    no índice: o aparelho sai na execução seguinte. Assim o cron nunca regrava o índice
  //    com uma cópia lida antes do push, que perderia um aparelho inscrito no meio dele.
  const registros = new Map();
  await emParalelo(indice, CONEXOES, async ([id]) => {
    try {
      registros.set(id, await lerRegistro(kv, id));
    } catch (erro) {
      contarErro(resumo, erro); // leitura falhou: o aparelho fica no índice e fica para o minuto seguinte
    }
  });
  const sairao = new Set(
    indice.filter(([id, criadoEm]) => registros.get(id) === null && agora - criadoEm > CARENCIA_INDICE).map(([id]) => id),
  );
  if (sairao.size > 0) {
    try {
      await gravarIndice(kv, indice.filter(([id]) => !sairao.has(id)));
      resumo.foraDoIndice = sairao.size;
    } catch (erro) {
      contarErro(resumo, erro);
    }
  }

  // 2. Um push por aparelho com horário devido. A chave VAPID só é preparada se algum
  //    aparelho precisar, e o JWT é assinado uma vez por serviço de push (aud) na execução.
  let vapid = null;
  const autorizacoes = new Map();
  const autorizacao = (endpoint) => {
    vapid ??= prepararVapid(env);
    const aud = new URL(endpoint).origin;
    if (!autorizacoes.has(aud)) autorizacoes.set(aud, vapid.then((v) => cabecalhoVapid(v, aud, agora)));
    return autorizacoes.get(aud);
  };

  let erroConfig = null;
  const ativos = [...registros].filter(([, registro]) => registro !== null);
  await emParalelo(ativos, CONEXOES, async ([id, registro]) => {
    try {
      const resultado = await processarAparelho(kv, id, registro, agora, autorizacao);
      if (resultado === 'semPush') resumo.semPush++;
      else if (typeof resultado === 'number') resumo.status[resultado] = (resumo.status[resultado] ?? 0) + 1;
    } catch (erro) {
      if (erro instanceof ErroConfig) erroConfig = erro.message;
      else contarErro(resumo, erro);
    }
  });

  if (erroConfig) console.error('configuração VAPID: nenhum push enviado:', erroConfig);
  const houveAlgo =
    Object.keys(resumo.status).length > 0 || resumo.semPush > 0 || resumo.foraDoIndice > 0 || Object.keys(resumo.erros).length > 0;
  if (houveAlgo) console.log(JSON.stringify({ cron: new Date(agora).toISOString(), ...resumo }));
}

// Devolve o status do push, 'semPush' quando só avançou e:, ou null quando não havia nada.
async function processarAparelho(kv, dispositivo, registro, agora, autorizacao) {
  const limite = agora + ANTECEDENCIA;
  const piso = Math.max(registro.criadoEm, enviadosNaMemoria.get(dispositivo) ?? -Infinity);
  // Leitura preguiçosa: e: só é lido se houver horário em (C − 35 min, C + 30 s] acima do
  // piso. Horário mais velho que isso já foi avisado ou abandonado (a desistência é aos 30 min).
  if (!registro.horarios.some((h) => h > piso && h > agora - JANELA_E && h <= limite)) return null;

  const enviadoAte = await lerEnviado(kv, dispositivo);
  if (enviadoAte !== null) lembrar(enviadosNaMemoria, dispositivo, enviadoAte);
  const base = Math.max(piso, enviadoAte ?? -Infinity);
  const devidos = registro.horarios.filter((h) => h > base && h <= limite);
  if (devidos.length === 0) return null;
  const maisNovo = Math.max(...devidos);
  // O TTL segue o devido mais antigo dentro da janela de leitura (C − 35 min). Um devido
  // mais velho, que sobrou de uma parada, não pode encurtar para 60 s o push de um aviso novo.
  const recentes = devidos.filter((h) => h > agora - JANELA_E);
  const maisAntigo = Math.min(...(recentes.length ? recentes : devidos));

  // Devidos todos fora da janela do service worker: não manda push, só avança e:.
  // Com a leitura preguiçosa de 35 min isto não chega a acontecer; fica como guarda.
  if (maisNovo < agora - FORA_DO_SW) {
    await avancar(kv, dispositivo, maisNovo);
    return 'semPush';
  }

  const { endpoint } = registro;
  const status = await enviarPush(endpoint, await autorizacao(endpoint), calcularTtl(maisAntigo, agora));
  if (status >= 200 && status <= 202) {
    // Cobertura: o push acorda o service worker, que mostra tudo o que vence até a chegada
    // + 2 min. O que vence até C + 90 s já foi mostrado e não pede outro push.
    const cobertos = registro.horarios.filter((h) => h > base && h <= agora + COBERTURA);
    await avancar(kv, dispositivo, Math.max(...cobertos));
  } else if (status === 404 || status === 410) {
    await apagarAparelho(kv, dispositivo); // sai do índice na execução seguinte
  } else if (status >= 400 && status <= 499 && status !== 429) {
    await avancar(kv, dispositivo, maisNovo); // recusado de vez: desiste na hora
  } else {
    // 429, 5xx, erro de rede (0) ou outro status: o minuto seguinte tenta de novo.
    // Desiste só dos devidos com mais de 30 min.
    const velhos = devidos.filter((h) => agora - h > DESISTENCIA);
    if (velhos.length > 0) await avancar(kv, dispositivo, Math.max(...velhos));
  }
  return status;
}

// Só o cron grava e:. A memória vem antes, para valer mesmo se a gravação falhar.
async function avancar(kv, dispositivo, enviadoAte) {
  lembrar(enviadosNaMemoria, dispositivo, enviadoAte);
  await kv.put(chaveEnviado(dispositivo), String(enviadoAte), GRAVACAO);
}

// TTL do push em segundos: até o devido mais antigo sair da janela de 45 min do service
// worker, com 2 min de folga, entre 60 s e 1.800 s.
function calcularTtl(maisAntigo, agora) {
  const segundos = Math.floor((maisAntigo + MARGEM_TTL - agora) / SEGUNDO);
  return Math.min(TTL_MAXIMO, Math.max(TTL_MINIMO, segundos));
}

function contarErro(resumo, erro) {
  const tipo = descreverErro(erro);
  resumo.erros[tipo] = (resumo.erros[tipo] ?? 0) + 1;
}

async function emParalelo(itens, limite, tarefa) {
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length) await tarefa(itens[proximo++]);
  };
  await Promise.all(Array.from({ length: Math.min(limite, itens.length) }, trabalhador));
}

// ---------------------------------------------------------------- Web Push e VAPID

// Push sem corpo. O Worker não define Content-Length: num POST sem corpo, o runtime manda 0.
// Devolve o status HTTP, ou 0 quando não houve resposta (rede, prazo).
async function enviarPush(endpoint, autorizacao, ttl) {
  let resposta;
  try {
    resposta = await fetch(endpoint, {
      method: 'POST',
      headers: { TTL: String(ttl), Urgency: 'high', Topic: 'agenda', Authorization: autorizacao },
      redirect: 'manual', // redirecionamento não leva o push para fora dos hosts permitidos
      signal: AbortSignal.timeout(PRAZO_PUSH),
    });
  } catch {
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

// Nome e mensagem do erro, curtos e sem nada que pareça identificador (sequência hex longa).
function descreverErro(erro) {
  return `${erro?.name ?? 'Erro'}: ${String(erro?.message ?? '')}`.replace(/[0-9a-f]{16,}/gi, '…').slice(0, 160);
}
