// "O ano", dito ao secretário (v50). Escritas antes de mexer nas regras e medidas uma vez, com o relógio em 1º de janeiro de 2027: das 22 perguntas ele entendia 2; as outras viravam
// um compromisso chamado "Mostra o ano", eram respondidas por hoje ou pela semana, ou procuravam pelo nome. Corrigidas, são teste de regressão, e não medida.
// PERGUNTAS: o rótulo do período → os jeitos de pedir. GENTIS: os mesmos pedidos como se fala com alguém, escritos com as regras de cima já prontas, para achar o que elas não
// cobriam, e medidos uma vez: 4 de 14. O "por favor" e o "pra mim" funcionavam com a semana, e não com o ano. SEMANA: o que essa medida mostrou de errado fora do ano. NOMES: o que só tem "ano" no nome, e continua sendo um compromisso. NAO_SABE: o que ele diz que não sabe.
export const PERGUNTAS = {
  'Este ano': ['mostra o ano', 'abre o ano', 'mostra meu ano', 'me mostra o ano', 'quero ver o ano', 'deixa eu ver o ano', 'ver o ano', 'como está o meu ano?', 'como está meu ano', 'como tá o ano?', 'como vai ser o meu ano?',
    'o ano tá cheio?', 'meu ano tá muito cheio?', 'abre a visão do ano', 'mostra o calendário do ano', 'me mostra a agenda do ano', 'o que tem no ano?', 'e o ano?'],
  2028: ['mostra o ano de 2028', 'mostra 2028', 'como está 2028?'],
};
export const GENTIS = ['por favor, mostra o ano', 'mostra o ano pra mim', 'mostra pra mim o ano', 'mostra o ano aí', 'ei, mostra o ano', 'você pode me mostrar o ano?', 'pode mostrar o ano?', 'queria dar uma olhada no ano', 'como é que tá o ano?',
  'como anda o ano?', 'tá cheio o ano?', 'o ano está tranquilo?', 'mostra o meu ano inteiro', 'vamos ver como está o ano'];
export const SEMANA = [['como anda a semana?', 'Próximos 7 dias'], ['como anda a minha semana?', 'Próximos 7 dias'], ['como é que anda o mês?', 'Este mês'], ['como anda a agenda?', 'Hoje'], ['como anda o dia?', 'Hoje'], ['queria dar uma olhada na semana', 'Próximos 7 dias'],
  ['dá uma olhada na agenda', 'Hoje'], ['vou dar uma olhada no mês', 'Este mês'], ['quero dar uma olhada no meu dia', 'Hoje']];
