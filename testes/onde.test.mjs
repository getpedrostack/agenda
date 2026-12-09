import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// T4 (Onda 3): U16 prévia da anotação e C9 "Onde" e mapa.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
const AGORA = new Date(2026, 11, 8, 10, 0);
const tar = (id, extra = {}) => ({ id, titulo: id, data: HOJE, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const R = (o) => Object.assign({ intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, o);
const base = (o = {}) => Object.assign({ titulo: 'Baile', data: HOJE, hora: '21:00', cat: 'forro', nota: '', fotos: [] }, o);
const semanal = (o = {}) => N.criarSerie(base(o), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
const porId = (lista) => plano(lista).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const lugar = (lista, id) => lista.find((t) => t.id === id).onde;
const temOnde = (t) => Object.prototype.hasOwnProperty.call(t, 'onde');
const juntos = (tr) => tr.map((x) => x.texto).join('');
const links = (texto) => plano(N.trechosDaNota(texto)).filter((x) => x.href).map((x) => x.href);

// ---------- o campo `onde`: normalização e validação ----------
test('normalizarOnde: uma linha, sem espaços nas pontas, até 120 caracteres sem partir um emoji; fora de texto, vazio', () => {
  assert.equal(N.LIMITE_ONDE, 120);
  assert.equal(N.normalizarOnde('  Clube das Pás  '), 'Clube das Pás');
  assert.equal(N.normalizarOnde('Clube\ndas\t\tPás,\r\n  Recife'), 'Clube das Pás, Recife');
  assert.equal(N.normalizarOnde('   \n '), '');
  for (const x of [undefined, null, 7, {}, ['a']]) assert.equal(N.normalizarOnde(x), '');
  assert.equal(N.normalizarOnde('a'.repeat(130)), 'a'.repeat(120));
  // o 120º caractere é a 1ª metade de um emoji: ele sai inteiro
  const comEmoji = 'a'.repeat(119) + '😀' + 'b';
  assert.equal(N.normalizarOnde(comEmoji), 'a'.repeat(119));
  // corta e não deixa espaço na ponta
  assert.equal(N.normalizarOnde('a'.repeat(119) + ' bcd'), 'a'.repeat(119));
});

test('carregar: onde válido fica (normalizado); inválido sai só ele e o compromisso fica; nada vira corrompido', () => {
  const tarefas = [
    tar('ok', { onde: 'Clube das Pás' }),
    tar('pontas', { onde: '  Bar do Zé \n' }),
    tar('cento-vinte', { onde: 'x'.repeat(120) }),
    tar('longo', { onde: 'x'.repeat(121) }),
    tar('numero', { onde: 7 }),
    tar('nulo', { onde: null }),
    tar('vazio', { onde: '' }),
    tar('espacos', { onde: '   ' }),
    tar('objeto', { onde: { rua: 'A' } }),
    tar('sem'),
  ];
  const r = N.carregar(JSON.stringify({ tarefas }));
  assert.equal(r.corrompido, false);
  const ts = r.estado.tarefas;
  assert.equal(ts.length, tarefas.length, 'nenhum compromisso some');
  assert.equal(lugar(ts, 'ok'), 'Clube das Pás');
  assert.equal(lugar(ts, 'pontas'), 'Bar do Zé');
  assert.equal(lugar(ts, 'cento-vinte'), 'x'.repeat(120));
  for (const id of ['longo', 'numero', 'nulo', 'vazio', 'espacos', 'objeto', 'sem']) {
    assert.equal(temOnde(ts.find((t) => t.id === id)), false, id);
  }
  // o resto do compromisso não muda
  const longo = ts.find((t) => t.id === 'longo');
  assert.deepEqual(plano(longo), plano(tar('longo')));
});

test('validarBackup: os mesmos filtros; exportar → validar devolve o onde; v1/v2 sem onde continuam valendo', () => {
  const est = { tarefas: [tar('a', { onde: 'Clube das Pás' }), tar('b', { onde: 99 }), tar('c')], cats: N.CATS_PADRAO };
  const bk = JSON.parse(N.exportar(est, AGORA).conteudo);
  assert.equal(bk.versao, 3);
  assert.equal(bk.tarefas[0].onde, 'Clube das Pás', 'o backup leva o onde');
  const v = N.validarBackup(bk);
  assert.equal(v.ok, true);
  assert.equal(lugar(v.tarefas, 'a'), 'Clube das Pás');
  assert.equal(temOnde(v.tarefas.find((t) => t.id === 'b')), false, 'inválido sai só dele');
  assert.equal(v.tarefas.length, 3);
  for (const versao of [1, 2]) {
    const antigo = { app: 'agenda', versao, tarefas: [tar('x')], cats: N.CATS_PADRAO, fotos: {} };
    if (versao === 1) delete antigo.fotos;
    const w = N.validarBackup(antigo);
    assert.equal(w.ok, true, 'v' + versao);
    assert.equal(temOnde(w.tarefas[0]), false);
  }
  // juntar traz o onde dos que entram
  const j = N.juntar({ tarefas: [tar('aqui')], cats: N.CATS_PADRAO }, v);
  assert.equal(lugar(j.tarefas, 'a'), 'Clube das Pás');
});

test('novaTarefa: o onde entra normalizado; vazio ou só espaços, sem o campo', () => {
  const t = N.novaTarefa({ titulo: 'Baile', data: HOJE, hora: '21:00', cat: 'forro', onde: '  Clube das Pás ' }, AGORA);
  assert.equal(t.onde, 'Clube das Pás');
  for (const onde of [undefined, '', '   ', null]) {
    assert.equal(temOnde(N.novaTarefa({ titulo: 'Baile', data: HOJE, hora: null, cat: 'forro', onde }, AGORA)), false, String(onde));
  }
  assert.equal(N.novaTarefa({ titulo: 'x', data: HOJE, onde: 'y'.repeat(200) }, AGORA).onde.length, 120);
});

// ---------- Duplicar e sugestões ----------
test('copiaPara (Duplicar) copia o onde; sem onde, a cópia não ganha o campo', () => {
  const t = tar('a', { titulo: 'Baile', hora: '21:00', cat: 'forro', onde: 'Clube das Pás', nota: 'levar leque' });
  assert.deepEqual(plano(N.copiaPara(t, '2026-12-15')), { titulo: 'Baile', data: '2026-12-15', hora: '21:00', cat: 'forro', nota: 'levar leque', onde: 'Clube das Pás' });
  assert.equal(temOnde(N.copiaPara(tar('b'), '2026-12-15')), false);
  assert.equal(temOnde(N.copiaPara(tar('c', { onde: '  ' }), '2026-12-15')), false);
});

test('sugerirTitulos: a sugestão leva o onde da original (a mais recente do título); sem onde nela, nada', () => {
  const ts = [
    tar('b1', { titulo: 'Baile', data: '2026-11-28', hora: '21:00', cat: 'forro', onde: 'Casa de Noca', criadoEm: 1 }),
    tar('b2', { titulo: 'Baile', data: '2026-12-05', hora: '21:00', cat: 'forro', onde: 'Clube das Pás', criadoEm: 2 }),
    tar('e1', { titulo: 'Ensaio', data: '2026-12-01', hora: '19:00', cat: 'forro', onde: 'Estúdio', criadoEm: 3 }),
    tar('e2', { titulo: 'Ensaio', data: '2026-12-06', hora: '19:00', cat: 'forro', criadoEm: 4 }),
    tar('d1', { titulo: 'Dentista', data: '2026-12-02', hora: '09:00', cat: 'saude', criadoEm: 5 }),
  ];
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'bai', 3, N.CATS_PADRAO, HOJE)), [{ titulo: 'Baile', cat: 'forro', hora: '21:00', onde: 'Clube das Pás' }]);
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'ens', 3, N.CATS_PADRAO, HOJE)), [{ titulo: 'Ensaio', cat: 'forro', hora: '19:00' }], 'a mais recente não tinha lugar');
  assert.deepEqual(plano(N.sugerirTitulos(ts, 'den', 3, N.CATS_PADRAO, HOJE)), [{ titulo: 'Dentista', cat: 'saude', hora: '09:00' }]);
  // uma série conta uma vez, com o lugar dela
  const serie = N.criarSerie(base({ titulo: 'Pilates', hora: '07:00', cat: 'saude', onde: 'Studio Boa Viagem', data: '2026-12-01' }), R({ freq: 'dia', inicio: '2026-12-01' }), HOJE, AGORA);
  const s = N.sugerirTitulos(serie, 'pil', 3, N.CATS_PADRAO, HOJE);
  assert.deepEqual(plano(s), [{ titulo: 'Pilates', cat: 'saude', hora: '07:00', onde: 'Studio Boa Viagem' }]);
});

