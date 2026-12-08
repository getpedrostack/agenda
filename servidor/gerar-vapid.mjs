// Gera um par de chaves VAPID (ECDSA P-256) para o servidor de avisos.
// Uso: node gerar-vapid.mjs   (Node 22, sem dependências)
//
// Imprime a chave pública em base64url (65 bytes, não comprimida) e a JWK privada em
// JSON numa linha só, pronta para colar em `npx wrangler secret put VAPID_PRIVADA`.
// Nada é gravado em disco.

const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
const privada = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d };

// Conferências antes de mostrar: formato da pública, par coerente e assinatura que verifica.
if (publica.length !== 65 || publica[0] !== 0x04) throw new Error('chave pública fora do formato esperado');
if (paraB64url(publica.subarray(1, 33)) !== privada.x || paraB64url(publica.subarray(33)) !== privada.y) {
  throw new Error('a chave pública não corresponde à privada');
}
const amostra = new TextEncoder().encode('agenda-avisos');
const algoritmo = { name: 'ECDSA', hash: 'SHA-256' };
const assinatura = await crypto.subtle.sign(algoritmo, par.privateKey, amostra);
if (!(await crypto.subtle.verify(algoritmo, par.publicKey, assinatura, amostra))) {
  throw new Error('a assinatura de teste não verificou');
}

console.log('VAPID_PUBLICA (vai em [vars] no wrangler.toml e no app, como applicationServerKey):');
console.log(paraB64url(publica));
console.log('');
console.log('VAPID_PRIVADA (cole quando `npx wrangler secret put VAPID_PRIVADA` pedir; não salve em arquivo):');
console.log(JSON.stringify(privada));

function paraB64url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}
