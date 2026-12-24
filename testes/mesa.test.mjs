import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarNucleo } from './nucleo.mjs';

// v33: as regras da versão para computador (vistas de 1, 3, 5 e 7 dias, grade de 24 h, tempo livre, filtros, preferências). A tela só
// desenha: o que decide está aqui.
const N = carregarNucleo();
const plano = (x) => JSON.parse(JSON.stringify(x));
const H = '2026-12-16'; // quarta
const t = (id, hora, fim, extra = {}) => ({ id, titulo: id, data: H, hora, ...(fim ? { fim } : {}), cat: 'pessoal', nota: '', fotos: [], feito: false, criadoEm: 1, ...extra });

// ---------- as vistas ----------
test('semana: n dias seguidos, e sete quando ninguém diz quantos', () => {
  const ts = [t('a', '09:00'), t('b', '08:00', null, { data: '2026-12-18' })];
  assert.equal(N.semana(ts, H).length, 7);
  assert.deepEqual(plano(N.semana(ts, H, 3)).map((d) => [d.data, d.tarefas.map((x) => x.id)]), [[H, ['a']], ['2026-12-17', []], ['2026-12-18', ['b']]]);
  assert.equal(N.semana(ts, H, 1).length, 1);
});
test('inicioDaVista: um dia e três começam no dia; a semana de trabalho, na segunda; a de sete, conforme a escolha', () => {
  const v = (iso, n, comeco) => N.inicioDaVista(iso, { n, comeco, hoje: H });
  assert.equal(v('2026-12-19', 1), '2026-12-19');
  assert.equal(v('2026-12-19', 3), '2026-12-19');
  assert.equal(v(H, 5), '2026-12-14', 'segunda da mesma semana');
  assert.equal(v('2026-12-14', 5), '2026-12-14');
  assert.equal(v('2026-12-19', 5), '2026-12-21', 'no sábado, a semana que vem');
  assert.equal(v('2026-12-20', 5), '2026-12-21', 'no domingo também');
  assert.equal(v('2026-12-20', 7, 'hoje'), H, 'os sete dias a partir de hoje');
  assert.equal(v('2026-12-23', 7, 'hoje'), '2026-12-23');
  assert.equal(v('2026-12-15', 7, 'hoje'), '2026-12-09');
  assert.equal(v(H, 7, 'dom'), '2026-12-13');
  assert.equal(v('2026-12-20', 7, 'dom'), '2026-12-20');
  assert.equal(v(H, 7, 'seg'), '2026-12-14');
  assert.equal(v('2026-12-20', 7, 'seg'), '2026-12-14', 'o domingo fecha a semana que começa na segunda');
  for (let i = 0; i < 40; i++) for (const n of [1, 3, 5, 7]) for (const c of ['hoje', 'dom', 'seg']) {
    const iso = N.somaDias('2026-12-01', i), ini = v(iso, n, c), d = N.diasEntre(ini, iso);
    if (n !== 5 || N.deIso(iso).getDay() % 6) assert.ok(d >= 0 && d < n, iso + ' fora da vista de ' + n + ' (' + c + ')');
  }
  assert.deepEqual([1, 3, 5, 7].map(N.passoDaVista), [1, 3, 7, 7]);
});
test('tituloDaVista: a data inteira num dia; o mês, o ano e os dias nas outras', () => {
  assert.deepEqual(plano(N.tituloDaVista(H, 1)), { titulo: 'Quarta-feira, 16 de dezembro de 2026', dias: '' });
  assert.equal(N.tituloDaVista('2026-12-19', 1).titulo, 'Sábado, 19 de dezembro de 2026');
  assert.deepEqual(plano(N.tituloDaVista(H, 7)), { titulo: 'Dezembro de 2026', dias: '16 – 22 dez' });
  assert.deepEqual(plano(N.tituloDaVista('2026-11-28', 7)), { titulo: 'Novembro – dezembro de 2026', dias: '28 nov – 4 dez' });
  assert.deepEqual(plano(N.tituloDaVista('2026-12-28', 7)), { titulo: 'Dezembro de 2026 – janeiro de 2027', dias: '28 dez – 3 jan' });
});

