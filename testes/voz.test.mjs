// O entendimento da fala: as listas de testes/voz (318 casos, 235 respostas e 23 conversas). Ver ASSISTENTE_DE_VOZ.md.
// Para ver as notas de cada coisa: node testes/voz/medir.mjs --detalhe
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { AGORA, CATS, CONJUNTOS, lerConjunto, medir, medirConversas, medirRespostas, tabela } from './voz/medir.mjs';

const N = carregarNucleo(), op = { agora: AGORA, cats: CATS, tarefas: [], listas: [] };
const casos = CONJUNTOS.flatMap(lerConjunto);
// O que se sabe que não sai igual ao gabarito, e por quê. Nada novo entra aqui sem um motivo escrito.
const CONHECIDOS = {
  'v4-c19': 'o gabarito quer “Reunião sobre as embalagens”; sai “Reunião com menina das embalagens”, que é o que foi dito',
  'v5-c10': '“natação segunda e quinta”, sem “toda”: ficam dois compromissos, porque um caso só não vira repetição sozinho',
  'v5-c35': 'o gabarito quer o verbo “deixar”; sai “Ajeitar correia da zabumba”, com a história inteira na observação',
};

test('as listas da fala: nenhum caso que estava certo pode passar a errar', (t) => {
  const r = medir(N, casos), novas = r.falhas.filter(([id]) => !(id in CONHECIDOS));
  t.diagnostic('\n' + tabela(r.placar));
  assert.deepEqual(novas, []);
});
test('as listas cobrem as quatro categorias, com mais de cem falas diferentes', () => {
  const falas = casos.filter((c) => c.tipo === 'criar'), de = (cat) => falas.filter((c) => c.compromissos.some((x) => x.categoria.includes(cat))).length;
  assert.ok(new Set(falas.map((c) => c.fala)).size >= 200, String(falas.length));
  for (const c of CATS) assert.ok(de(c.id) >= 30, c.id + ': ' + de(c.id));
});
test('as respostas a uma pergunta: sim, não, correção, desistência', () => {
  const xs = medirRespostas(N);
  assert.ok(xs.length >= 230);
  assert.deepEqual(xs.filter((x) => !x.certa), []);
});
test('as conversas inteiras: do pedido ao que fica marcado', () => {
  const xs = medirConversas(N);
  assert.ok(xs.length >= 20);
  assert.deepEqual(xs.filter((x) => !x.certa), []);
});

