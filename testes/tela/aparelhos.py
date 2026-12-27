# aparelhos.py: um celular e um computador ligados, cada um com o seu armazenamento, e o servidor de verdade rodando aqui (servidor_local.mjs). Precisa do Playwright e do Node.
#   tema       "O mesmo tema nos meus aparelhos": trocar num troca no outro, vale a escolha mais nova, e nenhum compromisso muda por isso
#   conflitos  marcar, mudar, apagar, fazer e repetir num e ver no outro; os dois mudando a mesma coisa sem internet; outro fuso
#   versao     um aparelho ainda na versão de antes: python testes/tela/aparelhos.py versao v34-antes-dos-temas (uma etiqueta ou um commit)
#   caminho    o tempo até lá (v36), com o outro aparelho na versão que não sabe dele, e depois os dois sabendo
#   avisos     o celular sai do serviço de avisos (v41): o computador descobre e diz, e a volta também aparece
#   categoria  a categoria Trabalho (v49) chega a uma agenda que já existe: um aparelho atualiza, depois o outro; mudar o nome dela, usar e apagar
# Uma parte só: python testes/tela/aparelhos.py tema
import json, subprocess, sys, urllib.parse, urllib.request
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
PARTE = sys.argv[1] if len(sys.argv) > 1 else 'tudo'
ANTES = sys.argv[2] if len(sys.argv) > 2 else 'v34-antes-dos-temas'
certas = erradas = 0


def ver(nome, cond, extra=''):
    global certas, erradas
    if cond: certas += 1
    else:
        erradas += 1
        print('  FALHOU', nome, str(extra)[:500])


def dia(n): return (date.today() + timedelta(days=n)).isoformat()


def t(i, titulo, n=1, hora='10:00', **x): return {'id': i, 'titulo': titulo, 'data': dia(n), 'hora': hora, 'cat': 'pessoal', 'feito': False, 'criadoEm': 1700000000000, 'nota': '', 'fotos': [], **x}


CATS = [{'id': 'pessoal', 'nome': 'Pessoal', 'cor': '#7f9ff0'}, {'id': 'torrefacao', 'nome': 'Torrefação', 'cor': '#ba744d'}]
DADOS = {'versao': 1, 'tarefas': [t(f'a{i}', f'Coisa {i}', i) for i in range(1, 8)], 'cats': CATS}
LISTAS = {'versao': 1, 'listas': [{'id': 'L1', 'nome': 'Mercado', 'vinculos': [], 'criadaEm': 1, 'mudadaEm': 1, 'itens': [{'id': 'i1', 'texto': 'Café', 'feito': False}]}], 'apagadas': [], 'historico': {}, 'semSugerir': {}}
_antes = {}


def arquivo(versao, nome):
    if versao is None: return (RAIZ / nome).read_bytes() if (RAIZ / nome).is_file() else None
    if nome not in _antes: r = subprocess.run(['git', '-C', str(RAIZ), 'show', f'{versao}:{nome}'], capture_output=True); _antes[nome] = r.stdout if r.returncode == 0 else None
    return _antes[nome]


# O que o navegador daria para os avisos: a permissão, a inscrição e o service worker. O registro vai para o servidor de verdade.
AVISA = r'''(() => {
  const perm = window.__perm = { vale: 'granted' }, b64 = (n, primeiro) => btoa(String.fromCharCode(primeiro, ...Array(n - 1).fill(7))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let sub = null, feitas = 0;
  perm.muda = (v) => { perm.vale = v; if (v !== 'granted') sub = null; };
  const inscrever = () => { const s = { endpoint: 'https://fcm.googleapis.com/fcm/send/de-mentira-' + ++feitas, options: {}, unsubscribe: async () => { sub = null; return true; }, toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: b64(65, 4), auth: b64(16, 7) } }) }; return s; };
  const ativo = { scriptURL: location.origin + '/agenda/sw.js', postMessage() {} };
  const reg = { active: ativo, scope: location.origin + '/agenda/', pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = inscrever()) }, update: async () => {}, addEventListener() {} };
  Object.defineProperty(navigator, 'serviceWorker', { value: Object.assign(new EventTarget(), { ready: Promise.resolve(reg), controller: ativo, getRegistration: async () => reg, register: async () => reg, startMessages() {} }), configurable: true });
  window.PushManager = window.PushManager || function PushManager() {};
  window.Notification = class { static get permission() { return perm.vale; } static async requestPermission() { await 0; perm.vale = 'granted'; return perm.vale; } };
})()'''


