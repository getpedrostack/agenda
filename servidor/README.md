# Servidor de avisos da Agenda

Cloudflare Worker (`agenda-avisos`) que acorda o celular com Web Push na hora dos avisos. O cron roda a cada minuto e manda um push **sem conteúdo**. Quem mostra o aviso é o service worker do app, lendo o espelho que fica no próprio aparelho.

Arquivos:

- `worker.js`: o Worker (ES module, sem dependências, sem build).
- `wrangler.toml`: nome, KV, cron, variáveis e `[observability] enabled = false`. Não tem segredo nenhum.
- `gerar-vapid.mjs`: gera o par de chaves VAPID. A privada só sai por pipe.
- `gerar-convite.mjs`: gera o código de convite.
- `teste/worker.test.mjs`: testes com `node --test`. Na raiz do repositório, `node --test` roda os testes do app e estes.
- `package.json`: existe só para o Node tratar `worker.js` como ES module.
- `.gitignore`: deixa de fora `.wrangler/`, `.dev.vars*` e `.env*`.

O contrato combinado com o app (versão 2) está em `.superpowers/sdd/onda3/avisos-contrato.md`, que fica fora do repositório.

## Privacidade

O servidor recebe só o endereço de push do aparelho (`endpoint`) e os instantes (epoch ms) em que deve acordá-lo. Ele nunca recebe título, anotação, categoria ou lugar, e o push vai vazio.

No KV `AVISOS` ficam:

- `d:<dispositivo>`: `{ chaveHash, endpoint, horarios, criadoEm, atualizadoEm }`. Só o `PUT` grava.
- `e:<dispositivo>`: até onde o aparelho já foi avisado (um número). Só o cron grava.
- `indice`: a lista de pares `[dispositivo, criadoEm]`, com no máximo 20.

O que não fica guardado:

- a chave do aparelho: só o SHA-256 dela;
- `p256dh` e `auth` da assinatura: são validados e descartados, porque um push sem corpo não os usa;
- o convite: é comparado e esquecido;
- qualquer campo a mais no corpo do pedido.

`d:` e `e:` expiram sozinhos 45 dias depois da última gravação. O app faz um `PUT` a cada abertura, e o `PUT` igual regrava `d:` quando a última gravação tem mais de 7 dias. Assim, um aparelho abandonado some sem ninguém apagar.

A plataforma não guarda os pedidos, nem IP nem user-agent: o `wrangler.toml` tem `[observability] enabled = false`. O `npx wrangler tail` continua mostrando o log ao vivo. O log do próprio Worker não tem identificador:

- o cron escreve uma linha por execução em que algo aconteceu, só com contagens, por exemplo `{"cron":"…","status":{"201":2,"410":1},"semPush":0,"foraDoIndice":0,"erros":{}}`;
- mensagens de erro perdem qualquer sequência hex longa.

## Convite

Sem o convite, ninguém de fora consegue criar registro, ocupar as 20 vagas ou gastar as gravações do dia.

- É o secret `CONVITE`, de 22 a 64 caracteres `[A-Za-z0-9_-]`. O `gerar-convite.mjs` faz um de 43 caracteres (256 bits).
- Só é exigido para **criar** um registro. Sem ele ou com ele errado, a resposta é 403 `{ erro: 'convite' }`. A comparação é feita em tempo constante, sobre o SHA-256 dos dois lados.
- Um registro que já existe ignora o convite. Trocar o `CONVITE` não derruba nenhum aparelho; só os novos precisam do código novo.
- Sem um `CONVITE` válido no servidor, nenhum registro novo entra: a resposta é 500 `{ erro: 'interno' }` e o log diz `configuração: CONVITE ausente ou fora do formato`.

Para entregar o convite ao celular, uma vez por aparelho:

- abra no celular o link `https://getpedrostack.github.io/agenda/#convite=<valor>`, mandado a você mesmo (WhatsApp, e-mail). O que vem depois do `#` não chega ao GitHub Pages, e o app limpa o endereço antes de qualquer coisa; ou
- cole o código no campo "Código de convite" de Ajustes › Avisos.

