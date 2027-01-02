# rotina.py: a Rotina, num navegador de verdade. Precisa do Playwright: python testes/tela/rotina.py
# Com uma semana inventada, de números conhecidos: a folha diz o que as contas dizem (planejado, feito, sem resposta, livre), a categoria e a
# semana escolhidas mudam só o que devem, o dia e o vão levam ao lugar certo, tudo acompanha uma mudança feita por baixo, e olhar não muda nada.
# Uma parte só: rotina.py celular | computador | letra
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = sys.argv[1:] or ['celular', 'computador', 'letra']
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


T = lambda i, titulo, data, hora=None, fim=None, cat='pessoal', **x: {'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': cat, 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **({'fim': fim} if fim else {}), **x}
REGRA = {'freq': 'semana', 'intervalo': 1, 'dias': [3], 'inicio': '2026-12-16', 'fim': {'tipo': 'nunca'}}
AULA = lambda n, data: T(f'aula-{n}', 'Acordeão', data, '19:00', '20:00', 'forro', serie={'id': 'aula', 'regra': REGRA, 'indice': n, 'ate': '2027-01-06', 'campos': True})
# A semana de 20 a 26 de dezembro, com hoje na quarta, 23, às 10h: 10 h planejadas (segunda das 8 às 13, quarta das 19 às 20, sábado das 22 às 2),
# 4 h feitas, 2 h sem resposta, 1 h com mais de um ao mesmo tempo e um compromisso sem hora. O que não rolou fica fora.
TAREFAS = [T('torra', 'Torra', '2026-12-21', '08:00', '12:00', 'torrefacao', feito=True), T('entrega', 'Entrega', '2026-12-21', '11:00', '13:00'), T('dente', 'Dentista', '2026-12-22', '09:00', '10:00', 'saude', estado='naoRolou'),
           AULA(0, '2026-12-16'), AULA(1, '2026-12-23'), AULA(2, '2026-12-30'), T('sacas', 'Comprar sacas', '2026-12-24', cat='torrefacao'), T('baile', 'Baile', '2026-12-26', '22:00', '02:00', 'forro'), T('antes', 'Torra', '2026-12-15', '08:00', '10:00', 'torrefacao', feito=True)]