class Aparelho:
    def __init__(self, b, publica, celular, dados=None, tema='escuro', versao=None, fuso=None, avisa=False):
        self.versao, self.erros = versao, []
        jeito = {'viewport': {'width': 412, 'height': 915}, 'is_mobile': True, 'has_touch': True} if celular else {'viewport': {'width': 1440, 'height': 900}}
        if celular: jeito['user_agent'] = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'  # é o que diz "Celular"
        self.c = b.new_context(locale='pt-BR', service_workers='block', reduced_motion='reduce', **({'timezone_id': fuso} if fuso else {}), **jeito)
        self.c.route('**/*', self.servir)
        self.c.add_init_script('globalThis.AGENDA_AVISOS_CONFIG = ' + json.dumps({'servidor': f'http://127.0.0.1:{PORTA}', 'chavePublica': publica}))
        g = {'agenda.tema': tema, **({'agenda.avisos': json.dumps({'convite': 'convite_de-teste_0123456789AB'}), 'agenda.v1': json.dumps(dados), 'agenda.listas': json.dumps(LISTAS)} if dados else {})}
        self.c.add_init_script('(g => { if (sessionStorage.posto) return; sessionStorage.posto = 1; for (const k in g) localStorage.setItem(k, g[k]); })(' + json.dumps(g) + ')')
        if avisa: self.c.add_init_script(AVISA)
        self.pg = self.c.new_page()
        self.pg.set_default_timeout(25000)  # a máquina pode estar cheia
        self.pg.on('pageerror', lambda e: self.erros.append(str(e)))
        self.abrir()

    def abrir(self): self.pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded'); self.pg.wait_for_selector('#corpo > *', state='attached')

    def servir(self, route):
        u = route.request.url
        if u.startswith(f'http://127.0.0.1:{PORTA}/'): return route.continue_()
        if not u.startswith('http://localhost:8765/'): return route.abort()
        nome = urllib.parse.urlparse(u).path[len('/agenda/'):] or 'index.html'
        corpo = arquivo(self.versao, nome)
        if corpo is None: return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=corpo, content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(nome.rsplit('.', 1)[-1], 'image/png'))

    def js(self, s, x=None): return self.pg.evaluate(s, x) if x is not None else self.pg.evaluate(s)
    def fecha(self): self.js('() => { while (painel) fecharPainel(); fecharToast(); }'); self.pg.wait_for_timeout(60)
    def sinc(self): self.js('async () => { while (sincAndando) await sincAndando; mexeuEm = -Infinity; await sincronizarAgenda(); }')
    def tarefas(self): return {x['id']: x for x in self.js("() => JSON.parse(localStorage['agenda.v1']).tarefas")}
    def vivas(self): return {k: x for k, x in self.tarefas().items() if 'apagadoEm' not in x}
    def poe(self, x): self.js('(x) => { estado.tarefas.push(x); salvar(); render(); }', x)
    def mexe(self, i, x): self.js('([i, x]) => { Object.assign(estado.tarefas.find((t) => t.id === i), x); salvar(); render(); }', [i, x])
    def vale(self): return self.js('() => document.documentElement.dataset.tema')
    def agenda(self): return self.js("() => localStorage['agenda.v1'] + localStorage['agenda.listas']")
    def aparencia(self): self.js('() => { while (painel) fecharPainel(); abrirAjustes(); }'); self.pg.locator('#aj-aparencia').click(); self.pg.wait_for_selector('#ap-temas')

    def tema(self, id, aplicar=True):
        self.aparencia(); self.pg.locator(f'.tm[data-id="{id}"]').click()
        if aplicar: self.pg.locator('#prova-aplicar').click(); self.fecha()


