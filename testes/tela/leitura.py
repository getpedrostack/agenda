# leitura.py: nenhum texto por cima de outro, e nenhuma data ou hora fora da coluna dela, em todas as telas. Precisa do Playwright.
# A agenda é a de 1º de janeiro, com atrasados de dezembro, quase todos com hora, e dois de quase um ano antes ou mais. Foi assim que a v51, no computador, escreveu
# "30 dez 2026 18:00" por cima do nome: nas agendas dos outros testes o ano não virava, ou o atrasado não tinha hora (v52).
#   python testes/tela/leitura.py [celular | computador] [pasta do app]
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

args = sys.argv[1:]
partes = [x for x in args if x in ('celular', 'computador')] or ['celular', 'computador']
RAIZ = Path(next((x for x in args if x not in ('celular', 'computador')), Path(__file__).resolve().parents[2]))
CATS = [{'id': 'pessoal', 'nome': 'Pessoal', 'cor': '#7f9ff0'}, {'id': 'torrefacao', 'nome': 'Torrefação', 'cor': '#ba744d'}, {'id': 'forro', 'nome': 'Forró', 'cor': '#c4659a'}, {'id': 'saude', 'nome': 'Saúde', 'cor': '#80dcb0'}]


def t(titulo, data, hora=None, fim=None, cat='pessoal', **x):
    t.n += 1
    return {'id': f't{t.n}', 'titulo': titulo, 'data': data, 'hora': hora, 'cat': cat, 'feito': False, 'criadoEm': 1700000000000 + t.n, 'nota': '', 'fotos': [], **({'fim': fim} if fim else {}), **x}


t.n = 0
TAREFAS = [t('Renovar a carteira do clube', '2025-12-30', '18:00'), t('Trocar o filtro do torrador', '2026-02-11', '10:30', cat='torrefacao'), t('Pintar o portão', '2026-12-18', '09:00'), t('Ensaio do trio', '2026-12-29', '18:00', cat='forro'),
           t('Etiquetar as amostras da prova de sábado', '2026-12-30', cat='torrefacao'), t('Treino', '2026-12-30', '19:00', cat='saude', feito=True), t('Oficina', '2026-12-31', '08:30', '17:00', onde='Oficina do centro'),
           t('Encomendar as caixas de papelão', '2026-12-31', '14:00', cat='torrefacao', nota='Perguntar do prazo e do frete'), t('Treino de força', '2026-12-31', '19:00', '20:00', 'saude', onde='Academia da praça'), t('Chá', '2026-12-31', cat='saude'),
           t('Arrumar a mala', '2027-01-01'), t('Baile no clube', '2027-01-02', '20:00', cat='forro'), t('Treino', '2027-01-04', '19:30', cat='saude'), t('Oficina', '2027-01-04', '08:30', '17:00'), t('Revisão do carro', '2027-12-30', '08:00'),
           t('Exame de rotina', '2028-01-04', '08:00', cat='saude')]
# v53: e a rotina no meio deles, com três dias por marcar: o segundo grupo da faixa, o nome que recua e o sinal de quem repete
TAREFAS += [t(nome, f'2026-12-{n}' if n < 32 else f'2027-01-{n - 31:02d}', hora, fim, cat, feito=n < 29, serie={'id': sid, 'indice': n - 20, 'ate': '2027-01-20', 'campos': True, 'regra': {'freq': 'semana', 'intervalo': 1, 'dias': dias, 'inicio': '2026-12-20', 'fim': {'tipo': 'nunca'}}}, **x)
            for sid, nome, hora, fim, cat, dias, x in [('s1', 'Chá da manhã', None, None, 'saude', list(range(7)), {'onde': 'Em casa'}), ('s2', 'Conferir o estoque da loja', '07:30', '08:10', 'torrefacao', [1, 2, 3, 4, 5], {'onde': 'Depósito da rua de trás'})] for n in range(20, 52) if (n + 1) % 7 in dias]

