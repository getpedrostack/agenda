# As conversas por voz, no app de verdade: um navegador aberto numa tela de celular, com o microfone, a voz e o relógio de mentira
# (telefone.js imita o Chrome do Android: um bipe a cada abertura, o reconhecimento que fecha sozinho, o eco da própria voz, os
# eventos que chegam atrasados). Não é um microfone de verdade: o que só o celular prova está no fim de ASSISTENTE_DE_VOZ.md.
#
#   python testes/tela/conversas.py              todas, em 8 filas (uns 60 s)
#   python testes/tela/conversas.py "pausa"      só as que têm isto no nome
#
# Precisa de Python com Playwright (pip install playwright; playwright install chromium). Nada sai para a internet.
import json, os, re, subprocess, sys, traceback, urllib.parse
from datetime import date, timedelta
from pathlib import Path

AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent.parent
sys.stdout.reconfigure(encoding='utf-8')
FILTRO = next((a for a in sys.argv[1:] if not re.fullmatch(r'\d+/\d+', a)), '')
FILA = next((a for a in sys.argv[1:] if re.fullmatch(r'\d+/\d+', a)), None)
if not FILA:
    filas = [subprocess.Popen([sys.executable, __file__, f'{g}/8', FILTRO], stdout=subprocess.PIPE, encoding='utf-8') for g in range(1, 9)]
    saidas = [f.communicate()[0] for f in filas]; tudo = ''.join(saidas); caiu = any(f.returncode for f in filas)
    print(tudo + f"certas: {tudo.count('✓ ')} · erradas: {tudo.count('✗ ')}" + (' · uma fila caiu' if caiu else '')); sys.exit(1 if caiu or '✗ ' in tudo or '✓ ' not in tudo else 0)

