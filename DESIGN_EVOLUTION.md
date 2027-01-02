# A evolução do desenho da Agenda

Ler antes de propor uma rodada nova: aqui está o que já foi achado, medido, mudado, tentado e largado. Como o desenho **é** hoje está em
`DESIGN_SYSTEM.md`; este arquivo diz como ele chegou aqui e por quê. Cada rodada acrescenta uma entrada no alto e não reescreve as de baixo.

O ciclo de uma rodada: auditar, escolher o que mais vale, implementar, testar, contestar (outra leitura, feita para achar erro),
reproduzir cada achado antes de corrigir, corrigir, medir de novo, documentar. Ela acaba quando não há defeito conhecido que valha a mudança;
gosto, sozinho, não abre rodada.

## Maturidade

Notas de 0 a 10. **0 a 4**: atrapalha o uso. **5 a 6**: defeito que se vê todo dia. **7**: bom, com defeitos conhecidos do dia a dia. **8**: muito
bom, com defeito só em caso raro. **9**: conferido em todos os tamanhos e extremos, sem defeito relevante conhecido. **10** fica guardado
para o que tiver prova de fora (pessoas usando, aparelhos de verdade). O que depende de uma pessoa ou de um aparelho que não dá para testar
aqui para no 8. **M**: medido. **J**: julgamento de quem olhou as imagens. A nota "antes" é a da v25, dada em 22/12/2026 com as evidências
daquela versão: as rodadas anteriores não registraram nota.

| Dimensão | | v25 | v26 | Por quê |
|---|---|---|---|---|
| Identidade visual | J | 7 | 8 | O calendário era o do Android, fora do tema; agora é do app |
| Composição visual | J | 7 | 8,5 | No computador o título pulava de lugar a cada aba (até 428 px); a semana à noite parecia vazia |
| Alinhamento | M | 7 | 9 | Títulos, círculos e setas na mesma margem em todas as telas auditadas |
| Geometria | J | 7,5 | 8,5 | Uma forma só para "escolhido"; nenhuma grade com buraco |
| Proporção | J | 7 | 8 | Pontos do mês junto do número deles; célula estreita não recebe mais nome de duas letras |
| Tipografia | J | 8 | 8,5 | Nome de opção não se confunde mais com nome de grupo; no mês, o nome desce até 3 linhas |
| Harmonia cromática | M | 8 | 9 | Nenhum texto abaixo de 4,5:1; o anel das listas passou de quase invisível a 3:1 |
| Hierarquia visual | J | 7,5 | 8,5 | "Feito" só é o botão principal quando é a hora dele; anel só no que foi escolhido |
| Iconografia | M | 9 | 9 | Já era uma família só, conferida por teste |
| Espaçamento | M | 8 | 9 | A régua já era conferida por teste; faltava a proximidade nos calendários |
| Consistência | M | 7 | 8,5 | Três calendários com as mesmas marcas; a mesma frase vale no formulário e no secretário |
| Arquitetura da informação | J | 8 | 8,5 | Buscar e Ajustes com lugar fixo no computador; a lista achada na busca é resultado, não filtro |
| Usabilidade | J | 7 | 8 | Marcar uma repetição inteira escrevendo; ver o que já há no dia antes de escolher |
| Intuitividade | J | 7,5 | 8 | A agenda vazia ensina com um exemplo; a semana diz o que está fora da vista |
| Ergonomia | M | 7,5 | 8 | Alvos de 44 px ou mais (exceções na lista de limites); faltam mãos num celular de verdade |
| Acessibilidade | M | 7 | 8 | O Mês é uma parada do Tab, e não até 42; nome falado igual ao escrito; aviso com tempo. Falta ouvir um leitor de tela |
| Responsividade | M | 8 | 8,5 | Auditada em 19 combinações de tamanho e letra. A volta completa achou quatro casos; corrigidos, a v27 fica com 9 |
| Visualização de dados | J | 6,5 | 8,5 | A grade de horas escondia compromissos sem avisar; o anel da lista não se lia |
| Desempenho | M | 8 | 8 | Perto do da v25: alguns ms a mais ao abrir o formulário e a Semana, sem ganho nesta rodada |
| Estabilidade visual | M | 9 | 9 | Quase nada se mexe ao abrir; o calendário não muda de altura ao trocar de mês |
| Prevenção de erros | J | 7 | 8,5 | "Toda quarta" escrito no formulário virava um compromisso só, calado |
| Acabamento estético | J | 7,5 | 8,5 | Os acertos de 2 px, somados |
| Maturidade do sistema | M | 8 | 9 | Tokens e regras por teste, este histórico, e um roteiro que reproduz cada defeito achado |

### O que a v31 passou a cobrar

As notas de cima medem defeito, e nenhuma mudou na quarta rodada (Responsividade segue com 9, desde a v27). Ela mediu três coisas que a tabela não
cobrava, e em que o app ia mal sem que a nota caísse. As três param no 8 pela regra de sempre: falta a prova num aparelho de verdade.

| Dimensão | | v30 | v31 | Por quê |
|---|---|---|---|---|
| Do olho à mão, no computador | M | 5 | 8 | O compromisso abria na outra ponta da tela, com a agenda apagada; agora abre ao lado dele, com a agenda viva. Abaixo de 1256 px de largura, ainda tapa a ponta das linhas |
| Abrir em qualquer rede | M | 6 | 8 | Com 5 s de demora por resposta, de 5,1 s para menos de meio segundo |
| Falha à vista | M | 4 | 8 | Avisos parados, aparelhos sem se falar e agenda sem cópia agora se mostram sozinhos, com o botão que resolve |

### O que a v32 passou a cobrar

De novo, nenhuma nota de cima mudou. A quinta rodada mediu três coisas que a tabela não cobrava. Param no 8 pela mesma regra: as frases foram escritas por
quem desenvolve, e nada disto foi visto na mão de quem usa nem numa impressora de verdade.

| Dimensão | | v31 | v32 | Por quê |
|---|---|---|---|---|
| Entender o que se escreve e se fala | M | 5 | 8 | Em 110 frases nunca vistas, de 22 para 97 certas; e o que não foi entendido é dito |
| Voltar atrás | M | 5 | 8 | O "Desfazer" tinha 8 segundos de vida, e o de uma lista levava junto o que veio depois |
| No papel | M | 2 | 8 | A Semana saía sem o nome de nenhum compromisso, e a Agenda parava na primeira página |

### O que a v33 passou a cobrar, no computador

As tabelas de cima julgam o app inteiro. Esta olha só o computador, nas dimensões pedidas pela pessoa, com a mesma rotina inventada nas duas versões. Vale a
regra de sempre: o que depende de uma mão, de um ouvido ou de um uso de verdade para no 8.

| Dimensão | | v32 | v33 | Por quê |
|---|---|---|---|---|
| Identidade | J | 7 | 8 | O mesmo cobre no presente e o mesmo petróleo no toque; as quatro áreas agora fazem parte dela |
| Composição | J | 5,5 | 8,5 | Quase metade da Agenda era vazio em 1920; três regiões, com a agenda como a maior |
| Geometria | M | 8 | 9 | Nenhum desvio entre o nome do dia, a coluna, a hora e o bloco em 27 combinações de tamanho e zoom, seis visualizações |
| Alinhamento | M | 8 | 9 | A barra não muda de lugar em sete larguras e seis visualizações |
| Tipografia | J | 8 | 8,5 | A mesma escala; o nome passa na frente da hora quando não cabem os dois |
| Cor | M | 5,5 | 8,5 | Três das quatro áreas eram marrons; nenhum texto abaixo de 4,5:1 em 20 estados, nos dois temas |
| Aproveitamento da tela | M | 5 | 8,5 | Em 1366: a Semana foi de 61 % para 76 % da janela, e o Mês, de 32 % para 76 % |
| Densidade | M | 6 | 8,5 | Em 1366, de 10,7 para 15,8 horas à vista, com o mesmo tamanho de letra |
| Hierarquia | J | 7,5 | 8,5 | Um "agora" só; o dia cheio em letra forte |
| Organização do tempo | J | 6,5 | 8,5 | De 0 a 24 h, com o que ficou fora contado; vãos, coincidências e falta de folga escritos |
| Legibilidade | M | 6,5 | 8 | Nomes cortados na Semana: em 1366, de 8 para 4; em 1024, de 21 para 10 |
| Semana | J | 7 | 8,5 | Coincidentes que se leem, áreas à vista, altura da hora escolhida por quem usa |
| Mês | M | 4,5 | 8,5 | Nomes à vista em 1366: de 49 para 65; em 1024, de nenhum para 65 |
| Planejamento | J | 4 | 8 | Encontrar horário, vãos, encaixe do que não tem hora, filtros. Falta o uso |
| Rapidez de marcar | M | 6 | 8 | De 4 cliques para um arrasto, ou uma frase |
| Edição | M | 6 | 8 | Duração, hora e dia num gesto; o nome, ali mesmo |
| Mouse | M | 5 | 8 | Arrastar, esticar, copiar, botão direito, roda. Falta a mão de alguém |
| Teclado | M | 3 | 8 | Tudo o que se arrasta tem tecla; 102 paradas do Tab na Semana, todas à vista, com nome e anel |
| Acessibilidade | M | 7,5 | 8 | Falta ouvir um leitor de tela |
| Responsividade | M | 8 | 9 | De 640 a 3840 px, e zoom de 90 % a 200 %, sem corte nem rolagem de lado |
| Desempenho | M | 8 | 8 | Igual até 1.000 compromissos; com 5.000, abrir passou de 0,33 para 0,42 s |
| Prevenção de erros | J | 7 | 8,5 | A prévia diz a hora, a duração e com quem coincide antes de soltar; menos de 4 px não move nada; o escondido nunca parece livre |
| Estabilidade | M | 8 | 9 | Em 33 de 34 ações, a grade ficou onde estava; na outra, o Tab trouxe à vista um bloco meio escondido, 19 px |
| Consistência | M | 8 | 8,5 | Uma leitura do que se escreve e uma regra de salvar, por qualquer caminho |
| Acabamento | J | 7,5 | 8,5 | |

O que se fez com as mesmas tarefas:

| Tarefa | v32 | v33 |
|---|---|---|
| Marcar quarta, das 19 às 20, no Forró | 4 cliques, e escrever | 1 arrasto e escrever; a categoria vem do nome. Ou C, uma frase e Enter |
| Mudar a duração | 4 cliques | 1 arrasto, ou Ctrl com a seta |
| Mudar de dia ou de hora | 1 arrasto | 1 arrasto, no Mês também; ou Shift com as setas |
| Achar um compromisso e vê-lo na agenda | 1 clique, escrever, 1 clique | /, escrever, Enter; e a busca volta como estava |
| Fazer tudo isso sem o mouse | não dava | dá |

### O que a v35 passou a cobrar

As dimensões pedidas pela pessoa para esta rodada, nas duas telas. "v34" é a nota da mesma pergunta, feita agora à versão de antes: onde ela difere do que uma tabela de cima dizia, é
porque esta rodada achou um defeito que estava lá. Vale a regra de sempre: o que depende de uma mão, de um ouvido, da luz do dia ou de um celular de verdade para no 8.

| Dimensão | | v34 | v35 | Por quê |
|---|---|---|---|---|
| Identidade visual | J | 8 | 8,5 | Doze climas, e os papéis são os mesmos em todos: muda a cor, e nunca o que ela diz |
| Personalidade estética | J | 7 | 8 | As cores são da pessoa. Falta ela viver com um tema por uns dias |
| Sofisticação | J | 8 | 8,5 | A barra e as colunas ganharam um plano só delas; a cor forte ficou em pouca área |
| Harmonia cromática | M | 9 | 9 | O mesmo mínimo, agora em 24 combinações em vez de 2 |
| Qualidade dos temas | M | 5 | 8 | Só havia claro e escuro. Doze, medidos na tela pronta; falta o sol na rua |
| Geometria | M | 8,5 | 9 | O círculo de concluir cobria o nome do bloco em 1280 × 720: a v33 não viu |
| Alinhamento | M | 8,5 | 9 | Em 320 px as setas da Semana saíam da tela |
| Tipografia | M | 8,5 | 8,5 | Medida contra cinco outras, e mantida. O tamanho do texto agora se escolhe |
| Hierarquia | J | 8,5 | 8,5 | Sem mudança |
| Organização | J | 8 | 8,5 | A aparência numa tela só; os números da semana numa folha à parte, longe da agenda |
| Usabilidade | J | 8 | 8 | Experimentar antes de gravar é novo; o resto é o mesmo |
| Ergonomia | M | 7,5 | 8 | O alvo do "Agora, até…" tinha 28 px, e não 44; o dedo de lado troca de semana |
| Produtividade | M | 8 | 8 | Uma viagem se lê numa faixa, e não em quatro linhas |
| Computador | M | 8,5 | 8,5 | Colunas na largura que se quiser; de 768 a 3440 px sem sobra de lado |
| Celular | M | 7,5 | 8 | Os dois defeitos de alvo e de 320 px; sete tamanhos conferidos por teste |
| Entre os aparelhos | M | 7,5 | 8 | O tema viaja se a pessoa quiser; e as cenas de dois aparelhos moram enfim no repositório |
| Inteligência temporal | M | 7,5 | 8 | Vários dias, para onde vai o tempo, e o que coincide contado certo |
| Secretário por voz | M | 8 | 8 | Auditado e não mexido: espera o retorno de quem usa |
| Acessibilidade | M | 8 | 8 | Contraste em todos os temas, nomes falados nas telas novas. Falta ouvir um leitor de tela |
| Desempenho | M | 8 | 8 | A mesma velocidade; 24 KB a mais para baixar |
| Confiabilidade | M | 8 | 8,5 | O defeito que a v33 levou ao ar tem agora um teste que o pega antes |
| Qualidade percebida | J | 7,5 | 8 | De quem olhou as imagens. Quem decide é a pessoa |

### O que a v36 passou a cobrar

As dimensões pedidas pela pessoa para esta rodada. "v35" é a nota da mesma pergunta, feita agora à versão de antes; onde o pedido junta duas que a tabela de cima separa, vale a menor. Uma prova veio de
fora: a pessoa viveu com os temas novos, escolheu um e o confirmou no celular dela. O resto do que depende de uma mão ou de um ouvido continua parando no 8.

| Dimensão | | v35 | v36 | Por quê |
|---|---|---|---|---|
| Identidade e personalidade | J | 8 | 8,5 | Nenhuma cor nem letra mudou: o que mudou é a prova. Um tema foi escolhido, na tela de verdade |
| Qualidade e sofisticação dos temas | M | 8 | 8,5 | A mesma prova, e as telas novas medidas nos doze. Falta o sol na rua |
| Harmonia cromática e Gestalt | M | 8,5 | 9 | No Mês, uma viagem eram nomes iguais em fila; agora é uma forma só. O caminho até um lugar tem a cor do que vem depois dele |
| Tipografia, geometria e alinhamento | M | 8,5 | 8,5 | As telas novas entraram na mesma régua, sem tamanho, canto nem distância novos |
| Computador | M | 8,5 | 8,5 | O Planejar ao lado da agenda, e a hora de sair na grade |
| Celular | M | 8 | 8 | Sem defeito conhecido novo; o que falta é a mão da pessoa |
| Entre os aparelhos | M | 8 | 8 | O campo novo passa por um aparelho na versão de antes sem se perder |
| Inteligência temporal | M | 8 | 8,5 | O app passou a saber o que cabe: a hora que ele oferece está livre e por vir, e o caminho conta |
| Planejamento pessoal | M | 6 | 8 | O que esperava um horário era aberto um por um. Falta a pessoa planejar uma semana de verdade |
| Secretário por voz | M | 8 | 8 | Responde o que antes não sabia. O que marca e muda não foi tocado: espera o retorno de quem usa |
| Lembretes e avisos | M | 8 | 8 | O aviso conta da hora de sair. Nenhum celular de verdade o recebeu ainda |
| Ergonomia | M | 8 | 8 | Uma lista que fugia do dedo, achada e corrigida antes de sair |
| Produtividade | M | 8 | 8,5 | 28 toques viraram 7, ou 2 |
| Desempenho | M | 8 | 8 | De 2 a 11 milésimos a mais, com 5.000 compromissos; 22 KB a mais para baixar |
| Confiabilidade | M | 8,5 | 8,5 | Uma regra mudou, de propósito e com teste: a hora que já passou não vem para hoje |
| Qualidade percebida | J | 8 | 8 | De quem olhou as imagens. Quem decide é a pessoa |

O que se fez com as mesmas tarefas, na mesma semana inventada:

| Tarefa | v35 | v36 |
|---|---|---|
| Dar horário às seis coisas que esperam | 28 toques, escolhendo entre horas fixas, sem saber quais estão livres | 7, uma a uma, só entre horas livres; ou 2, todas de uma vez |
| Horas oferecidas no formulário, nos 7 dias, que já tinham passado ou estavam ocupadas | 21 de 35 | 0 de 30 |
| Saber a que horas sair | de cabeça | no compromisso, na grade, no alto da tela, no aviso e pelo secretário |
| Ver uma viagem no Mês | o mesmo nome em cada dia | uma faixa, com o nome uma vez por semana |
| Perguntar "quantas horas de treino esta semana?" | "Isso eu não sei responder" | a resposta, e a Rotina a um toque |

### O que a v38 passou a cobrar

As dimensões pedidas pela pessoa para esta rodada. "v37" é a nota da mesma pergunta, feita agora à versão de antes; onde ela é menor do que a da tabela de cima, é porque esta rodada achou um defeito que já
estava lá. O que depende de uma mão, de um ouvido ou de um celular de verdade continua parando no 8.

| Dimensão | | v37 | v38 | Por quê |
|---|---|---|---|---|
| Entender um jeito novo de perguntar | M | 5 | 7 | Em frases de outras pessoas, 47 de 108 respondidas viraram 64. Um terço ainda vira rascunho: longe de resolvido |
| Conversa que continua | M | 3 | 8 | Cada pergunta começava do zero. O assunto agora vale por três minutos |
| Marcar com o caminho, a folga e o aviso, por voz | M | 3 | 7,5 | Nenhuma de 10 frases saía certa; na primeira medida, 7. Tudo à vista antes do sim |
| Lembretes e avisos | M | 7 | 8 | Quatro falhas na cadeia, que já estavam lá, corrigidas. O teste com a tela bloqueada chegou num celular de verdade; falta a constância, dia após dia |
| Planejamento pessoal | M | 7,5 | 8,5 | Propunha qualquer hora livre a qualquer coisa. Agora sabe de dia útil, de respiro, de prazo e do que a pessoa prefere, e diz por quê |
| Tela de hoje | M | 7,5 | 8,5 | O dia inteiro na primeira tela, onde antes cabiam 7 ou 8 dos 9 |
| Qualidade dos temas | M | 8 | 8,5 | No Scandalli e no Imperium o que está acontecendo mal subia do fundo. O teste agora lê os pixels |
| Ergonomia | M | 7 | 8 | Dois toques seguidos no × de uma dica marcavam um compromisso como feito |
| Computador | M | 8 | 8,5 | O que vem a seguir em qualquer janela em que cabe; o botão de marcar todos ficava fora da tela |
| Celular | M | 8 | 8 | Sem defeito conhecido novo; o que falta é a mão da pessoa |
| Entre os aparelhos | M | 8 | 8 | A preferência viaja com a categoria e passa por um aparelho na versão de antes |
| Desempenho | M | 8 | 8 | 67 KB a mais para baixar uma vez; a primeira frase sai na hora |
| Confiabilidade | M | 8 | 8,5 | O toque que caía no botão errado mudava a agenda sem a pessoa saber |
| Qualidade percebida | J | 8 | 8 | De quem olhou as imagens. Quem decide é a pessoa |

O que se fez com as mesmas frases e a mesma semana inventada:

| Tarefa | v37 | v38 |
|---|---|---|
| "O que eu tenho amanhã?" e, depois, "e depois das quinze?" | a segunda virava um compromisso chamado "Depois das quinze" | continua no dia de amanhã, depois das 15:00 |
| "Amanhã ainda cabe alguma coisa?" | um compromisso com esse nome | "Sim: amanhã tem 3 espaços livres", e quais |
| "Dentista amanhã às três, leva quarenta minutos, quero chegar dez antes e me avisa quinze antes de sair" | o caminho e a folga sobravam na anotação; o aviso contava da hora do dentista | saída 14:10, aviso 13:55, tudo dito antes do sim |
| "Muda o dentista" | um compromisso chamado "Muda o dentista" | pergunta para quando |
| "Tenho algum conflito de horário?" | a lista da semana | diz qual, e em que dia |
| Ver inteiros, sem rolar, os 9 compromissos de hoje, às 10:20 (390 × 844) | 7 | 9 |
| Saber quanto do dia ainda está livre | contar de cabeça | na faixa de hoje |
| O Google recusa este aparelho com o app fechado | sem aviso nenhum até alguém abrir o app | o navegador refaz a inscrição por conta própria, quando lhe dá a vez |
| Celular sem rede por uma hora, na hora de um aviso | o aviso se perdia | chega quando a rede volta: com som, se ainda servir; se não, em silêncio, dizendo que atrasou |

## v54, 02/01/2027: o que é fora da rotina, perguntado

**De onde partiu.** Da pendência da v53: as telas já separavam o que foge da rotina, e o secretário não. Para voltar atrás: etiqueta `v53-antes-de-perguntar-a-rotina`.

| Na v53 | O que mudou | Por quê |
|---|---|---|
| "O que eu tenho fora da rotina essa semana?": "Próximos 7 dias: 21 compromissos", a rotina inteira | "Próximos 7 dias: 5 fora da rotina", os cinco, e "E 16 da rotina" | Ele deixava de lado a parte principal do pedido. É pior do que não entender: parece uma resposta |
| "Hoje é um dia normal?": "Não: hoje está tranquilo" | "Não: hoje tem 1 fora da rotina" | Ele respondia se o dia estava cheio, e o "não" não respondia a nada |
| "Tem algo diferente no sábado?": "não achei 'diferente'" | O show de sábado | Procurava um compromisso com esse nome |
| Não havia como pedir a outra metade | "E os da rotina?", "e o resto?", "mostra tudo" | A pergunta seguinte é quase sempre sobre o que ficou de fora |
| Na abertura do secretário, nada disso se via | O botão "Fora da rotina", depois de "Próximos 7 dias", só para quem tem algo que se repete | Ninguém pergunta o que não sabe que pode |
| Nas respostas, no que ele vai entendendo e nos botões de "qual deles?", "5 jan", "7 jan", "8 jan" | "ter 5", "qui 7", "sex 8"; de uma semana em diante, "12 jan" | O que passou já era dito pelo dia da semana; o que vem, não, e é dele que mais se pergunta |

**Medido.** Duas listas escritas antes de olhar o código. A que só rodou com tudo pronto: 27 de 32 perguntas e 3 de 3 conversas; na v53, 1 e nenhuma. As cinco que faltaram não mostraram a rotina a quem pediu o contrário. Das 6.290 frases que já
estavam nos testes, 1.607 têm alguma palavra que a mudança olha; comparadas com a v53, só um pedaço solto mudou de leitura. Os números e o que eles valem estão em `ASSISTENTE_DE_VOZ.md`.

**Achado na revisão interna, antes de publicar.** Respostas certas, lidas inteiras, tinham uma frase falsa: "o próximo fora da rotina é o jantar, sexta", com um dentista no mesmo dia, às 14:00. Um compromisso chamado "Fora do comum" deixava de ser achado pelo
nome. E "o que é da rotina amanhã?" e "e a rotina?" recebiam a resposta contrária, porque para o leitor, que não olhava o acento, "é" e "e" eram a mesma palavra.

**Tentado e largado.** Ler a parte do dia em todo período de vários dias ("essa semana à noite"). A leitura é fácil, mas a resposta sobre o quanto a semana está cheia não olha a parte do dia e diria um número falso. Ficou só na pergunta nova, que olha.

**O que fica.** "O que eu tenho essa semana à noite?" ainda responde pela semana inteira, e "menos academia" ainda mostra a academia. Os dois são de antes, e estão nos limites do `ASSISTENTE_DE_VOZ.md`. Nada disto foi ouvido num celular de verdade.

## v53, 02/01/2027: o que se repete recua, o que é diferente aparece

**De onde partiu.** Uma agenda inventada com a forma das de verdade: um hábito por dia, três ou quatro coisas fixas por semana e, no meio, o que só acontece uma vez. Em janeiro, 96 compromissos, e só 14 deles fora da rotina. Nas telas, os 96 tinham o
mesmo peso, e quem perdia o lugar eram os 14. Para voltar atrás: etiqueta `v52-antes-da-rotina`.

