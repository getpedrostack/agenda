# O sistema de desenho da Agenda

Vale para toda tela, hoje e daqui em diante. Os valores moram num lugar só: os tokens no começo do `<style>` de
`index.html`. `testes/design.test.mjs` recusa valor solto (cor, letra, canto, espaço, sombra, tempo), ícone desenhado à
parte e token sem documentação aqui. Para uma necessidade nova de verdade, a ordem é: criar o token, documentar nesta
página, e só então usar.

Esta página diz como o desenho **é**. Como ele chegou aqui, o que foi medido, o que se tentou e se largou e o que ficou para depois
está em `DESIGN_EVOLUTION.md`: ler antes de propor uma rodada nova, para não refazer o que já foi decidido.

## A ideia: um eixo só

Uma agenda responde duas perguntas: **quando** e **o quê**. A tela inteira se organiza em torno delas.

- **Eixo A**, a margem: onde começa tudo o que é *quando* (a hora, o número do dia, a data).
- **Eixo B**, 64 px depois: onde começa tudo o que é *o quê* (o nome do dia, o título, a categoria).
- **Margem direita**: onde terminam os círculos, os fios, os botões e o desenho dos ícones.

Agenda, Semana, Mês, ficha, busca e secretário usam os mesmos eixos. Não há caixas em volta das coisas: o que separa é o
espaço e, entre um dia e outro, um fio. **Só uma superfície se ergue na agenda: o
presente**, que é o que está acontecendo ou, sem nada acontecendo, o próximo. Quando dois ou mais acontecem juntos, as linhas
deles formam uma superfície só, sem canto nem sombra entre elas.

### O vocabulário das formas

| Forma | Diz sempre a mesma coisa |
|---|---|
| Círculo | Estado: vazio, por fazer; cheio com ✓, feito; com ×, não rolou; em parte cheio, quanto da lista já foi |
| Barra em pé, 3 px | Categoria (a cor é da pessoa; a barra nunca é a única pista: o nome vem escrito) |
| Fio deitado | O tempo e a divisa entre dias e assuntos. Desde a v47, a divisa do dia **é** o tempo dele: o fio inteiro vale de 0 a 24 h, e cada traço grosso é um compromisso, no lugar da hora |
| Tracejado | O que ainda não é da agenda (v44): em pé, no lugar da barra, o tempo livre; em volta, na grade do computador, o horário que o Planejar propõe |
| Retângulo de canto 12 | Algo que se toca: botão, opção, campo |
| Superfície de canto 16 | O presente |

### O que aparece e o que recua

Uma semana é feita do que se repete, com meia dúzia de coisas diferentes no meio, e são elas que se precisa enxergar (v53). São três pesos, dados pela cor e pelo peso da letra, nunca por transparência:

| Peso | O que é | Como se vê |
|---|---|---|
| Cheio | O que só acontece uma vez, o que volta de quinze em quinze dias ou mais, e **tudo o que é de hoje** | O nome no peso de sempre, a barra na cor da categoria |
| Recuado (`.rot`) | O que a pessoa marcou como repetido toda semana ou mais, sem fim ou por mais de um mês (`daRotina`, no núcleo), nos outros dias | O nome em 400 e `--texto-2`, a barra em `--c-esm`. Na grade de horas o fundo do bloco fica: tempo ocupado tem de parecer ocupado |
| Resolvido | O feito e o que não rolou | Riscado, em `--texto-3` |

- Nada se esconde por ser da rotina. Faltando lugar, sai primeiro ela, e a tela diz quantos são ("3 da rotina"). A conta do alto é a do que foge dela ("14 fora da rotina", "Só a rotina"); quem ouve a tela ouve as duas.
- O que é da rotina e ficou por marcar não é um atraso: diz "sem marcar", sem o âmbar. O chá de ontem não se toma hoje.
- Só conta o que a pessoa marcou como repetido. O mesmo nome escrito à mão toda quarta não conta: o app não adivinha.
- A chave "Destacar o que foge da rotina", na Aparência, devolve tudo ao mesmo peso; nasce ligada e vale só naquele aparelho. Agenda sem nada repetido é igual com ela ligada ou desligada. O papel mostra tudo no mesmo peso.

## Cores

Cada cor tem **um** papel. Se a dúvida for "qual cor uso?", a resposta é o papel, nunca o gosto. São doze temas, e todos dão valor aos mesmos
tokens; a tabela traz os dois originais (Petróleo e Papel), e o `THEMES.md`, os outros dez e como se faz um novo.

| Papel | Token | Petróleo | Papel |
|---|---|---|---|
| Fundo do calendário e da tela | `--fundo` | #0c1315 | #faf7f2 |
| Barra do alto e colunas do computador; abas e barra de escrever do celular | `--painel` | #0c1315 | #faf7f2 |
| Superfície erguida (folhas) | `--sup-1` | #151f22 | #ffffff |
| O presente, nas linhas: no escuro, dois degraus acima do fundo (com um só, no Scandalli e no Imperium mal se via); no claro, o branco | `--presente` | #1e2a2e | #ffffff |
| Controle em repouso (campo, opção, botão secundário) | `--sup-2` | #1e2a2e | #f2ece3 |
| Controle apertado, trilho | `--sup-3` | #2a383d | #e6ddd0 |
| Bloco da grade de horas da Semana, e o do presente | `--bloco`, `--bloco-presente` | #151f22, #2a383d | #f2ece3, #ffffff |
| Fio | `--linha` | #222e32 | #e9e2d7 |
| A meia hora na grade do computador | `--linha-fina` | #182226 | #f1ebe2 |
| O fim de semana e as horas fora do costume, na grade | `--recuo` | #111a1c | #f5f1ea |
| O que já passou do compromisso que está acontecendo, na grade | `--decorrido` | #49352a | #f6eae4 |
| Véu atrás de uma folha (no computador, só atrás dos comandos e dos atalhos) | `--veu` | | |
| Texto principal, secundário, auxiliar (e o que já passou) | `--texto`, `--texto-2`, `--texto-3` | | |
| Contorno de controle (círculo, chave) | `--contorno` | #72807f | #8c7f72 |
| O que se toca e o que está escolhido (nos originais, **petróleo**) | `--acao`, `--acao-suave` | #66c3c6 | #0f6068 |
| Texto sobre cor cheia | `--tinta` | #06191b | #ffffff |
| O presente em letra e em linha: agora, "Em 40 min", a linha da hora (nos originais, **cobre**) | `--agora` | #ee9668 | #ab4a22 |
| O presente em cor cheia (o disco de hoje, o microfone aberto), e o que se escreve nele | `--hoje`, `--tinta-hoje` | #ee9668, #06191b | #ab4a22, #ffffff |
| **Âmbar**: pede atenção (atrasado, conflito, aviso que não chega) | `--atencao` | #e6b95f | #855600 |
| **Vermelho**: apaga ou falhou; e o feriado, como na folhinha | `--perigo`, `--perigo-suave` | #f28b82 | #b3261e |
| Concluído | `--feito` | #3d7f83 | #4b8a8e |
| O achado da busca | `--marca` | | |
| O aviso do pé da tela | `--aviso`, `--aviso-texto`, `--aviso-acao` | | |

- O cobre dos originais vem do ícone do app: o anel que marca o compromisso de agora. Em todo tema, nada além do presente usa a cor do presente.
- O que já passou **recua pela cor** (`--texto-3`, título riscado), nunca por opacidade, para o contraste continuar garantido.
- Texto tem no mínimo 4,5:1 com o fundo dele, e marca, 3:1, em todos os temas (`testes/tema.test.mjs`).
- Nenhum estado depende só da cor: o feito tem ✓ e risco; o escolhido, contorno e peso; o atrasado, o lugar e a palavra.
- No alto contraste do sistema (`forced-colors`), fundo e sombra somem: todo controle ganha contorno (o presente, um mais forte), e
  o escolhido, o "hoje", a linha de agora e as linhas das horas usam as cores do sistema. Componente novo com estado só de fundo
  entra nessa lista do `<style>`.
- As cores das categorias vêm do núcleo (`Nucleo.corNoTema`, `Nucleo.corEsmaecida`, `Nucleo.corSuave`), no tom de cada tema: `--c` na barra e na caixa,
  `--c-esm` no que já passou, na barra e no ponto do que é da rotina (v53) e no corpo dos blocos do mapa da Semana (ali não há texto em cima, e o bloco precisa se ver sozinho: 3:1), `--c-suave` no fundo do bloco da grade do computador e no que é da rotina no mapa e no Ano, `--c-realce` nele com o mouse em cima e `--c-dia` (`Nucleo.corDoDia`, v50) no quadrado de um dia do Ano do computador: ali o número é escrito em cima, e a cor é a mais forte em que ele ainda se lê (4,5:1), até metade dela. A cor cheia só entra em
  área pequena. As de fábrica são quatro famílias que não se confundem: Pessoal índigo, Torrefação cobre, Forró ameixa, Saúde verde-água. Quem já
  tinha escolhido uma cor ficou com a dela.

## Letra

Uma família, a **IBM Plex Sans**: desenho técnico e humano, acentos claros em tamanho pequeno e algarismos que têm todos a
mesma largura (os horários se alinham sem esforço). Três pesos: 400, 500 e 600. Tamanhos em rem, linhas em múltiplos de 4.
`--fonte` é a família; a reserva tem a largura dela, para a tela não saltar quando a fonte chega.

Ela vem do Google Fonts, e o `sw.js` guarda na instalação a folha de estilo e o arquivo que ela pede, juntos e uma vez por
versão: o Google alterna entre dois endereços da mesma letra, e a folha de um com o arquivo do outro deixa o app sem ela fora da
internet. Para trocar a letra ou os pesos, mudar juntos o `<link>` da página e a `LETRA` do `sw.js`. O que mede texto para se
desenhar mede de novo quando a letra chega (`loadingdone`).