// ---------- a grade ----------
test('gradeDaSemana inteira: 00 a 24 h, e o que atravessa a meia-noite continua no dia seguinte', () => {
  const baile = t('baile', '22:00', '02:00'), dias = N.semana([baile, t('cedo', '01:00', '03:00', { data: '2026-12-17' })], H, 2);
  const g = plano(N.gradeDaSemana(dias, null, { inteira: true }));
  assert.deepEqual([g.de, g.ate], [0, 24]);
  assert.deepEqual(g.dias[0].blocos.map((b) => [b.t.id, b.de, b.dura, b.atravessa, b.resto]), [['baile', 22, 2, true, undefined]]);
  assert.deepEqual(g.dias[1].blocos.map((b) => [b.t.id, b.de, b.dura, b.faixa, b.faixas, b.resto]), [['baile', 0, 2, 0, 2, true], ['cedo', 1, 2, 1, 2, undefined]]);
  // o que vem da véspera do primeiro dia
  const s = plano(N.gradeDaSemana(N.semana([baile], '2026-12-17', 1), null, { inteira: true, vespera: [baile] }));
  assert.deepEqual(s.dias[0].blocos.map((b) => [b.t.id, b.de, b.dura, b.resto]), [['baile', 0, 2, true]]);
  // sem término dito, a hora a mais é suposição: não aparece no dia seguinte
  const sem = plano(N.gradeDaSemana(N.semana([t('x', '23:30')], '2026-12-17', 1), null, { inteira: true, vespera: [t('x', '23:30')] }));
  assert.deepEqual(sem.dias[0].blocos, []);
  // sem pedir a grade inteira, nada muda
  assert.deepEqual(plano(N.gradeDaSemana(dias)), plano(N.gradeDaSemana(dias, null)));
  assert.equal(plano(N.gradeDaSemana(dias)).dias[1].blocos.length, 1);
});
test('a proporção da grade: 60 minutos são o dobro de 30, em qualquer hora', () => {
  const g = plano(N.gradeDaSemana([{ data: H, tarefas: [t('a', '08:00', '09:00'), t('b', '14:00', '14:30'), t('c', '18:00', '21:00')] }], null, { inteira: true }));
  const [a, b, c] = g.dias[0].blocos;
  assert.equal(a.dura, 2 * b.dura);
  assert.equal(c.dura, 3 * a.dura);
  assert.deepEqual([a.de, b.de, c.de], [8, 14, 18]);
});
test('horaNaGrade com encaixe de 5, 10, 15 e 30 minutos', () => {
  const h = (y, passo) => N.horaNaGrade(y, 24 * 48, 0, 24, passo); // 48 px por hora
  assert.equal(h(48 * 9 + 14, 5), '09:20');
  assert.equal(h(48 * 9 + 14, 10), '09:20');
  assert.equal(h(48 * 9 + 14), '09:15');
  assert.equal(h(48 * 9 + 14, 30), '09:30');
  assert.equal(h(24 * 48, 30), '23:30', 'nunca 24:00');
});
test('trechoNaGrade: o intervalo arrastado, para cima ou para baixo, sempre no encaixe e dentro do dia', () => {
  const g = (a, b, passo) => plano(N.trechoNaGrade(a * 48, b * 48, 24 * 48, 0, 24, passo));
  assert.deepEqual(g(19, 20), { hora: '19:00', fim: '20:00', dura: 60 });
  assert.deepEqual(g(20, 19), { hora: '19:00', fim: '20:00', dura: 60 }, 'de baixo para cima');
  assert.deepEqual(g(14.05, 15.1), { hora: '14:00', fim: '15:15', dura: 75 });
  assert.deepEqual(g(9, 9), { hora: '09:00', fim: '09:15', dura: 15 }, 'nunca vazio');
  assert.deepEqual(g(22, 30), { hora: '22:00', fim: '00:00', dura: 120 }, 'até o pé do dia');
  assert.deepEqual(g(24, 24, 30), { hora: '23:30', fim: '00:00', dura: 30 });
  assert.deepEqual(g(9.02, 9.4, 30), { hora: '09:00', fim: '09:30', dura: 30 });
});
test('esticar: a borda de baixo muda o término, a de cima muda o começo, e nenhuma vira do avesso', () => {
  const a = t('a', '19:00', '20:00'), e = (x, b, min, p) => plano(N.esticar(x, b, min, p));
  assert.deepEqual(e(a, 'fim', 20 * 60 + 30), { hora: '19:00', fim: '20:30' });
  assert.deepEqual(e(a, 'fim', 18 * 60), { hora: '19:00', fim: '19:15' }, 'nunca menos que um encaixe');
  assert.deepEqual(e(a, 'fim', 18 * 60, 5), { hora: '19:00', fim: '19:05' });
  assert.deepEqual(e(a, 'fim', 1440), { hora: '19:00', fim: '00:00' });
  assert.deepEqual(e(a, 'inicio', 18 * 60), { hora: '18:00', fim: '20:00' }, 'o término fica');
  assert.deepEqual(e(a, 'inicio', 22 * 60), { hora: '19:45', fim: '20:00' });
  assert.deepEqual(e(t('b', '09:00'), 'fim', 11 * 60), { hora: '09:00', fim: '11:00' }, 'sem término dito, a borda define um');
  assert.deepEqual(e(t('c', '22:00', '02:00'), 'inicio', 21 * 60), { hora: '21:00', fim: '02:00' }, 'o que atravessa a meia-noite continua até lá');
  for (const [b, m] of [['fim', 0], ['fim', 5000], ['inicio', 0], ['inicio', 5000]]) for (const p of [5, 10, 15, 30]) {
    const r = Object.assign({}, a, N.esticar(a, b, m, p));
    assert.ok(N.duracaoDe(r) >= p, b + ' ' + m + ' ' + p + ': ' + r.hora + '–' + r.fim);
  }
});