| Na v52 | O que mudou | Por quê |
|---|---|---|
| No Mês do computador, 4 dos 14 tinham o nome escrito; os outros estavam atrás de "mais 2" | Os 14 têm. Da rotina, a célula diz quantos são: "3 da rotina" | O lugar era de quem vinha antes no dia, e o que se repete quase sempre vem antes |
| No Mês do celular, 8 dos 14 tinham um ponto na cor deles | Os 14: o que foge da rotina vem primeiro, e ela depois, um ponto apagado por categoria | O mesmo |
| No Ano, um hábito diário punha a cor dele nos 365 dias | A cor é a do que foge da rotina; o dia que só tem ela fica com o fundo dela | O Ano existe para mostrar onde o tempo está cheio e onde está vazio |
| "Atrasados 3: Chá da manhã, Devolver a furadeira, Chá da manhã" | "Atrasados 1: Devolver a furadeira", e, no fim, "e 2 da rotina". Aberta, são dois grupos, cada um com o que o resolve; a rotina também sai por "Não rolaram" | O chá de ontem não se toma hoje: um hábito sem marcar não é um atraso, e escondia o que era |
| Na Agenda, na Semana, no fio e no mapa, tudo tinha o mesmo peso | Nos outros dias, a rotina recua: nome em 400, cor secundária, barra apagada. **Hoje, nada recua** | Numa semana, o que se procura é o que ela tem de diferente; no dia de hoje, tudo ainda está por fazer |
| A Busca por um hábito devolvia 100 linhas iguais, das 266 achadas | Uma linha, com a data mais perto e "mais 265 datas"; "Mostrar todas as datas" embaixo | Quem procura um hábito quer saber dele, ou da próxima vez. Por período ("chá em janeiro"), vêm todas as do período |
| A resposta a "o que eu tenho essa semana?" punha tudo no mesmo peso | A rotina recua nela também. Na resposta que só tem rotina, não | A mesma regra da Agenda |
| No celular, ao lado de "Agora, faltam 6 h 40", do lugar sobrava a primeira letra | O lugar do presente tem uma linha só dele | É o que mais se precisa ler na hora de sair |

**A regra é uma só** (`daRotina`, no núcleo): da rotina é o que a pessoa marcou como repetido toda semana ou mais, sem fim ou por mais de um mês. O que volta de quinze em quinze dias, uma viagem, um tratamento de dez dias e a vez que foi mudada de lugar
continuam com o peso de sempre. O mesmo nome escrito à mão toda quarta não conta: adivinhar um hábito seria dizer à pessoa o que é importante para ela.

**Nada se esconde.** O que perde o lugar vira uma conta que se toca, e quem ouve a tela ouve as duas contas. A chave "Destacar o que foge da rotina", na Aparência, devolve tudo ao mesmo peso; é de cada aparelho. No papel, tudo sai com o mesmo peso. Nenhum compromisso mudou.

**Medido.** Uma agenda sem nada repetido fica idêntica à da v52, ponto por ponto, a não ser por três mudanças que valem para todas: o lugar do presente, a data sem o ano na coluna da direita e a quebra do endereço. Com a chave desligada, também. O nome recuado tem de
5,55 a 10,14:1 de contraste nos doze temas, e a barra, 3:1 ou mais. O `fora_da_rotina.py`, novo, olha as telas, a faixa dos atrasados, o secretário e a chave.

**Achado na revisão interna, antes de publicar.** A chave mudada numa janela não chegava à outra que já estava aberta. Chega.

**Pensado e deixado de fora, sem experimentar.** Recuar também em hoje: o dia pareceria já resolvido. Tirar o fundo dos blocos da rotina na grade de horas: o tempo tomado pareceria livre. Juntar a rotina do dia numa linha só, na Agenda: a lista deixaria de dizer a que horas.

**O que fica.** O secretário ainda não responde a "o que eu tenho fora da rotina?". Em 320 px com a letra a 160 %, o ponto solto na faixa do feriado (v52) continua ali. No alto contraste do sistema, o Mês do computador continua sem as barras das categorias.

**A lição.** As agendas dos testes quase não tinham repetição, e as telas tinham sido desenhadas para linhas que valem todas o mesmo. Uma tela nova se olha também com uma rotina por trás.

## v52, 01/01/2027: o dia, o ano e a hora na mesma coluna

**De onde partiu.** Uma foto do computador, em 1º de janeiro: nos atrasados, "30 dez 2026 18:00" passava por cima da barra da categoria e das primeiras letras do nome, e não se lia nem uma coisa nem outra. Com uma agenda inventada da
mesma forma, a tela se repetiu igual. Para voltar atrás: etiqueta `v51-antes-da-data-com-ano`.

| Na v51 | O que mudou | Por quê |
|---|---|---|
| No computador, "31 dez 2026 18:00": 134 px de texto numa coluna de 112, por cima do nome | "qui 31 18:00", 92 px | Em 1º de janeiro tudo o que ficou para trás é do ano passado, e cada linha repetia um ano que ninguém precisava ler. Ele só entra quando faz falta: noutro ano, a 300 dias ou mais. Para a frente já era assim desde a v45 |
| Um atrasado de quase um ano, que precisa do ano, também saía da coluna | A hora desce para a linha de baixo, e os nomes continuam na mesma vertical | Alargar a coluna só ali quebrava o eixo dos nomes; em todo lugar, gastava espaço o ano inteiro por causa de poucos dias |
| No celular, cada atrasado tinha três linhas: o dia, o ano e a hora | Duas: oito atrasados tomam 468 px, e não 552 | A mesma regra |
| "Desde 29 dez 2026", na faixa; "31 dez 2026", nas respostas do secretário | "Desde ter 29"; "qui 31" | A mesma regra |

Um teste dizia, de propósito, que na virada do ano a data levava sempre o ano, "e não 'qua 31'". A decisão foi revista porque o resto do ano nunca foi assim: em 2 de novembro, 30 de outubro é "sex 30". Nenhum compromisso mudou.

**Por que nenhum teste viu.** Nas agendas deles o ano não virava, ou o atrasado não tinha hora. Entrou o `testes/tela/leitura.py`: todas as telas, no celular e no computador, em 1º de janeiro, com atrasados de dezembro e de um ano antes, à procura de
qualquer texto por cima de outro. Na v51 ele falha em quatro das cinco janelas do computador; só com a regra nova, sem a hora que desce, também.

**Medido.** Fora dele, 426 telas com a letra de verdade: seis agendas (uma viagem que atravessa o ano, algo acontecendo agora, um atrasado só), cinco larguras de computador, com as colunas abertas e fechadas, e três de celular. Nenhum texto por
cima de outro, nem embaixo de um ícone. Na impressão, também não.

O teste do que fica preso enquanto a tela rola (`celular.py presa`) falhava de vez em quando, na v51 também: a primeira foto saía com a aba ainda apertada, e o realce do toque contava como vazamento. Ele agora espera a aba soltar; o critério é o mesmo, e
a v49, que vazava, continua reprovada.

**Visto no aparelho.** O Ano, da v50, foi aberto no celular de quem usa e aprovado.

**O que fica.** Em 320 px com a letra a 160 %, o nome do feriado some da faixa do dia, e o ponto que o separava da contagem continua ali.

## v51, 01/01/2027: as respostas sobre o ano

**De onde partiu.** Com a v50 no ar, a resposta a "o ano tá cheio?" foi lida inteira, com uma agenda inventada: "O dia mais cheio é segunda, 4 de janeiro (5 h 30); o mais livre, sexta, 31 de dezembro". Aquele 31 de dezembro era um entre centenas de dias
vazios, escolhido por ser o último da lista. Puxando o fio, a leitura do período também falhava. Para voltar atrás: etiqueta `v50-antes-das-respostas-do-ano`.

| Na v50 | O que mudou | Por quê |
|---|---|---|
| "O mais livre, sexta, 31 de dezembro" | "344 dias não têm nada marcado". Um dia só tem nome quando é mesmo o mais cheio ou o mais livre; havendo empate, a resposta diz quantos são | Apontar um entre iguais parece uma recomendação, e não é |
| "1 compromisso e 0 min ocupados" | "1 compromisso, sem hora marcada" | Não ter hora não é não ocupar |
| "Depois vem hoje: 0 compromissos" | "Nos outros dias, nada marcado" | Segundo lugar de nada |
| "Qual o dia mais cheio do ano?" respondia por hoje; o mês, pelos próximos seis; a semana, pelas próximas oito | O ano inteiro | "Do ano" só era entendido depois de umas poucas palavras |
| "O que ainda tem até dezembro?": "Dezembro: nada marcado" | De hoje até 31 de dezembro | Um "nada marcado" falso é o pior erro de um secretário |
| "Tem muita coisa essa semana?": "não achei 'muita coisa'" | Responde se está cheia | É o jeito mais comum de perguntar |
| "Qual foi o dia mais cheio do ano passado?" só olhava de janeiro a março; o deste ano dizia que nenhum dia tinha compromisso | O período todo, e o deste ano até hoje | Um limite de 92 dias, e o passado que termina hoje lido como futuro |
| "Este ano: 1 compromisso", em julho, com a tela do Ano mostrando 8 | "Conto de hoje em diante; 7 já passaram" | Dois números certos que pareciam brigar |
| No computador, a resposta quebrava a linha no meio de "3 h" | A medida e a conta ("3 h", "21 compromissos") descem inteiras (`semPartir`), de 320 a 435 px | As respostas do secretário não passavam pela regra que o resto do app já seguia |
| No Planejar do computador, um título que enchia a linha deixava o sinal de anotação sozinho na de baixo | O sinal vai no fim da segunda linha: "Atrasado, qua 30 dez 2026", e ele | É onde ele está na Agenda, e a regra das marcas (`--i-p`) já dizia isso |

"Ver o ano" aparece também nas comparações e no resto do ano: o mês mais cheio se vê melhor do que se lê. Nenhum compromisso, preferência ou chamada ao servidor mudou.

**Medido.** Três listas de perguntas (`ASSISTENTE_DE_VOZ.md`, "Quanto ele acerta"): a única que nunca tinha rodado deu 15 de 16, contra 10 na v50. Das 9.076 frases dos testes, lidas e respondidas pelas duas versões com a mesma agenda, 2 mudaram de leitura e 53 de
resposta, todas olhadas uma a uma. Das 1.539 respostas dadas no meio de uma conversa, só mudou o período de quem perguntava alguma coisa; nenhum "até março" dito a um pedido aberto deixou de valer para ele.

**O que fica.** "Qual foi o mês mais cheio do ano?" e "como foi o ano?" ele ainda diz que não sabe. "Quanto falta até março?", também.

**A lição.** Os testes da v50 conferiam para onde a pergunta ia, e não a frase que voltava. Uma resposta tem de ser lida inteira, com uma agenda rala, antes de publicar.

## v50, 01/01/2027: décima segunda rodada, um degrau acima do mês

**De onde partiu.** Quem usa pediu melhoria no desenho, na identidade e na experiência do app inteiro. As telas da v49 foram olhadas no tamanho de um celular de verdade (393 × 791) e no computador, com uma agenda rala e uma cheia, as duas
inventadas. O que sobrou são duas coisas: faltava uma distância de onde ver o ano, e o app ainda repetia o que já estava dito. Para voltar atrás: etiqueta `v49-antes-da-decima-segunda-rodada`.

| Na v49 | O que mudou | Por quê |
|---|---|---|
| O maior pedaço de tempo à vista era um mês | **O Ano**: os doze meses numa tela, cada dia com as cores do que há nele. Embaixo (ao lado, no computador), os feriados que vêm, os dias seguidos que dão e o que já há marcado neles | Achar o mês cheio, o vazio ou o próximo feriado que emenda pedia onze toques numa seta |
| O próximo compromisso tinha o fundo, e a mesma letra dos outros | O nome e a hora sobem um degrau, e o fio do agora termina em quanto falta ("Em 1 h 20") | O olho chegava antes no atrasado e no número do dia |
| "3 de 3 pendentes" | "3 pendentes", até o primeiro se resolver | O "de" só diz algo quando há andamento |
| O secretário mostrava as cinco categorias abertas antes do sim, mesmo quando tinha certeza de uma | Uma linha com a escolhida e "Trocar". Quando é palpite, as opções já vêm abertas, e a voz diz | A v49 pôs a quinta, e a conferência cresceu outra fileira |
| Na Semana do celular, um nome comprido acabava em reticências | Até duas linhas, com a barra da cor na altura dele | O lugar sobrava embaixo |
| No Mês do computador, o dia da semana, o número e os nomes começavam em verticais diferentes | Uma vertical só, de cima a baixo | Um desvio de 2 px repetido sete vezes lê-se como tremido |
| No celular, o que passa por trás aparecia numa linha fina: no alto das barras presas, com a tela rolando, e embaixo, na emenda do campo de falar com as abas, até com ela parada. E as pontas do compromisso de agora sobravam dos dois lados da faixa do dia | O que fica preso cobre tudo: o fundo vai até as bordas da tela, e um ponto além. Rolando a Agenda, a Semana e o Ano, nenhum ponto de cor sobra. No computador, a régua dos dias fazia o mesmo com a tela a 125%, e também parou | Numa tela de 1,83 ponto por px, a beira cai no meio de um ponto. Já era de antes; o Ano, cheio de cor, deixou à vista |
| Na coluna do dia do computador, o círculo ficava 3,5 px acima do nome | No meio da primeira linha, em qualquer tamanho de letra | Já era de antes; achado medindo as outras linhas |
| "Mostra o ano" virava um compromisso com esse nome, e "como está o meu ano?" respondia por hoje | É este ano, e a resposta tem "Ver o ano" | A tela nova precisava de quem a chamasse falando |

**O mesmo dia, nas duas versões**, medido pelo roteiro no celular de 393 × 791:

| | v49 | v50 |
|---|---|---|
| Toques, a partir do Mês, para ver os doze meses | 11, um mês de cada vez | 1 |
| Nomes cortados na Semana, com a agenda rala e com a cheia | 2 de 16; 5 de 34 | 0 de 16; 1 de 34 |
| Altura da conferência do secretário ("visita técnica quinta às 13") | 416 px | 256 px |
| Botões nela, antes do "Marcar" | 5 | 1 |
| Jeitos de pedir o ano que o secretário entende, de 22 escritos antes de mexer nele | 2 | 21 (corrigidos, são teste, e não medida) |
| Os mesmos pedidos ditos com gentileza, 14, escritos com as regras novas prontas | 1 | 4 na primeira medida; 14 depois de corrigidos |

**O Ano já tinha sido recusado**, na v33: 365 quadrados sem nome não respondiam a nada que o Mês não respondesse. A recusa virou condição. Ele só tem o que serve a três perguntas: onde está cheio e onde está vazio; em
que meses uma categoria se concentra (tocada embaixo dos meses, ela fica sozinha); que feriados emendam, e o que já há neles. Nome, hora e total de cada dia ficaram de fora.

**Escolhas, e por quê.**
- **No celular, um degrau, e não uma aba.** O ano se olha de vez em quando, e uma sexta coisa no pé apertaria as que se usam o dia inteiro. Ele mora no meio da barra do Mês, onde a Semana já levava à Rotina; o Voltar do aparelho desce.
- **A cor da categoria, e não um tom de calor.** Um tom diria quanto; a cor diz de quê, e é a linguagem que o app já fala. O quanto aparece nas faixas, até três por dia.
- **Sem número no dia, no celular.** O quadrado tem 15 px, e nada abaixo de 12 se escreve. Pelo mesmo motivo o botão é o mês inteiro. No computador há número, e a cor atrás dele é calculada para ele se ler (4,5:1 nos doze temas, com qualquer
  cor da pessoa).
- **O feriado diz os dias do calendário, e mais nada.** "Terça; com a segunda, 4 dias" não supõe que a pessoa folgue na segunda, nem marca coisa alguma.
- **O filtro é de passagem.** Sai com a tela: uma categoria escondida e esquecida é pior do que um toque a mais.
- **De graça, um calendário de parede**: imprimir no Ano dá os doze meses e os feriados numa folha deitada.

**Expectativas de teste mudadas, e por quê.** Em `aseguir`, três frases da contagem ("1 de 1 pendente" → "1 pendente"): o número conferido é o mesmo, e caiu a repetição. Em `conversas.py`, a cena que troca a categoria toca antes em "Trocar",
porque a grade não está mais aberta; o que ela confere continua igual, e duas cenas novas seguram os dois jeitos. Em `design`, `--c-dia` entrou na lista das variáveis que a página escreve. Nenhum limite foi afrouxado.

**O que a revisão interna achou, antes de publicar.**
- No celular de 393 × 791, o título dos feriados começava exatamente embaixo da dobra: a tela parecia acabar nas cores. Apertando o espaço entre os meses, ele aparece.
- Com a letra em 24 e 32, nomes de mês e de feriado saíam pelo lado: dezesseis das 63 conferências de tamanho. Agora são menos meses por fila, sempre num divisor de doze.
- Dois cliques no nome de um mês abriam o mês e marcavam um compromisso no dia que nascia debaixo do mouse. No celular, o segundo toque em "Ano" caía no "Mês", no mesmo lugar, e desfazia o primeiro.
- No alto contraste do sistema, as cores dos dias sumiam.
- A linha fina em volta do que fica preso só apareceu quando a tela foi fotografada rolando, na densidade de um celular de verdade: os testes usavam 2 pontos por px, onde a beira nunca cai no meio de um ponto. A de baixo já estava nas
  imagens da v48 e da v49, quase da cor do fundo, e ninguém a tinha visto. Agora é teste (`celular.py presa`).
- "Mostra o ano" funcionava, e "mostra o ano pra mim", não: de 14 jeitos gentis de pedir, 4 davam certo. A mesma medida mostrou que "como anda a semana?" e "queria dar uma olhada no mês" viravam compromissos, desde antes. Todos corrigidos.
- "Por mês: janeiro, 21", quando tudo cai num mês só, repetia o número de cima: agora é "Todos em janeiro".

**Limites aceitos.** Quem não distingue as cores depende do filtro para saber de que é um dia. No Scandalli, o quadrado do fim de semana vazio quase some no fundo. Num dia com quatro categorias, aparecem três. A "Como ficou o ano?" o
secretário continua respondendo que não sabe. O limite da v33, "não há visão do ano", deixou de valer.

**Evidências.** 1.278 testes de regra e 125 do servidor. Na tela, sem erro, sobre o código que foi ao ar: 190 conferências no celular, 145 do Ano, 806 no computador, 238 de aparência, 308 de impressão, 69 de voltar atrás, 96 do Planejar, 54 da
Rotina, os 420 minutos da régua, 64 dos avisos e as 7 do aviso de verdade, 72 com dois aparelhos e as 103 conversas por voz. Das 8.498 frases dos testes, lidas pela v49 e pela v50, 29 mudaram, conferidas uma a uma: todas eram perguntas que
viravam compromisso, busca ou "não sei". Olhadas em imagem, com agenda inventada e nas duas versões: Hoje, Semana, Mês, Planejar e Ano, no Scandalli, no Valhalla e no Original Coffee, no tamanho de um celular de verdade e no computador.
Sem prova, porque depende do aparelho de quem usa: o Ano com o dedo de verdade, e a linha fina, que foi vista e corrigida numa réplica do tamanho do celular.

## v49, 27/12/2026: uma categoria para o trabalho

**De onde partiu.** Quem usa pediu a categoria Trabalho. As quatro de fábrica cobriam a casa, o café, a música e a saúde, e a profissão caía em Pessoal ou em Torrefação. Para voltar atrás: etiqueta `v48-antes-do-trabalho`.

| Na v48 | O que mudou | Por quê |
|---|---|---|
| Uma categoria de fábrica nova só chegaria a uma agenda nova | Trabalho entra no fim da lista de quem já tem agenda, uma vez em cada aparelho (`comTrabalho`; a marca é `agenda.cats`) | O pedido é para a agenda que já existe. Nada do que havia muda de lugar, de cor ou de nome |
| Dois aparelhos que põem a mesma coisa costumam ficar com duas | O id é fixo: em qualquer ordem, é uma só. Renomeada num, continua renomeada quando o outro a recebe | A segunda parte falhou no teste: a do app, mais nova, vencia a da pessoa (`juntarRegistro`) |
| Na grade de duas colunas, cinco categorias deixavam um buraco | A última, em número ímpar, ocupa a fila inteira | "Grade não tem buraco" já era regra, e só valia para as grades prontas |
| "Embarque", "parada de manutenção" e "inspeção no duto" caíam em Pessoal | O secretário aprendeu as palavras do petróleo e gás, com o cuidado do que é parecido: "botijão de gás", "óleo do carro" e "bomba da piscina" são da casa | Sem isso, a categoria existiria e ninguém a escolheria falando |
| "Ensaio não destrutivo na tubulação" virava "Ensaio", em Forró | O "não" que é do nome fica no nome | O título parava em qualquer "não" |
| "O que falta do trabalho hoje?" listava o dia inteiro | Responde só por aquela categoria | O assunto se perdia, em qualquer categoria, desde antes |

**A cor, e por quê.** Petróleo claro, uma das quinze que a paleta já tinha. Comparada com as outras quatro nos doze temas, fica a 8,2 da mais parecida no pior deles (OKLab × 100; entre as quatro de antes, o pior par tem 8,4), e a 6,4 para quem
não distingue vermelho e verde. A outra que passava, Mostarda, fica a 3,5 do âmbar de "precisa de você".

**Escolhas, e por quê.**
- O que já estava marcado não mudou de categoria. O app não sabe quais são do trabalho, e mexer na agenda de alguém por palpite é o que ele não faz. Dá para trocar na ficha, ou dizendo "passa a reunião para a categoria trabalho".
- Entra sozinha, sem pergunta e sem aviso: foi pedida, e é uma opção a mais. Quem apagar não a vê voltar.
- A proposta, o contrato e a planilha deixaram de ser prova de trabalho: agora só decidem quando não há outra pista. "Proposta de café para o restaurante" é Torrefação.

**Expectativas de teste mudadas, e por quê.** Dezenove, em `estado`, `categorias` e `tema`: contavam quatro categorias de fábrica, e são cinco. As distâncias mínimas entre as cores continuam as mesmas, agora com a quinta dentro.

**O que a revisão interna achou, antes de publicar.** A renomeada que perdia para a do outro aparelho; "não conformidade", que uma palavra escrita com o sinal errado nunca reconhecia; "o que ainda falta da lista de compras?", que mostrava o dia, e não a lista.

**Limites aceitos.** Apagada num aparelho antes de o outro abrir a v49, ela volta uma vez, vazia. Quem já tem doze categorias não a recebe. Uma cópia antiga restaurada por cima ("Substituir") traz as categorias daquele dia, sem ela. No Original Coffee e no
Ocean, a cor dela é quase a da linha do agora.

**Evidências.** 1.263 testes de regra e 125 do servidor. Na tela, sem erro: 145 conferências no celular, 806 no computador, 230 de aparência, 276 de impressão, 69 de voltar atrás, 96 do Planejar, 54 da Rotina, os 420 minutos da régua, 64 dos avisos e as 7 do aviso de
verdade, 72 com dois aparelhos (11 na cena nova, `categoria`) e as 100 conversas por voz. Das 8.372 frases dos testes, lidas pela v48 e pela v49 com as mesmas quatro categorias, 24 mudaram, nenhuma para pior. Quanto o secretário acerta de primeira está em
`ASSISTENTE_DE_VOZ.md`. Olhadas em imagem, com agenda inventada: o Scandalli no tamanho de um celular de verdade e no computador, a folha com a letra grande, e o Original Coffee e o Ocean com o agora em cima de um compromisso do trabalho.

## v48, 26/12/2026: as proporções de um celular de verdade

**De onde partiu.** Quem usa mandou a foto da Agenda da v47 no próprio celular e pediu para avaliar as proporções. A foto foi medida (a área do app tem 393 × 791 px, a 1,83 ponto por px; a primeira medida, usada na rodada, dava 787) e a tela, refeita nesse tamanho com uma
agenda inventada da mesma forma: poucos por dia, quase nenhum com término. Na altura certa, a réplica bate com a foto em até 1 ponto. Para voltar atrás: etiqueta `v47-antes-das-proporcoes`.

**O que estava no lugar.** O alto ocupa 11 % da tela, a lista 74 %, e o pé (a caixa de falar e as abas) 15 %. Margens de 20, uma linha a cada 44 para cima, texto sempre a partir do mesmo ponto, cinco tamanhos de letra, círculos e
"+" na mesma vertical. Nada disso mudou.

**O que não estava, e por quê.** O erro foi de método: o fio do dia e o mapa da Semana foram desenhados e testados com uma agenda em que tudo tinha término. Na de verdade, quase nada tem.

