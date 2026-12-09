import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// C10: lixeira "Apagados" (30 dias).
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
const AGORA = new Date(2026, 11, 8, 10, 0);
const AG = AGORA.getTime();
const DIA = 86400000;
const tar = (id, extra = {}) => ({ id, titulo: id, data: HOJE, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const R = (o) => Object.assign({ intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, o);
const base = (o = {}) => Object.assign({ titulo: 'Remédio', data: HOJE, hora: '08:00', cat: 'saude', nota: '', fotos: [] }, o);
const porId = (lista) => plano(lista).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const naLixeira = (lista, quando) => plano(lista).map((t) => Object.assign(t, { apagadoEm: quando }));
const semDuplicatas = (lista) => {
  assert.equal(new Set(lista.map((t) => t.id)).size, lista.length, 'ids repetidos');
  const chaves = lista.filter((t) => t.serie).map((t) => t.serie.id + '#' + t.serie.indice);
  assert.equal(new Set(chaves).size, chaves.length, 'série+índice repetidos');
};
const diaria = () => N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
// Série feita de um compromisso que já existia (a folha: Editar → Repete): a 1ª fica com o id dele, e não "<série>-0".
const tornada = (regra, id = 'avulso1') =>
  N.editarOcorrencia([tar(id, { titulo: 'Remédio', hora: '08:00', cat: 'saude' })], id, {}, { modo: 'so', regra }, HOJE, AGORA).tarefas;
const daSerie = (lista, sid) => lista.filter((t) => t.serie && t.serie.id === sid);
const UM_MES = ['2027-01-08', new Date(2027, 0, 8, 10)];
const DOIS_MESES = ['2027-02-08', new Date(2027, 1, 8, 10)];
// Como a tela: a operação que encerra a série ("Não repete mais", regra nova, o Desfazer da série nova) corta também a
// regra das dela que estão na lixeira (Nucleo.cortarLixeira com o `corte` que ela devolve).
const comCorte = (lixo, res) => N.cortarLixeira(lixo, res.corte).lixeira;

// ---------- dados ----------
test('apagadoEm válido fica no carregar e no validarBackup; inválido sai só dele e o compromisso fica, fora da lixeira', () => {
  const ruins = ['ontem', -1, 0, 1.5, null, true, {}, [], 9e15, '1765190000000'];
  const lista = [tar('ok', { apagadoEm: AG - DIA }), ...ruins.map((v, i) => tar('r' + i, { apagadoEm: v })), tar('vivo')];
  const r = N.carregar(JSON.stringify({ tarefas: lista }));
  assert.equal(r.corrompido, false);
  assert.equal(r.estado.tarefas.length, lista.length);
  assert.equal(r.estado.tarefas[0].apagadoEm, AG - DIA);
  for (let i = 0; i < ruins.length; i++) {
    const t = r.estado.tarefas[i + 1];
    assert.equal(t.id, 'r' + i);
    assert.equal('apagadoEm' in t, false, JSON.stringify(ruins[i]));
  }
  assert.equal(N.naLixeira(r.estado.tarefas[0]), true);
  assert.equal(r.estado.tarefas.slice(1).some((t) => N.naLixeira(t)), false);
  // backup v3 (e v2): o mesmo filtro; a lixeira entra com o apagadoEm
  for (const versao of [2, 3]) {
    const b = N.validarBackup({ app: 'agenda', versao, tarefas: lista, fotos: {} });
    assert.equal(b.ok, true);
    assert.equal(b.tarefas[0].apagadoEm, AG - DIA);
    assert.equal(b.tarefas.filter((t) => 'apagadoEm' in t).length, 1);
  }
  // um problema em outro campo continua derrubando como antes
  assert.equal(N.carregar(JSON.stringify({ tarefas: [tar('x', { apagadoEm: AG, data: '8/12/2026' })] })).corrompido, true);
});

test('separarLixeira: vivas e lixeira, cada uma na ordem em que vieram; nada some', () => {
  const lista = [tar('a'), tar('b', { apagadoEm: AG }), tar('c'), tar('d', { apagadoEm: AG - 5 }), tar('e', { apagadoEm: 'x' })];
  const { vivas, lixeira } = N.separarLixeira(lista);
  assert.deepEqual(plano(vivas.map((t) => t.id)), ['a', 'c', 'e']);
  assert.deepEqual(plano(lixeira.map((t) => t.id)), ['b', 'd']);
  assert.equal(vivas.length + lixeira.length, lista.length);
  assert.deepEqual(plano(N.separarLixeira([])), { vivas: [], lixeira: [] });
});

test('semCampo: cópia rasa sem o campo, na mesma ordem, sem mexer no original', () => {
  const t = tar('a', { apagadoEm: AG, nota: 'x' });
  const c = N.semCampo(t, 'apagadoEm');
  assert.deepEqual(Object.keys(c), Object.keys(t).filter((k) => k !== 'apagadoEm'));
  assert.equal(t.apagadoEm, AG, 'o original fica como estava');
  assert.notEqual(c, t);
  assert.deepEqual(plano(N.semCampo(t, 'naoExiste')), plano(t));
});

test('a lixeira fica fora das horas frequentes e das sugestões da rotina, mesmo na lista inteira', () => {
  const vivas = [tar('v1', { titulo: 'Ensaio', hora: '19:00', data: '2026-12-01' })];
  const lixo = [];
  for (let i = 0; i < 4; i++) lixo.push(tar('l' + i, { titulo: 'Dentista', hora: '06:30', data: '2026-12-0' + (i + 2), apagadoEm: AG }));
  const horas = N.horasFrequentes(vivas.concat(lixo), HOJE, 3);
  assert.equal(horas.includes('06:30'), false, 'hora só da lixeira não vira chip');
  assert.deepEqual(plano(horas), plano(N.horasFrequentes(vivas, HOJE, 3)));
  assert.deepEqual(plano(N.sugerirTitulos(vivas.concat(lixo), 'den', 3, N.CATS_PADRAO, HOJE)), []);
  assert.equal(N.sugerirTitulos(vivas.concat(lixo), 'ens', 3, N.CATS_PADRAO, HOJE).length, 1);
  // o título igual a um da lixeira não esconde as sugestões das vivas
  assert.equal(N.sugerirTitulos(vivas.concat([tar('x', { titulo: 'En', apagadoEm: AG })]), 'en', 3, N.CATS_PADRAO, HOJE).length, 1);
});

test('completarSeries nunca recria um id da lixeira (na lista inteira ou em idsFora); série inteira na lixeira não cresce', () => {
  // sem `ate` (dado de fora): conta como gerado até a maior data das vivas; a última na lixeira voltaria sem o id
  const s = diaria().map((t) => { const y = plano(t); delete y.serie.ate; return y; });
  const ultima = s[s.length - 1];
  const vivas = s.slice(0, -1);
  const lixo = naLixeira([ultima], AG);
  const semId = N.completarSeries(vivas, HOJE, AGORA);
  assert.ok(semId.tarefas.some((t) => t.id === ultima.id), 'controle: sem o id ela voltaria');
  const comIds = N.completarSeries(vivas, HOJE, AGORA, [ultima.id]);
  assert.equal(comIds.tarefas.some((t) => t.id === ultima.id), false);
  const inteira = N.completarSeries(vivas.concat(lixo), HOJE, AGORA);
  assert.equal(inteira.tarefas.filter((t) => t.id === ultima.id).length, 1);
  assert.equal(inteira.tarefas.find((t) => t.id === ultima.id).apagadoEm, AG);
  // a série inteira na lixeira: um mês depois não cresce (viva, cresceria)
  const toda = naLixeira(diaria(), AG);
  const depois = '2027-01-08';
  assert.equal(N.completarSeries(toda, depois, new Date(2027, 0, 8, 10)).acrescentadas, 0);
  assert.ok(N.completarSeries(diaria(), depois, new Date(2027, 0, 8, 10)).acrescentadas > 0);
});

test('juntar: id na lixeira daqui existe; série inteira na lixeira não volta; a lixeira do backup entra na lixeira', () => {
  const s = diaria();
  const aqui = { tarefas: [tar('a'), tar('x', { apagadoEm: AG })].concat(naLixeira(s, AG)), cats: N.CATS_PADRAO };
  // o backup é de antes de apagar: x e a série vivos, e a série foi gerada mais longe (outra data de hoje)
  const sMais = N.completarSeries(diaria(), '2027-02-08', new Date(2027, 1, 8, 10)).tarefas;
  const backup = { tarefas: [tar('a'), tar('x'), tar('novo'), tar('y', { apagadoEm: AG - 3 * DIA })].concat(plano(sMais)), cats: N.CATS_PADRAO };
  const j = N.juntar(aqui, backup);
  const ids = j.tarefas.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'sem id repetido');
  assert.equal(j.tarefas.find((t) => t.id === 'x').apagadoEm, AG, 'x continua na lixeira');
  assert.ok(j.tarefas.some((t) => t.id === 'novo' && !('apagadoEm' in t)));
  assert.equal(j.tarefas.find((t) => t.id === 'y').apagadoEm, AG - 3 * DIA, 'a lixeira do backup entra na lixeira');
  const sid = s[0].serie.id;
  assert.equal(j.tarefas.filter((t) => t.serie && t.serie.id === sid && !N.naLixeira(t)).length, 0, 'nenhuma da série volta viva');
  assert.equal(j.tarefas.filter((t) => t.serie && t.serie.id === sid).length, s.length);
});

test('backup: exportar → validar → separar leva a lixeira com o apagadoEm e as fotos dela', () => {
  const vivas = [tar('a', { fotos: ['fa'] }), tar('b')];
  const lixo = [tar('c', { fotos: ['fc'], apagadoEm: AG - 2 * DIA }), tar('d', { apagadoEm: AG })];
  const lista = vivas.concat(lixo);
  const fotos = { fa: 'data:image/jpeg;base64,AAAA', fc: 'data:image/jpeg;base64,BBBB' };
  assert.deepEqual(plano(N.idsFotos(lista)).sort(), ['fa', 'fc']);
  const { conteudo } = N.exportar({ tarefas: lista, cats: N.CATS_PADRAO }, AGORA, fotos);
  const v = N.validarBackup(JSON.parse(conteudo));
  assert.equal(v.ok, true);
  assert.deepEqual(Object.keys(v.fotos).sort(), ['fa', 'fc']);
  const sep = N.separarLixeira(v.tarefas);
  assert.deepEqual(plano(sep.vivas), plano(vivas));
  assert.deepEqual(plano(sep.lixeira), plano(lixo));
  // Juntar num aparelho vazio: a lixeira continua lixeira
  const j = N.juntar({ tarefas: [], cats: N.CATS_PADRAO }, v);
  assert.deepEqual(plano(N.separarLixeira(j.tarefas).lixeira.map((t) => [t.id, t.apagadoEm])), [['c', AG - 2 * DIA], ['d', AG]]);
});

test('juntar: da lixeira do backup, a ocorrência de uma série cortada aqui entra na lixeira (sem o corte das vivas)', () => {
  // aqui: "Apagar · Este e os próximos" desde a 6ª, e o grupo já saiu de vez (30 dias); lá: as mesmas, na lixeira
  const s = diaria();
  const ap = N.apagarSerie(s, s[5].id, 'proximos');
  const aqui = { tarefas: plano(ap.tarefas), cats: N.CATS_PADRAO };
  const lixoLa = naLixeira(ap.removidas.slice(0, 3), AG - 5 * DIA);
  const j = N.juntar(aqui, { tarefas: plano(s.slice(0, 5)).concat(lixoLa), cats: N.CATS_PADRAO });
  const sep = N.separarLixeira(j.tarefas);
  assert.equal(sep.vivas.length, 5, 'nada volta vivo depois do corte');
  assert.deepEqual(plano(sep.lixeira.map((t) => t.id)), lixoLa.map((t) => t.id));
  assert.deepEqual(plano(sep.lixeira[0].serie.regra), plano(s[0].serie.regra), 'a da lixeira fica como estava (sem o corte)');
});

test('juntar: série refeita aqui desde a 1ª, que está na lixeira do backup: a série antiga não volta viva; a da lixeira do backup entra com o corte da véspera de X (o fim da série chega à lixeira)', () => {
  // aqui: "Este e os próximos" com regra nova desde a 1ª (ela segue, com o id dela, na série nova); a antiga acabou
  for (const tipo of ['criarSerie', 'tornarSerie']) {
    const s = tipo === 'criarSerie' ? diaria() : tornada(R({ freq: 'dia' }));
    const ed = N.editarSerie(s, s[0].id, { regra: R({ freq: 'diasUteis' }) }, 'proximos', HOJE, AGORA);
    const aqui = { tarefas: plano(ed.tarefas), cats: N.CATS_PADRAO };
    assert.ok(aqui.tarefas.every((t) => t.serie.id !== s[0].serie.id));
    // o backup é de antes, com a 1ª e a 3ª na lixeira de lá
    const bk = plano(s);
    bk[0].apagadoEm = AG - DIA;
    bk[2].apagadoEm = AG - DIA;
    const j = N.juntar(aqui, { tarefas: bk, cats: N.CATS_PADRAO });
    const antigas = j.tarefas.filter((t) => t.serie && t.serie.id === s[0].serie.id);
    assert.equal(antigas.filter((t) => !N.naLixeira(t)).length, 0, 'a série antiga não volta viva ao lado da nova');
    assert.deepEqual(plano(antigas.map((t) => t.id)), [s[2].id], 'só a 3ª, da lixeira de lá, entra (na lixeira)');
    assert.deepEqual(plano(antigas[0].serie.regra), Object.assign(plano(s[2].serie.regra), { fim: { tipo: 'data', data: '2026-12-07' } }), 'termina na véspera de X: ' + tipo);
    semDuplicatas(N.separarLixeira(j.tarefas).vivas);
    // o Restaurar a devolve à parte, e a série antiga não volta a crescer (na série de um compromisso que já existia,
    // nada mais mostraria que ela acabou)
    const { vivas, lixeira } = N.separarLixeira(j.tarefas);
    const r = N.restaurarDaLixeira(vivas, lixeira, [s[2].id]);
    assert.equal(r.modo, 'soltas', tipo);
    assert.equal(N.completarSeries(r.vivas, ...UM_MES).tarefas.filter((t) => t.serie && t.serie.id === s[0].serie.id).length, 1, tipo);
  }
});

// ---------- limpeza ----------
test('paraLimpar: só o que passou de 30 dias; 30 dias exatos fica; protegidos e inválidos ficam', () => {
  const T30 = 30 * DIA;
  const lixo = [
    tar('velho', { apagadoEm: AG - T30 - 1 }),
    tar('exato', { apagadoEm: AG - T30 }),
    tar('novo', { apagadoEm: AG - DIA }),
    tar('muito', { apagadoEm: AG - 90 * DIA }),
    tar('prot', { apagadoEm: AG - 40 * DIA }),
    tar('vivo'),
    tar('futuro', { apagadoEm: AG + 5 * DIA }),
  ];
  assert.equal(N.PRAZO_LIXEIRA_DIAS, 30);
  assert.deepEqual(plano(N.paraLimpar(lixo, AG, ['prot'])), ['velho', 'muito']);
  assert.deepEqual(plano(N.paraLimpar(lixo, AG, new Set(['prot', 'velho']))), ['muito']);
  assert.deepEqual(plano(N.paraLimpar(lixo, AG)), ['velho', 'muito', 'prot']);
  assert.deepEqual(plano(N.paraLimpar([], AG)), []);
  // um ms depois, o "exato" também passa do prazo
  assert.ok(N.paraLimpar(lixo, AG + 1).includes('exato'));
});

test('idsFotos da lista inteira: as fotos da lixeira ficam em uso; ao tirar de vez, só sai a que ninguém mais usa', () => {
  const lista = [tar('v', { fotos: ['f2'] }), tar('a', { fotos: ['f1', 'f2'], apagadoEm: AG - 40 * DIA }),
    tar('l', { fotos: ['f3'], apagadoEm: AG }), tar('b', { fotos: ['f3', 'f4'], apagadoEm: AG - 40 * DIA })];
  const { vivas, lixeira } = N.separarLixeira(lista);
  assert.deepEqual(plano(N.idsFotos(vivas.concat(lixeira))).sort(), ['f1', 'f2', 'f3', 'f4'], 'em uso: as das vivas e as da lixeira');
  assert.deepEqual(plano(N.idsFotos(vivas)), ['f2'], 'só as vivas deixariam as da lixeira órfãs');
  // a limpeza tira a e b (mais de 30 dias); das fotos deles, só sai a que nenhum outro (vivo ou na lixeira) usa
  const sai = new Set(N.paraLimpar(lixeira, AG));
  const ficam = new Set(N.idsFotos(vivas.concat(lixeira.filter((t) => !sai.has(t.id)))));
  const saem = plano(N.idsFotos(lixeira.filter((t) => sai.has(t.id)))).filter((id) => !ficam.has(id));
  assert.deepEqual([...sai].sort(), ['a', 'b']);
  assert.deepEqual(saem.sort(), ['f1', 'f4']);
});

// ---------- lista ----------
test('entradasLixeira: uma por apagar, o grupo da série junto, do apagado mais recente ao mais antigo', () => {
  const s = diaria();
  const grupo = naLixeira(N.apagarSerie(s, s[4].id, 'proximos').removidas, AG - DIA);
  const lixo = [
    tar('dentista', { titulo: 'Dentista', data: '2026-12-15', hora: '15:00', apagadoEm: AG - 3 * DIA }),
    ...grupo,
    tar('torra', { titulo: 'Torra', data: '2026-12-01', apagadoEm: AG }),
    naLixeira([s[1]], AG - 2 * DIA)[0], // só este, de outra vez: entrada à parte
    tar('vivo'),
  ];
  const es = N.entradasLixeira(lixo);
  assert.deepEqual(plano(es.map((e) => [e.titulo, e.n, e.data])), [['Torra', 1, '2026-12-01'], ['Remédio', grupo.length, '2026-12-12'], ['Remédio', 1, '2026-12-09'], ['Dentista', 1, '2026-12-15']]);
  assert.equal(es[1].serie, true);
  assert.equal(es[3].serie, false);
  assert.deepEqual(plano(es[1].ids).sort(), grupo.map((t) => t.id).sort());
  assert.equal(es[1].hora, '08:00');
  assert.equal(new Set(es.map((e) => e.chave)).size, es.length);
  assert.deepEqual(plano(N.entradasLixeira([tar('v')])), []);
});

test('textosEntrada: data original, grupo, "apagado hoje / há N dias" e "some em N dias"', () => {
  const e = (o) => Object.assign({ n: 1, titulo: 'X', data: '2026-12-15', hora: '15:00', apagadoEm: AG }, o);
  assert.deepEqual(plano(N.textosEntrada(e(), HOJE)), { quando: 'ter 15/12 · 15:00', prazo: 'apagado hoje · some em 30 dias' });
  assert.equal(N.textosEntrada(e({ hora: null }), HOJE).quando, 'ter 15/12');
  assert.equal(N.textosEntrada(e({ data: '2025-12-12' }), HOJE).quando, 'sex 12/12/2025 · 15:00');
  assert.equal(N.textosEntrada(e({ n: 300, data: '2026-12-12' }), HOJE).quando, '300 ocorrências · desde 12/12');
  const prazo = (dias, h = 10) => N.textosEntrada(e({ apagadoEm: new Date(2026, 11, 8 - dias, h, 0).getTime() }), HOJE).prazo;
  assert.equal(prazo(1, 23), 'apagado ontem · some em 29 dias');
  assert.equal(prazo(3), 'apagado há 3 dias · some em 27 dias');
  assert.equal(prazo(29), 'apagado há 29 dias · some amanhã');
  assert.equal(prazo(30), 'apagado há 30 dias · some hoje');
  assert.equal(prazo(0, 0), 'apagado hoje · some em 30 dias');
  assert.equal(prazo(-2), 'apagado hoje · some em 30 dias', 'relógio adiantado: conta como hoje');
});

test('textoContagem e textoRestaurado', () => {
  assert.equal(N.textoContagem(120, 3), '120 compromissos (+ 3 na lixeira)');
  assert.equal(N.textoContagem(1), '1 compromisso');
  assert.equal(N.textoContagem(0, 0), '0 compromissos');
  assert.equal(N.textoContagem(3, 1, true), '3 compromissos adicionados (+ 1 na lixeira)');
  assert.equal(N.textoContagem(1, 0, true), '1 compromisso adicionado');
  assert.equal(N.textoRestaurado([tar('a', { data: '2026-12-15' })], 'exato', HOJE), 'Restaurado para ter 15 dez');
  assert.equal(N.textoRestaurado([tar('a', { data: '2026-12-11' })], 'exato', HOJE), 'Restaurado para sex 11');
  assert.equal(N.textoRestaurado([tar('a', { data: '2026-12-07' })], 'exato', HOJE), 'Restaurado para ontem');
  assert.equal(N.textoRestaurado([tar('b', { data: '2026-12-13' }), tar('a', { data: '2026-12-12' })], 'exato', HOJE), '2 restaurados desde sáb 12');
  assert.equal(N.textoRestaurado([tar('a', { data: '2026-12-12' })], 'soltas', HOJE), 'Restaurado para sáb 12, à parte da série');
  assert.equal(N.textoRestaurado([tar('a'), tar('b')], 'avulsas', HOJE), '2 restaurados desde hoje, à parte da série');
  assert.equal(N.textoRestaurado([], 'exato', HOJE), '');
});

// ---------- restaurar ----------
test('restaurarDaLixeira: avulso volta igual, sem o apagadoEm; passado e em aberto volta a ser atrasado; não muta', () => {
  const vivas = [tar('a')];
  const lixo = [tar('p', { data: '2026-12-03', nota: 'levar exame', fotos: ['f1'], apagadoEm: AG }), tar('q', { apagadoEm: AG - 1 })];
  const antes = plano({ vivas, lixo });
  const r = N.restaurarDaLixeira(vivas, lixo, ['p']);
  assert.deepEqual(plano({ vivas, lixo }), antes, 'as listas de entrada não mudam');
  assert.equal(r.modo, 'exato');
  assert.deepEqual(plano(r.vivas.map((t) => t.id)), ['a', 'p']);
  assert.deepEqual(plano(r.lixeira.map((t) => t.id)), ['q']);
  const p = r.vivas[1];
  const esperado = plano(lixo[0]);
  delete esperado.apagadoEm;
  assert.deepEqual(plano(p), esperado, 'volta como era (anotação e fotos incluídas), só sem o apagadoEm');
  assert.equal(N.ehAtrasado(p, HOJE), true);
  assert.equal(N.separarAtrasados(r.vivas, HOJE).atrasados[0].id, 'p');
  // id que não está na lixeira: nada muda (as mesmas listas)
  const nada = N.restaurarDaLixeira(vivas, lixo, ['a', 'zzz']);
  assert.equal(nada.vivas, vivas);
  assert.equal(nada.lixeira, lixo);
  assert.deepEqual(plano(nada.restaurados), []);
});

test('restaurarDaLixeira: "Apagar · Este e os próximos" volta exatamente, com o fim da regra das anteriores; a série volta a crescer', () => {
  for (const regra of [R({ freq: 'dia' }), R({ freq: 'semana', dias: [2, 4] }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 40 } }), R({ freq: 'dia', fim: { tipo: 'data', data: '2027-03-01' } })]) {
    const s = N.criarSerie(base(), regra, HOJE, AGORA);
    const k = 5;
    const res = N.apagarSerie(s, s[k].id, 'proximos');
    const lixo = naLixeira(res.removidas, AG);
    assert.ok(res.tarefas.length === k && res.tarefas.every((t) => JSON.stringify(t.serie.regra) !== JSON.stringify(s[0].serie.regra)), 'as anteriores foram cortadas');
    const r = N.restaurarDaLixeira(res.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato', JSON.stringify(regra));
    assert.deepEqual(porId(r.vivas), porId(s), 'volta exatamente ao que era: ' + JSON.stringify(regra));
    assert.deepEqual(plano(r.lixeira), []);
    semDuplicatas(r.vivas);
  }
  // a série diária restaurada volta a crescer com o completar (na lixeira, não crescia)
  const s = diaria();
  const res = N.apagarSerie(s, s[3].id, 'proximos');
  const lixo = naLixeira(res.removidas, AG);
  const depois = new Date(2027, 0, 8, 10);
  assert.equal(N.completarSeries(res.tarefas, '2027-01-08', depois, lixo.map((t) => t.id)).acrescentadas, 0);
  const r = N.restaurarDaLixeira(res.tarefas, lixo, lixo.map((t) => t.id));
  const c = N.completarSeries(r.vivas, '2027-01-08', depois);
  assert.equal(c.acrescentadas, 31);
  semDuplicatas(c.tarefas);
});

test('restaurarDaLixeira: apagada desde a 1ª, a série volta inteira e cresce de novo', () => {
  const s = diaria();
  const res = N.apagarSerie(s, s[0].id, 'proximos');
  assert.deepEqual(plano(res.tarefas), []);
  const lixo = naLixeira(res.removidas, AG);
  const r = N.restaurarDaLixeira([tar('outro')], lixo, lixo.map((t) => t.id));
  assert.equal(r.modo, 'exato');
  assert.deepEqual(porId(r.vivas.filter((t) => t.id !== 'outro')), porId(s));
  assert.ok(N.completarSeries(r.vivas, '2027-01-08', new Date(2027, 0, 8, 10)).acrescentadas > 0);
});

test('restaurarDaLixeira: série cortada de novo depois (mudou): voltam soltas, sem duplicar, e a série não cresce; do mais recente ao mais antigo, tudo volta exato', () => {
  const s = diaria();
  const a = N.apagarSerie(s, s[10].id, 'proximos');         // grupo 1: desde a 11ª
  const g1 = naLixeira(a.removidas, AG);
  const b = N.apagarSerie(a.tarefas, s[5].id, 'proximos');  // grupo 2: da 6ª à 10ª
  const g2 = naLixeira(b.removidas, AG + 1);
  const ids = (g) => plano(g).map((t) => t.id);
  const depois = new Date(2027, 0, 8, 10);
  // primeiro o grupo 1 (o mais antigo): a série mudou depois dele (o grupo 2 cortou de novo)
  const r1 = N.restaurarDaLixeira(b.tarefas, g1.concat(g2), ids(g1));
  assert.equal(r1.modo, 'soltas');
  assert.ok(r1.restaurados.every((t) => t.serie.solta === true && !('apagadoEm' in t)));
  assert.deepEqual(plano(r1.lixeira.map((t) => t.id)).sort(), ids(g2).sort());
  semDuplicatas(r1.vivas);
  assert.equal(N.completarSeries(r1.vivas, '2027-01-08', depois, ids(g2)).acrescentadas, 0, 'a regra cortada das vivas segura a série');
  // depois o grupo 2: as não soltas estão como o apagar dele deixou (as soltas do grupo 1 não contam): exato
  const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, ids(g2));
  assert.equal(r2.modo, 'exato');
  semDuplicatas(r2.vivas);
  assert.deepEqual(plano(r2.vivas.map((t) => t.id)).sort(), ids(s).sort(), 'nada se perdeu');
  assert.equal(N.completarSeries(r2.vivas, '2027-01-08', depois).acrescentadas, 0, 'fora de ordem, a série termina onde o grupo 2 terminava');
  // do mais recente ao mais antigo, as duas voltam exatas, a série fica igual à original e volta a crescer
  const q1 = N.restaurarDaLixeira(b.tarefas, g1.concat(g2), ids(g2));
  assert.equal(q1.modo, 'exato');
  const q2 = N.restaurarDaLixeira(q1.vivas, q1.lixeira, ids(g1));
  assert.equal(q2.modo, 'exato');
  assert.deepEqual(porId(q2.vivas), porId(s));
  assert.equal(N.completarSeries(q2.vivas, '2027-01-08', depois).acrescentadas, 31);
});

