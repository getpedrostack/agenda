import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// T5 (Onda 3): C8 categorias livres. Paleta (contraste nos dois temas), nomes, criar, mudar, apagar e mover, Desfazer,
// backup e Juntar.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-08'; // terça
const AGORA = new Date(2026, 11, 8, 10, 0);
const tar = (id, extra = {}) => ({ id, titulo: id, data: HOJE, hora: null, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });
const deFabrica = () => plano(N.CATS_PADRAO); // cinco desde a v49 (pedido de 27/12/2026): Trabalho, por último
const HEX = /^#[0-9a-f]{6}$/;

// ---------- cor: OKLab (só para medir a distância entre os tons) ----------
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function oklab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const distancia = (a, b) => 100 * Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]));
const matiz = (hex) => { const [, a, b] = oklab(hex); return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360; };
const croma = (hex) => { const [, a, b] = oklab(hex); return Math.hypot(a, b); };

// ---------- a paleta ----------
test('PALETA_CATS: 12 a 16 tons, cada um com o tom do escuro, o do papel e um nome; nada repetido; congelada', () => {
  const P = N.PALETA_CATS;
  assert.ok(P.length >= 12 && P.length <= 16, 'tons: ' + P.length);
  for (const p of P) {
    assert.match(p.escuro, HEX, p.nome);
    assert.match(p.papel, HEX, p.nome);
    assert.ok(typeof p.nome === 'string' && p.nome.trim() === p.nome && p.nome.length > 0);
  }
  for (const k of ['escuro', 'papel', 'nome']) assert.equal(new Set(P.map((p) => p[k])).size, P.length, k + ' repetido');
  assert.ok(Object.isFrozen(P) && P.every((p) => Object.isFrozen(p)));
  assert.throws(() => { 'use strict'; P[0].escuro = '#000000'; });
});

test('PALETA_CATS deriva da marca: os tons dela no tema em que são legíveis, e os nomes pedidos', () => {
  const esc = N.PALETA_CATS.map((p) => p.escuro), pap = N.PALETA_CATS.map((p) => p.papel);
  // petróleo claro, cobre, caramelo e pêssego aparecem como são no escuro; petróleo e café, no papel
  for (const c of ['#5bb8bd', '#ba744d', '#da9c5e', '#fad9b8']) assert.ok(esc.includes(c), c);
  for (const c of ['#104a53', '#5d3007']) assert.ok(pap.includes(c), c);
  // as cores das categorias de fábrica são tons da paleta (ganham o tom papel dela)
  for (const c of N.CATS_PADRAO) assert.ok(esc.includes(c.cor), c.nome);
  const nomes = N.PALETA_CATS.map((p) => p.nome);
  for (const n of ['Petróleo', 'Petróleo claro', 'Cobre', 'Caramelo', 'Pêssego', 'Café', 'Musgo', 'Oliva', 'Areia', 'Terracota', 'Verde-água', 'Mostarda', 'Vinho-café', 'Ameixa', 'Índigo']) {
    assert.ok(nomes.includes(n), n);
  }
});

test('contraste: a fórmula da WCAG 2 (valores de referência)', () => {
  assert.equal(Math.round(N.contraste('#000000', '#ffffff') * 100) / 100, 21);
  assert.equal(N.contraste('#777777', '#777777'), 1);
  assert.equal(N.contraste('#ffffff', '#000000'), N.contraste('#000000', '#ffffff'));
  assert.equal(Math.round(N.contraste('#767676', '#ffffff') * 100) / 100, 4.54); // o cinza AA clássico
  assert.equal(Math.round(N.contraste('#5bb8bd', '#14323a') * 100) / 100, 5.84);
});

test('FUNDOS_CATS: o escuro é o --fundo, o --sup-1 e o --sup-2 do CSS; o papel tem fundos claros', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const tok = (nome) => html.match(new RegExp('--' + nome + ':(#[0-9a-f]{6})'))[1];
  assert.deepEqual([...N.FUNDOS_CATS.escuro], [tok('fundo'), tok('sup-1'), tok('sup-2')]);
  assert.ok(N.FUNDOS_CATS.papel.length >= 3);
  for (const f of N.FUNDOS_CATS.papel) assert.ok(N.contraste(f, '#000000') > 14, f + ' é claro');
  assert.equal(N.CONTRASTE_CAT, 3);
});

test('contraste ≥ 3:1 de cada tom contra todos os fundos do tema dele, no escuro e no papel', () => {
  for (const tema of ['escuro', 'papel']) {
    for (const p of N.PALETA_CATS) {
      for (const f of N.FUNDOS_CATS[tema]) {
        const c = N.contraste(p[tema], f);
        assert.ok(c >= 3, `${p.nome} (${tema} ${p[tema]}) contra ${f}: ${c.toFixed(2)}`);
      }
    }
  }
});

