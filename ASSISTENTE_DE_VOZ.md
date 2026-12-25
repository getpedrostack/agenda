# O assistente de voz

Como o secretário ouve, entende, pergunta e marca. Refeito em 23/12/2026 (v29); em 24/12/2026 entraram as perguntas, as repetições e os
vários dias numa frase (v32), e as perguntas sobre o tempo (v36). Ler antes de mexer em qualquer coisa que envolva fala,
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

Tudo depois do texto acontece no aparelho, com regras escritas em `index.html`. Não há modelo de linguagem. Nenhuma parte do caminho grava
direto: só o efeito `gravar` da conversa chega a `marcar`, e ele só existe com uma confirmação.

| Parte | Onde | O que faz |
|---|---|---|
| Limpeza da fala | `normalizarFala`, no núcleo | Horas e datas por extenso, autocorreções ("quer dizer", "não, às quatro"), muletas, sotaque escrito ("pra", "tô", "oxe") |
| O pedido | `entenderPedido` | Separa ação, objeto, pessoa, lugar, motivo e explicação; monta um rascunho (ou vários) |
| Os dias e as horas | `datasPorExtenso`, `correnteDeDias`, `variosQuandos` | Um leitor só, para o que se fala e para o que se escreve na folha (`lerEscrita`, `lerCompromisso`): a mesma frase vale o mesmo nos dois |
| A repetição | `lerRepete` | Também um só para os dois. A que o app não sabe fazer ("de 8 em 8 horas") volta em `naoRepete`: ele diz "Não sei repetir…", e ela fica na observação |
| A pergunta | `perguntaDita`, `pedidoDePergunta`, `respostaDaPergunta` | Decide se é pergunta **antes** de procurar um compromisso nela. A resposta sai pronta do núcleo (título, linhas, nota e fala), e a tela só desenha |
| A categoria | `assuntoDe` | Pelo assunto da frase, não por uma palavra solta: "tomar café com alguém" é Pessoal, "entregar café" é Torrefação |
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
| categoria | `cat` quando foi dita; senão, a que `assuntoDe` achar, com a certeza dela. Só a de certeza baixa é dita em voz alta, para dar a chance de corrigir |
| campos_pendentes | o que `oQueFalta` devolve |
| campos_ambiguos | `ambiguo` (dois dias ditos, por exemplo); `semPeriodo` ("às sete": fica 07:00, com 19:00 a um toque); `vago` ("semana que vem") |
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

## Perguntas

**Uma pergunta nunca marca nem muda nada.** Ou ela tem resposta, ou ele diz "Isso eu não sei responder", com "Marcar assim mesmo" (a mesma frase, com
`semPergunta`). Isso vale também no meio de uma confirmação: ele responde, e a pergunta "Posso marcar?" continua de pé.

| `tipo` | Exemplos |
|---|---|
| `agenda` | "o que eu fiz na semana passada?", "que horas é o primeiro amanhã?", "quantos dias faltam pro Carnaval?", "tá livre dia 30 de tarde?" |
| `achar` | "quando é o dentista?", "qual foi o último show?", "em que lugar vai ser o ensaio?", "até que horas vai a reunião?" |
| `estado` | "paguei a conta de luz?" Diz se está feito, com "Já fiz" para marcar com um toque |
| `feriados`, `temNaLista`, `horas` | "tem feriado em janeiro?", "tem café na lista da feira?", "que horas são?" |
| `tempo` | "quantas horas de treino esta semana?", "quanto tempo livre eu tenho amanhã?" Soma por nome ou por categoria, com o botão "Ver na Rotina" |
| `saida` | "a que horas eu tenho que sair?", "que horas saio pro dentista?" Sem o tempo até lá, diz que não sabe, com "Dizer o tempo até lá" |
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

## Mudar e desmarcar

| O que se diz | O que acontece |
|---|---|
| "muda a reunião pras 11", "joga o café pras cinco", "atrasa o ensaio meia hora" | Muda o que está na agenda, depois do sim |
| "o dentista não é mais quinta, é sexta", "a reunião vai ser às 16h", "a Ana pediu pra passar o café pras 17" | Contar também muda, se ele está na agenda e não houver dúvida de qual é |
| "das 10 pras 11" | Mudando, de uma hora para a outra, e o das 10 é que muda; marcando, começo e fim |
| "muda o balé pras 11", sem balé na agenda | Marca o balé, na hora nova |
| "apaga o balé", "adia o balé", sem balé na agenda | "Não achei", com "Marcar assim mesmo". Com o dia ou a hora ("apaga a luz do quintal às 22"), é uma tarefa |
| "cancela tudo de amanhã" | Diz que de uma vez não sabe e mostra o dia. Passar tudo de um dia para outro ele sabe |

"As" antes de um número pode ser hora ou quantidade: "pegar **as duas caixas**" são duas caixas; "dentista **às duas**" é hora (`saoQuantas`).

"Desfaz", "volta como estava" ou "me enganei, desfaz" voltam a última mudança, feita em qualquer tela; "refaz" a traz de volta. "Desfazer a mala" e "refazer o
orçamento do Beto" continuam compromissos.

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

**As conversas no navegador**: 65 roteiros, todos certos, entre eles os cenários A a H do pedido.

## Os limites

- História comprida com o assunto no meio: o título pode sair errado. A fala não se perde: vai para a observação.
- Não há pessoas nem lugares aprendidos. O que ajuda é o vocabulário do café e do forró, que está nas regras.
- Mudar um compromisso que já existe ("passa o dentista para sexta, na sala 306") muda o dia e a hora; o resto da frase não é guardado.
- No meio de uma confirmação, "muda o dentista para as 16h" muda o que está na mesa, e não o dentista. O cartão mostra a mudança, e ele pergunta de novo.
- A agenda de outra pessoa: ele diz que não sabe.
- O tempo até um lugar não é entendido na fala de marcar: em "dentista às 14, 40 minutos até lá", os 40 minutos sobram no título. Por enquanto, ele se diz no formulário.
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
| Silêncio, queda da rede e troca de app nunca marcam nada | cenas F, G1 a G8 |
| Nada é inventado: hora, dia, repetição | `voz.test.mjs` |
| Uma pergunta nunca marca nem muda nada; um pedido com "?" continua pedido | `perguntas.test.mjs`; cenas V1 a V5 |
| Mandar mudar ou apagar o que não existe não cria "Apaga o balé"; uma conta não vira hora | `mudar-falando.test.mjs`, `validacao-6.json` |
| A repetição que o app não sabe fazer é dita, nunca calada | `repete-frase.test.mjs`, `repete-mais.test.mjs` |
| Um dia só provável é perguntado, nunca vira hoje | `datas-escritas.test.mjs` |
| "Desfaz" volta uma mudança só, e o que veio depois fica | `voltar-atras.test.mjs`; `testes/tela/voltar.py` |

Nenhuma expectativa destes arquivos se afrouxa para passar. Mudou a regra? A justificativa vai em `DESIGN_EVOLUTION.md`.

## Como testar

```
node --test testes/voz.test.mjs testes/conversa.test.mjs   as regras e a conversa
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

Se algo sair diferente, o que ajuda: o que foi dito, o que apareceu na tela e em que passo.

**23/12/2026, v29:** a pessoa testou no celular dela e disse que funcionou. Foram pedidos os passos 1 a 5; o 6, o 7 e o 8 (que é da v32) ainda não.
