// Gera o código de convite do servidor de avisos (secret CONVITE). Node 22, sem dependências.
//
// Uso, dentro de servidor/:
//   node gerar-convite.mjs | npx wrangler secret put CONVITE
//
// O código tem 43 caracteres [A-Za-z0-9_-] (32 bytes aleatórios em base64url, 256 bits) e
// sai no stdout, para o pipe. No stderr saem o link de convite, que leva o código ao
// celular, e o código sozinho, para colar em Ajustes › Avisos. Nada é gravado em disco.

const LINK = 'https://getpedrostack.github.io/agenda/#convite=';

const convite = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
if (!/^[A-Za-z0-9_-]{22,64}$/.test(convite)) throw new Error('convite fora do formato');

console.error('Link de convite (abra uma vez em cada celular; o que vem depois do # não chega ao GitHub Pages):');
console.error(`${LINK}${convite}`);
console.error('Ou cole o código em Ajustes › Avisos › "Código de convite":');
console.error(convite);
process.stdout.write(`${convite}\n`);
