// v43: passar para outra parte do dia, ou sem dizer tudo. "Passa o dentista pra sexta de manhã" passava para sexta às 14:00, calado sobre a manhã; "pra mais tarde" ia para hoje, "pra outro dia" criava
// "Passar dentista", e "não vou conseguir ir no dentista, passa pra sexta" marcava "Dentista, passa". passar.json guarda as frases como foram escritas, antes do código: a agenda, a frase, de quem ela fala
// e o destino ("2026-12-25 ?manha": o dia, com a hora por perguntar; "quando": falta o dia). "fora" é o que ele ainda não entende, com o motivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo(), JUNTO = JSON.parse(readFileSync(new URL('./voz/passar.json', import.meta.url), 'utf8'));
const AGORA = new Date(2026, 11, 17, 10, 0), HOJE = '2026-12-17'; // quinta, 17/12/2026
const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'saude', nome: 'Saúde' }];
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), mais = (h, d) => { const m = min(h) + d; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const tar = (id, titulo, data, hora, extra = {}) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);
const limpo = (x) => JSON.parse(JSON.stringify(x)), pede = (f, tarefas, contexto = null) => limpo(N.entenderPedido(f, { tarefas, listas: [], agora: AGORA, cats: CATS, contexto }));
const PARTE = { manha: (f) => f[1] <= '12:00', tarde: (f) => f[0] >= '12:00' && f[1] <= '19:00', noite: (f) => f[0] >= '18:00', depois: (f, h) => f[0] > h, antes: (f, h) => f[1] < h, hora: () => true };
const bate = (d, quer, hora, dito) => { if (!quer.includes('?')) { assert.equal(d.data + ' ' + d.hora, quer, dito); return; } assert.equal(d.data, quer.slice(0, 10), dito); assert.equal(d.hora, null, dito + ': a hora não foi dita'); assert.ok(PARTE[quer.slice(12)](d.faixa, hora), dito + ': ' + d.faixa); };

for (const k of ['1', '2', '3']) test('as frases de passar para outra parte do dia, ou sem dizer tudo (' + k + ')', () => {
  const tarefas = JUNTO[k].agenda.map(([id, titulo, data, hora, dur]) => tar(id, titulo, data, hora, dur ? { fim: mais(hora, dur) } : {}));
  for (const [f, id, quer] of JUNTO[k].frases) {
    const p = pede(f, tarefas), dito = f + ' → ' + JSON.stringify(p);
    if (!id) { if (quer === 'novo') assert.equal(p.tipo, 'compromisso', dito); else assert.ok(!/^(?:mover|alterar|compromisso|desmarcar)$/.test(p.tipo), dito); continue; }
    assert.equal(p.tipo, 'mover', dito); assert.deepEqual(p.itens, [id], dito);
    if (quer === 'quando') assert.equal(p.destinos, null, dito); else bate(p.destinos[0], quer, tarefas.find((t) => t.id === id).hora, dito);
  }
});

const DENT = tar('d1', 'Dentista', '2026-12-23', '14:00'), DIA = [DENT, tar('r1', 'Reunião com a contabilidade', '2026-12-21', '10:30', { fim: '11:30' }), tar('e1', 'Ensaio da banda', '2026-12-22', '20:00', { fim: '22:00' }), tar('a1', 'Pagar o aluguel', '2027-01-05', null), tar('c1', 'Consulta do pediatra', '2027-01-07', '16:20')];
const para = (f, id, quer, tarefas = DIA) => { const p = pede(f, tarefas), dito = f + ' → ' + JSON.stringify(p); assert.equal(p.tipo, 'mover', dito); assert.deepEqual(p.itens, [id], dito); if (quer === 'quando') assert.equal(p.destinos, null, dito); else bate(p.destinos[0], quer, tarefas.find((t) => t.id === id).hora, dito); return p; };

