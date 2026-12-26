// O servidor da agenda rodando aqui, com os armazéns de mentira: node testes/tela/servidor_local.mjs. Só para aparelhos.py: nunca fala com o
// servidor publicado, e o aviso que sairia para o navegador morre aqui. /_teste/ctl muda o que ele faz; toda resposta de /_teste traz o que está guardado.
import http from 'node:http';
import worker, { Cofre } from '../../servidor/worker.js';
import { ArmazemFalso } from '../../servidor/teste/armazem.mjs';
const mapa = new Map(), objetos = new Map(), ctl = { fora: false };
const AVISOS = { async get(k) { return mapa.has(k) ? mapa.get(k) : null; }, async put(k, v) { mapa.set(k, v); }, async delete(k) { mapa.delete(k); } };
const COFRES = {
  idFromName: (n) => n,
  get(id) {
    if (!objetos.has(id)) { const storage = new ArmazemFalso(); objetos.set(id, { storage, objeto: new Cofre({ storage }, {}) }); }
    return { fetch: (url, init) => objetos.get(id).objeto.fetch(new Request(url, init)) };
  },
};
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publica = Buffer.from(await crypto.subtle.exportKey('raw', par.publicKey)).toString('base64url');
const env = { AVISOS, COFRES, CONVITE: 'convite_de-teste_0123456789AB', VAPID_PUBLICA: publica, VAPID_PRIVADA: JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey)), ORIGENS: 'http://localhost:8765' };
globalThis.fetch = async () => new Response(null, { status: ctl.push || 201 }); // ctl.push: 410, o serviço de push que não conhece mais a inscrição
http.createServer(async (req, res) => {
  const pedacos = [];
  for await (const c of req) pedacos.push(c);
  const corpo = Buffer.concat(pedacos), url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/_teste/')) {
    if (corpo.length) Object.assign(ctl, JSON.parse(corpo));
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ publica, itens: [...objetos.values()].flatMap(({ storage }) => { try { return storage.sql.exec('SELECT * FROM itens').toArray(); } catch { return []; } }) }));
  }
  if (ctl.fora) return req.socket.destroy();
  const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body: corpo.length ? corpo : undefined }), env, { waitUntil() {}, passThroughOnException() {} });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(0, '127.0.0.1', function () { console.log(this.address().port + ' ' + publica); }); // a porta que estiver livre
