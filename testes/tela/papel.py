# papel.py: o que sai impresso (Ctrl+P) em cada aba, num navegador de verdade. Precisa do Playwright: python testes/tela/papel.py
# Confere, com dados inventados: nenhum nome fica de fora nem cortado, a tela (botões, abas, microfone) não vai para o papel, o mês cabe
# numa folha deitada, o ano também (v50), e, impresso ou cancelado, o app volta como estava.
import json, re, sys, time, urllib.parse
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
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
LONGO = 'Assembleia extraordinária para decidir a reforma da praça e o calendário de festas do primeiro semestre'
TAREFAS = [T('a', 'Pagar o boleto', '2026-12-18'), T('b', LONGO, '2026-12-23', '19:00', fim='21:00', onde='Clube do Sol'), T('c', 'Caminhada', '2026-12-23', '06:00', feito=True), T('d', 'Comprar pão', '2026-12-23'),
           *[T(f'e{i}', f'Tarefa número {i}', '2026-12-24', f'{7 + i:02d}:00') for i in range(12)], T('f', 'Almoço de domingo', '2026-12-27', '12:00'), T('g', 'Volta das aulas', '2027-01-20', '08:00')]
item = lambda i, texto, feito=False: {'id': i, 'texto': texto, 'feito': feito, 'criadoEm': 1700000000000}
LISTAS = {'versao': 1, 'historico': {}, 'listas': [{'id': 'l1', 'nome': 'Mala da viagem', 'criadaEm': 1700000000000, 'itens': [item(f'i{n}', f'Peça {n}', n > 28) for n in range(30)]}, {'id': 'l2', 'nome': 'Oficina', 'criadaEm': 1700000000000, 'itens': [item('o1', 'Trocar o óleo')]}]}