| | v47 | v48 |
|---|---|---|
| Um compromisso sem término, no fio do dia | 3 × 5 px, menos de um milímetro | 17 × 7 px |
| O das 18:00 e o das 18:15 | dois ciscos encostados | duas faixas de 17 × 3, cada uma começando na hora dela |
| O que o fio mostrava antes das 10:00, vazio | 42 % da largura | 27 % |
| O mesmo compromisso, no mapa da Semana | um fio de 3 px | um bloco de 7 px; os colados, lado a lado |
| Contraste do corpo do bloco no mapa, nos doze temas | de 1,4 a 2,2 para 1 | de 3,0 a 4,1 para 1 |
| Respiro em cima e embaixo do dia livre, depois de "Fechar o dia" | 20 e 0 px | 12 e 12 px |
| "Outra hora…" com só três horas livres, à noite | sozinha, com um buraco ao lado | fecha a fileira |

**A regra já existia.** A grade de horas do computador conta uma hora para quem não tem término e desfaz o fim do bloco, para não prometer nada. A v47 escreveu outra ("sem término dito, é um ponto") achando que inventava menos; o que
ela fazia era esconder. O teste que segurava o ponto mudou, com o motivo escrito nele (`testes/forma.test.mjs`), e `celular.py mapa` ganhou a agenda rala, no tamanho em que o defeito apareceu.

**Tentado e largado**, olhando seis versões na mesma tela: um risco em pé de 11 px (vira código de barras e disputa com o nome do dia); o traço de 5 (a cor não se lia); a cor cheia no mapa (numa semana carregada, ele toma
a tela); cortar o das 18:00 aos 15 minutos (sobravam 4 px). Sem chegar a desenhar: uma janela diferente por dia, só do que ele tem (dois dias empilhados ficariam em escalas diferentes).

**Limites aceitos.** O que cai de madrugada, sem término, tem 3 px de largura no canto do fio; o das 23:45, o que falta até a meia-noite. O mapa continua com um quarto da tela da Semana: menor que isso, uma hora não se vê.

**Também de antes.** Na coluna do dia, no computador, "1 h livres" virou "1 h livre", como no resto do app.

**Dois sinais de app instalado.** Na foto não há barra de endereço, e a página nunca rola sozinha (é a lista que rola): num site aberto no navegador, a barra estaria à vista. E a barra de botões do Android está na cor do `manifest`, não na do tema.

**Visto no celular.** Em 26/12/2026, quem usa abriu a v48 no próprio celular e respondeu: "Ficou bom".

## v47, 26/12/2026: décima primeira rodada, dar forma ao tempo

**De onde partiu.** Quem usa pediu para voltar ao desenho e à experiência do app inteiro, comparando com outros aplicativos. Olhando as telas da v46 com a mesma agenda inventada de sempre, o padrão era um só: o app **dizia** o
tempo, com capricho, e quase nunca o **mostrava**. "8 de 9 pendentes, 5 h 45 livres" é uma conta; onde está o cheio e onde está o vazio, só lendo linha por linha. Para voltar atrás: etiqueta `v46-antes-da-decima-primeira-rodada`.

| Na v46 | O que mudou | Por quê |
|---|---|---|
| Na lista, um dia só se distinguia do outro lendo | A divisa embaixo do nome do dia é o fio das 24 horas dele: cada compromisso no lugar da hora, na cor da categoria; em hoje, o anel de agora (`fioDoDia`) | O traço já existia e separava; agora também informa. Nenhuma linha a mais na tela |
| A Semana do celular mostrava menos de dois dos sete dias | Um mapa dos sete no alto (`mapaDaSemana`), com a lista embaixo. Tocar num dia leva até ele, e um compromisso levado até o mapa muda de dia | A pergunta de quem abre a Semana é "como está a semana?", e ela não cabia na tela |
| Escolhia-se a hora sem ver o dia | O mesmo fio na folha, embaixo de "Hora", com o que se está marcando tracejado; em cima de outro, em âmbar | As horas livres já vinham prontas; faltava ver em volta de quê |
| As Listas do celular eram três linhas e uma tela vazia; riscar um item pedia abrir, riscar e fechar | O que falta em cada lista fica à vista, e um toque risca ali. O riscado não sai do lugar até sair da aba | Riscar é o que mais se faz com uma lista |
| A Busca abria em branco | Seis nomes que se repetem e três lugares, da própria agenda, a um toque | O teclado do celular é a parte lenta de procurar |
| No computador, a coluna do dia repetia a Agenda ao lado: nove dos dez compromissos à vista estavam duas vezes na tela | No lugar, a semana em mapa, o que acontece agora e o que está livre. As setas e os dias do mapa levam a lista junto | Duas colunas para dizer a mesma coisa |
| No alto contraste do sistema, o contorno do campo do título cortava o "r" de "Colar" | O contorno passa por fora | Já era de antes; achado olhando as imagens |
| No computador com a letra do navegador em 200 %, a coluna do dia escrevia a hora por cima do nome | A coluna da hora cresce com a letra, como no resto do app | Também de antes: a largura era fixa, e nenhuma cena olhava essa coluna com a letra grande. Agora uma olha |

**O mesmo dia, nas duas versões.** Contado pelo roteiro, com a mesma agenda, sem rolar a tela:

| | v46 | v47 |
|---|---|---|
| Dias da semana à vista, no celular de 412 × 915 | 1,8 | 7 no mapa, e 1 na lista |
| Dias da semana à vista, no celular de 360 × 740 | 1,2 | 7 no mapa, e 0,7 na lista |
| Itens de lista por riscar à vista, de 10 (412 × 915; 360 × 740) | 0; 0 | 10; 7 |
| Toques para riscar um item e voltar à aba | 3 | 1 |
| O que o dia já tem, à vista ao escolher a hora | nada | os 8 compromissos com hora |
| Chegar aos compromissos de um nome que se repete | escrever o nome | 1 toque |
| Compromissos escritos duas vezes na Agenda do computador, de 10 à vista | 9 | 1, o que está acontecendo |

O mapa tem um preço, e está na tabela: a lista da Semana começa mais embaixo. Os sete dias ficam presos no alto enquanto ela rola, e qualquer um está a um toque.

**Benchmarking, 26/12/2026**, em páginas dos próprios aplicativos, menos onde está dito.

| Quem | O que faz | Aqui |
|---|---|---|
| Fantastical | Uma régua de dias no alto, com barras do que cada um tem, por cima da lista | Feito, com as horas: o mapa diz também **quando** |
| Timepage (página da loja e uma resenha) | A cor do dia no mês conforme a carga | Só analisado. O Mês já tem pontos e nomes, e uma cor a mais disputaria com a da categoria |
| Google Agenda | A grade do dia continua à vista enquanto se marca | Feito, no tamanho de uma linha: o fio na folha |
| Todoist | Faixa de dias que leva a lista até eles | Feito: os dias do mapa |
| Google Keep | No widget do Android, risca-se sem abrir a nota | Feito, na aba Listas |
| Structured | Um símbolo por tarefa | Largado nesta rodada (abaixo) |
| Busca (artigo da UX Magazine) | Oferecer algo antes da primeira letra | Feito, só com o que é da pessoa, e sem guardar o que ela busca |

**Escolhas, e por quê**

- **Um desenho, três lugares.** O fio (um dia, deitado) e o mapa (sete dias, em pé) saem das mesmas regras do núcleo. O fio usa a forma que já dizia "tempo" e "divisa entre dias": o vocabulário não ganhou nada de novo.
- **O desenho nunca é a única pista.** O fio não se toca, não tem letra e o leitor de tela pula; tudo o que ele mostra está escrito embaixo dele. No mapa, os dias são botões com nome.
- **Nada de duração inventada.** Sem término dito, é um ponto. O que não rolou não ocupou o dia, e não entra.
- **O app se adapta sem perguntar.** As horas do mapa abrem para quem começa antes das 6 ou passa da meia-noite, os nomes da Busca são os da pessoa, e as listas mostram menos de cada uma quando são muitas. Nenhuma preferência nova.

**Peso.** Com 900 compromissos, no processador desta máquina: um fio, 0,04 ms; o mapa, 0,16 ms; os nomes da Busca, 3,3 ms, uma vez a cada abertura. Com 4.000, 0,12, 0,42 e 11,6 ms.

**Expectativas de teste mudadas:** nenhuma. `testes/design.test.mjs` ganhou `--y` e `--agora-em` na lista das variáveis que a página escreve (a hora de agora, no mapa e no fio), que não são medidas do sistema.

**Achado na contestação desta rodada (revisão interna).** Tudo isto era da própria rodada, e nada foi publicado assim:

- dois toques seguidos numa coluna do mapa, ou num atalho da Busca, abriam o compromisso que subia para baixo do dedo. A proteção da v38 só conhecia botões; agora conhece o mapa, e as duas cenas viraram teste;
- na Agenda do computador, a seta da coluna trocava o dia sem mover a lista, e os compromissos daquele dia não apareciam em lugar nenhum;
- escolher um dia do mapa pelo teclado perdia o foco; e, ao sair de hoje, o cartão "Agora" sumia e o mapa subia debaixo do mouse;
- no alto contraste do sistema, os traços do fio e do mapa sumiam;
- com a letra em 200 %, "dom" emendava em "seg", e os números viravam "16171819": agora o nome fica na primeira letra, como no mês pequeno, e o número desce um tamanho;
- riscar um item redesenhava o alto da lista, e o arrastar para apagar parava de funcionar nela até trocar de aba.

**Estudado e largado.** Um símbolo por categoria: ajudaria quem não distingue as cores, mas pede um campo novo nos dois aparelhos e mais um desenho em cada linha; o nome escrito já faz esse papel. O fio na ficha: ali a hora já
está decidida. Pontos do Mês em barras: ficavam menores do que se consegue ver. As barras da Rotina ficaram como estavam.

**Limites aceitos.** Com três listas ou mais, o celular mostra cinco itens de cada; o resto está em "mais 4". No fio, dois compromissos de poucos minutos, colados, quase se tocam: a lista embaixo separa. Com a letra do sistema em 300 %, o
nome da última aba do celular continua cortado, como na v46.

## v45, 26/12/2026: a virada do ano

**De onde partiu.** Com a v44 no ar, o app foi aberto com o relógio de verdade, a cinco dias do fim do ano. Quem marca alguma coisa nessa época fala de janeiro, do carnaval, do ano que vem, e era aí que a data
saía errada: "consulta em janeiro na terça às nove" caía em 29 de dezembro. Os gabaritos tinham o relógio em março ou no meio de dezembro, e por isso nenhum acusou. Para voltar atrás: etiqueta
`v43-antes-da-decima-rodada`, ou o commit da v44.

| Na v44 | O que mudou | Por quê |
|---|---|---|
| "O que eu tenho no ano que vem", "na segunda quinzena de janeiro", "depois do carnaval" respondiam por hoje | Um leitor só dos pedaços do ano (`pedacoDoAno`), usado por quem pergunta, quem marca, quem repete e quem passa | Eram quatro leitores, cada um conhecendo uma parte |
| "Consulta em janeiro na terça às nove" caía em 29/12; "30 de dezembro do ano que vem", neste ano | O pedaço do ano sai da frase antes de ler o dia, e o dia da semana é o primeiro lá dentro: 5/1 | O dia da semana era lido sozinho, a partir de hoje |
| "Passa a consulta pra última sexta de janeiro", "pra depois do carnaval", "pro dia 15 do mês que vem" criavam "Passar consulta" | Passam, e pedem o sim | Perguntar, marcar e passar leem a mesma data, e um teste cruza os três |
| "Remédio todo dia de 3 a 10 de janeiro" começava amanhã e não acabava; "aluguel todo dia 5 até dezembro", dito no dia 26, acabava antes de começar | A série começa e acaba onde se disse, e o período dela é o que ainda tem um dia dela. Vale na voz e no formulário | Cada jeito de repetir lia o período a seu modo |
| "Todo dia 10 de fevereiro a dezembro" era todo ano, em 10 de fevereiro | É todo mês, de fevereiro a dezembro | |
| "A partir de segunda", "do dia 10 em diante" respondiam só por aquele dia | Dali em diante, por um mês | Quem pergunta assim quer o que vem |
| Sem o dia, "Qual dia?" e um campo | Os sete primeiros dias do período, à mão ("Sáb 16"), e "Escolher…". Um toque ainda pede o sim | O período dito já diz quais são |
| 40 compromissos num ano viravam uma lista comprida | Conta, diz quantos por mês, mostra oito. O que se repete igual vira "Um por mês, de janeiro a dezembro" | Num ano se procura o tamanho, e não a linha |
| "Estou livre em janeiro?" listava os vãos de um dia | "29 dos 31 dias estão sem nada marcado", e em quais há | |
| No computador, "Dezembro de 2026 – janeiro de 2027" saía cortado na barra | "Dez 2026 – jan 2027", e quem encolhe é o próximo compromisso | O título diz onde se está; o outro se lê também na coluna |

**Medida.** Duas amostras escritas antes de rodar e lidas uma vez só nas duas versões, com o relógio em 26/12/2026: 40 frases, 15 certas na v44 e 33 na v45; depois de corrigido o que elas mostraram, mais 30, 11 e 18. Juntas,
26 e 51 de 70. Quem escreveu as frases escreveu as regras, e são todas sobre períodos: a medida vale para este assunto, e não para o secretário inteiro. Depois disso elas viraram teste.

**Contraprova: a mesma data dita de três jeitos.** Cada destino foi dito passando, marcando e perguntando, em 13 datas do ano.

| | Pares | Diferentes na v44 | Na v45 |
|---|---|---|---|
| Passar e marcar | 1.716 | 1.149 | 25, todos o compromisso que já está naquele dia |
| Perguntar e marcar | 2.340 | 959 | 160, todos por regra: "fim de janeiro" é de 21 a 31 para quem pergunta e de 25 a 31 para quem marca |

**As séries, em 14 datas do ano.** Seis jeitos de repetir ("toda terça", "todo dia 5", "de segunda a sexta"…) com 22 jeitos de dizer o período, 1.848 leituras em cada versão. Procurou-se o que acaba antes de começar, o que começa
antes de hoje, a repetição perdida e o período que sobrou no título: 880 defeitos na v44, 115 na v45. Dos que restam, 88 são pedidos que se contradizem ("todo dia 5 em março"): ele não adivinha, e anota o que não entendeu.

**A barra do computador**, em 117 combinações de largura e visualização: o título cortado em 38 na v44 e em 1 na v45.

**Expectativas de teste mudadas, e por quê**

- `testes/mesa.test.mjs`: "Dezembro de 2026 – janeiro de 2027" passou a "Dez 2026 – jan 2027". Por extenso, não cabia na barra.
- `testes/contado.test.mjs`: "qual semana eu tô mais folgado pra tirar umas férias" saiu da lista do que ele não sabe: agora ele compara as semanas.

**Achado na contestação desta rodada (revisão interna).** Seis erros eram desta própria rodada, e nenhum foi publicado: "compras de Natal e ano novo" virou uma série de oito dias; "tenho que terminar antes de sexta" foi lido como
pergunta; "passa a reunião pra última sexta de janeiro" ia para o dia 15; "o dia seguinte ao ano novo" era amanhã; "aula toda terça depois do carnaval" virou uma data só; "aula toda terça em março de 2028" perdia o ano. Cada um está
num teste.

**Ficou para depois.** Contar a partir de outro compromisso ("dois dias antes do ensaio"); "põe uma visita ao produtor depois do carnaval", sem o "pra", ainda só anota; "qual foi a semana mais cheia do mês passado" recebe "não
sei"; "ensaio toda sexta até o fim do mês", quando já não há sexta nele, abre o formulário com o aviso, em vez de dizer.

## v44, 26/12/2026: décima rodada, entender de outro jeito e ver onde cabe

**De onde partiu.** Quem usa confirmou a causa dos avisos perdidos (o "Cancelar inscrição" do próprio aviso) e pediu uma rodada sobre cinco coisas: a conversa, os avisos, o Planejar, o acabamento e os dois aparelhos.
Para voltar atrás: etiqueta `v43-antes-da-decima-rodada`.

| Na v43 | O que mudou | Por quê |
|---|---|---|
| A frase que nenhuma regra explicava virava um rascunho: "o quão ocupado estou esta semana" propunha marcar "Quão ocupado estou" | Um segundo leitor, pequeno e no próprio aparelho, escolhe o assunto; a pergunta refeita passa pelas regras de sempre, e a tela diz "Entendi: …" (`ASSISTENTE_DE_VOZ.md`, "O segundo leitor") | Cada jeito novo de perguntar pedia mais uma regra |
| "O que eu tenho no dia das crianças?", "na sexta daqui a duas semanas": respondia por hoje; "almoço no dia das mães ao meio-dia" propunha hoje às 12:00 | As datas com nome e as contadas em semanas valem; o dia que ele não conhece é dito ou perguntado, e nunca vira hoje | Uma resposta errada com cara de certa é pior que "não sei" |
| "Mandar o orçamento até quarta" era na quarta, e o Planejar só oferecia a quarta | "Até quarta, 23/12" fica na anotação, e o Planejar propõe de hoje até lá | Prazo não é dia de fazer. Achado na comparação com o Todoist, que separa os dois |
| "Marca outra na segunda", falando de um ensaio, criava "Outra" | É o mesmo ensaio, com a hora e a duração dele, a confirmar | |
| "5 h 45 livres" dizia quanto, e não onde | A lista de hoje mostra os vãos, no lugar deles, com o fio tracejado; um toque marca ali | A pergunta de quem olha o dia é "onde cabe?" |
| No computador, o que o Planejar propunha se lia numa lista, longe do dia | O horário em destaque aparece também na grade, tracejado, no lugar em que ficaria | Com o dia à vista se vê se é bom. O Morgen mostra o plano assim, como prévia |
| No Dia do computador, blocos de 1.100 px com o texto todo numa ponta | A metade direita diz a categoria, a duração, a hora de sair, o lugar e a anotação (`.fatos`) | Área larga sem função |
| Depois de "Ligar de novo", instalar a Agenda dependia de o Chrome oferecer | A faixa oferece "Como instalar", com os três passos do menu | Instalada, o aviso não traz o "Cancelar inscrição", que é a causa |
| O Planejar propunha compra com o comércio fechado, e horas quebradas (10:50) | Compra só com a loja aberta; o quarto de hora redondo quando cabe | |
| Desfazer um arrasto que veio do Planejar saltava para a semana passada | Fica na semana em que se está | |
| Fim de semana e bloco já feito quase iguais ao fundo nos nove temas escuros: 1,02 a 1,05:1 | 1,06 a 1,07:1, sem mudar a cor de nenhum tema | A grade da Semana parecia um campo só |

**Medida** (tudo em `ASSISTENTE_DE_VOZ.md`, "Quanto ele acerta"). Em 164 perguntas de gente de fora, lidas uma vez só com a versão quase pronta: 97 respondidas na v43, 105 na v44, e mais 9 em que ele pergunta "Qual destas?". É um
ganho pequeno, e é o que há sem mandar o texto para fora do aparelho.

**Benchmarking, só em páginas oficiais, 26/12/2026.** A tabela da v38 continua valendo; aqui, o que se foi conferir.

| Quem | O que faz | Aqui |
|---|---|---|
| Morgen | O plano é uma prévia desenhada no calendário, que só vale depois do sim | Feito: o horário em destaque na grade |
| Todoist | "Fazer na quinta" e "até sexta" são campos diferentes | Feito, sem campo novo: o prazo dito fica escrito |
| Reclaim | Folga e viagem em volta dos compromissos | Já havia: a folga de cada categoria e o tempo até lá |
| Sunsama | Avisa quando o dia planejado passa de um limite | Só analisado. Pede um limite que a pessoa não disse |
| Structured | Replaneja o que ficou para trás | Já havia: os atrasados entram no Planejar |
| Fantastical, Calendário da Apple | A hora de sair vem do mapa e do trânsito | Largado: mandaria os lugares para fora. O tempo é o que a pessoa diz |

**Expectativas de teste mudadas, e por quê**

- `testes/tela/avisos.py` e `testes/tela/aparelhos.py`: depois de "Ligar de novo", a faixa sumia; agora muda uma vez só, para oferecer a instalação, e diz nela o próximo aviso. É a mudança pedida, e não um defeito acomodado: a de
  `aparelhos.py` achou um, corrigido (quem desligava os avisos em seguida ainda lia "Avisos ligados de novo").
- `testes/perguntas.test.mjs`: "o que vem depois da reunião?" respondia o dia inteiro; agora diz o que vem depois dela.
- `testes/tela/planejar.py`: a hora de sair e o lugar, no Dia, passaram da linha de baixo para a metade direita do bloco. O teste confere que estão lá, nessa ordem, e uma vez só.

**Achado na contestação desta rodada (revisão interna).** As perguntas de fora mostraram três leituras ruins no próprio segundo leitor ("tenho um jogo sábado" virava uma dúvida) e uma antiga, a do dia que virava hoje. Uma função nova tinha
o mesmo nome de outra, mais abaixo no arquivo, e a de baixo ganhava calada: agora um teste confere que nenhum nome se repete no núcleo.

**Estudado e largado.** "Adiar 10 min" no próprio aviso: com a agenda dividida, o outro aparelho reescreve os horários deste, e o adiamento sumiria sem ninguém saber (`AVISOS.md`).

**Ficou para depois.** Lido errado ainda: "o que eu faço pra dormir melhor", "que dias irei trabalhar à noite", "há alguma coisa no meu calendário", "existem quaisquer aniversários", "entre um de maio e trinta e um de dezembro que
reuniões…", "ligar pro contador até as cinco" (muda o fim do que já existe). "Trabalhar até sexta" é tratado como prazo, e é um período. Aprender com o que a pessoa troca no Planejar, à vista e com volta, continua por fazer.
Um modelo de linguagem do próprio navegador não foi estudado nesta rodada: antes de qualquer coisa, é preciso saber se ele existe no celular e se nada sai do aparelho.

## v43, 26/12/2026: passar sem dizer tudo

**De onde partiu.** "Passa o dentista pra sexta de manhã" passava para sexta às 14:00, a hora de antes, sem dizer nada sobre a manhã. É assim que se fala com um secretário: o dia, uma parte do dia, às vezes só o
motivo. As regras estão em `ASSISTENTE_DE_VOZ.md`, "Passar sem dizer tudo".

| Na v42 | O que mudou | Por quê |
|---|---|---|
| "Sexta de manhã", "depois das quatro": a hora antiga ia junto | A parte do dia vale, e ele pergunta a hora, com até três horas livres à mão | A pessoa disse uma coisa e ele fazia outra, calado |
| "Pra mais tarde" levava para hoje; "pra outro dia" criava "Passar dentista" | "Mais tarde" é mais tarde do que ele está; "outro dia" pergunta quando | |
| "Uma hora mais tarde" contava de agora | Conta do compromisso | |
| "Não vou conseguir ir no dentista, passa pra sexta" criava "Dentista, passa" | O motivo diz de qual se fala, e o pedido vale | É a ordem em que a coisa acontece: primeiro o problema |
| "Surgiu um imprevisto, passa pra segunda" criava um compromisso; "passa pra sexta" criava "Passa" | "Qual compromisso passo para segunda?" | Faltou dizer qual, e perguntar é mais curto que desfazer |
| "Não vou conseguir ir na consulta", "Desmarcar?", "não, passa pra terça": criava um compromisso chamado "Passa" | Passa a consulta; e "Passar para outro dia" fica ao lado de "Desmarcar" | Quem conta um impedimento quase sempre quer outro dia |
| Passar um compromisso para um dia "sem hora" tirava a hora sem avisar na pergunta | A pergunta diz ", sem hora" | |

**Decidido.** Um toque numa hora livre já passa, com "Desfazer": a pergunta era essa, e o toque a responde. Falada, a hora ainda pede o sim. Quando pergunta qual, ele não lê a lista em voz alta: quem perguntou já sabe
o nome.

**Medida.** 1 de 28 na v42. Com as regras feitas por essa lista, 21 de 30 numa nova; depois de corrigir, 23 de 30 em outra. Das respostas no meio da conversa, 22 de 28. Em nenhuma mudou o que não era para mudar. Quem
escreveu as frases escreveu as regras.

**Achado na contestação desta rodada (revisão interna).** Pelo sentido, "o baile" achava a aula de forró, porque as duas palavras são do mesmo assunto: para passar, agora só vale a palavra que abre o título. E, numa
conversa inteira, "passa a academia pra depois das nove", "às dez" propunha 22:00: a hora que responde fica na parte do dia pedida e perto de onde se falava. Nenhuma frase solta mostraria a segunda.

**Nenhuma expectativa de teste antiga mudou.** **Ficou para depois:** "leva o dentista pra sexta", o motivo sem pedido ("a oficina ligou, só tem vaga na quinta") e passar o dia inteiro para uma parte de outro.

## v42, 26/12/2026: mudar o resto da ficha falando

