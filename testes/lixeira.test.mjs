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

test('juntar: série refeita aqui desde a 1ª, que está na lixeira do backup: a série antiga não volta viva; a lixeira do backup entra sem corte', () => {
  // aqui: "Este e os próximos" com regra nova desde a 1ª (ela segue, com o id dela, na série nova); a antiga acabou
  const s = diaria();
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
  assert.deepEqual(plano(antigas[0].serie.regra), plano(s[2].serie.regra), 'sem o corte');
  semDuplicatas(N.separarLixeira(j.tarefas).vivas);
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
