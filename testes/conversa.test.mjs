// O controle da conversa (Nucleo.passoDaConversa): quem decide quando o microfone abre, quando a voz fala e quando se grava.
// As regras que nunca podem quebrar são conferidas também com milhares de sequências ao acaso, num telefone de mentira que atrasa,
// repete e perde eventos. Ver "Comportamentos protegidos" em ASSISTENTE_DE_VOZ.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

const N = carregarNucleo(), { conversaInicial, passoDaConversa } = N;
const passos = (evs, c = conversaInicial()) => { const efeitos = []; for (const ev of evs) { const r = passoDaConversa(c, typeof ev === 'function' ? ev(c) : ev); c = r.c; efeitos.push(...r.efeitos); } return { c, efeitos: efeitos.map((e) => e.tipo) }; };
const T = (tipo, mais = {}) => (c) => Object.assign({ tipo, turno: c.turno }, mais); // um evento do turno de agora
const CONFIRMA = { tipo: 'entendido', pergunta: { etapa: 'confirmacao' }, fala: 'Dentista, amanhã, às 9 horas. Posso marcar?', repergunta: 'Posso marcar?' };
const ATE_A_PERGUNTA = [{ tipo: 'tocar' }, T('micAbriu'), T('fimDaEscuta', { texto: 'dentista amanhã às nove' }), CONFIRMA];

