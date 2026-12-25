import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// Correção dos avisos (18/12/2026): o teste de entrega em três etapas (pedido enviado, aceito pelo serviço de push,
// recebido neste aparelho), o teste com o app fechado e o diagnóstico. As horas são locais: valem em qualquer fuso.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const MIN = 60000;
const DIA = 86400000;
const MS = (a, m, d, h = 0, mi = 0, s = 0) => new Date(a, m - 1, d, h, mi, s).getTime();
const AGORA = MS(2026, 12, 18, 21, 3, 5);

// ---------- o teste com o app fechado ----------
test('itemTesteFechado: agendado, tipo teste, chave pela hora; vai no PUT como um aviso e o teste de agora não', () => {
  const q = AGORA + MIN;
  const i = N.itemTesteFechado(q);
  assert.deepEqual(plano(i), { chave: 'teste-fechado@' + q, tipo: 'teste', agendado: true, quando: q, titulo: 'Teste com o app fechado', corpo: 'Chegou com o app fechado: os avisos funcionam.', data: '2026-12-18' });
  assert.match(i.chave, /^teste[A-Za-z0-9@_-]{0,40}$/, 'a chave passa na validação do servidor (POST /v1/recebido)');
  const agora = N.itemTeste(AGORA);
  assert.deepEqual(plano(N.horariosParaEnviar([agora, i], AGORA)), [q]);
  assert.deepEqual(plano(N.horariosParaEnviar([N.itemTesteFechado(AGORA - MIN)], AGORA)), [], 'o agendado que passou não vai');
  // um "agendado" que não é true não vale
  assert.deepEqual(plano(N.horariosParaEnviar([Object.assign({}, i, { agendado: 'sim' })], AGORA)), []);
});

// ---------- textos de apoio ----------
test('donoDoPush: o dono do serviço de push pelo host, nunca o endpoint', () => {
  assert.equal(N.donoDoPush('fcm.googleapis.com'), 'do Google');
  assert.equal(N.donoDoPush('FCM.googleapis.com '), 'do Google');
  assert.equal(N.donoDoPush('web.push.apple.com'), 'da Apple');
  assert.equal(N.donoDoPush('updates.push.services.mozilla.com'), 'da Mozilla');
  assert.equal(N.donoDoPush('wns2-bl2p.notify.windows.com'), 'da Microsoft');
  for (const h of ['', null, undefined, 'exemplo.com', 'push.services.mozilla.com.evil']) assert.equal(N.donoDoPush(h), '');
});

test('quemAceitou: "pelo Google", "pela Apple"…, e um nome geral quando não se sabe', () => {
  assert.equal(N.quemAceitou('fcm.googleapis.com'), 'pelo Google');
  assert.equal(N.quemAceitou('web.push.apple.com'), 'pela Apple');
  assert.equal(N.quemAceitou('updates.push.services.mozilla.com'), 'pela Mozilla');
  assert.equal(N.quemAceitou('wns2-bl2p.notify.windows.com'), 'pela Microsoft');
  for (const h of ['', null, 'exemplo.com']) assert.equal(N.quemAceitou(h), 'pelo serviço de notificações');
});

test('etapasTeste: renovando a inscrição (o serviço de push não a reconheceu), a 1ª etapa diz o que está fazendo', () => {
  const e = N.etapasTeste({ tipo: 'agora', chave: 'teste@1', quando: AGORA, servico: 'fcm.googleapis.com', pedido: null, envio: null, recebido: null, refazendo: true });
  assert.deepEqual(plano(e.map((x) => [x.estado, x.texto])), [['esperando', 'Renovando a inscrição deste aparelho…'], ['pendente', 'Aceito pelo Google'], ['pendente', 'Chega neste aparelho']]);
});

test('quandoComSegundos e textoRecusaPush', () => {
  assert.equal(N.quandoComSegundos(AGORA, AGORA), 'hoje 21:03:05');
  assert.equal(N.quandoComSegundos(MS(2026, 12, 17, 8, 0, 1), AGORA), 'ontem 08:00:01');
  assert.equal(N.quandoComSegundos(NaN, AGORA), '');
  assert.equal(N.textoRecusaPush(0), 'O serviço de push não respondeu');
  assert.equal(N.textoRecusaPush(undefined), 'O serviço de push não respondeu');
  assert.equal(N.textoRecusaPush(410), 'O serviço de push não reconheceu a inscrição deste aparelho. O app já fez outra: teste de novo daqui a alguns segundos');
  assert.equal(N.textoRecusaPush(403), 'O serviço de push recusou a chave do servidor (status 403)');
  assert.equal(N.textoRecusaPush(429), 'O serviço de push pediu para esperar (status 429)');
  assert.equal(N.textoRecusaPush(500), 'O serviço de push recusou (status 500)');
  for (const s of [200, 201, 202]) assert.equal(N.aceitoPeloPush(s), true);
  for (const s of [0, 199, 203, 404, null, '201']) assert.equal(N.aceitoPeloPush(s), false);
});