// ---------- o tempo do dia ----------
const DIA = [
  t('torra', '08:00', '10:00', { onde: 'Torrefação' }), t('entrega', '10:00', '10:30', { onde: 'Centro' }), t('dentista', '14:00', '15:00', { onde: 'Clínica' }), t('reuniao', '14:30', '15:30'),
  t('ligar', null), t('feito', '07:00', '07:30', { feito: true, estado: 'feito' }), t('ensaio', '19:00'), t('apagado', '16:00', '17:00', { apagadoEm: 5 }),
];
test('resumoDoDia: agora, próximo, ocupado sem contar em dobro, livres, conflitos e o que não tem folga', () => {
  const r = plano(N.resumoDoDia(DIA, H, { hoje: H, agora: '14:40' }));
  assert.deepEqual(r.agora.map((x) => x.id), ['dentista', 'reuniao']);
  assert.equal(r.proximo.id, 'ensaio');
  assert.equal(r.ocupado, 120 + 30 + 90 + 60, 'o que coincide conta uma vez; o feito e o apagado, nenhuma');
  assert.deepEqual(r.livres, [['15:30', '19:00'], ['20:00', '22:00']]);
  assert.deepEqual(r.conflitos.map((p) => p.map((x) => x.id)), [['dentista', 'reuniao']]);
  assert.deepEqual(r.seguidos.map((p) => p.map((x) => x.id)), [['torra', 'entrega']]);
  assert.deepEqual(r.semHora.map((x) => x.id), ['ligar']);
  assert.deepEqual([r.abertos, r.feitos, r.doDia.length], [6, 1, 7]);
});
test('resumoDoDia: outro dia não tem "agora", o que passou não tem livres, e o dia vazio é todo livre', () => {
  const amanha = plano(N.resumoDoDia(DIA.map((x) => ({ ...x, data: '2026-12-17' })), '2026-12-17', { hoje: H, agora: '14:40' }));
  assert.deepEqual([amanha.agora, amanha.proximo.id], [[], 'torra']);
  assert.deepEqual(amanha.livres[0], ['07:00', '08:00']);
  assert.deepEqual(plano(N.resumoDoDia(DIA, H, { hoje: '2026-12-20', agora: '10:00' })).livres, []);
  const vazio = plano(N.resumoDoDia([], H, { hoje: '2026-12-10', agora: '10:00' }));
  assert.deepEqual([vazio.livres, vazio.ocupado, vazio.proximo], [[['07:00', '22:00']], 0, null]);
});
test('resumoDoDia: a hora que o app supõe não acusa conflito; a mesma hora, sim', () => {
  const c = (...ts) => plano(N.resumoDoDia(ts, H, { hoje: '2026-12-10' })).conflitos.length;
  assert.equal(c(t('a', '09:00'), t('b', '09:30')), 0, 'sem término dito, 09:30 pode não bater');
  assert.equal(c(t('a', '09:00'), t('b', '09:00')), 1);
  assert.equal(c(t('a', '09:00', '10:00'), t('b', '09:30')), 1);
  assert.equal(c(t('a', '09:00', '10:00'), t('b', '10:00')), 0, 'emendado não é conflito');
  assert.equal(c(t('baile', '23:00', '02:00', { data: '2026-12-15' }), t('b', '01:00')), 1, 'o que vem da véspera também conta');
});
test('o que atravessa a meia-noite ocupa os dois dias', () => {
  const b = [t('baile', '22:00', '02:00')];
  assert.equal(N.resumoDoDia(b, H, { hoje: H, agora: '08:00' }).ocupado, 120);
  assert.equal(N.resumoDoDia(b, '2026-12-17', { hoje: H, agora: '08:00' }).ocupado, 120);
});
test('acharHorarios: onde cabe, dia a dia; hoje só o que vem; o que não tem hora não ocupa o dia', () => {
  const r = plano(N.acharHorarios(DIA, { inicio: '2026-12-15', dias: 5, min: 120, hoje: H, agora: '12:10' }));
  assert.deepEqual(r.map((d) => d.data), [H, '2026-12-17', '2026-12-18', '2026-12-19'], 'ontem não entra');
  assert.deepEqual(r[0].vaos, [{ de: '15:30', ate: '19:00', min: 210 }, { de: '20:00', ate: '22:00', min: 120 }]);
  assert.equal(r[0].semHora, 1);
  assert.deepEqual(r[1].vaos, [{ de: '07:00', ate: '22:00', min: 900 }]);
  assert.deepEqual(plano(N.acharHorarios([], { inicio: '2026-12-18', dias: 4, min: 30, hoje: H, uteis: true })).map((d) => d.data), ['2026-12-18', '2026-12-21'], 'só de segunda a sexta');
  assert.deepEqual(plano(N.acharHorarios([t('x', '07:00', '21:30')], { inicio: H, dias: 1, min: 60, hoje: H, agora: '06:00' }))[0].vaos, []);
});