test('contado do compromisso, e não de agora: uma hora mais tarde, dois dias depois, o dia seguinte, a véspera, um pouco', () => {
  for (const [f, quer] of [['passa a reunião pra uma hora mais tarde', '2026-12-21 11:30'], ['passa a reunião pra meia hora mais cedo', '2026-12-21 10:00'], ['atrasa a reunião uma hora e meia', '2026-12-21 12:00'], ['adianta a reunião meia hora', '2026-12-21 10:00'], ['passa a reunião uma hora pra frente', '2026-12-21 11:30'],
    ['joga a reunião uma semana pra frente', '2026-12-28 10:30'], ['passa a reunião pro dia seguinte', '2026-12-22 10:30'], ['passa a reunião pra véspera', '2026-12-20 10:30'], ['passa a reunião pra dois dias depois', '2026-12-23 10:30'], ['atrasa a reunião um pouco', '2026-12-21 ?depois'], ['adianta a reunião um pouquinho', '2026-12-21 ?antes'], ['adia a reunião uns dias', 'quando']]) para(f, 'r1', quer);
  para('passa o ensaio pra cinco horas depois', 'e1', '2026-12-23 01:00'); // passa da meia-noite: é do dia seguinte
  para('muda a reunião pra duas horas', 'r1', '2026-12-21 14:00'); // às duas, e não duas horas depois
});
test('pelo sentido, só a palavra que abre o título: o médico é a consulta, e o baile não é a aula de forró', () => {
  const dia = [tar('c1', 'Consulta do pediatra', '2026-12-22', '16:20'), tar('f1', 'Aula de forró', '2026-12-26', '17:00')];
  para('passa o médico pra sexta', 'c1', '2026-12-25 16:20', dia);
  for (const f of ['o baile não é mais dia 26, é dia 27', 'passa o baile pra domingo']) assert.notEqual(pede(f, dia).tipo, 'mover', f);
});
test('sem dizer qual: os em aberto de hoje em diante, um por repetição, menos o que já está lá; quem estava na conversa vem antes', () => {
  const dia = [tar('v', 'Entrega de sexta', '2026-12-11', '09:00'), tar('f', 'Reunião feita', '2026-12-18', '09:00', { feito: true, estado: 'feito' }), tar('r1', 'Reunião com a contabilidade', '2026-12-21', '10:30'), tar('d1', 'Dentista', '2026-12-18', '14:00'),
    ...['2026-12-19', '2026-12-26'].map((d, i) => tar('s' + (i + 1), 'Pilates', d, '08:00', { serie: { id: 'p', ate: '2026-12-26', indice: i, regra: { freq: 'semana', intervalo: 1, dias: [6], inicio: '2026-12-19', fim: { tipo: 'data', data: '2026-12-26' } } } }))];
  for (const [f, itens, falta] of [['passa pra terça', ['d1', 's1', 'r1'], 'pra terça'], ['Surgiu um imprevisto, passa pra segunda.', ['d1', 's1'], 'pra segunda'], ['não vou conseguir, passa pra terça de manhã', ['d1', 's1', 'r1'], 'pra terça de manhã'],
    ['não consegui, joga pra outro dia', ['d1', 's1', 'r1'], 'pra outro dia'], ['passa ele pra terça', ['d1', 's1', 'r1'], 'pra terça'], ['atrasa dez minutos', ['d1', 's1', 'r1'], 'dez minutos'], ['remarca', ['d1', 's1', 'r1'], '']]) {
    const p = pede(f, dia), dito = f + ' → ' + JSON.stringify(p);
    assert.equal(p.tipo, 'mover', dito); assert.deepEqual(p.itens, itens, dito); assert.equal(p.falta, falta, dito); if (p.destinos) assert.equal(p.destinos.length, itens.length, dito);
  }
  assert.deepEqual(pede('passa pra terça', []).itens, []);
  const ctx = N.contextoDe({ tipo: 'achar', itens: ['d1'], nome: 'Dentista' }, {}, AGORA);
  for (const f of ['passa pra terça', 'surgiu um imprevisto, passa pra terça', 'atrasa dez minutos']) { const p = pede(f, dia, ctx); assert.deepEqual(p.itens, ['d1'], f + ' → ' + JSON.stringify(p)); assert.equal(p.falta, undefined, f); }
  for (const f of ['passa pra mim', 'passa pro João', 'muda pra casa nova sexta', 'passar em casa sexta', 'adianta as contas amanhã', 'mudar pra São Paulo em março']) assert.equal(pede(f, dia).tipo, 'compromisso', f);
  assert.equal(pede('deixa pra depois', dia).tipo, 'fechar');
});
test('o motivo explicado: o que vem depois do porque não é o nome do compromisso', () => {
  const dia = [tar('d1', 'Dentista', '2026-12-18', '15:00'), tar('r1', 'Reunião com a equipe', '2026-12-21', '09:00')];
  for (const [f, id, quer] of [['não vou conseguir ir no dentista porque o carro quebrou, passa pra segunda', 'd1', '2026-12-21 15:00'], ['não vai dar pra ir na reunião por causa da chuva, joga pra terça de manhã', 'r1', '2026-12-22 09:00'], ['como eu não vou conseguir ir no dentista, passa pra segunda', 'd1', '2026-12-21 15:00'],
    ['o carro quebrou, não vou conseguir ir no dentista, passa pra segunda', 'd1', '2026-12-21 15:00'], ['minha mãe ficou doente, passa a reunião pra terça', 'r1', '2026-12-22 09:00'], ['não posso ir no dentista porque tenho prova, adia pra outro dia', 'd1', 'quando']]) para(f, id, quer, dia);
  assert.deepEqual([pede('minha mãe ficou doente, passa pra terça', dia).itens, pede('não vou conseguir porque o carro quebrou, passa pra terça', dia).falta], [['d1', 'r1'], 'pra terça']);
  const hoje = pede('hoje eu não vou conseguir ir no dentista porque o carro quebrou, passa pra segunda', dia); // o dentista é amanhã
  assert.deepEqual([hoje.tipo, hoje.nome, hoje.onde], ['naoAchei', 'dentista', 'na agenda desse dia']);
  for (const f of ['compra pão, passa a reunião pra terça', 'a Lia quebrou o recorde amanhã']) assert.notEqual(pede(f, dia).tipo, 'mover', f); // duas coisas pedidas: a primeira não se perde calada
});
test('quem não vai conseguir ir pode querer outro dia; quem não vai mais, desistiu', () => {
  for (const [f, impedido] of [['não vou conseguir ir no dentista', true], ['não posso ir no dentista', true], ['não vou mais no dentista', undefined], ['cancelaram o dentista', undefined], ['desmarca o dentista', undefined]]) {
    const p = pede(f, DIA), dito = f + ' → ' + JSON.stringify(p);
    assert.equal(p.tipo, 'desmarcar', dito); assert.deepEqual(p.itens, ['d1'], dito); assert.equal(p.impedido, impedido, dito);
  }
});
test('a hora que responde fica na parte do dia que se pediu, e perto de onde se falava', () => {
  for (const [hora, f, respostas] of [['07:00', 'passa o dentista pra depois das nove', { 'às dez': '10:00', 'às oito': '20:00', 'às três': '15:00', 'nove e meia': '09:30' }], ['09:00', 'passa o dentista pra mais tarde', { 'às oito': '20:00', 'às dez': '10:00', 'às duas': '14:00' }],
    ['14:00', 'passa o dentista pra mais cedo', { 'às nove': '09:00', 'à uma': '13:00', 'às oito': '08:00' }], ['19:30', 'passa o dentista pra mais tarde', { 'às nove': '21:00' }], ['19:30', 'passa o dentista pra mais cedo', { 'às seis': '18:00' }],
    ['09:00', 'passa o dentista pra outro horário', { 'às oito': '08:00', 'às três': '15:00', 'às oito da noite': '20:00' }], ['14:00', 'passa o dentista pra segunda de manhã', { 'às nove': '09:00', 'às seis': '06:00' }], ['09:00', 'passa o dentista pra segunda à tarde', { 'às cinco': '17:00', 'uma e meia': '13:30' }],
    ['09:00', 'passa o dentista pra segunda à noite', { 'às oito': '20:00', 'às dez': '22:00' }], ['20:00', 'passa o dentista pra segunda cedo', { 'às sete': '07:00' }], ['14:00', 'passa o dentista pra antes das dez', { 'às nove': '09:00', 'oito e meia': '08:30' }]]) {
    const t = tar('d1', 'Dentista', '2026-12-23', hora), d = pede(f, [t]).destinos[0];
    assert.ok(d.faixa, f + ': ' + JSON.stringify(d));
    for (const [r, quer] of Object.entries(respostas)) {
      const m = limpo(N.lerResposta(r, { etapa: 'campo', campo: 'hora', nome: t.titulo, rascunho: N.rascunhoDaHora(t, d), mover: Object.assign({}, t, { data: d.data }), perto: d.data, agora: AGORA }));
      assert.equal((m.mudancas || {}).hora, quer, hora + ', ' + f + ', ' + r + ' → ' + JSON.stringify(m));
    }
  }
});
test('perguntar com jeito é pedir: dá pra, posso, consegue, quero, a Bia pediu', () => {
  for (const f of ['dá pra jogar o dentista pra mais tarde?', 'dá pra jogar o dentista pra mais tarde', 'posso passar o dentista pra mais tarde?', 'quero passar o dentista pra mais tarde', 'a Bia pediu pra passar o dentista pra mais tarde', 'dá pra fazer o dentista mais tarde?', 'será que dá pra deixar o dentista pra mais tarde?']) para(f, 'd1', '2026-12-23 ?depois');
  para('posso passar o dentista pra sexta?', 'd1', '2026-12-25 14:00'); para('dá pra ter a reunião em outro dia?', 'r1', 'quando');
  assert.notEqual(pede('dá pra encaixar um treino mais tarde?', DIA).tipo, 'mover');
});
test('o motivo antes do pedido diz de qual se fala, com vírgula ou sem', () => {
  for (const [f, id, quer] of [['não vou conseguir ir no dentista, passa pra sexta', 'd1', '2026-12-25 14:00'], ['não vou conseguir ir no dentista passa pra sexta de manhã', 'd1', '2026-12-25 ?manha'], ['o ensaio não vai dar, joga pra sábado', 'e1', '2026-12-19 20:00'], ['não vou conseguir ir no dentista, adia', 'd1', 'quando'],
    ['não deu tempo de pagar o aluguel, joga pra dia 8', 'a1', '2027-01-08 null'], ['vou me atrasar pro dentista, passa pra meia hora depois', 'd1', '2026-12-23 14:30'], ['não vou conseguir ir na reunião das dez e meia, passa pra sexta à tarde', 'r1', '2026-12-25 ?tarde'], ['não vou conseguir ir no dentista, dá pra passar pra sexta?', 'd1', '2026-12-25 14:00'],
    ['não vou conseguir ir na reunião, passa pra segunda', 'r1', '2026-12-28 10:30'], ['surgiu um imprevisto, passa a reunião pra terça', 'r1', '2026-12-22 10:30'], ['não vou poder amanhã passa o dentista pra quinta', 'd1', '2026-12-24 14:00'], ['estou doente, passa a reunião pra outro dia', 'r1', 'quando']]) para(f, id, quer);
  // na conversa, o que está na mesa não precisa de nome
  const p = pede('quando é o dentista', DIA), op = { tarefas: DIA, listas: [], agora: AGORA, cats: CATS }, ctx = N.contextoDe(p, N.respostaDaPergunta(p, op), AGORA), q = pede('não vou conseguir, passa pra sexta de manhã', DIA, ctx);
  assert.deepEqual([q.tipo, q.itens, q.destinos[0].data, q.destinos[0].hora], ['mover', ['d1'], '2026-12-25', null]);
  // o que não está na agenda não tem o que passar; e o motivo sozinho, a negação e o outro compromisso contado na frente não passam nada
  for (const f of ['não vou conseguir ir no cinema, passa pra sexta', 'não vou poder ir na festa da Lia sábado, passa pra domingo']) assert.equal(pede(f, DIA).tipo, 'naoAchei', f);
  for (const f of ['não vou conseguir ir no dentista', 'não vou passar o dentista pra sexta', 'não vou na feira, passa pra Rita a lista', 'não vou trabalhar amanhã', 'marca médico amanhã às nove e passa a reunião pra terça']) assert.notEqual(pede(f, DIA).tipo, 'mover', f);
});
test('para um mês, um fim de semana, um dia ou outro: pergunta qual, ou conta do compromisso', () => {
  const p = para('adia o dentista pra janeiro', 'd1', 'quando'); assert.deepEqual([p.vago.de, p.vago.ate, p.vago.rotulo], ['2027-01-01', '2027-01-31', 'janeiro']);
  for (const f of ['passa a reunião pra terça ou quarta', 'passa a reunião pra terça ou pra quarta', 'passa a reunião pra amanhã ou depois', 'passa a reunião pra outra data', 'joga a reunião mais pra frente']) para(f, 'r1', 'quando');
  para('passa o dentista pro fim de semana', 'd1', '2026-12-19 14:00'); para('adia o dentista pro fim de semana', 'd1', '2026-12-26 14:00'); para('passa a consulta pro fim de semana', 'c1', '2027-01-09 16:20'); para('passa o ensaio pro fim de semana à tarde', 'e1', '2026-12-19 ?tarde');
  para('dá pra jogar o dentista pra mais tarde hoje?', 'd1', '2026-12-17 ?hora');
});

