// Os tempos em volta de um compromisso, ditos numa frase: o caminho, a folga, a duração e o aviso (v38). Nomes e lugares inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo(), AGORA = new Date(2026, 11, 16, 10, 20); // quarta
const CATS = [{ id: 'pessoal', nome: 'Pessoal', cor: '#2E7D4F' }, { id: 'saude', nome: 'Saúde', cor: '#1E6FB8' }, { id: 'forro', nome: 'Forró', cor: '#B3261E' }];
const t = (id, titulo, data, hora, mais) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, mudadaEm: 1 }, mais);
const AGENDA = [t('d1', 'Consulta com a dentista', '2026-12-17', '14:00', { onde: 'Rua do Futuro, 120', cat: 'saude' }), t('r1', 'Reunião com Cláudio', '2026-12-18', '15:00', { onde: 'Casa Forte' }), t('s1', 'Aula de acordeão', '2026-12-18', '19:00', { cat: 'forro' })];
const pede = (f, mais) => N.entenderPedido(f, Object.assign({ tarefas: AGENDA, listas: [], agora: AGORA, cats: CATS }, mais));
const plano = (x) => JSON.parse(JSON.stringify(x));
const so = (p, campos) => Object.fromEntries(campos.map((k) => [k, p[k] ?? null]));
const responde = (f, rascunho, mais) => N.lerResposta(f, Object.assign({ etapa: 'confirmacao', rascunho, agora: AGORA, cats: CATS, tarefas: AGENDA }, mais));

test('o caminho dito não entra no título, e a hora de sair sai dele', () => {
  const p = pede('Marca uma consulta com o dermatologista amanhã às dez da manhã. São quarenta minutos até lá.');
  assert.deepEqual(so(p, ['tipo', 'titulo', 'data', 'hora', 'ida', 'folga', 'fim', 'nota']), { tipo: 'compromisso', titulo: 'Consulta com dermatologista', data: '2026-12-17', hora: '10:00', ida: 40, folga: null, fim: null, nota: null });
  assert.equal(N.textoDaSaida(p), 'Sair às 09:20');
  // a mesma coisa sem ponto nem vírgula, como o microfone entrega, e de outros jeitos
  const jeitos = {
    'são quarenta minutos até lá': 40, 'levo meia hora para chegar': 30, 'demoro uns vinte minutos': 20, 'fica a quarenta minutos daqui': 40, 'tenho uma hora de estrada': 60, 'são quinze minutos de carro': 15,
    'preciso sair meia hora antes': 30, 'dá uns cinquenta minutos de casa até lá': 50, 'a gente leva uma hora e quinze até lá': 75, 'com vinte e cinco minutos de deslocamento': 25, 'é hora e meia de viagem': 90, 'trajeto de 35 min': 35, 'até lá são três quartos de hora': 45, 'levo 1h20 pra chegar': 80,
  };
  for (const [f, ida] of Object.entries(jeitos)) for (const liga of [' ', ', ', '. ', ' e ']) {
    const q = pede('marca oficina amanhã às nove da manhã' + liga + f);
    assert.deepEqual(so(q, ['titulo', 'data', 'hora', 'ida', 'folga', 'fim', 'nota']), { titulo: 'Oficina', data: '2026-12-17', hora: '09:00', ida, folga: null, fim: null, nota: null }, liga + f);
  }
});

