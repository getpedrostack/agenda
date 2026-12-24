# regua.py: na semana do computador, a hora de agora na régua, minuto a minuto: inteira, abaixo do cabeçalho, e sem cortar ao meio o
# rótulo de hora vizinho. Precisa do Playwright: python testes/tela/regua.py [pasta do app]
import sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
VE = '''() => { porAgoraNaGrade(); const c = document.getElementById('corpo'); c.scrollTop = 0;
  const alto = c.getBoundingClientRect().top + parseFloat(c.style.scrollPaddingTop), a = document.querySelector('.regua-horas .ag').getBoundingClientRect();
  const corta = [...document.querySelectorAll('.regua-horas span:not(.ag)')].filter((e) => { const r = e.getBoundingClientRect(); return getComputedStyle(e).visibility !== 'hidden' && r.top < a.bottom - 3 && r.bottom > a.top + 3; });
  return (a.top < alto - 1 ? 'por baixo do cabeçalho; ' : '') + corta.map((e) => 'corta ' + e.textContent).join(', '); }'''


def servir(route):
    f = RAIZ / (urllib.parse.urlparse(route.request.url).path[len('/agenda/'):] or 'index.html')
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(status=200, body=f.read_bytes(), content_type={'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json'}.get(f.suffix[1:], 'image/png'))


vistos, ruins = 0, []
with sync_playwright() as p:
    b = p.chromium.launch()
    for larg, alt, letra in [(1366, 768, 16), (1920, 1080, 16), (1366, 900, 32)]:
        c = b.new_context(viewport={'width': larg, 'height': alt}, service_workers='block', locale='pt-BR', reduced_motion='reduce')
        c.route('**/*', lambda r: servir(r) if 'localhost:8765' in r.request.url else r.abort())
        pg = c.new_page()
        pg.clock.install(time='2026-12-23T10:00:00')
        c.new_cdp_session(pg).send('Page.setFontSizes', {'fontSizes': {'standard': letra, 'fixed': 13}})
        pg.goto('http://localhost:8765/agenda/', wait_until='domcontentloaded')
        pg.evaluate('localStorage.setItem("agenda.aba", "semana")')
        pg.reload(wait_until='domcontentloaded')
        for h in (6, 13, 23):
            for m in range(0, 60, 1 if letra == 16 else 3):
                pg.clock.set_fixed_time(f'2026-12-23T{h:02d}:{m:02d}:00')
                r = pg.evaluate(VE)
                vistos += 1
                if r: ruins.append(f'{larg}x{alt} letra {letra} {h:02d}:{m:02d} {r}')
        c.close()
    b.close()
print('\n'.join(ruins[:8]))
print(f'{vistos - len(ruins)} minutos certos, {len(ruins)} errados')
sys.exit(1 if ruins else 0)
