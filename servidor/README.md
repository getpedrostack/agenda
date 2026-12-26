# Servidor da Agenda

Cloudflare Worker (`agenda-avisos`) com dois trabalhos:

- **avisos**: acorda o celular com Web Push na hora certa. O cron roda a cada minuto e manda um push **sem conteúdo**. Quem mostra o aviso é o service worker do app, lendo o espelho que fica no próprio aparelho;
- **a mesma agenda em mais de um aparelho** (desde a 2.4.0): guarda uma cópia **trancada** da agenda e, desde a 2.5.0, das fotos, por onde as mudanças passam de um aparelho a outro. A chave nunca chega aqui (veja "O cofre").

Arquivos:

- `worker.js`: o Worker (ES module, sem dependências, sem build).
- `cofre.js`: o Durable Object `Cofre`, com SQLite: a cópia trancada, as fotos trancadas e os códigos de ligação.
- `wrangler.toml`: nome, KV, Durable Object, cron, variáveis e `[observability] enabled = false`. Não tem segredo nenhum.
- `gerar-vapid.mjs`: gera o par de chaves VAPID. A privada só sai por pipe.
- `gerar-convite.mjs`: gera o código de convite.
- `teste/worker.test.mjs` e `teste/cofre.test.mjs`: testes com `node --test`; `teste/armazem.mjs` é o armazenamento do Durable Object imitado com o SQLite do Node. Na raiz do repositório, `node --test` roda os testes do app e estes.
- `package.json`: existe só para o Node tratar `worker.js` como ES module.
- `.gitignore`: deixa de fora `.wrangler/`, `.dev.vars*` e `.env*`.

O contrato combinado com o app (versão 2) está em `.superpowers/sdd/onda3/avisos-contrato.md`, que fica fora do repositório.

## Privacidade

Para os avisos, o servidor recebe só o endereço de push do aparelho (`endpoint`), os instantes (epoch ms) em que deve acordá-lo e, depois de cada push, um recibo só com tipos e contagens. Ele nunca recebe título, anotação, categoria ou lugar em aberto, e o push vai vazio. Quem não liga outro aparelho não manda mais nada; quem liga manda a agenda e as fotos dela, trancadas com uma chave que só os aparelhos têm.

No KV `AVISOS` ficam:

- `d:<dispositivo>`: `{ chaveHash, endpoint, horarios, criadoEm, atualizadoEm }`, o `atraso` que ele aceita (desde a 2.6.0) e, no aparelho que divide a agenda, `cofre`: o SHA-256 do nome do cofre. Só o `PUT` grava, e, se o aparelho passa mais de 7 dias sem abrir o app, o `/v1/cofre/avisos` renova.
- `o:<dispositivo>`: `{ em, horarios }`, os horários que outro aparelho da mesma agenda mandou para este depois do último `PUT` dele. Valem até o próximo `PUT`.
- `e:<dispositivo>`: até onde o aparelho já foi avisado (um número). Só o cron grava.
- `s:<dispositivo>`: a última tentativa de push a este aparelho, `{ em, status, origem }`: a hora do servidor em que o push saiu, o status que o serviço de push respondeu (0 quando não respondeu) e quem mandou (`teste` ou `cron`). O cron e o `/v1/teste` gravam depois de cada push, menos no 404/410, quando o aparelho é apagado. Uma falha do cron que se repete a cada minuto (o mesmo status) só regrava `s:` a cada 10 min.
- `r:<dispositivo>`: o último recebimento que o aparelho confirmou, `{ em, emAparelho, tipos, mostrou, teste, generico }`: a hora do servidor e a do aparelho, os tipos mostrados (`aviso`, `resumo`, `teste`), quantos avisos apareceram, a chave do item de teste (ou `null`) e se ficou só o aviso genérico do Chrome. Só o `/v1/recebido` grava.
- `indice`: a lista de pares `[dispositivo, criadoEm]`, com no máximo 20.
- `a:<dispositivo>`: o aparelho já liberado, só o SHA-256 da chave dele, sem prazo. Desligar os avisos não apaga a marca: ele volta sem convite.
- `liberacao`: `{ ate, usos }`, uma entrada curta que o dono abre para um aparelho dele se registrar sem digitar código (veja "Liberar um aparelho").
- `falhas`: as últimas 20 respostas de erro, sem identificador (veja "Registro de falhas").