test('os tons ficam distintos entre si nos dois temas (distância OKLab ≥ 5)', () => {
  for (const tema of ['escuro', 'papel']) {
    const P = N.PALETA_CATS;
    let menor = Infinity, par = '';
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const d = distancia(P[i][tema], P[j][tema]);
      if (d < menor) { menor = d; par = P[i].nome + '/' + P[j].nome; }
    }
    assert.ok(menor >= 5, `${tema}: ${par} a ${menor.toFixed(1)}`);
  }
});

// v33: o pedido de 24/12/2026 quer violeta ou ameixa para o Forró e azul ou índigo para o Pessoal. Os dois tons novos entram na faixa que
// era proibida, e só eles; a distância do coral, do lilás e da lavanda continua a mesma para todos, eles inclusive.
const PEDIDOS_NO_ROXO = ['Ameixa', 'Índigo'];
test('sem lilás e sem coral: só a ameixa e o índigo na faixa do roxo, e os tons derivados longe do coral e do lilás', () => {
  const MARCA = ['#104a53', '#5bb8bd', '#ba744d', '#da9c5e', '#fad9b8', '#5d3007']; // os tons da marca são como são
  const refs = [['coral', '#ff7f50'], ['coral claro', '#f08080'], ['salmão', '#fa8072'], ['lilás', '#c8a2c8'], ['lavanda', '#b57edc']];
  for (const tema of ['escuro', 'papel']) {
    for (const p of N.PALETA_CATS) {
      const h = matiz(p[tema]);
      if (!PEDIDOS_NO_ROXO.includes(p.nome)) assert.ok(!(croma(p[tema]) > 0.03 && h > 250 && h < 350), `${p.nome} ${tema}: matiz ${h.toFixed(0)}°`);
      if (MARCA.includes(p[tema])) continue;
      for (const [nome, ref] of refs) {
        assert.ok(distancia(p[tema], ref) >= 10, `${p.nome} ${tema} perto do ${nome}: ${distancia(p[tema], ref).toFixed(1)}`);
      }
    }
  }
});

// ---------- a cor na tela: corNoTema ----------
test('corNoTema: um tom da paleta dá o tom do tema (sem diferença de maiúsculas)', () => {
  for (const p of N.PALETA_CATS) {
    assert.equal(N.corNoTema(p.escuro, 'escuro'), p.escuro);
    assert.equal(N.corNoTema(p.escuro, 'papel'), p.papel);
    assert.equal(N.corNoTema(p.escuro.toUpperCase(), 'papel'), p.papel);
  }
  // tema desconhecido conta como escuro
  assert.equal(N.corNoTema('#da9c5e', 'outro'), '#da9c5e');
  // Saúde (verde-água) fica em verde-água escurecido no papel
  const saude = N.CATS_PADRAO.find((c) => c.id === 'saude');
  assert.equal(N.corNoTema(saude.cor, 'papel'), N.PALETA_CATS.find((p) => p.nome === 'Verde-água').papel);
});

test('corNoTema: uma cor de fora da paleta ganha a variante calculada, sempre com contraste ≥ 3:1 nos dois temas', () => {
  const amostra = ['#000000', '#ffffff', '#808080', '#104a53', '#5d3007', '#fffaf4', '#0a1c20', '#ff0000', '#00ff00', '#0000ff', '#123456', '#fedcba', '#a1b2c3', '#C0FFEE', N.COR_PADRAO];
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) amostra.push('#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''));
  for (const cor of amostra) {
    for (const tema of ['escuro', 'papel']) {
      const v = N.corNoTema(cor, tema);
      assert.match(v, HEX, cor);
      for (const f of N.FUNDOS_CATS[tema]) assert.ok(N.contraste(v, f) >= 3, `${cor} → ${v} (${tema}) contra ${f}`);
      // já legível: fica como é
      if (N.FUNDOS_CATS[tema].every((f) => N.contraste(cor, f) >= 3)) assert.equal(v, cor.toLowerCase(), cor + ' ' + tema);
    }
  }
  // a mesma cor dá sempre a mesma variante
  assert.equal(N.corNoTema('#104a53', 'escuro'), N.corNoTema('#104a53', 'escuro'));
  // a variante do escuro clareia e a do papel escurece (o tom continua)
  assert.ok(N.contraste(N.corNoTema('#104a53', 'escuro'), '#000000') > N.contraste('#104a53', '#000000'));
  assert.ok(N.contraste(N.corNoTema('#5bb8bd'.replace('5b', '5c'), 'papel'), '#ffffff') > N.contraste('#5cb8bd', '#ffffff'));
});

