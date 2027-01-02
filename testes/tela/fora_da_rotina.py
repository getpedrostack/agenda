# fora_da_rotina.py: o que se repete toda semana recua e o que é diferente aparece (v53), num navegador de verdade. Precisa do Playwright:
#   python testes/tela/fora_da_rotina.py [atrasados | telas | secretario | chave | computador | sem-rotina]
# Confere, com dados inventados: o que recua continua escrito, contado e falado (nada some); hoje nunca recua; o atrasado de verdade não se perde no
# meio da rotina por marcar, e cada grupo se resolve em separado, com "Desfazer"; a chave da Aparência devolve tudo ao peso de antes sem tocar num
# compromisso; e quem não marcou nada como repetido não vê diferença nenhuma.
import json, re, sys, urllib.parse
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
QUAIS = sys.argv[1:] or ['atrasados', 'telas', 'secretario', 'chave', 'computador', 'sem-rotina']
certas = erradas = 0


def ver(nome, cond, extra=''):
    global certas, erradas
    if cond: certas += 1
    else:
        erradas += 1
        print('  FALHOU', nome, str(extra)[:500])


def servir(route):
    nome = urllib.parse.urlparse(route.request.url).path[len('/agenda/'):] or 'index.html'
    f = RAIZ / nome
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(status=200, body=f.read_bytes(), content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(nome.rsplit('.', 1)[-1], 'image/png'))


# segunda, 4 de janeiro de 2027, 10:20. A rotina vai de 29 de dezembro em diante; do dia 2 e do dia 3, o chá ficou por marcar.
CATS = [{'id': 'pessoal', 'nome': 'Pessoal', 'cor': '#7f9ff0'}, {'id': 'torrefacao', 'nome': 'Torrefação', 'cor': '#ba744d'}, {'id': 'forro', 'nome': 'Forró', 'cor': '#c4659a'}, {'id': 'saude', 'nome': 'Saúde', 'cor': '#80dcb0'}, {'id': 'trabalho', 'nome': 'Trabalho', 'cor': '#5fb3b8'}]
T = lambda i, titulo, data, hora=None, **x: {'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': 'pessoal', 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **x}
AVULSOS = [T('fur', 'Devolver a furadeira', '2027-01-02', '18:00'), T('mala', 'Arrumar a mala', '2027-01-04'), T('baile', 'Baile no clube', '2027-01-08', '21:00', cat='forro'), T('trio', 'Ensaio do trio', '2027-01-12', '20:00', cat='forro'),
           T('carro', 'Revisão do carro', '2027-03-18', '08:00')]
regra = lambda freq, **x: {'freq': freq, 'intervalo': 1, 'inicio': '2026-12-29', 'fim': {'tipo': 'nunca'}, **x}
SERIES = [('cha', 'Chá', None, {'cat': 'saude', 'onde': 'Em casa'}, range(7), regra('dia')), ('ofi', 'Oficina', '08:30', {'cat': 'trabalho', 'fim': '17:00', 'onde': 'Oficina do centro'}, (1, 2, 3, 4, 5), regra('semana', dias=[1, 2, 3, 4, 5])),
          ('tre', 'Treino', '19:00', {'cat': 'saude'}, (2, 4), regra('semana', dias=[2, 4]))]
ROTINA = [T(f'{sid}-{d.isoformat()}', nome, d.isoformat(), hora, feito=d.isoformat() < '2027-01-04' and not (sid == 'cha' and d.isoformat() >= '2027-01-02'), serie={'id': sid, 'indice': k, 'ate': '2027-02-06', 'regra': r, 'campos': True}, **x)
          for sid, nome, hora, x, dias, r in SERIES for k in range(40) for d in [date(2026, 12, 29) + timedelta(days=k)] if (d.weekday() + 1) % 7 in dias]
TUDO = AVULSOS + ROTINA