test('caminho, folga, hora de sair e aviso: cada um no seu lugar', () => {
  const p = pede('Tenho um compromisso às 19h, levo 40 minutos para chegar e quero chegar 10 minutos antes.');
  assert.deepEqual([p.hora, p.ida, p.folga, N.textoDaSaida(p), N.textoDaIda(p)], ['19:00', 50, 10, 'Sair às 18:10', '40 min até lá, 10 min de folga']);
  const c = pede('Tenho um compromisso às 19h, levo 40 minutos para chegar, quero chegar 10 minutos antes e me avisa 15 minutos antes de sair');
  assert.equal(c.aviso, 15);
  assert.equal(N.textoDoAvisoMarcado(c, 30), 'Aviso às 17:55, 15 min antes de sair, e às 18:10');
  const toca = N.planejarAvisos([Object.assign(t('x', 'Jantar', '2026-12-16', '19:00'), { ida: c.ida, folga: c.folga, aviso: c.aviso })], AGORA.getTime(), { antecedencia: 30 }).filter((a) => a.tipo === 'aviso');
  assert.deepEqual(plano(toca.map((a) => { const d = new Date(a.quando); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); })), ['17:55', '18:10'], 'é a essas horas que ele toca');
  // só a folga: a hora de chegar, porque a de sair não se sabe
  const f = pede('exame amanhã às oito da manhã, tenho que estar lá quinze minutos antes');
  assert.deepEqual([f.titulo, f.hora, f.ida, f.folga, N.textoDaSaida(f)], ['Exame', '08:00', 15, 15, 'Chegar às 07:45']);
  // a hora de sair dita, sem conta nenhuma
  assert.deepEqual(so(pede('jogo domingo às quatro da tarde, tenho que sair de casa às três'), ['titulo', 'hora', 'ida', 'folga']), { titulo: 'Jogo', hora: '16:00', ida: 60, folga: null });
  // o que passa do caminho é folga
  assert.deepEqual(so(pede('voo sábado às seis da tarde, levo uma hora até o aeroporto e preciso sair três horas antes'), ['titulo', 'hora', 'ida', 'folga']), { titulo: 'Voo', hora: '18:00', ida: 180, folga: 120 });
  // "uma hora antes da reunião" conta da hora dela; "antes de sair", da saída
  assert.deepEqual([pede('reunião sexta às dez, levo vinte minutos, me avisa uma hora antes da reunião').aviso, pede('reunião sexta às dez, levo vinte minutos, me avisa dez minutos antes de sair').aviso, pede('reunião sexta às dez, levo vinte minutos, me avisa na hora de sair').aviso], [40, 10, 0]);
});

test('a duração sai do título e vira o fim; sem hora, fica à vista até ela vir', () => {
  const casos = {
    'coloca uma hora de estudo de sanfona amanhã às quatro': ['Estudo de sanfona', '16:00', '17:00'], 'uma hora e meia de treino sexta às sete da noite': ['Treino', '19:00', '20:30'], 'marca duas horas de reunião sexta às nove da manhã': ['Reunião', '09:00', '11:00'],
    'aula de uma hora amanhã às quatro': ['Aula', '16:00', '17:00'], 'reserva três horas pra torrefação na segunda às oito da manhã': ['Torrefação', '08:00', '11:00'], 'caminhar meia hora amanhã às seis da manhã': ['Caminhar', '06:00', '06:30'],
    'reunião amanhã às duas com duração de quarenta minutos': ['Reunião', '14:00', '14:40'],
  };
  for (const [f, quer] of Object.entries(casos)) { const p = pede(f); assert.deepEqual([p.titulo, p.hora, p.fim], quer, f); }
  const p = pede('coloca uma hora de estudo de sanfona na sexta');
  assert.deepEqual([p.titulo, p.hora, p.dura, p.comHora], ['Uma hora de estudo de sanfona', null, 60, 'Estudo de sanfona']);
  assert.equal(N.oQueFalta(p, { porVoz: true }).campo, 'hora');
  const q = N.aplicarMudancas(p, { hora: '16:00' }, AGORA);
  assert.deepEqual([q.titulo, q.hora, q.fim, q.dura ?? null, q.comHora ?? null], ['Estudo de sanfona', '16:00', '17:00', null, null]);
});

