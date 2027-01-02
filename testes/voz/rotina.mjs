// "O que eu tenho fora da rotina?" (v54), com o relógio na terça, 9 de março de 2027, às 10:00, e a agenda inventada de testes/fora-da-rotina-falando.test.mjs.
// PRIMEIRA: escritas antes de olhar o código e medidas na v53: das 36, ela acertava 1, e das 4 conversas, nenhuma. Ela deixava "fora da rotina" de lado e respondia ao resto da frase, quase sempre
// com o dia ou a semana inteira. Serviram para achar as causas. SEGUNDA: escritas no mesmo dia, antes de olhar o código, e corridas uma vez só, com tudo pronto: 27 das 32 e as 3 conversas (na v53, 1 e
// nenhuma). Das 5 que faltaram, 4 viraram "não sei" e uma virou a pergunta "é isto?": nenhuma mostrou a rotina a quem pediu o contrário. Corrigidas as que dava, as duas são teste de regressão, e não medida.
// Cada uma: a frase, o período de que ela fala e, quando não é uma lista, o jeito da resposta. "proximos": ninguém disse quando, e vale o que vem pela frente.
const HOJE = '2027-03-09', AMANHA = '2027-03-10', QUINTA = '2027-03-11', SEXTA = '2027-03-12', SABADO = '2027-03-13';
const SEM = [HOJE, '2027-03-15'], QUE_VEM = ['2027-03-15', '2027-03-21'], MES = [HOJE, '2027-03-31'], ABRIL = ['2027-04-01', '2027-04-30'], TRINTA = [HOJE, '2027-04-07'];
const um = (d) => [d, d];
export const PRIMEIRA = [
  ['o que eu tenho fora da rotina?', TRINTA], ['o que eu tenho fora da rotina essa semana?', SEM], ['tem alguma coisa fora da rotina amanhã?', um(AMANHA)], ['o que tem de diferente essa semana?', SEM],
  ['o que eu tenho essa semana além do de sempre?', SEM], ['tirando a rotina, o que eu tenho na semana que vem?', QUE_VEM], ['o que foge da rotina esse mês?', MES], ['sem contar a rotina, o que tem pra sexta?', um(SEXTA)],
  ['fora o de sempre, tem alguma coisa hoje?', um(HOJE)], ['mostra só o que não se repete essa semana', SEM], ['quais compromissos fora da rotina eu tenho em março?', MES], ['quantas coisas fora da rotina eu tenho esse mês?', MES],
  ['qual é a próxima coisa fora da rotina?', null, 'proximo'], ['quando é meu próximo compromisso fora da rotina?', null, 'proximo'], ['tem algo diferente no sábado?', um(SABADO)], ['o que não é rotina na quinta?', um(QUINTA)],
  ['hoje é um dia normal?', um(HOJE), 'normal'], ['amanhã só tem o de sempre?', um(AMANHA), 'normal'], ['o que eu tenho fora da rotina no trabalho esse mês?', MES, 'trabalho'], ['o que tem de novo essa semana?', SEM],
  ['alguma novidade na agenda amanhã?', um(AMANHA)], ['além da rotina, o que eu tenho no fim de semana?', [SABADO, '2027-03-14']], ['minha semana tem alguma coisa fora do normal?', SEM], ['fora da rotina', TRINTA],
  ['me diz o que sai da rotina nos próximos dias', SEM], ['tem algum compromisso avulso essa semana?', SEM], ['o que muda na minha semana?', SEM], ['o que eu tenho além dos compromissos de sempre na quarta?', um(AMANHA)],
  ['além do que eu faço toda semana, o que tem pra amanhã?', um(AMANHA)], ['só me fala o que é diferente hoje', um(HOJE)], ['tem alguma coisa fora do comum mês que vem?', ABRIL], ['o que eu tenho de especial esse mês?', MES],
  ['a semana que vem tá normal?', QUE_VEM, 'normal'], ['essa semana tem algo fora do padrão?', SEM], ['homi, e fora da rotina, tem o quê?', TRINTA], ['quero ver o que não é de todo dia essa semana', SEM],
];
export const SEGUNDA = [
  ['essa semana foge do comum?', SEM, 'foge'], ['o que eu tenho diferente do normal amanhã?', um(AMANHA)], ['tirando o que se repete, o que sobra essa semana?', SEM], ['tira a rotina e me mostra a semana', SEM],
  ['me mostra a semana sem a rotina', SEM], ['agenda de amanhã sem o de sempre', um(AMANHA)], ['o que eu tenho fora do dia a dia essa semana?', SEM], ['tem alguma coisa marcada que não seja da rotina?', TRINTA],
  ['quais são os compromissos que não se repetem esse mês?', MES], ['o que acontece de diferente na sexta?', um(SEXTA)], ['vai ter algo diferente amanhã?', um(AMANHA)], ['hoje tem alguma coisa fora do de sempre?', um(HOJE)],
  ['quantos compromissos fora da rotina na semana que vem?', QUE_VEM], ['e fora do habitual, o que eu tenho em abril?', ABRIL], ['sexta é um dia comum?', um(SEXTA), 'normal'], ['amanhã vai ser um dia normal?', um(AMANHA), 'normal'],
  ['essa semana é só rotina?', SEM, 'normal'], ['o que é que tem de extra essa semana?', SEM], ['algum compromisso extra amanhã?', um(AMANHA)], ['o que tem de incomum esse mês?', MES],
  ['fora academia e essas coisas de sempre, o que eu tenho na quinta?', um(QUINTA)], ['qual o próximo compromisso diferente?', null, 'proximo'], ['qual é o próximo dia fora da rotina?', null, 'proximo'],
  ['o que eu preciso lembrar que não é de sempre?', TRINTA], ['tem coisa fora da rotina de manhã amanhã?', um(AMANHA), 'manha'], ['o que tem fora da rotina depois do dia 15?', ['2027-03-16', '2027-04-15']],
  ['até o fim do mês, o que eu tenho fora da rotina?', MES], ['o que foi diferente na semana passada?', ['2027-03-01', '2027-03-07'], 'passado'], ['o que eu fiz fora da rotina ontem?', um('2027-03-08'), 'passado'],
  ['me lembra o que tem de diferente essa semana', SEM], ['de importante, fora a rotina, o que eu tenho essa semana?', SEM],
];
// A primeira fala e a que vem depois: o que se confere é a segunda.
export const SEGUIDAS = [
  ['o que eu tenho essa semana?', 'e fora da rotina?', SEM], ['o que eu tenho amanhã?', 'e tirando o de sempre?', um(AMANHA)], ['o que tem de diferente essa semana?', 'e na que vem?', QUE_VEM],
  ['o que eu tenho fora da rotina amanhã?', 'e depois de amanhã?', um(QUINTA)], ['como tá minha sexta?', 'tem algo fora da rotina?', um(SEXTA)], ['o que eu tenho fora da rotina semana que vem?', 'e no mês inteiro?', MES],
  ['o que tem de diferente amanhã?', 'e sábado?', um(SABADO)], ['o que eu tenho essa semana?', 'só o que é diferente', SEM], ['o que tem de diferente esse mês?', 'e no que vem?', ABRIL],
];
// O outro lado, que a própria resposta puxa ("E 3 da rotina."). A segunda fala, ou a frase sozinha, com o período.
export const DA_ROTINA = [
  ['o que eu tenho fora da rotina amanhã?', 'e os da rotina?', um(AMANHA)], ['o que eu tenho fora da rotina amanhã?', 'e quais são os da rotina?', um(AMANHA)], ['o que eu tenho fora da rotina amanhã?', 'e a rotina?', um(AMANHA)],
  ['o que eu tenho fora da rotina amanhã?', 'e o resto?', um(AMANHA)], [null, 'o que é da rotina amanhã?', um(AMANHA)], [null, 'mostra a rotina de amanhã', um(AMANHA)], [null, 'o que se repete essa semana?', SEM],
  [null, 'qual é a minha rotina na quinta?', um(QUINTA)], [null, 'qual é a minha rotina?', SEM], [null, 'o que eu tenho sempre na segunda?', um('2027-03-15')],
];
export const TUDO_DE_NOVO = ['e com a rotina?', 'mostra tudo', 'mostra o dia inteiro'];
// As mesmas palavras em outra coisa: nome de compromisso, ordem, plano. Continuam lidas como na v53. null: não é para marcar nada, e o pedido é o do tipo dito.
export const NOMES = [
  ['exames de rotina na sexta às 8', 'Exames de rotina', SEXTA, '08:00'], ['marca uma consulta de rotina terça às 10', 'Consulta de rotina', '2027-03-16', '10:00'], ['montar a rotina da semana domingo às 18h', 'Montar rotina da semana', '2027-03-14', '18:00'],
  ['jantar fora amanhã às 20h', 'Jantar fora', AMANHA, '20:00'], ['almoço especial de domingo às 12h', 'Almoço especial', '2027-03-14', '12:00'], ['reunião extraordinária quinta às 20h', 'Reunião extraordinária', QUINTA, '20:00'],
  ['comprar um presente diferente pra Lia amanhã', 'Comprar presente diferente para Lia', AMANHA, null], ['marca dentista de novo pra sexta às 9', 'Dentista de novo', SEXTA, '09:00'], ['conversar sobre a rotina do bebê quinta às 19h', 'Conversar sobre rotina do bebê', QUINTA, '19:00'],
  ['vou estar fora na sexta', 'Estar fora', SEXTA, null], ['reunião extra com a equipe sexta às 15h', null, SEXTA, '15:00'], ['hora extra na quinta às 18h', 'Hora extra', QUINTA, '18:00'], ['aula normal de dança quarta às 19h', null, AMANHA, '19:00'],
  ['fazer algo diferente no sábado', 'Fazer algo diferente', SABADO, null], ['vamos fazer algo diferente no domingo?', 'Fazer algo diferente', '2027-03-14', null], ['treino fora da rotina sexta às 10', 'Treino fora da rotina', SEXTA, '10:00'],
  ['reunião sobre o relatório que ficou fora do padrão amanhã às 15h', null, AMANHA, '15:00'], ['rotina da noite às 21h', 'Rotina da noite', HOJE, '21:00'], ['sexta tenho um jantar fora da rotina', 'Jantar fora da rotina', SEXTA, null],
];
export const OUTRO_PEDIDO = [
  ['quando é a consulta de rotina?', 'achar'], ['cadê o exame de rotina?', 'achar'], ['tem café especial na lista da feira?', 'temNaLista'], ['tira a academia de sexta', 'desmarcar'], ['não repete', 'fechar'], ['o que eu tenho essa semana?', 'agenda'],
];
// Uma palavra que ele não sabe explicar: diz que não sabe, em vez de mostrar a rotina a quem pediu o contrário.
export const NAO_SABE = ['o que eu tenho fora da rotina de vermelho essa semana?', 'além dos treinos e das aulas, o que mais tem essa semana?', 'quantos compromissos fora da rotina com chuva eu tenho amanhã?', 'tem algo diferente nesse dia?', 'onde é o compromisso fora da rotina de amanhã?'];