test('restaurarDaLixeira: série refeita a partir de outra ocorrência (regra nova): a da lixeira volta solta, sem dividir o dia com a série nova', () => {
  const s = diaria();
  const lixo = naLixeira([s[10]], AG); // "Só este"
  const vivas = s.filter((t) => t.id !== s[10].id);
  const ed = N.editarSerie(vivas, s[5].id, { regra: R({ freq: 'diasUteis' }) }, 'proximos', HOJE, AGORA);
  const dia10 = s[10].data;
  assert.equal(ed.tarefas.filter((t) => t.data === dia10).length, 0, 'a série nova não gera no dia apagado pelo usuário');
  const r = N.restaurarDaLixeira(ed.tarefas, lixo, [s[10].id]);
  assert.equal(r.modo, 'soltas');
  assert.equal(r.vivas.filter((t) => t.data === dia10).length, 1);
  assert.equal(r.restaurados[0].serie.solta, true);
  semDuplicatas(r.vivas);
});

test('restaurarDaLixeira: a série acabou depois ("Não repete mais" desde a 1ª, Desfazer da série nova): voltam avulsas e nada volta a se repetir', () => {
  // Desfazer da série nova: a 1ª fica avulsa (com o id da série), as intactas saem
  const s = diaria();
  const lixo = naLixeira([s[3]], AG);
  const vivas = s.filter((t) => t.id !== s[3].id);
  const d = N.desfazerSerieNova(vivas, s[0].serie.id);
  const r = N.restaurarDaLixeira(d.tarefas, lixo, [s[3].id]);
  assert.equal(r.modo, 'avulsas');
  assert.equal('serie' in r.restaurados[0], false);
  assert.equal(N.completarSeries(r.vivas, '2027-01-08', new Date(2027, 0, 8, 10)).acrescentadas, 0);
  // "Apagar · Este e os próximos" desde a 21ª e, depois, "Não repete mais" desde a 1ª (editarSerie com regra null)
  const s2 = diaria();
  const ap = N.apagarSerie(s2, s2[20].id, 'proximos');
  const lixo2 = naLixeira(ap.removidas, AG);
  const fim = N.editarSerie(ap.tarefas, s2[0].id, { regra: null }, 'proximos', HOJE, AGORA);
  assert.equal(fim.tarefas.some((t) => t.serie), false);
  const r2 = N.restaurarDaLixeira(fim.tarefas, lixo2, lixo2.map((t) => t.id));
  assert.equal(r2.modo, 'avulsas');
  assert.ok(r2.restaurados.every((t) => !('serie' in t)));
  assert.equal(N.completarSeries(r2.vivas, '2027-01-08', new Date(2027, 0, 8, 10)).acrescentadas, 0);
  semDuplicatas(r2.vivas);
  // a marca de que a série acabou pode estar na própria lixeira: a 1ª, avulsa depois do Desfazer da série nova, apagada
  const s3 = diaria();
  const d3 = N.desfazerSerieNova(s3.filter((t) => t.id !== s3[3].id), s3[0].serie.id);
  const primeiraAvulsa = d3.tarefas.find((t) => t.id === s3[0].id);
  assert.equal('serie' in primeiraAvulsa, false);
  const lixo3 = naLixeira([s3[3]], AG - DIA).concat(naLixeira([primeiraAvulsa], AG));
  const vivas3 = d3.tarefas.filter((t) => t.id !== s3[0].id);
  const r3 = N.restaurarDaLixeira(vivas3, lixo3, [s3[3].id]);
  assert.equal(r3.modo, 'avulsas');
  assert.equal(N.completarSeries(r3.vivas, '2027-01-08', new Date(2027, 0, 8, 10), [s3[0].id]).acrescentadas, 0);
});

