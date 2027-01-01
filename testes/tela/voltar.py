# voltar.py: voltar atrás (Ctrl+Z no computador, "desfaz" ao secretário) e levar um item para outra lista, num navegador de verdade.
# Precisa do Playwright: python testes/tela/voltar.py [vazio|desfazer|abertos|listas|secretario|celular]. Com dados inventados; nada sai do computador.
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
QUAIS = sys.argv[1:] or ['vazio', 'desfazer', 'abertos', 'listas', 'secretario', 'celular']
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
TAREFAS = [T('a', 'Dentista', '2026-12-24', '15:00'), T('b', 'Comprar pão', '2026-12-23'), T('c', 'Ensaio do trio', '2026-12-23', '19:00'), T('d', 'Almoço de domingo', '2026-12-27', '12:00')]
item = lambda i, texto, feito=False: {'id': i, 'texto': texto, 'feito': feito}
LISTAS = {'versao': 1, 'historico': {}, 'listas': [{'id': i, 'nome': nome, 'criadaEm': 1700000000000, 'mudadaEm': 1700000000000, 'vinculos': [], 'itens': itens} for i, nome, itens in [
    ('l1', 'Mercado', [item('1', 'Arroz'), item('2', 'Feijão'), item('3', 'Café')]), ('l2', 'Feira', [item('4', 'Coentro')]), ('l3', 'Mala', [])]]}


class Tela:
    def __init__(self, b, larg, alt, toque=False):
        c = b.new_context(viewport={'width': larg, 'height': alt}, service_workers='block', locale='pt-BR', reduced_motion='reduce', has_touch=toque, is_mobile=toque)
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        self.c, self.pg, self.erros = c, c.new_page(), []
        self.pg.set_default_timeout(8000)
        self.pg.on('pageerror', lambda e: self.erros.append(str(e)))
        self.pg.clock.install(time='2026-12-23T10:00:00')
        self.pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        self.pg.evaluate('([a, l]) => { localStorage.setItem("agenda.v1", a); localStorage.setItem("agenda.listas", l); localStorage.setItem("agenda.dicas", JSON.stringify({ semana: 1, horas: 1, mes: 1 })); }', [json.dumps({'tarefas': TAREFAS}), json.dumps(LISTAS)])
        self.pg.evaluate('localStorage.setItem("agenda.aba", "linha")') # (v33) no computador, quem nunca escolheu abre na Semana; aqui a pessoa usa a Agenda
        self.abrir()

    def abrir(self): self.pg.reload(wait_until='domcontentloaded'); self.passa(600)
    def passa(self, ms=300): self.pg.clock.run_for(ms)
    def aba(self, qual): self.pg.locator(f'[data-aba="{qual}"]').click(); self.passa()
    def tecla(self, t): self.pg.keyboard.press(t); self.passa()
    def ts(self): return {t['titulo']: t for t in self.pg.evaluate('JSON.parse(localStorage.getItem("agenda.v1")).tarefas')}
    def ls(self): return {l['nome']: [i['texto'] + ('*' if i['feito'] else '') for i in l['itens']] for l in self.pg.evaluate('JSON.parse(localStorage.getItem("agenda.listas")).listas')}
    def aviso(self): return self.pg.evaluate('(() => { const t = document.getElementById("toast"); return t.classList.contains("visivel") ? [...t.querySelectorAll(".msg,button")].map((e) => e.textContent).join(" | ") : ""; })()')
    def abre_lista(self, nome, editar=False):
        self.pg.locator('.li-cab', has_text=nome).click(); self.passa(400)
        if editar: self.pg.locator('#lista-acoes').get_by_text('Editar').click(); self.passa(400)
    def fecha(self): self.pg.keyboard.press('Escape'); self.passa(400)


