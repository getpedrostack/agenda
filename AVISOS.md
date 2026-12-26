# Avisos: como um lembrete chega, e como saber que chegou

Leia antes de mexer em `planejarAvisos`, `sw.js` (`tratarPush`), no teste dos avisos ou no servidor. O contrato do servidor está em `servidor/README.md`.

## O caminho de um aviso

1. O app calcula os horários (`planejarAvisos`, no núcleo): 35 dias à frente, até 500. Com tempo de caminho, conta da hora de sair.
2. O aparelho guarda o que vai ser dito (o **espelho**, no IndexedDB). Ao servidor vão **só os horários**, nunca o título.
3. O servidor (um cron por minuto) manda na hora um push vazio, de alta prioridade, pelo serviço do navegador (no Chrome, o do Google).
4. O Android acorda o service worker, que lê o espelho e mostra o aviso. Depois manda um recibo.

Quatro provas diferentes, e nenhuma vale pela outra: o servidor mandou; o Google aceitou; o aparelho recebeu e mandou mostrar; **a pessoa viu**. As três primeiras são de máquina. A
quarta só existe quando a pessoa responde "Recebi a notificação". O app nunca escreve "chegou" sem a terceira, nem "confirmado por você" sem a quarta.

## Quando funciona

| Situação | O que acontece | Quem garante |
|---|---|---|
| App aberto | O push mostra, na hora. Se ele não vier em 25 s, o app pede ao service worker que mostre; antes da hora, nunca | push e a rede de segurança (`esperarOPush`) |
| Minimizado, ou em outro app | O push mostra | push |
| Navegador fechado, no Android | O push mostra: quem recebe é o sistema | push |
| Navegador fechado, no computador | Só chega quando o navegador abrir, se ainda servir | validade do push |
| Tela bloqueada | O push de alta prioridade acorda o aparelho | push; visto num celular de verdade em 25/12/2026, 2 s depois do envio, e de novo em 26/12/2026, depois do "Ligar de novo" |
| Economia de bateria | Costuma chegar. O que segura é o app "em suspensão" (Samsung: Bateria › Limites de uso em segundo plano) | ajuste do aparelho |
| Sem internet por um tempo | Chega na volta, até 4 h depois: com som, se ainda servir; se não, em silêncio, dizendo que atrasou | `atraso`, `valeAte` |
| Mudança feita sem internet | O navegador manda os horários quando ela voltar, mesmo com o app fechado | Background Sync, onde existe |
| Reinício do aparelho | A inscrição continua valendo. O aviso vem depois de a pessoa desbloquear a tela pela primeira vez | sistema |
| Atualização do app | A inscrição e o espelho ficam | service worker |
| A inscrição morreu, e a permissão continua | Volta quando o app abre ou, com ele instalado, na conferência de fundo. Se o serviço já tinha recusado aquela, o app faz outra | `pushsubscriptionchange`, Periodic Sync, `putHorarios` |
| **A permissão saiu** ("Cancelar inscrição", ou nas configurações do celular) | Nada chega, e nada volta sozinho: só um toque da pessoa. A tela principal diz isso na hora, com **Ligar de novo**; no computador ligado à mesma agenda aparece "O celular parou de avisar" | `faixaDosAvisos`, `religarAvisos`, `quemParouDeAvisar` |

"Costuma" é de propósito: aqui não há como provar o que um celular de verdade faz, e uma vez não é sempre. O teste guiado existe para isso.

## Por que os avisos paravam (25/12/2026)

**Medido.** Em três dias seguidos, um push foi recusado com 410 horas depois de outro ter sido entregue, e o servidor ficou sem nenhum aparelho.

**Lido no código do Chrome** (ramo principal, em 25/12/2026):

- No Android, todo aviso de site que o próprio Chrome mostra ganha um botão, **Cancelar inscrição**. Um toque nele tira a permissão do site e revoga a inscrição, segundos depois. O próximo push recebe 410.
- Só um gesto devolve a permissão. Nem o service worker, nem abrir o app.
- Com a Agenda **instalada**, quem mostra o aviso é o aplicativo, sem esse botão. No Android 13 ou mais novo, a permissão passa a ser a do aplicativo, e o celular a pede mais uma vez na primeira abertura.

**Confirmado por quem usa** (26/12/2026): foi um toque nele. Até então era só o que os dois achados de cima faziam supor. Desde o servidor 2.7.0, cada volta fica anotada com o jeito como a inscrição tinha caído (`VOLTA`, em `servidor/README.md`).