const responde = (f, op) => limpo(N.lerMelhorResposta([f], Object.assign({ opcoes: [], agora: AGORA, cats: CATS, tarefas: DIA, listas: [], acao: 'passar' }, op)));
test('as respostas a “A que horas?” e a “Para quando passo…?”', () => {
  const B = tar('b', 'Barbeiro', '2026-12-18', '15:00'), V = tar('v', 'Veterinário do Thor', '2026-12-21', '09:00');
  const CASO = { hora: { etapa: 'campo', campo: 'hora', nome: B.titulo, rascunho: { data: '2026-12-19', hora: '15:00', emVolta: '14:30' }, mover: Object.assign({}, B, { data: '2026-12-19' }), perto: '2026-12-19' }, data: { etapa: 'campo', campo: 'data', nome: V.titulo, rascunho: { vago: null }, mover: V, perto: V.data } };
  for (const [k, L] of Object.entries(JUNTO.respostas)) for (const [f, quer] of L) {
    const r = responde(f, CASO[k]), m = r.mudancas || {}, dito = k + ' · ' + f + ' → ' + JSON.stringify(r), x = k === 'hora' ? B : V;
    if (quer === 'nada') { assert.ok(/^(?:cancelar|rejeitar)$/.test(r.tipo), dito); continue; }
    assert.ok(r.mudancas, dito); assert.equal(!!m.quando, quer === 'quando', dito); if (quer === 'quando') continue;
    if (quer === 'sem hora') { assert.equal(m.semHora, true, dito); continue; }
    bate({ data: m.data || (k === 'hora' ? '2026-12-19' : x.data), hora: m.hora !== undefined ? m.hora : k === 'hora' ? null : x.hora, faixa: m.faixa }, quer, x.hora, dito);
  }
});
test('desistir no meio, a hora na parte perguntada e o dia dentro do mês', () => {
  const passar = { etapa: 'campo', campo: 'data', nome: 'Dentista', rascunho: { vago: null }, mover: DENT, perto: DENT.data }, noite = { etapa: 'campo', campo: 'hora', nome: 'Dentista', rascunho: { data: DENT.data, hora: '14:00', emVolta: '19:30' }, mover: DENT, perto: DENT.data }, fev = Object.assign({}, passar, { rascunho: { vago: { de: '2027-02-01', ate: '2027-02-28', rotulo: 'fevereiro' } } });
  for (const op of [passar, noite, fev]) for (const f of ['deixa assim', 'não sei', 'tanto faz', 'depois eu vejo', 'deixa pra depois', 'deixa pra lá', 'não', 'cancela', 'esquece, deixa na quarta']) assert.equal(responde(f, op).tipo, 'cancelar', f);
  assert.equal(responde('às oito', noite).mudancas.hora, '20:00'); assert.equal(responde('às oito', Object.assign({}, noite, { rascunho: { data: DENT.data, hora: '14:00', emVolta: '09:00' } })).mudancas.hora, '08:00');
  for (const [f, quer] of [['dia 15', '2027-02-15'], ['na quinta', '2027-02-04'], ['15 de março', '2027-03-15'], ['dia vinte', '2027-02-20']]) assert.equal(responde(f, fev).mudancas.data, quer, f);
  assert.equal(responde('de tarde', fev).mudancas.vago.rotulo, 'fevereiro', 'ainda falta o dia');
  for (const [f, quer] of [['uma hora mais tarde', '2026-12-23 15:00'], ['no dia seguinte', '2026-12-24 14:00'], ['sexta à tarde', '2026-12-25 14:00'], ['no mesmo horário', '2026-12-23 14:00']]) { const m = responde(f, passar).mudancas; assert.equal(m.data + ' ' + m.hora, quer, f); }
  // com a ação à espera do sim, a parte do dia corrige, e "sim" continua sendo sim
  const sim = { etapa: 'confirmacao', campo: null, nome: 'Dentista', rascunho: {}, mover: Object.assign({}, DENT, { data: '2026-12-25' }), perto: '2026-12-25' };
  assert.equal(responde('sim', sim).tipo, 'confirmar'); assert.equal(responde('deixa assim', sim).tipo, 'cancelar'); assert.equal(responde('não, de manhã', sim).mudancas.periodo, 'manha');
  // "Desmarcar Dentista?": outro dia passa, "sim" desmarca e "não" deixa como está
  const tirar = { etapa: 'confirmacao', campo: null, acao: 'tirar', nome: 'Dentista', rascunho: {}, mover: DENT, perto: DENT.data };
  assert.equal(responde('não, passa pra sexta', tirar).mudancas.data, '2026-12-25'); assert.equal(responde('não, passa pra outro dia', tirar).mudancas.quando, true);
  assert.equal(responde('sim', tirar).tipo, 'confirmar'); assert.ok(!responde('não', tirar).mudancas);
});
test('as horas oferecidas são livres, da parte pedida e ainda por vir', () => {
  const dia = [DENT, tar('x1', 'Aula', '2026-12-25', '09:00', { fim: '10:00' }), tar('x2', 'Feira', '2026-12-25', '10:00', { fim: '12:00' })], horas = (op) => limpo(N.horasDaFaixa(dia, Object.assign({ id: 'd1', data: '2026-12-25', hora: null, faixa: ['06:00', '11:59'], dura: 60, hoje: HOJE, agora: '10:00' }, op)));
  const manha = horas(); assert.ok(manha.length && manha.length <= 3, manha.join()); assert.ok(manha.every((h) => h < '09:00' && h.endsWith(':00')), manha.join()); assert.deepEqual(manha, [...manha].sort());
  assert.ok(horas({ data: HOJE }).every((h) => h > '10:00'), 'de hoje, só depois de agora'); assert.ok(!horas({ data: DENT.data, hora: '14:00', faixa: ['12:00', '17:59'] }).includes('14:00'), 'a hora em que já está não é oferta');
  assert.deepEqual(horas({ faixa: ['09:00', '11:59'] }), [], 'tudo ocupado: não oferece nada');
});
test('a pergunta diz só o que falta', () => {
  assert.equal(N.perguntaDaHora('Dentista', { periodo: 'manha' }, 'sexta, 25 de dezembro'), 'Passo Dentista para sexta, 25 de dezembro, de manhã. A que horas?');
  assert.equal(N.perguntaDaHora('Dentista', { periodo: 'tarde' }, ''), 'Para que horas da tarde passo Dentista?'); assert.equal(N.perguntaDaHora('Dentista', { sinal: 1 }, ''), 'Passo Dentista para mais tarde. A que horas?');
  assert.equal(N.perguntaDaHora('Dentista', { apos: '16:00' }, ''), 'Passo Dentista para depois das 16:00. A que horas?'); assert.equal(N.perguntaDaHora('Dentista', {}, ''), 'Para que horas passo Dentista?');
  assert.equal(N.perguntaDoDia('Dentista', null), 'Para quando passo Dentista?'); assert.equal(N.perguntaDoDia('Dentista', { rotulo: 'fevereiro' }), 'Para qual dia de fevereiro passo Dentista?');
});