| Token | Tamanho/linha, peso | Uso |
|---|---|---|
| `--t-tela` | 28/32, 600 | O título da tela e o número do dia |
| `--t-folha` | 22/28, 600 | O nome do que está aberto; o divisor de mês; a resposta do secretário |
| `--t-secao` | 17/24, 600 | O nome do dia; o título de uma folha de tarefa |
| `--t-item` | 16/20, 500 | O compromisso, a lista |
| `--t-forte` | 16/20, 600 | A pergunta no lugar dos botões |
| `--t-campo` | 16/24, 400 | O que se escreve e o que se lê corrido |
| `--t-hora` | 15/20, 500 | As horas, as opções, as linhas dos Ajustes |
| `--t-botao` | 15/20, 600 | Os botões e a opção escolhida |
| `--t-meta` | 13/16, 400 | A linha secundária |
| `--t-apoio` | 13/20, 400 | A explicação com mais de uma linha |
| `--t-rotulo` | 13/16, 600 | O nome de um grupo; o botão de texto pequeno |
| `--t-legenda` | 12/16, 500 | As abas e as legendas |

`--junto` aperta as letras só dos títulos de 22 e 28. Sem caixa-alta, sem tamanho novo, sem peso 700. Texto corrido (`p`, `small`, `li`,
`.ch-txt`) nunca deixa uma palavra sozinha na última linha (`text-wrap:pretty`).

### Escrita

Português do dia a dia, frase em caixa normal, verbo no botão ("Salvar", "Trazer os 2 para hoje"). Dias e meses em minúscula
no meio da frase. Horas sempre "21:00". Sem horário é "–" na coluna e "Sem hora" nas opções
e no quadro de horas. Um campo diz o que se escreve nele; um exemplo em cinza parece já escrito.

## Espaço

`--e0` 2 (só entre o título e a linha de baixo), `--e1` 4, `--e2` 8, `--e3` 12, `--e4` 16, `--e5` 20, `--e6` 24, `--e8` 32,
`--e10` 40, `--e12` 48, `--e16` 64. Perto quer dizer junto: 2 a 4 dentro de um item, 8 entre iguais, 20 a 24 entre grupos.

| Token | O que é |
|---|---|
| `--margem`, `--m-esq`, `--m-dir` | A margem da tela (16, 20, 32 ou 40, conforme a largura) e ela mais a área segura do aparelho |
| `--eixo` | A distância do eixo A ao B: 64, ou mais quando a letra do celular é grande (a conta é na letra da hora) |
| `--sangra` | 12: o que a superfície de uma linha passa da margem, dos dois lados, sem tirar os textos dos eixos |
| `--enc-circulo`, `--enc-ajustes`, `--enc-mais`, `--enc-seta` | Encosto óptico: o vazio de cada ícone é diferente, e é o **desenho** que encosta na margem, não a caixa. Até 344 px a margem é 16, e a seta encosta com ela |
| `--toque`, `--botao`, `--linha-alta` | 44, 48 e 56: o menor alvo, o botão e o campo, a linha com duas linhas de texto |
| `--abas`, `--dock` | As alturas fixas do pé da tela |
| `--topo`, `--alvo` | No computador: a altura da barra do alto (56) e a de um controle nela e nas colunas (32; 28 na densidade compacta, 36 na confortável). O dedo tem o `--toque`; o mouse, isto |
| `--lado`, `--resumo` | No computador: a largura da coluna da esquerda (248) e a do dia, à direita (328) |
| `--larg-lado`, `--larg-resumo` | As mesmas larguras, ou zero com a coluna recolhida: são as colunas da grade do `#app` |
| `--regua`, `--hora-min`, `--hora-max`, `--hora-topo`, `--hora-h` | A grade de horas da Semana: a coluna das horas (52), a altura de cada hora, entre 48 e 64, e o que fica acima da grade (264). O script põe a `--hora-h`: a altura da tela, menos o topo, dividida pelas horas à vista |
| `--med-tabela` | A largura máxima da Agenda e das Listas no computador (1680). Na Agenda, cada compromisso é uma linha com a hora, o nome, a categoria e o lugar em colunas; a partir de 1300 de área, também o começo da anotação |
| `--med-leitura`, `--med-folha`, `--med-painel`, `--med-cartao` | As larguras máximas: para ler, 800 no tablet (com menos, num iPad, a Agenda começava 25 px depois da Semana); 520 para uma folha, 440 para o painel do computador, 400 para o cartão do compromisso |
| `--med-ano` | A largura máxima dos doze meses do Ano, no computador (1000). Mais largo, o quadrado de cada dia crescia e não dizia nada a mais. Os feriados, ao lado, têm de 288 a 320 |
| `--por-fila`, `--mes-min`, `--vao` | Os meses do Ano: quantos por fila, no máximo (3 no celular, 4 com largura); o menor tamanho de um mês, que cresce com a letra, e por isso são menos por fila quando ela é grande; o espaço entre eles |
| `--disco` | O disco de hoje no mês escrito: 28, e mais com a letra maior. A altura da linha do número é a dele, em todos os dias |

## Cantos, traços e altura

- Cantos: `--r0` 2 (barra e fio), `--r1` 4 (o realce da busca), `--r2` 8 (o segmento dentro do trilho), `--r3` 12 (botão, opção,
  campo, linha tocada), `--r4` 16 (o presente, a pergunta, o painel), `--r5` 24 (a folha), `--rc` círculo. Dentro de outro, o
  canto de dentro é o de fora menos o recuo: 12 − 4 = 8.
- Traços: `--fio` 1, `--traco` 1,5 (círculos, anéis), `--barra` 3 (categoria).
- Altura: `--sombra-1` no presente (e só no Papel: no escuro, a superfície mais clara basta) e no aviso do pé da tela, que é pequeno e
  fica em cima de botões: com a sombra grande, o botão de baixo parecia sujo. `--sombra-2` no que flutua: folhas e o que foi levantado.

## Ícones

Todos são símbolos no alto do `<body>`, numa grade de 24, com o desenho da família Lucide (licença ISC); agenda, semana e
mover são nossos, na mesma linguagem. No HTML, `<svg class="i"><use href="#i-nome"/></svg>`; no script, `icone(nome, tamanho)`.

`--i-g` 24 (abas, barras e cabeças), `--i-m` 20 (linhas e botões), `--i-p` 16 (marcas na linha secundária). O traço fica perto
de 1,75 px em todos. Nenhum "+", "×", "›" ou emoji no lugar de um ícone. O que liga e desliga muda de desenho, não só de cor: `som` e `mudo`,
na resposta em voz alta.

## Movimento e camadas

`--rapido` 120 ms (setas, chaves, o cartão do computador), `--medio` 180 ms (linhas, dock, avisos), `--lento` 240 ms (folhas), todos com a `--curva`, que
chega sem frear demais. O toque responde na hora: a superfície sobe um tom, sem transição. Nada espera uma animação, e com a
redução de movimento do sistema ligada nada se mexe: transição nenhuma, nem de .01ms, porque com ela quem mede a tela logo depois de uma
mudança lê a medida de antes. "Menos movimento", na Aparência (`data-calmo`), faz o mesmo só na Agenda.
Trocar de tema é a tela inteira passando de um para o outro em `--medio` (`comPassagem`), só quando nasce de um toque; nada é redesenhado nem sai do lugar.
`--espera` é a pausa que o secretário espera antes de entender (3 s; o app troca pelo valor de Ajustes › Secretário): a
linha que enche embaixo do que foi ouvido dura isso, sem curva, porque é um relógio.
As quatro barras da escuta (`.fa-ondas`) só se mexem quando o microfone ouve som ou a voz fala; em silêncio são quatro pontos. `--atraso`
tira cada barra do passo das outras. Movimento, ali, é informação: "estou ouvindo você".

Camadas: `--z-fixo` (a faixa do dia, presa), `--z-dock`, `--z-abas`, `--z-busca` (e o véu), `--z-folha`, `--z-visor`, `--z-solto`
(o compromisso levantado), `--z-aviso`.

O que fica preso cobre tudo o que passa por trás (v50). O fundo da faixa do dia, da barra das setas e do mapa da Semana vai até as bordas da tela e um ponto além (`border-image`, na cor do fundo); o do campo de falar desce um ponto por trás das
abas. Sem isso, numa tela de 1,83 ponto por px, a beira cai no meio de um ponto, e a cor de trás vaza numa linha fina. Não se vê com a tela parada: confira rolando (`celular.py presa`).

## Foco, teclado e letra grande

- O anel de foco tem 2 px de petróleo e nunca passa por cima de texto. Para isso, a folga de uma linha é do **botão**, não da caixa em
  volta dele (`.task .abrir`, `.mini .abrir`), e nos botões de ícone, nas células e nos círculos o anel vai por dentro do alvo.
- Quem recebe o foco aparece inteiro: todo lugar que rola com algo preso por cima (faixa do dia, dock, campo da lista) tem
  `scroll-padding` do tamanho do que está preso; nas tiras que rolam de lado, o botão com foco vem para dentro da tela.
- O que abre ao passar o mouse abre também ao chegar com o teclado (o bloco estreito da Semana), e o Esc recolhe sem ser preciso
  sair de cima.
- Um botão que chegou ao limite (a seta do mês, o − e o + da hora) fica apagado com `aria-disabled`, nunca com `disabled`: quem está
  nele com o teclado continua nele.
- Uma grade é uma parada só do Tab; dentro dela, as setas andam. No Mês, andar já escolhe o dia, e PageUp e PageDown trocam de mês. Seta
  com Alt, Ctrl ou Cmd é do navegador, e o app não toca nela.
- Ctrl+Z e Ctrl+Y são do app só com a agenda à vista. Num campo com algo escrito, desfazem a escrita, como em todo lugar; com um formulário, o
  secretário, uma foto ou uma pergunta abertos, não mexem em nada por baixo.