// ---------- restaurar: a série como ela está agora (revisão da T2) ----------
test('restaurarDaLixeira: "Só este" de uma série feita de um compromisso que já existia, encerrada ou refeita desde a 1ª depois: o corte chega à lixeira, ela volta à parte e a série não volta a se repetir', () => {
  for (const depois of ['Não repete mais', 'regra nova']) {
    const s = tornada(R({ freq: 'semana', dias: [2] }));
    assert.equal(s[0].id, 'avulso1', 'a 1ª fica com o id do compromisso');
    assert.equal(s[0].serie.indice, 0);
    const sid = s[0].serie.id;
    const quarta = s.find((t) => t.serie.indice === 3);
    const lixo = naLixeira([quarta], AG);
    const regra = depois === 'regra nova' ? R({ freq: 'semana', dias: [1, 3] }) : null;
    const ed = N.editarOcorrencia(s.filter((t) => t !== quarta), 'avulso1', {}, { modo: 'proximos', regra }, HOJE, AGORA);
    assert.equal(daSerie(ed.tarefas, sid).length, 0, 'a série antiga não tem mais vivas');
    assert.deepEqual(plano(ed.corte), { serie: sid, data: HOJE }, 'o corte: a série acabou na véspera da 1ª');
    const cortado = comCorte(lixo, ed);
    assert.deepEqual(plano(cortado[0].serie.regra), Object.assign(plano(quarta.serie.regra), { fim: { tipo: 'data', data: '2026-12-07' } }));
    const r = N.restaurarDaLixeira(ed.tarefas, cortado, [quarta.id]);
    assert.equal(r.modo, 'soltas', depois);
    assert.equal(r.restaurados[0].serie.solta, true);
    assert.equal(N.textoRestaurado(r.restaurados, r.modo, HOJE), 'Restaurado para ter 29 dez, à parte da série');
    const c = N.completarSeries(r.vivas, ...DOIS_MESES);
    assert.equal(daSerie(c.tarefas, sid).length, 1, 'dois meses depois, só a restaurada: a série encerrada não cresce (' + depois + ')');
    semDuplicatas(c.tarefas);
    // controle: sem o corte na lixeira, nada no dado mostraria que a série acabou (a 1ª tem o id do compromisso)
    const semCorte = N.restaurarDaLixeira(ed.tarefas, lixo, [quarta.id]);
    assert.equal(semCorte.modo, 'exato');
    assert.ok(N.completarSeries(semCorte.vivas, ...DOIS_MESES).acrescentadas > 0);
  }
});

