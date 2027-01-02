# aparencia.py: escolher um tema, num navegador de verdade. Precisa do Playwright: python testes/tela/aparencia.py
# Confere, com dados inventados: experimentar não grava nada e cancelar devolve o de antes por todos os caminhos; aplicar vale, volta com
# "Desfazer" e continua depois de recarregar e na outra janela; e nenhuma troca toca num compromisso, no que está sendo escrito, na rolagem,
# no dia escolhido nem na escuta do secretário. Com a letra maior, nada sai pela lateral.
# E, nos doze temas e nas duas cores de cada um, todo texto à vista é lido contra o fundo que está mesmo atrás dele (WCAG 2.2, AA).
# E os pixels: com o tema guardado, como no aparelho de quem o escolheu, o que se pinta na tela é a paleta escrita em THEMES.md, e nenhum tema se
# confunde com outro. O nome do tema no <html> não basta: numa rodada, a ferramenta das imagens pedia um tema e recebia outro.
# Uma parte só: aparencia.py celular | computador | atalhos | movimento | cores | contraste-celular | contraste-folhas | contraste-ano | contraste-computador | contraste-rotina-celular | contraste-rotina-computador
import base64, json, re, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = sys.argv[1:] or ['celular', 'computador', 'atalhos', 'movimento', 'cores', 'contraste-celular', 'contraste-folhas', 'contraste-ano', 'contraste-computador', 'contraste-rotina-celular', 'contraste-rotina-computador']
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


T = lambda i, titulo, data, hora=None, **x: {'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': 'pessoal', 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **x}
TAREFAS = [T('a', 'Pagar o boleto', '2026-12-18'), T('b', 'Assembleia extraordinária para decidir a reforma da praça', '2026-12-23', '19:00', fim='21:00', onde='Clube do Sol'), T('c', 'Caminhada', '2026-12-23', '06:00', feito=True),
           *[T(f'e{i}', f'Tarefa número {i}', '2026-12-24', f'{7 + i:02d}:00', cat=['pessoal', 'torrefacao', 'forro', 'saude'][i % 4]) for i in range(12)], T('f', 'Almoço de domingo', '2026-12-27', '12:00')]
LISTAS = {'versao': 1, 'historico': {}, 'listas': [{'id': 'l1', 'nome': 'Mala da viagem', 'criadaEm': 1700000000000, 'itens': [{'id': f'i{n}', 'texto': f'Peça {n}', 'feito': n > 5, 'criadoEm': 1700000000000} for n in range(8)]}]}
TUDO = '() => JSON.stringify(Object.entries(localStorage).sort())'
DADOS = '() => localStorage["agenda.v1"] + localStorage["agenda.listas"]'
TEMA = '() => document.documentElement.dataset.tema'
ESCUTA = '''window.pedidos = []; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { pedidos.push('start'); setTimeout(() => this.onstart && this.onstart(), 1); } stop() { pedidos.push('stop'); } abort() { pedidos.push('abort'); } };'''

# [quantos textos foram medidos, os que ficam abaixo de 4,5:1 (3:1 nos títulos grandes)]. O fundo é o que está mesmo atrás do texto: o de um pai só conta se o texto está dentro da
# caixa dele (a hora de agora é filha da trilha do cartão do presente, e está escrita ao lado dela, sobre o cartão: medida contra a trilha, dava 4,15 onde há 6,17)
MEDE = r'''() => {
  const cor = (s) => { const m = s.match(/[\d.]+/g).map(Number); if (s.startsWith('color(')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] === undefined ? 1 : m[3]]; return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const fundo = (e, b) => { const pilha = []; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x), c = cor(s.backgroundColor), q = b && x !== e ? x.getBoundingClientRect() : null; if (q && (b.left + b.right < 2 * q.left || b.left + b.right > 2 * q.right || b.top + b.bottom < 2 * q.top || b.top + b.bottom > 2 * q.bottom)) continue; if (c[3] > 0) pilha.push(c); if (c[3] === 1) break; } let r = cor(getComputedStyle(document.documentElement).backgroundColor); if (!r[3]) r = cor(getComputedStyle(document.body).backgroundColor); for (const c of pilha.reverse()) r = sobre(c, r); return r; };
  const ruins = {}; let n = 0;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, e = t.parentElement; if (!t.data.trim() || !e || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
    const s = getComputedStyle(e); if (s.visibility !== 'visible' || +s.opacity === 0 || e.closest('[inert]') || e.closest('svg')) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) continue;
    const topo = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))); if (!topo || !(topo === e || e.contains(topo) || topo.contains(e))) continue;
    if (e.disabled || e.closest('button:disabled,[aria-disabled="true"]')) continue;
    const f = fundo(e, b), c = sobre(cor(s.color), f), a = lum(c), d = lum(f), k = (Math.max(a, d) + .05) / (Math.min(a, d) + .05); n++;
    const grande = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (k < (grande ? 3 : 4.5)) { const q = (e.className || e.tagName) + ' < ' + (e.parentElement.className || e.parentElement.tagName); if (!ruins[q] || ruins[q][0] > k) ruins[q] = [+k.toFixed(2), t.data.trim().slice(0, 30)]; }
  }
  return [n, ruins];
}'''

