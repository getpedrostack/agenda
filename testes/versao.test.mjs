import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarSW, ESCOPO } from './sw.mjs';
import { carregarNucleo } from './nucleo.mjs';

// v31: o app abre da cópia guardada, sem esperar a internet, e a versão nova entra sem interromper ninguém.
const N = carregarNucleo();

// O ouvinte de `fetch` do sw.js, com um cache e uma rede de mentira. rede(url) → Response, ou uma promessa.
function abrir({ guardadas = {}, rede }) {
  const cache = new Map(Object.entries(guardadas).map(([k, v]) => [new URL(k, ESCOPO).href, new Response(v)]));
  const chaveDe = (r) => new URL(typeof r === 'string' ? r : r.url, ESCOPO).href;
  const c = { match: async (r) => { const x = cache.get(chaveDe(r)); return x && x.clone(); }, put: async (r, resp) => { cache.set(chaveDe(r), resp); } };
  const pedidos = [];
  const sw = carregarSW({
    caches: { open: async () => c, keys: async () => [], delete: async () => true }, Response,
    Request: class { constructor(url, init) { this.url = new URL(url, ESCOPO).href; Object.assign(this, init); } },
    fetch: (r) => { pedidos.push({ url: r.url, cache: r.cache }); return rede(r.url); },
  });
  const ir = (url) => {
    const depois = [];
    let resposta;
    sw.ouvintes.fetch[0]({ request: { method: 'GET', url: new URL(url, ESCOPO).href, mode: 'navigate', destination: 'document' }, waitUntil: (p) => depois.push(p), respondWith: (p) => { resposta = Promise.resolve(p); } });
    return { resposta, depois: () => Promise.all(depois) };
  };
  return { ir, pedidos, guardado: async (k) => { const r = cache.get(new URL(k, ESCOPO).href); return r ? r.clone().text() : null; } };
}
const antesDe = (p, ms) => Promise.race([p, new Promise((r) => { setTimeout(r, ms, 'demorou'); })]);

test('abrir o app: a cópia guardada vem na hora, mesmo com a internet parada', async () => {
  const app = abrir({ guardadas: { './': 'a guardada' }, rede: () => new Promise(() => {}) });
  const r = await antesDe(app.ir('./').resposta, 200);
  assert.notEqual(r, 'demorou');
  assert.equal(await r.text(), 'a guardada');
});

test('abrir o app: a rede, por trás, renova a cópia para a próxima vez, sem passar pelo cache do navegador', async () => {
  const app = abrir({ guardadas: { './': 'a velha' }, rede: async () => new Response('a nova') });
  const ida = app.ir('./');
  assert.equal(await (await ida.resposta).text(), 'a velha');
  await ida.depois();
  assert.equal(await app.guardado('./'), 'a nova');
  assert.equal(app.pedidos[0].cache, 'no-cache');
  assert.equal(await (await app.ir('./').resposta).text(), 'a nova');
});

test('abrir o app: um erro do servidor (o Pages no meio de uma publicação) não troca a cópia boa', async () => {
  const app = abrir({ guardadas: { './': 'a boa' }, rede: async () => new Response('não achei', { status: 404 }) });
  const ida = app.ir('./');
  assert.equal(await (await ida.resposta).text(), 'a boa');
  await ida.depois();
  assert.equal(await app.guardado('./'), 'a boa');
});

test('abrir o app pelo compartilhar ou por um aviso: a mesma cópia, e o texto não vai para a rede nem para o cache', async () => {
  const app = abrir({ guardadas: { './': 'a guardada' }, rede: async () => new Response('a nova') });
  const ida = app.ir('./?title=Um%20segredo&abrir=t1');
  assert.equal(await (await ida.resposta).text(), 'a guardada');
  await ida.depois();
  assert.deepEqual(app.pedidos.map((p) => p.url), [ESCOPO]);
  assert.equal(await app.guardado('./?title=Um%20segredo&abrir=t1'), null);
});

test('abrir o app sem cópia: a resposta da rede, seja qual for; sem rede também, um erro', async () => {
  assert.equal(await (await abrir({ rede: async () => new Response('da rede') }).ir('./').resposta).text(), 'da rede');
  assert.equal((await abrir({ rede: async () => new Response('x', { status: 503 }) }).ir('./').resposta).status, 503);
  assert.equal((await abrir({ rede: () => Promise.reject(new TypeError('Failed to fetch')) }).ir('./').resposta).type, 'error');
  // outro endereço do app sem cópia própria: o index guardado
  assert.equal(await (await abrir({ guardadas: { './index.html': 'o index' }, rede: () => new Promise(() => {}) }).ir('./outra').resposta).text(), 'o index');
});

test('trocaDeVersao: na hora, só se a pessoa ainda não tocou em nada; depois, fora da vista ou parada há 5 minutos', () => {
  const base = { pronta: 'v32', atual: 'v31', tentada: null, calma: true, visivel: true, parada: Infinity }, troca = (x) => N.trocaDeVersao(Object.assign({}, base, x));
  assert.equal(troca({}), true, 'acabou de abrir e nada foi tocado');
  assert.equal(troca({ parada: 2000 }), false, 'está mexendo');
  assert.equal(troca({ parada: 5 * 60000 - 1 }), false);
  assert.equal(troca({ parada: 5 * 60000 }), true, 'largada há 5 minutos');
  assert.equal(troca({ parada: 2000, visivel: false }), true, 'saiu da vista');
  assert.equal(troca({ calma: false }), false, 'algo aberto, escrito ou por desfazer');
  assert.equal(troca({ calma: false, visivel: false }), false);
});

test('trocaDeVersao: nunca para a mesma versão, nem duas vezes para a mesma: sem volta sem fim', () => {
  const base = { pronta: 'v32', atual: 'v31', tentada: null, calma: true, visivel: true, parada: Infinity }, troca = (x) => N.trocaDeVersao(Object.assign({}, base, x));
  assert.equal(troca({ atual: 'v32' }), false, 'a página já é a nova');
  assert.equal(troca({ tentada: 'v32' }), false, 'já recarregou para ela');
  assert.equal(troca({ tentada: 'v31' }), true, 'a de antes não conta');
  assert.equal(troca({ pronta: null }), false, 'o service worker não respondeu');
});
