# O assistente de voz

Como o secretário ouve, entende, pergunta e marca. Refeito em 23/12/2026 (v29); em 24/12/2026 entraram as perguntas, as repetições e os
vários dias numa frase (v32), e as perguntas sobre o tempo (v36). Em 25/12/2026 (v38), a pergunta passou a ser lida pelo sentido, a conversa ganhou
memória, e o caminho, a folga, a duração e o aviso passaram a caber na frase. Em 26/12/2026 (v42), o lugar, a duração, a anotação, o nome e a
categoria do que já está na agenda passaram a mudar falando, e (v43) dá para passar um compromisso sem dizer tudo: ele pergunta só o que falta. Em 27/12/2026 (v49), aprendeu
as palavras do trabalho em petróleo e gás. Em 01/01/2027 (v50), "o ano" dito sozinho passou a ser este ano, com um botão para a tela dele, e a conferência ficou mais curta; no mesmo dia (v51),
ele passou a comparar dentro do ano, a entender "até março" e a dizer quantos dias estão vazios. Em 02/01/2027 (v54), aprendeu a separar o que é fora da rotina. Ler antes de mexer em qualquer coisa que envolva fala,
microfone, voz ou o jeito de escolher um título. O que está em "Não pode voltar a acontecer" é regra, com teste.

O que se quer dele, nas palavras do pedido: apertar o microfone uma vez, explicar do próprio jeito, ouvir uma confirmação breve, responder
"pode marcar" e continuar a vida.

## O que estava errado, e por quê

Reproduzido na versão 28 antes de corrigir, com o telefone de mentira de `testes/tela/`.

| O que se via | A causa |
|---|---|
| A fala inteira virava o título | Não havia uma etapa de entender. O título era a frase menos as datas e uma lista de muletas conhecidas: tudo o que a lista não previa ficava |
| "Pode marcar sim", "tá certo" ou "exatamente" abriam outro compromisso | A resposta passava pelo mesmo caminho de um pedido novo. Só escapava o que estivesse, igualzinho, numa lista curta de respostas |
| O microfone abria de novo depois da resposta | Ao fechar, ele se reabria sozinho até 12 vezes, também quando a resposta já estava completa |
| Às vezes ele respondia a si mesmo | O microfone abria no instante em que a voz acabava e pegava o fim da própria pergunta |
| O cartão sumia enquanto se respondia | A tela da resposta era a mesma do pedido |
| Risco de marcar em dobro | Nada ligava o "sim" ao rascunho que ele confirmava: dois "sim" (voz e toque) eram dois pedidos de gravar |
| "Às 3h" virava 3 da madrugada | A hora sem período não era tratada como dúvida |
| Uma pausa cortava a fala | Queixa de 20/12: hoje o pedido espera a pausa inteira escolhida em Ajustes, sempre |

## O que ele é, e o que não é

**Não há um modelo de linguagem aqui.** A voz vira texto no serviço do navegador; do texto em diante, tudo acontece no aparelho, sem internet: regras escritas à mão e, desde a v44, um **segundo leitor**,
pequeno, que só é ouvido quando as regras não reconhecem uma pergunta ("O segundo leitor", adiante). Ele não aprende sozinho, não inventa e não conversa sobre o que não está na agenda. O que mudou na v38 foi o
tipo de regra:

| | Até a v37 | Desde a v38 |
|---|---|---|
| Como reconhece uma pergunta | Umas 40 expressões, cada uma presa ao jeito de dizer: a ordem das palavras contava | A frase é desmontada em partes (que dia, a que horas, quanto dura, perto de quê, de quem se fala) e em 26 **ideias** (livre, cheio, caber, próximo, conflito, sair…). A intenção sai do que se juntou, em qualquer ordem |
| Uma frase nova que falha | Pedia mais uma expressão | Pede uma palavra numa ideia, e vale para todas as perguntas que usam essa ideia |
| Outra palavra para a mesma coisa | Não achava | "Sanfona" acha a aula de acordeão, "torrei" acha a torra (`FAMILIAS`, `raizDita`). São 20 e poucas famílias, escritas à mão |
| Palavra que ele não conhece | Ia parar no título de um compromisso | Trava a resposta: toda palavra tem de estar explicada. Sobrou uma, ele diz que não sabe |
| A frase seguinte | Começava do zero | Lembra do que se falava por três minutos |

As regras antigas continuam valendo onde já acertavam: quando as duas leituras servem, a pergunta pelo sentido só ganha se explicou a frase inteira.

## O caminho de uma fala

```
microfone → texto (serviço de voz do navegador)
          → o que é isto?   pedido novo · resposta à pergunta aberta · pergunta sobre a agenda · desistência
          → rascunho        título, categoria, dia, hora, lugar, repetição, aviso, observação, e o que falta ou está em dúvida
          → próxima pergunta   o que falta · qual dos dois · "Posso marcar?"
          → voz e tela      a mesma informação, dita e escrita
          → resposta        confirma · corrige · recusa · desiste · não entendi
          → gravar          uma vez, com o número do rascunho
```

Tudo depois do texto acontece no aparelho, em `index.html`. Nenhuma parte do caminho grava
direto: só o efeito `gravar` da conversa chega a `marcar`, e ele só existe com uma confirmação.

| Parte | Onde | O que faz |
|---|---|---|
| Limpeza da fala | `normalizarFala`, no núcleo | Horas e datas por extenso, autocorreções ("quer dizer", "não, às quatro"), muletas, sotaque escrito ("pra", "tô", "oxe") |
| O pedido | `entenderPedido` | Separa ação, objeto, pessoa, lugar, motivo e explicação; monta um rascunho (ou vários) |
| Os dias e as horas | `datasPorExtenso`, `correnteDeDias`, `variosQuandos` | Um leitor só, para o que se fala e para o que se escreve na folha (`lerEscrita`, `lerCompromisso`): a mesma frase vale o mesmo nos dois |
| A repetição | `lerRepete` | Também um só para os dois. A que o app não sabe fazer ("de 8 em 8 horas") volta em `naoRepete`: ele diz "Não sei repetir…", e ela fica na observação |
| O sentido | `sentidoDaPergunta`, `partesDaPergunta`, `IDEIAS`, `FAMILIAS`, `acharPeloSentido` | O que se pergunta, seja qual for a ordem das palavras. Devolve também se é certeza (`forte`) ou palpite |
| O segundo leitor (v44) | `comPalpite`, `outroJeito`, `lerPeloModelo`, `perguntaRefeita`; `modelo/` | Só para o que as regras não reconheceram: refaz a frase como uma pergunta que elas sabem responder, ou pergunta "Qual destas?" |
| A memória | `contextoDe`, no núcleo; `contextoDaFala`, na tela | O dia, os compromissos e o assunto da última resposta, por três minutos (`VALE_O_ASSUNTO_MS`) |
| Os tempos | `temposDitos`, `comTempos`, `tempoDoMarcado`, `avisoDoMarcado` | O caminho, a folga, a duração e o aviso, ditos junto do pedido ou depois, de um compromisso que já existe |
| O resto da ficha | `mudarDoMarcado`, `comMudancas`, `corrigirMudanca` | O lugar, a duração, a anotação, o nome e a categoria de um compromisso que já existe |
| O que sai da agenda | `pedidoDeTirar`, `alvosDitos`, `noticiaDita` | "Cancelar a próxima consulta", "tira o ensaio de quinta", "cancelaram a reunião": acha qual é e pergunta |
| A pergunta | `perguntaDita`, `pedidoDePergunta`, `respostaDaPergunta` | Decide se é pergunta **antes** de procurar um compromisso nela. A resposta sai pronta do núcleo (título, linhas, nota e fala), e a tela só desenha |
| A categoria | `assuntoDe`, `ASSUNTOS` | Pelo assunto da frase, não por uma palavra solta: "tomar café com alguém" é Pessoal, "entregar café" é Torrefação; "trocar o botijão de gás" é Pessoal, "inspeção na linha de gás" é Trabalho (v49). O que a pessoa já marcou vale mais do que o palpite: corrigido uma vez, o mesmo nome vai para o lugar certo |
| A resposta | `lerResposta`, `lerRespostaDeVarios` | Lê a frase inteira: um "pode marcar, mas às quatro" é uma correção |
| O que falta | `oQueFalta`, `proximaPergunta` | Uma pergunta por vez, curta |
| A conversa | `passoDaConversa` | A máquina de estados. Sem tela, sem microfone, sem relógio: por isso dá para testar 20 mil passos em segundos |
| O microfone | `ouvirFrase`, na tela | O único do app. Abrir um fecha o que houver e espera ele dizer que acabou |
| A voz | `dizer`, na tela | Fala, espera 300 ms e só então deixa o microfone abrir. Se a voz travar, é calada antes |
| Gravar | `marcar`, na tela | O número do rascunho vira o do compromisso; confere o que ficou guardado antes de dizer "Marcado" |

