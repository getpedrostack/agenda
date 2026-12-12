import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// Correção final da Onda 3: o app antigo (o publicado antes da Onda 3) abre os dados deste (uma aba esquecida, um início
// offline servido pelo cache antigo, um backup importado em outro aparelho). Ele não conhece a lixeira (o apagadoEm),
// nem o onde, o aviso e a marca `serie.campos`. Duas perdas que ele causava:
//  1. uma série apagada inteira ("Apagar · Este e os próximos" desde a 1ª) voltava a crescer, viva, para sempre;
//  2. depois de ele completar uma série uma vez, a série perdia o onde e o aviso ("Não avisar" inclusive) para sempre.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-12';
const AGORA = new Date(2026, 11, 12, 10, 0);
const AG = AGORA.getTime();
const DIA = 86400000;
const dia = (n) => new Date(2026, 11, 12 + n, 10, 0);
const R = (o) => Object.assign({ intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, o);
const base = (o = {}) => Object.assign({ titulo: 'Remédio', data: HOJE, hora: '08:00', cat: 'saude', nota: '', fotos: [] }, o);
const tar = (id, extra = {}) => ({ id, titulo: id, data: HOJE, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const daSerie = (lista, sid) => lista.filter((t) => t.serie && t.serie.id === sid);
const vivas = (lista) => lista.filter((t) => !('apagadoEm' in t));
const semCampo = (o, k) => { const c = Object.assign({}, o); delete c[k]; return c; };

// O completar do app antigo (main, cache v6), simulado com o algoritmo deste: o mesmo regraDaSerie, o mesmo modelo
// (a não solta de maior índice) e os mesmos ids; só que ele vê a lixeira como viva (ignora o apagadoEm), não acerta
// nada e gera cada ocorrência só com título, hora e categoria e uma `serie` nova { id, regra, indice, ate } (sem o
// onde, o aviso e a marca). Nas que já existiam ele só avança o `ate`. Os outros campos ele guarda como vieram.
function completarAntigo(tarefas, d) {
  const vistas = tarefas.map((t) => semCampo(t, 'apagadoEm'));
  const r = N.completarSeries(vistas, N.isoDia(d), d);
  const ids = new Set(tarefas.map((t) => t.id));
  const depois = new Map(r.tarefas.map((t) => [t.id, t]));
  const existentes = tarefas.map((t) => {
    const n = depois.get(t.id);
    return t.serie && n && n.serie && n.serie.ate !== t.serie.ate ? Object.assign({}, t, { serie: Object.assign({}, t.serie, { ate: n.serie.ate }) }) : t;
  });
  const novas = r.tarefas.filter((t) => !ids.has(t.id)).map((t) => ({
    id: t.id, titulo: t.titulo, data: t.data, hora: t.hora || null, cat: t.cat, nota: '', fotos: [], feito: false, criadoEm: t.criadoEm,
    serie: { id: t.serie.id, regra: plano(t.serie.regra), indice: t.serie.indice, ate: t.serie.ate },
  }));
  return { tarefas: existentes.concat(novas), acrescentadas: novas.length };
}
// Este app abre a lista inteira (como a tela: carregar, vivas e lixeira à parte, completar com os ids da lixeira).
function abrirNoNovo(tarefas, d) {
  const c = N.carregar(JSON.stringify({ tarefas, cats: N.CATS_PADRAO }));
  assert.equal(c.corrompido, false);
  const { vivas: v, lixeira } = N.separarLixeira(c.estado.tarefas);
  const r = N.completarSeries(v, N.isoDia(d), d, lixeira.map((t) => t.id));
  return { vivas: r.tarefas, lixeira, r };
}
// "Apagar · Este e os próximos" como a tela faz (apagarProximos): apagarSerie + grupoParaLixeira.
function apagarProximos(lista, id, quando) {
  const x = lista.find((t) => t.id === id);
  const res = N.apagarSerie(lista, id, 'proximos');
  return { tarefas: res.tarefas.concat(N.grupoParaLixeira(res.removidas, quando, x.data)), res };
}

// ---------------------------------------------------------------- 1. a série apagada inteira
test('grupoParaLixeira: cada cópia vai com o apagadoEm, a regra cortada na véspera de D e a de antes em regraOriginal; não muta', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  const res = N.apagarSerie(s, s[0].id, 'proximos');
  const antes = plano(res.removidas);
  const g = N.grupoParaLixeira(res.removidas, AG, HOJE);
  assert.deepEqual(plano(res.removidas), antes, 'não muta');
  assert.equal(g.length, 366);
  for (const t of g) {
    assert.equal(t.apagadoEm, AG);
    assert.deepEqual(plano(t.serie.regraOriginal), R({ freq: 'dia' }));
    assert.deepEqual(plano(t.serie.regra), { ...R({ freq: 'dia' }), fim: { tipo: 'data', data: '2026-12-11' } });
    assert.equal(N.datasDaRegra(t.serie.regra, '2028-01-01').length, 0, 'a regra cortada não gera nada');
  }
  // um avulso só ganha o apagadoEm
  const [a] = N.grupoParaLixeira([tar('av')], AG, HOJE);
  assert.deepEqual(plano(a), { ...tar('av'), apagadoEm: AG });
  // 'vezes': como "Este e os próximos" deixa as anteriores (o número que sobra antes de D)
  const v = N.criarSerie(base(), R({ freq: 'dia', fim: { tipo: 'vezes', n: 10 } }), HOJE, AGORA);
  const gv = N.grupoParaLixeira(N.apagarSerie(v, v[4].id, 'proximos').removidas, AG, v[4].data);
  assert.ok(gv.every((t) => t.serie.regra.fim.tipo === 'vezes' && t.serie.regra.fim.n === 4 && t.serie.regraOriginal.fim.n === 10));
});

test('a série apagada inteira não volta a crescer quando o app antigo abre os dados (+1, +5, +40 dias), nem depois que este a reabre', () => {
  const s = N.criarSerie(base({ titulo: 'Vitamina', hora: '09:00' }), R({ freq: 'dia' }), HOJE, AGORA);
  const { tarefas } = apagarProximos(s, s[0].id, AG);
  assert.equal(vivas(tarefas).length, 0);
  for (const n of [1, 5, 40]) {
    const velho = completarAntigo(tarefas, dia(n));
    assert.equal(velho.acrescentadas, 0, `o app antigo não acrescenta nada (+${n} d)`);
    // de volta a este app, dois meses depois: nenhuma viva, todas na lixeira
    const novo = abrirNoNovo(velho.tarefas, dia(60));
    assert.equal(novo.vivas.filter((t) => t.titulo === 'Vitamina').length, 0, `nenhuma Vitamina viva (+${n} d)`);
    assert.equal(novo.lixeira.length, 366);
  }
  // sem o corte (o grupo como era antes desta correção), o app antigo faria a série crescer: o teste enxerga o defeito
  const semCorte = N.apagarSerie(s, s[0].id, 'proximos').removidas.map((t) => ({ ...t, apagadoEm: AG }));
  assert.equal(completarAntigo(semCorte, dia(1)).acrescentadas, 1);
});

test('restaurar o grupo da série apagada inteira volta exatamente como era (a regra de antes), e a série cresce de novo', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  const original = plano(s);
  const { tarefas } = apagarProximos(s, s[0].id, AG);
  const { vivas: v, lixeira } = N.separarLixeira(tarefas);
  const r = N.restaurarDaLixeira(v, lixeira, lixeira.map((t) => t.id));
  assert.equal(r.modo, 'exato');
  assert.equal(r.lixeira.length, 0);
  assert.deepEqual(plano(r.vivas).sort((a, b) => a.serie.indice - b.serie.indice), original, 'volta exatamente: sem regraOriginal, com a regra de antes');
  // um mês depois, a série volta a crescer até hoje + 12 meses
  const c = N.completarSeries(r.vivas, '2027-01-12', new Date(2027, 0, 12, 10), []);
  assert.equal(c.acrescentadas, 31);
  // e mesmo depois de o app antigo ter aberto os dados com o grupo na lixeira
  const velho = completarAntigo(tarefas, dia(3));
  const sep = N.separarLixeira(velho.tarefas);
  const r2 = N.restaurarDaLixeira(sep.vivas, sep.lixeira, sep.lixeira.map((t) => t.id));
  assert.equal(r2.modo, 'exato');
  assert.ok(r2.vivas.every((t) => !('regraOriginal' in t.serie) && JSON.stringify(t.serie.regra) === JSON.stringify(R({ freq: 'dia' }))));
});

test('no meio da série (as anteriores vivas): a regra cortada do grupo é a mesma delas, e restaurar devolve o fim a todas (exato)', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  const original = plano(s);
  const D = s[10];
  const { tarefas } = apagarProximos(s, D.id, AG);
  const { vivas: v, lixeira } = N.separarLixeira(tarefas);
  assert.equal(v.length, 10);
  assert.ok(lixeira.every((t) => JSON.stringify(t.serie.regra) === JSON.stringify(v[0].serie.regra)), 'mesma regra cortada');
  assert.equal(completarAntigo(tarefas, dia(1)).acrescentadas, 0);
  const r = N.restaurarDaLixeira(v, lixeira, lixeira.map((t) => t.id));
  assert.equal(r.modo, 'exato');
  assert.deepEqual(plano(r.vivas).sort((a, b) => a.serie.indice - b.serie.indice), original);
});