test('restaurarDaLixeira: o grupo de uma série feita de um compromisso, depois de "Não repete mais" ou de regra nova desde a 1ª, volta à parte e a série antiga não cresce', () => {
  for (const depois of ['Não repete mais', 'regra nova', 'ficou uma com anotação']) {
    let s = tornada(R({ freq: 'dia' }));
    const sid = s[0].serie.id;
    if (depois === 'ficou uma com anotação') s = s.map((t) => (t.serie.indice === 5 ? Object.assign(plano(t), { nota: 'em jejum' }) : t));
    const ap = N.apagarSerie(s, s[20].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG);
    const regra = depois === 'regra nova' ? R({ freq: 'diasUteis' }) : null;
    const ed = N.editarOcorrencia(ap.tarefas, 'avulso1', {}, { modo: 'proximos', regra }, HOJE, AGORA);
    const vivas = ed.tarefas;
    const ficou = daSerie(vivas, sid);
    const r = N.restaurarDaLixeira(vivas, comCorte(grupo, ed), grupo.map((t) => t.id));
    assert.equal(r.restaurados.length, grupo.length, 'nada se perde');
    assert.deepEqual(plano(r.lixeira), []);
    assert.equal(r.modo, 'soltas', depois);
    if (depois === 'ficou uma com anotação') {
      // a 6ª, com anotação, ficou na série (solta, com a regra que termina antes da 1ª): as do grupo voltam soltas, com
      // essa mesma regra
      assert.equal(ficou.length, 1);
      assert.ok(r.restaurados.every((t) => t.serie.solta === true && JSON.stringify(t.serie.regra) === JSON.stringify(ficou[0].serie.regra)));
      // com vivas (mesmo que só soltas), quem decide é a regra delas, também sem o fim na lixeira (um dado que não
      // passou pela tela)
      const sem = N.restaurarDaLixeira(vivas, grupo, grupo.map((t) => t.id));
      assert.equal(sem.modo, 'soltas');
      assert.ok(sem.restaurados.every((t) => t.serie.solta === true && JSON.stringify(t.serie.regra) === JSON.stringify(ficou[0].serie.regra)));
    } else {
      assert.equal(ficou.length, 0);
      assert.ok(r.restaurados.every((t) => t.serie.solta === true && t.serie.regra.fim.data === '2026-12-07'), 'soltas, com a regra que acabou');
      assert.equal(N.textoRestaurado(r.restaurados, r.modo, HOJE), grupo.length + ' restaurados desde seg 28 dez, à parte da série');
    }
    const c = N.completarSeries(r.vivas, ...UM_MES);
    assert.equal(daSerie(c.tarefas, sid).length, daSerie(r.vivas, sid).length, 'um mês depois, a série antiga não cresce: ' + depois);
    semDuplicatas(c.tarefas);
  }
});