**De onde partiu.** O secretário marcava, mudava de dia e desmarcava, mas "muda o lugar do dentista para a clínica nova" criava um compromisso com esse nome. As regras novas estão em
`ASSISTENTE_DE_VOZ.md`, "Mudar e desmarcar".

| Na v41 | O que mudou | Por quê |
|---|---|---|
| Do que já estava marcado, a voz mudava o dia, a hora, o caminho e o aviso | Também o lugar, a duração, a anotação, o nome e a categoria, sozinhos ou juntos, numa pergunta só | É o que se lembra de dizer com a mão ocupada |
| "Desmarcar a reunião?" "Deixa assim." desmarcava, com "Desfazer" | Numa pergunta que muda, passa ou apaga, recusar nunca é um sim | A pessoa dizia não, e ele fazia. Achado na contestação desta rodada: 84 combinações de pergunta e recusa |
| "Adia a reunião de segunda para sexta", dito na quinta, propunha amanhã; e "passa pra sexta o dentista", com o dia antes do nome, criava outro compromisso | "Sexta" conta a partir do compromisso se é para adiar, se daria amanhã ou se ele está longe | Não se adia para antes |
| De um ensaio às 19:00, "muda para domingo às oito" propunha 8 da manhã, e "para 20 horas" somava vinte horas | O que é à noite continua à noite, e "para 20 horas" é a hora | |
| "À uma" não era hora nenhuma, e "meu sobrinho nasce sexta" derrubava a leitura | É 13:00, e não derruba | |
| "1 h 30" era lido em voz alta como está escrito | "Uma hora e 30 minutos" | Cada aparelho lê a abreviação do seu jeito |

**Medida.** 26 de 36 mudanças certas numa lista nova; depois de corrigir, 35 de 38 em outra, também nova. Nas duas, nada do que não era para mudar mudou.

**Uma expectativa de teste mudou.** Em `mudar-falando.test.mjs`, "muda a consulta de terça pra quarta", com a consulta no dia 29: era o dia 23, seis dias antes dela; é o dia 30. O teste guardava a conta antiga, e não uma
escolha.

**Ficou para depois:** mudar a repetição por voz, e um "Adiar" no próprio aviso.

## v41, 25/12/2026: o aviso que continua chegando

**De onde partiu.** O aviso de teste chegou com a tela bloqueada, e horas depois os avisos pararam de novo, pelo terceiro dia. A v38 tinha tratado a volta da inscrição, e não a causa; aqui se foi atrás dela
(`AVISOS.md`, "Por que os avisos paravam").

| Na v40 | O que mudou | Por quê |
|---|---|---|
| Permissão retirada: a agenda igual a sempre, com um ponto de 8 px na engrenagem | Uma faixa na tela principal, com "Ligar de novo" | Quem perde o aviso perde o compromisso. Um ponto é para o que pode esperar |
| Religar era desligar e ligar nos Ajustes, e mandava um aviso de teste | Um toque, com a antecedência e os resumos de antes, e sem teste | A pessoa não mudou de ideia sobre nada |
| Fechar um aviso e cancelar todos ficavam a um dedo de distância, e só o segundo tinha botão | "Já vi" em cada aviso | O gesto certo precisa de um lugar |
| Se o celular saía do serviço, o computador levava até 12 h para descobrir, e não dizia | Confere de hora em hora e diz | Quem está no computador é quem pode avisar a pessoa |
| O aparelho recusado voltava com a mesma inscrição, recusada de novo no aviso seguinte | O servidor diz que ele tinha sumido, e o app faz outra | |

**Largado:** um botão "Avisar aqui" na faixa do computador (duas decisões numa linha), e a frase que afirmava a causa ("foi um toque em…"): o app ensina o que o botão faz, sem dizer o que a pessoa fez.

**A regra que mudou.** "Nunca uma faixa na agenda" (v31) ganhou uma exceção, uma só, escrita no `DESIGN_SYSTEM.md`: o que cala os avisos.

## v38, 25/12/2026: nona rodada, conversar com a agenda e confiar no aviso

**De onde partiu.** Um pedido da pessoa: conversar com a agenda, planejar em segundos, ver com clareza e confiar que o aviso chega. As duas dimensões mais fracas eram as que ela já tinha apontado: um aviso de teste
que não apareceu no celular, e um secretário que só entendia a frase do jeito que alguém a tinha previsto. A rodada começou por elas. O que agradava ficou: nenhum tema novo, nenhuma cor de paleta trocada.

### Problemas e mudanças

| Medido na v37 | O que mudou | Por quê |
|---|---|---|
| Umas 40 expressões presas à forma da frase: "quanto tempo livre tenho amanhã?" tinha resposta, e "amanhã ainda cabe alguma coisa?" virava um compromisso | A frase é desmontada (quando, quanto, perto de quê, com quem) e o resto se compara com 26 ideias e 21 famílias de palavras. Cada palavra tem de ser explicada; sobrando alguma, ele diz que não sabe | Jeitos diferentes de dizer viram a mesma pergunta, sem cadastrar cada um |
| Cada pergunta começava do zero | O assunto da resposta vale por três minutos, só na memória da página | "E depois das quinze?" é como se fala |
| O caminho, a folga e o aviso ditos numa frase sobravam no nome ou na anotação | Os quatro tempos saem da frase antes do resto e aparecem antes do sim. Campo novo, `folga`, dentro do total de `ida` | Um aparelho na versão de antes calcula a mesma hora de sair |
| Uma inscrição recusada pelo Google só voltava quando alguém abria o app; uma mudança feita sem rede só saía com ele aberto; um aviso com mais de 30 minutos de atraso se perdia; e nada dizia qual tinha aparecido | A inscrição se refaz e a mudança sai com o app fechado; o aviso atrasado vale até 4 horas e diz que atrasou; há um histórico no aparelho, e o teste só termina quando a pessoa diz se viu | `AVISOS.md`: aceito não é chegou, e chegou não é visto |
| O Planejar propunha qualquer hora livre | Conta em dia útil e hora de comércio; respiro entre dois; o prazo dito no nome; o descanso depois de uma noite longa; as horas e os dias que a pessoa escolher para cada categoria | Uma hora livre não é uma hora boa |
| Não se sabia por que aquela hora | O motivo curto no botão; por extenso, só em "Por quê?" | Quem confia toca; quem duvida confere |
| Os atrasados tomavam 200 px antes de hoje, e na tela de 390 × 844 cabiam 7 dos 9 compromissos do dia | Uma faixa da altura das outras, que diz quais são e abre no lugar | O dia de hoje é o que se veio ver |
| O que está acontecendo subia 1,07:1 do fundo no Scandalli e no Imperium | Uma superfície só dele, `--presente`, dois degraus acima nos escuros | "O presente se ergue" era regra, e em dois temas não se via |
| Dois toques seguidos no × de uma dica: o segundo marcava como feito o compromisso que tinha subido para debaixo do dedo | Por 400 ms, aquele ponto só aceita o mesmo controle | Mudava a agenda sem a pessoa saber |
| No computador, o que vem a seguir só aparecia acima de 1560 px, e "Marcar os N em destaque" ficava fora da tela com seis à espera | Na barra, em toda janela em que cabe; o botão, preso no pé da coluna | |

### Escolhas, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| Regras escritas à mão, com as palavras explicadas | Um modelo de linguagem | Ele mandaria o texto da agenda para fora do aparelho e poderia custar. É uma decisão da pessoa, e o caminho está em `ASSISTENTE_DE_VOZ.md` |
| "Isso eu não sei responder" | Um palpite | Uma resposta errada sobre a própria agenda custa mais do que nenhuma |
| Uma pergunta sem o "?" conta como pergunta | Esperar o sinal | O microfone não entrega o "?" |
| Medir com frases de outras pessoas, uma vez, e guardar a primeira leitura | Medir com as frases do pedido | Acertar as que já se viu não diz nada sobre as próximas |
| Preferir pesa; "nunca fora disso" limita | Só regras firmes | Uma semana cheia ainda precisa de um lugar para a conta |
| O costume observado aparece como sugestão, com um botão | Aprender sozinho | Um dia fora do comum viraria regra sem ninguém pedir |
| O aviso que já não serve chega mudo | Tocar tarde | Som é para o que ainda dá tempo |
| A preferência mora na categoria | Um registro novo | Já viajava trancada para o outro aparelho, e a versão de antes não a perde |
| A faixa dos atrasados abre no lugar | Uma folha | Nada sai de onde está, e o dia continua à vista |

### De onde vieram as ideias

Uma leitura curta, em 25/12/2026, só de páginas oficiais, com uma pergunta por aplicativo: o que ele faz que tira um passo daqui?

| Onde | O que faz | Aqui |
|---|---|---|
| Motion | Avisa quando a tarefa não cabe antes do prazo | **Sim**: a proposta que passa do prazo diz isso no próprio botão. Veio desta leitura |
| Reclaim | Horas próprias para cada tipo de coisa, e respiro entre compromissos | **Sim**, na categoria. O que ele faz sozinho, aqui se propõe |
| Morgen | O plano do dia é uma prévia, que só vale aprovada | **Já era assim** desde a v36 |
| Sunsama, Akiflow | Um fecho do dia: o que ficou, e para quando vai | **Sim**, a partir das 18:00, uma linha no fim de hoje; sem horário fixo nem meta |
| Structured, TickTick | O que ficou para trás, um por um: remarcar, concluir ou apagar | **Já havia**, no Planejar, com todos numa tela só; apagar fica um toque adiante, na ficha |
| Todoist | Falar e corrigir no meio: "na verdade, eu quis dizer…" | **Já havia**: "não, é às quatro" muda o rascunho |
| Fantastical, Calendário da Apple | "Hora de sair" pelo mapa, com a localização e o endereço escolhido numa lista | **Sem mapa**: a pessoa diz quanto demora. Nada pede a localização |
| Google Agenda | Perguntar em linguagem livre a um modelo | **Não por ora**: ele entende mais, e lê a agenda fora do aparelho |
| Notion Calendar | O próximo compromisso sempre à vista | **Sim**, na barra do alto |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas com perguntas diferentes. Não é uma revisão independente. Cada achado foi reproduzido antes de corrigido.

- **O segundo toque caía no botão errado** desde antes da v37: conferido nas duas versões, com a mesma agenda (59 feitos viravam 60).
- **"Saindo uma e vinte, eu chego atrasado?" respondia "Sim: em cima da hora".** O sim agora responde ao que se perguntou.
- **"Se eu sair às duas, dá tempo?" virava um compromisso.** Só "chego" era lido como desfecho. Uma hora de sair e um desfecho já perguntam, com qualquer verbo.
- **"O que eu tenho entre as três e meia e as cinco" virava um compromisso chamado "Entre".** O "e" das duas pontas era lido como "é".
- **A proposta que caía depois do prazo dizia só "na mesma hora".** O prazo estava escrito em "Por quê?", que ninguém é obrigado a abrir.
- **A primeira frase custava 2 segundos num aparelho lento.** As regras de leitura agora esquentam enquanto a folha abre: 0,03 s.
- **Uma expressão de leitura podia travar com uma frase comprida.** Há um teste de tempo para ela.
- **"Marcar os N em destaque" valia para o que se via, e não para o que já tinha mudado no outro aparelho.** Agora confere de novo, e o que caiu ganha outra proposta.

Contestado e mantido, com motivo:

- *Um terço das perguntas de fora ainda vira rascunho.* Nada é gravado sem o sim, e o rascunho mostra o que foi entendido. Passar daqui com regras custa cada vez mais e rende cada vez menos.
- *Valhalla e Carbon continuam parecidos.* São as cores enviadas.

### Tentado e largado

- **Dizer "Sim" ou "Não" em toda pergunta com hora.** "O que eu tenho amanhã às três?" não é de sim ou não.
- **Medir o ganho pelas frases do próprio pedido.** Passaram todas, e as três amostras de fora mostraram o tamanho real.

### Expectativas de teste mudadas, e por quê

- `aseguir.test.mjs`: os testes de `textoVerAtrasados` e `cartoesQueCabem` saíram com as duas funções. Mediam quantos cartões de atrasados cabiam antes de hoje; a faixa não tem o que medir. A intenção (o dia de
  hoje não sai da primeira tela) é cobrada agora na tela, em `celular.py hoje`.
- `avisos-diag.test.mjs`: o texto da etapa em que se fecha o app agora pede para bloquear a tela, que é o caso de verdade.
- `avisos.test.mjs`: o corpo que vai ao servidor leva um número a mais, o atraso que este aparelho sabe mostrar. Continua sem nada da agenda.
- `lista-dia.test.mjs`: a superfície do presente é um token próprio.
- `perguntas.test.mjs`: sete tipos novos entre os que só leem; nenhum saiu. Onde a resposta era uma lista e a pergunta era de sim ou não ("tá livre?", "tá cheia?"), agora ela começa pelo sim ou pelo não.
  "Quantas horas eu treinei?" conta a musculação e deixa de contar o dentista, que só dividia a categoria.
- `plano.test.mjs`: uma conta vai para o próximo dia útil, e não mais para o sábado; o motivo de uma hora de comércio é "horário comercial", e não "dia livre"; e a proposta leva junto os motivos por extenso.
- `quadro.test.mjs`, `secretario.test.mjs`: os quadros de horas das preferências, e uma frase que passou a perguntar.
- `sw.test.mjs`: o número da versão, e as cenas novas do aviso atrasado, da inscrição refeita e da mudança feita sem rede.

### Evidências

- **Testes:** 1.147 do app e 122 do servidor, todos passando (na v37, 1.079 e 121).
- **Em navegador, no código desta versão:** computador, 777 conferências; aparência e temas, 178 (as de contraste, antes das últimas correções, que só tocaram a leitura de frases); celular, 112; Planejar, 84; dois aparelhos, 50; avisos, 31; Rotina, 54; papel, 276; voltar atrás, 69; a régua em 420 minutos;
  e as 75 conversas por voz. Nenhum erro.
- **Perguntas de outras pessoas**, de uma coleção pública (MASSIVE, português de Portugal), em três partes escolhidas antes e lidas uma vez só, cada uma com o código daquele momento. A terceira, com o código quase final:

| 108 perguntas | v37 | v38 |
|---|---|---|
| Viraram rascunho | 56 | 40 |
| Tiveram resposta | 47 | 64 |
| "Não sei" | 5 | 4 |

  Das 64 respostas, lidas uma a uma: 55 certas, 4 em parte e 5 erradas. De 38 pedidos de tirar da agenda, 36 viravam rascunho; agora, 9.
- **Perguntas escritas aqui antes de olhar o código:** 36 de 49 com o "?" e 33 de 49 como o microfone entrega (na v37, 20 e 18). Foram escritas por quem fez as regras: valem menos do que as de fora.
- **Dois aparelhos, um deles ainda na v37:** as preferências do Planejar e a folga não se perdem quando o de antes edita a mesma coisa.
- **Avisos, no servidor de verdade, só lendo:** um lembrete de compromisso tem o recibo do aparelho, que é a prova de que apareceu; outro envio, aceito pelo Google, não tem.
- **O tempo**, com 5.000 compromissos e o computador ocupado com outro trabalho, em milésimos de segundo, o do meio: Agenda 82 → 110 no celular e 74 → 92 no computador; Semana 35 → 35 e 80 → 83; Mês 27 → 38 e
  38 → 41.

### Limites aceitos

- O secretário não é inteligência artificial: são regras. O que elas não explicam vira rascunho ou "não sei".
- Mudar o lugar, a duração ou a anotação de um compromisso que já existe continua fora da voz.
- O navegador é quem decide quando acordar o app fechado para refazer a inscrição (em geral, uma vez por dia, e só com o app instalado e usado). O iPhone não oferece isso.
- Um aviso que o celular segurou por economia de bateria não se resolve daqui: a tela diz onde mexer.
- O prazo só é lido quando está escrito com dia ("até dia 20", "até sexta").
- A primeira abertura desta versão baixa 660 KB, 11 % a mais do que a v37. Depois, o app abre da cópia guardada.

### O que não dá para conferir aqui

Conferido depois, em 25/12/2026, no celular da pessoa: o teste com a tela bloqueada chegou. O aparelho mandou o recibo 2 s depois do envio, e ela confirmou que viu. Continuam sem prova:
um lembrete contado da hora de sair chegando (o caminho é o mesmo; a hora, só os testes daqui conferem); as perguntas novas ditas em voz alta, com o ouvido do aparelho dela; e um leitor de tela falando. `AVISOS.md` e `ASSISTENTE_DE_VOZ.md`
têm os passos, de três e de cinco minutos.

### Pendências

- O retorno da pessoa sobre o secretário por voz e sobre o lembrete da hora de sair.
- O teste com três pessoas que nunca viram o app.

### Para uma próxima rodada

- Se um terço de rascunhos incomodar no uso, a decisão é de fundo: um modelo de linguagem, no aparelho ou fora dele, com o que isso custa e expõe.
- O Planejar aprender com o que é trocado: a proposta que a pessoa muda toda vez não devia ser a primeira.
- "Marcar às 13:05", nas sugestões da folha, podia arredondar para o quarto de hora.
- Para voltar à v37: a marca `v37-antes-da-nona-rodada` no repositório.

### v39, no mesmo dia: o que as imagens do site mostraram

Com a v38 já no ar, as imagens do site publicado, lidas uma a uma, mostraram o que nenhum teste via:

- **Um motivo falso.** A conta marcada para hoje, 25 de dezembro, aparecia com "dia livre" e, em "Por quê?", com "nele não coube", num dia inteiro livre. A regra só sabia dizer duas coisas, e faltava a terceira: o
  dia não é útil. Agora o botão diz "é feriado" ou "não é dia útil", e "não coube" é só de um dia cheio.
- **O Natal como dia de aula.** Quem tem aula, academia ou reunião toda sexta via a sexta de Natal oferecida como "a hora de sempre". O costume e a preferência falam do dia da semana, e não dizem que o feriado
  sirva: agora ele fica para o fim também para a rotina, e só um baile, um ensaio, uma viagem ou a família passam por ele como por qualquer dia. "Por quê?" diz qual é o feriado.
- **Três frases tortas em "Por quê?"**, achadas lendo as de seis dias, de uma quarta comum ao Ano-Novo: "Da última vez que você marcou isso às 14:00, foi a esta hora" (que nem sempre era a última vez); a "hora de
  costume", que não dizia de quê; e a segunda opção de um item, que se dizia "livre depois" da primeira opção dele mesmo, quando as duas são uma ou outra.
- **Um recado que já não era verdade.** No computador, desmarcado o horário na própria linha, "Marcado para hoje às 08:00" continuava no canto por 8 segundos. Sai junto. De vários marcados, fica o que desfaz o resto.
- **A barra calada sem razão.** Com o Planejar na coluna, o que vem a seguir sumia da barra, com lugar de sobra: a regra contava com o dia ao lado, e quem estava ao lado era o Planejar.
- **"Atrasados 2" que abria o Planejar**, quando a coluna tinha sido fechada com ele dentro. Quem achou foi o teste da barra.

Cada um tem o seu teste. No fim: 1.151 de unidade e 122 do servidor, sem erro; na tela, o Planejar (87), o Desfazer (69), o dia no computador (368), as colunas (18) e uma parte da geometria (35).
No site publicado, a v38 virou v39 sozinha em 3,6 s no celular e 2,8 s no computador, com os mesmos dados, e 18 conferências em cada um passaram, com um aparelho de teste e o servidor dos avisos bloqueado.

A v40, minutos depois, muda uma frase da v39 que gaguejava na tela: "Amanhã às 14:00 Às 14:00 você costuma marcar…" virou "Amanhã às 14:00 Você costuma marcar Torrefação às 14:00".

## v36, 24/12/2026: oitava rodada, o tempo que cabe

**De onde partiu.** Um pedido da pessoa: o maior avanço real, sem novidade por novidade. A v35 mostrava o tempo muito bem e ajudava pouco a decidir o que fazer com ele. Quem abria o app com seis coisas
sem horário escolhia no escuro, uma por uma, entre horas que o próprio app sabia que estavam ocupadas. Foi por aí que a rodada começou, e não pelas cores, que tinham acabado de agradar.

### Problemas e mudanças

| Medido na v35 | O que mudou | Por quê |
|---|---|---|
| De 35 horas prontas no formulário, 21 já tinham passado ou estavam ocupadas | Só entram as horas de costume da pessoa que cabem naquele dia, livres e por vir: "Hora · livres neste dia" | Uma sugestão que não serve custa mais do que nenhuma |
| "Trazer para hoje", às 15h, trazia para as 9h o que era das 9h | A hora que já passou não vem: ele entra em hoje sem hora, e o aviso oferece o Planejar | Nascia atrasado. **É uma mudança de regra**; "Desfazer" devolve o dia e a hora |
| Dar horário a seis coisas: 28 toques | **Planejar**: o que espera (atrasados, sem hora, "A fazer"), cada um com até dois horários que cabem, e um botão para todos | O app propõe; quem marca é a pessoa |
| Dois compromissos em lugares diferentes pareciam caber, e o caminho não estava em lugar nenhum | **Tempo até lá**: a hora de sair aparece na agenda, na ficha, na grade e no alto; conflito, horário livre e aviso contam dela; um lugar já usado traz o tempo dele | A pessoa sabe quanto demora. Sem mapa, sem localização, e nada sai do aparelho |
| No Mês, uma viagem era o mesmo nome em cada dia | Uma faixa só, atrás dos números no celular | A forma diz a duração; o nome, uma vez por semana, diz o quê |
| De 25 perguntas sobre tempo ("quantas horas de treino esta semana?", "a que horas tenho que sair?"), nenhuma tinha resposta | O secretário responde, e o botão abre a Rotina, o Planejar ou o "Tempo até lá" | A conta já existia; faltava a pergunta. Ele só responde: nenhuma muda a agenda |

### Escolhas, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| Propor, e esperar o toque | Encaixar tudo sozinho | Nada nesta agenda muda sem a pessoa |
| Duas propostas, a primeira em destaque | Uma lista de horas | Duas dão uma saída e cabem lado a lado; o calendário abre o resto |
| As propostas de uma tela não coincidem umas com as outras | Cada uma por si | Marcadas todas de uma vez, nenhuma cai em cima da outra |
| O costume vem da família do título, depois da categoria | Um horário de fábrica | "Torra, lote 22" e "lote 25" são o mesmo trabalho. O que ficou em aberto não ensina: naquela hora ele não aconteceu |
| Fora do Planejar: aniversário, feriado, vencimento, o que dura dias e o que se repete sem hora | Propor hora a tudo | São datas, e não tarefas |
| Um campo só, `ida`, em minutos | Um compromisso de deslocamento à parte | Os dois se perderiam um do outro ao mudar de dia |
| O tempo até o lugar dito pela pessoa | Mapa e trânsito, como nos outros | Pediria a localização e um serviço de fora, e o destino dela sairia do aparelho |
| Um aviso só, contado da hora de sair | Um para sair e outro para a hora | Dois avisos para uma coisa só ensinam a ignorar os dois |
| Com o caminho coberto por outro, o bloco diz a hora | A tira por cima do outro | Nada na grade esconde um compromisso |
| Na folha do Planejar, o "Desfazer" vem ao fechar | Um aviso a cada toque | Ele fazia a folha crescer, e a linha seguinte fugia do dedo. O mesmo toque desmarca |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas com perguntas diferentes. Não é uma revisão independente. Cada achado foi reproduzido antes de corrigido.

- **A hora de sair sumia da grade** quando outro compromisso cobria o caminho, que é justo quando mais importa. Agora sai na maior parte livre do caminho ou, sem nenhuma, no próprio bloco.
- **Com a folha do Planejar ainda não cheia, marcar uma linha subia as outras 48 px**, embaixo do dedo. Quem achou foi o teste de tela novo, na primeira vez em que rodou.
- **"Quantas horas de torra" somava também "torrador".** Um nome agora aceita uma letra a mais, e um verbo, três.
- **"Só", nos filtros, ficava em cima das horas nos tablets de toque**, desde a v33.
- **"A que horas eu tenho que sair?" no meio de uma confirmação** não era lida como pergunta. Agora é respondida, e o "Posso marcar?" continua de pé.

Contestado e mantido, com motivo:

- *Mais uma folha.* É a oitava. No computador ela não existe: é a coluna do dia, que já estava lá. No celular, o que espera e o dia em que cabe não têm lugar na mesma tela sem ela.
- *O custo com 5.000 compromissos.* São até 11 milésimos, para pôr em ordem milhares de atrasados que uma agenda de verdade não tem.

### Expectativas de teste mudadas, e por quê