- O nome falado de um botão começa pelo que está escrito nele, na mesma ordem: quem comanda o celular por voz diz o que lê. O dia de
  hoje diz "hoje" no próprio nome, e um dia de outro ano diz o ano.
- A ordem do teclado é a que se vê. No computador, a barra do alto, a coluna da esquerda, a agenda e a coluna do dia vêm nessa ordem também no
  documento: o script põe cada peça no lugar quando a tela troca de um desenho para o outro (`porCascaNoLugar`).
- Com o teclado do celular aberto, o campo em que se escreve fica à vista, acima do "Salvar": o app rola até ele quando a tela
  encolhe, sem contar com o navegador. Com menos de 300 px de altura (deitado e com o teclado), o cabeçalho da folha sai e volta
  quando o teclado fecha.
- Com umas 23 letras ou menos na largura, a tela **empilha**: a hora sobe para cima do nome, o título do alto e os nomes ficam com a
  linha toda, a contagem desce. No Chrome do Android a letra do sistema dá zoom e estreita a tela (412 px viram 206 em 200%); em
  outros navegadores só a letra cresce. As duas condições moram na mesma regra (`@container app`; nas folhas, `painel` e `folha`).
- As ações de uma folha **nunca saem da tela**. Um título enorme rola dentro da cabeça, em até 40% da altura; o título comum
  continua servindo para arrastar e fechar. Quando os nomes das ações não cabem lado a lado, elas viram duas filas; se nem assim (a
  letra no máximo com o "Mover" aberto), são as ações que rolam, e o nome fica.
- Uma medida de tempo não se parte no fim da linha: "1 h 30" e "55 min" descem inteiros (`semPartir`), e "3 compromissos" também. Vale para as respostas do secretário (v51).
- Texto e botão na mesma linha: quando a palavra mais comprida não cabe ao lado, o botão desce (`flex-wrap` na linha e
  `min-width:min-content` no texto, como em `.guardado`). Com `min-width:0`, a palavra passa por baixo do botão.
- Com a letra do aparelho aumentada, a folha rola e nada encolhe. O que a pessoa precisa conferir (o que foi lido do texto, a hora, o
  conflito) quebra a linha; reticência só em nome comprido, que se lê inteiro com um toque. O que se
  escolhe (a categoria, a data final, a hora) nunca acaba em "…": é a informação que decide.

## Componentes

