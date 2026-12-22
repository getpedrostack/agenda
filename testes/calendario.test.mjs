import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// v26 (22/12/2026): o calendário do app no lugar do calendário do aparelho, nos cinco lugares em que se escolhe um dia.
const N = carregarNucleo();
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('meses para a frente e para trás: o dia 31 vira o último do mês que não o tem', () => {
  assert.equal(N.somaMeses('2026-12-22', 1), '2027-01-22');
  assert.equal(N.somaMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(N.somaMeses('2028-01-31', 1), '2028-02-29');
  assert.equal(N.somaMeses('2026-01-15', -1), '2025-12-15');
  assert.equal(N.somaMeses('2028-02-29', 12), '2029-02-28');
  assert.equal(N.somaMeses('2026-12-01', 0), '2026-12-01');
});

test('as teclas andam como no padrão de calendário: setas, começo e fim da semana, mês e ano', () => {
  const anda = (tecla, opcoes) => N.andarNoCalendario('2026-12-22', tecla, opcoes); // uma terça
  assert.deepEqual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((t) => anda(t)), ['2026-12-21', '2026-12-23', '2026-12-15', '2026-12-29']);
  assert.deepEqual(['Home', 'End'].map((t) => anda(t)), ['2026-12-20', '2026-12-26']);
  assert.deepEqual(['PageUp', 'PageDown'].map((t) => anda(t)), ['2026-11-22', '2027-01-22']);
  assert.deepEqual(['PageUp', 'PageDown'].map((t) => anda(t, { shift: true })), ['2025-12-22', '2027-12-22']);
  assert.deepEqual(['Enter', ' ', 'Tab', 'Escape', 'a', '5'].map((t) => anda(t)), [null, null, null, null, null, null]);
});

test('em "Até uma data…", nenhuma tecla passa do primeiro dia que vale', () => {
  const teclas = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
  for (let i = 0; i < 400; i++) {
    const min = N.somaDias('2026-12-22', i), de = N.somaDias(min, i % 9);
    for (const tecla of teclas) for (const shift of [false, true]) {
      const para = N.andarNoCalendario(de, tecla, { shift, min });
      assert.match(para, /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      assert.ok(para >= min, `${tecla} de ${de}: ${para} é antes de ${min}`);
    }
  }
});

test('a grade tem sempre 6 semanas inteiras, de domingo a sábado, com o mês todo dentro: trocar de mês não muda o tamanho', () => {
  for (let ano = 2024; ano < 2064; ano++) for (let mes = 0; mes < 12; mes++) {
    const g = N.gradeMes(ano, mes, 6);
    assert.equal(g.length, 42);
    assert.equal(N.deIso(g[0].data).getDay(), 0);
    g.forEach((c, i) => i && assert.equal(N.somaDias(g[i - 1].data, 1), c.data));
    assert.equal(g.filter((c) => c.doMes).length, new Date(ano, mes + 1, 0).getDate());
  }
  assert.equal(N.gradeMes(2026, 11).length, 35); // a tela do Mês continua com as semanas que o mês pede
});

test('nenhum campo abre o calendário do aparelho: os cinco lugares abrem o do app', () => {
  assert.doesNotMatch(html, /type="date"|\.type = 'date'|showPicker/);
  const chamadas = [...html.matchAll(/abrirCalendario(?:Copia)?\((\$outraBt|\$repAteBt|e\.currentTarget)/g)].map((m) => m[1]);
  assert.deepEqual(chamadas.sort(), ['$outraBt', '$repAteBt', 'e.currentTarget', 'e.currentTarget', 'e.currentTarget']);
  for (const id of ['f-outra-bt', 'f-rep-ate-bt', 'f-dup-escolher', 'fi-escolher', 'fi-dup-escolher']) {
    assert.match(html, new RegExp('<button[^>]*id="' + id + '"[^>]*aria-expanded="false"|<button[^>]*aria-expanded="false"[^>]*id="' + id + '"'), id);
  }
});

// v26, depois da revisão: trocar o 6 da grade, soltar o "min" ou entregar a escolha ao campo errado passava despercebido por aqui.
test('cada lugar abre o calendário do seu jeito: o dia que mostra como escolhido, de quando em diante vale e a quem entrega a escolha', () => {
  const ui = html.match(/<script id="ui">([\s\S]*?)<\/script>/)[1], trecho = (de, ate) => { const i = ui.indexOf(de); assert.ok(i >= 0, de); return ui.slice(i, ui.indexOf(ate, i)); };
  const pinta = trecho('function pintarCalendario() {', '\n}\n');
  assert.match(pinta, /Nucleo\.gradeMes\(ano, d\.getMonth\(\), 6\)/);
  assert.match(pinta, /b\.disabled = !!min && c\.data < min;/);
  assert.match(pinta, /b\.setAttribute\('aria-pressed', c\.data === quadro\.dia \? 'true' : 'false'\)/);
  const outra = trecho("$outraBt.addEventListener('click'", '\n} }); });');
  assert.match(outra, /dia: inicioDaFolha\(\), escolher: \(iso\) => \{\s*escolherDia\(iso, true\);/);
  const ate = trecho('abrirCalendario($repAteBt', '});');
  assert.match(ate, /folha\.rep\.fim\.tipo === 'data' && ate >= inicio \? ate : null/); // sem fim escolhido, nenhum dia aparece como escolhido
  assert.match(ate, /min: inicioDaFolha,/);
  assert.match(ate, /folha\.rep\.fim\.tipo = 'data'; folha\.rep\.fim\.data = iso; mudouRepete\(\);/);
  assert.match(trecho("document.getElementById('fi-escolher').addEventListener", '\n'), /dia: t\.data, escolher: moverDaFicha/);
  assert.match(trecho('function abrirCalendarioCopia(', '\n}\n'), /dia: null, abreEm: t\.data < hoje \? hoje : t\.data, escolher \}/);
});

test('nenhuma grade do formulário sobra com um buraco: o que não é par ocupa a linha inteira', () => {
  for (const id of ['f-rep-tipos', 'f-rep-fim']) {
    const grupo = html.slice(html.indexOf('id="' + id + '"')).split('</div>')[0];
    const chips = [...grupo.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1]);
    const inteiras = chips.filter((c) => /\blarga\b/.test(c)).length;
    assert.ok(chips.length > 2, id);
    assert.equal((chips.length - inteiras) % 2, 0, `${id}: ${chips.length} opções, ${inteiras} de linha inteira`);
  }
});

test('avisos bloqueados: o caminho é o do aparelho em que a pessoa está', () => {
  assert.match(N.textoErroAvisos('bloqueado'), /Toque e segure o ícone/);
  assert.match(N.textoErroAvisos('bloqueadoIos'), /Ajustes › Notificações › Agenda/);
  assert.match(N.textoErroAvisos('bloqueadoMesa'), /ícone ao lado do endereço/);
  assert.doesNotMatch(N.textoErroAvisos('bloqueadoMesa'), /[Tt]oque/);
});
