# computador.py: a Agenda no computador, num navegador de verdade, com uma semana inventada (ver DESKTOP_DESIGN.md). Nada sai para a rede.
#   geometria  colunas, horas, alturas e controles, em 27 combinações de janela e zoom, nas seis visualizações (geometria:1/4 roda uma parte)
#   casca      a barra não sai do lugar ao trocar de visualização; as colunas presas ou por cima, em cada largura
#   mouse      marcar, arrastar, esticar, copiar, botão direito e o Mês
#   teclado    ir, marcar, mover, esticar, renomear, desfazer, comandos, e as letras que não valem enquanto se escreve
#   filtros    o escondido continua ocupando; combinações; horário livre; o que fica guardado
#   colunas    a largura das duas colunas: com o mouse, com as teclas, de volta à de fábrica, guardada, e nunca no lugar da agenda
#   varios     o que dura vários dias é uma faixa só, na mesma linha em todas as colunas
#   hoje       o que vem, o tempo livre, os atrasados e o Planejar estão à vista em toda janela, uma vez só, e nada se encosta na barra
#   aolado     (v47) com a Agenda na tela, a coluna do dia não repete a lista: mostra o mapa da semana e os vãos livres do dia
# Precisa do Playwright: python testes/tela/computador.py [parte] [pasta do app]
import json, sys, urllib.parse
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

PARTES = ['geometria', 'casca', 'mouse', 'teclado', 'filtros', 'colunas', 'varios', 'hoje', 'aolado']
args = sys.argv[1:]
parte, _, fatia = (args.pop(0) if args and args[0].split(':')[0] in PARTES else '').partition(':')
RAIZ = Path(args[0]) if args else Path(__file__).resolve().parents[2]
HOJE = date(2026, 12, 16)  # uma quarta-feira, às 10:20
CATS = [{'id': 'casa', 'nome': 'Pessoal', 'cor': '#7f9ff0'}, {'id': 'torra', 'nome': 'Torrefação', 'cor': '#ba744d'},
        {'id': 'forro', 'nome': 'Forró', 'cor': '#c4659a'}, {'id': 'saude', 'nome': 'Saúde', 'cor': '#80dcb0'}]
certos, erros = 0, []


def dia(n): return (HOJE + timedelta(days=n)).isoformat()


def ok(nome, vale, extra=''):
    global certos
    if vale: certos += 1
    else: erros.append(f'{nome} {extra}'.strip())


def semana():
    o = []
    def t(titulo, n, hora=None, fim=None, cat='casa', **x):
        o.append({'id': f'c{len(o)}', 'titulo': titulo, 'data': dia(n), 'hora': hora, 'cat': cat, 'feito': n < 0, 'criadoEm': 1700000000000 + len(o), 'nota': '', 'fotos': [], **({'fim': fim} if fim else {}), **x})
    for n in range(-14, 28):
        s = (HOJE + timedelta(days=n)).weekday()
        if s in (1, 2, 5): t('Musculação', n, '06:30', '07:30', 'saude')
        if s in (0, 4): t('Hyrox', n, '07:00', '08:00', 'saude')
        if s == 2: t('Aula de acordeão', n, '19:00', '20:00', 'forro')
    t('Comprar sacaria', 0, cat='torra')
    t('Torra do Bourbon Amarelo, lote 1', 0, '08:00', '09:15', 'torra'); t('Torra do lote 2', 0, '09:30', '10:45', 'torra'); t('Torra do lote 3', 0, '11:00', '12:15', 'torra')
    t('Consulta', 0, '14:00', '14:45', 'saude', onde='Clínica'); t('Ligar para o banco', 0, '15:00', '15:15'); t('Entrega de café', 0, '15:30', '17:00', 'torra')
    t('Degustação com clientes', 1, '09:00', '11:00', 'torra'); t('Receber o café verde', 1, '10:00', '10:30', 'torra'); t('Visita do técnico', 1, '10:15', '12:00', 'torra')  # três se sobrepõem
    t('Tomar remédio', 1, '13:00', '13:05', 'saude'); t('Jantar', 1, '20:00')  # cinco minutos; sem término
    t('Reunião com fornecedor', 2, '10:00', '11:30', 'torra'); t('Baile', 2, '22:00', '02:00', 'forro')  # atravessa a meia-noite
    t('Feira de cafés', 3, '08:00', '20:00', 'torra'); t('Passagem de som e montagem do palco com a banda inteira no teatro', 3, '16:00', '17:00', 'forro'); t('Aniversário', 3)
    t('Viagem', 5, '06:00', '10:00'); t('Volta da viagem', 6, '16:00', '20:00')  # o domingo, dia 4, fica vazio
    for i in range(22): t(f'Tarefa curta {i + 1}', 12, f'{7 + i // 2:02d}:{30 * (i % 2):02d}', f'{7 + i // 2:02d}:{30 * (i % 2) + 25:02d}', 'torra')  # um dia lotado
    return o


class App:
    def __init__(s, b, larg, alt, zoom=1, prefs=None, hora='10:20'):
        s.erros = []
        s.c = b.new_context(viewport={'width': round(larg / zoom), 'height': round(alt / zoom)}, device_scale_factor=zoom, service_workers='block', locale='pt-BR', reduced_motion='reduce')
        s.c.route('**/*', lambda r: s.serve(r) if 'localhost:8765' in r.request.url else r.abort())
        s.p = s.c.new_page()
        s.p.on('pageerror', lambda e: s.erros.append(str(e)))
        g = {'agenda.v1': json.dumps({'versao': 1, 'tarefas': semana(), 'cats': CATS}), 'agenda.tema': 'papel', 'agenda.aba': 'semana', **(prefs or {})}
        s.p.add_init_script('(g => { if (sessionStorage.posto) return; sessionStorage.posto = 1; for (const k in g) localStorage.setItem(k, g[k]); })(' + json.dumps(g) + ')')
        s.p.clock.install(time=f'2026-12-16T{hora}:00')
        s.p.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        s.p.wait_for_selector('#corpo > *')
        s.passa(600)

    def serve(s, route):
        f = RAIZ / (urllib.parse.urlparse(route.request.url).path[len('/agenda/'):] or 'index.html')
        if not f.is_file(): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=f.read_bytes(), content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(f.suffix[1:], 'image/png'))

    def passa(s, ms=300): s.p.clock.run_for(ms); s.p.wait_for_timeout(20)
    def js(s, q, *a): return s.p.evaluate(q, *a)
    def tecla(s, *ts):
        for k in ts: s.p.keyboard.press(k); s.passa(250)
    def escreve(s, texto): s.p.keyboard.type(texto); s.passa(500)
    def tarefas(s, titulo=None): return [t for t in s.js("JSON.parse(localStorage['agenda.v1']).tarefas") if not t.get('apagadoEm') and titulo in (None, t['titulo'])]
    def vista(s): return s.js("document.querySelector('#tabs [aria-current]').textContent.trim() + ' ' + document.querySelector('#rotulo-dias').textContent")
    def folha(s): return s.js("[document.querySelector('#folha').matches('.compacta.aberta'), document.querySelector('#f-q-dia').textContent, document.querySelector('#f-ini').value, document.querySelector('#f-fim').value]")
    def ponto(s, n, hhmm):  # o lugar de uma hora de um dia, na tela
        x, y, h = s.js("""(d) => { const r = document.querySelector(`.col[data-data="${d}"] .col-horas`).getBoundingClientRect();
          return [r.left + r.width / 2, r.top, parseFloat(document.querySelector('.week.horas').style.getPropertyValue('--hora-h'))]; }""", dia(n))
        return x, y + (int(hhmm[:2]) + int(hhmm[3:]) / 60) * h
    def bloco(s, ident, borda=False):  # o alto de um compromisso, ou a borda de baixo dele
        x, y, pe = s.js("(id) => { const r = document.querySelector(`.bloco[data-id=\"${id}\"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top, r.bottom]; }", ident)
        return (x, pe - 3) if borda else (x, y + 10)
    def arrasta(s, de, ate, tecla=None):
        m = s.p.mouse
        m.move(*de); m.down()
        if tecla: s.p.keyboard.down(tecla)
        m.move(de[0] + 8, de[1] + 8, steps=3); m.move(*ate, steps=8); s.passa(80); m.up()
        if tecla: s.p.keyboard.up(tecla)
        s.passa(350)
    def fecha(s): ok('sem erro na página', not s.erros, str(s.erros[:2])); s.c.close()