def desfazer(b):
    x = Tela(b, 1366, 768); pg = x.pg
    x.tecla('Control+z')
    ver('sem mudança nenhuma', x.aviso() == 'Nada para desfazer', x.aviso())
    # riscar pelo círculo não tem aviso: o Ctrl+Z é a volta
    pg.locator('.task[data-id="b"] .ck').click(); x.passa()
    ver('riscou', x.ts()['Comprar pão']['feito'])
    x.tecla('Control+z')
    ver('Ctrl+Z desrisca, e diz', not x.ts()['Comprar pão']['feito'] and x.aviso() == 'Comprar pão voltou a ficar em aberto | Refazer', x.aviso())
    pg.locator('#toast button').click(); x.passa()
    ver('Refazer', x.ts()['Comprar pão']['feito'] and x.aviso() == 'Comprar pão voltou a ficar feito | Desfazer', x.aviso())
    x.tecla('Control+z')
    ver('com o Desfazer à vista, o Ctrl+Z é ele', not x.ts()['Comprar pão']['feito'], x.aviso())
    # apagado, e o aviso já se foi
    pg.locator('.task[data-id="a"] .abrir').click(); x.passa(400); pg.locator('#fi-acoes, .fi-acoes').get_by_text('Apagar').first.click(); x.passa(400)
    ver('apagou', x.ts()['Dentista'].get('apagadoEm'), x.aviso())
    ver('o Desfazer ensina o atalho', pg.locator('#toast button').get_attribute('title') == 'Ctrl+Z')
    x.passa(9000)
    ver('o aviso se foi', x.aviso() == '', x.aviso())
    x.tecla('Control+z')
    ver('volta depois do aviso', not x.ts()['Dentista'].get('apagadoEm') and x.aviso() == 'Dentista voltou para a agenda: amanhã, 15:00 | Refazer', x.aviso())
    # um novo, mudado de dia depois: cada Ctrl+Z desfaz um passo; o Ctrl+Y refaz
    pg.locator('#bt-novo').click(); x.passa(400); pg.locator('#f-titulo').fill('Reunião com Beto amanhã 9h'); x.passa()
    pg.keyboard.press('Control+z'); x.passa()
    ver('na folha, o Ctrl+Z é do texto', 'Reunião com Beto' not in x.ts() and not x.ts()['Dentista'].get('apagadoEm') and pg.locator('#folha').is_visible())
    pg.locator('#f-titulo').fill('Reunião com Beto amanhã 9h'); x.passa(); pg.locator('#f-salvar').click(); x.passa(400)
    novo = x.ts().get('Reunião com Beto'); ver('salvou', novo and novo['hora'] == '09:00', list(x.ts()))
    x.passa(9000)
    x.aba('semana'); bloco = pg.locator(f'[data-id="{novo["id"]}"] .abrir'); bloco.click(); x.passa(400)
    pg.locator('.fi-acoes').get_by_text('Editar').click(); x.passa(400); pg.locator('#f-titulo').fill('Reunião com Beto e Lia'); x.passa(); pg.locator('#f-salvar').click(); x.passa(400); x.fecha(); x.passa(9000)
    ver('editou', 'Reunião com Beto e Lia' in x.ts(), list(x.ts()))
    x.tecla('Control+z'); ver('desfez a edição', 'Reunião com Beto' in x.ts() and x.aviso().startswith('Reunião com Beto voltou ao que era'), x.aviso())
    x.tecla('Control+z'); ver('desfez o novo', 'Reunião com Beto' not in x.ts() and x.aviso().startswith('Reunião com Beto saiu da agenda'), x.aviso())
    x.tecla('Control+y'); ver('refez o novo', 'Reunião com Beto' in x.ts(), x.aviso())
    x.tecla('Control+Shift+Z'); ver('refez a edição', 'Reunião com Beto e Lia' in x.ts(), x.aviso())
    x.tecla('Control+y'); ver('nada mais para refazer', x.aviso() == 'Nada para refazer', x.aviso())
    # mudar depois de desfazer esquece o que havia para refazer
    x.tecla('Control+z'); x.aba('linha'); pg.locator('.task[data-id="c"] .ck').click(); x.passa(); x.tecla('Control+y')
    ver('uma mudança nova fecha o refazer', x.aviso() == 'Nada para refazer' and 'Reunião com Beto' in x.ts(), x.aviso())
    # o que está longe da tela tem o Ver
    pg.evaluate('(() => { const d = JSON.parse(localStorage.getItem("agenda.v1")); return d.tarefas.length; })()')
    x.abrir(); x.tecla('Control+z')
    ver('reaberto, começa do zero', x.aviso() == 'Nada para desfazer', x.aviso())
    # apagado de vez não volta
    pg.locator('.task[data-id="b"] .abrir').click(); x.passa(400); pg.locator('.fi-acoes').get_by_text('Apagar').first.click(); x.passa(9000)
    pg.locator('#bt-ajustes, [aria-label="Ajustes"]').first.click(); x.passa(400); pg.locator('#aj-apagados').click(); x.passa(400)
    pg.get_by_text('Apagar de vez').first.click(); x.passa(300); pg.locator('#ajustes').get_by_role('button', name='Apagar de vez').last.click(); x.passa(400)
    while pg.locator('.folha.aberta').count() and pg.evaluate('!!painel'): x.fecha()
    x.passa(9000); x.tecla('Control+z')
    ver('o apagado de vez não volta', 'Comprar pão' not in x.ts() and x.aviso() == 'Nada para desfazer', [x.aviso(), list(x.ts())])
    ver('sem erros', not x.erros, x.erros); x.c.close()


