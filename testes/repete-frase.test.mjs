import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();
const HOJE = '2026-12-22'; // terça-feira
const puro = (x) => JSON.parse(JSON.stringify(x));
const ler = (s, hoje = HOJE) => {
  const r = puro(N.lerCompromisso(s, hoje));
  return { rep: r.repete && [r.repete.tipo, r.repete.dias, r.repete.diaN, r.repete.fim], data: r.data, hora: r.hora, titulo: r.tituloLimpo };
};
const semana = (dias, fim = null) => ['semana', dias, null, fim];
const igual = (s, rep, titulo, hora = null, data = null) => assert.deepEqual(ler(s), { rep, data, hora, titulo }, s);
// Não é repetição que o app saiba fazer: nada é tirado do título por causa dela, e o resto é lido como sempre (lerFrase).
const naoRepete = (s) => {
  const a = puro(N.lerCompromisso(s, HOJE)), b = puro(N.lerFrase(s, HOJE));
  assert.equal(a.repete, null, s);
  assert.deepEqual([a.data, a.hora, a.tituloLimpo], [b.data, b.hora, b.tituloLimpo], s);
};
// O 1º dia da série que a folha criaria, com ela aberta no dia `data`.
const comeca = (s, data = HOJE) => {
  const f = N.formularioDaFrase(N.lerCompromisso(s, HOJE).repete, HOJE);
  return N.inicioDaSerieNova(N.regraDoFormulario(f, data), data);
};

test('repete na frase: "toda" e o dia da semana, inteiro, abreviado, no plural e com "-feira"', () => {
  igual('ensaio toda quarta às 19h', semana([3]), 'ensaio', '19:00');
  igual('Ensaio toda qua às 19h', semana([3]), 'Ensaio', '19:00');
  igual('Ensaio toda sexta-feira 20h', semana([5]), 'Ensaio', '20:00');
  igual('Pilates todas as segundas', semana([1]), 'Pilates');
  igual('Feira todo sábado', semana([6]), 'Feira');
  igual('Missa todos os domingos 10h', semana([0]), 'Missa', '10:00');
  igual('Toda terça aula de zabumba 18h', semana([2]), 'Aula de zabumba', '18:00');
  igual('Reunião de toda quinta', semana([4]), 'Reunião');
  igual('Pilates às terças e quintas 18h', semana([2, 4]), 'Pilates', '18:00');
  igual('Feira aos sábados', semana([6]), 'Feira');
});

test('repete na frase: a lista de dias, com a hora no meio ou no fim', () => {
  igual('Pilates toda ter e qui 18h', semana([2, 4]), 'Pilates', '18:00');
  igual('Academia toda segunda, quarta e sexta 6h', semana([1, 3, 5]), 'Academia', '06:00');
  igual('Pilates toda ter 18h e qui', semana([2, 4]), 'Pilates', '18:00');
  igual('Pilates toda ter e qui 18h e sáb', semana([2, 4, 6]), 'Pilates', '18:00');
  igual('Pilates toda ter 18h e qui 18h', semana([2, 4]), 'Pilates', '18:00');
  igual('Missa todo domingo e toda quarta', semana([0, 3]), 'Missa');
  igual('Reunião toda semana na sexta 10h', semana([5]), 'Reunião', '10:00');
  igual('Aula toda terça, na quinta e no sábado 19h', semana([2, 4, 6]), 'Aula', '19:00');
  igual('Treino toda segunda a quinta 7h', semana([1, 2, 3, 4]), 'Treino', '07:00');
  igual('Todo sábado e domingo feira livre 8h', semana([0, 6]), 'Feira livre', '08:00');
  igual('Pilates toda seg ter qua 7h', semana([1, 2, 3]), 'Pilates', '07:00');
});

