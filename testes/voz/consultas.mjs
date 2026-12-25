// O que o secretário responde e o que ele monta, frase por frase, contra uma agenda inventada com respostas que se fazem à mão (v38).
// Três conjuntos, e nenhum prova que ele generaliza: DEV foi escrito para desenvolver; GUARDADA foi medida UMA vez, em 25/12/2026, antes de qualquer correção (36 de 49 com o "?", 33 de 49 sem
// ele; a v37 fazia 20 e 18), e só depois as causas foram corrigidas; TEMPOS são os jeitos de dizer o caminho, a folga, a duração e o aviso. Daqui em diante são regressão. Medida nova, frase nova.
// Uma consulta: [família, frase, tem de aparecer na resposta (todas), não pode aparecer]. Um pedido: [família, frase, campos]; no caminho, [frase, campos], com null para o que não pode vir.
// Quarta, 16/12/2026, 10:20.
export const HOJE = '2026-12-16', AGORA = '10:20';
export const CATS = [['pessoal', 'Pessoal', '#8fa8f0'], ['torrefacao', 'Torrefação', '#c08060'], ['forro', 'Forró', '#d070a8'], ['saude', 'Saúde', '#7fd8b0']].map(([id, nome, cor]) => ({ id, nome, cor }));
let n = 0;
const t = (data, hora, fim, titulo, cat, extra = {}) => Object.assign({ id: 'z' + ++n, titulo, data, hora, cat, nota: '', fotos: [], feito: data < HOJE, criadoEm: n }, fim ? { fim } : {}, extra);
const D = (d) => '2026-12-' + String(d).padStart(2, '0');
export const TAREFAS = [
  t(D(1), '07:00', '08:00', 'Academia', 'saude'), t(D(3), '19:00', '20:00', 'Aula de acordeão', 'forro'), t(D(5), '12:00', '13:30', 'Almoço com Cláudio', 'pessoal'),
  t(D(7), '07:00', '08:00', 'Academia', 'saude'), t(D(8), '09:00', '11:00', 'Torra do Bourbon, lote 30', 'torrefacao'), t(D(9), '07:00', '08:00', 'Academia', 'saude'),
  t(D(9), '19:00', '20:00', 'Aula de acordeão', 'forro'), t(D(11), '15:00', '16:00', 'Reunião com Cláudio', 'torrefacao'),
  t(D(14), '07:00', '08:00', 'Academia', 'saude'), t(D(14), '08:30', '10:00', 'Torra do Catuaí, lote 31', 'torrefacao'), t(D(14), '16:00', null, 'Enviar orçamento', 'torrefacao', { feito: false }),
  t(D(15), null, null, 'Pagar conta de luz', 'pessoal', { feito: false }),
  t(D(16), '09:30', '10:45', 'Torra do Bourbon, lote 32', 'torrefacao'), t(D(16), '14:00', '15:00', 'Consulta com a dentista', 'saude', { onde: 'Rua do Futuro, 120', ida: 40 }),
  t(D(16), '16:00', '17:00', 'Entregar café', 'torrefacao', { onde: 'Boa Viagem', ida: 25 }), t(D(16), '19:00', '20:00', 'Aula de acordeão', 'forro'), t(D(16), null, null, 'Comprar sacaria', 'torrefacao'),
  t(D(17), '07:00', '08:00', 'Academia', 'saude'), t(D(17), '10:00', '11:30', 'Torra do Catuaí, lote 33', 'torrefacao'), t(D(17), '15:00', '16:00', 'Reunião com Cláudio', 'torrefacao', { onde: 'Casa Forte' }), t(D(17), '19:30', '20:30', 'Ensaio do trio', 'forro'),
  t(D(18), '07:00', '08:00', 'Academia', 'saude'), t(D(18), '09:00', '12:00', 'Degustação com clientes', 'torrefacao'), t(D(18), '21:00', '23:30', 'Forró no Clube das Flores', 'forro'),
  t(D(19), '08:00', '13:00', 'Feira de cafés', 'torrefacao', { onde: 'Olinda' }), t(D(19), '20:30', '22:30', 'Apresentação no Mercado', 'forro'),
  t(D(21), '07:00', '08:00', 'Academia', 'saude'), t(D(21), '10:00', '11:00', 'Consulta com a dermatologista', 'saude', { onde: 'Rua da Aurora, 45', ida: 30 }), t(D(21), '14:00', '16:00', 'Torra do Catuaí, lote 34', 'torrefacao'),
  t(D(22), '09:00', '10:00', 'Reunião com fornecedor', 'torrefacao'), t(D(22), '09:30', '10:30', 'Ligar para o contador', 'pessoal'), t(D(22), null, null, 'Renovar a carteira', 'pessoal'),
];
export const LISTAS = [{ id: 'L1', nome: 'A fazer', vinculos: [], itens: ['Trocar a lâmpada', 'Ligar para a operadora'].map((texto, i) => ({ id: 'a' + i, texto, feito: false })) },
  { id: 'L2', nome: 'Mercado', vinculos: [], itens: ['Arroz', 'Filtro de papel'].map((texto, i) => ({ id: 'm' + i, texto, feito: false })) }];