// ---------- séries ----------
test('criarSerie e completarSeries: todas as ocorrências levam o onde do modelo; sem onde, nenhuma ganha o campo', () => {
  const s = semanal({ onde: 'Clube das Pás' });
  assert.ok(s.length > 40);
  assert.ok(s.every((t) => t.onde === 'Clube das Pás'));
  const c = N.completarSeries(s, '2027-01-26', new Date(2027, 0, 26, 10));
  assert.ok(c.acrescentadas > 0);
  assert.ok(c.tarefas.every((t) => t.onde === 'Clube das Pás'), 'as geradas depois também');
  assert.ok(semanal().every((t) => !temOnde(t)));
  assert.ok(N.completarSeries(semanal(), '2027-01-26', new Date(2027, 0, 26, 10)).tarefas.every((t) => !temOnde(t)));
});

test('"Este e os próximos" aplica o onde: X e as não soltas de data ≥ D; as de antes e as soltas ficam; Desfazer exato', () => {
  let s = semanal({ onde: 'Clube das Pás' });
  s = N.editarSerie(s, s[5].id, { titulo: 'Baile (só este)' }, 'so', HOJE, AGORA).tarefas; // a 6ª fica solta
  const x = s[3];
  const r = N.editarSerie(s, x.id, { onde: 'Casa de Noca' }, 'proximos', HOJE, AGORA);
  const depois = r.tarefas;
  assert.equal(lugar(depois, x.id), 'Casa de Noca');
  for (const t of depois) {
    if (t.id === s[5].id) assert.equal(t.onde, 'Clube das Pás', 'a solta fica');
    else if (t.data < x.data) assert.equal(t.onde, 'Clube das Pás', 'as de antes ficam');
    else assert.equal(t.onde, 'Casa de Noca', t.id);
  }
  assert.deepEqual(porId(N.desfazerSerie(depois, r.desfazer)), porId(s));
  // o completar segue o lugar novo
  const c = N.completarSeries(depois, '2027-01-26', new Date(2027, 0, 26, 10));
  assert.ok(c.tarefas.filter((t) => t.data > '2027-12-08').every((t) => t.onde === 'Casa de Noca'));
});