// ---------- as três etapas ----------
const estados = (t) => plano(N.etapasTeste(t).map((e) => e.estado));
const textos = (t) => plano(N.etapasTeste(t).map((e) => e.texto));

test('etapasTeste (agora): andando, aceito, recebido; o app nunca diz "chegou" sem o recibo', () => {
  const t = { tipo: 'agora', chave: 'teste@' + AGORA, quando: AGORA, servico: 'fcm.googleapis.com', pedido: null, envio: null, recebido: null, expirou: false };
  assert.deepEqual(estados(t), ['esperando', 'pendente', 'pendente']);
  assert.deepEqual(textos(t), ['Enviando o aviso de teste…', 'Aceito pelo Google', 'Chega neste aparelho']);
  t.pedido = { ok: true, em: AGORA };
  assert.deepEqual(estados(t), ['ok', 'esperando', 'pendente']);
  assert.equal(textos(t)[0], 'Aviso enviado · 21:03:05');
  t.envio = { status: 201, em: AGORA + 400, servico: 'fcm.googleapis.com' };
  assert.deepEqual(estados(t), ['ok', 'ok', 'esperando']);
  assert.equal(textos(t)[1], 'Aceito pelo Google · 21:03:05');
  assert.equal(textos(t)[2], 'Esperando chegar…');
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'agora'), 'Testando…', 'aceito ainda não é chegou');
  t.recebido = { em: AGORA + 1200, mostrou: 1 };
  assert.deepEqual(estados(t), ['ok', 'ok', 'ok']);
  assert.equal(textos(t)[2], 'Chegou neste aparelho · 21:03:06');
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'agora'), 'Funcionou: o aviso chegou e apareceu neste aparelho.');
});

test('etapasTeste (agora): cada falha na sua etapa, com a frase de onde parou', () => {
  const base = { tipo: 'agora', chave: 'teste@1', quando: AGORA, servico: '', envio: null, recebido: null, expirou: false };
  // 1. sem rede, ou o servidor sem o aparelho
  let t = Object.assign({}, base, { pedido: { ok: false, erro: 'rede', status: 0, em: AGORA } });
  assert.deepEqual(estados(t), ['falha', 'pendente', 'pendente']);
  assert.equal(textos(t)[0], N.textoErroAvisos('rede'));
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'agora'), 'O teste parou na etapa 1. Veja o diagnóstico abaixo.');
  t = Object.assign({}, base, { pedido: { ok: false, erro: 'convite', status: 403, em: AGORA } });
  assert.equal(textos(t)[0], N.textoErroAvisos('convite'));
  // 2. o serviço de push recusou ou não respondeu
  t = Object.assign({}, base, { pedido: { ok: true, em: AGORA }, envio: { status: 403, em: AGORA, servico: '' } });
  assert.deepEqual(estados(t), ['ok', 'falha', 'pendente']);
  assert.equal(textos(t)[1], 'O serviço de push recusou a chave do servidor (status 403)');
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'agora'), 'O teste parou na etapa 2. Veja o diagnóstico abaixo.');
  // 3. aceito, mas sem recibo no prazo; ou um recibo sem nada mostrado
  t = Object.assign({}, base, { pedido: { ok: true, em: AGORA }, envio: { status: 201, em: AGORA, servico: 'web.push.apple.com' }, expirou: true });
  assert.deepEqual(estados(t), ['ok', 'ok', 'falha']);
  assert.equal(textos(t)[1], 'Aceito pela Apple · 21:03:05');
  assert.equal(textos(t)[2], 'Este aparelho não confirmou a chegada');
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'agora'), 'O aviso saiu, mas este aparelho não confirmou a chegada. Veja o diagnóstico abaixo.');
  t = Object.assign({}, base, { pedido: { ok: true, em: AGORA }, envio: { status: 201, em: AGORA, servico: '' }, recebido: { em: AGORA + 1000, mostrou: 0 } });
  assert.deepEqual(estados(t), ['ok', 'ok', 'falha']);
  assert.equal(textos(t)[2], 'Chegou, mas não havia o que mostrar · 21:03:06');
});

