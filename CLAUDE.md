# Agenda: instruções de desenvolvimento

App de uma página, sem dependências: `index.html` (estilo, `<script id="nucleo">` com as regras puras e `<script id="ui">` com a
tela), `sw.js` (offline e avisos), `servidor/` (o Worker dos avisos e da cópia trancada que liga os aparelhos) e `modelo/` (o treino do segundo leitor do secretário, que escreve os pesos no `index.html`; não é baixado por ninguém).
Código, comentários e textos em português.

## Desenho

**Leia `DESIGN_SYSTEM.md` antes de mexer em qualquer tela.** Toda funcionalidade nova herda o sistema: os dois eixos, os tokens,
os componentes que já existem. `testes/design.test.mjs` falha com valor solto, ícone fora da família ou token sem documentação; a
saída é usar o token certo (ou criar e documentar um), nunca afrouxar o teste.

Mexeu em cor, ou vai criar um tema: **leia `THEMES.md`**. São doze, e todos dão valor aos mesmos tokens. Trocar de tema nunca muda um compromisso, uma medida ou o lugar de nada.

O computador tem decisões próprias: **leia `DESKTOP_DESIGN.md`** antes de mexer no que só ele tem (a barra, as duas colunas, a grade de horas, gestos, atalhos, filtros). O celular não
muda por causa delas.

Antes de uma rodada de desenho, ler `DESIGN_EVOLUTION.md`: o que já foi achado, medido, mudado, tentado e largado, os limites aceitos e o que
ficou pendente. No fim da rodada, acrescentar a entrada dela.

## Fala, microfone e títulos

**Leia `ASSISTENTE_DE_VOZ.md` antes de mexer** em `normalizarFala`, `entenderPedido`, `perguntaDaRotina`, `mudarDoMarcado`, `pedidoDeMover`, `destinoSemHora`, `passarDepoisDoMotivo`, `lerResposta`, `passoDaConversa`, `ouvirFrase` ou `dizer`. Lá está
o que não pode voltar a acontecer, e qual teste segura cada coisa. O segundo leitor (`comPalpite`, `outroJeito`, desde a v44) só escolhe o assunto de uma pergunta: ele nunca grava, e uma frase nova que ele leu errado se corrige
nas regras ou em `modelo/frases.mjs`, com `node modelo/treinar.mjs`, nunca mexendo nos pesos. Todo microfone passa por `ouvirFrase`; quem abre, fala e grava é a conversa
(`passoDaConversa`), nunca a tela por conta própria. Uma frase nova que falhou entra em `testes/voz/` junto com a correção.

## Avisos

**Leia `AVISOS.md` antes de mexer** em `planejarAvisos`, no `sw.js`, no teste ou no servidor. Aceito pelo Google não é chegou, e chegou não é visto: cada palavra
na tela tem a sua prova. Mexeu, rode `python testes/tela/avisos.py` e
`python testes/tela/aviso_de_verdade.py`.

## Regras que não mudam

- Os dados são da pessoa e ficam no aparelho: nenhuma mudança pode perder compromissos, listas, fotos ou preferências. Só saem dele
  trancados, e só se a pessoa ligar outro aparelho.
- Campo novo num compromisso ou numa lista passa pela sincronização (`registrosDe` e `registroLido`, no núcleo), e o outro aparelho pode
  estar numa versão de antes: ele não pode apagar o que não entende. O que o app muda sozinho vai dentro de `porContaPropria`.
- A foto viaja à parte (`levarFotos`): o registro leva os ids e vai **antes**; a imagem vai depois, trancada. Com outro aparelho ligado, um id
  sem imagem é uma foto que ainda vem: nada o tira do compromisso por conta própria. Do servidor só sai a que nenhum registro cita (`planoFotos`). A que
  falha espera a vez dela, sem segurar as outras (`proximaFoto`).
- Texto escrito pela pessoa entra na tela só por `textContent`.
- Toda ação que muda ou apaga algo tem "Desfazer", e volta com Ctrl+Z. Desfazer é juntar: volta só o que aquela ação mudou, e nunca leva o que veio
  depois. O que o app grava sozinho, por `porContaPropria`, não é um passo da pessoa, e encerra os que havia (`esquecerPassos`).
- Apagar nunca fica escondido atrás de "Editar".
- Uma pergunta feita ao secretário só responde: nunca marca, muda nem apaga. O que ele não sabe responder ou repetir, ele diz.
- Regra de negócio nova vai no núcleo, com teste; a tela só desenha.
- `sw.js` só apaga caches com o próprio prefixo (`agenda-shell-`): a origem é dividida com outros apps.
- Segredos do servidor nunca entram no repositório nem aparecem em log.