# Dois textos se encostam quando as letras de um entram na linha do outro e nada opaco os separa. As caixas de linhas vizinhas se tocam: só conta de um terço da altura em diante.
VE = r"""() => {
  const todos = document.createElement('style'), ts = [], o = new Set(), anda = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  todos.textContent = '*{pointer-events:auto !important}'; document.head.append(todos); // para elementsFromPoint dizer tudo o que está num ponto
  const opaca = (e) => { const s = getComputedStyle(e), m = s.backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]; return (m.length > 3 ? +m[3] : 1) > .9 || s.backgroundImage !== 'none'; };
  const diz = (x) => '“' + x.n.data.trim().slice(0, 30) + '”';
  while (anda.nextNode()) {
    const n = anda.currentNode, e = n.parentElement;
    if (!n.data.trim() || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || !e.getClientRects().length || getComputedStyle(e).visibility !== 'visible') continue;
    let some = false, c = { l: 0, t: 0, r: innerWidth, b: innerHeight }; // o que os pais deixam ver
    for (let p = e; p && p !== document.body && !some; p = p.parentElement) {
      const s = getComputedStyle(p), b = p.getBoundingClientRect();
      some = +s.opacity === 0 || s.clipPath !== 'none' || p.hasAttribute('inert');
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
      if (s.position === 'fixed') break;
    }
    const faixa = document.createRange(); faixa.selectNodeContents(n);
    for (const k of some ? [] : faixa.getClientRects()) { const q = { n, e, a: k.height, ate: k.right, l: Math.max(k.left, c.l), t: Math.max(k.top, c.t), r: Math.min(k.right, c.r), b: Math.min(k.bottom, c.b) }; if (q.r - q.l > 2 && q.b - q.t > 4) ts.push(q); }
  }
  ts.forEach((a, i) => { for (const b of ts.slice(i + 1)) {
    const l = Math.max(a.l, b.l), r = Math.min(a.r, b.r), t = Math.max(a.t, b.t), m = Math.min(a.b, b.b);
    if (a.n === b.n || r - l < 1.5 || m - t < Math.min(a.a, b.a) * .35) continue;
    const pilha = document.elementsFromPoint((l + r) / 2, (t + m) / 2), onde = (x) => pilha.findIndex((e) => x.e.contains(e)), ia = onde(a), ib = onde(b);
    if (ia < 0 || ib < 0) continue;
    const baixo = ia < ib ? b : a; let tapado = false;
    for (let p = (ia < ib ? a : b).e; p && !p.contains(baixo.e); p = p.parentElement) tapado = tapado || opaca(p);
    for (const e of pilha.slice(Math.min(ia, ib), Math.max(ia, ib))) tapado = tapado || (!e.contains(baixo.e) && opaca(e));
    if (!tapado) o.add(diz(a) + ' em cima de ' + diz(b));
  } });
  // a coluna do quando: o que está escrito nela acaba antes da barra da categoria
  for (const e of document.querySelectorAll('.task .t,.mini .t,.fa-h,.bu-item>:first-child')) { const fim = e.getBoundingClientRect().right; for (const x of ts) if (e.contains(x.e) && x.ate > fim + 1) o.add('sai da coluna: ' + diz(x) + ', por ' + Math.round(x.ate - fim) + ' px'); }
  todos.remove();
  return [...o];
}"""
ATRASADOS = "() => { const f = document.querySelector('.atrasados .dia-alt'); if (f.getAttribute('aria-expanded') !== 'true') f.click(); const c = document.getElementById('corpo'); c.scrollTop += document.querySelector('.atrasados').getBoundingClientRect().top - c.getBoundingClientRect().top; }"
TELAS = {  # nome: (o que tem de estar na tela, [o que abre, e o que se escreve])
    # v53: o Mês abre no mês do dia que se olhava, e o fim da Agenda agora tem outro dia no alto (os da rotina): a cena pede janeiro pelo nome, que é onde está a célula de 31 de dezembro
    'Agenda, com os atrasados abertos': ('[data-vista=linha] .atrasada', "() => document.querySelector('[data-aba=linha]').click()", ATRASADOS),
    'Agenda, no fim': ('[data-vista=linha]', "() => { const c = document.getElementById('corpo'); c.scrollTop = c.scrollHeight; }"),
    'Semana': ('[data-vista=semana] .week', "() => document.querySelector('[data-aba=semana]').click()"),
    'Mês, em 31 de dezembro': ('[data-vista=mes] .cell[data-data="2026-12-31"]', "() => { document.querySelector('[data-aba=mes]').click(); irAoMes('2027-01-01'); }", "() => document.querySelector('.cell[data-data=\"2026-12-31\"]').click()"),
    'Ano': ('[data-vista=ano] .ano-mes.este', "() => { irAoAno(); irParaAno(2027); }"), 'Ano passado': ('[data-vista=ano] .ano-mes:not(.este):first-child', "() => irParaAno(2026)"),
    'Listas': ('[data-vista=listas]', "() => document.querySelector('[data-aba=listas]').click()"),
    'Busca': ('.bu-item', "() => abrirBusca()", ('#bu-q', 'treino')), 'Ficha': ('#fi-quando', "() => abrirFicha('t7')"), 'Planejar': ('.pl-item', "() => abrirPlano()"),
    'Resposta do secretário': ('.fa-linha', "() => abrirFala(false, true)", ('#fa-q', 'o que está atrasado?')),
}
MAIS = {'3 dias': ('[data-vista=semana] .week.horas', "() => verVista('semana', 3)"), 'Dia': ('[data-vista=semana] .week.horas', "() => verVista('semana', 1)")}  # só o computador tem
TAMANHOS = {'celular': [(393, 791, 16), (360, 640, 16), (320, 568, 24)], 'computador': [(1660, 742, 16), (1280, 720, 16), (1024, 700, 16), (1920, 1080, 16), (1660, 742, 24)]}
certas, erros = 0, []