class Tela:
    def __init__(self, b, larg, alt, tarefas=TUDO, c=None, letra=None):
        self.toque = larg < 600
        novo = c is None
        c = c or b.new_context(viewport={'width': larg, 'height': alt}, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=self.toque, is_mobile=self.toque)
        if novo: c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        self.c, self.pg, self.erros = c, c.new_page(), []
        self.pg.set_default_timeout(8000)
        self.pg.on('pageerror', lambda e: self.erros.append(str(e)))
        self.pg.clock.install(time='2027-01-04T10:20:00')
        self.pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        if novo:
            self.js('([a]) => { localStorage.clear(); localStorage.setItem("agenda.v1", a); localStorage.setItem("agenda.cats", "49"); localStorage.setItem("agenda.cores", "34"); localStorage.setItem("agenda.aba", "linha"); localStorage.setItem("agenda.dicas", JSON.stringify({ semana: 1, horas: 1, mes: 1 })); }', [json.dumps({'versao': 1, 'tarefas': tarefas, 'cats': CATS})])
            self.abrir()
        if letra: self.js('(v) => { document.documentElement.style.fontSize = v + "px"; dispatchEvent(new Event("resize")); }', letra); self.passa()

    def abrir(self): self.pg.reload(wait_until='domcontentloaded'); self.passa(600)
    def passa(self, ms=300): self.pg.clock.run_for(ms)
    def js(self, f, *a): return self.pg.evaluate(f, *a)
    def bate(self, onde):
        e = self.pg.locator(onde).first if isinstance(onde, str) else onde
        e.tap() if self.toque else e.click()
        self.passa()
    def aba(self, qual): self.bate(f'[data-aba="{qual}"]:visible'); self.passa()
    def ano(self): self.js('() => { if (naMesa()) verVista("ano"); else irAoAno(); }'); self.passa()
    def tarefas(self): return self.js('() => JSON.parse(localStorage.getItem("agenda.v1")).tarefas')
    def t(self, i): return next(x for x in self.tarefas() if x['id'] == i)
    def aviso(self): return self.js('() => { const t = document.getElementById("toast"); return t.classList.contains("visivel") ? [...t.querySelectorAll(".msg,button")].map((e) => e.textContent).join(" | ") : ""; }')
    def textos(self, sel): return self.js('(s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.textContent.replace(/\\s+/g, " ").trim())', sel)
    def atrs(self, sel, a): return self.js('([s, a]) => [...document.querySelectorAll(s)].map((e) => e.getAttribute(a))', [sel, a])
    def fecha(self): self.pg.keyboard.press('Escape'); self.passa(400)
    def fim(self, nome): ver(f'{nome}: nenhum erro na página', not self.erros, self.erros); self.pg.close()


# a faixa aberta, de cima a baixo: os nomes, o título do segundo grupo e os botões de cada um
FAIXA = '''() => [...document.querySelectorAll('#lista-atrasados .task, #lista-atrasados h3, #lista-atrasados .atr-limpar')].map((e) => e.matches('.task') ? e.querySelector('.tt').textContent.trim() + (e.matches('.rot') ? ' (rotina)' : '') : e.matches('h3') ? '# ' + e.textContent : [...e.querySelectorAll('button')].map((b) => b.textContent).join(' / '))'''
COR = '''([sel, nome]) => { const p = document.createElement('i'); p.style.color = `var(${nome})`; document.body.append(p); const quer = getComputedStyle(p).color; p.remove(); return [...document.querySelectorAll(sel)].map((e) => getComputedStyle(e).color === quer); }'''


