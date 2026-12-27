import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';
import { ANTES, DEPOIS, DIA_A_DIA } from './voz/trabalho.mjs';

// v49 (pedido de 27/12/2026): a categoria Trabalho. Como ela chega a quem já tinha a agenda, e como o secretário a reconhece. Terça, 29/12/2026, 10:00.
const N = carregarNucleo();
const plano = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const AGORA = new Date(2026, 11, 29, 10, 0), CATS = plano(N.CATS_PADRAO), QUATRO = CATS.slice(0, 4), TRABALHO = CATS[4];
let n = 0;
const tar = (titulo, data, hora, cat, x = {}) => ({ id: 't' + ++n, titulo, data, hora, cat, nota: '', fotos: [], feito: false, criadoEm: 1, ...x });

// ---------- como ela chega ----------
test('comTrabalho: entra no fim da lista, e nada do que havia muda', () => {
  const antes = plano(QUATRO), r = N.comTrabalho(QUATRO);
  assert.deepEqual(plano(r), [...antes, TRABALHO]);
  assert.ok(QUATRO.every((c, i) => r[i] === c), 'as de antes são as mesmas');
  assert.deepEqual(plano(QUATRO), antes, 'pura');
  assert.equal(N.comTrabalho(r), null, 'de novo, nada a pôr');
  assert.equal(N.comTrabalho(CATS), null, 'uma agenda nova já nasce com ela');
  assert.deepEqual(plano(N.comTrabalho([])), [TRABALHO]);
  assert.notEqual(N.comTrabalho([])[0], N.CATS_PADRAO[4], 'uma cópia: mexer nela não mexe na de fábrica');
});

test('comTrabalho: quem já tem uma com esse nome fica com a sua; quem mudou o nome da que chegou também', () => {
  for (const nome of ['Trabalho', 'trabalho', ' TRABALHO ']) assert.equal(N.comTrabalho([...QUATRO, { id: 'cx1', nome, cor: '#5791ae' }]), null, nome);
  assert.equal(N.comTrabalho([...QUATRO, { id: 'trabalho', nome: 'Embarcado', cor: '#5bb8bd' }]), null);
  assert.equal(N.comTrabalho([...QUATRO, { id: 'cx1', nome: 'Trabalho voluntário', cor: '#5791ae' }]).length, 6, 'outro nome é outra categoria');
});

test('comTrabalho: a cor dela já está em uso, vem a primeira livre; sem lugar, não entra', () => {
  const comACor = QUATRO.map((c) => (c.id === 'pessoal' ? { ...c, cor: '#5BB8BD' } : c)), r = N.comTrabalho(comACor);
  assert.equal(r[4].cor, N.corLivre(comACor));
  assert.equal(new Set(r.map((c) => c.cor.toLowerCase())).size, 5, 'nenhuma cor repetida');
  const cheia = Array.from({ length: N.LIMITE_CATS }, (_, i) => ({ id: 'k' + i, nome: 'Cat ' + i, cor: '#5791ae' }));
  assert.equal(N.comTrabalho(cheia), null);
  assert.equal(N.comTrabalho(cheia.slice(1)).length, N.LIMITE_CATS);
});

// ---------- o assunto ----------
const FRASES = [...ANTES, ...DEPOIS, ...DIA_A_DIA];
const catDe = (frase, cats = CATS, tarefas = []) => {
  const p = N.entenderPedido(frase, { agora: AGORA, cats, tarefas, listas: [] }), x = p.tipo === 'varios' ? p.pedidos[0] : p;
  assert.ok(x.titulo, frase + ' → ' + p.tipo);
  return x.cat || N.assuntoDe(x.titulo, x.nota || '', { cats, tarefas, onde: x.onde || '' }).cat;
};
test('o que é do trabalho cai em Trabalho, e o que é do café, do forró, da saúde e da casa fica onde estava', () => {
  for (const [frase, cat] of FRASES) assert.ok(cat.split('|').includes(catDe(frase)), `${frase} → ${catDe(frase)}, e não ${cat}`);
  for (const frase of ['tratar a não conformidade da solda amanhã às 10', 'fechar as não conformidades da auditoria']) assert.equal(catDe(frase), 'trabalho', frase);
});

