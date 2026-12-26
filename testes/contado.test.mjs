// O que se conta de um compromisso ("cancelaram a aula"), o lugar que se pede na agenda ("me acha um horário pra ler") e o aviso de um compromisso que já existe ("me avisa uma hora antes
// da reunião"). Até a v37, os três viravam um compromisso novo com a frase inteira no nome. Nomes e lugares inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { AGORA, CATS, HOJE, LISTAS, TAREFAS } from './voz/consultas.mjs';

const N = carregarNucleo(), agora = new Date(HOJE + 'T' + AGORA + ':00');
const pede = (f, mais) => N.entenderPedido(f, Object.assign({ tarefas: structuredClone(TAREFAS), listas: structuredClone(LISTAS), agora, cats: CATS }, mais));
const quem = (p) => (p.itens || []).map((id) => (TAREFAS.find((t) => t.id === id) || {}).titulo);
const dobra = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ (?:o|a) /, ' ');
const dela = (titulo, data) => TAREFAS.find((t) => t.titulo === titulo && t.data === data);

test('a notícia de que caiu vira a pergunta "Desmarcar…?", e nunca um compromisso novo', () => {
  const casos = { 'cancelaram a reunião de amanhã': 'Reunião com Cláudio', 'o Cláudio cancelou a reunião': 'Reunião com Cláudio', 'a dentista desmarcou': 'Consulta com a dentista', 'a feira de sábado não vai rolar': 'Feira de cafés',
    'não vou poder ir na aula hoje': 'Aula de acordeão', 'o Cláudio não vem amanhã': 'Reunião com Cláudio', 'a feira de sábado, pode tirar': 'Feira de cafés', 'não vou mais na academia amanhã, cancela': 'Academia',
    'choveu e a feira foi cancelada': 'Feira de cafés', 'a Lia ligou e cancelou a reunião com o fornecedor': 'Reunião com fornecedor' };
  for (const [f, titulo] of Object.entries(casos)) { const p = pede(f); assert.deepEqual([p.tipo, ...quem(p)], ['desmarcar', titulo], f); }
  // adiou, sem dizer para quando: pergunta. Confirmou: mostra qual é, e diz que isso a agenda não guarda
  for (const f of ['adiaram a reunião com o fornecedor', 'a dentista não vai ser hoje']) { const p = pede(f); assert.deepEqual([p.tipo, p.destinos], ['mover', null], f); }
  const c = pede('o Cláudio confirmou a reunião de amanhã'), r = N.respostaDaPergunta(c, { tarefas: TAREFAS, listas: LISTAS, agora, cats: CATS });
  assert.deepEqual([c.tipo, ...quem(c)], ['achar', 'Reunião com Cláudio']);
  assert.match(r.nota, /não guarda a confirmação/);
  // com o destino dito, é a mudança de sempre
  assert.equal(pede('remarcaram a reunião de amanhã pra sexta às dez').destinos[0].data, '2026-12-18');
});

test('a notícia do que não está na agenda não marca nada, e um recado para si continua sendo um recado', () => {
  for (const f of ['o voo da Lia foi cancelado', 'cancelaram a aula de sexta']) assert.equal(pede(f).tipo, 'naoAchei', f);
  for (const f of ['não vou trabalhar amanhã', 'não vou esquecer da dentista', 'confirmar a reunião de amanhã', 'ligar pra saber se cancelaram o curso']) assert.equal(pede(f).tipo, 'compromisso', f);
});

test('um lugar na agenda para fazer uma coisa: o que se marca é a coisa, e o que falta ele pergunta', () => {
  const casos = { 'me acha um horário pra estudar na quinta': ['Estudar', '2026-12-17', null], 'separa um tempo amanhã pra ler': ['Ler', '2026-12-17', null], 'bloqueia a tarde de quinta pra organizar o estoque': ['Organizar estoque', '2026-12-17', null],
    'deixa a manhã de sexta livre pra médico': ['Médico', '2026-12-18', null], 'preciso de um horário pra cortar o cabelo sexta': ['Cortar o cabelo', '2026-12-18', null], 'marca um horário na quinta pra lavar o carro': ['Lavar carro', '2026-12-17', null],
    'reserva três horas pra torrefação na segunda às oito da manhã': ['Torrefação', '2026-12-21', '08:00'] };
  for (const [f, [titulo, data, hora]] of Object.entries(casos)) {
    const p = pede(f);
    assert.deepEqual([p.tipo, dobra(p.titulo), p.data, p.hora || null, !!p.pedeHora], ['compromisso', dobra(titulo), data, hora, !hora], f);
  }
  // a duração dita fica à vista no nome enquanto não há hora, e vira o término quando a hora vem. (Até aqui se esperava "Arrumar Casa": o C vinha do lugar "Casa Forte", que está na agenda,
  // e era um defeito guardado como certo.)
  const g = pede('guarda duas horas domingo de manhã pra arrumar a casa'), h = N.aplicarMudancas(g, { hora: '09:00' }, agora);
  assert.deepEqual([g.titulo, g.dura, g.pedeHora], ['Arrumar casa por duas horas', 120, true]);
  assert.deepEqual([h.titulo, h.hora, h.fim], ['Arrumar casa', '09:00', '11:00']);
  // a mesa, o remédio e a mala não são um lugar na agenda
  for (const [f, re] of [['reserva a mesa 4 pra sábado às oito da noite', /mesa 4/], ['preciso de um remédio pra dor amanhã', /Remédio/], ['arruma a mala pra viagem sexta', /mala/]]) assert.match(pede(f).titulo, re, f);
  // sem dizer o dia, ele mostra onde há tempo
  assert.equal(pede('preciso de tempo pra estudar').tipo, 'cabe');
});