| Componente | Classe | Regras |
|---|---|---|
| Faixa do dia | `.day` | Número no eixo A; nome e, embaixo, feriado e contagem no B; "+" à direita. Presa no alto enquanto o dia passa. A de hoje diz ao lado da contagem quanto ainda está livre (`.dia-livre`: a mesma conta do Planejar e do secretário) e, com algo à espera, traz "Planejar" e quantos são (`.dia-plano`). A contagem é "3 pendentes" até o primeiro se resolver, e daí "2 de 3 pendentes" (v50): o "de" conta um andamento. Com a letra grande, quem encolhe é o nome do feriado. O pé dela é o fio do dia |
| Fio do dia | `.fio-dia` | A divisa embaixo do nome de cada dia, de uma margem à outra: o dia, da meia-noite à meia-noite (`fioDoDia`, no núcleo). A madrugada, quase sempre vazia, toma só 6 % dele; das 6 às 24 as horas têm todas o mesmo tamanho, em qualquer dia (`lugarNoFio`). Cada compromisso com hora é um traço de 7 na cor da categoria; o feito recua, e o da rotina também, menos em hoje (v53); dois ao mesmo tempo são dois traços de 3, um em cima do outro; o que atravessa a meia-noite continua no fio do dia seguinte; em hoje, o anel está na hora de agora. **Sem término dito, a regra é a da grade de horas** (v48): conta a hora que o app já conta por dentro, para onde outro começa e se desfaz no fim, porque ninguém disse quando acaba; a menos de meia hora do seguinte, os dois ficam em faixas, inteiros. O que não rolou não entra. Não tem letra, não se toca e o leitor de tela pula: tudo o que ele mostra está escrito embaixo. É a forma do dia, para comparar um com o outro sem ler |
| Linha de compromisso | `.task` | Hora (e, embaixo dela, o término, `.hf`), barra, título (até 2 linhas), linha secundária, círculo. 56 px; 44 quando `.compacta` (resolvido, já terminou ou, nos dias que vêm, é da rotina: o nome basta) |
| O que está acontecendo | `.acontece`, `.anda` | A linha erguida: "Agora, faltam 55 min" em cobre e, com término dito, a hora de agora correndo dentro dela num fio (`.anda`), do começo ao fim. Sem término dito, só "Agora", e a hora de agora fica logo embaixo |
| O presente | `.task.proximo`, `.task.acontece` | A única linha com superfície, e a única em que o nome e a hora sobem um tamanho (`--t-secao`, v50): o olho chega nela antes de ler. "Em 40 min" em cobre no começo da linha secundária, quando a hora de agora não está logo acima. No celular, o lugar tem uma linha só dele (v53): ao lado de "Agora, faltam 6 h 40", sobrava a primeira letra |
| Hora de agora | `.agora` | Hora no eixo A, anel sobre a vertical das barras, fio até a margem. Com o próximo logo embaixo, o fio termina em quanto falta até ele ("Em 1 h 20", v50), e a linha dele não repete |
| Tempo livre | `.vao` | Entre um compromisso de hoje e o seguinte, dos que ainda vêm, com uma hora ou mais: "1 h 45 livre" ou, com caminho, "1 h 05 livre, até sair às 13:20" (`vaosDeHoje`). Linha baixa (`--e8`), letra auxiliar, o fio tracejado no lugar da barra e um "+" no centro dos círculos. Um toque marca ali; o alvo tem 44 px, por cima do respiro das linhas vizinhas. O vão em que se está não aparece: a linha do próximo já diz quanto falta |
| Atrasados | `section.atrasados` | Um só é a linha dele, com "atrasado" escrito. De dois em diante, uma faixa da altura das outras, em âmbar, com quantos são e quais, do mais perto de hoje para trás. Ela inteira é o botão: abre as linhas ali mesmo, com o que resolve todos de uma vez embaixo. O que se marca continua no lugar, riscado, e os outros não saem de baixo do dedo. O dia e a hora dividem a coluna do quando: "qui 31 18:00". O ano só entra quando faz falta, noutro ano e a 300 dias ou mais (`dataCurta`); aí, no computador, a hora desce uma linha (v52). **São dois grupos** (v53): o que ficou mesmo para trás, que a faixa conta e nomeia, e "Da rotina, sem marcar", embaixo, que ela só cita no fim ("e 2 da rotina", que nunca some no corte). Cada um tem o que o resolve de uma vez, e um não mexe no outro; a rotina também sai por "Não rolaram". Só com ela, a faixa é "Rotina sem marcar", com o sinal de quem repete no lugar do alerta |
| O que passou, em hoje | `.task` | Perde peso sem sumir: a cor recua, e a letra continua em 4,5:1. A partir das 18:00, o que ficou em aberto traz uma linha no fim do dia, "Fechar o dia" |
| Dia sem faixa | `.dia-resumo`, `.vazio` | O passado recolhido, os dias livres, o "1 atrasado": uma linha de 44 nos mesmos eixos. O dia livre termina com o respiro dos outros dias (`--e3`): colado no seguinte, ele parecia o começo dele |
| Dock | `.dock` | O campo "Fale ou escreva", o microfone e o "+". Nunca cobre um compromisso; rolando para baixo, sai |
| Abas | `.tabs` | 4 destinos, ícone e nome; a atual tem cor, traço e `aria-current`. No computador elas moram na barra do alto, só com o nome, com o Dia e os 3 dias na frente; abaixo de 1240 px viram um botão com o nome da atual, que abre a lista. Buscar, Exibição e Ajustes ficam na ponta da barra, sempre no mesmo lugar |
| Botões | `.btn`, `.btn-sec`, `.bt-apagar` | Um principal por tela, e só quando é a hora dele: na ficha, "Feito" é o principal no que é de hoje ou já passou; no que ainda vem, é secundário. Apagar é vermelho e nunca fica escondido atrás de "Editar" |
| Botão de texto, de ícone | `.bt-texto`, `.bt-discreto`, `.bt-ic` | Ações discretas; todo botão só de ícone tem `aria-label` |
| Barra de ações | `.ba` em `.barra-acoes` ou `.fi-acoes` | Ícone em cima, nome embaixo; até 5, com "Apagar" sempre por último. Sem lugar para os nomes, duas filas (3 e 2, ou 2 e 2). O que "Mover" e "Duplicar" abrem fica em cima da fila, que não sai de baixo do dedo |
| Opções | `.chip` em `.grade`, `.grade-2` ou `.chips` | Retângulos iguais numa grade de 4 (ou 2) colunas; em tela estreita ou com a letra grande, só as que couberem com "Amanhã" inteiro. Escolhida: fundo, contorno e peso. Ação não usa esse visual. Grade não tem buraco: com número ímpar, a que desliga ("Não repete", "Nunca") ocupa a fila inteira (`.larga`), e "Outra hora…" fecha a fileira que sobrar, com qualquer número de horas livres. As categorias são da pessoa, em qualquer número: sendo ímpar, a última ocupa a fila inteira (v49). **As horas prontas são só as que cabem**: as de costume da pessoa, livres naquele dia e por vir ("Hora · livres neste dia"). Trocar o dia as refaz, e a já escolhida fica |
| Quadro de horas | `.quadro`, `.q-grade`, `.q-passo` | Onde se escolhe uma hora fora das prontas ("Outra hora…", "Até…", a hora do resumo). Nunca o relógio do aparelho, que o app não alinha. Abre embaixo das opções, entre as mesmas margens, no trilho dos segmentos, um só por vez. As 24 horas em 4 filas de 6, uma para cada parte do dia; os minutos de 5 em 5; o minuto exato no − e no +. Com largura, horas e minutos ficam lado a lado, da mesma altura, e o rodapé segue as duas colunas. Cada toque já vale, e nada se mexe debaixo do dedo; "Pronto", o Voltar, o Esc ou uma opção pronta fecham. O que não dá fica apagado: os minutos antes da hora e, no término, o que não vem depois do começo |
| Calendário das folhas | `.calendario`, `.cal-dias`, `.cal-meses` | Onde se escolhe um dia fora dos prontos ("Outra data…", "Até uma data…", Mover, Duplicar). Nunca o do aparelho: o do app mostra o que já está marcado e os feriados. Mora no mesmo lugar e no mesmo trilho do quadro de horas, um só por vez. Um toque escolhe e fecha. Sempre 6 semanas, para nada mudar de altura ao trocar de mês; a linha tem 52 px, e 44 em tela de até 640 px de altura, para ele e os botões da folha caberem juntos. O nome do mês abre os 12 meses, e aí as setas andam de ano em ano. O dia tem o mesmo desenho do Mês: hoje é o disco de cobre, o escolhido é o anel de petróleo, pontos embaixo. Teclado: setas, Home e End na semana, PageUp e PageDown no mês (com Shift, no ano). Data que não vale (antes do começo, em "Até…") fica apagada. O anel é só do que a pessoa escolheu: "Até uma data…" e "Duplicar" abrem sem nenhum. Nos 12 meses, o Esc volta aos dias. Aberto, ele acompanha o que muda por fora (o título, um Desfazer, a virada do dia), e o foco vai para a opção que ele acendeu. O do Mover e do Duplicar fecha quando se volta a escrever num campo |
| Fio da folha | `#f-fio`, `.fio-hora` | O mesmo fio do dia, embaixo de "Hora", com 6h, 12h e 18h escritos no lugar delas: o que já está marcado no dia escolhido e, tracejado, o que se está marcando; sem término, o tracejado fica aberto do lado do fim. Bateu com outro, o tracejado fica em âmbar. Some quando não há nada para mostrar. A ficha não tem: lá a hora já está decidida |
| O que foi lido | `.leitura`, `.chip.lido` | O que o app entendeu do título ("quinta", "das 14h às 16h30") e o botão de desfazer; um ponto de cobre em cada opção que veio do texto: o dia, a hora, a duração. A repetição escrita ("toda quarta às 19h até março") acende a linha "Repete", com o mesmo ponto; mudar a linha com a mão vale mais que o texto. O intervalo escrito e o falado seguem a mesma regra (`parDeHoras`), e na dúvida não há intervalo. Mais de um dia ou de uma hora na frase: acendem todos (até 6), e uma linha diz o que o "Salvar" vai fazer (`.lv`, "Marca 2: qui 14 e qua 20 jan, 10:00"); tocar num deles fica só com ele, e "Os 2 dias?" traz de volta. O que o app não pode decidir vira pergunta em âmbar, com a resposta em botões (`.l3`, "Dia 30 é quarta. Qual vale?"); o que é só provável ("fim do mês", "Ceia de Natal") é oferecido ("Talvez: qui 31 dez?") e continua no título. A repetição que ele não sabe fazer também é dita ali ("Não sei repetir… Fica no título"). Com três linhas, os botões vão para baixo do texto |
| Repete | `.rep`, `.rep-cada`, `.rep-vezes`, `.rep-resumo` | As mais comuns, prontas; "Outro intervalo…" abre "A cada" (de 1 a 99) e a unidade, já no valor mais perto do que estava escolhido. "Todo mês" oferece o dia do número, a semana ("Na 4ª quarta", "Na última quarta") e o último dia. Embaixo, a regra inteira por extenso. O que se escolhe com a mão e o que se escreve ou fala passam pela mesma regra do núcleo |
| Um de poucos | `.segmentos` (`.cinco`) | De duas a cinco, lado a lado num trilho. Nunca uma opção sozinha na segunda fila; sendo só duas, com a letra grande elas empilham, cada uma com a fila inteira |
| Campo | `.fld` | Fundo, sem contorno; com foco, anel de 2. O título do compromisso é o campo grande, só com o fio |
| Linha que abre | `.rep-linha`, `.aj-linha`, `.aj-cat`, `.aj-chave` | Ícone ou cor, nome, valor à direita, seta. O valor nunca é cortado: ele quebra a linha, e o término da repetição (`.rep-fim`) tem a dele. Com a letra grande, desce para baixo do nome |
| Ligar os aparelhos | `.aj-sinc`, `.aj-passos`, `.aj-codigo`, `.aj-com` | A seção "Celular e computador", a primeira dos Ajustes. Uma coisa por vez: as linhas que abrem, o código, o campo ou a pergunta de parar, sempre com "Cancelar". Quem mostra o código diz em três passos o que fazer **no outro aparelho**, com o endereço; o código é o maior texto da seção, em dois grupos de 5, sem as letras que se confundem com números. Quem digita não precisa do "Ligar": completo, o código já vai. Se o aparelho já tem algo, antes do campo vem o que fazer com isso ("Juntar" ou "Deixar de fora"), com o destino escrito embaixo. Ligado, uma frase diz quem tem a mesma agenda, e uma linha, desde quando está em dia ou quantas fotos ainda estão a caminho (daqui para lá ou de lá para cá) ou só no outro aparelho; ela só fica âmbar no que pede uma ação (sem internet não pede). O que muda no outro aparelho aparece no lugar dele, sem aviso, e nunca enquanto a pessoa escreve, arrasta ou tem um "Desfazer" à vista. Só três coisas viram aviso: ligou, deixou de dividir, e a mesma coisa mudada nos dois |
| Folha | `.folha` | Cabeça com alça, título e o × sempre no mesmo canto; corpo que rola; rodapé só quando há o que decidir. A folha inteira para a 16 px do alto da tela: com mais, sobrava uma tira do título da agenda, cortado ao meio |
| Cartão do compromisso | `.ficha.cartao`, `.na-ficha`, `.no-resumo` | A ficha no computador (`lugarDoCartao`, no núcleo): 400 px, com a altura do que tem dentro, ao lado do compromisso: à direita da coluna dele ou, sem lugar, à esquerda; numa linha da largura toda (Agenda, Dia), embaixo ou em cima dela. Com a coluna do dia aberta, a ficha mora nela, e a grade fica inteira à vista. Não tem véu e não prende nada: a agenda rola, o compromisso aberto fica marcado nela como uma opção escolhida, outro clique troca o cartão, o círculo marca sem fechar. Um clique em qualquer outro lugar fecha: o botão clicado já age, o vazio das horas só fecha. O Esc também fecha, e o foco volta para quem o abriu; se o Tab já o levou para a agenda, ele fica onde está. Preso pelo pé: o que abre nele cresce para cima, e os botões ficam debaixo do mouse |
| Fato da ficha | `.fato`, `.fi-hora`, `.fi-dura`, `.fi-dia` | Um por linha: ícone na margem, texto num eixo só. O "quando" é o primeiro: a hora em destaque com a duração ao lado, que é dela, e o dia embaixo (`nosDoQuando`, o mesmo na conferência do secretário). "10:00 às 11:30" não se parte, e a duração nunca vai sozinha para a linha do dia. Para pôr uma lista no compromisso há um botão só, "Lista de coisas"; as listas soltas aparecem depois do toque |
| Foto | `.foto` (`.falta`), `.visor`, `.visor-falta` | A mesma miniatura quadrada de 64 px na ficha e no formulário; tocada, abre inteira no visor. A que ainda não chegou do outro aparelho já tem o lugar dela, na ordem dela: o fundo da miniatura com o ícone `baixar`, e o nome dito ao leitor de tela. Tocada, o visor diz o que falta, uma frase por linha. Quando a imagem chega, entra ali, e nada muda de lugar nem avisa. Nunca um ícone de imagem quebrada, um girando sem fim ou uma foto que some calada |
| Calendário | `.grid`, `.cell` | Sem caixas. Hoje é um disco de cobre; o dia escolhido, um anel de petróleo; pontos para o que há no dia, mais perto do número deles que do de baixo, e um risco âmbar sob os pontos quando algo ficou em aberto. O disco, sempre redondo, cresce com a letra até a largura da casa, sem cobrir o número vizinho; em tela de até 347 px os pontos de um dia se juntam, e até 239 px, com lugar para dois, três ou mais viram o primeiro e o "+" (`--mais`, um desenho só). Com os nomes na célula, o dia da semana, o número e os nomes começam na mesma vertical, de cima a baixo, e o disco de hoje fica em volta do número sem tirá-lo dela (v50); o escolhido é a célula inteira, como toda opção escolhida; o nome cortado desce até 3 linhas se há lugar, e o que não cabe dá a vez ao que está por fazer. Faltando lugar, os nomes são os do que foge da rotina, e dela se diz quantos são; nos pontos, o que foge vem primeiro, e ela depois, um ponto por categoria, no tom apagado (v53). O feriado é o número em vermelho e sublinhado, igual nos três calendários (Mês, mês pequeno, folhas); sendo hoje, só o sublinhado |
| Ano | `.ano-vista`, `.ano-meses`, `.ano-mes`, `.ad` | Os doze meses de uma vez (v50), cada dia um quadrado com as cores do que há nele: até três faixas, na ordem de sempre. Com rotina na agenda, são as cores do que foge dela, e o dia que só tem a rotina fica com o fundo dela, apagado (`.ad.rot`, v53): sem isso, um hábito diário punha a cor dele nos 365 dias. Responde o que o Mês não responde: onde o tempo está cheio, onde está vazio e que feriados emendam. O que passou recua, o feriado tem contorno (com número, o sublinhado), hoje é o disco. Num ano que já passou inteiro, nada recua. No celular não há número, porque nada abaixo de 12 px se escreve, e quem se toca é o mês, um botão só; no computador, o dia também. Três meses por fila, quatro com largura, menos com a letra maior: sempre um divisor de doze |
| Cores do ano | `.ano-cats` | Embaixo dos meses, o nome de cada cor e quantos há dela no ano. Tocada, fica só ela; de novo, voltam todas. É de passagem: sai com a tela e não se guarda. Com a coluna das categorias aberta ela não aparece, porque ali já está |
| Feriados do ano | `.ano-feriados`, `.af-linha` | Um por linha: o dia, o nome, os dias seguidos que ele dá ("Terça; com a segunda, 4 dias") e o que já há marcado neles fora da rotina, ou "livre", ou "só a rotina" (v53). No ano de hoje, só os que ainda vêm (`folgasDoAno`, no núcleo) |
| Um degrau acima | `porCaminho`, `.wkbar b em` | No celular, o meio da barra das setas é um botão: a contagem e, num retângulo, para onde ele leva: na Semana, "Rotina"; no Mês, "Ano"; no Ano, "Mês". Subir afasta a tela um pouco, descer aproxima; o Voltar do aparelho desce. O segundo toque, de quem bate duas vezes, não conta: o botão de voltar nasce no mesmo lugar |
| Mapa da semana | `.mapa-dias`, `.mapa-horas` | No celular, no alto da Semana: os sete dias lado a lado, em cima, e as horas embaixo, com cada compromisso no lugar dele (`mapaDaSemana`): 8 px por hora, a barra na cor cheia e o corpo no tom esmaecido. Sem término dito, uma hora que se desfaz embaixo; a menos de 45 minutos um do outro, lado a lado. O da rotina fica só com o fundo da cor e a barra apagada (v53): o que salta são os diferentes. É a semana inteira numa olhada; a lista, embaixo, continua sendo onde se lê. As horas vão das 6 às 24 e abrem sozinhas para o que começa antes, para o que passa da meia-noite e para a hora de agora: nada fica de fora sem se ver. Os dias são botões de 44, ficam presos no alto enquanto a lista passa, e o marcado é o que se está lendo. Tocar num dia, ou na coluna dele, leva a lista até lá; um compromisso levado até o mapa muda para aquele dia, como em qualquer outra faixa. Embaixo do número, um ponto quando há algo sem hora. Com a letra muito grande, o nome do dia fica na primeira letra e o número desce um tamanho, para um não emendar no outro. No computador, a mesma peça mora na coluna do dia, ao lado da Agenda |
| Semana | `.week`, `.col`, `.mini` | No celular, o mapa e 7 faixas, a partir de hoje, sem rolar de lado; com largura, 7 colunas. O nome vem inteiro, em até duas linhas, e a barra da cor tem a altura dele (v50). A hora com as cores da agenda: âmbar no que passou, cobre no próximo. A dica da primeira vez, na grade de horas, mora na barra do alto, no lugar da contagem, até ser fechada: a semana abre rolada até agora, e no alto das horas ninguém a via |
| Grade de horas | `.horas`, `.regua`, `.bloco` | A Semana com largura e altura (900 × 600, e sempre no computador, onde ela vai de 0 a 24 h e tem regras a mais, em `DESKTOP_DESIGN.md`): a posição diz a hora, e a altura, a duração. Coincidentes lado a lado; sem término dito, o bloco se desfaz embaixo e a altura não promete nada: quando o nome não cabe numa linha, ele desce até 3 enquanto o dia estiver livre (a grade abre uma hora a mais embaixo do último sem término, para o nome dele descer também); o que está acontecendo fica tingido de cobre até a hora de agora (o fio passa por trás: por cima do nome, pareceria um risco de feito); o que não tem hora, em cima. O nome acompanha a rolagem dentro do bloco: um compromisso longo nunca vira uma caixa sem nome. Tocar num vazio marca ali. Bloco estreito perde primeiro o término, depois o círculo, depois a hora (o lugar já diz qual é); o nome é o último a sair, e o bloco se abre com o mouse ou o foco, com o nome inteiro. O que a rolagem esconde de um dia fica dito na borda dele (`.alem`, "1 antes ↑", "2 depois ↓") e vem com um toque: sem isso, um dia com compromisso às 8 parecia livre às 20. Com o mouse, arrastar sai na hora, sem segurar, e muda o dia e a hora: um bloco vazado (`.encaixe`) mostra o lugar, de 15 em 15 minutos (no computador, também de 5, 10 ou 30), com o horário novo escrito. Solto no nome do dia ou em cima, na faixa do que não tem hora, muda só o dia; solto onde estava, não muda nada; Esc desiste. Na borda de cima ou de baixo das horas a grade rola sozinha; no nome do dia ela fica parada, que é onde se solta para mudar só o dia. O bloco com o cartão aberto ao lado não se abre com o mouse: o nome inteiro está no cartão. Com o dedo, continua sendo segurar e arrastar. Na régua, a hora de agora nunca sobe para baixo do cabeçalho, e o rótulo da hora que ela encosta some por aqueles minutos (`.sob`): dois textos nunca se cortam |
| Borda da coluna | `.divisa` | No computador, entre a coluna e a agenda: um fio que acende com o mouse ou o foco e se arrasta. Diz o nome e a largura a quem ouve a tela (`role="separator"`), anda com as setas, e dois cliques voltam à de fábrica. O arrastar nunca é o único caminho: "Largura das colunas", na Aparência |
| Vários dias | `.varios` (`.vem`, `.vai`, `.segue`), `.mk-dia` | Na grade e no Mês, uma faixa só, que atravessa as colunas sem canto entre elas e com o nome uma vez por semana; no Mês do celular ela passa atrás dos números (`.cell-faixa`) e não muda a altura da grade. Onde cada dia é uma linha (Agenda, ficha), "dia 2 de 4" na linha secundária. É a repetição diária com fim, de 2 a 31 dias; o que se repete sem fim, ou por mais de um mês, é um hábito, e não uma viagem |
| Hora de sair | `#f-ida`, `.sai`, `.caminho`, `.rs-sai` | O tempo até o lugar, dito pela pessoa e trazido sozinho quando o lugar se repete: "Tempo até lá · sair às 13:20". Na tela ele é sempre uma hora, e nunca uma conta para fazer: na linha da agenda, na ficha ("Sair às 13:20 · 40 min até lá"), no alto ("Sair em 43 min", "Sair agora"), na coluna do dia e, na grade, numa tira pontilhada da cor da categoria, antes do bloco. Coberta por outro compromisso, a tira fica com o maior trecho livre; sem nenhum, quem diz a hora é o bloco, antes do lugar. O caminho ocupa o dia: vale para conflito, horário livre e aviso, que conta dele |
| Planejar | `#planejar`, `.pl-*`, `.dia-acoes` | Um horário para o que espera: os atrasados, os sem hora dos próximos 7 dias e o que está em aberto em "A fazer", até 20 por vez. Cada um traz o motivo ("Atrasado, qui 17 dez às 10:00"), com as marcas de anotação e de fotos no fim dele, nunca numa linha só delas (v51), até dois horários que cabem, com o porquê ("livre desde 11:00"), e o calendário para os outros. Um feriado fica por último, como um dia em que a pessoa nunca marca nada, e o costume não o traz de volta: "toda sexta" não quer dizer no Natal; quem já está nele fica, e o botão diz "é feriado". **"Até sexta" é o limite, e não o dia de fazer** (v44): o prazo dito no nome, ou na frase da anotação que começa por ele, deixa propor de hoje até lá, e a linha diz "Até sex 18". O que só coube depois do prazo diz isso no próprio botão, antes de qualquer outro motivo; os motivos por extenso só abrem em "Por quê?". O primeiro horário é o destaque, com um fio em volta (`--contorno`); o traço forte, na cor do que se toca, é só do que já foi marcado. Um botão marca todos os destaques, e antes confere de novo se cada um ainda cabe; no computador ele fica preso no pé da coluna (`.rs-pe.preso`), à vista com qualquer quantidade. A engrenagem leva às horas, aos dias e ao respiro de cada categoria. **Um toque marca, outro desmarca, e nenhuma linha sai do lugar**: a que já tem horário continua ali, acesa, dizendo onde ficou. No celular é uma folha; no computador, a coluna da direita, de onde também se arrasta para a grade. Nada é marcado sem o toque |
| Rotina | `#rotina`, `.ro-*` | Para onde foi o tempo da semana: o total, cada categoria com a barra dela, cada dia, as semanas de antes e as de depois, os vãos livres e o que se repete. A parte cheia é o que foi marcado como feito; a clara, o resto. Tocar numa categoria a separa nos dias, nas semanas e no que se repete; o total e o tempo livre continuam os de tudo. **Só conta**: nunca diz que algo foi feito porque a hora passou, nem dá nota, meta ou elogio. O que não tem término dito vale 1 h, e o que coincide entra uma vez no total: "Como se conta", no fim, diz as duas coisas. A barra da semana fica presa, rente ao título, e nada aparece por cima dela |
| Deslizar de lado | `deslizarDeLado` | No celular, na Semana e no Mês, o dedo de lado (mais de 60 px) troca de período, e o novo entra pelo lado de onde veio. Quem começou rolando para baixo continua rolando, e quem segurou um compromisso continua levando ele. As setas fazem o mesmo |
| Mês pequeno | `.lado-mes`, `.lm-dia` | No alto da coluna da esquerda do computador: hoje é o disco de cobre, o que está na tela é a faixa, um ponto no dia com algo em aberto, mais forte no que tem algo fora da rotina (`.foge`, v53). Um toque leva até o dia. Com a letra do navegador muito grande, os nomes dos dias ficam na primeira letra, como no Mês |
| Lista | `.lista`, `.li-anel`, `.li-item`, `.li-edita` | O anel diz quanto já foi, sobre um trilho com o contorno dos círculos da agenda; o item inteiro é o botão de riscar. Editar não troca de tela: os mesmos grupos, na mesma ordem, o círculo no mesmo lugar; o texto vira campo e ganha um ×, e o "Adicionar item" continua ali. A alça (`.li-alca`), ao lado do ×, muda o item de lugar: arrastada, para onde for solto; tocada, para o começo; com as setas, um passo. Num grupo de um item só, e nos prontos, ela não aparece. Os prontos se limpam ou recomeçam de uma vez. O que entra acende e vem para a vista. Com mais de uma lista, o item tocado na edição mostra embaixo "Levar para" e as outras (`.li-levar`): vai para o fim da escolhida, com o risco que tinha; o que lá já existe não se repete, e a mão segue no item seguinte |
| Lista aberta na aba | `.li-dentro[data-contexto^="aba-"]` | Na aba Listas do celular, o que falta em cada lista já está à vista, e um toque risca ali, sem abrir nada. Uma lista só mostra 12; duas, 8; três ou mais, 5; o resto é "mais 4", que abre a lista. Nunca "mais 1": um a mais cabe. O que se risca fica onde estava até sair da aba, para o seguinte não subir para baixo do dedo. No computador é o quadro, com as listas em colunas |
| Sugestão | `.sugestao` em `.li-sug` (`.em-grade` ou em fila) | O "+" põe, o × tira de vez, "Tirar todas" tira o resto. Em grade quando a lista abre vazia: a que foi posta fica no lugar, com um ✓, e as outras não fogem do dedo. Depois, uma fila só, embaixo do campo, com o "Tirar todas" no fim. A tirada não é trocada por outra naquela abertura, e só volta se a pessoa escrever o item ou tocar em "Trazer de volta", no fim da edição. No título do compromisso, a mesma peça: a cor da categoria no lugar do "+", a hora e o ×; na letra máxima do celular, a hora dá o lugar ao título. No "Onde", os lugares já usados (até 4, dos últimos seis meses, do mais usado ao menos), sem ×: aparecem quando o campo recebe o foco e não saem enquanto ele não for preenchido, para nada andar no meio de um toque. A fila rola de lado com o dedo; com o mouse, que não arrasta, ela quebra em linhas |
| Aviso | `.toast` | Uma frase e uma ação, sempre com "Desfazer" quando algo mudou. Com ação, fica 8 s, e espera enquanto o mouse ou o foco está nele. No computador, aparece no pé da coluna da esquerda, para não cobrir a noite na grade. Sem 9 letras de largura para a frase ao lado dos botões, eles descem para baixo dela. Com uma folha aberta, ela cresce para ele caber, sem cobrir nada. **Onde se toca linha após linha, isso faria a próxima fugir do dedo**: no Planejar do celular a linha diz o que mudou, e o aviso só vem quando a folha fecha |
| Voltar atrás | `guardarPasso`, `voltarAtras` | O "Desfazer" que continua valendo depois que o aviso some: Ctrl+Z desfaz e Ctrl+Y refaz (Cmd, no Mac), até 20 mudanças, só enquanto o app está aberto; ao secretário, "desfaz" e "refaz". O aviso diz o que voltou, com "Refazer" e, se não está na tela, "Ver". Desfazer é juntar: volta só o que aquela mudança mudou, e o que veio depois, aqui ou no outro aparelho, fica. O que chega do outro aparelho e o que o app faz por conta própria não são passos |
| Tema em miniatura | `.mini-agenda` | A semana em pequeno: barra do alto, coluna, grade, hoje, a linha da hora e blocos nas cores das categorias da pessoa. É um desenho só (o símbolo `mini-agenda`), pintado com os tokens de verdade do tema (`data-tema` nele mesmo): não há imagem para refazer quando uma paleta muda |
| Galeria de temas | `.temas`, `.tm` | Na Aparência, dentro dos Ajustes: escuros e claros, três por linha. Um grupo de opções para o leitor de tela, com um só Tab: as setas andam e já experimentam. O anel é o que está na tela; "Em uso" e "O seu claro" dizem o que vale |
| Experimentar um tema | `.prova`, `.provando` | Tocar num tema o veste na agenda de verdade, sem gravar nada. No celular, a folha se recolhe numa barra com o nome, o anterior, o próximo, "Cancelar" e "Aplicar", e a agenda atrás rola; no computador, ela já está ao lado, e os botões ficam no pé da coluna. Esc, Voltar e "Cancelar" devolvem o de antes; aplicado, o aviso traz "Desfazer" |
| O que pede atenção | `.bt-ic.pede`, `#aj-pede` | Um ponto âmbar na engrenagem, e só quando algo parou sem ninguém ver: os avisos não chegam (ou, no celular, os dois últimos ficaram sem confirmação), os aparelhos não se falam há mais de um dia, ou muita coisa está só neste aparelho e sem backup (`oQuePede`, no núcleo). Um motivo por vez, o mais grave primeiro. Ele abre os Ajustes já com a frase e o botão que resolve no alto; o do backup tem "Agora não", que vale 7 dias. O nome do botão diz o motivo ("Ajustes: …"). Nunca um número nem um aviso que salta; na tela principal, só a faixa dos avisos parados |
| Os avisos pararam | `.parou` | A única faixa que entra na agenda, entre o alto e as horas, em todas as visualizações, e só para o que cala os avisos e depende de um toque: a permissão que saiu, a que está bloqueada, o que ainda não voltou, e o outro aparelho que parou de avisar. Uma frase, o porquê em letra menor e **um** botão que resolve ("Ligar de novo", "Como permitir", "Entendi"). O sino é âmbar; na oferta de instalar, que é boa notícia, tem a cor da ação. Do toque até o servidor responder, "Ligando…", sem sumir e voltar. No celular, um cartão; deitado e no computador, uma linha da largura da janela. Ponto âmbar é para o que pode esperar; a faixa, para o que faz perder um compromisso |
| Antes da primeira letra | `#bu-atalhos`, `.bu-atalhos` | A Busca aberta traz seis nomes que se repetem na agenda da pessoa ("Mais marcados") e três lugares; um toque preenche o campo e procura. Saem do que está marcado, na hora (`nomesQueVoltam`, `lugaresUsados`): nada é guardado, nem o que se buscou. Agenda nova, sem nada que se repita, tem a frase de sempre |
| Resultado da busca | `.bu-item` (`.de-lista`) | Uma linha nos dois eixos. A lista achada tem a mesma forma, com o ícone no lugar do dia, e vem antes dos compromissos; com a letra grande, o nome dela encosta no ícone; opção arredondada, na busca, é só filtro. O que é da rotina vem numa linha só, com a data mais perto e quantas outras há ("mais 265 datas"), e "Mostrar todas as datas" embaixo (v53): procurar por um hábito devolvia cem linhas iguais. Perguntando por um período ("chá em janeiro"), vêm as datas dele |
| Sem nada | `.sem-nada`, `.fim-agenda` | Nos dois eixos, como uma linha da agenda: o ícone no das horas; a frase e o que fazer, no dos nomes. Nunca uma tela em branco; a agenda também diz onde acaba. Num aparelho ainda vazio, "Trazer a agenda do celular" leva direto ao campo do código; no computador, a oferta também vem uma vez no aviso do pé da tela |
| Escuta | `.fa-escuta`, `.fa-pausa`, `.fa-entendo` | O que vai sendo ouvido, fora da região que o leitor de tela lê; embaixo, o que já foi entendido (título, quando, categoria); a linha de cobre enche durante a pausa; o botão vira "Pronto" |
| A vez de quem | `.fa-vez`, `.fa-ondas`, `.fa-voz`, `.fa-falha` | Enquanto a conversa anda, o campo dá o lugar a uma linha só, no mesmo canto: "Ouvindo…", "Entendendo…", "Falando…", "Marcando…", ou o que se está respondendo, palavra por palavra. Um toque nela fecha o microfone e traz o teclado. O cobre é só do microfone aberto. Se ele fechou sem querer, o motivo fica em âmbar em cima do campo, sempre à vista, com a pergunta ainda na tela. A voz se cala e volta no alto da folha |
| O que foi entendido | `.fa-entendi` | Quando a pergunta só foi entendida pela segunda leitura (o modelo), uma linha antes da resposta diz a pergunta que foi respondida: "Entendi: Quanto tempo livre tenho amanhã?". Quem perguntou outra coisa vê na hora |
| Conferência | `.fa-conf`, `.fa-btn`, `.fa-sim`, `.fa-par`, `.fa-pergunta`, `.fa-perto` | Antes de marcar pelo secretário: o título em destaque, um fato por linha (quando, conflito em âmbar com as horas livres por perto, lugar, aviso, observação, categoria), o "Marcar" largo e, embaixo, "Editar" e "Cancelar". A categoria tem "Trocar", que abre as outras; quando ela é só um palpite, e a voz diz isso, as opções já vêm abertas (v50). O cartão fica na tela durante a resposta; numa tela baixa, o "Marcar" gruda no pé e o resto rola atrás. `.solto`: o botão que age sobre a lista logo acima ("Passar os 2 para amanhã") não gruda, para não esconder a lista. O que falta vira uma pergunta com opções de um toque: se a pessoa disse um período ("na segunda quinzena de janeiro"), os sete primeiros dias dele, com o número ("Sáb 16", `diasParaOferecer`); o toque escolhe o dia, e o sim continua sendo pedido |
| Resposta | `.fa-dia`, `.fa-linhas`, `.fa-linha` | O que se pergunta ao secretário. O título **é** a resposta ("Faltam 6 dias.", "Semana passada: nada marcado"); a linha embaixo diz de qual compromisso; a nota só entra com algo novo; a voz diz tudo. Uma pergunta nunca marca nem muda nada: sem resposta, ele diz que não sabe, com "Marcar assim mesmo". A data na linha é pelo dia da semana até seis dias para cada lado ("ter 5") e, daí em diante, pelo mês ("12 jan"), com o ano só quando faz falta (`dataDaResposta`, v54). Na resposta que junta os dois, o que é da rotina recua, como na Agenda; na que só tem ela, não (v53). Mais de oito compromissos em mais de 45 dias viram uma conta por mês e os oito mais perto. Uma ordem que não dá para cumprir também é respondida ("Não achei “balé” na agenda."), com o mesmo botão. Com a letra grande, a hora sobe para cima do nome, e a barra da categoria acompanha as duas |