`s:` e `r:` ficam em chaves separadas de propósito: o KV não tem transação, e o cron gravando `s:` e o celular gravando `r:` um segundo depois não podem apagar o que o outro escreveu.

O que não fica guardado:

- a chave do aparelho: só o SHA-256 dela;
- `p256dh` e `auth` da assinatura: são validados e descartados, porque um push sem corpo não os usa;
- o convite: é comparado e esquecido;
- qualquer campo a mais no corpo do pedido;
- em `s:` e `r:`, nada do que o aviso diz (título, anotação, categoria, lugar) e nem o endpoint;
- em `falhas`, nada que identifique o aparelho ou a pessoa: nem IP, nem user-agent, nem dispositivo, chave, convite, endpoint ou o corpo do pedido.

`d:`, `e:`, `s:`, `r:`, `o:` e `falhas` expiram sozinhos 45 dias depois da última gravação. O app faz um `PUT` a cada abertura, e o `PUT` igual regrava `d:` quando a última gravação tem mais de 7 dias. Assim, um aparelho abandonado some sem ninguém apagar. O `DELETE` e o 404/410 do serviço de push apagam `d:`, `e:`, `s:`, `r:` e `o:` juntos.

A plataforma não guarda os pedidos, nem IP nem user-agent: o `wrangler.toml` tem `[observability] enabled = false`. O `npx wrangler tail` continua mostrando o log ao vivo. O log do próprio Worker não tem identificador:

- o cron escreve uma linha por execução em que algo aconteceu, só com contagens, por exemplo `{"cron":"…","status":{"201":2,"410":1},"semPush":0,"foraDoIndice":0,"erros":{}}`;
- mensagens de erro perdem qualquer sequência que pareça identificador ou segredo: hex de 16 caracteres ou mais e base64url de 20 ou mais viram `…`.

## Convite

Sem o convite, ninguém de fora consegue criar registro, ocupar as 20 vagas ou gastar as gravações do dia.

- É o secret `CONVITE`, de 22 a 64 caracteres `[A-Za-z0-9_-]`. O `gerar-convite.mjs` faz um de 43 caracteres (256 bits).
- Só é exigido para **criar** um registro. Sem ele ou com ele errado, a resposta é 403 `{ erro: 'convite' }`. A comparação é feita em tempo constante, sobre o SHA-256 dos dois lados.
- Também entra sem convite o aparelho que prova ser de uma agenda dividida (manda o `cofre` no `PUT`): é outro aparelho da mesma pessoa.
- Um registro que já existe ignora o convite. Trocar o `CONVITE` não derruba nenhum aparelho; só os novos precisam do código novo.
- Sem um `CONVITE` válido no servidor, nenhum registro novo entra: a resposta é 500 `{ erro: 'interno' }` e o log diz `configuração: CONVITE ausente ou fora do formato`.

Para entregar o convite ao celular, uma vez por aparelho:

- abra no celular o link `https://getpedrostack.github.io/agenda/#convite=<valor>`, mandado a você mesmo (WhatsApp, e-mail). O que vem depois do `#` não chega ao GitHub Pages, e o app limpa o endereço antes de qualquer coisa; ou
- cole o código no campo "Código de convite" de Ajustes › Avisos.

## Liberar um aparelho

O app não pede código a ninguém: a pessoa liga os avisos e toca em Permitir. Para o aparelho novo entrar, o dono abre uma liberação curta, dentro de `servidor/`:

```
node liberar-aparelho.mjs 24 1 > liberacao.tmp
npx wrangler kv key put liberacao --path liberacao.tmp --binding AVISOS --remote
```

O primeiro aparelho que chegar gasta o uso, ganha a marca `a:` e a liberação some. O servidor não aceita liberação com mais de 7 dias ou 5 usos. Para fechar antes: `npx wrangler kv key delete liberacao --binding AVISOS --remote`.

## O cofre: a mesma agenda em mais de um aparelho

O primeiro aparelho sorteia um segredo de 32 bytes. Dele saem, por HKDF, quatro coisas: o nome do cofre, a prova de acesso, a chave que tranca os dados (AES-GCM de 256 bits) e a que esconde o nome de cada registro (HMAC). Só as duas primeiras chegam aqui, e delas não se volta ao segredo.

Cada cofre é um Durable Object com SQLite, com estas tabelas:

- `cofre`: uma linha, `{ acesso (SHA-256 da prova), seq, criadoEm }`;
- `itens`: `{ nome, v, corpo }`, um por compromisso, por lista e por outras quatro coisas (categorias, sugestões, itens dispensados e cada aparelho). `v` é um número que cresce no cofre inteiro a cada gravação;
- `espelhos`: `{ dispositivo, corpo, em }`, o que cada celular deve avisar, escrito por outro aparelho. No máximo 20;
- `fotos`: `{ nome, parte, corpo }`, os bytes de cada foto trancada, em partes de 1 MB (uma linha do SQLite leva até 2). Nasce com a primeira foto: um cofre da 2.4.0 não precisa de migração.

O servidor vê quantos registros e quantas fotos há, o tamanho deles e quando mudam. Não vê título, dia, lista, imagem, nem de que tipo é cada registro ou de que compromisso é cada foto.

**Gravar é comparar e trocar.** Cada mudança diz a versão que o aparelho conhecia. Se não é mais a atual, o servidor não grava e devolve a que ganhou; o aparelho junta as duas (as regras são do núcleo do app) e manda de novo. Nada é sobrescrito às cegas, e um pedido repetido não estraga nada.

**As fotos** andam à parte, uma por pedido, em bytes: um compromisso nunca espera por uma foto. O combinado entre o app e o servidor:

- quem diz que uma foto existe é o registro do compromisso (`fotos`, os ids, dentro do que vai trancado). Ele vai **antes** da foto; o aparelho que o recebe marca o lugar dela e a busca quando ela chegar;
- o nome da foto no cofre é um HMAC do id, como o dos registros. Uma foto nunca muda: mandada de novo, vale a que já estava;
- guardar ou tirar uma foto também soma 1 ao `seq`. É assim que o outro aparelho, que só pergunta "o que mudou?", sabe que há o que buscar;
- tirar é um pedido do app, com o `seq` que ele conhecia. Se algo mudou desde então, nada sai: um aparelho atrasado não apaga a foto que outro acabou de pôr. O app só pede para tirar a que nenhum registro cita, nem os dos Apagados.

**Ligar um aparelho.** O aparelho que já divide a agenda sorteia um código de 10 letras e números (50 bits). Dele saem, por PBKDF2 com 600 mil voltas, o nome de uma "caixa" e a chave dela; na caixa vai o segredo, trancado. O outro aparelho digita o código, busca a caixa e abre. Ela sai daqui uma vez só e vence em 10 minutos. O código nunca passa pelo servidor.

**Quem pode criar um cofre:** só um aparelho já liberado, pelas mesmas regras dos avisos (o registro `d:`, a marca `a:`, o convite ou uma liberação aberta). Quem entra com o código não precisa de nada disso.

**Limites:** 1 MB e 400 mudanças por pedido, 300 mil caracteres por registro já trancado (uns 200 mil de texto), 8 MB por foto (a que o app faz tem de 0,3 a 0,5), 1.200 MB por cofre. As fotos param antes, em 1.000 MB (umas 2 mil): cheio de fotos, o cofre continua recebendo compromissos. O app manda lotes de 200 mil caracteres, para caber nos 10 ms de CPU.

**Apagar:** "Parar de dividir › Em todos, e apagar do servidor" apaga o cofre inteiro, com as fotos. Os outros aparelhos recebem `sem_cofre` na próxima vez e ficam com a agenda deles. Não há como recuperar aqui: a cópia que vale é a dos aparelhos.

## Endpoints