test('cortarLixeira corta também a regraOriginal; descortarLixeira devolve as duas; restaurar depois de um fim respeita o fim', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  // a 1ª fica viva; "Apagar · Este e os próximos" desde a 2ª
  const { tarefas } = apagarProximos(s, s[1].id, AG);
  const sep = N.separarLixeira(tarefas);
  // um fim depois do 1º dia do grupo (E > D): a regra cortada do grupo já acaba antes; só a regraOriginal muda
  const tarde = N.cortarLixeira(sep.lixeira, { serie: s[0].serie.id, data: s[100].data });
  assert.equal(tarde.mudadas.length, 365);
  for (const t of tarde.lixeira) {
    assert.deepEqual(plano(t.serie.regra.fim), { tipo: 'data', data: s[0].data }, 'a regra cortada (véspera de D) fica');
    assert.deepEqual(plano(t.serie.regraOriginal.fim), { tipo: 'data', data: s[99].data }, 'a de antes acaba na véspera de E');
  }
  // "Não repete mais" a partir da 1ª (corte em HOJE): as duas acabam na véspera de HOJE
  const encerrada = N.editarSerie(sep.vivas, s[0].id, { regra: null }, 'proximos', HOJE, AGORA);
  const corte = N.cortarLixeira(sep.lixeira, encerrada.corte);
  assert.equal(corte.mudadas.length, 365);
  for (const t of corte.lixeira) {
    assert.deepEqual(plano(t.serie.regraOriginal.fim), { tipo: 'data', data: '2026-12-11' }, 'a regra de antes também acabou');
    assert.deepEqual(plano(t.serie.regra.fim), { tipo: 'data', data: '2026-12-11' });
  }
  assert.deepEqual(plano(N.descortarLixeira(corte.lixeira, corte.mudadas)), plano(sep.lixeira));
  // restaurar o grupo depois do fim: volta à parte da série (a série acabou)
  const r = N.restaurarDaLixeira(encerrada.tarefas, corte.lixeira, corte.lixeira.map((t) => t.id));
  assert.equal(r.modo, 'soltas');
  assert.ok(r.restaurados.every((t) => !('regraOriginal' in t.serie)));
  const c = N.completarSeries(r.vivas, '2027-01-12', new Date(2027, 0, 12, 10), []);
  assert.equal(c.acrescentadas, 0, 'a série encerrada não volta a crescer');
});