// ---- o defeito que deu origem a isto: a fala inteira virava o título ----
const palavras = (s) => s.split(/\s+/).filter(Boolean).length;
test('o título nunca é a fala inteira, nem passa de oito palavras', () => {
  for (const c of casos.filter((x) => x.tipo === 'criar')) {
    const p = N.entenderPedido(c.fala, op);
    for (const x of p.tipo === 'varios' ? p.pedidos : [p]) {
      assert.ok(palavras(x.titulo) <= 8, c.id + ': ' + x.titulo);
      if (palavras(c.fala) > 12) assert.ok(palavras(x.titulo) < palavras(c.fala) * 0.7, c.id + ': ' + x.titulo);
      assert.doesNotMatch(x.titulo, /^(?:olha|rapaz|oxente|marca|anota|bota|coloca|preciso|tenho que|eu |a gente |deixa eu|não me deixa|lembra)(?: |$)/i, c.id);
    }
  }
});
test('uma história sem pé nem cabeça: em vez de escrever tudo no título, pergunta o que é e guarda a fala na observação', () => {
  const fala = 'olha pois é né aí tava aquele negócio lá todo mundo querendo saber quando é que ia ser e ninguém sabia de nada amanhã', p = N.entenderPedido(fala, op);
  assert.equal(p.tipo, 'compromisso');
  assert.equal(p.titulo, '');
  assert.match(p.nota, /ninguém sabia de nada/);
  assert.equal(N.proximaPergunta([p], { agora: AGORA, catDe: () => ({ nome: 'Pessoal', palpite: true }) }).campo, 'titulo');
});
test('um lugar sozinho não diz o que fazer: "Ir ao banco"; o nome do compromisso diz: "Dentista", "Forró"', () => {
  const titulo = (f) => N.entenderPedido(f, op).titulo;
  for (const [f, t] of [['eu vou no banco segunda de manhã', 'Ir ao banco'], ['tenho que ir pro cartório amanhã', 'Ir ao cartório'], ['vou pra praia domingo', 'Ir à praia'], ['vou na padaria amanhã cedo', 'Ir à padaria'],
    ['vou pra casa às 5 da tarde', 'Ir para casa'], ['vou em Caruaru sexta', 'Ir a Caruaru'], ['ir ao dentista amanhã às 10', 'Dentista'], ['vou pro forró sábado às nove da noite', 'Forró'], ['vou no cinema com a Bia sábado', 'Cinema com Bia'], ['vou na feira sábado cedo', 'Feira']]) assert.equal(titulo(f), t, f);
});
test('"mais ou menos", "por aí", "e pouco" em volta da hora não vão para o título', () => {
  for (const [f, t, h] of [['reunião com o contador sexta às 9 mais ou menos', 'Reunião com contador', '09:00'], ['jantar sábado umas 8 horas por aí', 'Jantar', '20:00'], ['dentista amanhã às 3 e pouco', 'Dentista', '15:00'], ['torra quinta às 8 em ponto', 'Torra', '08:00']]) {
    const p = N.entenderPedido(f, op);
    assert.deepEqual([p.titulo, p.hora], [t, h], f);
  }
});
test('nada é inventado: sem hora dita, sem hora; "de manhã" não vira nove horas; dois dias soltos não viram repetição', () => {
  const p = (f) => N.entenderPedido(f, op);
  assert.equal(p('pagar o boleto da luz amanhã').hora, null);
  const m = p('levar o carro na oficina sexta de manhã');
  assert.equal(m.hora, null);
  assert.equal(m.periodo, 'manha');
  const dois = p('natação segunda e quinta às seis e quarenta da manhã');
  assert.equal(dois.tipo, 'varios');
  assert.ok(dois.pedidos.every((x) => x.rep === null));
});
test('três coisas ou mais no mesmo dia são compromissos separados; duas ficam juntas, a segunda na observação', () => {
  const tres = N.entenderPedido('amanhã preciso pagar o boleto da luz, ligar para o fornecedor e buscar as embalagens', op);
  assert.deepEqual(Array.from(tres.pedidos, (x) => [x.titulo, x.data]), [['Pagar boleto da luz', '2027-03-10'], ['Ligar para fornecedor', '2027-03-10'], ['Buscar embalagens', '2027-03-10']]);
  const dois = N.entenderPedido('sábado lavar o carro e cortar a grama', op);
  assert.equal(dois.titulo, 'Lavar carro');
  assert.equal(dois.nota, 'Cortar a grama');
});
test('os dias de um período viram um por dia, e "de segunda a sexta" continua sendo toda semana', () => {
  const p = N.entenderPedido('festival de forró de sexta a domingo', op);
  assert.equal(p.data, '2027-03-12');
  assert.equal(p.rep.tipo, 'dia');
  assert.equal(p.rep.fim, '2027-03-14');
  assert.equal(N.entenderPedido('academia de segunda a sexta às seis da manhã', op).rep.tipo, 'diasUteis');
});