test('etapasTeste (fechado): agendado, o servidor manda na hora, o recibo prova o aceite; sem nada em 10 min, falha', () => {
  const q = MS(2026, 12, 18, 21, 4, 10);
  const t = { tipo: 'fechado', chave: 'teste-fechado@' + q, quando: q, servico: 'fcm.googleapis.com', pedido: null, envio: null, recebido: null, expirou: false };
  assert.deepEqual(textos(t), ['Agendando…', 'Aceito pelo Google', 'Chega neste aparelho']);
  t.pedido = { ok: true, em: AGORA };
  assert.deepEqual(estados(t), ['ok', 'esperando', 'pendente']);
  assert.deepEqual(textos(t).slice(0, 2), ['Agendado para 21:04:10', 'Sai por volta das 21:04']);
  assert.equal(N.resumoTeste(N.etapasTeste(t), 'fechado'), 'Bloqueie a tela agora. O aviso chega em 1 a 2 minutos; depois, volte aqui.');
  // o recibo chegou antes do estado do servidor: a 2ª etapa fica certa pelo recibo
  const comRecibo = Object.assign({}, t, { recebido: { em: q - 8000, mostrou: 1 } });
  assert.deepEqual(estados(comRecibo), ['ok', 'ok', 'ok']);
  assert.equal(textos(comRecibo)[1], 'Aceito pelo Google');
  assert.equal(N.resumoTeste(N.etapasTeste(comRecibo), 'fechado'), 'Funcionou com o app fechado: o aviso chegou e apareceu.');
  // com o estado: o envio com a hora
  const completo = Object.assign({}, comRecibo, { envio: { status: 201, em: q - 9000, servico: 'fcm.googleapis.com' } });
  assert.equal(textos(completo)[1], 'Aceito pelo Google · 21:04:01');
  // nada em 10 min
  const expirou = Object.assign({}, t, { expirou: true });
  assert.deepEqual(estados(expirou), ['ok', 'falha', 'pendente']);
  assert.equal(textos(expirou)[1], 'O aviso não chegou a sair');
  // o PUT do agendado falhou
  const semAgendar = Object.assign({}, t, { pedido: { ok: false, erro: 'convite', status: 403, em: AGORA } });
  assert.equal(textos(semAgendar)[0], 'Não deu para agendar. ' + N.textoErroAvisos('convite'));
});

// ---------- o navegador ----------
test('resumoNavegador: Chrome do Android (user agent reduzido + a versão de verdade), Samsung, iPhone, Windows', () => {
  const chromeAndroid = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  assert.deepEqual(plano(N.resumoNavegador(chromeAndroid, { versaoSo: '14', modelo: 'SM-A325M' })), { texto: 'Chrome 131 · Android 14 · SM-A325M', so: 'android' });
  assert.deepEqual(plano(N.resumoNavegador(chromeAndroid)), { texto: 'Chrome 131 · Android 10', so: 'android' });
  const samsung = 'Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36';
  assert.equal(N.resumoNavegador(samsung).texto, 'Samsung Internet 23 · Android 13');
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  assert.deepEqual(plano(N.resumoNavegador(iphone)), { texto: 'Safari 17 · iOS 17', so: 'ios' });
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
  assert.deepEqual(plano(N.resumoNavegador(win)), { texto: 'Chrome 159 · Windows', so: 'outro' });
  assert.deepEqual(plano(N.resumoNavegador('')), { texto: 'Navegador desconhecido', so: 'outro' });
  // v26: o iPad se apresenta como um Mac; só o toque o distingue, e a ajuda dos avisos é a do iPad
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  assert.deepEqual(plano(N.resumoNavegador(ipad, { toques: 5 })), { texto: 'Safari 17 · iPadOS', so: 'ios' });
  assert.equal(N.resumoNavegador(ipad, { toques: 0 }).so, 'outro');
});

// ---------- o diagnóstico ----------
const tudoCerto = () => ({
  navegador: 'Chrome 131 · Android 14', so: 'android', instalado: true,
  suporte: { sw: true, push: true, notif: true, seguro: true },
  versaoApp: 'v8', versaoSw: 'v8', swAtivo: true, permissao: 'granted', ativo: true,
  inscricao: { host: 'fcm.googleapis.com', chaveCerta: true },
  servidor: { ok: true, versao: '2.2.0', ms: 182.4 },
  registro: { ok: true, total: 12, proximo: MS(2026, 12, 19, 7, 30), envio: { em: AGORA - 10 * MIN, status: 201, origem: 'cron' }, recebido: { em: AGORA - 10 * MIN + 1500, emAparelho: AGORA - 10 * MIN + 1200, tipos: ['aviso'], mostrou: 1, teste: null, generico: false } },
  reciboLocal: null, sinc: { okEm: AGORA - MIN, erro: null },
});
const porId = (lista) => Object.fromEntries(lista.map((c) => [c.id, c]));

