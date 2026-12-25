# avisos.py: a parte dos avisos que se vê (v38): o teste com a tela bloqueada, "Recebi / Não recebi", o histórico e a rede de segurança.
# O service worker, a inscrição e o servidor são de mentira, dentro da página: nada toca a rede. Precisa do Playwright: python testes/tela/avisos.py
# O que só o celular de verdade prova está em AVISOS.md.
#   teste       bloquear a tela, a pergunta que aparece, "Não recebi" e o que fazer
#   volta       o aviso que chegou com o app fechado: a pergunta vem na volta
#   historico   dois avisos sem confirmação, a rede de segurança e a mudança sem internet
#   computador  o recibo, e só o do nosso service worker
#   letra       a seção com a letra grande
# Uma parte só: avisos.py teste
import json, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
partes = sys.argv[1:] or ['teste', 'volta', 'historico', 'computador', 'letra']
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


CEL = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
FALSO = r'''(() => {
  const srv = window.__srv = { pedidos: [], envio: null, recebido: null, fora: false }, sw = window.__sw = [], tarefas = window.__tarefas = { sync: [], periodica: [] };
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/de-mentira', options: {}, unsubscribe: async () => true, toJSON: () => ({ endpoint: sub.endpoint, keys: { p256dh: 'p', auth: 'a' } }) };
  const ativo = { scriptURL: location.origin + '/agenda/sw.js', postMessage: (m, portas) => { sw.push(m); if (m.pergunta === 'versao' && portas) portas[0].postMessage({ versao: 'agenda-shell-' + (window.VERSAO_APP || '') }); } };
  const reg = { active: ativo, scope: location.origin + '/agenda/', pushManager: { getSubscription: async () => sub, subscribe: async () => sub }, update: async () => {}, addEventListener() {},
    sync: { register: async (t) => { tarefas.sync.push(t); } }, periodicSync: { getTags: async () => tarefas.periodica.slice(), register: async (t) => { tarefas.periodica.push(t); }, unregister: async () => { tarefas.periodica = []; } } };
  const c = Object.assign(new EventTarget(), { ready: Promise.resolve(reg), controller: ativo, getRegistration: async () => reg, register: async () => reg, startMessages() {} });
  Object.defineProperty(navigator, 'serviceWorker', { value: c, configurable: true });
  window.PushManager = window.PushManager || function PushManager() {};
  window.Notification = class { static get permission() { return 'granted'; } static async requestPermission() { return 'granted'; } };
  const rede = window.fetch.bind(window);
  window.fetch = async (url, init = {}) => {
    if (!String(url).includes('workers.dev')) return rede(url, init);
    if (srv.fora) throw new TypeError('Failed to fetch');
    const rota = new URL(url).pathname, corpo = init.body ? JSON.parse(init.body) : null;
    srv.pedidos.push({ rota, metodo: init.method, corpo });
    const r = { ok: true };
    if (rota === '/v1/teste') Object.assign(r, { status: 201, em: Date.now() });
    if (rota === '/v1/estado') Object.assign(r, { servico: 'fcm.googleapis.com', total: 3, proximo: null, envio: srv.envio, recebido: srv.recebido });
    if (rota === '/v1/saude') Object.assign(r, { versao: '2.6.0' });
    return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
  };
})()'''
HOJE = '2026-12-16'
T = lambda i, titulo, data, hora, **x: {'id': i, 'titulo': titulo, 'data': data, 'hora': hora, 'cat': 'saude', 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **x}
TAREFAS = [T('d1', 'Dentista', HOJE, '10:55', ida=None), T('e1', 'Ensaio', HOJE, '19:00')]
TAREFAS[0].pop('ida')
DADOS = '() => localStorage["agenda.v1"]'