with sync_playwright() as p:
    b = p.chromium.launch()
    for largura, altura, tema in [(1366, 768, 'escuro'), (390, 844, 'papel')]:
        c = b.new_context(viewport={'width': largura, 'height': altura}, service_workers='block', locale='pt-BR', reduced_motion='reduce')
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.set_default_timeout(8000)
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.clock.install(time='2026-12-23T10:00:00')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        pg.evaluate('([a, l, t]) => { localStorage.setItem("agenda.v1", a); localStorage.setItem("agenda.listas", l); localStorage.setItem("agenda.tema", t); }', [json.dumps({'tarefas': TAREFAS}), json.dumps(LISTAS), tema])
        pg.reload(wait_until='domcontentloaded')
        pg.clock.pause_at('2026-12-23T10:01:00') # o minuto não vira no meio da comparação

        def imprime(aba, quer, paginas=1):
            onde = f'{largura} {aba}'
            estado = '[document.title, document.body.children.length, corpo.innerText.length, corpo.scrollTop]'.replace('corpo', 'document.getElementById("corpo")')
            pg.evaluate('document.getElementById("corpo").scrollTop = 160')
            time.sleep(.2) # o navegador avisa a rolagem no quadro seguinte, e os sinais de "3 antes" se acertam
            pg.clock.run_for(300)
            antes = pg.evaluate(estado)
            pdf = pg.pdf(prefer_css_page_size=True, format='A4', margin={k: '10mm' for k in ('top', 'bottom', 'left', 'right')})
            n = len(re.findall(rb'/Type\s*/Page\b(?!s)', pdf))
            ver(onde + ': páginas', n == paginas, n)
            ver(onde + ': a tela volta como estava, na mesma altura', antes == pg.evaluate(estado), [antes, pg.evaluate(estado)])
            # a mesma folha, medida: a largura é a do papel
            pg.emulate_media(media='print')
            pg.evaluate('dispatchEvent(new Event("beforeprint"))')
            pg.evaluate('(l) => { document.getElementById("impresso").style.width = l + "px"; }', 1047 if aba in ('mes', 'ano') else 718)
            r = pg.evaluate('''() => { const im = document.getElementById('impresso'), cs = getComputedStyle(im);
              return { texto: im.innerText, titulo: document.title, tela: [...document.body.children].filter((e) => e !== im && e.getBoundingClientRect().height > 0).map((e) => e.id || e.tagName),
                cortado: [...im.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.slice(0, 40)), cor: cs.color }; }''')
            for nome in quer: ver(f'{onde}: “{nome[:30]}”', nome in r['texto'], r['texto'][:200])
            ver(onde + ': a tela não vai junto', r['tela'] == [], r['tela'])
            ver(onde + ': nada cortado', r['cortado'] == [], r['cortado'])
            ver(onde + ': letra escura no papel, com qualquer tema', r['cor'] == 'rgb(36, 27, 21)', r['cor'])
            ver(onde + ': o nome do arquivo', r['titulo'] != antes[0] and len(r['titulo']) > 5, r['titulo'])
            pg.evaluate('dispatchEvent(new Event("afterprint"))')
            pg.emulate_media(media='null') # e não 'screen', que faria o próximo pdf sair com a cara da tela
            ver(onde + ': nada da folha fica na tela', pg.evaluate('[document.title, document.body.children.length]') == antes[:2])
            return r['texto']

        def aba(a):
            pg.locator(f'[data-aba="{a}"]').click()
            pg.clock.run_for(300)
        nomes = [t['titulo'] for t in TAREFAS]
        aba('linha') # (v33) no computador, a primeira visualização é a Semana, e a Agenda se abre
        tx = imprime('linha', nomes + ['Atrasados', '19:00–21:00', 'Clube do Sol', '23 de dezembro de 2026 a 20 de janeiro de 2027', 'Janeiro 2027'])
        ver(f'{largura} linha: só os dias com compromisso', 'Livre' not in tx)
        ver(f'{largura} linha: o nome da cor que saiu, e só dela', 'Pessoal' in tx and 'Saúde' not in tx, tx[:200])
        aba('semana'); tx = imprime('semana', nomes[1:-1] + ['23 a 29 de dezembro de 2026', 'Sexta 25', 'Natal', 'Livre'])
        ver(f'{largura} semana: os sete dias', all(d in tx for d in ('Quarta 23', 'Quinta 24', 'Sexta 25', 'Sábado 26', 'Domingo 27', 'Segunda 28', 'Terça 29')))
        aba('mes'); imprime('mes', nomes[:-1] + ['Dezembro de 2026', 'Natal'])
        # o ano (v50): no computador é uma aba; no celular, um degrau acima do Mês. Os doze meses e os feriados, numa folha deitada só, para a parede
        if largura > 1000: aba('ano')
        else: pg.evaluate('irAoAno()'); pg.clock.run_for(600)
        tx = imprime('ano', ['2026', 'Janeiro', 'Dezembro', 'Natal', 'Carnaval', 'Corpus Christi'])
        ano = pg.evaluate('''() => { dispatchEvent(new Event('beforeprint')); const im = document.getElementById('impresso'), ads = [...im.querySelectorAll('.im-ad')];
          const r = { meses: im.querySelectorAll('.im-meses section').length, dias: ads.map((e) => e.innerText.trim()).join(' '), cores: ads.filter((e) => e.querySelector('b')).length, feriados: im.querySelectorAll('.im-feriados li').length }; dispatchEvent(new Event('afterprint')); return r; }''')
        ver(f'{largura} ano: os 365 dias, na ordem', ano['meses'] == 12 and ano['dias'] == ' '.join(str((date(2026, 1, 1) + timedelta(n)).day) for n in range(365)), ano['dias'][:120])
        ver(f'{largura} ano: cor só nos dias em que há algo', ano['cores'] == len({t['data'] for t in TAREFAS if t['data'][:4] == '2026'}), ano['cores'])
        ver(f'{largura} ano: o ano inteiro de feriados, com os que já passaram', ano['feriados'] >= 12 and 'Tiradentes' in tx, ano['feriados'])
        aba('listas'); imprime('listas', ['Mala da viagem', 'Oficina', 'Trocar o óleo'] + [f'Peça {n}' for n in range(30)])
        pg.locator('.lista[data-lista=l2] .li-cab').first.click(); pg.clock.run_for(400)
        tx = imprime('uma lista aberta', ['Oficina', 'Trocar o óleo']); ver(f'{largura} uma lista: só ela', 'Mala' not in tx, tx)
        # um dia que não cabe numa folha: o mês continua na folha seguinte, e a primeira não sai em branco
        pg.evaluate('(a) => { localStorage.setItem("agenda.v1", a); localStorage.setItem("agenda.aba", "mes"); }', json.dumps({'tarefas': [dict(TAREFAS[0], id=f'c{i}', titulo=f'Entrega de número {i} da semana', data=f'2026-12-0{1 + i % 5}', hora=None) for i in range(160)]}))
        pg.reload(wait_until='domcontentloaded')
        n = len(re.findall(rb'/Type\s*/Page\b(?!s)', pg.pdf(prefer_css_page_size=True, format='A4', margin={k: '10mm' for k in ('top', 'bottom', 'left', 'right')})))
        ver(f'{largura} mês com 32 num dia: duas folhas', n == 2, n)
        ver(f'{largura}: sem erro', not erros, erros[:2])
        c.close()
    b.close()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
