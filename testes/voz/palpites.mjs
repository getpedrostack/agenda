// Frases que o secretário leu pela primeira vez em 26/12/2026, na agenda inventada de consultas.mjs (quarta, 16/12/2026, 10:20), como o microfone entrega: sem "?" e sem vírgula.
// A foi escrita e medida ANTES de existir a segunda leitura (na v43: 39 de 56 certas). B foi escrita depois dela pronta e medida uma vez, sem ajuste antes: 43 de 52 certas e uma pergunta com
// a opção certa na frente; a v43 fazia 39. Só depois disso as causas das que falharam foram corrigidas: daqui em diante são regressão, e não prova de que ele generaliza. Medida nova, frase nova.
// [frase, tipo, trecho que a resposta tem de ter]
export const A = [
  ['me diz aí o que é que tem pra amanhã', 'agenda', '4 compromissos'], ['será que amanhã eu consigo dormir até mais tarde', 'agenda', 'o primeiro é Academia'], ['que horas começa meu dia amanhã', 'agenda', 'o primeiro é Academia'],
  ['que horas eu fico livre hoje', 'agenda', 'horários livres'], ['até que horas eu tô ocupado hoje', 'agenda', 'o último é Aula de acordeão'], ['a que horas eu acabo amanhã', 'agenda', 'o último é Ensaio do trio'],
  ['quando é que eu tenho uma folga essa semana', 'agenda', 'horários livres'], ['qual o melhor dia pra eu ir no banco essa semana', 'cabe', 'terça, 22 de dezembro'], ['tô com a tarde livre na sexta', 'agenda', 'Sim: sexta, 18 de dezembro à tarde está livre'],
  ['sobra tempo hoje pra uma horinha de sanfona', 'agenda', 'horários livres'], ['dá pra almoçar com calma amanhã', 'cabe', 'Cabe: amanhã'], ['tem algum buraco na minha agenda amanhã de tarde', 'agenda', '2 espaços livres'],
  ['quanto tempo eu tenho até a dentista', 'achar', 'Faltam 3 h 40'], ['falta muito pra reunião com o cláudio', 'achar', 'Falta 1 dia'], ['já tá na hora de sair', 'saida', 'Sair às 13:20'], ['que horas eu saio de casa pra dentista', 'saida', 'Sair às 13:20'],
  ['onde é a reunião de amanhã', 'achar', 'Casa Forte'], ['qual o endereço da dentista', 'achar', 'Rua do Futuro, 120'], ['com quem é a reunião de amanhã', 'achar', 'Reunião com Cláudio'], ['quanto tempo dura a degustação', 'achar', 'Dura 3 h'],
  ['que horas termina a feira de cafés', 'achar', 'Termina às 13:00'], ['quando foi a última vez que eu fui na academia', 'achar', 'segunda, 14 de dezembro'], ['faz quanto tempo que eu não vejo o cláudio', 'achar', 'Faz 5 dias'],
  ['quantas torras eu tenho até sexta', 'quantos', ': 2 com'], ['quantas horas eu passei torrando esse mês', 'tempo', '8 h 15'], ['tem alguma coisa batendo na terça', 'conflitos', 'Sim, um'], ['o que é que ficou pra trás', 'atrasados', ''],
  ['o que falta marcar horário', 'planejar', ''], ['me lembra o que eu tenho sábado', 'agenda', '2 compromissos'], ['sábado à noite eu tô livre ou tem forró', 'duvida', ''], ['bora ver a semana que vem', 'agenda', 'Semana que vem: 6 compromissos'],
  ['como é que tá meu fim de semana', 'agenda', 'Fim de semana: 2'], ['domingo eu tô de bobeira', 'agenda', 'domingo, 20 de dezembro está livre'], ['qual dia dessa semana tá mais tranquilo', 'compara', 'Domingo, 20 de dezembro'],
  ['que dias eu tenho academia semana que vem', 'achar', 'segunda, 21 de dezembro'], ['tem torra segunda', 'achar', 'Catuaí, lote 34'], ['a aula de sanfona é hoje', 'achar', 'Sim: Aula de acordeão: hoje'], ['a aula de hoje é que horas mesmo', 'achar', 'das 19:00'],
  ['depois do ensaio amanhã tem mais alguma coisa', 'agenda', 'mais nada amanhã'], ['antes da dentista eu tenho alguma coisa', 'agenda', 'Torra do Bourbon'], ['o que vem depois da dentista', 'agenda', '2 compromissos'],
  ['entre a dentista e a entrega dá tempo de tomar um café', 'cabe', '35 min'], ['tenho algo em olinda', 'achar', 'Feira de cafés'], ['tem compromisso em boa viagem', 'achar', 'Entregar café'], ['já enviei o orçamento?', 'estado', 'Ainda não'],
  ['qual a próxima apresentação', 'achar', 'sábado, 19 de dezembro'], ['quando é que eu vou tocar de novo', 'achar', 'Apresentação no Mercado'], ['quem eu tenho que encontrar amanhã', 'achar', 'Cláudio'], ['tem feriado semana que vem', 'feriados', 'Natal'],
  ['oxente eu tenho dois negócio na mesma hora terça é', 'conflitos', 'Sim, um'], ['é... como é que ficou aquele negócio de amanhã com o cláudio', 'achar', 'Reunião com Cláudio'], ['visse se tem coisa pra domingo', 'agenda', 'nada marcado'],
  ['amanhã é corrido', 'carga', 'tranquilo'], ['minha manhã de sexta tá tomada', 'carga', 'Academia'],
];
export const B = [
  ['qual que é a programação de hoje', 'agenda', 'Hoje: 5'], ['me situa aí como é que tá o meu dia', 'agenda', 'Hoje: 5'], ['tem o que pra fazer depois do almoço hoje', 'agenda', '3 compromissos'], ['que que eu marquei pra sexta de noite', 'agenda', '1 compromisso'],
  ['sexta tem o quê', 'agenda', '3 compromissos'], ['domingo tá sossegado', 'carga', 'está livre'], ['consigo ir na praia domingo', 'cabe', 'Domingo, 20 de dezembro'], ['a que horas tenho que tá na dentista', 'achar', 'das 14:00'],
  ['a dentista é de manhã ou de tarde', 'achar', 'das 14:00'], ['o ensaio do trio é que dia', 'achar', 'amanhã, das 19:30'], ['o ensaio acaba que horas', 'achar', '20:30'], ['vou tocar onde no sábado', 'achar', 'Não tem lugar marcado'], ['onde é que vai ser a feira', 'achar', 'Olinda'],
  ['tô devendo alguma coisa', 'atrasados', ''], ['esqueci de fazer alguma coisa', 'atrasados', ''], ['o que ficou pendente essa semana', 'atrasados', ''], ['que compromisso não tem hora ainda', 'planejar', ''], ['quanto falta pra aula', 'achar', 'Faltam 8 h 40'],
  ['ainda dá tempo de chegar na dentista', 'saida', '13:20'], ['saindo agora eu chego na hora da dentista', 'duvida', ''], ['quanto tempo leva até a dentista', 'achar', '40 min'], ['quantas aulas eu tive esse mês', 'quantos', ': 2 com'],
  ['passei quanto tempo na academia esse mês', 'tempo', '7 h de academia'], ['qual foi o dia mais puxado da semana passada', 'compara', 'Quarta, 9 de dezembro: 2 compromissos'], ['que dia da semana que vem eu tô mais folgado', 'compara', 'Quarta, 23 de dezembro'],
  ['segunda que vem tá pesada', 'carga', 'tranquilo'], ['tem choque de horário essa semana', 'conflitos', 'Sim, um'], ['bateu alguma coisa com a reunião de terça', 'conflitos', 'Sim, um'], ['posso marcar alguma coisa amanhã às três da tarde', 'agenda', 'Não: amanhã, às 15:00'],
  ['amanhã às onze eu tô ocupado', 'carga', 'Catuaí, lote 33'], ['tem um espacinho de meia hora hoje', 'cabe', 'Sim: cabem 30 min'], ['arruma uma hora livre pra mim na sexta', 'cabe', 'Sim: cabe 1 h'], ['quando é que eu consigo descansar', 'cabe', 'espaços livres'],
  ['vou ter folga no natal', 'agenda', 'está livre'], ['que dia cai o natal', 'achar', 'Natal é sexta, 25 de dezembro'], ['a próxima vez que eu vejo a dermatologista é quando', 'achar', 'segunda, 21 de dezembro'], ['faz tempo que eu fui na academia', 'achar', 'segunda, 14 de dezembro'],
  ['tem mais torra essa semana', 'agenda', '3 com'], ['com quem eu vou me reunir amanhã', 'achar', 'Cláudio'], ['qual o primeiro compromisso de segunda', 'agenda', 'o primeiro é Academia'], ['qual a última coisa de sábado', 'agenda', 'o último é Apresentação'],
  ['eu tenho algo pra fazer em casa forte', 'achar', 'Reunião com Cláudio'], ['vixe amanhã tá lotado é', 'carga', 'tranquilo'], ['ó... na sexta... não pera no sábado eu tenho o quê', 'agenda', 'Sábado, 19 de dezembro'], ['rapaz e a semana que vem como é que tá', 'agenda', 'Semana que vem'],
  ['homi que horas é a aula de sanfona hoje', 'achar', 'das 19:00'], ['entre uma coisa e outra hoje sobra quanto tempo', 'entre', '5 h 10'], ['hoje de noite tem alguma coisa', 'agenda', '1 compromisso'], ['até que horas vai a degustação', 'achar', '12:00'],
];
// O que a agenda não sabe: diz que não sabe, sem inventar
export const NAO_SABE = ['quanto tá o dólar hoje', 'qual a melhor torra pra espresso', 'que horas são em portugal', 'quanto eu gastei esse mês'];
// Os pedidos das duas amostras continuam pedidos: [frase, tipo, campos]
export const PEDIDOS = [
  ['amanhã ao meio dia eu almoço com a lia', 'compromisso', { data: '2026-12-17', hora: '12:00' }], ['marca almoço com a família meio dia sexta', 'compromisso', { titulo: 'Almoço com a família', data: '2026-12-18', hora: '12:00' }],
  ['reunião meio dia amanhã', 'compromisso', { titulo: 'Reunião', data: '2026-12-17', hora: '12:00' }], ['trabalhar meio dia na sexta', 'compromisso', { data: '2026-12-18', hora: null }], ['folga meio dia sexta', 'compromisso', { data: '2026-12-18', hora: null }],
  ['quero estudar sanfona duas horas no domingo de manhã', 'compromisso', { data: '2026-12-20', hora: null, periodo: 'manha' }], ['treinar duas horas amanhã', 'compromisso', { data: '2026-12-17', hora: null }], ['estudar às três horas amanhã', 'compromisso', { data: '2026-12-17', hora: '15:00' }],
  ['reunião duas horas amanhã', 'compromisso', { data: '2026-12-17', hora: '14:00' }], ['tenho que acordar cedo sexta', 'compromisso', { data: '2026-12-18' }], ['tenho show sábado às dez da noite quero chegar uma hora antes e levo vinte minutos de estrada', 'compromisso', { data: '2026-12-19', hora: '22:00', ida: 80, folga: 60 }],
  ['perguntar pra bia que horas é a festa', 'compromisso', {}], ['me lembra de ligar pra minha mãe hoje à noite', 'compromisso', { data: '2026-12-16', periodo: 'noite' }], ['não esquecer de comprar gás', 'compromisso', { titulo: 'Comprar gás' }],
];
// Lidas errado na coleta de fora (110 perguntas e 60 pedidos de gente de verdade, lidos uma vez só em 26/12) e na comparação com a v43, e corrigidas depois: [frase, tipo, trecho do título ou da resposta]
export const ACHADAS = [
  ['Café da manhã com a família', 'compromisso', 'Café da manhã com a família'], ['quando eu chegar em casa ligar pro Carlos', 'compromisso', 'Ligar para Carlos'], ['quando der ligar pra Ana', 'compromisso', 'Ligar para Ana'],
  ['Plano mensal da academia', 'compromisso', 'Plano mensal da academia'], ['o João está livre amanhã?', 'naoSei', ''], ['que presente eu levo pro aniversário', 'naoSei', ''], ['será que chove no dia do show?', 'naoSei', ''],
  ['tenho tempo livre terça pra uma reunião', 'cabe', 'Cabe: terça, 22 de dezembro'], ['tenho alguma coisa do meio dia às três', 'agenda', 'das 12:00 às 15:00: 1 compromisso'], ['o que vem depois da reunião', 'agenda', 'Ensaio do trio'],
  ['o que eu faço com o cláudio amanhã', 'agenda', 'Reunião com Cláudio'], ['o que é que eu faço com o carro quebrado', 'agenda', 'não achei “carro quebrado”'], ['o que eu combinei com o cláudio', 'agenda', 'Reunião com Cláudio'],
  ['o que eu faço pra marcar um compromisso', 'ajuda', ''], ['o que eu tenho na sexta daqui a duas semanas', 'agenda', 'Sexta, 1 de janeiro de 2027'], ['tenho alguma coisa no sábado daqui a três semanas', 'agenda', 'Sábado, 9 de janeiro de 2027'],
];
// O que mexe em um que já existe: [frase, tipo, título dele, destino ou mudanças]
export const MUDAM = [
  ['põe a reunião do cláudio meia hora mais tarde', 'mover', 'Reunião com Cláudio', { data: '2026-12-17', hora: '15:30' }], ['a reunião do cláudio vai ser uma hora mais tarde', 'mover', 'Reunião com Cláudio', { data: '2026-12-17', hora: '16:00' }],
  ['a dermatologista remarcou pra quarta às nove', 'mover', 'Consulta com a dermatologista', { data: '2026-12-23', hora: '09:00' }], ['preciso sair quarenta minutos antes pra reunião de amanhã', 'caminho', 'Reunião com Cláudio', { antes: 40 }],
  ['levo meia hora até a academia sexta', 'caminho', 'Academia', { caminho: 30 }], ['terminei a torra', 'feito', 'Torra do Bourbon, lote 32', null], ['a aula de hoje não vai ter', 'desmarcar', 'Aula de acordeão', null],
];
// Conversas: [fala, tipo, trecho], uma continuando a outra
export const CONVERSAS = [
  [['qual é a próxima torra', 'achar', 'Catuaí, lote 33'], ['e depois dessa', 'agenda', '2 compromissos'], ['quanto tempo dura', 'achar', 'Reunião com Cláudio: 1 h; Ensaio do trio: 1 h'], ['marca outra igual na terça às duas da tarde', 'compromisso', 'Torra do Catuaí, lote 33']],
  [['tenho reunião essa semana', 'agenda', '2 com'], ['com quem', 'achar', 'Reunião com Cláudio; Reunião com fornecedor'], ['onde', 'achar', 'Reunião com Cláudio: Casa Forte; Reunião com fornecedor: sem lugar marcado']],
  [['o que eu tenho hoje à tarde', 'agenda', '2 compromissos'], ['a segunda é onde', 'achar', 'Boa Viagem'], ['dá tempo de chegar lá saindo às três e meia', 'seSair', 'Sim: saindo às 15:30']],
  [['tem espaço na sexta à tarde', 'agenda', 'está livre'], ['e de noite', 'agenda', '1 espaço livre'], ['então marca dentista às duas', 'compromisso', 'Dentista']],
  [['quando é o natal', 'achar', 'Natal é sexta'], ['eu tenho alguma coisa nesse dia', 'agenda', 'nada marcado'], ['marca almoço com a família meio dia', 'compromisso', 'Almoço com a família']],
  [['o que eu tenho amanhã?', 'agenda', '4 compromissos'], ['e depois das quinze?', 'agenda', ''], ['então coloca uma hora de estudo de sanfona às quatro', 'compromisso', 'sanfona']],
  [['quando é minha próxima consulta?', 'achar', 'Consulta com a dentista'], ['e que horas tenho que sair?', 'saida', 'Sair às 13:20']],
];