test('um toque só: fala, ouve a pergunta, responde "pode marcar", e acaba', () => {
  const r = passos([...ATE_A_PERGUNTA, T('vozAcabou'), T('micAbriu'), T('fimDaEscuta', { texto: 'pode marcar' }), { tipo: 'salvar' }, { tipo: 'entendido', fala: 'Marcado.', encerrar: true }]);
  assert.deepEqual(r.efeitos, ['abrirMic', 'interpretar', 'falar', 'abrirMic', 'interpretar', 'gravar', 'falar', 'despedir']);
  assert.equal(r.c.estado, 'concluido');
  assert.equal(r.c.etapa, 'pedido');
});
test('concluído não abre o microfone de novo, venha o que vier atrasado', () => {
  const fim = passos([...ATE_A_PERGUNTA, { tipo: 'salvar' }, { tipo: 'entendido', fala: 'Marcado.', encerrar: true }]).c;
  for (const tipo of ['vozAcabou', 'fimDaEscuta', 'ouviu', 'micAbriu', 'salvar', 'mexer', 'cancelar']) {
    for (const turno of [undefined, fim.turno, fim.turno - 1]) { const r = passoDaConversa(fim, { tipo, turno, texto: 'pode marcar' }); assert.equal(r.efeitos.length, 0, tipo); assert.equal(r.c.estado, 'concluido', tipo); }
  }
});
test('voz, toque e a mesma resposta repetida: grava uma vez', () => {
  const r = passos([...ATE_A_PERGUNTA, T('vozAcabou'), T('micAbriu'), T('fimDaEscuta', { texto: 'pode marcar' }), { tipo: 'salvar' }, { tipo: 'salvar' }, T('fimDaEscuta', { texto: 'pode marcar' }), { tipo: 'salvar' }]);
  assert.equal(r.efeitos.filter((e) => e === 'gravar').length, 1);
  assert.equal(r.c.estado, 'salvando');
});
test('sem uma pergunta na mesa não há o que gravar', () => {
  assert.equal(passos([{ tipo: 'tocar' }, T('micAbriu'), { tipo: 'salvar' }]).efeitos.includes('gravar'), false);
  assert.equal(passos([{ tipo: 'salvar' }]).efeitos.length, 0);
});
test('silêncio na resposta: pergunta mais uma vez, e depois só espera um toque', () => {
  const silencio = [T('vozAcabou'), T('micAbriu'), T('fimDaEscuta', { texto: '', erro: 'no-speech' })], r = passos([...ATE_A_PERGUNTA, ...silencio, ...silencio]);
  assert.equal(r.efeitos.filter((e) => e === 'falar').length, 2);
  assert.equal(r.c.estado, 'esperando');
  assert.equal(r.c.etapa, 'confirmacao'); // a pergunta continua valendo
  assert.equal(passos([{ tipo: 'tocar' }], r.c).c.etapa, 'confirmacao');
});
test('sem permissão, sem rede ou sem microfone: avisa e para, sem insistir', () => {
  for (const erro of ['not-allowed', 'network', 'audio-capture', 'aborted', 'nao-abriu', 'sem-suporte']) {
    const r = passos([{ tipo: 'tocar' }, T('fimDaEscuta', { texto: '', erro })]);
    assert.deepEqual(r.efeitos, ['abrirMic', 'avisar'], erro);
    assert.equal(r.c.estado, 'erro', erro);
  }
});
test('não entendeu três vezes: para de insistir', () => {
  const nao = [T('vozAcabou'), T('micAbriu'), T('fimDaEscuta', { texto: 'azul panela' }), Object.assign({}, CONFIRMA, { naoEntendi: true })], r = passos([...ATE_A_PERGUNTA, ...nao, ...nao, ...nao]);
  assert.equal(r.c.estado, 'esperando');
  assert.equal(r.efeitos[r.efeitos.length - 1], 'avisar');
});
test('tocar no microfone enquanto ele fala cala a voz e escuta, sem perder a pergunta', () => {
  const r = passos([...ATE_A_PERGUNTA, { tipo: 'tocar' }]);
  assert.deepEqual(r.efeitos.slice(-2), ['calar', 'abrirMic']);
  assert.equal(r.c.etapa, 'confirmacao');
});
test('cancelar: a despedida termina de ser dita, mas cala se o microfone abrir de novo', () => {
  const r = passos([...ATE_A_PERGUNTA, { tipo: 'cancelar', fala: 'Tudo bem, não marquei nada.' }, { tipo: 'fechar' }]);
  assert.deepEqual(r.efeitos.slice(-2), ['calar', 'falar']); // calou a pergunta, disse a despedida, e fechar a folha não corta
  assert.deepEqual(passos([{ tipo: 'tocar' }], r.c).efeitos, ['calar', 'abrirMic']);
});
test('tocar em algo da tela, esconder o app ou fechar: o microfone fecha e a voz cala', () => {
  const ouvindo = passos([...ATE_A_PERGUNTA, T('vozAcabou'), T('micAbriu')]).c, falando = passos(ATE_A_PERGUNTA).c;
  for (const tipo of ['mexer', 'esconder', 'fechar', 'cancelar']) {
    assert.deepEqual(passos([{ tipo }], ouvindo).efeitos, ['fecharMic'], tipo);
    assert.deepEqual(passos([{ tipo }], falando).efeitos, ['calar'], tipo);
  }
  assert.equal(passos([{ tipo: 'fechar' }], ouvindo).c.etapa, 'pedido'); // fechou: a pergunta morre com a folha
  assert.equal(passos([{ tipo: 'mexer' }], ouvindo).c.etapa, 'confirmacao');
});