test('juntar: a regraOriginal de um grupo da lixeira do backup também termina na véspera de X (série refeita aqui)', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  const { tarefas: comGrupo } = apagarProximos(s, s[5].id, AG);
  // aqui: a série foi refeita a partir da 3ª (regra nova); o backup traz o grupo da lixeira
  const sep = N.separarLixeira(comGrupo);
  const refeita = N.editarSerie(sep.vivas, s[2].id, { regra: R({ freq: 'semana', dias: [6] }) }, 'proximos', HOJE, AGORA);
  const aqui = { tarefas: refeita.tarefas.filter((t) => !t.id.startsWith(s[0].serie.id + '-') || t.id === s[2].id), cats: N.CATS_PADRAO };
  const j = N.juntar(aqui, { tarefas: comGrupo, cats: N.CATS_PADRAO });
  const vindas = j.tarefas.filter((t) => t.apagadoEm === AG);
  assert.ok(vindas.length > 0);
  for (const t of vindas) assert.ok(t.serie.regraOriginal.fim.tipo === 'data' && t.serie.regraOriginal.fim.data <= N.somaDias(s[2].data, -1), 'cortada na véspera de X');
});

test('carregar e validarBackup: campos e regraOriginal inválidos saem só eles; regraOriginal fora da lixeira sai', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA).slice(0, 3);
  const g = N.grupoParaLixeira([s[2]], AG, s[2].data);
  const lista = [
    { ...s[0], serie: { ...s[0].serie, campos: 'sim' } },
    { ...s[1], serie: { ...s[1].serie, regraOriginal: R({ freq: 'dia' }) } }, // viva: sai
    g[0],
    { ...g[0], id: 'outra', serie: { ...g[0].serie, regraOriginal: { freq: 'lixo' } } },
  ];
  for (const ler of [(x) => N.carregar(JSON.stringify({ tarefas: x })).estado.tarefas, (x) => N.validarBackup({ app: 'agenda', versao: 3, tarefas: x, fotos: {} }).tarefas]) {
    const t = ler(lista);
    assert.equal(t.length, 4, 'nenhum compromisso sai');
    assert.ok(!('campos' in t[0].serie) && t[0].serie.id === s[0].serie.id, 'campos inválido sai, a série fica');
    assert.ok(!('regraOriginal' in t[1].serie), 'regraOriginal numa viva sai');
    assert.deepEqual(plano(t[2].serie.regraOriginal), R({ freq: 'dia' }), 'na lixeira, válida, fica');
    assert.ok(!('regraOriginal' in t[3].serie) && t[3].apagadoEm === AG, 'inválida sai, o compromisso fica na lixeira');
  }
  // sem nada a tirar, a mesma tarefa (o carregar não reescreve nada)
  const r = N.carregar(JSON.stringify({ tarefas: s }));
  assert.deepEqual(plano(r.estado.tarefas), plano(s));
});