## Endpoints

| Pedido | Corpo | Respostas |
| --- | --- | --- |
| `PUT /v1/dispositivo` | `{ dispositivo, chave, convite?, assinatura, horarios }` | 200 `{ ok, total, proximo }`, 400, 403, 413, 429, 500 |
| `DELETE /v1/dispositivo` | `{ dispositivo, chave }` | 200 `{ ok }` (também se não existir), 403 |
| `POST /v1/teste` | `{ dispositivo, chave }` | 200 `{ ok, status }`, 404, 403, 429 |
| `GET /v1/saude` | | 200 `{ ok, versao }` |

Todo erro volta em JSON, sem stack, no formato `{ ok: false, erro }`:

- `invalido` (400), com `detalhe` dizendo qual campo está errado;
- `chave` (403), `convite` (403) e `origem` (403, pedido de navegador com origem fora da lista);
- `sem_registro` (404), `rota` (404) e `metodo` (405);
- `tamanho` (413);
- `limite` (429): no `PUT`, as 20 vagas estão ocupadas (antes de responder, o servidor libera a vaga de quem perdeu o registro há mais de 10 min de criado); no `/v1/teste`, já houve um teste deste aparelho nos últimos 10 s;
- `vapid` (500, chaves mal configuradas) e `interno` (500).

`/v1/teste` responde `status` 200 a 202 quando o push foi aceito e 0 quando o serviço de push não respondeu. A resposta 404/410 do serviço de push apaga o registro.

## Como o cron decide

`C` é o minuto agendado (`scheduledTime`). Para cada aparelho:

1. A base é `max(e:, criadoEm, memória do isolado)`. Horário anterior à inscrição nunca dispara.
2. `e:` só é lido se houver horário em `(C − 35 min, C + 30 s]` acima de `criadoEm` e da memória. Sem isso, o aparelho custa só a leitura de `d:`.
3. Devidos são os horários `h` com `base < h ≤ C + 30 s`. Vários devidos saem num push só, com `TTL = clamp(min(devidos) + 43 min − C, 60 s, 1800 s)`, `Urgency: high`, `Topic: agenda` e o JWT VAPID (`exp` = C + 12 h).
4. Push aceito (200 a 202): `e:` vai até o maior horário em `(base, C + 90 s]`. O service worker mostra o que vence até a chegada + 2 min, então o que vence até C + 90 s não pede outro push.
5. 404/410: apaga `d:` e `e:`. O aparelho sai do índice na execução seguinte.
6. Outros 4xx (menos 429): desiste na hora e avança `e:` até o maior devido.
7. 429, 5xx, erro de rede, 3xx ou outro 2xx: tenta de novo no minuto seguinte. Desiste só dos devidos com mais de 30 min, avançando `e:` até o maior deles.
8. Se todos os devidos fossem anteriores a C − 40 min, não mandaria push e só avançaria `e:`. Com a leitura do passo 2, isso não chega a acontecer; fica como guarda.

O índice só é regravado por quem acabou de lê-lo, e o cron só o regrava para tirar quem não tem mais `d:` e foi criado há mais de 10 min. A carência protege o aparelho recém-criado de uma leitura atrasada do KV, e o `PUT` grava no índice o `criadoEm` do registro atual (inclusive depois de uma reinscrição). Se uma corrida tirar um aparelho do índice, ele volta no `PUT` seguinte, que o app faz a cada abertura.

## Por que cabe no plano grátis

Limites do Workers grátis: KV com 100 mil leituras, 1.000 gravações, 1.000 exclusões e 1.000 `list` por dia (zeram às 00:00 UTC); 100 mil requisições por dia; 10 ms de CPU, 50 subrequisições e 1.000 operações de KV por execução.