# O que os dois têm de ter igual: tudo, menos o que é de cada aparelho (até quando as séries dele foram completadas).
RETRATO = '''() => { const o = (x) => (Array.isArray(x) ? x.map(o) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter((k) => k !== 'ate' && k !== 'mudadaEm').map((k) => [k, o(x[k])])) : x);
  const e = JSON.parse(localStorage['agenda.v1']), l = JSON.parse(localStorage['agenda.listas']), por = (x) => x.map(o).sort((p, q) => (p.id < q.id ? -1 : 1)); return JSON.stringify([por(e.tarefas), o(e.cats || null), por(l.listas)]); }'''
iguais = lambda a, b: a.js(RETRATO) == b.js(RETRATO)


def roda(*aparelhos):
    for _ in range(3):
        for a in aparelhos: a.sinc()


def ligar(a, b):
    a.js('() => abrirAjustes()'); a.pg.locator('#ajustes button', has_text='Usar também no').first.click(); codigo = a.pg.locator('#aj-sinc-codigo').inner_text()
    b.js('() => abrirAjustes()')
    if not b.pg.locator('#aj-sinc-campo').count(): b.pg.locator('#ajustes button', has_text='Digitar').first.click()
    b.pg.fill('#aj-sinc-campo', codigo)
    for x in (b, a): x.pg.wait_for_function('() => ligacao && !parear'); x.fecha()
    roda(a, b)
    for x in (a, b): x.fecha()


def tema(b, publica, ctl):
    cel, pc = Aparelho(b, publica, True, DADOS), Aparelho(b, publica, False, tema='papel')
    pc.pg.locator('#toast button', has_text='Trazer a agenda do celular').click()
    ver('o computador vazio oferece trazer a agenda, e leva direto ao campo do código', pc.js('() => [painel && painel.id, document.activeElement.id]') == ['ajustes', 'aj-sinc-campo'], pc.js('() => [painel && painel.id, document.activeElement.id]')); pc.fecha()
    ver('o celular, que já tem agenda, não oferece nada', not cel.pg.locator('#toast.visivel').count())
    ligar(cel, pc)
    registro = '() => JSON.stringify(registroDoAparelho())'
    ver('ligados e iguais, cada um com o tema dele', iguais(cel, pc) and [cel.vale(), pc.vale()] == ['escuro', 'papel'], [cel.vale(), pc.vale()])
    ver('e nada do tema sai do aparelho', 'aparencia' not in cel.js(registro) + pc.js(registro))
    era = [cel.agenda(), pc.agenda()]
    cel.tema('valhalla'); roda(cel, pc)
    ver('com a chave desligada, trocar no celular não troca no computador', [cel.vale(), pc.vale()] == ['valhalla', 'papel'], [cel.vale(), pc.vale()])
    cel.aparencia(); cel.pg.locator('#ap-juntos').click(); cel.fecha(); roda(cel, pc)
    ver('ligada a chave no celular, o computador veste o tema dele', pc.vale() == 'valhalla', pc.vale())
    pc.aparencia(); ver('e mostra a chave ligada', pc.pg.locator('#ap-juntos').get_attribute('aria-checked') == 'true'); pc.fecha()
    pc.tema('sertao'); roda(pc, cel); ver('trocar no computador troca no celular', cel.vale() == 'sertao', cel.vale())
    pc.aparencia(); pc.pg.locator('#ap-letra [data-v="maior"]').click(); pc.fecha(); roda(pc, cel)
    ver('o tamanho do texto é de cada um', cel.js("() => document.documentElement.style.fontSize") in ('', '100%'), cel.js("() => document.documentElement.style.fontSize"))
    for primeiro, segundo, ganha in ((cel, pc, 'caparao'), (pc, cel, 'ocean')):
        ctl(fora=True); primeiro.tema('imperium'); primeiro.pg.wait_for_timeout(20); segundo.tema(ganha)
        for a in (cel, pc): a.sinc()
        ctl(fora=False); roda(cel, pc)
        ver(f'os dois trocaram sem internet: vale o último, {ganha}', [cel.vale(), pc.vale()] == [ganha, ganha], [cel.vale(), pc.vale()])
    # o tema que chega não atrapalha o que está sendo feito
    pc.js('() => abrirFolha({ data: hojeIso() })'); pc.pg.fill('#f-titulo', 'Escrevendo ainda')
    cel.tema('carbon'); cel.sinc(); pc.sinc()
    ver('o tema chega com um formulário aberto, e o que estava escrito fica', pc.js("() => [document.documentElement.dataset.tema, document.getElementById('f-titulo').value, document.activeElement.id]") == ['carbon', 'Escrevendo ainda', 'f-titulo'],
        pc.js("() => [document.documentElement.dataset.tema, document.getElementById('f-titulo').value, document.activeElement.id]"))
    pc.pg.fill('#f-titulo', ''); pc.fecha()
    pc.tema('nordic', aplicar=False); cel.tema('obsidian'); cel.sinc(); pc.sinc()
    ver('quem está experimentando continua vendo o que experimenta', pc.vale() == 'nordic', pc.vale())
    pc.pg.locator('#prova-cancelar').click(); pc.pg.wait_for_timeout(60); ver('e, ao cancelar, encontra o tema que chegou', pc.vale() == 'obsidian', pc.vale()); pc.fecha()
    pc.aparencia(); pc.pg.locator('#ap-juntos').click(); pc.fecha(); roda(pc, cel)
    ver('desligada num, desligada nos dois, e cada um fica como estava', [cel.vale(), pc.vale()] == ['obsidian', 'obsidian'] and not cel.js('() => aparencia.juntos'), [cel.vale(), pc.vale()])
    pc.tema('scandalli'); roda(pc, cel); ver('daí em diante, cada um com o seu', [cel.vale(), pc.vale()] == ['obsidian', 'scandalli'], [cel.vale(), pc.vale()])
    ver('nenhuma troca de tema mexeu num compromisso ou numa lista', [cel.agenda(), pc.agenda()] == era)
    for a in (cel, pc): a.abrir()
    ver('reabertos, cada um abre no seu', [cel.vale(), pc.vale()] == ['obsidian', 'scandalli'], [cel.vale(), pc.vale()])
    return cel, pc


