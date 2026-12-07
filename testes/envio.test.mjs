import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo();

test('U29: o arquivo enviado sai como .txt, com o mesmo nome do backup', () => {
  assert.equal(N.nomeParaEnviar('agenda-backup-2026-12-07.json'), 'agenda-backup-2026-12-07.txt');
  assert.equal(N.nomeParaEnviar('agenda-backup-2026-12-07.JSON'), 'agenda-backup-2026-12-07.txt');
  assert.equal(N.nomeParaEnviar('agenda-backup'), 'agenda-backup.txt');
  // o nome vem de exportar, que não muda
  const { nome } = N.exportar({ tarefas: [], cats: N.CATS_PADRAO }, new Date(2026, 11, 7, 9, 0));
  assert.equal(nome, 'agenda-backup-2026-12-07.json');
  assert.equal(N.nomeParaEnviar(nome), 'agenda-backup-2026-12-07.txt');
});

test('U29: tamanho em MB com vírgula; abaixo de 0,1 MB vira "menos de 0,1 MB"', () => {
  assert.equal(N.textoMB(0), 'menos de 0,1 MB');
  assert.equal(N.textoMB(2048), 'menos de 0,1 MB');
  assert.equal(N.textoMB(0.1 * 1024 * 1024), '0,1 MB');
  assert.equal(N.textoMB(1.44 * 1024 * 1024), '1,4 MB');
  assert.equal(N.textoMB(12.06 * 1024 * 1024), '12,1 MB');
  assert.equal(N.textoMB(undefined), 'menos de 0,1 MB');
});

test('U29: desfecho do compartilhar pelo nome do erro', () => {
  assert.equal(N.desfechoEnvio(null), 'compartilhado');
  assert.equal(N.desfechoEnvio(undefined), 'compartilhado');
  assert.equal(N.desfechoEnvio('AbortError'), 'cancelado');
  assert.equal(N.desfechoEnvio('NotAllowedError'), 'pronto');
  assert.equal(N.desfechoEnvio('DataError'), 'baixar');
  assert.equal(N.desfechoEnvio('TypeError'), 'baixar');
  assert.equal(N.desfechoEnvio('Error'), 'baixar');
});
