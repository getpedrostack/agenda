// Servidor de avisos da Agenda: Cloudflare Worker em ES module, sem dependências e sem build.
//
// Acorda o celular com Web Push na hora dos avisos. Guarda só o endereço de push do
// aparelho e os instantes (epoch ms) em que deve acordá-lo. O push vai sem conteúdo:
// o service worker do app lê o espelho local e mostra o aviso.
//
// E, para quem usa a mesma agenda em mais de um aparelho, guarda os dados trancados num cofre
// (cofre.js) que só os aparelhos sabem abrir: as rotas /v1/cofre.
//
// Ambiente:
//   COFRES         Durable Object (a classe Cofre): um por agenda e um por código de ligação.
//   AVISOS         KV. "d:<dispositivo>" é o registro e só o PUT grava; "e:<dispositivo>" diz
//                  até onde o aparelho já foi avisado e só o cron grava; "s:<dispositivo>" é a
//                  última tentativa de push (o cron e o /v1/teste gravam); "r:<dispositivo>" é o
//                  último recebimento que o aparelho confirmou (só o /v1/recebido grava);
//                  "o:<dispositivo>" são os horários que outro aparelho da mesma agenda mandou para
//                  este (só o /v1/cofre/avisos grava); vale o mais novo entre d: e o:;
//                  "a:<dispositivo>" marca o aparelho já liberado (o SHA-256 da chave dele, sem prazo);
//                  "liberacao" é uma entrada sem convite que o dono abre por pouco tempo;
//                  "indice" lista os aparelhos como pares [dispositivo, criadoEm]; "falhas" guarda
//                  as últimas 20 respostas de erro, sem identificador.
//   VAPID_PRIVADA  secret com a JWK privada P-256 em JSON.
//   CONVITE        secret exigido para criar um registro (22 a 64 caracteres [A-Za-z0-9_-]).
//   VAPID_PUBLICA  var com a chave pública não comprimida (65 bytes) em base64url.
//   VAPID_SUB      var opcional com o "sub" do JWT (padrão: SUB_PADRAO).
//   ORIGENS        var opcional com origens extras do CORS, separadas por vírgula.

import { Cofre } from './cofre.js';

export { Cofre };

const VERSAO = '2.7.0';

const ORIGEM_APP = 'https://getpedrostack.github.io';
const SUB_PADRAO = 'https://getpedrostack.github.io/agenda/';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const DIA = 24 * 60 * MINUTO;

// Pedidos
const LIMITE_CORPO = 64 * 1024; // bytes; acima disso, 413
const LIMITE_COFRE = 1024 * 1024; // o mesmo, nas rotas do cofre que levam dados
const PREFIXO_FOTO = 32 + 64 + 22; // no PUT de uma foto: o cofre, o acesso e o nome dela, antes dos bytes
const LIMITE_FOTO = PREFIXO_FOTO + 8 * 1024 * 1024;
const MAX_HORARIOS = 500;
const MAX_APARELHOS = 20;
const JANELA_PASSADO = DIA; // horários aceitos de agora − 1 dia...
const JANELA_FUTURO = 40 * DIA; // ...até agora + 40 dias, com as duas pontas
const MAX_ENDPOINT = 2048;
const INTERVALO_TESTE = 10 * SEGUNDO; // /v1/teste: no máximo um a cada 10 s por aparelho

// Liberação sem convite (a chave "liberacao" do KV, gravada pelo dono com liberar-aparelho.mjs)
const MAX_LIBERACAO = 7 * DIA; // uma liberação mais longa que isso não vale: nunca fica aberta por engano
const MAX_USOS_LIBERACAO = 5;

// Cofre (/v1/cofre)
const VALIDADE_CODIGO = 10 * MINUTO; // o código de ligação serve uma vez, por 10 minutos

// Recibo (/v1/recebido)
const INTERVALO_RECIBO = 3 * SEGUNDO; // no máximo uma gravação de r: a cada 3 s por aparelho
const JANELA_RECIBO = 2 * DIA; // emAparelho aceito de agora − 2 dias até agora + 2 dias, com as duas pontas
const MAX_TIPOS = 10;
const MAX_MOSTROU = 50;
const TIPOS_RECIBO = new Set(['aviso', 'resumo', 'teste']);

// Registro de falhas
const MAX_FALHAS = 20; // entradas guardadas, a mais nova no fim
const INTERVALO_FALHAS = 5 * SEGUNDO; // cada isolado grava no máximo uma vez a cada 5 s...
const MAX_FALHAS_DIA = 50; // ...e 50 vezes por dia (UTC)
const LIMITE_DETALHE = 120; // caracteres do detalhe guardado

// KV
const VALIDADE = 45 * 24 * 60 * 60; // segundos: d:, e:, s:, r:, o: e falhas somem 45 dias depois da última gravação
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
// 2.6.0: o aparelho que sabe mostrar um aviso atrasado diz até quanto (atraso, em minutos, no PUT). O TTL dele é
// clamp(min(devidos) + atraso − C, 60 s, atraso): o celular que ficou sem rede ainda recebe o que continua valendo.
const MIN_ATRASO = 43; // minutos
const MAX_ATRASO = 12 * 60;
const TTL_MINIMO = 60; // segundos
const TTL_MAXIMO = 1800; // segundos
const VALIDADE_JWT = 12 * 60 * 60; // segundos: exp = C + 12 h
const CONEXOES = 6; // conexões simultâneas por invocação no Workers
const PRAZO_PUSH = 10 * SEGUNDO;
const MAX_MEMORIA = 1000; // entradas em cada mapa de memória do isolado

const CHAVE_INDICE = 'indice';
const CHAVE_FALHAS = 'falhas';
const CHAVE_LIBERACAO = 'liberacao';
const METODOS_CORS = 'GET, PUT, POST, DELETE, OPTIONS';

