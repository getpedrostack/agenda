// Jeitos de pedir que a primeira amostra de frases de outras pessoas mostrou que faltavam: tirar da agenda no infinitivo ("cancelar a próxima consulta"), pedir para ver ("mostrar minhas
// reuniões de sexta"), "esta tarde" e a repetição dita antes do que se faz ("me lembra todo dia de tomar o remédio"). As frases daqui foram escritas depois, para guardar o que se corrigiu:
// não medem nada. Nomes e lugares inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { AGORA, CATS, HOJE, LISTAS, TAREFAS } from './voz/consultas.mjs';

const N = carregarNucleo(), agora = new Date(HOJE + 'T' + AGORA + ':00');
const op = () => ({ tarefas: structuredClone(TAREFAS), listas: structuredClone(LISTAS), agora, cats: CATS });
const pede = (f) => N.entenderPedido(f, op()), diz = (f) => N.respostaDaPergunta(pede(f), op());
const quem = (p) => [...(p.itens || [])].map((id) => (TAREFAS.find((t) => t.id === id) || {}).titulo);

test('tirar da agenda, dito de qualquer jeito, pergunta antes: nunca vira um compromisso novo', () => {
  const casos = { 'cancelar a reunião de amanhã da minha agenda': 'Reunião com Cláudio', 'apagar o próximo compromisso': 'Consulta com a dentista', 'cancela a próxima reunião': 'Reunião com Cláudio',
    'cancelar minha próxima consulta': 'Consulta com a dentista', 'desmarca o próximo compromisso de amanhã': 'Academia', 'cancela todas as reuniões da semana que vem': 'Reunião com fornecedor',
    'deleta a reunião de amanhã': 'Reunião com Cláudio', 'elimina a reunião de amanhã': 'Reunião com Cláudio', 'apaga o evento de amanhã às três': 'Reunião com Cláudio', 'não vou mais na próxima reunião': 'Reunião com Cláudio', 'limpa as reuniões de amanhã': 'Reunião com Cláudio' };
  for (const [f, titulo] of Object.entries(casos)) { const p = pede(f); assert.deepEqual([p.tipo, ...quem(p)], ['desmarcar', titulo], f); }
  assert.deepEqual(quem(pede('tira a consulta da agenda')), ['Consulta com a dentista', 'Consulta com a dermatologista'], 'são duas: ele pergunta qual');
});

test('"apagar tudo da agenda" mostra o que há e diz que de uma vez não apaga', () => {
  const casos = { 'apagar tudo da agenda': 'Próximos 7 dias', 'apaga todos os eventos da agenda': 'Próximos 7 dias', 'limpa minha agenda de sábado': 'Sábado, 19 de dezembro', 'limpar a agenda de amanhã': 'Amanhã', 'esvazia minha agenda de sexta': 'Sexta, 18 de dezembro',
    'eu preciso cancelar o que eu tenho marcado amanhã': 'Amanhã' };
  for (const [f, rotulo] of Object.entries(casos)) { const p = pede(f), r = diz(f); assert.deepEqual([p.tipo, p.semTudo, r.titulo.split(':')[0]], ['agenda', true, rotulo], f); assert.match(r.nota, /de uma vez eu não sei/, f); }
});

test('o que não está na agenda ele diz, e deixa marcar assim mesmo; uma tarefa de cancelar continua sendo uma tarefa', () => {
  for (const f of ['remove o almoço da agenda', 'excluir aniversário da agenda', 'cancelar o jantar de hoje à noite', 'deleta a festa de sábado às oito', 'desmarca as minhas aulas de sexta']) assert.equal(pede(f).tipo, 'naoAchei', f);
  assert.equal(pede('remove o almoço da agenda').texto, 'remove o almoço da agenda', 'a frase inteira volta para virar compromisso, se a pessoa quiser');
  assert.equal(pede('desmarca as minhas aulas de sexta').texto, undefined, '"desmarca" só se diz do que já existe');
  const tarefas = { 'cancelar a assinatura da revista': 'Cancelar assinatura da revista', 'cancelar o cartão do banco amanhã': 'Cancelar cartão do banco', 'limpar tudo sábado': 'Limpar tudo', 'limpar a casa sábado': 'Limpar casa', 'reunião em casa forte sábado': 'Reunião em Casa Forte', 'liberar o carro sexta': 'Liberar carro' };
  for (const [f, titulo] of Object.entries(tarefas)) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo], ['compromisso', titulo], f); }
});