O que mudou na v41: cada aviso traz **Já vi**, que fecha só aquele; a faixa e o "Ligar de novo" na tela principal; o outro aparelho confere de hora em hora se este continua no serviço; e, depois de religar,
o Chrome do Android oferece instalar.

Na v44, instalar deixou de depender do Chrome: ele só oferece (`beforeinstallprompt`) quando quer, e quem já disse "agora não" pode não ver a oferta de novo. Sem ela, a faixa diz **Como instalar**, e os Ajustes
mostram os três passos pelo menu do navegador (`elComoInstalar`), com os nomes da [ajuda do Chrome](https://support.google.com/chrome/answer/9658361?hl=pt-BR&co=GENIE.Platform%3DAndroid), lida em 26/12/2026: "Instalar e criar atalho"; antes, "Adicionar à tela inicial".
O nome no menu muda com a versão, e isso só um celular de verdade confirma.

## O que o app guarda sobre cada aviso

- `agenda.avisos.previstos` (localStorage): os avisos que venceram. Entram **antes** de um espelho novo tomar o lugar do velho.
- `cfg/'historico'` (IndexedDB): o que cada push fez. Quem grava é o service worker.
- `agenda.avisos.visto`: a última resposta da pessoa ao teste.

`historicoAvisos` cruza os dois primeiros: apareceu, apareceu pelo app aberto, chegou tarde, chegou e não havia o que mostrar, sem confirmação. Dois seguidos sem confirmação, no celular,
acendem o ponto âmbar dos Ajustes. Nada disso sai do aparelho; o relatório copiável leva a hora e o tipo, sem título.

## O que não pode voltar a acontecer

- Um push sem nada a mostrar deixava o Chrome pôr o aviso dele. Hoje aparece "Agenda em dia", muda, e se fecha na hora.
- A inscrição refeita pelo service worker mandava os horários do espelho local mesmo com um mais novo do outro aparelho. Vale sempre o mais novo (`bancoDaVez`).
- Uma lista vazia mandada por engano apaga os horários do servidor: sem conseguir ler o espelho, nada vai.
- A inscrição caía e só quem abrisse os Ajustes ficava sabendo. O que cala os avisos aparece na tela principal, com o botão que resolve, e nada é dito como religado antes de o servidor confirmar.
- O teste com o app aberto não prova o da tela bloqueada, e a frase do resultado diz isso.
- Abrir a Agenda, ou voltar para ela, no minuto e meio antes da hora mostrava o aviso ali mesmo, adiantado, e o push chegava sem nada novo: o recibo dizia que nada tinha aparecido (da v38 à v45; achado num
  celular de verdade em 26/12/2026). Os 90 s de antecedência são do push, por causa do cron de um minuto; o pedido do app aberto (`local`) só mostra o que já venceu. As cenas de `avisos.py` não viam isso, porque o
  service worker delas é de mentira: `aviso_de_verdade.py` usa o de verdade.

Ideia guardada: **Adiar 10 min** no próprio aviso. O Chrome mostra até dois botões do site, e um já é o "Já vi". Estudada na v44 e não feita: com a agenda dividida, o outro aparelho reescreve os horários e o espelho deste a cada
mudança, e o horário adiado sumiria sem ninguém saber (adiar no celular e seguir mexendo no computador é o caso comum). Um "adiar" que às vezes não toca é pior do que nenhum. Precisa de um lugar próprio no servidor, que a lista dos outros não apague.

## O teste no celular, em três minutos

1. Ajustes › Avisos › **Com a tela bloqueada**. Bloqueie a tela e deixe o celular de lado.
2. O aviso chega em 1 a 2 minutos. Abra a Agenda e responda **Recebi** ou **Não recebi**.
3. Não recebeu? Siga os passos que aparecem ali e repita.
4. O lembrete contado da hora de sair: marque um compromisso para daqui a 40 minutos, com 20 minutos de caminho e aviso de 15 minutos antes. Ele tem de tocar daqui a 5 minutos.

Testes: `node --test testes/sw.test.mjs testes/avisos*.test.mjs testes/historico-avisos.test.mjs servidor/teste/*.test.mjs` e `python testes/tela/avisos.py` (a parte
`parou` é a da permissão que sai); `python testes/tela/aviso_de_verdade.py`, com o service worker, o banco e a notificação de verdade; com dois aparelhos, `python testes/tela/aparelhos.py avisos`.