- `busca.test.mjs` e `design.test.mjs`: uma folha a mais, e a medida que o script escreve no caminho (`--pula`).
- `quadro.test.mjs`: um botão a mais que abre o quadro de horas, "Sair às…". A regra é a mesma: nenhum campo abre o relógio do aparelho.
- `perguntas.test.mjs`: três tipos novos entre os que só leem. Nenhum saiu.
- `sw.test.mjs`: o número da versão.

### Evidências

- **Testes:** 1.078 do app e 121 do servidor, todos passando (na v35, 1.032 e 121).
- **Em navegador, no código desta versão:** o teste novo, `planejar.py`, 59; aparência 126; Rotina 54; celular 88; dois aparelhos 50; computador, todas as partes; papel 276; voltar atrás 69; a régua em 420 minutos e
  as 65 conversas por voz. Nenhum erro. O que cobre a folha do Planejar foi rodado de novo depois da última correção.
- **Dois aparelhos, um deles ainda na v35:** o tempo até lá chega, não se perde quando o de antes edita o compromisso, e, num conflito, o lugar e o tempo dele andam juntos.
- **Perguntas:** 36 frases novas, escritas antes de olhar o código e medidas uma vez só: 27 certas. As outras 9 foram corrigidas depois, e as 36 viraram testes.
- **No ar, em 24/12/2026:** dois navegadores com a v35 instalada antes de publicar, um como celular e um como computador, passaram sozinhos para a v36 em 5,1 e 3 segundos, com os mesmos dados e na mesma aba, e
  abriram sem internet. No site publicado, planejar e desfazer, dizer o tempo até um lugar, perguntar a hora de sair e ver a viagem no Mês: 11 conferências em cada tela, nenhuma falha.
- **Contraste na tela pronta**, nos doze temas e com as duas cores: também o Planejar, o Mês com uma viagem, a Agenda e a Semana com a hora de sair.
- **O tempo**, com 5.000 compromissos, em milésimos de segundo, o do meio:

| | Agenda | Semana | Mês |
|---|---|---|---|
| Computador, v35 → v36 | 50 → 61 | 56 → 63 | 28 → 30 |
| Celular, v35 → v36 | 50 → 56 | 20 → 27 | 14 → 21 |

### Limites aceitos

- Um aparelho ainda na v35 avisa pela hora do compromisso, e não pela de sair, e as repetições que ele criar até atualizar vêm sem o tempo até lá.
- A volta não é contada, só a ida. O texto que se compartilha não diz a hora de sair.
- Na Semana do celular, a linha não diz a hora de sair: ela está na Agenda, na ficha e no alto. No computador, um bloco baixo demais só a diz na dica.
- O secretário não entende o tempo até lá na fala de marcar: em "dentista às 14, 40 minutos até lá", os 40 minutos sobram no título.
- Uma viagem continua contando um compromisso por dia nos totais.
- A primeira abertura desta versão baixa 593 KB, 4 % a mais do que a v35. Depois, o app abre da cópia guardada.

### O que não dá para conferir aqui

Um aviso contado da hora de sair chegando num celular de verdade; o Planejar na mão da pessoa, com a semana dela; as perguntas novas ditas em voz alta; e um leitor de tela falando.

### Pendências

- O retorno da pessoa sobre o secretário por voz: até ele, o que marca e muda não é tocado.
- O teste com três pessoas que nunca viram o app.

### Para uma próxima rodada

- O secretário entender "40 minutos até lá" e já trazer o tempo de um lugar conhecido, junto com o que o retorno da pessoa pedir.
- No título ditado, "para a" antes de lugar virar "à".
- O Planejar aprender com o que é recusado: a proposta que a pessoa troca toda vez não devia ser a primeira.
- Para voltar à v35: a marca `v35-antes-do-tempo-que-cabe` no repositório.

### v37, no mesmo dia: feriado não é dia de planejar

Com a v36 já no ar, na véspera de Natal, a primeira imagem do site publicado mostrou o Planejar propondo "pagar a conta" para as 8h do dia 25. O app conhece os feriados, mas a conta das propostas só olhava o dia da
semana. Agora um feriado, ou um ponto facultativo, fica por último, como um dia em que a pessoa nunca marca nada: só é proposto a quem já está nele, ou quando não há outro lugar na semana. A festa que não é folga
(Santo Antônio) não conta. Nenhum teste via, porque a semana de referência não tinha feriado: agora há um teste, e as propostas foram lidas uma a uma em nove momentos, entre eles a véspera, o Natal e o Ano-Novo.
Passam os 1.079 testes do app.

No ar, em 25/12/2026: os mesmos dois navegadores passaram sozinhos da v36 para a v37 em 3,8 e 3 segundos, com os mesmos dados. No site publicado, 12 conferências em cada tela, uma delas a de que nenhuma proposta
cai em feriado. Nenhuma falha.

## v35, 24/12/2026: sétima rodada, os temas e a identidade

**De onde partiu.** Um pedido da pessoa: um app com identidade própria, nas duas telas, com dez temas a partir de cores que ela enviou; e, junto, o tempo da rotina à vista e menos passos. A v34 era sólida
e tinha uma cara só. A dimensão mais fraca era a dos temas, e foi por ela que a rodada começou. Os originais continuam, com os mesmos valores: quem não escolher nada não vê diferença.

### Problemas e mudanças

| Medido na v34 | O que mudou | Por quê |
|---|---|---|
| Dois temas, claro e escuro, e nenhuma escolha além disso | Doze temas, cada um com uma segunda cor para o que se toca; tamanho do texto; "Menos movimento" | `THEMES.md` tem as paletas e o que mudou em cada cor enviada |
| Trocar de tema era às cegas, e o de antes se perdia | Tocar num tema o veste na agenda de verdade, sem gravar; "Aplicar", "Cancelar", "Desfazer" e "Voltar ao tema anterior" | Uma miniatura não diz como a semana da pessoa fica |
| O tema era de um aparelho só | "O mesmo tema nos aparelhos", desligado de fábrica, dentro da cópia trancada que já existia | Um celular na rua e um monitor de noite pedem temas diferentes |
| Para onde ia o tempo era um número por categoria, só na coluna do computador | A Rotina: planejado, feito, sem resposta e livre, por categoria, por dia e semana a semana | O app conta, e não julga: ter passado da hora não é ter feito |
| Uma viagem de quatro dias eram quatro compromissos iguais | Uma faixa só na grade; "dia 2 de 4" nas outras telas | Sem campo novo: é a repetição diária com fim que já existia, e a versão de antes a lê |
| As duas colunas do computador tinham uma largura só | A borda se arrasta, anda com as setas e volta com dois cliques; três larguras prontas | A agenda nunca fica com menos de 480 px |
| No celular, a Semana só trocava pelas setas do alto | O dedo de lado troca, como já trocava o Mês | Um gesto só para as duas |
| "Agora, até 11:00" tinha 28 px de alvo; em 320 px, as setas da Semana saíam da tela | 44 px; margem de 16 até 344 px | O desenho já dizia 44, e o teste olhava a regra, e não o tamanho na tela |
| Abrir no computador com a agenda no celular dava numa grade em branco | "Trazer a agenda do celular", no aviso do pé da tela | O caminho existia, escondido nos Ajustes |

### A letra: medida, e mantida

Cinco famílias foram postas ao lado da IBM Plex Sans, com o mesmo texto da agenda. Para 100 px de letra, peso 600:

| | Plex | Inter | Geist | Manrope | Source Sans 3 |
|---|---|---|---|---|---|
| Largura média de uma letra | 49,7 | 52,2 | 51,4 | 50,8 | 45,7 |
| Altura das minúsculas | 52 | 55 | 54 | 54 | 49 |
| Arquivo | 44 KB | 47 KB | 28 KB | 23 KB | 28 KB |

Todas têm algarismos da mesma largura. Descontada a altura das minúsculas, que é o que o olho lê, todas ocupam quase o mesmo (2,5 % entre a menor e a maior): trocar não faria caber mais nome. A Plex é a que
melhor separa I, l e 1, já está guardada para funcionar sem internet e é parte da cara do app. A Segoe UI Variable só existe no Windows 11.

### Escolhas, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| Os papéis são fixos, e o tema só lhes dá cor | Um tema poder mudar canto, sombra ou letra | Quem troca de tema não reaprende a tela, e um teste só vale para todos |
| O que se toca é a cor calma da paleta; o presente, a viva | A cor mais viva em todo botão | Botão se vê o tempo todo; vermelho em todos eles vira alerta |
| Duas cores para o que se toca, prontas | Um seletor de cor livre | Qualquer cor quebraria o contraste; as duas já vêm medidas |
| A Rotina é uma folha à parte | Gráficos na agenda | A tela de todo dia continua sem números que ninguém pediu |
| "Sem resposta" | "Atrasado" ou "não feito" | A hora passou e a pessoa não disse: é só isso que o app sabe |
| Sem término dito, o que coincide não é afirmado | Contar a hora suposta | 1 h é suposição do app, e não um choque |
| A dica da Semana no celular passou a falar do dedo de lado | Uma dica nova | Quem já fechou a de antes não vê a nova: o gesto está dito na entrega |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas com perguntas diferentes. Não é uma revisão independente. Cada achado foi reproduzido antes de corrigido.

- **O círculo de concluir em cima do nome do bloco**, em 1280 × 720 e com 200 % de zoom, desde a v33. Nenhum teste via: agora a geometria falha com "o círculo em cima do nome", e falha na v34.
- **"Com dois ao mesmo tempo" dizia menos do que era:** só contava o que coincidia entre categorias diferentes. Na semana de referência, 1 h em vez de 2.
- **Rolando a Rotina, uma tira de 4 a 8 px do que passava aparecia por cima da barra da semana.**
- **A atenção do Nordic Light se confundia com a madeira do presente**, medida na tela e não na tabela de cores.
- **A Rotina contava 1 h para o que não tem término e não dizia.** "Como se conta" passou a dizer.

Contestado e mantido, com motivo:

- *Doze temas é muito.* São os dez pedidos e os dois de sempre. A tela os separa em escuros e claros, e o `THEMES.md` pede um motivo para o décimo terceiro.
- *O relógio de 12 horas.* 24 h é como se diz a hora no Brasil, e a grade depende disso.

### Expectativas de teste mudadas, e por quê

- `tema.test.mjs`: os mesmos mínimos de contraste e as mesmas exigências, agora para doze temas em vez de dois, e com um fundo a mais (`--painel`). O papel de cada matiz ("a ação é um petróleo") vale para os dois
  originais; nos outros, o que se cobra é a distância entre os papéis.
- `aseguir.test.mjs`: cobrava uma regra de estilo que não dava os 44 px que prometia. Agora cobra os 44 da própria linha.
- `design.test.mjs`: uma folha a mais, e as medidas que o script escreve na Rotina e nas faixas. `mesa.test.mjs`: as duas larguras na lista de preferências.
- `busca.test.mjs` e `papel.test.mjs`: o texto da regra que procuram no código, que mudou de forma; o comportamento é o mesmo.
- `rotina.test.mjs`: de 60 para 90 minutos, no caso do segundo achado de cima.
- `sw.test.mjs`: o número da versão.

### Evidências

- **Testes:** 1.032 do app e 121 do servidor, todos passando (na v34, 1.000 e 121). Dos novos, 32 são das regras da aparência, da Rotina, dos vários dias e das colunas.
- **Em navegador, no código desta versão:** aparência 114, Rotina 54, celular 88, dois aparelhos 41, computador 421, papel 276, voltar atrás 69, a régua em 420 minutos e as 65 conversas por voz. Nenhum erro.
- **As cenas de dois aparelhos de antes**, 24, com um servidor só do teste nesta máquina: todas certas, com 60 fotos no meio.
- **Contraste na tela pronta**, contra o que está de fato atrás de cada texto, nos doze temas e com as duas cores: no celular, a Agenda, o Mês, a ficha, o formulário, o secretário, a Aparência e a Rotina; no
  computador, a Semana, o Dia com a coluna, o menu, os comandos e a Rotina. As Listas e os Ajustes foram olhados em alguns temas, e usam as mesmas cores.
- **No papel**, cada elemento sai com as mesmas cores e medidas em cinco temas, nas três telas do calendário.
- **A tela original não mudou:** 9 telas do celular comparadas ponto a ponto com a v34, no Petróleo e no Papel. Sete iguais; a Semana (a dica) e os Ajustes (a Aparência) mudaram de propósito.
- **O tempo**, com 1.000 compromissos, as duas versões alternadas no mesmo navegador, em milésimos de segundo, o melhor e o do meio:

| | Agenda | Semana | Mês | Semana seguinte |
|---|---|---|---|---|
| Computador, v34 | 25 / 28 | 25 / 30 | 13 / 15 | 10 / 13 |
| Computador, v35 | 25 / 33 | 25 / 32 | 12 / 14 | 11 / 14 |
| Celular, v34 | 17 / 21 | 6 / 9 | 5 / 9 | 3 / 5 |
| Celular, v35 | 15 / 20 | 6 / 10 | 6 / 9 | 3 / 5 |

- **Trocar de tema** com 1.000 compromissos: 19 no computador e 8 no celular, no meio de 20 trocas. Nada é redesenhado: a rolagem, o dia escolhido, o que se escreve e o secretário ouvindo continuam onde estavam.
- **No ar, em 24/12/2026:** dois navegadores com a v34 instalada antes de publicar, um como celular e um como computador, passaram sozinhos para a v35 em 3,7 e 3 segundos, com os mesmos dados e na mesma aba,
  e abriram sem internet. No site publicado, experimentar, cancelar e aplicar um tema, reabrir já nele, deslizar de lado, puxar a borda da coluna e abrir a Rotina: 11 conferências no celular e 12 no computador, nenhuma falha.

### Limites aceitos

- O ícone e a tela de abertura do app instalado vêm do arquivo de instalação: ficam no petróleo original em qualquer tema.
- No Mês, uma viagem ainda é um nome por dia, com "dia 2 de 4".
- A primeira abertura desta versão baixa 570 KB, 4 % a mais do que a v34. Depois, o app abre da cópia guardada.
- O tamanho do texto é de cada aparelho, e nunca viaja.
- O tempo livre da Rotina é uma estimativa: só o que tem hora ocupa o dia.

### O que não dá para conferir aqui

Os temas na tela de um celular de verdade, na rua e à noite (uma tela AMOLED mostra os pretos de outro jeito); o dedo de lado numa mão só; um leitor de tela falando; e o tema viajando entre os aparelhos da
pessoa, que aqui foi conferido com dois navegadores e uma cópia do servidor rodando nesta máquina.

### Pendências

- O retorno da pessoa sobre o secretário por voz: até ele, nada muda ali.
- O teste com três pessoas que nunca viram o app.

### Para uma próxima rodada

- O secretário responder "quantas horas de treino nesta semana?": a conta já existe em `rotinaDaSemana`; falta a pergunta.
- A viagem como faixa também no Mês.
- No título ditado, "para a" antes de lugar virar "à", junto com o que o retorno do secretário trouxer.
- Para voltar à v34: a marca `v34-antes-dos-temas` no repositório.

## v33, 24/12/2026: sexta rodada, o computador

**De onde partiu.** Um pedido da pessoa: uma versão de computador com decisões próprias, com o calendário no centro, as quatro áreas dela à vista e o mouse e o
teclado valendo de verdade. A v32 no computador era a do celular com mais largura: bem alinhada, e com pouco dentro. Antes de mexer, seis telas foram
fotografadas e medidas com uma rotina inventada (três torras numa manhã, acordeão na quarta, treino cinco vezes na semana, uma feira de 12 horas, três
compromissos na mesma hora). Doze agendas e nove sistemas de desenho foram lidos; a comparação está em `DESKTOP_DESIGN.md`, com o que ficou de fora.

### Problemas e mudanças

| Medido na v32, no computador | O que mudou | Por quê |
|---|---|---|
| A agenda usava pouco da tela: em 1366 × 768, a Semana mostrava 10,7 horas e o Mês ocupava 32 % da janela; em 1024, o Mês só tinha pontos; em 1920, quase metade da Agenda era vazio | Uma barra no alto, o mês pequeno e as categorias à esquerda, o dia à direita, e a agenda com todo o resto, de uma borda à outra | O calendário é a tela; o resto serve a ele |
| Três das quatro cores de fábrica eram da mesma família marrom, e só apareciam numa barra de 3 px | Índigo, cobre, ameixa e verde-água, no fundo do bloco em tom baixo e na barra em tom cheio | As quatro áreas têm de se achar de relance. A cor nunca vai sozinha: há a barra, o nome e a forma |
| Não havia como ver uma área só | Caixas por categoria, "só", "Esconder tudo" e até 8 combinações com nome | O que está escondido vira uma faixa riscada: nunca parece livre, e continua valendo para conflito e horário livre |
| Três na mesma hora viravam "De…", "I", "Vi…" | Lado a lado só quando dá para ler; senão, em cascata, com o nome de todos à vista | |
| Marcar quarta, das 19 às 20, no Forró: 4 cliques, e escrever. Mudar a duração: 4 cliques | Arrastar no vazio marca do começo ao fim; a borda do bloco muda a duração; F2 e E, o nome e o resto | O que se faz com uma mão no mouse não pede formulário |
| Pelo teclado, só Ctrl+Z, Ctrl+Y e as setas dos calendários | Letras para ir, criar e pesquisar; setas para mudar a hora, o dia e a duração; Ctrl+K para o resto | Tudo o que se arrasta tem tecla |
| O botão direito era o do navegador | O menu do compromisso, do vazio e do dia, com a letra de cada ação ao lado | |
| Quanto tempo livre havia, só perguntando ao secretário | A coluna do dia: o que acontece agora e quanto falta, o que vem, os vãos, o que coincide e o que ficou sem folga. "Encontrar horário", com a duração | |
| Um compromisso aberto tapava a agenda ou ficava em cima dela | Com largura, ele abre na coluna do dia, e a grade fica inteira à vista | |
| As setas da semana ficavam a 1.570 px uma da outra, e o título não dizia o ano | Anterior e próximo juntos, à esquerda, no mesmo lugar em todas as visualizações | |
| As visualizações eram três, e a Semana não mostrava as horas de antes das 6 | Dia, 3 dias, Semana, Mês, Agenda e Listas; de 0 a 24 h, abrindo no período de costume, com o que ficou fora contado em cima e embaixo | |
| As Listas eram uma coluna de nomes, uma tela por lista | Todas abertas, em colunas, para riscar sem entrar em nenhuma | |

### Escolhas, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| A Semana continua começando hoje | Domingo ou segunda | Foi a escolha da pessoa, na segunda onda. As outras estão em "Exibição" |
| A folha pequena é o formulário de sempre com quatro campos à vista | Um editor novo | Uma leitura só do que se escreve, uma regra só de salvar. "Mais opções" abre o resto no lugar, com tudo o que já foi escrito |
| Ctrl+K leva um pedido ao secretário por escrito, com o microfone desligado | Entender pedidos na janela de comandos | Quem marca, muda e apaga falando ou escrevendo é uma conversa só, com a mesma confirmação |
| As preferências da tela ficam no aparelho | Viajar para o celular | Altura da hora e colunas são da tela, e não da agenda |
| As letras vêm ligadas | Pedir para ligar | Nenhuma vale num campo de texto; um botão desliga todas |
| Três recusas da v31 revistas: as letras, esticar o bloco e uma coluna que divide a tela com a agenda | Manter a recusa | Lá, ninguém tinha pedido, e o "cartão" bastava. Agora foram pedidas, e a coluna tem o que mostrar mesmo sem nada escolhido |
| As cores de fábrica mudam nos dois aparelhos, uma vez, e só onde a pessoa nunca escolheu outra | Só no computador | A mesma área com duas cores, uma em cada aparelho, seria pior do que a mudança |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas com perguntas diferentes (composição, geometria, tipografia, calendário, produtividade, ergonomia, acessibilidade,
código, testes, uso). Não é uma revisão independente. Cada achado foi reproduzido antes de corrigido.

- **Desfazer um arrasto levava a grade à meia-noite**, e o bloco que se esticasse logo depois ia longe demais, porque a grade rolava sozinha com o mouse na borda.
- **Andar com o Tab pela barra dos dias** rolava a grade para o começo do dia, sete vezes numa volta. Sobrou uma: um bloco que começa mesmo à meia-noite.
- **Aberta tarde da noite, a Semana escondia o que ainda vinha.** As duas horas depois de agora passaram a caber sempre na primeira vista.
- **O aviso com "Desfazer" cobria a noite na grade.** Mora agora no pé da coluna da esquerda.
- **Os dois cliques no Mês não faziam nada:** o primeiro redesenha a grade, e o navegador deixa de avisar o segundo.
- **Imprimir do celular trocava a tela para o desenho do computador** no meio da impressão, porque a largura passa a ser a da folha.
- **Nomes cortados com uma linha inteira ocupada pela hora.** O nome vale mais: em 1366, de 9 para 4 cortados entre 28; em 1024, de 14 para 10.
- **A hora dos blocos curtos não chegava a quem ouve a tela.** Sai da vista, mas não do nome falado.
- **"Agora" aparecia duas vezes na coluna do dia**, e um dia com 17 horas de compromisso não se distinguia de um com 5.
- **A linha de agora parecia tracejada** por cima da faixa do que o filtro esconde; **a prévia mostrava a frase crua**, com a data e a hora que saem do nome ao salvar.
- **Trocar de semana com 5.000 compromissos** estava mais lento do que na v32. Medido e corrigido.
- **O contraste da letra do atalho** na linha acesa do menu era 4,23:1.
- **Nada na tela dizia o que o mouse faz.** Uma dica, uma vez só, embaixo das categorias.
- **Arrastar uma ocorrência de série para outra hora mudava só ela, e não dizia o caminho para as outras.** O aviso oferece "Nos próximos também", como já
  oferecia ao esticar; os dois passos voltam juntos com Ctrl+Z.
- **Uma cópia ia sem as fotos em silêncio.** O aviso passou a dizer.
- **O bloco sem término crescia uma linha à toa** quando o nome já tinha tomado a da hora. Quem achou foi um roteiro da v20, de propósito mantido na bateria.
- **Três enganos nos próprios roteiros**, e não no app: um acusava a prévia, que ninguém toca; outro cobrava a hora de blocos em que ela já não cabia; e um clique
  de mentira rolava a grade antes de clicar.

Contestado e mantido, com motivo:

- *No Dia, um bloco atravessa a tela.* A largura é a do dia inteiro; o que importa ali, o tempo, é a altura, e a lista está ao lado.
- *A coluna do dia continua aberta na Agenda, que já é uma lista.* Fechar e abrir a cada troca mudaria a barra e a agenda de lugar.

### Expectativas de teste mudadas, e por quê

Mudou o que o teste descreve, porque a tela mudou de propósito. O motivo está escrito em cada um. Uma regra foi **aberta a pedido**: a paleta não tinha nada na
faixa do roxo, e o Forró e o Pessoal passaram a ameixa e índigo. Só esses dois entram nela; a distância do coral, do lilás e da lavanda vale para todos.

No repositório:

- `papel.py` e `voltar.py` já não contam que o app abra na Agenda: no computador, quem nunca escolheu abre na Semana.
- `estado.test.mjs` e `categorias.test.mjs`: as cores de fábrica, e a regra de cima.
- `busca.test.mjs`: a consulta também é lida como um período, o que a normaliza até 8 vezes em vez de uma. A exigência é a mesma: o trabalho é da consulta, e não
  dos 500 compromissos. E, no computador, a agenda acompanha com a busca aberta, porque está à vista.
- `design.test.mjs`: as medidas que o script escreve na grade nova, e o corte do computador, que agora inclui a janela estreita com mouse.
- `sw.test.mjs`: o número da versão.

Nos roteiros de fora do repositório:

- As cores de quem atualiza: as três de fábrica mudam uma vez, e abrir de novo não muda nada. O roteiro cobra as duas coisas, e que nada mais mude.
- "Hoje", as setas e o período ficam na barra do alto, sempre; o dia escolhido no Mês é contado na coluna do dia; Ajustes é só o ícone, com o nome falado.
- O compromisso abre na coluna do dia a partir de 1500 px; numa linha da largura toda, o cartão fica embaixo ou em cima dela; uma janela estreita com mouse é
  computador, e a ficha não vira folha.
- A dica da primeira vez saiu do alto da grade.
- O nome de um bloco pode tomar a linha da hora: são até 4 linhas, no mesmo tamanho de bloco. O limite passou a ser esse tamanho (78 px), como na v32.
- Um roteiro desta rodada ainda esperava o nome em minúscula, depois que a inicial passou a ser maiúscula.
- A rede lenta: só o prazo do roteiro, porque o servidor dele não comprime e a página cresceu.

### Evidências

A mesma rotina inventada, nas duas versões, na Semana e no Mês:

| | v32 | v33 |
|---|---|---|
| 1366 × 768, Semana: parte da janela, horas à vista, nomes cortados de 28 | 61 %, 10,7 h, 8 | 76 %, 15,8 h, 4 |
| 1920 × 1080 | 71 %, 17,6 h, 5 | 66 %, 15,8 h, 1, com as duas colunas abertas |
| 1024 × 768 | 54 %, 10,4 h, 21 | 70 %, 15,8 h, 10 |
| 1366 × 768, Mês: parte da janela, nomes escritos, dias com "mais" | 32 %, 49, 7 | 76 %, 65, 2 |
| 1024 × 768, Mês | 12 %, nenhum | 70 %, 65, 2 |

O tempo, em milésimos de segundo, no Chromium, em 1920 × 1080, medianas, as duas versões alternadas na mesma hora:

| Compromissos | 10 | 100 | 500 | 1.000 | 5.000 |
|---|---|---|---|---|---|
| Abrir a Semana (aba) | 11 → 21 | 22 → 35 | 24 → 25 | 29 → 34 | 63 → 66 |
| Abrir o Mês (aba) | 6 → 11 | 17 → 21 | 12 → 13 | 18 → 22 | 53 → 48 |
| Semana seguinte | 6 → 15 | 26 → 16 | 11 → 13 | 13 → 15 | 51 → 75 |
| Da tecla à lista, na busca | 158 → 158 | 161 → 162 | 166 → 167 | 166 → 169 | 166 → 170 |
| Abrir o app, já na Semana | | 210 → 210 | | | 330 → 420 |

Até 1.000 compromissos, a diferença fica em 13 milésimos; na busca, quase tudo é a espera de 150 ms por mais uma letra. Com 5.000, abrir leva 0,09 s a mais: há
duas colunas e filtros para montar. Tirar o segundo desenho que o app faz ao abrir foi tentado e não mudou nada que se medisse: ficou como estava.

- **Testes:** 997 do app e 121 do servidor, todos passando (na v32, 963 e 121). Dos novos, 32 são das regras da mesa, em `mesa.test.mjs`.
- **A tela do computador**, `computador.py`: 393 conferências. Com 10 defeitos plantados de propósito, um por vez, ele acusou os 10.
- **Geometria:** 27 combinações de janela (640 a 3840 px) e zoom (90 % a 200 %), em seis visualizações, sem corte, sem desvio e sem rolagem de lado.
- **Acessibilidade medida:** 20 estados da tela em cada tema, sem texto abaixo de 4,5:1, controle sem nome ou foco sem anel. E 4.111 alvos, em três densidades:
  o menor tem 24 px.
- **Roteiros no navegador, de todas as rodadas:** 126, com 4.091 conferências. As conversas por voz, as 65, certas; o papel (276), o voltar atrás (69) e a régua (420).
- **O celular ficou como estava:** 72 telas, em cinco tamanhos, claro e escuro, comparadas ponto a ponto com a v32: nenhuma diferença, com as mesmas cores
  escolhidas nas duas. O que muda lá são as três cores de fábrica.
- **Dois aparelhos ligados:** 29 cenas, 330 conferências, com um servidor só do teste nesta máquina: ligar, mudar e apagar dos dois lados, séries, listas,
  fotos, avisos, queda da rede, troca de versão e parar. Rodaram depois de publicar, quando deviam ter rodado antes: um defeito foi ao ar, e a v34 o corrige.
- **Quem só atualiza:** abre na v33 os dados das versões 12, 18 e 21 a 32, sem perda.
- **Nos programas instalados:** Chrome 159 e Edge 159.
- **No ar, em 24/12/2026:** dois navegadores com a v32 instalada antes de publicar, um como celular e um como computador, passaram sozinhos para a v33 em 3 a 4
  segundos, com os mesmos dados e na mesma aba, e abriram sem internet. Num aparelho limpo: 55 conferências no celular, 14 no Chrome e 14 no Edge.

### v34, no mesmo dia: as cores com outro aparelho ligado

**O defeito.** Com o celular e o computador ligados, as cores novas apareciam ao abrir e voltavam às de antes na primeira ida ao servidor. Ao trocar de versão o
app relê tudo, para entender o que a versão de antes deixava de lado, e nessa releitura o que ele mesmo tinha mudado ao abrir perdia até para um registro igual
ao combinado, em que ninguém tinha mexido. A limpeza dos Apagados voltava do mesmo jeito. Nenhum compromisso, lista ou foto se perdia.

**O que mudou.** O que chega igual ao combinado não é mudança de ninguém: a daqui fica, tenha sido da pessoa ou do app. O que a pessoa fez no outro aparelho
continua valendo mais do que o que o app mudou sozinho. Num aparelho ligado que passou pela v33, as cores de fábrica são trocadas de novo, uma vez; a que a pessoa
escolheu fica.

**Por que passou.** A bateria de antes de publicar olhava um aparelho por vez. Três testes novos em `sincronia.test.mjs` seguram a regra (dois falham no código da
v33), e as cenas de dois aparelhos passam a rodar antes de publicar.

**Conferido.** 1.000 testes do app e 121 do servidor; as 29 cenas, com os dois aparelhos atualizados em ordens diferentes e com os dois vindos da v33; de novo, a
tela do computador (393), as 65 conversas, o papel, o voltar atrás e a régua; e, no ar, a passagem da v33 para a v34 em 4 segundos, nas duas telas.

**Três expectativas das cenas mudaram.** Duas cobravam que a foto não saísse do aparelho, regra que a v30 mudou a pedido da pessoa (a v32 já falhava nelas); agora
cobram que ela viaje. E "nada mudou no aparelho" aceita a marca `agenda.cores`, e só ela.

### Limites aceitos

- Um compromisso de vários dias continua sendo a ida e a volta, ou uma repetição: seria um campo novo, que um celular na versão de antes não entenderia.
- Em 1024 px, com as duas colunas e sete dias, cada dia tem 103 px: 10 de 28 nomes ainda se cortam. Passar o mouse, focar ou abrir mostra o nome inteiro.
- Numa janela baixa, o cartão de uma linha larga pode cobrir a ponta direita da linha ao lado; o nome e a hora ficam à vista.
- Alvos de 32 px na barra e nas colunas (28 na densidade compacta) e de 24 ou mais na grade e no mês pequeno, que é o que a WCAG 2.2 AA pede. Com o dedo, 44.
- A primeira abertura desta versão baixa 545 KB, 9 % a mais do que a v32. Depois, o app abre da cópia guardada.
- Não se escolhem vários compromissos de uma vez, e não há visão do ano.

### O que não dá para conferir aqui

O mouse e o teclado foram os de um navegador comandado por programa, no Chrome e no Edge instalados. Falta a mão de alguém: o trackpad de um notebook, um monitor
largo de verdade, um leitor de tela falando, a tela ampliada do Windows e a agenda real, com os nomes dela.

### Pendências

- O retorno da pessoa sobre o secretário por voz e sobre esta versão no computador dela.
- O teste com três pessoas que nunca viram o app.
- Compromisso de vários dias, quando os dois aparelhos estiverem na mesma versão.
- Escolher vários de uma vez, se o uso pedir.
- Trazer as cenas de dois aparelhos para o repositório: hoje rodam de fora dele, e ninguém é lembrado de rodá-las.
- Para voltar à v32: a marca `v32-antes-do-computador` no repositório.

## v32, 24/12/2026: quinta rodada

**De onde partiu.** Na régua de sempre a v31 não tinha defeito novo. Horas de uso simuladas, sem fechar o app, e a rolagem num celular 4 vezes mais lento
também estavam em ordem. Esta rodada mediu o que nenhuma tinha medido: quanto o app **entende** do que a pessoa escreve e fala, o que sobra depois que o aviso
some e o que sai na impressora. As frases foram escritas antes de olhar o código, e cada conjunto foi medido uma vez só: é daí que saem os números de baixo. E
fez as duas pendências da v31: mais jeitos de repetir, e mudar um item de lista.

**Confirmado pela pessoa em 23/12/2026:** no celular dela, "Enviar" abriu a janela de compartilhar. A v31 tinha deixado isso como algo que não dava para
conferir aqui.

### Problemas e mudanças

| Medido na v31 | O que mudou | Por quê |
|---|---|---|
| De 45 jeitos de pedir uma repetição, a folha entendia 10 e a voz, 14. O resto ficava no título, calado, e o compromisso saía um só | 42 em cada uma: "a cada 3 meses", "dia sim, dia não", "toda 1ª segunda do mês", "todo dia menos domingo", "por 8 semanas", "os sábados de janeiro". No Repete, "Outro intervalo…" e a semana do mês. A que o app não sabe fazer ele diz: "Não sei repetir… Fica no título" | O que a pessoa pediu e não aconteceu tem de aparecer antes do "Salvar" |
| De 45 perguntas ao secretário, 6 tinham resposta. A maior parte virava um compromisso novo, e "paguei a conta de luz?" marcava a conta como paga | 38 respondidas: o que passou, o primeiro e o último, quanto falta, onde, até que horas, feriados, o que está numa lista. **Uma pergunta nunca marca nem muda nada**; sem resposta, ele diz que não sabe, com "Marcar assim mesmo" | Perguntar e sair com a agenda mudada é o pior erro que um secretário comete |
| Mandar mudar, falando, criava outro: "muda a reunião pras 11" virava "Muda a reunião para 11"; "das 10 pras 11" era lido 10:50; "o dentista não é mais quinta, é sexta" deixava dois dentistas. De 20 jeitos, 4 mudavam | "Pras" é hora, na fala e na folha; contar a mudança também muda. 17 de 20 (10 na medida cega) | O "pras" é como se fala |
| Uma conta virava uma hora inventada: "pegar as duas caixas amanhã" ia para as 14:00. Nas 14 frases medidas, as 14 | São duas caixas, sem hora | "Nada é inventado" já era regra, e estava furada |
| "Apaga o balé", sem balé na agenda, marcava "Apaga o balé"; "cancela tudo de amanhã", "Cancela tudo" | "Não achei “balé” na agenda", com "Marcar assim mesmo"; e "tudo de uma vez eu não sei", com o dia na tela | Uma ordem que não dá para cumprir se responde |
| De 20 jeitos de escrever um dia, a folha lia 6, e o secretário lia outros | 17, com um leitor só para os dois. "Dias 14 e 20 às 10h" acende os dois e marca um compromisso em cada. "Quinta, dia 30", quando 30 é quarta, vira pergunta | A mesma frase tem de valer o mesmo em todo lugar |
| Depois de 8 segundos não havia volta. E o "Desfazer" de uma lista apagava o que tinha sido riscado depois dele | Ctrl+Z e Ctrl+Y, 20 passos; "desfaz" e "refaz", ao secretário. Desfazer é juntar: volta só o que aquela mudança mudou | A regra de juntar já existia, entre os dois aparelhos |
| Ctrl+P imprimia uma página só, em cinza-claro, com botões e abas; a Semana, sem o nome de nenhum compromisso | A aba da tela, escrita por inteiro numa folha feita para isso; as listas saem com o quadrado para riscar à caneta | É um uso de computador, e estava quebrado |
| Um item escrito na lista errada: apagar e escrever de novo | "Levar para", na edição, com um toque | Pendência da v26 |
| Na régua da Semana, a hora de agora cortava ao meio o rótulo vizinho em 14 minutos de cada hora, e no alto entrava embaixo do cabeçalho | O rótulo encostado some por aqueles minutos, e ela não passa do cabeçalho: nenhum corte em 420 minutos conferidos | Era visto todo dia no computador |
| A dica da primeira vez, na Semana do computador, ficava fora da vista: a semana abre rolada até agora (259 px, à noite, em 1366 × 768) | Mora na barra do alto, que não rola | Uma dica que ninguém vê não ensina |
| Com a letra dobrada, em 320 px, o aviso do pé virava uma palavra por linha, e "Este e os próximos" passava do fim da tela, com o "Cancelar" fora do alcance | Os botões descem para baixo da frase; a pergunta rola | |
| Com a letra do navegador em 150%, os dias do mês pequeno se emendavam ("domseg") | Fica a primeira letra, como no Mês | |

### Escolhas, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| Vários dias numa frase viram compromissos independentes | Uma repetição | "Dia 14 e dia 20" não é uma regra. Cada um se move e se risca sozinho; "Toda semana: seg, qua e sex?" fica a um toque |
| Perguntar quando há dois dias possíveis | Escolher o mais provável | Um compromisso no dia errado é pior do que uma pergunta |
| O dia só provável ("fim do mês", "Ceia de Natal") é oferecido, e o texto fica | Escolher e tirar do título | "Natal" também é uma cidade |
| 20 passos, só enquanto o app está aberto | Um histórico guardado | Seria mais uma cópia da vida da pessoa no aparelho, e desfazer amanhã o de hoje é outra coisa: para isso existem os Apagados |
| A regra nova viaja num campo à parte (`regra.mais`) | Mudar a regra que já existia | O outro aparelho pode estar na v31. Ela não entende o campo, não o apaga e não inventa um dia a mais |
| No papel, uma folha própria | Ajustar a tela para impressão | A tela mostra um pedaço por vez, de propósito; o papel tem de mostrar tudo |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas separadas: a releitura das 3.500 linhas mudadas, 15 mil frases sorteadas, e a medição com as frases guardadas. Não é
uma revisão independente. Cada achado foi reproduzido antes de corrigido.