## Testes e publicação

- `node --test testes/*.test.mjs` e `node --test servidor/teste/*.test.mjs`.
- `python testes/tela/conversas.py`: as conversas por voz num navegador, com microfone e voz de mentira (precisa do Playwright, como os doze
  abaixo). Demora: `conversas.py 1/8` roda uma parte de oito.
- `python testes/tela/papel.py`: o que sai na impressora, aba por aba. Mexeu numa aba, numa categoria ou em `#impresso`, rode.
- `python testes/tela/voltar.py`: Ctrl+Z, Ctrl+Y e o "desfaz" do secretário. Mexeu em quem grava ou em algum "Desfazer", rode.
- `python testes/tela/regua.py`: a hora de agora na régua da Semana, em 420 minutos do dia.
- `python testes/tela/leitura.py`: nenhum texto por cima de outro, em todas as telas, em 1º de janeiro, com atrasados de dezembro e de um ano antes. Mexeu na coluna da hora, no jeito de escrever uma data ou em alguma largura, rode.
- `python testes/tela/fora_da_rotina.py`: o que se repete toda semana recua e o que é diferente aparece, em todas as telas, nos atrasados, na busca e no secretário. Mexeu em quem recua (`daRotina`, `recuado`), nos atrasados ou no que cabe num dia do Mês ou do Ano, rode.
- `python testes/tela/aparencia.py`: escolher, experimentar, aplicar e desfazer um tema, e o contraste medido na tela pronta em todos eles. Mexeu em cor ou na Aparência, rode. `aparencia.py cores` abre o app em cada tema e compara os
  pixels pintados com a tabela do `THEMES.md`: um nome de tema certo com a cor errada não passa.
- `python testes/tela/rotina.py`: a Rotina, no celular, no computador e com a letra grande.
- `python testes/tela/ano.py`: o Ano, no dedo, no mouse e no teclado, na virada do dia e em quinze tamanhos de tela. Mexeu no Ano, no Mês, nos feriados ou no Voltar do aparelho, rode.
- `python testes/tela/planejar.py`: o Planejar, a hora de sair, a viagem no Mês e as perguntas sobre o tempo. Mexeu em quem espera, nas horas propostas, no tempo até lá ou numa folha em que se toca linha
  após linha, rode. `planejar.py preferencias`: as horas, os dias e o respiro de cada categoria.
- `python testes/tela/celular.py`: os gestos, os vários dias e a tela em sete tamanhos de celular. Mexeu em algo que o celular mostra, rode `tamanhos`; em hoje ou nos
  atrasados, `hoje` (inclui os dois toques seguidos); no fio do dia ou no mapa da Semana, `mapa`; nas Listas, `listas`; na Busca, `busca`; no que fica preso no alto ou no pé enquanto a tela rola, `presa`.
- `python testes/tela/aparelhos.py`: dois aparelhos ligados (o tema, os conflitos, uma versão de antes, uma categoria nova), com o servidor de verdade rodando nesta máquina (`servidor_local.mjs`), nunca o publicado.
  **Antes de publicar qualquer mudança em dados ou preferências, rode.** `aparelhos.py versao <marca>` põe uma versão de antes do outro lado (as cenas de tema esperam uma anterior à v35).
- `python testes/tela/computador.py`: a tela do computador (geometria, casca, mouse, teclado, filtros, colunas, vários dias). Mexeu na barra, nas colunas, na grade de horas, num gesto ou num
  atalho, rode; uma parte só: `computador.py mouse`, `computador.py hoje`, `computador.py aolado` (a coluna ao lado da Agenda), `computador.py geometria:1/6`.
- Para medir se o app entende um jeito novo de falar ou de escrever, escreva as frases **antes** de olhar o código e meça uma vez só: depois de
  corrigido o que falhou, elas viram teste, e não medida.
- Conferir a tela de verdade (imagem renderizada), como descreve o fim do `DESIGN_SYSTEM.md`. Olhe também com uma agenda rala e quase sem términos, e com uma que tenha um hábito por dia e coisas fixas na semana: é como as de verdade são, e foi o que a v47 e a v52 não viram.
- Ao publicar, subir juntos `CACHE` (`sw.js`), `VERSAO_APP` (`index.html`) e a versão esperada em `testes/sw.test.mjs`.
- Desde a v31, o app abre da cópia guardada e a versão nova entra por trás (`documento`, no `sw.js`; `trocarDeVersao`, na página). Duas
  consequências: o `sw.js` novo convive por um tempo com a página velha, e não pode quebrar o que ela lhe pede; e quem confere uma publicação
  abrindo o app vê primeiro a versão de antes. Mudança de dados tem de aceitar as duas páginas.