def vazio(b):
    # o primeiro compromisso e a primeira lista de um app vazio: antes deles não havia nada guardado
    x = Tela(b, 1366, 768); pg = x.pg
    pg.evaluate('localStorage.clear()'); x.abrir()
    x.tecla('Control+z'); ver('vazio: nada para desfazer', 'Nada para desfazer' in x.aviso(), x.aviso()); x.passa(12000)
    pg.evaluate("abrirFolhaCom({ titulo: '', data: '2026-12-24', hora: null })"); x.passa()
    pg.locator('#f-titulo').fill('Dentista às 15h'); x.passa(); pg.locator('#f-salvar').click(); pg.wait_for_timeout(200); x.passa(12000)
    ver('vazio: salvou, e o aviso já saiu', list(x.ts()) == ['Dentista'] and not x.aviso(), [x.ts(), x.aviso()])
    pg.evaluate('document.activeElement && document.activeElement.blur()'); x.tecla('Control+z')
    ver('vazio: o primeiro compromisso sai', x.ts() == {} and 'saiu da agenda' in x.aviso(), [x.ts(), x.aviso()])
    x.tecla('Control+y'); ver('vazio: e volta', list(x.ts()) == ['Dentista'], [x.ts(), x.aviso()])
    ver('vazio: sem erro', not x.erros, x.erros[:2]); x.c.close()


