# Os temas da Agenda

São doze: os dois originais (Petróleo e Papel) e dez pedidos pela pessoa, com as cores dela como ponto de partida. Um tema muda **cor**, e nada mais:
nem medida, nem letra, nem lugar, nem compromisso. O que cada cor significa está em `DESIGN_SYSTEM.md`; aqui está quanto ela vale em cada tema, de onde
veio e como se faz mais um.

Os valores moram no começo do `<style>` de `index.html`, um bloco `[data-tema="…"]` por tema, e em `Nucleo.VISUAIS`. Esta página é o retrato deles.

## Os papéis

Uma tela nunca pergunta "em que tema estou?": pede um papel, e o tema dá a cor. Os nomes que se usam por aí, e os daqui:

| Papel | Token | | Papel | Token |
|---|---|---|---|---|
| background-primary | `--fundo` | | accent-primary | `--acao` |
| background-secondary | `--painel`, `--recuo` | | accent-secondary, selection | `--acao-suave` |
| surface-primary | `--sup-1`, `--bloco` | | accent-hover, accent-active | `--sup-2`, `--sup-3` |
| surface-secondary | `--sup-2` | | focus-ring | `--acao`, 2 px |
| surface-elevated | `--sup-1` com `--sombra-2` | | today | `--hoje`, `--tinta-hoje` |
| text-primary | `--texto` | | current-time | `--agora` |
| text-secondary | `--texto-2` | | success (concluído) | `--feito` |
| text-muted (e o que já passou) | `--texto-3` | | warning (atraso, conflito) | `--atencao` |
| border-subtle | `--linha`, `--linha-fina` | | error (apagar, falhou) | `--perigo`, `--perigo-suave` |
| border-strong | `--contorno` | | information | `--aviso`, `--aviso-texto`, `--aviso-acao` |

Do calendário: `--decorrido` (a parte que já passou do que está acontecendo), `--bloco-presente`, `--marca` (o achado da busca) e as cores das categorias, que o
núcleo calcula.

Duas decisões que valem em todos:

- **O que se toca e o presente nunca têm a mesma cor.** A primeira é a mais calma da paleta; a segunda, a mais quente ou a mais viva, em pouca área.
- **A cor forte fica para pouca coisa.** O fundo da agenda é quase neutro: quem tem de aparecer é a categoria do compromisso, e não o tema.

## As doze paletas

| Tema | `--fundo` | `--painel` | `--sup-1` | `--texto` | O que se toca | O presente: letra | cheio | Atenção | Perigo | Feito |
|---|---|---|---|---|---|---|---|---|---|---|
| Petróleo | #0c1315 | #0c1315 | #151f22 | #f4efe8 | #66c3c6 | #ee9668 | #ee9668 | #e6b95f | #f28b82 | #3d7f83 |
| Valhalla | #121619 | #1b2226 | #1a2023 | #e8ece9 | #b6cdd3 gelo | #f27d73 | #c4453e brasa | #cda268 | #ff9fb0 | #64818a |
| Obsidian | #101113 | #17191c | #191b1f | #eceff3 | #d5dae1 prata | #8fb0d6 | #829bb8 azul-metal | #d9bd7c | #ec8f8a | #69727f |
| Imperium | #181513 | #24171a | #211b18 | #f1ece2 | #cdab74 ouro | #dd8c9c | #b14d5c vinho | #f08d40 | #ff8078 | #8a7650 |
| Original Coffee | #211915 | #17282a | #2b201a | #f6efe7 | #f2d2b6 creme | #6fc3c9 | #297f88 petróleo | #e8b65c | #f59184 | #a5735a |
| Caparaó | #14251f | #0f1d18 | #1a2f27 | #edf0e7 | #a9c4a2 sálvia | #e2cf78 | #d3bf62 sol | #eda566 | #ff9c92 | #6f9272 |
| Scandalli | #101012 | #19191c | #18181b | #f5f1e7 | #e7e4dc madrepérola | #f07278 | #c43c42 vermelho | #d9c184 | #ffa07a | #7c7a75 |
| Deep Ocean | #0b1721 | #10283a | #0f202d | #e8f1f3 | #b3d5db gelo | #5cbcbd | #2f9195 turquesa | #e6be72 | #fa978c | #4c8088 |
| Carbon | #111315 | #1b1f22 | #1a1d20 | #ebeff1 | #c6cfd4 aço | #f1894c | #d66a2b laranja | #f0c65a | #ff8f92 | #6c767b |
| Papel, claro | #faf7f2 | #faf7f2 | #ffffff | #241b15 | #0f6068 | #ab4a22 | #ab4a22 | #855600 | #b3261e | #4b8a8e |
| Sertão, claro | #fbf4e9 | #f3e6d3 | #fffcf6 | #34241d | #69452e couro | #9b4728 | #aa5736 barro | #7d5a00 | #a8172b | #8c7350 |
| Nordic Light, claro | #fbfbf9 | #f1f2ee | #ffffff | #2c3436 | #455f72 ardósia | #8c5932 | #93643a madeira | #6c5900 | #a8323a | #58736b |