def atrasados(b):
    x = Tela(b, 393, 791); pg = x.pg; antes = x.tarefas()
    ver('fechada: o atrasado de verdade primeiro, e a rotina num resto', x.textos('.atrasados .dia-tx') == ['Atrasados 1Devolver a furadeirae 2 da rotina'], x.textos('.atrasados .dia-tx'))
    ver('fechada: falada por inteiro', re.search(r'1 atrasado: Devolver a furadeira.*2 da rotina', x.atrs('.atrasados .dia-alt', 'aria-label')[0]), x.atrs('.atrasados .dia-alt', 'aria-label'))
    x.bate('.atrasados .dia-alt')
    ver('aberta: dois grupos, cada um com as suas saídas', x.js(FAIXA) == ['Devolver a furadeira', 'Trazer para hoje / Marcar como feito', '# Da rotina, sem marcar', 'Chá (rotina)', 'Chá (rotina)', 'Marcar os 2 como feitos / Não rolaram'], x.js(FAIXA))
    ver('o âmbar é só do atrasado de verdade', x.js(COR, ['.atrasados .task:not(.rot) .t', '--atencao']) == [True] and not any(x.js(COR, ['.atrasados .task.rot .t', '--atencao'])), x.js(COR, ['.atrasados .task .t', '--atencao']))
    ver('abrir não grava nada', x.tarefas() == antes)
    # as saídas da rotina, com volta
    for botao, diz, estado in (('Não rolaram', '2 marcados como não rolou', 'naoRolou'), ('Marcar os 2 como feitos', '2 marcados como feitos', 'feito')):
        x.bate(pg.get_by_role('button', name=botao, exact=True))
        como = {i: x.t(i) for i in ('cha-2027-01-02', 'cha-2027-01-03', 'fur', 'cha-2027-01-04')}
        ver(f'{botao}: só a rotina muda, cada um no seu dia', all((como[i].get('estado') == 'naoRolou' and not como[i]['feito']) if estado == 'naoRolou' else como[i]['feito'] for i in ('cha-2027-01-02', 'cha-2027-01-03')) and not como['fur']['feito'] and 'estado' not in como['fur'] and not como['cha-2027-01-04']['feito']
            and [como[i]['data'] for i in ('cha-2027-01-02', 'cha-2027-01-03')] == ['2027-01-02', '2027-01-03'], como)
        ver(f'{botao}: o aviso diz quantos, com volta', x.aviso() == diz + ' | Desfazer', x.aviso())
        x.bate('#toast button')
        ver(f'{botao}: Desfazer devolve exatamente o de antes', x.tarefas() == antes)
        if not x.js('() => atrasadosAbertos'): x.bate('.atrasados .dia-alt')
    # a saída do atrasado de verdade não leva a rotina
    x.bate(pg.get_by_role('button', name='Trazer para hoje', exact=True))
    ver('Trazer para hoje: só ele vem, com a hora dele', [x.t('fur')['data'], x.t('fur')['hora']] == ['2027-01-04', '18:00'] and x.t('cha-2027-01-03')['data'] == '2027-01-03', x.t('fur'))
    ver('só a rotina ficou: a faixa é outra, e não alerta', x.textos('.atrasados .dlbl') == ['Rotina sem marcar 2'] and x.js('() => !!document.querySelector(".atrasados .day.rot") && document.querySelector(".atrasados").getAttribute("aria-label") === "Rotina sem marcar"'), x.textos('.atrasados .dlbl'))
    ver('e o sinal dela é o de quem repete', x.js('() => { const s = (q) => document.querySelector(q).innerHTML; return s(".atrasados .dia-alt>svg") === icone("repete", "m").innerHTML; }'))
    # marcar um por um, no lugar
    x.bate('.atrasados .dia-alt')
    for k in range(2): x.bate(pg.locator('#lista-atrasados .task .ck').nth(k))
    ver('marcada linha por linha: em dia, sem mexer nas linhas', x.textos('.atrasados .dlbl') == ['Rotina em dia'] and len(x.textos('#lista-atrasados .task')) == 2 and x.t('cha-2027-01-02')['feito'] and x.t('cha-2027-01-03')['feito'], x.textos('.atrasados .dlbl'))
    x.aba('semana'); x.aba('linha')
    ver('resolvida, a faixa sai', not x.textos('.atrasados'))
    x.fim('atrasados')

    # a ficha, a busca e o secretário dizem o mesmo
    x = Tela(b, 393, 791); pg = x.pg; antes = x.tarefas()
    x.js('() => abrirFicha("cha-2027-01-03")'); x.passa(500)
    ver('a ficha da rotina: sem marcar', x.textos('#fi-situacao') == ['Sem marcar'], x.textos('#fi-situacao')); x.fecha()
    x.js('() => abrirFicha("fur")'); x.passa(500)
    ver('a ficha do outro: atrasado', x.textos('#fi-situacao') == ['Atrasado'], x.textos('#fi-situacao')); x.fecha()
    x.js('() => abrirBusca()'); x.passa(500); pg.keyboard.type('fura'); x.passa(700)
    ver('a busca: atrasado', x.textos('.bu-item .atr') == ['atrasado'], x.textos('.bu-item'))
    pg.locator('#bu-q').fill('chá'); x.passa(900)
    quantos = sum(1 for q in antes if q['titulo'] == 'Chá')
    ver('a busca: a rotina é uma linha só, com a próxima data', x.textos('.bu-item') == [f'seg 4Chámais {quantos - 1} datas'] and x.textos('#bu-status') == ['1 compromisso'], [x.textos('.bu-item'), x.textos('#bu-status'), quantos])
    ver('a busca: e é falada assim', x.atrs('.bu-item', 'aria-label')[0].endswith(f'repete, mais {quantos - 1} datas'), x.atrs('.bu-item', 'aria-label'))
    pg.locator('#bu-q').fill('chá em janeiro'); x.passa(900)
    ver('a busca: perguntando por um período, vêm as datas dele', len(x.textos('.bu-item')) >= 31 and 'Mostrar todas as datas' not in x.textos('#bu-lista button'), len(x.textos('.bu-item')))
    ver('a busca: a rotina sem marcar não é atrasado', not x.textos('.bu-item .atr') and str(x.textos('.bu-item .bu-meta')).count('sem marcar') == 2, x.textos('.bu-item .bu-meta'))
    pg.locator('#bu-q').fill('chá'); x.passa(900); x.bate(pg.get_by_role('button', name='Mostrar todas as datas', exact=True)); x.passa(600)
    ver('a busca: todas as datas a um toque', x.textos('#bu-status') == [f'100 de {quantos} compromissos'] and len(x.textos('.bu-item')) == 100, [x.textos('#bu-status'), len(x.textos('.bu-item'))])
    pg.locator('#bu-q').fill('ch'); x.passa(900)
    ver('a busca: outra busca começa de novo com uma linha por série', len(x.textos('.bu-item')) == 1, len(x.textos('.bu-item'))); x.fecha(); x.fecha()
    x.js('() => abrirFala(false, true)'); x.passa(600); pg.locator('#fa-q').fill('o que está atrasado?'); pg.keyboard.press('Enter'); x.passa(900)
    fala = x.js('() => document.querySelector("#fala,.fala,[id^=fa]").closest("[role=dialog],dialog,aside,section").textContent')
    ver('o secretário separa os dois, e não muda nada', 'Devolver a furadeira' in fala and 'E 2 da rotina, sem marcar.' in fala and x.tarefas() == antes, fala[:400])
    x.fim('ficha, busca e secretário')

    # apertada e com a letra grande: nada do resumo se corta, e nada sai pelo lado
    for larg, alt, letra in ((320, 568, 16), (393, 791, 24), (320, 640, 24)):
        x = Tela(b, larg, alt, letra=letra)
        r = x.js('() => { const s = document.querySelector(".atr-quais>:last-child"), q = s.getBoundingClientRect(); return [s.textContent, s.scrollWidth <= s.clientWidth + 1 || getComputedStyle(s).display === "inline", q.right <= innerWidth, document.documentElement.scrollWidth <= innerWidth]; }')
        ver(f'{larg} px, letra {letra}: "e 2 da rotina" inteiro', r == ['e 2 da rotina', True, True, True], r)
        x.bate('.atrasados .dia-alt')
        largos = x.js('() => [...document.querySelectorAll(".atr-limpar button,.atr-grupo")].filter((e) => { const q = e.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth || (e.matches("button") && q.height < 44); }).map((e) => e.textContent)')
        ver(f'{larg} px, letra {letra}: os botões cabem, com 44 px de toque', not largos, largos)
        x.fim(f'{larg} px')