test('restaurarDaLixeira: série aberta por "Este e os próximos" com regra nova (a 1ª herda o id "<série antiga>-k") e encerrada desde a 1ª: o grupo volta à parte e não cresce', () => {
  let vivas = N.criarSerie(base({ data: '2026-12-01' }), R({ freq: 'dia', inicio: '2026-12-01' }), HOJE, AGORA);
  const x = vivas.find((t) => t.data === HOJE);
  vivas = N.editarOcorrencia(vivas, x.id, {}, { modo: 'proximos', regra: R({ freq: 'diasUteis' }) }, HOJE, AGORA).tarefas;
  const nx = vivas.find((t) => t.id === x.id);
  const nid = nx.serie.id;
  assert.ok(nid !== x.serie.id && nx.serie.indice === 0 && nx.id.startsWith(x.serie.id + '-'));
  const nova = daSerie(vivas, nid).sort((a, b) => (a.data < b.data ? -1 : 1));
  const ap = N.apagarSerie(vivas, nova[10].id, 'proximos');
  const grupo = naLixeira(ap.removidas, AG);
  const fim = N.editarOcorrencia(ap.tarefas, x.id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
  assert.equal(daSerie(fim.tarefas, nid).length, 0);
  const r = N.restaurarDaLixeira(fim.tarefas, comCorte(grupo, fim), grupo.map((t) => t.id));
  assert.equal(r.modo, 'soltas');
  assert.ok(r.restaurados.every((t) => t.serie.solta === true));
  assert.equal(daSerie(N.completarSeries(r.vivas, ...DOIS_MESES).tarefas, nid).length, grupo.length, 'dois meses depois, nada novo');
});

test('restaurarDaLixeira: sem vivas, a regra de cada uma (com o fim que chegou à lixeira e o corte de um grupo apagado depois) diz onde a série terminou', () => {
  // "Só este" da 4ª e, depois, "Apagar · Este e os próximos" desde a 1ª: a série inteira na lixeira
  {
    const s = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
    const quarta = s[3];
    const ap = N.apagarSerie(s.filter((t) => t !== quarta), s[0].id, 'proximos');
    assert.deepEqual(plano(ap.tarefas), []);
    const lixo = naLixeira([quarta], AG).concat(naLixeira(ap.removidas, AG + 1));
    const l2 = ap.removidas.map((t) => t.id);
    // a 4ª sozinha: o grupo apagado depois, desde a 1ª, a teria levado se ela estivesse viva: volta à parte e não faz a
    // série voltar a crescer
    const r1 = N.restaurarDaLixeira([], lixo, [quarta.id]);
    assert.equal(r1.modo, 'soltas');
    assert.equal(r1.restaurados[0].serie.solta, true);
    assert.equal(N.completarSeries(r1.vivas, ...DOIS_MESES, r1.lixeira.map((t) => t.id)).acrescentadas, 0);
    // depois o grupo: volta exato, a 4ª volta a ser da série, tudo fica como era e a série cresce
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, l2);
    assert.equal(r2.modo, 'exato');
    assert.deepEqual(porId(r2.vivas), porId(s));
    const c = N.completarSeries(r2.vivas, ...DOIS_MESES);
    assert.equal(c.acrescentadas, 9);
    semDuplicatas(c.tarefas);
    assert.equal(c.tarefas.filter((t) => t.data === quarta.data).length, 1);
    // na ordem da lista (o grupo, mais recente, primeiro): as duas voltam exatas e a série fica igual à original
    const q1 = N.restaurarDaLixeira([], lixo, l2);
    assert.equal(q1.modo, 'exato');
    const q2 = N.restaurarDaLixeira(q1.vivas, q1.lixeira, [quarta.id]);
    assert.equal(q2.modo, 'exato');
    assert.deepEqual(porId(q2.vivas), porId(s));
  }
  // (revisão da rodada 1, S1) "Só este" da 1ª e, depois, o grupo desde a 2ª: nas duas ordens, as duas voltam exatas, a
  // série fica igual à original e volta a crescer. A 1ª sozinha volta com o corte do grupo (como teria ficado se
  // estivesse viva) e não faz a série crescer
  {
    const s = diaria();
    const ap = N.apagarSerie(s.slice(1), s[1].id, 'proximos');
    const lixo = naLixeira([s[0]], AG).concat(naLixeira(ap.removidas, AG + 1));
    const l2 = ap.removidas.map((t) => t.id);
    const r1 = N.restaurarDaLixeira([], lixo, l2);
    assert.equal(r1.modo, 'exato');
    assert.equal(N.completarSeries(r1.vivas, ...UM_MES, [s[0].id]).acrescentadas, 31);
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, [s[0].id]);
    assert.equal(r2.modo, 'exato');
    assert.deepEqual(porId(r2.vivas), porId(s));
    const f1 = N.restaurarDaLixeira([], lixo, [s[0].id]);
    assert.equal(f1.modo, 'exato', 'a 1ª primeiro: de volta na série, sem "à parte"');
    assert.equal(N.textoRestaurado(f1.restaurados, f1.modo, HOJE), 'Restaurado para hoje');
    assert.equal(f1.restaurados[0].serie.regra.fim.data, s[0].data, 'com o corte do grupo, como se estivesse viva');
    assert.equal(N.completarSeries(f1.vivas, ...UM_MES, f1.lixeira.map((t) => t.id)).acrescentadas, 0, 'sozinha, a série não cresce');
    const f2 = N.restaurarDaLixeira(f1.vivas, f1.lixeira, l2);
    assert.equal(f2.modo, 'exato');
    assert.deepEqual(porId(f2.vivas), porId(s));
    assert.equal(N.completarSeries(f2.vivas, ...UM_MES).acrescentadas, 31);
  }
  // "Só este" da 1ª e, depois, "Não repete mais" desde a 2ª (ela fica avulsa, com o id "<série>-1"). Com o corte na
  // lixeira (a tela), a 1ª volta como teria ficado viva: na série, que termina nela, sem crescer. Sem o corte (um dado
  // que não passou pela tela), a marca do id mostra que a série acabou: ela volta avulsa
  {
    const s = diaria();
    const ed = N.editarSerie(s.slice(1), s[1].id, { regra: null }, 'proximos', HOJE, AGORA);
    const fim = ed.tarefas;
    assert.deepEqual(plano(fim.map((t) => [t.id, 'serie' in t])), [[s[1].id, false]]);
    const r = N.restaurarDaLixeira(fim, comCorte(naLixeira([s[0]], AG), ed), [s[0].id]);
    assert.equal(r.modo, 'exato');
    assert.equal(r.restaurados[0].serie.regra.fim.data, s[0].data);
    assert.equal(N.completarSeries(r.vivas, ...UM_MES).acrescentadas, 0);
    const semCorte = N.restaurarDaLixeira(fim, naLixeira([s[0]], AG), [s[0].id]);
    assert.equal(semCorte.modo, 'avulsas');
    assert.equal(N.completarSeries(semCorte.vivas, ...UM_MES).acrescentadas, 0);
  }
  // a série acabou antes do apagar ("Não repete mais" desde a 8ª) e depois foi apagada desde a 1ª: a avulsa da 8ª fica
  // depois do fim da regra delas, então o grupo volta exato (com a regra cortada, que não cresce)
  for (const regra of [R({ freq: 'dia' }), R({ freq: 'dia', fim: { tipo: 'vezes', n: 40 } })]) {
    const s = N.criarSerie(base(), regra, HOJE, AGORA);
    const fim = N.editarSerie(s, s[7].id, { regra: null }, 'proximos', HOJE, AGORA).tarefas;
    const ap = N.apagarSerie(fim, s[0].id, 'proximos');
    assert.deepEqual(plano(ap.tarefas.map((t) => t.id)), [s[7].id]);
    const lixo = naLixeira(ap.removidas, AG);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato', JSON.stringify(regra.fim));
    assert.ok(r.restaurados.every((t) => t.serie && JSON.stringify(t.serie.regra) === JSON.stringify(lixo[0].serie.regra)));
    assert.equal(N.completarSeries(r.vivas, ...UM_MES).acrescentadas, 0);
  }
});