test('corNoTema: a variante é o mesmo tom misturado ao branco (escuro) ou ao preto (papel), só o que basta', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const legivel = (h, tema) => N.FUNDOS_CATS[tema].every((f) => N.contraste(h, f) >= N.CONTRASTE_CAT);
  const casos = [['#104a53', 'escuro'], ['#5d3007', 'escuro'], ['#3a1f5c', 'escuro'], ['#000000', 'escuro'],
    ['#5cb8bd', 'papel'], ['#fad9b9', 'papel'], ['#d3ba50', 'papel'], ['#ffffff', 'papel']];
  for (const [cor, tema] of casos) {
    assert.ok(!legivel(cor, tema), cor + ' precisa de variante no ' + tema);
    const alvo = tema === 'papel' ? 0 : 255;
    // os passos de 5% do caminho até o branco (escuro) ou o preto (papel)
    const passos = Array.from({ length: 21 }, (_, i) => hex(rgb(cor).map((v) => Math.round(v + (alvo - v) * i / 20))));
    const v = N.corNoTema(cor, tema);
    const i = passos.indexOf(v);
    assert.ok(i > 0, `${cor} (${tema}) → ${v}: é a cor misturada ao ${alvo ? 'branco' : 'preto'}`);
    assert.ok(legivel(v, tema) && !legivel(passos[i - 1], tema), `${cor} (${tema}) → ${v}: o primeiro passo legível`);
  }
});

test('corNoTema: cor inválida usa a cor padrão; a cor padrão é o cinza neutro de "Sem categoria", fora da paleta', () => {
  assert.equal(N.COR_PADRAO, '#718384');
  assert.ok(!N.PALETA_CATS.some((p) => p.escuro === N.COR_PADRAO || p.papel === N.COR_PADRAO));
  for (const x of [undefined, null, 7, '', 'azul', 'url(x)', '#12345', '#1234567']) {
    assert.equal(N.corNoTema(x, 'escuro'), N.corNoTema(N.COR_PADRAO, 'escuro'), String(x));
    assert.equal(N.corNoTema(x, 'papel'), N.corNoTema(N.COR_PADRAO, 'papel'), String(x));
  }
  // o cinza é legível nos dois temas, sem variante
  for (const tema of ['escuro', 'papel']) assert.equal(N.corNoTema(N.COR_PADRAO, tema), N.COR_PADRAO, tema);
  // nenhum tom da paleta se confunde com o cinza
  for (const p of N.PALETA_CATS) assert.ok(distancia(p.escuro, N.COR_PADRAO) >= 5, p.nome);
});

// ---------- nomes ----------
test('normalizarNomeCat e chaveNomeCat: uma linha, sem pontas; a chave ignora maiúsculas, acentos e espaços', () => {
  assert.equal(N.normalizarNomeCat('  Aulas \n de   forró\t'), 'Aulas de forró');
  for (const x of [undefined, null, 7, {}]) assert.equal(N.normalizarNomeCat(x), '');
  assert.equal(N.chaveNomeCat(' FORRÓ '), N.chaveNomeCat('forro'));
  assert.equal(N.chaveNomeCat('Saúde'), 'saude');
  assert.equal(N.chaveNomeCat('Torrefação  da  casa'), 'torrefacao da casa');
  assert.notEqual(N.chaveNomeCat('Forró'), N.chaveNomeCat('Forró 2'));
});

test('problemaNomeCat: de 1 a 24 caracteres, único sem contar maiúsculas e acentos', () => {
  const cats = deFabrica();
  assert.equal(N.problemaNomeCat('', cats), 'vazio');
  assert.equal(N.problemaNomeCat('   \n ', cats), 'vazio');
  assert.equal(N.problemaNomeCat(undefined, cats), 'vazio');
  assert.equal(N.problemaNomeCat('x'.repeat(24), cats), null);
  assert.equal(N.problemaNomeCat('x'.repeat(25), cats), 'longo');
  assert.equal(N.problemaNomeCat('  ' + 'x'.repeat(24) + '  ', cats), null, 'as pontas não contam');
  // repetido, nova ou mudando outra
  for (const n of ['forro', 'FORRÓ', ' Forró ', 'forró', 'SAUDE', 'Torrefacao', 'pessoal']) {
    assert.equal(N.problemaNomeCat(n, cats), 'repetido', n);
    assert.equal(N.problemaNomeCat(n, cats, 'pessoal') === null, n.toLowerCase() === 'pessoal', n);
  }
  assert.equal(N.problemaNomeCat('Aulas', cats), null);
  assert.equal(N.problemaNomeCat('Forró de sexta', cats), null);
  // a própria categoria pode ficar com o nome dela (mudando maiúsculas ou acentos)
  assert.equal(N.problemaNomeCat('FORRO', cats, 'forro'), null);
  // duas com o mesmo nome (de um backup antigo): cada uma pode manter o nome; trocar para ele, não
  const duplas = cats.concat([{ id: 'x', nome: 'forró', cor: '#5791ae' }]);
  assert.equal(N.problemaNomeCat('forró', duplas, 'x'), null);
  assert.equal(N.problemaNomeCat('Forró', duplas, 'forro'), null);
  assert.equal(N.problemaNomeCat('Forró', duplas, 'saude'), 'repetido');
  // id que não existe: conta como nova
  assert.equal(N.problemaNomeCat('Forró', cats, 'sumiu'), 'repetido');
});