| Pedido | Corpo | Respostas |
| --- | --- | --- |
| `PUT /v1/dispositivo` | `{ dispositivo, chave, convite?, assinatura, horarios, cofre?, volta?, instalada? }` | 200 `{ ok, total, proximo, ligado, criado? }`, 400, 403, 413, 429, 500 |
| `DELETE /v1/dispositivo` | `{ dispositivo, chave }` | 200 `{ ok }` (também se não existir), 403 |
| `POST /v1/teste` | `{ dispositivo, chave }` | 200 `{ ok, status, em }`, 404, 403, 429 |
| `POST /v1/estado` | `{ dispositivo, chave }` | 200 `{ ok, versao, agora, registrado, criadoEm, atualizadoEm, total, proximo, servico, envio, recebido }`, 404, 403 |
| `POST /v1/recebido` | `{ dispositivo, chave, tipos, mostrou, teste?, generico?, emAparelho }` | 200 `{ ok, gravado }`, 400, 404, 403 |
| `GET /v1/saude` | | 200 `{ ok, versao, config }` |
| `POST /v1/cofre` | `{ dispositivo, chave, convite?, cofre, acesso }` | 200 `{ ok }` (também se já existir com o mesmo acesso), 403 |
| `DELETE /v1/cofre` | `{ cofre, acesso }` | 200 `{ ok }`, 403, 404 |
| `POST /v1/cofre/sinc` | `{ cofre, acesso, desde, mudancas: [{ n, v, c }] }` | 200 `{ ok, seq, mais, aceitas: [[n, v]], mudancas: [{ n, v, c }] }`, 400, 403, 404, 413, 507 |
| `POST /v1/cofre/fotos` | `{ cofre, acesso, seq?, apagar?: [nome] }` | 200 `{ ok, seq, fotos: [nome] }`, 400, 403, 404 |
| `PUT /v1/cofre/foto` | bytes: `cofre` (32 letras), `acesso` (64), nome (22) e a foto trancada | 200 `{ ok, seq }`, 400, 403, 404, 413, 507 |
| `POST /v1/cofre/foto` | `{ cofre, acesso, nome }` | 200 com os bytes, 403, 404 |
| `POST /v1/cofre/codigo` | `{ cofre, acesso, caixa, corpo }` | 200 `{ ok, ate }`, 403, 404, 409 |
| `POST /v1/cofre/entrar` | `{ caixa }` | 200 `{ ok, corpo }`, 404 |
| `POST /v1/cofre/avisos` | `{ cofre, acesso, dispositivo, horarios, espelho }` | 200 `{ ok, total, proximo }`, 403, 404 |
| `POST /v1/cofre/espelho` | `{ cofre, acesso, dispositivo }` | 200 `{ ok, corpo }` (`null` se não há), 403, 404 |

Todo erro volta em JSON, sem stack, no formato `{ ok: false, erro }`:

- `invalido` (400), com `detalhe` dizendo qual campo está errado;
- `chave` (403), `convite` (403) e `origem` (403, pedido de navegador com origem fora da lista);
- `acesso` (403, a prova não é a do cofre), `sem_cofre` (404), `codigo` (404, não existe, venceu ou já foi usado), `ocupado` (409, o nome da caixa já está em uso: o app sorteia outro código), `sem_foto` (404) e `cheio` (507);
- `sem_registro` (404), `rota` (404) e `metodo` (405);
- `tamanho` (413);
- `limite` (429): no `PUT`, as 20 vagas estão ocupadas (antes de responder, o servidor libera a vaga de quem perdeu o registro há mais de 10 min de criado); no `/v1/teste`, já houve um teste deste aparelho nos últimos 10 s;
- `vapid` (500, chaves mal configuradas) e `interno` (500).

No `PUT`, `cofre` é `{ cofre, acesso }` para dizer de que agenda o aparelho é, `null` para desligar, e ausente para deixar como estava (o app de antes da v28 não manda). `ligado` diz se ficou ligado. No `/v1/cofre/sinc`, `v` é a versão que o aparelho conhecia (0 para um registro novo), `mudancas` da resposta traz o que mudou depois de `desde`, fora o que o próprio pedido gravou, e `mais` avisa que ainda há página.

No `PUT /v1/cofre/foto`, o tipo do corpo é `application/octet-stream`, e quem manda vai no começo dele, nunca no endereço. No `/v1/cofre/fotos`, `apagar` leva até 500 nomes e só vale se `seq` ainda é o do cofre; a resposta diz as que ficaram.

`/v1/teste` responde `status` 200 a 202 quando o push foi aceito e 0 quando o serviço de push não respondeu, e `em`, a hora do servidor em que o push saiu. A resposta 404/410 do serviço de push apaga o registro.

`/v1/estado` só lê o KV. Responde o que o servidor sabe do aparelho: `agora` (a hora do servidor), `criadoEm` e `atualizadoEm` do registro, `total` de horários guardados, `proximo` (o primeiro depois de agora, ou `null`), `servico` (só o host do serviço de push, como `fcm.googleapis.com`; o endpoint inteiro nunca volta), `envio` (o `s:`) e `recebido` (o `r:`). Os dois últimos são `null` quando não existem ou estão ilegíveis.

`/v1/recebido` é chamado pelo service worker depois de um push. Cada campo é conferido antes de ler o KV, e o que estiver fora do formato volta 400 `invalido` com o `detalhe` do campo:

- `tipos`: lista de até 10, cada um `aviso`, `resumo` ou `teste`; os repetidos são guardados uma vez só;
- `mostrou`: inteiro de 0 a 50;
- `teste`: `null` ou ausente, ou `teste` seguido de até 40 caracteres `[A-Za-z0-9@_-]`;
- `generico`: booleano ou ausente (vale `false`);
- `emAparelho`: inteiro em epoch ms, a até 2 dias da hora do servidor.

O `r:` guarda a hora do servidor (`em`) junto com a do aparelho. Cada isolado grava no máximo um `r:` a cada 3 s por aparelho; o recibo que fica de fora responde 200 `{ ok: true, gravado: false }`. O recibo de um teste (`teste` preenchido) grava sempre, porque o app espera por ele; o `/v1/teste` já limita a um teste a cada 10 s.

As três etapas do teste de entrega no app saem daqui: o pedido chegou ao servidor (a resposta do `/v1/teste`), o serviço de push aceitou (`status` 200 a 202, na resposta ou no `envio` do estado) e o aparelho recebeu (o `recebido` do estado, que o service worker manda depois de mostrar o aviso).

## Como o cron decide

`C` é o minuto agendado (`scheduledTime`). Para cada aparelho:

1. A base é `max(e:, criadoEm, memória do isolado)`. Horário anterior à inscrição nunca dispara.
2. `e:` só é lido se houver horário em `(C − 35 min, C + 30 s]` acima de `criadoEm` e da memória. Sem isso, o aparelho custa só a leitura de `d:`.
3. Devidos são os horários `h` com `base < h ≤ C + 30 s`. Vários devidos saem num push só, com `TTL = clamp(min(devidos) + 43 min − C, 60 s, 1800 s)` ou, para o aparelho que mandou `atraso` no PUT (inteiro de 43 a 720 minutos, opcional; ausente, fica como estava), `clamp(min(devidos) + atraso − C, 60 s, atraso)`, `Urgency: high`, `Topic: agenda` e o JWT VAPID (`exp` = C + 12 h).
4. Push aceito (200 a 202): `e:` vai até o maior horário em `(base, C + 90 s]`. O service worker mostra o que vence até a chegada + 2 min, então o que vence até C + 90 s não pede outro push.
5. 404/410: apaga `d:` e `e:`. O aparelho sai do índice na execução seguinte.
6. Outros 4xx (menos 429): desiste na hora e avança `e:` até o maior devido.
7. 429, 5xx, erro de rede, 3xx ou outro 2xx: tenta de novo no minuto seguinte. Desiste só dos devidos com mais de 30 min, avançando `e:` até o maior deles.
8. Se todos os devidos fossem anteriores a C − 40 min, não mandaria push e só avançaria `e:`. Com a leitura do passo 2, isso não chega a acontecer; fica como guarda.
9. Depois de cada push, menos no 404/410, grava `s:` com `origem: 'cron'`, a hora em que o push saiu e o status. Na retentativa com o mesmo status de falha, só a cada 10 min (memória do isolado). Essa gravação vem depois de resolvido o `e:`: se ela falhar, o `e:` não muda e o erro só entra na contagem do log.

O índice só é regravado por quem acabou de lê-lo, e o cron só o regrava para tirar quem não tem mais `d:` e foi criado há mais de 10 min. A carência protege o aparelho recém-criado de uma leitura atrasada do KV, e o `PUT` grava no índice o `criadoEm` do registro atual (inclusive depois de uma reinscrição). Se uma corrida tirar um aparelho do índice, ele volta no `PUT` seguinte, que o app faz a cada abertura.

## Registro de falhas

**A volta de um aparelho** (desde a 2.7.0). Quando o app refaz a inscrição, o `PUT` diz como a anterior tinha caído: `volta` é `permissao` (a pessoa permitiu de novo), `sumiu` (a permissão está, a inscrição não), `morta` (o serviço de push já a tinha recusado) ou `fundo` (refeita pelo service worker). Ela entra em `falhas` como `{ metodo: "VOLTA", rota: "/v1/dispositivo", status: 200, erro: <como>, detalhe: "app instalado" | "no navegador" }`. Não é um erro: é o par de um `PUSH` com 410, e serve para achar a causa. `criado: true`, na resposta, diz que o registro acabou de nascer; quem achava que já estava registrado troca de inscrição.

