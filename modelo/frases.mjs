// As frases que ensinam o modelo do secretário (treinar.mjs). Não é a lista do que ele entende: é de onde ele tira o peso de cada palavra. Tudo inventado aqui, sem acento, porque o app
// também tira o acento antes de ler.
// Cada linha é um molde: (a|b) escolhe um, [a] pode sair ou não, {x} vem de ENCHE. O sorteio dos moldes dá dezenas de milhares de frases diferentes.
const linhas = (s) => s.trim().split('\n').map((x) => x.trim()).filter(Boolean);

// ---- o que preenche os moldes ----
const DIA = 'hoje|hoje|amanha|amanha|amanha|depois de amanha|sexta|na sexta|sexta feira|no sabado|sabado|domingo|no domingo|segunda|na segunda|na terca|terca feira|quarta|quarta que vem|quinta|na quinta|dia vinte e dois|dia 22|no dia 18|nesse sabado|sabado agora|hoje a noite|hoje de tarde|amanha de manha|amanha a tarde|amanha a noite|sexta a noite|sexta de manha|sabado de tarde|sabado a noite|de manha|de tarde|a noite|hoje cedo|amanha cedo|essa noite|hoje mais tarde|segunda de manha|domingo a tarde|amanha depois das tres|hoje depois das cinco|amanha ate meio dia|sexta antes das dez|amanha depois do almoco|quinta que vem';
const DIAS = 'essa semana|esta semana|na semana|semana que vem|na semana que vem|na proxima semana|na outra semana|no fim de semana|esse fim de semana|no final de semana|esse mes|este mes|mes que vem|no mes que vem|nos proximos dias|ate sexta|nos proximos sete dias|de segunda a sexta|no resto da semana|ate o fim do mes|daqui pra sexta';
const ANTES = 'ontem|semana passada|na semana passada|mes passado|no mes passado|anteontem|sexta passada|no sabado passado|nos ultimos dias|esse mes|essa semana|no ultimo mes';
// da agenda inventada (AGENDA, embaixo): viram todos a mesma marca, "um da agenda"
const DELES = [['a', 'dentista'], ['o', 'dentista'], ['a', 'consulta'], ['a', 'consulta com a dentista'], ['a', 'aula'], ['a', 'aula de sanfona'], ['a', 'aula de acordeao'], ['o', 'ensaio'], ['o', 'ensaio do trio'], ['a', 'reuniao'], ['a', 'reuniao com o claudio'], ['o', 'claudio'], ['a', 'feira'], ['a', 'feira de cafes'],
  ['a', 'degustacao'], ['a', 'torra'], ['a', 'torra do catuai'], ['a', 'academia'], ['o', 'treino'], ['a', 'entrega'], ['a', 'entrega do cafe'], ['o', 'forro'], ['a', 'apresentacao'], ['o', 'show'], ['a', 'dermatologista'], ['o', 'contador'], ['o', 'fornecedor'], ['a', 'reuniao com o fornecedor']];
// o que ainda não está na agenda: nomes e afazeres
const NOMES = [['a', 'missa'], ['o', 'casamento da lia'], ['a', 'festa da bia'], ['o', 'cinema'], ['o', 'barbeiro'], ['a', 'natacao'], ['a', 'vacina do cachorro'], ['o', 'oftalmologista'], ['o', 'ortopedista'], ['a', 'prova de ingles'], ['a', 'viagem pra natal'], ['o', 'jantar com a bia'], ['o', 'almoco de familia'], ['a', 'audiencia'], ['o', 'exame de sangue'], ['a', 'manicure'],
  ['o', 'jogo do sport'], ['o', 'aniversario do davi'], ['a', 'palestra'], ['o', 'curso de barista'], ['a', 'visita do tecnico'], ['a', 'fisioterapia'], ['o', 'psicologo'], ['a', 'assembleia do condominio'], ['a', 'pizza com o pessoal'], ['a', 'revisao do carro'], ['o', 'voo pra recife'], ['a', 'gravacao do video'], ['a', 'call com a equipe'], ['o', 'churrasco'], ['a', 'pescaria'], ['o', 'corte de cabelo'],
  ['a', 'mudanca'], ['a', 'obra'], ['o', 'encontro com a turma'], ['o', 'batizado'], ['a', 'formatura da nina'], ['a', 'yoga'], ['a', 'corrida'], ['o', 'futebol'], ['a', 'entrevista'], ['o', 'pilates'], ['a', 'limpeza de pele'], ['o', 'plantao'], ['o', 'velorio'], ['o', 'recital'], ['a', 'vistoria'], ['o', 'passeio']];
const FAZER = 'ligar pro banco|comprar pao|pagar o boleto|levar o carro na oficina|buscar as criancas|lavar o carro|ir ao mercado|ir no banco|mandar o relatorio|cortar o cabelo|estudar sanfona|treinar|correr na praia|tomar um cafe com a bia|almocar com a lia|limpar a casa|regar as plantas|responder o email|consertar a torneira|levar o cachorro no veterinario|falar com o gerente|fazer a unha|passar na farmacia|arrumar o quarto|visitar minha mae|fazer uma torra|resolver o cartorio|estudar pra prova|dar uma corrida|descansar um pouco|dormir um pouco|assistir um filme|fazer compras|tirar o passaporte|renovar a carteira|trocar o pneu|pegar o exame|entregar o trabalho|tocar com os meninos|gravar um video|pintar a parede|montar o armario|ver minha irma|jogar bola|nadar|meditar|cozinhar|escrever o texto|organizar o escritorio|ir na padaria|cuidar do jardim|fazer o imposto de renda|postar as fotos|levar minha mae no medico|tomar banho de mar|almocar com calma|tomar um cafe';
const HORA = 'as tres|as dez da manha|as 15h|as 10:30|ao meio dia|as sete da noite|as quatro e meia|as oito|as nove horas|as 14 horas|as duas da tarde|as cinco e quinze|as seis da manha|as 19h|as onze|meio dia e meia|as oito e meia da noite';
const DURA = 'uma hora|duas horas|meia hora|quarenta minutos|uma horinha|uma hora e meia|tres horas|20 minutos|uns quarenta minutos|duas horinhas|quinze minutos';
const LUGAR = 'em olinda|no centro|em casa forte|na rua da aurora|em boa viagem|la em casa|na torrefacao|online|no shopping|na escola';
const GENTE = 'a lia|o davi|a bia|o joao|minha mae|meu irmao|o pessoal|a nina|o vizinho|o doutor paulo|o chefe';
export const ENCHE = {
  q: () => (Math.random() < 0.7 ? DIA : DIAS), dia: () => DIA, dias: () => DIAS, antes: () => ANTES, h: () => HORA, d: () => DURA, lugar: () => LUGAR, gente: () => GENTE, v: () => FAZER,
  a: () => DELES.map(([o, n]) => o + ' ' + n), so: () => DELES.map(([, n]) => n), da: () => DELES.map(([o, n]) => 'd' + o + ' ' + n), na: () => DELES.map(([o, n]) => 'n' + o + ' ' + n), pra: () => DELES.map(([o, n]) => (o === 'a' ? 'pra ' : 'pro ') + n),
  x: () => NOMES.map(([o, n]) => o + ' ' + n), xs: () => NOMES.map(([, n]) => n), dx: () => NOMES.map(([o, n]) => 'd' + o + ' ' + n), umx: () => NOMES.map(([o, n]) => (o === 'a' ? 'uma ' : 'um ') + n),
};

