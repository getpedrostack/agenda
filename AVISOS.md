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
| App aberto | O push mostra. Se ele não vier em 25 s, o app pede ao service worker que mostre | push e a rede de segurança (`esperarOPush`) |
| Minimizado, ou em outro app | O push mostra | push |
| Navegador fechado, no Android | O push mostra: quem recebe é o sistema | push |
| Navegador fechado, no computador | Só chega quando o navegador abrir, se ainda servir | validade do push |
| Tela bloqueada | O push de alta prioridade acorda o aparelho | push; visto num celular de verdade em 25/12/2026, 2 s depois do envio |
| Economia de bateria | Costuma chegar. O que segura é o app "em suspensão" (Samsung: Bateria › Limites de uso em segundo plano) | ajuste do aparelho |
| Sem internet por um tempo | Chega na volta, até 4 h depois: com som, se ainda servir; se não, em silêncio, dizendo que atrasou | `atraso`, `valeAte` |
| Mudança feita sem internet | O navegador manda os horários quando ela voltar, mesmo com o app fechado | Background Sync, onde existe |
| Reinício do aparelho | A inscrição continua valendo. O aviso vem depois de a pessoa desbloquear a tela pela primeira vez | sistema |
| Atualização do app | A inscrição e o espelho ficam | service worker |
| A inscrição morreu | Volta quando o app abre ou, com ele instalado, na conferência de fundo | `pushsubscriptionchange`, Periodic Sync |

"Costuma" é de propósito: aqui não há como provar o que um celular de verdade faz, e uma vez não é sempre. O teste guiado existe para isso.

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
- O teste com o app aberto não prova o da tela bloqueada, e a frase do resultado diz isso.

## O teste no celular, em três minutos

1. Ajustes › Avisos › **Com a tela bloqueada**. Bloqueie a tela e deixe o celular de lado.
2. O aviso chega em 1 a 2 minutos. Abra a Agenda e responda **Recebi** ou **Não recebi**.
3. Não recebeu? Siga os passos que aparecem ali e repita.
4. O lembrete contado da hora de sair: marque um compromisso para daqui a 40 minutos, com 20 minutos de caminho e aviso de 15 minutos antes. Ele tem de tocar daqui a 5 minutos.

Testes: `node --test testes/sw.test.mjs testes/avisos*.test.mjs testes/historico-avisos.test.mjs servidor/teste/*.test.mjs` e `python testes/tela/avisos.py`.