def conflitos(b, publica, ctl):
    cel, pc = Aparelho(b, publica, True, DADOS), Aparelho(b, publica, False, fuso='America/Manaus')
    ligar(cel, pc)
    ver('começam iguais', iguais(cel, pc))
    pc.poe(t('n1', 'Marcado no computador', 2, '14:00', fim='15:00')); cel.mexe('a1', {'titulo': 'Mudado no celular', 'feito': True}); roda(pc, cel)
    ver('marcar num e mudar no outro', cel.vivas()['n1']['titulo'] == 'Marcado no computador' and pc.vivas()['a1']['feito'] is True and iguais(cel, pc))
    ver('em outro fuso, a hora marcada é a mesma', cel.vivas()['n1']['hora'] == pc.vivas()['n1']['hora'] == '14:00')
    cel.js('() => abrirFicha("a2")'); cel.pg.locator('#ficha button', has_text='Apagar').first.click(); cel.fecha(); roda(cel, pc)
    ver('apagado num vai para os Apagados dos dois', 'a2' not in pc.vivas() and 'apagadoEm' in pc.tarefas().get('a2', {}), pc.tarefas().get('a2'))
    regra = {'freq': 'semana', 'intervalo': 1, 'dias': [3], 'inicio': dia(0), 'fim': {'tipo': 'nunca'}}
    pc.poe(t('s0', 'Aula', 1, '19:00', serie={'id': 'S', 'regra': regra, 'indice': 0, 'ate': dia(1), 'campos': True})); pc.abrir(); roda(pc, cel)
    aulas = lambda a: sorted(x['data'] for x in a.vivas().values() if (x.get('serie') or {}).get('id') == 'S')
    ver('o que se repete chega inteiro, sem dobrar', len(aulas(cel)) > 3 and aulas(cel) == aulas(pc) and len(set(aulas(cel))) == len(aulas(cel)), [len(aulas(cel)), len(aulas(pc))])
    cel.js('() => { estado.cats = estado.cats.map((c) => (c.id === "pessoal" ? Object.assign({}, c, { nome: "Casa", cor: "#7a9a5c" }) : c)); salvar(); render(); }'); roda(cel, pc)
    ver('a categoria muda de nome e de cor nos dois', pc.js('() => estado.cats.find((c) => c.id === "pessoal").nome') == 'Casa' and iguais(cel, pc))
    # sem internet, os dois mexem na mesma coisa
    ctl(fora=True)
    cel.mexe('a3', {'hora': '15:00'}); cel.pg.wait_for_timeout(30); pc.mexe('a3', {'hora': '16:00'}); pc.mexe('a4', {'nota': 'Só no computador'}); cel.mexe('a4', {'feito': True}); cel.poe(t('n2', 'Marcado sem internet', 3))
    for a in (cel, pc): a.sinc()
    ver('sem internet, cada um continua com o que fez', cel.vivas()['a3']['hora'] == '15:00' and 'n2' in cel.vivas() and pc.vivas()['a3']['hora'] == '16:00')
    ctl(fora=False); roda(cel, pc)
    ver('a mesma hora mudada nos dois: vale a mais nova', cel.vivas()['a3']['hora'] == pc.vivas()['a3']['hora'] == '16:00', [cel.vivas()['a3']['hora'], pc.vivas()['a3']['hora']])
    copias = [x for x in cel.tarefas().values() if x['id'].startswith('a3~')]
    ver('e a outra fica nos Apagados dos dois', len(copias) == 1 and copias[0]['hora'] == '15:00' and copias[0]['id'] in pc.tarefas(), copias)
    ver('coisas diferentes do mesmo compromisso: ficam as duas', cel.vivas()['a4']['nota'] == 'Só no computador' and pc.vivas()['a4']['feito'] is True)
    ver('e o que foi marcado sem internet chegou, uma vez só', [x['titulo'] for x in pc.vivas().values()].count('Marcado sem internet') == 1 and iguais(cel, pc))
    return cel, pc