// ---- as perguntas ----
const LIVRE = '(livre|livre|de folga|de boa|a toa|sem nada|sem nada marcado|de bobeira|desocupado|desocupada|disponivel|liberado|liberada|com tempo|folgado|com a agenda livre|sem compromisso|desimpedido|sossegado)';
const VAO = '(horario|espaco|brecha|buraco|janela|vaga|tempo|tempinho|folga|intervalo|hora vaga|hora livre|espacinho|furo|encaixe|respiro|horarios livres|horario vago|tempo livre|tempo sobrando|hora sobrando|lacuna|vao)';
const CHEIO = '(cheia|cheio|corrida|corrido|lotada|lotado|puxada|puxado|apertada|apertado|pesada|pesado|carregada|ocupada|ocupado|tranquila|tranquilo|leve|folgada|calma|calmo|sossegada|sossegado|tomada|atolada|abarrotada|cheio de coisa|uma loucura|um sufoco|uma correria|punk|osso|agitada|agitado|movimentada|intensa|cansativo|vazia|suave)';
const JUNTO = '(na mesma hora|no mesmo horario|junto|juntas|juntos|ao mesmo tempo|uma em cima da outra|uma por cima da outra|encavaladas|no mesmo momento|batendo)';
const SOBRA = '(atrasado|atrasada|pendente|em aberto|pra tras|sem fazer|por fazer|esquecido|vencido|largado|sem resolver|faltando fazer)';
export const PERGUNTAS = {
  dia: linhas(`
    (o que|oque|que) [e que|eh que|que] [eu|a gente|nos] (tenho|tem|temos|vou ter|vai ter) [pra fazer|marcado|marcada|agendado|na agenda|pela frente|de compromisso|de bom] {q}
    (o que|que) [e que|que] (tem|tenho) {q}
    (como|como e que) (ta|esta|vai ser|fica|ficou|vai ficar|anda|e|vai estar) [o meu|a minha|meu|minha] (dia|agenda|manha|tarde|noite|semana|programacao) [de|da|do] {q}
    (como|como e que) (ta|esta|vai ser|fica|anda|vao) [as coisas|o esquema|a situacao|a lida] {q}
    (mostra|me mostra|abre|ve|ver|bora ver|vamos ver|deixa eu ver|quero ver|olha|confere|puxa|le|lista|me passa|passa|exibe|veja|verifica|consulta) [ai|ai pra mim|pra mim] [a|o|os|as] [minha|meu|meus|minhas] (agenda|compromissos|programacao|coisas|dia|semana|planos|eventos|lembretes|reunioes) [de|da|do|pra] {q}
    (mostra|me mostra|abre|ve|bora ver|vamos ver|deixa eu ver|quero ver|olha|me diz|me fala) [ai] {q}
    (tem|tenho|ha|existe|rola|vai ter|vou ter|teve|tinha|to com) (alguma coisa|algo|algum compromisso|compromisso|coisa|algum evento|algum negocio|alguma atividade|coisa marcada|alguma parada|algum plano|alguma tarefa) [marcado|marcada|agendado|agendada|programada] [pra|para] {q}
    {q} [eu] (tem|tenho|vou ter) (alguma coisa|algo|algum compromisso|compromisso|coisa|o que) [marcado|marcada|agendado|pra fazer]
    (o que|quais|qual) (e|sao|eram|sera) (a boa|os planos|o plano|a programacao|os compromissos|as atividades|as coisas|as tarefas|a pauta|o roteiro|a agenda|meus compromissos|meus planos) [pra|de|da|do|para] {q}
    (o que|que) [e que|que] (me espera|me aguarda|vem por ai|vem pela frente|rola|vai rolar|vai acontecer|acontece|ta marcado|ficou marcado|ta previsto|ta programado|cai|esta agendado|eu marquei|eu combinei|eu inventei) [pra|para] {q}
    qual (vai ser|e|sera) [o meu|meu] (dia|esquema|programa) {q}
    {q} (eu faco o que|eu tenho o que|to com o que|tem o que|vai ser o que|rola o que|e o que)
    (que|quais) (compromissos|coisas|eventos|tarefas|reunioes) [e que] [eu] (tenho|tem|estao marcados|ficaram marcados|vou ter) [pra] {q}
    (meu|minha) (dia|agenda|semana|manha|tarde|noite|programacao) [de|da|do] {q}
    (resumo|me da um resumo|faz um resumo|me conta|me fala|fala) [de|da|do|como ta|sobre] [o meu|minha] [dia|semana] {q}
    me lembra (o que|do que) [e que] [eu] (tenho|tem|marquei) [marcado] [pra] {q}
    (visse|ve|olha|confere|espia|da uma olhada) (se|se por acaso) (tem|eu tenho|tenho|ficou) (alguma coisa|algo|coisa|compromisso) [marcada|marcado] [pra] {q}
    (preciso|queria|quero|gostaria de) (saber|ver|conferir|dar uma olhada) (o que tem|o que tenho|nos meus compromissos|na agenda|como ta|como fica|o que me espera) {q}
    qual a de {q}
    {q} como (e que ta|ta|fica|vai ser|esta) [minha agenda|meu dia|as coisas]
    (que tal|e ai) [esta|ta] [a|minha] [agenda|semana] {q}
    [me] (diz|diga|fala|conta|informa) [me] [pra mim] (que|quais|quais sao os|os) (compromissos|eventos|reunioes|lembretes|planos) [eu tenho|que tenho|que estao marcados] [pra|de] {q}
    (vou|eu vou) (fazer o que|estar onde|ter o que) {q}
    (algum|alguma) (compromisso|coisa|evento|novidade|plano) {q}`),
  temUm: linhas(`
    (tem|tenho|vai ter|vou ter|ha|rola|vai rolar|teve|existe) {so} {q}
    {q} [eu] (tem|tenho|vai ter|rola|vou ter|e dia de|e o dia da) {so}
    {a} (e|eh|cai|vai ser|e mesmo|e pra|ficou pra|ficou|continua|ta) {q}
    {a} (ta|esta|ficou|continua|segue|ainda ta) (marcado|marcada|de pe|confirmada|certo|certa|na agenda|mantida|valendo) [pra] [{q}]
    [eu] marquei {a} [{q}]
    (ta|esta) (marcado|marcada|agendado|agendada|certo|na agenda) {a} [{q}]
    (ve|visse|confere|olha) se (tem|tenho|e|ficou) {a} {q}
    e {a} [{q}]
    {a} nao e {q} nao
    (essa semana|esse mes|semana que vem) (tem|tenho|vai ter) {so}
    {a} (existe|consta|aparece) [na agenda|ai]
    (voce|vc|tu) (anotou|marcou|botou|adicionou|guardou|colocou) {a} [{q}]
    (e verdade que|e certo que) {a} e {q}`),
  livre: linhas(`
    [eu|a gente] (to|tou|estou|fico|vou estar|vou ficar|ando|tenho o dia|estarei|estamos) ${LIVRE} {q}
    {q} [eu|a gente] (to|tou|estou|fico|vou estar|vou ta|estarei|fico mesmo) ${LIVRE}
    (tem|tenho|ha|sobra|sobrou|resta|existe|acho|ainda tem|me resta|me sobra) [algum|alguma|um|uma|mais algum|bastante] ${VAO} [livre|vago|vaga|disponivel|sobrando|aberto|aberta] {q}
    {q} (tem|tenho|sobra|resta|ainda tem|fica) [algum|alguma|um|uma] ${VAO} [livre|vago|vaga|sobrando]
    (quais|que) [sao os|meus|sao meus] (horarios|horas|periodos|espacos|dias) [e que|que] [eu] [tenho|to|estao|estou|sao|ficam] (livres|vagos|disponiveis|de folga|desocupados|sem nada|abertos) {q}
    (quando|que horas|em que horas|a que horas|que hora|em que momento) [e que|eh que] [eu] (to|fico|estou|vou estar|tenho|vou ficar) (livre|de folga|tempo|desocupado|disponivel|de boa|sem nada|uma folga|um tempo|um respiro) {q}
    o que (sobra|sobrou|resta|tem) de (horario|tempo|espaco|livre|hora vaga|brecha) {q}
    (minha|meu|a|o) (manha|tarde|noite|dia|agenda|semana) [de] {q} (ta|esta|e|vai estar|ficou|fica) (livre|vazia|sem nada|vaga|desocupada|liberada|aberta|limpa|liberado)
    (tenho|to com|estou com) (a|o) (manha|tarde|noite|dia|semana) (livre|vaga|sem nada|liberada|de folga|aberta) {q}
    (qual|como) (ta|esta|e|anda|fica) [a] [minha] (disponibilidade|tempo livre|folga|janela) [pra|para] {q}
    {q} (ta|esta|e|fica) (livre|vago|limpo|liberado|sem nada|desocupado|aberto)
    (posso|da pra|da para|tem como) (marcar|agendar|combinar|encaixar) (alguma coisa|algo|mais alguma coisa|coisa|mais coisa) {q}
    (ainda) (cabe|da|tem lugar pra|tem espaco pra|entra) (alguma coisa|mais alguma coisa|mais um|algo) {q}
    [eu] (vou ter|tenho|terei|vou conseguir ter) (sossego|paz|descanso|uma folga|um descanso|um respiro|tempo pra mim) {q}
    (ninguem me ocupa|nada me prende|nada pra fazer|nenhum compromisso) {q}
    [eu] (nao tenho|nao tem) nada {q} (ne|nao e|e isso|certo)`),
  quantoLivre: linhas(`
    quanto [de] tempo (livre|vago|de folga|sobrando|disponivel) [eu] (tenho|sobra|tem|me resta|vou ter|fica) {q}
    quanto tempo (sobra|me sobra|resta|tenho livre|fica livre|eu tenho livre|tenho de folga|me resta|sobrou) {q}
    quantas horas (livres|vagas|de folga|disponiveis|sobrando) [eu] (tenho|tem|sobram|restam|vou ter) {q}
    (qual o total|o total|soma) (de tempo livre|de horas livres|do meu tempo livre) {q}
    [eu] tenho quanto [de] tempo (livre|vago|sobrando|de folga) {q}
    {q} (me sobra|sobra|eu tenho) quanto [de] tempo [livre]
    (quanto|quanto tempo) (vago|livre) {q}`),
  cheio: linhas(`
    (minha|meu|a|o) (agenda|dia|semana|manha|tarde|noite|mes) [de|da|do] {q} (ta|esta|vai ser|vai estar|e|ficou|anda|fica) [muito|bem|meio|mais ou menos|toda|todo] ${CHEIO}
    {q} (ta|e|vai ser|esta|vai estar|promete ser) [muito|bem|meio|um dia|dia] ${CHEIO}
    [eu] (to|estou|vou estar|fico|ando|tou) (muito|bem|meio|todo) (ocupado|ocupada|atolado|atolada|enrolado|cheio de coisa|sobrecarregado|atarefado|apertado|corrido|sem tempo) {q}
    (tem|tenho|vou ter|e) (muita coisa|coisa demais|coisa pra caramba|um monte de coisa|bastante coisa|pouca coisa) {q}
    {q} (tem|tenho|e|vai ter) (muita coisa|coisa demais|um monte de coisa|pouca coisa|bastante coisa)
    vai ser [um dia|uma semana] ${CHEIO} {q}
    (quao|como de) (cheia|ocupada|corrida) (ta|esta|anda) minha agenda {q}
    (vou|eu vou) (ter um dia|ter uma semana|pegar um dia) ${CHEIO} {q}
    {q} (vai dar|da) (trabalho|canseira|pra respirar|pra aguentar)
    (to|estou) muito (ocupado|cheio|apertado) {q} ou (da pra respirar|ta tranquilo|nao)`),
  maisLivre: linhas(`
    qual [e|sera|vai ser] [o] (dia|dia da semana) [e] (mais livre|mais tranquilo|mais folgado|mais vazio|mais calmo|mais leve|menos cheio|menos corrido|menos ocupado|com menos coisa|com mais tempo) {dias}
    (que|qual) dia [e que] [eu] (to|estou|fico|tenho|ta|e|esta) (mais livre|mais tranquilo|mais folgado|menos ocupado|menos cheio|com menos coisa|mais tempo|menos compromisso|menos coisa) {dias}
    qual [e] o (periodo|turno|horario) (mais livre|mais tranquilo|mais folgado|mais vazio|menos cheio) {q}
    (o|qual o) melhor dia [{dias}] (pra|para) (mim|eu|a gente) (descansar|viajar|resolver umas coisas|ir no banco|marcar alguma coisa|sair|passear|levar o carro na oficina|receber visita|tirar folga|fazer faxina)
    (em que dia|que dia|quando) [e que] (minha agenda|a semana|eu) (alivia|ta mais leve|ta mais aliviada|folga|fica mais livre) {dias}
    (onde|quando) eu tenho mais (tempo|folga|espaco) {dias}
    quais [sao] [os] dias (mais livres|mais tranquilos|sem nada|livres|mais vazios) {dias}`),
  maisCheio: linhas(`
    qual [e|sera|vai ser] [o] (dia|dia da semana) [e] (mais cheio|mais corrido|mais puxado|mais pesado|mais ocupado|mais apertado|mais carregado|com mais coisa|com mais compromissos) {dias}
    (que|qual) dia [e que] [eu] (to|estou|fico|tenho|ta|e) (mais ocupado|mais cheio|mais coisa|mais compromisso|menos tempo|mais atolado|mais corrido) {dias}
    qual [e|vai ser] o pior dia {dias}
    qual [e] o (periodo|turno|horario) (mais cheio|mais corrido|mais puxado|mais apertado) {q}
    (em que dia|que dia|quando) [e que] (a coisa aperta|eu tenho mais coisa|o bicho pega|a agenda aperta) {dias}`),
  cabe: linhas(`
    (da|daria|consigo|posso|tem como|rola|dava|da tempo|consigo tempo|sera que da|teria como|dou conta) [pra|para|de] [eu] {v} {q}
    (da|daria|consigo|tem como|rola|sera que da|posso) [pra|para|de] (encaixar|marcar|colocar|por|botar|enfiar|espremer|incluir) {umx} {q}
    (cabe|caberia|entra|encaixa|cabe ainda|ainda cabe) {umx} {q}
    (cabe|caberia|entra|encaixa) {d} (de|pra) (treino|estudo|descanso|leitura|musica|corrida) {q}
    [eu] (tenho|sobra|tem|arrumo|acho|consigo|me sobra) {d} (livre|vaga|livres|sobrando|disponivel|disponiveis|seguidas) {q}
    (sobra|tem|da|vou ter|tenho|vai dar|vai sobrar|deu) tempo (pra|para|de) {v} {q}
    {v} (cabe|encaixa|da certo|rola|entra|da tempo) {q}
    (da tempo|cabe|consigo|da) [de|pra] {v} (antes|depois) {da}
    (onde|quando|que horas|em que dia|que dia) (cabe|encaixo|da pra encaixar|consigo fazer|posso fazer|eu posso|eu consigo|da pra) {v} {q}
    da tempo de {v} entre {a} e {a}
    qual [e] o melhor (horario|dia|momento) (pra|para) {v} {q}
    (posso|consigo|da pra) {v} {q} (sem atrapalhar|sem me atrasar|sem correria|com calma)
    preciso de {d} {q} (tem|da|rola|consigo|tem como)
    {q} (da|consigo|posso|rola|tem como|da tempo|sobra tempo) [pra|de] {v}`),
  conflito: linhas(`
    (tem|tenho|ha|existe|apareceu|deu) [algum|alguma|um|uma] (conflito|choque|choque de horario|batida|sobreposicao|conflito de horario|trombada|problema de horario) [na agenda|nos horarios] {q}
    (tem|tenho|ha|existe) (alguma coisa|coisa|algo|algum compromisso) (batendo|chocando|encavalada|encavalado|embolada|trombando|coincidindo|em cima da outra|em cima de outro|atropelando) {q}
    [eu] (tem|tenho|marquei|botei|coloquei|agendei|to com|fiquei com) (duas coisas|dois compromissos|dois negocios|dois negocio|duas reunioes|dois trem|coisa|dois eventos|mais de uma coisa) ${JUNTO} {q}
    (alguma coisa|algo|algum compromisso|algum horario|uma coisa) (bate|choca|ta batendo|ta encavalado|coincide|se cruza|ta em cima|ta trombando|se atropela|embola) [com {a}|uma com a outra|com outra coisa] {q}
    (to|vou ter que estar|preciso estar|tenho que estar) em dois lugares (ao mesmo tempo|na mesma hora) {q}
    (os|meus) (horarios|compromissos) (batem|se chocam|se cruzam|estao batendo|tao encavalados|se atropelam) {q}
    {a} (bate|choca|coincide|encavala|pega|embola) com {a}
    {a} (atrapalha|atropela|cai em cima de|cai em cima da|pega o horario de) {a}
    {a} e {a} (sao|estao|cairam|ficaram) ${JUNTO}
    (me atrapalhei|me enrolei|errei) (nos horarios|e marquei duas coisas) {q}
    [eu] (me embananei|fiz confusao) (com os horarios|na agenda) {q}`),
  atrasados: linhas(`
    (o que|que|que coisas) [e que|que] (ficou|ta|eu deixei|foi ficando|tem|esta|ainda ta) ${SOBRA}
    (o que|quais coisas|que coisas) [e que|que] [eu] (nao fiz|deixei de fazer|esqueci|to devendo|ainda nao resolvi|deixei passar|nao dei conta|esqueci de fazer|larguei|nao terminei|faltei fazer)
    (tenho|tem|ha) (algum|alguma|) (atraso|pendencia|coisa atrasada|coisa pendente|coisa vencida|compromisso atrasado|coisa que passou|tarefa atrasada|coisa em aberto)
    (quais|que) (compromissos|coisas|tarefas|pendencias) (estao|tao|ficaram|sao) (atrasadas|atrasados|pendentes|em aberto|pra tras|vencidas|por fazer)
    [eu] (to|estou) (devendo|atrasado com|atrasada com|em falta com) (alguma coisa|o que|algo)
    [eu] (esqueci|esqueci de|deixei passar|perdi) (alguma coisa|algo|algum compromisso)
    (passou|venceu|escapou) (alguma coisa|algo|algum prazo)
    (me diz|mostra|quais sao|lista|cade|ver) [as] [minhas] pendencias
    (ta|esta) tudo em dia
    [eu] (to|estou) em dia [com tudo|com as coisas]
    (sobrou|ficou) (alguma coisa|coisa|algo) (pra tras|de ontem|dos outros dias|sem fazer|da semana passada)`),
  semHora: linhas(`
    (o que|quais compromissos|que coisas|quais|que tarefas) (ta|esta|estao|ficou|ficaram|ainda ta|ainda estao|tao) sem (hora|horario) [marcada|marcado|definido|definida]
    (o que) [e que] (falta|preciso|tenho que|faltou) (marcar|definir|dar|colocar|botar|por|acertar) [a|o] (hora|horario)
    (tem|tenho) (alguma coisa|compromisso|coisa|algo|tarefa) sem (hora|horario) [marcada|definido]
    (o que) (ainda|) nao tem (hora|horario) [marcado|definido]
    (o que) (falta|preciso|tenho que) (organizar|encaixar|planejar|arrumar na agenda|distribuir)
    quais (tarefas|coisas|compromissos) (estao|tao|ficaram) (soltas|soltos|sem encaixe|sem hora|esperando horario|no ar)
    (o que) (ficou|ta|esta) (solto|sem encaixe|no ar|esperando horario|esperando uma vaga)`),
  proximo: linhas(`
    (qual|o que|quando|quem) (e|vem|sera|eh) [o|a] [meu|minha] (proximo|proxima) [compromisso|coisa|evento|atividade|parada|item|tarefa|da lista]
    (o que|que) [e que|que] (vem|tenho|tem|eu faco|eu tenho|vem ai|ta vindo) (agora|a seguir|em seguida|depois daqui|depois disso|na sequencia|logo mais|daqui a pouco)
    [e] agora (o que|tenho o que|faco o que|vem o que|eu tenho o que)
    [e] agora (tem|tenho|vem) (alguma coisa|algo|o que)
    pra onde [e que] eu vou agora
    meu proximo compromisso
    [eu] (tenho|tem) (alguma coisa|algo|compromisso) (agora|daqui a pouco|ja ja|logo mais|nas proximas horas|em seguida)
    (e|) (depois|em seguida|na sequencia) (vem o que|tenho o que|o que vem|o que tem)
    qual a proxima (coisa|parada|missao) [do dia]
    (to|estou) (indo pra onde|com o que agora)`),
  quando: linhas(`
    (quando|que dia|que horas|a que horas|pra quando|em que dia|que hora) [e que|eh que|mesmo] (e|vai ser|ta marcado|ta marcada|ficou|cai|tenho|vai ter|comeca|eu tenho|sera|foi marcada) {a} [{q}]
    {a} (e|ta|vai ser|ficou|ta marcada|cai|comeca) (quando|que dia|que horas|pra quando|que horas mesmo|a que horas|em que dia|para que dia)
    {a} [{q}] (que horas|quando|a que horas|que dia|e que horas)
    qual [e] (o dia|a data|a hora|o horario|o dia e a hora) {da}
    (me lembra|me diz|me fala|lembra) (quando|que horas|que dia) (e|vai ser|tenho|ficou) {a}
    (como|como e que) (ficou|ta|esta|fica) {a} [{q}]
    (como|como e que) (ficou|ta|e|esta) (aquele negocio|aquela historia|aquela coisa|aquele compromisso|o negocio|o esquema) [{q}] [{da}|com {a}]
    (cade|e) {a} [{q}]
    (me fala|fala|detalhes|me conta|informacoes|quero saber) [mais] (sobre|{da}) [{a}]
    o que [e que] (eu sei|tem|diz a agenda|ta anotado) (sobre|{na}) [{a}]
    (preciso|queria) saber (o horario|a hora|o dia) {da}
    (abre|mostra|me mostra|ve) {a}`),
  falta: linhas(`
    (quanto|quanto tempo) falta (pra|para|ate) {a}
    (quanto|quanto tempo) falta {pra}
    falta (muito|quanto|pouco|muito tempo) {pra}
    (daqui a quanto tempo|em quanto tempo|daqui a quantos dias) (e|comeca|vai ser|tenho) {a}
    quanto tempo [eu] [ainda] (tenho|tem) ate {a}
    {a} (ta longe|ta perto|falta muito|ta chegando|ja vem|ta em cima)
    quantos dias (faltam|falta|ate|sao ate) [pra|para] {a}
    (ta chegando|ja e|ja ta na hora) {a}
    quanto falta
    falta quanto [tempo] [{pra}]`),
  onde: linhas(`
    onde [e que] (e|vai ser|fica|ta marcado|sera|vai rolar|acontece|eu tenho que ir) {a} [{q}]
    (qual|qual e|me da|me passa|cade|sabe) (o endereco|o lugar|o local) {da}
    {a} [{q}] (e|vai ser|fica) (onde|em que lugar|aonde|em qual lugar|em que rua)
    pra onde [e que] eu (vou|tenho que ir|preciso ir) {q}
    em que (lugar|rua|bairro|local) (e|fica|vai ser) {a}
    (o endereco|o local|o lugar) {da} [qual e]`),
  quem: linhas(`
    com quem [e que] (e|vai ser|eu tenho|eu marquei|vou|eu combinei) {a} [{q}]
    com quem [e que] eu (tenho|marquei|vou|encontro|falo|me encontro) [alguma coisa|compromisso] {q}
    quem [e que] (eu encontro|eu tenho que encontrar|vou ver|eu vou ver|vem|vai estar|vai) [{na}] {q}
    {a} e com quem
    quem (vai|vem|esta|participa) {na}`),
  fim: linhas(`
    (ate que horas|que horas|quando|a que horas) [e que] (vai|acaba|termina|encerra|para|eu saio|eu me livro|sai) [de|{da}] {a}
    {a} (acaba|termina|vai ate|encerra|vai) (que horas|quando|ate quando|ate que horas)
    (qual o fim|a hora do fim|o horario do fim|o termino) {da}
    (ate que horas|que horas|a que horas|quando) [e que] [eu] (acaba|termina|termino|acabo|encerra|paro|me desocupo|largo|fico livre de vez|me livro|saio do batente) [o meu dia|meu dia|o dia|tudo|o expediente] {q}
    ate que horas [eu] (to ocupado|trabalho|vou|tenho coisa|fico preso|to preso|tenho compromisso|estou ocupada|vai meu dia|vou estar ocupado) {q}
    qual [e] [o] (meu) (ultimo|ultima) (compromisso|coisa|atividade) [de|do|da] {q}
    {q} [eu] (acabo|termino|largo|fico ate|vou ate|to ocupado ate) (que horas|quando)`),
  comeco: linhas(`
    (que horas|a que horas|quando) [e que] (comeca|eu comeco|inicia|eu pego|comeca o batente|eu entro) [o meu dia|meu dia|o dia|minha agenda] {q}
    (que horas|a que horas) [e que] [eu] (tenho que|preciso|devo|vou ter que) (acordar|levantar|estar de pe|madrugar|pular da cama) {q}
    [eu] (da pra|consigo|posso|vou poder|sera que consigo) (dormir ate mais tarde|acordar tarde|dormir mais|ficar na cama|dormir um pouco mais|acordar mais tarde|enrolar na cama) {q}
    {q} [eu] (da pra|consigo|posso|vou poder) (dormir ate mais tarde|acordar tarde|dormir mais|ficar na cama|dormir um pouco mais|acordar mais tarde)
    qual [e] [o|a] [meu|minha] (primeiro|primeira) (compromisso|coisa|atividade|parada) [de|do|da] {q}
    [eu] (preciso|tenho que|vou ter que) (acordar|levantar) (cedo|que horas) {q}
    [eu] (comeco|pego|entro) cedo {q}
    a partir de que horas [eu] (tenho coisa|to ocupado|tenho compromisso) {q}
    {q} (comeca|comeco|pego|acordo|levanto) (que horas|cedo|a que horas)`),
  dura: linhas(`
    quanto tempo (dura|leva|vai durar|vou ficar|demora|vai levar) {a}
    quanto tempo [eu] (vou ficar|fico|passo) {na}
    {a} (dura|leva|demora|e|vai durar) (quanto|muito|quantas horas|quanto tempo|de quantas horas)
    qual [e] a duracao {da}
    quantas horas (de|tem|dura|sao|leva) {a}
    {a} e (rapida|longa|demorada|curta|rapidinho|demorado)
    (e|sera) (demorada|longa|rapida|demorado) {a}`),
  ultimo: linhas(`
    (quando|que dia) foi [a|o] (ultima|ultimo) [vez] [que eu fui|que teve|que eu vi|que encontrei|que fiz|de] {na}
    (quando|que dia) foi (a ultima|o ultimo) {so}
    (faz|tem|ha) (quanto tempo|muito tempo|quantos dias|uns dias) que [eu] [nao] (vou|vejo|faco|tenho|encontro|toco|treino|fui|apareco) {na}
    qual foi (o ultimo|a ultima) {so}
    desde quando [eu] nao (vou|tenho|faco|vejo) {a}
    (a|) ultima vez (de|{da}|que fui {na})
    [eu] nao (vou|vejo|faco|encontro) {a} (faz|ha|tem) (quanto tempo|muito tempo)
    quando [e que|foi que] eu (fui|vi|encontrei|fiz|estive) {na} [pela ultima vez]`),
  quantos: linhas(`
    (quantas vezes|quantas|quantos) {so} [eu] (tenho|tem|vou ter|teve|fiz|faltam|sao|marquei|tive) {q}
    quantas vezes [eu] (tenho|fui|vou|fiz|teve|treinei|encontrei|tive) {a} {q}
    (quantos|quantas) (compromissos|coisas|eventos|reunioes|tarefas|atividades) [eu] (tenho|tem|sao|marquei|faltam|vou ter) {q}
    qual [e] o (total|numero) de (compromissos|eventos|reunioes) {q}
    (tem|tenho|sao|da) quantas coisas {q}
    [eu] tenho quantos (compromissos|eventos) {q}
    (e|sao) (muitos|muitas|quantos|quantas) (compromissos|reunioes|aulas) {q}
    conta quantos (compromissos|eventos) [eu] (tenho|tem) {q}`),
  tempoCom: linhas(`
    quanto tempo [e que] [eu] (passo|gasto|gastei|passei|vou passar|reservei|dediquei|levei|coloquei|botei|vou gastar|investi) (com|em|fazendo|na|no|pra) {a} {q}
    quantas horas [de] {so} [eu] (tenho|tem|fiz|da|deu|sao|marquei|passei) {q}
    qual [e] o total de horas de {so} {q}
    {a} (toma|ocupa|consome|come|leva) quanto [tempo] [da minha semana|do meu mes|do meu tempo] {q}
    quanto (da|deu) (tudo|no total|somado) de {so} {q}
    soma as horas de {so} {q}
    quanto tempo de {so} [eu] (tenho|tive|tem|marquei) {q}
    (to|estou) (gastando|passando) (muito|quanto) tempo com {a} {q}`),
  saida: linhas(`
    (que horas|quando|a que horas|que hora) [e que] [eu|a gente] (tenho que|preciso|devo|posso|vou ter que|tenho de|e pra) (sair|pegar a estrada|partir|sair de casa|me arrumar|ir andando|deslocar|pegar o carro|ir) [{pra}]
    (que horas|a que horas|que hora) [e que] [eu] (saio|saio de casa|parto|vou|pego a estrada) [{pra}|hoje|amanha]
    [ja] (ta|esta|e|deu) [na|a] hora de (sair|ir|ir andando|me arrumar|pegar o carro|partir|correr|vazar) [{pra}]
    [eu] [ja] (tenho|preciso|devo|posso) [que] (sair|ir andando|me arrumar|correr) [agora|ja|logo]
    (to|estou|vou chegar|chego) atrasado [{pra}]
    [eu] vou (me atrasar|chegar tarde|perder a hora) [{pra}]
    qual [e] a hora (de sair|da saida|de ir) [{pra}]
    da tempo de chegar {na}
    se eu sair agora (chego|da tempo|consigo chegar|chego a tempo) [{na}]
    (saio|vou sair) (que horas|quando) {pra}`),
  ida: linhas(`
    quanto tempo (leva|demora|de viagem|de carro|de estrada|gasto|levo) [pra chegar] (ate {a}|{na})
    {a} (e|fica) (longe|perto|muito longe|distante)
    qual [e] a distancia ate {a}
    (demora|leva) (muito|quanto) [tempo] pra chegar {na}
    quanto [de] (caminho|estrada|viagem|deslocamento) (tem|e|da) ate {a}`),
  feriado: linhas(`
    (tem|e|vai ter|cai|ha) [algum] feriado {q}
    {q} (e|tem|cai) feriado
    (quando|que dia|qual) (e|cai|vai ser|sera) [o] (proximo feriado|natal|carnaval|ano novo|dia do trabalho|feriado|sao joao|dia das maes)
    quais [sao os] feriados {dias}
    quantos feriados (tem|faltam) {dias}
    {q} (e|vai ser) (dia util|dia santo|ponto facultativo|feriadao)`),
  fora: linhas(`
    (vai|sera que vai|vai fazer|ta) (chover|chovendo|fazer sol|sol|frio|calor|esfriar) {q}
    (como|qual) (ta|vai estar|e|esta) (o tempo la fora|a previsao do tempo|o clima|a temperatura|a previsao) [{q}]
    (quanto custa|quanto e|qual o preco|qual o valor|quanto sai|quanto ta) (o cafe|a saca|o dolar|{x}|{a}|a consulta|a gasolina|a passagem)
    qual [e] (o telefone|o numero|o celular|o email|o cpf|a senha|o nome|a idade|o whatsapp|a placa) (do|da|de) (claudio|dentista|joao|lia|mercado|contador|wifi|carro|vizinho)
    quem (ganhou|foi|e|inventou|canta|descobriu|matou) (o jogo|a eleicao|o presidente|o brasil|essa musica|o campeonato|luiz gonzaga|a copa)
    que horas (abre|fecha|passa|sai|chega) (o banco|a farmacia|o mercado|o onibus|a loja|o correio|o cartorio|o metro|o voo|o trem)
    (o banco|a farmacia|o mercado|o correio|a padaria|a loja) (abre|fecha|funciona|ta aberto) [que horas] [{q}]
    (qual|quais) [e|sao] (a capital|a populacao|o maior|o significado|a receita|a raiz|o resultado|o sentido) (de|do|da) (franca|brasil|mundo|bolo|cuscuz|nove|palavra saudade|jogo|loteria|vida)
    (me conta|conta) (uma piada|uma historia|uma novidade)
    (toca|bota|poe|coloca) (uma musica|um forro|luiz gonzaga|dominguinhos|o radio|um som)
    (liga|desliga|acende|apaga) (a luz|a tv|o ar|o ventilador|o som|a lampada|o wifi)
    quanto e (dois mais dois|dez vezes tres|cem dividido por quatro|vinte por cento de oitenta)
    (como|como e que) (faz|se faz|eu faco|se escreve|se diz|funciona) (bolo|cafe coado|um curriculo|obrigado em ingles|exceto|isso|a torra clara|o motor)
    por que (o ceu e azul|o cafe amarga|eu to cansado|a sanfona desafina|chove tanto)
    quantos (anos|quilos|filhos|quilometros|dias tem o ano|graus) [eu] (faco|tem|tenho|peso|sao ate recife|tem o claudio)
    qual (o melhor|a melhor) (cafe|restaurante|filme|musica|sanfona|time|praia) [do mundo|da cidade|pra comprar]
    (traduz|soletra|escreve|le) (bom dia em ingles|essa palavra|um poema|essa mensagem)
    (que musica e essa|quem ta falando|quem e voce|voce e um robo|qual seu nome|quantos anos voce tem|voce me ama)
    onde (eu deixei|ta|esta|foi parar) (a chave|o carro|meu oculos|o celular|meu documento|minha carteira)
    (o claudio|a dentista|a lia|o contador|o fornecedor) (confirmou|respondeu|ligou|mandou mensagem|pagou|gostou|ta bem|ta doente|vai casar)
    (qual foi|quanto foi|quanto ficou) (o placar|o jogo|o resultado) [do sport|do nautico|do santa]
    (o que|quais as) (noticias|novidades|manchetes) (de hoje|do dia|do brasil)
    (tem|ta tendo) (transito|engarrafamento|acidente) (na avenida|no caminho|agora|na br)
    quanto [eu] (tenho na conta|to devendo no banco|gastei esse mes|ganhei|vendi|paguei de luz)`),
  conversa: linhas(`
    (oi|ola|opa|e ai|bom dia|boa tarde|boa noite|alo|fala|salve) [tudo bem|secretario|meu amigo|beleza|agenda]
    (tudo bem|tudo bom|como vai|beleza|tudo joia|tudo certo) [com voce|contigo|ai]
    (obrigado|obrigada|valeu|muito obrigado|brigado|agradecido|show de bola|massa|legal|perfeito|otimo) [viu|demais|meu amigo|secretario]
    (ta|voce ta|esta) (ouvindo|me ouvindo|ai|funcionando|me escutando)
    (testando|teste|um dois tres|alo som|ta gravando)
    (que legal|que bom|que massa|que pena|poxa|nossa|caramba|eita|vixe maria)
    (to|estou) (cansado|feliz|com sono|com fome|triste|animado|so testando)
    (te amo|voce e demais|gostei de voce|voce e burro|que coisa chata|nao gostei)`),
};