test('restaurarDaLixeira: o que volta para uma série que mudou fica com a regra dela agora: um "Só este" restaurado depois do grupo não trava a série, e um de antes de um corte volta para ela (não solto)', () => {
  // grupo desde a 11ª e, depois, "Só este" da 6ª (ela já estava cortada): nas duas ordens, tudo volta e a série cresce
  for (const ordem of ['o grupo primeiro', 'na ordem da lista']) {
    const s = diaria();
    const ap = N.apagarSerie(s, s[10].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG);
    const sexta = ap.tarefas.find((t) => t.serie.indice === 5);
    const lixo = grupo.concat(naLixeira([sexta], AG + 1));
    const entradas = N.entradasLixeira(lixo);
    assert.deepEqual(plano(entradas.map((e) => e.n)), [1, grupo.length], 'a lista: o "Só este" (mais recente) e o grupo');
    let v = ap.tarefas.filter((t) => t !== sexta), l = lixo;
    const modos = [];
    for (const e of ordem === 'o grupo primeiro' ? entradas.slice().reverse() : entradas) {
      const r = N.restaurarDaLixeira(v, l, e.ids);
      modos.push(r.modo);
      v = r.vivas;
      l = r.lixeira;
    }
    assert.deepEqual(modos, ['exato', 'exato'], ordem);
    assert.deepEqual(porId(v), porId(s), 'tudo volta como era: ' + ordem);
    assert.equal(N.completarSeries(v, ...DOIS_MESES).acrescentadas, 62, 'a série continua a crescer: ' + ordem);
  }
  // "Só este" da 6ª e, depois, o grupo desde a 11ª: a 6ª volta para a série (não solta), com o corte das vivas; o grupo
  // depois devolve o fim da regra a todas, e "Este e os próximos" volta a alcançá-la
  {
    const s = diaria();
    const ap = N.apagarSerie(s.filter((t) => t !== s[5]), s[10].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG + 1);
    const r1 = N.restaurarDaLixeira(ap.tarefas, naLixeira([s[5]], AG).concat(grupo), [s[5].id]);
    assert.equal(r1.modo, 'exato');
    const volta = r1.vivas.find((t) => t.id === s[5].id);
    assert.equal('solta' in volta.serie, false);
    assert.deepEqual(plano(volta.serie.regra), plano(ap.tarefas[0].serie.regra), 'a regra cortada das vivas');
    assert.equal(N.completarSeries(r1.vivas, ...UM_MES, grupo.map((t) => t.id)).acrescentadas, 0, 'cortada, a série não cresce');
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, grupo.map((t) => t.id));
    assert.equal(r2.modo, 'exato');
    assert.deepEqual(porId(r2.vivas), porId(s));
    const ed = N.editarSerie(r2.vivas, s[0].id, { titulo: 'Remédio da pressão' }, 'proximos', HOJE, AGORA);
    assert.equal(ed.tarefas.find((t) => t.id === s[5].id).titulo, 'Remédio da pressão');
  }
  // uma solta (editada "Só este") entre as vivas não impede o exato: ela também volta a ter o fim da regra
  {
    const s = diaria();
    const ed = N.editarSerie(s, s[3].id, { titulo: 'Remédio (meia dose)' }, 'so', HOJE, AGORA).tarefas;
    const ap = N.apagarSerie(ed, s[10].id, 'proximos');
    const lixo = naLixeira(ap.removidas, AG);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato');
    assert.deepEqual(porId(r.vivas), porId(ed));
  }
  // série refeita desde a 11ª (regra nova) depois de um "Só este" da 16ª: ela volta solta, com a regra cortada das vivas
  // (a série antiga continua parada), e a série nova não tem nada no dia dela
  {
    const s = diaria();
    const ed = N.editarSerie(s.filter((t) => t !== s[15]), s[10].id, { regra: R({ freq: 'diasUteis' }) }, 'proximos', HOJE, AGORA);
    const antigas = daSerie(ed.tarefas, s[0].serie.id);
    const r = N.restaurarDaLixeira(ed.tarefas, naLixeira([s[15]], AG), [s[15].id]);
    assert.equal(r.modo, 'soltas');
    assert.equal(r.restaurados[0].serie.solta, true);
    assert.deepEqual(plano(r.restaurados[0].serie.regra), plano(antigas[0].serie.regra));
    assert.equal(r.vivas.filter((t) => t.data === s[15].data).length, 1);
    const c = N.completarSeries(r.vivas, ...DOIS_MESES);
    assert.equal(daSerie(c.tarefas, s[0].serie.id).length, antigas.length + 1, 'a série antiga não volta a crescer');
    semDuplicatas(c.tarefas);
  }
});

test('restaurarDaLixeira: dados de fora com outra sequência de datas na mesma série: o que volta fica solto, com a regra das vivas', () => {
  // as vivas com a regra de outra sequência (toda semana), como as de um backup antigo juntado
  const s = diaria();
  const semanal = R({ freq: 'semana', dias: [2] });
  const vivas = s.filter((t) => t !== s[3]).map((t) => Object.assign(plano(t), { serie: Object.assign(plano(t.serie), { regra: plano(semanal) }) }));
  const r = N.restaurarDaLixeira(vivas, naLixeira([s[3]], AG), [s[3].id]);
  assert.equal(r.modo, 'soltas');
  assert.equal(r.restaurados[0].serie.solta, true);
  assert.deepEqual(plano(r.restaurados[0].serie.regra), plano(semanal));
  semDuplicatas(r.vivas);
});

test('restaurarDaLixeira: a marca de que a série acabou depois pode estar na lixeira; com ids de duas séries, vale o modo mais forte', () => {
  // "Só este" da 1ª; "Não repete mais" desde a 2ª (ela fica avulsa, "<série>-1") e depois a 2ª apagada também
  const s = diaria();
  const fim = N.editarSerie(s.slice(1), s[1].id, { regra: null }, 'proximos', HOJE, AGORA).tarefas;
  const lixo = naLixeira([s[0]], AG).concat(naLixeira(fim, AG + 1));
  const r = N.restaurarDaLixeira([], lixo, [s[0].id]);
  assert.equal(r.modo, 'avulsas');
  assert.equal(N.completarSeries(r.vivas, ...UM_MES, r.lixeira.map((t) => t.id)).acrescentadas, 0);
  // duas séries de uma vez (a tela restaura uma entrada por vez): a que acabou e, depois dela, uma que volta solta
  const outra = N.criarSerie(base({ titulo: 'Academia' }), R({ freq: 'dia' }), HOJE, AGORA);
  const ed = N.editarSerie(outra.filter((t) => t !== outra[15]), outra[10].id, { regra: R({ freq: 'diasUteis' }) }, 'proximos', HOJE, AGORA);
  assert.equal(N.restaurarDaLixeira(ed.tarefas, naLixeira([outra[15]], AG + 2), [outra[15].id]).modo, 'soltas');
  const r2 = N.restaurarDaLixeira(ed.tarefas, lixo.concat(naLixeira([outra[15]], AG + 2)), [s[0].id, outra[15].id]);
  assert.equal(r2.restaurados.length, 2);
  assert.equal(r2.modo, 'avulsas', 'o mais forte entre as séries');
});

test('restaurarDaLixeira: um "Só este" de antes do grupo, dentro do trecho dele e restaurado antes dele, volta solto e, quando o grupo volta exato, volta a ser da série (a solta do usuário continua solta)', () => {
  for (const editada of [false, true]) {
    // "Só este" da 4ª (antes, editada só nela: título próprio, solta) e, depois, o grupo desde a 2ª
    let s = diaria();
    if (editada) s = N.editarSerie(s, s[3].id, { titulo: 'Remédio (meia dose)' }, 'so', HOJE, AGORA).tarefas;
    const quarta = s[3];
    const ap = N.apagarSerie(s.filter((t) => t !== quarta), s[1].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG + 1);
    const r1 = N.restaurarDaLixeira(ap.tarefas, naLixeira([quarta], AG).concat(grupo), [quarta.id]);
    assert.equal(r1.modo, 'soltas', 'o grupo, mais recente, cortava a série antes dela');
    assert.equal(r1.restaurados[0].serie.solta, true);
    assert.equal(N.completarSeries(r1.vivas, ...UM_MES, grupo.map((t) => t.id)).acrescentadas, 0);
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, grupo.map((t) => t.id));
    assert.equal(r2.modo, 'exato');
    const volta = r2.vivas.find((t) => t.id === quarta.id);
    assert.equal(volta.serie.solta === true, editada, editada ? 'a editada pelo usuário continua solta' : 'volta a ser da série');
    assert.deepEqual(porId(r2.vivas), porId(s), 'tudo como era antes dos dois apagares');
    assert.equal(N.completarSeries(r2.vivas, ...UM_MES).acrescentadas, 31);
    const ed = N.editarSerie(r2.vivas, s[0].id, { hora: '09:00' }, 'proximos', HOJE, AGORA).tarefas;
    assert.equal(ed.find((t) => t.id === quarta.id).hora, editada ? '08:00' : '09:00');
  }
});

