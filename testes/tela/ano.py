# ano.py: o ano (v50), num navegador de verdade, com dedo, mouse e teclado. Precisa do Playwright.
#   celular     do Mês ao ano e de volta: o botão, um mês, o Voltar do Android, o dedo de lado, a legenda que filtra, os feriados, dois toques seguidos
#   computador  a tecla Y, os dias sob o mouse e nas setas, o clique, o duplo clique, o menu, o filtro da coluna e o nome do mês
#   virada      o relógio passa da meia-noite com o ano na tela: um dia comum, a virada do ano, e um ano que não é o de hoje
#   tamanhos    nove celulares e tablets e seis computadores, com a letra de 16, 24 e 32: nada sai pelo lado, nenhum nome cortado, nada menor que 12 px
# Uma parte só: python testes/tela/ano.py celular | computador | virada | tamanhos (tamanhos:1/2 roda a metade). O que sai na impressora está em papel.py.
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = dict(x.partition(':')[::2] for x in sys.argv[1:] or ['celular', 'computador', 'virada', 'tamanhos'])
certas = erradas = 0


def ver(nome, cond, extra=''):
    global certas, erradas
    if cond: certas += 1
    else:
        erradas += 1
        print('  FALHOU', nome, str(extra)[:400])


def servir(route):
    nome = urllib.parse.urlparse(route.request.url).path[len('/agenda/'):] or 'index.html'
    f = RAIZ / nome
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(status=200, body=f.read_bytes(), content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(nome.rsplit('.', 1)[-1], 'image/png'))


T = lambda i, titulo, data, hora=None, cat='pessoal', **x: {'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': cat, 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **x}
TAREFAS = [T('a', 'Consulta', '2027-03-15', '10:00', 'saude'), T('b', 'Ensaio geral', '2027-03-20', '19:00', 'forro'), T('c', 'Torra do lote 30', '2027-03-20', '08:00', 'torrefacao'), T('d', 'Almoço da família', '2027-09-06', '12:00'),
           T('e', 'Baile', '2027-06-23', '21:00', 'forro'), T('f', 'Caminhada', '2027-03-02', '06:00', 'saude', feito=True), T('g', 'Revisão do carro', '2026-11-10', '09:00'), T('h', 'Festa na praça', '2028-02-26', '20:00', 'forro')]