def versao(b, publica, ctl):
    cel, pc = Aparelho(b, publica, True, DADOS), Aparelho(b, publica, False, tema='papel', versao=ANTES)
    ligar(cel, pc)
    ver('a versão de antes e a nova se ligam e ficam iguais', iguais(cel, pc))
    cel.tema('valhalla'); cel.aparencia(); cel.pg.locator('#ap-juntos').click(); cel.fecha(); roda(cel, pc)
    ver('o tema do celular não chega a quem não sabe dele, nem o quebra', pc.vale() == 'papel' and not pc.erros, [pc.vale(), pc.erros])
    pc.mexe('a1', {'titulo': 'Mudado na versão de antes'}); pc.poe(t('n1', 'Marcado na versão de antes')); cel.mexe('a2', {'feito': True}); roda(pc, cel)
    ver('os compromissos vão e vêm entre as duas', cel.vivas()['a1']['titulo'] == 'Mudado na versão de antes' and 'n1' in cel.vivas() and pc.vivas()['a2']['feito'] is True and iguais(cel, pc))
    era = pc.agenda(); pc.versao = None; pc.abrir()
    ver('atualizado, abre com a agenda inteira', pc.agenda() == era)
    roda(pc, cel); ver('e passa a acompanhar o tema do celular', pc.vale() == 'valhalla' and iguais(cel, pc), pc.vale())
    pc.tema('sertao'); roda(pc, cel); ver('nos dois sentidos', cel.vale() == 'sertao', cel.vale())
    return cel, pc