test('repete na frase: todo dia, dias úteis, todo dia N, a cada 2 semanas', () => {
  igual('Remédio todo dia 8h', ['dia', null, null, null], 'Remédio', '08:00');
  igual('Reunião todo dia das 8 às 10', ['dia', null, null, null], 'Reunião', '08:00');
  igual('Loja aberta todo dia das 8h até as 18h', ['dia', null, null, null], 'Loja aberta', '08:00');
  igual('Remédio todos os dias às 8h', ['dia', null, null, null], 'Remédio', '08:00');
  igual('Caminhada todo dia de manhã', ['dia', null, null, null], 'Caminhada de manhã');
  igual('Tomar todo dia 2 comprimidos', ['dia', null, null, null], 'Tomar 2 comprimidos');
  igual('Tomar todo dia 1 comprimido 8h', ['dia', null, null, null], 'Tomar 1 comprimido', '08:00');
  igual('Leitura todo dia 30 minutos', ['dia', null, null, null], 'Leitura 30 minutos');
  igual('Abrir a torrefação dias úteis 7h', ['diasUteis', null, null, null], 'Abrir a torrefação', '07:00');
  igual('Academia de segunda a sexta 6h', ['diasUteis', null, null, null], 'Academia', '06:00');
  igual('Academia seg a sex 6h', ['diasUteis', null, null, null], 'Academia', '06:00');
  igual('Academia toda segunda a sexta 6h', ['diasUteis', null, null, null], 'Academia', '06:00');
  igual('Ponto todo dia útil 8h', ['diasUteis', null, null, null], 'Ponto', '08:00');
  igual('Pagar aluguel todo dia 10', ['mes', null, 10, null], 'Pagar aluguel');
  igual('Pagar DAS todo mês no dia 20', ['mes', null, 20, null], 'Pagar DAS');
  igual('Pagar cartão todo mês até o dia 10', ['mes', null, 10, null], 'Pagar cartão');
  igual('Reunião todo dia 5 às 10h', ['mes', null, 5, null], 'Reunião', '10:00');
  igual('Faxina a cada 2 semanas', ['semana2', null, null, null], 'Faxina');
  igual('Faxina a cada 15 dias', ['semana2', null, null, null], 'Faxina');
  igual('Reunião quinzenal', ['semana2', null, null, null], 'Reunião');
  igual('Coleta toda quinzena na sexta', ['semana2', [5], null, null], 'Coleta');
  igual('Faxina a cada 2 semanas toda sexta 8h', ['semana2', [5], null, null], 'Faxina', '08:00');
});

test('repete na frase: toda semana, todo mês e todo ano, como o secretário já entende', () => {
  igual('Reunião toda semana', semana(null), 'Reunião');
  igual('Backup todo mês', ['mes', null, null, null], 'Backup');
  igual('IPVA todo ano 15/03', ['ano', null, null, null], 'IPVA', null, '2027-03-15');
  igual('Faxina a cada 2 semanas na quarta', ['semana2', null, null, null], 'Faxina', null, '2026-12-23');
});

test('repete na frase: "até…" é onde ela termina; "a partir de…", onde começa', () => {
  // Antes, "Ensaio toda quarta até 30/06 19h" marcava um compromisso só, em 30/06.
  igual('Ensaio toda quarta até 30/06 19h', semana([3], '2027-06-30'), 'Ensaio', '19:00');
  igual('Antibiótico todo dia 8h até domingo', ['dia', null, null, '2026-12-27'], 'Antibiótico', '08:00');
  igual('Aula toda terça até junho', semana([2], '2027-06-30'), 'Aula');
  igual('Aula toda terça até o fim de dezembro', semana([2], '2026-12-31'), 'Aula');
  igual('Ensaio toda quarta a partir de 10/01 às 19h', semana([3]), 'Ensaio', '19:00', '2027-01-10');
  igual('Ensaio toda quarta de 10/01 até 30/06', semana([3], '2027-06-30'), 'Ensaio', null, '2027-01-10');
  igual('Aula toda terça das 14h às 16h até 30/06', semana([2], '2027-06-30'), 'Aula', '14:00');
  assert.equal(N.lerCompromisso('Aula toda terça das 14h às 16h até 30/06', HOJE).termina, '16:00');
  // sem repetição, "a partir de" fica no título (antes sobrava "Inscrições a partir")
  igual('Inscrições a partir de 10/01', null, 'Inscrições a partir de 10/01', null, '2027-01-10');
});