Enquanto a pessoa fala, o pedido é entendido de novo a cada palavra, para mostrar o que já deu para pegar. As palavras aparecem na hora, e o
entendimento vem 80 ms depois, sem segurar a tela: num celular simulado 6 vezes mais lento que o computador do teste, com 900 compromissos, cada
palavra custa 13 ms. O que um pedaço de fala diz sobre dias e horas fica guardado (`quandoDoPedaco`), porque o mesmo pedaço volta dezenas de vezes.

## O rascunho

É a estrutura que o pedido chama de intermediária. Nada daqui vai para a agenda antes do "sim".

| Pedido | No rascunho |
|---|---|
| intencao | `tipo`: compromisso, varios, lista, mudar, desmarcar, apagar, desfazer e, nas perguntas, os da tabela mais abaixo |
| titulo, local, observacoes | `titulo`, `onde`, `nota` |
| participantes | Ficam no título ("Ligar para Ivo Moreira") ou na observação: o app não tem um campo de pessoas |
| data, hora_inicio, hora_fim, duracao | `data`, `hora`, `fim` (a duração é a conta entre os dois) |
| recorrencia, lembrete | `rep`, `aviso` |
| categoria | `cat` quando foi dita; senão, a que `assuntoDe` achar, com a certeza dela. Só a de certeza baixa é dita em voz alta, para dar a chance de corrigir. Na tela (v50), a que ele tem certeza é uma linha com "Trocar"; a que é palpite já vem com as opções abertas |
| campos_pendentes | o que `oQueFalta` devolve |
| campos_ambiguos | `ambiguo` (dois dias ditos, por exemplo); `semPeriodo` ("às sete": fica 07:00, com 19:00 a um toque); `vago` ("semana que vem") |
| prazo (v44) | "até sexta": o dia é a sexta, sem hora, e a anotação começa por "Até sexta, 18/12". É dali que o Planejar lê (`prazoDe`) e propõe antes. "Na sexta" é na sexta |
| confirmado | o estado da conversa; não é um dado do rascunho |

O que ninguém disse não é inventado: "de manhã" fica "de manhã", sem hora; um dia que não existe (31 de abril) é perguntado; um caso só não
vira repetição.

## Vários dias, e repetição

| O que se diz | O que é |
|---|---|
| "segunda, quarta e sexta às 6", "dias 14 e 20 às 10h", "amanhã às 8 e às 20" | Um compromisso para cada, independentes |
| "**toda** segunda e quarta", "às segund**as** e quart**as**", "2ª, 4ª e 6ª", "dia sim, dia não", "a cada 3 meses", "toda 1ª segunda do mês", "por 8 semanas" | Uma repetição |
| "dia 10 ou dia 12", "quinta, dia 30" quando 30 é quarta, "31/02" | Uma pergunta: qual vale? |
| "Almoço de Natal às 13h", "no fim de janeiro" | O dia é só provável: "Para qual dia?". Já "no dia de Natal" é uma data |

## O segundo leitor (v44)

Até a v43, a frase que nenhuma regra explicava virava um rascunho de compromisso: "o quão ocupado estou esta semana" propunha marcar "Quão ocupado estou". Cada jeito novo de perguntar pedia mais uma regra. Agora, quando
a leitura das regras termina num rascunho sem ordem de marcar, num "não sei" ou numa busca vazia, a frase passa por mais dois passos, nesta ordem:

