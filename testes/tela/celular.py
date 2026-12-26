# celular.py: a Agenda no celular, com dedo de verdade (os toques entram pelo navegador, e não por código). Precisa do Playwright.
#   gestos    deslizar troca de semana e de mês; rolar não troca; o toque abre; segurar leva o compromisso, e não a semana
#   varios    o que dura vários dias diz em que dia está, na Agenda, na Semana e na ficha
#   hoje      a tela de abrir o app: a faixa dos atrasados, o tempo livre, a hora de agora, o fim do dia, e nada que mude de lugar debaixo do dedo
#   tamanhos  sete telas (de 360 a 430 de largura, e deitado), as quatro abas e a letra maior: nada sai pelo lado e todo botão tem alvo de toque
# Uma parte só: python testes/tela/celular.py gestos | varios | hoje | tamanhos (tamanhos:1/3 roda um terço)
import json, sys, urllib.parse
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
HOJE = date(2026, 12, 16)  # uma quarta-feira, às 10:20
partes = [x.partition(':') for x in sys.argv[1:] or ['gestos', 'varios', 'hoje', 'tamanhos']]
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

    def abrir(largura, altura, aba, hora='10:20', **pref):
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=True, is_mobile=True, device_scale_factor=2)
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