test('"Este e os próximos" sem lugar tira o campo de X e das próximas; sem lugar dos dois lados, nada muda', () => {
  const s = semanal({ onde: 'Clube das Pás' });
  const x = s[2];
  for (const vazio of ['', null, '   ']) {
    const r = N.editarSerie(s, x.id, { onde: vazio }, 'proximos', HOJE, AGORA);
    for (const t of r.tarefas) assert.equal(temOnde(t), t.data < x.data, t.id + ' ' + JSON.stringify(vazio));
  }
  // série sem lugar e mudança "sem lugar": nenhuma ocorrência é tocada (nada no registro do Desfazer)
  const sem = semanal();
  const r = N.editarSerie(sem, sem[2].id, { onde: null, titulo: 'Baile' }, 'proximos', HOJE, AGORA);
  assert.deepEqual(plano(r.desfazer.antes.map((a) => a.tarefa.id)), [sem[2].id]);
  assert.ok(r.tarefas.every((t) => !temOnde(t)));
});

test('"Só este": mudar o onde solta a ocorrência; o mesmo lugar (ou vazio de novo) não solta; perguntaSerie pergunta', () => {
  const s = semanal({ onde: 'Clube das Pás' });
  const x = s[1];
  const a = N.editarSerie(s, x.id, { onde: 'Casa de Noca' }, 'so', HOJE, AGORA).tarefas;
  assert.equal(lugar(a, x.id), 'Casa de Noca');
  assert.equal(a.find((t) => t.id === x.id).serie.solta, true);
  assert.ok(a.filter((t) => t.id !== x.id).every((t) => t.onde === 'Clube das Pás'));
  const b = N.editarSerie(s, x.id, { onde: ' Clube das Pás ' }, 'so', HOJE, AGORA).tarefas;
  assert.equal(b.find((t) => t.id === x.id).serie.solta, undefined, 'o mesmo lugar não solta');
  const sem = semanal();
  const c = N.editarSerie(sem, sem[1].id, { onde: '' }, 'so', HOJE, AGORA).tarefas;
  assert.equal(c.find((t) => t.id === sem[1].id).serie.solta, undefined, 'vazio e sem campo são o mesmo');
  assert.equal(temOnde(c.find((t) => t.id === sem[1].id)), false);
  // a folha pergunta "Só este / Este e os próximos" quando o lugar muda
  assert.equal(N.perguntaSerie(x, { onde: 'Casa de Noca' }, false), 'ambos');
  assert.equal(N.perguntaSerie(x, { onde: null }, false), 'ambos');
  assert.equal(N.perguntaSerie(sem[1], { onde: null }, false), null);
  assert.equal(N.perguntaSerie(a.find((t) => t.id === x.id), { onde: 'Outro' }, false), null, 'solta: não pergunta');
});