// ---------- filtros ----------
const CATS = [{ id: 'pessoal', nome: 'Pessoal', cor: '#7f9ff0' }, { id: 'forro', nome: 'Forró', cor: '#c4659a' }];
test('visiveis: esconde só na vista; a categoria que não existe mais é a "Sem categoria"', () => {
  const ts = [t('a', '09:00'), t('b', '10:00', null, { cat: 'forro' }), t('c', '11:00', null, { cat: 'sumiu' })];
  const v = (o) => N.visiveis(ts, o, CATS).map((x) => x.id).join('');
  assert.equal(v([]), 'abc');
  assert.equal(v(['forro']), 'ac');
  assert.equal(v(['']), 'ab');
  assert.equal(v(['pessoal', 'forro', '']), '');
  assert.equal(N.visiveis(ts, [], CATS), ts, 'sem filtro, a própria lista');
  assert.equal(N.categoriaVista(ts[2], CATS), '');
  assert.equal(N.categoriaVista(ts[1], CATS), 'forro');
});
test('o que o filtro esconde continua ocupando: nunca vira tempo livre', () => {
  const ts = [t('aula', '19:00', '20:00', { cat: 'forro' }), t('ensaio', '19:30', '21:00', { cat: 'forro' }), t('show', '23:00', '02:00', { cat: 'forro', data: '2026-12-15' }), t('a', '09:00', '10:00')];
  assert.deepEqual(plano(N.ocupadoEscondido(ts, H, ['forro'], CATS)), [[0, 120], [19 * 60, 21 * 60]]);
  assert.deepEqual(plano(N.ocupadoEscondido(ts, H, [], CATS)), []);
  assert.deepEqual(plano(N.ocupadoEscondido(ts.map((x) => ({ ...x, feito: true, estado: 'feito' })), H, ['forro'], CATS)), [], 'o que já foi feito não ocupa');
  const livres = N.acharHorarios(ts, { inicio: H, dias: 1, min: 60, hoje: H, agora: '08:00' })[0].vaos.map((x) => x.de);
  assert.ok(!livres.includes('19:00'));
});

// ---------- preferências ----------
test('lerMesa: o que falta ou não vale volta ao de costume, campo a campo', () => {
  const padrao = plano(N.MESA_PADRAO);
  for (const x of [null, '', '{lixo', '[]', '42', 'null', '{}']) assert.deepEqual(plano(N.lerMesa(x)), padrao, String(x));
  const le = (o) => plano(N.lerMesa(JSON.stringify(o)));
  assert.deepEqual(le({ dias: 5, comeco: 'seg', lado: false, painel: true, densidade: 'compacta', escala: 60, passo: 30, de: '06:00', ate: '23:00', uteis: true, habitual: true, ocultas: ['forro', 'forro', 3], teclas: false, paleta: 'p', combos: [{ nome: ' Trabalho ', mostra: ['torrefacao'] }], largLado: 300, largPainel: 400 }),
    { dias: 5, comeco: 'seg', lado: false, painel: true, densidade: 'compacta', escala: 60, passo: 30, de: '06:00', ate: '23:00', uteis: true, habitual: true, ocultas: ['forro'], teclas: false, paleta: 'p', combos: [{ nome: 'Trabalho', mostra: ['torrefacao'] }], largLado: 300, largPainel: 400 });
  assert.deepEqual(le({ dias: 4, comeco: 'ter', lado: 'x', densidade: 1, escala: 55, passo: 7, de: '22:00', ate: '08:00', ocultas: 'forro', teclas: 'não', paleta: 'kk', combos: [{ nome: '' }, 3, { nome: 'x' }] }), padrao);
  assert.equal(le({ combos: Array.from({ length: 30 }, (_, i) => ({ nome: 'c' + i, mostra: [] })) }).combos.length, 8);
  const a = N.lerMesa(null); a.ocultas.push('x'); a.combos.push(1);
  assert.deepEqual(plano(N.lerMesa(null)), padrao, 'cada leitura é nova');
});
test('horaDigitada: os jeitos de escrever uma hora', () => {
  const casos = { 9: '09:00', '09': '09:00', '9:30': '09:30', 930: '09:30', 1930: '19:30', '19h': '19:00', '19h30': '19:30', '19 h 30': '19:30', '19:30h': null, '7.15': '07:15', '24:00': '00:00', 24: '00:00', '0:05': '00:05', '23:59': '23:59', '30min': null };
  for (const [x, y] of Object.entries(casos)) assert.equal(N.horaDigitada(x), y, x);
  for (const x of ['', ' ', 'nove', '25', '9:75', '24:30', '1:2', null, undefined, '12345']) assert.equal(N.horaDigitada(x), null, String(x));
  assert.equal(N.horaDigitada('8', '19:00'), '20:00', 'o término depois do começo');
  assert.equal(N.horaDigitada('08', '19:00'), '08:00', 'escrita com dois algarismos, vale como está');
  assert.equal(N.horaDigitada('2', '22:00'), '02:00', 'o baile acaba às 2');
  assert.equal(N.horaDigitada('3', '14:00'), '15:00');
  assert.equal(N.horaDigitada('11', '9:00'), '11:00');
});