// ---------- ids e cor livre ----------
test('novoIdCat: id novo que não existe, estável (só do instante e do sorteio) e sem laço infinito', () => {
  const cats = deFabrica();
  const id = N.novoIdCat(cats, 1700000000000, () => 0.5);
  assert.match(id, /^c[0-9a-z]+$/);
  assert.equal(N.novoIdCat(cats, 1700000000000, () => 0.5), id, 'mesmo instante e sorteio, mesmo id');
  const com = cats.concat([{ id, nome: 'A', cor: '#5791ae' }]);
  const outro = N.novoIdCat(com, 1700000000000, () => 0.5);
  assert.notEqual(outro, id);
  assert.ok(!com.some((c) => c.id === outro));
  const com2 = com.concat([{ id: outro, nome: 'B', cor: '#5791ae' }]);
  const terceiro = N.novoIdCat(com2, 1700000000000, () => 0.5);
  assert.ok(![id, outro].includes(terceiro));
  // sem argumentos, usa o relógio e o Math.random
  assert.match(N.novoIdCat(cats), /^c[0-9a-z]+$/);
  assert.notEqual(N.novoIdCat([]), '');
});

test('corLivre: o primeiro tom da paleta que nenhuma categoria usa; todos em uso, o primeiro', () => {
  assert.equal(N.corLivre(deFabrica()), N.PALETA_CATS.find((p) => !N.CATS_PADRAO.some((c) => c.cor === p.escuro)).escuro);
  assert.equal(N.corLivre([]), N.PALETA_CATS[0].escuro);
  const todas = N.PALETA_CATS.map((p, i) => ({ id: 'c' + i, nome: 'n' + i, cor: p.escuro.toUpperCase() }));
  assert.equal(N.corLivre(todas), N.PALETA_CATS[0].escuro);
  assert.equal(N.corLivre(todas.slice(1)), N.PALETA_CATS[0].escuro);
  assert.equal(N.corLivre(todas.filter((_, i) => i !== 5)), N.PALETA_CATS[5].escuro);
});

// ---------- criar e mudar ----------
test('salvarCat cria: nome normalizado, cor em minúsculas, id novo, no fim; a lista recebida não muda', () => {
  const cats = deFabrica();
  const antes = plano(cats);
  const r = N.salvarCat(cats, { nome: '  Aulas  de forró ', cor: '#5791AE' }, 1700000000000, () => 0.25);
  assert.ok(!r.erro);
  assert.equal(r.cats.length, antes.length + 1);
  assert.deepEqual(plano(r.cats.slice(0, -1)), antes);
  assert.deepEqual(plano(r.cat), { id: r.cat.id, nome: 'Aulas de forró', cor: '#5791ae' });
  assert.equal(r.cats.at(-1), r.cat);
  assert.equal(r.cat.id, N.novoIdCat(cats, 1700000000000, () => 0.25));
  assert.deepEqual(plano(cats), antes, 'pura');
});

test('salvarCat: até 12 categorias; a 13ª dá "limite"', () => {
  let cats = deFabrica();
  for (let i = 0, faltam = N.LIMITE_CATS - cats.length; i < faltam; i++) {
    const r = N.salvarCat(cats, { nome: 'Cat ' + i, cor: N.corLivre(cats) }, 1700000000000 + i);
    assert.ok(!r.erro, 'cria a ' + (cats.length + 1) + 'ª');
    cats = r.cats;
  }
  assert.equal(cats.length, N.LIMITE_CATS);
  assert.equal(N.LIMITE_CATS, 12);
  assert.deepEqual(plano(N.salvarCat(cats, { nome: 'Mais uma', cor: '#5791ae' })), { erro: 'limite' });
  // mudar continua valendo com 12
  const r = N.salvarCat(cats, { id: cats[11].id, nome: 'Renomeada', cor: '#5791ae' });
  assert.ok(!r.erro);
  assert.equal(r.cats.length, 12);
  assert.equal(new Set(cats.map((c) => c.id)).size, 12, 'ids distintos');
});