# o que está escrito num dia do Mês do computador, mais o que a conta diz, é tudo o que o dia tem
CONTA_DIA = '''() => [...document.querySelectorAll('.cell[data-data]')].map((c) => {
  const dia = c.dataset.data, tem = estado.tarefas.filter((t) => t.data === dia).length, escritos = c.querySelectorAll('.cm>[data-id]').length, conta = c.querySelector('.cm>b'), resto = conta ? Number(conta.textContent.match(/\\d+/)[0]) : 0;
  return [dia, tem, escritos, resto]; }).filter(([, tem, escritos, resto]) => escritos + resto !== tem)'''


def telas(b):
    x = Tela(b, 393, 791); pg = x.pg
    hoje = '.dia[data-data="2027-01-04"]'
    ver('hoje nada recua', x.js('(s) => document.querySelectorAll(s + " .task").length === 3 && !document.querySelector(s + " .rot")', hoje), x.textos(hoje + ' .tt'))
    ver('nos outros dias, a rotina recua e o diferente não', x.js('() => { const q = (d) => [...document.querySelectorAll(`.dia[data-data="${d}"] .task`)].map((e) => e.querySelector(".tt").textContent.trim() + (e.matches(".rot") ? "*" : "")); return [q("2027-01-05"), q("2027-01-08")]; }') == [['Chá*', 'Oficina*', 'Treino*'], ['Chá*', 'Oficina*', 'Baile no clube']])
    ver('o nome do diferente pesa mais', x.js('() => { const p = (t) => Number(getComputedStyle([...document.querySelectorAll(`.dia[data-data="2027-01-08"] .task .tt`)].find((e) => e.textContent.trim() === t)).fontWeight); return p("Baile no clube") > p("Oficina"); }'))
    ver('recuar é cor, nunca transparência', x.js('() => [...document.querySelectorAll(".rot,.rot *")].every((e) => getComputedStyle(e).opacity === "1")'))
    x.aba('semana')
    ver('Semana: hoje inteiro, os outros dias com a rotina recuada', x.js('() => { const m = [...document.querySelectorAll(".mini")], h = m.filter((e) => e.closest("[data-data=\\"2027-01-04\\"]")); return h.length > 0 && !h.some((e) => e.matches(".rot")) && m.some((e) => e.matches(".rot")) && m.filter((e) => /Baile/.test(e.textContent)).every((e) => !e.matches(".rot")); }'), x.textos('.mini'))
    x.aba('mes')
    conta = x.js('() => [document.querySelector(".wkbar").textContent, document.querySelector(".wkbar").innerHTML.includes("fora da rotina")]')
    ver('Mês: a conta é do que foge da rotina', '4 fora da rotina' in conta[0], conta)
    pts = x.js('() => [...document.querySelectorAll(`.cell[data-data="2027-01-08"] .pts i`)].map((e) => e.className)')
    ver('Mês: o ponto do diferente vem primeiro, e inteiro', len(pts) >= 2 and 'rot' not in pts[0] and all('rot' in p for p in pts[1:]), pts)
    fala = x.atrs('.cell[data-data="2027-01-08"]', 'aria-label')[0]
    ver('Mês: o dia falado diz quantos são, e quantos da rotina', fala == 'Sexta, 8 de janeiro: 3 compromissos, 2 da rotina', fala)
    so = x.atrs('.cell[data-data="2027-01-06"]', 'aria-label')[0]
    ver('Mês: um dia só de rotina continua tendo compromissos', '2 compromissos' in so, so)
    x.ano()
    ver('Ano: a conta é do que foge da rotina', '5 fora da rotina' in x.js('() => document.querySelector(".wkbar").textContent'), x.textos('.wkbar'))
    ver('Ano: o número de janeiro é o do que foge, e o mês falado diz os dois', x.textos('.ano-mes.este .ano-n') == ['4'] and re.search(r'\d+ compromissos, 4 fora da rotina', x.atrs('.ano-mes.este', 'aria-label')[0]), [x.textos('.ano-mes.este .ano-n'), x.atrs('.ano-mes.este', 'aria-label')])
    dias = x.js('() => { const d = [...document.querySelectorAll(".ano-mes.este .ad")]; return [7, 11].map((k) => d[k].classList.contains("rot")).concat([5, 13].map((k) => d[k].classList.contains("rot"))); }')
    ver('Ano: o dia 8 e o 12 aparecem; o 6 e o 14, só de rotina, recuam', dias == [False, False, True, True], dias)
    x.fim('telas')