const RE_DISPOSITIVO = /^[a-f0-9]{32}$/;
const RE_CHAVE = /^[a-f0-9]{64}$/;
const RE_HASH = /^[a-f0-9]{64}$/;
const RE_CONVITE = /^[A-Za-z0-9_-]{22,64}$/;
const RE_B64URL = /^[A-Za-z0-9_-]+={0,2}$/;
const RE_NOME = /^[A-Za-z0-9_-]{22}$/; // o de um registro ou de uma foto no cofre
const BYTES = 'application/octet-stream';
const RE_ENDPOINT = /^[\x21-\x7e]+$/; // ASCII visível: sem espaço, CR, LF nem caractere de controle
const RE_SUB = /^(https:\/\/|mailto:)\S+$/;
const RE_TESTE = /^teste[A-Za-z0-9@_-]{0,40}$/; // a chave do item de teste no espelho do app

// Hosts dos serviços de push aceitos. Qualquer outro host é recusado, para o Worker
// não servir de proxy para uma URL qualquer.
const HOSTS_PUSH = new Set(['fcm.googleapis.com', 'web.push.apple.com']);
const SUFIXOS_PUSH = ['.push.services.mozilla.com', '.notify.windows.com'];

// diagnostico: um detalhe só para o registro de falhas, quando o corpo não tem (nunca vai na resposta).
class ErroHttp extends Error {
  constructor(status, corpo, diagnostico) {
    super(corpo.erro);
    this.status = status;
    this.corpo = corpo;
    this.diagnostico = diagnostico;
  }
}

// Configuração VAPID ausente ou errada. A mensagem nunca traz pedaço da chave.
class ErroConfig extends Error {}

const invalido = (detalhe) => new ErroHttp(400, { ok: false, erro: 'invalido', detalhe });
const erroChave = () => new ErroHttp(403, { ok: false, erro: 'chave' });
const erroConvite = () => new ErroHttp(403, { ok: false, erro: 'convite' });
const semRegistro = () => new ErroHttp(404, { ok: false, erro: 'sem_registro' });
const erroTamanho = (limite) =>
  new ErroHttp(413, { ok: false, erro: 'tamanho', detalhe: `o corpo passa de ${limite} bytes` });

export default {
  async fetch(request, env, ctx) {
    return atender(request, env, ctx);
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
  ['/v1/estado', new Map([['POST', consultarEstado]])],
  ['/v1/recebido', new Map([['POST', confirmarRecebido]])],
  ['/v1/cofre', new Map([['POST', criarCofre], ['DELETE', apagarCofre]])],
  ['/v1/cofre/sinc', new Map([['POST', sincronizar]])],
  ['/v1/cofre/fotos', new Map([['POST', conferirFotos]])],
  ['/v1/cofre/foto', new Map([['PUT', guardarFoto], ['POST', lerFoto]])],
  ['/v1/cofre/codigo', new Map([['POST', guardarCodigo]])],
  ['/v1/cofre/entrar', new Map([['POST', entrarComCodigo]])],
  ['/v1/cofre/avisos', new Map([['POST', avisarOutro]])],
  ['/v1/cofre/espelho', new Map([['POST', lerEspelho]])],
  ['/v1/saude', new Map([['GET', saude]])],
]);