// ---------------------------------------------------------------- 2. o onde e o aviso da série
test('a marca campos: a série criada, as geradas, a 1ª da série refeita e "Este e os próximos" (a)', () => {
  const s = N.criarSerie(base({ onde: 'Farmácia Central', aviso: false }), R({ freq: 'dia' }), HOJE, AGORA);
  assert.ok(s.every((t) => t.serie.campos === true));
  const c = N.completarSeries(s, '2027-01-12', new Date(2027, 0, 12, 10), []);
  assert.ok(c.tarefas.every((t) => t.serie.campos === true));
  const b = N.editarSerie(s, s[3].id, { regra: R({ freq: 'semana', dias: [1] }) }, 'proximos', HOJE, AGORA);
  const nid = b.tarefas.find((t) => t.id === s[3].id).serie.id;
  assert.ok(daSerie(b.tarefas, nid).every((t) => t.serie.campos === true));
  // série dos dados de antes (sem a marca): "Este e os próximos" (a) marca X e as que mudaram
  const legado = s.map((t) => ({ ...semCampo(t, 'onde'), serie: semCampo(t.serie, 'campos') })).map((t) => semCampo(t, 'aviso'));
  const a = N.editarSerie(legado, legado[5].id, { onde: 'Clube' }, 'proximos', HOJE, AGORA);
  assert.ok(a.tarefas.slice(5).every((t) => t.serie.campos === true && t.onde === 'Clube'));
  assert.ok(a.tarefas.slice(0, 5).every((t) => !('campos' in t.serie) && !('onde' in t)));
  assert.deepEqual(plano(N.desfazerSerie(a.tarefas, a.desfazer)), plano(legado), 'o Desfazer devolve tudo, sem a marca');
});

