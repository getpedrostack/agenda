import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// T9: carrega o sw.js como o núcleo é carregado: o arquivo inteiro roda num contexto que faz as vezes do
// ServiceWorkerGlobalScope (self é o próprio global), sem rede, cache nem IndexedDB. Os ouvintes ficam em `ouvintes`
// (por tipo), e AvisosSW volta para os testes: as funções puras e os tratadores, que recebem o ambiente por parâmetro.
// `extra` troca ou acrescenta globais (clients, registration…) para os testes que passam pelos ouvintes.
export const ESCOPO = 'http://localhost:8765/agenda/';
export function carregarSW(extra = {}) {
  const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const ouvintes = {};
  const avisos = []; // o que o sw.js escreveu com console.warn
  const g = {
    console: { warn: (...a) => avisos.push(a.map(String).join(' ')), log() {}, error: (...a) => avisos.push(a.map(String).join(' ')) },
    URL, setTimeout, clearTimeout,
    addEventListener(tipo, fn) { (ouvintes[tipo] = ouvintes[tipo] || []).push(fn); },
    location: new URL('sw.js', ESCOPO),
    registration: { scope: ESCOPO },
    clients: {},
    skipWaiting() {},
  };
  Object.assign(g, extra);
  g.self = g;
  const ctx = vm.createContext(g);
  const AvisosSW = vm.runInContext(src + '\n;AvisosSW;', ctx, { filename: 'sw.js' });
  return { AvisosSW, ouvintes, avisos, global: g, valor: (expr) => vm.runInContext(expr, ctx) };
}