- **A regra "uma pergunta nunca marca" estava furada.** Ela era uma lista de jeitos de perguntar. Em 45 perguntas novas, com o verbo no meio ("já passou o
  dentista?", "a oficina abre sábado?"), 18 ainda viravam compromisso (39 na v31). A regra virou do avesso: com o "?", é pergunta, a não ser que mande, que só
  diga o nome, ou que convide. Restou 1, que é mesmo um pedido. Em outras 40, escritas depois e medidas uma vez só: 30 na v31, 2 aqui, já corrigidas.
- **A comparação frase a frase entre as versões** (4.800 frases) achou o que as frases escritas não achavam: o "pras", as contas que viravam hora, e dois
  pedidos que esta rodada tinha estragado ("você marca dentista quinta às 10?" e "dá pra mudar o dentista pra sexta?").
- **"Posso marcar"** nasceu largo demais: "posso marcar uma reunião sexta às 15h?" parou de marcar. Agora, com nome, é um pedido, e ele confere antes; com
  "algo" ou "alguma coisa", pergunta pelos horários livres.
- **"Almoço de Natal às 13h"**, dito ao secretário, ia para hoje. Agora ele pergunta o dia.
- **"Pilates às seg e qua"** virava uma data só, com o título cortado.
- **No meio de uma conversa**, "já paguei a conta de luz?" era lido como desistência.
- **A resposta do secretário se repetia**: o título dizia o que a linha logo abaixo já mostrava. Ficou só a resposta.
- **O mês com um dia maior do que a folha** saía com a primeira página em branco: 11 folhas onde cabiam 6.
- **No papel, a cor da categoria não tinha nome**, contra a regra do próprio sistema.
- **Num app vazio, o primeiro compromisso de todos** não voltava com Ctrl+Z.
- **Com a letra dobrada**, a barra da categoria ficava solta no meio da resposta, e a lista achada na busca, longe do ícone dela.
- **Ler tantas repetições tinha um preço**: num celular lento, a letra que completa o primeiro dia ("dentista qui…") passou a segurar a tela pelo dobro do
  tempo da v31. Agora só se procura o que a frase dá pista de ter, e ela ficou mais rápida do que na v31. As duas leituras deram o mesmo em 27 mil frases
  sorteadas.
- **A conta da régua estava inflada**: o roteiro acusava 122 de 420 minutos na v31, mas em boa parte deles o rótulo ficava todo coberto, o que não se nota.
  Contado pela tinta na imagem, são 14 minutos por hora.
- **Três defeitos nos próprios roteiros**, e não no app: o da impressão media as folhas seguintes com a cara da tela; o do minuto deixava o relógio virar no
  meio da comparação; e a auditoria cortava, por tempo, as duas partes maiores.

Contestado e mantido, com motivo:

- *"Marca torra no Centro" vira "Torrar no Centro".* É o estilo dos títulos desde a v26: uma ação.
- *A folha marca três compromissos em "academia seg, qua e sex 7h", e não uma repetição.* Sem "toda", ninguém disse que se repete. A pergunta fica ao lado.

### Expectativas de teste mudadas, e por quê

- `repete-frase.test.mjs`: "dia sim, dia não", "toda quarta de janeiro", "toda primeira segunda do mês", "todo dia menos domingo" e "toda última sexta do mês"
  saíram da lista do que o app não sabe repetir, porque agora sabe. "Em 3 dias úteis", "até o quinto dia útil" e "seg e qui 7h" saíram da lista do que não é
  lido, porque a folha passou a ler esses dias. O que continua sem saber continua lá, agora com o aviso cobrado.
- `voz/validacao-5.json`, um caso: a fala diz "sexta sim, sexta não", e o gabarito tinha deixado isso de fora. Ficou mais exigente.
- `tema.test.mjs`: só o endereço da regra, porque o bloco de cores do tema Papel vale também para a folha impressa.
- `aviso.test.mjs`: só o que o teste põe no lugar da tela, com as funções novas. `sw.test.mjs`: o número da versão.
- Fora do repositório, três roteiros: dois contavam com a atualização de antes da v31, e um, com uma repetição onde agora há um compromisso em cada dia.

### Evidências

Frases escritas antes de olhar o código e medidas uma vez só, nas duas versões:

| | v31 | v32 |
|---|---|---|
| 45 jeitos de pedir uma repetição: a folha entende | 10 | 42 |
| Os mesmos 45, falados: o secretário entende | 14 | 42 |
| 20 jeitos de escrever um dia: a folha entende | 6 | 17 |
| 45 perguntas ao secretário: vêm com a resposta certa | 6 | 38 |
| 40 perguntas com o verbo no meio: viram um compromisso | 30 | 2 |
| 20 jeitos de mudar um compromisso, falando: muda mesmo | 4 | 10 |
| 14 contas ("pegar as duas caixas"): sem uma hora inventada | 0 | 14 |

O mesmo gesto, com os mesmos dados:

| | v31 | v32 |
|---|---|---|
| A Semana impressa: nomes de compromisso no papel, de 11 | 0 | 11 |
| 900 compromissos impressos: folhas da Agenda, da Semana, do Mês e das Listas | 1 em cada, com o que coubesse | 14, 4, 6 e 6, com tudo |
| Minutos de cada hora com um rótulo cortado na régua da Semana | 14 | 0 |
| A letra mais lenta ao escrever "dentista quinta às 15h", processador 4 vezes mais lento, em três medidas | 18, 37 e 186 ms | 11, 17 e 99 ms |
| Uma mudança desfeita depois que o aviso some | não | 20 passos, com Ctrl+Z ou "desfaz" |

- **Testes:** 963 do app e 121 do servidor, todos passando (na v31, 899 e 121). As 65 conversas por voz, certas (60 na v31).
- **Telas auditadas:** 2.728 na lista de sempre e 468 nas cenas novas: os mesmos 31 tipos de achado, todos já conhecidos.
- **O que já estava bom ficou como estava:** 20 telas do dia a dia comparadas ponto a ponto com a v31, em celular e computador, claro e escuro. Só uma mudou: a
  Semana do computador, na dica que passou para a barra.
- **Roteiros no navegador:** 126, com mais de 4 mil conferências, na versão final. E os da casa, em `testes/tela/`: o papel (276), o voltar atrás
  (69) e a régua (420 minutos).
- **Frase a frase, entre as duas versões:** 4.800 frases dos testes e 13 mil sorteadas. Só mudou o que se quis mudar.
- **Dois aparelhos ligados:** 24 cenas, com 282 conferências, e mais 12 de desfazer uma mudança que o outro aparelho já recebeu.
- **Um aparelho ainda na v31:** 1.647 séries da v32 passaram por ela e voltaram inteiras; 5.376 mudanças foram desfeitas e refeitas sem sobrar diferença.
- **Quem só atualiza:** abre na v32 os dados das versões 12, 18 e 21 a 31, sem perda.
- **No ar, em 24/12/2026:** um navegador com a v31 instalada antes de publicar passou sozinho para a v32 em 4 segundos, com os mesmos dados e na mesma aba, e
  abriu de novo sem internet. O site publicado, num navegador limpo: 55 conferências como celular, 62 como computador e 9 com a conversa por voz.
- **Voltar:** ensaiado antes de publicar. Quem passa pela v32, escreve nela e volta para a v31 não perde nada.

### Limites aceitos

- Do que ficou guardado, seis frases ainda não saem como se esperava. Três repetições são lidas de outro jeito, que também faz sentido: "na primeira terça do
  mês" marca só esse dia; "Inglês seg, qua e sex 7h", um em cada, com a repetição ao lado; "de terça a domingo", todo dia até esse domingo. Duas datas são só
  oferecidas ("Exame 05-01", "fim de janeiro"). E uma pergunta ele diz que não sabe: "quantas horas de ensaio eu tenho amanhã?".
- "Todo dia 5 e 20" e "de 8 em 8 horas" não cabem numa regra: ficam no título, com o aviso.
- "Viagem ida 26/12 volta 2/1" marca só a ida; a volta fica no título.
- Com vários dias numa frase, as fotos vão só para o primeiro compromisso.
- Desmarcar tudo de um dia de uma vez o secretário não faz: diz isso e mostra o dia. Passar tudo para outro dia ele já fazia.
- Ctrl+Z não atravessa um recarregamento, uma importação nem uma exclusão definitiva.
- Com a letra do navegador em 200% no computador, os números de dois algarismos do mês pequeno ainda se encostam.
- Um dos aparelhos na v31 pode deixar passar datas se mudar, com "Este e os próximos", uma série criada na v32.
- O papel não leva anotações nem fotos, e em preto e branco as cores das categorias se confundem.
- Tocar duas vezes seguidas em "Levar para" leva um item só, mas o segundo toque pode cair no vazio e fechar o teclado do celular.
- A página cresceu 12%: 52 KB a mais, comprimida. Só pesa ao baixar a versão nova, porque o app abre da cópia guardada.

### O que não dá para conferir aqui

O mesmo das outras rodadas: o toque num celular de verdade, o Safari do iPhone e do iPad e um leitor de tela falando. E, desta: uma impressora de verdade, o
Ctrl+Z num Mac e como o reconhecimento do celular escreve estas frases novas quando são faladas.

### Pendências

- O teste com três pessoas que nunca viram o app. Continua sendo a prova que falta para qualquer nota de uso acima de 8.
- Os passos 6 a 8 do roteiro de voz, no celular da pessoa (`ASSISTENTE_DE_VOZ.md`).
- Um modelo de linguagem para o título das falas longas: só com o sim da pessoa, porque o texto sairia do aparelho.
- "Não sugerir mais", para os lugares do "Onde".
- Para voltar à v31: a marca `v31-antes-da-quinta-rodada` no repositório.

## v31, 23/12/2026: quarta rodada

**De onde partiu.** A mesma auditoria das outras rodadas, feita na v30, não achou regressão nem defeito novo no celular, fora uns textos que
terminavam com uma palavra sozinha. Repetir a régua daria nota alta sem melhorar o app. Esta rodada mediu o que as outras não mediram: a distância
entre o olho e a mão num monitor de 1920 px, o tempo até os compromissos aparecerem com a internet ruim e o que falha sem ninguém ver. E fez os
três itens aprovados em 12/12 que a v26 tinha deixado para depois.

### Problemas e mudanças

| Medido na v30 | O que mudou | Por quê |
|---|---|---|
| Em 1920 × 940, a ficha abria no canto, a 440 px da agenda, com 60% dela vazia e a agenda apagada atrás; no Mês, tapava 3 de 3 compromissos do dia. Ver três compromissos: 5 cliques | A ficha é um cartão ao lado do compromisso, da altura do que tem a dizer, com a agenda viva em volta; outro clique troca o cartão | Ler é a coisa que mais se faz, e não pede que o resto pare |
| Arrastar com o mouse na Semana em horas não fazia nada, a não ser segurando 0,45 s; e então só mudava o dia, mesmo solto noutra hora | Arrastar sai na hora e muda o dia e a hora, com o lugar já desenhado | A posição diz a hora: soltar às 14 e continuar às 9 era a tela desmentindo a si mesma |
| O app esperava a internet para abrir, com a página inteira guardada no aparelho: os compromissos levavam 1,5 s com uma rede de 1 s por resposta, e 5,1 s com uma de 5 s | Abre da cópia guardada; a versão nova chega por trás e entra quando ninguém está usando | Consultar a agenda na rua é o uso mais comum |
| Avisos parados, aparelhos sem se falar e uma agenda sem cópia nenhuma só apareciam a quem abrisse os Ajustes | Um ponto na engrenagem, com o motivo e o botão que resolve no alto dos Ajustes; e, na ficha, "1 h antes" vira "Os avisos não estão chegando" | O app prometia avisar e não avisava. Falha calada é a pior |
| Mandar um compromisso a alguém era copiar à mão | "Enviar", com o nome, o dia por extenso, a hora, o lugar e o mapa | Aprovado em 12/12. A anotação e as fotos não vão: são de quem escreveu |
| O mesmo endereço, escrito de novo a cada vez | O "Onde" oferece os já usados | Aprovado em 12/12 |
| Com o mouse, as sugestões que passavam da borda ficavam fora do alcance (a fila só rola com o dedo) | A fila quebra em linhas | |
| 13 textos terminavam numa linha com uma palavra só | `text-wrap:pretty` nos textos corridos; o número não se separa do nome dele, nem o dia da semana do dia do mês | |

### O que a revisão interna achou, antes de publicar

Feita por quem implementou, em passadas separadas e procurando provas contra o próprio trabalho: não é uma revisão independente. Cada achado foi
reproduzido antes de corrigido.

- **O cartão tapava os círculos** da Agenda em 1366 px. Quem cedeu foi a coluna de leitura (de 720 a 540 px), e não o cartão.
- **O círculo e o cartão discordavam**: marcar "feito" na agenda, com o cartão do mesmo compromisso aberto, deixava nele o botão de antes.
- **O cinza do que já passou**, sobre o fundo do compromisso marcado, tinha 4,23:1. A primeira correção estava errada: na linha feita, os dois cinzas
  passavam a apontar um para o outro, os dois se anulavam e o nome voltava à cor forte. Virou teste.
- **No alto contraste do sistema, o ponto da engrenagem sumia**: ele era só fundo.
- **Arrastar para uma hora fora da vista não tinha caminho.** A grade subia com o mouse sobre o nome do dia, que é onde se solta para mudar só o
  dia, e ficava parada na borda das horas. Trocou de lugar.
- **Arrastando para cedo, a hora sumia.** Com a dica do alto ainda aberta, a grade subia até mostrá-la, as horas desciam para longe do mouse e o
  compromisso saía de baixo dele. Agora ela para na primeira hora. O roteiro tinha uma brecha que aceitava esse caso; ela foi fechada.
- **O minuto virava no meio do que se escreve** na lista do cartão. O cartão, que agora pode ficar aberto por horas, só se redesenha com a tela calma.
- **Na letra máxima com o "Mover" aberto**, as últimas ações da ficha ficavam fora do alcance. Agora elas rolam.
- O nome do lugar encostava na borda direita da pastilha.
- **O Esc levava o foco embora.** Com o Tab, o foco pode chegar a um botão da agenda que está debaixo do cartão. O Esc fechava o cartão e
  mandava o foco para quem o tinha aberto; agora ele fica onde está, e o botão aparece.
- **O bloco arrastado continuava aberto** no lugar de onde saiu, por cima do vizinho. E o bloco marcado, com o mouse em cima, se abria por baixo do
  cartão.
- **A duração caía sozinha para a linha de baixo**: "1 h 30" depois da data. No celular de 360 e 390 px já era assim na v30, e no cartão ficou
  igual. Ela pertence à hora, e foi para o lado dela. Escapou por dois furos na conferência: os roteiros novos do cartão rodavam sem rede, e sem a
  letra do app, que é mais larga que a do lugar dela; e a medida de palavras sozinhas contava "1 h 30" como três. Os dois foram tapados, e a lista de
  conferência do `DESIGN_SYSTEM.md` agora pede a letra de verdade.
- **"seg" e "28" se separavam** no botão "+1 semana · seg 28", em 320 e 360 px, desde outras versões. Foi a medida consertada que achou.
- **No alto contraste**, o compromisso marcado perdia o fio de cima, e a ficha, a cor da categoria.

Contestado e mantido, com motivo:

- *O nome da sugestão passa 8 px da caixa do botão.* É de propósito: ele entra na folga do ×, ao lado. Nada é cortado.
- *A versão nova recarrega a página.* Só antes do primeiro toque, com o app fora da vista ou depois de 5 minutos parado, e nunca com algo aberto,
  escrito ou por desfazer.

### Tentado e largado

- **Um painel que empurra a agenda** em vez de cobri-la: o que a pessoa acabou de olhar sairia do lugar.
- **O cartão acima ou abaixo do compromisso**, quando falta espaço dos lados: com a coluna que cede, nunca falta.
- **Atalhos de uma letra** (N, /, 1 a 4): ninguém pediu, e a WCAG 2.1.4 exige um jeito de desligar. Continua como ideia.
- **Esticar o bloco** para mudar a duração e **arrastar no vazio** para criar: o alvo teria poucos pixels num bloco de meia hora.
- **Guardar uma marca do último backup**, para contar também o que foi editado: seria um dado novo só para um lembrete. Conta o que foi criado.
- **O compromisso enviado numa linha só**: no WhatsApp, o mapa colava no texto. Ficou no formato das listas.

### Expectativas de teste mudadas, e por quê

- `sincronia.test.mjs`, duas: "sem internet não é defeito" usava uma última vez de 1970. Agora isso só vale por um dia; o exemplo passou a ser de
  minutos antes, e o caso de mais de um dia tem teste próprio, com o resultado contrário.
- `aseguir.test.mjs`, duas, e `busca.test.mjs`, uma: conferem o texto do código. O relógio do minuto e a ida ao fundo passaram a chamar também a troca de
  versão, e `fecharCamada` ganhou um parâmetro. O que cada uma garante continua escrito nela.
- `sw.test.mjs`: o número da versão.
- `design.test.mjs`, uma: o seletor do bloco que se abre ganhou a exceção do bloco com o cartão ao lado, onde o nome já está inteiro. O que se cobra é o
  mesmo, e agora das duas exceções em todas as partes da regra.
- `tema.test.mjs`: nenhuma mudou de valor; entraram três pares de cor e a regra do compromisso marcado.
- Fora do repositório, um roteiro contava 4 ações na barra da ficha: são 5, com "Enviar".

### Evidências

Computador: o caminho do mouse, em px, e o que some da agenda. Os mesmos dados e os mesmos passos nas duas versões.

| | 1920 × 940, v30 → v31 | 1366 × 680, v30 → v31 |
|---|---|---|
| Ver três compromissos seguidos | 5 → 3 cliques | 5 → 3 cliques |
| Marcar "feito" pela ficha | 1.636 → 1.195 | 1.043 → 1.080 |
| Ir editar o título | 2.351 → 1.821 | 1.488 → 1.427 |
| Mover para outro dia | 1.771 → 1.290 | 1.167 → 1.159 |
| Marcar um novo, com dia e hora | 2.834 → 2.419 | 2.028 → 2.028 |
| Abrir uma lista e riscar | 1.600 → 1.183 | 1.051 → 1.051 |
| Parte vazia da ficha | 60% → 5% | 44% → 5% |
| Compromissos tapados no Mês | 3 de 3 → nenhum | 3 de 3 → nenhum |
| Agenda apagada atrás | sim → não | sim → não |

Abrir o app já instalado, até os compromissos aparecerem (celular simulado, processador 4 vezes mais lento):

| Demora de cada resposta da rede | v30 | v31 |
|---|---|---|
| Nenhuma | 0,49 s | 0,41 s |
| 0,3 s | 0,76 s | 0,41 s |
| 1 s | 1,54 s | 0,38 s |
| 5 s | 5,12 s | 0,45 s |

- **Testes:** 899 do app e 121 do servidor, todos passando (na v30, 864 e 121). As 60 conversas por voz continuam certas.
- **Telas auditadas:** 2.728 na versão final e 616 na v30, com os mesmos 31 tipos de achado, todos já conhecidos: nenhum é novo.
- **Roteiros no navegador:** 110, com 3.435 conferências. Depois do último acerto (arrastar para cedo), de novo os 17 que tocam o arrastar e o
  cartão, com 607.
- **Dois aparelhos ligados:** 24 cenas, com 282 conferências: a mesma agenda, as fotos e os avisos.
- **Tropeços dos roteiros, e não do app**, cada um entendido antes de repetir: contava 4 ações na ficha; media a grade ainda rolando; e parava no
  "Teste de aviso", que pode sair no mesmo instante e antes do aviso procurado.
- **Quem só atualiza:** abre na v31 os dados das versões 12, 18 e 21 a 30, sem perda.
- **Aberto por fora, sem internet:** os atalhos do ícone, o aviso tocado e o texto compartilhado do celular abrem a cópia guardada no lugar certo.
- **Publicar com o app aberto:** a versão nova entra uma vez só, na mesma aba, e nunca com algo aberto ou escrito; sem internet, abre a guardada.
  **Voltar à v30** também foi ensaiado: na primeira abertura, com o que foi escrito na v31.
- **Textos que terminam com uma palavra sozinha**, em 74 cenas a 360 e 412 px, com a medida consertada: 13 na v30, 4 na v31. Duas são um dado inteiro
  na linha dele ("3 listas", "seg 28"), uma é a data final da repetição, e a outra, o fim do que foi falado.
- **Processador**, com 900 compromissos, em três medidas (celular e computador): cada ação ficou entre 8 ms a menos e 9 ms a mais, sem tendência, fora
  abrir a ficha, que levou de 1 a 3 ms a mais nas três. Trocar de aba gasta até 120 ms.
- **Página:** de 438 para 447 KB comprimida.
- **No ar, em 23/12/2026:** um navegador com a v30 instalada antes de publicar abriu direto na v31, com os mesmos dados e na mesma aba, e abriu de novo
  sem internet; num celular e num computador limpos, 39 e 44 conferências; a conversa por voz, 9 em cada um. Todas certas.

### Limites aceitos

- Em janelas de 1024 a 1255 px, a coluna de leitura já está no mínimo (540 px), e o cartão tapa a ponta das linhas da Agenda, com os círculos. O
  "Feito" está no cartão, e um clique fora o fecha.
- A 1366 px, o caminho do mouse quase não mudou (tabela acima): o painel antigo já ficava perto. Ali o ganho é ver a agenda e trocar de compromisso
  com um clique.
- No Mês, o cartão tapa parte da grade quando o dia está no meio dela. Um clique fora o fecha.
- Com o dedo, arrastar na Semana em horas continua pedindo para segurar: sem isso, a agenda não rolaria.
- Na primeira abertura depois de publicada uma versão, aparece a de antes por um instante.
- O lembrete de backup conta compromissos e fotos criados, não os editados.
- "Enviar", no computador, abre a janela de compartilhar do Windows, que o app não desenha.

### O que não dá para conferir aqui

O mesmo das outras rodadas: o toque num celular de verdade, o Safari do iPhone e do iPad e um leitor de tela falando. E, desta: a janela de
compartilhar do Android e do Windows com o texto do compromisso, e quanto a abertura melhora na rede de verdade de quem usa.

### Pendências

- O teste com três pessoas que nunca viram o app. É a prova que falta para qualquer nota de uso acima de 8, e nenhuma medida daqui a substitui.
- Entender mais jeitos de repetir ("2ª feira", "por 3 meses", "a cada 10 dias") e avisar quando não entendeu.
- Mudar um item de uma lista para outra.
- Para voltar à v30: a marca `v30-antes-da-quarta-rodada` no repositório.

## v30, 23/12/2026: as fotos nos dois aparelhos

**De onde partiu.** A segunda parte da v28, com o sim da pessoa: a foto posta no celular aparece no computador, e a do computador, no celular.
Elas saem trancadas, com a mesma chave da agenda, para o servidor dela. De tela entrou pouco: o lugar da foto que ainda não chegou, e a contagem
numa linha dos Ajustes que já existia.

### O que foi escolhido, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| O compromisso vai na frente e leva só os ids das fotos | A foto dentro dele, ou antes dele | Um compromisso não espera por uma foto. E é o id que diz ao outro aparelho que há uma a caminho |
| Uma foto por vez: primeiro a que está na tela, depois a mais nova | Várias ao mesmo tempo | Memória e rede de celular; o que se acabou de pôr é o que se vai procurar |
| O lugar dela já marcado, com um ícone parado | Esconder até chegar; um ícone girando | Esconder parece que a foto sumiu. Girar promete um tempo que o app não sabe: o outro aparelho pode estar desligado |
| Juntar soma: entram as que cada um pôs, saem as que um tirou | Valer o conjunto mais novo | Pôr uma no celular e outra no computador são duas mudanças, e as duas ficam |
| Quem não fala de fotos não tira nenhuma | Ler a falta como "sem fotos" | O celular se atualiza num dia, e o computador, em outro. Uma versão de antes não pode apagar o que não entende |
| Do servidor só sai a que nenhum registro cita, com o aparelho em dia, e se nada mudou nesse meio-tempo | Apagar lá junto com o × daqui | Um "Desfazer", ou um aparelho atrasado, não pode custar uma foto |
| As fotos param em 1.000 MB; o cofre inteiro, em 1.200 | Um limite só | Cheio de fotos, ele ainda tem de receber um compromisso |
| Bytes no caminho | Texto, como o resto | Um terço a menos de dados |

### O que a revisão achou, antes de publicar

- **Um defeito da v28.** O que chegava do outro aparelho virava, na memória, o mesmo objeto do combinado. Riscar um item de uma lista recém-chegada,
  enquanto o resto ainda ia, mudava os dois juntos: o app achava que já tinha mandado, e o outro aparelho só via o risco depois de outra mudança
  ou de reabrir o app. Reproduzido na v29 com dois aparelhos e o servidor lento; cada registro agora entra como cópia.
- **Uma foto que o servidor não aceitasse parava todas.** Medido já no servidor de verdade: receber uma foto gastava de 3 a 7 ms dos 10 que o plano
  grátis dá por pedido, e uma de 2 MB, 17. Se um envio passasse disso, o app veria só "sem rede" e tentaria a mesma foto antes das outras, para
  sempre. Agora a que falha espera a vez dela e as outras vão na frente; e o servidor (2.5.1) lê a foto de uma vez, em 1 a 3 ms.
- Voltar uma foto com o "Desfazer" não funcionava num compromisso com mais de 6. O limite é para pôr, não para devolver.
- A limpeza da abertura tirava do compromisso a foto sem imagem. Com outro aparelho ligado, ela pode estar a caminho, e fica.
- A linha dos Ajustes contava também as fotos do que está nos Apagados. Conta só as da agenda.
- No visor, a segunda frase quebrava no meio. Uma frase por linha.

### Expectativas de teste mudadas, e por quê

| O que mudou | Por quê |
|---|---|
| "As fotos ficam no aparelho" virou "o compromisso leva os ids das fotos" | É o pedido |
| Um compromisso com 7 fotos era um arquivo estragado; agora abre com até 24, e com 25 não | Dois aparelhos sem rede podem pôr 6 cada um, e a agenda precisa abrir. Na tela, o limite para pôr continua em 6 |
| "Cofre cheio" passou de 201 para 1.201 MB | O teto subiu de propósito, para caberem as fotos |
| A simulação ao acaso também põe e tira fotos. Só aceita que falte a de um compromisso que alguém apagou de vez | Apagar de vez leva as fotos junto: é a regra de sempre |
| No roteiro de dois aparelhos, a cena "fotos" deu lugar a 13 | Ela conferia o contrário: que a foto não saía |
| O atalho do roteiro que adianta o relógio adianta também a espera de cada foto que falhou | Essa espera nasceu com a correção da fila. O que se cobra é o mesmo |
| As versões: app 30, servidor 2.5.1 | |

### Evidências

- **Testes:** 864 do app e 121 do servidor, todos passando (na v29, 858 e 115). A simulação ao acaso entre dois aparelhos também põe e tira fotos.
- **Dois aparelhos**, um celular e um computador simulados no navegador, contra o código do servidor: 24 cenas, 282 conferências, nenhuma falha. São
  13 das fotos (chegar, tirar, apagar, sem rede, com o formulário aberto, o outro ainda na v29, atualizar da v29, erros, quedas no meio, uma que o
  servidor sempre derruba, parar, backup, 60 de uma vez), as 10 da v28 repetidas e a do defeito dela, que na v29 falha. Do "Salvar" no celular à
  foto no computador, uns 3 s, sem tocar em nada. Com 60 fotos (50 MB) na fila, um compromisso novo chegou em menos de 0,5 s.
- **O que o servidor guarda:** procurados o id e o cabeçalho de um JPEG nos bytes guardados, nada apareceu. As fotos voltam iguais, byte a byte.
- **No ambiente da Cloudflare, rodando nesta máquina:** 60 fotos de 0,5 MB, 30 ms para ir e 20 para voltar (mediana); uma de 3,6 MB, em pedaços;
  uma de 9 MB, recusada sem segurar as outras.
- **Na tela:** 87 roteiros, 2.925 conferências, nenhuma falha. Rodaram antes das duas primeiras correções acima, que só alcançam a sincronia; os
  testes e os dois aparelhos foram repetidos depois delas. As 60 conversas por voz continuam certas.
- **Olhadas uma a uma:** a miniatura, o visor, o formulário e as linhas dos Ajustes em 7 tamanhos, um deles com a letra em 200%, nos dois temas.
- **Quem só atualiza:** abre na v30 os dados das versões 12, 18 e 21 a 29, sem perda.
- **No ar:** o endereço publicado serve os mesmos arquivos, e 75 conferências num navegador limpo (celular e computador, com foto e com voz) deram certo.
  No servidor publicado, as rotas novas responderam certo a uma agenda que não existe. A troca entre dois aparelhos por ele não foi testada aqui, para
  não criar uma agenda de mentira no servidor da pessoa.

### Limites aceitos

- A primeira vez manda todas as fotos que já existiam, de 0,3 a 0,5 MB cada. São os dados do celular da pessoa: melhor com Wi-Fi.
- Com o app fechado, nada vai nem vem. O que falta continua na próxima vez, de onde parou.
- Tirar uma foto e salvar vale nos dois, sem volta depois de salvar. O "Desfazer" está no formulário, como sempre esteve.
- Uma foto tirada de vez no aparelho em que estava, antes de ter ido, e devolvida no outro: fica o lugar sem imagem, que se tira em "Editar".
- Desfazer a criação de um compromisso com foto pode deixar uma cópia nos Apagados dos dois. Na dúvida, o app guarda.
- A sincronia continua não sendo um backup: quem perder todos os aparelhos perde a chave, e as fotos com ela.

### O que não dá para conferir aqui

Nos aparelhos da pessoa, ainda em 23/12, a foto posta no celular apareceu no computador: foi ela quem conferiu. Continua sem medida quanto demora
com os dados do celular e quanto tempo o Android deixa o app mandando com a tela apagada. O Safari do iPhone e do iPad também não foi visto.

Para voltar: etiqueta `v29-antes-das-fotos`. A v29 abre o que a v30 gravar, menos se um compromisso tiver mais de 6 fotos (dois aparelhos sem rede,
cada um pondo as suas): ela lê a agenda como estragada, e guarda o original à parte. Antes de voltar, deixe até 6. O servidor aceita as duas.

### Pendências

- O lembrete de backup à vista, que agora vale também pelas fotos.

## v29, 23/12/2026: a conversa por voz

**De onde partiu.** Um pedido longo da pessoa, com dois defeitos no centro: a fala inteira virava o título, e "pode marcar" às vezes abria outro
compromisso. O alvo, nas palavras dela: apertar o microfone uma vez, explicar, ouvir uma confirmação breve, responder "pode marcar" e continuar a
vida. As causas, o caminho novo, os números e o que não pode voltar estão em `ASSISTENTE_DE_VOZ.md`; aqui fica o que se decidiu e se largou.

### O que foi escolhido, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| Consertar o secretário que já havia | Um segundo assistente ao lado | Pedido explícito; e dois caminhos para marcar seriam dois lugares para errar |
| Uma máquina de estados no núcleo, sem tela | Variáveis soltas na tela (`ouvindo`, `perguntou`, relógios) | O defeito do "pode marcar" era de ordem dos acontecimentos. Assim a ordem se testa: 20 mil passos ao acaso, em segundos |
| Regras no aparelho | Um modelo de linguagem | De graça, sem mandar a agenda para fora. Fica escrito onde ele entraria, se a pessoa quiser |
| O cartão fica na tela enquanto se responde | A tela da escuta, igual à do pedido | A pessoa responde olhando para o que vai confirmar |
| Uma linha no lugar do campo diz de quem é a vez | Tela cheia com animação | O estado aparece onde a mão já está, e o resto da tela não se mexe |
| "Editar" e "Cancelar" embaixo do "Marcar" | Só "Mudar" | Pedido; e desistir não pode depender de achar o × |
| A folha sai sozinha depois de marcar por voz | Ficar aberta | "Continuar a vida". O aviso com "Desfazer" e "Ver" fica 8 s na agenda |

### Tentado e largado

- **Fechar o microfone antes, quando a frase parece completa.** Ficava mais rápido e tirava um bipe, mas cortava quem parou para pensar: a queixa
  de 20/12, de volta. O pedido espera sempre a pausa inteira.
- **Repetir a pergunta até a pessoa responder.** Uma vez só; depois, a pergunta espera calada na tela.
- **Vencer a pergunta por tempo.** Com o microfone fechado ela não faz nada sozinha. Um prazo só faria a pessoa perder o que já tinha dito.
- **Ler em voz alta também o que foi escrito.** Quem escreve pode estar num lugar em que não dá para fazer barulho.

### O que a conferência das telas achou, antes de publicar

- O motivo de o microfone ter fechado ficava embaixo da dobra com a letra em 200% e em 320 × 568. Foi para cima do campo, sempre à vista.
- "Ouvindo…" quebrava letra por letra ao lado do "Pronto" em 206 px. Sem lugar para o texto, ficam as barras; o título já diz "Pode falar…".
- "Abrindo o microfone…" ocupava duas linhas e fazia a barra pular por um instante. Virou "Um instante…".
- Em "Fechar o dia", numa tela baixa ou com letra grande, o botão preso no pé escondia os compromissos que ele ia passar para amanhã. Ali ele não
  gruda mais.
- Como o lugar agora é entendido, a linha da agenda dizia "Torrefação · Torrefação" (categoria e lugar). Com o mesmo nome, aparece uma vez só.
- Com o Tab, numa tela baixa, a categoria em foco ficava atrás do "Marcar" preso no pé. A rolagem agora conta com ele.
- Entender a fala tinha ficado 8 vezes mais caro que na v28, e isso roda a cada palavra ouvida: num celular 6 vezes mais lento, uns 106 ms por
  palavra. Guardando o que já foi lido, e mostrando as palavras antes de entender, são 13 (na v28, 55). Nos 4.961 trechos comparados, a mesma resposta.
- Se a voz do aparelho travasse, o microfone abria por cima dela. Agora ela é calada antes.

### Expectativas de teste mudadas, e por quê

| O que mudou | Por quê |
|---|---|
| Títulos sem artigo ("Levar carro à oficina", "Ligar para Antônio") em `fala-natural`, `secretario` e `termino` | É a forma dos exemplos obrigatórios do pedido. Dia, hora, categoria e observação esperados são os mesmos |
| "Eu vou no banco… pra pagar o boleto": título "Pagar boleto do condomínio", e não "Banco" | O título é o que se vai fazer; o banco foi para o "onde" |
| "Show do trio no Clube das Pás": o lugar sai do título e vai para o "onde", conferido numa linha nova | Lugar tem campo próprio |
| Uma série cuja primeira hora já passou hoje começa na próxima vez | Nascia atrasada. A que ainda vai acontecer hoje continua começando hoje, e há uma linha nova para isso |
| Roteiros da escuta e do secretário: a resposta é ouvida sem outro toque; "Mudar" virou "Editar"; o motivo do microfone fechado mudou de lugar | O fluxo pedido. Cada troca tem a razão escrita no roteiro |

Nenhum critério foi afrouxado. Os gabaritos de fala nasceram antes do código que os atende, e os 3 casos que ainda falham estão listados.

### Evidências

- **Os defeitos relatados** foram reproduzidos na v28 antes de qualquer correção, e repetidos na v29: a fala inteira no título, "pode marcar"
  virando outro compromisso, o microfone que reabria. Nenhum aconteceu.
- **Entender a fala:** 296 falas e 235 respostas de gabarito. Nos três conjuntos medidos às cegas, o título certo foi de 32% para 67% na média, e as
  respostas que viravam outro compromisso, de 44 em 46 para nenhuma. A tabela inteira está em `ASSISTENTE_DE_VOZ.md`.
- **Testes:** 858 do app e 115 do servidor, todos passando (na v28, 826 e 115). Um deles dá 20 mil passos ao acaso na conversa.
- **As conversas, num navegador com microfone e voz de mentira:** 60 roteiros, todos certos, entre eles os cenários A a H do pedido.
- **O resto do app:** 85 roteiros de tela, 2.908 conferências, nenhuma falha, na versão que foi ao ar. Quatro conferências de dois roteiros velhos
  reprovaram antes e foram acertadas ao fluxo novo (o motivo do microfone fechado, e tocar no campo enquanto ele ouve).
- **Auditoria:** 2.573 telas nas mesmas 19 combinações de tamanho e letra: uma sobra a menos que na v28 em cada grupo. O que apareceu de novo foi só
  o que passa por trás do botão preso no pé. Na conferência é de propósito; no "Fechar o dia" não era, e foi corrigido.
  Ela rodou antes dos dois últimos acertos (esse botão e o lugar repetido); depois do botão, as telas do secretário foram auditadas de novo.
- **Teclado:** 160 paradas do Tab pela conferência, em cinco tamanhos: quem está em foco aparece inteiro.
- **Quem só atualiza:** abre na v29 os dados das versões 18 a 28, sem perda.
- **No ar:** o site publicado, aberto como um celular e como um computador novos: 30 conferências em cada, mais 9 em cada com a conversa por voz
  (marcar, corrigir antes de confirmar, desistir), nenhuma falha.

### Limites aceitos

- **O título de uma fala nova sai como o esperado em duas de cada três vezes** (era uma em três). A meta era 90%. Fala curta vai bem; história
  comprida, não. Quando erra, é palavra a mais ou verbo trocado; o resto da fala vai para a observação.
- No Android pode haver um bipe a mais quando a pessoa para no meio do pedido: é o Chrome fechando sozinho e o app abrindo de novo.
- Com a letra em 200% e em telas muito baixas, o que rola passa por trás do "Marcar", que fica preso no pé. É de propósito.

### O que não dá para conferir aqui

Um microfone de verdade, a voz do aparelho, o barulho em volta e o fone sem fio. As conversas foram conferidas com um telefone de mentira, que
imita o Chrome do Android. O roteiro de 5 minutos para o celular está no fim de `ASSISTENTE_DE_VOZ.md`.

**No celular da pessoa, em 23/12/2026:** ela testou e disse que funcionou. Foram pedidos os passos 1 a 5 do roteiro, e a resposta não veio passo a
passo. Ficar sem responder, barulho e fone sem fio (passos 6 e 7) não foram pedidos.

Para voltar: etiqueta `v28-antes-do-assistente-de-voz`. Os dados são os mesmos; a v28 abre tudo o que a v29 gravar.

### Pendências

- Os passos 6 e 7 do roteiro no celular da pessoa: ficar sem responder, barulho e fone sem fio.
- Decidir, com ela, se vale um modelo de linguagem para o título das falas compridas.

## v28, 22/12/2026: a mesma agenda no celular e no computador

**De onde partiu.** Um pedido: abrir a agenda no celular e no computador, com as duas em dia. Não foi uma rodada de desenho; o que entrou de tela
é uma seção nos Ajustes e um botão na agenda vazia. O resto da tela não mudou.

### O que foi escolhido, e por quê

| Escolha | No lugar de | Por quê |
|---|---|---|
| O servidor da própria pessoa, o mesmo que já mandava os avisos | Conta Google ou outro serviço; ligação direta entre os aparelhos | Nenhuma conta nova, de graça; a ligação direta só funciona com os dois abertos ao mesmo tempo |
| Tudo sai trancado do aparelho; a chave nunca passa pelo servidor | Guardar a agenda aberta no servidor | A agenda diz com quem, onde e quando |
| Um código de 10 letras e números, uma vez só, que vence em 10 minutos | QR Code; usuário e senha | Um computador nem sempre tem câmera, e o QR Code dos avisos já tinha confundido mais do que ajudado |
| Juntar campo a campo, com o que os dois tinham em comum da última vez | Valer o arquivo mais novo inteiro | Riscar no celular e mudar a hora no computador são duas mudanças, e as duas ficam |
| Onde os dois mexeram no mesmo campo: a mais recente, com a outra versão nos Apagados e um aviso | Perguntar qual vale | Uma pergunta a cada encontro cansa; nada se perde, e o caminho de volta é o de sempre |
| Apagar num é apagar nos dois, pelos Apagados | Apagar de vez no outro | A volta existe por 30 dias, em qualquer um deles |
| O que o app muda sozinho (completar uma série, recomeçar uma lista) nunca vence o que a pessoa fez | A mudança mais recente, sempre | Um computador parado há um mês, ao abrir, desfaria o que foi feito no celular |
| "Juntar" ou "Deixar de fora", quando o aparelho que entra já tem algo | Juntar sempre | Testes antigos no computador apareceriam no celular sem ninguém pedir |

### O que a revisão achou, antes de publicar

- A primeira entrada vinha vazia: o app se dava por ocupado por causa de uma gravação dele mesmo. Agora ela espera e continua sozinha.
- O código cortado no campo com a letra em 200%: o campo passou a ficar com a linha toda.
- A pergunta de parar colada no texto de cima; botões de lado que saíam da tela na letra máxima; o botão da agenda vazia também. Corrigidos.
- Com o código à vista, a frase "Falta ligar o outro aparelho" repetia o que os passos já diziam. Saiu enquanto se liga o primeiro.
- "Deixar de fora" passava da borda numa tela de 206 px com a letra em 200%: a opção quebra em duas linhas.

**Expectativa de teste mudada:** só os números de versão, do app (27 → 28) e do servidor (2.3.0 → 2.4.0).

### Evidências

- **Testes:** 826 do app e 115 do servidor, todos passando (na v27, 793 e 102). Um deles sorteia mudanças em dois e três aparelhos até ficarem iguais.
- **Dois aparelhos:** um celular e um computador simulados no navegador, contra o código do servidor: 171 conferências, nenhuma falha (ligar, sem
  rede, os dois mudando a mesma coisa, apagar, séries, listas, fotos, avisos, 2.500 itens). Ligar e a carga rodaram também no ambiente local da
  Cloudflare. No servidor publicado só foram feitas chamadas sem dados: nenhuma agenda de teste foi criada nele.
- **Na tela:** 83 roteiros, 2.876 conferências, nenhuma falha. Um só passou na segunda vez: na primeira, a página não carregou a tempo com a
  máquina ocupada. Rodaram antes da última correção de estilo, que só alcança a seção nova.
- **Auditoria:** 2.573 telas, nas mesmas 19 combinações de tamanho e letra da v27, com as cenas novas: só o que já era aceito, na mesma contagem
  (ou uma a menos), e nada na seção nova. Uma cena não abriu a tempo com a máquina ocupada; repetida, deu o mesmo que antes. Fora da lista, com
  206 px **e** a letra em 200%, apareceu a opção que passava da borda, já corrigida.
- **No ar:** o site publicado, aberto como um celular e como um computador novos, 30 conferências em cada, nenhuma falha. A ligação de verdade
  entre dois aparelhos, no servidor publicado, ainda não foi vista.
- **Quem só atualiza:** nada muda no que está guardado, e nada a mais sai do aparelho.

### Limites aceitos

- As fotos ainda não viajam: cada uma fica no aparelho em que foi posta, e isso está escrito na seção. É a segunda parte.
- "A mais recente" é pelo relógio de cada aparelho. Com um deles errado, pode valer a outra; a que perdeu está nos Apagados.
- Com um "Desfazer" à vista, o que chegou espera ele sair (até uns 12 s).
- Um compromisso com uma anotação acima de uns 200 mil caracteres fica só no aparelho dele, e não segura o resto.
- Quem perder todos os aparelhos perde a chave: a cópia do servidor não serve de backup. O arquivo de backup continua sendo o caminho.
- Numa tela de 320 px com zoom de 277%, o campo do código rola para o lado.

### O que não dá para conferir aqui

O celular de verdade, o Safari do iPhone e do iPad (inclusive quanto tempo ele deixa a página viva) e o leitor de tela.

Para voltar: etiqueta `v27-antes-da-sincronizacao`. A v27 abre os dados da v28 sem perda, mas deixa de sincronizar; o servidor aceita as duas.

### Pendências

- As fotos, na mesma tranca.
- O lembrete de backup à vista, que agora vale mais: a sincronia não substitui um backup.

## v27, 22/12/2026: o fim da auditoria da terceira rodada

**De onde partiu.** A v26 foi ao ar com a última auditoria pela metade: faltavam o computador, o tablet de 820 e a letra grande. Ela foi refeita
inteira sobre a versão publicada e não acusou nada que parecesse defeito. Olhar as imagens mostrou quatro, e reler a saída de cada roteiro mostrou
mais um.

| Problema | O que mudou | Por quê |
|---|---|---|
| Semana em horas: o último da noite, sem término, virava "Baile no Clube da…" com o resto da noite livre (de 1024 a 1440 px) | A grade abre uma hora a mais embaixo dele, e o nome desce | A regra já era "enquanto o dia estiver livre"; a grade é que acabava antes, às 22:00 |
| Letra em 200%: o círculo do dia escolhido, com o anel, tinha mais de 50 px numa casa de 41, e o "21" ao lado do 20 perdia o começo (Mês e calendário) | O círculo para na largura da casa, e continua redondo | O número vizinho é informação; o círculo, só uma marca |
| Letra em 200%: o "Recuperar" do aviso "Você tinha 2 compromissos não salvos" ficava por cima do texto | O botão desce para a linha de baixo quando a palavra não cabe ao lado; com o texto em duas linhas, há folga em volta | O botão é a saída de quem perdeu um texto: tem de se ler |
| Tela de até 347 px: os pontos de dois dias vizinhos se emendavam; na mais estreita, se cobriam | Os do mesmo dia ficam mais juntos; com lugar para dois, três ou mais viram o primeiro e o "+" | O que está junto se lê como do mesmo dia |
| Semana em horas: conforme a hora do dia, abria com o primeiro rótulo ("07:00") cortado ao meio | A posição de abertura olha o rótulo como ele está na tela | O do alto da régua fica abaixo da linha dele, e a conta supunha todos no meio dela |

**Por que passaram.** A auditoria aceitava qualquer reticência num bloco da Semana, sem perguntar se havia lugar; apontava o círculo como "3 px a mais
que a casa", no meio de sobras sem efeito, e não comparava uma casa com a vizinha; e não olhava texto por cima de texto. Agora acusa os quatro. O
quinto, um roteiro já anotava (1 em 24 aberturas), mas terminava como certo; agora ele reprova. Contra a v26, as conferências novas falham; contra a
v27, passam. **Lição: um "limite aceito" vale para a causa, e não para a família inteira do achado.**

**Expectativa de teste mudada:** nenhuma, fora o número da versão. Três testes novos e uma exigência a mais num que já existia, todos falhando
no código da v26.

### Evidências

- **Testes:** 793 do app e 102 do servidor, todos passando (na v26, 790 e 102).
- **Na tela:** 81 roteiros no navegador, 2.859 conferências, nenhuma falha. São os 78 da v26 e mais três: dois levam para esta os dados de quem
  está na v26 (compromissos, listas, fotos e preferências chegam inteiros), e um abre a Semana em mais três tamanhos de tela (48 aberturas ao todo). O da
  ficha só passou na segunda vez: na primeira, a página não carregou a tempo com a máquina ocupada.
- **Auditoria:** 2.418 telas, nas mesmas 19 combinações de tamanho e letra, já com as conferências novas: sem erro de script e só com o que já
  era aceito. Com a letra em 200%, os achados caíram de 83 para 22; nos outros tamanhos, a contagem
  é a mesma ou muda em um (o a mais é a mesma sugestão, medida com 1 px de diferença).
- **Sem efeito fora do lugar:** num celular de 393 px, com a letra comum, oito telas (Agenda, Semana, Mês, Listas, os dois calendários, o formulário e
  os Ajustes) são iguais às da v26, ponto a ponto.

**Limite aceito:** num celular de 360 px com a letra do aparelho em 200% (180 px de tela), o "20" encosta na borda do círculo; em 393 (196 px), cabe. Nas
doze telas auditadas nessas duas larguras, nenhum texto cobre outro, mas alguns encurtam mais ("Em 40 …", "Onde (opcio…").

Nenhum dado, preferência ou regra de negócio mudou. Para voltar: etiqueta `v26-antes-do-fim-da-auditoria`. As notas são as da tabela, com
Responsividade em 9.

## v26, 22/12/2026: terceira rodada

**De onde partiu.** Um pedido de auditoria profunda, com a condição de preservar tudo. A conclusão da auditoria foi que o desenho das duas
rodadas anteriores estava certo e não pedia outro: pedia acabar o que ficou pela metade. Por isso, nenhuma tela mudou de estrutura.

**O que ficou como estava, de propósito:** os dois eixos, a paleta e os papéis das cores, a letra, a superfície única do presente, o dock, a
ordem das abas, a ficha, as listas, o quadro de horas, a grade de horas.

### Problemas e mudanças

| Problema | O que mudou | Por quê |
|---|---|---|
| Escolher um dia abria o calendário do Android: fora do tema, sem mostrar o que já estava marcado | O calendário do app, nos cinco lugares | Quem escolhe um dia quer saber se ele está livre |
| "Ensaio toda quarta 19h" no formulário marcava um dia só; no secretário, a série | A repetição escrita acende a linha "Repete" | A mesma frase tem de valer a mesma coisa |
| Semana em horas: às 20h, um dia com compromisso às 8 parecia livre | "1 antes ↑", "2 depois ↓" na borda de cada dia | Era a tela mentindo sobre o dado |
| No computador, o título e os botões de Buscar e Ajustes mudavam de lugar a cada aba: 151 px em 1366, 428 em 1920 | Buscar e Ajustes na coluna da esquerda, com nome; título e horas no mesmo lugar nas quatro abas (e nos iPads) | Memória de lugar; e, com o painel aberto, sobra mais agenda à vista |
| No Mês, uma parada do Tab por dia (até 42), e o Enter perdia o foco | Uma parada; setas, PageUp e PageDown; o foco fica no dia | Teclado e leitor de tela |
| Mês entre 1024 e 1279 px: nomes de duas letras em células de 43 px | Os pontos do celular, ao lado do dia | Um nome que não se lê é ruído |
| Mês no computador: nome cortado com linha vazia embaixo, e o que faltava fazer escondido em "mais 2" | Até 3 linhas por nome; o que está por fazer tem a vez | |
| Pontos dos calendários a meio caminho entre duas semanas | Linhas de 52 px (44 em tela baixa), ponto a 2 px do número | Proximidade |
| O secretário dizia "Hoje ainda tem 2" com "3 de 4 pendentes" na tela | Ele diz também o que ficou em aberto | Dois números diferentes tiram a confiança dos dois |
| O aviso com "Desfazer" sumia em 4 a 6 s | 8 s, e espera com o mouse ou o foco nele | Tempo para ler e decidir |
| O nome falado não era o escrito ("Próximo, 19:00" dizia "A seguir") | O nome começa pelo que se lê | Comando por voz (WCAG 2.5.3) |
| "Feito" era o botão cheio também no que é da semana que vem | Principal só no que é de hoje ou já passou | Um principal por tela, e na hora dele |
| Grades de opções com um buraco no fim | A que desliga ocupa a fila inteira | |
| Uma lista achada na busca parecia mais um filtro de categoria | Linha de resultado, nos dois eixos | |
| Anel de progresso das listas quase invisível | Trilho com o contorno dos círculos da agenda | |
| Agenda vazia só dizia que estava vazia | Ensina com um exemplo | |
| iPad: a ajuda dos avisos bloqueados era a do computador | A do iPad (ele se apresenta como um Mac) | |
| "Toda semana (qua) · até 31/0…": a linha "Repete" cortava a data final; com a letra grande, a categoria virava "Torrefa…" | O término tem uma linha só dele; categoria e sugestão de título aparecem inteiras | O corte caía no que decide |

Também: o dia escolhido com a mesma forma em todo lugar; círculos da Semana e setas encostados na margem (estavam 2 px para dentro); botão no
limite não perde o foco; o calendário aberto acompanha o Desfazer e a virada do dia; Alt+seta voltou a ser do navegador; as 1.121 frases do
app relidas, com os avisos num tom só.

### A contestação

Três leituras independentes, só de leitura e sem conhecer umas às outras (direção de arte e geometria; uso e acessibilidade; código, dados
e regressões), feitas para achar erro nesta rodada. Os defeitos apontados foram reproduzidos no navegador **antes** da correção: 19 falhas no
celular e 19 no computador. Depois: nenhuma, em 27 conferências no celular e 33 no computador, em cinco tamanhos. Alguns eram desta própria
rodada: o anel de "escolhido" em datas que ninguém escolheu, por exemplo.

As conferências do fim, com a rodada já dada por pronta, ainda acharam quatro:

- Um aviso que entrava no lugar de outro com o foco no "Desfazer" dava erro (`toastAtual.contar is not a function`). Virou teste.
- O calendário não cabia inteiro num celular de 320 × 568 depois que as linhas cresceram.
- O título parado no computador estava escrito neste arquivo como feito, e não estava: só os botões tinham mudado. Quem mostrou foi medir de novo,
  não reler. **Lição: o que este arquivo afirma se confere no app, na versão final.**
- A data final da repetição cortada só apareceu na foto do antes e depois: a auditoria automática não olhava texto que acaba em "…". Agora olha,
  nos botões, rótulos e valores.

Contestado e recusado, com motivo:

- *A cor do Forró, no Papel, é parecida com o âmbar de atrasado.* A barra é sempre a categoria, a hora é sempre o estado, e a cor é escolha da pessoa.
- *O "+" ao lado de "seg", na Semana do celular, parece somar com a hora.* Junto do número leria "21 +", que é pior.
- *Os sinais "1 antes" deviam ser lidos pelo leitor de tela.* Ele já passa por todos os compromissos, à vista ou não.

Tentado e largado:

- **Um exemplo no campo do título** ("Ex.: ensaio amanhã 19h"). Na v23, um exemplo em cinza tinha parecido já escrito, e a pessoa tentou
  apagá-lo. A pergunta "O que é o compromisso?" ficou.
- **Encolher a linha "Lido" do formulário** e **cortar o nome das listas na palavra**: mexiam em tudo para ganhar quase nada.
- **Ganhar tempo com 900 compromissos**: pediria trocar o jeito de montar a agenda, e ninguém sentiria a diferença.
- Os sinais da Semana foram, primeiro, pastilhas cheias: competiam com os compromissos. Ficaram só o texto e a seta.

### Evidências

Conferido na versão final, em 22/12/2026:

- **Testes:** 790 do app e 102 do servidor, todos passando (na v25, 768 e 102). Três arquivos novos: calendário, repetição escrita e aviso.
- **Na tela:** 78 roteiros no navegador, com toque, mouse, teclado e dados de verdade: 2.794 conferências, nenhuma falha. Um deles só passou na
  segunda vez: na primeira, a página não carregou a tempo com a máquina ocupada. Outro anotou a Semana abrindo com um rótulo de hora cortado e
  terminou como certo: isso só foi visto, e corrigido, na v27.
- **Auditoria:** terminada depois de publicada, sobre a mesma versão: 2.418 telas, em 19 combinações de tamanho e letra, sem erro de script. Achou
  quatro casos, corrigidos na v27.
- **Título parado:** no máximo 1 px de diferença entre as quatro abas em 768, 820, 834, 1024, 1093, 1366, 1440 e 1920 (na v25, 25 px em 834, 151 em 1366,
  188 em 1440 e 428 em 1920).
- **Dados:** as mesmas 24 chaves de armazenamento, o mesmo banco de fotos e nenhuma função do núcleo removida. A passagem das versões 12, 18 e 21
  a 25 para esta conserva compromissos, listas, fotos e preferências.
- **Movimento:** dez transições filmadas quadro a quadro (abrir e fechar a folha, o calendário, a ficha, apagar, desfazer, trocar de aba): nos
  quadros olhados, sem salto e sem quadro vazio.

Toques por tarefa, contados na tela: marcar escrevendo tudo, 2; marcar o que se repete, 2 (na v25 a frase marcava um dia só); num dia do mês que vem, 5;
repetir pelos botões, 4; concluir, 1; passar para amanhã, 3; passar para um dia qualquer, 4; apagar, 2; desfazer, 1; achar pelo nome e abrir, 2; pôr um
item numa lista, 2.

Tempo de processador por ação, com 900 compromissos (mediana de 4, v25 → v26, em ms). É o tempo gasto pela própria página: a máquina estava
ocupada com outros trabalhos, e o tempo de relógio não servia para comparar.

| | Celular (393) | Computador (1366) |
|---|---|---|
| Abrir o app | 125 → 119 | |
| Salvar | 71 → 72 | 75 → 72 |
| Riscar | 23 → 23 | 54 → 46 |
| Abrir o formulário | 47 → 56 | 44 → 49 |
| Escrever o título | 40 → 43 | 35 → 38 |
| Ir para a Agenda | 57 → 60 | 65 → 68 |
| Ir para a Semana | 55 → 59 | 103 → 113 |
| Ir para o Mês | 34 → 35 | 36 → 42 |

Mudança de lugar ao abrir (CLS): 0,0006 no celular, igual; no computador, 0,0041 → 0,0004. Página: 320 → 332 KB comprimida.

### Limites aceitos

- Quatro compromissos na mesma hora: o nome não cabe em repouso; abre com o mouse ou o foco.
- Blocos curtos seguidos cortam o nome, e uma palavra comprida pode se partir sem hífen em coluna muito estreita.
- Entre 865 e 1023 px (janela estreita, zoom de 150%), a Agenda ainda começa até 80 px depois da Semana: a leitura fica centrada.
- Dias do calendário com 40 px de largura numa tela de 320 (a altura é 44); os sinais da Semana em horas têm 24 px (só com mouse).
- Na letra máxima do aparelho, alguns nomes encurtam; deitado, o calendário pede um pouco de rolagem.
- "Todo dia 8 às 10h" é lido como dia 8, às 10:00.

### O que não dá para conferir aqui

O toque num celular de verdade, o teclado e os avisos do aparelho, o Safari do iPhone e do iPad, e a leitura em voz alta de um leitor de tela.
Tudo isso foi testado só no navegador do computador, imitando tela, toque, letra e lentidão.

### Pendências e oportunidades

- Aprovado em 12/12 e ainda não feito: "Enviar" na ficha (mandar um compromisso pelo WhatsApp), os lugares já usados no "Onde" e o lembrete
  de backup à vista.
- Entender mais jeitos de repetir: "2ª feira", "por 3 meses", "por 8 semanas", "a cada 10 dias", "toda última sexta do mês"; e avisar quando não entendeu.
- Mudar um item de uma lista para outra.
- Os atalhos do computador (N para novo, / para buscar, 1 a 4 para as abas), se o uso no computador crescer.
- Um teste com três pessoas que nunca viram o app: é a prova que falta para qualquer nota acima de 8 em uso.

## v23 a v25, 22/12/2026: listas e hora

**Problemas.** Palavras sugeridas nas listas não se apagavam, e editar uma lista escondia o campo de adicionar. O urgente ficava preso no fim da
lista. O relógio do Android aparecia cortado ao marcar a hora.
**Mudanças.** Toda sugestão tem o seu ×; editar é a mesma tela; a alça muda a ordem; a hora se escolhe num quadro do app, em dois toques.
**Provas.** 768 testes do app e 102 do servidor; 60 roteiros de tela; 1.652 telas auditadas sem erro de script.

## v19 a v22, 21 e 22/12/2026: segunda rodada

**Problemas.** Um minuto depois de começar, o compromisso virava atrasado. A semana, no computador, era uma lista em colunas. O foco do teclado
sumia atrás do que fica preso. Com o teclado do celular aberto, o campo sumia; com a letra no máximo, as ações da ficha saíam da tela. Sem
internet, a letra do app falhava.
**Mudanças.** "Acontecendo agora", término e duração; grade de horas; mês pequeno na lateral; foco sempre inteiro; campo sempre à vista;
app inteiro com a letra a 200%.

## v17 e v18, 20 e 21/12/2026: o secretário

**Problemas.** Ele marcava sem conferir, com o título do jeito falado, e fechava a escuta na primeira pausa.
**Mudanças.** Confere antes de marcar, enxuga o título, acha a categoria pelo assunto, espera a pausa, aceita correção ("às 3, não, às 4").

## v13 a v16, 20/12/2026: primeira rodada, o redesenho

**Problemas, medidos na v12.** 19 tamanhos de letra, 5 pesos, 2 famílias; 17 raios de canto; 229 de 411 espaços fora de qualquer escala; a
mesma cor para atrasado, apagar e categoria; dois botões flutuantes cobrindo compromissos; a Semana mostrava menos de 3 dos 7 dias; o
Mês eram 31 caixas; o formulário, 18 cápsulas.
**Mudanças.** Dois eixos (quando, o quê), um papel por cor, uma família de letra com 12 estilos, tokens, e o teste que recusa valor solto.
**Provas.** 815 testes na época; 456 telas auditadas. Cópia de antes: a marca `v12-antes-do-redesenho` no repositório.