// ---- as regras que nunca quebram, com sequências ao acaso ----
test('vinte mil passos ao acaso: um microfone por vez, nunca com a voz, e uma gravação por pergunta', () => {
  let semente = 20261223;
  const acaso = (n) => { semente = (semente * 1103515245 + 12345) % 2147483648; return Math.floor(semente / 2147483648 * n); }, um = (xs) => xs[acaso(xs.length)];
  const vistos = new Set();
  for (let volta = 0; volta < 400; volta++) {
    let c = conversaInicial(), mic = null, voz = null, perguntas = 0, gravou = 0, toques = 0, abriuDepoisDoFim = false;
    const velhos = [];
    for (let k = 0; k < 50; k++) {
      // o telefone: às vezes responde no turno certo, às vezes um evento velho, às vezes um que não faz sentido
      const turno = velhos.length && acaso(4) === 0 ? um(velhos) : c.turno;
      const ev = um([
        () => ({ tipo: 'tocar' }), () => ({ tipo: 'escrever', texto: 'x' }), () => ({ tipo: 'micAbriu', turno }), () => ({ tipo: 'ouviu', turno }),
        () => ({ tipo: 'fimDaEscuta', turno, texto: um(['', 'pode marcar', 'x']), erro: um([null, 'no-speech', 'network', 'aborted']), eco: acaso(5) === 0 }),
        () => ({ tipo: 'fimDaEscuta', turno, texto: 'x' }), () => ({ tipo: 'vozAcabou', turno }), () => ({ tipo: 'salvar' }), () => ({ tipo: 'mexer' }),
        () => ({ tipo: 'esconder' }), () => ({ tipo: 'cancelar', fala: 'Tudo bem.' }), () => ({ tipo: 'fechar' }), () => CONFIRMA, () => CONFIRMA,
        () => ({ tipo: 'entendido', pergunta: { etapa: 'campo' }, fala: 'Para qual dia?', repergunta: 'Para qual dia?' }), () => ({ tipo: 'entendido', fala: 'Marcado.', encerrar: true }),
        () => Object.assign({}, CONFIRMA, { naoEntendi: true }), () => Object.assign({}, CONFIRMA, { ouvirJa: true }),
      ])();
      const antes = c, r = passoDaConversa(c, ev);
      c = r.c;
      vistos.add(c.estado);
      if (ev.turno !== undefined && ev.turno !== antes.turno) { assert.equal(r.efeitos.length, 0); assert.equal(c, antes); } // atrasado: nada muda
      if (ev.tipo === 'tocar' || ev.tipo === 'escrever') toques++;
      if (ev.tipo === 'fimDaEscuta' && !r.ignorado) mic = null;
      if (ev.tipo === 'vozAcabou' && !r.ignorado) voz = null;
      if (ev.tipo === 'entendido' && !r.ignorado && ev.pergunta) { perguntas++; }
      const contexto = () => volta + ':' + k + ' ' + antes.estado + ' + ' + JSON.stringify(ev) + ' → ' + c.estado + ' ' + JSON.stringify(r.efeitos);
      for (const e of r.efeitos) {
        if (e.tipo === 'fecharMic') mic = null;
        if (e.tipo === 'calar') voz = null;
        if (e.tipo === 'abrirMic') { assert.equal(mic, null, 'dois microfones: ' + contexto()); assert.equal(voz, null, 'microfone com a voz falando: ' + contexto()); mic = e.turno; velhos.push(e.turno); if (/^(?:concluido|cancelado)$/.test(antes.estado) && !/^(?:tocar|entendido)$/.test(ev.tipo)) abriuDepoisDoFim = true; }
        if (e.tipo === 'falar') { assert.equal(mic, null, 'a voz com o microfone aberto: ' + contexto()); voz = e.turno; velhos.push(e.turno); }
        if (e.tipo === 'gravar') { gravou++; assert.ok(gravou <= perguntas, 'gravou mais do que perguntou: ' + contexto()); assert.equal(c.estado, 'salvando'); assert.notEqual(antes.etapa, 'pedido', contexto()); }
      }
      assert.equal(/^(?:abrindo|ouvindo|terminando)$/.test(c.estado), mic !== null, 'o estado e o microfone discordam: ' + contexto());
      assert.equal(abriuDepoisDoFim, false, contexto());
      if (/^(?:inativo|concluido|cancelado|salvando|erro|esperando)$/.test(c.estado)) assert.equal(mic, null, contexto());
    }
    assert.ok(toques >= 0);
  }
  assert.deepEqual([...vistos].sort(), ['abrindo', 'cancelado', 'concluido', 'entendendo', 'erro', 'esperando', 'falando', 'inativo', 'ouvindo', 'salvando', 'terminando']); // passou por todos
});
