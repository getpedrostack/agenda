# celular.py: a Agenda no celular, com dedo de verdade (os toques entram pelo navegador, e não por código). Precisa do Playwright.
#   gestos    deslizar troca de semana e de mês; rolar não troca; o toque abre; segurar leva o compromisso, e não a semana
#   varios    o que dura vários dias diz em que dia está, na Agenda, na Semana e na ficha
#   hoje      a tela de abrir o app: a faixa dos atrasados, o tempo livre, a hora de agora, o fim do dia, e nada que mude de lugar debaixo do dedo
#   mapa      (v47) os sete dias no alto da Semana e o fio na faixa de cada dia: a forma, o toque num dia, e levar um compromisso até ele
#   listas    (v47) abertas na aba: riscar ali não tira nada do lugar, o riscado sai quando se sai da aba, arrastar apaga (e volta), "mais 4" abre a folha
#   busca     (v47) antes da primeira letra, os nomes e os lugares que mais voltam: um toque busca, e nada disso fica guardado
#   presa     (v50) o que fica preso, no alto e no pé, cobre tudo o que passa por trás: medido nos pontos pintados, na densidade de um celular de verdade (1,83 ponto por px)
#   tamanhos  sete telas (de 360 a 430 de largura, e deitado), as quatro abas e a letra maior: nada sai pelo lado e todo botão tem alvo de toque
# Uma parte só: python testes/tela/celular.py gestos | varios | hoje | mapa | listas | busca | presa | tamanhos (tamanhos:1/3 roda um terço)
import base64, json, sys, urllib.parse
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
HOJE = date(2026, 12, 16)  # uma quarta-feira, às 10:20
partes = [x.partition(':') for x in sys.argv[1:] or ['gestos', 'varios', 'hoje', 'mapa', 'listas', 'busca', 'presa', 'tamanhos']]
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


def dia(n): return (HOJE + timedelta(days=n)).isoformat()


def t(i, titulo, n, hora=None, fim=None, cat='pessoal', **x):
    return {'id': i, 'titulo': titulo, 'data': dia(n), 'hora': hora, 'cat': cat, 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **({'fim': fim} if fim else {}), **x}


def viagem(sid, titulo, de, n, cat='pessoal'):
    regra = {'freq': 'dia', 'intervalo': 1, 'inicio': dia(de), 'fim': {'tipo': 'data', 'data': dia(de + n - 1)}}
    return [t(f'{sid}{i}', titulo, de + i, cat=cat, serie={'id': sid, 'regra': regra, 'indice': i, 'ate': dia(de + n - 1), 'campos': True}) for i in range(n)]


TAREFAS = [t('torra', 'Torra do lote 24', 0, '09:30', '10:45', 'torrefacao'), t('dente', 'Dentista', 0, '14:00', '14:45', 'saude', onde='Clínica'), t('longo', 'Passagem de som e montagem do palco com a banda inteira no teatro', 1, '16:00', '17:00', 'forro', onde='Teatro'),
           t('sacas', 'Comprar sacaria', 1, cat='torrefacao'), t('baile', 'Baile', 2, '22:00', '02:00', 'forro'), t('conta', 'Pagar a conta de luz', -1), t('prox', 'Reunião', 8, '10:00', '11:00', 'torrefacao')] + viagem('via', 'Viagem para a serra', 1, 4)