MEDE = r"""(vista) => {
  const o = [], q = (s, e = document) => [...e.querySelectorAll(s)], caixa = (e) => e.getBoundingClientRect();
  const vis = (e) => { const r = caixa(e), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden'; };
  const corpo = document.getElementById('corpo'), rc = caixa(corpo), pe = Math.min(rc.bottom, innerHeight), nome = (e) => e.id || e.textContent.trim().slice(0, 20) || e.className;
  if (document.documentElement.scrollWidth > innerWidth + 1) o.push('a janela rola de lado');
  if (corpo.scrollWidth > corpo.clientWidth + 1) o.push('a agenda rola de lado');
  // a barra do alto: tudo dentro da janela, nada por cima de nada
  const barra = q('.top button,#rotulo-mes,#rotulo-dias').filter(vis);
  barra.forEach((a, i) => { const x = caixa(a);
    if (x.left < -1 || x.right > innerWidth + 1) o.push('fora da janela: ' + nome(a));
    for (const b of barra.slice(i + 1)) { const y = caixa(b); if (!a.contains(b) && !b.contains(a) && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) o.push(nome(a) + ' por cima de ' + nome(b)); } });
  for (const b of q('.top button,.lado button:not(.lm-dia),.resumo button,#corpo button').filter((e) => vis(e) && !e.closest('.bloco,.cm'))) { const r = caixa(b); if (r.width < 24 || r.height < 24) o.push('alvo menor que 24: ' + nome(b)); }
  if (vista === 'semana') {
    const s = corpo.querySelector('.week.horas'), cols = q('.col', s), H = parseFloat(s.style.getPropertyValue('--hora-h')), larg = cols.map((c) => caixa(c).width);
    if (Math.max(...larg) - Math.min(...larg) > 1) o.push('colunas desiguais');
    const ts = Object.fromEntries(JSON.parse(localStorage['agenda.v1']).tarefas.map((t) => [t.id, t])), min = (h) => h.slice(0, 2) * 60 + +h.slice(3);
    for (const c of cols) { const alto = caixa(c.querySelector('.colh')), horas = caixa(c.querySelector('.col-horas'));
      if (Math.abs(alto.left - horas.left) > 1 || Math.abs(alto.right - horas.right) > 1) o.push('o nome do dia fora da coluna dele');
      for (const b of q('.bloco[data-id]', c)) { const t = ts[b.dataset.id], r = caixa(b), nm = b.querySelector('.ti'), ti = caixa(nm), hr = b.querySelector('.t');
        if (hr && getComputedStyle(hr).display === 'none') o.push('a hora fora do nome falado: ' + t.titulo);
        if (!b.matches('.curto') && hr && caixa(hr).width > 2 && nm.clientHeight > 0 && Math.round((nm.scrollHeight - nm.clientHeight) / 16) === 1) o.push('nome cortado, com a linha da hora à mão: ' + t.titulo); // o nome vale mais do que a hora
        const ck = b.querySelector('.ck'), ce = getComputedStyle(ck), faixa = document.createRange(); faixa.selectNodeContents(nm);
        if (ce.display !== 'none' && ce.visibility !== 'hidden' && +ce.opacity) { const k = caixa(ck.querySelector('i'));
          if ([...faixa.getClientRects()].some((f) => Math.min(f.right, ti.right) > k.left + 1 && f.left < k.right && Math.min(f.bottom, ti.bottom, k.bottom) - Math.max(f.top, k.top) > 2)) o.push('o círculo em cima do nome: ' + t.titulo); }
        if (t.data === c.dataset.data) {
          if (Math.abs(r.top - horas.top - min(t.hora) / 60 * H) > 2.5) o.push('fora da hora: ' + t.titulo);
          if (t.fim) { const d = min(t.fim) - min(t.hora), alt = (d > 0 ? d : 1440 - min(t.hora)) / 60 * H; if (alt > 26 && Math.abs(r.height - alt) > 4) o.push('altura diferente do tempo: ' + t.titulo); }
          else if (H > 26 && r.height > H + 1 && b.querySelector('.ti').textContent.length < 12) o.push('sem término, passa da hora sem precisar: ' + t.titulo); }
        const x = Math.min(ti.left + 14, ti.right - 2), y = Math.min(ti.top + 7, ti.bottom - 2), e = y > rc.top + 90 && y < pe - 40 ? document.elementFromPoint(x, y) : null; // o começo do nome, nunca tapado
        if (e && !b.contains(e) && !e.closest('.alem,.resumo,.lado,.solto')) o.push('nome tapado: ' + t.titulo); } }
    const rg = q('.regua-horas span:not(.ag)', s).map((e) => caixa(e)); if (Math.abs(rg[5].top - rg[2].top - 3 * H) > 1) o.push('a régua fora de passo com a grade');
  }
  if (vista === 'mes') {
    const cs = q('.grid .cell'), r = cs.map(caixa), nomes = q('.grid .wd'), dif = (v) => Math.max(...v) - Math.min(...v);
    if (cs.length % 7) o.push('semana incompleta');
    if (dif(r.slice(0, 7).map((x) => x.width)) > 1.5 || dif(r.map((x) => x.height)) > 1.5) o.push('células desiguais');
    nomes.forEach((w, i) => { if (Math.abs(caixa(w).left - r[i].left) > 1.5) o.push('o nome do dia fora da coluna dele'); });
    cs.forEach((c, i) => { const u = c.querySelector('.cm')?.lastElementChild; if (u && caixa(u).bottom > r[i].bottom + 1) o.push('nome sai da célula'); });
  }
  return [...new Set(o)];
}"""


def geometria(b):
    tams = [(w, h, 1) for w, h in [(1024, 768), (1280, 720), (1280, 800), (1366, 768), (1440, 900), (1536, 864), (1600, 900), (1920, 1080), (2560, 1440), (3440, 1440), (3840, 2160), (640, 720), (768, 720), (900, 720), (960, 720)]]
    tams += [(w, h, z) for w, h in [(1920, 1080), (1366, 768)] for z in (.9, 1.1, 1.25, 1.5, 1.75, 2)]
    i, n = map(int, fatia.split('/')) if fatia else (1, 1)
    for w, h, z in tams[i - 1::n]:
        a = App(b, w, h, z)
        for k, v in [('d', 'semana'), ('3', 'semana'), ('w', 'semana'), ('m', 'mes'), ('a', 'linha'), ('l', 'listas')]:
            a.tecla(k)
            r = a.js(MEDE, v)
            ok(f'{w}x{h} a {z:.0%}, {k.upper()}:', not r, '; '.join(r[:4]))
        a.fecha()