Cada tema tem **uma segunda cor** para o que se toca (`[data-destaque]`), da mesma paleta. Ela não mexe em superfície nem em texto:

Petróleo ou Linho #ddd0bb · Gelo ou Bronze #bd945e · Prata ou Azul #8fb0d6 · Ouro ou Marfim #e6dcc8 · Creme ou Caramelo #cf9775 · Sálvia ou Areia #ddd2b4 ·
Madrepérola ou Níquel #a8abb2 · Gelo ou Espuma #eaf2f4 · Aço ou Grafite #939ba0 · Petróleo ou Nanquim #2f2925 · Couro ou Braúna #34241d · Ardósia ou Musgo #3c6b52.

## O que mudou nas cores enviadas, e por quê

Das 72 cores enviadas, 40 entraram exatamente como vieram, quase todas de fundo, de texto e do que se toca. As outras foram ajustadas em OKLCH, onde se muda a
luminosidade sem mudar a família: uma cor que funciona num mostruário grande nem sempre se lê num texto de 13 px. Os casos que decidiram:

| Tema | Veio | Ficou | Medida |
|---|---|---|---|
| Valhalla | #D9574F, a brasa | #c4453e no disco de hoje; #f27d73 em letra | O número branco sobre ela dava 3,7:1; ela, em letra, 3,9:1. O mínimo é 4,5 |
| Valhalla | #8E2929 | Só na família do que já passou (`--decorrido`) | 2,2:1 com o fundo: como marca, ninguém a veria |
| Imperium | #903747, o vinho | #b14d5c no disco; #dd8c9c em letra | 2,1:1 com o fundo dos controles; uma marca pede 3 |
| Imperium | #C4A16A, o ouro | #cdab74 | Um tom acima, para o ouro continuar legível na opção escolhida |
| Original Coffee | #125259, o petróleo | #297f88 no disco; #6fc3c9 em letra; ele mesmo, mais escuro, no painel | 2,0:1 com o marrom do fundo |
| Original Coffee | #592E08, #BF6E50 | Na opção escolhida e no feito | 1,5:1 e 3,8:1: não servem para texto |
| Caparaó | #A6A66B, #526D54 | #d3bf62, o sol; a mata, no fundo do que passou | A família é verde; faltava uma cor para o presente que se visse de longe |
| Sertão | #D17B4E, #D7A855 | O barro #aa5736 ficou com o presente; #7d5a00 na atenção | 2,9:1 e 2,0:1 sobre o claro |
| Sertão | #F5EBDD, como fundo | #fbf4e9 no fundo; ele, nas faixas da grade | Com ele no fundo, o texto auxiliar e o bloco não tinham para onde subir |
| Deep Ocean | #24717B | #2f9195 no disco; #5cbcbd em letra | 2,4:1 com o fundo dos controles |
| Nordic Light | #B99670, a madeira | #93643a no disco; #8c5932 em letra | 2,7:1 sobre o branco |
| Nordic Light | a atenção, em âmbar | #6c5900, mostarda | Ficava a um passo da madeira do presente |
| Carbon | #F3A53A | #f0c65a na atenção; o laranja #d66a2b ficou como veio | Os dois laranjas juntos diziam a mesma coisa |