// ---------- cores ----------
test('coresDeFabrica: troca só a que está como veio, sem repetir a de outra', () => {
  const antes = [{ id: 'pessoal', nome: 'Pessoal', cor: '#5bb8bd' }, { id: 'torrefacao', nome: 'Torrefação', cor: '#ba744d' }, { id: 'forro', nome: 'Meu forró', cor: '#da9c5e' }, { id: 'saude', nome: 'Saúde', cor: '#FAD9B8' }, { id: 'c1', nome: 'Viagens', cor: '#5bb8bd' }];
  const copia = plano(antes), r = plano(N.coresDeFabrica(antes));
  assert.deepEqual(r.map((c) => c.cor), ['#7f9ff0', '#ba744d', '#c4659a', '#80dcb0', '#5bb8bd'], 'a categoria da pessoa fica com a cor dela');
  assert.equal(r[2].nome, 'Meu forró');
  assert.deepEqual(antes, copia, 'não mexe no que recebeu');
  assert.equal(N.coresDeFabrica(r), null, 'de novo, nada a trocar');
  assert.equal(N.coresDeFabrica([{ id: 'forro', nome: 'Forró', cor: '#c35c51' }]), null, 'a cor escolhida fica');
  assert.equal(N.coresDeFabrica([{ id: 'saude', nome: 'Saúde', cor: '#fad9b8' }, { id: 'c2', nome: 'Yoga', cor: '#80dcb0' }]), null, 'já usada por outra: não repete');
  assert.equal(N.coresDeFabrica([]), null);
  assert.equal(N.coresDeFabrica(N.CATS_PADRAO), null);
});
test('corSuave: o fundo do bloco deixa ler o texto e o âmbar do atrasado, em todo tom e nos dois temas', () => {
  const css = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const bloco = { escuro: css.match(/\{[^{}]*--fundo:#0c1315[^{}]*\}/)[0], papel: css.match(/\{[^{}]*--fundo:#faf7f2[^{}]*\}/)[0] };
  const tok = (tema, n) => bloco[tema].match(new RegExp('--' + n + ':(#[0-9a-f]{6})'))[1];
  const cores = N.PALETA_CATS.map((p) => p.escuro).concat([N.COR_PADRAO, '#ffffff', '#000000', '#ff0000', '#ffff00', '#0000ff']);
  for (const tema of ['escuro', 'papel']) {
    assert.equal(N.TEXTO_NO_SUAVE[tema], tok(tema, 'texto-2'), 'o --texto-2 do CSS');
    for (const cor of cores) for (const realce of [false, true]) {
      const f = N.corSuave(cor, tema, realce);
      assert.match(f, /^#[0-9a-f]{6}$/);
      assert.ok(N.contraste(f, tok(tema, 'texto')) >= 7, `${cor} ${tema}: título ${N.contraste(f, tok(tema, 'texto')).toFixed(2)}`);
      assert.ok(N.contraste(f, tok(tema, 'texto-2')) >= 4.5, `${cor} ${tema}: secundário`);
    }
    for (const p of N.PALETA_CATS) {
      assert.ok(N.contraste(N.corSuave(p.escuro, tema), tok(tema, 'atencao')) >= 4.5, `${p.nome} ${tema}: atrasado ${N.contraste(N.corSuave(p.escuro, tema), tok(tema, 'atencao')).toFixed(2)}`);
      assert.ok(N.contraste(N.corSuave(p.escuro, tema), N.corNoTema(p.escuro, tema)) >= 3, `${p.nome} ${tema}: a barra sobre o fundo dela`);
      assert.notEqual(N.corSuave(p.escuro, tema), N.corSuave(p.escuro, tema, true), 'o realce se vê');
    }
  }
});

// ---------- a hora do alto, ao abrir ----------
test('horaDoAlto: o começo do dia de costume, ou o primeiro compromisso, sem perder a hora de agora', () => {
  const h = (o) => N.horaDoAlto({ de: 7, cabem: 15, ...o });
  assert.equal(h({}), 7, 'sem nada marcado');
  assert.equal(h({ primeiro: 9, ultimo: 20 }), 7, 'quem começa depois não empurra o alto');
  assert.equal(h({ primeiro: 6.5, ultimo: 24 }), 6, 'o primeiro, até 2 h antes, aparece inteiro');
  assert.equal(h({ primeiro: 1, ultimo: 24 }), 7, 'o da madrugada não leva a manhã para o pé da tela: ele é contado no alto do dia');
  assert.equal(h({ primeiro: 1, ultimo: 12 }), 1, 'a não ser que caibam todos');
  assert.equal(h({ agora: 23, primeiro: 8, ultimo: 12 }), 9, 'de noite, a hora de agora e a seguinte; e nunca além da meia-noite');
  assert.equal(h({ agora: 5.5 }), 5);
  assert.deepEqual([h({ agora: 6.1 }), h({ agora: 7.1 }), h({ agora: 7.3 })], [5, 6, 7], 'a linha de agora nunca fica colada no alto');
  assert.equal(N.horaDoAlto({ de: 7, cabem: 6, agora: 16 }), 12, 'numa janela baixa, 2 h depois de agora');
  assert.equal(N.horaDoAlto({ de: 7, cabem: 24 }), 0, 'cabendo o dia inteiro, não há o que rolar');
});

// ---------- os que coincidem ----------
// Cada caso: [início, fim] em horas. Mede em px, numa coluna de 170 (o recuo tem 12).
const lugares = (casos) => N.disporBlocos(casos.map(([ini, ate], i) => ({ i, ini: ini * 60, ate: ate * 60 }))).map((b) => ({ i: b.i, ini: b.ini, ate: b.ate, esq: b.x * 170 + b.rx * 12, larg: b.l * 170 - b.rl * 12, vista: b.vista }));
function conferirLugares(casos, dica) {
  const bs = lugares(casos);
  for (const b of bs) {
    assert.ok(b.esq > -0.01 && b.larg > 0 && b.esq + b.larg < 170.01, dica + ': dentro do dia');
    for (const o of bs) {
      if (o === b || o.ini >= b.ate || o.ate <= b.ini || o.esq >= b.esq + b.larg - 0.01 || o.esq + o.larg <= b.esq + 0.01) continue;
      const [baixo, cima] = b.ini < o.ini || (b.ini === o.ini && b.i < o.i) ? [b, o] : [o, b];
      assert.ok(cima.ini >= baixo.ini + 45, dica + ': só passa por cima quem começa depois de o nome aparecer');
      assert.ok(cima.esq >= baixo.esq + 11.99, dica + ': recuado, a barra do de baixo continua à vista');
      assert.ok(baixo.vista <= cima.ini - baixo.ini, dica + ': o de baixo sabe até onde o texto dele aparece');
    }
  }
  return bs;
}
test('disporBlocos: sozinho, o dia todo; juntos, lado a lado; depois, por cima e recuado', () => {
  assert.deepEqual(lugares([[9, 10], [10, 11]]).map((b) => [b.esq, b.larg]), [[0, 170], [0, 170]], 'encostados não coincidem');
  assert.deepEqual(lugares([[9, 10], [9, 10]]).map((b) => [b.esq, b.larg]), [[0, 85], [85, 85]]);
  assert.deepEqual(lugares([[8, 20], [16, 17]]).map((b) => [b.esq, b.larg, b.vista]), [[0, 170, 480], [12, 158, 60]], 'a feira do dia inteiro e o ensaio das 16:00');
  assert.deepEqual(lugares([[9, 11], [10, 10.5], [10.25, 12]]).map((b) => [b.esq, b.larg]), [[0, 170], [12, 79], [91, 79]], 'três: o primeiro inteiro, os outros dois por cima dele');
  assert.deepEqual(lugares([[9, 12], [9.25, 10], [9.5, 10], [10, 11]]).map((b) => Math.round(b.larg)), [57, 57, 57, 113], 'com a faixa ao lado livre, o quarto se estende por ela');
});
test('disporBlocos: em 3.000 dias sorteados, ninguém esconde o nome de ninguém nem sai do dia', () => {
  let s = 7; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let k = 0; k < 3000; k++) {
    const casos = Array.from({ length: 2 + Math.floor(r() * 9) }, () => { const ini = Math.floor(r() * 80) / 4; return [ini, Math.min(24, ini + 0.5 + Math.floor(r() * 16) / 4)]; });
    conferirLugares(casos, 'dia ' + k + ' ' + JSON.stringify(casos));
  }
});

// ---------- a mão na grade ----------
test('minutoNaGrade: a altura vira o minuto do encaixe mais perto, do começo à meia-noite do fim', () => {
  const m = (y, passo) => N.minutoNaGrade(y, 24 * 48, 0, 24, passo); // 48 px por hora
  assert.equal(m(48 * 9), 540);
  assert.equal(m(48 * 9 + 5), 540, '6 min depois ainda é 9:00');
  assert.equal(m(48 * 9 + 7), 555, 'e 9 min depois já é 9:15');
  assert.equal(m(48 * 9 + 5, 5), 545, 'no encaixe de 5 em 5');
  assert.deepEqual([m(-40), m(99999)], [0, 1440]);
});
test('logoDepois: quando o compromisso acaba; sem término dito, 1 h depois; e passa para o dia seguinte', () => {
  const d = (hora, fim) => plano(N.logoDepois(t('a', hora, fim)));
  assert.deepEqual(d('09:00', '10:30'), { data: H, hora: '10:30' });
  assert.deepEqual(d('09:00'), { data: H, hora: '10:00' });
  assert.deepEqual(d('22:00', '02:00'), { data: '2026-12-17', hora: '02:00' });
  assert.deepEqual(d('23:00', '00:00'), { data: '2026-12-17', hora: '00:00' });
  assert.deepEqual(d(null), { data: H, hora: null }, 'o que não tem hora fica no mesmo dia');
});
test('relogio: os minutos do dia como a hora escrita', () => assert.deepEqual([0, 5, 605, 1439].map(N.relogio), ['00:00', '00:05', '10:05', '23:59']));

// ---------- os choques ----------
test('choques: cada um é um aviso só, da hora em que começa à hora em que acaba', () => {
  const de = (...ts) => plano(N.resumoDoDia(ts, H, { hoje: '2026-12-10' })).choques;
  const tres = de(t('Prova', '09:00', '11:00'), t('Entrega', '10:00', '10:30'), t('Visita', '10:15', '12:00'));
  assert.deepEqual(tres.map((c) => [c.itens.map((x) => x.id), c.de, c.ate]), [[['Prova', 'Entrega', 'Visita'], 600, 660]]);
  assert.equal(N.textoDoChoque(tres[0]), '3 compromissos coincidem das 10:00 às 11:00');
  const dois = de(t('A', '09:00', '10:00'), t('B', '09:30', '10:30'), t('C', '14:00', '15:00'), t('D', '14:00', '14:30'));
  assert.deepEqual(dois.map(N.textoDoChoque), ['Coincidem às 09:30: A e B', 'Coincidem às 14:00: C e D']);
  assert.deepEqual(de(t('A', '09:00', '10:00'), t('B', '10:00', '11:00')), [], 'encostados não coincidem');
});

// ---------- a busca por quando ----------
const AGENDA = [
  t('aula1', '19:00', '20:00', { titulo: 'Aula de acordeão', data: '2026-12-16', serie: 's1' }), t('aula2', '19:00', '20:00', { titulo: 'Aula de acordeão', data: '2027-01-06', serie: 's1' }),
  t('torra', '08:00', '10:00', { titulo: 'Torra do blend', data: '2026-12-18' }), t('antes', '08:00', '10:00', { titulo: 'Torra de teste', data: '2026-12-11' }),
  t('dezembro', null, null, { titulo: 'Contas de dezembro', data: '2027-01-04' }),
];
const achados = (q, x = {}) => plano(N.buscar(AGENDA, q, { hojeIso: H, ...x })).grupos.flatMap((g) => g.itens.map((i) => i.id));
test('busca: "acordeão em janeiro" acha o que é do período e casa com o resto', () => {
  assert.deepEqual(achados('acordeão em janeiro'), ['aula2']);
  assert.equal(N.buscar(AGENDA, 'acordeão em janeiro', { hojeIso: H }).quando, 'Janeiro de 2027');
  assert.deepEqual(achados('torra'), ['torra', 'antes'], 'sem dia, é a busca de sempre');
  assert.deepEqual(achados('18/12'), ['torra']);
});
test('busca: o dia da semana é o próximo e o último que passou; e o texto que casa continua valendo', () => {
  assert.deepEqual(achados('sexta').sort(), ['antes', 'torra']);
  assert.ok(achados('dezembro').includes('dezembro'), 'o nome que tem a palavra não some por ela ser também um mês');
  assert.ok(achados('dezembro').includes('aula1'), 'e o que é do mês aparece junto');
  assert.deepEqual(achados('dezembro', { soTexto: true }), ['dezembro'], 'nos comandos, só o texto');
});
test('busca: só o que se repete, com ou sem texto', () => {
  assert.deepEqual(achados('', { repete: true }).sort(), ['aula1', 'aula2']);
  assert.deepEqual(achados('torra', { repete: true }), []);
  assert.deepEqual(achados(''), [], 'sem texto e sem filtro, nada');
});

// ---------- quanto do dia já tem dono (o número pequeno do Mês e do alto da Semana) ----------
test('minutosOcupados: soma o dia sem contar em dobro, e a meia-noite reparte entre os dois dias', () => {
  const m = (ts, data = H) => N.minutosOcupados(ts, data);
  assert.equal(m([]), 0, 'o dia vazio');
  assert.equal(m([t('a', '09:00', '10:30')]), 90);
  assert.equal(m([t('a', '09:00', '11:00'), t('b', '10:00', '12:00')]), 180, 'das 9 às 12, e não quatro horas');
  assert.equal(m([t('a', '08:00', '20:00'), t('b', '10:00', '11:00')]), 720, 'um dentro do outro');
  assert.equal(m([t('a', '09:00', '10:00'), t('b', '10:00', '11:00')]), 120, 'encostados');
  assert.equal(m([t('a', '09:00')]), 60, 'sem término dito, a hora que o app reserva');
  assert.equal(m([t('a', null)]), 0, 'o que não tem hora não ocupa o dia');
  const show = [t('a', '22:00', '02:00')];
  assert.deepEqual([m(show), m(show, '2026-12-17')], [120, 120], 'atravessa a meia-noite');
  assert.equal(m([t('a', '09:00', '10:00', { data: '2026-12-15' })]), 0, 'o de outro dia');
  assert.equal(m([t('a', '09:00', '10:00', { feito: true })]), 0, 'o feito já não pede tempo: a mesma regra dos avisos de conflito (ocupadosEm)');
});

// ---------- como a semana se reparte entre as categorias ----------
test('diaCheio: dois terços ou mais do período de costume', () => {
  assert.equal(N.diaCheio(600, { de: '07:00', ate: '22:00' }), true);
  assert.equal(N.diaCheio(599, { de: '07:00', ate: '22:00' }), false);
  assert.equal(N.diaCheio(400, { de: '08:00', ate: '18:00' }), true, 'quem trabalha menos horas tem o dia cheio com menos');
  assert.equal(N.diaCheio(399, { de: '08:00', ate: '18:00' }), false);
  assert.equal(N.diaCheio(0), false);
  assert.equal(N.diaCheio(600, { de: 'x', ate: null }), true, 'período ilegível: vale o de costume');
});
test('tempoPorCategoria: quantos e quanto tempo, por categoria, sem contar em dobro o que coincide nela', () => {
  const cats = [{ id: 'torra', nome: 'Torrefação', cor: '#111111' }, { id: 'forro', nome: 'Forró', cor: '#222222' }];
  const q = (ts, de = H, ate = '2026-12-22') => plano(N.tempoPorCategoria(ts, de, ate, cats));
  assert.deepEqual(q([]), {});
  assert.deepEqual(q([t('a', '09:00', '10:30', { cat: 'torra' }), t('b', '10:00', '12:00', { cat: 'torra' })]), { torra: { n: 2, min: 180 } }, 'das 9 às 12');
  assert.deepEqual(q([t('a', '09:00', '11:00', { cat: 'torra' }), t('b', '10:00', '12:00', { cat: 'forro' })]), { torra: { n: 1, min: 120 }, forro: { n: 1, min: 120 } }, 'de categorias diferentes, cada uma com o seu');
  assert.deepEqual(q([t('a', null, null, { cat: 'torra' })]), { torra: { n: 1, min: 0 } }, 'sem hora: é um compromisso, e não ocupa tempo');
  assert.deepEqual(q([t('a', '22:00', '02:00', { cat: 'forro', data: '2026-12-22' })]), { forro: { n: 1, min: 240 } }, 'a noite do último dia entra inteira');
  assert.deepEqual(q([t('a', '09:00', '10:00', { cat: 'torra', data: '2026-12-15' }), t('b', '09:00', '10:00', { cat: 'torra', data: '2026-12-23' })]), {}, 'fora do período');
  assert.deepEqual(q([t('a', '09:00', '10:00', { cat: 'torra', feito: true, estado: 'feito' }), t('b', '11:00', '12:00', { cat: 'torra', estado: 'naoRolou' })]), { torra: { n: 2, min: 60 } }, 'o feito conta, o que não rolou não');
  assert.deepEqual(q([t('a', '09:00', '10:00', { cat: 'apagada' })]), { '': { n: 1, min: 60 } }, 'a categoria que não existe mais é a "Sem categoria"');
  assert.deepEqual(q([t('a', '09:00', '10:00', { cat: 'torra', apagadoEm: 5 })]), {}, 'na lixeira, não conta');
});

test('v35: a largura das colunas fica entre o que se lê e o que deixa lugar para a agenda, e a escolhida não se perde numa janela menor', () => {
  const l = (qual, px, janela, outra) => N.larguraDaColuna(qual, px, { janela, outra });
  assert.equal(l('lado', 0, 1440), N.COLUNAS.lado.padrao, '0 é a de fábrica');
  assert.equal(l('painel', 0, 1440, 248), N.COLUNAS.painel.padrao);
  assert.deepEqual([l('lado', 50, 1440), l('lado', 300, 1440), l('lado', 900, 1440)], [N.COLUNAS.lado.min, 300, N.COLUNAS.lado.max]);
  assert.equal(l('painel', 520, 1200, 400), 320, 'a agenda guarda os 480 dela');
  assert.equal(l('painel', 520, 2560, 400), 520, 'na janela grande, a escolhida volta');
  // na menor janela em que as duas cabem, com as duas no máximo, a agenda ainda tem o lugar dela
  const lado = l('lado', 400, 1200, N.COLUNAS.painel.min);
  assert.ok(1200 - lado - l('painel', 520, 1200, lado) >= 480);
});

test('v35: a largura guardada só vale inteira e dentro dos limites; o resto volta à de fábrica', () => {
  const le = (x) => { const m = N.lerMesa(JSON.stringify(x)); return [m.largLado, m.largPainel]; };
  assert.deepEqual(le({}), [0, 0]);
  assert.deepEqual(le({ largLado: 300, largPainel: 440 }), [300, 440]);
  for (const v of ['300', 300.5, -1, 100, 9999, null, {}]) assert.deepEqual(le({ largLado: v, largPainel: v }), [0, 0], String(v));
});
