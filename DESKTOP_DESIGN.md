# A Agenda no computador

Este arquivo guarda as decisões que só valem no computador, desde a v33. As cores, a letra, os espaços e os componentes são os de `DESIGN_SYSTEM.md`, para os
dois aparelhos; o que mudou em cada rodada, e por quê, está em `DESIGN_EVOLUTION.md`. O celular tem o seu próprio desenho e não muda por causa deste.

A ideia: **o calendário é a tela, e o resto serve a ele**. Nada se abre por cima da agenda se couber ao lado; o que se faz com uma mão no mouse
não pede formulário; o que se faz sem mouse tem tecla; e o que está escondido nunca parece livre.

## Quando é computador

`mqMesa` (no script) e o bloco de mesma condição (no CSS): largura de 1024 px ou mais, ou de 640 px ou mais com mouse e altura de 360 px. Uma janela
estreita no computador continua sendo computador; um tablet em pé, tocado com o dedo, continua com o desenho do celular. Um tablet deitado (1024 ou mais,
sem mouse) usa a mesa com alvos de 44 px, e o que o mouse revelaria fica à vista. Na impressão a largura é a da folha, e a tela não troca (`mesaVale`).

## A casca

| Parte | Medida | O que tem |
|---|---|---|
| Barra do alto | 56 px (`--topo`) | Coluna da esquerda, Hoje, anterior, próximo, o período, o filtro ativo; à direita, as visualizações, o campo de falar ou escrever, Criar, pesquisar, Exibição, Ajustes e a coluna do dia |
| Coluna da esquerda | 248 px (`--lado`), de 216 a 400 | O mês pequeno, as categorias com o tempo que cada uma leva no período, o caminho para a "Rotina da semana", as combinações guardadas e, na primeira vez, uma dica do que o mouse faz na grade, que fechada não volta. O aviso com "Desfazer" aparece no pé dela |
| Agenda | todo o resto | A visualização escolhida, de uma borda à outra |
| Coluna do dia | 328 px (`--resumo`), de 280 a 520 | O resumo do dia ou, ao lado da Agenda, a semana dele e o que está livre (v47); por cima, a ficha do compromisso escolhido ou "Encontrar horário" |

Os botões da barra não saem do lugar ao trocar de visualização, em nenhuma largura (`testes/tela/computador.py` mede).

**Debaixo da barra, e só quando os avisos pararam**, uma linha da largura da janela (`.parou`, v41): a frase, o porquê ao lado e o botão. Ela empurra a grade em vez de cobrir uma hora, e sai sozinha.

**O que vem a seguir** mora na barra, encostado nas visualizações, em toda janela em que cabe (até a v37, só acima de 1560 px): "Agora, até 11:00", "Em 40 min, Dentista", "Sair em 25 min". Quando falta
lugar, quem cede primeiro é o ano do período, depois a linha dele; o texto encolhe com "…" e nunca empurra um botão, nem corta a data ao lado: ela diz onde se está, e é dele encolher (v45). Na virada do ano, a data é
"Dez 2026 – jan 2027". Um clique leva ao compromisso. Só se cala
quando a coluna da direita mostra o dia de hoje, que já diz o mesmo; com o Planejar, uma busca de horário ou outro dia nela, continua (`.hoje-ao-lado`, v39).

| Janela | A esquerda | A do dia | A barra |
|---|---|---|---|
| 1500 ou mais | presa, aberta | presa, aberta | tudo escrito; o campo de escrever a partir de 1480 |
| 1200 a 1499 | presa, aberta | presa quando se abre | as visualizações por extenso a partir de 1240 |
| 1024 a 1199 | presa, aberta | por cima da agenda | as visualizações num menu |
| 640 a 1023 | por cima da agenda | por cima da agenda | as visualizações num menu |

A coluna aberta ou fechada pela pessoa fica como ela deixou; a que abre por cima é de passagem e não muda a preferência. Fechada a coluna do dia, a
ficha é um cartão ao lado do compromisso; numa linha da largura toda, embaixo ou em cima dela, sem cobrir o nome (`lugarDoCartao`).