from playwright.sync_api import sync_playwright
G, N = map(int, FILA.split('/')); TEL = (AQUI / 'telefone.js').read_text(encoding='utf-8')
MIME = {'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'webmanifest': 'application/manifest+json', 'svg': 'image/svg+xml'}


def servir(route):
    nome = urllib.parse.unquote(urllib.parse.urlparse(route.request.url).path[len('/agenda/'):]) or 'index.html'; f = RAIZ / nome
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(status=200, body=f.read_bytes(), content_type=MIME.get(nome.rsplit('.', 1)[-1], 'image/png'))


class Conversa:
    def __init__(s, p, L=412, A=915, tema='papel', agora='2026-12-23T10:00:00', tarefas=(), extra=None, voz='1', antes=''):
        s.b = NAV; s.c = s.b.new_context(viewport={'width': L, 'height': A}, device_scale_factor=2 if L < 800 else 1, service_workers='block', has_touch=L < 800, is_mobile=L < 800, locale='pt-BR')
        s.c.route('http://localhost:8765/**', servir); s.c.route(re.compile(r'^https?://(?!localhost)'), lambda r: r.abort()); s.c.add_init_script(antes + TEL)
        s.pg = s.c.new_page(); s.erros = []; s.pg.on('pageerror', lambda e: s.erros.append(str(e))); s.pg.clock.install(time=agora)
        s.pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        g = {'agenda.v1': json.dumps({'tarefas': list(tarefas)}), 'agenda.tema': tema}
        if voz is not None: g['agenda.vozAlta'] = g['agenda.vozDaConversa'] = voz
        g.update(extra or {}); s.pg.evaluate('(g) => { for (const [k, v] of Object.entries(g)) localStorage.setItem(k, v); }', g); s.pg.reload(wait_until='domcontentloaded'); s.pg.wait_for_timeout(150); s.n0 = len(list(tarefas)); s.toque = L < 800
    def anda(s, ms): s.pg.clock.run_for(ms); s.pg.wait_for_timeout(15)
    def js(s, x, *a): return s.pg.evaluate(x, *a)
    def tocar(s, sel, texto=None):
        l = s.pg.locator(sel, has_text=texto) if texto else s.pg.locator(sel); l = l.first; (l.tap if s.toque else l.click)()
    def abrir(s): s.tocar('#bt-falar'); s.anda(400)
    def diz(s, t, fecha=True): ok = s.js('([t, f]) => __tel.final(t, f)', [t, fecha]); return ok
    def salvos(s): return s.js("() => JSON.parse(localStorage.getItem('agenda.v1')).tarefas.filter((t) => t.criadoEm > 1700000000001).map((t) => ({ titulo: t.titulo, data: t.data, hora: t.hora, fim: t.fim || null, cat: t.cat, onde: t.onde || '', nota: t.nota || '', aviso: t.aviso === undefined ? null : t.aviso, ida: t.ida || null, folga: t.folga || null, serie: !!t.serie }))")
    def tela(s): return s.js("() => { const f = document.getElementById('fala'); return painel === f ? f.innerText.replace(/\\n+/g, ' | ').replace(/\\u00a0/g, ' ') : '(agenda)'; }") # as palavras: o espaço que não quebra a linha é conferido no ano.py
    def tel(s): return s.js("() => ({ bipes: __tel.bipes - EXTRA, ouvindo: __tel.ouvindo(), max: __tel.maxAbertos, falou: __tel.falou.slice() })".replace('EXTRA', str(getattr(s, 'extra', 0))))
    def fim(s): s.c.close()

    # fala como quem usa: espera o microfone abrir sozinho (sem tocar em nada), diz um pedaço, depois a frase inteira
    # e, dito um pedido, espera a pergunta (o microfone ainda fica aberto a pausa dos Ajustes). continua: a pessoa só parou para respirar
    def falar(s, t, fecha=True, espera=15000, parcial=True, continua=False):
        for _ in range(espera // 500):
            if s.tel()['ouvindo']: break
            s.anda(500)
        else: raise AssertionError('o microfone não abriu para “' + t + '” · tela: ' + s.tela()[:200])
        s.anda(150); w = t.split()
        if parcial and len(w) > 2: s.js('(t) => __tel.parcial(t)', ' '.join(w[:len(w) // 2])); s.anda(350)
        assert s.diz(t, fecha), 'não ouviu “' + t + '”'
        s.anda(400); s.pausas = getattr(s, 'pausas', 0) + (1 if continua else 0)
        for _ in range(0 if continua or not fecha else 14):
            if not s.js("() => typeof escuta !== 'undefined' && !!escuta && typeof conversa !== 'undefined' && conversa.etapa === 'pedido'"): break
            s.anda(500)
        # No pedido, o microfone que se fecha sozinho numa pausa abre de novo UMA vez, até completar a pausa dos Ajustes (queixa de 20/12: "numa pausa que eu
        # dou, ela já corta a escuta"). As cenas contam as aberturas DEPOIS do pedido, que é onde não pode haver nenhuma a mais.
        if not hasattr(s, 'extra') and fecha and not continua: s.extra = s.tel()['bipes'] - 1 - s.js("() => (typeof conversa !== 'undefined' && conversa.etapa !== 'pedido' && !!escuta ? 1 : 0)"); assert 0 <= s.extra <= 1 + getattr(s, 'pausas', 0), 'reabriu %d vezes no pedido' % s.extra


CENAS = []
def cena(nome, **o): return lambda f: CENAS.append((nome, f, o))
def quer(ok, oque): 
    if not ok: raise AssertionError(oque)
def acabou(c, n=1, fechada=True):
    c.anda(4000); b = c.tel()['bipes']; c.anda(12000); t = c.tel()
    quer(not t['ouvindo'], 'o microfone ficou aberto'); quer(t['bipes'] == b, 'o microfone abriu de novo depois do fim'); quer(t['max'] <= 1, 'dois microfones ao mesmo tempo')
    quer(len(c.salvos()) == n, 'salvos: %d em vez de %d: %s' % (len(c.salvos()), n, c.salvos()))
    if fechada: quer(c.tela() == '(agenda)', 'a folha não saiu: ' + c.tela()[:160])
def tem(c, i=0, **k):
    x = c.salvos()[i]
    for a, b in k.items(): quer((b in x[a]) if a in ('nota', 'onde') else x[a] == b, '%s: %r em vez de %r (%s)' % (a, x[a], b, x))
def na_tela(c, t): quer(t in c.tela(), 'na tela falta “' + t + '”: ' + c.tela()[:300])

@cena('A confirmação simples')
def _(c):
    c.abrir(); c.falar('Amanhã às duas da tarde preciso fazer três torras do Bourbon Amarelo.'); c.falar('Pode marcar.'); acabou(c); tem(c, titulo='Torrar Bourbon Amarelo', data='2026-12-24', hora='14:00', cat='torrefacao', nota='Três torras')
    quer(c.tel()['bipes'] == 2, 'bipes: %d' % c.tel()['bipes'])
@cena('A3 o lugar com o nome da categoria não se repete na agenda')
def _(c):
    c.abrir(); c.falar('Amanhã às duas da tarde eu preciso passar na torrefação para fazer três torras do Bourbon Amarelo.'); c.falar('Pode marcar.'); acabou(c); tem(c, titulo='Torrar Bourbon Amarelo', onde='Torrefação', cat='torrefacao')
    t = c.js("() => [...document.querySelectorAll('.task')].find((e) => /Torrar Bourbon/.test(e.textContent)).querySelector('.mt').textContent"); quer(t.count('Torrefação') == 1, 'na linha da agenda: ' + t)
@cena('B correção de horário')
def _(c):
    c.abrir(); c.falar('Quarta-feira tenho aula de sanfona às sete da noite.'); c.falar('Na verdade coloca oito da noite.'); c.falar('Isso mesmo.'); acabou(c); tem(c, titulo='Aula de sanfona', hora='20:00', cat='forro')
@cena('C incompleto')
def _(c):
    c.abrir(); c.falar('Marca uma consulta com o dentista.'); c.anda(3500); quer('Para qual dia?' in c.tel()['falou'], 'não perguntou o dia: %s' % c.tel()['falou'])
    c.falar('Sexta-feira.'); c.anda(2500); quer('Qual horário?' in c.tel()['falou'], 'não perguntou a hora'); c.falar('Às dez da manhã.'); c.falar('Pode.'); acabou(c); tem(c, titulo='Consulta com dentista', data='2026-12-25', hora='10:00', cat='saude')
@cena('D desiste')
def _(c):
    c.abrir(); c.falar('Marca uma reunião amanhã às nove.'); c.falar('Deixa pra lá.'); acabou(c, 0)
@cena('E voz, toque e fala repetida ao mesmo tempo')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); r = c.js('() => { window.__r = __tel.rec; return __tel.ouvindo(); }'); quer(r, 'o microfone não abriu')
    c.js("() => { __tel.final('pode marcar', false); __tel.repete(__r, 'pode marcar'); const b = [...document.querySelectorAll('#fala .fa-btn')][0]; b.click(); b.click(); __tel.repete(__r, 'pode marcar'); }")
    c.anda(500); c.js("() => __tel.repete(__r, 'pode marcar')"); acabou(c)
@cena('E2 dois toques em Marcar')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(2500); c.js("() => { const b = document.querySelector('#fala .fa-btn'); b.click(); b.click(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); }"); acabou(c, fechada=False)
@cena('E3 reabre e diz pode marcar de novo')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('pode marcar'); c.anda(5000); c.abrir(); c.falar('pode marcar'); c.anda(8000); quer(len(c.salvos()) == 1, 'criou outro: %s' % c.salvos()); quer('Pode marcar' not in str(c.salvos()), 'virou título')
@cena('E4 o final repetido, como no Android')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.', fecha=False); c.js("() => { const r = __tel.rec; __tel.repete(r, 'Torra do Bourbon Amarelo amanhã às duas da tarde.'); __tel.repete(r, 'Torra do Bourbon Amarelo amanhã às duas da tarde.'); }"); c.falar('pode marcar'); acabou(c); tem(c, titulo='Torra do Bourbon Amarelo', hora='14:00')
@cena('A2 pausa no meio do pedido: o resto entra no mesmo compromisso')
def _(c):
    c.abrir(); c.falar('Amanhã às duas da tarde eu preciso passar na torrefação', continua=True); c.anda(1200); c.falar('para fazer três torras daquele Bourbon Amarelo', parcial=False); c.falar('pode marcar'); acabou(c); tem(c, titulo='Torrar Bourbon Amarelo', data='2026-12-24', hora='14:00', cat='torrefacao')
@cena('F silêncio na resposta')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(60000); t = c.tel(); quer(not t['ouvindo'], 'microfone aberto'); quer(not c.salvos(), 'marcou sozinho'); quer(t['bipes'] <= 3, 'bipes: %d' % t['bipes']); na_tela(c, 'Não ouvi a resposta'); na_tela(c, 'Marcar')
    c.tocar('#fa-mic'); c.falar('pode marcar'); acabou(c)
@cena('F2 silêncio logo no começo')
def _(c):
    c.abrir(); c.anda(30000); quer(not c.tel()['ouvindo'] and c.tel()['bipes'] == 1, 'abriu de novo sozinho'); na_tela(c, 'Não ouvi nada')
@cena('G1 cai a rede na hora da resposta')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.js("() => { __tel.erroAoAbrir = 'network'; }"); c.anda(15000); quer(not c.salvos(), 'marcou'); na_tela(c, 'Sem internet'); na_tela(c, 'Marcar'); quer(c.tel()['bipes'] <= 2, 'ficou tentando: %d' % c.tel()['bipes'])
    c.tocar('#fala .fa-btn'); acabou(c, fechada=False)
@cena('G2 microfone sem permissão', antes="window.__semPermissao = true;")
def _(c):
    c.js("() => { __tel.erroAoAbrir = 'not-allowed'; }"); c.abrir(); c.anda(5000); na_tela(c, 'bloqueado'); quer(c.tel()['bipes'] == 1, 'ficou tentando')
@cena('G3 a escuta cai no meio da resposta')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); c.js("() => __tel.fecha('aborted')"); c.anda(12000); quer(not c.salvos(), 'marcou'); quer(not c.tel()['ouvindo'], 'reabriu sozinho'); na_tela(c, 'interrompida'); c.tocar('#fa-mic'); c.falar('confirma'); acabou(c)
@cena('G4 a página some enquanto ouve')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); quer(c.tel()['ouvindo'], 'não ouvia')
    c.js("() => { Object.defineProperty(document, 'hidden', { get: () => window.__some, configurable: true }); window.__some = true; document.dispatchEvent(new Event('visibilitychange')); }"); c.anda(3000); quer(not c.tel()['ouvindo'], 'ouvindo com a página escondida'); b = c.tel()['bipes']
    c.js("() => { window.__some = false; document.dispatchEvent(new Event('visibilitychange')); }"); c.anda(15000); quer(c.tel()['bipes'] == b, 'reabriu sozinho'); quer(not c.salvos(), 'marcou'); na_tela(c, 'Marcar'); c.tocar('#fa-mic'); c.falar('pode'); acabou(c)
@cena('G5 evento atrasado de um microfone velho')
def _(c):
    c.abrir(); c.js('() => { window.__velho = __tel.rec; }'); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); c.js("() => { __tel.repete(__velho, 'pode marcar'); const f = __velho.onend; f && f.call(__velho, {}); }"); c.anda(3000); quer(not c.salvos(), 'um evento velho marcou'); c.falar('pode'); acabou(c)
@cena('G6 a página some enquanto fala')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(300); quer(c.js("() => conversa.estado") == 'falando', 'não falava'); b = c.tel()['bipes']
    c.js("() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }"); c.anda(20000); quer(c.tel()['bipes'] == b and not c.tel()['ouvindo'], 'abriu com a página escondida'); quer(not c.salvos(), 'marcou')
@cena('G7 sem internet')
def _(c):
    c.js("() => Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true })"); c.abrir(); c.anda(2000); na_tela(c, 'Sem internet'); quer(c.tel()['bipes'] == 0, 'abriu')
@cena('G8 o microfone não abre')
def _(c):
    c.js("() => { SpeechRecognition.prototype.start = () => { throw new Error('ocupado'); }; }"); c.abrir(); c.anda(2000); na_tela(c, 'não me deixa ouvir'); quer(c.js("() => conversa.estado") == 'erro', c.js("() => conversa.estado"))
@cena('G9 o aviso do fim da voz não vem', tel={'semFimDaVoz': True})
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('pode marcar'); acabou(c)
@cena('G10 a voz trava no meio: ela é calada antes de o microfone abrir', tel={'vozPresa': True})
def _(c):
    c.js("() => { window.__juntos = 0; const s = SpeechRecognition.prototype.start; SpeechRecognition.prototype.start = function () { if (speechSynthesis.speaking) __juntos++; return s.call(this); }; }")
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('pode marcar', espera=30000); c.anda(9000); quer(len(c.salvos()) == 1, 'salvos: %s' % c.salvos()); quer(c.js('() => __juntos') == 0, 'o microfone abriu com a voz ainda falando')
@cena('H dois compromissos')
def _(c):
    c.abrir(); c.falar('Amanhã às nove tenho dentista e às quatro da tarde preciso entregar café para um cliente.'); na_tela(c, 'Marcar os 2'); c.falar('pode marcar os dois'); acabou(c, 2); tem(c, 0, titulo='Dentista', hora='09:00', cat='saude'); tem(c, 1, titulo='Entregar café para cliente', hora='16:00', cat='torrefacao')
@cena('H2 dois, e corrige um')
def _(c):
    c.abrir(); c.falar('Amanhã às nove tenho dentista e às quatro da tarde preciso entregar café para um cliente.'); c.falar('o dentista é às dez'); c.falar('pode'); acabou(c, 2); tem(c, 0, titulo='Dentista', hora='10:00'); tem(c, 1, hora='16:00')
@cena('H3 dois, e tira um pelo botão')
def _(c):
    c.abrir(); c.falar('Amanhã às nove tenho dentista e às quatro da tarde preciso entregar café para um cliente.'); c.anda(8000); c.tocar('#fala .fa-ck[aria-label="Tirar Dentista"]'); c.anda(500); quer(not c.tel()['ouvindo'], 'o toque não fechou o microfone'); na_tela(c, 'Entregar café para cliente'); c.tocar('#fala .fa-btn'); acabou(c, 1, False)
@cena('H4 dois, e um se repete')
def _(c):
    c.abrir(); c.falar('Amanhã às três da tarde tenho dentista e aula de sanfona toda quinta às sete da noite.'); c.falar('pode marcar'); c.anda(5000); s = c.salvos(); quer(len([x for x in s if x['titulo'] == 'Dentista' and x['hora'] == '15:00' and not x['serie']]) == 1, 'o dentista: %s' % s[:2]); a = [x for x in s if x['titulo'] == 'Aula de sanfona']; quer(len(a) > 5 and all(x['serie'] and x['hora'] == '19:00' for x in a), 'a aula: %d' % len(a)); quer(len(s) == len(a) + 1, 'sobrou'); acabou(c, len(s))
@cena('H5 dois, e um sem dia')
def _(c):
    c.abrir(); c.falar('Dentista amanhã às nove e levar o carro na oficina, ainda não sei o dia.'); c.anda(5000); na_tela(c, 'Levar carro à oficina'); na_tela(c, 'sem data?'); c.falar('pode ser'); c.falar('pode marcar'); c.anda(5000); quer(c.js("() => dadosListas.listas.some((l) => l.itens.some((i) => /^Levar carro/.test(i.texto)))"), 'não pôs na lista: ' + c.tela()[:200]); acabou(c, 1); tem(c, titulo='Dentista', data='2026-12-24', hora='09:00')
@cena('H6 três coisas no mesmo dia')
def _(c):
    c.abrir(); c.falar('Amanhã preciso pagar o boleto da luz, ligar para o fornecedor e buscar as embalagens.'); c.falar('pode marcar'); acabou(c, 3); quer([x['titulo'] for x in c.salvos()] == ['Pagar boleto da luz', 'Ligar para fornecedor', 'Buscar embalagens'], c.salvos()); quer(all(x['data'] == '2026-12-24' for x in c.salvos()), c.salvos())
@cena('I o microfone ouve a própria pergunta', tel={'eco': 'posso marcar'})
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(12000); quer(not c.salvos(), 'o eco marcou'); quer('Posso' not in c.tela().replace('Posso marcar?', ''), c.tela()); c.js('() => { __tel.eco = false; }'); c.falar('pode marcar'); acabou(c)
@cena('I2 eco colado na resposta')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('posso marcar pode marcar'); acabou(c)
@cena('J com a voz desligada', voz='0')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(800); quer(c.tel()['ouvindo'], 'o microfone não abriu para a resposta'); c.falar('pode marcar'); acabou(c); quer(not c.tel()['falou'], 'falou')
@cena('K pode marcar, mas muda')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('Pode marcar, mas coloca às quatro.'); c.anda(6000); quer(not c.salvos(), 'marcou sem mostrar a correção'); quer('às 16 horas. Posso marcar?' in c.tel()['falou'][-1], c.tel()['falou'][-1]); c.falar('Isso.'); acabou(c); tem(c, hora='16:00')
@cena('L não, e depois o que muda')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('Não.'); c.anda(2500); quer(c.tel()['falou'][-1] == 'O que eu mudo?', c.tel()['falou'][-1]); c.falar('Coloca para sexta.'); c.falar('Agora pode.'); acabou(c); tem(c, data='2026-12-25', hora='14:00')
@cena('L2 não, coloca para sábado')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('Não, coloca para sábado.'); c.falar('Perfeito.'); acabou(c); tem(c, data='2026-12-26', hora='14:00')
@cena('M escrito', voz=None)
def _(c):
    c.tocar('#bt-escrever'); c.anda(300); c.pg.fill('#fa-q', 'torra do Bourbon Amarelo amanhã às duas da tarde'); c.tocar('#fa-mic'); c.anda(500); na_tela(c, 'Torra do Bourbon Amarelo'); quer(c.tel()['bipes'] == 0 and not c.tel()['falou'], 'falou ou abriu o microfone'); c.pg.fill('#fa-q', 'coloca às quatro'); c.pg.press('#fa-q', 'Enter'); c.anda(300); na_tela(c, '16:00'); c.pg.fill('#fa-q', 'pode marcar'); c.pg.press('#fa-q', 'Enter'); c.anda(500); na_tela(c, 'Marquei'); quer(c.tel()['bipes'] == 0, 'abriu o microfone'); acabou(c, fechada=False); tem(c, hora='16:00')
@cena('N toca no microfone enquanto ele ainda fala')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(700); quer(c.js("() => conversa.estado") == 'falando', 'não falava'); c.tocar('#fa-mic'); c.anda(500); quer(c.tel()['ouvindo'], 'não abriu já'); quer(not c.js('() => speechSynthesis.speaking'), 'continuou falando por cima'); c.falar('pode marcar'); acabou(c); quer(c.tel()['bipes'] == 2, 'bipes %d' % c.tel()['bipes'])
@cena('N2 escreve enquanto ele fala')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(700); c.tocar('#fa-vez'); c.anda(6000); quer(not c.tel()['ouvindo'], 'abriu o microfone'); quer(c.js("() => document.activeElement.id") == 'fa-q', 'sem o cursor no campo'); c.pg.fill('#fa-q', 'pode marcar'); c.pg.press('#fa-q', 'Enter'); acabou(c, fechada=False)
@cena('N3 pedido novo depois de marcar, sem fechar a folha')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('pode marcar'); c.anda(600); c.tocar('#fa-mic'); c.falar('Sexta às dez da manhã tenho dentista.'); c.falar('isso'); acabou(c, 2); tem(c, 1, titulo='Dentista', hora='10:00', data='2026-12-25')
@cena('N4 aos pedaços: que dia, que hora, tudo de uma vez')
def _(c):
    c.abrir(); c.falar('Marca um corte de cabelo.'); c.falar('Pode ser no sábado às nove da manhã, lá no Zito.'); c.falar('Isso aí, pode marcar.'); acabou(c); tem(c, titulo='Corte de cabelo', data='2026-12-26', hora='09:00', cat='pessoal')
@cena('O toca na categoria enquanto ouve')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); quer(c.tel()['ouvindo'], 'não ouvia'); c.tocar('#fala .fi-cat .bt-texto', 'Trocar'); c.tocar('#fala .chip.cat', 'Pessoal'); c.anda(6000); quer(not c.tel()['ouvindo'], 'o microfone ficou aberto'); c.tocar('#fala .fa-btn'); acabou(c, fechada=False); tem(c, cat='pessoal')
# v50: a categoria de que ele tem certeza é uma linha, e as outras só vêm com "Trocar" (por isso a cena de cima toca nele antes); a que é só palpite já vem com as opções abertas
@cena('O2 a categoria certa é uma linha, e “Trocar” só mostra as outras')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000)
    quer(c.js("() => [document.querySelectorAll('#fala .chip.cat').length, document.querySelector('#fala .fi-cat').innerText.replace(/\\s+/g, ' ')]") == [0, 'Torrefação Trocar'], 'a linha: %s' % c.js("() => document.querySelector('#fala .fa-conf').innerText"))
    c.tocar('#fala .fi-cat .bt-texto'); c.anda(300)
    quer(c.js("() => [document.querySelectorAll('#fala .chip.cat').length === estado.cats.length, document.querySelector('#fala .chip.cat[aria-pressed=\"true\"]').innerText.trim(), document.activeElement.innerText.trim()]") == [True, 'Torrefação', 'Torrefação'], 'as opções: %s' % c.tela()[:200])
    quer(c.salvos() == [], 'marcou sem o sim'); c.tocar('#fala .fa-btn'); acabou(c, fechada=False); tem(c, cat='torrefacao')