def casca(b):
    onde = "[...document.querySelectorAll('.top button,#rotulo-mes')].filter((x) => x.offsetParent && !x.closest('#tabs,.dock')).map((x) => [x.id, Math.round(x.getBoundingClientRect().left)])"
    mudos = r"""() => { const s = { dom: 'domingo', seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', 'sáb': 'sábado' }, lim = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      return [...document.querySelectorAll('.lc-marca,.colh-dia')].filter((e) => e.offsetParent).map((e) => [lim([...e.querySelectorAll('small,span,.lc-nome,.lc-n')].filter((x) => !x.children.length && x.offsetParent && !x.closest('.carga')).map((x) => s[x.textContent] || x.textContent).join(' ')), lim(e.getAttribute('aria-label') || e.textContent)]).filter(([v, n]) => !n.includes(v)).map((x) => x.join(' <> ')); }"""
    coluna = """(q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(), k = document.getElementById('corpo').getBoundingClientRect(), alto = document.querySelector('.top').getBoundingClientRect().bottom;
      return r.width && { solta: getComputedStyle(e).position === 'absolute', inteira: Math.abs(r.top - alto) <= 1 && Math.abs(innerHeight - r.bottom) <= 1 && r.left >= -1 && r.right <= innerWidth + 1, tapa: Math.min(r.right, k.right) - Math.max(r.left, k.left) > 1 }; }"""
    for w, h in [(640, 700), (900, 700), (1024, 768), (1200, 800), (1366, 768), (1500, 900), (1920, 1080)]:
        a = App(b, w, h)
        base = dict(a.js(onde))
        for k in '3dmalw':
            a.tecla(k)
            ok(f'{w}: a barra parada em {k.upper()}', all(abs(x - base.get(i, x)) <= 1 for i, x in a.js(onde)), str(a.js(onde)))
            ok(f'{w}: o nome falado diz o que se lê, em {k.upper()}', not a.js(mudos), str(a.js(mudos)[:3]))
        for q, bt, presa in [('.lado', '#bt-lado', w >= 1024), ('.resumo', '#bt-resumo', w >= 1200)]:
            if not a.js(coluna, q): a.p.click(bt); a.passa()
            r = a.js(coluna, q)
            ok(f'{w}: {q} inteira, {"presa" if presa else "por cima"}', r and r['inteira'] and r['solta'] != presa and r['tapa'] != presa, str(r))
            a.p.click(bt); a.passa()
            ok(f'{w}: {q} fecha', not a.js(coluna, q))
        a.fecha()
    a = App(b, 1366, 768); dica = "[...document.querySelectorAll('.lado .dica-aba')].filter((x) => x.offsetParent).length"; ok('a primeira vez: uma dica, na coluna da esquerda', a.js(dica) == 1 and a.js("document.querySelectorAll('.dica-aba').length") == 1)
    a.p.locator('.lado .dica-aba button').press('Enter'); ok('fechada, a dica some e o foco vai para a primeira categoria', a.js(dica) == 0 and a.js("document.activeElement.className") == 'lc-marca')
    a.p.reload(); a.p.wait_for_selector('#corpo > *'); ok('a dica fechada não volta', a.js(dica) == 0 and not a.erros, str(a.erros[:2])); a.fecha()
    a = App(b, 1366, 768); ok('só o dia cheio tem a carga em letra forte', a.js("[...document.querySelectorAll('.colh .carga.cheio')].map((x) => x.closest('.col').dataset.data)") == [dia(3)]); a.fecha()
    # ao abrir, a hora de agora e o que vem depois dela estão à vista, a qualquer hora do dia
    for hora in ['00:10', '06:10', '12:40', '18:20', '21:35', '23:20']:
        a = App(b, 1366, 768, hora=hora)
        r = a.js("""() => { const s = document.querySelector('.week.horas'), H = parseFloat(s.style.getPropertyValue('--hora-h')), l = document.querySelector('.agora-h').getBoundingClientRect().top, c = document.getElementById('corpo'), k = c.getBoundingClientRect(), g = s.querySelector('.col-horas').getBoundingClientRect();
          return [(l - k.top - parseFloat(c.style.scrollPaddingTop)) / H, (k.bottom - l) / H, (g.bottom - l) / H]; }""")
        ok(f'às {hora}, o que vem depois está à vista', r[0] > 0 and r[1] >= min(2, r[2]) - .05, str(r)); a.fecha()
    a = App(b, 1366, 768); a.js('porEscala(96)'); a.passa()
    ok('o nome de um compromisso longo acompanha a rolagem', a.js("""() => { const c = document.getElementById('corpo'), lim = c.getBoundingClientRect().top + parseFloat(c.style.scrollPaddingTop), b = [...document.querySelectorAll('.bloco')].find((x) => x.textContent.includes('Feira')); c.scrollTop += b.getBoundingClientRect().top - lim + 200;
      const t = b.querySelector('.ti').getBoundingClientRect(), r = b.getBoundingClientRect(); return r.top < lim - 150 && t.top >= lim - 1 && t.bottom <= r.bottom; }""")); a.fecha()