**A largura das colunas é da pessoa** (v35). A borda entre a coluna e a agenda se arrasta (`.divisa`); com o foco nela, as setas andam 16 px, Home e End vão ao mínimo e ao
máximo, e dois cliques (ou Enter) voltam à de fábrica. Quem não arrasta tem "Largura das colunas" na Aparência. A agenda nunca fica com menos de 480 px (`AGENDA_MIN`): numa janela menor
a coluna encolhe só ali, e a largura escolhida continua guardada (`larguraDaColuna`, no núcleo). A borda só aparece na coluna que está presa ao lado da agenda.

**O que a pessoa está vendo não sai do lugar.** Marcar, mudar, apagar, desfazer, esconder uma categoria, abrir uma coluna, passar o foco do teclado pela barra dos
dias ou ir e voltar de visualização não rolam a grade; ela só anda quando o que mudou ficaria fora da vista.

## As visualizações

**Dia, 3 dias, Semana, Mês, Ano, Agenda, Listas.** Quem nunca escolheu abre na Semana; depois, onde estava. Trocar de visualização guarda o dia de referência, os
filtros e a hora do alto da grade. A Semana começa hoje (a escolha de sempre), ou no domingo ou na segunda, em "Exibição"; sem o fim de semana, ela é a semana de
trabalho, de segunda a sexta.

**O Ano entrou na v50.** Antes ele tinha sido avaliado e recusado: 365 quadrados sem nome não respondiam a nada que o Mês já não respondesse. Continua valendo como condição: ele só existe pelo que o Mês não responde. São três
perguntas: onde o ano está cheio e onde está vazio; em que meses uma categoria se concentra; que feriados emendam, e se já há algo marcado neles. O que não servir a uma delas não entra ali.

- **Dia**: com a coluna da direita fechada, a faixa do nome diz o que ela diria: quanto está marcado, quanto está livre e os atrasados, que abrem a coluna neles (v38).
- **Semana, 3 dias e Dia** são a mesma grade (`elSemanaEmHoras`), com 7, 5, 3 ou 1 coluna. O número do dia leva ao lado quanto ele já tem de compromisso, em
  letra forte quando o dia está cheio: dois terços ou mais do período de costume (`diaCheio`).
- **Mês**: seis ou cinco semanas na altura inteira, os nomes em ordem, a hora a partir de 1050 px de área. "mais N" abre o dia inteiro num menu, sem mexer na grade.
  Uma viagem é uma faixa que atravessa os dias, com o nome uma vez por semana; clicar ou arrastar vale para o dia embaixo do mouse, e só para ele.
  Um clique num dia o mostra na coluna do dia; dois, marcam nele. O dia da semana, o número e os nomes começam na mesma vertical (v50).
  Faltando lugar, a célula escreve os nomes do que foge da rotina e diz quantos são dela ("3 da rotina"), que o clique mostra como o "mais N" (v53).
- **Ano** (v50): doze meses com os números, quatro por fila, e cada dia pintado com as cores do que há nele, no tom mais forte em que o número ainda se lê. Ao lado, os feriados que ainda vêm, com os dias seguidos que dão; sem
  largura, embaixo. Parado num dia, o mouse mostra os nomes. Um clique leva o dia à coluna do dia ou, com ela fechada, abre o menu com o que há nele; dois marcam ali; o nome do mês abre o mês. As setas andam pelos dias e viram o ano.
  Com rotina na agenda, o número ao lado do mês é o do que foge dela; o mouse em cima do nome do mês diz os dois (v53).
- **Agenda**: a partir de 900 px de área, uma linha por compromisso, em colunas: horário, nome, categoria, lugar e, a partir de 1300, a anotação. O presente continua em destaque. Os números dos dias e as horas ficam no mesmo eixo (v38).
  Na coluna do horário cabem "09:30 – 10:45" e, num atrasado, "qui 31 18:00". Com o ano ("30 dez 2025"), a hora desce para a linha de baixo, e os nomes continuam todos na mesma vertical (v52).
  O que é da rotina recua nos dias que vêm e nos que passaram, e as colunas continuam as mesmas (v53).
  Embaixo do nome de cada dia, o fio das 24 horas dele (v47, `DESIGN_SYSTEM.md`): passando os olhos pela página, vê-se qual está cheio e onde está o vazio.
  **Ao lado dela, a coluna do dia não repete a lista** (v47): os nove compromissos de hoje apareciam duas vezes, lado a lado. No lugar vêm o mapa da semana, com o dia marcado, o cartão de agora e os vãos livres
  daquele dia, em que um clique marca. Um dia do mapa, ou as setas do alto da coluna, levam a Agenda até ele: sem a lista na coluna, trocar o dia só nela deixava os compromissos dele em lugar nenhum. O mapa fica logo abaixo do
  nome do dia, antes do cartão de agora, que só hoje tem: assim ele não sai de debaixo do mouse. Uma categoria escondida aparece no mapa sem cor, como "Ocupado (categoria escondida)".