- **Leituras:** `1.440 × (1 + N)` por dia (o `indice` e um `d:` por aparelho a cada minuto), mais as de `e:`, mais 2 por `PUT`. Com o isolado quente, `e:` custa cerca de uma leitura por push. Com um isolado novo a cada minuto (o pior caso), cada horário custa até 36 leituras de `e:`, uma por minuto enquanto fica na janela de 35 min; horários próximos dividem essas leituras.
- **Gravações:** uma de `e:` por push aceito, uma de `d:` por `PUT` que muda algo (ou a cada 7 dias, para renovar a expiração) e raras no `indice`. Cada push custa uma gravação: somando todos os aparelhos, cabem uns 900 pushes por dia.
- **Exclusões:** duas por aparelho que sai (`DELETE` ou 404/410).
- **`list()`:** nunca é usado. Só o cron, que roda 1.440 vezes por dia, já estouraria o limite de 1.000.
- **Por execução do cron:** com 20 aparelhos, no máximo 82 operações de KV (o índice, 20 `d:`, 20 `e:` e uma gravação ou duas exclusões por aparelho) e 20 pushes, com até 6 conexões ao mesmo tempo, um parse de JSON pequeno por aparelho e uma assinatura ECDSA por serviço de push.

Medido no teste "custo de um dia" (15 avisos e o resumo do dia por aparelho, 30 mudanças na agenda do aparelho principal):

| Aparelhos | Isolado | Leituras (de `e:`) | Gravações (`d:` + `e:`) |
| --- | --- | --- | --- |
| 1 | quente | 2.984 (44) | 74 (30 + 44) |
| 3 | quente | 5.896 (76) | 106 (30 + 76) |
| 3 | novo a cada minuto | 7.500 (1.680) | 106 (30 + 76) |
| 20 | quente | 30.647 (347) | 377 (30 + 347) |
| 20 | novo a cada minuto | 40.016 (9.716) | 377 (30 + 347) |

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
5. `npx wrangler deploy`. Na primeira vez, a Cloudflare pode pedir para escolher o subdomínio `workers.dev`.
6. `curl.exe https://agenda-avisos.<subdominio>.workers.dev/v1/saude`. A resposta esperada é `{"ok":true,"versao":"2.1.0","config":{"vapid":true,"convite":true}}`. Um `false` em `config` diz qual secret está errado, sem mostrar valor nenhum.
7. No app, `AVISOS_SERVIDOR` recebe `https://agenda-avisos.<subdominio>.workers.dev`, sem barra no fim, e `AVISOS_CHAVE_PUBLICA` recebe a `VAPID_PUBLICA`. Publique o app.
8. No celular, abra o link de convite (ou cole o código em Ajustes › Avisos), ligue os avisos e toque em "Testar aviso". Para acompanhar os envios: `npx wrangler tail`.

O `id` do KV e a chave pública não são segredos e podem ir para o repositório. A JWK privada e o convite não podem.

## Trocar as chaves VAPID

1. `node gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA`.
2. Troque `VAPID_PUBLICA` no `wrangler.toml` e rode `npx wrangler deploy`. Entre os passos 1 e 2, a pública e a privada não formam um par: o Worker percebe e não manda push nenhum.
3. Publique o app com a chave pública nova.

Cada aparelho se inscreve de novo quando abre o app e percebe que a chave pública mudou, e manda o `PUT` com a assinatura nova. Até isso acontecer, o serviço de push recusa os pushes da inscrição antiga com um 4xx, e o cron desiste na hora daquele aviso, sem apagar o registro.

## Trocar o convite

`node gerar-convite.mjs | npx wrangler secret put CONVITE`. Os aparelhos registrados continuam funcionando. O código antigo deixa de servir para registrar aparelho novo.

## Testes

```
node --test servidor/teste/worker.test.mjs   # só o servidor
node --test                                  # na raiz: app e servidor
```

Os testes do servidor usam um KV num `Map`, que conta cada operação, e um KV com atraso de consistência (cache por local, como o da Cloudflare), onde rodam as corridas da revisão.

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