Com a lista cheia, sai primeiro a `sem_registro` mais antiga: o outro aparelho a repete enquanto procura o que sumiu, e ela não pode empurrar para fora a recusa que explica tudo.

A chave `falhas` guarda as últimas 20 respostas de erro das rotas conhecidas (status 400 ou mais, inclusive os 500 `vapid` e `interno`), a mais nova no fim. Serve para entender por que um aparelho não consegue se registrar sem depender do `npx wrangler tail` aberto na hora:

```
npx wrangler kv key get falhas --binding AVISOS --remote --text
```

Cada entrada é `{ em, metodo, rota, status, erro, detalhe }`, por exemplo `{"em":1765206000000,"metodo":"PUT","rota":"/v1/dispositivo","status":403,"erro":"convite","detalhe":null}`. A recusa do próprio serviço de push também entra, com `metodo: "PUSH"`, `rota` `/v1/teste` ou `cron`, o status que o serviço respondeu (0 quando não respondeu), `erro: "push"` e `detalhe` com o host do serviço (`serviço de push: fcm.googleapis.com`), nunca o endpoint. O `detalhe` é um destes:

- o mesmo texto fixo da resposta, como `horarios[0]: fora da faixa de agora − 1 dia a agora + 40 dias`;
- uma nota do servidor que não vai na resposta: hoje só `CONVITE do servidor: ausente ou fora do formato`, no 500 `interno` do `PUT`;
- a mensagem da configuração VAPID, no 500 `vapid`, que nunca traz pedaço da chave;
- o nome e a mensagem do erro interno, no 500 `interno`, como `Error: KV put() limit exceeded for the day.`.

Antes de gravar, hex de 16 caracteres ou mais e base64url de 20 ou mais viram `…`, e o texto é cortado em 120 caracteres.

Ficam de fora a rota desconhecida (404 `rota`), que os robôs encheriam, o método errado (405) e a origem fora da lista (403 `origem`), recusada antes de qualquer trabalho.

O registro é de melhor esforço. A gravação vai pelo `waitUntil`: não atrasa a resposta, e uma falha do KV nela não muda a resposta. Cada isolado grava no máximo uma vez a cada 5 s e 50 vezes por dia (UTC), porque um pedido sem convite pode ser feito por qualquer um e não pode gastar as 1.000 gravações do dia. A entrada que fica de fora é contada na memória do isolado e aparece como `descartadas: n` na próxima gravada. O limite é por isolado: pedidos que caiam em muitos isolados ao mesmo tempo ainda gravam mais que isso.

Para zerar a lista: `npx wrangler kv key delete falhas --binding AVISOS --remote`.

## Por que cabe no plano grátis

Limites do Workers grátis: KV com 100 mil leituras, 1.000 gravações, 1.000 exclusões e 1.000 `list` por dia (zeram às 00:00 UTC); 100 mil requisições por dia; 10 ms de CPU, 50 subrequisições e 1.000 operações de KV por execução.

- **Leituras:** `1.440 × (1 + N)` por dia (o `indice` e um `d:` por aparelho a cada minuto), mais as de `e:`, mais 2 por `PUT`, 3 por `/v1/estado`, 1 por `/v1/recebido` e 1 por entrada gravada em `falhas`. Com o isolado quente, `e:` custa cerca de uma leitura por push. Com um isolado novo a cada minuto (o pior caso), cada horário custa até 36 leituras de `e:`, uma por minuto enquanto fica na janela de 35 min; horários próximos dividem essas leituras.
- **Gravações:** uma de `e:` e uma de `s:` por push aceito; uma de `s:` por falha nova (429, 5xx, rede), e a mesma falha repetida a cada minuto só regrava a cada 10 min (até 4 enquanto o cron insiste, 30 min); uma de `r:` por recibo do aparelho; uma de `d:` por `PUT` que muda algo (ou a cada 7 dias, para renovar a expiração); uma por entrada em `falhas` (no máximo 50 por dia em cada isolado); e raras no `indice`. Cada push aceito custa duas gravações, e três quando o aparelho confirma o recebimento: somando todos os aparelhos, cabem uns 300 pushes por dia.
- **Exclusões:** quatro por aparelho que sai (`DELETE` ou 404/410): `d:`, `e:`, `s:` e `r:`.
- **O cofre:** Durable Objects grátis: 100 mil requisições e 100 mil linhas gravadas por dia, 5 GB guardados. Com o app aberto, cada aparelho pergunta a cada 4 s logo depois de uma mudança, a cada 15 s nas duas horas seguintes e depois a cada minuto; fora da tela, não pergunta. Um computador aberto o dia inteiro fica em torno de 2 mil. Perguntar não grava nada. A primeira vez grava uma linha por registro (mais o índice). Uma foto são dois pedidos (um para ir, um para cada aparelho que a busca) e umas 3 linhas gravadas; mil fotos de 0,5 MB ocupam um décimo dos 5 GB. Receber uma foto de 0,45 MB gasta de 1 a 3 ms de CPU, e uma de 2 MB, 3 (medido no ar, na 2.5.1, até a porta do cofre; lida pedaço por pedaço, na 2.5.0, eram de 3 a 7, e 17). Passou do limite do dia, os pedidos falham até as 00:00 UTC, sem cobrança, e o app tenta de novo sozinho.
- **`list()`:** nunca é usado. Só o cron, que roda 1.440 vezes por dia, já estouraria o limite de 1.000.
- **Por execução do cron:** com 20 aparelhos, no máximo 121 operações de KV (o índice, 20 `d:`, 20 `e:` e, por aparelho, duas gravações ou quatro exclusões) e 20 pushes, com até 6 conexões ao mesmo tempo, um parse de JSON pequeno por aparelho e uma assinatura ECDSA por serviço de push.