test('restaurarDaLixeira: o exato só devolve à série a solta que voltou da lixeira no trecho dele, no dia dela; a movida, a de antes do trecho e a que passa do fim da série continuam soltas', () => {
  // a 4ª movida ("Só este", outro dia) e apagada; depois o grupo desde a 2ª; restaurar a 4ª e depois o grupo
  {
    const s = diaria();
    const movida = N.editarSerie(s, s[3].id, { data: '2026-12-28' }, 'so', HOJE, AGORA).tarefas;
    const quarta = movida.find((t) => t.id === s[3].id);
    assert.equal(quarta.serie.solta, true);
    const ap = N.apagarSerie(movida.filter((t) => t !== quarta), s[1].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG + 1);
    const r1 = N.restaurarDaLixeira(ap.tarefas, naLixeira([quarta], AG).concat(grupo), [quarta.id]);
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, grupo.map((t) => t.id));
    assert.equal(r2.modo, 'exato');
    assert.equal(r2.vivas.find((t) => t.id === quarta.id).serie.solta, true, 'a movida continua solta');
    assert.deepEqual(porId(r2.vivas), porId(movida));
  }
  // uma solta do usuário antes do trecho do apagar (título mudado e depois desfeito "Só este": igual às outras)
  {
    const s = diaria();
    const ida = N.editarSerie(s, s[3].id, { titulo: 'Remédio (meia dose)' }, 'so', HOJE, AGORA).tarefas;
    const volta = N.editarSerie(ida, s[3].id, { titulo: 'Remédio' }, 'so', HOJE, AGORA).tarefas;
    assert.equal(volta.find((t) => t.id === s[3].id).serie.solta, true);
    const ap = N.apagarSerie(volta, s[10].id, 'proximos');
    const lixo = naLixeira(ap.removidas, AG);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato');
    assert.equal(r.vivas.find((t) => t.id === s[3].id).serie.solta, true, 'a do usuário continua solta');
    assert.deepEqual(porId(r.vivas), porId(volta));
  }
  // dois cortes restaurados fora de ordem: as do 1º grupo passam do fim que a série tem ao fim (a 10ª) e continuam soltas
  {
    const s = diaria();
    const a = N.apagarSerie(s, s[10].id, 'proximos');
    const g1 = naLixeira(a.removidas, AG);
    const b = N.apagarSerie(a.tarefas, s[5].id, 'proximos');
    const g2 = naLixeira(b.removidas, AG + 1);
    const r1 = N.restaurarDaLixeira(b.tarefas, g1.concat(g2), g1.map((t) => t.id));
    const r2 = N.restaurarDaLixeira(r1.vivas, r1.lixeira, g2.map((t) => t.id));
    assert.equal(r2.modo, 'exato');
    const ids1 = new Set(g1.map((t) => t.id));
    assert.ok(r2.vivas.filter((t) => ids1.has(t.id)).every((t) => t.serie.solta === true));
    assert.ok(r2.vivas.filter((t) => !ids1.has(t.id)).every((t) => !t.serie.solta));
  }
});

