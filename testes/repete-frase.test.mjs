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
// O pedaço da frase que pede uma repetição que o app não sabe fazer, ou null.
const naoEntendi = (s) => { const r = N.lerCompromisso(s, HOJE); return r.naoEntendi ? s.slice(r.naoEntendi.ini, r.naoEntendi.fim).trim() : null; };
// A repetição lida, só com o que foi dito (v32): `rep` sem os campos nulos, o título, e a data e a hora quando a frase diz.
const mais = (s, rep, titulo, { data = null, hora = null } = {}) => {
  const r = puro(N.lerCompromisso(s, HOJE)), dito = r.repete && Object.fromEntries(Object.entries(r.repete).filter(([, v]) => v !== null));
  assert.deepEqual({ rep: dito, titulo: r.tituloLimpo, data: r.data, hora: r.hora }, { rep, titulo, data, hora }, s);
  assert.equal(naoEntendi(s), null, s);
  // e o formulário diz o mesmo, na ida e na volta
  const f = N.formularioDaFrase(r.repete, HOJE), regra = N.regraDoFormulario(f, r.data || HOJE);
  assert.ok(N.regraValida(regra), s);
  assert.equal(N.formularioDiz(f, r.repete), true, s);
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

test('repete na frase: o que não é repetição fica no título, sem aviso', () => {
  for (const s of ['Toda Hora Café sexta 10h', 'Pagar toda a dívida', 'Levar todo o estoque na sexta', 'Corrida quase todo dia',
    'Levar toda segunda via', 'Curso de segunda a sexta da semana que vem', 'Festival todo o dia', 'Limpar tudo o dia todo', 'Reunião no Todo Dia Café',
    'Ensaio amanhã 15h', 'Férias de 15 dias', 'Todo mundo na praça', 'Plano mensal da academia', 'Quartas de final no estádio', 'Baile no Clube das Segundas Intenções',
    'Comprar 10 aulas', 'Tomar 2 vezes amanhã', 'Pagar a 2ª parcela', 'Consulta da 3ª idade', 'Levar todas as noites de pijama da creche']) { naoRepete(s); assert.equal(naoEntendi(s), null, s); }
  // "ter" depois de só um espaço é o verbo, quando vem outra palavra
  igual('Toda segunda ter reunião com o Zé', semana([1]), 'Ter reunião com o Zé');
});

test('repete na frase: a repetição que o app não sabe fazer fica no título, e ele diz qual é', () => {
  const casos = { 'Pagar todo dia 5 e 20': 'todo dia 5 e 20', 'Pagar todo dia 5 e dia 20': 'todo dia 5 e dia 20', 'Reunião toda segunda do mês': 'toda segunda do mês', 'Reunião todo mês na sexta': 'todo mês na sexta',
    'Montar a barraca todo dia de feira': 'todo dia de feira', 'Peixe toda sexta-feira santa': 'toda sexta-feira santa', 'Viagem toda semana santa': 'toda semana santa', 'Forró toda qui 21h e sáb 22h': 'toda qui 21h e sáb',
    'Pilates toda terça 18h e quinta 19h': 'toda terça 18h e quinta', 'Inglês toda ter e qui de manhã, sábado à tarde': 'toda ter e qui de manhã, sábado', 'Pagar todo dia 5 e toda sexta': 'todo dia 5 e toda sexta',
    'Ensaio sexta e toda quarta 19h': 'toda quarta', 'Antibiótico de 8 em 8 horas': 'de 8 em 8 horas', 'Colírio a cada 6h': 'a cada 6h', 'Remédio de 12/12h': null, 'Natação 3x por semana': '3x por semana',
    'Reunião toda penúltima sexta do mês': 'toda penúltima sexta do mês', 'Salário todo quinto dia útil': 'todo quinto dia útil', 'Relatório a cada 3 dias úteis': 'a cada 3 dias' };
  for (const [s, dito] of Object.entries(casos)) { naoRepete(s); assert.equal(naoEntendi(s), dito, s); }
  // o que ele entende do resto continua valendo
  const r = puro(N.lerCompromisso('Remédio todo dia 8h, de 8 em 8 horas', HOJE));
  assert.deepEqual([r.repete.tipo, r.hora, r.tituloLimpo], ['dia', '08:00', 'Remédio, de 8 em 8 horas']);
  assert.equal(naoEntendi('Remédio todo dia 8h, de 8 em 8 horas'), 'de 8 em 8 horas');
});

test('repete na frase: de quanto em quanto tempo ("a cada 3 semanas", "dia sim, dia não", "semestral")', () => {
  mais('Trocar o filtro a cada 3 meses', { tipo: 'mes', cada: 3 }, 'Trocar o filtro');
  mais('Dentista de 6 em 6 meses', { tipo: 'mes', cada: 6 }, 'Dentista');
  mais('Podar a roseira a cada dois meses', { tipo: 'mes', cada: 2 }, 'Podar a roseira');
  mais('Natação dia sim, dia não', { tipo: 'dia', cada: 2 }, 'Natação');
  mais('Regar as plantas um dia sim, outro não 7h', { tipo: 'dia', cada: 2 }, 'Regar as plantas', { hora: '07:00' });
  mais('Regar as plantas em dias alternados', { tipo: 'dia', cada: 2 }, 'Regar as plantas');
  mais('Aspirador a cada 3 dias', { tipo: 'dia', cada: 3 }, 'Aspirador');
  mais('Barbeiro a cada 3 semanas', { tipo: 'semana', cada: 3 }, 'Barbeiro');
  mais('Fisioterapia a cada 7 dias', { tipo: 'semana' }, 'Fisioterapia');
  mais('Ensaio quinta sim, quinta não 19h', { tipo: 'semana2', dias: [4] }, 'Ensaio', { hora: '19:00' });
  mais('Ensaio a cada 2 semanas toda sexta 20h', { tipo: 'semana2', dias: [5] }, 'Ensaio', { hora: '20:00' });
  mais('Declarar o imposto a cada trimestre', { tipo: 'mes', cada: 3 }, 'Declarar o imposto');
  mais('Faxina no depósito semestralmente', { tipo: 'mes', cada: 6 }, 'Faxina no depósito');
  mais('Vacina a cada 2 anos', { tipo: 'ano', cada: 2 }, 'Vacina');
  mais('Terapia uma vez por semana', { tipo: 'semana' }, 'Terapia');
  mais('Balanço de ano em ano', { tipo: 'ano' }, 'Balanço');
  // depois do nome do que se faz, a palavra é também o nome dele: repete, e fica no título
  mais('Relatório mensal sexta 9h', { tipo: 'mes' }, 'Relatório mensal', { data: '2026-12-25', hora: '09:00' });
  mais('Revisão semestral do carro', { tipo: 'mes', cada: 6 }, 'Revisão semestral do carro');
});

test('repete na frase: a 1ª segunda, o último dia e o dia do mês ditos de outros jeitos', () => {
  mais('Reunião toda primeira segunda do mês 19h', { tipo: 'mes', ordem: { n: 1, dia: 1 } }, 'Reunião', { hora: '19:00' });
  mais('Reunião toda última sexta do mês', { tipo: 'mes', ordem: { n: -1, dia: 5 } }, 'Reunião'); // até a v31, ficava no título
  mais('Feira no segundo sábado de cada mês', { tipo: 'mes', ordem: { n: 2, dia: 6 } }, 'Feira');
  mais('Feira todo 2º sábado', { tipo: 'mes', ordem: { n: 2, dia: 6 } }, 'Feira');
  mais('Reunião todo mês na 3ª quarta', { tipo: 'mes', ordem: { n: 3, dia: 3 } }, 'Reunião');
  mais('Assembleia a cada 3 meses, na última quinta', { tipo: 'mes', cada: 3, ordem: { n: -1, dia: 4 } }, 'Assembleia');
  mais('Fechar o caixa todo último dia do mês', { tipo: 'mes', ultimoDia: true }, 'Fechar o caixa');
  mais('Fechar o caixa todo fim de mês', { tipo: 'mes', ultimoDia: true }, 'Fechar o caixa');
  mais('Pagar o aluguel no primeiro dia de cada mês', { tipo: 'mes', diaN: 1 }, 'Pagar o aluguel');
  mais('Pagar a internet dia 15 de cada mês', { tipo: 'mes', diaN: 15 }, 'Pagar a internet');
  mais('Pagar a internet mensalmente, dia 15', { tipo: 'mes', diaN: 15 }, 'Pagar a internet');
  mais('Pagar a internet todo dia quinze', { tipo: 'mes', diaN: 15 }, 'Pagar a internet');
  mais('Aniversário da banda todo dia 14 de março', { tipo: 'ano' }, 'Aniversário da banda', { data: '2027-03-14' });
  mais('Tomar todo dia um comprimido', { tipo: 'dia' }, 'Tomar um comprimido');
});

test('repete na frase: os dias da semana em número, com barra e sem artigo; a exceção', () => {
  mais('Reunião toda 2ª feira 8h', { tipo: 'semana', dias: [1] }, 'Reunião', { hora: '08:00' });
  mais('Treino 2ª, 4ª e 6ª 18h', { tipo: 'semana', dias: [1, 3, 5] }, 'Treino', { hora: '18:00' });
  mais('Treino seg/qua/sex 6h', { tipo: 'semana', dias: [1, 3, 5] }, 'Treino', { hora: '06:00' });
  mais('Natação terças e quintas às 7h', { tipo: 'semana', dias: [2, 4] }, 'Natação', { hora: '07:00' });
  mais('Loja aberta de segunda a sábado', { tipo: 'semana', dias: [1, 2, 3, 4, 5, 6] }, 'Loja aberta');
  mais('Forró todo fim de semana', { tipo: 'semana', dias: [0, 6] }, 'Forró');
  mais('Remédio todo dia menos domingo', { tipo: 'semana', dias: [1, 2, 3, 4, 5, 6] }, 'Remédio'); // até a v31, marcava no domingo
  mais('Caminhada todos os dias exceto sábado e domingo', { tipo: 'diasUteis' }, 'Caminhada');
  mais('Caminhada todo dia, menos no fim de semana', { tipo: 'diasUteis' }, 'Caminhada');
  mais('Remédio toda noite às 9', { tipo: 'dia', parte: 'noite' }, 'Remédio', { hora: '21:00' });
  mais('Caminhada toda manhã', { tipo: 'dia', parte: 'manha' }, 'Caminhada toda manhã');
  mais('Forró toda noite de sexta 21h', { tipo: 'semana', dias: [5], parte: 'noite' }, 'Forró', { hora: '21:00' });
});

test('repete na frase: até quando ("por 8 semanas", "10 vezes", "até o fim do ano", "de janeiro")', () => {
  mais('Curso toda terça por 8 semanas', { tipo: 'semana', dias: [2], vezes: 8 }, 'Curso');
  mais('Antibiótico todo dia por 10 dias', { tipo: 'dia', vezes: 10 }, 'Antibiótico');
  mais('Pagar a parcela todo dia 8 por 12 meses', { tipo: 'mes', diaN: 8, vezes: 12 }, 'Pagar a parcela');
  mais('Curso toda terça e quinta por 4 semanas', { tipo: 'semana', dias: [2, 4], fim: '2027-01-18' }, 'Curso'); // 28 dias, contados da 1ª aula (hoje, terça)
  mais('Fisioterapia toda terça 10h, 8 sessões', { tipo: 'semana', dias: [2], vezes: 8 }, 'Fisioterapia', { hora: '10:00' });
  mais('Pagar o carnê todo dia 10 em 12 vezes', { tipo: 'mes', diaN: 10, vezes: 12 }, 'Pagar o carnê');
  mais('Flexão todo dia 10 vezes', { tipo: 'dia' }, 'Flexão 10 vezes'); // quantas por dia, e não por quantos dias
  mais('Curso toda terça até o fim do ano', { tipo: 'semana', dias: [2], fim: '2026-12-31' }, 'Curso');
  mais('Ensaio toda quarta de janeiro', { tipo: 'semana', dias: [3], fim: '2027-01-31' }, 'Ensaio', { data: '2027-01-06' });
  mais('Baile todos os sábados de janeiro e fevereiro', { tipo: 'semana', dias: [6], fim: '2027-02-28' }, 'Baile', { data: '2027-01-02' });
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

// v32: "seg, qua e sex", sem o "toda", pode ser só desta semana. O app pergunta; só o sim da pessoa vira repetição.
test('dias soltos na frase: um compromisso para cada, como na voz, e a folha pergunta se é toda semana; com o sim, a frase é lida de novo', () => {
  const lida = (s, op) => puro(N.lerCompromisso(s, HOJE, op)), trecho = (s, t) => t && s.slice(t.ini, t.fim);
  for (const [s, dias, dito, titulo] of [['Academia seg, qua e sex 7h', [1, 3, 5], 'seg, qua e sex', 'Academia'], ['Pilates às seg e qua', [1, 3], 'às seg e qua', 'Pilates'],
    ['Natação segunda, quarta e sexta às 6h', [1, 3, 5], 'segunda, quarta e sexta', 'Natação']]) {
    const r = lida(s), sim = lida(s, { diasSoltos: true });
    assert.equal(r.repete, null, s);
    assert.deepEqual(r.vezes.map((v) => new Date(v.data + 'T12:00').getDay()).sort(), dias, s); // os próximos de cada, e nenhum fica de fora
    assert.equal(r.tituloLimpo, titulo, s);
    assert.deepEqual(r.talvez && r.talvez.dias.slice().sort(), dias, s);
    assert.equal(trecho(s, r.talvez), dito, s);
    assert.equal(sim.tituloLimpo, titulo, s);
    assert.deepEqual(sim.repete && [sim.repete.tipo, sim.repete.dias.slice().sort()], ['semana', dias], s);
    assert.equal(sim.talvez, undefined, s);
  }
  for (const s of ['Festival sexta e sábado 20h', 'Feira sábado ou domingo', 'Curso terça e quinta que vem', 'Banda Sexta e Quinta', 'Reunião seg e qua desta semana', 'Ensaio amanhã 15h', 'Ensaio toda quarta', 'Dentista sexta 9h', 'Quinta e sexta santa'])
    assert.equal(lida(s).talvez, undefined, s);
});
