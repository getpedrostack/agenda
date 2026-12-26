# O aviso com o service worker, o banco e a notificação de verdade (avisos.py usa um service worker de mentira). O push é entregue pelo DevTools, e
# nenhum pedido sai desta máquina. Os avisos caem em minutos cheios: leva de 40 a 100 s. Rodar: python testes/tela/aviso_de_verdade.py
import datetime as dt, functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright
RAIZ = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..'))
certos, erros = 0, []
def ver(nome, cond, extra=''):
    global certos
    if cond: certos += 1
    else: erros.append(nome); print('ERRO', nome, extra)
class Pasta(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p): return os.path.join(RAIZ, *(p.split('?')[0].removeprefix('/agenda/').strip('/') or 'index.html').split('/'))
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Pasta)
threading.Thread(target=srv.serve_forever, daemon=True).start()
O = f'http://localhost:{srv.server_address[1]}'
falta = lambda: 60 - time.time() % 60
VIGIA = '''(T) => { window.__vi = null; const olhar = async () => { const n = await (await navigator.serviceWorker.ready).getNotifications();
  if (n.length) window.__vi = { s: (Date.now() - T) / 1000, titulo: n[0].title, corpo: n[0].body }; else setTimeout(olhar, 200); }; olhar(); }'''
FIM = '''async () => { const h = await BancoAvisos.lerHistorico(); return { vi: window.__vi, recibo: await BancoAvisos.lerRecibo(), vezes: h.filter((c) => c.itens.length).length,
  estados: (await lerHistoricoDosAvisos()).lista.map((x) => x.estado) }; }'''
with sync_playwright() as p:
    b = p.chromium.launch(channel='chromium', args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    while not 14 <= falta() <= 50: time.sleep(0.3)
    T = (int(time.time()) // 60 + 1) * 60
    ini = dt.datetime.fromtimestamp(T + 600)
    dados = {'agenda.v1': {'versao': 1, 'tarefas': [{'id': 'x1', 'titulo': 'Dentista', 'data': ini.strftime('%Y-%m-%d'), 'hora': ini.strftime('%H:%M'), 'aviso': 10, 'criadoEm': 1}]},
             'agenda.avisos': {'ativo': True, 'resumo': {'ativo': False}, 'vespera': {'ativo': False}}}
    def abrir():
        c = b.new_context(viewport={'width': 390, 'height': 800}, locale='pt-BR'); c.grant_permissions(['notifications'], origin=O)
        c.add_init_script('for (const [k, v] of Object.entries(%s)) if (!localStorage[k]) localStorage[k] = JSON.stringify(v);' % json.dumps(dados))
        pg = c.new_page(); regs = []; cdp = c.new_cdp_session(pg)
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: regs.extend(x['registrationId'] for x in e['registrations'] if not x.get('isDeleted'))); cdp.send('ServiceWorker.enable')
        pg.goto(O + '/agenda/', wait_until='domcontentloaded')
        return pg, lambda: cdp.send('ServiceWorker.deliverPushMessage', {'origin': O, 'registrationId': regs[-1], 'data': ''})
    (com, push), (sem, _) = abrir(), abrir()
    ate = lambda s: com.wait_for_timeout(max(0, (T + s - time.time()) * 1000))
    for pg in (com, sem):
        for _ in range(60):
            if pg.evaluate('async () => !!((await BancoAvisos.lerEspelho()) || { itens: [] }).itens.length'): break
            pg.wait_for_timeout(100)
        pg.reload(wait_until='domcontentloaded'); pg.evaluate(VIGIA, T * 1000) # a Agenda reaberta perto da hora
    antes = T - time.time()
    ver('a Agenda foi reaberta antes da hora, e a menos de 90 s dela', 2 < antes < 90, antes)
    ate(2.5); push(); ate(5)
    r = com.evaluate(FIM)
    ver('reaberta perto da hora, ela não adianta o aviso: quem o mostra é o push', r['vi'] and 2 <= r['vi']['s'] <= 5, r)
    ver('com o que falta dito para a hora em que apareceu', r['vi'] and (r['vi']['titulo'], r['vi']['corpo']) == ('Dentista', ini.strftime('%H:%M') + ' · em 10 min'), r)
    ver('e o recibo diz que ele apareceu', r['recibo'] and (r['recibo']['tipos'], r['recibo']['mostrou']) == (['aviso'], 1) and r['estados'] == ['apareceu'], r)
    push(); ate(7)
    ver('um push repetido não toca de novo', com.evaluate(FIM)['vezes'] == 1 and com.evaluate(FIM)['recibo']['mostrou'] == 0, com.evaluate(FIM))
    ver('sem o push, nada ainda', sem.evaluate('() => window.__vi') is None)
    ate(28)
    r = sem.evaluate(FIM)
    ver('25 s depois da hora, o app aberto mostra o que o push não trouxe', r['vi'] and 24.5 <= r['vi']['s'] <= 28 and r['estados'] == ['local'], r)
    b.close()
srv.shutdown()
print(f'aviso de verdade: {certos} ok' + (f', {len(erros)} com erro' if erros else ''))
sys.exit(1 if erros else 0)