test('pedir para ver é uma consulta, com ou sem verbo', () => {
  const casos = { 'pode listar meus compromissos de hoje': 'Hoje: 5 compromissos', 'me dê os eventos de hoje depois das seis da tarde': 'Hoje, depois das 18:00: 1 compromisso', 'ver minha agenda de sábado': 'Sábado, 19 de dezembro: 2 compromissos',
    'planos para amanhã': 'Amanhã: 4 compromissos', 'quais os planos pra amanhã': 'Amanhã: 4 compromissos', 'verificar meus lembretes': 'Próximos 7 dias: 20 compromissos', 'mostrar minhas reuniões de sexta': 'Sexta, 18 de dezembro: não achei “reuniões”.',
    'que reuniões eu tenho amanhã': 'Amanhã: Reunião com Cláudio, amanhã, das 15:00 às 16:00.', 'que reuniões estão marcadas pra hoje': 'Hoje: não achei “reuniões”.', 'quantos lembretes tenho': 'Daqui em diante: 20 compromissos.' };
  for (const [f, titulo] of Object.entries(casos)) assert.equal((diz(f) || {}).titulo, titulo, f);
  // o que se vê, se confere ou se dá e não é da agenda continua sendo o que fazer
  const tarefas = { 'mostrar apartamento ao cliente amanhã às dez': 'Mostrar apartamento ao cliente', 'ver o jogo com o Bento sábado às quatro': 'Ver jogo com Bento', 'verificar a caldeira amanhã': 'Verificar caldeira', 'aulas de forró': 'Aulas de forró' };
  for (const [f, titulo] of Object.entries(tarefas)) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo], ['compromisso', titulo], f); }
});

test('uma pergunta com um nome que não está na agenda diz isso, e a que diz a hora responde por essa hora: nunca o dia inteiro no lugar', () => {
  const casos = { 'tem algum encontro com a Bia': 'Não achei “encontro com a Bia” na agenda.', 'tenho algum encontro com o Cláudio': 'Sim: Reunião com Cláudio: amanhã, das 15:00 às 16:00.',
    'tenho alguma coisa amanhã às três da tarde': 'Sim: amanhã, às 15:00, tem Reunião com Cláudio, das 15:00 às 16:00.', 'tenho alguma reunião amanhã às nove da noite': 'Não: amanhã, às 21:00, não tem nada marcado.',
    'o que eu tenho amanhã às três': 'Amanhã, às 15:00, tem Reunião com Cláudio, das 15:00 às 16:00.', 'alguma reunião na sexta': 'Sexta, 18 de dezembro: não achei “reunião”.', 'algum compromisso amanhã': 'Amanhã: 4 compromissos',
    'alguma coisa pra hoje à noite': 'Hoje à noite: 1 compromisso', 'quais são os meus próximos compromissos': 'Próximos 7 dias: 20 compromissos', 'próximos compromissos': 'Próximos 7 dias: 20 compromissos', 'que lembretes eu tenho programados': 'Próximos 7 dias: 20 compromissos',
    'últimos compromissos': 'Últimos 7 dias: 6 compromissos, 3 feitos',
    // o "e" que junta as duas pontas não é o "é" de "o que eu tenho amanhã é uma reunião"
    'o que eu tenho amanhã entre duas e meia e quatro da tarde': 'Amanhã, das 14:30 às 16:00: 1 compromisso', 'o que eu tenho entre as três e meia e as cinco da tarde': 'Hoje, das 15:30 às 17:00: 1 compromisso' };
  for (const [f, titulo] of Object.entries(casos)) assert.equal((diz(f) || {}).titulo, titulo, f);
});