test('checagensAvisos: tudo certo, na ordem do caminho da entrega', () => {
  const c = N.checagensAvisos(tudoCerto(), AGORA);
  assert.deepEqual(plano(c.map((x) => x.id)), ['navegador', 'app', 'permissao', 'inscricao', 'liberacao', 'servidor', 'registro', 'envio', 'recebido']);
  assert.ok(c.every((x) => x.estado === 'ok'), JSON.stringify(c.filter((x) => x.estado !== 'ok')));
  const m = porId(c);
  assert.equal(m.navegador.texto, 'Chrome 131 · Android 14');
  assert.equal(m.app.texto, 'Versão v8 · service worker ativo');
  assert.equal(m.inscricao.texto, 'Serviço de push do Google');
  assert.equal(m.servidor.texto, 'No ar · versão 2.2.0 · 182 ms');
  assert.equal(m.registro.texto, 'Registrado · 12 horários · próximo amanhã 07:30');
  assert.equal(m.envio.texto, 'hoje 20:53:05 · aceito pelo serviço de push');
  assert.equal(m.recebido.texto, 'hoje 20:53:06');
});

test('checagensAvisos: cada problema na sua linha, com o que fazer', () => {
  // permissão bloqueada, sem inscrição
  let d = Object.assign(tudoCerto(), { permissao: 'denied', inscricao: null });
  let m = porId(N.checagensAvisos(d, AGORA));
  assert.equal(m.permissao.estado, 'falha');
  assert.match(m.permissao.dica, /Informações do app › Notificações/);
  assert.equal(m.inscricao.estado, 'falha');
  // o erro do pushManager aparece
  d = Object.assign(tudoCerto(), { inscricao: { erro: 'AbortError: Registration failed - push service error' } });
  assert.equal(porId(N.checagensAvisos(d, AGORA)).inscricao.texto, 'AbortError: Registration failed - push service error');
  // o servidor ainda não liberou este aparelho: uma linha só diz o que falta, sem falar em código
  d = Object.assign(tudoCerto(), { registro: { ok: false, erro: 'sem_registro', status: 404 }, sinc: { erro: 'convite', status: 403 } });
  m = porId(N.checagensAvisos(d, AGORA));
  assert.deepEqual([m.liberacao.estado, m.liberacao.texto], ['falha', 'Ainda não liberado']);
  assert.ok(!('registro' in m) && !('sinc' in m) && !('envio' in m) && !('recebido' in m), 'nada repete o mesmo problema');
  assert.ok(!/código|convite|QR/i.test(JSON.stringify(N.checagensAvisos(d, AGORA))), 'nenhuma linha fala em código, convite ou QR');
  // desligado: nada é falha (o celular que ainda não ligou os avisos não tem nada de errado)
  d = { navegador: 'Chrome 131 · Android 14', so: 'android', instalado: true, suporte: { sw: true, push: true, notif: true, seguro: true }, versaoApp: 'v8', versaoSw: 'v8', swAtivo: true,
    permissao: 'default', ativo: false, inscricao: null, servidor: { ok: true, versao: '2.3.0', ms: 90 }, registro: null, reciboLocal: null, sinc: {} };
  assert.deepEqual(plano(N.checagensAvisos(d, AGORA).filter((x) => x.estado === 'falha' || x.estado === 'alerta')), []);
  // sem registro por outro motivo: o teste conserta
  d = Object.assign(tudoCerto(), { registro: { ok: false, erro: 'sem_registro', status: 404 } });
  m = porId(N.checagensAvisos(d, AGORA));
  assert.deepEqual([m.registro.texto, m.liberacao.estado], ['Não registrado', 'info']);
  // servidor fora do ar
  d = Object.assign(tudoCerto(), { servidor: { ok: false, erro: 'rede', status: 0 }, registro: null });
  m = porId(N.checagensAvisos(d, AGORA));
  assert.equal(m.servidor.estado, 'falha');
  assert.match(m.servidor.dica, /agenda-avisos\.agenda-avisos\.workers\.dev/);
  assert.equal(m.registro.estado, 'falha');
  // service worker de uma versão anterior (não responde a versão) e parado
  d = Object.assign(tudoCerto(), { versaoSw: null });
  assert.equal(porId(N.checagensAvisos(d, AGORA)).app.estado, 'alerta');
  assert.equal(porId(N.checagensAvisos(d, AGORA)).app.texto, 'Versão v8 · service worker de uma versão anterior');
  d = Object.assign(tudoCerto(), { swAtivo: false });
  assert.equal(porId(N.checagensAvisos(d, AGORA)).app.estado, 'falha');
  // iPhone fora da tela de início
  d = Object.assign(tudoCerto(), { so: 'ios', instalado: false, suporte: { sw: true, push: false, notif: false, seguro: true } });
  m = porId(N.checagensAvisos(d, AGORA));
  assert.equal(m.navegador.estado, 'falha');
  assert.match(m.navegador.dica, /Adicionar à Tela de Início/);
  // a última sincronização falhou
  d = Object.assign(tudoCerto(), { sinc: { erro: 'rede', status: 0 } });
  assert.equal(porId(N.checagensAvisos(d, AGORA)).sinc.texto, N.textoErroAvisos('rede'));
});