// ---- os pedidos: nada disto é pergunta ----
const MARCA = '(marca|marca ai|anota|anota ai|agenda|bota|bota ai|poe|poe ai|coloca|registra|adiciona|inclui|lanca|cria|marque|anote|agende|coloque|reserva|separa|guarda)';
export const PEDIDOS = {
  criar: linhas(`
    ${MARCA} [pra mim] [um|uma|o|a] {xs} [{q}] [{h}]
    ${MARCA} [pra mim] {v} [{q}] [{h}]
    ${MARCA} [um|uma] {so} {q} [{h}] [{lugar}]
    ${MARCA} [um|uma] {xs} com {gente} {q} {h} [{lugar}]
    (me lembra|me lembre|lembra|nao me deixa esquecer|me avisa) (de|pra) {v} [{q}] [{h}]
    {xs} {q} {h} [{lugar}]
    {xs} {q}
    {xs} {h} [{q}]
    {xs} com {gente} [{q}] [{h}] [{lugar}]
    {so} {q} {h} [{lugar}]
    {so} com {gente} {q} {h}
    {q} {h} {xs} [{lugar}]
    {q} {xs} [{h}]
    {q} {v} [{h}]
    {v} [{q}] [{h}]
    [eu] (tenho|vou ter|a gente tem|temos) {umx} [{q}] {h} [{lugar}]
    {q} [eu] (tenho|vou ter|a gente tem) {umx} {h} [{lugar}]
    [eu] (tenho|vou ter) {so} {q} {h} [{lugar}]
    {q} (tem|tenho) {so} {h} [{lugar}]
    [eu] (preciso|tenho que|tenho de|vou|quero|devo|vou ter que|to querendo|pretendo) {v} [{q}] [{h}]
    {q} [eu] (preciso|tenho que|tenho de|vou|quero|devo|vou ter que) {v} [{h}]
    {x} (e|vai ser|ficou|ficou marcado|ta marcado|ficou pra|sera) [pra] {q} {h}
    {a} (vai ser|ficou marcada|ficou pra) {q} {h}
    [eu] (combinei|marquei|fechei|agendei|acertei|reservei) {umx} [com {gente}] {q} [{h}]
    [eu] (combinei|marquei|fiquei) de {v} [com {gente}] {q} [{h}]
    {gente} (vem|vai vir|chega|vem aqui|vai chegar|vem jantar|volta|viaja) {q} [{h}]
    {gente} (pediu|falou|mandou|quer) [pra eu|que eu] {v} [{q}]
    (nao esquecer|nao posso esquecer|lembrar) de {v} [{q}]
    (nao posso esquecer|nao esquecer) {dx} {q}
    (toda|todo) (segunda|terca|quarta|sexta|sabado|domingo|dia|mes) [{h}] {xs}
    (toda semana|todo mes|todos os dias) [eu] (tenho|vou ter|tem) {umx} [{h}]
    (a secretaria|o rapaz|a moca) {dx} (ligou|avisou|mandou mensagem) e (marcou|ficou) pra {q} {h}
    [eu] vou (viajar|sair|trabalhar|estar fora|pra praia|pro sitio|passar o dia fora) {q}
    aniversario (da lia|do davi|da minha mae|do joao) {q}
    {xs} (dura|vai durar|por|durante) {d} {q} {h}
    {xs} {q} {h} (levo|sao|gasto|da) {d} (ate la|pra chegar|de carro|de estrada)
    (vai ter|tem) {xs} [{lugar}] {q} {h}
    {q} (chega|vence|sai|entrega) (a encomenda|o boleto|a conta de luz|o resultado|o pedido|a fatura)
    (deixa|fica) (marcado|anotado|combinado) {xs} {q} [{h}]
    (entao|bom|olha|e) {q} [eu] (tenho|vou ter|vou) {umx} {h}
    {xs}
    um {xs} novo
    (prazo|entrega|vencimento) (do projeto|do trabalho|da fatura) {q}`),
  ordem: linhas(`
    (cancela|desmarca|apaga|tira|remove|exclui|cancelar|desmarcar|apagar|tirar) {a} [{q}]
    (passa|muda|joga|adia|remarca|empurra|transfere|antecipa|adianta|mudar|passar|adiar) {a} (pra|para) {q} [{h}]
    [eu] nao (vou|quero) mais [ir] {na} [{q}]
    {a} (foi cancelada|foi adiada|caiu|nao vai ter|nao vai rolar|mudou pra {q}|passou pra {q}|ficou pra {q})
    (cancela|apaga|desfaz|desmarca) (isso|tudo|o que eu marquei|o ultimo)
    [eu] ja (fiz|paguei|mandei|entreguei|resolvi|liguei|comprei|fui) {a}
    (risca|bota|coloca|tira|acrescenta) (arroz|pao|leite|cafe|filtro) (na|da) lista [do mercado]
    (cria|faz|abre|apaga) (uma|a) lista (do mercado|de compras|da feira|nova)
    (muda|troca) (o nome|o lugar|a hora|o horario|a duracao) {da} (pra|para) (outro|{lugar}|{h})`),
};
// O que se diz antes e depois, e não muda o que se quer
export const ANTES_DE = '||||||||e|e|ah|oi|olha|rapaz|ei|bom|entao|me diz|me diz ai|me fala|fala pra mim|oxente|vixe|opa|eita|deixa eu ver|so pra saber|por favor|queria saber|eu queria saber|voce sabe|sabe me dizer|me ajuda aqui|secretario|agenda|vem ca|ei meu amigo|mano|po|tipo|assim|e outra coisa|agora|so uma coisa|peraí|e ai|hum|e e|ta|gente|me tira uma duvida|uma pergunta|sera que'.split('|');
export const DEPOIS_DE = '||||||||||por favor|hein|ne|visse|viu|mesmo|ai|pra mim|por gentileza|hem|e|tu sabe|meu amigo|rapaz|por acaso|voce sabe|me diz|ou nao|e isso|agora|gente|nao e|ein'.split('|');
// A agenda de mentira que diz o que é "um da agenda" na hora de treinar
export const AGENDA = ['Consulta com a dentista', 'Aula de acordeão', 'Ensaio do trio', 'Reunião com Cláudio', 'Feira de cafés', 'Degustação com clientes', 'Torra do Catuaí', 'Academia', 'Entregar café', 'Forró no Clube das Flores', 'Apresentação no Mercado', 'Consulta com a dermatologista', 'Ligar para o contador', 'Reunião com fornecedor']
  .map((titulo, i) => ({ id: 'a' + i, titulo, data: '2026-12-' + String(16 + (i % 9)).padStart(2, '0'), hora: String(8 + (i % 11)).padStart(2, '0') + ':00', fim: String(9 + (i % 11)).padStart(2, '0') + ':00', cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: i + 1 }));