def secretario(b):
    # a resposta que junta os dois recua o da rotina; a que só tem ele é sobre ele, e não recua; hoje nunca recua; e perguntar não muda nada
    x = Tela(b, 393, 791); pg = x.pg; antes = x.tarefas()
    linhas = lambda: x.js('() => [...document.querySelectorAll("#fa-resposta .fa-linha")].map((e) => e.querySelector(".fa-t").textContent + (e.matches(".rot") ? "*" : ""))')
    def pergunta(frase): x.js('() => abrirFala(false, true)'); x.passa(600); pg.locator('#fa-q').fill(frase); pg.keyboard.press('Enter'); x.passa(900); return linhas()
    semana = pergunta('o que eu tenho na semana que vem?')
    ver('semana que vem: o da rotina recua, e o diferente não', semana.count('Ensaio do trio') == 1 and {q for q in semana if q != 'Ensaio do trio'} == {'Chá*', 'Oficina*', 'Treino*'}, semana)
    ver('semana que vem: todos continuam na conta', x.textos('.fa-frase') == [f'Semana que vem: {len(semana)} compromissos'], [x.textos('.fa-frase'), len(semana)])
    peso = x.js('() => { const p = (t) => { const e = [...document.querySelectorAll("#fa-resposta .fa-t")].find((e) => e.textContent === t), s = getComputedStyle(e); return [Number(s.fontWeight), s.color]; }; return [p("Ensaio do trio"), p("Oficina")]; }')
    ver('e isso se vê: no peso e na cor do nome', peso[0][0] > peso[1][0] and peso[0][1] != peso[1][1], peso); x.fecha()
    so = pergunta('quando é o treino?')
    ver('perguntado só por ele, o da rotina não recua', bool(so) and not [q for q in so if q.endswith('*')], so); x.fecha()
    hoje = pergunta('o que eu tenho hoje?')
    ver('hoje nunca recua', 'Chá' in hoje and 'Arrumar a mala' in hoje and not [q for q in hoje if q.endswith('*')], hoje); x.fecha()
    # v54: "o que eu tenho fora da rotina?" traz só o que o resto do app não recua, e a outra metade é o resto
    fora = pergunta('o que eu tenho fora da rotina na semana que vem?')
    ver('fora da rotina: a mesma régua das telas', fora == [q for q in semana if not q.endswith('*')] and x.textos('.fa-frase') == [f'Semana que vem: {len(fora)} fora da rotina'] and x.textos('.fa-nota') == [f'E {len(semana) - len(fora)} da rotina.'], [fora, x.textos('.fa-frase'), x.textos('.fa-nota')]); x.fecha()
    dela = pergunta('o que eu tenho de rotina na semana que vem?')
    ver('da rotina: a outra metade, e sem recuar, que é dela que se fala', sorted(dela) == sorted(q[:-1] for q in semana if q.endswith('*')), dela); x.fecha()
    datas = (pergunta('o que eu tenho fora da rotina?'), x.textos('#fa-resposta .fa-h'))
    ver('a data de cada linha: a semana pelo dia, o resto pelo mês', [d.split(' ')[0] for d in datas[1][:2]] == ['seg', 'sex'] and datas[1][2].startswith('12 jan'), datas); x.fecha()
    ver('perguntar não mudou nada', x.tarefas() == antes)
    x.js('() => abrirFala(false, true)'); x.passa(600)
    ver('o botão pronto está na abertura, inteiro e com altura de toque', x.js('() => [...document.querySelectorAll("#fa-perguntas button")].filter((e) => e.textContent === "Fora da rotina").map((e) => e.getBoundingClientRect().height >= 44 && e.scrollWidth <= e.clientWidth)') == [True], x.textos('#fa-perguntas button')); x.fecha()
    x.fim('secretário')


