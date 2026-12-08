// Gera um par de chaves VAPID (ECDSA P-256) para o servidor de avisos.
// Node 22, sem dependências. Nada é gravado em disco, a não ser a pública com --publica.
//
// Uso, dentro de servidor/ (a privada vai direto para o secret, sem passar pela tela):
//   node gerar-vapid.mjs | npx wrangler secret put VAPID_PRIVADA
//   node gerar-vapid.mjs --publica <arquivo novo> | npx wrangler secret put VAPID_PRIVADA
//
// A JWK privada sai no stdout, numa linha, para o pipe. A pública (base64url, 65 bytes,
// não comprimida) sai no stderr, ou no arquivo indicado com --publica, que não pode existir.
// Com o stdout no terminal, o script se recusa a imprimir a privada.

import { writeFileSync } from 'node:fs';

const USO = 'Uso: node gerar-vapid.mjs [--publica <arquivo novo>] | npx wrangler secret put VAPID_PRIVADA';

if (process.stdout.isTTY) {
  console.error('Recusado: a chave privada não é impressa no terminal. Mande-a por pipe para o secret:');
  console.error(`  ${USO}`);
  process.exit(1);
}

const posicao = process.argv.indexOf('--publica');
const arquivoPublica = posicao === -1 ? null : process.argv[posicao + 1];
if (posicao !== -1 && (!arquivoPublica || arquivoPublica.startsWith('--'))) {
  console.error(USO);
  process.exit(1);
}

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

// A pública vai primeiro: se o arquivo não puder ser criado, a privada não sai.
const textoPublica = paraB64url(publica);
if (arquivoPublica) {
  try {
    writeFileSync(arquivoPublica, `${textoPublica}\n`, { flag: 'wx' });
  } catch (erro) {
    console.error(`Não gravei ${arquivoPublica} (${erro.code ?? erro.message}). Nada foi impresso.`);
    process.exit(1);
  }
  console.error(`VAPID_PUBLICA gravada em ${arquivoPublica}. Ela vai em [vars] no wrangler.toml e no app.`);
} else {
  console.error('VAPID_PUBLICA (vai em [vars] no wrangler.toml e no app, como applicationServerKey):');
  console.error(textoPublica);
}
process.stdout.write(`${JSON.stringify(privada)}\n`);

function paraB64url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}