const PEDIDAS = [ // do pedido da pessoa, com nomes trocados
  ['livre', 'Quanto tempo livre tenho amanhã?', ['11:30|10 h 30|3 h 30']], ['livre', 'Amanhã ainda cabe alguma coisa?', ['11:30|08:00|16:00']], ['livre', 'Minha agenda amanhã está muito cheia?', ['livre|ocupad|11:30|5 h|4 h 30']],
  ['livre', 'O que sobra de horário amanhã?', ['11:30']], ['livre', 'Tenho algum espaço disponível amanhã?', ['11:30|08:00']], ['livre', 'Como está minha disponibilidade para amanhã?', ['11:30']],
  ['proximo', 'Qual é meu próximo compromisso?', ['dentista', '14:00']], ['falta', 'Quanto tempo falta?', ['3 h|13:20|14:00']], ['agenda', 'O que tenho para fazer hoje?', ['dentista', 'Entregar café', 'acordeão']],
  ['agenda', 'O que tenho amanhã de manhã?', ['Academia', 'lote 33'], ['Cláudio']], ['proximo', 'Qual é minha próxima aula de sanfona?', ['19:00', 'acordeão']], ['ultimo', 'Quando foi minha última torra?', ['lote 31|14']],
  ['quantos', 'Quantas vezes tenho academia esta semana?', ['\\b3\\b|três']], ['ultimo', 'Qual foi o último compromisso com Cláudio?', ['11|sexta']], ['existe', 'Tenho alguma coisa marcada para sábado à noite?', ['Apresentação'], ['Feira']],
  ['maislivre', 'Qual o dia mais livre da semana?', ['[Dd]omingo|[Dd]om ']], ['maislivre', 'Qual o período mais livre nos próximos sete dias?', ['[Dd]omingo|[Dd]om ']], ['cabe', 'Tenho duas horas disponíveis amanhã?', ['08:00|11:30|16:00'], ['^Não']],
  ['cabe', 'Dá para encaixar um treino antes da aula de acordeão?', ['17:00'], ['^Não']], ['entre', 'Quanto tempo tenho livre entre os compromissos?', ['13:20|10:45', '17:00|19:00|2 h']], ['existe', 'Tenho algum compromisso em Olinda?', ['Feira', '19|sáb']],
  ['total', 'Quanto tempo reservei para a torrefação neste mês?', ['2[01] h']], ['conflito', 'Tenho algum conflito de horário?', ['contador', 'fornecedor']], ['semhora', 'Quais compromissos ainda estão sem horário?', ['sacaria', 'carteira']],
  ['atraso', 'Quais atividades estão atrasadas?', ['orçamento', 'luz']], ['sair', 'Que horas preciso sair de casa?', ['13:20']],
];
const DEV = [
  ['livre', 'sexta tá puxada ou dá pra respirar?', ['12:00|livre|ocupad|6 h 30']], ['livre', 'que horas eu fico desocupado hoje?', ['10:45|13:20|17:00']], ['livre', 'tem alguma brecha na quinta de tarde?', ['12:00|11:30|16:00']],
  ['livre', 'me diz os buracos da minha segunda', ['11:00|08:00']], ['livre', 'domingo eu tô de boa?', ['livre|[Nn]ada|[Nn]enhum']], ['livre', 'hoje à noite depois da aula sobra tempo pra alguma coisa?', ['20:00']],
  ['cabe', 'consigo espremer uma reunião de uma hora e meia na sexta à tarde?', ['12:00|13:00'], ['^Não']], ['cabe', 'rola um cinema de três horas no sábado à tarde?', ['13:00'], ['^Não']], ['cabe', 'dá tempo de ir ao banco antes da dentista?', ['10:45|11:00|13:20'], ['^Não']],
  ['cabe', 'tem três horas seguidas livres amanhã?', ['11:30|16:00'], ['^Não']], ['maislivre', 'em que dia dessa semana eu tô mais folgado?', ['[Dd]omingo|[Dd]om ']], ['maislivre', 'qual vai ser o dia mais corrido da semana que vem?', ['[Ss]egunda|[Ss]eg ']],
  ['maislivre', 'quando é que eu tenho mais tempo sobrando até domingo?', ['[Dd]omingo|[Dd]om ']], ['agenda', 'me lembra o que eu marquei pra sexta', ['Degustação', 'Clube']], ['agenda', 'como é que tá minha quinta?', ['lote 33|Cláudio|4 compromissos|livre']],
  ['agenda', 'depois do almoço hoje eu tenho o quê?', ['dentista', 'Entregar']], ['agenda', 'o que me espera no fim de semana?', ['Feira', 'Apresentação']], ['agenda', 'e a programação de segunda, qual é?', ['dermatologista', 'lote 34']],
  ['proximo', 'pra onde eu vou depois daqui?', ['dentista|Futuro']], ['proximo', 'quando é que eu treino de novo?', ['Academia', '07:00']], ['proximo', 'qual a próxima vez que eu me apresento?', ['Apresentação', '20:30|19']],
  ['proximo', 'a próxima torra cai em que dia?', ['lote 33|quinta|amanhã|17']], ['ultimo', 'faz quanto tempo que eu não vejo Cláudio?', ['11|sexta|5 dias']], ['ultimo', 'a última vez que fui na academia foi quando?', ['14|segunda|anteontem']],
  ['ultimo', 'quando foi que torrei o Bourbon pela última vez?', ['lote 30|8 de|ter 8']], ['quantos', 'quantos compromissos eu tenho ainda hoje?', ['\\b[345]\\b|três|quatro|cinco']], ['quantos', 'vou malhar quantas vezes até domingo?', ['\\b2\\b|duas']],
  ['quantos', 'quantas torras tem marcadas daqui pro fim do mês?', ['\\b[23]\\b|duas|três']], ['total', 'quanto do meu tempo essa semana é da torrefação?', ['1[45] h']], ['total', 'gastei quantas horas torrando esse mês?', ['3 h 30|4 h 45|8 h 15']],
  ['falta', 'falta muito pra dentista?', ['3 h']], ['falta', 'daqui a quanto tempo começa a aula?', ['8 h 40|19:00']], ['sair', 'tenho que pegar a estrada que horas pra entregar o café?', ['15:35']], ['sair', 'se eu sair uma e meia chego na hora da dentista?', ['13:20']],
  ['conflito', 'tem coisa batendo uma com a outra na terça?', ['contador|fornecedor']], ['conflito', 'marquei duas coisas na mesma hora em algum dia?', ['contador|fornecedor']], ['atraso', 'o que ficou pra trás?', ['orçamento', 'luz']],
  ['atraso', 'tô devendo alguma coisa?', ['orçamento|luz']], ['semhora', 'o que falta eu definir a hora?', ['sacaria']], ['existe', 'tem algo meu em Boa Viagem?', ['Entregar']], ['existe', 'marquei alguma coisa com Cláudio essa semana?', ['Reunião', '15:00']],
  ['existe', 'sábado de manhã eu tô ocupado?', ['Feira|ocupad|08:00']], ['detalhe', 'a feira de sábado é onde mesmo?', ['Olinda']], ['detalhe', 'até que horas vai a degustação?', ['12:00']], ['detalhe', 'a reunião com Cláudio dura quanto?', ['1 h']],
  ['detalhe', 'com quem é a reunião de amanhã?', ['Cláudio']], ['fora', 'vai chover amanhã?', ['[Nn]ão']], ['fora', 'quanto eu gastei na feira?', ['[Nn]ão']], ['fora', 'qual o telefone da dentista?', ['[Nn]ão']], ['fora', 'quanto tempo leva até Olinda?', ['[Nn]ão']],
];
const GUARDADA = [
  ['livre', 'que tempo eu tenho sobrando na sexta?', ['12:00|08:00|livre']], ['livre', 'amanhã tá tranquilo?', ['livre|ocupad|compromissos|11:30']], ['livre', 'qual o meu horário vago hoje de tarde?', ['17:00|15:00|12:00']],
  ['livre', 'segunda eu tenho folga em algum momento?', ['11:00|08:00|16:00']], ['livre', 'tô enrolado hoje?', ['livre|ocupad|compromissos|faltam']], ['livre', 'até que horas eu tô livre agora?', ['10:45|13:20']],
  ['cabe', 'dá pra encaixar uma visita de 40 minutos entre a dentista e a entrega do café?', ['[Nn]ão', '15:35|35 min|15:00']], ['cabe', 'será que dá pra eu dormir duas horas de tarde na quinta?', ['12:00|11:30|13:00'], ['^Não']], ['cabe', 'tenho como atender um cliente por uma hora amanhã cedo?', ['08:00|09:00'], ['^Não']],
  ['cabe', 'cabe mais um compromisso no sábado?', ['13:00'], ['^Não']], ['maislivre', 'qual dia eu tô mais tranquilo pra viajar essa semana?', ['[Dd]omingo|[Dd]om ']], ['maislivre', 'que dia da semana que vem tá mais vazio?', ['[Qq]ua|[Qq]ui|[Ss]ex|[Ss]áb|[Dd]om'], ['^[Ss]egunda']],
  ['maislivre', 'qual é o dia mais pesado até domingo?', ['[Ss]áb']], ['agenda', 'me conta como vai ser meu dia amanhã', ['lote 33', 'Cláudio']], ['agenda', 'tem o quê na minha agenda sexta de noite?', ['Clube'], ['Degustação']],
  ['agenda', 'o que sobrou pra eu fazer hoje?', ['dentista', 'Entregar']], ['agenda', 'qual a boa de sábado?', ['Feira|Apresentação']], ['agenda', 'entre duas e cinco hoje eu tenho alguma coisa?', ['dentista', 'Entregar'], ['acordeão']],
  ['proximo', 'que horas é a aula de sanfona?', ['19:00']], ['proximo', 'qual a próxima vez que eu vou em Casa Forte?', ['Reunião', '15:00']], ['proximo', 'quando é o próximo forró?', ['21:00|19:00']], ['proximo', 'vou encontrar Cláudio quando?', ['15:00', 'quinta|amanhã|17']],
  ['ultimo', 'quando foi a última aula de sanfona que eu tive?', ['9 de|qua 9|quarta']], ['ultimo', 'tem quantos dias que eu não torro Catuaí?', ['14|segunda|2 dias|anteontem']], ['quantos', 'quantas aulas de acordeão eu tive em dezembro?', ['\\b[23]\\b|duas|três']],
  ['quantos', 'são quantas reuniões até terça que vem?', ['\\b2\\b|duas']], ['quantos', 'quantos dias dessa semana eu vou na academia?', ['\\b[23]\\b|dois|três']], ['total', 'quanto tempo de forró eu tenho nessa semana?', ['6 h 30|2 h 30']], ['total', 'a torrefação ocupa quantas horas da minha sexta?', ['3 h']],
  ['falta', 'ainda demora pra minha aula?', ['8 h|19:00']], ['falta', 'quantos dias faltam pra feira de cafés?', ['3 dias|sábado']], ['sair', 'que horas eu saio pra dentista?', ['13:20']], ['sair', 'pra chegar na hora na dermatologista, saio que horas?', ['09:30']],
  ['conflito', 'alguma coisa minha tá encavalada?', ['contador|fornecedor']], ['conflito', 'terça tem choque de horário?', ['contador|fornecedor']], ['semhora', 'que coisas eu tenho pra fazer que não têm hora marcada?', ['sacaria']], ['atraso', 'o que é que tá pendente desde ontem?', ['luz|orçamento']],
  ['atraso', 'esqueci de fazer alguma coisa?', ['luz|orçamento']], ['existe', 'tenho que ir em Olinda algum dia desses?', ['Feira']], ['existe', 'tem alguma coisa de saúde marcada?', ['dentista|dermatologista|Academia']], ['existe', 'sexta de tarde tem algo?', ['[Nn]ada|[Nn]enhum|livre|[Nn]ão']],
  ['detalhe', 'qual o endereço da dermatologista?', ['Aurora']], ['detalhe', 'que horas acaba a aula hoje?', ['20:00']], ['detalhe', 'quanto tempo dura a feira?', ['5 h']], ['detalhe', 'o ensaio é que dia mesmo?', ['19:30', 'quinta|amanhã|17']],
  ['fora', 'quem ganhou o jogo ontem?', ['[Nn]ão']], ['fora', 'quanto custa a consulta?', ['[Nn]ão']], ['fora', 'Cláudio confirmou a reunião?', ['[Nn]ão']], ['fora', 'que roupa eu levo pra apresentação?', ['[Nn]ão']],
];
const PEDIDOS_DEV = [
  ['criar', 'bota academia amanhã às seis da manhã', { acao: 'marcar', titulo: 'Academia', data: '2026-12-17', hora: '06:00' }], ['mudar', 'empurra a dentista pra amanhã no mesmo horário', { acao: 'mudar', alvo: 'dentista', data: '2026-12-17', hora: '14:00' }],
  ['cancelar', 'desmarca o ensaio de quinta', { acao: 'apagar', alvo: 'Ensaio' }], ['criar', 'lembra de comprar pão hoje às cinco da tarde', { acao: 'marcar', titulo: 'Comprar pão', data: '2026-12-16', hora: '17:00' }],
  ['criar', 'queria marcar um almoço com minha mãe domingo ao meio-dia', { acao: 'marcar', titulo: 'Almoço com minha mãe', data: '2026-12-20', hora: '12:00' }], ['criar', 'vê aí se cabe e marca uma hora de estudo de acordeão amanhã de tarde', { acao: 'marcar', titulo: 'Estudo de acordeão', data: '2026-12-17' }],
];
const PEDIDOS_GUARDADA = [
  ['criar', 'anota aí: buscar as embalagens sexta às duas e meia da tarde', { acao: 'marcar', titulo: 'Buscar embalagens', data: '2026-12-18', hora: '14:30' }], ['mudar', 'joga a academia de amanhã pra sexta de tarde, umas quatro horas', { acao: 'mudar', alvo: 'Academia', data: '2026-12-18', hora: '16:00' }],
  ['cancelar', 'não vou mais pra feira de sábado, tira', { acao: 'apagar', alvo: 'Feira' }], ['criar', 'preciso ligar pro banco amanhã às nove', { acao: 'marcar', titulo: 'Ligar para banco', data: '2026-12-17', hora: '09:00' }],
  ['criar', 'reserva sábado das três às cinco pra limpar o depósito', { acao: 'marcar', titulo: 'Limpar depósito', data: '2026-12-19', hora: '15:00', fim: '17:00' }], ['criar', 'me arruma uma hora na quinta pra estudar', { acao: 'marcar', titulo: 'Estudar', data: '2026-12-17' }],
];
const CAMINHO_DEV = [
  ['Marca uma consulta com o dermatologista amanhã às dez da manhã. São quarenta minutos até lá.', { titulo: 'Consulta com o? ?dermatologista', data: '2026-12-17', hora: '10:00', ida: 40, sair: '09:20', cat: 'saude' }],
  ['marca reunião com o contador sexta às três da tarde, levo meia hora para chegar', { titulo: 'Reunião com o? ?contador', data: '2026-12-18', hora: '15:00', ida: 30, sair: '14:30' }],
  ['tenho dentista segunda às nove, demoro uns vinte minutos', { titulo: 'Dentista', data: '2026-12-21', hora: '09:00', ida: 20, sair: '08:40' }],
  ['almoço na casa da minha tia domingo meio-dia, fica a quarenta minutos daqui', { titulo: 'Almoço', data: '2026-12-20', hora: '12:00', ida: 40, sair: '11:20' }],
  ['show em Caruaru sábado às oito da noite, tenho uma hora de estrada', { titulo: 'Show', data: '2026-12-19', hora: '20:00', ida: 60, sair: '19:00' }],
  ['coloca oficina amanhã às oito, são quinze minutos de carro', { titulo: 'Oficina', data: '2026-12-17', hora: '08:00', ida: 15, sair: '07:45' }],
  ['marca fisioterapia quinta às cinco da tarde, preciso sair meia hora antes', { titulo: 'Fisioterapia', data: '2026-12-17', hora: '17:00', ida: 30, sair: '16:30' }],
  ['marca o banco amanhã às onze, levo vinte minutos e coloca dez minutos de folga para chegar', { titulo: 'Banco', data: '2026-12-17', hora: '11:00', ida: 20, folga: 10, sair: '10:30' }],
  ['Tenho um compromisso às 19h, levo 40 minutos para chegar e quero chegar 10 minutos antes.', { data: '2026-12-16', hora: '19:00', ida: 40, folga: 10, sair: '18:10' }],
  ['Tenho um compromisso às 19h, levo 40 minutos para chegar, quero chegar 10 minutos antes e me avisa 15 minutos antes de sair', { data: '2026-12-16', hora: '19:00', ida: 40, folga: 10, sair: '18:10', aviso: 15 }],
  ['reunião amanhã às duas com duração de quarenta minutos', { titulo: 'Reunião', data: '2026-12-17', hora: '14:00', fim: '14:40', ida: null }],
  ['marca reunião amanhã às duas e me avisa 40 minutos antes', { titulo: 'Reunião', data: '2026-12-17', hora: '14:00', aviso: 40, ida: null }],
  ['aula experimental sexta às seis da tarde, dura cinquenta minutos e levo quinze pra chegar', { titulo: 'Aula experimental', data: '2026-12-18', hora: '18:00', fim: '18:50', ida: 15, sair: '17:45' }],
  ['consulta terça às dez e quinze, quero estar lá quinze minutos antes', { titulo: 'Consulta', data: '2026-12-22', hora: '10:15', folga: 15, sair: '10:00' }],
  ['jantar hoje às oito e meia, é meia horinha até lá', { titulo: 'Jantar', data: '2026-12-16', hora: '20:30', ida: 30, sair: '20:00' }],
];
const CAMINHO_GUARDADA = [
  ['anota oftalmologista quarta que vem às onze, de casa até lá dá uns trinta e cinco minutos', { titulo: 'Oftalmologista', data: '2026-12-23', hora: '11:00', ida: 35, sair: '10:25' }],
  ['entrega em Paulista sexta às quatro da tarde, gasto cinquenta minutos no caminho', { titulo: 'Entrega', data: '2026-12-18', hora: '16:00', ida: 50, sair: '15:10' }],
  ['visita ao produtor sábado que vem às nove da manhã, são duas horas de viagem', { titulo: 'Visitar produtor', hora: '09:00', ida: 120, sair: '07:00' }],
  ['reunião com a cooperativa segunda às três, o trajeto leva vinte e cinco minutos e quero chegar com quinze de antecedência', { titulo: 'Reunião com cooperativa', data: '2026-12-21', hora: '15:00', ida: 25, folga: 15, sair: '14:20' }],
  ['ensaio amanhã às oito da noite, tenho que sair de casa às sete e vinte', { titulo: 'Ensaio', data: '2026-12-17', hora: '20:00', ida: 40, sair: '19:20' }],
  ['consulta na quinta às quatro, com hora e meia de duração', { titulo: 'Consulta', data: '2026-12-17', hora: '16:00', fim: '17:30', ida: null }],
  ['marca cabeleireiro sexta às cinco, fica pertinho, dez minutos', { titulo: 'Cabeleireiro', data: '2026-12-18', hora: '17:00', ida: 10, sair: '16:50' }],
  ['põe a dentista sexta às onze e me lembra meia hora antes de sair, são vinte minutos até lá', { titulo: 'Dentista', data: '2026-12-18', hora: '11:00', ida: 20, sair: '10:40', aviso: 30 }],
  ['treino às seis da manhã amanhã, saio de casa quinze pras seis', { titulo: 'Treino', data: '2026-12-17', hora: '06:00', ida: 15, sair: '05:45' }],
  ['aula de dança terça às sete da noite, chego lá em meia hora', { titulo: 'Aula de dança', data: '2026-12-22', hora: '19:00', ida: 30, sair: '18:30' }],
];
const TEMPOS = [
  // deslocamento, de jeitos variados
  ['bota aí uma consulta com o ortopedista na terça às nove e meia, dá uns cinquenta minutos daqui até lá', { titulo: 'Consulta com o? ?ortopedista', data: '2026-12-22', hora: '09:30', ida: 50 }],
  ['tenho que estar no cartório amanhã às nove, é uma hora de ônibus', { data: '2026-12-17', hora: '09:00', ida: 60 }],
  ['ensaio sexta às sete da noite, de casa até lá são vinte e cinco minutos', { titulo: 'Ensaio', data: '2026-12-18', hora: '19:00', ida: 25 }],
  ['marca vistoria do carro dia vinte e dois às duas da tarde eu demoro uma hora e quinze pra chegar', { titulo: 'Vistoria do carro', data: '2026-12-22', hora: '14:00', ida: 75 }],
  ['reunião na segunda às dez, a gente leva quarenta e cinco minutos até lá', { titulo: 'Reunião', data: '2026-12-21', hora: '10:00', ida: 45 }],
  ['agenda exame de vista sábado às oito e quinze, o consultório fica a meia hora de casa', { titulo: 'Exame de vista', data: '2026-12-19', hora: '08:15', ida: 30 }],
  ['festa da firma sexta às oito da noite com quarenta minutos de deslocamento', { titulo: 'Festa da firma', data: '2026-12-18', hora: '20:00', ida: 40 }],
  ['coloca entrega de café amanhã às três da tarde, trajeto de trinta e cinco minutos', { titulo: 'Entrega de café', data: '2026-12-17', hora: '15:00', ida: 35 }],
  ['médico quarta que vem às onze, vou levar uns quarenta minutos', { titulo: 'Médico', data: '2026-12-23', hora: '11:00', ida: 40 }],
  ['Reunião com a contadora segunda 14h, 30 min até lá', { titulo: 'Reunião com a? ?contadora', data: '2026-12-21', hora: '14:00', ida: 30 }],
  ['consulta amanhã 10h (levo 1h20 pra chegar)', { titulo: 'Consulta', data: '2026-12-17', hora: '10:00', ida: 80 }],
  // folga e antecedência
  ['voo sábado às seis da tarde, levo uma hora até o aeroporto e quero chegar duas horas antes', { titulo: 'Voo', data: '2026-12-19', hora: '18:00', ida: 60, folga: 120, sair: '15:00' }],
  ['prova domingo às duas, preciso chegar uma hora antes', { titulo: 'Prova', data: '2026-12-20', hora: '14:00', folga: 60, sair: '13:00' }],
  ['exame amanhã às oito, tenho que estar lá com quinze minutos de antecedência', { titulo: 'Exame', data: '2026-12-17', hora: '08:00', folga: 15 }],
  ['consulta sexta às nove, são vinte minutos de carro, com margem de dez minutos', { titulo: 'Consulta', data: '2026-12-18', hora: '09:00', ida: 20, folga: 10, sair: '08:30' }],
  // sair
  ['jogo domingo às quatro da tarde, tenho que sair de casa às três', { titulo: 'Jogo', data: '2026-12-20', hora: '16:00', ida: 60, sair: '15:00' }],
  ['aula sábado às nove, saio quarenta minutos antes', { titulo: 'Aula', data: '2026-12-19', hora: '09:00', ida: 40, sair: '08:20' }],
  // aviso contado da saída
  ['dentista sexta às três, levo meia hora, me lembra dez minutos antes de sair', { titulo: 'Dentista', data: '2026-12-18', hora: '15:00', ida: 30, aviso: 10 }],
  ['dentista sexta às três, levo meia hora, me avisa na hora de sair', { titulo: 'Dentista', data: '2026-12-18', hora: '15:00', ida: 30, aviso: 0 }],
  ['reunião quinta às dez, levo vinte minutos, me avisa uma hora antes da reunião', { titulo: 'Reunião', data: '2026-12-17', hora: '10:00', ida: 20, aviso: 40 }],
  // duração
  ['marca duas horas de ensaio sexta às sete da noite', { titulo: 'Ensaio', data: '2026-12-18', hora: '19:00', fim: '21:00' }],
  ['treino de uma hora e meia amanhã às seis da manhã', { titulo: 'Treino', data: '2026-12-17', hora: '06:00', fim: '07:30' }],
  ['coloca amanhã às quatro uma hora de estudo de sanfona', { titulo: 'Estudo de sanfona', data: '2026-12-17', hora: '16:00', fim: '17:00' }],
  ['reserva três horas pra torrefação na segunda às oito', { titulo: 'Torrefação', data: '2026-12-21', hora: '08:00', fim: '11:00' }],
  ['reunião de alinhamento de quarenta e cinco minutos quinta às nove', { titulo: 'Reunião de alinhamento', data: '2026-12-17', hora: '09:00', fim: '09:45' }],
  ['caminhar meia hora amanhã às seis da manhã', { titulo: 'Caminhar', data: '2026-12-17', hora: '06:00', fim: '06:30' }],
  ['aula de sanfona amanhã às quatro com duração de uma hora e levo quinze minutos', { titulo: 'Aula de sanfona', data: '2026-12-17', hora: '16:00', fim: '17:00', ida: 15 }],
  // o que NÃO é nada disso
  ['remédio de oito em oito horas', { ida: null, folga: null, fim: null }],
  ['tomar o antibiótico das oito horas amanhã', { ida: null, folga: null }],
  ['consulta amanhã das duas às três e meia', { titulo: 'Consulta', data: '2026-12-17', hora: '14:00', fim: '15:30', ida: null }],
  ['gravar um vídeo de dez minutos amanhã às nove', { data: '2026-12-17', hora: '09:00', ida: null, fim: null }],
  ['ligar pro contador daqui a quarenta minutos', { titulo: 'Ligar para contador', data: '2026-12-16', hora: '11:00', ida: null }],
  ['viagem para Caruaru sábado às oito, a viagem dura duas horas', { data: '2026-12-19', hora: '08:00', ida: null }],
  ['correr cinco quilômetros amanhã às seis da manhã', { data: '2026-12-17', hora: '06:00', ida: null, fim: null }],
  ['missa de sete dias da minha tia sábado às sete da noite', { data: '2026-12-19', hora: '19:00', ida: null, fim: null }],
  ['reunião amanhã às nove, me avisa meia hora antes', { titulo: 'Reunião', data: '2026-12-17', hora: '09:00', ida: null, aviso: 30 }],
  ['levar o carro na oficina amanhã às oito', { titulo: 'Levar o? ?carro (na|à) oficina', data: '2026-12-17', hora: '08:00', ida: null }],
  ['pagar a conta de luz que fica a dois quarteirões de casa sexta', { data: '2026-12-18', ida: null }],
  ['chegar no aeroporto sexta às cinco da manhã', { data: '2026-12-18', hora: '05:00', ida: null, folga: null }],
  ['buscar minha mãe no aeroporto domingo às três e meia da tarde', { data: '2026-12-20', hora: '15:30', ida: null, folga: null }],
  ['comprar duas horas de estacionamento amanhã às nove', { data: '2026-12-17', hora: '09:00', ida: null }],
  ['ligar pra Maria antes de sair amanhã às oito', { data: '2026-12-17', hora: '08:00', ida: null, aviso: null }],
];