## Telas

- **Celular** (até 599): dock e abas embaixo, folhas que sobem do pé. A Semana abre no mapa, com a lista embaixo; as Listas, já abertas, para riscar ali; a Busca, com os nomes que se repetem. Com menos de 300 px (o zoom do aparelho), a hora vai para
  cima do título.
- **Celular deitado**: abas e dock numa coluna à esquerda; a semana em colunas.
- **Tablet** (600 a 1023): a mesma casca, leitura com 800 px no máximo, com o título e o dock na mesma coluna dela; a partir de 700, o mês tem os títulos na célula; a partir
  de 900, a semana vai em colunas.
- **Computador** (1024 ou mais; 640 com mouse): a barra no alto, o mês pequeno e as categorias à esquerda, a agenda no meio, de uma borda à outra, e o dia à
  direita. Sete visualizações, da grade de horas às Listas. Ler é na coluna do dia ou no cartão, ao lado do compromisso; marcar é numa folha pequena, ao lado do
  lugar escolhido; o resto da escrita, num painel. Nada escurece a agenda. **Tudo o que é só dele está em `DESKTOP_DESIGN.md`.**

- **Papel** (Ctrl+P): a aba que está na tela, escrita por inteiro (`#impresso`, `.im-*`), sem botão, aba nem véu. Na Agenda, os atrasados e cada dia
  com compromisso; na Semana, os sete dias, com "Livre" no vazio; no Mês, a grade numa folha deitada, com todos os nomes; no Ano, os doze meses e os feriados numa folha deitada só, para a parede; nas Listas (ou na que está
  aberta), um quadrado para riscar à caneta. Texto escuro em qualquer tema e, na Agenda e na Semana, o nome de cada cor no alto: no papel não há ficha para
  abrir. Um dia só se parte entre duas folhas quando é maior do que uma. O papel existe enquanto o navegador imprime, e o título da janela vira o nome do PDF.