def caminho(b, publica, ctl):
    cel, pc = Aparelho(b, publica, True, DADOS), Aparelho(b, publica, False, versao='v35-antes-do-tempo-que-cabe')
    ligar(cel, pc)
    sai = lambda a, i: a.js('(i) => Nucleo.saidaDe(estado.tarefas.find((t) => t.id === i))', i)
    cel.mexe('a1', {'onde': 'Clube do Sol', 'ida': 40}); roda(cel, pc)
    ver('a versão que não sabe do tempo até lá guarda o que chegou', pc.vivas()['a1'].get('ida') == 40 and iguais(cel, pc) and not pc.erros, [pc.vivas()['a1'], pc.erros])
    pc.js('() => abrirFolha({ id: "a1" })'); pc.pg.fill('#f-titulo', 'Mudado no formulário de antes'); pc.pg.locator('#f-salvar').click(); pc.pg.wait_for_timeout(200); pc.fecha(); roda(pc, cel)
    ver('e mudar outra coisa nela não apaga o tempo até lá', [cel.vivas()['a1'].get(k) for k in ('titulo', 'onde', 'ida')] == ['Mudado no formulário de antes', 'Clube do Sol', 40] and iguais(cel, pc), cel.vivas()['a1'])
    ctl(fora=True); cel.mexe('a1', {'ida': 60}); pc.mexe('a1', {'nota': 'Levar o crachá'})
    for a in (cel, pc): a.sinc()
    ctl(fora=False); roda(cel, pc)
    ver('um muda o tempo e o outro a anotação: ficam as duas', [[a.vivas()['a1'].get(k) for k in ('ida', 'nota')] for a in (cel, pc)] == [[60, 'Levar o crachá']] * 2, [a.vivas()['a1'] for a in (cel, pc)])
    era = pc.agenda(); pc.versao = None; pc.abrir()
    ver('atualizado, ele abre com a agenda inteira e já diz a hora de sair', pc.agenda() == era and sai(pc, 'a1') == {'hora': '09:00', 'vespera': False}, sai(pc, 'a1'))
    ctl(fora=True); cel.mexe('a2', {'onde': 'Casa Verde', 'ida': 20}); cel.pg.wait_for_timeout(30); pc.mexe('a2', {'onde': 'Parque', 'ida': 90})
    for a in (cel, pc): a.sinc()
    ctl(fora=False); roda(cel, pc)
    ver('os dois mudam o lugar: vale o mais novo, com o tempo dele, e nunca o lugar de um com o tempo do outro', [[a.vivas()['a2'].get(k) for k in ('onde', 'ida')] for a in (cel, pc)] == [['Parque', 90]] * 2, [a.vivas()['a2'] for a in (cel, pc)])
    # dar um horário pelo Planejar num aparelho aparece no outro, e desfazer também
    cel.poe(t('sh', 'Trocar o óleo', 0, None)); roda(cel, pc)
    cel.js('() => abrirPlano()'); cel.pg.locator('.pl-item', has_text='Trocar o óleo').locator('.pl-hora').first.click(); cel.pg.wait_for_timeout(200); roda(cel, pc)
    ver('o horário dado no Planejar chega ao outro', bool(pc.vivas()['sh']['hora']) and iguais(cel, pc), pc.vivas()['sh'])
    cel.js('() => fecharPainel()'); cel.pg.locator('#toast button', has_text='Desfazer').first.click(); cel.pg.wait_for_timeout(200); roda(cel, pc)  # o aviso vem quando a folha fecha
    ver('e o Desfazer também', pc.vivas()['sh']['hora'] is None and iguais(cel, pc), pc.vivas()['sh'])
    return cel, pc