def mouse(b):
    a = App(b, 1440, 900); m = a.p.mouse
    n = len(a.tarefas())
    m.click(*a.ponto(4, '15:05')); a.passa()
    ok('um clique no vazio abre a folha pequena, no dia e na hora', a.folha()[0] and a.folha()[2] == '15:00' and '20' in a.folha()[1], str(a.folha()))
    a.escreve('Estudo de sanfona'); a.tecla('Enter'); a.passa()
    ok('Enter grava um só', len(a.tarefas()) == n + 1 and a.tarefas('Estudo de sanfona')[0]['data'] == dia(4))
    x, y = a.ponto(4, '09:00'); a.arrasta((x, y + 1), a.ponto(4, '10:30'))
    ok('arrastar no vazio marca do começo ao fim', a.folha()[2:] == ['09:00', '10:30'], str(a.folha()))
    a.tecla('Escape'); ok('Esc não grava', len(a.tarefas()) == n + 1)
    alvo = a.tarefas('Consulta')[0]['id']; ve = lambda: [(t['data'], t['hora'], t.get('fim')) for t in a.tarefas('Consulta')]
    a.arrasta(a.bloco(alvo, True), a.ponto(0, '15:30')); ok('a borda de baixo muda o fim', ve() == [(dia(0), '14:00', '15:30')], str(ve()))
    a.tecla('Control+z'); ok('Ctrl+Z devolve', ve() == [(dia(0), '14:00', '14:45')], str(ve()))
    alto = a.js('$corpo.scrollTop'); x, y = a.ponto(0, '16:00'); a.arrasta(a.bloco(alvo), (x, y + 10)); a.tecla('Control+z')
    ok('desfazer não tira a grade do lugar', ve() == [(dia(0), '14:00', '14:45')] and alto > 0 and a.js('$corpo.scrollTop') == alto, str((alto, a.js('$corpo.scrollTop'), ve())))
    x, y = a.bloco(alvo); m.move(x, y); m.down(); m.move(x + 2, y + 2); m.up(); a.passa(); ok('tremer a mão não muda nada', ve() == [(dia(0), '14:00', '14:45')]); a.tecla('Escape')
    x, y = a.ponto(1, '14:00'); a.arrasta(a.bloco(alvo), (x, y + 10)); ok('arrastar leva a outro dia, com a mesma duração', ve() == [(dia(1), '14:00', '14:45')], str(ve()))
    x, y = a.ponto(4, '14:00'); a.arrasta(a.bloco(alvo), (x, y + 10), 'Control'); ok('Ctrl e arrastar deixa uma cópia', sorted(ve()) == [(dia(1), '14:00', '14:45'), (dia(4), '14:00', '14:45')], str(ve()))
    m.click(*a.bloco(alvo), button='right'); a.passa()
    itens = a.js("[...document.querySelectorAll('#menu button')].map((x) => x.textContent)"); ok('o menu do compromisso, com Apagar no fim', len(itens) >= 8 and 'Apagar' in itens[-1], str(itens))
    a.p.locator('#menu button', has_text='Categoria').click(); a.passa(); a.p.locator('#menu button', has_text='Forró').click(); a.passa()
    ok('o menu troca a categoria', [t['cat'] for t in a.tarefas('Consulta') if t['id'] == alvo] == ['forro'])
    # numa série, só o tocado muda; e o aviso oferece levar a hora aos próximos, que voltam juntos com Ctrl+Z
    a.js("() => { const t = estado.tarefas.find((x) => x.titulo === 'Estudo de sanfona'); aplicarLista(Nucleo.editarOcorrencia(estado.tarefas, t.id, {}, { regra: { freq: 'semana', intervalo: 1, dias: [0], inicio: t.data, fim: { tipo: 'nunca' } } }, hojeIso(), new Date()).tarefas); render(); }"); a.passa()
    horas = lambda: [t['hora'] for t in sorted(a.tarefas('Estudo de sanfona'), key=lambda t: t['data'])[:3]]; um = sorted(a.tarefas('Estudo de sanfona'), key=lambda t: t['data'])[0]['id']
    x, y = a.ponto(4, '17:00'); a.arrasta(a.bloco(um), (x, y + 10)); ok('numa série, arrastar muda só este', horas() == ['17:00', '15:00', '15:00'], str(horas()))
    a.p.locator('#toast button', has_text='Nos próximos também').click(); a.passa(); ok('"Nos próximos também" leva a hora aos próximos', horas() == ['17:00'] * 3, str(horas()))
    a.tecla('Control+z'); ok('Ctrl+Z devolve a série inteira', horas() == ['15:00'] * 3, str(horas()))
    # o que não tem hora, da coluna do dia para a grade
    a.p.click('#bt-resumo') if not a.js("document.querySelector('#resumo').offsetWidth") else None; a.passa()
    r = a.p.locator('#resumo .mini', has_text='Comprar sacaria').first; r.scroll_into_view_if_needed(); r = r.bounding_box(); x, y = a.ponto(2, '16:00'); a.arrasta((r['x'] + 90, r['y'] + 10), (x, y + 4))
    t = a.tarefas('Comprar sacaria')[0]; ok('o sem hora ganha hora ao ser levado à grade', t['data'] == dia(2) and (t['hora'] or '')[:2] in ('15', '16'), str((t['data'], t['hora'])))
    # o Mês
    a.tecla('m')
    nome = lambda n, t: a.js("([d, t]) => { const r = [...document.querySelectorAll(`.cell[data-data=\"${d}\"] .cm [data-id]`)].find((x) => x.textContent.includes(t)).getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }", [dia(n), t])
    cel = lambda n: a.js("(d) => { const r = document.querySelector(`.cell[data-data=\"${d}\"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 14]; }", dia(n))
    a.arrasta(nome(2, 'fornecedor'), cel(6)); t = a.tarefas('Reunião com fornecedor')[0]; ok('no Mês, o nome levado muda o dia, e a hora fica', (t['data'], t['hora'], t['fim']) == (dia(6), '10:00', '11:30'), str(t))
    m.click(*nome(6, 'fornecedor')); a.passa(); ok('um clique no nome abre a ficha', a.js("document.querySelector('#ficha.aberta h2')?.textContent") == 'Reunião com fornecedor'); a.tecla('Escape')
    m.dblclick(*cel(4)); a.passa(); ok('dois cliques num dia do Mês marcam nele', a.folha()[0] and '20' in a.folha()[1], str(a.folha())); a.tecla('Escape')
    r = a.js(f"document.querySelector('.cell[data-data=\"{dia(12)}\"] .cm b').getBoundingClientRect().toJSON()"); m.click(r['x'] + 8, r['y'] + 6); a.passa()
    ok('"mais" mostra o dia inteiro, sem mexer na grade', a.js("document.querySelectorAll('#menu button').length") >= 22 and a.vista().startswith('Mês')); a.tecla('Escape')
    a.fecha()
    # o cartão do compromisso nunca tapa o nome nem a hora dele, nem numa Agenda de ponta a ponta
    a = App(b, 1366, 768); a.tecla('a')
    for q in ['Consulta', 'Torra do lote 3', 'Entrega de café']:
        a.p.locator('#corpo .task .abrir', has_text=q).first.click(); a.passa()
        r = a.js("(q) => { const f = document.querySelector('#ficha').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(document.querySelector('#corpo .na-ficha .ti').firstChild); const l = g.getBoundingClientRect(); return [f.left, f.top, f.right, f.bottom, l.left, l.top, l.right, l.bottom].map(Math.round); }", q)
        ok('o cartão não tapa o nome: ' + q, (r[0] >= r[6] or r[3] <= r[5] or r[1] >= r[7]) and r[1] >= 0 and r[3] <= 768, str(r)); a.tecla('Escape')
    a.fecha()