// ---------- o fim da série chega à lixeira (revisão da rodada 1) ----------
test('cortarLixeira: as da série na lixeira ficam com a própria regra terminando na véspera da data do corte, numa cópia; descortarLixeira devolve como era, menos o que mudou depois', () => {
  const s = diaria();
  const outra = N.criarSerie(base({ titulo: 'Academia' }), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  // a 21ª já cortada antes (o grupo de um "Este e os próximos" desde a 16ª) e a 4ª com a regra inteira
  const ap = N.apagarSerie(s, s[15].id, 'proximos');
  const lixo = naLixeira([s[20]], AG).concat(naLixeira([ap.tarefas[3]], AG + 1), naLixeira([outra[2]], AG + 2), [tar('avulso', { apagadoEm: AG + 3 })]);
  const antes = plano(lixo);
  const c = N.cortarLixeira(lixo, { serie: s[0].serie.id, data: s[10].data });
  assert.deepEqual(plano(lixo), antes, 'não muta');
  assert.deepEqual(plano(c.mudadas.map((m) => m.id)), [s[20].id, s[3].id]);
  for (const i of [0, 1]) {
    const esperado = plano(lixo[i]);
    esperado.serie.regra.fim = { tipo: 'data', data: s[9].data }; // só o fim da regra muda: a véspera do corte
    assert.deepEqual(plano(c.lixeira[i]), esperado);
  }
  assert.equal(c.lixeira[2], lixo[2], 'a de outra série fica a mesma');
  assert.equal(c.lixeira[3], lixo[3], 'o avulso fica o mesmo');
  // um corte depois do fim que ela já tem não muda nada; nada a cortar: a mesma lista
  const tarde = N.cortarLixeira(c.lixeira, { serie: s[0].serie.id, data: s[30].data });
  assert.equal(tarde.lixeira, c.lixeira);
  assert.deepEqual(plano(tarde.mudadas), []);
  assert.equal(N.cortarLixeira(lixo, null).lixeira, lixo);
  // "vezes": conta o que sobra antes do corte
  const vezes = N.criarSerie(base(), R({ freq: 'dia', fim: { tipo: 'vezes', n: 40 } }), HOJE, AGORA);
  const cv = N.cortarLixeira(naLixeira([vezes[30]], AG), { serie: vezes[0].serie.id, data: vezes[12].data });
  assert.deepEqual(plano(cv.lixeira[0].serie.regra.fim), { tipo: 'vezes', n: 12 });
  // o Desfazer devolve a regra de antes
  assert.deepEqual(plano(N.descortarLixeira(c.lixeira, c.mudadas)), antes);
  // a que mudou depois (restaurada; outro apagar com o mesmo id; cortada de novo) fica como está
  const sem21 = c.lixeira.filter((t) => t.id !== s[20].id);
  const d = N.descortarLixeira(sem21, c.mudadas);
  assert.deepEqual(plano(d.map((t) => t.id)), plano(sem21.map((t) => t.id)));
  assert.deepEqual(plano(d[0]), plano(lixo[1]));
  const outroApagar = [Object.assign(plano(c.lixeira[0]), { apagadoEm: AG + 9 })];
  assert.deepEqual(plano(N.descortarLixeira(outroApagar, c.mudadas)), plano(outroApagar));
  const deNovo = N.cortarLixeira(c.lixeira, { serie: s[0].serie.id, data: s[2].data }).lixeira;
  assert.deepEqual(plano(N.descortarLixeira(deNovo, c.mudadas)), plano(deNovo));
  assert.equal(N.descortarLixeira(lixo, []), lixo);
});

test('"corte": "Não repete mais", regra nova e o Desfazer da série nova dizem onde a série acabou; "Apagar · Este e os próximos" e o que não encerra a série, nada', () => {
  const s = diaria();
  const sid = s[0].serie.id;
  const fim = N.editarOcorrencia(s, s[10].id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
  assert.deepEqual(plano(fim.corte), { serie: sid, data: s[10].data });
  const nova = N.editarOcorrencia(s, s[10].id, {}, { modo: 'proximos', regra: R({ freq: 'diasUteis' }) }, HOJE, AGORA);
  assert.deepEqual(plano(nova.corte), { serie: sid, data: s[10].data }, 'regra nova: a série antiga acabou na véspera de X');
  // regra nova que leva X para outro dia (movida): o corte é no dia em que X estava
  const sem = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA);
  const mov = N.editarOcorrencia(sem, sem[2].id, {}, { modo: 'proximos', regra: R({ freq: 'semana', dias: [4] }) }, HOJE, AGORA);
  assert.ok(mov.movida && mov.movida !== sem[2].data);
  assert.deepEqual(plano(mov.corte), { serie: sem[0].serie.id, data: sem[2].data });
  const d = N.desfazerSerieNova(s, sid);
  assert.deepEqual(plano(d.corte), { serie: sid, data: HOJE }, 'o Desfazer da série nova: acabou desde o 1º dia');
  assert.equal(N.desfazerSerieNova(s, 'nao-existe').corte, null);
  for (const res of [
    N.apagarSerie(s, s[10].id, 'proximos'),
    N.apagarSerie(s, s[10].id, 'so'),
    N.editarOcorrencia(s, s[10].id, { titulo: 'Remédio da pressão' }, { modo: 'proximos' }, HOJE, AGORA),
    N.editarOcorrencia(s, s[10].id, { titulo: 'Remédio da pressão' }, { modo: 'so' }, HOJE, AGORA),
    N.editarOcorrencia(s, s[10].id, { data: '2026-12-31' }, { modo: 'proximos' }, HOJE, AGORA),
    N.editarOcorrencia([tar('a')], 'a', {}, { modo: 'so', regra: R({ freq: 'dia' }) }, HOJE, AGORA),
  ]) assert.ok(!res.corte);
});

test('restaurarDaLixeira: sem a 1ª (apagada de vez da lixeira, ou apagada na v2, em que apagar era definitivo), a série que não mudou volta exata e continua a crescer', () => {
  // S2: a 1ª ("Só este") já saiu de vez da lixeira; depois o resto, desde a 2ª
  {
    const s = diaria();
    const ap = N.apagarSerie(s.slice(1), s[1].id, 'proximos');
    const lixo = naLixeira(ap.removidas, AG + 31 * DIA);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato');
    assert.equal(N.textoRestaurado(r.restaurados, r.modo, HOJE), '365 restaurados desde amanhã');
    assert.deepEqual(porId(r.vivas), porId(s.slice(1)));
    assert.equal(N.completarSeries(r.vivas, ...DOIS_MESES).acrescentadas, 62);
  }
  // S3: dado da v2 sem a 1ª; "Apagar · Este e os próximos" desde a mais antiga
  {
    const s = N.criarSerie(base(), R({ freq: 'semana', dias: [2] }), HOJE, AGORA).slice(1);
    const ap = N.apagarSerie(s, s[0].id, 'proximos');
    const lixo = naLixeira(ap.removidas, AG);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato');
    assert.equal(N.textoRestaurado(r.restaurados, r.modo, HOJE), '52 restaurados desde ter 15 dez');
    assert.deepEqual(porId(r.vivas), porId(s));
    assert.equal(N.completarSeries(r.vivas, ...DOIS_MESES).acrescentadas, 9);
  }
  // S4: todo ano desde 15/03/2026; a 1ª (atrasada) saiu de vez; "Este e os próximos" na de 2027
  {
    const s = N.criarSerie(base({ titulo: 'Aniversário da Ana', data: '2026-03-15', hora: null }), R({ freq: 'ano', inicio: '2026-03-15' }), HOJE, AGORA);
    assert.deepEqual(plano(s.map((t) => t.data)), ['2026-03-15', '2027-03-15']);
    const ap = N.apagarSerie(s.slice(1), s[1].id, 'proximos');
    const lixo = naLixeira(ap.removidas, AG + 40 * DIA);
    const r = N.restaurarDaLixeira(ap.tarefas, lixo, lixo.map((t) => t.id));
    assert.equal(r.modo, 'exato');
    const c = N.completarSeries(r.vivas, '2027-04-01', new Date(2027, 3, 1, 10));
    assert.deepEqual(plano(c.tarefas.map((t) => t.data)), ['2027-03-15', '2028-03-15']);
  }
});

test('restaurarDaLixeira: o que foi apagado depois só com "Só este" não corta a série: o grupo mais antigo volta exato e a série continua; depois as outras, e tudo fica como era', () => {
  const s = diaria();
  const ap = N.apagarSerie(s, s[5].id, 'proximos'); // o grupo desde a 6ª
  let lixo = naLixeira(ap.removidas, AG);
  ap.tarefas.forEach((t, i) => { lixo = lixo.concat(naLixeira([t], AG + 1 + i)); }); // depois, as cinco, uma a uma
  assert.equal(N.entradasLixeira(lixo).length, 6);
  const r1 = N.restaurarDaLixeira([], lixo, ap.removidas.map((t) => t.id));
  assert.equal(r1.modo, 'exato');
  assert.ok(N.completarSeries(r1.vivas, ...UM_MES, r1.lixeira.map((t) => t.id)).acrescentadas > 0);
  let v = r1.vivas, l = r1.lixeira;
  for (const e of N.entradasLixeira(l)) {
    const r = N.restaurarDaLixeira(v, l, e.ids);
    assert.equal(r.modo, 'exato');
    v = r.vivas;
    l = r.lixeira;
  }
  assert.deepEqual(porId(v), porId(s));
  assert.equal(N.completarSeries(v, ...UM_MES).acrescentadas, 31);
});

test('restaurarDaLixeira: dois "Apagar · Este e os próximos" da série inteira, restaurados na ordem da lista: tudo volta como era (o grupo mais antigo não perde a regra dele)', () => {
  const s = diaria();
  const a = N.apagarSerie(s, s[10].id, 'proximos');
  const b = N.apagarSerie(a.tarefas, s[0].id, 'proximos');
  assert.deepEqual(plano(b.tarefas), []);
  const lixo = naLixeira(a.removidas, AG).concat(naLixeira(b.removidas, AG + 1));
  let v = [], l = lixo;
  const modos = [];
  for (const e of N.entradasLixeira(lixo)) {
    const r = N.restaurarDaLixeira(v, l, e.ids);
    modos.push(r.modo);
    v = r.vivas;
    l = r.lixeira;
  }
  assert.deepEqual(modos, ['exato', 'exato']);
  assert.deepEqual(porId(v), porId(s));
  assert.equal(N.completarSeries(v, ...UM_MES).acrescentadas, 31);
  // fora de ordem (o mais antigo primeiro): o grupo desde a 1ª, apagado depois, o teria levado: volta à parte e não
  // cresce; nada se perde, e a série termina onde o grupo desde a 1ª a deixou (como com vivas)
  const f1 = N.restaurarDaLixeira([], lixo, a.removidas.map((t) => t.id));
  assert.equal(f1.modo, 'soltas');
  assert.equal(N.completarSeries(f1.vivas, ...UM_MES, f1.lixeira.map((t) => t.id)).acrescentadas, 0);
  const f2 = N.restaurarDaLixeira(f1.vivas, f1.lixeira, b.removidas.map((t) => t.id));
  assert.equal(f2.vivas.length, s.length);
  semDuplicatas(f2.vivas);
  assert.equal(N.completarSeries(f2.vivas, ...UM_MES).acrescentadas, 0);
});

test('restaurarDaLixeira: o fim que chega à lixeira vale também com vivas (o grupo não devolve a regra inteira a uma série que acabou) e no dia em que a série acabou', () => {
  // "Não repete mais" a partir de uma movida ("Só este") para o 1º dia do grupo: o corte cai no mesmo dia do grupo
  {
    const s = diaria();
    const ap = N.apagarSerie(s, s[10].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG);
    const mov = N.editarSerie(ap.tarefas, s[5].id, { data: s[10].data }, 'so', HOJE, AGORA).tarefas;
    const fim = N.editarOcorrencia(mov, s[5].id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
    assert.deepEqual(plano(fim.corte), { serie: s[0].serie.id, data: s[10].data });
    const r = N.restaurarDaLixeira(fim.tarefas, comCorte(grupo, fim), grupo.map((t) => t.id));
    assert.equal(r.modo, 'soltas');
    assert.ok(r.restaurados.every((t) => t.serie.solta === true));
    assert.equal(N.completarSeries(r.vivas, ...UM_MES).acrescentadas, 0);
    // controle: sem o fim na lixeira, o grupo não o via e devolvia a regra inteira à série
    const semCorte = N.restaurarDaLixeira(fim.tarefas, grupo, grupo.map((t) => t.id));
    assert.equal(semCorte.modo, 'exato');
    assert.ok(N.completarSeries(semCorte.vivas, ...UM_MES).acrescentadas > 0);
  }
  // "Não repete mais" a partir de uma movida para depois do 1º dia do grupo (o dia 21ª): o grupo volta até a véspera
  // desse dia na série, e o resto à parte
  {
    const s = diaria();
    const ap = N.apagarSerie(s, s[10].id, 'proximos');
    const grupo = naLixeira(ap.removidas, AG);
    const mov = N.editarSerie(ap.tarefas, s[3].id, { data: s[20].data }, 'so', HOJE, AGORA).tarefas;
    const fim = N.editarOcorrencia(mov, s[3].id, {}, { modo: 'proximos', regra: null }, HOJE, AGORA);
    const r = N.restaurarDaLixeira(fim.tarefas, comCorte(grupo, fim), grupo.map((t) => t.id));
    assert.equal(r.modo, 'soltas');
    const voltou = (i) => r.vivas.find((t) => t.id === s[i].id);
    assert.ok([10, 19].every((i) => !voltou(i).serie.solta) && [20, 40].every((i) => voltou(i).serie.solta === true));
    assert.equal(N.completarSeries(r.vivas, ...UM_MES).acrescentadas, 0);
    assert.equal(r.vivas.filter((t) => t.serie && !t.serie.solta).length, 19, 'a série: as 20 primeiras, menos a que saiu dela');
  }
});

test('restaurarDaLixeira: o Desfazer da série nova também chega à lixeira: o que voltar dela volta à parte e nada se repete', () => {
  for (const tipo of ['criarSerie', 'tornarSerie']) {
    const s = tipo === 'criarSerie' ? diaria() : tornada(R({ freq: 'dia' }));
    const sid = s[0].serie.id;
    const d = N.desfazerSerieNova(s.filter((t) => t !== s[3]), sid);
    assert.equal(daSerie(d.tarefas, sid).length, 0);
    const r = N.restaurarDaLixeira(d.tarefas, comCorte(naLixeira([s[3]], AG), d), [s[3].id]);
    assert.equal(r.modo, 'soltas', tipo);
    assert.equal(r.restaurados[0].serie.solta, true);
    assert.equal(N.completarSeries(r.vivas, ...DOIS_MESES).acrescentadas, 0, tipo);
  }
});

test('restaurarDaLixeira: sem vivas, de dois grupos apagados depois vale o de 1º dia mais cedo, em qualquer ordem na lixeira; depois os grupos devolvem tudo', () => {
  const s = diaria();
  // "Só este" da 6ª; depois o grupo desde a 11ª; depois o resto, desde a 1ª
  const a = N.apagarSerie(s.filter((t) => t !== s[5]), s[10].id, 'proximos');
  const b = N.apagarSerie(a.tarefas, s[0].id, 'proximos');
  assert.deepEqual(plano(b.tarefas), []);
  for (const ordem of ['na ordem', 'invertida']) {
    const ga = naLixeira(a.removidas, AG + 1), gb = naLixeira(b.removidas, AG + 2);
    const lixo = naLixeira([s[5]], AG).concat(ordem === 'na ordem' ? ga.concat(gb) : gb.reverse().concat(ga.reverse()));
    // a 6ª sozinha: o grupo desde a 1ª a teria levado (o desde a 11ª só a cortaria): volta à parte e não cresce
    const r1 = N.restaurarDaLixeira([], lixo, [s[5].id]);
    assert.equal(r1.modo, 'soltas', ordem);
    assert.equal(r1.restaurados[0].serie.regra.fim.data, '2026-12-07', ordem);
    assert.equal(N.completarSeries(r1.vivas, ...UM_MES, r1.lixeira.map((t) => t.id)).acrescentadas, 0);
    // depois os grupos, do mais recente ao mais antigo: tudo volta como era, e a 6ª volta a ser da série
    let v = r1.vivas, l = r1.lixeira;
    for (const g of [b.removidas, a.removidas]) {
      const r = N.restaurarDaLixeira(v, l, g.map((t) => t.id));
      assert.equal(r.modo, 'exato', ordem);
      v = r.vivas;
      l = r.lixeira;
    }
    assert.deepEqual(porId(v), porId(s), ordem);
    assert.equal(N.completarSeries(v, ...UM_MES).acrescentadas, 31);
  }
});