test('sem a categoria Trabalho, as mesmas frases caem nas que há, e nenhuma se perde', () => {
  for (const [frase, cat] of FRASES) {
    const c = catDe(frase, QUATRO);
    assert.ok(QUATRO.some((x) => x.id === c), frase);
    if (!cat.includes('trabalho')) assert.ok(cat.split('|').includes(c), `${frase} → ${c}, e não ${cat}`);
  }
});

test('o que a pessoa já marcou ensina: uma correção basta para o mesmo título, e o assunto dela vale mais do que o palpite', () => {
  assert.equal(catDe('visita à base norte quinta às 9'), 'pessoal', 'sozinho, o nome não diz nada');
  assert.equal(catDe('visita à base norte quinta às 9', CATS, [tar('Visita à base norte', '2026-12-10', '09:00', 'trabalho')]), 'trabalho');
  assert.equal(catDe('reunião semanal quarta às 8'), 'trabalho');
  assert.equal(catDe('reunião semanal quarta às 8', CATS, [tar('Reunião semanal', '2026-12-16', '08:00', 'torrefacao')]), 'torrefacao');
});

test('"não destrutivo", "não conformidade" e "não programada" são do nome: o título não para no "não"', () => {
  const titulo = (f) => N.entenderPedido(f, { agora: AGORA, cats: CATS, tarefas: [], listas: [] }).titulo;
  assert.equal(titulo('ensaio não destrutivo na tubulação sexta às 8'), 'Ensaio não destrutivo na tubulação');
  assert.equal(titulo('parada não programada da unidade segunda às 7'), 'Parada não programada da unidade');
  const p = N.entenderPedido('amanhã às 9 tenho reunião com o fiscal não posso esquecer a planilha', { agora: AGORA, cats: CATS, tarefas: [], listas: [] });
  assert.equal(p.titulo, 'Reunião com fiscal', 'o "não" que começa outra oração continua fora do título');
});

// ---------- a conversa ----------
test('na conferência, dizer que é do trabalho troca a categoria, venha de onde vier', () => {
  const falas = {
    trabalho: ['isso é coisa do trabalho', 'é do trabalho', 'categoria trabalho', 'coloca na categoria trabalho', 'é trabalho', 'muda para trabalho', 'é coisa do serviço', 'é da empresa', 'isso é do trabalho', 'coisa de trabalho'],
    torrefacao: ['é da torrefação', 'isso é coisa da torrefação', 'é coisa do café', 'não é trabalho, é torrefação'], pessoal: ['isso é pessoal', 'não é trabalho, é pessoal', 'isso é coisa de casa'],
  };
  for (const [quer, l] of Object.entries(falas)) for (const fala of l) for (const { id } of CATS) {
    const rascunho = { ...N.entenderPedido('reunião amanhã às 9', { agora: AGORA, cats: CATS, tarefas: [], listas: [] }), cat: id };
    const r = N.lerResposta(fala, { agora: AGORA, cats: CATS, tarefas: [], listas: [], palpite: true, etapa: 'confirmacao', rascunho });
    assert.equal((r.mudancas || {}).cat || id, quer, `de ${id}: ${fala} → ${r.tipo}`);
    if (id !== quer) assert.equal(r.tipo, 'corrigir', `de ${id}: ${fala}`);
  }
  // sem Trabalho na agenda, "coisa do trabalho" continua sendo a torrefação de quem tem uma
  const r = N.lerResposta('isso é coisa do trabalho', { agora: AGORA, cats: QUATRO, tarefas: [], listas: [], palpite: true, etapa: 'confirmacao', rascunho: { ...N.entenderPedido('reunião amanhã às 9', { agora: AGORA, cats: QUATRO, tarefas: [], listas: [] }), cat: 'pessoal' } });
  assert.deepEqual([r.tipo, r.mudancas.cat], ['corrigir', 'torrefacao']);
});