export const CONSULTAS = { pedidas: PEDIDAS, dev: DEV, guardada: GUARDADA }, PEDIDOS = PEDIDOS_DEV.concat(PEDIDOS_GUARDADA), CAMINHOS = CAMINHO_DEV.concat(CAMINHO_GUARDADA, TEMPOS);

const PERGUNTA = /^(?:agenda|proximo|achar|atrasados|verLista|feriados|temNaLista|horas|estado|tempo|saida|planejar|naoSei|naoAchei|ajuda|fecharDia|resumo|conta|livres|carga|compara|cabe|entre|conflitos|quantos|seSair)$/;
const dobra = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), op = () => ({ tarefas: structuredClone(TAREFAS), listas: structuredClone(LISTAS), agora: new Date(HOJE + 'T' + AGORA + ':00'), cats: CATS });
// o que a pessoa lê, qualquer que seja o tipo
function resposta(N, p) {
  if (p.tipo === 'atrasados') return 'Atrasados: ' + TAREFAS.filter((t) => N.ehAtrasado(t, HOJE)).map((t) => t.titulo).join('; ');
  if (p.tipo === 'planejar') return 'esperam: ' + N.esperandoHorario(TAREFAS, LISTAS, { hoje: HOJE }).map((x) => x.titulo).join('; ');
  const r = N.respostaDaPergunta(p, Object.assign(op(), { comeco: 'dom', periodo: ['07:00', '22:00'] }));
  return [r.titulo, r.nota, ...r.dias.map((d) => (d.rotulo || '') + ' ' + (d.itens || []).map((t) => (d.comDia ? t.data.slice(8) + '/12 ' : '') + (t.hora || '') + ' ' + t.titulo).join('; ') + (d.livres || []).map((l) => l.join('–')).join(', '))].filter(Boolean).join(' | ');
}
// { certas, todas, falhas: ['frase → o que veio'], viraram: [as perguntas que virariam um compromisso] }. semSinal: como o microfone entrega, sem o "?" e sem maiúscula.
export function medirConsultas(N, frases, semSinal = false) {
  const falhas = [], viraram = [];
  for (const [, fala, quer, nao] of frases) {
    const p = N.entenderPedido(semSinal ? fala.replace(/\?/g, '').toLowerCase() : fala, op());
    if (!PERGUNTA.test(p.tipo)) { viraram.push(fala); falhas.push(fala + ' → viraria ' + p.tipo + ' “' + p.titulo + '”'); continue; }
    const txt = resposta(N, p);
    if (!(quer || []).every((x) => new RegExp(x).test(txt)) || (nao || []).some((x) => new RegExp(x).test(txt))) falhas.push(fala + ' → ' + txt);
  }
  return { certas: frases.length - falhas.length, todas: frases.length, falhas, viraram };
}
const vale = (N, p, k) => (k === 'titulo' ? p.comHora || p.titulo : k === 'ida' ? N.caminhoDe(p) || null : k === 'folga' ? N.folgaDe(p) || null : k === 'sair' ? (p.hora && p.ida ? N.saidaDe(p).hora : null) : k === 'cat' ? p.cat || N.assuntoDe(p.titulo, p.nota, { cats: CATS, tarefas: TAREFAS, onde: p.onde || '' }).cat : p[k] ?? null);
export function medirPedidos(N, frases) {
  const falhas = [];
  for (const [fala, q] of frases) {
    const p = N.entenderPedido(fala, op()), alvo = (p.itens || []).map((id) => (TAREFAS.find((t) => t.id === id) || {}).titulo || ''), d = (p.destinos || [])[0] || {};
    const ruim = q.acao === 'mudar' ? !(p.tipo === 'mover' && alvo[0].includes(q.alvo) && d.data === q.data && d.hora === q.hora) : q.acao === 'apagar' ? !(p.tipo === 'desmarcar' && alvo[0].includes(q.alvo))
      : p.tipo !== 'compromisso' || Object.entries(q).some(([k, v]) => k !== 'acao' && (k === 'titulo' ? !new RegExp('^' + dobra(v) + (/^(?:almoco|show|entrega)$/.test(dobra(v)) ? '' : '$')).test(dobra(vale(N, p, k))) : String(vale(N, p, k)) !== String(v)));
    if (ruim) falhas.push(fala + ' → ' + p.tipo + ' ' + JSON.stringify(Object.fromEntries(Object.keys(q).filter((k) => k !== 'acao' && k !== 'alvo').map((k) => [k, vale(N, p, k)]))) + (alvo.length ? ' ' + alvo : ''));
  }
  return { certas: frases.length - falhas.length, todas: frases.length, falhas };
}