test('repete na frase: o que não é repetição, ou que o app não sabe repetir, fica no título', () => {
  for (const s of ['Toda Hora Café sexta 10h', 'Pagar toda a dívida', 'Levar todo o estoque na sexta', 'Natação dia sim, dia não', 'Torra seg e qui 7h',
    'Pagar todo dia 5 e 20', 'Pagar todo dia 5 e dia 20', 'Ensaio toda quarta de janeiro', 'Reunião toda primeira segunda do mês', 'Reunião toda segunda do mês',
    'Reunião todo mês na sexta', 'Remédio todo dia menos domingo', 'Corrida quase todo dia', 'Entregar o laudo em 3 dias úteis', 'Pagar até o quinto dia útil',
    'Montar a barraca todo dia de feira', 'Levar toda segunda via', 'Peixe toda sexta-feira santa', 'Viagem toda semana santa', 'Curso de segunda a sexta da semana que vem',
    'Festival todo o dia', 'Limpar tudo o dia todo', 'Reunião no Todo Dia Café', 'Forró toda qui 21h e sáb 22h', 'Pilates toda terça 18h e quinta 19h',
    'Inglês toda ter e qui de manhã, sábado à tarde', 'Pagar todo dia 5 e toda sexta', 'Ensaio amanhã 15h', 'Ensaio sexta e toda quarta 19h', 'Férias de 15 dias', 'Todo mundo na praça']) naoRepete(s);
  // antes, "toda última sexta do mês" ficava marcada na próxima sexta, com o título "Reunião toda última do mês"
  assert.deepEqual(ler('Reunião toda última sexta do mês'), { rep: null, data: null, hora: null, titulo: 'Reunião toda última sexta do mês' });
  // "ter" depois de só um espaço é o verbo, quando vem outra palavra
  igual('Toda segunda ter reunião com o Zé', semana([1]), 'Ter reunião com o Zé');
});

test('repete na frase: o começo da série é o 1º dia do padrão, e "todo dia 10" vale até no "+" de outro dia', () => {
  assert.equal(comeca('ensaio toda quarta às 19h'), '2026-12-23');
  assert.equal(comeca('Pagar aluguel todo dia 10'), '2027-01-10');
  assert.equal(comeca('Pagar aluguel todo dia 10', '2027-02-15'), '2027-03-10');
  assert.equal(comeca('Fechar o mês todo dia 31'), '2026-12-31');
  assert.equal(comeca('Remédio todo dia 8h'), HOJE);
  const f = N.formularioDaFrase(N.lerCompromisso('Ensaio toda quarta até 30/06', HOJE).repete, HOJE);
  assert.deepEqual(puro(f.fim), { tipo: 'data', data: '2027-06-30', n: 10 });
  const datas = N.criarSerie({ titulo: 'Fechar o mês', data: HOJE }, N.regraDoFormulario(N.formularioDaFrase(N.lerCompromisso('Fechar o mês todo dia 31', HOJE).repete, HOJE), HOJE), HOJE, new Date(2026, 11, 22, 12)).map((t) => t.data);
  assert.deepEqual(puro(datas.slice(0, 4)), ['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31']);
});

test('repete na frase: o formulário ainda diz o que a frase disse? (tocar noutra opção desfaz a leitura)', () => {
  const lida = (s) => N.lerCompromisso(s, HOJE).repete;
  const mexido = (s, muda) => { const f = N.formularioDaFrase(lida(s), HOJE); muda(f); return N.formularioDiz(f, lida(s)); };
  assert.equal(mexido('Ensaio toda quarta', () => {}), true);
  assert.equal(mexido('Ensaio toda quarta', (f) => { f.fim = { tipo: 'vezes', data: null, n: 5 }; }), true, 'o término, a frase não disse');
  assert.equal(mexido('Ensaio toda quarta', (f) => { f.dias = [3, 5]; }), false);
  assert.equal(mexido('Ensaio toda quarta', (f) => { f.tipo = 'nao'; }), false);
  assert.equal(mexido('Ensaio toda quarta até 30/06', (f) => { f.fim.tipo = 'nunca'; }), false);
  assert.equal(mexido('Aluguel todo dia 10', () => {}), true);
  assert.equal(mexido('Aluguel todo dia 10', (f) => { f.ancora.usar = false; }), false);
  assert.equal(mexido('Aluguel todo dia 10', (f) => { f.ultimoDia = true; }), false);
});