# Com algo aberto por cima: o que se vê acompanha, e o Desfazer do que não é da agenda não gasta um passo.
def abertos(b):
    x = Tela(b, 1366, 768); pg = x.pg
    painel = lambda: pg.evaluate('painel ? painel.id : ""')
    cria = lambda frase: (pg.locator('#bt-novo').click(), x.passa(400), pg.locator('#f-titulo').fill(frase), x.passa(), pg.locator('#f-salvar').click(), x.passa(400))
    # a ficha do que acabou de nascer
    cria('Oficina de zabumba amanhã 10h'); id = x.ts()['Oficina de zabumba']['id']; x.passa(9000)
    pg.evaluate('(id) => abrirFicha(id)', id) if pg.evaluate('typeof abrirFicha') == 'function' else pg.locator(f'[data-id="{id}"] .abrir').first.click(); x.passa(400)
    ver('a ficha do novo está aberta', painel() == 'ficha', painel())
    x.tecla('Control+z'); x.passa(400)
    ver('o novo saiu, e a ficha dele fechou', 'Oficina de zabumba' not in x.ts() and painel() == '', [painel(), x.aviso()])
    x.tecla('Control+y'); x.passa(400); ver('refeito, está na agenda', x.ts()['Oficina de zabumba']['hora'] == '10:00' and pg.locator(f'[data-id="{id}"]').count() > 0, x.aviso())
    # nos Apagados
    pg.locator('.task[data-id="c"] .abrir').click(); x.passa(400); pg.locator('.fi-acoes').get_by_text('Apagar').first.click(); x.passa(9000)
    pg.locator('[aria-label="Ajustes"]').first.click(); x.passa(400); pg.locator('#aj-apagados').click(); x.passa(400)
    pg.get_by_role('button', name='Restaurar').first.click(); x.passa(400); n = pg.get_by_role('button', name='Restaurar').count()
    ver('restaurou', not x.ts()['Ensaio do trio'].get('apagadoEm') and n == 0, n)
    x.passa(9000); x.tecla('Control+z'); x.passa(400)
    ver('Ctrl+Z com os Apagados abertos: ele volta para lá, à vista', x.ts()['Ensaio do trio'].get('apagadoEm') and pg.get_by_role('button', name='Restaurar').count() == 1, x.aviso())
    while pg.evaluate('!!painel'): x.fecha()
    # a lista que acabou de nascer, aberta
    x.aba('listas'); pg.locator('#bt-novo').click(); x.passa(400); pg.locator('#lista .li-nome').first.fill('Oficina') if pg.locator('#lista .li-nome').count() else pg.evaluate('document.activeElement.blur()'); x.passa(400)
    ver('uma lista nova aberta', painel() == 'lista', painel())
    pg.evaluate('document.activeElement.blur()'); quantas = len(x.ls()); x.passa(6000); x.tecla('Control+z'); x.tecla('Control+z'); x.passa(400)
    ver('desfeita, a folha dela fecha', painel() == '' and len(x.ls()) == quantas - 1, [painel(), x.ls(), x.aviso()])
    x.aba('linha')
    # a foto que saiu numa edição, com o aviso já ido
    foto = {'name': 'a.png', 'mimeType': 'image/png', 'buffer': __import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP8z4APMOGVHbHSAEEsAROxCnMTAAAAAElFTkSuQmCC')}
    def tira(): pg.locator('#f-fotos .foto').first.click(); pg.wait_for_timeout(300); x.passa(400); pg.locator('#visor-remover').click(); pg.wait_for_timeout(300); x.passa(400)
    def edita(titulo): pg.locator('.task', has_text=titulo).locator('.abrir').first.click(); x.passa(400); pg.locator('.fi-acoes').get_by_text('Editar').click(); x.passa(400)
    edita('Dentista'); pg.set_input_files('#f-arquivo-foto', files=[foto]); pg.wait_for_timeout(700); x.passa(400); pg.locator('#f-salvar').click(); pg.wait_for_timeout(500); x.passa(400); x.fecha()
    com = x.ts()['Dentista']['fotos']; ver('a foto entrou', len(com) == 1, com)
    x.passa(9000); edita('Dentista'); tira()
    ver('na folha, o aviso é da foto', x.aviso() == 'Foto removida | Desfazer', x.aviso())
    pg.locator('#toast button').click(); x.passa(300); tira(); pg.locator('#f-salvar').click(); pg.wait_for_timeout(300); x.passa(400); x.fecha()
    ver('salvo sem a foto', x.ts()['Dentista']['fotos'] == [], x.ts()['Dentista']['fotos'])
    x.passa(12000); pg.wait_for_timeout(400); x.tecla('Control+z'); pg.wait_for_timeout(400)
    guardadas = pg.evaluate('Fotos.listarIds()')
    ver('o Ctrl+Z traz a foto, e a imagem está no aparelho', x.ts()['Dentista']['fotos'] == com and com[0] in guardadas, [x.ts()['Dentista']['fotos'], guardadas, x.aviso()])
    x.tecla('Control+z'); ver('o Desfazer da foto na folha não gastou um passo: o anterior é o da foto que entrou', x.ts()['Dentista']['fotos'] == [], [x.ts()['Dentista']['fotos'], x.aviso()])
    ver('sem erros', not x.erros, x.erros); x.c.close()


def listas(b):
    x = Tela(b, 1366, 768); pg = x.pg; x.aba('listas'); x.abre_lista('Mercado')
    # o Desfazer do aviso volta só o que ele mudou
    pg.locator('#lista-acoes').get_by_text('Editar').click(); x.passa(400); pg.get_by_role('button', name='Tirar Arroz').click(); x.passa()
    ver('tirou', x.ls()['Mercado'] == ['Feijão', 'Café'] and x.aviso() == 'Arroz saiu da lista | Desfazer', x.aviso())
    pg.locator('#lista .li-marca[aria-label="Feijão"]').click(); x.passa(100); pg.locator('#toast button').click(); x.passa(1000)
    ver('o riscado depois continua riscado', sorted(x.ls()['Mercado']) == ['Arroz', 'Café', 'Feijão*'], x.ls())
    x.tecla('Control+z'); x.passa(1000)
    ver('e o Ctrl+Z desfaz o risco', sorted(x.ls()['Mercado']) == ['Arroz', 'Café', 'Feijão'], [x.ls(), x.aviso()])
    # um texto escrito letra a letra é um passo só
    campo = pg.locator('#lista .li-texto').first; antes = campo.input_value(); campo.click(); pg.keyboard.press('End'); pg.keyboard.type(' integral', delay=5); x.passa(200)
    ver('escreveu', antes + ' integral' in x.ls()['Mercado'], x.ls())
    pg.locator('#lista-acoes').get_by_text('Pronto').click(); x.passa(400); x.tecla('Control+z')
    ver('o texto inteiro volta de uma vez', sorted(x.ls()['Mercado']) == ['Arroz', 'Café', 'Feijão'], [x.ls(), x.aviso()])
    # adicionar deixa o foco no campo vazio: ali, o Ctrl+Z também é da lista
    pg.locator('#lista .li-campo').fill('leite, ovos'); pg.keyboard.press('Enter'); x.passa()
    ver('adicionou', len(x.ls()['Mercado']) == 5 and pg.evaluate('document.activeElement.className').startswith('fld li-campo'), x.ls())
    pg.locator('#lista .li-campo').fill('man'); x.tecla('Control+z')
    ver('com algo escrito, é o do texto', len(x.ls()['Mercado']) == 5, x.ls())
    pg.locator('#lista .li-campo').fill(''); x.tecla('Control+z')
    ver('vazio, os dois saem', sorted(x.ls()['Mercado']) == ['Arroz', 'Café', 'Feijão'], [x.ls(), x.aviso()])
    # levar para outra lista
    pg.locator('#lista-acoes').get_by_text('Editar').click(); x.passa(400)
    ver('sem tocar em nada, nada a mais', pg.locator('.li-levar').count() == 0)
    alvo = pg.locator('#lista .li-texto').first; nome = alvo.input_value(); alvo.click(); x.passa()
    ver('as outras listas, embaixo do item', pg.locator('.li-levar').count() == 1 and pg.locator('.li-levar .chip').all_inner_texts() == ['Feira', 'Mala'], pg.locator('.li-levar').all_inner_texts())
    pg.keyboard.press('Tab'); n = 0
    while n < 8 and 'chip' not in pg.evaluate('document.activeElement.className'): pg.keyboard.press('Tab'); n += 1
    ver('chega pelo teclado, com o nome inteiro', pg.evaluate('document.activeElement.getAttribute("aria-label")') == f'Levar {nome} para Feira', pg.evaluate('document.activeElement.outerHTML'))
    x.tecla('Enter')
    ver('levou', x.ls()['Feira'] == ['Coentro', nome] and nome not in x.ls()['Mercado'] and x.aviso() == f'{nome} foi para Feira | Desfazer', [x.ls(), x.aviso()])
    ver('o foco segue no item seguinte, na mesma lista', (pg.evaluate('document.activeElement.getAttribute("aria-label")') or '').endswith('para Feira'), pg.evaluate('document.activeElement.outerHTML'))
    x.passa(9000); x.tecla('Control+z')
    ver('o item volta', x.ls()['Feira'] == ['Coentro'] and nome in x.ls()['Mercado'] and x.aviso() == 'As listas voltaram ao que eram | Refazer', [x.ls(), x.aviso()])
    ver('sem erros', not x.erros, x.erros); x.c.close()


def secretario(b):
    x = Tela(b, 390, 844, True); pg = x.pg
    diz = lambda f: (pg.evaluate('painel === $fala') or pg.locator('#bt-escrever').click(), x.passa(400), pg.fill('#fa-q', f), pg.keyboard.press('Enter'), x.passa(500), pg.locator('#fa-resposta').inner_text().replace('\u00a0', ' '))[-1]
    r = diz('desfaz'); ver('sem nada', 'Não tenho nada para desfazer' in r, r); x.fecha()
    pg.locator('.task[data-id="c"] .ck').click(); x.passa(300)
    r = diz('desfaz a última mudança')
    ver('desfaz o que foi feito na tela', not x.ts()['Ensaio do trio']['feito'] and 'Ensaio do trio voltou a ficar em aberto.' in r and 'Refazer' in r, r)
    pg.locator('#fa-resposta').get_by_text('Refazer').click(); x.passa(400)
    ver('Refazer', x.ts()['Ensaio do trio']['feito'], pg.locator('#fa-resposta').inner_text())
    ver('e o Desfazer dele', 'Desfazer' in pg.locator('#fa-resposta').inner_text(), pg.locator('#fa-resposta').inner_text())
    x.fecha()
    ver('sem erros', not x.erros, x.erros); x.c.close()


def celular(b):
    for larg, alt in [(360, 780), (320, 568)]:
        x = Tela(b, larg, alt, True); pg = x.pg; onde = f'{larg}: '; x.aba('listas'); x.abre_lista('Mercado', True)
        alvo = pg.locator('#lista .li-texto').first; nome = alvo.input_value(); alvo.tap(); x.passa()
        pg.set_viewport_size({'width': larg, 'height': alt - 300}); pg.wait_for_timeout(150); x.passa(400) # o teclado abriu
        r = pg.evaluate('(() => { const c = document.querySelector(".li-levar"), f = document.querySelector("#lista .folha-campos, #lista-corpo").getBoundingClientRect(); const bs = [...c.querySelectorAll("button")].map((b) => b.getBoundingClientRect()); return { fora: bs.filter((b) => b.bottom > f.bottom + 1 || b.top < f.top - 1).length, menor: Math.min(...bs.map((b) => b.height)), lado: document.documentElement.scrollWidth <= innerWidth }; })()')
        ver(onde + 'com o teclado aberto, as listas estão à vista e cabem no dedo', r['fora'] == 0 and r['menor'] >= 44 and r['lado'], r)
        chip = pg.locator('.li-levar .chip').first; q = chip.bounding_box(); antes = len(x.ls()['Mercado'])
        pg.touchscreen.tap(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); pg.touchscreen.tap(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); x.passa(400)
        ver(onde + 'um toque dobrado leva um só', len(x.ls()['Mercado']) == antes - 1 and nome in x.ls()['Feira'], x.ls())
        pg.locator('#toast button').tap(); x.passa(600)
        ver(onde + 'Desfazer', len(x.ls()['Mercado']) == antes and x.ls()['Feira'] == ['Coentro'], x.ls())
        alvo = pg.locator('#lista .li-texto').last; nome = alvo.input_value(); alvo.tap(); x.passa(600); pg.locator('.li-levar .chip').last.tap(); x.passa(400)
        ver(onde + 'o último da lista: o teclado fica aberto, no que está acima dele', x.ls()['Mala'] == [nome] and pg.evaluate('document.activeElement.classList.contains("li-texto")') and pg.locator('.li-levar').count() == 1, [x.ls(), pg.evaluate('document.activeElement.className')])
        ver(onde + 'sem erros', not x.erros, x.erros); x.c.close()


with sync_playwright() as p:
    b = p.chromium.launch()
    for q in QUAIS: globals()[q](b)
    b.close()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