def chave(b):
    x = Tela(b, 393, 791); pg = x.pg; antes = x.tarefas()
    outra = Tela(b, 393, 791, c=x.c); outra.aba('mes')
    def abrir_chave(): x.js('() => abrirAparencia()'); x.passa(500); pg.locator('#ap-recua').scroll_into_view_if_needed()
    abrir_chave()
    ver('a chave nasce ligada, com a explicação', pg.locator('#ap-recua').get_attribute('aria-checked') == 'true' or x.js('() => document.getElementById("ap-recua").checked === true'), x.js('() => document.getElementById("ap-recua").outerHTML'))
    x.bate('#ap-recua')
    ver('desligar não toca num compromisso', x.tarefas() == antes and x.js('() => JSON.parse(localStorage.getItem("agenda.aparencia")).recua') is False)
    x.fecha(); x.fecha(); x.fecha()
    for nome, ir in (('Agenda', lambda: x.aba('linha')), ('Semana', lambda: x.aba('semana')), ('Mês', lambda: x.aba('mes')), ('Ano', x.ano)):
        ir(); ver(f'desligada, nada recua: {nome}', not x.js('() => document.querySelectorAll("#corpo .rot").length') and 'fora da rotina' not in x.js('() => document.getElementById("corpo").textContent'))
    x.aba('linha')
    ver('desligada: os três são atrasados, como antes', x.textos('.atrasados .dlbl') == ['Atrasados 3'], x.textos('.atrasados .dlbl'))
    outra.passa(600)
    ver('a outra janela acompanha', 'fora da rotina' not in outra.js('() => document.querySelector(".wkbar").textContent') and 'compromissos' in outra.js('() => document.querySelector(".wkbar").textContent'), outra.textos('.wkbar'))
    x.abrir()
    ver('continua desligada depois de recarregar', x.textos('.atrasados .dlbl') == ['Atrasados 3'])
    abrir_chave(); x.bate('#ap-recua'); x.fecha(); x.fecha(); x.fecha(); x.aba('linha')
    ver('ligada de novo, volta a separar', x.textos('.atrasados .dlbl') == ['Atrasados 1'] and x.tarefas() == antes, x.textos('.atrasados .dlbl'))
    outra.fim('a outra janela'); x.fim('chave')