test('salvarCat muda: o mesmo id e o mesmo lugar, só o nome e a cor; campos desconhecidos ficam', () => {
  const cats = deFabrica();
  cats[2].extra = { de: 'versão futura' };
  const r = N.salvarCat(cats, { id: 'forro', nome: 'Forró pé de serra', cor: '#C35C51' });
  assert.ok(!r.erro);
  assert.deepEqual(plano(r.cats.map((c) => c.id)), ['pessoal', 'torrefacao', 'forro', 'saude', 'trabalho']);
  assert.deepEqual(plano(r.cat), { id: 'forro', nome: 'Forró pé de serra', cor: '#c35c51', extra: { de: 'versão futura' } });
  assert.deepEqual(plano(r.cats.filter((c) => c.id !== 'forro')), plano(cats.filter((c) => c.id !== 'forro')));
  assert.equal(cats[2].nome, 'Forró', 'pura');
  // trocar só maiúsculas ou acentos do próprio nome vale
  assert.equal(N.salvarCat(cats, { id: 'saude', nome: 'SAUDE', cor: '#fad9b8' }).cat.nome, 'SAUDE');
});

test('salvarCat: os erros (nome, cor, categoria que sumiu) não mudam nada', () => {
  const cats = deFabrica();
  const sc = (...a) => plano(N.salvarCat(...a));
  assert.deepEqual(sc(cats, { nome: ' ', cor: '#5791ae' }), { erro: 'vazio' });
  assert.deepEqual(sc(cats, { nome: 'x'.repeat(25), cor: '#5791ae' }), { erro: 'longo' });
  assert.deepEqual(sc(cats, { nome: 'saúde', cor: '#5791ae' }), { erro: 'repetido' });
  assert.deepEqual(sc(cats, { id: 'pessoal', nome: 'Forro', cor: '#5791ae' }), { erro: 'repetido' });
  for (const cor of [undefined, '', 'red', '#fff', 'url(x)', '#12345g']) assert.deepEqual(sc(cats, { nome: 'Nova', cor }), { erro: 'cor' }, String(cor));
  assert.deepEqual(sc(cats, { id: 'sumiu', nome: 'Nova', cor: '#5791ae' }), { erro: 'sumiu' });
  assert.deepEqual(plano(cats), plano(N.CATS_PADRAO));
});

// ---------- contar, apagar e mover, desfazer ----------
test('contarPorCat: cada compromisso (e cada ocorrência de série) conta; sem categoria não', () => {
  const n = N.contarPorCat([tar('a', { cat: 'forro' }), tar('b', { cat: 'forro' }), tar('c'), tar('d', { cat: null }), tar('e', { cat: undefined }), null]);
  assert.deepEqual(plano([...n.entries()].sort()), [['forro', 2], ['pessoal', 1]]);
  assert.equal(N.contarPorCat([]).size, 0);
  assert.equal(N.contarPorCat(undefined).size, 0);
});

const estadoComSerie = () => {
  const s = N.criarSerie({ titulo: 'Baile', data: HOJE, hora: '21:00', cat: 'forro', nota: '', fotos: [] }, { freq: 'semana', intervalo: 1, dias: [2], inicio: HOJE, fim: { tipo: 'vezes', n: 5 } }, HOJE, AGORA);
  const tarefas = [tar('a', { cat: 'forro', feito: true }), tar('b'), tar('c', { cat: 'forro', apagadoEm: 1765000000000 }), tar('d', { cat: 'saude' })].concat(s);
  return { tarefas, cats: deFabrica() };
};

test('apagarCat: os compromissos dela (vivos, na lixeira e cada ocorrência de série) vão para o destino; o resto fica igual', () => {
  const e = estadoComSerie();
  const antes = plano(e);
  const r = N.apagarCat(e, 'forro', 'pessoal');
  assert.deepEqual(plano(r.cats.map((c) => c.id)), ['pessoal', 'torrefacao', 'saude', 'trabalho']);
  const movidos = e.tarefas.filter((t) => t.cat === 'forro').map((t) => t.id);
  assert.equal(movidos.length, 2 + 5);
  assert.deepEqual(plano(r.desfazer.ids), movidos);
  assert.deepEqual(plano(r.desfazer.cat), { id: 'forro', nome: 'Forró', cor: '#c4659a' });
  assert.equal(r.desfazer.indice, 2);
  assert.equal(r.desfazer.destino, 'pessoal');
  r.tarefas.forEach((t, i) => {
    const o = e.tarefas[i];
    assert.equal(t.id, o.id, 'mesma ordem');
    if (movidos.includes(t.id)) assert.deepEqual(plano(t), Object.assign(plano(o), { cat: 'pessoal' }));
    else assert.equal(t, o, 'o mesmo objeto');
  });
  // a lixeira continua na lixeira, as séries continuam séries (nenhuma vira solta)
  assert.equal(r.tarefas.find((t) => t.id === 'c').apagadoEm, 1765000000000);
  assert.ok(r.tarefas.filter((t) => t.serie).every((t) => !t.serie.solta && t.cat === 'pessoal'));
  assert.deepEqual(plano(e), antes, 'pura');
});

