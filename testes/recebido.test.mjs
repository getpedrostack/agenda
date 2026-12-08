import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// C1: texto recebido pelo "Compartilhar" (WhatsApp → Agenda) ou pelo "Colar" da folha nova.
const N = carregarNucleo();
const rec = (r, op) => JSON.parse(JSON.stringify(N.textoRecebido(r, op)));

test('recebido: mensagem do WhatsApp com emojis e várias linhas → 1ª linha no título, o resto na anotação', () => {
  const text = 'Oi Pedro! Baile de forró sexta às 21h 💃🕺\nNo Clube das Pás\n\n\n\nLevar o triângulo 🔺  \n';
  assert.deepEqual(rec({ text }), {
    titulo: 'Oi Pedro! Baile de forró sexta às 21h 💃🕺',
    nota: 'No Clube das Pás\n\nLevar o triângulo 🔺',
    cortou: false,
  });
});
test('recebido: o título passa pela leitura da frase (U1b) como se fosse digitado', () => {
  const r = rec({ text: 'Dentista amanhã às 15h 🦷\nDr. Paulo, sala 3' });
  assert.equal(r.titulo, 'Dentista amanhã às 15h 🦷');
  const f = N.lerFrase(r.titulo, '2026-12-07');
  assert.equal(f.data, '2026-12-08');
  assert.equal(f.hora, '15:00');
  assert.equal(f.tituloLimpo, 'Dentista 🦷');
});
test('recebido: linhas em branco no começo e CRLF; marcas invisíveis de direção saem, o ZWJ dos emojis fica', () => {
  const r = rec({ text: '\r\n  \r\n\u200eTorra lote Catuaí 👨\u200d🍳\r\nquinta 9h\r\n' });
  assert.deepEqual(r, { titulo: 'Torra lote Catuaí 👨\u200d🍳', nota: 'quinta 9h', cortou: false });
});
test('recebido: marcas de formatação do WhatsApp saem do título (não da anotação)', () => {
  assert.equal(rec({ text: '*Dentista* _sexta_ ~15h~ 16h' }).titulo, 'Dentista sexta 15h 16h');
  assert.equal(rec({ text: 'Torra *lote 12*, café_especial e 2*3' }).titulo, 'Torra lote 12, café_especial e 2*3');
  assert.equal(rec({ text: 'Ensaio\n*levar* zabumba' }).nota, '*levar* zabumba');
});
test('recebido: cópia de mensagens do WhatsApp — carimbo sai; no título sai também o autor', () => {
  const text = '[14:32, 07/12/2026] Maria: Torra do lote Catuaí quinta 9h\n[14:33, 07/12/2026] Maria: não esquece o saco de juta 😅';
  assert.deepEqual(rec({ text }), { titulo: 'Torra do lote Catuaí quinta 9h', nota: 'Maria: não esquece o saco de juta 😅', cortou: false });
  // formato do iPhone e com AM/PM
  assert.equal(rec({ text: '[07/12/26 14:32:05] +55 81 99999-0000: Ensaio amanhã' }).titulo, 'Ensaio amanhã');
  assert.equal(rec({ text: '[7/12/26, 2:32 PM] João: Baile sábado' }).titulo, 'Baile sábado');
  // o carimbo não seria lido como dia e hora
  assert.equal(N.lerFrase(rec({ text }).titulo, '2026-12-07').hora, '09:00');
  // colchetes que não são carimbo ficam
  assert.equal(rec({ text: '[Forró] Ensaio geral' }).titulo, '[Forró] Ensaio geral');
  // outros formatos completos do carimbo (data antes da hora com vírgula, ano com 4 dígitos, a.m./p.m., espaço fino)
  assert.equal(rec({ text: '[07/12/2026, 14:32:05] Maria: Torra' }).titulo, 'Torra');
  assert.equal(rec({ text: '[2:32 p.m., 7/12/2026] Maria: Torra' }).titulo, 'Torra');
  assert.equal(rec({ text: '[12/7/26, 2:32:05\u202fPM] Maria: Torra' }).titulo, 'Torra');
});
test('recebido: "[dd/mm]" e "[hh:mm]" no começo da linha não são carimbo — nada some, e a frase lê a data e a hora', () => {
  assert.deepEqual(rec({ text: '[15/12] Ensaio: levar pandeiro' }), { titulo: '[15/12] Ensaio: levar pandeiro', nota: '', cortou: false });
  const f = N.lerFrase(rec({ text: '[15/12] Ensaio' }).titulo, '2026-12-07');
  assert.equal(f.data, '2026-12-15');
  assert.equal(f.tituloLimpo, 'Ensaio'); // o colchete que ficou vazio sai, como o parêntese
  assert.equal(N.lerFrase('Show [sexta, 21h] no Pátio', '2026-12-07').tituloLimpo, 'Show no Pátio');
  assert.equal(N.lerFrase('[Forró] Ensaio sexta', '2026-12-07').tituloLimpo, '[Forró] Ensaio');
  assert.deepEqual(rec({ text: '[20:30] Show no Pátio' }), { titulo: '[20:30] Show no Pátio', nota: '', cortou: false });
  assert.equal(N.lerFrase(rec({ text: '[20:30] Show no Pátio' }).titulo, '2026-12-07').hora, '20:30');
  assert.deepEqual(rec({ text: 'Agenda do mês\n[15/12] ensaio\n[22/12] show' }),
    { titulo: 'Agenda do mês', nota: '[15/12] ensaio\n[22/12] show', cortou: false });
  // só a data com ano, ou só a hora com segundos: também não são carimbo
  assert.equal(rec({ text: '[15/12/2026] Ensaio: levar pandeiro' }).titulo, '[15/12/2026] Ensaio: levar pandeiro');
  assert.equal(rec({ text: '[20:30:00] Show: Trio' }).titulo, '[20:30:00] Show: Trio');
  // o autor só sai depois de um carimbo completo
  assert.equal(rec({ text: 'Ensaio: levar pandeiro' }).titulo, 'Ensaio: levar pandeiro');
});
test('recebido: só um link → título vazio e o link na anotação; com title, o title vira o título', () => {
  assert.deepEqual(rec({ text: 'https://maps.app.goo.gl/AbC123' }), { titulo: '', nota: 'https://maps.app.goo.gl/AbC123', cortou: false });
  assert.deepEqual(rec({ title: 'Clube das Pás - Google Maps', text: 'https://maps.app.goo.gl/AbC123' }),
    { titulo: 'Clube das Pás - Google Maps', nota: 'https://maps.app.goo.gl/AbC123', cortou: false });
  assert.deepEqual(rec({ title: 'Página', url: 'https://ex.com/a' }), { titulo: 'Página', nota: 'https://ex.com/a', cortou: false });
  // link antes do texto: a 1ª linha que não é só link é o título; o link fica na anotação
  assert.deepEqual(rec({ text: 'https://ex.com/x\nVer o forno novo sábado' }), { titulo: 'Ver o forno novo sábado', nota: 'https://ex.com/x', cortou: false });
});
test('recebido: title com texto vazio vira o título; title junto com texto abre a anotação (se não estiver no texto)', () => {
  assert.deepEqual(rec({ title: '  Reunião\n da torrefação ', text: '' }), { titulo: 'Reunião da torrefação', nota: '', cortou: false });
  assert.deepEqual(rec({ title: 'Assunto: forno', text: 'Trocar resistência\nligar pro técnico' }),
    { titulo: 'Trocar resistência', nota: 'Assunto: forno\nligar pro técnico', cortou: false });
  assert.equal(rec({ title: 'Dentista', text: 'Dentista amanhã' }).nota, '');
});
test('recebido: a url vai para o fim da anotação, a menos que já esteja no texto', () => {
  assert.deepEqual(rec({ text: 'Show do Trio\nno Pátio', url: 'https://ex.com/show' }),
    { titulo: 'Show do Trio', nota: 'no Pátio\nhttps://ex.com/show', cortou: false });
  assert.deepEqual(rec({ text: 'Show do Trio https://ex.com/show', url: 'https://ex.com/show' }),
    { titulo: 'Show do Trio https://ex.com/show', nota: '', cortou: false });
});
test('recebido: texto enorme → anotação cortada em 500 com cortou; sem partir emoji', () => {
  const corpo = 'linha de texto comprida '.repeat(200);
  const r = rec({ text: 'Torra grande\n' + corpo });
  assert.equal(r.titulo, 'Torra grande');
  assert.equal(r.cortou, true);
  assert.ok(r.nota.length <= N.LIMITE_NOTA);
  assert.ok(r.nota.length >= N.LIMITE_NOTA - 30);
  assert.ok(corpo.startsWith(r.nota));
  // o 500º caractere cai no meio de um emoji: ele sai inteiro
  const emojis = rec({ text: 'T\n' + 'a'.repeat(499) + '😀😀' });
  assert.equal(emojis.cortou, true);
  assert.equal(emojis.nota, 'a'.repeat(499));
  assert.ok(!/[\ud800-\udbff]$/.test(emojis.nota));
  // exatamente 500: não corta
  assert.equal(rec({ text: 'T\n' + 'b'.repeat(500) }).cortou, false);
});
test('recebido: 1ª linha acima do limite → título cortado numa palavra com "…"; a linha inteira abre a anotação', () => {
  const linha = 'Combinar com o pessoal do forró a viagem para Caruaru no São João, levando zabumba, triângulo e sanfona, saindo cedinho na sexta';
  assert.ok(linha.length > N.LIMITE_TITULO_RECEBIDO);
  const r = rec({ text: linha + '\nlevar rede' });
  assert.ok(r.titulo.length <= N.LIMITE_TITULO_RECEBIDO);
  assert.ok(r.titulo.endsWith('…'));
  assert.ok(linha.startsWith(r.titulo.slice(0, -1)));
  assert.ok(!/\s…$/.test(r.titulo));
  assert.equal(r.nota, linha + '\nlevar rede');
});
test('recebido: vazio ou inválido → tudo vazio', () => {
  assert.deepEqual(rec({}), { titulo: '', nota: '', cortou: false });
  assert.deepEqual(rec(null), { titulo: '', nota: '', cortou: false });
  assert.deepEqual(rec({ text: ' \n\n \u200e ', title: '', url: '' }), { titulo: '', nota: '', cortou: false });
  assert.deepEqual(rec({ text: 42, title: {}, url: [] }), { titulo: '', nota: '', cortou: false });
});
test('colar: com o título já escrito, tudo vai para a anotação, depois da que já existe', () => {
  assert.deepEqual(rec({ text: 'Dentista amanhã\nsala 3' }, { semTitulo: true }), { titulo: '', nota: 'Dentista amanhã\nsala 3', cortou: false });
  assert.deepEqual(rec({ text: 'Dentista amanhã\nsala 3' }, { semTitulo: true, notaAntes: 'levar exames  \n' }),
    { titulo: '', nota: 'levar exames\nDentista amanhã\nsala 3', cortou: false });
  // título vazio e anotação já escrita: 1ª linha no título, o resto depois da anotação
  assert.deepEqual(rec({ text: 'Dentista\nsala 3' }, { notaAntes: 'levar exames' }), { titulo: 'Dentista', nota: 'levar exames\nsala 3', cortou: false });
  // nada novo para a anotação: ela fica exatamente como estava
  assert.deepEqual(rec({ text: 'Dentista' }, { notaAntes: '  minha nota ' }), { titulo: 'Dentista', nota: '  minha nota ', cortou: false });
  // a soma passa de 500: corta e avisa
  const r = rec({ text: 'x'.repeat(300) }, { semTitulo: true, notaAntes: 'y'.repeat(300) });
  assert.equal(r.cortou, true);
  assert.equal(r.nota, 'y'.repeat(300) + '\n' + 'x'.repeat(199));
});