def teclado(b):
    a = App(b, 1600, 900); k = a.p.keyboard
    for t, quer in [('m', 'Mês'), ('d', 'Dia'), ('3', '3 dias'), ('a', 'Agenda'), ('l', 'Listas'), ('w', 'Semana')]: a.tecla(t); ok('tecla ' + t, a.vista().startswith(quer), a.vista())
    a.tecla('j', 'j'); v = a.vista(); a.tecla('k'); v2 = a.vista(); a.tecla('t'); ok('J, K e T', '30' in v and '23' in v2 and '16' in a.vista(), v + v2)
    a.tecla('c'); a.escreve('Ensaio com o quarteto quinta 19h30 às 21h'); f = a.folha(); ok('C e uma frase', f[0] and '17' in f[1] and f[2:] == ['19:30', '21:00'], str(f)); a.tecla('Enter')
    ve = lambda t='Ensaio com o quarteto': [(x['data'], x['hora'], x.get('fim')) for x in a.tarefas(t)]
    ok('Enter grava', ve() == [(dia(1), '19:30', '21:00')], str(ve()))
    a.js("(id) => document.querySelector(`.bloco[data-id=\"${id}\"] .abrir`).focus()", a.tarefas('Ensaio com o quarteto')[0]['id'])
    a.tecla('Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight', 'Control+ArrowDown'); ok('Shift e Ctrl com as setas levam e esticam', ve() == [(dia(2), '20:00', '21:45')], str(ve()))
    a.tecla('F2'); k.type('Ensaio geral'); a.tecla('Enter'); ok('F2 muda o nome', len(ve('Ensaio geral')) == 1)
    a.tecla('f'); ok('F marca como feito', a.tarefas('Ensaio geral')[0]['feito']); a.tecla('f')
    a.tecla('Control+d'); ok('Ctrl+D põe outro logo depois', sorted(x[1] for x in ve('Ensaio geral')) == ['20:00', '21:45'], str(ve('Ensaio geral')))
    a.tecla('Delete'); u = len(ve('Ensaio geral')); a.tecla('Control+z'); d = len(ve('Ensaio geral')); a.tecla('Control+Shift+z'); ok('Delete, desfazer e refazer', (u, d, len(ve('Ensaio geral'))) == (1, 2, 1), str((u, d)))
    n = len(a.tarefas())
    a.tecla('Control+k'); ok('Ctrl+K abre os comandos', a.js("document.querySelector('.paleta').open && document.activeElement.matches('.paleta input')"))
    k.type('mes'); a.tecla('Enter'); ok('um comando pelo nome', a.vista().startswith('Mês'), a.vista())
    a.tecla('w', 'Control+k'); k.type('reunião com a equipe amanhã 16h'); a.tecla('Enter'); a.passa(); ok('uma frase nos comandos passa pela folha, e não grava sozinha', a.folha()[2] == '16:00' and len(a.tarefas()) == n, str(a.folha())); a.tecla('Escape')
    # uma pergunta ou um pedido, escrito nos comandos, é com o secretário: sem microfone, e com as confirmações dele
    a.js("() => { window.ouviu = 0; const f = ouvirFrase; ouvirFrase = (...x) => { window.ouviu++; return f(...x); }; }")
    a.tecla('Control+k'); k.type('apaga a torra do lote 3'); a.passa(); a.tecla('Enter'); a.passa()
    ok('um pedido nos comandos abre o secretário, que confirma antes', a.js("[document.querySelector('#fala').classList.contains('aberta'), document.querySelector('#fa-resposta').innerText.includes('Torra do lote 3'), window.ouviu]") == [True, True, 0] and len(a.tarefas()) == n, a.js("document.querySelector('#fala').innerText")[:200])
    a.tecla('Escape', 'Escape'); a.tecla('Control+k'); k.type('dentista sexta 9h'); a.passa(); ok('marcar continua sendo marcar', 'Marcar' in a.js("document.querySelector('.paleta [role=option]').textContent")); a.tecla('Escape', 'Escape')
    a.tecla('?'); ok('? mostra os atalhos', a.js("document.querySelector('.atalhos').open")); a.tecla('Escape')
    a.tecla('/'); a.escreve('feira'); a.tecla('ArrowDown', 'Enter'); ok('a busca leva até o dia e destaca', a.js("document.querySelector('#corpo .na-ficha .ti')?.textContent") == 'Feira de cafés')
    a.tecla('Escape'); ok('fechar o achado volta à busca, com o que se escreveu', a.js("document.querySelector('#busca').classList.contains('aberta') && document.querySelector('#bu-q').value") == 'feira'); a.tecla('Escape')
    a.tecla('c'); a.escreve('wma'); ok('as letras não valem enquanto se escreve, e o nome começa com maiúscula', a.js("document.querySelector('#f-titulo').value") == 'Wma' and a.vista().startswith('Semana'))
    a.tecla('Control+a', 'Delete'); a.escreve('eBay'); ok('corrigida a primeira letra, fica como a pessoa quis', a.js("document.querySelector('#f-titulo').value") == 'eBay'); a.tecla('Escape', 'Escape')
    ok('o foco do teclado no que está preso no alto não rola a grade', a.js("() => { if (folha) return 'folha aberta'; $corpo.scrollTop = 200; for (const b of document.querySelectorAll('.colh-dia,.colh .livre')) b.focus(); return $corpo.scrollTop; }") == 200)
    a.fecha()
    a = App(b, 1600, 900, prefs={'agenda.mesa': json.dumps({'teclas': False})}); a.tecla('m'); ok('desligadas, as letras não fazem nada', a.vista().startswith('Semana')); a.tecla('Control+k'); ok('e o Ctrl+K continua', a.js("document.querySelector('.paleta').open")); a.fecha()


def filtros(b):
    a = App(b, 1600, 900); p = a.p
    n = "document.querySelectorAll('.horas .bloco[data-id]').length"; riscos = "document.querySelectorAll('.horas .escondido').length"; vaos = lambda: a.js("[...document.querySelectorAll('#resumo .rs-vao')].map((x) => x.textContent)")
    antes, livres, dados = a.js(n), vaos(), a.tarefas()
    ok('cada categoria diz o tempo que leva', a.js("[...document.querySelectorAll('.lc-cat')].map((x) => x.querySelector('.lc-n').textContent)")[2] == '6 h', a.js("document.querySelector('.lado-cats').innerText"))
    p.click('[data-f="cat:forro"]'); a.passa()
    ok('a categoria escondida sai da grade, e deixa a marca', a.js(n) == antes - 4 and a.js(riscos) == 4, str((antes, a.js(n), a.js(riscos))))
    ok('o que está escondido continua ocupado', any('Ocupado' in v and '19:00' in v for v in vaos()) and [v for v in vaos() if 'Ocupado' not in v] == livres, str(vaos()))
    ok('e a barra avisa', a.js("!document.querySelector('#bt-filtro').hidden && document.querySelector('#bt-filtro').textContent").startswith('Filtro ativo'))
    p.click('[data-f="achar"]'); a.passa()
    hoje = [v for v in a.js("[...document.querySelectorAll('.rs-achado')].map((x) => x.dataset.f + ' ' + x.textContent)") if dia(0) in v]; ok('o horário livre para na aula escondida', any('– 19:00' in v for v in hoje) and not any('18:' in v and '– 22:00' in v for v in hoje), str(hoje))
    p.click('[data-f="fechar-achar"]'); a.passa()
    p.click('.lc-guardar'); a.passa(); a.tecla('Control+a'); p.keyboard.type('Sem forró'); a.tecla('Enter')
    p.click('[data-f="tudo"]'); a.passa(); ok('mostrar tudo', a.js(n) == antes and not a.js(riscos))
    p.hover('.lado-cats'); p.click('.lc-nenhuma'); a.passa(); ok('esconder tudo deixa só as marcas', a.js(n) == 0 and a.js(riscos) > 0)
    p.click('[data-f="combo:0"]'); a.passa(); ok('a combinação volta com um clique', a.js(n) == antes - 4, str(a.js(n)))
    p.evaluate("mudarEscala(1)"); a.tecla('3', '['); p.reload(wait_until='domcontentloaded'); p.wait_for_selector('.week.horas'); a.passa(600)
    ok('ao voltar, tudo como estava', a.vista().startswith('3 dias') and a.js(riscos) > 0 and not a.js("document.querySelector('#lado').offsetWidth") and a.js("JSON.parse(localStorage['agenda.mesa']).combos[0].nome") == 'Sem forró', a.vista())
    ok('e nenhum compromisso mudou', a.tarefas() == dados)
    a.fecha()