test('"esta tarde", "nessa noite" são de hoje', () => {
  for (const f of ['tenho alguma reunião esta tarde', 'vai ter alguma reunião esta tarde', 'tem reunião hoje à tarde?']) assert.equal(diz(f).titulo, 'Hoje: não achei “reunião”.', f);
  assert.equal(diz('tem alguma coisa marcada esta noite').titulo, 'Hoje à noite: 1 compromisso');
  assert.equal(diz('que dias eu tenho ocupados').titulo.split(':')[0], 'Sábado, 19 de dezembro');
});

test('a repetição dita antes do que se faz: a regra não se perde, nem entra no título', () => {
  const casos = { 'me lembra todo dia de tomar o remédio às oito da noite': ['Tomar remédio', '20:00', 'dia'], 'me lembra toda noite de tomar o remédio às oito': ['Tomar remédio', '20:00', 'dia'], 'me lembra todos os dias de almoçar às duas da tarde': ['Almoçar', '14:00', 'dia'],
    'me lembra de segunda a sexta de tomar o remédio às oito': ['Tomar remédio', '08:00', 'diasUteis'], 'me lembra todo sábado de ligar pra Lia às quatro': ['Ligar para Lia', '16:00', 'semana'], 'me lembra todo mês de pagar a luz no dia dez': ['Pagar luz', null, 'mes'],
    'me lembra uma vez por mês de trocar o filtro': ['Trocar filtro', null, 'mes'], 'me lembre diariamente de beber água às dez': ['Beber água', '10:00', 'dia'], 'me lembra no dia cinco de março todo ano de comprar o presente': ['Comprar presente', null, 'ano'] };
  for (const [f, [titulo, hora, rep]] of Object.entries(casos)) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo, p.hora || null, p.rep && p.rep.tipo], ['compromisso', titulo, hora, rep], f); }
  // "todo dia de feira" é outra coisa: não vira regra
  const feira = pede('todo dia de feira levar a balança'); assert.equal(feira.rep || null, null);
});

test('mudar "a próxima reunião", e o aviso dito com semanas ou dias', () => {
  const m = pede('adia a próxima reunião pra sexta'); assert.deepEqual([m.tipo, ...quem(m), m.destinos[0].data, m.destinos[0].hora], ['mover', 'Reunião com Cláudio', '2026-12-18', '15:00']);
  const a = pede('me lembra da minha próxima reunião uma hora antes'); assert.deepEqual([a.tipo, ...quem(a), a.aviso], ['avisar', 'Reunião com Cláudio', 60]);
  const p = pede('me lembra do aniversário da minha mãe uma semana antes'); assert.deepEqual([p.tipo, p.titulo, p.aviso], ['compromisso', 'Aniversário da minha mãe', 10080]);
});

test('pedir com outro verbo, e o que se reserva sem dizer para quê', () => {
  const casos = { 'define uma reunião com o João na terça às onze': ['Reunião com João', '2026-12-22', '11:00'], 'define um lembrete pra troca de óleo mês que vem': ['Trocar óleo', null, null], 'trocar o óleo mês que vem': ['Trocar óleo', null, null],
    'bloqueia uma hora amanhã a partir das dez': ['Reservado', '2026-12-17', '10:00'], 'bloqueia minha agenda amanhã das duas às quatro': ['Reservado', '2026-12-17', '14:00'], 'reservar passagem amanhã': ['Reservar passagem', '2026-12-17', null],
    'adicionar ao calendário almoço com a Bia sexta': ['Almoço com Bia', '2026-12-18', null], 'acrescenta na minha agenda jantar com a Bia sexta às oito': ['Jantar com Bia', '2026-12-18', '20:00'], 'incluir dentista na sexta às dez': ['Dentista', '2026-12-18', '10:00'],
    'criar evento churrasco no domingo ao meio-dia': ['Churrasco', '2026-12-20', '12:00'], 'adicionar fermento na massa amanhã': ['Adicionar fermento na massa', '2026-12-17', null], 'colocar o calendário novo na parede sábado': ['Colocar calendário novo na parede', '2026-12-19', null],
    'reserva a mesa quatro amanhã às oito': ['Reservar mesa quatro', '2026-12-17', '08:00'] };
  for (const [f, [titulo, data, hora]] of Object.entries(casos)) { const p = pede(f); assert.deepEqual([p.tipo, p.titulo, p.data || null, p.hora || null], ['compromisso', titulo, data, hora], f); }
});
