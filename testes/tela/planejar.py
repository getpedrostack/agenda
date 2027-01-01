# planejar.py: o tempo que cabe (v36), num navegador de verdade. Precisa do Playwright: python testes/tela/planejar.py
#   celular     a folha Planejar: marcar, desmarcar, todos de uma vez, a ficha e o formulário que voltam a ela
#   computador  a mesma coisa na coluna, com teclado, arrastar para a grade e Ctrl+Z
#   caminho     a hora de sair: no formulário, na agenda, na grade (no caminho livre ou no próprio bloco) e nas horas oferecidas
#   mes         a viagem como faixa no Mês, com o mouse e atrás dos números do celular
#   secretario  quanto tempo, horas livres, hora de sair, e abrir o Planejar; perguntar não muda nada
#   preferencias  as horas, os dias e o respiro de uma categoria, os motivos, e a conferência antes de gravar (v38)
# Uma parte só: planejar.py celular
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = sys.argv[1:] or ['celular', 'computador', 'caminho', 'mes', 'secretario', 'preferencias']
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
HOJE = '2026-12-23'  # uma quarta-feira, às 10h
REGRA = {'freq': 'dia', 'intervalo': 1, 'inicio': '2026-12-24', 'fim': {'tipo': 'data', 'data': '2026-12-28'}}
VIAGEM = [T(f'v{n}', 'Viagem para a serra', f'2026-12-{24 + n}', serie={'id': 'v', 'regra': REGRA, 'indice': n, 'ate': '2026-12-28', 'campos': True}) for n in range(5)]
# Cinco esperam: dois atrasados, um de hoje sem hora e dois da lista. O banco está em cima do caminho até a entrega, e o do dentista está livre.
TAREFAS = [T('o1', 'Enviar orçamento', '2026-12-17', '10:00', cat='torrefacao'), T('o2', 'Pagar a conta', '2026-12-22'), T('o3', 'Comprar sacas', HOJE, cat='torrefacao'),
           T('t1', 'Torra do lote 1', '2026-12-21', '08:00', '10:00', 'torrefacao', feito=True), T('t2', 'Torra do lote 2', HOJE, '11:00', '12:30', 'torrefacao'),
           T('d1', 'Dentista', HOJE, '14:00', '14:45', 'saude', onde='Rua do Futuro, 120', ida=40), T('b1', 'Ligar para o banco', HOJE, '15:30', '15:45'),
           T('e1', 'Entrega', HOJE, '16:00', '17:00', 'torrefacao', onde='Boa Vista', ida=25), T('r1', 'Reunião', '2026-12-24', '10:00', '11:00', onde='Centro'), *VIAGEM]