O gelo do Valhalla, a prata do Obsidian e a madrepérola do Scandalli ficaram com o que se toca, e não a cor mais viva da paleta: botões e escolhas aparecem o tempo
todo, e o vermelho em todos eles cansaria e pareceria alerta.

Nenhum tema traz textura, desenho, símbolo ou letra própria. A referência de cada um é só a cor e a temperatura dela.

## O que cada tema tem de cumprir

`testes/tema.test.mjs` confere, nos doze, com as duas cores do que se toca:

- Texto com 4,5:1 ou mais sobre cada fundo em que aparece; círculo, contorno e disco, 3:1 ou mais. Os dois piores casos: 4,51:1, o número no disco de hoje do
  Original Coffee, e 3,06:1, o disco do Imperium em cima de um controle.
- Três níveis de texto que se distinguem, sobre qualquer fundo.
- O que se toca, o agora, a atenção e o perigo longe uns dos outros. Para quem não distingue vermelho e verde, essa distância não é garantida, e por isso cada um
  traz também a palavra, o lugar ou o símbolo.
- As cinco categorias de fábrica (a quinta, Trabalho, é da v49) longe umas das outras, também para quem não distingue vermelho e verde. A cor de uma categoria pode chegar perto da do agora: Pessoal no
  Obsidian e Trabalho no Original Coffee e no Ocean. Quem separa as duas é a forma: o agora é uma linha com a hora escrita; a categoria, uma barra ou um fundo, com o nome.
- As superfícies sobem em degraus: mais claras no escuro; no claro, o branco é o mais alto.
- Na grade, o fim de semana (`--recuo`) se distingue do dia útil com 1,05:1 ou mais, e o que já foi feito (`--bloco`), do fim de semana com 1,04 (v44). Nos nove escuros ele tinha de 1,02 (Scandalli, o pior) a
  1,05:1, e a semana parecia ter sete dias iguais; ficou entre 1,06 e 1,07, na mesma família de cor. No Scandalli e no Imperium, a linha da meia hora subiu junto.
- Nenhum token de um tema sem valor nos outros, e nenhuma cor solta fora deles.

E `testes/tela/aparencia.py contraste-celular`, `contraste-computador` e `contraste-folhas` medem na tela pronta o texto contra o que está de fato atrás dele.

`testes/tela/aparencia.py cores` confere que a tela pinta **esta** página: com o tema guardado, como no aparelho de quem o escolheu, fotografa o app no celular e no
computador e lê os pixels do fundo, das barras, do botão, do presente, do dia de hoje, do feito e da folha, e a cor das letras, contra a tabela das doze paletas. O nome do tema
no `<html>` não basta: na rodada da v36, a ferramenta das imagens pedia um tema e recebia outro. Ele confere também que nenhum tema se confunde com outro do mesmo tom.

## A maturidade de cada um (v38)

Olhados um a um, no celular e no computador: Hoje, Semana, Mês, Planejar, formulário, secretário e Rotina. Toda cor pintada é do tema ou de uma categoria: não sobrou componente com cor própria.
Dois pontos fracos apareceram nos escuros: **o presente mal subia do fundo** nas linhas, e **a escolha se confundia com a opção ao lado** onde a cor do que se toca é neutra.