export const NOMES = [
  ['planejar o ano amanhã às nove', 'Planejar ano'], ['fechar o ano com o contador na terça', 'Fechar ano com contador'], ['revisar o ano', 'Revisar ano'], ['ver o ano da placa do carro amanhã', 'Ver ano da placa do carro'],
  ['mostrar o ano do carro para o mecânico amanhã às dez', 'Mostrar ano do carro para mecânico'], ['balanço do ano na sexta', 'Balanço do ano'], ['retrospectiva do ano', 'Retrospectiva do ano'], ['abrir o ano letivo dia 8', 'Abrir ano letivo'],
  ['mostrar o ano para a equipe na segunda às duas da tarde', 'Mostrar ano para equipe'], ['contas do ano', 'Contas do ano'], ['festa do ano sábado às oito da noite', 'Festa do ano'],
  ['pode mostrar o ano da moto pro mecânico sexta', 'Mostrar ano da moto para mecânico'], ['mostrar 2028 para a diretoria quinta às 10', 'Mostrar 2028 para diretoria'], ['abrir o ano com uma roda de forró sábado às oito da noite', 'Abrir ano com roda de forró'],
  ['ver o ano letivo com a escola amanhã', 'Ver ano letivo com escola'], ['dar uma olhada na semana de moda sexta', 'Verificar semana de moda'], ['dar uma olhada no carro amanhã às oito', 'Verificar carro'],
];
export const NAO_SABE = ['como ficou o ano?'];
// v51: comparar, contar e perguntar "até quando" dentro do ano. Três listas, escritas antes do conserto. Das 18 primeiras, a v50 respondia 7 pelo período errado (hoje, os próximos 7 dias, 8 semanas ou 6 meses); das 16
// seguintes, 13, e numa dizia não saber. As duas ajudaram a achar as causas. A terceira só rodou depois, uma vez: 15 de 16 certas, contra 10 na v50; a que faltou é a de "muita coisa". Agora são todas teste de regressão, e não medida.
// O relógio é 20 de janeiro de 2027. NO_ANO: a frase, o que ela pede, o mais cheio ou o mais livre, e por dia, semana ou mês.
export const NO_ANO = [
  ['qual o dia mais cheio do ano?', 'compara', 'cheio', 'dia'], ['qual o dia mais livre do ano?', 'compara', 'livre', 'dia'], ['qual o mês mais cheio do ano?', 'compara', 'cheio', 'mes'], ['qual é o mês mais tranquilo do ano?', 'compara', 'livre', 'mes'],
  ['qual a semana mais livre do ano?', 'compara', 'livre', 'semana'], ['em que mês eu tenho mais coisa esse ano?', 'compara', 'cheio', 'mes'], ['quando é o meu dia mais cheio do ano?', 'compara', 'cheio', 'dia'], ['qual o dia mais corrido deste ano?', 'compara', 'cheio', 'dia'],
  ['quantos dias livres eu tenho no ano?', 'compara', 'livre', 'dia'], ['qual dia do ano eu tenho mais coisa?', 'compara', 'cheio', 'dia'], ['qual o meu mês mais apertado do ano?', 'compara', 'cheio', 'mes'], ['que semana do ano tá mais vazia?', 'compara', 'livre', 'semana'],
  ['qual a semana mais corrida do ano?', 'compara', 'cheio', 'semana'], ['em que dia do ano eu tô mais livre?', 'compara', 'livre', 'dia'], ['me fala o dia mais puxado do ano', 'compara', 'cheio', 'dia'], ['qual mês do ano tá mais tranquilo pra viajar?', 'compara', 'livre', 'mes'],
  ['o ano tá mais cheio em que mês?', 'compara', 'cheio', 'mes'], ['qual a melhor semana do ano pra tirar férias?', 'compara', 'livre', 'semana'], ['qual o pior dia do ano?', 'compara', 'cheio', 'dia'], ['qual o pior mês do ano?', 'compara', 'cheio', 'mes'],
  ['qual semana desse ano eu tô mais folgado?', 'compara', 'livre', 'semana'], ['qual o mês com mais compromissos do ano?', 'compara', 'cheio', 'mes'], ['me diz qual é o dia mais corrido do ano', 'compara', 'cheio', 'dia'], ['quais os dias mais cheios do ano?', 'compara', 'cheio', 'dia'],
  ['qual mês eu tenho mais tempo livre no ano?', 'compara', 'livre', 'mes'], ['quando é que eu tô mais livre no ano?', 'compara', 'livre', 'dia'], ['o que eu tenho no resto do ano?', 'agenda'], ['o que sobra de compromisso no resto do ano?', 'agenda'], ['como tá o resto do ano?', 'agenda'],
  ['o resto do ano tá cheio?', 'carga', 'cheio'], ['quantos compromissos ainda tenho no ano?', 'agenda'], ['quantos compromissos faltam até o fim do ano?', 'agenda'], ['o que ainda falta acontecer esse ano?', 'agenda'],
];
// ATE: "até março" é de hoje até o fim dele. Era só março: "o que ainda tem até dezembro?" respondia "Dezembro: nada marcado" com a agenda cheia até lá.
export const ATE = [
  ['o que ainda tem até dezembro?', 'agenda', '2027-12-31', 'Até sexta, 31 de dezembro'], ['o que eu tenho até março?', 'agenda', '2027-03-31', 'Até quarta, 31 de março'], ['o que tem marcado de agora até março?', 'agenda', '2027-03-31', 'Até quarta, 31 de março'],
  ['estou livre até março?', 'agenda', '2027-03-31', 'Até quarta, 31 de março'], ['quantos dias livres até junho?', 'compara', '2027-06-30', 'Até quarta, 30 de junho'], ['o que tem até abril do ano que vem?', 'agenda', '2028-04-30', 'Até domingo, 30 de abril de 2028'],
  ['o que eu tenho até semana que vem?', 'agenda', '2027-01-31', 'Até domingo, 31 de janeiro'], ['o que eu tenho até o mês que vem?', 'agenda', '2027-02-28', 'Até domingo, 28 de fevereiro'], ['o que eu tenho até o fim de semana?', 'agenda', '2027-01-24', 'Até domingo, 24 de janeiro'],
  ['quais os feriados até dezembro?', 'feriados', '2027-12-31', 'Até sexta, 31 de dezembro'], ['tô livre no resto do mês?', 'agenda', '2027-01-31', 'Até o fim do mês'], ['como fica minha agenda no resto da semana?', 'agenda', '2027-01-24', 'Até o fim da semana'],
  ['tem muita coisa marcada até junho?', 'carga', '2027-06-30', 'Até quarta, 30 de junho'], ['qual o dia mais tranquilo do semestre?', 'compara', '2027-06-30', 'De 20 de janeiro a 30 de junho'],
];
// MUITA: "tem muita coisa essa semana?" procurava um compromisso chamado "muita coisa", e não o achava.
export const MUITA = [
  ['tem muita coisa essa semana?', 'carga', 'cheio', 'Próximos 7 dias'], ['tem muita coisa marcada em junho?', 'carga', 'cheio', 'Junho'], ['tenho muitos compromissos em junho?', 'carga', 'cheio', 'Junho'], ['tem muito compromisso esse mês?', 'carga', 'cheio', 'Este mês'],
  ['tem muita coisa amanhã?', 'carga', 'cheio', 'Amanhã'], ['tem pouca coisa amanhã?', 'carga', 'livre', 'Amanhã'], ['qual dia tem muita coisa?', 'compara', 'cheio', 'Próximos 7 dias'], ['qual o pior dia da semana?', 'compara', 'cheio', 'Próximos 7 dias'],
];
export const NOMES_51 = [
  ['reunião do pior mês do ano amanhã às 10'], ['premiação do melhor do ano sábado às 20h'], ['festa do dia mais longo do ano sábado às 18h'], ['comprar muita coisa amanhã'], ['levar muitas coisas pra casa sábado'], ['planejar o resto do ano amanhã às nove'], ['aula toda terça até março'],
];
