import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// 25/12/2026: o que a pessoa viu e o que foi feito de cada aviso (AVISOS.md). Um envio aceito nunca vira "chegou", e o que não tem
// prova fica dito como sem confirmação.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const MIN = 60000, H = 60 * MIN, DIA = 24 * H;
const AGORA = new Date(2026, 11, 16, 10, 20, 0).getTime();
const item = (id, quando, x = {}) => Object.assign({ chave: id + '@' + quando, quando, tipo: 'aviso', titulo: 'Compromisso ' + id }, x);
const teste = (x = {}) => Object.assign({ tipo: 'fechado', chave: 'teste-fechado@1', quando: AGORA, servico: 'fcm.googleapis.com', pedido: { ok: true, em: AGORA - 90000 }, envio: null, recebido: null, expirou: false }, x);

test('etapaVista: pergunta só depois da hora do aviso ou do recibo; a resposta fecha a etapa', () => {
  assert.equal(N.etapaVista(null, AGORA).estado, 'pendente');
  assert.equal(N.etapaVista(teste(), AGORA + 10000).pergunta, undefined, 'cedo demais');
  assert.equal(N.etapaVista(teste(), AGORA + 30000).pergunta, true);
  assert.equal(N.etapaVista(teste({ recebido: { em: AGORA, mostrou: 1 } }), AGORA).pergunta, true, 'o recibo já basta para perguntar');
  assert.equal(N.etapaVista(teste({ pedido: { ok: false, erro: 'rede' } }), AGORA + DIA).pergunta, undefined, 'não saiu: não há o que ver');
  assert.equal(N.etapaVista(teste({ tipo: 'agora' }), AGORA + DIA).pergunta, undefined, 'com o app aberto, espera o recibo ou o prazo');
  assert.equal(N.etapaVista(teste({ tipo: 'agora', expirou: true }), AGORA).pergunta, true);
  assert.deepEqual(plano(N.etapaVista(teste({ viu: false, viuEm: AGORA }), AGORA)), { id: 'visto', estado: 'falha', texto: 'Você não viu o aviso' });
  assert.match(N.etapaVista(teste({ viu: true, viuEm: AGORA }), AGORA).texto, /^Você viu o aviso · 10:20:00$/);
});

test('leituraDoTeste: junta o que a pessoa disse com o que as máquinas disseram, e cada caso tem o que fazer', () => {
  assert.equal(N.leituraDoTeste(teste(), 'android'), null);
  const visto = N.leituraDoTeste(teste({ viu: true, viuEm: AGORA }), 'android');
  assert.equal(visto.estado, 'ok');
  assert.match(visto.frase, /tela bloqueada/);
  assert.match(N.leituraDoTeste(teste({ tipo: 'agora', viu: true, viuEm: AGORA }), 'android').frase, /Falta testar com a tela bloqueada/);
  const naoVeio = N.leituraDoTeste(teste({ viu: false, envio: { status: 201, em: AGORA } }), 'android');
  assert.equal(naoVeio.frase, 'O aviso saiu e não chegou a este aparelho.');
  assert.ok(naoVeio.passos.some((p) => /suspensão profunda/.test(p)));
  const escondido = N.leituraDoTeste(teste({ viu: false, recebido: { em: AGORA, mostrou: 1 } }), 'android');
  assert.match(escondido.frase, /recebeu e mandou mostrar às 10:20, mas o aviso ficou escondido/);
  assert.ok(escondido.passos.some((p) => /Não perturbe/.test(p)));
  assert.match(N.leituraDoTeste(teste({ viu: false, envio: { status: 410, em: AGORA } }), 'android').frase, /não reconheceu a inscrição/);
  assert.ok(N.leituraDoTeste(teste({ viu: false }), 'outro').passos.some((p) => /navegador/.test(p)), 'o computador tem os passos dele');
});

test('vencidosDoEspelho: só o que venceu enquanto aquele espelho valia; o teste fica de fora; juntar não repete nem cresce', () => {
  const e = { versao: 1, geradoEm: AGORA - 2 * H, itens: [item('antes', AGORA - 3 * H), item('no-meio', AGORA - H), item('depois', AGORA + H), item('t', AGORA - H, { tipo: 'teste' })] };
  assert.deepEqual(plano(N.vencidosDoEspelho(e, AGORA)).map((i) => i.chave), ['no-meio@' + (AGORA - H)]);
  for (const ruim of [null, {}, { itens: [] }, { geradoEm: 'x', itens: [] }]) assert.deepEqual(plano(N.vencidosDoEspelho(ruim, AGORA)), []);
  const l = N.juntarPrevistos([item('velho', AGORA - 8 * DIA), item('a', AGORA - H)], [item('a', AGORA - H), item('b', AGORA - 2 * H)], AGORA);
  assert.deepEqual(plano(l).map((i) => i.titulo), ['Compromisso b', 'Compromisso a']);
  assert.equal(N.juntarPrevistos('estragado', [], AGORA).length, 0);
});

