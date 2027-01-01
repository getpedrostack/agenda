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