As opções contam o espaço da folha, não da tela, e a letra de fato: com o texto do celular a 200%, cabem menos por linha e nada
passa por cima de nada.

## Antes de publicar uma mudança na tela

1. `node --test testes/*.test.mjs` (o desenho, os contrastes e as regras do app).
2. Com a letra de verdade: a IBM Plex Sans vem da rede, e uma captura sem rede sai com outra, mais estreita, que esconde texto quebrado.
   Abrir a tela mudada em 320, 360 e 412 px, com letra grande (206 e 277 px; 360 com a letra a 200%), em tablet (820 e 1024) e
   computador (1280, 1366 e 1920), num tema claro e num escuro, e **olhar** a imagem. No computador, também com o cartão aberto na Agenda, na Semana e no Mês. Na Semana em horas, olhar também rolada até o começo e até o fim. Mexeu num dos calendários ou no quadro de horas: olhar os outros.
3. Conferir: os textos nos dois eixos; um destaque só; nada cortado e nenhum texto por cima de outro (`leitura.py` procura); alvo de toque com 44 px; agenda vazia, com 15 compromissos
   e com título enorme; quatro na mesma hora; o que atravessa a meia-noite; texto a 200%; alto contraste.
4. Andar com Tab e Shift+Tab por cada aba e folha: quem recebe o foco aparece inteiro, com o anel à vista e sem riscar texto.
5. **O toque que cai em outro botão**: quando um toque muda a tela de lugar, por 400 ms aquele ponto só aceita o mesmo controle. Quem bate duas vezes no × de uma dica não marca
   como feito o que estava embaixo dela. Tela nova que fecha, abre ou encolhe algo: bater duas vezes em cada botão dela e conferir a agenda. O que se toca sem ser botão (a coluna do mapa) precisa
   estar na lista daquela proteção (`toqueAntes`, na página): na v47 não estava, e o segundo toque abria um compromisso.