def avisos(b, publica, ctl):
    cel, pc = Aparelho(b, publica, True, DADOS, avisa=True), Aparelho(b, publica, False)
    cel.js('() => ligarAvisos()'); cel.pg.wait_for_function('() => lerSincAvisos().okEm && !testando'); ligar(cel, pc)
    cel.js('async () => { await sincronizarJa({ forcar: true }); }'); roda(cel, pc)
    faixa = lambda a: a.js('() => { const f = document.getElementById("parou"); return f.hidden ? null : [f.querySelector("p").textContent, [...f.querySelectorAll("button")].map((x) => x.textContent)]; }')
    visto = lambda a: a.js('() => Object.values(estadoSinc.avisos || {}).map((x) => !!x.sem)')
    pc.mexe('a1', {'hora': '11:00'}); roda(pc, cel)
    ver('ligados: o computador manda os horários ao celular, e nenhuma faixa', visto(pc) == [False] and faixa(pc) is None and faixa(cel) is None, [visto(pc), faixa(pc), faixa(cel)])
    # o "Cancelar inscrição" do aviso: a permissão sai, e o próximo push volta com 410
    ctl(push=410); cel.js('async () => { for (let i = 0; i < 9 && (await pedirTeste()).status === 429; i++) await new Promise((ok) => setTimeout(ok, 1500)); }'); cel.js(  # o servidor aceita um teste a cada 10 s
        '() => { __perm.muda("default"); verOQuePede(); }')
    ver('o celular diz na hora', faixa(cel) == ['Os avisos pararam neste celular', ['Ligar de novo']], faixa(cel))
    pc.sinc(); ver('sem mudança, o computador só confere de hora em hora', visto(pc) == [False])
    pc.js('() => { for (const x of Object.values(estadoSinc.avisos)) x.em -= 3601000; }'); pc.sinc(); pc.sinc()
    ver('passada a hora, ele descobre e diz', visto(pc) == [True] and faixa(pc) == ['O celular parou de avisar', ['Entendi']], [visto(pc), faixa(pc)])
    pc.pg.locator('#parou button').click(); ver('entendi: a faixa sai, e o ponto fica', faixa(pc) is None and pc.js('() => document.getElementById("bt-ajustes").classList.contains("pede")'))
    pc.abrir(); pc.sinc(); ver('e continua assim depois de recarregar', faixa(pc) is None and pc.js('() => pede && pede.tipo') == 'outro', [faixa(pc), pc.js('() => pede')])
    ctl(push=201); cel.pg.locator('#parou button').tap(); cel.pg.wait_for_function('() => !lerSincAvisos().erro && !avisosOcupado && !sincAvisos')
    ver('um toque no celular religa, com os mesmos compromissos, e a faixa passa a oferecer a instalação (v44)', faixa(cel) == ['Avisos ligados de novo', ['Agora não', 'Como instalar']] and iguais(cel, pc), faixa(cel))
    pc.js('() => { while (painel) fecharPainel(); abrirAjustes(); }'); pc.pg.locator('#aj-pede button', has_text='Conferir de novo').click(); pc.pg.wait_for_function('() => !pede || pede.tipo !== "outro"'); pc.fecha()
    ver('e o computador fica sabendo', visto(pc) == [False] and faixa(pc) is None, [visto(pc), faixa(pc)])
    cel.js('() => desligarAvisos()'); cel.pg.wait_for_function('() => !avisosOcupado'); roda(cel, pc); pc.mexe('a2', {'hora': '12:00'}); roda(pc, cel)
    # a oferta de instalar ainda estava na tela do celular: desligados os avisos, ela diria "ligados de novo", e sai junto
    ver('quem desliga os avisos por querer não "parou de avisar"', faixa(pc) is None and faixa(cel) is None and not pc.js('() => pede && pede.tipo === "outro"'), pc.js('() => pede'))
    return cel, pc


