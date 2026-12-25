# aparencia.py: escolher um tema, num navegador de verdade. Precisa do Playwright: python testes/tela/aparencia.py
# Confere, com dados inventados: experimentar não grava nada e cancelar devolve o de antes por todos os caminhos; aplicar vale, volta com
# "Desfazer" e continua depois de recarregar e na outra janela; e nenhuma troca toca num compromisso, no que está sendo escrito, na rolagem,
# no dia escolhido nem na escuta do secretário. Com a letra maior, nada sai pela lateral.
# E, nos doze temas e nas duas cores de cada um, todo texto à vista é lido contra o fundo que está mesmo atrás dele (WCAG 2.2, AA).
# Uma parte só: aparencia.py celular | computador | atalhos | movimento | contraste-celular | contraste-folhas | contraste-computador
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = sys.argv[1:] or ['celular', 'computador', 'atalhos', 'movimento', 'contraste-celular', 'contraste-folhas', 'contraste-computador']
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

# [quantos textos foram medidos, os que ficam abaixo de 4,5:1 (3:1 nos títulos grandes)]
MEDE = r'''() => {
  const cor = (s) => { const m = s.match(/[\d.]+/g).map(Number); if (s.startsWith('color(')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] === undefined ? 1 : m[3]]; return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const fundo = (e) => { const pilha = []; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x), c = cor(s.backgroundColor); if (c[3] > 0) pilha.push(c); if (c[3] === 1) break; } let r = cor(getComputedStyle(document.documentElement).backgroundColor); if (!r[3]) r = cor(getComputedStyle(document.body).backgroundColor); for (const c of pilha.reverse()) r = sobre(c, r); return r; };
  const ruins = {}; let n = 0;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, e = t.parentElement; if (!t.data.trim() || !e || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue;
    const s = getComputedStyle(e); if (s.visibility !== 'visible' || +s.opacity === 0 || e.closest('[inert]') || e.closest('svg')) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) continue;
    const topo = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))); if (!topo || !(topo === e || e.contains(topo) || topo.contains(e))) continue;
    if (e.disabled || e.closest('button:disabled,[aria-disabled="true"]')) continue;
    const f = fundo(e), c = sobre(cor(s.color), f), a = lum(c), d = lum(f), k = (Math.max(a, d) + .05) / (Math.min(a, d) + .05); n++;
    const grande = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (k < (grande ? 3 : 4.5)) { const q = (e.className || e.tagName) + ' < ' + (e.parentElement.className || e.parentElement.tagName); if (!ruins[q] || ruins[q][0] > k) ruins[q] = [+k.toFixed(2), t.data.trim().slice(0, 30)]; }
  }
  return [n, ruins];
}'''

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
    # o contraste, na tela de verdade
    def digita(pg, onde, texto, enter=False):
        pg.click(onde); passa(pg); pg.keyboard.type(texto)
        if enter: pg.keyboard.press('Enter')

    # v36: uma viagem de vários dias, a hora de sair e o que espera um horário (com um já marcado, que ganha o contorno)
    VIAGEM = [T(f'v{n}', 'Viagem para a serra', f'2026-12-{n}', cat='pessoal', serie={'id': 'v', 'indice': n - 23, 'ate': '2026-12-29', 'regra': {'freq': 'dia', 'intervalo': 1, 'inicio': '2026-12-23', 'fim': {'tipo': 'data', 'data': '2026-12-29'}}}) for n in range(23, 30)]
    ESPERA = [T('s1', 'Consulta', '2026-12-23', '15:00', fim='16:00', onde='Rua do Futuro, 120', ida=40, cat='saude'), T('s2', 'Trocar o óleo', '2026-12-23'), T('s3', 'Ligar para o fornecedor', '2026-12-22', cat='torrefacao')]
    com = lambda pg, ts: pg.evaluate('(ts) => { estado.tarefas.push(...ts); render(); }', ts)
    planejar = lambda pg: (com(pg, ESPERA), pg.evaluate('() => abrirPlano()'), passa(pg, 500), pg.locator('.pl-hora').first.click())
    ESTADOS = {
        'contraste-celular': [(412, 915), {'agenda': lambda pg: None, 'mês': lambda pg: pg.click('[data-aba=mes]'), 'mês com viagem': lambda pg: (com(pg, VIAGEM), pg.click('[data-aba=mes]')), 'agenda com a hora de sair': lambda pg: com(pg, ESPERA), 'ficha': lambda pg: pg.evaluate('() => abrirFicha("b")'),
                              'formulário': lambda pg: (pg.click('#bt-novo'), passa(pg), pg.fill('#f-titulo', 'Reunião com o fornecedor amanhã 11h30 até 12h30 torrefação'))}],
        'contraste-folhas': [(412, 915), {'planejar': planejar, 'secretário': lambda pg: digita(pg, '#bt-escrever', 'aula de acordeão amanhã das 9h30 às 10h30', True), 'aparência': galeria, 'rotina': lambda pg: pg.evaluate('() => abrirRotina()'), 'rotina de uma categoria': lambda pg: (pg.evaluate('() => abrirRotina()'), passa(pg), pg.locator('.ro-cat').first.click())}],
        'contraste-computador': [(1366, 768), {'semana': lambda pg: pg.click('[data-aba=semana]'), 'semana com viagem e hora de sair': lambda pg: (com(pg, VIAGEM + ESPERA), pg.click('[data-aba=semana]')), 'mês com viagem': lambda pg: (com(pg, VIAGEM), pg.click('[data-aba=mes]')), 'planejar': planejar, 'dia': lambda pg: pg.evaluate('() => { verVista("semana", 1); abrirColuna("painel", true); }'),
                                 'menu': lambda pg: pg.click('#bt-exibir'), 'comandos': lambda pg: (pg.keyboard.press('Control+k'), passa(pg), pg.keyboard.type('tarefa')), 'rotina': lambda pg: (pg.keyboard.press('r'), passa(pg), pg.locator('.ro-cat').first.click())}],
    }
    for parte, ((largura, altura), estados) in ESTADOS.items():
        if parte not in partes: continue
        for estado, ir in estados.items():
            pg = abrir(largura, altura)
            ir(pg); passa(pg, 700)
            ruins, medidos = [], []
            for segunda in (False, True):
                for tema in pg.evaluate('() => Object.keys(Nucleo.VISUAIS)'):
                    pg.evaluate('([id, d]) => { const n = Nucleo.comTema({ modo: "escuro", escuro: "escuro", claro: "papel", destaque: d ? [id] : [] }, id); aparencia = Object.assign({}, Nucleo.APARENCIA_PADRAO, n); temaSemGravar = n.modo; aplicarTema(); }', [tema, segunda])
                    passa(pg, 60)
                    n, r = pg.evaluate(MEDE); medidos.append(n); ruins += [[tema, segunda, q, v] for q, v in r.items()]
            ver(f'{estado}: todo texto se lê, em todos os temas', len(medidos) == 24 and min(medidos) > 10 and not ruins, [min(medidos), ruins])
            pg.evaluate('() => document.documentElement.style.setProperty("--texto-2", getComputedStyle(document.documentElement).getPropertyValue("--contorno"))')
            ver(f'{estado}: a medida acusa um texto apagado', pg.evaluate(MEDE)[1])
            pg.context.close()
    b.close()

print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