6. Com 900 compromissos e o processador 4 vezes mais lento, trocar de aba fica abaixo de 300 ms.
7. Com o teclado do celular aberto (a janela uns 300 px mais baixa), escrever em cada campo de cada folha: ele fica inteiro à vista.
8. No computador, também com a letra do navegador em "Grande" e "Muito grande" (150% e 200%): ela cresce, e a tela não encolhe.
9. Num navegador de mentira, com o Playwright: `python testes/tela/papel.py` (impressão), `voltar.py` (Ctrl+Z e "Levar para"), `regua.py` (a régua, minuto a
   minuto), `leitura.py` (texto por cima de texto, em todas as telas, na virada do ano), `fora_da_rotina.py` (o que recua e o que aparece), `computador.py` (a grade, a casca, o mouse, o teclado e os filtros), `conversas.py` (o secretário), `aparencia.py` (os temas), `rotina.py` (para onde vai o tempo), `planejar.py` (o que espera, a hora de sair e a viagem no Mês), `ano.py` (o ano, no dedo, no mouse, no teclado e em quinze tamanhos de tela), `celular.py`
   (os gestos e os tamanhos do celular) e `aparelhos.py` (dois aparelhos ligados, com um servidor de mentira nesta máquina).

## Decisões

- **02/01/2027, v54**: o secretário separa o que é fora da rotina, com a mesma régua das telas. Para quem tem algo que se repete, a abertura dele oferece isso num toque, depois de "Próximos 7 dias". Nas respostas, os seis dias que vêm
  passaram a ser ditos pelo dia da semana, como já eram os que passaram. Nenhum token, cor, letra ou ícone novo.
- **02/01/2027, v53**: o que se repete recua, o que é diferente aparece. Numa agenda com rotina, quatro em cada cinco linhas eram as de sempre, com o mesmo peso da consulta que só acontece uma vez; no Mês, era justamente ela que
  sumia atrás de "mais 2". O app passou a usar o que a pessoa já tinha dito (o que marcou como repetido) para dar dois pesos à tela inteira, e a separar o atraso de verdade do hábito que ficou por marcar. Uma chave na Aparência
  desliga. Nenhum token, cor, letra ou ícone novo, e nenhum compromisso mudado.
- **01/01/2027, v50**: um degrau acima do mês. O Ano, antes recusado, entrou pelo que o Mês não responde: onde o tempo está cheio, em que meses uma categoria se concentra, que feriados emendam. No celular ele não é uma
  aba, e sim um degrau do Mês, no lugar em que a Semana já levava à Rotina. O presente passou a ter mais peso que o resto (um tamanho acima, e quanto falta no fio do agora), e três coisas pararam de repetir o que já estava
  dito: "3 de 3 pendentes", as cinco categorias abertas quando o secretário tem certeza de uma, e o "Por mês" de um mês só. Nenhuma preferência nova; três medidas e uma cor calculada, documentadas acima.
- **26/12/2026, v48**: as proporções de um celular de verdade. O fio do dia e o mapa da Semana foram desenhados na v47 com uma agenda cheia de términos; numa agenda como as de verdade, que quase não os tem, cada compromisso
  virava um cisco. Sem término, os dois passam a seguir a regra que a grade de horas já tinha: uma hora, que se desfaz no fim. Tudo o que mostra compromissos se olha também com uma agenda rala e sem términos
  (`celular.py mapa`). As medidas estão em `DESIGN_EVOLUTION.md`.
- **26/12/2026, v47**: dar forma ao tempo. O app dizia quanto e quando, sempre em palavras; faltava ver o dia e a semana de uma olhada. A divisa de cada dia virou o fio das 24 horas dele, a Semana do celular ganhou
  um mapa em cima da lista, e a folha de marcar mostra, embaixo de "Hora", o que o dia já tem. As Listas do celular ficam abertas, para riscar ali, e a Busca oferece o que se repete antes da primeira letra. No
  computador, a coluna ao lado da Agenda deixou de repetir a lista: mostra a semana e o que está livre. Nenhum token, cor, letra ou ícone novo, e nenhuma preferência a mais: o que se adapta, se adapta sozinho.
- **26/12/2026, v44**: o tempo livre tem lugar. "5 h 45 livres" dizia quanto, e não onde: a lista de hoje mostra os vãos, e um toque marca ali. No computador, o que o Planejar propõe aparece na própria grade,
  tracejado, e o Dia usa a metade direita dos blocos largos, que era vazia. O tracejado entrou no vocabulário: é sempre o que ainda não é da agenda. Nos nove temas escuros, o fim de semana passou a se
  distinguir do dia útil (`--recuo`, de 1,02 a 1,05:1 para 1,06 ou mais). Nenhum token novo.
- **25/12/2026, v38**: o dia inteiro na primeira tela. Os atrasados viraram uma faixa que diz quais são e abre no lugar; a de hoje diz quanto ainda está livre; o que passou recua e o que acontece
  agora sobe, com uma superfície só dele (`--presente`), porque no Scandalli e no Imperium mal se via. No Planejar, cada categoria pode ter as suas horas, os seus dias e o seu respiro, e cada proposta tem o
  motivo. Um toque nunca mais cai no botão que apareceu embaixo do dedo. Entrou um token (`--presente`); nenhum tema, letra ou medida nova.
- **24/12/2026, v36**: o tempo que cabe. O app passou a oferecer só a hora livre e por vir; a contar o caminho até o lugar, que a pessoa diz uma vez; e a reunir, no Planejar, o que espera um
  horário, com propostas que ela aceita com um toque. No Mês, uma viagem é uma faixa só. Uma regra mudou: "Trazer para hoje" não traz mais a hora que já passou. Entrou um ícone (`sair`); nenhuma cor,
  letra ou medida nova.