test('depois que o app antigo completa a série, este continua com o onde e o aviso (e acerta as que o antigo gerou)', () => {
  const s = N.criarSerie(base({ onde: 'Farmácia Central', aviso: false }), R({ freq: 'dia' }), HOJE, AGORA);
  const velho = completarAntigo(s, dia(1));
  assert.equal(velho.acrescentadas, 1);
  const gerada = velho.tarefas[velho.tarefas.length - 1];
  assert.ok(!('onde' in gerada) && !('aviso' in gerada) && !('campos' in gerada.serie), 'a do app antigo sai sem os dois');
  const r = N.completarSeries(velho.tarefas, '2027-02-11', new Date(2027, 1, 11, 10), []);
  assert.equal(r.acrescentadas, 60);
  assert.equal(r.acertadas, 1);
  const serie = daSerie(r.tarefas, s[0].serie.id);
  assert.equal(serie.length, 427);
  assert.ok(serie.every((t) => t.onde === 'Farmácia Central' && t.aviso === false && t.serie.campos === true), 'todas com o lugar e "Não avisar"');
  // o "Não avisar" vale: nenhum aviso planejado para ela
  const cfg = N.cfgAvisos({ ativo: true });
  assert.equal(N.planejarAvisos(r.tarefas, new Date(2027, 11, 13, 6, 0).getTime(), cfg).filter((i) => i.tipo === 'aviso').length, 0);
  // sem o acerto (o modelo seria a do app antigo), as 60 sairiam sem o lugar: o teste enxerga o defeito
  const semMarca = velho.tarefas.map((t) => ({ ...t, serie: semCampo(t.serie, 'campos') }));
  const r0 = N.completarSeries(semMarca, '2027-02-11', new Date(2027, 1, 11, 10), []);
  assert.equal(r0.acertadas, 0);
  assert.equal(r0.tarefas.filter((t) => !('onde' in t)).length, 61);
});

test('acertarSeries: só a não solta sem a marca depois de uma com a marca; o onde e o aviso da mais próxima; o resto fica', () => {
  const s = N.criarSerie(base({ onde: 'A', aviso: 10 }), R({ freq: 'dia' }), HOJE, AGORA).slice(0, 8);
  // de 4 em diante, "Este e os próximos" trocou o lugar para B e tirou o aviso
  const e = N.editarSerie(s, s[4].id, { onde: 'B', aviso: null }, 'proximos', HOJE, AGORA).tarefas;
  // o app antigo gerou 8 e 9 (e mexeu na 2, sem tirar a marca); a 6 ficou solta com outro lugar
  const antiga = (i) => ({ id: s[0].serie.id + '-' + i, titulo: 'Remédio', data: N.somaDias(HOJE, i), hora: '08:00', cat: 'saude', nota: '', fotos: [], feito: false, criadoEm: 1, serie: { id: s[0].serie.id, regra: s[0].serie.regra, indice: i, ate: '2027-12-12' } });
  const lista = e.map((t, i) => (i === 6 ? { ...t, onde: 'Só dela', serie: { ...t.serie, solta: true } } : t)).concat([antiga(8), { ...antiga(9), feito: true, nota: 'feito lá' }]);
  const r = N.acertarSeries(lista);
  assert.equal(r.acertadas, 2);
  const por = new Map(r.tarefas.map((t) => [t.serie.indice, t]));
  assert.ok(por.get(8).onde === 'B' && !('aviso' in por.get(8)) && por.get(8).serie.campos === true, 'da mais próxima (B, sem aviso)');
  assert.ok(por.get(9).onde === 'B' && por.get(9).feito === true && por.get(9).nota === 'feito lá', 'o que é dela fica');
  assert.equal(por.get(6).onde, 'Só dela', 'a solta fica');
  assert.ok(r.tarefas.slice(0, 8).every((t, i) => t === lista[i]), 'as outras são as mesmas');
  assert.deepEqual(plano(lista[8]), plano(antiga(8)), 'não muta');
  // idempotente; e sem nada a acertar, a mesma lista
  assert.equal(N.acertarSeries(r.tarefas).acertadas, 0);
  assert.equal(N.acertarSeries(r.tarefas).tarefas, r.tarefas);
  // série toda sem a marca (dados de antes da Onda 3): nada muda
  const legado = lista.map((t) => ({ ...t, serie: semCampo(t.serie, 'campos') }));
  assert.equal(N.acertarSeries(legado).tarefas, legado);
  // a do app antigo antes de qualquer marca (índice menor) não tem de onde copiar: fica
  const antes = [antiga(0)].concat(s.slice(1, 3));
  assert.equal(N.acertarSeries(antes).acertadas, 0);
  // a lixeira não entra
  const lx = [s[0], { ...antiga(1), apagadoEm: AG }];
  assert.equal(N.acertarSeries(lx).acertadas, 0);
});