Medido no teste "custo de um dia" (15 avisos e o resumo do dia por aparelho, 30 mudanças na agenda do aparelho principal):

| Aparelhos | Isolado | Leituras (de `e:`) | Gravações (`d:` + `e:` + `s:`) |
| --- | --- | --- | --- |
| 1 | quente | 2.984 (44) | 118 (30 + 44 + 44) |
| 3 | quente | 5.896 (76) | 182 (30 + 76 + 76) |
| 3 | novo a cada minuto | 7.500 (1.680) | 182 (30 + 76 + 76) |
| 20 | quente | 30.647 (347) | 724 (30 + 347 + 347) |
| 20 | novo a cada minuto | 40.016 (9.716) | 724 (30 + 347 + 347) |

O teste roda só o servidor e não conta o `r:`. Se o aparelho confirmar cada push, some uma gravação por push: com 3 aparelhos, 182 + 76 = 258 por dia; com 20, 724 + 347 = 1.071, acima das 1.000 do plano grátis.

## Deploy

Tudo dentro desta pasta (`servidor/`), no PowerShell ou no cmd. No PowerShell, use `curl.exe`, porque `curl` é outro comando. No Git Bash (mintty), o Node pode não reconhecer o terminal, e aí a trava do `gerar-vapid.mjs` não funciona: use sempre com o pipe.

1. `npx wrangler login`
2. `npx wrangler kv namespace create AVISOS`. Copie o `id` que aparecer para `[[kv_namespaces]]` no `wrangler.toml`, no lugar de `PREENCHER_NO_DEPLOY`. Se o wrangler oferecer para editar o arquivo sozinho, confira se ficou um único bloco, com `binding = "AVISOS"`.
3. A chave privada VAPID vai direto para o secret, sem passar pela tela:

   ```
   node gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA
   ```

   A chave pública aparece na tela (stderr). Copie-a para `VAPID_PUBLICA` no `wrangler.toml` e para `AVISOS_CHAVE_PUBLICA` no app. Se preferir um arquivo, use `node gerar-vapid.mjs --publica <arquivo novo> | npx wrangler secret put VAPID_PRIVADA`. Se o Worker ainda não existir, o wrangler o cria sozinho. Se o comando falhar, rode de novo com um arquivo **novo** (o script recusa sobrescrever um arquivo e, nesse caso, o wrangler gravaria uma `VAPID_PRIVADA` vazia): vale a pública da última execução.
4. O convite também vai por pipe:

   ```
   node gerar-convite.mjs | npx wrangler secret put CONVITE
   ```

   O link de convite e o código aparecem na tela (stderr). Guarde o link para abrir no celular.