@cena('O3 a categoria que é só palpite já vem com as opções abertas')
def _(c):
    c.abrir(); c.falar('Falar com o Ivo amanhã às dez da manhã.'); c.anda(9000)
    quer(c.js("() => [document.querySelectorAll('#fala .chip.cat').length === estado.cats.length, !document.querySelector('#fala .fi-cat')]") == [True, True], 'as opções não vieram abertas: %s' % c.tela()[:200])
    quer(any('Pessoal' in t for t in c.tel()['falou']), 'o palpite não foi dito: %s' % c.tel()['falou'])
@cena('P apagar uma lista falando', extra={'agenda.listas': json.dumps({'v': 1, 'listas': [{'id': 'l1', 'nome': 'Feira', 'itens': [{'id': 'i1', 'texto': 'Arroz', 'feito': False}], 'criadaEm': 1, 'mudadaEm': 1}]})})
def _(c):
    c.abrir(); c.falar('apaga a lista da feira'); c.anda(4000); na_tela(c, 'Apagar a lista'); c.falar('pode apagar'); c.anda(6000); quer(c.js("() => dadosListas.listas.filter((l) => l.nome === 'Feira').length") == 0, 'não apagou'); acabou(c, 0)
@cena('Q pergunta da agenda no meio', tarefas=[{'id': 'x1', 'titulo': 'Reunião', 'data': '2026-12-25', 'hora': '09:00', 'cat': 'pessoal', 'nota': '', 'fotos': [], 'feito': False, 'criadoEm': 1700000000000}])
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('O que eu tenho na sexta?'); c.anda(500); na_tela(c, 'Reunião'); na_tela(c, 'Torra do Bourbon Amarelo'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Torra do Bourbon Amarelo')
def feita(i, titulo, data, hora=None, feito=False, **x): return dict({'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': 'pessoal', 'nota': '', 'fotos': [], 'feito': feito, 'criadoEm': 1700000000000}, **x)
LUZ = [feita('luz', 'Pagar conta de luz', '2026-12-20'), feita('show', 'Show no Clube do Sol', '2026-12-31', '22:00'), feita('ens', 'Ensaio com o trio', '2026-12-22', '19:00', True)]
@cena('V1 pergunta não marca: já paguei a conta de luz?', tarefas=LUZ)
def _(c):
    c.abrir(); c.falar('já paguei a conta de luz?'); c.anda(3000); na_tela(c, 'Ainda não: está em aberto.'); quer('Ainda não: Pagar conta de luz está em aberto.' in c.tel()['falou'], 'falou: %s' % c.tel()['falou'])
    quer(not c.js("() => estado.tarefas.find((t) => t.id === 'luz').feito"), 'a pergunta marcou como feita'); c.tocar('#fala .fa-acoes .chip', 'Já fiz'); c.anda(600); quer(c.js("() => estado.tarefas.find((t) => t.id === 'luz').feito"), 'o botão não marcou'); acabou(c, 0, fechada=False)
@cena('V2 pergunta sobre o que falta, no meio da confirmação', tarefas=LUZ)
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('quanto falta pro show?'); c.anda(500); na_tela(c, 'Faltam 8 dias.'); na_tela(c, 'Torra do Bourbon Amarelo'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Torra do Bourbon Amarelo', data='2026-12-24', hora='14:00')
@cena('V5 estou livre, no meio da confirmação: mostra os horários', tarefas=LUZ)
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('estou livre na sexta?'); c.anda(500); na_tela(c, '08:00 às 20:00'); quer(c.js("() => [...document.querySelectorAll('#fala .fa-livres button')].every((b) => b.disabled)"), 'o horário livre abriria outro formulário'); c.falar('pode marcar'); acabou(c)
DIA = [feita('ac', 'Academia', '2026-12-24', '07:00', fim='08:00', cat='saude'), feita('re', 'Reunião com fornecedor', '2026-12-24', '15:00', fim='16:00'), feita('en', 'Ensaio do trio', '2026-12-24', '19:30', fim='20:30'), feita('co', 'Consulta com a dentista', '2026-12-28', '14:00', fim='15:00', cat='saude', ida=40)]
def segue(c, t): c.anda(4500); quer(not c.tel()['ouvindo'], 'ficou ouvindo depois da resposta'); c.tocar('#fa-mic'); c.falar(t) # cada pergunta nova começa com um toque: o microfone não abre sozinho depois de uma resposta
@cena('X1 a conversa continua: o dia, depois das quinze, coloca, pode marcar', tarefas=DIA)
def _(c):
    c.abrir(); c.falar('o que eu tenho amanhã'); c.anda(500); na_tela(c, 'Amanhã: 3 compromissos'); segue(c, 'e depois das quinze'); c.anda(500); na_tela(c, 'Amanhã, depois das 15:00: 2 compromissos')
    segue(c, 'então coloca uma hora de estudo de sanfona às quatro'); c.anda(500); quer(not c.salvos(), 'marcou sem o sim'); na_tela(c, 'Estudo de sanfona'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Estudo de sanfona', data='2026-12-24', hora='16:00', fim='17:00')
@cena('X2 a conversa continua: muda ela, e só depois do sim', tarefas=DIA)
def _(c):
    onde = "() => (({ data, hora }) => data + ' ' + hora)(estado.tarefas.find((t) => t.id === 'co'))"
    c.abrir(); c.falar('quando é minha próxima consulta'); c.anda(500); na_tela(c, 'Consulta com a dentista'); segue(c, 'e que horas eu tenho que sair'); c.anda(500); na_tela(c, 'Sair às 13:20')
    segue(c, 'muda ela pras quatro'); c.anda(500); na_tela(c, 'Passar Consulta com a dentista'); quer(c.js(onde) == '2026-12-28 14:00', 'mudou sem o sim'); c.falar('pode passar'); c.anda(5000); quer(c.js(onde) == '2026-12-28 16:00', 'não mudou: ' + c.js(onde)); acabou(c, 0)
@cena('X3 a conversa continua: cabe um treino, então marca às cinco', tarefas=DIA)
def _(c):
    c.abrir(); c.falar('dá pra encaixar uma hora de treino amanhã'); c.anda(500); na_tela(c, 'Cabe: amanhã'); segue(c, 'então marca às cinco'); c.anda(500); quer(not c.salvos(), 'marcou sem o sim'); na_tela(c, 'Treino'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Treino', data='2026-12-24', hora='17:00', fim='18:00')
@cena('X4 a conversa continua só três minutos', tarefas=DIA)
def _(c):
    c.abrir(); c.falar('o que eu tenho amanhã'); c.anda(4 * 60000); c.tocar('#fa-mic'); c.falar('marca dentista às duas da tarde'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Dentista', data='2026-12-23', hora='14:00')
@cena('V3 não sabe responder: diz isso, e marca só com o toque')
def _(c):
    c.abrir(); c.falar('quem ganhou o jogo de ontem'); c.anda(5000); na_tela(c, 'Isso eu não sei responder. Não marquei nada.'); quer(not c.tel()['ouvindo'] and not c.salvos(), 'marcou, ou ficou ouvindo'); c.tocar('#fala .fa-acoes .chip', 'Marcar assim mesmo'); c.anda(2500); na_tela(c, 'Para qual dia?'); quer(not c.salvos(), 'marcou sem perguntar')
@cena('V4 o que fiz ontem: o círculo desmarca e volta', tarefas=LUZ)
def _(c):
    feito = "() => estado.tarefas.find((t) => t.id === 'ens').feito"
    c.abrir(); c.falar('o que eu fiz ontem?'); c.anda(3000); na_tela(c, 'Ontem: 1 compromisso, feito'); quer(c.js("() => [...document.querySelectorAll('#fala .fa-ck')].length") == 1, 'falta o círculo de feito')
    c.tocar('#fala .fa-ck'); c.anda(600); quer(not c.js(feito), 'não desmarcou'); na_tela(c, 'ainda em aberto'); quer(c.js("() => document.activeElement.classList.contains('fa-ck')"), 'o foco saiu do círculo'); c.tocar('#fala .fa-ck'); c.anda(600); quer(c.js(feito), 'não marcou de novo'); acabou(c, 0, fechada=False)
# v38: os quatro tempos em volta de um compromisso (o caminho, a folga, a duração e o aviso) ficam à vista antes do sim, e só entram com ele
@cena('X5 o caminho dito: à vista antes do sim, e fora do título')
def _(c):
    c.abrir(); c.falar('Marca uma consulta com o dermatologista amanhã às dez da manhã. São quarenta minutos até lá.'); c.anda(500); quer(not c.salvos(), 'marcou sem o sim'); na_tela(c, 'Consulta com dermatologista'); na_tela(c, 'Sair às 09:20'); na_tela(c, '40 min até lá')
    c.anda(6000); quer('sair às 9:20' in c.tel()['falou'][-1], c.tel()['falou'][-1]); c.falar('pode marcar'); acabou(c); tem(c, titulo='Consulta com dermatologista', data='2026-12-24', hora='10:00', ida=40, cat='saude')
@cena('X6 caminho, folga e aviso, um de cada vez')
def _(c):
    c.abrir(); c.falar('Tenho um jantar às dezenove horas, levo quarenta minutos para chegar e quero chegar dez minutos antes.'); c.anda(500); na_tela(c, 'Sair às 18:10'); na_tela(c, '10 min de folga'); c.falar('e me avisa quinze minutos antes de sair'); c.anda(500); quer(not c.salvos(), 'marcou sem o sim'); na_tela(c, '17:55')
    c.falar('na verdade são cinquenta minutos até lá'); c.anda(500); na_tela(c, 'Sair às 18:00'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Jantar', hora='19:00', ida=60, folga=10, aviso=15)
@cena('X7 que horas eu saio? não sei; levo meia hora: entra no que já está marcado, com o sim', tarefas=DIA)
def _(c):
    ida = "() => { const t = estado.tarefas.find((t) => t.id === 're'); return [t.ida || 0, estado.tarefas.length]; }"
    c.abrir(); c.falar('que horas eu tenho que sair pra reunião com o fornecedor'); c.anda(500); na_tela(c, 'Não sei quanto tempo leva até lá.'); segue(c, 'levo meia hora'); c.anda(500); na_tela(c, 'Sair às 14:30'); quer(c.js(ida) == [0, 4], 'gravou sem o sim')
    c.falar('não, são vinte minutos'); c.anda(500); na_tela(c, 'Sair às 14:40'); quer(c.js(ida) == [0, 4], 'gravou sem o sim')
    c.falar('quero chegar cinco minutos antes'); c.anda(500); na_tela(c, 'Sair às 14:35'); c.falar('pode anotar'); c.anda(5000); quer(c.js(ida) == [25, 4], 'não gravou: %s' % c.js(ida))
    c.anda(3000); c.pg.keyboard.press('Control+z'); c.anda(500); quer(c.js(ida) == [0, 4], 'o Ctrl+Z não desfez: %s' % c.js(ida))
@cena('X8 outro compromisso, com um na mesa: entram os dois, e o primeiro fica como estava')
def _(c):
    c.abrir(); c.falar('Marca um jantar hoje às oito e meia da noite.'); c.anda(500); c.falar('marca reunião com o fornecedor sexta às dez da manhã, levo vinte minutos'); c.anda(500); quer(not c.salvos(), 'marcou sem o sim'); na_tela(c, 'Jantar'); na_tela(c, 'Reunião com fornecedor')
    c.falar('pode marcar os dois'); acabou(c, 2); tem(c, 0, titulo='Jantar', data='2026-12-23', hora='20:30', ida=None); tem(c, 1, titulo='Reunião com fornecedor', data='2026-12-25', hora='10:00', ida=20)
@cena('X9 me avisa uma hora antes: muda o aviso do que já está marcado, com o sim, e o Ctrl+Z devolve', tarefas=DIA)
def _(c):
    av = "() => { const t = estado.tarefas.find((t) => t.id === 're'); return [t.aviso === undefined ? null : t.aviso, estado.tarefas.length]; }"
    c.abrir(); c.falar('me avisa uma hora antes da reunião com o fornecedor'); c.anda(500); na_tela(c, 'Avisar amanhã, às 14:00, de Reunião com fornecedor?'); quer(c.js(av) == [None, 4], 'gravou sem o sim: %s' % c.js(av))
    c.falar('não, duas horas antes'); c.anda(500); na_tela(c, 'Avisar amanhã, às 13:00'); quer(c.js(av) == [None, 4], 'gravou sem o sim'); c.falar('pode anotar'); c.anda(5000); quer(c.js(av) == [120, 4], 'não gravou: %s' % c.js(av))
    c.anda(3000); c.pg.keyboard.press('Control+z'); c.anda(500); quer(c.js(av) == [None, 4], 'o Ctrl+Z não desfez: %s' % c.js(av))
@cena('X10 cancelaram a reunião: pergunta se desmarca, e não marca a notícia', tarefas=DIA)
def _(c):
    quantos = "() => estado.tarefas.filter((t) => !t.apagadoEm).map((t) => t.id).join()"
    c.abrir(); antes = c.js(quantos); c.falar('cancelaram a reunião com o fornecedor'); c.anda(3000); na_tela(c, 'Desmarcar Reunião com fornecedor, amanhã, das 15:00 às 16:00?'); quer(c.js(quantos) == antes, 'mudou sem o sim')
    c.falar('pode'); c.anda(6000); quer(c.js(quantos) == ','.join(x for x in antes.split(',') if x != 're'), 'ficou: ' + c.js(quantos))
# v42: o resto da ficha de um compromisso que já está marcado (lugar, duração, anotação), falando. Nada muda sem o sim, e tudo volta com o Ctrl+Z
def do(i, *k): return "() => { const t = estado.tarefas.find((t) => t.id === '" + i + "'); return [" + ', '.join('t.%s === undefined || t.%s === null ? "" : t.%s' % (x, x, x) for x in k) + ", estado.tarefas.length]; }"
@cena('X11 muda o lugar, corrige, e o Ctrl+Z devolve', tarefas=DIA)
def _(c):
    v = do('re', 'onde', 'hora', 'fim')
    c.abrir(); c.falar('muda o lugar da reunião com o fornecedor para a cafeteria do centro'); c.anda(500); na_tela(c, 'Anotar o lugar de Reunião com fornecedor: Cafeteria do centro?'); quer(c.js(v) == ['', '15:00', '16:00', 4], 'gravou sem o sim: %s' % c.js(v))
    c.falar('não, é na sala 306'); c.anda(500); na_tela(c, 'Sala 306?'); quer(c.js(v) == ['', '15:00', '16:00', 4], 'gravou sem o sim'); c.falar('pode anotar'); c.anda(5000); quer(c.js(v) == ['Sala 306', '15:00', '16:00', 4], 'não gravou: %s' % c.js(v))
    c.anda(3000); c.pg.keyboard.press('Control+z'); c.anda(500); quer(c.js(v) == ['', '15:00', '16:00', 4], 'o Ctrl+Z não desfez: %s' % c.js(v)); acabou(c, 0)
@cena('X12 a conversa continua: vai ser na casa verde', tarefas=DIA)
def _(c):
    v = do('en', 'onde', 'hora')
    c.abrir(); c.falar('quando é o ensaio'); c.anda(500); na_tela(c, 'Ensaio do trio'); segue(c, 'vai ser na casa verde'); c.anda(500); na_tela(c, 'Anotar o lugar de Ensaio do trio: Casa verde?'); quer(c.js(v) == ['', '19:30', 4], 'gravou sem o sim'); c.falar('isso'); c.anda(5000); quer(c.js(v) == ['Casa verde', '19:30', 4], c.js(v))
@cena('X13 a duração: diz a hora em que acaba, e a correção vale no lugar', tarefas=DIA)
def _(c):
    v = do('re', 'hora', 'fim')
    c.abrir(); c.falar('a reunião com o fornecedor vai durar duas horas'); c.anda(500); na_tela(c, 'Mudar a duração de Reunião com fornecedor para 2 h, das 15:00 às 17:00?'); c.falar('não, uma hora e meia'); c.anda(500); na_tela(c, 'para 1 h 30, das 15:00 às 16:30?'); na_tela(c, 'Amanhã. Acabava às 16:00.'); quer(c.js(v) == ['15:00', '16:00', 4], 'gravou sem o sim')
    c.falar('pode'); c.anda(5000); quer(c.js(v) == ['15:00', '16:30', 4], c.js(v))
@cena('X14 a anotação: a de agora entra depois da que já havia', tarefas=DIA)
def _(c):
    v = do('en', 'nota')
    c.abrir(); c.falar('anota no ensaio que é pra levar a zabumba'); c.anda(500); na_tela(c, 'Anotar em Ensaio do trio: “Levar a zabumba”?'); quer(c.js(v) == ['', 4], 'gravou sem o sim'); c.falar('pode anotar'); c.anda(5000); quer(c.js(v) == ['Levar a zabumba', 4], c.js(v))
    c.abrir(); c.falar('anota no ensaio que o Zeca vai atrasar'); c.falar('sim'); c.anda(5000); quer(c.js(v) == ['Levar a zabumba\nO Zeca vai atrasar', 4], c.js(v))
    c.abrir(); c.falar('apaga a anotação do ensaio'); c.anda(500); na_tela(c, 'Apagar a anotação de Ensaio do trio?'); na_tela(c, 'Era: “Levar a zabumba O Zeca vai atrasar”.'); c.falar('pode apagar'); c.anda(5000); quer(c.js(v) == ['', 4], c.js(v))
@cena('X15 dia, hora e lugar de uma vez', tarefas=DIA)
def _(c):
    v = do('en', 'data', 'hora', 'fim', 'onde')
    c.abrir(); c.falar('muda o ensaio para sábado às seis da tarde na casa verde'); c.anda(500); na_tela(c, 'Mudar Ensaio do trio: sábado, 26 de dezembro, das 18:00 às 19:00, em Casa verde?'); quer(c.js(v) == ['2026-12-24', '19:30', '20:30', '', 4], 'gravou sem o sim'); c.falar('pode mudar'); c.anda(5000); quer(c.js(v) == ['2026-12-26', '18:00', '19:00', 'Casa verde', 4], c.js(v))
@cena('X16 falta o valor: pergunta, e só depois confirma', tarefas=DIA)
def _(c):
    v = do('co', 'onde', 'ida')
    c.abrir(); c.falar('muda o lugar da consulta com a dentista'); c.anda(500); na_tela(c, 'Onde vai ser Consulta com a dentista?'); c.falar('na clínica nova'); c.anda(500); na_tela(c, 'Anotar o lugar de Consulta com a dentista: Clínica nova?'); na_tela(c, 'O caminho continua: 40 min até lá.'); quer(c.js(v) == ['', 40, 4], 'gravou sem o sim')
    c.falar('isso mesmo'); c.anda(5000); quer(c.js(v) == ['Clínica nova', 40, 4], c.js(v))
@cena('X17 não, para não mudar nada', tarefas=DIA)
def _(c):
    v = do('re', 'fim', 'nota', 'onde')
    c.abrir(); c.falar('aumenta a reunião com o fornecedor em meia hora'); c.anda(500); na_tela(c, 'para 1 h 30, das 15:00 às 16:30?'); c.falar('deixa pra lá'); c.anda(5000); quer(c.js(v) == ['16:00', '', '', 4], c.js(v)); acabou(c, 0)
@cena('X18 a duração que passa por cima do próximo é dita antes do sim', tarefas=DIA)
def _(c):
    v = do('re', 'fim')
    c.abrir(); c.falar('estica a reunião com o fornecedor até as oito da noite'); c.anda(500); na_tela(c, 'Ensaio do trio'); na_tela(c, 'para 5 h, das 15:00 às 20:00?'); na_tela(c, 'Mudar assim mesmo'); c.anda(6000); quer('Ensaio do trio' in c.tel()['falou'][-1], c.tel()['falou'][-1]); quer(c.js(v) == ['16:00', 4], 'gravou sem o sim'); c.falar('pode mudar assim mesmo'); c.anda(5000); quer(c.js(v) == ['20:00', 4], c.js(v))
AULAS = [feita('s%d' % i, 'Aula de sanfona', d, '19:00', fim='20:00', cat='forro', serie={'id': 'S1', 'ate': '2027-01-07', 'indice': i, 'regra': {'freq': 'semana', 'intervalo': 1, 'dias': [4], 'inicio': '2026-12-24', 'fim': {'tipo': 'data', 'data': '2027-01-07'}}}) for i, d in enumerate(['2026-12-24', '2026-12-31', '2027-01-07'])]
@cena('X19 numa repetição, muda só o de que se fala', tarefas=AULAS)
def _(c):
    v = "() => estado.tarefas.map((t) => (t.onde || '-') + (t.serie && t.serie.solta ? ' solta' : '')).join()"
    c.abrir(); c.falar('muda o lugar da próxima aula de sanfona para a casa do Zeca'); c.anda(500); na_tela(c, 'Casa do Zeca?'); na_tela(c, 'Muda só este, não os outros da repetição.'); c.falar('pode'); c.anda(5000); quer(c.js(v) == 'Casa do Zeca solta,-,-', c.js(v)); c.anda(3000); c.pg.keyboard.press('Control+z'); c.anda(500); quer(c.js(v) == '-,-,-', c.js(v))
@cena('X20 é outra coisa: a suposição tem saída, pelo botão e pela voz', tarefas=DIA)
def _(c):
    v = do('en', 'onde', 'hora')
    for voz in (False, True):
        c.abrir(); c.falar('o ensaio vai ser na casa verde'); c.anda(500); na_tela(c, 'Anotar o lugar de Ensaio do trio: Casa verde?'); na_tela(c, 'É outra coisa')
        if voz: c.falar('não, é outra coisa')
        else: c.tocar('#fala button', 'É outra coisa')
        c.anda(3000); na_tela(c, 'Para qual dia'); quer('Anotar o lugar' not in c.tela(), c.tela()[:200]); quer(c.js(v) == ['', '19:30', 4], 'mexeu no que existia: %s' % c.js(v))
        if voz: c.falar('deixa pra lá')
        else: c.tocar('#fala button', 'Cancelar')
        c.anda(4000)
    quer(c.js(v) == ['', '19:30', 4], c.js(v))
@cena('X21 perguntado onde, não sei não é um lugar', tarefas=DIA)
def _(c):
    v = do('co', 'onde', 'ida')
    c.abrir(); c.falar('muda o lugar da consulta com a dentista'); c.anda(500); na_tela(c, 'Onde vai ser Consulta com a dentista?'); c.falar('não sei ainda'); c.anda(3000); quer(c.js(v) == ['', 40, 4], c.js(v)); quer('não mudei nada' in c.tel()['falou'][-1], c.tel()['falou'][-1])
@cena('X22 o não da anotação fica na anotação', tarefas=DIA)
def _(c):
    v = do('co', 'nota')
    c.abrir(); c.falar('coloca uma observação na consulta com a dentista'); c.anda(500); na_tela(c, 'O que eu anoto em Consulta com a dentista?'); c.falar('não comer nada depois das dez'); c.anda(500); na_tela(c, '“Não comer nada depois das dez”?'); c.falar('pode anotar'); c.anda(5000); quer(c.js(v) == ['Não comer nada depois das dez', 4], c.js(v))
DENT = [{'id': 'd1', 'titulo': 'Dentista', 'data': '2026-12-24', 'hora': '09:00', 'cat': 'saude', 'nota': '', 'fotos': [], 'feito': False, 'criadoEm': 1700000000000}, {'id': 'd2', 'titulo': 'Dentista', 'data': '2026-12-25', 'hora': '10:00', 'cat': 'saude', 'nota': '', 'fotos': [], 'feito': False, 'criadoEm': 1700000000000}]
@cena('R qual deles, e desmarca', tarefas=DENT)
def _(c):
    c.abrir(); c.falar('desmarca o dentista'); c.anda(6000); na_tela(c, 'Qual deles'); na_tela(c, 'Dentista · sex 25 '); c.falar('o de sexta'); c.anda(3000); na_tela(c, 'Desmarcar Dentista'); c.falar('pode'); c.anda(6000); ids = c.js("() => estado.tarefas.map((t) => t.id).join()"); quer(ids == 'd1', 'ficou: ' + ids); acabou(c, 0)
@cena('R2 muda o destino de um remarcado', tarefas=DENT[:1])
def _(c):
    c.abrir(); c.falar('passa o dentista para sexta'); c.anda(3000); na_tela(c, 'Passar Dentista'); c.falar('não, para sábado às onze'); c.anda(3000); na_tela(c, 'às 11:00'); c.falar('sim'); c.anda(6000); d = c.js("() => { const t = estado.tarefas.find((x) => x.id === 'd1'); return t.data + ' ' + t.hora; }"); quer(d == '2026-12-26 11:00', d); acabou(c, 0)
@cena('R4 mudar para sexta conta a partir do compromisso, e a correção também', tarefas=[dict(DENT[0], titulo='Consulta', data='2027-01-05', hora='09:30'), dict(DENT[1], titulo='Reunião', data='2026-12-28', hora='14:00')])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('passa a consulta para sexta'); c.anda(3000); na_tela(c, 'para sexta, 8 de janeiro'); c.falar('não, quinta'); c.anda(3000); na_tela(c, 'para quinta, 7 de janeiro'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2027-01-07 09:30,2026-12-28 14:00', c.js(v))
    c.abrir(); c.falar('muda a consulta'); c.anda(3000); na_tela(c, 'Para quando passo Consulta?'); c.falar('segunda às dez'); c.anda(3000); na_tela(c, 'para segunda, 11 de janeiro'); c.falar('pode'); c.anda(6000)
    c.abrir(); c.falar('adia a reunião para sexta'); c.anda(3000); na_tela(c, 'para sexta, 1 de janeiro'); c.falar('sim'); c.anda(6000); quer(c.js(v) == '2027-01-11 10:00,2027-01-01 14:00', c.js(v)); acabou(c, 0)
@cena('R5 passa para a parte do dia: só a hora é perguntada, e “às três” é da tarde', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('passa o dentista pra sexta à tarde'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Passo Dentista para sexta, 25 de dezembro, à tarde. A que horas?'), c.tel()['falou'][-1]); na_tela(c, 'Por enquanto: amanhã, às 09:00.'); quer(c.js(v) == '2026-12-24 09:00', 'mudou sem perguntar: ' + c.js(v))
    c.falar('às três'); c.anda(3000); na_tela(c, 'para sexta, 25 de dezembro, às 15:00?'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2026-12-25 15:00', c.js(v)); acabou(c, 0)
@cena('R6 mais tarde: um toque na hora livre passa, e Desfazer volta', tarefas=[DENT[0], dict(DENT[1], id='d3', titulo='Reunião', data='2026-12-24', hora='11:00', fim='12:00')])
def _(c):
    v = "() => estado.tarefas.filter((t) => t.id === 'd1').map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('dá pra jogar o dentista pra mais tarde?'); c.anda(3000); quer('A que horas?' in c.tel()['falou'][-1], c.tel()['falou'][-1]); b = c.js("() => [...document.querySelectorAll('#fala .fa-acoes button, #fala button')].map((x) => x.textContent.trim()).filter((x) => /^Às /.test(x))"); quer(len(b) and 'Às 11:00' not in b and 'Às 09:00' not in b, 'horas oferecidas: %s' % b)
    c.tocar('#fala button', b[0]); c.anda(2000); quer(c.js(v) == '2026-12-24 ' + b[0][3:], c.js(v)); quer(not c.tel()['ouvindo'], 'continua ouvindo depois do toque'); c.tocar('#fala button', 'Desfazer'); c.anda(1500); quer(c.js(v) == '2026-12-24 09:00', 'não desfez: ' + c.js(v))
@cena('R7 outro dia: pergunta quando; e quem desiste no meio não muda nada', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"; era = c.js(v)
    c.abrir(); c.falar('passa o dentista pra outro dia'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Para quando passo Dentista?'), c.tel()['falou'][-1]); c.falar('sexta à tarde'); c.anda(3000); quer('A que horas?' in c.tel()['falou'][-1], c.tel()['falou'][-1]); c.falar('deixa assim'); c.anda(3000); quer('não mudei nada' in c.tel()['falou'][-1], c.tel()['falou'][-1]); quer(c.js(v) == era, c.js(v)); c.anda(3000)
    for diz in ('não sei', 'deixa pra depois', 'não'): c.abrir(); c.falar('muda o dentista'); c.anda(3000); na_tela(c, 'Para quando'); c.falar(diz); c.anda(3000); quer('não mudei nada' in c.tel()['falou'][-1], diz + ': ' + c.tel()['falou'][-1]); quer(c.js(v) == era, diz + ': ' + c.js(v)); c.anda(3000)
@cena('R8 para janeiro: pergunta o dia de janeiro, e a hora fica', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('adia o dentista pra janeiro'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Para qual dia de janeiro passo Dentista?'), c.tel()['falou'][-1]); c.falar('dia quinze'); c.anda(3000); na_tela(c, 'para sexta, 15 de janeiro'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2027-01-15 09:00', c.js(v)); acabou(c, 0)
@cena('R9 uma hora mais tarde: conta do compromisso, e “não, meia hora” também', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('passa o dentista pra uma hora mais tarde'); c.anda(3000); na_tela(c, 'para amanhã, às 10:00?'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2026-12-24 10:00', c.js(v))
    c.abrir(); c.falar('passa o dentista pra outro dia'); c.anda(3000); c.falar('no dia seguinte'); c.anda(3000); na_tela(c, 'para sexta, 25 de dezembro, às 10:00?'); c.falar('isso'); c.anda(6000); quer(c.js(v) == '2026-12-25 10:00', c.js(v)); acabou(c, 0)
OITO = [dict(DENT[0], id='o%d' % k, titulo=n, data='2026-12-%02d' % (24 + k)) for k, n in enumerate(['Dentista', 'Feira', 'Oficina', 'Costureira', 'Mercado', 'Banco', 'Fisioterapia'])]
@cena('R10 “passa pra segunda”, sem dizer qual: pergunta; vale o nome mostrado e o que não coube na lista', tarefas=OITO)
def _(c):
    v = "(id) => estado.tarefas.filter((t) => t.id === id).map((t) => t.data + ' ' + t.hora).join()"; era = c.js("() => JSON.stringify(estado.tarefas.map((t) => [t.id, t.data, t.hora]))")
    c.abrir(); c.falar('surgiu um imprevisto, passa pra segunda'); c.anda(3000); quer(c.tel()['falou'][-1] == 'Qual compromisso passo para segunda?', c.tel()['falou'][-1]); quer(c.js("() => estado.tarefas.length") == 7, 'marcou um novo'); c.falar('o dentista'); c.anda(3000); na_tela(c, 'para segunda, 28 de dezembro, às 09:00?'); c.falar('não'); c.anda(6000); quer(c.js("() => JSON.stringify(estado.tarefas.map((t) => [t.id, t.data, t.hora]))") == era, 'mudou sem o sim')
    c.abrir(); c.falar('passa pra dia trinta e um de tarde'); c.anda(3000); quer(not c.js("() => document.querySelector('#fala').innerText.includes('Fisioterapia')"), 'era para não caber na lista'); c.falar('a fisioterapia'); c.anda(3000); na_tela(c, 'Passo Fisioterapia para quinta, 31 de dezembro, à tarde. A que horas?'); c.falar('às duas'); c.anda(3000); c.falar('pode'); c.anda(6000); quer(c.js(v, 'o6') == '2026-12-31 14:00', c.js(v, 'o6')); acabou(c, 0)
@cena('R11 “remarca”, e mais nada: pergunta qual, pergunta quando, e desistir não muda nada', tarefas=OITO)
def _(c):
    c.abrir(); c.falar('remarca'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Qual compromisso?'), c.tel()['falou'][-1]); c.falar('a feira'); c.anda(3000); na_tela(c, 'Para quando passo Feira?'); c.falar('deixa pra lá'); c.anda(6000); quer(c.js("() => estado.tarefas.map((t) => t.data + t.hora).join()") == ','.join(t['data'] + t['hora'] for t in OITO), 'mudou'); acabou(c, 0)
@cena('R12 o motivo e o pedido numa frase só; e o aviso de que muda só este da repetição já vem na pergunta da hora', tarefas=AULAS)
def _(c):
    v = "() => estado.tarefas.filter((t) => t.data < '2027').map((t) => t.data + ' ' + t.hora).sort().join()"
    c.abrir(); c.falar('não vou conseguir ir na aula de sanfona amanhã, passa pra sexta de manhã'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Passo Aula de sanfona para sexta, 25 de dezembro, de manhã. A que horas?'), c.tel()['falou'][-1]); na_tela(c, 'Muda só este, não os outros da repetição.'); c.falar('às oito'); c.anda(3000); na_tela(c, 'das 08:00 às 09:00?'); na_tela(c, 'Muda só este, não os outros da repetição.'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2026-12-25 08:00,2026-12-31 19:00', c.js(v)); acabou(c, 0)
@cena('R13 “Desmarcar?” “Não, passa pra terça”: passa; e quem não vai conseguir ir tem os dois caminhos à mão', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"
    c.abrir(); c.falar('não vou conseguir ir no dentista'); c.anda(3000); na_tela(c, 'Passar para outro dia'); quer(c.tel()['falou'][-1].startswith('Desmarcar Dentista'), c.tel()['falou'][-1]); c.falar('não, passa pra terça'); c.anda(3000); na_tela(c, 'para terça, 29 de dezembro, às 09:00?'); quer(c.js(v) == '2026-12-24 09:00', 'mudou sem o sim'); c.falar('pode'); c.anda(6000); quer(c.js(v) == '2026-12-29 09:00', c.js(v))
    c.abrir(); c.falar('desmarca o dentista'); c.anda(3000); quer(not c.js("() => document.querySelector('#fala').innerText.includes('Passar para outro dia')"), 'ofereceu a quem já disse desmarcar'); c.falar('passa pra quarta de tarde'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('à tarde. A que horas?'), c.tel()['falou'][-1]); c.falar('deixa assim'); c.anda(6000); quer(c.js(v) == '2026-12-29 09:00', c.js(v)); acabou(c, 0)
@cena('R14 os dias do período à mão: tocar num deles ainda pede o sim', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora).join()"; bts = "() => [...document.querySelectorAll('#fala button')].map((x) => x.textContent.trim())"
    c.abrir(); c.falar('passa o dentista pra segunda quinzena de janeiro'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('passo Dentista?'), c.tel()['falou'][-1]); b = c.js(bts); quer('Sáb 16' in b and 'Seg 18' in b and 'Sex 15' not in b, 'dias à mão: %s' % b)
    c.tocar('#fala button', 'Seg 18'); c.anda(3000); na_tela(c, 'para segunda, 18 de janeiro'); quer(c.js(v) == '2026-12-24 09:00', 'passou sem o sim: ' + c.js(v)); c.tocar('#fala button', 'Passar'); c.anda(2000); quer(c.js(v) == '2027-01-18 09:00', c.js(v)); c.tocar('#fala button', 'Desfazer'); c.anda(1500); quer(c.js(v) == '2026-12-24 09:00', 'não desfez: ' + c.js(v))
@cena('R3 pode desmarcar', tarefas=DENT[:1])
def _(c):
    c.abrir(); c.falar('desmarca o dentista'); c.falar('pode desmarcar'); c.anda(6000); quer(c.js("() => estado.tarefas.length") == 0, 'não desmarcou'); acabou(c, 0)
@cena('L3 o que eu mudo? nada')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('Não.'); c.falar('Nada, não.'); c.anda(3000); quer(c.tel()['falou'][-1].endswith('Posso marcar?'), c.tel()['falou'][-1]); c.falar('pode'); acabou(c)
@cena('S não, para desmarcar', tarefas=DENT[:1])
def _(c):
    c.abrir(); c.falar('desmarca o dentista'); c.falar('não'); c.anda(3000); quer(c.js("() => estado.tarefas.length") == 1, 'desmarcou'); acabou(c, 0)
@cena('S2 deixa assim, não apaga, não precisa mudar: tudo fica como estava', tarefas=DENT[:1])
def _(c):
    v = "() => estado.tarefas.map((t) => t.data + ' ' + t.hora + (t.apagadoEm ? ' apagado' : '')).join()"; era = c.js(v)
    for pede, nega in (('desmarca o dentista', 'deixa assim'), ('desmarca o dentista', 'não apaga não'), ('desmarca o dentista', 'não muda nada'), ('passa o dentista para sexta', 'não precisa mudar'), ('passa o dentista para sexta', 'deixa como está')):
        c.abrir(); c.falar(pede); c.anda(3000); na_tela(c, 'Dentista'); c.falar(nega); c.anda(3000); quer(c.js(v) == era, pede + ' / ' + nega + ': ' + c.js(v)); quer('não mudei nada' in c.tel()['falou'][-1], nega + ': ' + c.tel()['falou'][-1]); c.anda(3000)
@cena('T fecha enquanto ouve, e reabre')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); c.tocar('#fala [data-fecha]'); c.anda(4000); quer(not c.tel()['ouvindo'], 'ouvindo com a folha fechada'); c.abrir(); c.falar('pode marcar'); c.anda(6000); quer(not c.salvos(), 'marcou o que tinha sido fechado')
@cena('U toca para escrever enquanto ouve')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.anda(9000); c.tocar('#fa-vez'); c.anda(1500); quer(not c.tel()['ouvindo'], 'microfone aberto'); quer(c.js("() => document.activeElement.id") == 'fa-q', 'sem o cursor no campo'); c.pg.fill('#fa-q', 'às cinco'); c.pg.press('#fa-q', 'Enter'); c.anda(500); na_tela(c, '17:00'); c.tocar('#fala .fa-btn'); acabou(c, fechada=False); tem(c, hora='17:00')
@cena('V horário ocupado', tarefas=[dict(DENT[0], titulo='Reunião', hora='14:00', fim='15:00')])
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde, pode marcar.'); c.anda(9000); quer(not c.salvos(), 'marcou por cima'); quer('assim mesmo' in c.tel()['falou'][-1], c.tel()['falou'][-1]); c.falar('coloca às quatro'); c.falar('pode'); acabou(c); tem(c, hora='16:00')
@cena('W não consegue guardar')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.js("() => { const g = Storage.prototype.setItem; window.__volta = () => { Storage.prototype.setItem = g; }; Storage.prototype.setItem = function (k, v) { if (k === 'agenda.v1') throw new DOMException('cheio', 'QuotaExceededError'); return g.call(this, k, v); }; }"); c.falar('pode marcar'); c.anda(4000); quer('Marcado.' not in c.tel()['falou'], 'disse que marcou'); na_tela(c, 'Não foi possível salvar'); c.js('() => __volta()'); c.falar('sim'); acabou(c)
@cena('X pode marcar na mesma fala')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde, pode marcar.'); acabou(c); tem(c, titulo='Torra do Bourbon Amarelo', hora='14:00'); quer(c.tel()['bipes'] == 1, 'bipes %d' % c.tel()['bipes'])
@cena('Y o telefone corta a fala no meio')
def _(c):
    c.abrir(); c.falar('Amanhã eu preciso'); c.anda(300); c.falar('ligar para o João às três da tarde'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Ligar para João', hora='15:00')
@cena('Z não sei o dia: lista')
def _(c):
    c.abrir(); c.falar('Marca uma consulta com o dentista.'); c.anda(3500); c.falar('não sei ainda'); c.anda(4000); na_tela(c, 'A fazer'); c.falar('pode'); c.anda(5000); quer(c.js("() => dadosListas.listas.some((l) => l.nome === 'A fazer' && l.itens.some((i) => i.texto === 'Consulta com dentista'))"), 'não pôs na lista'); acabou(c, 0)
@cena('Z1 não sei o dia, na mesma fala')
def _(c):
    c.abrir(); c.falar('Marca uma consulta com o dentista, ainda não sei o dia.'); c.anda(5000); na_tela(c, 'Consulta com dentista'); na_tela(c, 'sem data?'); c.falar('pode ser'); c.anda(5000); quer(c.js("() => dadosListas.listas.some((l) => l.itens.some((i) => i.texto === 'Consulta com dentista'))"), 'não pôs na lista'); acabou(c, 0)
@cena('Z0 sem hora, na mesma fala')
def _(c):
    c.abrir(); c.falar('Marca uma consulta com o dentista na sexta, ainda não sei a hora.'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Consulta com dentista', data='2026-12-25', hora=None)
@cena('Z2 desfazer depois que a folha sai')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('pode marcar'); c.anda(4000); quer(c.tela() == '(agenda)', c.tela()[:100]); c.tocar('.toast button', 'Desfazer'); c.anda(500); quer(not c.salvos(), 'não desfez')
@cena('Z3 repete e peraí')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('O quê?'); c.anda(3000); quer(len([x for x in c.tel()['falou'] if 'Torra do' in x]) == 2, 'não repetiu: %s' % c.tel()['falou']); c.falar('peraí, deixa eu ver'); c.anda(400); c.falar('tá certo'); acabou(c)
@cena('Z4 repetição: toda quarta')
def _(c):
    c.abrir(); c.falar('Aula de sanfona toda quarta às sete da noite.'); c.falar('pode marcar'); c.anda(4000); s = c.salvos(); quer(len(s) > 5 and all(x['serie'] and x['hora'] == '19:00' for x in s), 'série: %d' % len(s)); c.tocar('.toast button', 'Desfazer'); c.anda(500); quer(not c.salvos(), 'não desfez a série')
@cena('Z5 não entende três vezes: para de insistir')
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.')
    for _i in range(3): c.falar('azul panela sobrado')
    c.anda(15000); quer(not c.tel()['ouvindo'], 'continua insistindo'); quer(not c.salvos(), 'marcou'); na_tela(c, 'Marcar')

@cena('Z7 “mostra o ano” responde, não marca nada e leva à tela dele', tarefas=[feita('c1', 'Consulta', '2027-03-26', '09:00'), feita('c2', 'Revisão', '2027-05-04', '10:00')])
def _(c):
    c.abrir(); c.falar('mostra 2027'); c.anda(3000); na_tela(c, '2027: 2 compromissos'); quer(c.js('() => estado.tarefas.length') == 2, 'a pergunta mudou a agenda'); c.tocar('#fala .fa-acoes .chip', 'Ver o ano'); c.anda(900)
    quer(c.js("() => [aba, anoAVista(), !painel, document.querySelectorAll('.ano-mes').length]") == ['ano', 2027, True, 12], 'não abriu o ano: %s' % c.js("() => [aba, anoVisto, !!painel]")); quer(not c.tel()['ouvindo'], 'o microfone ficou aberto')
    c.abrir(); c.falar('como está o meu ano?'); c.anda(3000); na_tela(c, 'Este ano: nada marcado'); quer(c.js('() => estado.tarefas.length') == 2, 'a pergunta mudou a agenda') # 23/12/2026: o que resta dele, e não hoje
@cena('Z6 série com fim: “até dezembro”, dito em dezembro, é até o próximo; e a pergunta sobre o ano só responde')
def _(c):
    v = "() => estado.tarefas.map((t) => t.data).sort()"
    c.abrir(); c.falar('Pagar o aluguel todo dia cinco até dezembro.'); quer('a partir do dia 5 de janeiro, até 31 de dezembro de 2027' in c.tel()['falou'][-1], c.tel()['falou'][-1]); c.falar('pode marcar'); c.anda(7000)
    d = c.js(v); quer(d and d[0] == '2027-01-05' and all(x.endswith('-05') for x in d), 'dias: %s' % d); quer(c.js("() => estado.tarefas[0].serie.regra.fim.data") == '2027-12-31', 'fim: ' + c.js("() => JSON.stringify(estado.tarefas[0].serie.regra)"))
    c.abrir(); c.falar('o que eu tenho no ano que vem'); c.anda(3000); na_tela(c, 'Um por mês, de janeiro a dezembro'); quer(c.tela().count('Pagar aluguel') == 8, c.tela()[:300]); quer(c.js(v) == d, 'a pergunta mudou a agenda')

# v54: o que é fora da rotina. A academia é todo dia e o ensaio toda quinta; o jantar e a revisão acontecem uma vez
def toda(i, titulo, hora, dias, regra, **x): return [feita('%s-%d' % (i, k), titulo, d.isoformat(), hora, d.isoformat() < '2026-12-23', serie={'id': i, 'indice': k, 'ate': '2027-02-10', 'campos': True, 'regra': dict({'intervalo': 1, 'inicio': '2026-12-14', 'fim': {'tipo': 'nunca'}}, **regra)}, **x) for k in range(50) for d in [date(2026, 12, 14) + timedelta(days=k)] if d.weekday() in dias]
ROTINA = toda('ac', 'Academia', '06:30', range(7), {'freq': 'dia'}, cat='saude') + toda('en', 'Ensaio com o trio', '20:00', (3,), {'freq': 'semana', 'dias': [4]}, cat='forro') + [feita('ja', 'Jantar com a Lia', '2026-12-26', '20:00'), feita('rv', 'Revisão do carro', '2027-01-12', '09:00')]
AGENDA_DE = "() => JSON.stringify(estado.tarefas)"
@cena('Z8 o que eu tenho fora da rotina: responde, a conversa continua, e nada muda', tarefas=ROTINA)
def _(c):
    a = c.js(AGENDA_DE); c.abrir(); c.falar('o que eu tenho fora da rotina'); c.anda(500); na_tela(c, 'Próximos 30 dias: 2 fora da rotina'); na_tela(c, 'Jantar com a Lia'); na_tela(c, 'Revisão do carro'); quer('Academia' not in c.tela() and 'Ensaio' not in c.tela(), 'mostrou a rotina: ' + c.tela()[:300])
    quer(any(f.startswith('Nos próximos 30 dias você tem 2 compromissos fora da rotina. Sábado, 26 de dezembro: às 20 horas, Jantar com a Lia.') for f in c.tel()['falou']), 'falou: %s' % c.tel()['falou'])
    segue(c, 'e essa semana'); c.anda(500); na_tela(c, 'Próximos 7 dias: 1 fora da rotina'); na_tela(c, 'sáb 26'); segue(c, 'e os da rotina'); c.anda(500); na_tela(c, 'Próximos 7 dias: 8 da rotina'); na_tela(c, 'E 1 fora dela.'); quer('Jantar' not in c.tela(), 'misturou: ' + c.tela()[:300])
    segue(c, 'amanhã é um dia normal'); c.anda(500); na_tela(c, 'Sim: amanhã só tem o de sempre.'); acabou(c, 0, fechada=False); quer(c.js(AGENDA_DE) == a, 'a pergunta mudou a agenda')
@cena('Z9 fora da rotina, no meio da confirmação: responde, e o pedido espera o sim', tarefas=ROTINA)
def _(c):
    c.abrir(); c.falar('Torra do Bourbon Amarelo amanhã às duas da tarde.'); c.falar('tem alguma coisa fora da rotina no sábado?'); c.anda(500); na_tela(c, 'Jantar com a Lia'); na_tela(c, 'Torra do Bourbon Amarelo'); quer(not c.salvos(), 'marcou sem o sim'); c.falar('pode marcar'); acabou(c); tem(c, titulo='Torra do Bourbon Amarelo', data='2026-12-24', hora='14:00')
BOTOES = "() => [...document.querySelectorAll('#fa-perguntas .chip')].map((e) => e.textContent)"
@cena('Z10 o botão pronto pergunta o mesmo', tarefas=ROTINA)
def _(c):
    a = c.js(AGENDA_DE); c.abrir(); c.tocar('#fa-perguntas .chip', 'Fora da rotina'); c.anda(900); na_tela(c, 'Próximos 30 dias: 2 fora da rotina'); na_tela(c, 'Jantar com a Lia'); acabou(c, 0, fechada=False); quer(c.js(AGENDA_DE) == a, 'o botão mudou a agenda')
@cena('Z11 sem rotina na agenda: o botão não aparece, e a resposta diz por quê', tarefas=[t for t in ROTINA if 'serie' not in t])
def _(c):
    c.abrir(); quer(c.js(BOTOES) == ['Hoje', 'Amanhã', 'Próximos 7 dias', 'Horários livres'], 'botões: %s' % c.js(BOTOES)); c.falar('o que eu tenho fora da rotina'); c.anda(500); na_tela(c, 'Próximos 30 dias: 2 compromissos'); na_tela(c, 'Nada na agenda é de rotina, então são todos.'); acabou(c, 0, fechada=False)


with sync_playwright() as p:
    NAV = p.chromium.launch()
    for k, (nome, f, o) in enumerate(CENAS):
        if k % N != G - 1 or (FILTRO and FILTRO.lower() not in nome.lower()): continue
        c = Conversa(p, **{a: b for a, b in o.items() if a in ('voz', 'tarefas', 'extra', 'antes')})
        try:
            for a, b in o.get('tel', {}).items(): c.js('([k, v]) => { __tel[k] = v; }', [a, b])
            f(c); quer(not c.erros, 'erro na página: %s' % c.erros); print('✓', nome)
        except Exception as e: print('✗', nome, '·', str(e)[:700], '\n     erros:', c.erros[:2], '\n     disse:', c.tel()['falou'])
        c.fim()