test('apagarCat para "Sem categoria" (null) e apagar uma categoria sem uso', () => {
  const e = estadoComSerie();
  const r = N.apagarCat(e, 'forro', null);
  assert.ok(r.tarefas.filter((t) => r.desfazer.ids.includes(t.id)).every((t) => t.cat === null && Object.prototype.hasOwnProperty.call(t, 'cat')));
  assert.equal(r.desfazer.destino, null);
  const s = N.apagarCat(e, 'torrefacao', null);
  assert.deepEqual(plano(s.desfazer.ids), []);
  assert.ok(s.tarefas.every((t, i) => t === e.tarefas[i]), 'sem uso: nenhum compromisso muda');
  assert.deepEqual(plano(s.cats.map((c) => c.id)), ['pessoal', 'forro', 'saude', 'trabalho']);
});

test('apagarCat recusa: categoria que não existe, a única categoria, destino que não existe ou é ela mesma', () => {
  const e = estadoComSerie();
  assert.equal(N.apagarCat(e, 'sumiu', null), null);
  assert.equal(N.apagarCat(e, 'forro', 'forro'), null);
  assert.equal(N.apagarCat(e, 'forro', 'sumiu'), null);
  const uma = { tarefas: [tar('a')], cats: [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }] };
  assert.equal(N.apagarCat(uma, 'pessoal', null), null);
  // a lista que sobra nunca fica vazia (carregar a consideraria corrompida)
  let est = { tarefas: [], cats: deFabrica() };
  for (const id of ['pessoal', 'torrefacao', 'forro', 'trabalho']) est = N.apagarCat(est, id, null);
  assert.deepEqual(plano(est.cats.map((c) => c.id)), ['saude']);
  assert.equal(N.apagarCat(est, 'saude', null), null);
  assert.equal(N.carregar(JSON.stringify({ tarefas: [], cats: est.cats })).corrompido, false);
});

test('desfazerApagarCat devolve exatamente a categoria (no mesmo lugar) e as atribuições, para qualquer destino', () => {
  for (const [id, destino] of [['forro', 'pessoal'], ['forro', null], ['pessoal', 'saude'], ['saude', null], ['torrefacao', 'forro']]) {
    const e = estadoComSerie();
    const antes = plano(e);
    const r = N.apagarCat(e, id, destino);
    const volta = N.desfazerApagarCat({ tarefas: r.tarefas, cats: r.cats }, r.desfazer);
    assert.deepEqual(plano(volta), antes, id + ' → ' + destino);
    // as que não foram movidas continuam os mesmos objetos
    volta.tarefas.forEach((t, i) => { if (!r.desfazer.ids.includes(t.id)) assert.equal(t, r.tarefas[i]); });
  }
});

test('desfazerApagarCat: um compromisso mudado depois fica como está; a categoria que já voltou não duplica', () => {
  const e = estadoComSerie();
  const r = N.apagarCat(e, 'forro', 'pessoal');
  // depois de apagar, o usuário pôs "a" em Saúde (mudou)
  const tarefas = r.tarefas.map((t) => (t.id === 'a' ? Object.assign({}, t, { cat: 'saude' }) : t));
  const v = N.desfazerApagarCat({ tarefas, cats: r.cats }, r.desfazer);
  assert.equal(v.tarefas.find((t) => t.id === 'a').cat, 'saude');
  assert.ok(v.tarefas.filter((t) => r.desfazer.ids.includes(t.id) && t.id !== 'a').every((t) => t.cat === 'forro'));
  // um compromisso que saiu de vez (apagado de vez) não volta
  const semC = N.desfazerApagarCat({ tarefas: r.tarefas.filter((t) => t.id !== 'c'), cats: r.cats }, r.desfazer);
  assert.ok(!semC.tarefas.some((t) => t.id === 'c'));
  // outra janela já devolveu a categoria: não duplica
  const ja = N.desfazerApagarCat({ tarefas: r.tarefas, cats: deFabrica() }, r.desfazer);
  assert.equal(ja.cats.filter((c) => c.id === 'forro').length, 1);
  assert.equal(ja.cats.length, deFabrica().length);
  // a lista mudou de tamanho: a categoria volta para o lugar possível
  const poucas = N.desfazerApagarCat({ tarefas: [], cats: [deFabrica()[0]] }, r.desfazer);
  assert.deepEqual(plano(poucas.cats.map((c) => c.id)), ['pessoal', 'forro']);
});