- **Listas**: todas abertas, em colunas, cada uma na coluna mais curta (`repartirListas`), para riscar sem entrar em nenhuma. Riscar não muda lista nenhuma de coluna. A lista de um compromisso diz o dia dele embaixo do nome (v47), como no celular.

## A grade de horas

- De 00 a 24 h, sempre. Ao abrir, a primeira linha é a do período de costume, ou antes, se houver compromisso mais cedo ou se a hora de agora ficar de fora
  (`horaDoAlto`). As duas horas depois de agora, ou o que resta do dia, sempre cabem na primeira vista. O que fica fora dela é contado em cima e embaixo ("1 antes", "2 depois").
- O tempo é o espaço: 60 minutos têm o dobro da altura de 30, em qualquer hora e escala. A linha da hora é `--linha`; a da meia hora, `--linha-fina`.
- A altura da hora é a que põe o período de costume inteiro na janela, entre 40 e 72 px, ou uma das sete escolhas (32 a 120), por − e +, por Alt com a roda
  do mouse ou em "Exibição". A hora do meio da tela não sai do lugar.
- Um compromisso curto tem fundo de 24 px, para o nome se ler, e a **barra da esquerda com a altura do tempo de verdade**. Nos de 5 minutos ela é um ponto.
- Quem coincide fica lado a lado se dá para ler o nome (45 minutos de diferença no começo separam dois níveis); senão, por cima e recuado, em cascata
  (`disporBlocos`). Ninguém cobre o nome de ninguém: 3.000 dias sorteados, no teste.
- O que atravessa a meia-noite continua no dia seguinte, no alto dele, com o mesmo clique e o mesmo menu.
- Sem término dito, o compromisso termina em degradê, na altura de uma hora: a hora é suposição do app, e não um fim. Só passa dela se o nome precisar.
- "Sem hora" fica na faixa acima das horas. Não há compromisso "de dia inteiro" que feche 24 horas.
- **O que ocupa vários dias é uma faixa só** (v35), na mesma linha em todas as colunas, com o nome uma vez e "dia 2 de 4" no nome falado (`faixasDeVarios`). Na agenda continua sendo o que era, um
  compromisso por dia, repetido e com fim, de 2 a 31 dias: nenhum campo novo, e uma versão de antes lê sem perder nada. O dia mudado à parte sai da faixa, e os outros ficam.
- **O caminho até um lugar é uma tira pontilhada antes do bloco** (v36), da hora de sair até o começo, com "Sair às 13:20" se couber uma linha. Ela fica atrás de todos: onde outro compromisso a cobre, sobra o
  maior trecho livre (`caminhoLivre`, no núcleo); sem nenhum, o bloco diz a hora antes do lugar.

## Um compromisso, do menor ao maior

| Tamanho | O que mostra |
|---|---|
| Uma linha, estreito | o nome; a hora está na régua, na dica e no nome falado |
| Uma linha, com largura | a hora e o nome |
| Duas linhas ou mais | o horário e o nome, em quantas linhas couberem. Se o nome só cabe tomando a linha do horário, toma: **o nome vale mais do que a hora, que a régua já diz** |
| Sobrando altura | também o lugar e, com o caminho coberto por outro, a hora de sair antes dele |
| No Dia, com 640 px ou mais só dele | na metade direita (`.fatos`, v44): a categoria, a duração, a hora de sair se o caminho está coberto, o lugar e, embaixo, a anotação. Eram blocos de 1.100 px com o texto todo numa ponta |
| Mouse parado | a dica: nome inteiro, horário e duração, categoria e lugar |
| Escolhido | a ficha: tudo, com as ações |

O círculo de marcar como feito aparece com o mouse ou o foco, e fica à vista no que já passou, no que está acontecendo e no feito: 30 círculos vazios pesavam mais do que os nomes. **Ele nunca cobre
o nome** (v35): o nome quebra antes dele e, num bloco em que os dois não cabem (`.sem-circulo`), é o círculo que espera pelo mouse. F, o menu e a ficha continuam marcando.