1. **Dita de outro jeito** (`outroJeito`): as mesmas regras leem a frase sem o que atrapalhava: a correção no meio ("não, quer dizer…"), o chamado do começo ("homi, que horas…"), a escolha ("é de manhã ou de
   tarde?"), o dia dito na frente.
2. **O modelo** (`lerPeloModelo`): uma regressão de 29 assuntos (`dia`, `livre`, `cheio`, `cabe`, `saida`, `quando`…, mais `criar`, `ordem`, `conversa` e `fora`), com 3.600 pistas da frase. São 173 KB dentro da página, treinados
   aqui (`modelo/`), sem custo e sem mandar nada para fora. **Ele só escolhe o assunto.** Com o assunto, `perguntaRefeita` escreve uma pergunta que as regras já respondem, com o dia, a hora e o nome que a pessoa disse, e a
   resposta sai das regras, da agenda. Ele não responde, não grava e não muda nada.

| Quando | O que acontece |
|---|---|
| Certeza alta (`CERTEZA.responde`, e `CERTEZA.pergunta` se era um rascunho) | Responde, e a tela diz como entendeu: "Entendi: Minha agenda está cheia esta semana?" |
| Em dúvida | "Qual destas?", com até duas perguntas prontas |
| Se podia ser um compromisso | Sempre com "Marcar na agenda" à mão |
| Pouca certeza | Fica a leitura das regras, como na v43 |

O que o segura:

- **As palavras da pessoa têm de continuar na pergunta refeita.** O dia tem de ser o mesmo; o nome que uma busca vazia procurava não pode sumir. Trocar "a festa da Bia" por "o que eu tenho esta semana?" é responder outra coisa.
- **Uma ordem não passa por ele**: "marca", "anota", "me avisa", "cancela" (`RE_MANDA_MARCAR`). Nem o que se vai fazer ("preciso ligar para a seguradora"), nem o que se conta ("tenho um jogo sábado", `RE_CONTA_QUE_TEM`).
- **O que a agenda não sabe continua sem resposta**: o tempo que vai fazer, um preço, um telefone, se outra pessoa está livre (`RE_DE_OUTRO`).
- No meio de uma confirmação ele não entra: ali só valem as regras.

Para treinar de novo: acrescentar frases em `modelo/frases.mjs` e rodar `node modelo/treinar.mjs` (47 s, sempre o mesmo resultado; ele escreve os pesos no `index.html`). `node modelo/treinar.mjs medir` só mede. Mudou a frase
canônica de um assunto ou `pistasDaFrase`? Treinar de novo.

## Perguntas

**Uma pergunta nunca marca nem muda nada.** Ou ela tem resposta, ou ele diz "Isso eu não sei responder", com "Marcar assim mesmo" (a mesma frase, com
`semPergunta`). Isso vale também no meio de uma confirmação: ele responde, e a pergunta "Posso marcar?" continua de pé.

| `tipo` | Exemplos |
|---|---|
| `agenda` | "o que eu fiz na semana passada?", "que horas é o primeiro amanhã?", "quantos dias faltam pro Carnaval?", "tá livre dia 30 de tarde?" |
| `agenda`, com `so` (v54) | "o que eu tenho fora da rotina?", "tem algo diferente no sábado?", "amanhã é um dia normal?", "o que se repete na segunda?" Um lado só, e na nota quantos ficaram do outro |
| `achar` | "quando é o dentista?", "qual foi o último show?", "em que lugar vai ser o ensaio?", "até que horas vai a reunião?" |
| `estado` | "paguei a conta de luz?" Diz se está feito, com "Já fiz" para marcar com um toque |
| `feriados`, `temNaLista`, `horas` | "tem feriado em janeiro?", "tem café na lista da feira?", "que horas são?" |
| `tempo` | "quantas horas de treino esta semana?", "quanto tempo livre eu tenho amanhã?" Soma por nome ou por categoria, com o botão "Ver na Rotina" |
| `saida` | "a que horas eu tenho que sair?", "que horas saio pro dentista?" Sem o tempo até lá, diz que não sabe, com "Dizer o tempo até lá" |
| `proximo` | "qual é meu próximo compromisso?", "pra onde eu vou depois daqui?" |
| `carga` | "amanhã tá tranquilo?", "tô enrolado hoje?" |
| `compara` | "qual o dia mais livre da semana?", "em que dia eu tô mais folgado?", "qual é o dia mais pesado até domingo?" |
| `cabe` | "tenho duas horas disponíveis antes do jantar?", "dá para encaixar um treino antes da aula?" Segue as horas e os dias da categoria. Se cabe, oferece marcar; marcar ainda pede o sim |
| `entre` | "quanto tempo tenho livre entre os compromissos?" |
| `conflitos` | "tenho algum conflito de horário?", "alguma coisa minha tá encavalada?" |
| `quantos` | "quantas vezes tenho academia esta semana?" |
| `atrasados` | "o que ficou para trás?", "tô devendo alguma coisa?" |
| `seSair` | "se eu sair às duas, chego a tempo?", "saindo às duas dá tempo?", "saindo às duas eu me atraso?": uma hora de sair e um desfecho já perguntam, com qualquer verbo. O "Sim" responde ao que se perguntou: em "chego atrasado?", sim é atraso. Só com o tempo até lá guardado; sem ele, diz que não sabe |
| `planejar` | "me ajuda a organizar a semana", "o que está sem horário?" Diz quantos esperam, e o botão abre o Planejar. Quem marca é a pessoa, lá |
| `naoSei` | "quanto custa a oficina?", "será que vai chover?", "a sala está livre?" |

- **Com o "?", é pergunta**, mesmo dita de um jeito que o app nunca viu. Continua pedido o que manda ("marca dentista amanhã às 15h?", "você muda a reunião
  pra sexta?"), o nome sem verbo ("dentista amanhã às 10?"), o "pode ser?" no fim e o convite ("vamos ao cinema sábado?").
- **Sem o "?"**, que o microfone quase nunca escreve, só vira resposta o que fala de um compromisso que está na agenda, sem dizer uma hora: "já passou o
  dentista". Uma afirmação continua mandando: "já paguei a conta de luz" marca como feito.
- "Posso ir ao cinema sábado às 20h?", "dá pra viajar sexta?": diz se está livre.
- "Posso marcar", "dá para marcar", "tem como marcar" + **algo**, "alguma coisa": pergunta pelos horários livres. Com um nome ("posso marcar uma reunião sexta
  às 15h?"), é um pedido, e ele confere a hora antes de marcar.
- O título traz só a resposta; a linha embaixo, de qual compromisso; a nota, só o que for novo. A voz diz tudo.
- **A hora e o nome não se perdem.** "Tenho alguma coisa amanhã às três?" responde por essa hora; "tenho encontro com a Bia?", sem Bia na agenda, diz que não achou. Mostrar o dia inteiro
  no lugar é resposta errada, e pior que não entender.
- "Meus compromissos", "próximas reuniões", "mostrar o que eu tenho sexta": pedir para ver é uma consulta, com ou sem verbo.
- **O dia que ele não conhece nunca vira hoje** (v44). "O que eu tenho no dia das crianças?" respondia por hoje, e "almoço no dia das mães ao meio-dia" propunha hoje às 12:00. As datas com nome estão em `DIAS_DITOS` (mães, pais,
  namorados, crianças, mulher, professores…); de um "dia do meu aniversário" ele diz "Não sei quando é", e para marcar pergunta o dia (`RE_DIA_DE`).
- "Na sexta daqui a duas semanas", "no fim de semana daqui a três semanas", "no outro fim de semana": o dia que cai mais perto de hoje mais tantas semanas. Até a v43 eram dois dias na mesma frase, e ele respondia por hoje.
- **"O que falta do trabalho hoje?" responde só por ele** (v49), como "o que tem do trabalho hoje?". Antes o assunto se perdia, em qualquer categoria, e vinha o dia inteiro. "O que falta do dia", "da tarde" ou "da lista" continua sendo o dia, a tarde e a
  lista (`temDoAssunto`).
- "Tenho trabalho amanhã?" pergunta pela agenda; o feriado é o "dia do trabalho" (`feriadoDito`).
- **"Fora da rotina" nunca é deixado de lado** (v54, `perguntaDaRotina`). Até a v53 ele respondia só ao resto da frase, e quem pedia o que foge da rotina recebia a semana inteira, com ela junto. Agora esse pedaço sai da frase, e o que
  sobra é lido como qualquer pergunta: quando, a que horas, de que categoria, com que nome. Se sobra uma palavra sem explicação, ele diz que não sabe.
- A rotina é a mesma das telas (`daRotina`): o que se repete toda semana ou mais, sem fim ou por mais de um mês. Sem ninguém dizer quando, o que foge dela é procurado nos próximos 30 dias, e ela, em 7, onde já cabe inteira. A nota diz
  quantos ficaram do outro lado: sem isso, um dia cheio de rotina pareceria vazio.
- "Diferente", "especial", "de novo" e "novidade" também servem para outra coisa, e só valem quando a frase inteira é essa pergunta. "Marca uma coisa diferente no domingo" continua um pedido; "consulta de rotina quinta às nove", uma consulta.
- "Hoje é um dia normal?" começa por sim ou por não. Sem nada que se repita na agenda, ele diz isso, e não inventa uma rotina.
- Nada fora da rotina: ele diz o que há e qual é o primeiro que vem depois. Se há algo no mesmo dia, em outro horário, é dele que fala: "o próximo é o jantar, sexta" seria mentira com um dentista hoje às 14:00.
- Depois de uma resposta o microfone não reabre sozinho: a pergunta seguinte é um toque.

### A conversa que continua

| Primeiro | Depois | Ele entende |
|---|---|---|
| "o que tenho amanhã?" | "e depois das quinze?" | amanhã, depois das 15:00 |
| "quando é a reunião com o Cláudio?" | "que horas eu tenho que sair?" | sair para essa reunião |
| "quando é a reunião com o Cláudio?" | "desmarca isso" | "Desmarcar Reunião com Cláudio?" |
| "cabe um treino sexta?" | "marca nesse horário" | o treino, na hora que ele mostrou, a confirmar |
| "quando é o próximo ensaio?" | "marca outro igual na segunda", "marca mais um na segunda" | o mesmo ensaio, com a hora e a duração dele, a confirmar |
| "o que eu tenho na sexta daqui a duas semanas?" | "marca a revisão do carro nesse dia" | a revisão, naquela sexta |
| "o que eu tenho fora da rotina?" | "e essa semana?" | fora da rotina, nos próximos 7 dias |
| "o que eu tenho fora da rotina essa semana?" | "e os da rotina?", "e o resto?", "mostra tudo" | o outro lado, ou os dois juntos, no mesmo período |

O assunto vale três minutos e some quando a pessoa começa outro: uma frase completa ("dentista terça às dez") não herda nada. Resposta que não achou nada não apaga o assunto. Fechar a folha
não apaga; fechar o app, sim: nada disso é gravado.

## O caminho, a folga, a duração e o aviso

"Dentista quinta às três, levo quarenta minutos até lá, quero chegar dez antes e me avisa quinze minutos antes de sair", numa frase só:

| Dito | Vira | Não vira |
|---|---|---|
| "são quarenta minutos até lá", "levo meia hora", "uma hora de estrada", "tenho que sair às três" | o tempo até lá (`ida`) | duração, aviso, título |
| "quero chegar dez minutos antes", "com quinze de antecedência" | a folga (`folga`, dentro de `ida`) | aviso |
| "dura cinquenta minutos", "uma hora de ensaio" | o fim | o tempo até lá |
| "me avisa quinze minutos antes" (de sair, se há caminho) | o aviso | a folga |

- Antes do sim, ele mostra e diz as quatro contas: começa, leva, sai, avisa.
- **Ele nunca calcula a distância**: não há mapa, e o tempo é sempre o que a pessoa disse.
- Do que já está na agenda: "levo vinte minutos até o dentista", "me avisa do ensaio uma hora antes". Acha qual é, mostra e pergunta. Aviso cuja hora já passou é dito.
- Um pedido completo com outro na mesa é **outro** compromisso, e não uma correção.

## Mudar e desmarcar

| O que se diz | O que acontece |
|---|---|
| "muda o dentista", sem dizer para quando | "Para quando?" Até a v37, virava um compromisso chamado "Muda o dentista" |
| "cancelar a próxima consulta", "tira o ensaio da agenda", "não vou mais na reunião de amanhã", "limpa as reuniões da semana" | "Desmarcar…?" Mais de um, ele lista. Nada sai sem o sim |
| "cancelaram a reunião com o fornecedor", "o show caiu" | Uma notícia também pergunta: "Desmarcar…?" |
| "cancelar a assinatura", "limpar a casa sábado" | São tarefas: marca |
| "me lembra todo dia de tomar o remédio" | A repetição vale também dita antes |
| "bloqueia uma hora amanhã a partir das dez" | "Reservado", das 10 às 11, a confirmar |
| "muda a reunião pras 11", "joga o café pras cinco", "atrasa o ensaio meia hora" | Muda o que está na agenda, depois do sim |
| "o dentista não é mais quinta, é sexta", "a reunião vai ser às 16h", "a Ana pediu pra passar o café pras 17" | Contar também muda, se ele está na agenda e não houver dúvida de qual é |
| "das 10 pras 11" | Mudando, de uma hora para a outra, e o das 10 é que muda; marcando, começo e fim |
| "muda o balé pras 11", sem balé na agenda | Marca o balé, na hora nova |
| "apaga o balé", "adia o balé", sem balé na agenda | "Não achei", com "Marcar assim mesmo". Com o dia ou a hora ("apaga a luz do quintal às 22"), é uma tarefa |
| "cancela tudo de amanhã", "apagar tudo da agenda" | Diz que de uma vez não sabe e mostra o que há. Passar tudo de um dia para outro ele sabe |

"As" antes de um número pode ser hora ou quantidade: "pegar **as duas caixas**" são duas caixas; "dentista **às duas**" é hora (`saoQuantas`).

"Desfaz", "volta como estava" ou "me enganei, desfaz" voltam a última mudança, feita em qualquer tela; "refaz" a traz de volta. "Desfazer a mala" e "refazer o
orçamento do Beto" continuam compromissos.

### O resto da ficha

| O que se diz | O que muda |
|---|---|
| "muda o lugar do dentista para a clínica nova", "a reunião agora é na sala 306", "a reunião virou online", "tira o lugar da feira" | O lugar |
| "a reunião vai durar duas horas", "estica o dentista até meio-dia", "acrescenta meia hora na prova" | A duração |
| "anota no ensaio que é pra levar a zabumba", "troca a anotação da consulta por levar o exame", "apaga a anotação do ensaio" | A anotação. Anotar soma ao que havia; trocar troca |
| "muda o nome da reunião para planejamento", "passa a feira para a categoria pessoal" | O nome, a categoria |
| "muda o ensaio para domingo às seis na casa verde e anota que é pra levar o cabo" | Tudo de uma vez, numa pergunta só |
| Logo depois de "quando é o ensaio?": "vai ser na casa verde" | O ensaio de que se falava |

- Ele sempre pergunta antes, mostra o que era, e um "Desfazer" volta tudo. Muda só o que foi dito.
- Faltou o valor ("muda o lugar do dentista")? Ele pergunta só isso. "Não sei" não é um lugar: volta sem mudar nada.
- Quem só conta como é ("o ensaio vai ser na casa verde") pode estar falando de outro: ao lado do sim vem "É outra coisa", que segue como um pedido novo.
- Mudar o lugar não mexe no tempo até lá, e ele diz isso. Se já se foi àquele lugar, propõe o tempo da última vez.
- **Numa pergunta que muda, passa ou apaga, recusar nunca é um sim**: "deixa assim", "não precisa mudar", "não apaga não" deixam tudo como está.

### Para que dia, e a que hora

- "Sexta", sozinho, é a primeira a partir de hoje, menos em três casos, em que conta a partir do compromisso: se é para adiar, porque não se adia para antes; se de hoje daria
  amanhã, que ninguém chama de "sexta"; e se ele está a mais de uma semana. "Essa sexta", "sexta que vem" e "sexta, dia 8" contam sempre de hoje. O dia é dito por inteiro antes do sim.
- "Às oito", ou "às 8h", para o que já é à noite continua à noite. "Da manhã" e "às 08h" dizem o contrário.
- "Muda o ensaio para 20 horas" é às 20:00. "Atrasa o ensaio duas horas" soma.

### Os pedaços do ano (v45)

`pedacoDoAno` é o único que lê um período: serve à pergunta, ao pedido de marcar, à série e a quem passa. `testes/virada.test.mjs` cruza os três jeitos de dizer a mesma data.

| O que se diz | O que é |
|---|---|
| "na segunda quinzena de janeiro", "no último fim de semana do mês", "nos primeiros dez dias de fevereiro", "no primeiro semestre" | O pedaço, com as datas à vista |
| "no ano que vem", "em 2027", "em março do ano que vem" | O ano dito logo depois do mês é do mês |
| "mostra o ano", "como está o meu ano?", "o ano tá cheio?", "mostra 2028" (v50) | Dito sozinho, é este ano, ou o que foi dito (`comOPeriodoDito`), também com "por favor" e "pra mim", e a resposta traz "Ver o ano". Só quando a frase inteira é sobre ele: "planejar o ano" e "mostrar o ano do carro para o mecânico" são nomes |
| "qual o dia mais cheio do ano?", "qual o mês mais livre do semestre?" (v51) | Quando se compara dia, semana ou mês, "do ano" é este ano. Sozinho continua a ser de um nome: "as contas do ano" |
| "até março", "até a semana que vem", "no resto do ano" (v51) | De hoje até o fim dele. Nunca só ele: "o que ainda tem até dezembro?" respondia "Dezembro: nada marcado" com a agenda cheia até lá |
| "na semana do carnaval", "entre o Natal e o ano novo", "depois da páscoa" | Conta da data da festa daquele ano. "Depois de" vai por um mês |
| "a terça depois do ano novo", "dois dias antes do Natal", "a última sexta de janeiro", "daqui a duas segundas" | Um dia só |
| "a partir de segunda", "do dia 10 em diante" | Dali em diante, por um mês. "A partir das dez" é hora |
| "de 10 a 20 de janeiro", "até 10 de janeiro" | São dias, e não horas |

- **Sem o ano, é o mais perto que ainda não acabou**; no passado, o último que já começou. Num pedido, um período comprido (mais de 45 dias) com menos de duas semanas pela frente é o seguinte: "no segundo semestre", dito em 26 de
  dezembro, é o do ano que vem.
- **O pedaço sai da frase antes de se ler o dia.** "Em janeiro na terça" é a primeira terça de janeiro. Sem o dia, ele pergunta, e oferece os dias do período.
- **Ao passar um compromisso**, o nome do dia sozinho conta dele ("pra sexta"); dito com mês, ordem ou festa, conta de hoje ("pra última sexta de janeiro").
- **A série começa no primeiro dia dela lá dentro, e o fim dela nunca vem antes do começo.** "Todo dia 5 até dezembro", dito no fim de dezembro, é até o próximo. Se o ano foi escrito, ele vale. Ao repetir o
  pedido em voz alta, ele diz o ano quando a data está longe: "até 31 de dezembro de 2027".
- **Nomes não são períodos**: "festa de fim de ano", "contas do ano", "IPTU de 2027", "planejar o ano que vem", "compras de Natal e ano novo" ficam no título.
- Numa pergunta sobre mais de 45 dias, com mais de oito compromissos, ele conta e diz quantos por mês, em vez de ler a lista.

### Passar sem dizer tudo

| O que se diz | O que acontece |
|---|---|
| "passa o dentista pra sexta de manhã", "joga a reunião pra mais tarde", "só depois das quatro" | O dia e a parte do dia ficam entendidos, e ele pergunta a hora, com até três horas livres à mão |
| "passa a reunião das dez pra quinta de manhã" | Ela já é de manhã: fica às dez, e ele confirma |
| "passa pra outro dia", "adia uns dias", "pra terça ou quarta", "pra janeiro" | Pergunta o dia ("Para qual dia de janeiro…?"), e a hora continua a mesma |
| "uma hora mais tarde", "dois dias depois", "na véspera" | Conta do compromisso, e não de agora |
| "pro fim de semana" | O sábado |
| "não vou conseguir ir no dentista porque o carro quebrou, passa pra sexta", "o ensaio não vai dar, joga pra sábado" | O motivo diz de qual se fala. Se ele não está na agenda, "Não achei", com "Marcar assim mesmo" |
| "não vou conseguir ir no dentista", e mais nada | "Desmarcar…?", com "Passar para outro dia" ao lado. "Não, passa pra terça" também vale |
| "surgiu um imprevisto, passa pra segunda", "remarca" | "Qual compromisso?", com os próximos à mão. Vale qualquer nome da agenda, esteja ou não entre os mostrados |

- Na pergunta da hora, "às três" é da parte do dia de que se falava: de tarde, 15:00. "Depois das nove", "às dez" é 10:00, e "às oito", 20:00.
- Um toque numa hora livre já passa, com "Desfazer". A hora falada ainda pede o sim, porque o microfone pode ter ouvido outra.
- Enquanto falta alguma coisa, nada muda. "Deixa assim", "não sei" e, no "Qual compromisso?", "nenhum" acabam a conversa.
- "Não vou mais no dentista" é desistir, e só pergunta se desmarca.
- O destino tem de ser entendido por inteiro. "Muda pra casa nova sexta" é um pedido novo.
- Duas coisas pedidas de uma vez ("compra pão, passa a reunião pra terça") não viram uma: só um motivo conhecido pode vir antes do pedido.

## Os estados

| Nome no pedido | Aqui | O que se ouve e se faz | Vai para |
|---|---|---|---|
| INATIVO | `inativo` | Microfone fechado, voz calada | `abrindo`, com um toque |
| INICIANDO_MICROFONE | `abrindo` | Pediu o microfone, espera ele abrir | `ouvindo` ou `erro` |
| ESCUTANDO_COMPROMISSO | `ouvindo`, etapa `pedido` | Ouve até a pausa inteira de Ajustes, ou o "Pronto" | `terminando`, `entendendo` |
| PROCESSANDO_FALA | `terminando` | O microfone está fechando; o último texto ainda pode chegar | `entendendo` |
| INTERPRETANDO_INTENCAO, GERANDO_COMPROMISSO, PROCESSANDO_CORRECAO | `entendendo` | Lê a frase e muda o rascunho | `falando`, `esperando`, `salvando` |
| FALANDO_COM_USUARIO | `falando` | A voz diz a pergunta; microfone fechado | `abrindo`, quando ela acaba |
| AGUARDANDO_COMPLEMENTO | `ouvindo` ou `esperando`, etapa `campo`, `escolha`, `mudar`, `qual` | Só aceita uma resposta | `entendendo` |
| AGUARDANDO_CONFIRMACAO | `ouvindo` ou `esperando`, etapa `confirmacao` | Só aceita uma resposta | `entendendo`, `salvando` |
| SALVANDO | `salvando` | Um segundo "sim" não faz nada | `concluido`, ou a pergunta de novo se não deu para guardar |
| CONCLUIDO | `concluido` | Nada abre o microfone, a não ser um toque | `inativo` |
| CANCELADO | `cancelado` | Diz "Tudo bem, não marquei nada" e acaba | `inativo` |
| ERRO | `erro` | Diz o motivo na tela, sem insistir | `abrindo`, com um toque |

- O que cada estado aceita está em `ACEITA`, uma lista só. O que não está nela é ignorado.
- Cada vez que o microfone abre ou a voz fala é um **turno**, com número. O que chega de um turno passado é jogado fora: é o que segura o
  resultado repetido e o aviso atrasado do Android.
- Silêncio na resposta: a pergunta é repetida uma vez; depois, só um toque. Sem entender três vezes: idem.
- O contexto dura até marcar, cancelar, fechar a folha ou pedir outra coisa. Não vence por tempo: a pergunta parada na tela não faz nada
  sozinha, com o microfone fechado.

## As escolhas

| Escolha | No lugar de | Por quê |
|---|---|---|
| Regras no aparelho | Um modelo de linguagem | De graça, funciona sem rede depois do texto, e nada da agenda sai. O preço está em "Os limites" |
| O reconhecimento do navegador | Gravar o áudio e mandar a um serviço | É o que o celular já tem; o app nunca guarda nem vê o áudio |
| A pausa inteira de Ajustes, sempre, no pedido | Fechar antes quando a frase parece completa | Quem para para pensar ia ser cortado. O preço: no Android pode haver um bipe a mais no meio do pedido |
| Resposta fecha logo (0,9 s depois de um "sim", 1,4 s no resto) | A mesma pausa do pedido | Uma resposta é curta; esperar 3 s depois do "pode marcar" parecia travado |
| Título sem artigo: "Levar carro à oficina" | O título como foi dito | É a forma dos exemplos do pedido |
| Dúvida relevante vira pergunta; dúvida pequena vira opção na tela | Perguntar tudo | "Às sete" mostra 07:00 e oferece 19:00; perguntar sempre cansa |
| "Sexta que vem" é a próxima sexta, com o número do dia dito em voz alta | Perguntar qual | O número tira a dúvida sem gastar uma pergunta |
| Três coisas ou mais no mesmo dia viram compromissos separados | Uma lista na observação | Cada uma se risca sozinha |
| Responder em voz alta, ligado de fábrica | Desligado, como era | Sem a voz não há conversa. Desliga no alto da folha ou em Ajustes › Secretário |

## Privacidade

- **A voz vira texto fora do aparelho.** No Chrome, o reconhecimento é um serviço do Google: o áudio vai para lá e o texto volta
  ([MDN](https://developer.mozilla.org/docs/Web/API/SpeechRecognition)). O app avisa isso na primeira vez e em Ajustes. Sem internet, não ouve; dá
  para escrever, e o entendimento é o mesmo.
- Vai só o áudio do que se fala com o microfone aberto. A agenda, as listas e o histórico não vão junto.
- O microfone só abre com um toque, ou para ouvir a resposta de uma pergunta que acabou de ser feita. Fecha ao concluir, cancelar, fechar a
  folha, tocar em algo da tela ou trocar de app.
- O app não grava áudio e não guarda registro das conversas. A frase original aparece na tela, para correção, e some com a folha.
- Compromissos de saúde seguem a regra dos outros: ficam no aparelho e, se a pessoa ligou outro aparelho, viajam trancados.

## Quanto ele acerta

Relógio dos gabaritos: terça, 9/3/2027, 10:00. Um caso só conta como inteiro se tudo nele estiver certo.

**Falas que ele nunca tinha visto.** Os conjuntos 3, 4 e 5 foram escritos e medidos antes de qualquer ajuste para eles. É a melhor
estimativa do que acontece com uma fala nova.

| | Conjunto 3: v28 → v29 | Conjunto 4: v28 → v29 | Conjunto 5: v28 → v29 |
|---|---|---|---|
| Caso inteiro | 14/64 → 37/64 | 9/56 → 31/56 | 8/48 → 28/48 |
| Título | 34% → 66% | 30% → 65% | 33% → 69% |
| Dia | 84% → 90% | 81% → 93% | 74% → 92% |
| Hora | 90% → 90% | 79% → 93% | 82% → 90% |
| Categoria | 80% → 82% | 84% → 91% | 79% → 87% |
| Resposta que vira outro compromisso | 17 em 18 → nenhuma | 15 em 16 → nenhuma | 12 em 12 → nenhuma |

- **O título de uma fala nova sai como o esperado em duas de cada três vezes.** A meta de 90% não foi alcançada. Quando erra, costuma ser
  palavra a mais ou o verbo trocado; a fala inteira no título não acontece mais.
- O tamanho pesa. No conjunto 5, por fala: até 15 palavras, título certo em 12 de 14; de 16 a 28, em 9 de 14; daí para cima, em 3 de 8.
- As respostas curtas ("confirma", "deixa quieto") foram a parte mais fraca dos conjuntos 3 a 5, e por isso ganharam uma regra de pistas. Depois
  dela, 85 respostas novas, escritas antes de medir: 79 certas (93%).

**Os mesmos gabaritos hoje**, já usados para corrigir: 315 de 318 casos inteiros, 235 respostas em 235, 23 conversas em 23. Isto não mede
inteligência; serve para nada voltar atrás. Os 3 que faltam estão em `CONHECIDOS`, em `testes/voz.test.mjs`, com o motivo.

**Perguntas e repetições, na v32.** Dois conjuntos de 45 frases, escritos antes de mexer no código e medidos uma vez só, na v31 e na v32: perguntas com a
resposta esperada, 6 → 38; repetições entendidas na fala, 14 → 42. No fim da rodada, mais três, também medidos uma vez só: das 40 perguntas com verbo no meio,
viravam compromisso 30 → 2; das 20 maneiras de mudar um compromisso, mudavam mesmo 4 → 10; das 14 contas ("as duas caixas"), entendidas 0 → 14. O que essas
medidas apontaram foi corrigido depois, e as frases viraram testes.

**Perguntas sobre o tempo, na v36.** 25 frases na v35, nenhuma respondida. Com as três perguntas novas prontas, mais 36 escritas sem olhar o código e medidas uma vez só: 27 certas. O que falhou foi
corrigido depois, e as frases viraram testes.

**A pergunta pelo sentido, na v38.** Três medidas, todas feitas uma vez só e anotadas antes de corrigir qualquer coisa. Depois delas, as frases só servem para nada voltar atrás.

*1. Amostra escrita para isto.* 49 perguntas, 16 pedidos e 17 falas de conversa, escritas antes das regras, guardadas e lidas só no fim. A mesma pessoa escreveu a amostra e as regras: é uma medida
otimista.

| | v37 | v38 |
|---|---|---|
| Perguntas com a resposta certa, escritas com "?" | 20 de 49 | 36 de 49 |
| As mesmas, como o microfone entrega (sem "?" nem maiúscula) | 18 de 49 | 33 de 49 |
| Perguntas que viravam um rascunho, sem "?" | 20 | 11 |
| Pedidos com o tempo até lá | 0 de 10 | 7 de 10 |
| Falas de conversa, com o assunto da anterior | sem memória | 15 de 17 |

Os dois últimos foram conferidos um a um. A régua automática dava 5 e 13, porque o gabarito trazia artigos que o app tira do título por regra, e ela não sabia ler duas das respostas.

*2. Amostra de fora.* As frases de agenda do [MASSIVE](https://huggingface.co/datasets/mteb/amazon_massive_intent) (Amazon, CC BY 4.0), ditas a um assistente por pessoas que nunca viram o app. **Em português de
Portugal**, com nomes e coisas que não estão na agenda do teste: serve para comparar as versões, e não para prever o acerto no dia a dia. Três partes, cada uma aberta uma vez. Conta só o que a frase virou.

| Parte | O que se media | v37 | v38 |
|---|---|---|---|
| 1ª (test) | 126 perguntas: viraram rascunho | 65 | 58 |
| | 58 pedidos de apagar: viraram rascunho | 55 | 54 |
| 2ª (validation), depois de corrigir pela 1ª | 102 perguntas: viraram rascunho | 45 | 38 |
| | 47 pedidos de apagar: viraram rascunho | 43 | 15 |
| 3ª (train, linhas 5100 a 5399), depois de corrigir pela 2ª | 108 perguntas: viraram rascunho | 56 | 40 |
| | 38 pedidos de apagar: viraram rascunho | 36 | 9 |

Lidas uma a uma, das 64 perguntas respondidas na 3ª parte, 55 estavam certas, 4 pela metade e 5 erradas. **Um terço das perguntas de fora ainda vira rascunho**: nada é gravado, porque o rascunho pede o sim, mas a
pergunta fica sem resposta.

**Mudar o resto da ficha, na v42.** Três listas escritas antes de olhar o código e medidas uma vez só. Cada uma traz mudanças e também perguntas e pedidos parecidos, que não podem mudar nada.

| | Mudanças certas | O que não era para mudar |
|---|---|---|
| 1ª, na v41 | 0 de 32 | |
| 2ª, com as regras feitas pela 1ª | 26 de 36 | 8 de 8 |
| 3ª, depois de corrigir pela 2ª | 35 de 38 | 8 de 8 |

Quem escreveu as frases escreveu também as regras: é uma medida otimista. O que falhou foi corrigido depois, e as três viraram teste (`testes/voz/mudancas.json`).

**Passar sem dizer tudo, na v43.** O mesmo jeito: três listas novas, cada uma medida uma vez.

| | Destinos certos | O que não era para mudar |
|---|---|---|
| 1ª, na v42 | 1 de 28 | 9 de 9 |
| 2ª, com as regras feitas pela 1ª | 21 de 30 | 10 de 10 |
| 3ª, depois de corrigir pela 2ª | 23 de 30 | 10 de 10 |
| As respostas no meio da conversa ("de tarde", "no mesmo horário") | 22 de 28 | |

As três viraram teste (`testes/voz/passar.json`); o que ele ainda não entende está lá, em "fora", com o motivo.

**O segundo leitor, na v44.** Cada conjunto foi lido uma vez só, antes de corrigir qualquer coisa por ele. O que falhou foi corrigido depois, e as frases viraram teste (`testes/voz/palpites.mjs`): os números não valem mais como
prova de nada além de "não voltou atrás".

| Conjunto | Quem escreveu | v43 | v44 |
|---|---|---|---|
| A, 56 perguntas, antes de existir o segundo leitor | quem escreveu as regras | 39 certas | |
| B, 52 perguntas, com ele pronto | quem escreveu as regras | 39 certas | 43 certas, e 1 dúvida com a certa na frente |
| MASSIVE, 110 consultas nunca lidas (train, da linha 5400 à 5725) | gente de fora, português de Portugal | 66 respondidas | 71 respondidas |
| MASSIVE, 164 consultas nunca lidas (da linha 5725 em diante), com a v44 quase pronta | gente de fora, português de Portugal | 97 respondidas, 54 viravam rascunho | 105 respondidas, 9 dúvidas, 43 viravam rascunho |
| MASSIVE, 60 pedidos de marcar | gente de fora | 54 rascunhos | 52 rascunhos, 2 dúvidas |
| MASSIVE, outros 60 pedidos | gente de fora | 59 rascunhos | 59 rascunhos |

"Respondida" conta só o que a frase virou. Lidas uma a uma, das 8 respostas novas do último conjunto, 6 estavam certas, 1 pela metade e 1 errada. **O ganho com gente de fora é pequeno: de 59% para 64%, mais 5% em que ele pergunta. Uma
pergunta em quatro, dita por quem nunca viu o app, ainda vira rascunho.** Muitas dessas falam de coisa que a agenda não guarda (quem vai ao evento, os principais pontos da reunião).

O que esse último conjunto mostrou e foi corrigido depois de medido: "tenho um jogo sábado" virava uma dúvida, "diz me" com espaço não era lido, e "no dia de…" que ele não conhecia respondia por hoje.

**Os pedaços do ano, na v45.** Relógio em 26/12/2026. Duas amostras, cada uma escrita antes de rodar e lida uma vez só nas duas versões. Todas falam de períodos: o número vale para este assunto.

| | v44 | v45 |
|---|---|---|
| 1ª, 40 frases, com o leitor de períodos pronto | 15 certas, 6 pela metade | 33 certas, 2 pela metade |
| 2ª, 30 frases, depois de corrigir pela 1ª | 11 certas, 3 pela metade | 18 certas, 2 pela metade |

A segunda foi pior do que a primeira, e isso diz o tamanho do que falta: **fora do que já foi visto, ele acerta uma data complicada em cerca de duas de cada três vezes.** O que falhou foi corrigido depois, e as 70 viraram teste.

**A categoria Trabalho, na v49.** Três listas em 27/12/2026, com trabalho, café, forró, saúde e casa misturados. As três são da mesma mão que escreveu as regras: o número vale para esta vida, e não para outra.

| | Certas na primeira medida |
|---|---|
| 1ª, 50 frases, antes de ensinar qualquer palavra | 28 |
| 2ª, 54 frases, escritas para tentar derrubar o que já tinha sido ensinado | 45 |
| 3ª, 53 frases do dia a dia, com o que falhou na segunda já corrigido | 44 |

**De cada cinco, ele acerta quatro.** As que falham vão, na maioria, para Pessoal, e a conferência mostra a categoria antes do sim: "é do trabalho" troca. O que falhou foi corrigido depois, e as três listas viraram teste (`testes/voz/trabalho.mjs`).

**As conversas no navegador**: 75 roteiros na v38, 89 na v42, 98 na v43 e na v44, 100 na v45, 103 na v50 e 107 na v54, todos certos, entre eles os cenários A a H do pedido.

**O ano, na v50.** Listas de 01/01/2027, medidas uma vez cada, da mesma mão que fez as regras. As duas primeiras, escritas antes de olhar o código; a última, com as regras delas prontas, para achar o que ainda não cobriam.

| | Certas na primeira medida |
|---|---|
| 22 jeitos de perguntar pelo ano inteiro ("mostra o ano", "como está o meu ano?", "mostra 2028"), antes de mudar qualquer coisa | 2 |
| 11 nomes com "ano" dentro ("fechar o ano com o contador"), que têm de continuar compromissos | 11 |
| 14 dos mesmos pedidos ditos com gentileza ("mostra o ano pra mim"), já com as regras novas | 4 |

O que falhou foi corrigido depois, menos "como ficou o ano?", a que ele responde que não sabe. As listas viraram teste (`testes/voz/ano.mjs`), com os nomes parecidos que se tentou confundir.

**Comparar e contar dentro do ano, na v51.** Três listas de 01/01/2027, da mesma mão, escritas antes do conserto. As duas primeiras foram vistas falhar na v50 e ajudaram a achar as causas: o acerto delas depois não prova nada. A terceira só rodou com o conserto pronto, uma vez.

| | Na v50 | Com o conserto |
|---|---|---|
| 18 perguntas que comparam ou contam ("qual o dia mais cheio do ano?") | 11 | viraram teste |
| 16 com outras palavras ("que semana do ano tá mais vazia?", "o que ainda tem até dezembro?") | 2 | viraram teste |
| 16 nunca rodadas ("tô livre no resto do mês?", "qual o dia mais tranquilo do semestre?") | 10 | **15** |

A que faltou foi "tem muita coisa marcada até junho?": ele procurava um compromisso chamado "muita coisa", em qualquer período. Foi corrigida depois, e as três listas viraram teste. "Em que época do ano eu tenho menos compromisso?" conta entre as certas porque ele diz que não sabe.

**O que é fora da rotina, na v54.** Duas listas de 02/01/2027, da mesma mão que fez as regras, as duas escritas antes de olhar o código. A primeira foi vista falhar na v53 e serviu para achar as causas; a segunda só rodou com tudo pronto, uma vez.

| | Na v53 | Com a v54 |
|---|---|---|
| 1ª, 36 perguntas e 4 conversas ("o que foge da rotina esse mês?", "amanhã só tem o de sempre?") | 1 e nenhuma | viraram teste |
| 2ª, 32 perguntas e 3 conversas ("tira a rotina e me mostra a semana", "essa semana foge do comum?") | 1 e nenhuma | **27 e 3** |

Nenhuma das cinco que faltaram mostrou a rotina a quem pediu o contrário: em quatro ele disse que não sabia, e numa perguntou se era isso. Quatro foram corrigidas depois, e as duas listas viraram teste (`testes/voz/rotina.mjs`). A quinta, "além dos
treinos e das aulas, o que mais tem essa semana?", tira pelo nome, e isso ele não faz. Das 6.290 frases que já estavam nos testes, 1.607 têm alguma palavra que a mudança olha; comparadas com a v53, só um pedaço solto mudou de leitura ("que se repetem").

## Os limites

- História comprida com o assunto no meio: o título pode sair errado. A fala não se perde: vai para a observação.
- Não há pessoas nem lugares aprendidos. O que ajuda é o vocabulário do café, do forró e, desde a v49, do petróleo e gás, que está nas regras. O nome de um campo ou de uma base, sozinho, ele não conhece: vai para Pessoal até a primeira correção.
- "O que está atrasado no trabalho?", "como está meu trabalho hoje?", "o que ficou do trabalho?": ainda respondem por tudo, e não só por essa categoria.
- O segundo leitor conhece 29 assuntos. O que não é nenhum deles ("quem vai ao evento?", "qual o assunto da reunião?") continua virando rascunho ou "não sei", e nada é gravado sem o sim.
- "O que eu faço pra dormir melhor", "que dias irei trabalhar à noite", "há alguma coisa no meu calendário": ainda são lidas errado. Estão anotadas em `DESIGN_EVOLUTION.md`, na entrada da v44.
- Tirar pelo nome: "o que eu tenho essa semana, menos academia?" mostra justamente a academia, e "tirando a academia, o que tem amanhã?" vira uma dúvida. Só a rotina inteira se tira (v54).
- A parte do dia, num período de vários: "o que eu tenho essa semana à noite?" responde pela semana inteira. Só a pergunta da rotina já lê a noite de cada dia.
- Contar a partir de outro compromisso ("dois dias antes do ensaio"): ele não faz. "Põe uma visita depois do carnaval", sem o "pra", só anota; "pra depois do carnaval" pergunta o dia.
- "Ensaio toda sexta até o fim do mês", quando já não há sexta nele: abre o formulário, com o aviso de que acaba antes de começar.
- "Marca outra reunião com ele na segunda" perde o "com ele"; "trabalhar meio dia na sexta" perde "dia"; "visita ao sítio" vira "Visitar sítio".
- No meio de uma confirmação, "muda o dentista para as 16h" muda o que está na mesa, e não o dentista. O cartão mostra a mudança, e ele pergunta de novo.
- A agenda de outra pessoa: ele diz que não sabe.
- O tempo até um lugar é sempre o que a pessoa disse: não há mapa nem trânsito.
- Do que já está na agenda, a repetição e as fotos não mudam por voz: "o ensaio agora é toda terça" vira um pedido novo, a confirmar. E uma frase muda um compromisso só.
- Para passar, ele precisa ouvir um pedido: "passa", "muda", "adia", "joga". "Leva o dentista pra sexta" e "a oficina ligou, só tem vaga na quinta" ainda viram outra coisa, e "passa tudo de amanhã" só aceita um dia, sem a parte dele.
- Uma tarefa presa a outro compromisso ("me lembra de ligar pro contador uma hora antes da reunião") sai com o título errado.
- "Me avisa se chover", "não posso, tenho reunião às três": não há o que fazer com isso, e ele às vezes entende um pedido. Nada é gravado sem o sim.
- Apagar tudo de uma vez não se faz por voz, de propósito.
- Uma pergunta com uma palavra que ele não conhece recebe "Isso eu não sei responder", mesmo quando parece óbvia.
- O reconhecimento é do navegador. Nome próprio e nome de café podem chegar escritos errado, e o app só conserta o que está nas regras.
- No iPhone o reconhecimento depende da versão do sistema; não foi testado.
- O bipe de abertura é do Android. Uma página não consegue tirar.

### Se um dia for usar um modelo de linguagem

É o caminho para passar dos 70% de título em fala nova. Fica pronto para isso porque o modelo entraria num lugar só: propor o rascunho, que
passaria pelas mesmas regras e pela mesma confirmação. Nada foi ligado nem contratado.

| | O que se sabe (23/12/2026) |
|---|---|
| Pelo servidor da própria pessoa (Cloudflare Workers AI) | [10 mil unidades por dia de graça](https://developers.cloudflare.com/workers-ai/platform/pricing/), depois pago. O texto do pedido sairia do aparelho; [o provedor diz que não treina com ele](https://developers.cloudflare.com/workers-ai/privacy/). Precisa do sim da pessoa |
| O modelo dentro do Chrome | [Só no computador](https://developer.chrome.com/docs/ai/prompt-api.md), e sem português entre as línguas anunciadas |
| Dar palavras de contexto ao reconhecimento | [Ainda experimental](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/phrases) |

Nenhuma chave pode ir no código da página, e o modelo nunca grava: quem grava é a confirmação.

## Não pode voltar a acontecer

| Regra | Quem segura |
|---|---|
| A fala inteira nunca é o título; no máximo oito palavras | `voz.test.mjs` |
| "Pode marcar" e as 235 respostas da lista nunca criam outro compromisso | `voz.test.mjs`, `respostas.txt`; cenas A, B, E, E3 |
| Depois de concluído, só um toque abre o microfone | `conversa.test.mjs`; todas as cenas terminam conferindo |
| Um "sim" grava uma vez, com voz, toque e texto repetido ao mesmo tempo | `conversa.test.mjs`; cenas E, E2, E4 |
| Um microfone por vez, e nunca junto com a voz, nem se ela travar | `conversa.test.mjs` (20 mil passos ao acaso); cena G10 |
| "Pode marcar, mas…" mostra a correção antes de gravar | `voz.test.mjs`; cena K |
| Uma correção muda só o que foi dito | `voz.test.mjs` |
| A pausa no meio do pedido não corta nem separa | cenas A2 e Y |
| Só diz "Marcado" depois de conferir o que ficou guardado | cena W |
| "Se eu sair às…, dá tempo?" nunca vira um compromisso chamado "Dá tempo" | `sentido.test.mjs` |
| Silêncio, queda da rede e troca de app nunca marcam nada | cenas F, G1 a G8 |
| Nada é inventado: hora, dia, repetição | `voz.test.mjs` |
| Uma pergunta nunca marca nem muda nada; um pedido com "?" continua pedido | `perguntas.test.mjs`; cenas V1 a V5 |
| Mandar mudar ou apagar o que não existe não cria "Apaga o balé"; uma conta não vira hora | `mudar-falando.test.mjs`, `validacao-6.json` |
| A repetição que o app não sabe fazer é dita, nunca calada | `repete-frase.test.mjs`, `repete-mais.test.mjs` |
| Um dia só provável é perguntado, nunca vira hoje | `datas-escritas.test.mjs` |
| "Desfaz" volta uma mudança só, e o que veio depois fica | `voltar-atras.test.mjs`; `testes/tela/voltar.py` |
| A mesma pergunta tem a mesma leitura, dita de jeitos diferentes, com ou sem o "?" | `sentido.test.mjs`, `consultas.test.mjs` |
| A pergunta com uma hora responde por ela; com um nome que não existe, diz que não achou | `pedidos.test.mjs` |
| Assunto novo não herda o velho, e a conversa esfria em três minutos | `sentido.test.mjs`; cenas X1 a X8 |
| O caminho, a folga, a duração e o aviso nunca se trocam, nem entram no título | `tempos.test.mjs`, `consultas.test.mjs` |
| Tirar da agenda, dito de qualquer jeito, pergunta antes; o que não existe não vira "Apaga o balé" | `pedidos.test.mjs`, `contado.test.mjs`; cenas X9 e X10 |
| Uma frase comprida não prende a tela | `contado.test.mjs` |
| Numa pergunta que muda, passa ou apaga, recusar nunca é um sim | `alterar-falando.test.mjs`; cena S2 |
| O "não" de uma anotação não se perde: "não comer nada depois das dez" | `alterar-falando.test.mjs`; cena X22 |
| "Não sei", "tanto faz" e "tchau" nunca viram lugar, nome nem anotação | `alterar-falando.test.mjs`; cena X21 |
| Mudar uma coisa muda só ela; uma pergunta ou um pedido parecido não muda nenhuma | `alterar-falando.test.mjs`, `mudancas.json`; cenas X11 a X20 |
| Adiar nunca leva para antes, e o que é à noite não vai parar de manhã | `alterar-falando.test.mjs`; cena R4 |
| Dita a parte do dia, a hora de antes não vai junto calada: se ela não serve, ele pergunta | `passar-falando.test.mjs`; cenas R5 e R6 |
| "Mais tarde" e "outro dia" não são hoje, nem o nome de um compromisso novo | `passar-falando.test.mjs`; cenas R6 a R9 |
| "Passa pra segunda", sem dizer qual, pergunta qual | `passar-falando.test.mjs`; cenas R10 e R11 |
| "Desmarcar?", "não, passa pra terça" passa, e não cria um compromisso chamado "Passa" | `passar-falando.test.mjs`; cena R13 |
| Pedido "depois das nove", a resposta "às dez" é 10:00, e não 22:00 | `passar-falando.test.mjs` |
| Pelo sentido, só vale a palavra que abre o título: o baile não é a aula de forró | `passar-falando.test.mjs` |
| O segundo leitor nunca grava, muda nem apaga: só devolve uma pergunta ou uma dúvida; e nenhum pedido de marcar das provas vira resposta | `palpite.test.mjs` |
| Um dia que ele não conhece nunca vira hoje, nem numa pergunta nem num pedido com hora | `perguntas.test.mjs` |
| "Tenho um jogo sábado" conta um compromisso, e não é uma dúvida | `perguntas.test.mjs` |
| "Até sexta" fica escrito, e o Planejar propõe antes; "na sexta" é na sexta | `plano.test.mjs` |
| Um período nunca vira hoje, e "em janeiro na terça" nunca é a terça desta semana | `virada.test.mjs` |
| Perguntar, marcar e passar leem a mesma data | `virada.test.mjs` |
| Uma série nunca acaba antes de começar, nem começa num dia que não é dela | `virada.test.mjs`, em oito datas do ano; `conversas.py`, cena Z6 |
| Tocar num dia oferecido não passa nem marca nada sem o sim | `conversas.py`, cena R14 |
| O que é do trabalho cai em Trabalho, e o que é do café, do forró, da saúde e da casa não muda de lugar, com ou sem essa categoria na agenda | `trabalho.test.mjs`, com `voz/trabalho.mjs` |
| "Ensaio não destrutivo" não é o ensaio da banda, e "não conformidade" não perde o "não" | `trabalho.test.mjs` |
| O que se pergunta de uma categoria responde só por ela; o dia, a tarde e a lista não são categoria | `trabalho.test.mjs` |
| "O ano", dito sozinho, nunca vira hoje nem um compromisso chamado "Mostra o ano" | `ano.test.mjs`; cena Z7 |
| "Do ano" numa comparação é o ano, e "até março" começa hoje. Nunca hoje só, nem os próximos dias, nem só março | `ano.test.mjs` |
| "Muita coisa" pergunta se está cheio, e não procura esse nome | `ano.test.mjs` |
| Um dia só é dito pelo nome quando é mesmo o mais cheio ou o mais livre; os empates e os vazios são contados. Sem hora, nunca "0 min ocupados" | `ano.test.mjs` |
| No meio do ano, "este ano" diz que conta de hoje em diante e quantos já passaram | `ano.test.mjs` |
| Pedido o que é fora da rotina, ela nunca vem junto: ou ele responde só pelo que foge dela, ou diz que não sabe | `fora-da-rotina-falando.test.mjs`, com `voz/rotina.mjs`; cenas Z8 a Z11 |
| "Consulta de rotina", "sair da rotina no sábado" e "marca algo diferente no domingo" continuam compromissos; o show que se chama "Fora do comum" se acha pelo nome | `fora-da-rotina-falando.test.mjs` |
| "O próximo fora da rotina" nunca pula o que há no mesmo dia, em outro horário | `fora-da-rotina-falando.test.mjs` |
| A categoria de que ele tem certeza é uma linha; "Trocar" só mostra as outras, e nada é marcado sem o sim. A que é palpite já vem com as opções | cenas O, O2 e O3 |

Nenhuma expectativa destes arquivos se afrouxa para passar. Mudou a regra? A justificativa vai em `DESIGN_EVOLUTION.md`.

## Como testar

```
node --test testes/voz.test.mjs testes/conversa.test.mjs   as regras e a conversa
node --test testes/consultas.test.mjs testes/sentido.test.mjs testes/tempos.test.mjs testes/contado.test.mjs testes/pedidos.test.mjs   a pergunta pelo sentido, a memória, os tempos, tirar e mostrar
node --test testes/alterar-falando.test.mjs                mudar o resto da ficha, o dia e a hora de quem muda, e o "não" que nunca é um sim
node --test testes/passar-falando.test.mjs                passar para uma parte do dia, ou sem dizer tudo
node --test testes/virada.test.mjs                        os pedaços do ano, com o relógio em 26 de dezembro
node --test testes/fora-da-rotina-falando.test.mjs        o que é fora da rotina, o que é dela, e o que só tem essas palavras no nome
node --test testes/palpite.test.mjs                       o segundo leitor: o que ele responde, o que ele não toca, e que só lê
node modelo/treinar.mjs medir                              o modelo, sem gravar nada
node testes/voz/medir.mjs --detalhe                        os números, caso a caso
python testes/tela/conversas.py                            as conversas num navegador, com microfone e voz de mentira
python testes/tela/conversas.py 1/8                        só a primeira de 8 partes, para um computador ocupado
```

Para medir de verdade, escrever falas novas **antes** de olhar o código, medir uma vez, anotar, e só então corrigir. Gabarito que já
serviu para corrigir vira prova de regressão.

### No celular

O que está acima usa um telefone de mentira. Isto aqui só um aparelho prova. Leva uns 5 minutos; antes, fechar e abrir o app duas vezes e
conferir a versão em Ajustes.

1. Tocar no microfone e dizer: "Amanhã às duas da tarde eu preciso passar na torrefação para fazer três torras do Bourbon Amarelo".
   Esperar. **Certo:** ele diz o resumo e pergunta "Posso marcar?".
2. Sem tocar em nada, responder "pode marcar". **Certo:** diz "Marcado", a folha sai, o microfone não abre de novo, e há um compromisso só.
3. Outro pedido; responder "pode marcar, mas coloca às quatro". **Certo:** pergunta de novo, já com 16 horas.
4. Outro pedido; responder "deixa pra lá". **Certo:** nada marcado.
5. Começar a falar, parar uns 2 segundos no meio e continuar. **Certo:** entra tudo no mesmo pedido.
6. Outro pedido; não responder nada. **Certo:** pergunta mais uma vez e fecha o microfone.
7. Repetir o 1 com barulho em volta e com fone de ouvido sem fio.
8. Com um dentista marcado: "já passou o dentista?". **Certo:** ele responde e não marca nada. Depois: "muda o dentista pras quatro"; na pergunta, "sim".
   **Certo:** muda a hora, e continua um dentista só.

9. "O que eu tenho amanhã?"; ouvida a resposta, tocar no microfone: "e depois das três?". **Certo:** responde de amanhã, depois das 15:00, sem marcar nada.
10. "Dentista quinta às três, levo quarenta minutos até lá e me avisa quinze minutos antes de sair". **Certo:** antes de marcar, ele diz a hora de sair (14:20) e a do aviso (14:05).
11. "Cancela o dentista de quinta". **Certo:** pergunta "Desmarcar…?", e só tira depois do "sim".
12. "O que eu tenho fora da rotina?"; ouvida a resposta, tocar no microfone: "e essa semana?". **Certo:** nas duas, só vem o que não se repete toda semana, e a nota diz quantos são da rotina.

Se algo sair diferente, o que ajuda: o que foi dito, o que apareceu na tela e em que passo.

**23/12/2026, v29:** a pessoa testou no celular dela e disse que funcionou. Foram pedidos os passos 1 a 5; o 6, o 7, o 8 (que é da v32) e os
9 a 11 (da v38) e o 12 (da v54) ainda não.