test('depois de apagar e mover, a série continua no destino: o completar gera as próximas nele', () => {
  const s = N.criarSerie({ titulo: 'Remédio', data: HOJE, hora: '08:00', cat: 'saude', nota: '', fotos: [] }, { freq: 'dia', intervalo: 1, inicio: HOJE, fim: { tipo: 'nunca' } }, HOJE, AGORA);
  const r = N.apagarCat({ tarefas: s, cats: deFabrica() }, 'saude', 'pessoal');
  assert.ok(r.tarefas.every((t) => t.cat === 'pessoal'));
  // um ano depois, o completar acrescenta ocorrências: na categoria nova
  const depois = N.completarSeries(r.tarefas, '2027-12-08', new Date(2027, 11, 8, 10), []);
  assert.ok(depois.acrescentadas > 300);
  assert.ok(depois.tarefas.every((t) => t.cat === 'pessoal'));
  // a sugestão da rotina segue a categoria nova (a apagada não existe mais)
  const sug = N.sugerirTitulos(r.tarefas, 'rem', 3, r.cats, HOJE);
  assert.equal(sug[0].cat, 'pessoal');
});

// ---------- textos ----------
test('textoUsoCat, textosApagarCat e textoCatApagada', () => {
  assert.equal(N.textoUsoCat(0), 'Nenhum compromisso');
  assert.equal(N.textoUsoCat(1), '1 compromisso');
  assert.equal(N.textoUsoCat(14), '14 compromissos');
  assert.equal(N.textoUsoCat(14, 2), '14 compromissos · 2 nos Apagados');
  assert.equal(N.textoUsoCat(0, 1), 'Nenhum compromisso · 1 nos Apagados');
  assert.deepEqual(plano(N.textosApagarCat('Forró', 16)), { pergunta: 'Mover os 16 compromissos para:', nota: 'A categoria Forró será apagada.' });
  assert.deepEqual(plano(N.textosApagarCat('Forró', 1)), { pergunta: 'Mover o compromisso para:', nota: 'A categoria Forró será apagada.' });
  assert.equal(N.textosApagarCat('Forró', 16, 2).nota, '2 deles estão nos Apagados. A categoria Forró será apagada.');
  assert.equal(N.textosApagarCat('Forró', 16, 1).nota, '1 deles está nos Apagados. A categoria Forró será apagada.');
  assert.equal(N.textosApagarCat('Forró', 3, 3).nota, 'Todos estão nos Apagados. A categoria Forró será apagada.');
  assert.equal(N.textosApagarCat('Forró', 1, 1).nota, 'Ele está nos Apagados. A categoria Forró será apagada.');
  assert.equal(N.textoCatApagada(0, null), 'Categoria apagada');
  assert.equal(N.textoCatApagada(0, 'Pessoal'), 'Categoria apagada');
  assert.equal(N.textoCatApagada(16, 'Pessoal'), 'Categoria apagada: 16 compromissos foram para Pessoal');
  assert.equal(N.textoCatApagada(1, 'Pessoal'), 'Categoria apagada: 1 compromisso foi para Pessoal');
  assert.equal(N.textoCatApagada(16, null), 'Categoria apagada: 16 compromissos ficaram sem categoria');
  assert.equal(N.textoCatApagada(1, null), 'Categoria apagada: 1 compromisso ficou sem categoria');
});

// ---------- dados: carregar, backup e Juntar ----------
const muitas = (n, pre = 'k') => Array.from({ length: n }, (_, i) => ({ id: pre + i, nome: 'Cat ' + pre + i, cor: N.PALETA_CATS[i % N.PALETA_CATS.length].escuro }));

test('carregar: o formato { id, nome, cor } como sempre; categorias com id repetido ficam uma só (a primeira)', () => {
  const nova = { id: 'cloyw3v28i', nome: 'Aulas', cor: '#5791ae' };
  const r = N.carregar(JSON.stringify({ tarefas: [tar('a', { cat: nova.id })], cats: deFabrica().concat([nova]) }));
  assert.equal(r.corrompido, false);
  assert.deepEqual(plano(r.estado.cats.at(-1)), nova);
  const dup = N.carregar(JSON.stringify({ tarefas: [], cats: deFabrica().concat([{ id: 'forro', nome: 'Outro forró', cor: '#000000' }]) }));
  assert.equal(dup.corrompido, false);
  assert.deepEqual(plano(dup.estado.cats), plano(N.CATS_PADRAO));
  // mais de 30 (dado de fora) abre assim mesmo: nunca vira "corrompido" por isso
  const r40 = N.carregar(JSON.stringify({ tarefas: [], cats: muitas(40) }));
  assert.equal(r40.corrompido, false);
  assert.equal(r40.estado.cats.length, 40);
  // a lista vazia continua sendo corrompida (por isso a última categoria nunca é apagada)
  assert.equal(N.carregar(JSON.stringify({ tarefas: [], cats: [] })).corrompido, true);
});