test('checagensAvisos: o envio aceito sem recibo do aparelho é o alerta da bateria; o recibo local mais novo vale', () => {
  const d = tudoCerto();
  d.registro.envio = { em: AGORA - 5 * MIN, status: 201, origem: 'cron' };
  d.registro.recebido = { em: AGORA - DIA, emAparelho: AGORA - DIA, mostrou: 1 };
  let m = porId(N.checagensAvisos(d, AGORA));
  assert.equal(m.recebido.estado, 'alerta');
  assert.match(m.recebido.texto, /não foi confirmado/);
  assert.match(m.recebido.dica, /Bateria › Sem restrições/);
  // o recibo que o service worker guardou neste aparelho é mais novo que o do servidor
  d.reciboLocal = { emAparelho: AGORA - 5 * MIN + 900, mostrou: 1 };
  m = porId(N.checagensAvisos(d, AGORA));
  assert.equal(m.recebido.estado, 'ok');
  // nunca confirmou nada
  const nunca = tudoCerto();
  nunca.registro.recebido = null;
  assert.equal(porId(N.checagensAvisos(nunca, AGORA)).recebido.texto, 'Nenhum: este aparelho ainda não confirmou um aviso');
  // o servidor nunca mandou nada
  const nada = tudoCerto();
  nada.registro.envio = null;
  nada.registro.recebido = null;
  m = porId(N.checagensAvisos(nada, AGORA));
  assert.equal(m.envio.estado, 'info');
  assert.equal(m.recebido.estado, 'info');
  // recusado pelo serviço de push
  const recusado = tudoCerto();
  recusado.registro.envio = { em: AGORA - MIN, status: 403, origem: 'teste' };
  assert.equal(porId(N.checagensAvisos(recusado, AGORA)).envio.estado, 'falha');
});

test('relatorioAvisos: as linhas com as marcas e o teste; nunca convite, chave nem endpoint', () => {
  const d = tudoCerto();
  const c = N.checagensAvisos(Object.assign(d, { permissao: 'denied' }), AGORA);
  const t = { tipo: 'agora', chave: 'teste@' + AGORA, quando: AGORA, servico: 'fcm.googleapis.com', pedido: { ok: true, em: AGORA }, envio: { status: 201, em: AGORA, servico: 'fcm.googleapis.com' }, recebido: null, expirou: true };
  const r = N.relatorioAvisos(c, t, AGORA);
  const linhas = r.split('\n');
  assert.equal(linhas[0], 'Agenda · diagnóstico dos avisos · 18/12/2026 21:03:05');
  assert.ok(linhas.includes('✗ Permissão de notificar: Bloqueada'));
  assert.ok(linhas.includes('✓ Navegador: Chrome 131 · Android 14'));
  assert.ok(linhas.includes('Teste agora:'));
  assert.ok(linhas.includes('  ✗ Este aparelho não confirmou a chegada'));
  assert.ok(!/fcm\.googleapis\.com\/|convite=|[0-9a-f]{32}/.test(r), 'sem endpoint, convite nem identificador');
  assert.equal(N.relatorioAvisos([], null, AGORA).split('\n').length, 1);
});

// ---------- a versão do app e a do service worker ----------
test('VERSAO_APP do index.html é a do CACHE do sw.js (o diagnóstico compara as duas)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const app = html.match(/const VERSAO_APP = '(v\d+)'/);
  const cache = sw.match(/const CACHE = PREFIXO \+ '(v\d+)'/);
  assert.ok(app && cache, 'as duas constantes existem');
  assert.equal(app[1], cache[1]);
});
