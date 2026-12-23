import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v31: o ponto na engrenagem. Três falhas que ninguém via sem abrir os Ajustes: os avisos que não chegam, os aparelhos que não se falam e a
// agenda sem cópia.
const N = carregarNucleo();
const DIA = 86400000, AGORA = new Date(2026, 11, 23, 10, 0).getTime();
const ha = (dias, horas = 0) => AGORA - dias * DIA - horas * 3600000;
const pede = (x) => { const r = N.oQuePede({ aqui: 'celular', agoraMs: AGORA, ...x }); return r && { ...r }; };
const foto = (ms) => 'f' + ms.toString(36).padStart(8, '0') + 'abcd';
const comp = (i, dias, mais = {}) => ({ id: 'c' + i, titulo: 'X', data: '2026-12-24', criadoEm: ha(dias), fotos: [], ...mais });
const varios = (n, dias, mais) => Array.from({ length: n }, (_, i) => comp(i, dias, mais));
const copia = (tarefas, dias, mais = {}) => pede({ copia: { tarefas, copiaEm: dias === null ? NaN : ha(dias), adiadoAte: 0, ...mais } });

test('nada a pedir: tudo em dia, ou desligado', () => {
  assert.equal(pede({}), null);
  assert.equal(pede({ avisos: { okEm: ha(0, 1), erro: null }, sinc: { okEm: ha(0, 1), erro: null } }), null);
  assert.equal(pede({ avisos: {}, sinc: {} }), null, 'ligados agora, ainda sem resposta');
});
test('os avisos: o que só a pessoa resolve pede já; o resto, depois de um dia', () => {
  for (const erro of ['bloqueado', 'semPermissao', 'convite']) assert.equal(pede({ avisos: { okEm: ha(0, 1), erro } }).tipo, 'avisos', erro);
  for (const erro of ['rede', 'interno', 'push', 'sw']) {
    assert.equal(pede({ avisos: { okEm: ha(0, 23), erro } }), null, erro + ' há 23 horas');
    assert.equal(pede({ avisos: { okEm: ha(1), erro } }).texto, 'Os avisos não estão chegando neste celular', erro);
  }
  assert.equal(pede({ avisos: { erro: 'rede' } }).tipo, 'avisos', 'nunca funcionou');
});
test('os aparelhos que não se falam, com o dia em que pararam', () => {
  assert.equal(pede({ sinc: { okEm: ha(0, 5), erro: 'rede' } }), null);
  assert.equal(pede({ sinc: { okEm: ha(1), erro: 'rede' } }).texto, 'A agenda deste celular não chega ao outro aparelho desde ontem');
  assert.equal(pede({ sinc: { okEm: ha(5), erro: 'rede' } }).texto, 'A agenda deste celular não chega ao outro aparelho desde sex 18 dez');
  assert.equal(pede({ sinc: { okEm: ha(0, 1), erro: 'cheio' } }).texto, 'A agenda deste celular não chega ao outro aparelho');
  assert.equal(N.textoSinc({ okEm: ha(0, 5), erro: 'rede' }, false, AGORA).alerta, false);
  assert.match(N.textoSinc({ okEm: ha(5), erro: 'rede' }, false, AGORA).texto, /^Sem falar com o servidor desde sex 18 dez\./);
  assert.equal(N.textoSinc({ okEm: ha(5), erro: 'rede' }, false, AGORA).alerta, true);
});
test('sem nenhum backup: dez compromissos ou uma foto', () => {
  assert.equal(copia(varios(9, 3), null), null);
  assert.equal(copia(varios(10, 3), null).texto, '10 compromissos estão só neste celular');
  assert.equal(copia([comp(1, 3, { fotos: [foto(ha(3))] })], null).texto, '1 compromisso e 1 foto estão só neste celular');
});
test('com backup: 14 dias com bastante coisa nova, 30 com qualquer coisa', () => {
  assert.equal(copia(varios(10, 3), 13), null);
  assert.deepEqual(copia(varios(10, 3), 14), { tipo: 'copia', texto: 'O último backup foi há 14 dias', detalhe: 'De lá para cá, 10 compromissos.' });
  assert.equal(copia(varios(9, 3), 20), null);
  assert.equal(copia([comp(1, 40, { fotos: [foto(ha(1)), foto(ha(2)), foto(ha(3))] })], 20).detalhe, 'De lá para cá, 3 fotos.');
  assert.equal(copia([comp(1, 3)], 29), null);
  assert.equal(copia([comp(1, 3)], 30).detalhe, 'De lá para cá, 1 compromisso.');
  assert.equal(copia(varios(20, 50), 40), null, 'nada mudou desde então');
});
test('a série conta uma vez, e os apagados não contam', () => {
  const serie = Array.from({ length: 52 }, (_, i) => comp(i, 3, { id: 's1-' + i, serie: { id: 's1', regra: {}, indice: i } }));
  assert.equal(copia(serie, null), null);
  assert.equal(copia(varios(12, 3, { apagadoEm: AGORA }), null), null);
});
test('"Agora não" vale até o dia marcado, e só para o backup', () => {
  assert.equal(copia(varios(30, 3), null, { adiadoAte: AGORA + 1 }), null);
  assert.equal(copia(varios(30, 3), null, { adiadoAte: AGORA - 1 }).tipo, 'copia');
});
test('uma coisa por vez, a mais séria primeiro', () => {
  const tudo = { avisos: { erro: 'bloqueado' }, sinc: { erro: 'cheio' }, copia: { tarefas: varios(30, 3), copiaEm: NaN, adiadoAte: 0 } };
  assert.equal(pede(tudo).tipo, 'avisos');
  assert.equal(pede({ ...tudo, avisos: null }).tipo, 'sinc');
  assert.equal(pede({ copia: tudo.copia }).tipo, 'copia');
});
test('a linha do último backup diz há quanto tempo e o que veio depois', () => {
  const t = (tarefas, em) => N.textoUltimaCopia(tarefas, em, AGORA);
  assert.equal(t([], NaN), 'Nenhum backup ainda');
  assert.equal(t(varios(2, 3), ha(0)), 'Último backup: hoje · nada novo desde então');
  assert.equal(t(varios(2, 0), ha(1)), 'Último backup: ontem · 2 compromissos desde então');
  assert.equal(t([comp(1, 3, { fotos: [foto(ha(3))] })], ha(23)), 'Último backup: há 23 dias · 1 compromisso e 1 foto desde então');
});