- **24/12/2026, v35**: sexta rodada nas duas telas, com a identidade no centro. Doze temas com as cores da pessoa (`THEMES.md`), cada um com uma segunda cor, e uma tela só para escolher, que
  experimenta na agenda de verdade antes de gravar. O tema muda cor e nada mais. Entraram também a Rotina, que mostra para onde vai o tempo sem julgar; a viagem numa faixa só; as colunas do
  computador na largura que se quiser; e o dedo de lado para trocar de semana. A letra continua a IBM Plex Sans: cinco outras foram medidas, e nenhuma se lê melhor aqui.
- **24/12/2026, v33**: o computador ganhou um desenho próprio (`DESKTOP_DESIGN.md`). A agenda ocupa a tela, com o mês pequeno e as categorias de um lado e o dia
  do outro; a Semana vai de 0 a 24 h, com a cor da categoria no fundo do bloco; marca-se arrastando, muda-se a duração pela borda, e tudo o que se arrasta tem
  tecla. Três decisões da v31 foram revistas, porque agora foram pedidas: os atalhos de uma letra (com um botão que os desliga), esticar o bloco e uma coluna que
  divide a tela com a agenda. As cores de fábrica de Pessoal, Forró e Saúde mudaram nos dois aparelhos, só para quem nunca tinha escolhido outra. O celular não mudou.
- **24/12/2026, v32**: quinta rodada, no que o app entende do que se escreve e se fala. A folha e o secretário passaram a ler as mesmas datas e as mesmas
  repetições, com as mesmas funções; uma frase com vários dias marca um compromisso em cada; uma pergunta só responde; e o que não foi entendido é dito, em
  vez de ficar calado no título. "Desfazer" deixou de ter prazo no computador e virou "juntar", como entre os dois aparelhos. A impressão ganhou a sua própria
  folha. Nenhuma cor, letra ou forma nova.
- **23/12/2026, v31**: quarta rodada do desenho, no que as outras não tinham medido: a distância entre o olho e a mão no computador, o tempo
  até a primeira imagem e o que falha calado. A ficha deixou de ser um painel no canto, com a agenda apagada atrás: virou um cartão ao lado do
  compromisso, com a agenda viva. Arrastar na Semana em horas passou a mudar a hora, que é o que a posição promete. O app abre da cópia
  guardada, sem esperar a internet, e a versão nova entra quando ninguém está usando. A engrenagem ganhou um ponto para três coisas que só
  apareciam a quem fosse procurar. "Enviar" manda o compromisso por escrito, sem a anotação, que é de quem escreveu. O "Onde" lembra os
  lugares. Ficaram de fora, com os motivos no `DESIGN_EVOLUTION.md`: atalhos de uma letra, esticar o bloco para mudar a duração e um painel
  que empurra a agenda.
- **23/12/2026, v30**: as fotos nos dois aparelhos. O compromisso vai na frente e nunca espera por uma foto; o lugar dela aparece logo, e a
  imagem entra sozinha. Nenhum botão novo, nenhuma barra de progresso: a contagem fica numa linha dos Ajustes, onde se olha quando se quer
  conferir. O que não chegou é dito onde faz falta (na miniatura, no visor, no backup e na pergunta de parar de dividir), sempre com o motivo.
- **23/12/2026, v29**: a conversa por voz. Um toque no microfone, o pedido, a pergunta dita em voz alta, "pode marcar", e acabou. O cartão da
  conferência é o mesmo por voz e por toque, e não sai da tela enquanto a pessoa responde. O que está acontecendo cabe numa linha no lugar
  do campo; nada de tela cheia, bola pulsando ou texto de robô. Marcado, a folha sai sozinha e deixa o aviso com "Desfazer" e "Ver". A voz
  vem ligada (na v17 era preciso ligar). "Pode marcar" dito no próprio pedido continua marcando direto, se nada falta e o horário está livre.
  O resto, com as causas do que estava errado e o que não pode voltar, está em `ASSISTENTE_DE_VOZ.md`.
- **22/12/2026, v28**: a mesma agenda no celular e no computador. Sem conta e sem senha: um código curto, uma vez só. Os aparelhos são
  iguais entre si, nenhum é o principal, e cada um funciona inteiro sem internet. A sincronia não ganhou ícone na agenda, botão de
  atualizar nem aviso a cada mudança: se está tudo em dia, não há o que ver; quem quiser conferir olha nos Ajustes. O que chega espera a
  tela ficar calma, para nada andar debaixo do dedo. Onde os dois mexeram na mesma coisa vale a mudança mais recente, e a outra versão
  fica nos Apagados.
- **22/12/2026, v26**: terceira rodada do desenho, pequena de propósito: o que já estava bom ficou. O dia também se escolhe no app: o
  calendário do Android não mostrava o que já estava marcado, saía do tema e tinha outra cara em cada aparelho. No computador, Buscar e
  Ajustes ganharam lugar fixo, e o título parou de andar de uma aba para a outra. As grades perderam os buracos, e os três calendários passaram a dizer as mesmas coisas do mesmo jeito. A
  repetição escrita no título vale também no formulário, como já valia com o secretário. A Semana em horas diz o que a rolagem escondeu.
  Uma revisão feita para contestar a rodada achou 19 defeitos que ela tinha deixado ou criado; todos foram reproduzidos antes de corrigidos.
- **22/12/2026, v25**: a hora se escolhe no app. O relógio do Android passava da própria janela e cortava o "Definir", e é uma janela
  do sistema, que o app não tem como acertar. Entrou o quadro de horas nos três lugares que pediam o relógio: dois toques, alvos de um
  dedo, a hora escolhida sempre à vista. Ficaram de fora a roda, que briga com a rolagem da folha, e o mostrador redondo, de alvos
  pequenos e que pede arrastar.
- **22/12/2026, v24**: a ordem é da pessoa. Em "A fazer", o urgente ficava preso no fim da lista. Entrou a alça, só na edição, para a
  leitura continuar limpa; arrastar nunca é o único caminho. Na lista de mercado, o item anda dentro do corredor dele: quem põe os
  corredores em ordem é o app. O título de compromisso sugerido também se apaga (era a única sugestão que ainda não saía), e
  escrever o nome de uma lista que já existe oferece abri-la, sem impedir de criar outra.
- **22/12/2026, v23**: as listas. Nada que o app sugere é permanente: cada palavra sugerida, de item ou de nome, tem o × dela, e a
  escolha fica guardada por tipo de lista (tirar "Sabonete" do mercado não o tira da farmácia). Editar deixou de ser outra tela, sem
  o campo de adicionar e sem os grupos. O campo diz o que faz ("Adicionar item"); antes, um exemplo em cinza parecia já escrito. A
  lista nova pede primeiro o nome, depois os itens. A aba mostra só as listas que existem; os nomes prontos ficam na lista nova.
- **20/12/2026, v13**: redesenho completo. Saíram: as caixas em volta dos dias, os dois botões flutuantes (cobriam
  compromissos), a segunda família de letra nos horários, a caixa-alta com letras afastadas, as cápsulas, o traço de caneta em
  volta do número do dia, a régua da Semana (os 7 dias agora cabem) e a mesma cor para atrasado, apagar e categoria. A Semana
  passou a começar hoje.
- **22/12/2026, v19 a v22**: segunda rodada do desenho. O presente é o que está **acontecendo**: antes, um minuto depois de começar o
  compromisso virava atrasado, justo quando a pessoa estava nele. Entrou a hora de término (opcional), e com ela a duração, o
  andamento, o conflito pelos intervalos e o que atravessa a meia-noite. No computador, a Semana virou uma grade de horas e a
  coluna da esquerda ganhou o mês pequeno. Uma ação principal só é sempre um botão largo. O foco do teclado, que podia ficar atrás da
  faixa do dia e do dock, agora aparece sempre inteiro. Com o teclado do celular aberto, o campo fica à vista; com a letra do celular
  no máximo, tudo se lê e todo botão se alcança (antes, um título enorme empurrava as ações da ficha para fora da tela). Na Semana
  em horas, o compromisso sem término não corta mais o nome quando há espaço embaixo dele. E a letra do app não some mais ao abrir
  sem internet.
- **21/12/2026, v18**: a escuta entende como se fala. "às 3, não, às 4" e "quinta, quer dizer, sexta": vale o que veio
  depois; "quinze pras quatro" é 15:45; "noitinha", "tardezinha", "depois do almoço", "fim de semana". O aviso dito ("me avisa
  30 minutos antes") e o endereço ("na Rua do Futuro 120") saem do título e vão para os campos deles. "Pronto" dito encerra
  na hora; "pode marcar" marca sem conferir (se o horário estiver livre); "esquece" joga fora. Na conferência, corrigir
  falando muda só o que foi dito; "toda quarta" confere e marca a série inteira, e o Desfazer falado tira a série toda.
- **20/12/2026, v17**: o secretário confere antes de marcar. O título sai enxuto (sem "né", "tipo assim", "deixa eu ver"; a
  finalidade, "para conversar sobre…", vai para a anotação; "ir no dentista" é "Dentista"); a categoria sai do assunto e do que
  a pessoa já marcou, nunca da última usada. A escuta espera a pausa escolhida em Ajustes (curta 1,5 s, média 3 s, longa 5 s),
  reabre se o Android fechar no meio, e um "sim" a uma pergunta fecha em 1 s. Com "Em voz alta", a conferência é lida e o
  microfone abre sozinho para a resposta, e dizer a categoria troca.
- **20/12/2026, v14**: a agenda abre (e o "Hoje" para) sempre com o próximo compromisso à vista, mesmo com muita coisa antes
  dele; a faixa de hoje fica presa no alto. A cor da hora é a do estado da própria linha, nunca a do grupo daquela hora.
- A hora não diz mais "há 7 h" no que passou: a hora em âmbar, acima da linha de agora, já diz, e a coluna fica só com horários.
- O término é opcional. Sem ele, o app conta 1 h por dentro (para saber o que está acontecendo, o que bate e o que está livre), e a
  tela nunca mostra um término que a pessoa não disse.