5. `npx wrangler deploy`. Na primeira vez, a Cloudflare pode pedir para escolher o subdomínio `workers.dev`. A 2.4.0 cria a classe `Cofre` (a migração `v1` do `wrangler.toml`); a 2.5.0 não tem migração.
6. `curl.exe https://agenda-avisos.<subdominio>.workers.dev/v1/saude`. A resposta esperada é `{"ok":true,"versao":"2.7.0","config":{"vapid":true,"convite":true}}`. Um `false` em `config` diz qual secret está errado, sem mostrar valor nenhum.
7. No app, `AVISOS_SERVIDOR` recebe `https://agenda-avisos.<subdominio>.workers.dev`, sem barra no fim, e `AVISOS_CHAVE_PUBLICA` recebe a `VAPID_PUBLICA`. Publique o app.
8. No celular, abra o link de convite (ou cole o código em Ajustes › Avisos), ligue os avisos e toque em "Testar aviso". Para acompanhar os envios: `npx wrangler tail`. Se o aparelho não se registra, `npx wrangler kv key get falhas --binding AVISOS --remote --text` mostra as últimas respostas de erro.

O `id` do KV e a chave pública não são segredos e podem ir para o repositório. A JWK privada e o convite não podem.

Servidor primeiro, app depois: o servidor novo aceita o app antigo, e o app novo, sem o servidor novo, só não consegue ligar outro aparelho (antes da 2.4.0) ou mandar as fotos (antes da 2.5.0): elas esperam.

**Voltar atrás.** Da 2.7.0 para a 2.6.0, `npx wrangler rollback` basta: nada muda no que está guardado, e o app da v41 funciona com as duas. Da 2.5.0 para a 2.4.0, `npx wrangler rollback` basta: as fotos ficam guardadas e a tabela delas é ignorada. Com mais de 200 MB de fotos, porém, a 2.4.0 acha que o cofre está cheio e recusa mudanças; nesse caso, publique a 2.4.0 com o `MAX_BANCO` da 2.5.0. O `wrangler rollback` não atravessa uma migração de Durable Object. Para voltar a uma versão de antes da 2.4.0, publique o `worker.js` antigo **sem tirar** o bloco `COFRES`, a migração `v1` e uma classe `Cofre` exportada (pode ser vazia): os cofres ficam guardados. Uma migração `deleted_classes` os apagaria.

## Trocar as chaves VAPID

1. `node gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA`.
2. Troque `VAPID_PUBLICA` no `wrangler.toml` e rode `npx wrangler deploy`. Entre os passos 1 e 2, a pública e a privada não formam um par: o Worker percebe e não manda push nenhum.
3. Publique o app com a chave pública nova.

Cada aparelho se inscreve de novo quando abre o app e percebe que a chave pública mudou, e manda o `PUT` com a assinatura nova. Até isso acontecer, o serviço de push recusa os pushes da inscrição antiga com um 4xx, e o cron desiste na hora daquele aviso, sem apagar o registro.

## Trocar o convite

`node gerar-convite.mjs | npx wrangler secret put CONVITE`. Os aparelhos registrados continuam funcionando. O código antigo deixa de servir para registrar aparelho novo.

## Testes

```
node --test servidor/teste/*.test.mjs   # só o servidor
node --test                             # na raiz: app e servidor
```

Os testes do servidor usam um KV num `Map`, que conta cada operação, e um KV com atraso de consistência (cache por local, como o da Cloudflare), onde rodam as corridas da revisão. O cofre roda sobre o SQLite do Node, e `testes/sincronia.test.mjs`, na raiz, põe dois e três aparelhos sorteando mudanças contra ele até ficarem iguais.

### Teste local no runtime de verdade

O `wrangler dev` roda o Worker no workerd, com KV local e sem conta. Os valores locais ficam num arquivo fora do repositório, no formato `.dev.vars`, com um par VAPID e um convite descartáveis:

```
VAPID_PRIVADA='{"kty":"EC","crv":"P-256","x":"…","y":"…","d":"…"}'
VAPID_PUBLICA=…
CONVITE=…
VAPID_SUB=mailto:teste@example.com
```

```
npx wrangler dev --local --test-scheduled --port 8787 --env-file <arquivo fora do repositório> --persist-to <pasta fora do repositório>
curl.exe http://127.0.0.1:8787/v1/saude
curl.exe "http://127.0.0.1:8787/cdn-cgi/local/scheduled?cron=*+*+*+*+*&time=<scheduledTime em ms>"
```

No wrangler 4, `/cdn-cgi/local/scheduled` dispara o cron e aceita `time` (o `scheduledTime`, em ms). O `--test-scheduled` acrescenta o `/__scheduled` antigo, que só aceita `cron` e usa a hora atual.