## As cores das categorias

Pessoal é índigo; Torrefação, cobre; Forró, ameixa; Saúde, verde-água; Trabalho, petróleo claro (v49). As cinco se distinguem entre si e do cobre de "agora", do âmbar de "precisa de você" e do vermelho de "apagar".
A cor escolhida pela pessoa continua a dela: só muda quem ainda estava com a cor de fábrica de antes (`coresDeFabrica`), e muda também no celular.

Na grade, o fundo é a cor em meio tom (`corSuave`, no núcleo, um para cada um dos doze temas, com o texto em 4,5:1 ou mais em toda a paleta) e a barra é a cor cheia. O da rotina fica com o fundo e recua na barra e no nome (v53): o tempo está
tomado do mesmo jeito. O feito, o que não rolou e os dias passados voltam ao fundo neutro. O texto é sempre o do tema. Quem não distingue as cores tem o nome da categoria na dica, na ficha, na Agenda e na coluna do dia.

## Mexer na agenda

| Gesto | O que faz | Sem arrastar |
|---|---|---|
| Clique num vazio da grade | marca naquela meia hora | C, ou "Criar" |
| Arrastar num vazio | marca do começo ao fim | o começo e o fim, na folha pequena |
| Arrastar um compromisso | muda a hora e o dia; no Mês, só o dia | Shift com as setas; "Mover para", no menu |
| Ctrl e arrastar | leva uma cópia | Ctrl+D; "Duplicar" |
| Arrastar a borda de cima ou de baixo | muda o começo ou o fim | Ctrl com ↑ e ↓ |
| Arrastar da coluna do dia, ou do Planejar, para a grade | dá hora ao que não tem | "Mover para"; os horários do Planejar |
| Dois cliques | na grade e no Mês, marca; no nome do dia, abre o Dia | D |
| Botão direito | o menu do compromisso, do vazio ou do dia | Shift+F10 |
| F2 | muda o nome ali mesmo | |

Ao arrastar, a prévia mostra o horário novo, a duração e com quem coincide, e anda de 5, 10, 15 ou 30 minutos. Menos de 4 px não é arrasto. Esc desiste. Toda mudança tem
"Desfazer" e Ctrl+Z. Num compromisso que se repete, muda só o que foi tocado, e o aviso oferece "Nos próximos também" (a hora, a duração, o nome, a categoria). Mudar o dia da semana é mudar a regra, e isso é na folha; para mudar a série inteira, a partir do primeiro.

**A folha pequena** (`#folha.compacta`) é o formulário de sempre com quatro coisas à vista: nome, dia, começo e fim, categoria. "Mais opções" abre o resto no lugar, com o que já foi escrito. O nome
aceita a frase inteira ("dentista sexta 15h"), como no campo do alto e no secretário: a leitura é uma só, e o que ela entendeu aparece antes de salvar. O nome novo começa com maiúscula, como no teclado do
celular; corrigida a letra, fica como a pessoa quis.

## Teclado

T hoje, J e K avançar e voltar, N próximo, D 3 W M Y A L as visualizações (Y é o Ano), R a Rotina, P o Planejar, C criar, / pesquisar, [ e ] as colunas, ? a lista toda. No compromisso escolhido: Enter, E, F2, F, Delete, Ctrl+D, Ctrl+C, setas.
Ctrl+K abre os comandos, que também aceitam um dia ("25/12"), um tema ("tema sertão"), um compromisso, uma frase para marcar ou um pedido ("cancela a consulta de amanhã"). O pedido vai ao secretário, **por escrito e com o
microfone desligado**, e vale a mesma conversa da voz: ele mostra o que entendeu e espera o sim. Quem decide que é pedido é `entenderPedido`, o mesmo de sempre; aqui não há outra leitura.

As letras não valem num campo de texto, com uma folha aberta ou com Ctrl, Alt ou a tecla do Windows; desligam-se todas num botão, em "?". A letra dos comandos se troca ali, e as que são do navegador ou do
sistema são recusadas. Alt com as setas fica com o navegador.

O nome falado de cada botão contém o que está escrito nele e acrescenta o que se vê em volta: "Quarta, 16 de dezembro, hoje, 1 h com compromisso: ver o dia ao lado"; "Pessoal, 9 h 15 em 8 compromissos
no período".