test('o que parece um desses tempos, e não é', () => {
  const nada = ['remédio de oito em oito horas', 'tomar o antibiótico das oito horas amanhã', 'consulta amanhã das duas às três e meia', 'gravar um vídeo de dez minutos amanhã às nove da manhã', 'ligar pro contador daqui a quarenta minutos', 'viagem para Caruaru sábado às oito da manhã, a viagem dura duas horas',
    'missa de sete dias da minha tia sábado às sete da noite', 'levar o carro na oficina amanhã às oito da manhã', 'chegar no aeroporto sexta às cinco da manhã', 'ligar pra Maria antes de sair amanhã às oito da manhã', 'exame amanhã às sete da manhã em jejum de doze horas', 'ensaio 15h de sexta', 'forró domingo 19h 20 de dezembro'];
  for (const f of nada) { const p = pede(f); assert.equal(p.tipo, 'compromisso', f); assert.deepEqual([p.ida ?? null, p.folga ?? null], [null, null], f); }
  assert.deepEqual([pede('consulta amanhã das duas às três e meia').fim, pede('gravar um vídeo de dez minutos amanhã às nove da manhã').fim ?? null, pede('exame amanhã às sete da manhã em jejum de doze horas').fim ?? null], ['15:30', null, null]);
  assert.equal(pede('reunião amanhã às nove da manhã, me avisa meia hora antes').aviso, 30, 'o aviso sem dizer de quê conta da hora');
  assert.equal(N.temposDitos('comprar pão e leite'), null);
});

test('vários de uma vez: cada tempo é do compromisso de que se falava', () => {
  const p = pede('dentista amanhã às dez da manhã, levo meia hora, e reunião sexta às três da tarde');
  assert.deepEqual(plano(p.pedidos.map((q) => [q.titulo, q.hora, q.ida ?? null])), [['Dentista', '10:00', 30], ['Reunião', '15:00', null]]);
  const q = pede('dentista amanhã às dez da manhã e reunião sexta às três da tarde, levo vinte minutos');
  assert.deepEqual(plano(q.pedidos.map((x) => [x.titulo, x.ida ?? null])), [['Dentista', null], ['Reunião', 20]]);
});

test('na conversa: completar, corrigir e tirar', () => {
  const base = { tipo: 'compromisso', titulo: 'Treino', data: '2026-12-17', hora: '18:00', rep: null }, muda = (f, r = base) => { const x = responde(f, r); return [x.tipo, x.confirmar || false, x.mudancas ? so(N.aplicarMudancas(r, x.mudancas, AGORA), ['titulo', 'hora', 'fim', 'ida', 'folga', 'aviso']) : null]; };
  const fica = (mais) => Object.assign({ titulo: 'Treino', hora: '18:00', fim: null, ida: null, folga: null, aviso: null }, mais);
  assert.deepEqual(muda('são quinze minutos até lá, pode marcar'), ['corrigir', true, fica({ ida: 15 })]);
  assert.deepEqual(muda('não, levo quinze minutos até lá'), ['corrigir', false, fica({ ida: 15 })]);
  assert.deepEqual(muda('quero chegar dez minutos antes', Object.assign({}, base, { ida: 40 })), ['corrigir', false, fica({ ida: 50, folga: 10 })]);
  assert.deepEqual(muda('na verdade são cinquenta minutos até lá', Object.assign({}, base, { ida: 50, folga: 10 })), ['corrigir', false, fica({ ida: 60, folga: 10 })]);
  assert.deepEqual(muda('tira a folga', Object.assign({}, base, { ida: 50, folga: 10 })), ['corrigir', false, fica({ ida: 40 })]);
  assert.deepEqual(muda('sem deslocamento', Object.assign({}, base, { ida: 50, folga: 10 })), ['corrigir', false, fica({ ida: 10, folga: 10 })]);
  assert.deepEqual(muda('uma hora e meia de duração'), ['corrigir', false, fica({ fim: '19:30' })]);
  // o "sair" de "antes de sair" não é desistir
  assert.deepEqual(muda('e me lembra vinte minutos antes de sair', Object.assign({}, base, { ida: 40 })), ['corrigir', false, fica({ ida: 40, aviso: 20 })]);
  assert.equal(responde('deixa pra lá', base).tipo, 'cancelar');
  // pediu para avisar antes de sair, e não disse quanto leva: é o que falta
  const p = pede('marca dentista sexta às três da tarde e me avisa dez minutos antes de sair');
  assert.equal(N.oQueFalta(p, { porVoz: true }).campo, 'ida');
  const r = responde('meia hora', p, { etapa: 'campo', campo: 'ida' });
  assert.deepEqual(so(N.aplicarMudancas(p, r.mudancas, AGORA), ['ida', 'aviso', 'pedeIda']), { ida: 30, aviso: 10, pedeIda: null });
  const s = N.aplicarMudancas(p, responde('não sei', p, { etapa: 'campo', campo: 'ida' }).mudancas, AGORA);
  assert.deepEqual([s.ida ?? null, N.oQueFalta(s, { porVoz: true })], [null, null], 'não sabe: não se pergunta de novo');
  // "O que é para marcar?" "Levo meia hora": não vira o nome
  const semNome = pede('tenho um compromisso amanhã às sete da noite'), x = responde('levo meia hora até lá', semNome, { etapa: 'campo', campo: 'titulo' });
  assert.deepEqual(so(N.aplicarMudancas(semNome, x.mudancas, AGORA), ['titulo', 'ida']), { titulo: semNome.titulo ?? null, ida: 30 });
});