test('regra nova e avulso que passa a repetir: a série nova leva o onde (o novo, se mudou junto)', () => {
  const s = semanal({ onde: 'Clube das Pás' });
  const x = s[2];
  const quinta = R({ freq: 'semana', dias: [4], inicio: x.data });
  const r = N.editarOcorrencia(s, x.id, { onde: 'Casa de Noca' }, { modo: 'proximos', regra: quinta }, HOJE, AGORA);
  const nova = r.tarefas.filter((t) => t.serie && t.serie.id === r.tarefas.find((y) => y.id === x.id).serie.id);
  assert.ok(nova.length > 40);
  assert.ok(nova.every((t) => t.onde === 'Casa de Noca'));
  assert.ok(r.tarefas.filter((t) => t.data < x.data).every((t) => t.onde === 'Clube das Pás'));
  // avulso com lugar vira série: as geradas copiam
  const av = [tar('avulso', { titulo: 'Pilates', hora: '07:00', cat: 'saude', onde: 'Studio' })];
  const t = N.editarOcorrencia(av, 'avulso', {}, { modo: 'so', regra: R({ freq: 'dia' }) }, HOJE, AGORA).tarefas;
  assert.ok(t.length > 300 && t.every((y) => y.onde === 'Studio'));
  // e o lugar mudado na mesma edição vale para todas
  const t2 = N.editarOcorrencia(av, 'avulso', { onde: 'Academia' }, { modo: 'so', regra: R({ freq: 'dia' }) }, HOJE, AGORA).tarefas;
  assert.ok(t2.every((y) => y.onde === 'Academia'));
});

test('restaurarDaLixeira: a solta com outro lugar (do usuário) continua solta quando o grupo volta exato', () => {
  const diaria = () => N.criarSerie(base({ titulo: 'Remédio', hora: '08:00', cat: 'saude', onde: 'Farmácia' }), R({ freq: 'dia' }), HOJE, AGORA);
  let s = diaria();
  s = N.editarSerie(s, s[3].id, { onde: 'Casa da mãe' }, 'so', HOJE, AGORA).tarefas;
  const quarta = s[3];
  const ap = N.apagarSerie(s.filter((t) => t !== quarta), s[1].id, 'proximos');
  const grupo = plano(ap.removidas).map((t) => Object.assign(t, { apagadoEm: AGORA.getTime() + 1 }));
  const r1 = N.restaurarDaLixeira(ap.tarefas, [Object.assign(plano(quarta), { apagadoEm: AGORA.getTime() })].concat(grupo), [quarta.id]);
  const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, grupo.map((t) => t.id));
  assert.equal(r2.modo, 'exato');
  assert.equal(r2.vivas.find((t) => t.id === quarta.id).serie.solta, true, 'o lugar dela é do usuário');
  assert.deepEqual(porId(r2.vivas), porId(s));
});