test('série dos dados de antes, com o lugar posto aqui por "Este e os próximos", completada no app antigo: o lugar fica', () => {
  const s = N.criarSerie(base(), R({ freq: 'dia' }), HOJE, AGORA);
  const legado = s.map((t) => ({ ...t, serie: semCampo(t.serie, 'campos') }));
  const a = N.editarSerie(legado, legado[0].id, { onde: 'Clube das Pás', aviso: 60 }, 'proximos', HOJE, AGORA).tarefas;
  const velho = completarAntigo(a, dia(3));
  assert.equal(velho.acrescentadas, 3);
  const r = N.completarSeries(velho.tarefas, '2027-01-12', new Date(2027, 0, 12, 10), []);
  assert.equal(r.acertadas, 3);
  assert.ok(r.tarefas.every((t) => t.onde === 'Clube das Pás' && t.aviso === 60));
});

test('ida e volta completa: backup deste app → app antigo (completa, exporta) → este app: nada perdido, nada de volta', () => {
  const s1 = N.criarSerie(base({ titulo: 'Vitamina', hora: '09:00' }), R({ freq: 'dia' }), HOJE, AGORA);
  const s2 = N.criarSerie(base({ titulo: 'Forró', hora: '21:00', cat: 'forro', onde: 'Clube das Pás', aviso: 30 }), R({ freq: 'semana', dias: [6] }), HOJE, AGORA);
  const s3 = N.criarSerie(base({ onde: 'Farmácia Central', aviso: false }), R({ freq: 'dia' }), HOJE, AGORA);
  let tarefas = apagarProximos(s1, s1[0].id, AG).tarefas.concat(s2, s3, [tar('av', { onde: 'Casa', aviso: 0, estado: 'naoRolou', data: '2026-12-10' })]);
  const bk = JSON.parse(N.exportar({ tarefas, cats: N.CATS_PADRAO }, AGORA).conteudo);
  for (const n of [1, 5, 40]) {
    const antigo = completarAntigo(plano(bk.tarefas), dia(n));
    const volta = N.validarBackup({ ...bk, tarefas: antigo.tarefas });
    assert.ok(volta.ok);
    const { vivas: v, lixeira, r } = abrirNoNovo(volta.tarefas, dia(n + 1));
    assert.equal(v.filter((t) => t.titulo === 'Vitamina').length, 0, `+${n} d: a série apagada não volta`);
    assert.equal(lixeira.length, 366);
    assert.ok(v.filter((t) => t.titulo === 'Forró').every((t) => t.onde === 'Clube das Pás' && t.aviso === 30), `+${n} d: o Forró mantém lugar e aviso`);
    assert.ok(v.filter((t) => t.titulo === 'Remédio').every((t) => t.onde === 'Farmácia Central' && t.aviso === false), `+${n} d: o Remédio mantém lugar e "Não avisar"`);
    assert.ok(r.acertadas > 0, 'as que o antigo gerou foram acertadas');
    const av = v.find((t) => t.id === 'av');
    assert.ok(av.onde === 'Casa' && av.aviso === 0 && av.estado === 'naoRolou');
    assert.equal(new Set(v.concat(lixeira).map((t) => t.id)).size, v.length + lixeira.length, 'nenhum id repetido');
  }
});