with sync_playwright() as p:
    b = p.chromium.launch()

    def abrir(largura=412, altura=915, ua=CEL, guardado=None, letra=None):
        c = b.new_context(viewport={'width': largura, 'height': altura}, user_agent=ua, service_workers='block', locale='pt-BR', reduced_motion='reduce', color_scheme='dark', has_touch=largura < 600)
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        c.add_init_script(FALSO)
        pg = c.new_page()
        pg.set_default_timeout(8000)
        pg.erros = []
        pg.on('pageerror', lambda e: pg.erros.append(str(e)))
        pg.clock.install(time=HOJE + 'T10:20:00')
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        cfg = {'ativo': True, 'antecedencia': 30, 'resumo': {'ativo': True, 'hora': '07:30'}, 'vespera': {'ativo': True, 'hora': '20:00'}, 'convite': None, 'dispositivo': 'a' * 32, 'chave': 'b' * 64}
        pg.evaluate('''([tarefas, cfg, mais]) => { localStorage.clear(); cfg.chavePublica = CONF_AVISOS.chavePublica;
          Object.assign(localStorage, { 'agenda.v1': JSON.stringify({ versao: 1, tarefas }), 'agenda.avisos': JSON.stringify(cfg), 'agenda.tema': 'escuro', 'agenda.dica.semana': 'visto' }, mais); }''', [TAREFAS, cfg, guardado or {}])
        pg.reload(wait_until='domcontentloaded')
        if letra: pg.evaluate('(n) => { document.documentElement.style.fontSize = n; }', letra)
        passa(pg, 6000)
        return pg

    def passa(pg, ms=500):  # os pedidos ao servidor são um por segundo: o relógio anda aos poucos, e as promessas entre os passos
        while ms > 0:
            n = min(ms, 1000); pg.clock.run_for(n); pg.wait_for_timeout(12); ms -= n

    def ajustes(pg): pg.click('#bt-ajustes'); passa(pg, 1500)
    texto = lambda pg, sel: (pg.locator(sel).first.text_content() or '') if pg.locator(sel).count() else ''
    guardado = lambda pg, chave: json.loads(pg.evaluate('(k) => localStorage[k] || "null"', chave))

    # ---- o teste com a tela bloqueada, sem o aviso chegar ----
    if 'teste' in partes:
        pg = abrir(); era = pg.evaluate(DADOS); ajustes(pg)
        put = pg.evaluate('() => __srv.pedidos.filter((x) => x.metodo === "PUT").pop()')
        ver('o aparelho diz ao servidor até quando aceita um aviso atrasado', put and put['corpo']['atraso'] == 240, put)
        ver('com o app instalado, a conferência com o app fechado fica ligada', pg.evaluate('() => __tarefas.periodica') == ['agenda-avisos'])
        pg.click('#aj-av-fechado'); passa(pg, 4000)
        put = pg.evaluate('() => __srv.pedidos.filter((x) => x.metodo === "PUT").pop().corpo.horarios')
        quando = guardado(pg, 'agenda.avisos.teste')['quando']
        ver('o teste vai com hora marcada, daqui a 1 minuto e meio', quando in put and 85000 <= quando - pg.evaluate('() => new Date("2026-12-16T10:20:00").getTime()') <= 110000, [quando, put])
        ver('a instrução é bloquear a tela, e ainda não há pergunta', 'Bloqueie a tela agora' in texto(pg, '#aj-av-teste') and not pg.locator('#aj-av-vi').count(), texto(pg, '#aj-av-teste'))
        pg.evaluate('() => { __srv.envio = { status: 201, em: %d, origem: "cron" }; }' % (quando + 2000))
        passa(pg, 135000)
        ver('aceito pelo Google não vira "chegou": a terceira etapa continua esperando', pg.evaluate('() => [...document.querySelectorAll("#aj-av-etapas .et")].map((x) => x.classList[1])') == ['ok', 'ok', 'esperando', 'esperando'], pg.evaluate('() => document.querySelector("#aj-av-etapas").textContent'))
        ver('a pergunta aparece com as duas respostas', texto(pg, '#aj-av-vi') == 'Recebi a notificação' and texto(pg, '#aj-av-nao-vi') == 'Não recebi a notificação' and not texto(pg, '#aj-av-teste'))
        no = pg.evaluate_handle('() => document.getElementById("aj-av-nao-vi")'); passa(pg, 25000)
        ver('a conferência que segue não troca o botão debaixo do dedo', pg.evaluate('(x) => x.isConnected', no))
        caixas = pg.evaluate('() => ["aj-av-vi", "aj-av-nao-vi", "aj-av-fechado", "aj-av-testar"].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; })')
        ver('os botões cabem na tela e têm altura de toque', all(e >= 0 and d <= 412 and a >= 44 for e, d, a in caixas), caixas)
        pg.click('#aj-av-nao-vi'); passa(pg, 4000)
        ver('não recebi: diz onde parou e o que fazer no celular', 'não chegou a este aparelho' in texto(pg, '#aj-av-teste') and 'suspensão' in texto(pg, '#aj-av-passos') and pg.locator('#aj-av-passos li').count() == 3, texto(pg, '#aj-av-teste'))
        ver('a espera se encerra com a resposta', 'Este aparelho não confirmou a chegada' in texto(pg, '#aj-av-etapas') and 'Esperando' not in texto(pg, '#aj-av-etapas'), texto(pg, '#aj-av-etapas'))
        ver('a resposta fica guardada, e o teste se encerra', guardado(pg, 'agenda.avisos.visto')['viu'] is False and guardado(pg, 'agenda.avisos.teste') is None)
        pg.click('#aj-av-diag-tit'); passa(pg, 12000)
        ver('o diagnóstico usa a resposta', 'você não viu o teste com a tela bloqueada' in texto(pg, '#aj-av-diag-corpo'), texto(pg, '#aj-av-diag-corpo'))
        ver('testar não muda um compromisso', pg.evaluate(DADOS) == era)
        ver('celular: sem erros na página', not pg.erros, pg.erros); pg.context.close()

    # ---- o aviso chega com o app fechado, e a pergunta vem na volta ----
    if 'volta' in partes:
        quando = 1000 * int(__import__('datetime').datetime(2026, 12, 16, 10, 15).timestamp())
        pg = abrir(guardado={'agenda.avisos.teste': json.dumps({'chave': f'teste-fechado@{quando}', 'quando': quando, 'criadoEm': quando - 90000, 'recebido': {'em': quando + 3000, 'mostrou': 1}})})
        ver('de volta ao app, a pergunta vem sozinha', 'O aviso de teste apareceu?' in texto(pg, '#toast'), texto(pg, '#toast'))
        pg.locator('#toast button', has_text='Recebi').first.click(); passa(pg, 1500)
        ver('recebi: fica guardado, com a tela bloqueada', (guardado(pg, 'agenda.avisos.visto') or {}).get('viu') is True and guardado(pg, 'agenda.avisos.visto')['tipo'] == 'fechado')
        ver('volta: sem erros na página', not pg.erros, pg.erros); pg.context.close()

    # ---- o histórico: dois avisos venceram com o app fechado, e nada prova que chegaram ----
    if 'historico' in partes:
        pg = abrir()
        pg.evaluate('''async () => { const H = 3600000, agora = Date.now(), i = (id, q, t) => ({ chave: id + '@' + q, tipo: 'aviso', quando: q, id, titulo: t, corpo: '', data: '2026-12-16', inicio: q + H });
          const itens = [i('a', agora - 6 * H, 'Academia'), i('b', agora - 3 * H, 'Torra do lote 7'), i('c', agora - 2 * H, 'Reunião')];
          const banco = await new Promise((ok) => { const q = indexedDB.open('agenda-avisos', 1); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const tx = banco.transaction(['espelho', 'cfg'], 'readwrite'); tx.objectStore('espelho').put({ versao: 1, geradoEm: agora - 7 * H, itens }, 'atual');
            tx.objectStore('cfg').put([{ em: agora - 6 * H + 4000, itens: [itens[0]], atrasados: [], nada: false, local: false }], 'historico'); tx.oncomplete = ok; });
          banco.close(); }''')
        pg.reload(wait_until='domcontentloaded'); passa(pg, 6000)
        ver('os Ajustes avisam', pg.evaluate('() => document.getElementById("bt-ajustes").classList.contains("pede")') and 'sem confirmação' in (pg.get_attribute('#bt-ajustes', 'aria-label') or ''), pg.get_attribute('#bt-ajustes', 'aria-label'))
        ajustes(pg)
        ver('a linha diz o que falta provar', texto(pg, '#aj-av-ultimo') == 'Os últimos 2 avisos ficaram sem confirmação de que chegaram', texto(pg, '#aj-av-ultimo'))
        pg.locator('#aj-pede button', has_text='Fazer o teste').click(); passa(pg)
        ver('e leva ao teste', pg.evaluate('() => document.activeElement.id') == 'aj-av-fechado')
        pg.click('#aj-av-diag-tit'); passa(pg, 12000)
        ver('o histórico diz de cada um', pg.evaluate('() => [...document.querySelectorAll("#aj-av-historico .dg")].map((x) => x.querySelector(".dg-tit").textContent + ": " + x.querySelector(".dg-val").textContent.split(" · ")[1])') ==
            ['Reunião: sem confirmação de que chegou', 'Torra do lote 7: sem confirmação de que chegou', 'Academia: apareceu na hora'], texto(pg, '#aj-av-historico'))
        # a rede de segurança: a hora do aviso do dentista (10:25) passa com o app aberto
        ver('antes da hora, o app não pede para mostrar de novo', pg.evaluate('() => __sw.filter((m) => m.pedido === "mostrar").length') == 1)
        passa(pg, 300000)
        ver('25 s depois da hora, o app aberto pede ao service worker que mostre', pg.evaluate('() => __sw.filter((m) => m.pedido === "mostrar").length') == 2, pg.evaluate('() => JSON.stringify(__sw)'))
        # sem internet: o navegador fica de mandar quando ela voltar
        pg.evaluate('() => { __srv.fora = true; estado.tarefas[1].hora = "18:00"; salvar(estado.tarefas); }'); passa(pg, 6000)
        ver('sem internet, os horários ficam para quando ela voltar, mesmo com o app fechado', 'agenda-avisos' in pg.evaluate('() => __tarefas.sync'))
        ver('histórico: sem erros na página', not pg.erros, pg.erros); pg.context.close()

    # ---- no computador ----
    if 'computador' in partes:
        pg = abrir(1280, 800, ua=CEL.replace('Linux; Android 14; K', 'Windows NT 10.0; Win64; x64').replace(' Mobile', '')); ajustes(pg)
        ver('no computador, o teste é com a Agenda fechada', texto(pg, '#aj-av-fechado') == 'Com a Agenda fechada')
        pg.click('#aj-av-testar'); passa(pg, 6000)
        recibo = '''(source) => { const e = new MessageEvent("message", { data: { avisoRecebido: { tipos: ["teste"], mostrou: 1, teste: testeEntrega.chave, generico: false, emAparelho: Date.now() } } });
          Object.defineProperty(e, "source", { value: source === "nosso" ? navigator.serviceWorker.controller : { scriptURL: location.origin + "/outro/sw.js" } }); navigator.serviceWorker.dispatchEvent(e); }'''
        pg.evaluate(recibo, 'outro'); passa(pg)
        ver('o recibo de outro app não vale', pg.locator('#aj-av-vi').count() == 0)
        pg.evaluate(recibo, 'nosso'); passa(pg)
        ver('com o recibo, pergunta na hora', pg.locator('#aj-av-vi').count() == 1, texto(pg, '#aj-av-etapas'))
        pg.click('#aj-av-vi'); passa(pg)
        ver('recebi com o app aberto: lembra que falta o outro teste', 'Falta testar' in texto(pg, '#aj-av-teste'), texto(pg, '#aj-av-teste'))
        ver('computador: sem erros na página', not pg.erros, pg.erros); pg.context.close()
    # ---- a letra grande ----
    if 'letra' in partes:
        pg = abrir(360, 740, letra='26px'); ajustes(pg); pg.click('#aj-av-testar'); passa(pg, 38000)
        larg = pg.evaluate('''() => { const s = document.getElementById("aj-sec-avisos"), f = s.closest(".painel, [role=dialog]") || document.documentElement, r = f.getBoundingClientRect();
          return [r.right <= innerWidth + 1 && f.scrollWidth <= f.clientWidth + 1 && [...s.querySelectorAll("*")].every((x) => x.getBoundingClientRect().right <= r.right + 1), [...s.querySelectorAll("button")].filter((x) => x.offsetParent && x.scrollWidth > x.clientWidth + 1).map((x) => x.id || x.textContent)]; }''')
        ver('na letra grande, nada passa da largura', larg == [True, []], larg)
        pg.context.close()
    b.close()

print(f'avisos: {certas} ok' + (f', {erradas} FALHARAM' if erradas else ''))
sys.exit(1 if erradas else 0)