test('o aviso de um compromisso que já existe muda nele, e só depois do sim', () => {
  const casos = { 'me avisa uma hora antes da reunião de amanhã': ['Reunião com Cláudio', { doComeco: 60 }], 'me lembra da dentista meia hora antes': ['Consulta com a dentista', { aviso: 30 }], 'bota um lembrete de quinze minutos na reunião com o Cláudio': ['Reunião com Cláudio', { aviso: 15 }],
    'muda o aviso da reunião de amanhã pra meia hora antes': ['Reunião com Cláudio', { aviso: 30 }], 'tira o aviso da academia de amanhã': ['Academia', { aviso: false }], 'me avisa quando for a hora de sair pra dentista': ['Consulta com a dentista', { aviso: 0 }],
    'me avisa vinte minutos antes de sair pra dentista': ['Consulta com a dentista', { aviso: 20 }], 'me avisa um dia antes da feira': ['Feira de cafés', { doComeco: 1440 }], 'me avisa meia hora antes da reunião das três de amanhã': ['Reunião com Cláudio', { doComeco: 30 }] };
  for (const [f, [titulo, r]] of Object.entries(casos)) {
    const p = pede(f);
    assert.deepEqual([p.tipo, ...quem(p), p.aviso, p.doComeco], ['avisar', titulo, r.aviso, r.doComeco], f);
  }
  // logo depois de uma resposta, sem dizer qual
  const d = dela('Consulta com a dentista', HOJE), q = pede('quando é a dentista?'), contexto = N.contextoDe(q, N.respostaDaPergunta(q, { tarefas: TAREFAS, listas: LISTAS, agora, cats: CATS }), agora);
  assert.deepEqual(JSON.parse(JSON.stringify(pede('me avisa um dia antes', { contexto }))), { tipo: 'avisar', itens: [d.id], aviso: 1440 });
  // um pedido novo com o aviso continua sendo um pedido novo; e o que não está na agenda também
  for (const [f, titulo] of [['reunião sexta às dez, me avisa uma hora antes', 'Reunião'], ['me avisa meia hora antes do jogo', 'Jogo'], ['me avisa uma hora antes da reunião sexta às dez', 'Reunião'], ['me lembra de comprar pão amanhã', 'Comprar pão']]) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo], ['compromisso', titulo], f); }
  assert.equal(pede('desliga o alarme da casa').tipo, 'compromisso', 'a casa é um lugar, e não um compromisso');
});

test('a hora em que o aviso toca sai do começo ou da saída, e a que já passou é dita', () => {
  const t = { data: '2026-12-17', hora: '15:00', aviso: 60 };
  const plano = (x) => JSON.parse(JSON.stringify(x));
  assert.deepEqual(plano(N.quandoToca(t, 30, agora)), { data: '2026-12-17', hora: '14:00', passou: false });
  assert.deepEqual(plano(N.quandoToca(Object.assign({}, t, { ida: 40 }), 30, agora)), { data: '2026-12-17', hora: '13:20', passou: false });
  assert.deepEqual(plano(N.quandoToca(Object.assign({}, t, { aviso: undefined }), 30, agora)), { data: '2026-12-17', hora: '14:30', passou: false });
  assert.equal(N.quandoToca(Object.assign({}, t, { aviso: 1440 }), 30, new Date(2026, 11, 16, 15, 1)).passou, true);
  assert.equal(N.quandoToca(Object.assign({}, t, { aviso: false }), 30, agora), null);
  assert.equal(N.quandoToca(Object.assign({}, t, { hora: null }), 30, agora), null);
  // "Avisar amanhã, às 14:00?" "Não, duas horas antes."
  const r = N.lerResposta('não, duas horas antes', { acao: 'avisar', etapa: 'acao', agora, cats: CATS, tarefas: TAREFAS });
  assert.deepEqual(plano(r), { tipo: 'corrigir', mudancas: { aviso: 120 } });
  // e o sim é um sim: não vira "na hora"
  for (const f of ['pode anotar', 'pode', 'sim', 'isso']) assert.equal(N.lerResposta(f, { acao: 'avisar', etapa: 'acao', agora, cats: CATS, tarefas: TAREFAS }).tipo, 'confirmar', f);
});

test('uma frase que pergunta sem o "?" não vira compromisso, e uma que manda não vira pergunta', () => {
  for (const f of ['que presente eu levo pro aniversário', 'a Lia chega que horas amanhã', 'alguém confirmou pra sábado', 'que compromissos meus não têm lugar marcado']) assert.equal(pede(f).tipo, 'naoSei', f);
  assert.equal(pede('qual semana eu tô mais folgado pra tirar umas férias').por, 'semana'); // desde a v45, ele compara semanas e meses
  for (const f of ['perguntar quantas pessoas vão na feira', 'tenho que ver com a Lia que horas ela chega amanhã', 'tenho algumas sacas pra entregar sexta', 'quero comprar algo pra Lia sexta', 'o contador falou quais documentos levar sexta', 'a Lia disse que horas chega amanhã']) assert.equal(pede(f).tipo, 'compromisso', f);
});

test('nenhuma frase comprida ou repetida prende a leitura', () => {
  for (const b of ['preciso de um horario bom na quinta de tarde depois do almoco e antes da aula ', 'umas umas umas umas ', 'chego la em meia hora ou em quarenta minutos de carro ', 'me avisa antes de me avisar antes da '])
    for (const fim of ['', 'pra', ' pra estudar']) { const t0 = performance.now(); pede(b.repeat(9).trim() + fim); assert.ok(performance.now() - t0 < 1500, b + fim); }
});