def colunas(b):
    a = App(b, 1600, 900); p = a.p
    larg = lambda: a.js("['lado', 'resumo', 'corpo'].map((i) => document.getElementById(i).offsetWidth)")
    def puxa(qual, dx, solta=True):
        c = p.locator('#divisa-' + qual).bounding_box(); x = c['x'] + c['width'] / 2
        p.mouse.move(x, 500); p.mouse.down(); p.mouse.move(x + dx / 2, 520); a.passa(50); p.mouse.move(x + dx, 520); a.passa(50)
        if solta: p.mouse.up(); a.passa()
    antes, agenda, vista = a.tarefas(), larg()[2], a.vista()
    ok('as duas começam na largura de fábrica', larg()[:2] == [248, 328], str(larg()))
    puxa('lado', 80); ok('puxar a borda da esquerda alarga a coluna, e a agenda cede o mesmo tanto', larg() == [328, 328, agenda - 80], str(larg()))
    puxa('resumo', -72); ok('a da direita cresce para a esquerda', larg() == [328, 400, agenda - 152], str(larg()))
    ok('puxar não marca nem muda nada na agenda, nem sai do lugar', a.tarefas() == antes and a.vista() == vista and not a.js("document.querySelector('#folha').matches('.aberta')"))
    p.reload(wait_until='domcontentloaded'); p.wait_for_selector('.week.horas'); a.passa(600)
    ok('ao voltar, cada uma está como ficou', larg()[:2] == [328, 400], str(larg()))
    puxa('lado', -60, solta=False); p.keyboard.press('Escape'); a.passa(); p.mouse.up(); a.passa()
    ok('Esc, puxando, devolve a de antes', larg()[:2] == [328, 400], str(larg()))
    p.focus('#divisa-lado')
    valor = lambda: a.js("(() => { const d = document.getElementById('divisa-lado'); return ['now', 'min', 'max'].map((k) => Number(d.getAttribute('aria-value' + k))); })()")
    a.tecla('ArrowRight'); ok('com as setas, de 16 em 16', larg()[0] == 344 and valor() == [344, 216, 400], str([larg(), valor()]))
    a.tecla('ArrowLeft', 'ArrowLeft'); ok('para os dois lados', larg()[0] == 312, str(larg()))
    a.tecla('Home'); um = larg()[0]; a.tecla('End'); ok('Home e End vão aos limites', [um, larg()[0]] == [216, 400], str([um, larg()]))
    p.focus('#divisa-resumo'); a.tecla('ArrowLeft'); ok('na da direita, a seta anda com a borda', larg()[1] == 416, str(larg()))
    ok('as setas na borda não mexem na agenda', a.vista() == vista and a.tarefas() == antes)
    p.dblclick('#divisa-resumo', position={'x': 4, 'y': 300}); a.passa(); p.focus('#divisa-lado'); a.tecla('Enter')
    ok('dois cliques, ou o Enter, voltam à de fábrica', larg()[:2] == [248, 328] and a.js("JSON.parse(localStorage['agenda.mesa']).largLado") == 0, str(larg()))
    p.focus('#divisa-lado'); a.tecla('End'); p.focus('#divisa-resumo'); a.tecla('End')
    p.set_viewport_size({'width': 1210, 'height': 800}); a.passa(500); p.evaluate("abrirColuna('painel', true)"); a.passa()
    ok('numa janela menor, as colunas cedem e a agenda guarda o lugar dela', larg()[2] >= 480 and a.js('document.documentElement.scrollWidth <= innerWidth'), str(larg()))
    p.set_viewport_size({'width': 1600, 'height': 900}); a.passa(500); ok('e na janela grande voltam à largura escolhida', larg()[:2] == [400, 520], str(larg()))
    p.set_viewport_size({'width': 1000, 'height': 800}); a.passa(500)
    ok('com a coluna por cima da agenda, não há borda para puxar', a.js("[...document.querySelectorAll('.divisa')].every((d) => !d.offsetWidth)"))
    p.set_viewport_size({'width': 1600, 'height': 900}); a.passa(500); p.evaluate('abrirAparencia()'); a.passa(500)
    p.click('#ap-colunas [data-v="normais"]'); a.passa(); um = larg()[:2]; p.click('#ap-colunas [data-v="largas"]'); a.passa()
    ok('em Aparência, as larguras prontas fazem o mesmo sem arrastar', [um, larg()[:2]] == [[248, 328], [320, 440]] and p.get_attribute('#ap-colunas [data-v="largas"]', 'aria-pressed') == 'true', str([um, larg()]))
    ok('sem erro na página', not a.erros, str(a.erros)[:300])
    a.fecha()


def varios(b):
    def viagem(sid, titulo, de, n, cat='casa'):
        regra = {'freq': 'dia', 'intervalo': 1, 'inicio': dia(de), 'fim': {'tipo': 'data', 'data': dia(de + n - 1)}}
        return [{'id': f'{sid}{i}', 'titulo': titulo, 'data': dia(de + i), 'hora': None, 'cat': cat, 'feito': False, 'criadoEm': 1800000000000 + i, 'nota': '', 'fotos': [], 'serie': {'id': sid, 'regra': regra, 'indice': i, 'ate': dia(de + n - 1), 'campos': True}} for i in range(n)]
    dados = semana() + viagem('ant', 'Oficina', -2, 4, 'forro') + viagem('via', 'Viagem para a serra', 1, 4) + viagem('fei', 'Feira de cafés especiais', 3, 5, 'torra')
    a = App(b, 1440, 900, prefs={'agenda.v1': json.dumps({'versao': 1, 'tarefas': dados, 'cats': CATS})}); p = a.p
    faixa = lambda sid: a.js("""(sid) => [...document.querySelectorAll('.week.horas .varios')].filter((m) => m.dataset.id.startsWith(sid)).map((m) => {
        const r = m.getBoundingClientRect(), v = (s) => { const x = m.querySelector(s); return !!x && x.getClientRects().length > 0 && getComputedStyle(x).clipPath === 'none' ? x.textContent : ''; };
        return { dia: m.closest('.col').dataset.data, topo: Math.round(r.top), e: r.left, d: r.right, col: m.closest('.col').getBoundingClientRect().right, nome: v('.ti'), conta: v('.mk-dia'), fala: m.querySelector('.abrir').textContent, dica: m.title }; })""", sid)
    via, ant, fei = faixa('via'), faixa('ant'), faixa('fei')
    ok('varios: os quatro dias, na mesma linha', [x['dia'] for x in via] == [dia(n) for n in (1, 2, 3, 4)] and len({x['topo'] for x in via}) == 1, str(via)[:300])
    ok('varios: um dia encosta no outro, com só a linha da coluna no meio', all(0 <= y['e'] - x['d'] <= 2 for x, y in zip(via, via[1:])), str([(x['d'], x['e']) for x in via]))
    ok('varios: o nome uma vez, e depois em que dia está', [(x['nome'], x['conta']) for x in via] == [('Viagem para a serra', ''), ('', 'dia 2 de 4'), ('', 'dia 3 de 4'), ('', 'dia 4 de 4')], str([(x['nome'], x['conta']) for x in via]))
    ok('varios: quem ouve a tela sabe o nome em todos', all('Viagem para a serra' in x['fala'] and f'dia {i + 1} de 4' in x['fala'] for i, x in enumerate(via)), str([x['fala'] for x in via]))
    ok('varios: o que começou antes da vista mostra o nome no primeiro dia à vista', [(x['dia'], x['nome'], x['conta']) for x in ant] == [(dia(0), 'Oficina', ''), (dia(1), '', 'dia 4 de 4')], str(ant)[:300])
    ok('varios: a outra viagem fica na linha dela, mesmo onde a primeira já acabou', len({x['topo'] for x in fei}) == 1 and fei[0]['topo'] != via[0]['topo'], str([(x['dia'], x['topo']) for x in fei]))
    ok('varios: nada passa por cima de nada', a.js("""[...document.querySelectorAll('.week.horas .col-itens')].every((c) => { const rs = [...c.children].filter((x) => !x.hidden).map((x) => x.getBoundingClientRect()); return rs.every((r, i) => !i || r.top >= rs[i - 1].bottom - .5); })"""))
    p.click('.varios[data-id="via2"] .abrir'); a.passa()
    ok('varios: cada dia abre o compromisso daquele dia', a.js("document.querySelector('#ficha').matches('.aberta')") and 'dia 3 de 4' in a.js("document.querySelector('#fi-repete').textContent"), a.js("document.querySelector('#fi-repete').textContent"))
    a.tecla('Escape')
    ok('varios: sem erro na página', not a.erros, str(a.erros)[:300])
    a.fecha()