def categoria(b, publica, ctl):
    antes, quatro = 'v48-antes-do-trabalho', CATS + [{'id': 'forro', 'nome': 'Forró', 'cor': '#c4659a'}, {'id': 'saude', 'nome': 'Saúde', 'cor': '#80dcb0'}]
    cel, pc = Aparelho(b, publica, True, {**DADOS, 'cats': quatro}, versao=antes), Aparelho(b, publica, False, versao=antes)
    ligar(cel, pc)
    cats, nomes = lambda a: a.js("() => JSON.parse(localStorage['agenda.v1']).cats"), lambda a: a.js('() => estado.cats.map((c) => c.nome)')
    ver('na versão de antes, os dois têm as quatro', cats(cel) == quatro and iguais(cel, pc), [nomes(cel), nomes(pc)])
    era = cel.tarefas()
    pc.versao = None; pc.abrir(); roda(pc, cel); nova = {'id': 'trabalho', 'nome': 'Trabalho', 'cor': '#5bb8bd'}
    ver('o computador atualiza: Trabalho entra por último, e chega ao celular que ainda não atualizou', cats(pc) == cats(cel) == quatro + [nova], [nomes(pc), nomes(cel)])
    ver('nenhum compromisso muda por isso, e não há o que desfazer', cel.tarefas() == pc.tarefas() == era and pc.js('() => passos.length') == 0 and not cel.erros, cel.erros)
    pc.poe(t('w1', 'Embarque', 3, '06:00', cat='trabalho')); roda(pc, cel)
    ver('a versão de antes mostra o compromisso na categoria nova', cel.js('() => catDe(estado.tarefas.find((t) => t.id === "w1")).nome') == 'Trabalho' and iguais(cel, pc))
    cel.versao = None; cel.abrir(); roda(cel, pc)
    ver('o celular atualiza depois: continua uma só', cats(cel) == cats(pc) == quatro + [nova] and iguais(cel, pc), [nomes(cel), nomes(pc)])
    cel.js('() => abrirFolha(null)'); cel.pg.wait_for_selector('#f-cats .chip'); grade = lambda: cel.js('() => { const r = [...document.querySelectorAll("#f-cats .chip")].map((c) => c.getBoundingClientRect()); return [r.length, Math.round(r[r.length - 1].width), Math.round(r[1].right - r[0].left), Math.round(r[1].width)]; }')
    g = grade(); ver('na folha, a quinta ocupa a fila inteira: a grade não tem buraco', g[0] == 5 and g[1] == g[2] > g[3] * 1.9, g); cel.fecha()
    cel.js('() => { estado.cats = Nucleo.salvarCat(estado.cats, { id: "trabalho", nome: "Embarcado", cor: "#c35c51" }).cats; salvar(); render(); }'); roda(cel, pc)
    for a in (cel, pc): a.abrir()
    roda(cel, pc)
    ver('o nome e a cor que a pessoa deu ficam, nos dois, ao abrir de novo', [cats(a)[4] for a in (cel, pc)] == [{'id': 'trabalho', 'nome': 'Embarcado', 'cor': '#c35c51'}] * 2 and len(cats(pc)) == 5, [nomes(cel), nomes(pc)])
    pc.js('() => { const r = Nucleo.apagarCat(estado, "trabalho", "pessoal"); estado.cats = r.cats; estado.tarefas = r.tarefas; salvar(); render(); }'); roda(pc, cel)
    for a in (cel, pc): a.abrir()
    roda(cel, pc)
    cel.js('() => abrirFolha(null)'); cel.pg.wait_for_selector('#f-cats .chip'); g = grade(); ver('e, com quatro de novo, a grade volta a ser de duas em duas', g[0] == 4 and g[1] == g[3], g); cel.fecha()
    ver('apagada, sai dos dois e não volta sozinha; o compromisso fica', cats(cel) == cats(pc) == quatro and cel.vivas()['w1']['cat'] == 'pessoal' and iguais(cel, pc), [nomes(cel), nomes(pc)])
    return cel, pc


servidor = subprocess.Popen(['node', str(RAIZ / 'testes/tela/servidor_local.mjs')], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
try:
    PORTA, publica = servidor.stdout.readline().split()
    ctl = lambda **x: json.loads(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{PORTA}/_teste/ctl', data=json.dumps(x).encode()), timeout=10).read())
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--disable-features=LocalNetworkAccessChecks'])  # a página vem de um route, sem endereço de rede, e o navegador barraria o pedido dela a este computador
        for parte in ((tema, conflitos, versao, caminho, avisos, categoria) if PARTE == 'tudo' else (globals()[PARTE],)):
            aparelhos = parte(b, publica, ctl)
            ver(f'{parte.__name__}: sem erro nas páginas', not aparelhos[0].erros + aparelhos[1].erros, aparelhos[0].erros + aparelhos[1].erros)
            guardado = json.dumps(ctl())
            ver(f'{parte.__name__}: o servidor só vê registros trancados', len(ctl()['itens']) > 5 and not any(x in guardado for x in ('Coisa', 'Mudado', 'Mercado', 'valhalla', 'pessoal')))
            for a in aparelhos: a.c.close()
        b.close()
finally: servidor.kill()
print(f'{certas} certas, {erradas} erradas')
sys.exit(1 if erradas else 0)