| Tema | O que o faz ser ele | O presente, sobre o fundo | A escolha, sobre a opção ao lado |
|---|---|---|---|
| Scandalli | Preto de piano; a madrepérola no que se toca; o vermelho, só no presente | 1,07 → 1,16:1 | 1,20 → 1,27:1, e era um cinza sem temperatura: agora tem o quente da madrepérola |
| Valhalla | Ferro azulado e gelo, com a brasa no presente | 1,10 → 1,20:1 | 1,21:1 |
| Imperium | As barras de vinho em volta do couro, e o ouro no que se toca | 1,07 → 1,16:1 | 1,21:1 |
| Original Coffee | Café no fundo, petróleo nas barras e no presente, creme no que se toca | 1,09 → 1,20:1 | 1,24:1 |
| Obsidian | Quase sem cor; o azul-metal, só no presente | 1,10 → 1,28:1 | 1,19 → 1,33:1; o antracite enviado (#25282e) entrou nos controles |
| Caparaó | A mata, com o sol no presente | 1,13 → 1,32:1 | 1,24:1 |
| Deep Ocean | O azul fundo e o turquesa | 1,09 → 1,32:1 | 1,26:1 |
| Carbon | Grafite sem cor, e o laranja no presente | 1,10 → 1,21:1 | 1,20 → 1,35:1 |
| Petróleo | O petróleo no que se toca, o cobre no presente | 1,12 → 1,27:1 | 1,14:1, e a cor muda |
| Papel, Sertão, Nordic Light | O claro: o presente é o branco com sombra | Sem mudança | 1,05 a 1,08:1: o fundo sozinho não separa; quem separa é a cor da letra e o contorno |

Por isso nenhuma escolha depende só do fundo: a proposta do Planejar ganhou um fio, e o que já foi marcado continua com o traço forte.

Quanto dois temas se parecem, medido pela maior diferença entre os papéis de um e de outro (OKLab × 100; a partir de 2 já se nota lado a lado): os pares mais próximos são Nordic Light e Papel (6,8), Original
Coffee e Deep Ocean (9,1), Scandalli e Valhalla (9,3) e Carbon e Valhalla (9,6). Este último é o que mais se confunde, porque a diferença está quase toda num papel só: fundo, barras e botões são quase iguais
(a segunda maior diferença é de 2,2), e quem os separa é o presente, brasa num e laranja no outro. Ficaram assim porque são as cores enviadas para cada um; afastá-los seria trocar o gelo ou o aço por outra coisa.

### As categorias

A cor da categoria é da pessoa e é a mesma em todo tema. O que muda é o tom em que ela aparece: `VISUAIS` diz, por tema, quanto da intensidade fica (`croma`), quanto
clareia (`luz`) e o quanto tinge o fundo do bloco (`suave`). No Obsidian, por exemplo, ficam dois terços da cor. A família nunca muda, e o contraste com o fundo é garantido
pela conta, para qualquer cor que a pessoa escolha.

## Onde a escolha mora

- `agenda.tema` diz o modo: `escuro`, `papel` (claro) ou `auto` (segue o aparelho). É o campo de sempre: uma versão de antes continua sabendo lê-lo.
- `agenda.aparencia` diz o resto: que tema vale no escuro e no claro, a segunda cor, o tamanho do texto, "Menos movimento" e o tema anterior, para voltar.
- O tema entra antes da primeira imagem (`<script id="tema">`, no alto da página), para não haver clarão.
- Entre aparelhos ligados, a aparência só viaja com "O mesmo tema nos aparelhos" ligado, trancada como tudo o mais, no registro do próprio aparelho. Vale a escolha
  mais recente. Um tema que o outro não conhece não muda nada nele. O tamanho do texto nunca viaja: é do olho e da tela.
- Trocar de tema não grava nada nos compromissos, não recarrega a página e não redesenha a agenda.
- O papel impresso ignora o tema: sai sempre no do Papel.

## Mais um tema

Só com um motivo que os doze não atendam: a lista já é longa. Um nome não muda depois de publicado, porque fica guardado nos aparelhos.

1. Escolher as âncoras: fundo, painel, três superfícies, três textos, contorno, o que se toca, o presente (letra e cheio), atenção, perigo e feito.
2. No `<style>`: um bloco `[data-tema="nome"]` com **todos** os tokens de cor que o Petróleo tem e, embaixo, o da segunda cor.
3. Em `Nucleo.VISUAIS`, na mesma ordem: nome, tom, fundos, painel, `--texto-2`, os três ajustes das categorias e os nomes das duas cores.
4. Em `<script id="tema">`: o fundo, na lista dos escuros ou dos claros.
5. `node --test testes/tema.test.mjs`. O que falhar diz o par e a medida: mudar a cor, nunca o mínimo.
6. `python testes/tela/aparencia.py contraste-celular contraste-computador contraste-folhas`, que passa por todos; depois, **olhar** a Semana, a Agenda, a ficha e o
   secretário nele, ao lado dos outros: um tema que se confunde com um que já existe não vale o lugar.

## O que um tema não alcança

- O ícone do app e a tela de abertura do celular vêm do arquivo de instalação e ficam no petróleo original.
- A barra de notificações do Android e o texto de um aviso são do sistema.
- No alto contraste do sistema, valem as cores do sistema.
