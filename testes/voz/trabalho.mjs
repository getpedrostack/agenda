// A categoria Trabalho (v49, pedido de 27/12/2026): em que categoria cai o que se diz, numa vida com trabalho na indústria de petróleo e gás, torra de café, forró, saúde e casa.
// ANTES foi escrita antes de mexer nas regras: com a categoria criada e as palavras da v48, 28 de 50 certas. DEPOIS foi escrita com as regras prontas, para tentar derrubá-las, e medida uma vez: 45 de 54.
// DIA_A_DIA foi escrita por último, com o que falhou na segunda já corrigido, e também medida uma vez: 44 de 53. Só então o que falhou nela foi corrigido.
// Daqui em diante as três são regressão, e não prova de que ele generaliza: medida nova, frase nova.
// Os nomes de empresa e de cidade foram trocados. Uma ficou de fora: a visita a um campo chamado só pelo nome, que ele não tem como saber; aprende na primeira correção.
// [frase, categoria]; com "|", qualquer uma das duas serve
export const ANTES = [
  ['reunião com a equipe da plataforma amanhã às 9', 'trabalho'], ['embarque para a plataforma dia 10 às 6 da manhã', 'trabalho'], ['desembarque sexta às 14 horas', 'trabalho'], ['relatório de inspeção do compressor até quinta', 'trabalho'],
  ['parada de manutenção da unidade segunda às 7', 'trabalho'], ['treinamento de NR-35 quarta às 8', 'trabalho'], ['curso de salvatagem na terça às 8', 'trabalho'], ['reunião na operadora terça às 10', 'trabalho'],
  ['visita técnica à refinaria quinta às 13 horas', 'trabalho'], ['análise de vibração da bomba amanhã às 15', 'trabalho'], ['teste hidrostático do duto quarta às 9', 'trabalho'], ['ensaio não destrutivo na tubulação sexta às 8', 'trabalho'],
  ['reunião de segurança do trabalho segunda às 7 e meia', 'trabalho'], ['enviar a planilha de custos do projeto amanhã', 'trabalho'], ['auditoria da ANP dia 12 às 9', 'trabalho'], ['trocar as válvulas da sonda na quinta de manhã', 'trabalho'],
  ['voo de helicóptero para o FPSO dia 8 às 5 e meia', 'trabalho'], ['mobilização para o poço na segunda', 'trabalho'], ['alinhamento com o gerente do contrato às 16', 'trabalho'], ['integração na empresa nova dia 5 às 8', 'trabalho'],
  ['entregar o laudo da caldeira até sexta', 'trabalho'], ['reunião de trabalho amanhã às 9', 'trabalho'], ['turno da noite no sábado às 19', 'trabalho'], ['videoconferência com o pessoal de offshore às 11', 'trabalho'],
  ['ligar para o engenheiro da obra do gasoduto', 'trabalho'], ['conferir a permissão de trabalho antes da parada', 'trabalho'], ['prova do curso de gás natural sábado às 9', 'trabalho'], ['congresso de óleo e gás dia 20', 'trabalho'],
  ['exame periódico da empresa dia 14 às 7', 'saude'],
  // o que já era de outro lugar, e continua
  ['comprar gás amanhã', 'pessoal'], ['trocar o botijão de gás', 'pessoal'], ['trocar o óleo do carro sexta às 10', 'pessoal'], ['bomba de combustível do carro na oficina quinta', 'pessoal'], ['reunião de condomínio terça às 19 e 30', 'pessoal'],
  ['montar a árvore de natal domingo', 'pessoal'], ['levar o cachorro no veterinário às 10', 'pessoal'], ['reunião de pais na escola quarta às 18', 'pessoal'], ['vistoria do extintor do carro', 'pessoal'],
  ['reunião com o cliente do café quarta às 10', 'torrefacao'], ['torrar o lote do Catuaí amanhã às 8', 'torrefacao'], ['manutenção do torrador sábado às 9', 'torrefacao'], ['trocar a válvula de gás do torrador', 'torrefacao'],
  ['entregar café para a empresa do centro às 11', 'torrefacao'], ['proposta de café para o restaurante quinta', 'torrefacao'], ['reunião com o fornecedor de embalagens às 14', 'torrefacao'],
  ['ensaio com o trio quinta às 19', 'forro'], ['tocar na festa da empresa sábado às 20', 'forro'], ['baile no clube sábado às 21', 'forro'], ['consulta com o ortopedista terça às 15', 'saude'], ['treino de perna amanhã às 6', 'saude'],
];
export const DEPOIS = [
  ['treinamento de combate a incêndio segunda às 8', 'trabalho'], ['revisar o procedimento de soldagem na quarta', 'trabalho'], ['reunião de segurança às 7 e meia de amanhã', 'trabalho'], ['checar os manômetros da linha de gás na sexta', 'trabalho'],
  ['enviar a nota técnica para a gerência até dia 10', 'trabalho'], ['alinhar o cronograma da obra com o fiscal terça às 10', 'trabalho'], ['curso de inspetor de dutos começa dia 18 às 8', 'trabalho'], ['comprar passagem para a folga do embarque', 'pessoal|trabalho'],
  ['pegar o voo para a base domingo às 16', 'trabalho|pessoal'], ['troca de turma na quinta às 6', 'trabalho'], ['medição de espessura no tanque amanhã às 9', 'trabalho'], ['entregar a documentação da contratada até sexta', 'trabalho'],
  ['acompanhar o içamento da carga às 14 horas', 'trabalho'], ['fechar o relatório diário de obra às 17', 'trabalho'], ['exame admissional terça às 7', 'saude|trabalho'], ['mandar o currículo para a empresa de perfuração', 'trabalho'],
  ['apresentar os resultados da análise de falha na segunda às 14', 'trabalho'], ['cobrar a liberação da área com a operação', 'trabalho'], ['responder o cliente sobre o orçamento da válvula', 'trabalho|torrefacao'], ['teste de poço na madrugada de sábado', 'trabalho'],
  ['subir para a plataforma dia 6', 'trabalho'], ['reunião com o fornecedor de tubos quinta às 15', 'trabalho|torrefacao'], ['pegar o EPI novo no almoxarifado', 'trabalho'],
  // o que é parecido, e não é trabalho
  ['trocar o botijão de gás amanhã', 'pessoal'], ['trocar o óleo da moto sábado', 'pessoal'], ['consertar a bomba da piscina', 'pessoal'], ['chamar o técnico da caldeira de casa', 'pessoal|trabalho'], ['limpar a caixa d’água domingo', 'pessoal'],
  ['ver o vazamento de gás do fogão', 'pessoal'], ['reunião de pais na escola quinta às 19', 'pessoal'], ['reunião do prédio amanhã às 20', 'pessoal'], ['almoço de família domingo ao meio-dia', 'pessoal'], ['voo para a capital dia 22 às 9', 'pessoal'],
  ['buscar minha irmã no desembarque do aeroporto às 18', 'pessoal'], ['aniversário do meu chefe sábado às 20', 'pessoal'], ['renovar a carteira de motorista', 'pessoal'],
  ['consulta com o médico do trabalho quarta às 8', 'saude'], ['treino funcional às 6', 'saude'], ['ressonância do joelho sexta às 11', 'saude'], ['teste ergométrico dia 9 às 10', 'saude'], ['medir a pressão de manhã', 'saude'],
  ['ensaio do trio quinta às 20', 'forro'], ['ensaio com a banda na plataforma cultural', 'forro|trabalho'], ['trocar as cordas do violão', 'forro'], ['apresentação na festa junina da empresa dia 20 às 19', 'forro'], ['levar a sanfona para o conserto', 'forro'],
  ['torrar 20 kg na sexta', 'torrefacao'], ['manutenção do queimador do torrador', 'torrefacao'], ['calibrar o moinho amanhã', 'torrefacao'], ['proposta de fornecimento de café para o escritório', 'torrefacao'], ['entregar os pacotes de café na empresa às 10', 'torrefacao'],
  ['limpar o ciclone e a chaminé', 'torrefacao'], ['comprar gás para o torrador', 'torrefacao'],
];
export const DIA_A_DIA = [
  ['reunião de passagem de serviço às 6 da manhã', 'trabalho'], ['DDS amanhã às 7', 'trabalho'], ['apresentar os indicadores de produção na quarta às 10', 'trabalho'], ['entregar os EPIs vencidos no almoxarifado amanhã', 'trabalho'], ['curso de CBSP dia 12 às 8', 'trabalho'],
  ['renovar o ASO até sexta', 'trabalho|saude'], ['teste de BOP na sonda às 22', 'trabalho'], ['fechar as horas extras do mês com o RH amanhã', 'trabalho'], ['reunião com o fiscal do contrato na segunda às 14', 'trabalho'], ['mandar a PT pro supervisor assinar amanhã', 'trabalho'],
  ['treinamento de H2S na quinta às 13', 'trabalho'], ['folga do embarque começa dia 3', 'trabalho|pessoal'], ['viagem a serviço dia 15 às 7', 'trabalho'], ['acompanhar a descida da coluna de produção às 3 da manhã', 'trabalho'], ['enviar o boletim diário até as 18', 'trabalho'],
  ['inspeção no vaso separador amanhã às 9', 'trabalho'], ['confraternização da empresa dia 30 às 19', 'pessoal|trabalho'], ['ligar pro pessoal da logística do embarque amanhã', 'trabalho'], ['revisar a apresentação pro cliente às 16', 'trabalho|torrefacao'], ['reunião online com a matriz às 11', 'trabalho'],
  ['assinar o ponto no sistema até sexta', 'trabalho'], ['levar a CTPS no RH quarta às 9', 'trabalho'], ['avaliação de desempenho com meu gestor dia 8 às 15', 'trabalho'], ['plantão de sobreaviso no fim de semana', 'trabalho'], ['ver o cronograma da parada com a manutenção amanhã', 'trabalho'],
  ['curso online de tubulação industrial às 20', 'trabalho'], ['mandar o atestado pro setor médico amanhã', 'trabalho|saude'],
  ['trocar a resistência do chuveiro amanhã', 'pessoal'], ['pagar a fatura do cartão dia 10', 'pessoal'], ['levar a moto pra revisão sábado às 8', 'pessoal'], ['comprar o bujão de gás hoje', 'pessoal'], ['visitar meus pais domingo', 'pessoal'], ['fazer a feira sábado às 7', 'pessoal'],
  ['marcar o exame de vista amanhã', 'saude'], ['pegar o resultado do exame na clínica amanhã', 'saude'], ['corrida na orla às 5 e meia', 'saude'], ['visitar meu tio no hospital às 16', 'saude|pessoal'], ['consulta no médico da empresa terça às 8', 'saude|trabalho'],
  ['aula de zabumba na terça às 19', 'forro'], ['afinar a sanfona antes do show amanhã', 'forro'], ['ensaio geral no teatro às 18', 'forro'], ['reunião do grupo de forró às 20', 'forro'], ['turma nova de forró começa segunda às 19', 'forro'],
  ['torra de teste do café novo às 9', 'torrefacao'], ['mandar amostra pro cliente da cafeteria amanhã', 'torrefacao'], ['regular a pressão do gás do torrador amanhã', 'torrefacao'], ['limpar o duto de exaustão do torrador sábado', 'torrefacao'], ['comprar uma válvula nova pro torrador', 'torrefacao'],
  ['entregar 5 quilos na padaria da esquina às 10', 'torrefacao'], ['inspeção veicular do carro quinta', 'pessoal'], ['trocar o filtro de óleo do carro amanhã', 'pessoal'], ['aniversário do colega da plataforma sábado', 'pessoal|trabalho'], ['jogar bola com o pessoal do trabalho às 20', 'pessoal|saude|trabalho'],
];