def computador(b):
    x = Tela(b, 1660, 742); pg = x.pg; antes = x.tarefas()
    lado = x.js('() => { const o = []; for (const e of document.querySelectorAll("#rs-atrasados, #rs-atrasados~*")) o.push(e.textContent.replace(/\\s+/g, " ").trim().slice(0, 60)); return o; }')
    x.js('() => verVista("semana", 7)'); x.passa()
    ver('Semana: hoje nada recua, e a rotina dos outros dias sim', x.js('() => { const m = [...document.querySelectorAll(".week .mini")], h = m.filter((e) => estado.tarefas.find((t) => t.id === e.dataset.id).data === diaAtual); return h.length >= 3 && !h.some((e) => e.matches(".rot")) && m.filter((e) => /^(Chá|Oficina|Treino)/.test(e.querySelector(".ti").textContent)).filter((e) => !h.includes(e)).every((e) => e.matches(".rot")) && m.filter((e) => /Baile/.test(e.textContent)).every((e) => !e.matches(".rot")); }'))
    titulos = x.js('() => [...document.querySelectorAll("#painel h3,#lado h3,aside h3")].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim())')
    ver('a coluna da direita separa os dois grupos', 'Atrasados' in titulos and 'Da rotina, sem marcar' in titulos and titulos.index('Atrasados') < titulos.index('Da rotina, sem marcar'), [titulos, lado])
    so = x.js('() => [...document.querySelectorAll(".mini:not(.bloco) .mk")].filter((e) => e.children.length === 1 && e.querySelector(".mk-rep") && e.getClientRects().length && !e.closest(".preso")).filter((e) => { const lin = e.closest(".lin"); if (!lin) return false; const r = e.getBoundingClientRect(), ti = lin.querySelector(".ti").getBoundingClientRect(), v = lin.getBoundingClientRect(); return r.top >= ti.bottom - 2 && r.top < v.bottom - 4; }).length')
    ver('o sinal de quem repete não abre uma linha só para ele nas linhas estreitas', so == 0, so)
    x.js('() => verVista("mes")'); x.passa(500)
    ver('Mês: a conta do título', x.textos('#rotulo-dias') == ['4 fora da rotina'], x.textos('#rotulo-dias'))
    ver('Mês: nenhum compromisso some sem aviso', x.js(CONTA_DIA) == [], x.js(CONTA_DIA))
    dia = x.js('() => [...document.querySelectorAll(`.cell[data-data="2027-01-08"] .cm>*`)].map((e) => e.textContent.trim() + (e.matches(".rot") ? "*" : ""))')
    ver('Mês: cabendo todos, na ordem da hora, com a rotina recuada', dia == ['Chá*', '08:30 Oficina*', '21:00 Baile no clube'], dia)
    # baixo demais para todos: fica o diferente, e a rotina vira a conta
    pg.set_viewport_size({'width': 1280, 'height': 620}); x.passa(600)
    ver('Mês baixo: nenhum compromisso some sem aviso', x.js(CONTA_DIA) == [], x.js(CONTA_DIA))
    cabe = x.js('() => [...document.querySelectorAll(`.cell[data-data="2027-01-12"] .cm>*`)].map((e) => e.textContent.trim())')
    ver('Mês baixo: faltando lugar, fica o diferente, e da rotina se diz quantos são', cabe == ['20:00 Ensaio do trio', '3 da rotina'], cabe)
    pg.set_viewport_size({'width': 1660, 'height': 742}); x.passa(600)
    x.ano()
    ver('Ano: a conta do título', x.textos('#rotulo-dias') == ['5 fora da rotina'], x.textos('#rotulo-dias'))
    rot = x.js('() => { const q = (d) => document.querySelector(`.ad[data-data="${d}"]`); return [q("2027-01-08").matches(".rot"), q("2027-01-14").matches(".rot"), q("2027-01-04").matches(".rot"), q("2027-01-14").getAttribute("aria-label")]; }')
    ver('Ano: só os dias de rotina recuam, e continuam falados', rot[:2] == [False, True] and '3 compromissos' in rot[3], rot)
    # o papel leva tudo
    x.aba('linha') if x.pg.locator('[data-aba="linha"]:visible').count() else x.js('() => verVista("linha")'); x.passa()
    x.js('() => dispatchEvent(new Event("beforeprint"))'); x.passa()
    papel = x.js('() => document.getElementById("impresso").textContent')
    ver('o papel: os dois grupos, com todos', 'Atrasados' in papel and 'Da rotina, sem marcar' in papel and 'Devolver a furadeira' in papel, papel[:300])
    ver('olhar não grava nada', x.tarefas() == antes)
    x.fim('computador')