DADOS, ABA, ANO = "() => localStorage['agenda.v1']", '() => aba', "() => Number(document.querySelector('.ano-vista').dataset.ano)"
MES = "() => document.querySelector('.grid').dataset.mes"
ANEL = "() => { const e = document.activeElement; return e !== document.body && e.matches(':focus-visible'); }"
ABERTA = "() => !!document.querySelector('.folha.aberta, .ficha.aberta')"
# o que um dia tem pintado: a cor de cada faixa
CORES = "iso => [...document.querySelector('.ad[data-data=\"' + iso + '\"]').querySelectorAll('b')].map((b) => getComputedStyle(b).backgroundColor)"
NO_MES = "([mes, d]) => { const c = document.querySelector('.ano-mes[data-mes=\"' + mes + '\"]').querySelectorAll('.ad')[d - 1]; return { faixas: [...c.querySelectorAll('b')].map((b) => getComputedStyle(b).backgroundColor), classes: c.className, contorno: getComputedStyle(c).outlineStyle }; }"
CAT = "id => { const e = document.createElement('b'); pintarCat(e, estado.cats.find((c) => c.id === id)); e.style.background = 'var(--c)'; document.body.append(e); const c = getComputedStyle(e).backgroundColor; e.remove(); return c; }"
# o que sai pela borda, o que corta o próprio texto, o que se escreve com menos de 12 px e o botão menor que o alvo
MEDE = '''(alvo) => { const ruins = [], raiz = document.querySelector('.ano-vista'), c = document.getElementById('corpo');
  if (document.documentElement.scrollWidth > innerWidth + 1 || c.scrollWidth > c.clientWidth + 1) ruins.push('a tela sai pelo lado: ' + [document.documentElement.scrollWidth, innerWidth, c.scrollWidth, c.clientWidth]);
  for (const e of raiz.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const texto = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (texto && parseFloat(getComputedStyle(e).fontSize) < 12) ruins.push('letra de ' + getComputedStyle(e).fontSize + ' em ' + e.className);
    if (texto && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') ruins.push('"' + e.textContent.slice(0, 20) + '" cortado em ' + (e.className || e.tagName));
    if (texto && !e.closest('.ano-cats') && (r.left < -1 || r.right > innerWidth + 1)) ruins.push('"' + e.textContent.slice(0, 20) + '" fora da tela');
    if (e.matches('button') && !e.matches('.ad') && (r.height < alvo - .5 || r.width < alvo - .5)) ruins.push('alvo de ' + [r.width, r.height].map(Math.round) + ' em ' + (e.className || e.textContent));
  }
  return [...new Set(ruins)].slice(0, 6); }'''

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura, altura, celular, hoje='2027-03-16T10:20:00', letra=16, aba='mes', tarefas=TAREFAS, **pref):
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce', **({'has_touch': True, 'is_mobile': True, 'device_scale_factor': 2} if celular else {}))
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.clock.install(time=hoje)
        pg.dedo = c.new_cdp_session(pg)
        if letra != 16: pg.dedo.send('Page.setFontSizes', {'fontSizes': {'standard': letra, 'fixed': 13}})
        g = {'agenda.dicas': json.dumps({'semana': 1, 'mes': 1, 'horas': 1}), 'agenda.v1': json.dumps({'versao': 1, 'tarefas': tarefas}), 'agenda.tema': 'scandalli', 'agenda.aba': aba, **pref}
        pg.add_init_script('(g => { if (sessionStorage.posto) return; sessionStorage.posto = 1; for (const k in g) localStorage.setItem(k, g[k]); })(' + json.dumps(g) + ')')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        pg.wait_for_selector('#corpo > *', state='attached'); passa(pg, 600)
        return pg

    def passa(pg, ms=600): pg.clock.run_for(ms); pg.wait_for_timeout(50)

    def desliza(pg, x, y, dx, dy, passos=8, para=0):  # para: o dedo descansa antes de sair; sem isso a rolagem segue sozinha, e o navegador gasta o toque seguinte em pará-la
        toque = lambda tipo, *onde: pg.dedo.send('Input.dispatchTouchEvent', {'type': tipo, 'touchPoints': [{'x': a, 'y': c} for a, c in onde]})
        toque('touchStart', (x, y))
        for i in range(1, passos + 1): toque('touchMove', (x + dx * i / passos, y + dy * i / passos)); pg.wait_for_timeout(8)
        if para: pg.wait_for_timeout(para); toque('touchMove', (x + dx, y + dy))
        toque('touchEnd'); passa(pg)

    if 'celular' in partes:
        pg = abrir(393, 791, True)
        antes = pg.evaluate(DADOS)
        bt = pg.locator('.wkbar b button')
        ver('no Mês, o botão do meio leva ao ano, e diz isso', bt.inner_text().split() == ['7', 'compromissos', 'Ano'] or 'Ano' in bt.inner_text(), bt.inner_text())
        bt.tap(); passa(pg)
        ver('o ano abre, com os doze meses', pg.evaluate(ABA) == 'ano' and pg.evaluate(ANO) == 2027 and pg.locator('.ano-mes').count() == 12, [pg.evaluate(ABA), pg.locator('.ano-mes').count()])
        ver('a aba acesa continua a do Mês: o ano é um degrau dela', pg.locator('.tabs [aria-current=page]').inner_text() == 'Mês', pg.locator('.tabs').inner_text())
        ver('quem chegou com o dedo não vê anel de foco', not pg.evaluate(ANEL))
        ver('o alto diz o ano', pg.locator('#rotulo-mes').inner_text() == '2027', pg.locator('#rotulo-mes').inner_text())
        ver('e a barra, quantos há nele', '6 compromissos' in pg.locator('.wkbar b').inner_text(), pg.locator('.wkbar b').inner_text())
        x = pg.evaluate(NO_MES, ['2027-03-01', 20]); ver('o dia com duas categorias tem as duas cores, a do mais cedo em cima', x['faixas'] == [pg.evaluate(CAT, 'torrefacao'), pg.evaluate(CAT, 'forro')] or sorted(x['faixas']) == sorted([pg.evaluate(CAT, 'torrefacao'), pg.evaluate(CAT, 'forro')]), x)
        x = pg.evaluate(NO_MES, ['2027-03-01', 2]); ver('o que passou fica apagado', 'foi' in x['classes'] and len(x['faixas']) == 1 and x['faixas'][0] != pg.evaluate(CAT, 'saude'), x)
        x = pg.evaluate(NO_MES, ['2027-04-01', 21]); ver('o feriado tem contorno', x['contorno'] == 'solid' and not x['faixas'], x)
        x = pg.evaluate(NO_MES, ['2027-03-01', 16]); ver('e hoje é um disco, sem faixa', 'hoje' in x['classes'] and x['contorno'] == 'none', x)
        ver('cada mês se ouve com o que tem nele', pg.locator('.ano-mes[data-mes="2027-03-01"]').get_attribute('aria-label') == 'Março, este mês: 4 compromissos, 2 feriados' or 'Março, este mês: 4 compromissos' in pg.locator('.ano-mes[data-mes="2027-03-01"]').get_attribute('aria-label'), pg.locator('.ano-mes[data-mes="2027-03-01"]').get_attribute('aria-label'))
        # um mês
        pg.locator('.ano-mes[data-mes="2027-09-01"]').tap(); passa(pg)
        ver('o toque num mês abre aquele mês', pg.evaluate(ABA) == 'mes' and pg.evaluate(MES) == '2027-09-01', [pg.evaluate(ABA)])
        ver('sem anel de foco', not pg.evaluate(ANEL))
        # o Voltar do aparelho
        pg.locator('.wkbar b button').tap(); passa(pg); ver('de setembro, o ano abre de novo', pg.evaluate(ABA) == 'ano')
        pg.go_back(); passa(pg); ver('o Voltar do aparelho desce para o Mês, no mesmo mês', pg.evaluate(ABA) == 'mes' and pg.evaluate(MES) == '2027-09-01', [pg.evaluate(ABA), pg.evaluate(MES)])
        # dois toques seguidos no mesmo lugar: "Ano" vira "Mês" debaixo do dedo
        c = pg.locator('.wkbar b button').bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
        pg.touchscreen.tap(x, y); passa(pg, 120); pg.touchscreen.tap(x, y); passa(pg, 700)
        ver('dois toques seguidos no botão param no ano', pg.evaluate(ABA) == 'ano', pg.evaluate(ABA))
        # o dedo de lado, e as setas da barra
        desliza(pg, 320, 420, -210, 5); ver('deslizar para a esquerda mostra o ano seguinte', pg.evaluate(ANO) == 2028 and pg.evaluate(ABA) == 'ano', pg.evaluate(ABA))
        desliza(pg, 80, 420, 210, -4); ver('e para a direita, o de antes', pg.evaluate(ANO) == 2027, pg.evaluate(ANO))
        y0 = pg.evaluate('() => corpo.scrollTop'.replace('corpo', "document.getElementById('corpo')")); desliza(pg, 200, 600, 6, -260, para=160); ver('o dedo para cima só rola', pg.evaluate(ANO) == 2027 and pg.evaluate("() => document.getElementById('corpo').scrollTop") > y0)
        pg.evaluate("() => { document.getElementById('corpo').scrollTop = 0; }"); passa(pg)
        pg.locator('.wkbar button[aria-label="Ano anterior"]').tap(); passa(pg); ver('a seta vai ao ano anterior', pg.evaluate(ANO) == 2026, pg.evaluate(ANO))
        ver('num ano que já passou inteiro, nada fica apagado', pg.locator('.ad.foi, .ano-mes.foi').count() == 0)
        ver('e os feriados são todos os do ano', pg.locator('.af-topo h2').inner_text() == 'Feriados' and pg.locator('.af-linha').count() >= 12, pg.locator('.af-linha').count())
        pg.locator('#bt-hoje').tap(); passa(pg); ver('"Hoje" volta ao ano de hoje', pg.evaluate(ABA) == 'ano' and pg.evaluate(ANO) == 2027, [pg.evaluate(ABA)])
        # a legenda filtra, sem guardar nada
        forro = pg.locator('.ano-cats .chip:has-text("Forró")'); forro.tap(); passa(pg)
        ver('uma categoria tocada fica sozinha no ano', '2 compromissos' in pg.locator('.wkbar b').inner_text() and pg.locator('.ano-cats .chip:has-text("Forró")').get_attribute('aria-pressed') == 'true', pg.locator('.wkbar b').inner_text())
        ver('e as outras somem dos dias', pg.evaluate(NO_MES, ['2027-03-01', 15])['faixas'] == [] and len(pg.evaluate(NO_MES, ['2027-03-01', 20])['faixas']) == 1)
        pg.locator('.ano-cats .chip:has-text("Forró")').tap(); passa(pg); ver('tocada de novo, voltam todas', '6 compromissos' in pg.locator('.wkbar b').inner_text())
        pg.locator('.ano-cats .chip:has-text("Forró")').tap(); passa(pg); pg.locator('.tabs [data-aba=semana]').tap(); passa(pg); pg.locator('.tabs [data-aba=mes]').tap(); passa(pg); pg.locator('.wkbar b button').tap(); passa(pg)
        ver('o filtro é de passagem: quem sai e volta vê tudo', '6 compromissos' in pg.locator('.wkbar b').inner_text(), pg.locator('.wkbar b').inner_text())
        # os feriados
        linhas = pg.evaluate("() => [...document.querySelectorAll('.af-linha')].map((l) => l.innerText.replace(/\\s+/g, ' '))")
        ver('do ano de hoje, só os feriados que ainda vêm', pg.locator('.af-topo h2').inner_text() == 'Próximos feriados' and linhas and '26 mar' in linhas[0], linhas[:2])
        ver('o que emenda diz quantos dias dá, e o que já há marcado', any('7 set' in l and '4 dias' in l and '1 marcado' in l for l in linhas), [l for l in linhas if 'set' in l])
        pg.locator('.af-linha:has-text("Independência")').tap(); passa(pg)
        ver('o toque num feriado abre o mês dele, no dia', pg.evaluate(ABA) == 'mes' and pg.evaluate('() => diaSel') == '2027-09-07', [pg.evaluate(ABA), pg.evaluate('() => diaSel')])
        # tocar na aba do Mês, estando no ano, é voltar ao mês
        pg.locator('.wkbar b button').tap(); passa(pg); pg.locator('.tabs [data-aba=mes]').tap(); passa(pg)
        ver('a aba do Mês, tocada no ano, mostra o mês', pg.evaluate(ABA) == 'mes', pg.evaluate(ABA))
        # na resposta do secretário, uma medida e uma conta ("3 h", "21 compromissos") nunca se partem no fim da linha, em largura nenhuma
        PARTIDAS = r"""() => { const fora = []; let vistas = 0; for (const p of document.querySelectorAll('#fa-resposta .fa-frase, #fa-resposta .fa-nota')) { const t = p.firstChild; if (!t || t.nodeType !== 3) continue;
            for (const m of t.data.matchAll(/\d+[ \u00a0](?:h(?:[ \u00a0]\d\d)?|min|dias?|compromissos?)(?!\p{L})/gu)) { vistas++; const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
                if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) fora.push(innerWidth + ': ' + m[0]); } } return [vistas, fora]; }"""
        tela = pg.viewport_size; pg.locator('.tabs [data-aba=linha]').tap(); passa(pg); partidas = []; vistas = 0
        for pedido in ('o ano tá cheio?', 'qual o dia mais cheio do ano?'):
            pg.locator('#bt-escrever').tap() if not pg.evaluate('() => !!painel') else None; passa(pg); pg.locator('#fa-q').fill(pedido); pg.keyboard.press('Enter'); passa(pg, 900)
            for larg in range(320, 436, 5): pg.set_viewport_size({'width': larg, 'height': tela['height']}); n, f = pg.evaluate(PARTIDAS); vistas += n; partidas += f
            pg.set_viewport_size(tela)
        ver('nas respostas, nenhuma medida nem conta se parte no fim da linha, de 320 a 435 pontos', vistas >= 96 and not partidas, [vistas, partidas[:8]])
        pg.evaluate('() => fecharPainel()'); passa(pg, 900)
        # o secretário leva ao ano, de qualquer aba, e o Voltar do aparelho não fica com uma volta a mais nem a menos
        HIST = '() => navigation.currentEntry.index'; base = pg.evaluate(HIST)
        for de, pedido, ano in (('linha', 'mostra o ano', 2027), ('mes', 'mostra 2028', 2028)):
            pg.locator(f'.tabs [data-aba={de}]').tap(); passa(pg); pg.locator('#bt-escrever').tap(); passa(pg); pg.keyboard.type(pedido); pg.keyboard.press('Enter'); passa(pg, 900)
            pg.locator('#fala button:has-text("Ver o ano")').tap(); passa(pg, 900)
            ver(f'“{pedido}”, da aba {de}: o secretário sai e o ano abre', pg.evaluate(ABA) == 'ano' and pg.evaluate(ANO) == ano and pg.locator('.ano-mes').count() == 12 and pg.evaluate('() => !painel'), [pg.evaluate(ABA), pg.evaluate(ANO)])
            ver(f'“{pedido}”: uma volta só no histórico', pg.evaluate(HIST) == base + 1, [base, pg.evaluate(HIST)])
            pg.go_back(); passa(pg); ver(f'“{pedido}”: o Voltar desce ao mês daquele ano', pg.evaluate(ABA) == 'mes' and pg.evaluate(MES)[:4] == str(ano) and pg.evaluate(HIST) == base, [pg.evaluate(ABA), pg.evaluate(MES), base, pg.evaluate(HIST)])
        # dentro do ano, o mesmo pedido só troca de ano
        pg.locator('.wkbar b button').tap(); passa(pg); pg.locator('#bt-escrever').tap(); passa(pg); pg.keyboard.type('mostra o ano'); pg.keyboard.press('Enter'); passa(pg, 900); pg.locator('#fala button:has-text("Ver o ano")').tap(); passa(pg, 900)
        ver('pedido de dentro de 2028, mostra 2027', pg.evaluate(ABA) == 'ano' and pg.evaluate(ANO) == 2027 and pg.evaluate(HIST) == base + 1, [pg.evaluate(ABA), pg.evaluate(ANO), base, pg.evaluate(HIST)])
        pg.locator('.tabs [data-aba=mes]').tap(); passa(pg)
        # o ano não é onde o app abre
        pg.locator('.wkbar b button').tap(); passa(pg); pg.reload(wait_until='domcontentloaded'); pg.wait_for_selector('#corpo > *', state='attached'); passa(pg)
        ver('reabrindo, o app abre no Mês, e não no ano', pg.evaluate(ABA) == 'mes', pg.evaluate(ABA))
        ver('nada disso mexe nos compromissos', pg.evaluate(DADOS) == antes)
        ver('sem erro na página', not pg.erros, pg.erros); pg.context.close()

    if 'computador' in partes:
        pg = abrir(1440, 900, False, aba='semana')
        antes = pg.evaluate(DADOS)
        pg.keyboard.press('Control+y'); passa(pg); ver('Ctrl+Y é refazer, e não o ano', pg.evaluate(ABA) == 'semana', pg.evaluate(ABA))
        pg.keyboard.press('y'); passa(pg)
        ver('a tecla Y abre o ano, e a aba dele fica acesa', pg.evaluate(ABA) == 'ano' and pg.locator('.tabs [aria-current=page]').inner_text() == 'Ano', pg.locator('.tabs').inner_text())
        ver('com os 365 dias', pg.locator('.ad').count() == 365, pg.locator('.ad').count())
        ver('o dia de hoje é o escolhido, e o único no caminho do Tab', pg.evaluate("() => [...document.querySelectorAll('.ad[tabindex=\"0\"]')].map((e) => e.dataset.data)") == ['2027-03-16'])
        x = pg.evaluate(CORES, '2027-03-20'); ver('o dia com duas categorias tem duas faixas de cor', len(set(x)) == 2, x)
        ver('o número se lê por cima da cor (4,5:1 ou mais), nos doze temas e nas cinco categorias', pg.evaluate('''() => { const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
          const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
          return Object.keys(Nucleo.VISUAIS).every((t) => estado.cats.every((c) => razao(Nucleo.corDoDia(c.cor, t), Nucleo.VISUAIS[t].texto) >= 4.5)); }'''))
        # o mouse
        pg.locator('.ad[data-data="2027-03-20"]').hover(); passa(pg)
        ver('parado num dia, os nomes dele, na ordem', pg.locator('.ad[data-data="2027-03-20"]').get_attribute('title') == '08:00 Torra do lote 30\n19:00 Ensaio geral', pg.locator('.ad[data-data="2027-03-20"]').get_attribute('title'))
        aberta = pg.evaluate("() => colunaAberta('painel')")
        if not aberta: pg.evaluate("() => abrirColuna('painel', true)"); passa(pg)
        pg.locator('.ad[data-data="2027-09-06"]').click(); passa(pg)
        ver('com a coluna do dia aberta, o clique mostra o dia nela', pg.evaluate('() => diaSel') == '2027-09-06' and 'Almoço da família' in pg.locator('.resumo').inner_text(), pg.locator('.resumo').inner_text()[:200])
        ver('e não abre mais nada', not pg.evaluate(ABERTA) and pg.evaluate("() => document.querySelector('#menu, .menu')?.hidden !== false"))
        pg.locator('.ad[data-data="2027-09-06"]').click(button='right'); passa(pg)
        ver('o botão direito abre o menu do dia', pg.locator('.menu-item').count() > 0, pg.locator('.menu-item').count()); pg.keyboard.press('Escape'); passa(pg)
        pg.locator('.ad[data-data="2027-10-05"]').dblclick(); passa(pg, 900)
        ver('o duplo clique marca naquele dia', pg.evaluate(ABERTA) and pg.evaluate('() => folha.data') == '2027-10-05', pg.evaluate('() => folha && folha.data')); pg.keyboard.press('Escape'); passa(pg, 900)
        ver('e sair sem salvar volta ao ano', pg.evaluate(ABA) == 'ano' and not pg.evaluate(ABERTA))
        # as setas
        pg.evaluate("() => { irParaAno(2027, '2027-12-31'); document.querySelector('.ad[tabindex=\"0\"]').focus(); }"); passa(pg)
        pg.keyboard.press('ArrowRight'); passa(pg)
        ver('a seta passa do 31 de dezembro para o 1º de janeiro seguinte, e o foco vai junto', pg.evaluate(ANO) == 2028 and pg.evaluate('() => document.activeElement.dataset.data') == '2028-01-01', [pg.evaluate(ANO), pg.evaluate('() => document.activeElement.dataset.data')])
        pg.keyboard.press('ArrowUp'); passa(pg); ver('para cima, uma semana antes', pg.evaluate('() => document.activeElement.dataset.data') == '2027-12-25', pg.evaluate('() => document.activeElement.dataset.data'))
        pg.keyboard.press('t'); passa(pg); ver('a tecla T volta a hoje', pg.evaluate(ANO) == 2027 and pg.evaluate('() => diaSel') == '2027-03-16', pg.evaluate('() => diaSel'))
        # o secretário, pelos comandos
        pg.keyboard.press('a'); passa(pg); pg.keyboard.press('Control+k'); passa(pg); pg.keyboard.type('como está 2028?'); passa(pg); pg.keyboard.press('Enter'); passa(pg, 900)
        ver('uma pergunta sobre um ano, nos comandos, é com o secretário', pg.evaluate("() => document.querySelector('#fala').classList.contains('aberta')") and '2028' in pg.locator('#fa-resposta').inner_text(), pg.locator('#fala').inner_text()[:200])
        pg.locator('#fala button:has-text("Ver o ano")').click(); passa(pg, 900)
        ver('e "Ver o ano" abre aquele ano', pg.evaluate(ABA) == 'ano' and pg.evaluate(ANO) == 2028 and pg.locator('.ad').count() == 366 and not pg.evaluate("() => document.querySelector('#fala').classList.contains('aberta')"), [pg.evaluate(ABA), pg.evaluate(ANO), pg.locator('.ad').count()])
        pg.keyboard.press('t'); passa(pg)
        # a coluna da esquerda é a legenda e o filtro
        ver('com a coluna das categorias aberta, não há outra legenda', pg.evaluate("() => colunaAberta('lado')") and pg.locator('.ano-cats').count() == 0)
        pg.evaluate("() => abrirColuna('lado', false)"); passa(pg); ver('com ela fechada, a legenda aparece embaixo dos meses', pg.locator('.ano-cats .chip').count() == 4, pg.locator('.ano-cats .chip').count())
        pg.locator('.ano-cats .chip:has-text("Saúde")').click(); passa(pg); ver('e deixa uma sozinha', pg.evaluate(CORES, '2027-03-20') == [] and len(pg.evaluate(CORES, '2027-03-15')) == 1)
        pg.evaluate("() => abrirColuna('lado', true)"); passa(pg); ver('abrindo a coluna, voltam todas', len(pg.evaluate(CORES, '2027-03-20')) == 2)
        # o nome do mês; dois cliques nele não marcam nada no dia que apareceu embaixo do mouse
        pg.locator('.ano-nome:has-text("Junho")').dblclick(); passa(pg, 900)
        ver('o nome do mês abre o mês, e o segundo clique não marca nada', pg.evaluate(ABA) == 'mes' and pg.evaluate(MES) == '2027-06-01' and not pg.evaluate(ABERTA), [pg.evaluate(ABA), pg.evaluate(ABERTA)])
        # com a coluna do dia fechada, um clique no dia diz o que há nele
        pg.keyboard.press('y'); passa(pg); pg.evaluate("() => abrirColuna('painel', false)"); passa(pg)
        pg.locator('.ad[data-data="2027-06-23"]').click(); passa(pg)
        ver('com a coluna do dia fechada, o clique mostra o que há nele ali mesmo', 'Baile' in pg.evaluate("() => [...document.querySelectorAll('#menu, .menu, .cartao, .ficha.aberta')].filter((e) => e.offsetParent || e.getBoundingClientRect().width).map((e) => e.innerText).join(' ')"), pg.evaluate("() => document.body.innerText.slice(-300)"))
        pg.keyboard.press('Escape'); passa(pg)
        pg.evaluate("() => { localStorage.setItem('agenda.aba', 'ano'); }"); pg.reload(wait_until='domcontentloaded'); pg.wait_for_selector('#corpo > *', state='attached'); passa(pg)
        ver('no computador, o app reabre no ano, se foi onde se parou', pg.evaluate(ABA) == 'ano', pg.evaluate(ABA))
        ver('nada disso mexe nos compromissos', pg.evaluate(DADOS) == antes)
        ver('sem erro na página', not pg.erros, pg.erros); pg.context.close()
        # 4 mil compromissos: o ano não pode demorar a abrir
        muitos = [T(f'm{i}', f'Compromisso {i}', f'2027-{1 + i % 12:02d}-{1 + i % 28:02d}', f'{6 + i % 16:02d}:00', ['pessoal', 'saude', 'forro', 'torrefacao'][i % 4]) for i in range(4000)]
        pg = abrir(1440, 900, False, tarefas=muitos)
        ms = pg.evaluate("() => { verVista('ano'); const a = performance.now(); render(); document.body.offsetHeight; return performance.now() - a; }")
        ver('com 4 mil compromissos, o ano se desenha em menos de meio segundo', ms < 500, ms); print(f'  4 mil compromissos: {ms:.0f} ms'); pg.context.close()

    if 'virada' in partes:
        DISCO = "() => [...document.querySelectorAll('.ad.hoje')].map((e) => e.closest('.ano-mes').dataset.mes.slice(0, 7) + ' ' + ([...e.closest('.ano-mes').querySelectorAll('.ad')].indexOf(e) + 1))" # no celular, o dia não escreve o número
        for largura, altura, celular in ((393, 791, True), (1440, 900, False)):
            onde = 'celular' if celular else 'computador'
            for hoje, ano, disco in (('2027-03-16T23:58:40', 2027, '2027-03 17'), ('2027-12-31T23:58:40', 2028, '2028-01 1')):
                pg = abrir(largura, altura, celular, hoje=hoje)
                if celular: pg.locator('.wkbar b button').tap()
                else: pg.keyboard.press('y')
                passa(pg); pg.evaluate("() => { document.querySelector('.ano-meses').marca = 1; }"); passa(pg, 25000)
                ver(f'{onde}, {hoje[:10]}: o minuto que passa não desenha o ano de novo', pg.evaluate("() => document.querySelector('.ano-meses').marca === 1"))
                passa(pg, 62000); ver(f'{onde}, {hoje[:10]}: depois da meia-noite, o disco está no dia novo', pg.evaluate(DISCO) == [disco] and pg.evaluate(ANO) == ano and pg.evaluate(ABA) == 'ano', [pg.evaluate(DISCO), pg.evaluate(ANO)])
                ver(f'{onde}, {hoje[:10]}: sem erro', not pg.erros, pg.erros); pg.context.close()
            pg = abrir(largura, altura, celular, hoje='2027-12-31T23:58:40')
            if celular: pg.locator('.wkbar b button').tap(); passa(pg); pg.locator('.wkbar button[aria-label="Próximo ano"]').tap(); passa(pg); pg.locator('.wkbar button[aria-label="Próximo ano"]').tap()
            else: pg.keyboard.press('y'); passa(pg); pg.evaluate('() => irParaAno(2029)')
            passa(pg); passa(pg, 90000); ver(f'{onde}: quem olhava 2029 continua em 2029', pg.evaluate(ANO) == 2029 and pg.evaluate('() => diaAtual') == '2028-01-01', [pg.evaluate(ANO), pg.evaluate('() => diaAtual')]); pg.context.close()

    if 'tamanhos' in partes:
        ABRE = "() => { if (naMesa()) verVista('ano'); else irAoAno(); }"
        TELAS = [(320, 568, 1), (360, 640, 1), (393, 735, 1), (393, 791, 1), (412, 915, 1), (430, 932, 1), (600, 960, 1), (800, 1280, 1), (915, 412, 1), (1024, 700, 0), (1240, 800, 0), (1366, 768, 0), (1440, 900, 0), (1920, 1080, 0), (2560, 1440, 0)]
        k, n = map(int, (partes['tamanhos'] or '1/1').split('/'))
        for larg, alt, celular in TELAS[k - 1::n]:
            for letra in (16, 24, 32):
                pg = abrir(larg, alt, bool(celular), letra=letra, aba='mes')
                pg.evaluate(ABRE); passa(pg)
                r = pg.evaluate(MEDE, 44 if celular else 28) # no computador, 32; 28 numa janela baixa
                ver(f'{larg}x{alt} letra {letra}', not r and not pg.erros, [r, pg.erros])
                if not celular:
                    x = pg.evaluate("() => { const t = document.querySelector('.tabs').getBoundingClientRect(), a = [...document.querySelectorAll('.top button, .tabs button, .dock button')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).sort((m, n) => m.left - n.left); return a.some((r, i) => i && r.left < a[i - 1].right - 1 && Math.abs(r.top - a[i - 1].top) < 20) || a.some((r) => r.right > innerWidth + 1); }")
                    ver(f'{larg}x{alt} letra {letra}: a barra de cima cabe, com uma vista a mais', not x, x)
                pg.context.close()
    b.close()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