test('o que é dito antes do sim traz o caminho, a folga, a hora de sair e a do aviso', () => {
  const fala = (p) => N.proximaPergunta([p], { agora: AGORA, porVoz: true }).fala;
  assert.equal(fala(Object.assign(pede('jantar às 19h, levo 40 minutos para chegar, quero chegar 10 minutos antes e me avisa 15 minutos antes de sair'))), 'Jantar, hoje, às 19 horas. São 40 minutos até lá, com 10 minutos de folga: sair às 18:10, com aviso às 17:55. Posso marcar?');
  assert.equal(fala(pede('oficina amanhã às nove da manhã, levo uma hora')), 'Oficina, amanhã, às 9 horas. É uma hora até lá: sair às 8 horas. Posso marcar?');
  // num lugar onde já se foi, o tempo é o da última vez, e isso é dito; o que a pessoa diz agora vale mais
  const foi = [t('a', 'Dentista', '2026-12-02', '09:00', { onde: 'Rua do Futuro, 120', ida: 45, folga: 5 })], novo = { tipo: 'compromisso', titulo: 'Retorno', data: '2026-12-18', hora: '09:00', onde: 'rua do futuro, 120' };
  assert.deepEqual(so(N.comIdaDeAntes(novo, foi), ['ida', 'folga', 'idaDeAntes']), { ida: 40, folga: null, idaDeAntes: true });
  assert.match(fala(N.comIdaDeAntes(novo, foi)), /São 40 minutos até lá, como da última vez: sair às 8:20/);
  assert.equal(N.comIdaDeAntes(Object.assign({ semIda: true }, novo), foi).ida, undefined);
  assert.equal(N.comIdaDeAntes(novo, []).ida, undefined, 'sem ter dito, nada é estimado');
});