def aolado(b):
    a = App(b, 1440, 900); a.js("() => { abrirColuna('painel', true); verVista('linha'); }"); a.passa(500)
    VE = """() => { const r = document.getElementById('resumo'), dias = [...r.querySelectorAll('.mapa-dia')]; return { linhas: r.querySelectorAll('.mini').length, dias: dias.map((d) => d.dataset.data), marcado: dias.filter((d) => d.getAttribute('aria-current')).map((d) => d.dataset.data),
      blocos: [...r.querySelectorAll('.mapa-col')].map((c) => c.querySelectorAll('.mapa-b').length), vaos: [...r.querySelectorAll('.rs-vao')].map((v) => v.innerText.replace(/\\s+/g, ' ')), titulo: r.querySelector('h2').innerText.replace(/\\s+/g, ' ') }; }"""
    m = a.js(VE); com_hora = [sum(1 for t in a.tarefas() if t['data'] == d and t['hora']) for d in m['dias']]
    ok('ao lado: a coluna não repete a lista do dia', m['linhas'] == 0 and a.p.locator('#corpo .task').count() > 5, str(m))
    ok('ao lado: o mapa tem os sete dias, com hoje marcado e um bloco para cada compromisso com hora', len(m['dias']) == 7 and m['marcado'] == [dia(0)] and m['blocos'] == com_hora and sum(com_hora) > 10, str([m, com_hora]))
    livres = a.js("() => Nucleo.resumoDoDia(estado.tarefas, diaAtual, { hoje: diaAtual, agora: horaAgora(), de: mesa.de, ate: mesa.ate }).livres.map(([de]) => de)")
    ok('ao lado: os vãos livres são os do dia', [v[:5] for v in m['vaos']] == livres and len(livres) > 1, str([m['vaos'], livres]))
    LUGAR = "() => { const r = document.querySelector('#resumo .mapa-dias').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }"; antes = a.js(LUGAR)
    a.p.click(f'#resumo .mapa-dia[data-data="{dia(3)}"]'); a.passa(700); m = a.js(VE); ok('ao lado: trocar de dia não tira o mapa do lugar', a.js(LUGAR) == antes, str([antes, a.js(LUGAR)]))
    ok('ao lado: um dia do mapa leva a Agenda até ele, e a coluna passa a falar dele', m['marcado'] == [dia(3)] and m['titulo'].startswith('Sábado') and a.js("(d) => { const c = document.getElementById('corpo').getBoundingClientRect(), r = document.querySelector(`#corpo .dia[data-data=\"${d}\"]`).getBoundingClientRect(); return r.top >= c.top - 2 && r.top < c.top + c.height / 2; }", dia(3)), str(m))
    ok('ao lado: e o teclado continua naquele dia', a.js("() => (document.activeElement.dataset.f || '')") == 'mapa:' + dia(3), a.js("() => document.activeElement.outerHTML.slice(0, 120)"))
    a.p.click('#resumo [data-f="dia-1"]'); a.passa(700); m = a.js(VE)
    ok('ao lado: a seta da coluna também leva a Agenda, e o foco fica nela', m['marcado'] == [dia(2)] and a.js("(d) => { const c = document.getElementById('corpo').getBoundingClientRect(), r = document.querySelector(`#corpo .dia[data-data=\"${d}\"]`).getBoundingClientRect(); return r.top >= c.top - 2 && r.top < c.top + c.height / 2; }", dia(2)) and a.js("() => document.activeElement.dataset.f") == 'dia-1', str(m))
    a.js("() => verDia(diaAtual)"); a.passa(500); a.p.locator('#resumo .rs-vao').last.click(); a.passa(600)
    ok('ao lado: um vão livre abre o compromisso naquela hora', a.js("() => document.getElementById('f-ini').value || folha.hora") == livres[-1], a.js("() => document.getElementById('f-ini').value")); a.tecla('Escape')
    a.js("() => mostrarCategorias(['torra'])"); a.passa(500)
    t = a.js("() => [...document.querySelectorAll('#resumo .mapa-b')].map((e) => e.title)"); ok('ao lado: o que o filtro esconde continua ocupando o mapa, sem dizer o que é', sum(com_hora) == len(t) and t.count('Ocupado (categoria escondida)') > 3 and not any('Torra' in x or 'Degustação' in x for x in t), str(t)[:300])
    PTS = "() => [...document.querySelectorAll('#resumo .mapa-sem .pts i')].map((e) => !!e.style.getPropertyValue('--c'))"; a.js("() => repintarCores()"); escondidos = a.js(PTS); a.js("() => mostrarCategorias([])"); a.passa(400); todos = a.js(PTS)
    ok('ao lado: nem a cor do ponto do que não tem hora', len(todos) == len(escondidos) > 0 and all(todos) and not all(escondidos), str([todos, escondidos])); a.js("() => verVista('semana', 7)"); a.passa(500); m = a.js(VE)
    ok('ao lado: nas outras vistas, a coluna é a lista do dia', m['linhas'] == 9 and not m['dias'], str(m))
    # a letra do navegador a 200%: a hora não fica por cima do nome (até a v46 ficava), e os dias do mapa não se emendam
    LADO = """([hora, nome]) => { const caixa = (e) => { const g = document.createRange(); g.selectNodeContents(e.firstChild); return g.getBoundingClientRect(); }; /* o texto à vista: o resto é para o leitor de tela */
      return Math.round(Math.min(...[...document.querySelectorAll('#resumo ' + hora)].map((h) => caixa(h.parentElement.querySelector(nome)).left - caixa(h).right))); }"""
    VAO = "() => { const vao = (sel) => { const v = [...document.querySelectorAll(sel)].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = e.getBoundingClientRect(), t = g.getClientRects()[0]; return [Math.max(r.left, t.left), Math.min(r.right, t.right)]; }); return Math.round(Math.min(...v.slice(1).map((x, i) => x[0] - v[i][1]))); }; return [vao('#resumo .mapa-dia small'), vao('#resumo .mapa-dia span')]; }"
    a.js("() => { document.documentElement.style.fontSize = '32px'; }"); a.passa(500); m = a.js(LADO, ['.mini .t', '.ti']); ok('ao lado: com a letra a 200%, a hora não fica por cima do nome', m >= 2, str(m))
    a.js("() => verVista('linha')"); a.passa(600); m = [a.js(LADO, ['.rs-vao>b', 'span']), *a.js(VAO)]; ok('ao lado: nem por cima do tempo livre, e os dias do mapa não se emendam', min(m) >= 2, str(m)); a.fecha()