test('historicoAvisos: cada aviso com o que houve dele; aceito sem recibo é "sem confirmação", nunca "chegou"', () => {
  const previstos = [item('ok', AGORA - 5 * H), item('perdido', AGORA - 4 * H), item('feito', AGORA - 3 * H), item('tarde', AGORA - 2 * H), item('agora-mesmo', AGORA - MIN), item('velho', AGORA - 3 * DIA)];
  const chegadas = [
    { em: AGORA - 5 * H + 5000, itens: [item('ok', AGORA - 5 * H)], atrasados: [], local: false },
    { em: AGORA - 3 * H + 4000, itens: [], atrasados: [], nada: true, local: false },
    { em: AGORA - H, itens: [], atrasados: [item('tarde', AGORA - 2 * H)], local: false },
    { em: AGORA - 30 * MIN + 25000, itens: [item('aberto', AGORA - 30 * MIN)], atrasados: [], local: true },
  ];
  const h = plano(N.historicoAvisos({ previstos, chegadas, agoraMs: AGORA }));
  assert.deepEqual(h.map((x) => [x.chave.split('@')[0], x.estado]), [['aberto', 'local'], ['tarde', 'atrasado'], ['feito', 'chegou'], ['perdido', 'semConfirmacao'], ['ok', 'apareceu']]);
  assert.deepEqual(h.map((x) => N.textoDoHistorico(x)), ['apareceu pelo app aberto', 'chegou tarde, às 09:20', 'chegou, e já não havia o que mostrar', 'sem confirmação de que chegou', 'apareceu na hora']);
  assert.equal(N.textoDoHistorico({ estado: 'apareceu', quando: AGORA, em: AGORA + 12 * MIN }), 'apareceu às 10:32, 12 min depois');
  assert.equal(N.nomeDoAviso(item('x', 1, { tipo: 'resumo', chave: 'vespera@1' })), 'Resumo da noite');
  assert.deepEqual(plano(N.historicoAvisos({ previstos: null, chegadas: undefined, agoraMs: AGORA })), []);
});

test('situacaoAvisos: a última prova que há, sem prometer; dois seguidos sem confirmação pedem atenção, no celular', () => {
  const s = (historico, x = {}) => plano(N.situacaoAvisos(Object.assign({ historico, recibo: null, visto: null, so: 'android', agoraMs: AGORA }, x)));
  const ok = { ...item('a', AGORA - 5 * H), estado: 'apareceu', em: AGORA - 5 * H }, sem = (n) => ({ ...item('s' + n, AGORA - n * H), estado: 'semConfirmacao', em: null });
  assert.deepEqual(s([]), { texto: '', alerta: false }, 'sem prova, sem frase');
  assert.deepEqual(s([ok]), { texto: 'Último aviso que apareceu aqui: hoje 05:20', alerta: false });
  assert.equal(s([ok], { visto: { em: AGORA, viu: true } }).texto, 'Último aviso que apareceu aqui: hoje 05:20 · confirmado por você hoje');
  assert.deepEqual(s([sem(1), ok]), { texto: 'O aviso de hoje 09:20 ficou sem confirmação de que chegou', alerta: false });
  assert.deepEqual(s([sem(1), sem(2), ok]), { texto: 'Os últimos 2 avisos ficaram sem confirmação de que chegaram', alerta: true });
  assert.equal(s([sem(1), sem(2), ok], { so: 'outro' }).alerta, false, 'o computador podia estar desligado');
  assert.equal(s([], { recibo: { emAparelho: AGORA - DIA, mostrou: 1 } }).texto, 'Último aviso que apareceu aqui: ontem 10:20', 'o recibo da versão de antes também é prova');
});

test('o diagnóstico e o relatório: o que a pessoa disse, a conferência no fundo e o histórico, sem título', () => {
  const base = { ativo: true, so: 'android', versaoApp: 'v38', suporte: {}, permissao: 'granted' };
  const acha = (d, id) => plano(N.checagensAvisos(Object.assign({}, base, d), AGORA)).find((c) => c.id === id);
  assert.equal(acha({}, 'visto'), undefined, 'a coleta de antes continua valendo');
  assert.equal(acha({ visto: null }, 'visto').estado, 'info');
  assert.equal(acha({ visto: { em: AGORA, viu: true, tipo: 'fechado' } }, 'visto').texto, 'hoje 10:20:00 · com a tela bloqueada');
  const nao = acha({ visto: { em: AGORA, viu: false, tipo: 'fechado', recebido: true } }, 'visto');
  assert.equal(nao.estado, 'falha');
  assert.match(nao.dica, /Não perturbe/);
  assert.match(acha({ fundo: { ligada: true, reposto: { em: AGORA, feito: true, nova: true } } }, 'fundo').texto, /Ligada · última hoje 10:20:00 \(a inscrição foi refeita\)/);
  const r = N.relatorioAvisos([], teste({ viu: false, viuEm: AGORA }), AGORA, [{ ...item('Consulta secreta', AGORA - H), titulo: 'Consulta secreta', estado: 'semConfirmacao', em: null }]);
  assert.match(r, /✗ Você não viu o aviso/);
  assert.match(r, /hoje 09:20 · Aviso: sem confirmação/);
  assert.ok(!r.includes('secreta'));
});