CORPO = '() => document.getElementById("rotina-corpo").innerText.replace(/\\s+/g, " ")'
DADOS = '() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /v1|listas|tema|aparencia/.test(k)).sort())'

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura, altura, aba='semana', **pref):
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=largura < 600)
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.clock.install(time='2026-12-23T10:00:00')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        g = {**{'agenda.dica.' + d: 'visto' for d in ('semana', 'mes', 'horas')}, 'agenda.v1': json.dumps({'versao': 1, 'tarefas': TAREFAS}), 'agenda.tema': 'escuro', 'agenda.aba': aba, **pref}
        pg.evaluate('(o) => { localStorage.clear(); for (const [k, v] of Object.entries(o)) localStorage[k] = v; }', g)
        pg.reload(wait_until='domcontentloaded'); passa(pg)
        return pg

    def passa(pg, ms=400): pg.clock.run_for(ms); pg.wait_for_timeout(40)
    ABERTA = '() => document.getElementById("rotina").classList.contains("aberta")'

    if 'celular' in partes:
        pg = abrir(412, 915)
        bt = pg.locator('.wkbar b button')
        # v53: a aula de toda quarta é da rotina; a tela passou a escrever "2 fora da rotina", e quem ouve ouve as duas contas. Os 3 continuam os mesmos.
        ver('na Semana, o número de compromissos abre a Rotina e diz isso', bt.get_attribute('aria-label') == '3 compromissos, 2 fora da rotina. Abrir a rotina da semana' and bt.inner_text().startswith('2 fora da rotina'), [bt.get_attribute('aria-label'), bt.inner_text()])
        ver('o botão tem altura de toque', bt.bounding_box()['height'] >= 44, bt.bounding_box())
        antes = pg.evaluate(DADOS)
        bt.click(); passa(pg)
        texto = pg.evaluate(CORPO)
        for nome, trecho in {'a semana do calendário': '20 – 26 dez, esta semana', 'o planejado, sem contar em dobro': '10 h planejadas', 'o feito, só o que foi marcado': '4 h marcadas como feitas', 'o que passou e ninguém respondeu': '2 h sem resposta',
                             'o que coincide': '1 h com mais de um ao mesmo tempo', 'o que não tem hora': '1 compromisso sem hora', 'a categoria que leva mais tempo primeiro': 'Forró 45% 5 h Torrefação 36% 4 h Pessoal 18% 2 h', 'o dia mais cheio': 'Mais cheio: segunda.',
                             'os mais livres, de hoje em diante': 'Mais livres, daqui em diante: quinta, sexta e sábado.', 'a comparação': '7 h a mais do que na semana anterior.', 'o que se repete': 'Acordeão qua 1 h', 'o livre, como estimativa': 'Cerca de 56 h daqui até sábado, entre 07:00 e 22:00. É uma estimativa'}.items():
            ver('diz ' + nome, trecho in texto, texto)
        ver('não afirma o que não sabe: nem meta, nem nota, nem o que não rolou', not any(x in texto for x in ('Dentista', 'meta', 'nota ', 'Saúde')), texto)
        dias = pg.evaluate('() => [...document.querySelectorAll(".ro-dias .ro-dia")].map((e) => e.getAttribute("aria-label"))')
        ver('cada dia se lê sem ver a barra', dias[1] == 'Segunda, 21 de dezembro: 5 h planejadas, 4 h feitas' and dias[3].startswith('Hoje: 1 h planejada') and dias[2].endswith('nada com hora'), dias)
        ver('o número do dia é o mesmo do alto da Semana do computador', pg.evaluate('() => [6].map((i) => Nucleo.minutosOcupados(estado.tarefas, Nucleo.somaDias("2026-12-20", i)))') == [120] and '2 h planejadas' in dias[6], dias[6])
        # uma categoria
        pg.click('.ro-cat >> nth=1'); passa(pg)
        so = pg.evaluate(CORPO)
        ver('uma categoria: os dias e as semanas são os dela', 'Os dias de Torrefação' in so and 'Semana a semana de Torrefação' in so and '2 h a mais do que na semana anterior' in so, so)
        ver('e o total continua o da semana inteira', '10 h planejadas' in so and 'Forró 45% 5 h' in so)
        ver('sem falar do livre, que é de todas', 'Tempo livre' not in so)
        ver('a escolhida diz que está, e o foco fica nela', pg.evaluate('() => [...document.querySelectorAll(".ro-cat")].map((e) => e.getAttribute("aria-pressed")).join() + document.activeElement.dataset.f') == 'false,true,falsecat:torrefacao')
        # as semanas
        lugar = pg.evaluate('() => document.querySelector(".ro-semanas").innerText.replace(/\\d+ h( \\d+)?/g, "").replace(/\\s+/g, " ").trim()')
        pg.click('.ro-semanas .ro-dia >> nth=4'); passa(pg)
        outra = pg.evaluate(CORPO)
        ver('a semana tocada', '13 – 19 dez, semana passada' in outra and '3 h planejadas' in outra, outra)
        ver('as barras não saem do lugar', pg.evaluate('() => document.querySelector(".ro-semanas").innerText.replace(/\\d+ h( \\d+)?/g, "").replace(/\\s+/g, " ").trim()') == lugar)
        ver('a categoria escolhida continua', 'Os dias de Torrefação' in outra)
        pg.click('#rotina [data-passo="1"]'); passa(pg); pg.click('#rotina [data-passo="1"]'); passa(pg)
        frente = pg.evaluate(CORPO)
        ver('as setas andam uma semana, e a escolhida sem nada continua à vista para se desfazer', '27 dez – 2 jan 2027, semana que vem' in frente and pg.evaluate('() => document.querySelector(".ro-cat[aria-pressed=true]").innerText.includes("Torrefação")'), frente)
        pg.click('.ro-cat[aria-pressed=true]'); passa(pg)
        ver('tocada de novo, voltam todas', pg.locator('.ro-cat[aria-pressed=true]').count() == 0 and 'Os dias de' not in pg.evaluate(CORPO))
        pg.click('#rotina [data-passo="-1"]'); passa(pg)
        # uma mudança por baixo (o outro aparelho, a outra janela)
        pg.evaluate('() => { document.getElementById("rotina-corpo").scrollTop = 200; const t = estado.tarefas.find((x) => x.id === "entrega"); t.feito = true; render(); }'); passa(pg)
        ver('aberta, ela acompanha o que muda, no mesmo lugar', '5 h marcadas como feitas' in pg.evaluate(CORPO) and 'sem resposta' not in pg.evaluate(CORPO).split('Como se conta')[0] and pg.evaluate('() => document.getElementById("rotina-corpo").scrollTop') == 200, pg.evaluate(CORPO)[:200])
        presa = pg.evaluate('() => { const c = document.getElementById("rotina-corpo"), r = c.getBoundingClientRect(); return [1, 5, 9].map((y) => !!document.elementFromPoint(r.left + r.width / 2, r.top + y).closest(".wkbar")); }')
        ver('rolando, a barra da semana fica rente ao título: nada aparece por cima dela', presa == [True] * 3, presa)
        pg.evaluate('() => { const t = estado.tarefas.find((x) => x.id === "entrega"); t.feito = false; render(); }')
        ver('olhar não muda nada: a agenda está byte por byte como antes', pg.evaluate(DADOS) == antes)
        # um dia, um vão, e fechar
        pg.click('.ro-dias .ro-dia >> nth=6'); passa(pg, 900)
        ver('o dia tocado abre na Agenda', not pg.evaluate(ABERTA) and pg.evaluate('() => aba') == 'linha' and pg.evaluate('() => { const r = document.querySelector("section.dia[data-data=\\"2026-12-26\\"]").getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }'))
        pg.click('[data-aba=semana]'); passa(pg); pg.click('.wkbar b button'); passa(pg)
        pg.locator('.ro-vao').first.click(); passa(pg)
        ver('um vão livre abre um compromisso novo, com o dia e a hora', pg.evaluate('() => [painel === $folha, folha && folha.data, folha && folha.hora]') == [True, '2026-12-24', '07:00'], pg.evaluate('() => [painel && painel.id, folha && folha.data, folha && folha.hora]'))
        pg.keyboard.press('Escape'); passa(pg)
        ver('e nada foi marcado por isso', pg.evaluate(DADOS) == antes)
        pg.click('.wkbar b button'); passa(pg); pg.go_back(); passa(pg)
        ver('o Voltar do celular fecha só a Rotina', not pg.evaluate(ABERTA) and pg.evaluate('() => aba') == 'semana')
        ver('nenhum erro', not pg.erros, pg.erros)
        pg.context.close()

    if 'computador' in partes:
        pg = abrir(1366, 768)
        antes = pg.evaluate(DADOS)
        pg.keyboard.press('r'); passa(pg)
        ver('a tecla R', pg.evaluate(ABERTA) and '20 – 26 dez, esta semana' in pg.evaluate(CORPO))
        pg.keyboard.press('Escape'); passa(pg)
        ver('Esc fecha', not pg.evaluate(ABERTA))
        pg.click('#bt-exibir'); passa(pg); pg.click('.menu-item:has-text("Rotina da semana")'); passa(pg)
        ver('pela Exibição', pg.evaluate(ABERTA)); pg.keyboard.press('Escape'); passa(pg)
        pg.keyboard.press('Control+k'); passa(pg); pg.keyboard.type('equilibrio'); passa(pg); pg.keyboard.press('Enter'); passa(pg)
        ver('pelos comandos, também por outra palavra', pg.evaluate(ABERTA)); pg.keyboard.press('Escape'); passa(pg)
        link = pg.locator('#lado-cats [data-f=rotina]') if pg.locator('#lado-cats [data-f=rotina]').count() else pg.locator('[data-f=rotina]').first
        link.click(); passa(pg)
        ver('pela coluna das categorias', pg.evaluate(ABERTA))
        inteiro = pg.evaluate(CORPO)
        pg.keyboard.press('Escape'); passa(pg)
        ver('fechada, o foco volta a quem abriu', pg.evaluate('() => document.activeElement.dataset.f') == 'rotina', pg.evaluate('() => document.activeElement.outerHTML.slice(0, 90)'))
        pg.evaluate('() => mostrarCategorias(["forro", "torrefacao"])'); passa(pg)
        pg.keyboard.press('r'); passa(pg)
        ver('o filtro da agenda não esconde tempo: os mesmos números', pg.evaluate(CORPO) == inteiro, pg.evaluate(CORPO)[:300])
        ver('com o teclado: uma categoria, e de volta', pg.evaluate('() => { document.querySelector(".ro-cat").focus(); return 1; }') and (pg.keyboard.press('Enter'), passa(pg), pg.evaluate('() => document.activeElement.getAttribute("aria-pressed")'))[2] == 'true')
        pg.keyboard.press('Enter'); passa(pg)
        pg.click('.ro-dias .ro-dia >> nth=1'); passa(pg)
        ver('o dia tocado aparece na vista em que se estava', not pg.evaluate(ABERTA) and pg.evaluate('() => aba') == 'semana' and pg.locator('.horas .col[data-data="2026-12-21"]').count() == 1)
        ver('nada mudou na agenda', pg.evaluate(DADOS) == antes)
        ver('nenhum erro', not pg.erros, pg.erros)
        pg.context.close()
        pg = abrir(1366, 768, **{'agenda.mesa': json.dumps({'comeco': 'seg'})})
        pg.keyboard.press('r'); passa(pg)
        ver('a semana começa no dia escolhido em Exibição', '21 – 27 dez, esta semana' in pg.evaluate(CORPO), pg.evaluate(CORPO)[:120])
        pg.context.close()

    if 'letra' in partes:
        for largura, altura, letra in ((360, 800, 'enorme'), (320, 640, 'normal'), (740, 360, 'normal'), (412, 915, 'enorme')):
            pg = abrir(largura, altura, **{'agenda.aparencia': json.dumps({'letra': letra})})
            if largura > 700: pg.evaluate('() => abrirRotina()')
            else: pg.locator('.wkbar b button').click()
            passa(pg)
            m = pg.evaluate('''() => { const c = document.getElementById('rotina-corpo'), r = c.getBoundingClientRect(); return { sobra: c.scrollWidth - c.clientWidth,
              fora: [...c.querySelectorAll('small,b,span,p,h3')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > r.right + 1 || x.left < r.left - 1); }).map((e) => e.textContent.slice(0, 30)),
              passa: [...c.querySelectorAll('.ro-dia')].flatMap((d) => { const w = d.getBoundingClientRect(); return [...d.querySelectorAll('small,b')].filter((e) => e.scrollWidth > w.width + 6).map((e) => e.textContent); }) }; }''')
            ver(f'{largura}×{altura}, letra {letra}: nada sai pelo lado nem passa por cima do vizinho', m['sobra'] <= 0 and not m['fora'] and not m['passa'], m)
            ver(f'{largura}×{altura}, letra {letra}: nenhum erro', not pg.erros, pg.erros)
            pg.context.close()
    b.close()

print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
