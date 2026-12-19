// Abre uma liberação curta no servidor de avisos, para um aparelho do dono se registrar sem digitar código.
// Escreve o JSON da chave "liberacao" do KV. Uso, dentro de servidor/:
//   node liberar-aparelho.mjs [horas] [usos] > liberacao.tmp
//   npx wrangler kv key put liberacao --path liberacao.tmp --binding AVISOS --remote
// Padrão: 24 horas e 1 uso. O servidor só aceita até 7 dias e 5 usos, e apaga a chave no último uso.
const horas = Number(process.argv[2] ?? 24);
const usos = Number(process.argv[3] ?? 1);
if (!(horas > 0 && horas <= 168) || !Number.isInteger(usos) || usos < 1 || usos > 5) {
  console.error('Uso: node liberar-aparelho.mjs [horas, até 168] [usos, de 1 a 5]');
  process.exit(1);
}
process.stdout.write(JSON.stringify({ ate: Date.now() + Math.round(horas * 3600 * 1000), usos }));