# v50: no Ano do computador, o número é escrito em cima das cores do dia, que são irmãs dele e não o fundo: aqui se mede cada número contra cada cor da casa
MEDE_ANO = MEDE.replace("const ruins = {}; let n = 0;", r'''const ruins = {}; let n = 0;
  for (const ad of document.querySelectorAll('.ad')) { const x = ad.querySelector('.n'); if (!x) continue;
    for (const b of ad.querySelectorAll('b')) { if (getComputedStyle(b).display === 'none') continue; /* em hoje, o disco toma o lugar delas */ const f = sobre(cor(getComputedStyle(b).backgroundColor), fundo(ad)), c = sobre(cor(getComputedStyle(x).color), f), a = lum(c), d = lum(f), k = (Math.max(a, d) + .05) / (Math.min(a, d) + .05); n++;
      if (k < 4.5) { const q = 'dia' + (ad.classList.contains('foi') ? ' passado ' : ' ') + b.dataset.corCat; if (!ruins[q] || ruins[q][0] > k) ruins[q] = [+k.toFixed(2), ad.dataset.data]; } } }''')

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura, altura, mov='reduce', c=None, **pref):
        novo = c is None
        c = c or b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion=mov, color_scheme='dark', has_touch=largura < 600)
        if novo: c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.add_init_script(ESCUTA)
        pg.clock.install(time='2026-12-23T10:00:00')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        if novo:
            pg.evaluate('g => { localStorage.clear(); for (const k in g) localStorage.setItem(k, g[k]); }', {'agenda.v1': json.dumps({'tarefas': TAREFAS}), 'agenda.listas': json.dumps(LISTAS), 'agenda.tema': 'escuro', **pref})
            pg.reload(wait_until='domcontentloaded')
        pg.wait_for_selector('#corpo > *', state='attached')
        passa(pg, 600)
        return pg

    def passa(pg, ms=400):
        pg.clock.run_for(ms)
        pg.wait_for_timeout(60)

    def galeria(pg):
        pg.click('#bt-ajustes'); passa(pg)
        pg.click('#aj-aparencia'); passa(pg)

    for largura, altura in [x for nome, x in [('celular', (390, 844)), ('computador', (1366, 768))] if nome in partes]:
        mesa, onde = largura > 600, f'{largura}: '
        pg = abrir(largura, altura)
        antes, dados = pg.evaluate(TUDO), pg.evaluate(DADOS)
        galeria(pg)
        ver(onde + 'doze temas, cada um com a sua miniatura', pg.evaluate('() => [...document.querySelectorAll(".tm")].map((x) => x.dataset.id + x.firstChild.dataset.tema).filter((x, i, t) => t.indexOf(x) === i).length') == 12)
        ver(onde + 'as miniaturas têm cores diferentes entre si', pg.evaluate('() => new Set([...document.querySelectorAll(".mini-agenda")].map((x) => { const e = getComputedStyle(x); return ["--fundo", "--painel", "--acao", "--hoje"].map((k) => e.getPropertyValue(k)).join(); })).size') == 12)

        # experimentar: nada é gravado, e cada saída devolve o de antes
        for nome, sair in [('Cancelar', lambda: pg.click('#prova-cancelar')), ('Esc', lambda: pg.keyboard.press('Escape')), ('Voltar', lambda: pg.go_back())]:
            pg.click('.tm[data-id=coffee]'); passa(pg)
            ver(onde + nome + ': o tema já está na tela', pg.evaluate(TEMA) == 'coffee' and pg.evaluate('() => document.querySelector("meta[name=theme-color]").content') == pg.evaluate('m => Nucleo.VISUAIS.coffee[m] || Nucleo.COR_BARRA.coffee', 'painel' if mesa else '-'))
            ver(onde + nome + ': experimentar não grava nada', pg.evaluate(TUDO) == antes)
            if not mesa: ver(onde + nome + ': a agenda fica à vista', pg.evaluate('() => document.getElementById("ajustes").getBoundingClientRect().top > innerHeight * .7'))
            sair(); passa(pg)
            ver(onde + nome + ': volta o de antes, e a galeria continua aberta', pg.evaluate(TEMA) == 'escuro' and pg.is_visible('.tm[data-id=coffee]') and not pg.is_visible('#prova-aplicar') and pg.evaluate(TUDO) == antes)
        ver(onde + 'o foco volta para o tema que se experimentava', pg.evaluate('() => document.activeElement.dataset.id') == 'coffee')

        # as setas experimentam; Enter aplica
        pg.focus('.tm[data-id=escuro]')
        pg.keyboard.press('ArrowRight'); passa(pg)
        if mesa:
            ver(onde + 'seta: o próximo já está na tela', pg.evaluate(TEMA) == 'valhalla' and pg.evaluate('() => document.activeElement.dataset.id') == 'valhalla')
            pg.keyboard.press('Enter'); passa(pg)
        else:
            pg.click('#prova-depois'); passa(pg)
            ver(onde + 'a barra anda pela lista', pg.evaluate(TEMA) == 'obsidian' and 'Obsidian' in pg.inner_text('#prova-nome'))
            pg.click('#prova-antes'); passa(pg)
            pg.click('#prova-aplicar'); passa(pg)
        ver(onde + 'aplicado', pg.evaluate(TEMA) == 'valhalla' and 'Valhalla em uso' in pg.inner_text('#toast') and json.loads(pg.evaluate('() => localStorage["agenda.aparencia"]'))['escuro'] == 'valhalla')
        ver(onde + 'no celular a agenda aparece; no computador a tela continua', pg.evaluate('() => document.getElementById("ajustes").classList.contains("aberta")') == mesa)
        pg.get_by_role('button', name='Desfazer').click(); passa(pg)
        ver(onde + 'Desfazer', pg.evaluate(TEMA) == 'escuro' and pg.evaluate('() => localStorage["agenda.tema"]') == 'escuro')
        ver(onde + 'os compromissos e as listas continuam idênticos', pg.evaluate(DADOS) == dados)
        if mesa: pg.keyboard.press('Escape'); passa(pg); pg.keyboard.press('Escape'); passa(pg)
        ver(onde + 'fechou', not pg.evaluate('() => !!document.querySelector(".folha.aberta")'))

        # Voltar, sem nada em experiência, sai da Aparência e depois dos Ajustes; com a barra, a folha não se abre inteira para fechar
        galeria(pg)
        pg.go_back(); passa(pg)
        ver(onde + 'Voltar: primeiro só a Aparência', pg.inner_text('#ajustes-titulo') == 'Ajustes' and pg.is_visible('#aj-aparencia'))
        pg.go_back(); passa(pg)
        ver(onde + 'Voltar: depois os Ajustes', not pg.evaluate('() => !!document.querySelector(".folha.aberta")'))

        # claro e escuro, cada um com o seu; o aparelho decide
        galeria(pg)
        pg.click('.tm[data-id=sertao]'); passa(pg); pg.click('#prova-aplicar'); passa(pg)
        ver(onde + 'um tema claro liga o claro', pg.evaluate(TEMA) == 'sertao' and pg.evaluate('() => localStorage["agenda.tema"]') == 'papel' and pg.evaluate('() => document.documentElement.dataset.tom') == 'claro')
        if not mesa: galeria(pg)
        pg.click('#ap-modo [data-v=auto]'); passa(pg)
        ver(onde + 'do aparelho, no escuro', pg.evaluate(TEMA) == 'escuro')
        pg.emulate_media(color_scheme='light', reduced_motion='reduce'); passa(pg)
        ver(onde + 'do aparelho, no claro', pg.evaluate(TEMA) == 'sertao')
        pg.emulate_media(color_scheme='dark', reduced_motion='reduce'); passa(pg)

        # destaque, letra e movimento valem na hora; "Restaurar" devolve tudo, e se desfaz
        pg.click('#ap-destaque [data-v="1"]'); passa(pg)
        cor = pg.evaluate('() => getComputedStyle(document.documentElement).getPropertyValue("--acao")')
        pg.click('#ap-letra [data-v=grande]'); passa(pg)
        pg.click('#ap-calmo'); passa(pg)
        ver(onde + 'a segunda cor, a letra grande e menos movimento', cor == pg.evaluate('() => getComputedStyle(document.querySelector("#ap-destaque [data-v=\\"1\\"]")).getPropertyValue("--acao")') and pg.evaluate('() => [document.documentElement.style.fontSize, document.documentElement.hasAttribute("data-calmo"), getComputedStyle(document.getElementById("ajustes")).transitionDuration].join()') == '125%,true,0s')
        ver(onde + 'letra grande: a Aparência não sai pela lateral', pg.evaluate('() => { const c = document.querySelector("#ajustes .folha-campos"); return c.scrollWidth <= c.clientWidth; }'))
        pg.get_by_text('Restaurar a aparência de fábrica').click(); passa(pg)
        ver(onde + 'restaurada', pg.evaluate('() => [document.documentElement.dataset.tema, document.documentElement.style.fontSize, document.documentElement.hasAttribute("data-calmo"), document.documentElement.hasAttribute("data-destaque"), localStorage["agenda.tema"]].join()') == 'escuro,,false,false,escuro')
        pg.get_by_role('button', name='Desfazer').click(); passa(pg)
        ver(onde + 'restaurar se desfaz', pg.evaluate('() => [document.documentElement.style.fontSize, document.documentElement.hasAttribute("data-calmo"), document.documentElement.hasAttribute("data-destaque"), localStorage["agenda.tema"]].join()') == '125%,true,true,auto')
        ver(onde + 'os compromissos e as listas continuam idênticos, no fim', pg.evaluate(DADOS) == dados)

        # recarregar: tudo continua, e a letra grande cabe em cada aba
        pg.reload(wait_until='domcontentloaded'); pg.wait_for_selector('#corpo > *', state='attached'); passa(pg, 700)
        ver(onde + 'continua depois de recarregar', pg.evaluate('() => [document.documentElement.dataset.tema, document.documentElement.style.fontSize, document.documentElement.hasAttribute("data-destaque")].join()') == 'escuro,125%,true')
        for aba in ['linha', 'semana', 'mes', 'listas']:
            pg.evaluate('a => document.querySelector("[data-aba=" + a + "]").click()', aba); passa(pg, 600)
            sobra = pg.evaluate('() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll(".top button,.tabs button,.dock button")].filter((x) => x.offsetParent && (x.getBoundingClientRect().right > innerWidth + 1 || x.getBoundingClientRect().left < -1)).map((x) => x.id || x.textContent)]')
            ver(onde + aba + ': a letra grande não empurra nada para fora', sobra[0] <= 0 and len(sobra) == 1, sobra)
        ver(onde + 'sem erros', not pg.erros, pg.erros)

        # a outra janela: o tema chega lá, e o que se faz nela fica como está
        outra = abrir(largura, altura, c=pg.context)
        outra.evaluate('() => document.querySelector("[data-aba=linha]").click()'); passa(outra)
        outra.click('#bt-novo'); passa(outra)
        outra.fill('#f-titulo', 'Um compromisso pela metade')
        outra.evaluate('() => { const f = document.getElementById("f-titulo"); f.focus(); f.setSelectionRange(3, 9); document.querySelector("#corpo > *").marca = 1; document.getElementById("corpo").scrollTop = 40; }')
        como = '() => { const f = document.getElementById("f-titulo"); return [f.value, document.activeElement === f, f.selectionStart, f.selectionEnd, document.querySelector("#corpo > *").marca, document.getElementById("corpo").scrollTop].join(); }'
        era = outra.evaluate(como)
        pg.evaluate('() => { usarTema("ocean"); }'); passa(pg); passa(outra)
        ver(onde + 'a outra janela troca junto', outra.evaluate(TEMA) == 'ocean', outra.evaluate(TEMA))
        ver(onde + 'o que se escreve, a seleção e a rolagem ficam, e a agenda não é refeita', outra.evaluate(como) == era and ',1,' in era, [era, outra.evaluate(como)])
        ver(onde + 'sem erros na outra', not outra.erros, outra.erros)
        outra.close()
        pg.context.close()

    # no computador: o Ctrl+K e o menu Exibição
    if 'atalhos' in partes:
        pg = abrir(1366, 768)
        antes = pg.evaluate(TUDO)
        pg.keyboard.press('Control+k'); passa(pg)
        pg.keyboard.type('tema nordic'); passa(pg)
        ver('Ctrl+K: o tema escolhido na lista já está na tela', pg.evaluate(TEMA) == 'nordic')
        pg.keyboard.press('Escape'); passa(pg)
        ver('Ctrl+K: Esc devolve o de antes, sem gravar', pg.evaluate(TEMA) == 'escuro' and pg.evaluate(TUDO) == antes)
        pg.keyboard.press('Control+k'); passa(pg)
        pg.keyboard.type('tema scandalli'); passa(pg)
        pg.keyboard.press('Enter'); passa(pg)
        ver('Ctrl+K: Enter aplica', pg.evaluate(TEMA) == 'scandalli' and json.loads(pg.evaluate('() => localStorage["agenda.aparencia"]'))['escuro'] == 'scandalli')
        pg.keyboard.press('Control+z'); passa(pg)
        ver('Ctrl+Z com o aviso à vista', pg.evaluate(TEMA) == 'escuro')
        pg.keyboard.press('Control+k'); passa(pg)
        ver('Ctrl+K: sem nada escrito, os temas não tomam a lista', 'Tema ' not in pg.inner_text('.paleta'), pg.inner_text('.paleta'))
        pg.keyboard.press('Escape'); passa(pg)
        pg.click('#bt-exibir'); passa(pg)
        pg.locator('.menu-item', has_text='Tema').click(); passa(pg)
        pg.locator('.menu-item', has_text='Carbon').click(); passa(pg)
        ver('Exibição: o tema troca, e a marca anda com ele', pg.evaluate(TEMA) == 'carbon' and pg.evaluate('() => [...document.querySelectorAll(".menu-item[aria-checked=true] span")].map((x) => x.textContent).join()') == 'Carbon,Escuro', pg.evaluate('() => [...document.querySelectorAll(".menu-item[aria-checked=true] span")].map((x) => x.textContent).join()'))
        ver('sem erros no computador', not pg.erros, pg.erros)
        pg.context.close()

    # com movimento: a passagem de um tema para o outro, e o secretário ouvindo no meio dela
    if 'movimento' in partes:
        pg = abrir(390, 844, mov='no-preference')
        pg.evaluate('() => { window.passagens = 0; const v = document.startViewTransition.bind(document); document.startViewTransition = (f) => { passagens++; return v(f); }; }')
        galeria(pg)
        pg.click('.tm[data-id=imperium]'); passa(pg, 600)
        for _ in range(3): pg.click('#prova-depois', no_wait_after=True) # mais depressa do que a passagem
        passa(pg, 600)
        ver('trocas seguidas: vale a última', pg.evaluate(TEMA) == 'scandalli' and pg.evaluate('() => passagens') == 4, [pg.evaluate(TEMA), pg.evaluate('() => passagens')])
        pg.click('#prova-aplicar'); passa(pg, 700)
        ver('com movimento: aplicado, e a folha saiu', pg.evaluate(TEMA) == 'scandalli' and not pg.evaluate('() => !!document.querySelector(".folha.aberta, .provando, .veu.clara")'))
        pg.click('#dock-mic, .dock-mic'); passa(pg, 300)
        ouvindo = pg.evaluate('() => [pedidos.join(), !!document.querySelector("#fala.aberta")].join()')
        pg.evaluate('() => comPassagem(() => usarTema("carbon"))'); passa(pg, 300)
        ver('o secretário continua ouvindo', pg.evaluate(TEMA) == 'carbon' and pg.evaluate('() => [pedidos.join(), !!document.querySelector("#fala.aberta")].join()') == ouvindo and 'start' in ouvindo, ouvindo)
        ver('sem erros com movimento', not pg.erros, pg.erros)
        pg.context.close()
    if 'cores' in partes:
        # THEMES.md: tema → fundo, painel, superfície, texto, o que se toca, o presente em letra e cheio, atenção, perigo, feito
        PALETA = {re.sub(r', claro$', '', c[0]): [re.search('#[0-9a-f]{6}', x)[0] for x in c[1:11]] for c in ([x.strip() for x in l.strip('|\n').split('|')] for l in (RAIZ / 'THEMES.md').read_text('utf8').splitlines()) if len(c) == 11 and '#' in c[1] and '#' in c[10]}
        leitor = b.new_page()
        def pinta(pg, pecas):  # os pixels da tela fotografada, no lugar de cada peça
            onde = pg.evaluate('(ps) => ps.map(([q, x, y]) => { const e = [...document.querySelectorAll(q)].find((k) => k.getClientRects().length); if (!e) return [-1, -1]; const r = e.getBoundingClientRect(); return [r.left + x, y === null ? r.top + r.height / 2 : r.top + y]; })', pecas)
            return leitor.evaluate('''async ([b, ps]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
              return ps.map(([X, Y]) => X < 0 ? null : '#' + [...x.getImageData(X, Y, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')); }''', [base64.b64encode(pg.screenshot()).decode(), onde])
        rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
        perto = lambda a, c: a is not None and max(abs(x - y) for x, y in zip(rgb(a), rgb(c))) <= 2
        def lab(c):
            r, g, z = [(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (x / 255 for x in rgb(c))]
            l, m, s = (.4122214708 * r + .5363325363 * g + .0514459929 * z) ** (1 / 3), (.2119034982 * r + .6806995451 * g + .1073969566 * z) ** (1 / 3), (.0883024619 * r + .2817188376 * g + .6299787005 * z) ** (1 / 3)
            return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]
        dist = lambda a, c: 100 * sum((x - y) ** 2 for x, y in zip(lab(a), lab(c))) ** .5
        letra = '(qs) => qs.map((q) => { const e = [...document.querySelectorAll(q)].find((k) => k.getClientRects().length), m = e && getComputedStyle(e).color.match(/\\d+/g); return m ? "#" + m.slice(0, 3).map((v) => (+v).toString(16).padStart(2, "0")).join("") : null; })'
        for largura, altura in ((412, 915), (1366, 768)):
            mesa, vistos = largura > 600, {}
            pg = abrir(largura, altura, **{'agenda.v1': json.dumps({'tarefas': TAREFAS + [T('ag', 'Visita à fazenda', '2026-12-23', '09:30', fim='11:00', cat='torrefacao')]})})
            for tema, nome, tom in pg.evaluate('() => Object.entries(Nucleo.VISUAIS).map(([id, v]) => [id, v.nome, v.tom])'):
                claro = tom == 'claro'
                pg.evaluate('([m, a]) => { localStorage["agenda.tema"] = m; localStorage["agenda.aparencia"] = JSON.stringify(a); localStorage["agenda.aba"] = "linha"; }', ['papel' if claro else 'escuro', {tom: tema}])
                pg.reload(wait_until='domcontentloaded'); pg.wait_for_selector('#corpo > *', state='attached'); passa(pg, 600)
                fundo, painel, sup, texto, acao, agora, cheio, atencao, perigo, feito = PALETA[nome]
                presente, suave = pg.evaluate('() => ["--sup-1", "--sup-2", "--acao-suave"].map((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim())')[0 if claro else 1::1][0], pg.evaluate('() => getComputedStyle(document.documentElement).getPropertyValue("--acao-suave").trim()')
                pecas = [['#corpo', 3, 300], ['.lado' if mesa else '.tabs', 4, 12], ['#bt-novo', 6, None], ['.task.acontece', 5, None], ['.task.feito .ck i', 5, None]]
                r = pinta(pg, pecas); letras = pg.evaluate(letra, ['.task.acontece .tt', '.day.hoje .dnum', '.day.atr .t, .task.atrasada .t'])
                pg.evaluate('() => document.querySelector("[data-aba=mes]").click()'); passa(pg, 500)
                r += pinta(pg, [['.lm-dia.hoje .n, .lm-dia.hoje' if mesa else '.cell.hoje .dn', 5, None]] + ([['.tabs [aria-current=page]', 4, None]] if mesa else []))
                pg.evaluate('() => abrirAjustes()'); passa(pg, 700)
                r += pinta(pg, [['#ajustes', 8, 40]])
                quer = [fundo, painel, acao, presente, feito, cheio] + ([suave] if mesa else []) + [sup]
                ver(f'{largura}, {nome}: os pixels são os da paleta', pg.evaluate(TEMA) == tema and all(perto(x, y) for x, y in zip(r, quer)), [tema, list(zip(r, quer))])
                ver(f'{largura}, {nome}: as letras são as da paleta', letras == [texto, agora, atencao], [letras, texto, agora, atencao])
                vistos[tema] = (tom, [r[0], r[1], r[2], r[5]])
            pares = sorted((sorted((dist(x, y) for x, y in zip(vistos[i][1], vistos[k][1])), reverse=True)[:2] + [i, k]) for i in vistos for k in vistos if i < k and vistos[i][0] == vistos[k][0])
            # em OKLab ×100, 2 é o que se percebe com os dois lado a lado; o par mais próximo (Nordic Light e Papel) está em 6,8
            ver(f'{largura}: nenhum tema se confunde com outro: entre dois do mesmo tom, uma das quatro cores que mais aparecem é bem diferente', len(vistos) == 12 and pares[0][0] >= 6, pares[:4])
            ver(f'{largura}: a medida acusa um tema trocado', not all(perto(x, y) for x, y in zip(vistos['escuro'][1], vistos['scandalli'][1])))
            if '-v' in sys.argv: print(sorted(pares, key=lambda x: x[1])[:6])
            pg.context.close()
        leitor.close()

    # o contraste, na tela de verdade
    def digita(pg, onde, texto, enter=False):
        pg.click(onde); passa(pg); pg.keyboard.type(texto)
        if enter: pg.keyboard.press('Enter')

    # v36: uma viagem de vários dias, a hora de sair e o que espera um horário (com um já marcado, que ganha o contorno)
    VIAGEM = [T(f'v{n}', 'Viagem para a serra', f'2026-12-{n}', cat='pessoal', serie={'id': 'v', 'indice': n - 23, 'ate': '2026-12-29', 'regra': {'freq': 'dia', 'intervalo': 1, 'inicio': '2026-12-23', 'fim': {'tipo': 'data', 'data': '2026-12-29'}}}) for n in range(23, 30)]
    ESPERA = [T('s1', 'Consulta', '2026-12-23', '15:00', fim='16:00', onde='Rua do Futuro, 120', ida=40, cat='saude'), T('s2', 'Trocar o óleo', '2026-12-23'), T('s3', 'Ligar para o fornecedor', '2026-12-22', cat='torrefacao')]
    com = lambda pg, ts: pg.evaluate('(ts) => { estado.tarefas.push(...ts); render(); }', ts)
    # v50: um ano com as cinco categorias, de uma a três por dia, em dias que passaram e que ainda vêm
    CATS5 = ['pessoal', 'torrefacao', 'forro', 'saude', 'trabalho']
    ANO = [T(f'z{m}-{d}-{k}', 'Compromisso', f'{2026 + m // 12}-{m % 12 + 1:02d}-{d:02d}', '09:00', cat=CATS5[(d + k * 2 + m) % 5]) for m in range(24) for d in range(1, 28, 2) for k in range(1 + d % 3)]
    ano = lambda pg, qual: (com(pg, ANO), pg.evaluate('(a) => { if (naMesa()) verVista("ano"); else irAoAno(); irParaAno(a); }', qual))
    # v53: a rotina, que recua pela cor: todo dia, nos dias úteis e uma vez por semana, com dias por marcar, dias feitos e, entre eles, o que só acontece uma vez
    sempre = lambda sid, nome, dias, regra, **x: [T(f'{sid}{n}', nome, f'2026-12-{n}', serie={'id': sid, 'indice': k, 'ate': '2026-12-31', 'campos': True, 'regra': {'intervalo': 1, 'inicio': f'2026-12-{dias[0]}', 'fim': {'tipo': 'nunca'}, **regra}}, feito=n < 21, **x) for k, n in enumerate(dias)]
    ROTINA = sempre('ch', 'Chá', range(14, 32), {'freq': 'dia'}, cat='saude', onde='Em casa') + sempre('of', 'Oficina', [n for n in range(14, 32) if n % 7 not in (5, 6)], {'freq': 'semana', 'dias': [1, 2, 3, 4, 5]}, cat='trabalho', hora='08:30', fim='17:00', onde='Oficina do centro') \
        + sempre('tr', 'Treino', range(15, 32, 7), {'freq': 'semana', 'dias': [2]}, cat='pessoal', hora='19:00') + sempre('en', 'Ensaio', range(16, 32, 7), {'freq': 'semana', 'dias': [3]}, cat='forro', hora='20:00') + sempre('to', 'Torra', range(19, 32, 7), {'freq': 'semana', 'dias': [6]}, cat='torrefacao', hora='09:00', fim='12:00')
    com_rotina = lambda pg, ir: (com(pg, ROTINA), pg.evaluate(ir))
    planejar = lambda pg: (com(pg, ESPERA), pg.evaluate('() => abrirPlano()'), passa(pg, 500), pg.locator('.pl-hora').first.click())
    ESTADOS = {
        'contraste-celular': [(412, 915), {'agenda': lambda pg: None, 'mês': lambda pg: pg.click('[data-aba=mes]'), 'mês com viagem': lambda pg: (com(pg, VIAGEM), pg.click('[data-aba=mes]')), 'ano': lambda pg: ano(pg, 2026), 'agenda com a hora de sair': lambda pg: com(pg, ESPERA), 'ficha': lambda pg: pg.evaluate('() => abrirFicha("b")'),
                              'formulário': lambda pg: (pg.click('#bt-novo'), passa(pg), pg.fill('#f-titulo', 'Reunião com o fornecedor amanhã 11h30 até 12h30 torrefação'))}],
        'contraste-folhas': [(412, 915), {'planejar': planejar, 'secretário': lambda pg: digita(pg, '#bt-escrever', 'aula de acordeão amanhã das 9h30 às 10h30', True), 'aparência': galeria, 'rotina': lambda pg: pg.evaluate('() => abrirRotina()'), 'rotina de uma categoria': lambda pg: (pg.evaluate('() => abrirRotina()'), passa(pg), pg.locator('.ro-cat').first.click())}],
        'contraste-ano': [(1366, 768), {'ano, com os dias que passaram': lambda pg: ano(pg, 2026), 'ano, com os que ainda vêm': lambda pg: ano(pg, 2027)}],
        'contraste-computador': [(1366, 768), {'semana': lambda pg: pg.click('[data-aba=semana]'), 'semana com viagem e hora de sair': lambda pg: (com(pg, VIAGEM + ESPERA), pg.click('[data-aba=semana]')), 'mês com viagem': lambda pg: (com(pg, VIAGEM), pg.click('[data-aba=mes]')), 'planejar': planejar, 'dia': lambda pg: pg.evaluate('() => { verVista("semana", 1); abrirColuna("painel", true); }'),
                                 'menu': lambda pg: pg.click('#bt-exibir'), 'comandos': lambda pg: (pg.keyboard.press('Control+k'), passa(pg), pg.keyboard.type('tarefa')), 'rotina': lambda pg: (pg.keyboard.press('r'), passa(pg), pg.locator('.ro-cat').first.click())}],
        'contraste-rotina-celular': [(412, 915), {'rotina na agenda, com a faixa aberta': lambda pg: com_rotina(pg, '() => { atrasadosAbertos = true; verVista("linha"); }'), 'rotina nos outros dias da agenda': lambda pg: com_rotina(pg, '() => irAoDia("2026-12-25")'), 'rotina na semana': lambda pg: com_rotina(pg, '() => verVista("semana")'),
                                     'rotina no mês': lambda pg: com_rotina(pg, '() => verVista("mes")'), 'rotina na busca': lambda pg: (com_rotina(pg, '() => abrirBusca()'), passa(pg), pg.fill('#bu-q', 'chá'))}],
        'contraste-rotina-computador': [(1366, 768), {'rotina na grade': lambda pg: com_rotina(pg, '() => verVista("semana", 7)'), 'rotina no mês': lambda pg: com_rotina(pg, '() => verVista("mes")'), 'rotina no ano': lambda pg: com_rotina(pg, '() => verVista("ano")'), 'rotina na agenda': lambda pg: com_rotina(pg, '() => { atrasadosAbertos = true; verVista("linha"); }')}],
    }
    for parte, ((largura, altura), estados) in ESTADOS.items():
        if parte not in partes: continue
        for estado, ir in estados.items():
            pg = abrir(largura, altura)
            ir(pg); passa(pg, 700)
            ruins, medidos = [], []
            if 'rotina' in parte: ver(f'{estado}: a rotina está na tela, recuada', estado == 'rotina na busca' or pg.evaluate('() => [...document.querySelectorAll("#corpo .rot")].filter((e) => e.getClientRects().length).length') > 2)
            for segunda in (False, True):
                for tema in pg.evaluate('() => Object.keys(Nucleo.VISUAIS)'):
                    pg.evaluate('([id, d]) => { const n = Nucleo.comTema({ modo: "escuro", escuro: "escuro", claro: "papel", destaque: d ? [id] : [] }, id); aparencia = Object.assign({}, Nucleo.APARENCIA_PADRAO, n); temaSemGravar = n.modo; aplicarTema(); }', [tema, segunda])
                    passa(pg, 60)
                    n, r = pg.evaluate(MEDE_ANO); medidos.append(n); ruins += [[tema, segunda, q, v] for q, v in r.items()]
            ver(f'{estado}: todo texto se lê, em todos os temas', len(medidos) == 24 and min(medidos) > 10 and not ruins, [min(medidos), ruins])
            pg.evaluate('() => document.documentElement.style.setProperty("--texto-2", getComputedStyle(document.documentElement).getPropertyValue("--contorno"))')
            ver(f'{estado}: a medida acusa um texto apagado', pg.evaluate(MEDE)[1])
            if parte == 'contraste-ano':
                pg.evaluate('() => { for (const b of document.querySelectorAll(".ad>b")) b.style.background = "var(--c)"; }')
                ver(f'{estado}: a medida acusa um número em cima da cor cheia', any(k.startswith('dia') for k in pg.evaluate(MEDE_ANO)[1]))
            pg.context.close()
    b.close()

print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