## Filtros

A caixa de cada categoria mostra ou esconde; "só" deixa uma; "Esconder tudo" e "Mostrar tudo"; até 8 combinações com nome. **O filtro é da vista, e nunca da agenda**:

- o que está escondido vira uma faixa riscada na grade, "2 escondidos" no Mês e "Ocupado (categoria escondida)" na coluna do dia;
- horários livres, conflitos, a carga de cada dia e "Encontrar horário" olham sempre a agenda inteira;
- a barra diz "Filtro ativo · Mostrar tudo", e a impressão diz o que ficou de fora;
- a pesquisa acha o que está escondido, e abrir o achado o mostra.

## Tempo livre

A coluna do dia diz o que acontece agora e quanto falta (uma vez só, no alto dela; na lista, a hora em cobre), o que vem, os vãos de 30 minutos ou mais dentro do período de costume, o que coincide e o que ficou sem folga (menos de 15 minutos entre dois
lugares diferentes). "Encontrar horário" procura 30 minutos, 1, 2 ou 3 horas, ou outra duração, dia a dia, com ou sem fim de semana, e o que não tem hora é avisado em vez de fechar o dia. O tempo de
dois que coincidem conta uma vez, e o caminho até um lugar ocupa o dia como o próprio compromisso. O app mostra; quem muda é a pessoa: nada é remarcado sozinho.

**Planejar** (v36) toma o lugar do dia nessa mesma coluna, pelo botão do pé dela ("Planejar os 6 que esperam"), pela tecla P ou pelos comandos. Fica aberto enquanto se mexe na agenda ao lado: o que é arrastado, marcado ou
apagado ali muda a lista na hora. O botão que abre está sempre à vista e **uma vez só**: no pé da coluna do dia; com ela fechada, na da esquerda; com as duas fechadas, na faixa de hoje (v38). "Marcar os N em destaque" fica preso
no pé da coluna: com seis à espera, ele ficava fora da tela. **O horário em destaque de cada um aparece também na grade** (`.proposta`, v44), no lugar em que ficaria, tracejado na cor da categoria: escolher uma hora sem ver
o que há em volta dela era comparar dois lugares da tela de cabeça. Com o mouse ou o foco num dos dois horários da coluna, é esse que a grade mostra, aceso. Um clique marca, com o mesmo "Desfazer"; o Tab e o leitor de tela passam direto, porque os
botões da coluna já dizem tudo. O que se arrasta da coluna e se desfaz volta para ela, e a grade fica na semana em que estava. As horas, os dias e o respiro de cada categoria estão na engrenagem ao lado do nome. As regras de quem entra e de que horas são propostas estão no núcleo (`esperandoHorario`, `planoDoTempo`), com teste.

## Um computador vazio

Quem já tinha a agenda no celular e abria no computador encontrava uma grade em branco, com o caminho escondido nos Ajustes. Desde a v35, um computador sem nenhum compromisso e sem outro aparelho ligado
abre com um aviso, "Sua agenda está vazia aqui.", e o botão "Trazer a agenda do celular", que leva direto ao campo do código. Com o primeiro compromisso ou com os aparelhos ligados, o aviso não vem mais.

## O que fica guardado neste aparelho

`agenda.mesa` (`MESA_PADRAO` e `lerMesa`, no núcleo): quantos dias, por onde a semana começa, as duas colunas, densidade, altura da hora, de quanto em quanto se arrasta, período de costume, fim de semana, categorias
escondidas, combinações, atalhos, a letra dos comandos e a largura das duas colunas. É da tela de um aparelho e não vai para os outros. Um valor que não vale volta ao de costume sozinho, sem levar os vizinhos.

## De onde vieram as ideias

Lidas em dezembro de 2026, nas páginas oficiais. Nenhuma identidade foi copiada.