// ---- o que a pessoa responde ----
const R = { titulo: 'Torrar Bourbon Amarelo', data: '2027-03-10', hora: '14:00', cat: 'torrefacao', nota: 'Três torras', onde: '' };
const resposta = (f, mais) => N.lerResposta(f, Object.assign({}, op, { etapa: 'confirmacao', rascunho: R }, mais));
test('"pode marcar" e parecidos são sim, e nunca outro compromisso', () => {
  for (const f of ['sim', 'pode', 'pode marcar', 'pode agendar', 'pode salvar', 'confirma', 'tá certo', 'isso', 'isso mesmo', 'exatamente', 'perfeito', 'beleza', 'tá bom', 'fechado', 'pronto, do jeitinho que eu queria', 'pode lançar na agenda que tá valendo', 'confere sim senhora, pode guardar']) assert.equal(resposta(f).tipo, 'confirmar', f);
});
test('"pode marcar, mas coloca às quatro" muda a hora e não confirma: a confirmação corrigida vem antes de gravar', () => {
  const r = resposta('pode marcar, mas coloca às quatro');
  assert.equal(r.tipo, 'corrigir');
  assert.equal(r.mudancas.hora, '16:00');
  assert.ok(!r.confirmar);
  assert.equal(resposta('não, coloca para quarta-feira da outra semana').tipo, 'corrigir');
});
test('"sim, em forró", quando já está em Forró, é só um sim; em outra categoria, corrige e confirma de novo', () => {
  const com = (cat) => N.lerResposta('sim, em forró', { etapa: 'confirmacao', rascunho: { titulo: 'Aula de zabumba', data: '2027-03-11', hora: '19:00', cat }, agora: AGORA, cats: CATS, tarefas: [], listas: [] });
  assert.equal(com('forro').tipo, 'confirmar');
  assert.equal(com(undefined).tipo, 'confirmar'); // sem ninguém ter dito a categoria, a deduzida já é Forró
  assert.deepEqual([com('pessoal').tipo, com('pessoal').mudancas.cat], ['corrigir', 'forro']);
});
test('desistir é desistir, dito de qualquer jeito', () => {
  for (const f of ['não, pode cancelar', 'deixa pra lá', 'cancela', 'quer saber, eu nem vou nessa reunião, tira isso', 'para para, não anota não que eu já resolvi por telefone', 'mudei de ideia', 'não precisa mais não']) assert.equal(resposta(f).tipo, 'cancelar', f);
});
test('na dúvida, pergunta de novo: o que não é sim nem não nunca marca', () => {
  for (const f of ['azul panela sobrado', 'será que vai chover', 'pera, não sei se confirmo ou cancelo']) assert.ok(!/^(?:confirmar|outro)$/.test(resposta(f).tipo), f + ' → ' + resposta(f).tipo);
});
test('uma correção muda só o que foi dito', () => {
  const p = N.aplicarMudancas(R, resposta('na verdade é na sexta').mudancas, AGORA);
  assert.deepEqual([p.titulo, p.data, p.hora, p.cat, p.nota], [R.titulo, '2027-03-12', R.hora, R.cat, R.nota]);
  const q = N.aplicarMudancas(R, resposta('são quatro torras').mudancas, AGORA);
  assert.match(q.nota, /quatro torras/i);
  assert.equal(q.hora, R.hora);
});
test('o que fica guardado para ler depressa não envelhece: um título mudado vale na fala seguinte, e outro dia lê outra data', () => {
  const t = { id: 'a', titulo: 'Reunião com Jurema', onde: '', data: '2027-03-12', hora: '10:00', cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1 };
  const pede = (fala, agora = AGORA) => N.entenderPedido(fala, { tarefas: [t], listas: [], agora, cats: CATS });
  assert.equal(pede('almoço com jurema amanhã').titulo, 'Almoço com Jurema');
  t.titulo = 'Reunião com Zenaide';
  assert.equal(pede('almoço com jurema amanhã').titulo, 'Almoço com jurema');
  assert.equal(pede('almoço com zenaide amanhã').titulo, 'Almoço com Zenaide');
  assert.deepEqual([AGORA, new Date(2027, 2, 20, 10, 0)].map((d) => pede('almoço com zenaide amanhã', d).data), ['2027-03-10', '2027-03-21']);
});
test('a voz do próprio secretário, ouvida pelo microfone, é descartada', () => {
  assert.equal(N.semEco('posso marcar', 'Torrar Bourbon Amarelo, amanhã, às 14 horas. Posso marcar?'), '');
  assert.equal(N.semEco('posso marcar pode marcar', 'Torrar Bourbon Amarelo, amanhã, às 14 horas. Posso marcar?'), 'pode marcar');
  assert.equal(N.semEco('pode marcar', 'Torrar Bourbon Amarelo, amanhã, às 14 horas. Posso marcar?'), 'pode marcar');
});

