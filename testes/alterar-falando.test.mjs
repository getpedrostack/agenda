// v42: o resto da ficha de um compromisso que já está na agenda, falando: o lugar, a duração, a anotação, o nome e a categoria. Até a v41, "muda o lugar do dentista para a clínica nova" criava
// "Muda o lugar do dentista", e "anota no ensaio que é pra levar a zabumba" virava uma tarefa solta. mudancas.json guarda as frases como foram escritas, antes do código: a agenda, a frase, de quem
// ela fala e como ele fica ("novo", "pergunta" e "lista": não muda nada).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo(), JUNTO = JSON.parse(readFileSync(new URL('./voz/mudancas.json', import.meta.url), 'utf8'));
const AGORA = new Date(2026, 11, 17, 10, 0); // quinta, 17/12/2026
const CATS = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'saude', nome: 'Saúde' }, { id: 'forro', nome: 'Forró' }];
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3)), mais = (h, d) => { const m = (min(h) + d) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const tar = (id, titulo, data, hora, extra = {}) => Object.assign({ id, titulo, data, hora, cat: 'pessoal', feito: false, criadoEm: 1, nota: '', fotos: [] }, extra);
const limpo = (x) => JSON.parse(JSON.stringify(x)), igual = (a, b) => String(a ?? '').toLowerCase().replace(/[.,\s]+/g, ' ').trim() === String(b ?? '').toLowerCase().replace(/[.,\s]+/g, ' ').trim();
const pede = (f, tarefas, contexto = null, listas = []) => limpo(N.entenderPedido(f, { tarefas, listas, agora: AGORA, cats: CATS, contexto }));
const depoisDe = (f, tarefas) => { const op = { tarefas, listas: [], agora: AGORA, cats: CATS }, p = N.entenderPedido(f, op); return N.contextoDe(p, N.respostaDaPergunta(p, op), AGORA); };
function confere(f, p, tarefas, id, quer) {
  if (typeof quer === 'string') { assert.notEqual(p.tipo, 'alterar', f + ' → ' + JSON.stringify(p)); return; }
  assert.equal(p.tipo, 'alterar', f + ' → ' + JSON.stringify(p)); assert.deepEqual(p.itens, [id], f);
  const x = tarefas.find((t) => t.id === id), r = limpo(N.comMudancas(x, p.mudancas, tarefas)), y = r.q, dito = f + ' → ' + JSON.stringify(p.mudancas);
  for (const [k, v] of Object.entries(quer)) assert.ok(igual(k === 'dur' ? (y.fim ? (min(y.fim) - min(y.hora) + 1440) % 1440 : null) : y[k], v), dito + ': ' + k + ' ficou ' + y[k === 'dur' ? 'fim' : k]);
  const era = new Set(Object.keys(quer).map((k) => (k === 'dur' ? 'fim' : k))); // e só isso muda: o término anda com a hora
  assert.deepEqual(r.mudou.filter((k) => !era.has(k) && !(k === 'fim' && 'hora' in quer)), [], dito + ': mudou o que ninguém pediu');
}
for (const [k, J] of Object.entries(JUNTO)) test('as frases de mudar o que já existe (' + k + ')', () => {
  const tarefas = J.agenda.map(([id, titulo, data, hora, dur, onde, nota]) => tar(id, titulo, data, hora, Object.assign({ nota: nota || '' }, onde ? { onde } : null, dur ? { fim: mais(hora, dur) } : null)));
  for (const [f, id, quer] of J.frases) confere(f, pede(f, tarefas), tarefas, id, quer);
  for (const [f1, f2, id, quer] of J.conversa) confere(f1 + ' | ' + f2, pede(f2, tarefas, depoisDe(f1, tarefas)), tarefas, id, quer);
});

const DIA = [tar('d1', 'Dentista', '2026-12-18', '10:55', { onde: 'Clínica Sorriso', ida: 20 }), tar('r1', 'Reunião com fornecedor', '2026-12-18', '15:00', { fim: '16:00', nota: 'Levar o balanço' }), tar('e1', 'Ensaio do trio', '2026-12-19', '19:00'), tar('t1', 'Tomar remédio', '2026-12-18', '08:00'),
  tar('n1', 'Aniversário da Bia', '2026-12-20', '18:00'), tar('p1', 'Prova de inglês', '2026-12-22', '14:00', { fim: '16:00' }), tar('c1', 'Comprar pão', '2026-12-18', null), tar('l1', 'Limpar a casa', '2026-12-19', null), tar('m1', 'Mecânico', '2026-12-16', '09:00', { feito: true }), tar('o1', 'Orçamento da obra', '2026-12-21', null)];
test('perguntar, negar, supor e contar o que já foi não muda nada', () => {
  for (const f of ['onde vai ser o ensaio?', 'quanto tempo dura a reunião com o fornecedor', 'o ensaio é na garagem?', 'será que o ensaio vai ser na garagem', 'a reunião não vai durar duas horas', 'se o ensaio for na garagem', 'o ensaio foi na garagem', 'o ensaio era na garagem', 'não precisa anotar no dentista que dói'])
    for (const ctx of [null, depoisDe('quando é o dentista', DIA)]) assert.notEqual(pede(f, DIA, ctx).tipo, 'alterar', f);
});
test('o que só parece com um campo, ou com o nome de alguém da agenda, continua sendo o que era', () => {
  for (const f of ['anota o nome do remédio', 'anota a nota fiscal do fornecedor', 'coloca o nome da Bia no aniversário', 'bota a nota da prova no caderno', 'muda o fim de semana', 'a casa fica na avenida Brasil', 'coloca aí pra comprar sabão em pó', 'anota aí pra eu comprar um caderno novo que o meu acabou', 'trocar o endereço da conta de luz', 'o dentista é caro', 'a prova é em janeiro'])
    assert.notEqual(pede(f, DIA).tipo, 'alterar', f);
  // com o dia dito, contar é marcar: "o ensaio vai ser sexta às 20h" sempre foi um compromisso novo
  assert.deepEqual([pede('o ensaio vai ser sexta às oito da noite na garagem', DIA).tipo, pede('anota no dentista sexta às três', DIA).tipo], ['compromisso', 'compromisso']);
  // "bota na feira" com uma lista Feira é a lista; com "a observação", é o compromisso
  const FEIRA = [tar('f1', 'Feira', '2026-12-20', '08:00')], LISTA = [{ id: 'l', nome: 'Feira', itens: [], vinculos: [], criadaEm: 1, mudadaEm: 1 }];
  assert.equal(pede('bota na feira tomate e cebola', FEIRA, null, LISTA).tipo, 'lista'); assert.deepEqual(pede('bota uma observação na feira levar a sacola', FEIRA, null, LISTA).mudancas, { nota: 'Levar a sacola' });
});
test('quem só conta, ou não diz de quem, é uma suposição: a pergunta leva a saída', () => {
  const ctx = depoisDe('quando é o dentista', DIA);
  for (const [f, c, suposto] of [['o ensaio vai ser na garagem', null, true], ['vai ser na clínica nova', ctx, true], ['é em casa mesmo', ctx, true], ['anota que eu preciso comprar pilha', ctx, true], ['reserva duas horas pro ensaio', null, true], ['muda o lugar do ensaio para a garagem', null, undefined], ['anota no ensaio que é pra levar o cabo', null, undefined]])
    { const p = pede(f, DIA, c); assert.equal(p.tipo, 'alterar', f); assert.equal(p.suposto, suposto, f); if (suposto) assert.equal(p.texto, f); }
  // "É outra coisa": a mesma frase, lida sem mexer no que existe
  const p = limpo(N.entenderPedido('anota que eu preciso comprar pilha', { tarefas: DIA, listas: [], agora: AGORA, cats: CATS, contexto: ctx, semMudar: true })); assert.notEqual(p.tipo, 'alterar'); assert.notEqual(p.tipo, 'naoSei');
});
test('falta o valor: diz qual é o campo. Não existe: diz isso, e não cria "Muda o lugar"', () => {
  const v = (f) => { const p = pede(f, DIA); return [p.tipo, (p.itens || []).join(), p.mudancas, p.campo].filter((x) => x !== undefined).join(' '); };
  assert.equal(v('muda o lugar do ensaio'), 'alterar e1  onde'); assert.equal(v('muda a duração da reunião com o fornecedor'), 'alterar r1  dura'); assert.equal(v('coloca uma observação no ensaio'), 'alterar e1  nota'); assert.equal(v('muda o nome do ensaio'), 'alterar e1  titulo');
  assert.equal(v('anota no dentista'), 'alterar d1  nota'); assert.equal(v('coloca uma observação na reunião com fornecedor'), 'alterar r1  nota'); // "com fornecedor" é do nome, e não a anotação
  assert.equal(pede('muda o lugar da consulta com o pediatra para a clínica nova', DIA).tipo, 'naoAchei');
});
test('como fica: nada se perde sem ser dito', () => {
  const de = (id, m) => limpo(N.comMudancas(DIA.find((t) => t.id === id), m, DIA)), r1 = (m) => de('r1', m);
  // a anotação entra depois da que havia; repetida, não se dobra; "troca" toma o lugar; vazia, apaga; não cabendo, não corta
  assert.equal(r1({ nota: 'Chamar a Rute' }).q.nota, 'Levar o balanço\nChamar a Rute'); assert.deepEqual(r1({ nota: 'levar o balanço' }).mudou, []);
  assert.equal(r1({ nota: 'Chamar a Rute', troca: true }).q.nota, 'Chamar a Rute'); assert.equal(r1({ nota: '' }).q.nota, ''); assert.equal(r1({ nota: 'x'.repeat(490) }).falta, 'cabe');
  // a duração conta do começo; sem hora ou sem duração, pergunta; e o término dito sem período é o primeiro depois do começo
  assert.equal(r1({ dura: 90 }).q.fim, '16:30'); assert.equal(r1({ mais: 30 }).q.fim, '16:30'); assert.equal(r1({ mais: -30 }).q.fim, '15:30'); assert.equal(r1({ mais: -60 }).falta, 'dura'); assert.equal(de('e1', { mais: 30 }).falta, 'dura'); assert.equal(de('o1', { dura: 60 }).falta, 'hora');
  assert.equal(r1({ ate: '05:00' }).q.fim, '17:00'); assert.equal(de('e1', { ate: '01:00' }).q.fim, '01:00'); assert.equal(r1({ dura: null }).q.fim, undefined);
  // a hora nova leva o término junto, como em "passa a reunião pras cinco"
  assert.deepEqual([r1({ hora: '17:00' }).q.fim, r1({ hora: '17:00', dura: 30 }).q.fim, r1({ data: '2026-12-21', onde: 'Sala 306' }).mudou.join()], ['18:00', '17:30', 'data,onde']);
  // outro lugar: o caminho é o da última vez que se foi lá, ou continua o que era
  const la = DIA.concat(tar('x1', 'Exame', '2026-12-10', '08:00', { onde: 'Clínica nova', ida: 45, feito: true })), novo = limpo(N.comMudancas(DIA[0], { onde: 'Clínica nova' }, la)), outro = de('d1', { onde: 'Clínica do sul' });
  assert.deepEqual([novo.q.ida, novo.deAntes, outro.q.ida, outro.deAntes], [45, true, 20, false]);
  // o que está na agenda não é tocado aqui
  assert.equal(DIA[1].nota, 'Levar o balanço'); assert.equal(DIA[1].fim, '16:00');
});
test('na dúvida, a resposta corrige o que está na mesa', () => {
  const r1 = DIA[1], diz = (f, campo, x = r1) => { const r = limpo(N.lerResposta(f, { etapa: 'acao', acao: 'alterar', campo, nome: x.titulo, rascunho: x, agora: AGORA, cats: CATS, tarefas: DIA, listas: [] })); return [r.tipo, r.mudancas]; };
  for (const [f, campo, m] of [['não, é na sala 306', 'onde', { onde: 'Sala 306' }], ['não é aí, é na sala 306', 'onde', { onde: 'Sala 306' }], ['era pra ser na sala 306', 'onde', { onde: 'Sala 306' }], ['sala 306', 'onde', { onde: 'Sala 306' }], ['na cafeteria do centro', 'onde', { onde: 'Cafeteria do centro' }], ['não, duas horas', 'dura', { dura: 120 }], ['até as cinco e meia', 'dura', { ate: '17:30' }], ['não, chamar a Rute', 'nota', { nota: 'Chamar a Rute' }], ['reunião de vendas', 'titulo', { titulo: 'Reunião de vendas' }], ['saúde', 'cat', { cat: 'saude' }]])
    assert.deepEqual(diz(f, campo), ['corrigir', m], f);
  for (const [f, tipo] of [['sim', 'confirmar'], ['pode anotar', 'confirmar'], ['pode mudar', 'confirmar'], ['isso mesmo', 'confirmar'], ['pode mudar assim mesmo', 'confirmar'], ['não', 'rejeitar'], ['deixa pra lá', 'cancelar']]) for (const campo of ['onde', 'dura', 'nota']) assert.equal(diz(f, campo)[0], tipo, f + ' (' + campo + ')');
  // sem hora, a duração espera por ela
  for (const f of ['às nove', 'nove da manhã', 'às 9h', 'nove horas']) assert.equal(diz(f, 'hora', DIA[9])[1].hora, '09:00', f);
});
// Achado na revisão da v42, e estava no ar desde antes: na conversa de marcar, "não precisa mudar nada" e "deixa assim" são um sim; nas de mudar, passar e apagar, eram lidos do mesmo jeito.
test('numa pergunta de mudar, passar ou apagar, recusar nunca é um sim', () => {
  const recusas = ['não muda nada', 'não mexe em nada', 'não precisa mudar', 'não precisa mudar nada não', 'não quero mudar nada', 'não vou mudar', 'não, não muda', 'sem mudanças', 'nada a mudar', 'não tem nada pra mudar', 'não altera nada', 'deixa como está', 'deixa do jeito que está', 'fica como está', 'mantém como está', 'melhor deixar como está', 'deixa assim', 'deixa assim mesmo', 'não precisa', 'não quero mais', 'deixa pra lá', 'não mexe não'];
  const diz = (f, acao, etapa = 'confirmacao') => N.lerResposta(f, { etapa, acao, campo: acao === 'alterar' ? 'onde' : null, nome: DIA[1].titulo, rascunho: DIA[1], agora: AGORA, cats: CATS, tarefas: DIA, listas: [] }).tipo;
  for (const acao of ['alterar', 'passar', 'tirar', 'caminho', 'avisar']) for (const f of recusas) assert.equal(diz(f, acao), 'cancelar', acao + ': ' + f);
  for (const f of recusas) assert.equal(diz(f, 'alterar', 'campo'), 'cancelar', 'perguntado o valor: ' + f);
  assert.deepEqual([diz('não apaga', 'tirar'), diz('não apaga a reunião não', 'tirar'), diz('não passa', 'passar'), diz('não apaga', 'passar'), diz('não pode mudar', 'alterar')], ['cancelar', 'cancelar', 'cancelar', 'duvida', 'duvida']);
  // e o sim continua sendo um sim; "não muda a hora" fala de outra coisa, e não é a recusa inteira
  for (const [f, acao] of [['pode mudar', 'alterar'], ['pode mudar assim mesmo', 'alterar'], ['pode passar mesmo assim', 'passar'], ['sem problema', 'passar'], ['pode apagar', 'tirar'], ['apaga assim mesmo', 'tirar'], ['pode apagar a reunião', 'tirar']]) assert.equal(diz(f, acao), 'confirmar', f);
  assert.notEqual(diz('não muda a hora', 'passar'), 'cancelar');
  // na de marcar, nada mudou
  for (const f of ['não precisa mudar nada', 'deixa assim', 'não muda nada']) assert.equal(N.lerResposta(f, { etapa: 'confirmacao', rascunho: { titulo: 'Dentista', data: '2026-12-18', hora: '10:00' }, agora: AGORA, cats: CATS, tarefas: [], listas: [] }).tipo, 'confirmar', f);
});
test('perguntado "Onde vai ser?", quem não sabe, se despede ou fala de outra coisa não deu um lugar', () => {
  const diz = (f, campo, etapa) => limpo(N.lerResposta(f, { etapa, acao: 'alterar', campo, nome: DIA[1].titulo, rascunho: DIA[1], agora: AGORA, cats: CATS, tarefas: DIA, listas: [] }));
  for (const campo of ['onde', 'nota']) for (const f of ['não sei', 'não sei ainda', 'tanto faz', 'sei lá', 'tchau', 'obrigado', 'é a outra', 'não é essa reunião', 'faz isso']) { assert.equal(diz(f, campo, 'campo').tipo, 'cancelar', f); assert.ok(!/corrigir|completar|confirmar/.test(diz(f, campo, 'confirmacao').tipo), f); }
  for (const etapa of ['campo', 'confirmacao']) { assert.equal(diz('liga pro João', 'onde', etapa).tipo, 'nada'); assert.deepEqual([diz('marca também o dentista amanhã às nove', 'onde', etapa).tipo, diz('marca também o dentista amanhã às nove', 'nota', etapa).tipo], ['outro', 'outro']); }
  assert.deepEqual(diz('liga pro João', 'nota', 'campo').mudancas, { nota: 'Liga pro João' }); assert.equal(diz('liga pro João', 'nota', 'confirmacao').tipo, 'nada'); // perguntado, é a anotação; sem perguntar, não se sabe
  assert.deepEqual(diz('não sei se a chave da frente funciona', 'nota', 'campo').mudancas, { nota: 'Não sei se a chave da frente funciona' });
  // e na conversa de marcar, "não sei" volta ao que estava na mesa, em vez de virar o lugar "Não sei"
  assert.deepEqual(limpo(N.lerResposta('não sei ainda', { etapa: 'campo', campo: 'onde', rascunho: { titulo: 'Dentista', data: '2026-12-18', hora: '10:00' }, agora: AGORA, cats: CATS, tarefas: [], listas: [] })), { tipo: 'corrigir', mudancas: {} });
});
test('o "não" de uma anotação nunca se perde: "não comer nada" não vira "comer nada"', () => {
  const EXAME = [tar('x1', 'Exame de sangue', '2026-12-18', '07:00')];
  for (const [f, nota] of [['anota no exame não comer nada', 'Não comer nada'], ['anota no exame que não é pra comer nada', 'Não é pra comer nada'], ['anota no exame de sangue que não pode beber água', 'Não pode beber água'], ['coloca no exame a observação não comer nada', 'Não comer nada'], ['no exame anota não tomar café', 'Não tomar café'],
    ['anota no exame não esquecer o pedido', 'Não esquecer o pedido'], ['escreve no exame que não precisa de jejum', 'Não precisa de jejum'], ['a observação do exame é não comer nada', 'Não comer nada'], ['anota no exame sem jejum', 'Sem jejum']]) assert.deepEqual([pede(f, EXAME).tipo, pede(f, EXAME).mudancas], ['alterar', { nota }], f);
  const diz = (f, etapa) => limpo(N.lerResposta(f, { etapa, acao: 'alterar', campo: 'nota', nome: EXAME[0].titulo, rascunho: EXAME[0], agora: AGORA, cats: CATS, tarefas: EXAME, listas: [] })).mudancas;
  for (const etapa of ['campo', 'confirmacao']) for (const [f, nota] of [['não comer nada depois das dez', 'Não comer nada depois das dez'], ['não é pra comer nada', 'Não é pra comer nada'], ['que não pode beber água', 'Não pode beber água'], ['não esquecer o pedido', 'Não esquecer o pedido'], ['é não comer nada', 'Não comer nada']]) assert.deepEqual(diz(f, etapa), { nota }, etapa + ': ' + f);
  assert.deepEqual([diz('não levar a carteira', 'campo'), diz('não, levar a carteira', 'confirmacao')], [{ nota: 'Não levar a carteira' }, { nota: 'Levar a carteira' }]); // perguntado, é tudo anotação; corrigindo, o primeiro "não" é da correção
});
test('"é outra coisa" diz o que o botão faz', () => {
  const diz = (f, suposto) => N.lerResposta(f, { etapa: 'confirmacao', acao: 'alterar', campo: 'onde', suposto, nome: DIA[2].titulo, rascunho: DIA[2], agora: AGORA, cats: CATS, tarefas: DIA, listas: [] }).tipo;
  for (const f of ['é outra coisa', 'não, é outra coisa', 'outra coisa', 'é um compromisso novo', 'não, é novo', 'marca como novo']) { assert.equal(diz(f, true), 'outraCoisa', f); assert.notEqual(diz(f, false), 'outraCoisa', f); }
});
test('"à uma" é hora: a única que não leva "às"', () => {
  for (const [f, titulo, data, hora, fim] of [
    ['almoço domingo à uma', 'Almoço', '2026-12-20', '13:00'], ['almoço domingo a uma', 'Almoço', '2026-12-20', '13:00'], ['reunião sexta à 1', 'Reunião', '2026-12-18', '13:00'], ['reunião sexta à 1h', 'Reunião', '2026-12-18', '13:00'], ['amanhã à uma tenho dentista', 'Dentista', '2026-12-18', '13:00'], ['almoço domingo pela uma', 'Almoço', '2026-12-20', '13:00'],
    ['almoço amanhã à uma com a Rute', 'Almoço com Rute', '2026-12-18', '13:00'], ['consulta amanhã das onze à uma', 'Consulta', '2026-12-18', '11:00', '13:00'], ['curso sábado das nove até a uma', 'Curso', '2026-12-19', '09:00', '13:00'], ['almoço dia 20 à uma', 'Almoço', '2026-12-20', '13:00'],
    ['levar o carro a uma oficina amanhã', 'Levar carro a uma oficina', '2026-12-18', null], ['conferir as notas uma a uma amanhã', 'Conferir notas uma a uma', '2026-12-18', null], ['reunião 1 a 1 com a Ana sexta', 'Reunião 1 a 1 com Ana', '2026-12-18', null], ['daqui a uma hora ligar para o João', 'Ligar para João', '2026-12-17', '11:00'],
  ]) { const p = pede(f, []); assert.deepEqual([p.titulo, p.data, p.hora || null, p.fim || undefined], [titulo, data, hora, fim], f); }
  assert.deepEqual(pede('passa o ensaio para domingo à uma', DIA).destinos, [{ data: '2026-12-20', hora: '13:00' }]);
});
// 17/12 é quinta. O nome do dia, sozinho, conta a partir do compromisso: contando de hoje, "adia a reunião [de segunda, 21] para sexta" propunha o dia 18, antes dela.
const LONGE = [tar('s', 'Reunião', '2026-12-21', '15:00'), tar('m', 'Dentista', '2026-12-23', '14:00'), tar('b', 'Ensaio', '2026-12-19', '19:00'), tar('z', 'Aniversário da Bia', '2026-12-27', '18:00'), tar('j', 'Consulta', '2027-01-05', '09:30'), tar('a', 'Almoço', '2026-12-18', '12:00')];
const vai = (f, tarefas = LONGE) => { const p = pede(f, tarefas); return p.tipo === 'mover' && p.destinos ? p.destinos.map((d) => p.itens[0] + ' ' + d.data.slice(5) + ' ' + d.hora).join() : p.tipo; };
test('mudar para "sexta" é a sexta de perto do compromisso', () => {
  // na quarta, 16, com a reunião na segunda: "sexta" é a desta semana, a não ser que seja para adiar
  const naQuarta = (f) => limpo(N.entenderPedido(f, { tarefas: LONGE, listas: [], agora: new Date(2026, 11, 16, 10, 0), cats: CATS })).destinos[0].data;
  assert.deepEqual([naQuarta('passa a reunião para sexta'), naQuarta('adia a reunião para sexta'), naQuarta('passa a consulta para sexta')], ['2026-12-18', '2026-12-25', '2027-01-08']);
  for (const [f, quer] of [
    ['adia a reunião para sexta', 's 12-25 15:00'], ['passa a reunião para sexta', 's 12-25 15:00'], ['a reunião mudou para sexta', 's 12-25 15:00'], ['remarcaram a reunião pra quinta às dez', 's 12-24 10:00'], ['passa o dentista para sexta', 'm 12-25 14:00'], ['passa a consulta para sexta', 'j 01-08 09:30'], ['passa a consulta para a quinta às dez', 'j 01-07 10:00'],
    ['o aniversário da Bia mudou para sábado', 'z 12-26 18:00'], ['adia a consulta para segunda', 'j 01-11 09:30'], ['adia o dentista para segunda', 'm 12-28 14:00'], ['adia o dentista para quarta', 'm 12-30 14:00'], ['passa o dentista para quarta às dez', 'm 12-23 10:00'], ['passa tudo de segunda para quinta', 's 12-24 15:00'],
    // o dia antes do nome
    ['adia para sexta a reunião de segunda', 's 12-25 15:00'], ['passa pra sexta o dentista', 'm 12-25 14:00'], ['muda pra amanhã às dez o dentista', 'm 12-18 10:00'], ['passa pra domingo às oito o ensaio', 'b 12-20 20:00'], ['muda pras cinco a reunião', 's 12-21 17:00'], ['passa pra Rita o recado do almoço', 'compromisso'], ['muda pra sexta o dia da consulta', 'j 01-08 09:30'],
    // perto de hoje, é a mesma de sempre; e nunca no passado
    ['passa o ensaio para domingo', 'b 12-20 19:00'], ['passa o ensaio para sexta', 'b 12-18 19:00'], ['passa o ensaio para quinta', 'b 12-24 19:00'], ['adia o almoço para segunda', 'a 12-21 12:00'], ['antecipa o dentista para segunda', 'm 12-21 14:00'], ['antecipa a consulta para sexta', 'j 12-18 09:30'],
    // dizendo qual, é a que foi dita
    ['passa a consulta para essa sexta', 'j 12-18 09:30'], ['passa a consulta para sexta agora', 'j 12-18 09:30'], ['passa a consulta para sexta que vem', 'j 12-18 09:30'], ['adia a consulta para a próxima sexta', 'j 12-18 09:30'], ['passa a consulta para sexta, dia 18', 'j 12-18 09:30'], ['passa a consulta para sexta da semana que vem', 'j 12-25 09:30'],
  ]) assert.equal(vai(f), quer, f);
  assert.deepEqual(pede('passa a consulta para sexta na clínica nova', LONGE).mudancas, { data: '2027-01-08', onde: 'Clínica nova' });
  // corrigindo: "Passar para sexta, 8 de janeiro?" "Não, quinta."
  const diz = (f, op) => limpo(N.lerResposta(f, Object.assign({ etapa: 'confirmacao', agora: AGORA, cats: CATS, tarefas: LONGE, listas: [], rascunho: {} }, op)).mudancas || {}).data;
  assert.deepEqual([diz('não, quinta', { acao: 'passar', nome: 'Consulta', perto: '2027-01-08' }), diz('sexta', { etapa: 'campo', campo: 'data', nome: 'Consulta', perto: '2027-01-05' }), diz('não, essa quinta', { acao: 'passar', nome: 'Consulta', perto: '2027-01-08' })], ['2027-01-07', '2027-01-08', '2026-12-24']);
  assert.deepEqual([diz('não, quinta', { rascunho: { titulo: 'Reunião', data: '2027-01-08', hora: '10:00' } }), diz('não, sexta', { rascunho: { titulo: 'Reunião', data: '2026-12-22', hora: '10:00' } })], ['2027-01-07', '2026-12-18']); // marcando: só o que está longe conta de lá
});
test('mudar a hora: "20 horas" é a hora, e o que é à noite continua à noite', () => {
  for (const [f, quer] of [
    ['muda o ensaio pra 20 horas', 'b 12-19 20:00'], ['muda o ensaio pra oito horas', 'b 12-19 20:00'], ['passa o dentista para dez horas', 'm 12-23 10:00'], ['atrasa o ensaio em duas horas', 'b 12-19 21:00'], ['atrasa o ensaio duas horas', 'b 12-19 21:00'], ['adia o ensaio pra meia hora', 'b 12-19 19:30'],
    ['muda o ensaio pra domingo às oito', 'b 12-20 20:00'], ['muda o ensaio pra domingo às oito da manhã', 'b 12-20 08:00'], ['muda o ensaio pra domingo às 8h', 'b 12-20 20:00'], ['muda o ensaio pra domingo às 8 horas', 'b 12-20 20:00'], ['muda o ensaio pro dia 20 às oito', 'b 12-20 20:00'], ['muda o ensaio pra domingo às 08h', 'b 12-20 08:00'], ['muda o ensaio pra domingo às 08:00', 'b 12-20 08:00'], ['muda o ensaio pra domingo às onze', 'b 12-20 11:00'], ['muda o dentista pras dez', 'm 12-23 10:00'], ['muda o dentista pra amanhã às dez', 'm 12-18 10:00'],
  ]) assert.equal(vai(f), quer, f);
  // com o resto da ficha junto, a hora é a mesma
  for (const [f, hora] of [['muda o dentista pra amanhã às dez na clínica nova', '10:00'], ['muda o ensaio pra domingo às oito na garagem', '20:00'], ['muda o ensaio pra domingo às oito da manhã na garagem', '08:00'], ['muda a reunião pra terça às duas na sala nova', '14:00']]) assert.equal(pede(f, LONGE).mudancas.hora, hora, f);
});
test('a voz diz a duração por extenso; na tela ela continua curta', () => {
  for (const [f, quer] of [['para 1 h 30, das 15:00 às 16:30?', 'para uma hora e 30 minutos, das 15:00 às 16:30?'], ['dura 2 h, das 15:00', 'dura duas horas, das 15:00'], ['a 40 min daqui', 'a 40 minutos daqui'], ['Hoje: 9 h 50 livres.', 'Hoje: 9 horas e 50 minutos livres.'], ['2 h 05', 'duas horas e 5 minutos'], ['Falta 1 min.', 'Falta um minuto.'],
    ['às 15 horas, Dentista', 'às 15 horas, Dentista'], ['Sala 2 hoje', 'Sala 2 hoje'], ['às 15:00 h', 'às 15:00 h'], ['3 mineiros', '3 mineiros']]) assert.equal(N.porExtenso(f), quer);
});
test('"meu sobrinho nasce sexta" derrubava o leitor', () => { const p = pede('meu sobrinho nasce sexta', []); assert.deepEqual([p.tipo, p.data], ['compromisso', '2026-12-18']); assert.match(p.titulo, /^Nascimento/); });
