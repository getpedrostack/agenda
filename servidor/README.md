# Servidor de avisos da Agenda

Cloudflare Worker (`agenda-avisos`) que acorda o celular com Web Push na hora dos avisos. O cron roda a cada minuto e manda um push **sem conteúdo**. Quem mostra o aviso é o service worker do app, lendo o espelho que fica no próprio aparelho.

Arquivos:

- `worker.js`: o Worker (ES module, sem dependências, sem build).
- `wrangler.toml`: nome, KV, cron e variáveis. Não tem segredo nenhum.
- `gerar-vapid.mjs`: gera o par de chaves VAPID e só imprime, não grava nada.
- `teste/worker.test.mjs`: testes com `node --test`. Na raiz do repositório, `node --test` roda os testes do app e estes.
- `package.json`: existe só para o Node tratar `worker.js` como ES module.

## O que o servidor guarda

No KV `AVISOS`:

- `d:<dispositivo>`: `{ chaveHash, assinatura, horarios, enviadoAte, criadoEm, atualizadoEm }`;
- `indice`: a lista de aparelhos, no máximo 20.

A `assinatura` é só o endereço de push do navegador (`endpoint`, `p256dh`, `auth`). Os `horarios` são instantes em epoch ms. A chave do aparelho não é guardada, só o SHA-256 dela.

O servidor não recebe nem guarda título, anotação, categoria, lugar ou qualquer texto dos compromissos. O push vai vazio. Campos extras no corpo do pedido são descartados.

## Endpoints

| Pedido | Corpo | Respostas |
| --- | --- | --- |
| `PUT /v1/dispositivo` | `{ dispositivo, chave, assinatura?, horarios }` | 200 `{ ok, total, proximo }`, 400, 403, 413, 429 |
| `DELETE /v1/dispositivo` | `{ dispositivo, chave }` | 200 `{ ok }` (também se não existir), 403 |
| `POST /v1/teste` | `{ dispositivo, chave }` | 200 `{ ok, status }`, 404, 403 |
| `GET /v1/saude` | | 200 `{ ok, versao }` |

O contrato combinado com o app está em `.superpowers/sdd/onda3/avisos-contrato.md`, que fica fora do repositório. Todo erro volta em JSON, sem stack, no formato `{ ok: false, erro }`:

- `invalido` (400), que traz `detalhe` dizendo qual campo está errado;
- `chave` (403) e `origem` (403, pedido de navegador com origem fora da lista);
- `sem_registro` (404), `rota` (404) e `metodo` (405);
- `tamanho` (413) e `limite` (429);
- `vapid` (500, chaves mal configuradas) e `interno` (500).

## Por que cabe no plano grátis

Limites do Workers grátis: KV com 100 mil leituras, 1.000 gravações, 1.000 exclusões e 1.000 `list` por dia (zeram às 00:00 UTC); 100 mil requisições por dia; 10 ms de CPU e 50 subrequisições por execução.

- **Leituras.** Cada minuto o cron lê o `indice` e um registro por aparelho: 1.440 × (1 + N) por dia. Com 3 aparelhos dá 5.760; com o máximo de 20, 30.240. Cada pedido do app lê no máximo 2 chaves.
- **`list()`.** Nunca é usado. Só o cron, que roda 1.440 vezes por dia, já estouraria o limite de 1.000.
- **Gravações.** O cron só grava quando um push sai (um por aparelho naquele minuto, mesmo com vários avisos juntos) ou quando desiste de um envio que falhou por mais de 30 minutos. O `PUT` só grava quando algo mudou, e o `indice` só muda quando entra ou sai um aparelho. Com 3 aparelhos, 15 avisos por dia em cada um e umas 30 mudanças na agenda, são cerca de 75 gravações por dia.
- **Exclusões.** Só no `DELETE` e quando o serviço de push responde 404/410.
- **Requisições.** São 1.440 execuções do cron mais o uso do app.
- **CPU e subrequisições.** Cada execução faz parse de JSON pequeno e no máximo uma assinatura ECDSA por serviço de push. São no máximo 20 pushes por execução, com até 6 conexões ao mesmo tempo.

## Deploy

Tudo dentro desta pasta (`servidor/`):

1. `npx wrangler login`
2. `npx wrangler kv namespace create AVISOS`. Copie o `id` que aparecer para `[[kv_namespaces]]` no `wrangler.toml`, no lugar de `PREENCHER_NO_DEPLOY`. Se o wrangler oferecer para editar o arquivo sozinho, confira se ficou um único bloco, com `binding = "AVISOS"`.
3. `node gerar-vapid.mjs`. Ele mostra a `VAPID_PUBLICA` e a `VAPID_PRIVADA` (uma JWK numa linha só). Não salve a privada em arquivo.
4. `npx wrangler secret put VAPID_PRIVADA` e cole a linha da JWK. Se o Worker ainda não existir, o wrangler pergunta se pode criá-lo: responda que sim.
5. No `wrangler.toml`, troque `VAPID_PUBLICA = "PREENCHER_NO_DEPLOY"` pela chave pública. A mesma chave vai no app, como `applicationServerKey`.
6. `npx wrangler deploy`. Na primeira vez, a Cloudflare pode pedir para escolher o subdomínio `workers.dev`.
7. Confira com `curl https://agenda-avisos.<subdominio>.workers.dev/v1/saude`. A resposta esperada é `{"ok":true,"versao":"1.0.0"}`.
8. No app, `AVISOS_SERVIDOR` recebe esse endereço, sem barra no fim. Depois, toque em "Testar aviso".

Para acompanhar os envios: `npx wrangler tail`. O cron só escreve no log quando algo acontece.

## Trocar as chaves VAPID

1. `node gerar-vapid.mjs`.
2. Troque `VAPID_PUBLICA` no `wrangler.toml`.
3. Rode `npx wrangler secret put VAPID_PRIVADA` (com a privada nova) e depois `npx wrangler deploy`. Entre esses dois comandos, a pública e a privada não formam um par. O Worker percebe e não manda push nenhum até o deploy terminar.
4. Publique o app com a chave pública nova.

Cada aparelho se inscreve de novo sozinho quando abre o app e percebe que a chave pública mudou, e manda o `PUT` com a assinatura nova. Até isso acontecer, os pushes para a inscrição antiga são recusados pelo serviço de push. O cron tenta de novo por 30 minutos e desiste daquele aviso, sem apagar o registro.

## Testes

```
node --test servidor/teste/worker.test.mjs   # só o servidor
node --test                                  # na raiz: app e servidor
```