// ---- gravar uma vez só ----
test('o id do rascunho vira o do compromisso, e o da série: um sim repetido encontra o que já existe', () => {
  const agora = new Date(2027, 2, 9, 10, 0), t = N.novaTarefa({ titulo: 'Dentista', data: '2027-03-10', hora: '09:00', cat: 'saude', novoId: 'rasc1' }, agora);
  assert.equal(t.id, 'rasc1');
  const p = N.entenderPedido('aula de sanfona toda quarta às sete da noite', op), regra = N.regraDoFormulario(N.formularioDaFrase(p.rep, '2027-03-09'), p.data);
  const serie = N.criarSerie({ titulo: p.titulo, data: p.data, hora: p.hora, cat: 'forro' }, regra, '2027-03-09', agora, { novoId: 'rasc2' });
  assert.ok(serie.length > 5 && serie.every((x) => x.serie.id === 'rasc2'));
  assert.equal(new Set(serie.map((x) => x.id)).size, serie.length);
});
test('"às sete" pode ser da manhã ou da noite: a outra fica a um toque', () => {
  assert.equal(N.outroTurno('07:30'), '19:30');
  assert.equal(N.outroTurno('19:00'), '07:00');
  assert.equal(N.outroTurno('16:00'), null); // quatro da madrugada, não
});

// Até a v37, "marca reunião com o Cláudio sexta às dez", com um jantar à espera do sim, mudava o jantar de dia, de hora e de companhia.
test('com um compromisso na mesa, um pedido inteiro é outro compromisso, e não uma mudança no que está ali', () => {
  const N2 = carregarNucleo(), agora = new Date(2026, 11, 16, 10, 20), cats = [{ id: 'pessoal', nome: 'Pessoal' }, { id: 'saude', nome: 'Saúde' }];
  const mesa = (titulo) => ({ etapa: 'confirmacao', rascunho: { tipo: 'compromisso', titulo, data: '2026-12-16', hora: '20:30', rep: null }, agora, cats, tarefas: [], listas: [] });
  const le = (f, titulo = 'Jantar') => { const r = N2.lerResposta(f, mesa(titulo)), p = r.pedido || {}; return r.tipo === 'outro' ? ['outro', p.titulo, p.data, p.hora || null] : [r.tipo, JSON.parse(JSON.stringify(r.mudancas || null))]; };
  assert.deepEqual(le('marca reunião com o Cláudio sexta às dez'), ['outro', 'Reunião com Cláudio', '2026-12-18', '10:00']);
  assert.deepEqual(le('Marca uma consulta com o dermatologista amanhã às duas da tarde. São quarenta minutos até lá.').slice(0, 2), ['outro', 'Consulta com dermatologista']);
  for (const f of ['treino amanhã às seis', 'coloca treino amanhã às seis', 'pode marcar treino amanhã às seis', 'tenho também treino amanhã às seis']) assert.deepEqual(le(f), ['outro', 'Treino', '2026-12-17', '18:00'], f);
  assert.deepEqual(le('aula de sanfona amanhã às seis', 'Aula de inglês'), ['outro', 'Aula de sanfona', '2026-12-17', '18:00']);
  // com um "não" na frente, ou no mesmo dia e hora, é o mesmo, com o nome certo
  assert.deepEqual(le('não, marca treino amanhã às seis'), ['corrigir', { titulo: 'Treino', data: '2026-12-17', hora: '18:00' }]);
  assert.deepEqual(le('marca treino hoje às oito e meia da noite'), ['corrigir', { titulo: 'Treino', data: '2026-12-16', hora: '20:30' }]);
  // e o que é uma mudança continua sendo
  for (const [f, quer, titulo] of [['marca o jantar às nove', { hora: '21:00' }], ['marca pra amanhã às oito', { data: '2026-12-17', hora: '20:00' }], ['coloca o horário para as nove', { hora: '21:00' }], ['marca um jantar com a Joana amanhã às oito', { data: '2026-12-17', hora: '20:00', titulo: 'Jantar com Joana' }],
    ['passa para sexta às dez', { data: '2026-12-18', hora: '22:00' }, 'Aula de inglês'], ['a consulta é amanhã às nove', { data: '2026-12-17', hora: '21:00' }, 'Dentista'], ['marca isso amanhã às oito', { data: '2026-12-17', hora: '20:00' }]]) assert.deepEqual(le(f, titulo), ['corrigir', quer], f);
  const dois = N2.lerRespostaDeVarios('marca reunião com o Cláudio sexta às dez', { etapa: 'confirmacao', rascunhos: [mesa('Jantar').rascunho, mesa('Dentista').rascunho], agora, cats, tarefas: [], listas: [] });
  assert.deepEqual([dois.tipo, dois.pedido.titulo], ['outro', 'Reunião com Cláudio']);
});