LISTAS = {'versao': 1, 'historico': {}, 'listas': [{'id': 'l1', 'nome': 'A fazer', 'vinculos': [], 'criadaEm': 1700000000000, 'itens': [{'id': f'i{n}', 'texto': x, 'feito': False} for n, x in enumerate(['Trocar a lâmpada', 'Organizar o depósito'])]}]}
DADOS = '() => JSON.stringify([JSON.parse(localStorage["agenda.v1"]).tarefas.map((t) => [t.id, t.titulo, t.data, t.hora || null, t.fim || null, t.feito, t.ida || null]).sort(), JSON.parse(localStorage["agenda.listas"]).listas.map((l) => [l.nome, l.itens.map((i) => [i.texto, !!i.feito])])])'
TOTAL = '() => (document.querySelector("#planejar-corpo .ro-total") || document.querySelector(".resumo .rs-topo small")).textContent'
ABERTA = '(id) => document.getElementById(id).classList.contains("aberta")'
# Dez atrasados com anotação, cada título um pouco mais comprido: num deles, a marca não cabe na linha do título. SOZINHAS diz em quais ela ficou numa linha em que não há texto.
ANOTADOS = [T(f'n{n}', 'Pagar a segunda parte do frete da safra nova'[:24 + n], '2026-12-22', nota='o combinado', cat='torrefacao') for n in range(0, 20, 2)]
SOZINHAS = '''() => [...document.querySelectorAll('.pl-item .mk')].filter((k) => { const a = k.getBoundingClientRect(), y = (a.top + a.bottom) / 2, r = document.createRange(); r.setStart(k.parentElement, 0); r.setEndBefore(k);
    return ![...r.getClientRects()].some((q) => q.width > 8 && q.top <= y && q.bottom >= y); }).map((k) => k.closest('.pl-item').querySelector('.ti').textContent)'''

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura, altura, aba='linha', tarefas=TAREFAS):
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=largura < 600)
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.clock.install(time=HOJE + 'T10:00:00')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        g = {**{'agenda.dica.' + d: 'visto' for d in ('semana', 'mes', 'horas')}, 'agenda.v1': json.dumps({'versao': 1, 'tarefas': tarefas}), 'agenda.listas': json.dumps(LISTAS), 'agenda.tema': 'escuro', 'agenda.aba': aba}
        pg.evaluate('(o) => { localStorage.clear(); for (const [k, v] of Object.entries(o)) localStorage[k] = v; }', g)
        pg.reload(wait_until='domcontentloaded'); passa(pg)
        return pg

    def passa(pg, ms=500): pg.clock.run_for(ms); pg.wait_for_timeout(40)
    def linha(pg, t): return pg.locator('.pl-item', has=pg.locator('.ti', has_text=t))
    def porque(pg, t): return linha(pg, t).locator('.pl-porque').text_content()
    def clica(pg, alvo, ms=500, **k): alvo.click(**k); passa(pg, ms)
    def fim(pg, parte): ver(parte + ': sem erros na página', not pg.erros, pg.erros); pg.context.close()

    if 'celular' in partes:
        pg = abrir(412, 915); era = pg.evaluate(DADOS)
        clica(pg, pg.locator('.dia-acoes button', has_text='Planejar'))
        ver('cinco esperam, e nada foi marcado ainda', pg.evaluate(TOTAL) == '5 esperam um horário' and pg.evaluate(DADOS) == era, pg.evaluate(TOTAL))
        ver('todo horário proposto está livre e por vir', pg.evaluate('''() => plano.linhas.every((x) => x.propostas.length && x.propostas.every((h) => { const de = minDe(h.hora), ate = de + x.min;
          return (h.data > hojeIso() || (h.data === hojeIso() && h.hora > "10:00")) && !Nucleo.ocupadosEm(estado.tarefas, h.data).some((o) => o.sai < ate && o.ate > de); }))'''), pg.evaluate('() => JSON.stringify(plano.linhas.map((x) => [x.titulo, x.min, x.propostas]))'))
        topos = '() => [...document.querySelectorAll(".pl-item")].map((x) => Math.round(x.getBoundingClientRect().top))'
        antes = pg.evaluate(topos); clica(pg, linha(pg, 'Enviar orçamento').locator('.pl-hora').first)
        ver('um toque marca, a linha diz onde ficou e nenhuma sai do lugar', porque(pg, 'Enviar orçamento').startswith('Marcado para') and pg.evaluate(topos) == antes, [porque(pg, 'Enviar orçamento'), antes, pg.evaluate(topos)])
        clica(pg, linha(pg, 'Enviar orçamento').locator('.pl-hora[aria-pressed="true"]'))
        ver('tocar de novo no horário aceso desmarca, e nenhuma sai do lugar', pg.evaluate(DADOS) == era and porque(pg, 'Enviar orçamento').startswith('Atrasado') and pg.evaluate(topos) == antes, porque(pg, 'Enviar orçamento'))
        clica(pg, linha(pg, 'Trocar a lâmpada').locator('.pl-hora').first)
        ver('o item da lista vira compromisso e sai dela', '"Trocar a lâmpada","2026-12' in pg.evaluate(DADOS) and 'Trocar a lâmpada' not in pg.evaluate('() => localStorage["agenda.listas"]'))
        clica(pg, linha(pg, 'Comprar sacas').locator('.pl-hora').nth(1)); pg.go_back(); passa(pg, 700)
        ver('fechada a folha, o aviso conta os dois', pg.locator('#toast').inner_text().startswith('2 marcados'), pg.locator('#toast').inner_text())
        clica(pg, pg.locator('#toast button', has_text='Desfazer')); ver('e o Desfazer dele devolve o compromisso e o item da lista', pg.evaluate(DADOS) == era)
        clica(pg, pg.locator('.dia-acoes button', has_text='Planejar'))
        clica(pg, pg.locator('#planejar-acoes button')); ver('todos de uma vez', pg.evaluate(TOTAL) == 'Tudo com horário' and pg.locator('#toast').inner_text().startswith('5 marcados'), pg.evaluate(TOTAL))
        ver('sem dois na mesma hora', pg.evaluate('() => { const v = estado.tarefas.filter((t) => t.hora && !t.feito && t.data >= hojeIso()).map((t) => t.data + t.hora); return new Set(v).size === v.length; }'))
        clica(pg, pg.locator('#toast button', has_text='Desfazer')); ver('um Desfazer só devolve os cinco', pg.evaluate(DADOS) == era and pg.evaluate(TOTAL) == '5 esperam um horário', pg.evaluate(TOTAL))
        for nome, abre, id in (('o calendário abre o formulário', '.pl-outro', 'folha'), ('o nome abre a ficha', '.abrir', 'ficha')):
            clica(pg, linha(pg, 'Pagar a conta').locator(abre), 700); ver(nome, pg.evaluate(ABERTA, id))
            clica(pg, pg.locator(f'#{id} .bt-ic[data-fecha]'), 800); ver('e, fechado, o plano volta', pg.evaluate(ABERTA, 'planejar') and pg.evaluate(TOTAL) == '5 esperam um horário')
        clica(pg, linha(pg, 'Pagar a conta').locator('.ck')); ver('concluído, fica na linha como feito', porque(pg, 'Pagar a conta') == 'Feito', porque(pg, 'Pagar a conta')); clica(pg, linha(pg, 'Pagar a conta').locator('.ck'))
        ver('nada mais mudou', pg.evaluate(DADOS) == era)
        pg.go_back(); passa(pg, 700); ver('o Voltar do aparelho fecha a folha, sem aviso quando nada ficou marcado', not pg.evaluate(ABERTA, 'planejar') and not pg.locator('#toast.visivel').count())
        # trazer os atrasados não leva junto a hora que já passou
        clica(pg, pg.locator('.day.atr .dia-alt')); clica(pg, pg.locator('button', has_text='Trazer os 2 para hoje')); ver(  # v38: os atrasados são uma faixa, e as ações dela aparecem quando ela abre
            'o que vinha das 10h vem para hoje sem hora, e o aviso oferece o Planejar', '"o1","Enviar orçamento","2026-12-23",null' in pg.evaluate(DADOS) and pg.locator('#toast button', has_text='Planejar').count() == 1, pg.locator('#toast').inner_text())
        clica(pg, pg.locator('#toast button', has_text='Desfazer')); ver('Desfazer devolve o dia e a hora', pg.evaluate(DADOS) == era)
        fim(pg, 'celular')
        pg = abrir(412, 915, tarefas=ANOTADOS); clica(pg, pg.locator('.dia-acoes button', has_text='Planejar')); ver('a marca da anotação nunca fica sozinha numa linha', pg.locator('.pl-item .mk').count() == len(ANOTADOS) and not pg.evaluate(SOZINHAS), [pg.locator('.pl-item .mk').count(), pg.evaluate(SOZINHAS)]); fim(pg, 'as marcas, no celular')

    if 'computador' in partes:
        pg = abrir(1440, 900, 'semana'); era = pg.evaluate(DADOS); tecla = lambda k: (pg.keyboard.press(k), passa(pg))
        tecla(']'); ver('o pé da coluna do dia leva ao Planejar', pg.locator('.rs-pe button', has_text='Planejar os 5 que esperam').count() == 1)
        tecla('p'); ver('P abre na coluna, com a agenda ao lado', pg.evaluate(TOTAL) == '5 esperam um horário' and pg.locator('.week').is_visible())
        tecla('Enter'); ver('Enter marca o primeiro', porque(pg, 'Enviar orçamento').startswith('Marcado para')); tecla('Control+z'); ver('Ctrl+Z volta', pg.evaluate(DADOS) == era)
        clica(pg, pg.locator('.resumo .rs-pe button')); passa(pg, 9000); tecla('Control+z'); ver('todos marcados, um Ctrl+Z só desfaz, na agenda e na lista, mesmo sem o aviso', pg.evaluate(DADOS) == era, pg.evaluate(TOTAL))
        # v39: desmarcado na própria linha, o recado "Marcado para…" continuava no canto, dizendo o que já não era verdade
        clica(pg, linha(pg, 'Enviar orçamento').locator('.pl-hora').first); dito = pg.inner_text('#toast'); clica(pg, linha(pg, 'Enviar orçamento').locator('.pl-hora[aria-pressed="true"]')); passa(pg, 400)
        ver('desmarcado na linha, o recado sai junto', 'Marcado para' in dito and not pg.locator('#toast.visivel').count() and pg.evaluate(DADOS) == era, [dito, pg.inner_text('#toast')])
        clica(pg, pg.locator('.resumo .rs-pe button')); clica(pg, linha(pg, 'Enviar orçamento').locator('.pl-hora[aria-pressed="true"]')); passa(pg, 400); restou = pg.locator('#toast.visivel button', has_text='Desfazer')
        ver('de vários, desmarcar um deixa o recado que desfaz o resto', restou.count() == 1, pg.inner_text('#toast')); clica(pg, restou); passa(pg, 400); ver('e ele desfaz o resto', pg.evaluate(DADOS) == era, pg.evaluate(TOTAL))
        de = linha(pg, 'Enviar orçamento').locator('.abrir').bounding_box(); col = pg.locator('.week .col').nth(3).bounding_box()  # sábado, 26
        pg.mouse.move(de['x'] + 60, de['y'] + 12); pg.mouse.down(); pg.mouse.move(de['x'] - 100, de['y'] + 60, steps=5); passa(pg, 100); pg.mouse.move(col['x'] + col['width'] / 2, 520, steps=8); passa(pg, 150); pg.mouse.up(); passa(pg, 600)
        ver('arrastado da coluna para a grade, ganha o dia e a hora de onde caiu', porque(pg, 'Enviar orçamento').startswith('Marcado para sábado'), porque(pg, 'Enviar orçamento'))
        tecla('Control+z'); clica(pg, linha(pg, 'Comprar sacas').locator('.pl-outro')); ver('o calendário abre a folha pequena, e o plano continua ao lado', pg.evaluate(ABERTA, 'folha') and pg.evaluate(TOTAL) == '5 esperam um horário'); tecla('Escape')
        # v44: o que o Planejar propõe aparece também na grade, no lugar em que ficaria; é um desenho até alguém clicar
        FANT = '() => [...document.querySelectorAll(".col-horas > .proposta")].map((x) => [x.querySelector("b").textContent, x.closest(".col").dataset.data, Math.round((Number(x.style.getPropertyValue("--de")) + Number(x.closest(".week").dataset.de)) * 60)].join(" ")).sort()'
        PLANO = '(i) => plano.linhas.filter((x) => !x.ficou && x.propostas[i] && naVista(x.propostas[i].data)).map((x) => [x.titulo, x.propostas[i].data, minDe(x.propostas[i].hora)].join(" ")).sort()'
        ver('cada horário em destaque está na grade, no dia e na hora dele', pg.evaluate(FANT) == pg.evaluate(PLANO, 0) and len(pg.evaluate(FANT)) >= 4, [pg.evaluate(FANT), pg.evaluate(PLANO, 0)])
        ver('nenhum em cima de um compromisso', pg.evaluate('() => [...document.querySelectorAll(".col-horas > .proposta")].every((x) => { const a = x.getBoundingClientRect(); return [...x.parentElement.querySelectorAll(".bloco")].every((b) => { const r = b.getBoundingClientRect(); return Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) <= 1; }); })'))
        linha(pg, 'Comprar sacas').locator('.pl-hora').nth(1).hover(); passa(pg, 100); la = [x for x in pg.evaluate(PLANO, 1) if x.startswith('Comprar sacas')]
        ver('com o mouse no segundo horário, o desenho vai para lá, aceso', la and la[0] in pg.evaluate(FANT) and pg.locator('.proposta.olhada b').all_inner_texts() == ['Comprar sacas'], [la, pg.evaluate(FANT)])
        pg.mouse.move(700, 20); passa(pg, 100); ver('e volta quando ele sai', pg.evaluate(FANT) == pg.evaluate(PLANO, 0) and not pg.locator('.proposta.olhada').count())
        linha(pg, 'Comprar sacas').locator('.pl-hora').nth(1).focus(); passa(pg, 100); ver('o foco do teclado faz o mesmo', pg.locator('.proposta.olhada').count() == 1); pg.evaluate('() => document.activeElement.blur()'); passa(pg, 100)
        ver('só para os olhos e o mouse: nem o Tab nem o leitor de tela passam por eles', pg.evaluate('() => [...document.querySelectorAll(".proposta")].every((x) => x.tabIndex === -1 && x.getAttribute("aria-hidden") === "true")') and pg.evaluate(DADOS) == era)
        n = pg.locator('.proposta').count(); clica(pg, pg.locator('.proposta', has_text='Comprar sacas')); ver('um clique no desenho marca ali', porque(pg, 'Comprar sacas').startswith('Marcado para') and pg.locator('.proposta').count() == n - 1, porque(pg, 'Comprar sacas'))
        tecla('Control+z'); ver('e Ctrl+Z desmarca, e ele volta', pg.evaluate(DADOS) == era and pg.locator('.proposta').count() == n, pg.locator('.proposta').count())
        # v38: numa janela baixa a lista não cabe, e o botão que marca todos continua no pé da coluna, sem tapar a última linha nem a que o Tab alcança
        pg.set_viewport_size({'width': 1280, 'height': 600}); passa(pg, 500)
        PE = '() => { const c = document.getElementById("resumo"), p = c.querySelector(".rs-pe.preso").getBoundingClientRect(), k = c.getBoundingClientRect(); return { cabe: c.scrollHeight <= c.clientHeight, noPe: Math.abs(p.bottom - k.bottom) <= 1 && p.top > k.top, ult: [...c.querySelectorAll(".pl-item")].at(-1).getBoundingClientRect().bottom <= p.top + 1, foco: document.activeElement.closest(".pl-item") ? document.activeElement.getBoundingClientRect().bottom <= p.top + 1 : null }; }'
        a = pg.evaluate(PE); ver('com a lista maior que a coluna, "Marcar os 5" está à vista', not a['cabe'] and a['noPe'], a)
        pg.evaluate('() => { const c = document.getElementById("resumo"); c.scrollTop = 1e5; }'); passa(pg, 200); a = pg.evaluate(PE); ver('no fim da lista, ele não tapa a última linha', a['noPe'] and a['ult'], a)
        pg.evaluate('() => { document.getElementById("resumo").scrollTop = 0; document.querySelector(".pl-item .pl-hora").focus(); }'); tapado = []
        for _ in range(17):
            tecla('Tab'); a = pg.evaluate(PE)
            if a['foco'] is False: tapado.append(a)
        ver('o Tab nunca fica atrás dele', not tapado, tapado[:2])
        pg.set_viewport_size({'width': 1440, 'height': 900}); passa(pg, 500)
        tecla('p'); ver('P fecha, e a coluna volta ao dia', not pg.locator('.pl-item').count()); ver('e os desenhos saem da grade', not pg.locator('.proposta').count()); ver('nada mais mudou', pg.evaluate(DADOS) == era)
        fim(pg, 'computador')
        pg = abrir(1440, 900, 'semana', ANOTADOS); pg.keyboard.press('p'); passa(pg); ver('a marca da anotação nunca fica sozinha numa linha', pg.locator('.pl-item .mk').count() == len(ANOTADOS) and not pg.evaluate(SOZINHAS), [pg.locator('.pl-item .mk').count(), pg.evaluate(SOZINHAS)]); fim(pg, 'as marcas, no computador')

    if 'caminho' in partes:
        pg = abrir(412, 915); era = pg.evaluate(DADOS)
        ver('a agenda diz a hora de sair', [x.strip('· ') for x in pg.locator('.task .sai').all_inner_texts()] == ['sair às 13:20', 'sair às 15:35'], pg.locator('.task .sai').all_inner_texts())
        pg.evaluate('() => abrirFicha("d1")'); passa(pg); ver('a ficha também', ' '.join(pg.locator('#fi-sair').inner_text().split()) == 'Sair às 13:20 · 40 min até lá', pg.locator('#fi-sair').inner_text()); pg.evaluate('() => fecharPainel()'); passa(pg)
        pg.evaluate('() => abrirFolha({ data: "2026-12-24" })'); passa(pg); pg.fill('#f-titulo', 'Limpeza dos dentes'); pg.fill('#f-onde', 'rua do futuro, 120'); passa(pg)
        clica(pg, pg.locator('#f-horas .chip-hora').nth(1)); ver('no mesmo lugar, o tempo de antes vem sozinho', pg.evaluate('() => folha.ida') == 40, pg.evaluate('() => [folha.hora, folha.ida]'))
        clica(pg, pg.locator('#f-idas .chip', has_text='1 h').first); clica(pg, pg.locator('#f-salvar'), 800)
        nova = json.loads(pg.evaluate('() => JSON.stringify(estado.tarefas.find((t) => t.titulo === "Limpeza dos dentes"))'))
        ver('salvo com o tempo escolhido, e o aviso diz a hora de sair', nova.get('ida') == 60 and 'sair às' in pg.locator('#toast').inner_text(), [nova, pg.locator('#toast').inner_text()])
        pg.keyboard.press('Control+z'); passa(pg); ver('Ctrl+Z tira', pg.evaluate(DADOS) == era); fim(pg, 'caminho, celular')
        pg = abrir(1440, 900, 'semana')
        LE = '''() => ["d1", "e1"].map((id) => { const b = document.querySelector(`.bloco[data-id="${id}"]`), s = b.querySelector(".sai").getBoundingClientRect(), a = b.getBoundingClientRect(), c = [...b.parentElement.querySelectorAll(".caminho")].filter((x) => Math.abs(x.getBoundingClientRect().bottom - a.top) < 3);
          return [c.length, c.length ? c[0].innerText.trim() : "", s.height > 0]; })'''
        ver('com o caminho livre, ele diz a hora; coberto por outro, quem diz é o bloco', pg.evaluate(LE) == [[1, 'Sair às 13:20', False], [0, '', True]], pg.evaluate(LE))
        pg.evaluate('() => verVista("semana", 1)'); passa(pg); r = pg.locator('.bloco[data-id="e1"] .fatos'); ver('no Dia, com largura, a hora de sair vem antes do lugar, na metade direita do bloco, e uma vez só (v44)', r.is_visible() and 'Sair às 15:35 · Boa Vista' in r.inner_text() and not pg.locator('.bloco[data-id="e1"] .loc').is_visible(), r.inner_text())
        fim(pg, 'caminho, computador')

    if 'mes' in partes:
        pg = abrir(1440, 900, 'mes'); era = pg.evaluate(DADOS)
        ver('cinco dias, uma faixa por semana, com o nome uma vez em cada', pg.evaluate('() => [document.querySelectorAll(".cell .faixa").length, [...document.querySelectorAll(".cell .faixa>span")].filter((x) => x.textContent).length]') == [5, 2], pg.evaluate('() => [...document.querySelectorAll(".cell .faixa")].map((x) => x.textContent)'))
        ver('sem fresta entre um dia e o outro', pg.evaluate('() => [...document.querySelectorAll(".faixa.segue")].every((s) => { const f = [...s.closest(".cell").previousElementSibling.querySelectorAll(".faixa")].find((y) => Math.abs(y.getBoundingClientRect().top - s.getBoundingClientRect().top) < 1); return f && s.getBoundingClientRect().left - f.getBoundingClientRect().right <= 0.5; })'))
        meio = lambda d: pg.evaluate('(d) => { const r = document.querySelector(`.cell[data-data="${d}"] .faixa`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }', d)
        x, y = meio('2026-12-25'); pg.mouse.click(x, y); passa(pg); ver('o clique num dia do meio abre aquele dia', 'dia 2 de 5' in pg.locator('#ficha').inner_text(), pg.locator('#ficha').inner_text()); pg.keyboard.press('Escape'); passa(pg)
        pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x - 60, y - 20, steps=4); passa(pg, 100); ver('o que se leva tem o nome escrito', pg.locator('.fantasma').inner_text().strip() == 'Viagem para a serra', pg.locator('.fantasma').inner_text())
        c = pg.locator('.cell[data-data="2026-12-16"]').bounding_box(); pg.mouse.move(c['x'] + c['width'] / 2, c['y'] + c['height'] - 20, steps=6); pg.mouse.up(); passa(pg, 700)
        ver('só aquele dia muda', pg.evaluate('() => estado.tarefas.filter((t) => t.titulo === "Viagem para a serra").map((t) => t.data.slice(8)).sort().join(" ")') == '16 24 26 27 28', pg.evaluate('() => estado.tarefas.filter((t) => t.titulo === "Viagem para a serra").map((t) => t.data)'))
        pg.keyboard.press('Control+z'); passa(pg); ver('e Ctrl+Z devolve', pg.evaluate(DADOS) == era); fim(pg, 'mês, computador')
        pg = abrir(412, 915, 'mes'); altos = '() => [...document.querySelectorAll(".cell")].map((c) => Math.round(c.getBoundingClientRect().height))'
        com = pg.evaluate(altos); ver('no celular, a faixa passa atrás dos números', pg.locator('.cell-faixa').count() == 5, pg.locator('.cell-faixa').count()); fim(pg, 'mês, celular')
        pg = abrir(412, 915, 'mes', [t for t in TAREFAS if t['titulo'] != 'Viagem para a serra']); ver('e a grade não muda de altura por causa dela', pg.evaluate(altos) == com); pg.context.close()

    if 'secretario' in partes:
        pg = abrir(412, 915); era = pg.evaluate(DADOS)
        def pede(f): pg.evaluate('(f) => pedirPorEscrito(f)', f); passa(pg, 700); return pg.locator('#fa-resposta').inner_text().replace('\u00a0', ' ')
        def botao(t): pg.locator('#fa-resposta button', has_text=t).click(); passa(pg, 700)
        r = pede('quantas horas de torra eu tenho essa semana?'); ver('soma as horas de um assunto na semana', 'Esta semana: 3 h 30 de torra.' in r and '2 h marcadas como feitas' in r, r)
        botao('Ver na Rotina'); ver('e abre a Rotina', pg.evaluate(ABERTA, 'rotina')); pg.evaluate('() => { while (painel) fecharPainel(); }'); passa(pg)
        r = pede('a que horas eu tenho que sair pro dentista?'); ver('diz a hora de sair', 'Sair às 13:20 para Dentista.' in r, r)
        r = pede('que horas eu tenho que sair amanhã'); ver('sem o tempo até lá, diz que não sabe', 'Não sei quanto tempo leva até lá.' in r, r)
        botao('Dizer o tempo até lá'); ver('e leva ao campo dele', pg.evaluate('() => { const r = document.getElementById("f-ida").getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }')); pg.evaluate('() => { while (painel) fecharPainel(); }'); passa(pg)
        r = pede('quantas horas livres eu tenho amanhã?'); ver('conta as horas livres', 'livres.' in r, r)
        r = pede('me ajuda a planejar a semana'); ver('diz quantos esperam', '5 esperam um horário.' in r, r)
        ver('perguntar não mudou nada', pg.evaluate(DADOS) == era)
        botao('Planejar'); ver('e o botão abre o Planejar', pg.evaluate(ABERTA, 'planejar') and pg.evaluate(DADOS) == era); fim(pg, 'secretário')

    if 'preferencias' in partes:
        PROPOSTAS = '(cat) => plano.linhas.filter((x) => !cat || x.cat === cat).flatMap((x) => x.propostas.map((h) => [x.titulo, h.data, h.hora, h.porque]))'
        PREFERE = '(id) => JSON.stringify(Nucleo.planoDaCat(estado.cats.find((c) => c.id === id)))'
        pg = abrir(412, 915); era = pg.evaluate(DADOS); clica(pg, pg.locator('.dia-acoes button', has_text='Planejar'))
        topo = '() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), a = r("#planejar-topo h2"), b = r("#planejar-topo [data-f=preferencias]"), c = r("#planejar-topo [data-fecha]"); return Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 2 && Math.abs(b.top - c.top) < 1 && b.right <= c.left + 1 && c.right <= innerWidth; }'
        ver('o título, as preferências e o fechar na mesma linha', pg.evaluate(topo), pg.evaluate('() => [...document.querySelectorAll("#planejar-topo > *")].map((x) => { const r = x.getBoundingClientRect(); return [x.tagName, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })'))
        topos = '() => [...document.querySelectorAll(".pl-item")].map((x) => Math.round(x.getBoundingClientRect().top))'; antes = pg.evaluate(topos)
        clica(pg, pg.locator('#planejar [data-f="porque"]')); textos = pg.locator('.pl-motivos').all_inner_texts()
        ver('os motivos abrem por extenso, um bloco por linha', len(textos) == 5 and all('ivre' in t for t in textos), textos)
        ver('o que vale para as duas propostas se diz uma vez', all(t.count('Pelo nome') < 2 for t in textos), textos)
        clica(pg, pg.locator('#planejar [data-f="porque"]')); ver('e recolhem sem deixar rastro', pg.evaluate(topos) == antes and pg.evaluate(DADOS) == era)
        # as preferências: do Planejar aos Ajustes, à categoria e de volta
        clica(pg, pg.locator('#planejar [data-f="preferencias"]'), 700); ver('abrem nos Ajustes, na parte do Planejar', pg.evaluate(ABERTA, 'ajustes') and pg.evaluate('() => { const r = document.getElementById("aj-sec-plano").getBoundingClientRect(); return r.top > 0 && r.top < innerHeight / 2; }'))
        clica(pg, pg.locator('#aj-sec-cats .aj-cat', has_text='Torrefação')); ver('a categoria já vem com elas abertas', pg.locator('#cat-plano').is_visible() and 'Sem preferência' in pg.locator('#cat-plano-bt').inner_text())
        ver('sem hora nem dia, não se fala em obrigar', not pg.locator('#cat-plano .chip', has_text='Nunca').is_visible())
        clica(pg, pg.locator('#cat-pl-de')); clica(pg, pg.locator('#quadro button', has_text='17').first); clica(pg, pg.locator('#quadro button', has_text='00').first); clica(pg, pg.locator('#cat-pl-de'))
        ver('a hora escolhida aparece no botão e no resumo', pg.locator('#cat-pl-de').inner_text() == 'Das 17:00' and 'De preferência das 17:00 às 22:00' in pg.locator('#cat-plano-bt').inner_text(), pg.locator('#cat-plano-bt').inner_text())
        ver('nada se guarda antes de salvar', pg.evaluate(PREFERE, 'torrefacao') == 'null')
        clica(pg, pg.locator('#cat-plano .chip', has_text='Nunca')); clica(pg, pg.locator('#aj-cat-salvar'), 700)
        ver('salva, a categoria diz o que vale', 'Só das 17:00 às 22:00' in pg.locator('#aj-sec-cats .aj-cat', has_text='Torrefação').inner_text(), pg.locator('#aj-sec-cats').inner_text())
        clica(pg, pg.locator('#aj-fechar'), 900); r = pg.evaluate(PROPOSTAS, 'torrefacao')
        ver('fechados os Ajustes, o plano volta, e nada da torrefação fica fora delas', pg.evaluate(ABERTA, 'planejar') and len(r) >= 2 and all('17:00' <= x[2] <= '21:00' for x in r), r)
        ver('e o motivo é a escolha da pessoa', any(x[3] == 'hora que você prefere' for x in r), r); ver('os compromissos não mudaram', pg.evaluate(DADOS) == era)
        pg.evaluate('() => { while (painel) fecharPainel(); }'); passa(pg, 700); pg.keyboard.press('Control+z'); passa(pg); ver('Ctrl+Z devolve a categoria como era', pg.evaluate(PREFERE, 'torrefacao') == 'null', pg.evaluate(PREFERE, 'torrefacao'))
        # outro aparelho ocupa um dos horários com o plano aberto: só ele muda, e nada se marca por cima
        clica(pg, pg.locator('.dia-acoes button', has_text='Planejar')); alvo = pg.evaluate(PROPOSTAS, '')[0]
        pg.evaluate('([, data, hora]) => { estado.tarefas.push({ id: "z9", titulo: "Marcado no outro aparelho", data, hora, fim: Nucleo.fimDepoisDe(hora, 60), cat: "saude", feito: false, criadoEm: 1700000000000, nota: "", fotos: [] }); }', alvo)
        memoria = '() => JSON.stringify([estado.tarefas.map((t) => [t.id, t.data, t.hora || null, t.fim || null, t.feito]).sort(), dadosListas.listas.map((l) => l.itens.map((i) => i.texto))])'
        com = pg.evaluate(memoria); clica(pg, pg.locator('#planejar-acoes button')); novas = [x for x in pg.evaluate(PROPOSTAS, '') if x[0] == alvo[0]]
        ver('marca os outros quatro e diz que um mudou', pg.locator('#toast').inner_text().startswith('4 marcados · 1 mudou de horário') and pg.evaluate(TOTAL) == '1 espera um horário', [pg.locator('#toast').inner_text(), pg.evaluate(TOTAL)])
        ver('o que mudou ganha outra proposta, e nada ficou na mesma hora', novas and novas[0][1:3] != alvo[1:3] and pg.evaluate('() => { const v = estado.tarefas.filter((t) => t.hora && !t.feito && t.data >= hojeIso()).map((t) => t.data + t.hora); return new Set(v).size === v.length; }'), [alvo, novas])
        clica(pg, pg.locator('#toast button', has_text='Desfazer')); ver('um Desfazer só devolve os quatro e deixa o do outro aparelho', pg.evaluate(memoria) == com, [com, pg.evaluate(memoria)])
        um = pg.evaluate(PROPOSTAS, '')[0]; pg.evaluate('([t]) => { estado.tarefas = estado.tarefas.map((x) => (x.titulo === t ? { ...x, feito: true } : x)); }', um); clica(pg, linha(pg, um[0]).locator('.pl-hora').first)
        ver('o que o outro aparelho já resolveu não se marca, e o app diz', 'já foi resolvido' in pg.locator('#toast').inner_text(), pg.locator('#toast').inner_text()); fim(pg, 'preferências, celular')
        pg = abrir(1440, 900, 'semana'); era = pg.evaluate(DADOS); pg.keyboard.press('p'); passa(pg)
        clica(pg, pg.locator('.resumo [data-f="preferencias"]'), 700); clica(pg, pg.locator('#aj-sec-cats .aj-cat', has_text='Torrefação')); clica(pg, pg.locator('#cat-plano .rep-dias button').nth(6)); clica(pg, pg.locator('#cat-plano .chip', has_text='30')); clica(pg, pg.locator('#aj-cat-salvar'), 700)
        pg.keyboard.press('Escape'); passa(pg, 700); r = pg.evaluate(PROPOSTAS, 'torrefacao')
        ver('no computador, o plano ao lado já acompanha: sábado', pg.locator('.resumo .pl-item').count() == 5 and any(x[1] == '2026-12-26' for x in r), r)
        ver('só a categoria mudou', pg.evaluate(DADOS) == era and json.loads(pg.evaluate(PREFERE, 'torrefacao')) == {'dias': [6], 'margem': 30}, pg.evaluate(PREFERE, 'torrefacao')); fim(pg, 'preferências, computador')
    b.close()

print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