LISTAS = {'versao': 1, 'historico': {}, 'listas': [{'id': 'L1', 'nome': 'Mercado', 'itens': [{'id': f'i{i}', 'texto': x, 'feito': i > 2} for i, x in enumerate(['Arroz', 'Feijão', 'Café', 'Leite'])], 'vinculos': [], 'criadaEm': 1, 'mudadaEm': 1}]}

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura, altura, aba, hora='10:20', dpr=2, **pref):
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=True, is_mobile=True, device_scale_factor=dpr)
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.clock.install(time=f'2026-12-16T{hora}:00')
        g = {'agenda.dicas': json.dumps({'semana': 1, 'mes': 1, 'horas': 1}), 'agenda.v1': json.dumps({'versao': 1, 'tarefas': TAREFAS}), 'agenda.listas': json.dumps(LISTAS), 'agenda.tema': 'escuro', 'agenda.aba': aba, **pref}
        pg.add_init_script('(g => { if (sessionStorage.posto) return; sessionStorage.posto = 1; for (const k in g) localStorage.setItem(k, g[k]); })(' + json.dumps(g) + ')')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        pg.wait_for_selector('#corpo > *', state='attached'); passa(pg, 600)
        pg.dedo = c.new_cdp_session(pg)
        return pg

    def passa(pg, ms=350): pg.clock.run_for(ms); pg.wait_for_timeout(40)

    def desliza(pg, x, y, dx, dy, segura=0, para=0, passos=8):  # para: o dedo descansa antes de sair; sem isso a rolagem segue sozinha, e o navegador gasta o toque seguinte em pará-la
        toque = lambda tipo, *onde: pg.dedo.send('Input.dispatchTouchEvent', {'type': tipo, 'touchPoints': [{'x': a, 'y': c} for a, c in onde]})
        toque('touchStart', (x, y))
        if segura: pg.clock.run_for(segura); pg.wait_for_timeout(30)
        for i in range(1, passos + 1): toque('touchMove', (x + dx * i / passos, y + dy * i / passos)); pg.wait_for_timeout(8)
        pg.wait_for_timeout(para)
        if para: toque('touchMove', (x + dx, y + dy))
        toque('touchEnd'); passa(pg)

    SEMANA, MES = "() => document.querySelector('.week').dataset.inicio", "() => document.querySelector('.grid').dataset.mes"
    ABERTA = "() => !!document.querySelector('.folha.aberta, .ficha.aberta')"
    DADOS = "() => localStorage['agenda.v1']"

    for parte, _, fatia in partes:
        if parte == 'gestos':
            pg = abrir(412, 915, 'semana')
            antes = pg.evaluate(DADOS)
            ver('a semana começa hoje', pg.evaluate(SEMANA) == dia(0), pg.evaluate(SEMANA))
            desliza(pg, 330, 520, -200, 6); ver('deslizar para a esquerda mostra a semana seguinte', pg.evaluate(SEMANA) == dia(7), pg.evaluate(SEMANA))
            desliza(pg, 90, 520, 200, -5); ver('e para a direita, a de antes', pg.evaluate(SEMANA) == dia(0), pg.evaluate(SEMANA))
            desliza(pg, 200, 520, -40, 0); ver('um deslize curto não troca nada', pg.evaluate(SEMANA) == dia(0), pg.evaluate(SEMANA))
            c = pg.locator('.mini[data-id="longo"]').bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
            desliza(pg, x, y, -160, 4); ver('começando em cima de um compromisso, troca a semana e não abre o compromisso', pg.evaluate(SEMANA) == dia(7) and not pg.evaluate(ABERTA), [pg.evaluate(SEMANA), pg.evaluate(ABERTA)])
            desliza(pg, 90, 520, 200, 0)
            rolou = pg.evaluate("() => { const c = document.getElementById('corpo'); return c.scrollHeight - c.clientHeight; }")
            desliza(pg, 200, 700, 14, -260, para=200); ver('rolar para baixo rola, e não troca de semana', pg.evaluate(SEMANA) == dia(0) and (rolou < 20 or pg.evaluate("() => document.getElementById('corpo').scrollTop") > 20), [pg.evaluate(SEMANA), rolou])
            pg.evaluate("() => { document.getElementById('corpo').scrollTop = 0; }"); passa(pg)
            pg.locator('.mini[data-id="dente"] .abrir').tap(); passa(pg); ver('o toque abre o compromisso', pg.evaluate(ABERTA))
            pg.keyboard.press('Escape'); passa(pg)
            # segurar levanta o compromisso: andar de lado com ele levantado não troca de semana por deslize
            c = pg.locator('.mini[data-id="dente"]').bounding_box(); x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
            desliza(pg, x, y, 90, 0, segura=600); ver('com o compromisso levantado, andar de lado não é deslizar', pg.evaluate(SEMANA) == dia(0), pg.evaluate(SEMANA))
            ver('nada disso mudou a agenda', pg.evaluate(DADOS) == antes)
            pg.locator('.tabs [data-aba=mes]').tap(); passa(pg)
            c = pg.locator('.grid').bounding_box(); y = c['y'] + c['height'] / 2
            desliza(pg, 330, y, -200, 4); ver('no Mês, deslizar mostra o mês seguinte', pg.evaluate(MES) == '2027-01-01', pg.evaluate(MES))
            desliza(pg, 90, y, 200, 4); ver('e o de antes', pg.evaluate(MES) == '2026-12-01', pg.evaluate(MES))
            ver('gestos: sem erro na página', not pg.erros, pg.erros)
            pg.context.close()
        elif parte == 'varios':
            pg = abrir(412, 915, 'linha')
            linha = pg.locator('.task[data-id="via0"]')
            ver('na Agenda, a linha diz a categoria e em que dia está', linha.locator('.mt').inner_text().replace('\n', '') == 'Pessoaldia 1 de 4', linha.locator('.mt').inner_text())
            ver('e quem ouve a tela também', 'dia 1 de 4' in linha.locator('.abrir').text_content(), linha.locator('.abrir').text_content())
            ver('sem o desenho de "repete", que diria menos', linha.locator('.mk-rep').count() == 0)
            pg.locator('.tabs [data-aba=semana]').tap(); passa(pg)
            ver('na Semana, depois do nome', pg.locator('.mini[data-id="via2"] .mk-dia').inner_text() == 'dia 3 de 4')
            pg.locator('.mini[data-id="via2"] .abrir').tap(); passa(pg)
            ver('na ficha, junto da regra', pg.locator('#fi-repete').inner_text().endswith('· dia 3 de 4'), pg.locator('#fi-repete').inner_text())
            ver('varios: sem erro na página', not pg.erros, pg.erros)
            pg.context.close()
        elif parte == 'hoje':
            ANTES = [t(f'a{i}', n, -i - 1, h) for i, (n, h) in enumerate([('Pagar a conta de luz', None), ('Enviar o orçamento', '10:00'), ('Ligar para a operadora', '15:00'), ('Levar o carro à oficina', '08:00'), ('Devolver o livro', None)])]
            CEDO = [t('cedo', 'Musculação', 0, '06:30', '07:30', 'saude')]
            agenda = lambda l: {'agenda.v1': json.dumps({'versao': 1, 'tarefas': l + [x for x in TAREFAS if x['data'] >= dia(0)]})}
            CAIXA = "(s) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent), r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }"
            LINHAS = "() => [...document.querySelectorAll('.atrasados .task')].map((x) => Math.round(x.getBoundingClientRect().top))"
            meio = lambda c: (c[0] + c[2] / 2, c[1] + c[3] / 2)
            feitos = lambda pg: pg.evaluate("() => JSON.parse(localStorage.getItem('agenda.v1')).tarefas.filter((x) => x.feito).length")
            for larg, alt in ((412, 915), (360, 800), (320, 640)):
                pg = abrir(larg, alt, 'linha', **agenda(ANTES + CEDO))
                at, hj = pg.evaluate(CAIXA, '.day.atr'), pg.evaluate(CAIXA, '.day.hoje')
                ver(f'{larg}: cinco atrasados são uma faixa, da altura da de hoje, e hoje vem logo abaixo', at[3] <= 62 and abs(at[3] - hj[3]) <= 5 and 0 <= hj[1] - at[1] - at[3] <= 1, [at, hj])
                agora, pe = pg.evaluate(CAIXA, '.task.acontece'), pg.evaluate(CAIXA, '#dock')
                ver(f'{larg}: o que está acontecendo está inteiro na primeira tela', agora[1] + agora[3] <= pe[1], [agora, pe])
                ver(f'{larg}: o tempo livre de hoje é o da conta única, embaixo do Planejar', pg.evaluate("() => document.querySelector('.day.hoje .dia-plano .dia-livre').textContent === Nucleo.livreHoje(estado.tarefas, { hoje: diaAtual, agora: horaAgora(), de: mesa.de, ate: mesa.ate }).texto"))
                ver(f'{larg}: sem erro na página', not pg.erros, pg.erros); pg.context.close()
            pg = abrir(412, 915, 'linha', **agenda(ANTES + CEDO))
            hora = lambda: pg.evaluate("() => document.querySelector('.anda .ag').textContent")
            ver('a hora de agora está no que está acontecendo', hora() == '10:20', hora()); pg.clock.run_for(60500); pg.wait_for_timeout(40); ver('e anda com o relógio', hora() == '10:21', hora())
            topo = pg.evaluate(CAIXA, '.day.atr')[1]; pg.touchscreen.tap(*meio(pg.evaluate(CAIXA, '.day.atr .dia-alt'))); passa(pg); y = pg.evaluate(LINHAS)
            ver('a faixa abre no lugar, com os cinco', len(y) == 5 and pg.evaluate(CAIXA, '.day.atr')[1] == topo, [y, topo, pg.evaluate(CAIXA, '.day.atr')])
            pg.touchscreen.tap(*meio(pg.evaluate(CAIXA, '.atrasados .task:nth-of-type(2) .ck, .atrasados .task .ck'))); passa(pg)
            ver('marcar um atrasado não tira os outros do lugar', pg.evaluate(LINHAS) == y and feitos(pg) == 1, [y, pg.evaluate(LINHAS), feitos(pg)])
            ver('e o número da faixa acompanha', pg.evaluate("() => document.querySelector('.day.atr .dia-tx').innerText").replace('\n', ' ').startswith('Atrasados 4'), pg.evaluate("() => document.querySelector('.day.atr .dia-tx').innerText"))
            pg.context.close()
            # o dedo que bate duas vezes: o segundo toque não acha outro botão no lugar (na v37, fechar a dica marcava um compromisso como feito)
            pg = abrir(412, 915, 'semana', **agenda(CEDO), **{'agenda.dicas': '{}'})
            duas = lambda s: [pg.touchscreen.tap(*onde) or passa(pg, 120) for onde in [meio(pg.evaluate(CAIXA, s))] * 2] and passa(pg, 700)
            duas('.dica-aba button'); ver('dois toques no × da dica fecham a dica e não marcam nada', feitos(pg) == 0 and pg.evaluate("() => ![...document.querySelectorAll('.dica-aba button')].some((x) => x.offsetParent)"), feitos(pg))
            pg.touchscreen.tap(*meio(pg.evaluate(CAIXA, '.mini .ck'))); passa(pg, 700); ver('um toque no círculo marca', feitos(pg) == 1, feitos(pg))
            duas('.mini.feito .ck'); ver('dois toques no mesmo círculo valem os dois', feitos(pg) == 1, feitos(pg))
            ver('sem erro na página', not pg.erros, pg.erros); pg.context.close()
            # v44: o vão entre dois compromissos diz quanto há de livre, no lugar dele, e um toque marca ali
            pg = abrir(412, 915, 'linha', **agenda(CEDO)); antes = pg.evaluate("() => localStorage.getItem('agenda.v1')"); v = pg.locator('.vao')
            ver('entre a torra e o dentista, uma linha diz quanto há de livre', v.count() == 1 and v.inner_text().strip() == '3 h 15 livres' and v.get_attribute('aria-label') == 'Livre das 10:45 às 14:00: novo compromisso', [v.count(), v.first.get_attribute('aria-label')])
            ver('ela vem logo antes do dentista, mais baixa do que um compromisso', pg.evaluate("() => { const v = document.querySelector('.vao'), d = v.nextElementSibling.querySelector('.task'); return d.dataset.id === 'dente' && v.offsetHeight < d.offsetHeight; }"))
            ver('e tem 44 px para o dedo, sem tomar o círculo do vizinho', pg.evaluate("() => { const v = document.querySelector('.vao'), r = v.getBoundingClientRect(), no = (y, x = r.left + r.width / 2) => document.elementFromPoint(x, y).closest('button'), ck = v.nextElementSibling.querySelector('.ck'), c = ck.getBoundingClientRect(); return no(r.top - 5) === v && no(r.bottom + 5) === v && no(c.top + c.height / 2, c.left + c.width / 2) === ck; }"))
            pg.touchscreen.tap(*meio(pg.evaluate(CAIXA, '.vao'))); passa(pg, 700)
            ver('o toque abre o formulário naquela hora, e nada foi marcado', pg.evaluate("() => [document.getElementById('folha').classList.contains('aberta'), folha.data === diaAtual, folha.hora]") == [True, True, '10:45'] and pg.evaluate("() => localStorage.getItem('agenda.v1')") == antes, pg.evaluate("() => folha.hora"))
            pg.evaluate("() => fecharPainel()"); passa(pg, 500); pg.clock.run_for(26 * 60000); passa(pg)
            ver('começado o vão, a linha sai: a do próximo diz quanto falta', pg.locator('.vao').count() == 0 and not pg.erros, [pg.locator('.vao').count(), pg.erros]); pg.context.close()
            # a partir das 18:00, o que ficou de hoje chama para fechar o dia; ela só abre a conversa
            pg = abrir(412, 915, 'linha', hora='18:30', **agenda(CEDO)); antes = pg.evaluate("() => localStorage.getItem('agenda.v1')")
            ver('às 18:30 aparece "Fechar o dia"', pg.locator('.fecha-dia').count() == 1); pg.locator('.fecha-dia').scroll_into_view_if_needed(); passa(pg); pg.locator('.fecha-dia').tap(); passa(pg, 700)
            ver('ele abre a conversa e não muda nada', pg.locator('#fala').is_visible() and pg.evaluate("() => localStorage.getItem('agenda.v1')") == antes); pg.context.close()
            pg = abrir(412, 915, 'linha', hora='17:30', **agenda(CEDO)); ver('antes das 18:00, não', pg.locator('.fecha-dia').count() == 0); pg.context.close()
        elif parte == 'mapa':
            pg = abrir(412, 915, 'semana'); antes = pg.evaluate(DADOS)
            R = "(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }"
            no_dia = lambda n, s='.mapa-dia': f'{s}[data-data="{dia(n)}"]'
            atual = lambda: pg.evaluate("() => document.querySelector('.mapa-dia[aria-current]').dataset.data")
            ver('os sete dias, de hoje em diante', pg.evaluate("() => [...document.querySelectorAll('.mapa-dia')].map((b) => b.dataset.data)") == [dia(n) for n in range(7)])
            ver('cada um diz a quem ouve a tela o que há nele', pg.locator(no_dia(0)).get_attribute('aria-label') == 'Quarta, 16 de dezembro, hoje: 2 compromissos. Ir até o dia', pg.locator(no_dia(0)).get_attribute('aria-label'))
            # a posição diz a hora: das 6 às 2 da manhã seguinte (o baile acaba às 2), 20 horas de alto a baixo
            LUGAR = "(id) => { const t = estado.tarefas.find((x) => x.id === id), c = document.querySelector('.mapa-col[data-data=\"' + t.data + '\"]'), r = c.getBoundingClientRect(), i = Nucleo.mapaDaSemana(Nucleo.semana(estado.tarefas, semanaInicio, 7)).dias.find((d) => d.data === t.data).trechos.findIndex((x) => x.t.id === id), b = c.querySelectorAll('.mapa-b')[i].getBoundingClientRect(); return [(b.top - r.top) / r.height * 20 + 6, (b.bottom - r.top) / r.height * 20 + 6]; }"
            for quem, de, ate in (('torra', 9.5, 10.75), ('dente', 14, 14.75), ('baile', 22, 26)):
                v = pg.evaluate(LUGAR, quem); ver(f'o bloco de "{quem}" está na hora dele', abs(v[0] - de) < .12 and abs(v[1] - ate) < .3, [v, de, ate])
            ver('o que não tem hora é um ponto embaixo do dia, como no Mês', pg.locator(no_dia(1, '.mapa-sem') + ' .pts i').count() == 2, pg.locator(no_dia(1, '.mapa-sem') + ' .pts i').count())  # a sacaria e a viagem
            fio = lambda: pg.evaluate("() => { const c = document.querySelector('.mapa-col.hoje').getBoundingClientRect(), a = document.querySelector('.mapa-agora').getBoundingClientRect(); return ((a.top + a.height / 2 - c.top) / c.height * 20 + 6) * 60; }")
            ver('a linha de agora está às 10:20', abs(fio() - 620) < 6, fio()); um = fio(); pg.clock.run_for(30 * 60000); pg.wait_for_timeout(60); ver('e anda com o relógio', abs(fio() - um - 30) < 6, [um, fio()])
            # o toque num dia leva até ele; o risco diz onde se está
            pg.locator(no_dia(2)).tap(); passa(pg, 500)
            c, m = pg.evaluate(R, no_dia(2, '.col')), pg.evaluate(R, '.mapa-dias'); fim = pg.evaluate("() => { const c = document.getElementById('corpo'); return c.scrollHeight - c.clientHeight - c.scrollTop; }")
            ver('o toque num dia leva até ele, logo abaixo dos dias presos', (abs(c[1] - m[3]) <= 1 or fim <= 1) and c[1] >= m[3] - 1 and atual() == dia(2), [c, m, fim, atual()])
            ver('os dias continuam no alto', abs(m[1] - pg.evaluate(R, '.wkbar')[3]) <= 1, [m, pg.evaluate(R, '.wkbar')])
            pg.locator(no_dia(6)).tap(); passa(pg, 500); ver('um dos últimos, que não chega ao alto, leva o risco assim mesmo', atual() == dia(6), atual())
            desliza(pg, 200, 420, 0, 260, para=200); passa(pg); ver('rolando com o dedo, o risco volta a dizer o dia do alto', atual() != dia(6), atual())
            pg.evaluate("() => { document.getElementById('corpo').scrollTop = 0; }"); passa(pg)
            c = pg.evaluate(R, no_dia(3, '.mapa-col')); pg.touchscreen.tap((c[0] + c[2]) / 2, (c[1] + c[3]) / 2); passa(pg, 500); ver('tocar na coluna do dia é o mesmo que no nome dele', atual() == dia(3), atual())
            ver('nada disso mudou a agenda', pg.evaluate(DADOS) == antes)
            # segurar um compromisso e levá-lo até um dia do alto, sem rolar
            pg.evaluate("() => { document.getElementById('corpo').scrollTop = 0; }"); passa(pg)
            o, d = pg.evaluate(R, '.mini[data-id="dente"]'), pg.evaluate(R, no_dia(5)); x, y = (o[0] + o[2]) / 2, (o[1] + o[3]) / 2; X, Y = (d[0] + d[2]) / 2, (d[1] + d[3]) / 2
            toque = lambda tipo, *onde: pg.dedo.send('Input.dispatchTouchEvent', {'type': tipo, 'touchPoints': [{'x': a, 'y': b} for a, b in onde]})
            toque('touchStart', (x, y)); pg.clock.run_for(600); pg.wait_for_timeout(30)
            for i in range(1, 9): toque('touchMove', (x + (X - x) * i / 8, y + (Y - y) * i / 8)); pg.wait_for_timeout(8)
            ver('o dia do alto acende debaixo do dedo', pg.locator(no_dia(5)).evaluate("(b) => b.classList.contains('alvo')") and pg.locator('.mapa-dia.alvo').count() == 1)
            toque('touchEnd'); passa(pg, 700)
            foi = pg.evaluate("() => { const t = estado.tarefas.find((x) => x.id === 'dente'); return [t.data, t.hora, t.fim]; }")
            ver('solto ali, ele muda de dia e guarda a hora', foi == [dia(5), '14:00', '14:45'], foi)
            pg.locator('.toast button', has_text='Desfazer').tap(); passa(pg, 700); ver('e o "Desfazer" o traz de volta', pg.evaluate("() => estado.tarefas.find((x) => x.id === 'dente').data") == dia(0))
            ver('mapa: sem erro na página', not pg.erros, pg.erros); pg.context.close()
            # o fio na faixa de cada dia. v48: a madrugada (0 às 6) toma 6% dele, e das 6 às 24 as horas têm o mesmo tamanho; as medidas passam a ser em px, a partir do começo dele, com a mesma folga de antes (6 minutos eram 1,6 px)
            lugar = lambda m: m / 360 * .06 if m < 360 else .06 + (m - 360) / 1080 * .94
            pg = abrir(412, 915, 'linha'); FIO = "(d) => { const f = document.querySelector('section.dia[data-data=\"' + d + '\"] .fio-dia'), r = f.getBoundingClientRect(); return [...f.querySelectorAll('i')].map((i) => { const q = i.getBoundingClientRect(); return [q.left - r.left, q.right - r.left]; }); }"
            L = pg.evaluate("() => document.querySelector('.day.hoje .fio-dia').getBoundingClientRect().width"); posto = lambda x, de, ate: abs(x[0] - lugar(de) * L) <= 1.6 and abs(x[1] - lugar(ate) * L) <= 1.6
            v = pg.evaluate(FIO, dia(0)); ver('o fio de hoje tem a torra e o dentista, no lugar da hora', len(v) == 2 and posto(v[0], 570, 645) and posto(v[1], 840, 885), [v, L])
            v = pg.evaluate(FIO, dia(2)); w = pg.evaluate(FIO, dia(3)); ver('o baile vai até o fim do fio da sexta e continua no começo do de sábado', len(v) == 1 and posto(v[0], 1320, 1440) and len(w) == 1 and posto(w[0], 0, 120), [v, w, L])
            anel = lambda: pg.evaluate("() => { const f = document.querySelector('.day.hoje .fio-dia'), r = f.getBoundingClientRect(), q = f.querySelector('b').getBoundingClientRect(); return q.left + q.width / 2 - r.left; }")
            ver('o anel está na hora de agora, e só em hoje', abs(anel() - lugar(620) * L) <= 1.3 and pg.locator('.fio-dia b').count() == 1, [anel(), pg.locator('.fio-dia b').count()]); um = anel(); pg.clock.run_for(30 * 60000); pg.wait_for_timeout(60); ver('e anda com o relógio', abs(anel() - um - (lugar(650) - lugar(620)) * L) <= .8, [um, anel()])
            pg.locator('.task[data-id="torra"] .ck').tap(); passa(pg, 600); ver('o feito recua também no fio', pg.locator('.day.hoje .fio-dia i.feito').count() == 1, pg.locator('.day.hoje .fio-dia i.feito').count())
            # com a letra do aparelho maior, "dom" e "seg", ou 19 e 20, não se emendam
            pg.locator('.tabs [data-aba=semana]').tap(); passa(pg, 500)
            VAO = "() => { const vao = (sel) => { const v = [...document.querySelectorAll(sel)].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = e.getBoundingClientRect(), t = g.getClientRects()[0]; return [Math.max(r.left, t.left), Math.min(r.right, t.right)]; }); return Math.round(Math.min(...v.slice(1).map((x, i) => x[0] - v[i][1]))); }; return [vao('.mapa-dia small'), vao('.mapa-dia span')]; }"
            v = [(pg.evaluate("(s) => { document.documentElement.style.fontSize = 16 * s + 'px'; }", s), passa(pg, 400), pg.evaluate(VAO))[2] for s in (1.5, 2, 3)]; ver('com a letra maior, os nomes e os números dos dias não se emendam', all(min(x) >= 2 for x in v), v)
            pg.evaluate("() => { document.documentElement.style.fontSize = ''; }"); passa(pg, 300)
            # o dedo que bate duas vezes no mapa: a lista sobe até o dia, e o segundo toque não pode cair num compromisso dela
            pg.locator('.tabs [data-aba=semana]').tap(); passa(pg, 600); antes = pg.evaluate(DADOS); nada = []
            for k in range(7):
                pg.evaluate("() => { document.getElementById('corpo').scrollTop = 0; }"); passa(pg, 500)
                c = pg.locator('.mapa-col').nth(k).bounding_box(); onde = (c['x'] + c['width'] / 2, c['y'] + 70); pg.touchscreen.tap(*onde); pg.touchscreen.tap(*onde); passa(pg, 700)
                nada.append(not pg.evaluate(ABERTA) and pg.evaluate(DADOS) == antes)
            ver('dois toques seguidos numa coluna do mapa só levam ao dia', all(nada), nada)
            ver('o fio é só para os olhos', pg.locator('.fio-dia:not([aria-hidden=true], [aria-hidden=true] *)').count() == 0 and not pg.erros, pg.erros); pg.context.close()
            # v48: uma agenda como as de verdade, quase sem términos, no tamanho do celular em que o defeito apareceu. As cenas de cima têm término em tudo, e não o viam
            rala = [t(f'r{i}', x, n, h, cat=c) for i, (x, n, h, c) in enumerate([('Regar a horta', 0, '10:00', 'pessoal'), ('Buscar a encomenda', 0, '15:00', 'pessoal'), ('Ligar para a gráfica', 0, '16:00', 'torrefacao'), ('Etiquetar os pacotes', 0, '18:00', 'torrefacao'), ('Alongar', 0, '18:15', 'saude'), ('Ensaio', 2, '19:00', 'forro'), ('Fechar o caixa', 3, '23:40', 'torrefacao')])]
            pg = abrir(393, 791, 'linha', hora='20:57', **{'agenda.v1': json.dumps({'versao': 1, 'tarefas': rala})}); antes = pg.evaluate(DADOS)
            MARCAS = "(s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((x) => Math.round(x * 100) / 100); })"
            juntas = lambda a, c: a[0] < c[2] - .1 and c[0] < a[2] - .1 and a[1] < c[3] - .1 and c[1] < a[3] - .1
            separadas = lambda xs: not any(juntas(x, y) for i, x in enumerate(xs) for y in xs[:i])
            v = pg.evaluate(MARCAS, '.day.hoje .fio-dia i'); ver('sem término, cada marca do fio se vê (8 px por 3, ou mais), e nenhuma fica em cima de outra', len(v) == 5 and all(x[2] - x[0] >= 8 and x[3] - x[1] >= 2.95 for x in v) and separadas(v), v)
            v = pg.evaluate("() => [...document.querySelectorAll('.day.hoje .fio-dia i')].map((e) => e.className)"); ver('e a tela diz que ninguém deu o fim: ela se desfaz', all('sem-fim' in x for x in v) and 'gradient' in pg.evaluate("() => getComputedStyle(document.querySelector('.fio-dia .sem-fim')).backgroundImage"), v)
            v = pg.evaluate("() => { const v = document.querySelector('.vazio').getBoundingClientRect(), s = document.querySelector('.vazio'), f = s.previousElementSibling.querySelector('.tarefas').lastElementChild; return [f.className, v.top - f.getBoundingClientRect().bottom, s.nextElementSibling.getBoundingClientRect().top - v.bottom]; }")
            ver('o dia livre tem o mesmo respiro em cima e embaixo, também depois de "Fechar o dia"', 'fecha-dia' in v[0] and abs(v[1] - v[2]) <= 1 and v[1] > 0, v)
            pg.locator('.tabs [data-aba=semana]').tap(); passa(pg, 600); v = pg.evaluate(MARCAS, '.mapa-col.hoje .mapa-b'); ver('no mapa, também: 5 px de altura ou mais, e as das 18:00 e 18:15 lado a lado', len(v) == 5 and all(x[2] - x[0] >= 8 and x[3] - x[1] >= 5 for x in v) and separadas(v) and v[3][2] <= v[4][0], v)
            ver('a de 23:40 não abre a madrugada', pg.evaluate("() => { const c = document.querySelector('.mapa-col[data-data=\"' + '%s' + '\"]'), r = c.getBoundingClientRect(), q = c.querySelector('.mapa-b').getBoundingClientRect(); return q.bottom <= r.bottom + 1; }" % dia(3)) and pg.evaluate("() => Nucleo.mapaDaSemana(Nucleo.semana(estado.tarefas, semanaInicio, 7)).ate") == 1440)
            # a folha de marcar: a mesma conta, as horas escritas no lugar delas, e as opções sem buraco com qualquer número de horas livres
            pg.evaluate("() => criarEm(diaAtual)"); passa(pg, 700)
            *v, L = pg.evaluate("() => { const f = $fioDaFolha.querySelector('.fio-dia').getBoundingClientRect(); return [...[...$fioDaFolha.querySelectorAll('span')].map((s) => { const r = s.getBoundingClientRect(); return (r.left + r.right) / 2 - f.left; }), f.width]; }"); ver('na folha, 6h, 12h e 18h ficam embaixo da hora delas', len(v) == 3 and all(abs(x - lugar(h * 60) * L) <= 1 for x, h in zip(v, (6, 12, 18))), [v, L])
            FILEIRAS = "(n) => { folha.horas = ['08:00', '10:00', '11:00', '16:00', '21:00'].slice(0, n); folha.horasDe = folha.data; desenharHora(); const g = $horas.getBoundingClientRect(), por = {}; for (const e of $horas.children) { const r = e.getBoundingClientRect(); (por[Math.round(r.top)] ||= []).push([r.left, r.right]); } return Object.values(por).every((f) => Math.abs(f[0][0] - g.left) < 1 && Math.abs(f[f.length - 1][1] - g.right) < 1 && f.every((x, i) => !i || x[0] - f[i - 1][1] < 10)); }"
            v = {s: (pg.evaluate("(s) => { document.documentElement.style.fontSize = 16 * s + 'px'; }", s), passa(pg, 200), [pg.evaluate(FILEIRAS, n) for n in range(6)])[2] for s in (1, 1.5, 2.5)}; ver('com qualquer número de horas livres, e com a letra maior, as opções de hora fecham as fileiras', all(all(x) for x in v.values()), v); pg.evaluate("() => { document.documentElement.style.fontSize = ''; }"); passa(pg)
            pg.evaluate("() => escolherHora('21:30')"); passa(pg); v = pg.evaluate("() => { const n = $fioDaFolha.querySelector('.novo'), f = n.parentElement.getBoundingClientRect(), r = n.getBoundingClientRect(); return [n.className, r.left - f.left, r.right - f.left, f.width]; }"); ver('o que se está marcando ocupa o lugar dele, aberto do lado do fim', 'sem-fim' in v[0] and abs(v[1] - lugar(1290) * v[3]) <= 1.6 and abs(v[2] - lugar(1350) * v[3]) <= 1.6, v)
            ver('nada disso mudou a agenda, e a página não teve erro', pg.evaluate(DADOS) == antes and not pg.erros, pg.erros); pg.context.close()
        elif parte == 'listas':
            def lista(i, nome, itens, feitos=0): return {'id': i, 'nome': nome, 'itens': [{'id': f'{i}{k}', 'texto': x, 'feito': k < feitos} for k, x in enumerate(itens)], 'vinculos': [], 'criadaEm': 1, 'mudadaEm': 1}
            nomes = lambda n: [f'Coisa {k + 1}' for k in range(n)]
            guarda = lambda *ls: {'agenda.listas': json.dumps({'versao': 1, 'historico': {}, 'listas': list(ls)})}
            VE = "() => [...document.querySelectorAll('.lista')].map((s) => [s.dataset.lista, s.querySelectorAll('.li-item').length, (s.querySelector('.li-dentro .bt-texto') || {}).textContent || ''])"
            Y = "() => [...document.querySelectorAll('.lista .li-item')].map((x) => [x.dataset.item, Math.round(x.getBoundingClientRect().top)])"
            faltam = lambda pg, l: pg.evaluate("(l) => JSON.parse(localStorage.getItem('agenda.listas')).listas.find((x) => x.id === l)?.itens.filter((i) => !i.feito).length ?? null", l)
            for ls, quer in (([lista('A', 'Bazar', nomes(16))], [['A', 12, 'mais 4']]), ([lista('A', 'Bazar', nomes(13))], [['A', 13, '']]), ([lista('A', 'Bazar', nomes(16)), lista('B', 'Oficina', nomes(3))], [['A', 8, 'mais 8'], ['B', 3, '']]),
                             ([lista('A', 'Bazar', nomes(16)), lista('B', 'Oficina', nomes(6)), lista('C', 'Mala', nomes(7), 2), lista('D', 'Pronta', nomes(3), 3), lista('E', 'Vazia', [])], [['A', 5, 'mais 11'], ['B', 6, ''], ['C', 5, ''], ['E', 0, ''], ['D', 0, '']])):
                pg = abrir(412, 915, 'listas', **guarda(*ls)); v = pg.evaluate(VE); ver(f'{len(ls)} lista(s): os itens que faltam à vista, menos com mais listas, e nunca "mais 1"', sorted(v) == sorted(quer) and not pg.erros, [v, pg.erros]); pg.context.close()
            pg = abrir(412, 915, 'listas', **guarda(lista('A', 'Bazar', nomes(16)), lista('B', 'Oficina', nomes(3)))); y = pg.evaluate(Y)
            for k in (1, 2, 3): pg.locator('.lista[data-lista=A] .li-item').nth(k).tap(); passa(pg, 250)
            passa(pg, 2000); ver('riscar três na aba grava os três e não tira nenhuma linha do lugar', pg.evaluate(Y) == y and faltam(pg, 'A') == 13, [faltam(pg, 'A')])
            ver('o alto da lista acompanha', pg.locator('.lista[data-lista=A] .li-and').inner_text() == 'Faltam 13 de 16', pg.locator('.lista[data-lista=A] .li-and').inner_text())
            pg.locator('.lista[data-lista=A] .li-item').nth(2).tap(); passa(pg, 1500); ver('tocar de novo desfaz, ali mesmo', faltam(pg, 'A') == 14 and pg.evaluate(Y) == y, faltam(pg, 'A'))
            pg.locator('.tabs [data-aba=mes]').tap(); passa(pg); pg.locator('.tabs [data-aba=listas]').tap(); passa(pg)
            ver('na volta à aba, os riscados saíram e vieram os seguintes', pg.evaluate("() => [...document.querySelectorAll('.lista[data-lista=A] .li-item')].every((x) => x.getAttribute('aria-checked') === 'false')") and pg.evaluate(VE)[0][1:] == [8, 'mais 6'], pg.evaluate(VE))
            c = pg.locator('.lista[data-lista=B] .li-item').first.bounding_box(); desliza(pg, 330, c['y'] + 20, -260, 3); passa(pg, 700); ver('arrastar um item para a esquerda tira ele da lista', faltam(pg, 'B') == 2, faltam(pg, 'B'))
            pg.locator('.toast button', has_text='Desfazer').tap(); passa(pg, 700); ver('e "Desfazer" o traz de volta', faltam(pg, 'B') == 3 and len(pg.evaluate(Y)) == 11, faltam(pg, 'B'))
            c = pg.locator('.lista[data-lista=B] .li-cab').bounding_box(); desliza(pg, 330, c['y'] + 30, -260, 3); passa(pg, 700); ver('arrastar o nome apaga a lista inteira', faltam(pg, 'B') is None and pg.locator('.lista').count() == 1, faltam(pg, 'B'))
            pg.locator('.toast button', has_text='Desfazer').tap(); passa(pg, 700); ver('que também volta', faltam(pg, 'B') == 3 and pg.locator('.lista').count() == 2, pg.locator('.lista').count())
            pg.locator('.lista[data-lista=A] .li-item').first.tap(); passa(pg, 300); pg.locator('.lista[data-lista=A] .li-dentro .bt-texto').tap(); passa(pg, 700)
            ver('"mais 6" abre a folha, com o que falta e os prontos', pg.locator('#lista.aberta').count() == 1 and pg.locator('#lista .li-item[aria-checked=false]').count() == 13 and pg.locator('#lista .li-prontos').inner_text().startswith('Prontos · 3'), [pg.locator('#lista .li-item').count()])
            pg.keyboard.press('Escape'); passa(pg, 700); ver('fechada a folha, a aba mostra só o que falta', pg.locator('.lista .li-item[aria-checked=true]').count() == 0 and not pg.erros, pg.erros); pg.context.close()
            # três vezes o dedo no mesmo lugar: risca e desfaz o mesmo item, e nunca o de baixo
            pg = abrir(412, 915, 'listas', **guarda(lista('A', 'Bazar', nomes(4)))); c = pg.locator('.li-item').nth(1).bounding_box()
            for _ in range(3): pg.touchscreen.tap(c['x'] + 60, c['y'] + 20); passa(pg, 900)
            ver('três toques no mesmo lugar são sempre o mesmo item', pg.evaluate("() => JSON.parse(localStorage.getItem('agenda.listas')).listas[0].itens.map((i) => i.feito)") == [False, True, False, False]); pg.context.close()
        elif parte == 'busca':
            ATALHOS = "() => [...document.querySelectorAll('#bu-atalhos .lbl')].map((l) => [l.textContent, [...l.nextElementSibling.children].map((c) => c.textContent)])"
            ESTA = "() => ({ atalhos: !document.getElementById('bu-atalhos').hidden, lista: !document.getElementById('bu-lista').hidden, dito: document.getElementById('bu-status').textContent, q: document.getElementById('bu-q').value, foco: document.activeElement.id || document.activeElement.className })"
            CASOS = [t('a1', 'Torra do Catuaí', -20, '09:00', cat='torrefacao'), t('a2', 'Torra do Bourbon', 3, '09:00', cat='torrefacao'), t('a3', 'Torra do Bourbon', 9, '09:00', cat='torrefacao'), t('b1', 'Ensaio com a banda', -5, '19:00', onde='Casa do Rui', cat='forro'), t('b2', 'Ensaio com a banda', 2, '19:00', onde='Casa do Rui', cat='forro'),
                     t('c1', 'Dentista', 4, '14:00', onde='Clínica'), t('d1', 'Vacina', -300, '08:00'), t('d2', 'Vacina', -260, '08:00')] + viagem('v', 'Viagem para a serra', 20, 4)
            abre = lambda tarefas, **pref: (lambda pg: (pg.locator('#bt-buscar').tap(), passa(pg, 700), pg)[2])(abrir(412, 915, 'linha', **{'agenda.v1': json.dumps({'versao': 1, 'tarefas': tarefas}), **pref}))
            pg = abre(CASOS); antes = pg.evaluate("() => JSON.stringify({ ...localStorage })")
            ver('antes da primeira letra: o que volta, o que mais volta primeiro; nem o que houve uma vez, nem o de quase um ano atrás, nem a viagem de quatro dias', pg.evaluate(ATALHOS) == [['Mais marcados', ['Torra', 'Ensaio com a banda']], ['Lugares', ['Clínica', 'Casa do Rui']]] or pg.evaluate(ATALHOS) == [['Mais marcados', ['Torra', 'Ensaio com a banda']], ['Lugares', ['Casa do Rui', 'Clínica']]], pg.evaluate(ATALHOS))
            e = pg.evaluate(ESTA); ver('o campo espera a primeira letra, e o convite dá lugar aos atalhos', e['atalhos'] and not e['lista'] and e['dito'] == '' and e['foco'] == 'bu-q', e)
            ver('cada atalho tem alvo de toque', pg.evaluate("() => [...document.querySelectorAll('#bu-atalhos .chip')].every((c) => c.getBoundingClientRect().height >= 44)"))
            pg.locator('#bu-atalhos .chip', has_text='Torra').tap(); passa(pg, 500); e = pg.evaluate(ESTA)
            ver('um toque busca: o nome no campo, os achados à vista, e o teclado baixa', e == {'atalhos': False, 'lista': True, 'dito': '3 compromissos', 'q': 'Torra', 'foco': 'bu-lista'} and pg.locator('#bu-lista .bu-item').count() == 3, e)
            pg.locator('#bu-limpar').tap(); passa(pg, 400); c = pg.locator('#bu-atalhos .chip').first.bounding_box(); onde = (c['x'] + 30, c['y'] + 22); pg.touchscreen.tap(*onde); pg.touchscreen.tap(*onde); passa(pg, 700)
            ver('dois toques seguidos num atalho buscam, e não abrem o achado que veio parar ali', pg.locator('.ficha.aberta').count() == 0 and pg.evaluate(ESTA)['q'] == 'Torra', pg.evaluate(ESTA))
            pg.locator('#bu-limpar').tap(); passa(pg, 400); e = pg.evaluate(ESTA); ver('limpar traz os atalhos de volta, com o campo pronto', e['atalhos'] and not e['lista'] and e['foco'] == 'bu-q', e)
            pg.keyboard.type('t'); passa(pg, 500); e = pg.evaluate(ESTA); ver('uma letra só: o convite de antes', not e['atalhos'] and e['dito'].startswith('Digite ao menos 2 letras'), e)
            pg.keyboard.press('Backspace'); passa(pg, 500); ver('apagada, os atalhos voltam', pg.evaluate(ESTA)['atalhos'])
            pg.locator('#bu-cats .chip', has_text='Forró').tap(); passa(pg, 500); e = pg.evaluate(ESTA); ver('uma categoria escolhida mostra os compromissos dela', not e['atalhos'] and e['lista'] and pg.locator('#bu-lista .bu-item').count() >= 2, e)
            pg.locator('#bu-cats .chip', has_text='Forró').tap(); passa(pg, 500); ver('e solta, os atalhos voltam', pg.evaluate(ESTA)['atalhos'])
            pg.keyboard.press('Escape'); passa(pg, 700); pg.locator('#bt-buscar').tap(); passa(pg, 700); e = pg.evaluate(ESTA); ver('fechada e aberta de novo, começa dos atalhos', e['atalhos'] and e['q'] == '', e)
            ver('nada disso ficou guardado', pg.evaluate("() => JSON.stringify({ ...localStorage })") == antes and not pg.erros, pg.erros); pg.context.close()
            pg = abre([t('u', 'Dentista', 4, '14:00')]); e = pg.evaluate(ESTA); ver('sem nada que volte, o convite de antes', e['dito'].startswith('Digite ao menos 2 letras') and not pg.evaluate(ATALHOS) and not pg.erros, [e, pg.erros]); pg.context.close()
        elif parte == 'presa':
            # a beira da barra cai no meio de um ponto da tela, e a cor de trás vazava ali, numa linha fina; e o compromisso de agora, mais largo que o texto, sobrava dos dois lados da faixa do dia
            cheia = TAREFAS + [t(f'r{n}{k}', 'Torra da semana', n, h, None, ['torrefacao', 'forro', 'saude'][(n + k) % 3]) for n in range(330) for k, h in enumerate(('08:00', '17:00'))]
            pg = abrir(393, 791, 'linha', dpr=720 / 393, **{'agenda.v1': json.dumps({'versao': 1, 'tarefas': cheia})})
            leitor = b.new_page()
            BARRA = '''(s) => { const c = document.getElementById('corpo').getBoundingClientRect(), e = [...document.querySelectorAll('#corpo ' + s)].find((x) => Math.abs(x.getBoundingClientRect().top - c.top) < 1); if (!e) return null;
              const r = e.getBoundingClientRect(); return { topo: c.top, esq: r.left, dir: r.right, alto: r.height, dpr: devicePixelRatio, fundo: getComputedStyle(e).backgroundColor, pe: document.querySelector('.dock.oculto') ? 0 : document.getElementById('dock').getBoundingClientRect().top }; }'''
            # quantos pontos não são do fundo dela: na primeira linha de pontos, de uma borda à outra da tela, e nas duas margens, ao lado dela. E a soma do pé da tela (o campo de falar e as abas), que não muda quando a agenda rola
            PINTADOS = '''async ([b, r]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
              const f = r.fundo.match(/[\\d.]+/g).map(Number), fora = (X, Y, L, A) => { const d = x.getImageData(X, Y, L, A).data; let n = 0; for (let k = 0; k < d.length; k += 4) if ([0, 1, 2].some((q) => Math.abs(d[k + q] - f[q]) > 8)) n++; return n; };
              const y = Math.floor(r.topo * r.dpr), e = Math.floor(r.esq * r.dpr) - 1, d = Math.ceil(r.dir * r.dpr) + 1, a = Math.floor(r.alto * r.dpr) - 4;
              let s = 0; if (r.pe) { const p = Math.ceil(r.pe * r.dpr) + 2, z = x.getImageData(0, p, i.width, i.height - p).data; for (const v of z) s = (s * 31 + v) | 0; } return [fora(0, y, i.width, 1), fora(0, y, e, a) + fora(d, y, i.width - d, a), s]; }'''
            for nome, barra, vai in (('Agenda', '.day', None), ('Semana', '.wkbar', '.tabs [data-aba=semana]'), ('Ano', '.wkbar', '.tabs [data-aba=mes]')):
                if vai: pg.locator(vai).tap(); passa(pg, 900)
                if nome == 'Ano': pg.locator('.wkbar b button').tap(); passa(pg, 900)
                for _ in range(40):  # o botão tocado fica realçado uns 0,2 s, no relógio de verdade: uma foto tirada aí contava o realce como vazamento (v52)
                    if not pg.evaluate("() => !!document.querySelector('button:active')"): break
                    pg.wait_for_timeout(30)
                linha, lados, pes, vistas = [], [], set(), 0
                for y in range(30, 1000, 57):
                    pg.evaluate("(y) => { document.getElementById('corpo').scrollTop = y; }", y); passa(pg, 50); r = pg.evaluate(BARRA, barra)
                    if not r: continue
                    vistas += 1; n = leitor.evaluate(PINTADOS, [base64.b64encode(pg.screenshot()).decode(), r]); linha += [(y, n[0])] if n[0] else []; lados += [(y, n[1])] if n[1] else []; pes |= {n[2]} if r['pe'] else set()
                ver(f'{nome}: rolando, nada aparece na beira da barra presa', vistas > 3 and not linha, [vistas, linha])
                ver(f'{nome}: nem dos lados dela', not lados, lados)
                ver(f'{nome}: nem na emenda entre o campo de falar e as abas', len(pes) == 1, len(pes))
            ver('presa: sem erro na página', not pg.erros, pg.erros); leitor.close(); pg.context.close()
        elif parte == 'tamanhos':
            # cada botão à vista: um quadrado de 24 px no meio dele responde por ele (WCAG 2.5.8), e os do polegar, um de 44
            MEDE = """() => {
              const c = document.getElementById('corpo'), alto = c.getBoundingClientRect().top, pe = document.getElementById('dock').getBoundingClientRect().top;
              const fora = [], alvo = [], nome = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 30);
              for (const e of document.querySelectorAll('button, a[href], input, textarea, [role=switch], [role=radio]')) {
                const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('[inert],[aria-hidden=true]') || getComputedStyle(e).visibility === 'hidden') continue;
                if (r.left < -.5 || r.right > innerWidth + .5) { fora.push([nome(e), Math.round(r.left), Math.round(r.right)]); continue; }
                const x = r.left + r.width / 2, y = r.top + r.height / 2; if (c.contains(e) && (r.top < alto || r.bottom > pe)) continue; // cortado pela rolagem: aparece ao rolar
                const no = (dx, dy) => { const a = document.elementFromPoint(x + dx, y + dy); return a && (a === e || e.contains(a)); };
                if (!no(0, 0)) continue; // está debaixo do dock ou da barra: rola até aparecer
                const m = e.closest('.dock,.tabs,header') ? 21 : 11.5;
                if (![[-m, 0], [m, 0], [0, -m], [0, m]].every(([a, b]) => no(a, b))) alvo.push([nome(e), Math.round(r.width), Math.round(r.height)]);
              }
              return { lado: Math.max(document.documentElement.scrollWidth - innerWidth, c.scrollWidth - c.clientWidth), fora, alvo };
            }"""
            TELAS = [(360, 800), (390, 844), (412, 915), (430, 932), (915, 412), (800, 360), (320, 640)]
            i, _, n = fatia.partition('/')
            for larg, alt in TELAS[int(i) - 1::int(n)] if fatia else TELAS:
                for letra in ('normal', 'maior'):
                    pg = abrir(larg, alt, 'linha', **{'agenda.aparencia': json.dumps({'letra': letra})})
                    for aba in ('linha', 'semana', 'mes', 'listas'):
                        pg.locator(f'.tabs [data-aba={aba}]').tap(); passa(pg)
                        m = pg.evaluate(MEDE); ver(f'{larg}×{alt}, letra {letra}, {aba}', m['lado'] <= 0 and not m['fora'] and not m['alvo'], m)
                    ver(f'{larg}×{alt}, letra {letra}: sem erro na página', not pg.erros, pg.erros)
                    pg.context.close()
    b.close()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
