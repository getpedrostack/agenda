import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarNucleo } from './nucleo.mjs';

// v36: as horas em que cabe. O app nunca oferece uma hora que já passou nem uma que esbarra em outro compromisso.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const HOJE = '2026-12-16'; // quarta
let n = 0;
const tar = (titulo, data, hora = null, fim = null, extra = {}) => Object.assign({ id: 'c' + ++n, titulo, data, hora, cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: n }, fim ? { fim } : {}, extra);
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const dia = (k) => N.somaDias(HOJE, k);
// As horas de costume: 7 h, 9 h e 19 h, com o 19 h na frente.
const costume = () => [...[1, 2, 3, 4].map((k) => tar('Ensaio', dia(-7 * k), '19:00', '21:00', { feito: true })), ...[3, 10, 17].map((k) => tar('Treino', dia(-k), '07:00', '08:00', { feito: true })), ...[5, 12].map((k) => tar('Reunião', dia(-k), '09:00', '10:00', { feito: true }))];
const serve = (ts, data, h, dura, agora) => (data !== HOJE || h > agora) && !N.textoConflito(ts, { data, hora: h, fim: dura ? N.fimDepoisDe(h, dura) : null });

test('horasQueCabem: num dia vazio, as horas de costume, da mais usada para a menos, e saem em ordem', () => {
  const r = plano(N.horasQueCabem(costume(), { data: dia(2), hoje: HOJE, agora: '10:20' }));
  assert.equal(r.length, 5);
  for (const h of ['07:00', '09:00', '19:00']) assert.ok(r.includes(h), h);
  assert.deepEqual(r, r.slice().sort());
  assert.equal(new Set(r).size, 5);
});

test('horasQueCabem: hoje, nada que já passou; e nunca uma hora ocupada', () => {
  const ts = [...costume(), tar('Aula', HOJE, '19:00', '20:00'), tar('Dentista', HOJE, '14:00', '14:45')];
  const r = plano(N.horasQueCabem(ts, { data: HOJE, hoje: HOJE, agora: '10:20' }));
  assert.equal(r.length, 5);
  for (const h of r) assert.ok(serve(ts, HOJE, h, null, '10:20'), h);
  assert.ok(!r.includes('19:00') && !r.includes('07:00'));
});

test('horasQueCabem: a duração inteira tem de caber', () => {
  const ts = [tar('Visita', dia(1), '10:00', '11:00'), tar('Almoço', dia(1), '13:00', '14:00')];
  const r = plano(N.horasQueCabem(ts, { data: dia(1), hoje: HOJE, agora: '10:20', dura: 180 }));
  assert.ok(r.length > 0);
  for (const h of r) assert.ok(serve(ts, dia(1), h, 180, '10:20'), h);
  assert.ok(!r.includes('08:00') && !r.includes('11:00'));
});

test('horasQueCabem: um dia cheio oferece menos, e nunca uma hora ruim', () => {
  const cheio = []; for (let h = 6; h < 23; h++) if (h !== 16) cheio.push(tar('Torra', dia(1), String(h).padStart(2, '0') + ':00', String(h + 1).padStart(2, '0') + ':00'));
  assert.deepEqual(plano(N.horasQueCabem(cheio, { data: dia(1), hoje: HOJE, agora: '10:20' })), ['16:00']);
  assert.deepEqual(plano(N.horasQueCabem(cheio, { data: dia(1), hoje: HOJE, agora: '10:20', dura: 90 })), []);
  assert.deepEqual(plano(N.horasQueCabem([], { data: HOJE, hoje: HOJE, agora: '23:10' })), [], 'no fim da noite de hoje não há o que oferecer');
});

test('horasQueCabem: o próprio compromisso não ocupa a hora dele; o de ontem que atravessa a meia-noite ocupa a madrugada', () => {
  const t = tar('Ensaio', dia(1), '19:00', '21:00');
  assert.ok(plano(N.horasQueCabem([...costume(), t], { id: t.id, data: dia(1), dura: 120, hoje: HOJE, agora: '10:20' })).includes('19:00'));
  assert.ok(!plano(N.horasQueCabem([...costume(), t], { data: dia(1), dura: 120, hoje: HOJE, agora: '10:20' })).includes('19:00'));
  const baile = tar('Baile', dia(0), '22:00', '08:30');
  assert.ok(!plano(N.horasQueCabem([...costume(), baile], { data: dia(1), hoje: HOJE, agora: '10:20' })).includes('07:00'));
});

test('horasQueCabem: num dia que já passou, as de costume que não coincidem (é o registro do que houve)', () => {
  const r = plano(N.horasQueCabem(costume(), { data: dia(-1), hoje: HOJE, agora: '10:20' }));
  for (const h of ['07:00', '09:00', '19:00']) assert.ok(r.includes(h), h);
});