// ---------- as perguntas ----------
const AGENDA = [
  tar('Enviar a planilha', '2026-12-29', '08:00', 'trabalho', { feito: true }), tar('Torra da semana', '2026-12-29', '11:00', 'torrefacao', { fim: '12:00' }), tar('Reunião da plataforma', '2026-12-29', '14:00', 'trabalho', { fim: '15:30' }),
  tar('Relatório de inspeção', '2026-12-29', '16:00', 'trabalho'), tar('Dentista', '2026-12-29', '18:00', 'saude'), tar('Entregar encomendas', '2026-12-31', '10:00', 'torrefacao'), tar('Ensaio com trio', '2026-12-31', '19:00', 'forro', { fim: '21:00' }),
  tar('Embarque', '2027-01-11', '06:00', 'trabalho'),
];
const pergunta = (f, tarefas = AGENDA) => {
  const p = N.entenderPedido(f, { agora: AGORA, cats: CATS, tarefas, listas: [], palpite: true }), r = N.respostaDaPergunta(p, { tarefas, agora: AGORA, cats: CATS, comeco: 'dom', periodo: ['08:00', '20:00'], listas: [] });
  return plano({ tipo: p.tipo, titulo: r.titulo, itens: (r.dias || []).flatMap((d) => (d.itens || []).map((t) => t.titulo)) });
};
test('"tenho trabalho amanhã?" pergunta pela agenda; o feriado é o "dia do trabalho"', () => {
  assert.deepEqual(pergunta('tenho trabalho hoje?').itens, ['Reunião da plataforma', 'Relatório de inspeção']);
  assert.ok(!/feriado|1º de maio|Dia do Trabalho/i.test(pergunta('tenho trabalho amanhã?').titulo));
  for (const f of ['quando é o dia do trabalho?', 'que dia cai o dia do trabalho?', 'quando é o feriado do trabalho?']) assert.match(pergunta(f).titulo, /1º de maio|sábado, 1/, f);
});

test('o que se pergunta de uma categoria responde só por ela: "o que falta do trabalho hoje?" não lista o dia inteiro', () => {
  for (const f of ['o que falta do trabalho hoje?', 'o que ainda falta do trabalho hoje?', 'o que falta fazer do trabalho hoje?', 'o que tenho de trabalho hoje?']) assert.deepEqual(pergunta(f).itens, ['Reunião da plataforma', 'Relatório de inspeção'], f);
  assert.deepEqual(pergunta('o que falta da torrefação hoje?').itens, ['Torra da semana']);
  assert.deepEqual(pergunta('o que falta do forró esta semana?').itens, ['Ensaio com trio']);
  // se o assunto é o nome de uma lista, é a lista
  const listas = [{ id: 'L1', nome: 'Compras', vinculos: [], itens: [{ id: 'i1', texto: 'Café', feito: false }], criadaEm: 1, mudadaEm: 1 }];
  for (const f of ['o que falta da lista de compras?', 'o que ainda falta da lista de compras?', 'o que falta das compras?']) assert.equal(N.entenderPedido(f, { agora: AGORA, cats: CATS, tarefas: AGENDA, listas, palpite: true }).tipo, 'verLista', f);
  // o dia, a semana e a tarde não são assunto: continuam sendo o dia inteiro
  for (const f of ['o que falta hoje?', 'o que falta fazer hoje?', 'o que falta do dia?', 'o que falta do meu dia?']) assert.equal(pergunta(f).itens.length, 4, f);
  assert.deepEqual(pergunta('o que falta da tarde?').itens, ['Reunião da plataforma', 'Relatório de inspeção']);
});

test('a resposta só diz "no nome" quando a palavra está em todos os nomes', () => {
  assert.equal(pergunta('quantos compromissos de trabalho eu tenho hoje?').titulo, 'Hoje: 3 ligados a “trabalho”.');
  assert.match(pergunta('quantas reuniões eu tenho esta semana?', [...AGENDA, tar('Reunião com a cafeteria', '2026-12-30', '09:00', 'torrefacao')]).titulo, /: 2 com “reuni/);
});

test('"que dia eu embarco?" acha o embarque', () => {
  assert.deepEqual(pergunta('que dia eu embarco?').itens, ['Embarque']);
  assert.deepEqual(pergunta('quando é o próximo embarque?').itens, ['Embarque']);
});