test('o tempo de um compromisso que já está na agenda: acha qual é, e não cria outro', () => {
  const casos = { 'levo quarenta minutos até a reunião com o Cláudio': ['r1', { caminho: 40 }], 'o dentista fica a vinte minutos daqui': ['d1', { caminho: 20 }], 'a aula de sanfona fica a quinze minutos': ['s1', { caminho: 15 }], 'são quarenta minutos até Casa Forte': ['r1', { caminho: 40 }], 'dentista, levo meia hora': ['d1', { caminho: 30 }] };
  for (const [f, [id, mudancas]] of Object.entries(casos)) { const p = pede(f); assert.deepEqual(plano([p.tipo, p.itens, p.mudancas]), ['caminho', [id], mudancas], f); }
  // logo depois de falar dele
  const ctx = N.contextoDe({ tipo: 'achar', nome: 'reunião', itens: ['r1'] }, { dias: [{ itens: [AGENDA[1]] }] }, AGORA), p = pede('levo vinte minutos', { contexto: ctx });
  assert.deepEqual(plano([p.tipo, p.itens, p.mudancas]), ['caminho', ['r1'], { caminho: 20 }]);
  // sem saber de qual, pergunta; o que não está na agenda, diz
  assert.deepEqual(so(pede('levo vinte minutos'), ['tipo', 'falta']), { tipo: 'naoSei', falta: 'qual' });
  assert.equal(pede('o cartório fica a meia hora de casa').tipo, 'naoAchei');
  // com um dia e uma hora é um compromisso novo, e mandar marcar também
  assert.equal(pede('dentista sexta às três da tarde, levo meia hora').tipo, 'compromisso');
  assert.equal(pede('marca dentista, levo meia hora').tipo, 'compromisso');
});

test('a folga guardada: nasce, copia, repete e sincroniza com o caminho; e um valor que não vale sai só ele', () => {
  const base = { titulo: 'Consulta', data: '2026-12-17', hora: '19:00', cat: 'saude', onde: 'Rua do Futuro, 120', ida: 50, folga: 10 }, nova = N.novaTarefa(base, AGORA);
  assert.deepEqual(so(nova, ['ida', 'folga']), { ida: 50, folga: 10 });
  assert.equal(N.textoDaSaida(nova), 'Sair às 18:10', 'quem só conhece a ida, como a versão de antes, chega à mesma hora de sair');
  assert.equal(N.textoDaSaida(Object.assign({}, nova, { folga: undefined })), 'Sair às 18:10');
  assert.deepEqual(so(N.copiaPara(nova, '2026-12-20'), ['ida', 'folga']), { ida: 50, folga: 10 });
  assert.ok(N.criarSerie(base, { freq: 'semana', dias: [4], intervalo: 1, fim: { tipo: 'nunca' } }, '2026-12-16', AGORA).every((x) => x.ida === 50 && x.folga === 10));
  // ao abrir: maior que a ida, sem ida ou sem sentido, sai a folga, e o compromisso fica inteiro
  for (const ruim of [0, -5, 7.5, '10', null, true, 60]) {
    const e = N.carregar(JSON.stringify({ versao: 1, tarefas: [Object.assign(plano(nova), { folga: ruim })], cats: N.CATS_PADRAO }), AGORA).estado.tarefas[0];
    assert.deepEqual([e.ida, 'folga' in e], [50, false], String(ruim));
  }
  assert.ok(!('folga' in N.carregar(JSON.stringify({ versao: 1, tarefas: [Object.assign(plano(nova), { ida: undefined })], cats: N.CATS_PADRAO }), AGORA).estado.tarefas[0]));
  // entre aparelhos: o lugar, o caminho e a folga andam juntos
  const b = plano(nova), a = Object.assign({}, b, { ida: 35, folga: 5 });
  assert.deepEqual(so(N.juntarTarefa(b, a, Object.assign({}, b, { titulo: 'Retorno' }), false).d, ['titulo', 'ida', 'folga']), { titulo: 'Retorno', ida: 35, folga: 5 });
  assert.deepEqual(so(N.juntarTarefa(b, Object.assign({}, b, { titulo: 'Retorno' }), Object.assign({}, b, { ida: 20 }), false).d, ['ida', 'folga']), { ida: 20, folga: 10 }, 'a versão de antes mudou a ida e deixou a folga como estava');
  assert.equal(N.registroLido('t:' + b.id, b).folga, 10);
  // outro lugar leva embora o caminho e a folga do lugar antigo
  const l = [plano(nova)]; N.aplicarOuDesfazer(l, { id: nova.id, campos: { onde: 'Casa Forte' } }, () => true);
  assert.deepEqual(['ida' in l[0], 'folga' in l[0]], [false, false]);
});