// ---------- folha: o que mudou e o que se perderia ----------
test('camposMudados e folhaSuja: o onde conta, normalizado; apagado vira null; espaços não contam', () => {
  const ed = { id: 'a1', titulo: 'Baile', onde: 'Clube das Pás', nota: '', data: HOJE, hora: '21:00', cat: 'forro', feito: false, fotos: [] };
  const com = (m) => Object.assign({}, ed, m);
  assert.deepEqual(plano(N.camposMudados(ed, com({ onde: '  Clube das Pás ' }))), {});
  assert.deepEqual(plano(N.camposMudados(ed, com({ onde: 'Casa de Noca' }))), { onde: 'Casa de Noca' });
  assert.deepEqual(plano(N.camposMudados(ed, com({ onde: '  ' }))), { onde: null });
  const semLugar = com({ onde: undefined });
  assert.deepEqual(plano(N.camposMudados(semLugar, com({ onde: '' }))), {}, 'ausente e vazio são o mesmo');
  assert.deepEqual(plano(N.camposMudados(semLugar, com({ onde: ' Bar ' }))), { onde: 'Bar' });
  assert.equal(N.folhaSuja(ed, com({ onde: 'Outro' })), true);
  assert.equal(N.folhaSuja(ed, com({})), false);
  const novo = { id: null, titulo: '', onde: '', nota: '', data: HOJE, hora: null, cat: 'pessoal', feito: false, fotos: [] };
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { onde: 'Clube das Pás' })), true, 'no novo, o onde é algo escrito');
  assert.equal(N.folhaSuja(novo, Object.assign({}, novo, { onde: '   ' })), false);
  assert.equal(N.folhaSuja(Object.assign({}, novo, { onde: undefined }), Object.assign({}, novo, { onde: undefined })), false);
});

test('aplicarOuDesfazer: tirar o lugar tira o campo; a gravação que falha devolve o lugar', () => {
  const lista = [tar('a', { onde: 'Clube das Pás' })];
  const r = N.aplicarOuDesfazer(lista, { id: 'a', campos: { onde: null } }, () => true);
  assert.equal(r.ok, true);
  assert.equal(temOnde(lista[0]), false);
  const r2 = N.aplicarOuDesfazer(lista, { id: 'a', campos: { onde: 'Bar' } }, () => false);
  assert.equal(r2.ok, false);
  assert.equal(temOnde(lista[0]), false, 'falhou: volta como estava (sem lugar)');
  const lista2 = [tar('b', { onde: 'Clube das Pás' })];
  N.aplicarOuDesfazer(lista2, { id: 'b', campos: { onde: null, titulo: 'X' } }, () => false);
  assert.deepEqual(plano(lista2[0]), plano(tar('b', { onde: 'Clube das Pás' })), 'falhou: o lugar volta');
});

// ---------- U16: prévia da anotação ----------
test('previaNota: a 1ª linha não vazia, numa linha só; sem anotação, vazio', () => {
  assert.equal(N.previaNota('Cliente: Empório Casa Forte.\nLevar 3 sacos'), 'Cliente: Empório Casa Forte.');
  assert.equal(N.previaNota('\n\n   \n  Levar   o\tpandeiro  \nresto'), 'Levar o pandeiro');
  assert.equal(N.previaNota('\r\n\r\nLinha do Windows\r\nOutra'), 'Linha do Windows');
  assert.equal(N.previaNota('\rMac antigo\rOutra'), 'Mac antigo');
  assert.equal(N.previaNota(' \u2028Depois do separador\u2029fim'), 'Depois do separador');
  for (const x of ['', '   ', '\n \n', undefined, null, 5]) assert.equal(N.previaNota(x), '', JSON.stringify(x));
  // linha longa: corta em 140 com reticências (sem partir um emoji)
  const longa = 'a'.repeat(200);
  assert.equal(N.previaNota(longa), 'a'.repeat(139) + '…');
  assert.equal(N.previaNota('a'.repeat(140)), 'a'.repeat(140));
  const emoji = 'a'.repeat(138) + '😀' + 'b'.repeat(10);
  assert.equal(N.previaNota(emoji), 'a'.repeat(138) + '…');
  // um link na 1ª linha vira texto da prévia
  assert.equal(N.previaNota('https://maps.app.goo.gl/AbC123\nportão azul'), 'https://maps.app.goo.gl/AbC123');
});