async function atender(request, env, ctx) {
  const origem = request.headers.get('Origin');
  const permitida = origem !== null && origensPermitidas(env).has(origem);
  const cors = { Vary: 'Origin' };
  if (permitida) cors['Access-Control-Allow-Origin'] = origem;
  // Método e caminho do pedido que chegou a um manipulador. Só a falha desses vai para o registro
  // de falhas: rota desconhecida, método errado e origem recusada ficam de fora.
  let conhecido = null;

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

    const caminho = new URL(request.url).pathname;
    const rota = ROTAS.get(caminho);
    if (!rota) throw new ErroHttp(404, { ok: false, erro: 'rota' });
    const manipulador = rota.get(request.method);
    if (!manipulador) {
      return responder(405, { ok: false, erro: 'metodo' }, { ...cors, Allow: [...rota.keys(), 'OPTIONS'].join(', ') });
    }
    conhecido = { metodo: request.method, rota: caminho };
    const resposta = await manipulador(request, env);
    return resposta instanceof Response ? entregarBytes(resposta, cors) : responder(200, resposta, cors);
  } catch (erro) {
    let status = 500;
    let corpo;
    let detalhe;
    if (erro instanceof ErroHttp) {
      ({ status, corpo } = erro);
      detalhe = erro.diagnostico ?? corpo.detalhe;
    } else if (erro instanceof ErroConfig) {
      console.error('configuração VAPID:', erro.message);
      corpo = { ok: false, erro: 'vapid' };
      detalhe = erro.message;
    } else {
      detalhe = descreverErro(erro);
      console.error('erro interno:', detalhe);
      corpo = { ok: false, erro: 'interno' };
    }
    // O registro de falhas não atrasa a resposta (waitUntil) e nunca a muda: anotarFalha não rejeita.
    if (conhecido && status >= 400) {
      const gravacao = anotarFalha(env.AVISOS, { ...conhecido, status, erro: corpo.erro, detalhe });
      if (gravacao && typeof ctx?.waitUntil === 'function') ctx.waitUntil(gravacao);
      else if (gravacao) await gravacao;
    }
    return responder(status, corpo, cors);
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

// Uma foto trancada, como saiu do cofre.
function entregarBytes(resposta, extras) {
  return new Response(resposta.body, {
    headers: { 'Content-Type': BYTES, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extras },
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
  // Registro que já existe: o convite é ignorado.
  if (anterior && !igualTempoConstante(anterior.chaveHash, chaveHash)) throw erroChave();
  const cofre = await conferirLigacao(env, dados.cofre, anterior);
  let entrou = null; // por onde um aparelho sem registro entrou: 'cofre', 'marca', 'convite' ou 'liberacao'
  if (!anterior) {
    // Quem abre o cofre de uma agenda já liberada é outro aparelho da mesma pessoa: não precisa de convite.
    entrou = cofre ? 'cofre' : await conferirEntrada(env, kv, dispositivo, chaveHash, dados.convite, agora);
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
  if (cofre) registro.cofre = cofre;
  const atraso = dados.atraso === undefined ? anterior?.atraso : validarAtraso(dados.atraso); // o app de antes não diz: fica como estava
  if (atraso) registro.atraso = atraso;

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
  const vigentes = anterior && (await horariosVigentes(kv, dispositivo, anterior));
  if (!anterior || mudou({ ...anterior, horarios: vigentes }, registro) || agora - anterior.atualizadoEm > RENOVAR) {
    await kv.put(chaveRegistro(dispositivo), JSON.stringify(registro), GRAVACAO);
  }
  if (!entrada || entrada[1] !== registro.criadoEm) {
    await gravarIndice(kv, [...indice.filter(([id]) => id !== dispositivo), [dispositivo, registro.criadoEm]]);
  }
  await anotarEntrada(kv, entrou, dispositivo, chaveHash, agora);
  if (VOLTAS.has(dados.volta)) await anotarVolta(kv, dados.volta, dados.instalada === true);

  const resposta = { ok: true, total: horarios.length, proximo: horarios.find((h) => h > agora) ?? null };
  if (dados.cofre !== undefined) resposta.ligado = cofre !== null;
  if (!anterior) resposta.criado = true; // 2.7.0: quem já estava registrado descobre que tinha saído
  return resposta;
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
    await apagarAparelho(kv, dispositivo, registro);
    await tirarDoIndice(kv, dispositivo);
  }
  return { ok: true };
}

// POST /v1/teste: manda agora um push sem conteúdo. Responde o status do serviço de push e a hora
// do servidor em que o push saiu (em).
async function testar(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const kv = env.AVISOS;
  const registro = await lerAparelho(kv, dispositivo, chave);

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
  const em = Date.now();
  const status = await enviarPush(endpoint, autorizacao, calcularTtl(agora, agora));
  await anotarRecusaPush(kv, '/v1/teste', status, endpoint);
  // 404/410: a inscrição morreu. Apaga como o DELETE.
  if (status === 404 || status === 410) {
    await apagarAparelho(kv, dispositivo, registro);
    await tirarDoIndice(kv, dispositivo);
  } else {
    // s: é diagnóstico: se a gravação falhar, o push já saiu e a resposta não muda.
    try {
      await gravarTentativa(kv, dispositivo, em, status, 'teste');
    } catch (erro) {
      console.error('s: não gravado:', descreverErro(erro));
    }
  }
  return { ok: true, status, em };
}

// POST /v1/estado: o que o servidor sabe deste aparelho, para o diagnóstico do app. Só lê o KV.
// Do endpoint sai só o host do serviço de push (servico); o endereço inteiro nunca volta.
// envio é o s: e recebido é o r:; ausentes ou ilegíveis, null.
async function consultarEstado(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const kv = env.AVISOS;
  const registro = await lerAparelho(kv, dispositivo, chave);
  const [envio, recebido, horarios] = await Promise.all([
    lerObjeto(kv, chaveTentativa(dispositivo)),
    lerObjeto(kv, chaveRecibo(dispositivo)),
    horariosVigentes(kv, dispositivo, registro),
  ]);
  return {
    ok: true,
    versao: VERSAO,
    agora,
    registrado: true,
    criadoEm: registro.criadoEm,
    atualizadoEm: registro.atualizadoEm,
    total: horarios.length,
    proximo: horarios.find((h) => h > agora) ?? null,
    servico: hostDoEndpoint(registro.endpoint),
    envio,
    recebido,
  };
}

// POST /v1/recebido: o service worker do aparelho confirma que um push chegou. Grava r: com a hora
// do servidor. No máximo uma gravação a cada 3 s por aparelho, contada na memória deste isolado
// (de melhor esforço, como a do /v1/teste); a que fica de fora responde gravado: false.
async function confirmarRecebido(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const recibo = validarRecibo(dados, agora);
  const kv = env.AVISOS;
  await lerAparelho(kv, dispositivo, chave);

  // O recibo de um teste grava sempre: o app espera por ele, e o /v1/teste já limita a um a cada 10 s.
  const ultimo = recibosNaMemoria.get(dispositivo);
  if (recibo.teste === null && ultimo !== undefined && agora - ultimo < INTERVALO_RECIBO) return { ok: true, gravado: false };
  lembrar(recibosNaMemoria, dispositivo, agora);
  await kv.put(chaveRecibo(dispositivo), JSON.stringify({ em: agora, ...recibo }), GRAVACAO);
  return { ok: true, gravado: true };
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

// ---------------------------------------------------------------- cofre

// Quem prova que é da agenda traz { cofre, acesso }, os dois tirados do segredo que só os aparelhos têm. O
// servidor guarda o SHA-256 do acesso, nunca ele.

// POST /v1/cofre: abre o cofre de uma agenda. Só um aparelho liberado abre (o que já recebe avisos, ou quem
// entraria no /v1/dispositivo); os outros aparelhos chegam pelo código, sem precisar de liberação.
async function criarCofre(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { dispositivo, chave } = validarIdentidade(dados);
  const { cofre, acesso } = validarCofre(dados);
  const kv = env.AVISOS;
  const chaveHash = await sha256Hex(chave);
  const registro = await lerRegistro(kv, dispositivo);
  if (registro && !igualTempoConstante(registro.chaveHash, chaveHash)) throw erroChave();
  const entrou = registro ? null : await conferirEntrada(env, kv, dispositivo, chaveHash, dados.convite, agora);
  const resposta = await pedirAoCofre(env, cofre, 'criar', { acesso: await sha256Hex(acesso), agora });
  await anotarEntrada(kv, entrou, dispositivo, chaveHash, agora);
  return resposta;
}

// DELETE /v1/cofre: apaga tudo o que está no servidor. As agendas dos aparelhos não mudam.
async function apagarCofre(request, env) {
  const { cofre, acesso } = validarCofre(await lerJson(request));
  return pedirAoCofre(env, cofre, 'apagar', { acesso: await sha256Hex(acesso) });
}

// POST /v1/cofre/sinc: leva as mudanças deste aparelho e traz as dos outros, numa ida só.
async function sincronizar(request, env) {
  const dados = await lerJson(request, LIMITE_COFRE);
  const { cofre, acesso } = validarCofre(dados);
  return pedirAoCofre(env, cofre, 'sinc', { acesso: await sha256Hex(acesso), desde: dados.desde, mudancas: dados.mudancas });
}

// POST /v1/cofre/fotos: quais fotos há no cofre; com apagar, tira as que nenhum compromisso cita mais.
async function conferirFotos(request, env) {
  const dados = await lerJson(request);
  const { cofre, acesso } = validarCofre(dados);
  return pedirAoCofre(env, cofre, 'fotos', { acesso: await sha256Hex(acesso), seq: dados.seq, apagar: dados.apagar });
}

// PUT /v1/cofre/foto: guarda uma foto trancada. O corpo são bytes, para não gastar com texto: 118 letras (o cofre, o acesso
// e o nome dela, que assim não vão no endereço) e a foto.
async function guardarFoto(request, env) {
  const bytes = await lerBytes(request, LIMITE_FOTO);
  const letras = new TextDecoder().decode(bytes.subarray(0, PREFIXO_FOTO));
  const { cofre, acesso } = validarCofre({ cofre: letras.slice(0, 32), acesso: letras.slice(32, 96) });
  const endereco = new URLSearchParams({ acesso: await sha256Hex(acesso), nome: validarNome(letras.slice(96)) });
  return pedirAoCofre(env, cofre, 'porFoto?' + endereco, bytes.subarray(PREFIXO_FOTO));
}

// POST /v1/cofre/foto: entrega uma foto, trancada como chegou.
async function lerFoto(request, env) {
  const dados = await lerJson(request);
  const { cofre, acesso } = validarCofre(dados);
  return pedirAoCofre(env, cofre, 'lerFoto', { acesso: await sha256Hex(acesso), nome: validarNome(dados.nome) });
}

// POST /v1/cofre/codigo: guarda por 10 minutos a caixa que o código abre. O nome dela e o que a tranca saem do
// código, que não passa por aqui.
async function guardarCodigo(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request);
  const { cofre, acesso } = validarCofre(dados);
  const caixa = validarCaixa(dados.caixa);
  await pedirAoCofre(env, cofre, 'conferir', { acesso: await sha256Hex(acesso) });
  const ate = agora + VALIDADE_CODIGO;
  await pedirAoCofre(env, 'caixa:' + caixa, 'porCaixa', { corpo: dados.corpo, ate, agora });
  return { ok: true, ate };
}

// POST /v1/cofre/entrar: entrega a caixa a quem tem o código, uma vez só.
async function entrarComCodigo(request, env) {
  const dados = await lerJson(request);
  return pedirAoCofre(env, 'caixa:' + validarCaixa(dados.caixa), 'pegarCaixa', { agora: Date.now() });
}

// POST /v1/cofre/avisos: um aparelho da agenda diz o que outro, ligado ao mesmo cofre, deve avisar. O que o aviso
// mostra fica trancado no cofre, para o service worker de lá buscar; aqui só entram os horários, em o:, porque d: é
// só do próprio aparelho (gravar o registro dele com uma leitura velha poderia trocar o endereço de push).
async function avisarOutro(request, env) {
  const agora = Date.now();
  const dados = await lerJson(request, LIMITE_COFRE);
  const { cofre, acesso } = validarCofre(dados);
  const dispositivo = validarDispositivo(dados.dispositivo);
  const horarios = validarHorarios(dados.horarios, agora);
  const kv = env.AVISOS;
  const registro = await lerRegistro(kv, dispositivo);
  if (!registro || !igualTempoConstante(registro.cofre, await sha256Hex(cofre))) throw semRegistro();
  // o conteúdo antes dos horários: um push nunca chega antes do que ele tem a mostrar
  await pedirAoCofre(env, cofre, 'porEspelho', { acesso: await sha256Hex(acesso), dispositivo, corpo: dados.espelho, agora });
  const vigentes = await horariosVigentes(kv, dispositivo, registro);
  if (agora - registro.atualizadoEm > RENOVAR) {
    // o celular que só apita, sem ninguém abrir a agenda nele, não perde o registro aos 45 dias
    await kv.put(chaveRegistro(dispositivo), JSON.stringify({ ...registro, horarios, atualizadoEm: agora }), GRAVACAO);
  } else if (mudou({ ...registro, horarios: vigentes }, { ...registro, horarios })) {
    await kv.put(chaveOutro(dispositivo), JSON.stringify({ em: agora, horarios }), GRAVACAO);
  }
  return { ok: true, total: horarios.length, proximo: horarios.find((h) => h > agora) ?? null };
}

// POST /v1/cofre/espelho: o service worker de um aparelho busca o que outro deixou para ele avisar.
async function lerEspelho(request, env) {
  const dados = await lerJson(request);
  const { cofre, acesso } = validarCofre(dados);
  const dispositivo = validarDispositivo(dados.dispositivo);
  return pedirAoCofre(env, cofre, 'lerEspelho', { acesso: await sha256Hex(acesso), dispositivo });
}

// A ligação de um aparelho que recebe avisos com o cofre da agenda dele, no PUT /v1/dispositivo. Devolve a marca que
// vai no registro. Sem o campo (o app antigo), fica como estava; null desliga. Um cofre que não existe mais ou que
// não responde não impede os avisos: o aparelho só fica sem a ligação, e a resposta diz.
async function conferirLigacao(env, ligacao, anterior) {
  const atual = anterior?.cofre ?? null;
  if (ligacao === undefined) return atual;
  if (ligacao === null) return null;
  const { cofre, acesso } = validarCofre(ligacao);
  const marca = await sha256Hex(cofre);
  if (atual === marca) return marca;
  try {
    await pedirAoCofre(env, cofre, 'conferir', { acesso: await sha256Hex(acesso) });
    return marca;
  } catch (erro) {
    console.error('ligação com o cofre não conferida:', descreverErro(erro));
    return null;
  }
}

// Uma recusa do cofre volta com o status e o erro dele; uma falha (cota do dia, objeto fora do ar) sobe como interna.
async function pedirAoCofre(env, nome, operacao, dados) {
  const emBytes = dados instanceof Uint8Array;
  const resposta = await env.COFRES.get(env.COFRES.idFromName(nome)).fetch('https://cofre/' + operacao, {
    method: 'POST',
    headers: { 'content-type': emBytes ? BYTES : 'application/json' },
    body: emBytes ? dados : JSON.stringify(dados),
  });
  if (resposta.headers.get('content-type') === BYTES) return resposta;
  const corpo = await resposta.json();
  if (!resposta.ok) throw new ErroHttp(resposta.status, corpo);
  return corpo;
}

// ---------------------------------------------------------------- corpo e validação

async function lerJson(request, limite = LIMITE_CORPO) {
  const texto = await lerCorpo(request, limite);
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw invalido('corpo: JSON inválido');
  }
  if (!eObjeto(dados)) throw invalido('corpo: precisa ser um objeto JSON');
  return dados;
}

async function lerCorpo(request, limite) {
  const bytes = await lerBytes(request, limite);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw invalido('corpo: não é UTF-8 válido');
  }
}

// Lê no máximo `limite` bytes. Confere o Content-Length declarado e conta os que vieram:
// o cabeçalho pode faltar (chunked) ou mentir. Tudo antes do parse.
async function lerBytes(request, limite) {
  const declarado = request.headers.get('Content-Length');
  if (declarado !== null && Number(declarado) > limite) throw erroTamanho(limite);
  if (!request.body) return new Uint8Array(0);
  // Com o tamanho dito, lê de uma vez: pedaço por pedaço, uma foto gastava o tempo de CPU do plano grátis (10 ms).
  if (declarado !== null) {
    const inteiro = new Uint8Array(await request.arrayBuffer());
    if (inteiro.byteLength > limite) throw erroTamanho(limite);
    return inteiro;
  }

  const leitor = request.body.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > limite) {
      leitor.cancel().catch(() => {});
      throw erroTamanho(limite);
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let posicao = 0;
  for (const parte of partes) {
    bytes.set(parte, posicao);
    posicao += parte.byteLength;
  }
  return bytes;
}

function validarDispositivo(dispositivo) {
  if (typeof dispositivo !== 'string' || !RE_DISPOSITIVO.test(dispositivo)) {
    throw invalido('dispositivo: precisa ter 32 caracteres hex minúsculos');
  }
  return dispositivo;
}

function validarCofre(dados) {
  const { cofre, acesso } = eObjeto(dados) ? dados : {};
  if (typeof cofre !== 'string' || !RE_DISPOSITIVO.test(cofre)) throw invalido('cofre: precisa ter 32 caracteres hex minúsculos');
  if (typeof acesso !== 'string' || !RE_CHAVE.test(acesso)) throw invalido('acesso: precisa ter 64 caracteres hex minúsculos');
  return { cofre, acesso };
}

function validarNome(nome) {
  if (typeof nome !== 'string' || !RE_NOME.test(nome)) throw invalido('nome: precisa ter 22 letras base64url');
  return nome;
}

function validarCaixa(caixa) {
  if (typeof caixa !== 'string' || !RE_DISPOSITIVO.test(caixa)) throw invalido('caixa: precisa ter 32 caracteres hex minúsculos');
  return caixa;
}

function validarIdentidade(dados) {
  const { chave } = dados;
  const dispositivo = validarDispositivo(dados.dispositivo);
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

// Até quantos minutos de atraso o aparelho ainda sabe mostrar um aviso (opcional no PUT).
function validarAtraso(atraso) {
  if (typeof atraso !== 'number' || !Number.isSafeInteger(atraso) || atraso < MIN_ATRASO || atraso > MAX_ATRASO) {
    throw invalido(`atraso: precisa ser um inteiro de ${MIN_ATRASO} a ${MAX_ATRASO} minutos`);
  }
  return atraso;
}

// O recibo do /v1/recebido: só tipos e contagens, nunca título. Qualquer campo fora do formato
// recusa o pedido inteiro, antes de ler o KV. Volta com os tipos sem repetidos, e com teste null e
// generico false quando faltam.
function validarRecibo(dados, agora) {
  const { tipos, mostrou, teste, generico, emAparelho } = dados;
  if (!Array.isArray(tipos) || tipos.length > MAX_TIPOS) {
    throw invalido(`tipos: precisa ser uma lista de no máximo ${MAX_TIPOS}`);
  }
  for (let i = 0; i < tipos.length; i++) {
    if (!TIPOS_RECIBO.has(tipos[i])) throw invalido(`tipos[${i}]: precisa ser "aviso", "resumo" ou "teste"`);
  }
  if (typeof mostrou !== 'number' || !Number.isSafeInteger(mostrou) || mostrou < 0 || mostrou > MAX_MOSTROU) {
    throw invalido(`mostrou: precisa ser um inteiro de 0 a ${MAX_MOSTROU}`);
  }
  if (teste != null && (typeof teste !== 'string' || !RE_TESTE.test(teste))) {
    throw invalido('teste: precisa ser null ou "teste" seguido de até 40 caracteres [A-Za-z0-9@_-]');
  }
  if (generico !== undefined && typeof generico !== 'boolean') throw invalido('generico: precisa ser true ou false');
  if (typeof emAparelho !== 'number' || !Number.isSafeInteger(emAparelho) || Math.abs(emAparelho - agora) > JANELA_RECIBO) {
    throw invalido('emAparelho: precisa ser um inteiro em epoch ms, a até 2 dias da hora do servidor');
  }
  return { emAparelho, tipos: [...new Set(tipos)], mostrou, teste: teste ?? null, generico: generico ?? false };
}

// Quem entra sem ter registro: o aparelho já liberado antes (a marca a:, com a mesma chave: o registro
// expirou, foi apagado ao desligar os avisos ou a inscrição de push morreu); quem traz o convite; ou
// quem chega com uma liberação aberta pelo dono. Fora disso, a recusa é a do convite.
async function conferirEntrada(env, kv, dispositivo, chaveHash, convite, agora) {
  const marca = await kv.get(chaveLiberado(dispositivo), LEITURA);
  if (marca !== null && igualTempoConstante(marca, chaveHash)) return 'marca';
  try {
    await conferirConvite(env, convite);
    return 'convite';
  } catch (erro) {
    if (await lerLiberacao(kv, agora)) return 'liberacao';
    throw erro;
  }
}

// O aparelho que entrou agora fica marcado, para voltar sem convite. A marca vem antes de gastar a liberação: se a
// conta da liberação falhar, o aparelho já está dentro.
async function anotarEntrada(kv, entrou, dispositivo, chaveHash, agora) {
  if (entrou === null || entrou === 'marca') return;
  await kv.put(chaveLiberado(dispositivo), chaveHash);
  if (entrou === 'liberacao') await gastarLiberacao(kv, agora);
}

// A liberação aberta: { ate (epoch ms), usos }. O dono a grava por pouco tempo, para um aparelho dele
// entrar sem digitar código. Vencida, gasta, malformada ou longa demais (mais de 7 dias ou 5 usos) não vale.
async function lerLiberacao(kv, agora) {
  const valor = await lerObjeto(kv, CHAVE_LIBERACAO);
  if (!valor || !Number.isSafeInteger(valor.ate) || !Number.isSafeInteger(valor.usos)) return null;
  if (valor.ate <= agora || valor.ate > agora + MAX_LIBERACAO) return null;
  if (valor.usos < 1 || valor.usos > MAX_USOS_LIBERACAO) return null;
  return { ate: valor.ate, usos: valor.usos };
}

// Gasta um uso; no último, a liberação some. O aparelho já entrou: uma falha aqui só vai para o log, e
// a liberação continua valendo até vencer.
async function gastarLiberacao(kv, agora) {
  try {
    const aberta = await lerLiberacao(kv, agora);
    if (!aberta || aberta.usos <= 1) await kv.delete(CHAVE_LIBERACAO);
    else await kv.put(CHAVE_LIBERACAO, JSON.stringify({ ...aberta, usos: aberta.usos - 1 }));
  } catch (erro) {
    console.error('liberação não gasta:', descreverErro(erro));
  }
}

// O convite só é exigido para criar um registro. Compara os resumos SHA-256, de tamanho
// fixo, sem sair no primeiro byte diferente.
async function conferirConvite(env, convite) {
  const esperado = typeof env.CONVITE === 'string' ? env.CONVITE.trim() : '';
  if (!RE_CONVITE.test(esperado)) {
    // Falha fechada: sem um CONVITE válido no servidor, ninguém se registra.
    console.error('configuração: CONVITE ausente ou fora do formato; nenhum registro novo é aceito');
    throw new ErroHttp(500, { ok: false, erro: 'interno' }, 'CONVITE do servidor: ausente ou fora do formato');
  }
  const recebido = typeof convite === 'string' ? convite.trim() : '';
  const [a, b] = await Promise.all([sha256Hex(recebido), sha256Hex(esperado)]);
  if (!igualTempoConstante(a, b)) throw erroConvite();
}

// ---------------------------------------------------------------- KV

const chaveRegistro = (dispositivo) => `d:${dispositivo}`;
const chaveEnviado = (dispositivo) => `e:${dispositivo}`;
const chaveTentativa = (dispositivo) => `s:${dispositivo}`;
const chaveRecibo = (dispositivo) => `r:${dispositivo}`;
const chaveLiberado = (dispositivo) => `a:${dispositivo}`;
const chaveOutro = (dispositivo) => `o:${dispositivo}`;

// O registro de quem provou ser o dono do aparelho: sem registro, 404 "sem_registro"; com a chave
// errada, 403 "chave".
async function lerAparelho(kv, dispositivo, chave) {
  const chaveHash = await sha256Hex(chave);
  const registro = await lerRegistro(kv, dispositivo);
  if (!registro) throw semRegistro();
  if (!igualTempoConstante(registro.chaveHash, chaveHash)) throw erroChave();
  return registro;
}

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

// Os horários que valem para o aparelho: os que ele mandou (d:) ou os que outro aparelho da mesma agenda mandou
// depois (o:). Só quem está ligado a um cofre tem o:.
async function horariosVigentes(kv, dispositivo, registro) {
  if (!registro.cofre) return registro.horarios;
  const outro = await lerObjeto(kv, chaveOutro(dispositivo));
  const vale =
    outro && outro.em > registro.atualizadoEm && Array.isArray(outro.horarios) && outro.horarios.every((h) => Number.isSafeInteger(h));
  return vale ? outro.horarios : registro.horarios;
}

// e:<dispositivo>: até onde o aparelho já foi avisado. Ausente ou ilegível vale null.
async function lerEnviado(kv, dispositivo) {
  const texto = await kv.get(chaveEnviado(dispositivo), LEITURA);
  const valor = texto === null ? NaN : Number(texto);
  return Number.isFinite(valor) ? valor : null;
}

// s: e r: são objetos JSON. Ausente, ilegível ou de outro tipo vale null.
async function lerObjeto(kv, chave) {
  const texto = await kv.get(chave, LEITURA);
  if (texto === null) return null;
  try {
    const valor = JSON.parse(texto);
    return eObjeto(valor) ? valor : null;
  } catch {
    return null;
  }
}

// s:<dispositivo>: a última tentativa de push, { em, status, origem }. em é a hora do servidor em
// que o push saiu, status é o do serviço de push (0 sem resposta) e origem é "teste" ou "cron".
// Quem chama não grava no 404/410, quando o aparelho é apagado.
const gravarTentativa = (kv, dispositivo, em, status, origem) =>
  kv.put(chaveTentativa(dispositivo), JSON.stringify({ em, status, origem }), GRAVACAO);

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

// Apaga d:, e:, s: e r:, e o o: de quem está ligado a um cofre. Quem chama decide o que fazer com o índice. A marca
// a: fica: o aparelho liberado volta a se registrar sem convite (desligar e ligar os avisos, inscrição de push refeita).
async function apagarAparelho(kv, dispositivo, registro) {
  await kv.delete(chaveRegistro(dispositivo));
  await kv.delete(chaveEnviado(dispositivo));
  await kv.delete(chaveTentativa(dispositivo));
  await kv.delete(chaveRecibo(dispositivo));
  if (registro.cofre) await kv.delete(chaveOutro(dispositivo));
  enviadosNaMemoria.delete(dispositivo);
}

function mudou(anterior, novo) {
  return (
    anterior.endpoint !== novo.endpoint ||
    anterior.cofre !== novo.cofre ||
    anterior.atraso !== novo.atraso ||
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
// - recibosNaMemoria: a hora da última gravação de r:, por aparelho.
// - falhasNaMemoria: o limite do registro de falhas (a última gravação, as gravações do dia) e
//   quantas entradas ficaram de fora desde a última gravada.
const enviadosNaMemoria = new Map();
const testesNaMemoria = new Map();
const recibosNaMemoria = new Map();
// - tentativasNaMemoria: o último status de push do cron gravado em s:, e o minuto do cron (C) em
//   que foi gravado, por aparelho.
const tentativasNaMemoria = new Map();
const REGRAVAR_FALHA = 10 * MINUTO;
function gravarTentativaDoCron(dispositivo, status, minuto) {
  const ultima = tentativasNaMemoria.get(dispositivo);
  const aceito = status >= 200 && status <= 202;
  if (!aceito && ultima && ultima.status === status && minuto - ultima.minuto < REGRAVAR_FALHA) return false;
  if (tentativasNaMemoria.size >= MAX_MEMORIA && !tentativasNaMemoria.has(dispositivo)) tentativasNaMemoria.clear();
  tentativasNaMemoria.set(dispositivo, { status, minuto });
  return true;
}
const falhasNaMemoria = { ultima: -Infinity, dia: null, noDia: 0, descartadas: 0 };

function lembrar(mapa, dispositivo, valor) {
  if (mapa.size >= MAX_MEMORIA && !mapa.has(dispositivo)) mapa.clear();
  mapa.set(dispositivo, Math.max(valor, mapa.get(dispositivo) ?? -Infinity));
}

// ---------------------------------------------------------------- registro de falhas

// "falhas": as últimas 20 respostas de erro das rotas conhecidas, a mais nova no fim, para o dono
// entender por que um aparelho não se registra (npx wrangler kv key get falhas). Cada entrada é
// { em, metodo, rota, status, erro, detalhe }, e nunca tem IP, user-agent, convite, chave, endpoint
// ou o corpo do pedido: o detalhe é um dos textos fixos do servidor, ou o nome e a mensagem do erro
// interno, saneados e com no máximo 120 caracteres.
// De melhor esforço e barato: cada isolado grava no máximo uma vez a cada 5 s e 50 vezes por dia
// (UTC), para pedidos inválidos não gastarem as 1.000 gravações do dia. A entrada que fica de fora
// é contada na memória e sai como "descartadas" na próxima gravada. Devolve a gravação, que nunca
// rejeita, ou null.
function anotarFalha(kv, falha, jaPassa = false) {
  const agora = Date.now();
  const memoria = falhasNaMemoria;
  const dia = Math.floor(agora / DIA);
  if (memoria.dia !== dia) {
    memoria.dia = dia;
    memoria.noDia = 0;
  }
  if ((!jaPassa && agora - memoria.ultima < INTERVALO_FALHAS) || memoria.noDia >= MAX_FALHAS_DIA) {
    memoria.descartadas++;
    return null;
  }
  memoria.ultima = agora;
  memoria.noDia++;
  const entrada = { em: agora, ...falha, detalhe: falha.detalhe == null ? null : sanear(falha.detalhe, LIMITE_DETALHE) };
  const descartadas = memoria.descartadas;
  if (descartadas > 0) entrada.descartadas = descartadas;
  memoria.descartadas = 0;
  return gravarFalha(kv, entrada).then((gravou) => {
    if (!gravou) memoria.descartadas += descartadas + 1; // a entrada perdida e as que ela contava
  });
}

// O serviço de push recusou ou não respondeu (status 0 ou fora de 200 a 202): entra no registro de falhas como
// { metodo: 'PUSH', rota: '/v1/teste' | 'cron', status, erro: 'push', detalhe: o host do serviço }, com os mesmos
// limites de gravação. Só o host, nunca o endpoint. Nunca rejeita.
async function anotarRecusaPush(kv, rota, status, endpoint) {
  if (status >= 200 && status <= 202) return;
  const gravacao = anotarFalha(kv, { metodo: 'PUSH', rota, status, erro: 'push', detalhe: 'serviço de push: ' + (hostDoEndpoint(endpoint) ?? '?') });
  if (gravacao) await gravacao;
}

// O aparelho que voltou diz como tinha saído (2.7.0): 'permissao' (alguém a retirou), 'sumiu' (a inscrição não estava mais lá), 'morta' (o serviço a
// recusou no teste) ou 'fundo' (o service worker refez sozinho). É o que mostra a causa de uma inscrição que cai: só a palavra e se o app está
// instalado. Vem logo depois do 404 de quem ainda não voltou, e por isso não espera os 5 s.
const VOLTAS = new Set(['permissao', 'sumiu', 'morta', 'fundo']);
async function anotarVolta(kv, como, instalada) {
  const gravacao = anotarFalha(kv, { metodo: 'VOLTA', rota: '/v1/dispositivo', status: 200, erro: como, detalhe: instalada ? 'app instalado' : 'no navegador' }, true);
  if (gravacao) await gravacao;
}

async function gravarFalha(kv, entrada) {
  try {
    const texto = await kv.get(CHAVE_FALHAS, LEITURA);
    let lista = [];
    if (texto !== null) {
      try {
        const valor = JSON.parse(texto);
        if (Array.isArray(valor)) lista = valor.filter(eObjeto);
      } catch {
        // ilegível: recomeça a lista
      }
    }
    lista.push(entrada);
    // cheia: sai o mais velho dos "sem_registro", que se repetem a cada conferência; a recusa do push e a volta ficam para contar a história
    while (lista.length > MAX_FALHAS) lista.splice(Math.max(0, lista.findIndex((f) => f.erro === 'sem_registro')), 1);
    await kv.put(CHAVE_FALHAS, JSON.stringify(lista), GRAVACAO);
    return true;
  } catch (erro) {
    console.error('falhas: não gravado:', descreverErro(erro));
    return false;
  }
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
      const registro = await lerRegistro(kv, id);
      if (registro) registro.horarios = await horariosVigentes(kv, id, registro);
      registros.set(id, registro);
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
  const cabecalho = await autorizacao(endpoint);
  const em = Date.now(); // a hora do push, para o s:
  const status = await enviarPush(endpoint, cabecalho, calcularTtl(maisAntigo, agora, registro.atraso));
  await anotarRecusaPush(kv, 'cron', status, endpoint);
  if (status >= 200 && status <= 202) {
    // Cobertura: o push acorda o service worker, que mostra tudo o que vence até a chegada
    // + 2 min. O que vence até C + 90 s já foi mostrado e não pede outro push.
    const cobertos = registro.horarios.filter((h) => h > base && h <= agora + COBERTURA);
    await avancar(kv, dispositivo, Math.max(...cobertos));
  } else if (status === 404 || status === 410) {
    await apagarAparelho(kv, dispositivo, registro); // sai do índice na execução seguinte
  } else if (status >= 400 && status <= 499 && status !== 429) {
    await avancar(kv, dispositivo, maisNovo); // recusado de vez: desiste na hora
  } else {
    // 429, 5xx, erro de rede (0) ou outro status: o minuto seguinte tenta de novo.
    // Desiste só dos devidos com mais de 30 min.
    const velhos = devidos.filter((h) => agora - h > DESISTENCIA);
    if (velhos.length > 0) await avancar(kv, dispositivo, Math.max(...velhos));
  }
  // s: por último, com o e: já resolvido: se esta gravação falhar, o erro só entra na contagem do log.
  // Um push aceito grava sempre (um por aviso). Uma falha que se repete a cada minuto (429, 5xx,
  // rede) só grava quando o status muda ou a cada 10 min: as retentativas não gastam o KV.
  if (status !== 404 && status !== 410 && gravarTentativaDoCron(dispositivo, status, agora)) {
    await gravarTentativa(kv, dispositivo, em, status, 'cron');
  }
  return status;
}

// Só o cron grava e:. A memória vem antes, para valer mesmo se a gravação falhar.
async function avancar(kv, dispositivo, enviadoAte) {
  lembrar(enviadosNaMemoria, dispositivo, enviadoAte);
  await kv.put(chaveEnviado(dispositivo), String(enviadoAte), GRAVACAO);
}

// TTL do push em segundos: até o devido mais antigo sair da janela de 45 min do service
// worker, com 2 min de folga, entre 60 s e 1.800 s; com `atraso` (minutos), até esse atraso.
function calcularTtl(maisAntigo, agora, atraso) {
  const comAtraso = Number.isSafeInteger(atraso) && atraso >= MIN_ATRASO;
  const segundos = Math.floor((maisAntigo + (comAtraso ? atraso * MINUTO : MARGEM_TTL) - agora) / SEGUNDO);
  return Math.min(comAtraso ? atraso * 60 : TTL_MAXIMO, Math.max(TTL_MINIMO, segundos));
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

// Nome e mensagem do erro, curtos e sem nada que pareça identificador.
function descreverErro(erro) {
  return sanear(`${erro?.name ?? 'Erro'}: ${String(erro?.message ?? '')}`, 160);
}

// Troca por "…" o que pareça identificador ou segredo e corta no limite: sequências base64url de
// 20 caracteres ou mais (convite, token do push) e hex de 16 ou mais (chave, dispositivo). A
// base64url vem antes, para um hex no meio de um token não deixar pedaços dele de fora.
function sanear(texto, limite) {
  return String(texto).replace(/[\w-]{20,}/g, '…').replace(/[0-9a-f]{16,}/gi, '…').slice(0, limite);
}

function hostDoEndpoint(endpoint) {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return null;
  }
}