def sem_rotina(b):
    for nome, (larg, alt) in {'celular': (393, 791), 'computador': (1660, 742)}.items():
        # uma viagem de três dias e um aniversário todo ano repetem, e não são rotina
        anual = T('niver', 'Aniversário da Ana', '2027-01-20', serie={'id': 'n', 'indice': 0, 'ate': '2028-02-01', 'campos': True, 'regra': {'freq': 'ano', 'intervalo': 1, 'inicio': '2027-01-20', 'fim': {'tipo': 'nunca'}}})
        x = Tela(b, larg, alt, AVULSOS + [T('b2', 'Pintar o portão', '2026-12-30', '09:00'), anual])
        ver(f'{nome}: atrasados como sempre', x.textos('.atrasados .dlbl') == ['Atrasados 2'] and not x.textos('.atr-grupo'), x.textos('.atrasados .dlbl'))
        x.bate('.atrasados .dia-alt')
        ver(f'{nome}: as saídas de sempre', x.js(FAIXA)[-1] == 'Trazer os 2 para hoje / Marcar os 2 como feitos', x.js(FAIXA))
        for tela, ir in (('Agenda', lambda: None), ('Semana', lambda: x.aba('semana')), ('Mês', lambda: x.aba('mes')), ('Ano', x.ano)):
            ir(); x.passa()
            ver(f'{nome}, {tela}: nada recua e ninguém fala em rotina', not x.js('() => document.querySelectorAll(".rot").length') and not re.search(r'fora da rotina|da rotina|Só a rotina', x.js('() => document.getElementById("app").innerText')), x.js('() => [...document.querySelectorAll(".rot")].map((e) => e.className)'))
        x.js('() => abrirFala(false, true)'); x.passa(600)
        ver(f'{nome}, secretário: sem rotina, não se oferece o que é fora dela', 'Fora da rotina' not in x.textos('#fa-perguntas button'), x.textos('#fa-perguntas button')); x.fecha()
        x.fim(nome)


with sync_playwright() as p:
    b = p.chromium.launch()
    for q in QUAIS: {'atrasados': atrasados, 'telas': telas, 'secretario': secretario, 'chave': chave, 'computador': computador, 'sem-rotina': sem_rotina}[q](b)
    b.close()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