def servir(route):
    f = RAIZ / (urllib.parse.urlparse(route.request.url).path[len('/agenda/'):] or 'index.html')
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(status=200, body=f.read_bytes(), content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(f.suffix[1:], 'image/png'))


def ver(nome, vale, extra=''):
    global certas
    if vale: certas += 1
    else: erros.append(f'{nome} {str(extra)[:300]}')


with sync_playwright() as p:
    b = p.chromium.launch()
    for parte in partes:
        dedo = parte == 'celular'
        for larg, alt, letra in TAMANHOS[parte]:
            c = b.new_context(viewport={'width': larg, 'height': alt}, service_workers='block', locale='pt-BR', reduced_motion='reduce', has_touch=dedo, is_mobile=dedo, device_scale_factor=2 if dedo else 1)
            c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
            pg = c.new_page(); pg.set_default_timeout(8000); falhas = []
            pg.on('pageerror', lambda e: falhas.append(str(e)))
            pg.clock.install(time='2027-01-01T21:40:00')
            if letra != 16: c.new_cdp_session(pg).send('Page.setFontSizes', {'fontSizes': {'standard': letra, 'fixed': 13}})
            g = {'agenda.dicas': json.dumps({'semana': 1, 'mes': 1, 'horas': 1}), 'agenda.v1': json.dumps({'versao': 1, 'tarefas': TAREFAS, 'cats': CATS}), 'agenda.tema': 'escuro'}
            pg.add_init_script('(g => { for (const k in g) localStorage.setItem(k, g[k]); })(' + json.dumps(g) + ')')
            pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded'); pg.wait_for_selector('#corpo > *', state='attached')
            passa = lambda ms=450: (pg.clock.run_for(ms), pg.wait_for_timeout(30))
            passa(600)
            if larg == 1920: pg.evaluate("() => { abrirColuna('painel', false); abrirColuna('lado', false); }"); passa()  # a Agenda na largura em que ela tem três colunas
            for nome, (prova, *passos) in {**TELAS, **({} if dedo else MAIS)}.items():
                for x in passos:
                    if isinstance(x, str): pg.evaluate(x)
                    else: pg.locator(x[0]).fill(x[1]); pg.locator(x[0]).press('Enter')
                    passa()
                aberta = pg.evaluate("(s) => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight && !!e.closest('.folha.aberta') === !!document.querySelector('.folha.aberta'); }", prova)
                r = pg.evaluate(VE); ver(f'{larg}x{alt}, letra {letra}: {nome}: aberta, e nada por cima de nada', aberta and not r, r if aberta else 'não abriu')
                if nome.startswith('Agenda, com'):
                    m = pg.evaluate("() => { const x = (e) => Math.round(e.getBoundingClientRect().left); return { datas: [...document.querySelectorAll('.atrasada .t')].map((e) => e.textContent.trim()), nomes: [...new Set([...document.querySelectorAll('.task .tt')].map(x))], barras: [...document.querySelectorAll('.atrasada')].length }; }")
                    # v53: depois deles vem o grupo da rotina sem marcar, na mesma ordem (as seis últimas são as séries que esta agenda passou a ter); as nove primeiras são as de antes
                    ver(f'{larg}x{alt}, letra {letra}: nos atrasados, o ano só onde faz falta, e a hora sempre', m['datas'] == ['30 dez 2025 18:00', '11 fev 2026 10:30', '18 dez 09:00', 'ter 29 18:00', 'qua 30', 'qui 31', 'qui 31 08:30', 'qui 31 14:00', 'qui 31 19:00'] + ['ter 29', 'ter 29 07:30', 'qua 30', 'qua 30 07:30', 'qui 31', 'qui 31 07:30'], m['datas'])
                    ver(f'{larg}x{alt}, letra {letra}: os nomes começam todos na mesma vertical, com e sem o ano', len(m['nomes']) == 1, m['nomes'])
                if nome in ('Busca', 'Ficha', 'Planejar', 'Resposta do secretário'): pg.keyboard.press('Escape'); passa()
            ver(f'{larg}x{alt}, letra {letra}: sem erro na página', not falhas, falhas[:2]); c.close()
    b.close()
print('\n'.join('FALHOU ' + e for e in erros))
print(f'leitura: {certas} certas, {len(erros)} erradas')
sys.exit(1 if erros else 0)