// ---------- C9: "Abrir no mapa" ----------
test('linkDoOnde: geo:0,0?q= no Android; a busca do Google Maps numa aba nova fora dele; sem lugar, null', () => {
  assert.deepEqual(plano(N.linkDoOnde('Clube das Pás, Recife', true)), { href: 'geo:0,0?q=' + encodeURIComponent('Clube das Pás, Recife'), novaAba: false });
  assert.deepEqual(plano(N.linkDoOnde('Clube das Pás, Recife', false)),
    { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Clube das Pás, Recife'), novaAba: true });
  assert.equal(N.linkDoOnde('  Rua A & B #12 / 3?x=1 ', true).href, 'geo:0,0?q=Rua%20A%20%26%20B%20%2312%20%2F%203%3Fx%3D1');
  for (const x of ['', '   ', undefined, null, 3]) {
    assert.equal(N.linkDoOnde(x, true), null);
    assert.equal(N.linkDoOnde(x, false), null);
  }
  // um par substituto partido (dado de fora) não derruba: vira o caractere de substituição
  const partido = 'Bar ' + String.fromCharCode(0xd83d) + ' do Zé';
  assert.doesNotThrow(() => N.linkDoOnde(partido, true));
  assert.equal(N.linkDoOnde(partido, true).href, 'geo:0,0?q=Bar%20%EF%BF%BD%20do%20Z%C3%A9');
});

// ---------- C9: links de mapa da anotação ----------
test('trechosDaNota: os endereços de mapa do Google e do Waze viram links', () => {
  const bons = [
    'https://maps.google.com/?q=-8.05,-34.9',
    'https://maps.google.com.br/maps?q=Clube',
    'https://maps.google.de/',
    'https://maps.google.co.uk/maps',
    'https://www.google.com/maps/place/Clube+das+P%C3%A1s/@-8.05,-34.9,17z',
    'https://google.com/maps?q=Recife',
    'https://www.google.com.br/maps/dir//Clube',
    'https://google.com.br/maps',
    'https://goo.gl/maps/Ab12Cd34',
    'https://maps.app.goo.gl/AbC12dEf34',
    'https://waze.com/ul?ll=-8.05,-34.9&navigate=yes',
    'https://www.waze.com/ul/h7nqv1',
    'https://www.waze.com/live-map/directions?to=ll.-8.05%2C-34.9',
    'https://www.waze.com/pt-BR/live-map/directions?to=place.ChIJ',
    'https://waze.com/live-map',
  ];
  for (const u of bons) {
    const tr = N.trechosDaNota('Lugar: ' + u + '\nportão azul');
    assert.deepEqual(plano(tr.map((x) => x.texto)), ['Lugar: ', u, '\nportão azul'], u);
    assert.equal(tr[1].href, u, u);
  }
  // esquema e host em maiúsculas: o href sai com o host em minúsculas e o caminho como veio
  const t = N.trechosDaNota('HTTPS://Maps.App.Goo.GL/AbC12');
  assert.equal(t[0].href, 'https://maps.app.goo.gl/AbC12');
  assert.equal(t[0].host, 'maps.app.goo.gl');
  assert.equal(t[0].texto, 'HTTPS://Maps.App.Goo.GL/AbC12');
});

test('trechosDaNota: o resto continua texto (http, outros sites, imitações, usuário, porta, %, só o esquema)', () => {
  const ruins = [
    'http://maps.google.com/?q=x',
    'http://maps.app.goo.gl/AbC',
    'https://evil.com/maps',
    'https://google.com/search?q=maps',
    'https://www.google.com/mapsx',
    'https://www.google.com/',
    'https://mail.google.com/maps',
    'https://goo.gl/AbC123',
    'https://google.evil.com/maps',
    'https://notmaps.google.com/',
    'https://x.maps.google.com/',
    'https://maps.google.evil.com/',
    'https://maps.google.com.evil.com/',
    'https://evilgoogle.com/maps',
    'https://www.google.com.evil/maps',
    'https://maps.google.com@evil.com/',
    'https://evil.com@maps.google.com/',
    'https://user:senha@maps.app.goo.gl/x',
    'https://maps.google.com:8443/',
    'https://maps%2Egoogle%2Ecom/',
    'https://xn--mps-rla.google.com/',
    'https://waze.com/other',
    'https://www.waze.com.evil.com/ul',
    'https://maps.app.goo.gl.evil.com/x',
    'https://',
    'javascript:alert(1)',
    'data:text/html,<b>oi</b>',
    'geo:0,0?q=Recife',
    'maps.app.goo.gl/AbC',
    'www.google.com/maps',
  ];
  for (const u of ruins) {
    const texto = 'Ver ' + u + ' depois';
    assert.deepEqual(links(texto), [], u);
    assert.equal(juntos(N.trechosDaNota(texto)), texto, u);
  }
});

test('trechosDaNota: a pontuação que fecha a frase fica fora; parênteses com par ficam; vários links; o texto se refaz igual', () => {
  const casos = [
    ['Aqui: https://maps.app.goo.gl/AbC12.', 'https://maps.app.goo.gl/AbC12'],
    ['(https://maps.app.goo.gl/AbC12)', 'https://maps.app.goo.gl/AbC12'],
    ['https://maps.app.goo.gl/AbC12, depois', 'https://maps.app.goo.gl/AbC12'],
    ['vai? https://maps.app.goo.gl/AbC12?', 'https://maps.app.goo.gl/AbC12'],
    ['*https://maps.app.goo.gl/AbC12*', 'https://maps.app.goo.gl/AbC12'],
    ['"https://maps.app.goo.gl/AbC12"', 'https://maps.app.goo.gl/AbC12'],
    ['«https://maps.app.goo.gl/AbC12»', 'https://maps.app.goo.gl/AbC12'],
    ['https://www.google.com/maps/place/Clube+(Recife)', 'https://www.google.com/maps/place/Clube+(Recife)'],
    ['(ver https://www.google.com/maps/place/Clube+(Recife))', 'https://www.google.com/maps/place/Clube+(Recife)'],
    ['<https://maps.app.goo.gl/AbC12>', 'https://maps.app.goo.gl/AbC12'],
    ['https://www.google.com/maps/@-8.05,-34.9,17z!', 'https://www.google.com/maps/@-8.05,-34.9,17z'],
  ];
  for (const [texto, href] of casos) {
    assert.deepEqual(links(texto), [href], texto);
    assert.equal(juntos(N.trechosDaNota(texto)), texto, texto);
  }
  const varios = 'Ida: https://maps.app.goo.gl/A1\nVolta: https://waze.com/ul?ll=1,2 e o site https://example.com/maps\nhttp://maps.google.com/x';
  assert.deepEqual(links(varios), ['https://maps.app.goo.gl/A1', 'https://waze.com/ul?ll=1,2']);
  assert.equal(juntos(N.trechosDaNota(varios)), varios);
  // sem link, um trecho só; vazio, nenhum
  assert.deepEqual(plano(N.trechosDaNota('só texto')), [{ texto: 'só texto' }]);
  assert.deepEqual(plano(N.trechosDaNota('')), []);
  assert.deepEqual(plano(N.trechosDaNota(undefined)), []);
  // barra invertida termina o host como no navegador: o link vai para o host de antes dela
  const barra = N.trechosDaNota('https://maps.app.goo.gl\\@evil.com');
  assert.equal(barra[0].host, 'maps.app.goo.gl');
});

test('compartilhar um link de mapa: ele fica na anotação e vira link', () => {
  const r = N.textoRecebido({ title: 'Clube das Pás', text: 'https://maps.app.goo.gl/AbC12dEf34' });
  assert.equal(r.titulo, 'Clube das Pás');
  assert.equal(r.nota, 'https://maps.app.goo.gl/AbC12dEf34');
  assert.deepEqual(links(r.nota), ['https://maps.app.goo.gl/AbC12dEf34']);
  const w = N.textoRecebido({ text: 'Baile sexta 21h\nClube das Pás https://www.google.com/maps/place/Clube/@-8.05,-34.9,17z' });
  assert.equal(w.titulo, 'Baile sexta 21h');
  assert.deepEqual(links(w.nota), ['https://www.google.com/maps/place/Clube/@-8.05,-34.9,17z']);
});