| Solução observada | Onde | O problema que resolve | Aqui |
|---|---|---|---|
| Barra baixa, mês pequeno e categorias à esquerda, agenda no meio, detalhe à direita | Notion Calendar | o calendário some entre botões | **Sim**, com o resumo do dia à direita quando nada está escolhido |
| Letras para ir de um lugar a outro, e um botão que as desliga | Google Agenda, Notion Calendar | o mouse vai e volta à barra | **Sim** |
| Escrever a frase e ver o que foi entendido | Fantastical | cinco campos para uma coisa só | **Já havia**; agora também na folha pequena e nos comandos |
| Combinações de calendários com nome | Fantastical, Teams | marcar e desmarcar as mesmas caixas todo dia | **Sim**, até 8 |
| Escala do tempo escolhida por quem usa | Outlook | dia cheio ilegível, dia vazio enorme | **Sim**, sete alturas e o encaixe à parte |
| Arrastar do começo ao fim marca; a borda muda a duração | Calendário da Apple, Google Agenda | abrir o formulário para mudar 15 minutos | **Sim** |
| O que não tem hora, ao lado, para levar à grade | Todoist, TickTick, Sunsama | planejar o dia pede duas telas | **Sim**, da coluna do dia e do Planejar |
| Um horário proposto para cada tarefa, que só vale aceito | Morgen, Weekfit | achar o vão, um por um | **Sim**, no Planejar: dois por tarefa, sempre livres |
| O tempo de ir ocupa o dia, e o aviso conta da saída | Fantastical, Calendário da Apple, BusyCal | "livre" às 14h, do outro lado da cidade | **Sim, sem mapa**: a pessoa diz quanto demora, e o lugar guarda. A localização não é pedida, e o destino não sai do aparelho |
| Horas da madrugada dobradas | TickTick | rolagem até o primeiro compromisso | **Não**: esconderia o que está lá. A grade abre na hora certa e conta o que ficou de fora |
| Uma janela de comandos, que ensina o atalho de cada um | Superhuman, Morgen, Akiflow | lembrar onde fica cada coisa | **Sim**, Ctrl+K |
| Menu que muda conforme o que se clica | Linear, Akiflow | muitas ações, pouco espaço | **Sim**, com o vermelho no fim |
| Quanto tempo o dia já tem | Sunsama | o dia lotado se descobre tarde | **Sim**, um número pequeno por dia e por categoria |
| Remarcar sozinho | Motion, Reclaim | encaixar tudo | **Não**: nada muda sem a pessoa |
| Horas e respiro por tipo de coisa | Reclaim | o app propõe a hora errada para a coisa certa | **Sim** (v38), dentro da própria categoria; "preferir" pesa, "nunca fora disso" limita |
| Dizer que não cabe antes do prazo | Motion | o atraso se descobre depois | **Sim** (v38), no próprio botão da proposta |
| O dia e a semana desenhados na medida do tempo, ao lado da lista | Fantastical, Timepage | a lista diz quanto, e não onde | **Sim** (v47): o fio em cada dia e o mapa na coluna |
| Pontos, fotos de contato, clima, reuniões por vídeo | vários | | **Não**: não é esta agenda |

Sistemas de desenho: a base de 4 px (Fluent 2), a coluna que se esconde e o painel que segue o que foi escolhido (Apple), a densidade em passos de 4 px que não vale para avisos (Material 3).
Não foram conferidos em página oficial: Raycast, Arc, Things 3, Figma e IBM Carbon.

## O que ficou de fora, e por quê

- **Escolher vários ao mesmo tempo**: as mudanças em grupo desta agenda já têm botão ("Trazer os 2 para hoje", "Este e os próximos"). Pede regra nova de desfazer, e nenhum uso pediu.
- **Um campo "até o dia"**: um celular numa versão de antes não o entenderia. Uma viagem é uma repetição diária com fim, e aparece como uma faixa só, na grade (v35) e no Mês (v36).
- **Cinco minutos na grade**: a linha de 15 minutos só ajudaria com a hora em 96 px ou mais; a prévia do arrasto já diz o minuto.
- **Fechar as janelas de comandos e de atalhos com o Voltar do navegador**: Esc e um clique fora fecham.

## Como conferir

`node --test testes/mesa.test.mjs` (as regras) e `python testes/tela/computador.py` (num navegador: `geometria` em tamanhos e zoom, `casca`, `mouse`, `teclado`, `filtros`, `colunas`, `varios`, `hoje` e `aolado`, a coluna ao lado da Agenda; `geometria:1/6` roda uma parte de seis), e `python testes/tela/leitura.py computador` (texto por cima de texto). Depois, **olhar**: 1366×768 e 1920×1080, num tema claro e num escuro,
nas seis visualizações, com a semana de costume e com a lotada; uma janela de 900 px; e 1366 com 200 % de zoom.