def hoje(b):
    # o que se precisa saber de hoje, em cada janela, com as colunas abertas e fechadas (v38)
    MEDE = """() => {
      const ve = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', r = (e) => e.getBoundingClientRect();
      const topo = [...document.querySelector('.top').children].flatMap((e) => getComputedStyle(e).display === 'contents' ? [...e.children] : [e]).filter((e) => ve(e) && r(e).width > 0 && getComputedStyle(e).position !== 'absolute').map(r).sort((x, y) => x.left - y.left);
      const faixa = document.querySelector('.colh-estado'), dia = [...document.querySelectorAll('.col.hoje .colh-dia,.colh-estado>*')].filter(ve).map(r);
      const junta = (l) => l.some((x, i) => i && x.left < l[i - 1].right - 1), seguir = document.querySelector('.top .a-seguir'), naFaixa = document.querySelector('.colh-seguir');
      return { junta: junta(topo), fora: topo.some((x) => x.right > innerWidth + 1), juntaDia: junta(dia), foraDia: dia.some((x) => x.right > innerWidth + 1),
        seguir: [ve(seguir), ve(naFaixa)], texto: ve(seguir) ? seguir.innerText : ve(naFaixa) ? naFaixa.innerText : '', largura: ve(seguir) ? r(seguir).width : 0, inteiro: ve(seguir) && seguir.scrollWidth <= seguir.clientWidth,
        titulo: document.getElementById('rotulo-mes').innerText, cortado: document.getElementById('rotulo-mes').scrollWidth > document.getElementById('rotulo-mes').clientWidth + 1,
        planejar: [...document.querySelectorAll('button')].filter((e) => ve(e) && /^Planejar/.test(e.innerText.trim())).length, faixa: ve(faixa) ? faixa.innerText.replace(/\\s+/g, ' ') : null, lado: document.documentElement.scrollWidth > innerWidth };
    }"""
    dados = semana() + [{'id': f'x{i}', 'titulo': n, 'data': dia(-i - 1), 'hora': None, 'cat': 'casa', 'feito': False, 'criadoEm': 1700000001000, 'nota': '', 'fotos': []} for i, n in enumerate(['Pagar a conta de luz', 'Enviar o orçamento'])]
    for larg, alt in ((1920, 1080), (1440, 900), (1366, 768), (1280, 720), (1100, 720), (700, 720)):
        a = App(b, larg, alt, prefs={'agenda.v1': json.dumps({'versao': 1, 'tarefas': dados, 'cats': CATS})}, hora='09:20')
        for painel in (False, True) if larg >= 1200 else (False,):
            for lado in (True, False) if larg >= 1024 else (False,):
                a.js("([p, l]) => { abrirColuna('painel', p); abrirColuna('lado', l); }", [painel, lado]); a.passa()
                for n, vista in ((1, 'semana'), (3, 'semana'), (7, 'semana'), (None, 'mes'), (None, 'linha')):
                    a.js("([v, n]) => (n ? verVista(v, n) : verVista(v))", [vista, n]); a.passa(); m = a.js(MEDE); qual = f'{larg}, {vista} {n or ""}, esquerda {"aberta" if lado else "fechada"}, dia {"aberto" if painel else "fechado"}'
                    ok(f'hoje: {qual}: nada se encosta nem sai pelo lado', not (m['junta'] or m['fora'] or m['juntaDia'] or m['foraDia'] or m['lado']), str(m))
                    if painel: ok(f'hoje: {qual}: com a coluna do dia, a barra não repete o que vem', m['seguir'] == [False, False] and m['faixa'] is None, str(m))
                    elif n == 1 or larg >= 1366: ok(f'hoje: {qual}: o que vem aparece uma vez, na barra ou na faixa do dia', sum(m['seguir']) == 1 and m['texto'].startswith('Em 10 min') and (not m['largura'] or m['inteiro'] or m['largura'] >= 223), str(m))
                    if lado or painel or vista == 'linha' or n == 1: ok(f'hoje: {qual}: o Planejar está à vista, uma vez só', m['planejar'] == 1, str(m))
                    if n == 1 and not painel: ok(f'hoje: {qual}: a faixa diz o marcado, o livre e os atrasados', 'com compromisso · ' in m['faixa'] and 'até 22:00' in m['faixa'] and 'Atrasados 2' in m['faixa'], str(m))
                    if larg >= 1100: ok(f'hoje: {qual}: o título não é cortado', not m['cortado'], str(m))
        if larg >= 1280: # v39: a coluna só cala a barra quando mostra o dia de hoje
            for oQue, faz in (('o Planejar', "() => abrirPlano()"), ('amanhã', "() => { abrirColuna('painel', true); verDia(Nucleo.somaDias(diaAtual, 1)); }")):
                a.js("() => { abrirColuna('painel', false); abrirColuna('lado', false); verVista('semana', 7); }"); a.passa(); a.js(faz); a.passa(); m = a.js(MEDE)
                ok(f'hoje: {larg}, com {oQue} na coluna, a barra continua dizendo o que vem', m['seguir'] == [True, False] and m['texto'].startswith('Em 10 min') and not (m['junta'] or m['fora'] or m['cortado']), str(m))
                a.js("() => fecharPlano()")
            a.js("() => { abrirColuna('painel', true); verDia(diaAtual); }"); a.passa(); ok(f'hoje: {larg}, com hoje na coluna, ela não repete', a.js(MEDE)['seguir'] == [False, False], str(a.js(MEDE)))
        if larg == 1440:
            a.js("() => { abrirPlano(); abrirColuna('painel', false); verVista('semana', 1); }"); a.passa(); a.p.click('.colh-estado .dia-atr'); a.passa()  # mesmo que a coluna tenha fechado no Planejar
            ok('hoje: "Atrasados 2" abre a coluna do dia neles', a.js("() => { const g = document.getElementById('rs-atrasados'), r = g && g.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }"))
            # v44: no Dia, o bloco largo diz também a categoria, a duração e o lugar; dividido, ou na Semana, só o nome
            FATOS = "() => [...document.querySelectorAll('.bloco')].map((b) => { const f = b.querySelector('.fatos'), l = b.querySelector('.ti').getBoundingClientRect(), r = f && f.getBoundingClientRect(); return [b.querySelector('.ti').textContent, r && r.width ? f.innerText.replace(/\\s+/g, ' ') : '', !r || !r.width || (l.right <= r.left && r.right <= b.getBoundingClientRect().right - 32 && r.bottom <= b.getBoundingClientRect().bottom + 1 && b.contains(document.elementFromPoint(r.left + 8, r.top + 8)))]; })"
            a.js("() => { abrirColuna('painel', false); verVista('semana', 1); }"); a.passa(); f = a.js(FATOS)
            ok('hoje: no Dia, cada bloco diz a categoria, a duração e o lugar, sem encostar no nome nem no círculo', all(x[2] for x in f) and ['Consulta', 'Saúde · 45 min · Clínica', True] in f and all(x[1] for x in f), str(f))
            a.js("() => { abrirColuna('lado', true); abrirColuna('painel', true); verDia(Nucleo.somaDias(diaAtual, 1)); }"); a.passa(); f = a.js(FATOS)
            ok('hoje: os que dividem a largura ficam só com o nome', all(x[2] for x in f) and [x[1] for x in f if x[0].startswith('Receber') or x[0].startswith('Visita')] == ['', ''] and f[0][1] == 'Torrefação · 2 h', str(f))
            a.js("() => { verDia(diaAtual); verVista('semana', 7); }"); a.passa(); ok('hoje: na Semana, não', not a.js("() => document.querySelectorAll('.fatos').length"))
            a.js("() => { abrirColuna('painel', false); verVista('linha'); }"); a.passa()
            ok('hoje: na Agenda, o nome do dia e a hora de agora começam onde começam os títulos e as horas', a.js("() => { const x = (s) => Math.round(document.querySelector(s).getBoundingClientRect().left); return Math.abs(x('.day.hoje .dlbl') - x('.task .tt')) <= 1 && Math.abs(x('.day.hoje .dnum') - x('.task .t')) <= 2; }"), str(a.js("() => ['.day.hoje .dlbl', '.task .tt', '.day.hoje .dnum', '.task .t'].map((s) => document.querySelector(s).getBoundingClientRect().left)")))
        a.fecha()


with sync_playwright() as pw:
    navegador = pw.chromium.launch()
    for nome in [parte] if parte else PARTES: globals()[nome](navegador)
    navegador.close()
print('\n'.join('FALHOU ' + e for e in erros))
print(f'{certos} certos, {len(erros)} errados')
sys.exit(1 if erros else 0)