test('validarBackup: até 30 categorias; mais que isso é recusado; id repetido fica um só', () => {
  const ok30 = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [], cats: muitas(30), fotos: {} });
  assert.equal(ok30.ok, true);
  assert.equal(ok30.cats.length, 30);
  assert.equal(N.LIMITE_CATS_ARQUIVO, 30);
  const r31 = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [], cats: muitas(31), fotos: {} });
  assert.deepEqual(plano(r31), { ok: false, erro: 'Backup com mais de 30 categorias.' });
  // 31 com uma repetida são 30 distintas: passa
  const rep = muitas(30).concat([{ id: 'k3', nome: 'De novo', cor: '#000000' }]);
  const r = N.validarBackup({ app: 'agenda', versao: 3, tarefas: [], cats: rep, fotos: {} });
  assert.equal(r.ok, true);
  assert.equal(r.cats.length, 30);
  assert.equal(r.cats.find((c) => c.id === 'k3').nome, 'Cat k3');
  // categoria inválida continua recusada antes da contagem
  assert.equal(N.validarBackup({ app: 'agenda', versao: 3, tarefas: [], cats: muitas(40).concat([{ id: 'x' }]), fotos: {} }).erro, 'Backup com categoria inválida.');
  // sem cats (v1), as de fábrica
  assert.deepEqual(plano(N.validarBackup({ app: 'agenda', versao: 1, tarefas: [] }).cats), deFabrica());
});

test('exportar → validarBackup leva as categorias novas, a ordem e as cores; o app antigo continua lendo', () => {
  let cats = deFabrica();
  cats = N.salvarCat(cats, { nome: 'Aulas', cor: N.corLivre(cats) }, 1700000000000, () => 0.5).cats;
  cats = N.salvarCat(cats, { id: 'forro', nome: 'Forró pé de serra', cor: '#c35c51' }).cats;
  const { tarefas } = N.apagarCat({ tarefas: [tar('a', { cat: 'torrefacao' }), tar('b', { cat: cats.at(-1).id })], cats }, 'torrefacao', null);
  cats = cats.filter((c) => c.id !== 'torrefacao');
  const arq = JSON.parse(N.exportar({ tarefas, cats }, AGORA).conteudo);
  assert.equal(arq.versao, 3);
  const v = N.validarBackup(arq);
  assert.equal(v.ok, true);
  assert.deepEqual(plano(v.cats), plano(cats));
  assert.deepEqual(plano(v.tarefas.map((t) => t.cat)), [null, cats.find((c) => c.nome === 'Aulas').id]);
  assert.equal(N.carregar(JSON.stringify({ tarefas, cats })).corrompido, false);
});

test('juntar continua juntando as categorias pelo id; catsJuntadas é a mesma regra', () => {
  const daqui = deFabrica().filter((c) => c.id !== 'forro').concat([{ id: 'c1', nome: 'Aulas', cor: '#5791ae' }]);
  const doArquivo = deFabrica().concat([{ id: 'c1', nome: 'Aulas (velho)', cor: '#000000' }, { id: 'c2', nome: 'Entregas', cor: '#80dcb0' }]);
  const j = N.juntar({ tarefas: [], cats: daqui }, { tarefas: [], cats: doArquivo });
  // as daqui ficam (na ordem e como estão); do arquivo, só as de id novo (a Forró apagada aqui volta, vazia)
  assert.deepEqual(plano(j.cats.map((c) => c.id)), ['pessoal', 'torrefacao', 'saude', 'trabalho', 'c1', 'forro', 'c2']);
  assert.equal(j.cats.find((c) => c.id === 'c1').nome, 'Aulas');
  assert.deepEqual(plano(N.catsJuntadas(daqui, doArquivo)), plano(j.cats));
  assert.deepEqual(plano(N.catsJuntadas(daqui, undefined)), plano(daqui));
  // a contagem que a interface confere antes de juntar
  assert.equal(N.catsJuntadas(muitas(12, 'a'), muitas(30, 'b')).length, 42);
  assert.equal(N.catsJuntadas(muitas(12, 'a'), muitas(12, 'a')).length, 12);
});