test('horasQueCabem: em mil dias sorteados, nunca uma hora que não serve', () => {
  let semente = 7;
  const sorte = (k) => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente % k; };
  for (let i = 0; i < 1000; i++) {
    const ts = costume(), data = dia(sorte(3)), agora = String(sorte(24)).padStart(2, '0') + ':' + String(sorte(60)).padStart(2, '0'), dura = [null, 15, 30, 60, 90, 240][sorte(6)];
    for (let k = sorte(9); k > 0; k--) { const h = sorte(24) * 60 + 15 * sorte(4); ts.push(tar('X', dia(sorte(4) - 1), N.fimDepoisDe('00:00', h || 1440) || '00:00', sorte(3) ? N.fimDepoisDe(N.fimDepoisDe('00:00', h || 1440) || '00:00', 15 * (1 + sorte(12))) : null)); }
    const r = plano(N.horasQueCabem(ts, { data, dura, hoje: HOJE, agora }));
    assert.ok(r.length <= 5);
    assert.deepEqual(r, [...new Set(r)].sort());
    for (const h of r) assert.ok(serve(ts, data, h, dura, agora), data + ' ' + h + ' às ' + agora + ' com ' + dura);
  }
});

test('trazer para hoje: a hora que ainda vem fica; a que já passou sai, com o término, e o Desfazer devolve as duas', () => {
  const ts = [tar('Orçamento', dia(-6), '10:00', '10:30'), tar('Ligar', dia(-1), '15:00', '15:15'), tar('Conta', dia(-1)), tar('Aula', dia(-2), '09:00', null, { serie: { id: 's1', indice: 3, regra: { freq: 'semana', dias: [1], intervalo: 1, inicio: dia(-30), fim: { tipo: 'nunca' } }, ate: dia(100) } })];
  const antes = plano(ts), r = N.limparAtrasados(ts, HOJE, 'hoje', '10:20'), por = Object.fromEntries(r.tarefas.map((t) => [t.titulo, plano(t)]));
  assert.equal(r.n, 4);
  // os que ficam em hoje sem hora: os dois que a perderam e a Conta, que nunca teve. É o que o aviso diz, e o que o "Planejar" dele oferece
  assert.equal(r.semHora, 3);
  assert.deepEqual([por.Orçamento.data, por.Orçamento.hora, 'fim' in por.Orçamento], [HOJE, null, false]);
  assert.deepEqual([por.Ligar.data, por.Ligar.hora, por.Ligar.fim], [HOJE, '15:00', '15:15']);
  assert.deepEqual([por.Conta.data, por.Conta.hora], [HOJE, null]);
  assert.deepEqual([por.Aula.data, por.Aula.hora, por.Aula.serie.solta], [HOJE, null, true]);
  assert.deepEqual(plano(ts), antes, 'não muta a entrada');
  const d = N.desfazerLimpeza(r.tarefas, r.desfazer);
  assert.deepEqual(plano(d.tarefas), antes);
  assert.equal(d.mantidos, 0);
  // sem dizer a hora de agora, vale o de antes: a hora vai junto
  assert.equal(N.limparAtrasados(ts, HOJE, 'hoje').tarefas[0].hora, '10:00');
});

test('horaNoDestino: a hora vai junto; para hoje, se ela já passou, vale a próxima em que ele cabe', () => {
  const t = tar('Orçamento', dia(-6), '10:00', '11:00'), ctx = { hoje: HOJE, agora: '10:20' };
  const agenda = [t, tar('Torra', HOJE, '09:30', '10:45'), tar('Torra 2', HOJE, '11:00', '12:15'), tar('Reunião', dia(1), '10:00', '11:00')];
  assert.deepEqual(plano(N.horaNoDestino(agenda, t, HOJE, ctx)), { hora: '12:30', mudou: true, conflito: '' });
  assert.deepEqual(plano(N.horaNoDestino(agenda, t, dia(2), ctx)), { hora: '10:00', mudou: false, conflito: '' });
  const amanha = plano(N.horaNoDestino(agenda, t, dia(1), ctx));
  assert.equal(amanha.hora, '10:00', 'no conflito, a hora não muda sozinha: ele é dito');
  assert.match(amanha.conflito, /Reunião/);
  const tarde = Object.assign({}, t, { hora: '18:00', fim: '19:00' });
  assert.equal(N.horaNoDestino([tarde], tarde, HOJE, ctx).mudou, false);
  assert.deepEqual(plano(N.horaNoDestino([t], t, HOJE, { hoje: HOJE, agora: '22:40' })), { hora: null, mudou: true, conflito: '' }, 'sem lugar hoje: fica sem hora, e o botão diz');
  const semHora = tar('Conta', dia(-1));
  assert.deepEqual(plano(N.horaNoDestino([semHora], semHora, HOJE, ctx)), { hora: null, mudou: false, conflito: '' });
});
