"""Gera o ícone mestre (SVG) e os PNGs da Agenda na paleta Original Coffee Roaster.

Mesma família do Brew e do Triângulo OCR: fundo petróleo com luz no alto (degradê radial #17606b → #104a53 → #0b363d,
centro em cy = 36 %), desenho pêssego #fad9b8 e o "olho" do escudo: anel cobre #ba744d com miolo café #5d3007, na
proporção do escudo (miolo 13/22 do anel).
Desenho: uma folha de agenda (moldura com faixa de cabeçalho no alto) com três linhas de tarefa; o anel marca o dia, no
canto de cima à esquerda, antes da primeira linha. Sem os pontinhos a/b/c. O anel tem a mesma folga até a moldura (à
esquerda e em cima) e até a barra ao lado: não encosta em nada, e cada folga vale pelo menos 1 px no ícone de 48 px (assert).
Coordenadas de 512 (viewBox do icon.svg); a folha é ampliada por k em torno do centro:
- maskable (icon-192/512, apple-touch-icon e icon.svg): fundo cheio, k = 1; tudo dentro da zona segura do Android
  (círculo de raio 204,8, assert);
- any (icon-any-192/512): fundo quadrado arredondado (raio 22 %), k = K_ANY;
- favicon (icon-32): mesma folha redesenhada na grade de 32 px (traços de 2 px inteiros, anel proporcionalmente maior).
Os PNGs saem das mesmas formas do SVG, rasterizadas com Pillow: cada forma vira uma máscara de cobertura (SS×SS amostras
por pixel), composta sobre o degradê, que é calculado no centro de cada pixel como no SVG. Todos saem em RGBA; os de fundo
cheio são opacos (assert).
Uso (na pasta do app): python marca/gerar_icones.py .
A alternativa com centro petróleo (anel vazado, aparece o fundo) sai de gerar(pasta, centro=None); serviu só à comparação.
"""
import math, sys, pathlib
from PIL import Image, ImageDraw

PETROLEO, CAFE, COBRE, PESSEGO = '#104a53', '#5d3007', '#ba744d', '#fad9b8'
FUNDO = ('#17606b', PETROLEO, '#0b363d')                     # luz radial: centro, meio, borda
PARADAS = (0, .62, 1)
LUZ = (256, 512 * .36, 512 * .78)                            # cx = 50 %, cy = 36 %, r = 78 % do quadrado de 512
K_MIOLO = 13 / 22                                            # miolo / anel, como no escudo
ZONA_SEGURA = 204.8
K_ANY = 1.1                                                  # no "any" a folha cresce 10 % (sem máscara do sistema)
RAIO_ANY = .22                                               # canto do quadrado arredondado do "any" e do favicon
SS = 8                                                       # amostras por pixel, em cada eixo


# ---------- formas ----------

def rr(caixa, raio, cor, furo=None):
    """Retângulo arredondado; furo = (caixa, raio) vaza o miolo."""
    return dict(forma='rr', caixa=caixa, raio=raio, cor=cor, furo=furo)


def circ(c, raio, cor, furo=None):
    """Círculo; furo = raio vaza o miolo (anel)."""
    return dict(forma='c', c=c, raio=raio, cor=cor, furo=furo)


def folha(k=1.0, centro=CAFE):
    """Folha de agenda em coordenadas de 512 (k = 1 é a do maskable), ampliada por k em torno do centro.
    centro=None vaza o miolo do anel (fica o fundo)."""
    def P(x, y):
        return (256 + (x - 256) * k, 256 + (y - 256) * k)

    def C(x0, y0, x1, y1):
        return P(x0, y0) + P(x1, y1)

    x0, y0, x1, y1, raio = 136, 92, 376, 420, 40           # folha
    t, cab = 22, 72                                         # moldura e faixa de cabeçalho
    dentro = (x0 + t, y0 + cab, x1 - t, y1 - t)
    f, R, a = 18, 34, 24                                    # folga (anel e barras até a moldura e entre si), anel, barras
    cx, cy = dentro[0] + f + R, dentro[1] + f + R           # anel no canto, com a mesma folga à esquerda e em cima
    y2 = dentro[3] - f - a / 2                              # última linha; as três ficam igualmente espaçadas
    linhas = [(cx + R + f, cy), (dentro[0] + f, (cy + y2) / 2), (dentro[0] + f, y2)]
    formas = [rr(C(x0, y0, x1, y1), raio * k, PESSEGO, furo=(C(*dentro), (raio - t) * k))]
    formas += [rr(C(xb, yb - a / 2, dentro[2] - f, yb + a / 2), a / 2 * k, PESSEGO) for xb, yb in linhas]
    formas += olho(P(cx, cy), R * k, centro)
    return formas


def olho(c, R, centro):
    """O "olho" do escudo: anel cobre de raio R com miolo de 13/22 R (ou vazado, se centro=None)."""
    if centro is None:
        return [circ(c, R, COBRE, furo=R * K_MIOLO)]
    return [circ(c, R, COBRE), circ(c, R * K_MIOLO, centro)]


# ---------- medidas ----------

def sdf_rr(p, caixa, raio):
    """Distância com sinal de p até a borda do retângulo arredondado (negativa dentro)."""
    x0, y0, x1, y1 = caixa
    qx = abs(p[0] - (x0 + x1) / 2) - ((x1 - x0) / 2 - raio)
    qy = abs(p[1] - (y0 + y1) / 2) - ((y1 - y0) / 2 - raio)
    return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - raio


def mais_longe(formas, centro=(256, 256)):
    """Ponto do desenho mais distante de centro."""
    def longe(f):
        if f['forma'] == 'c':
            return math.dist(f['c'], centro) + f['raio']
        x0, y0, x1, y1 = f['caixa']
        r = f['raio']
        return max(math.dist((x, y), centro) for x in (x0 + r, x1 - r) for y in (y0 + r, y1 - r)) + r
    return max(longe(f) for f in formas)


def margem_fundo(formas):
    """Folga entre a folha e a borda do quadrado arredondado de fundo (convexo: o mais perto é um canto da folha)."""
    x0, y0, x1, y1 = formas[0]['caixa']
    r = formas[0]['raio']
    fundo = (0, 0, 512, 512)
    return min(-sdf_rr((x, y), fundo, 512 * RAIO_ANY) - r for x in (x0 + r, x1 - r) for y in (y0 + r, y1 - r))


def folgas(formas):
    """Folgas do anel até a moldura (por dentro) e até cada barra; das barras até a moldura e entre linhas vizinhas."""
    moldura = formas[0]
    barras = [f for f in formas[1:] if f['forma'] == 'rr']
    anel = next(f for f in formas if f['cor'] == COBRE)
    caixa_d, raio_d = moldura['furo']
    c, R = anel['c'], anel['raio']
    anel_moldura = -sdf_rr(c, caixa_d, raio_d) - R
    anel_barras = [sdf_rr(c, b['caixa'], b['raio']) - R for b in barras]
    # barra = pílula (segmento + disco de raio r); dentro de um retângulo convexo, o mais perto fica numa das pontas
    pontas = [((x, (y0 + y1) / 2), b['raio']) for b in barras for x0, y0, x1, y1 in [b['caixa']]
              for x in (x0 + b['raio'], x1 - b['raio'])]
    barra_moldura = min(-sdf_rr(p, caixa_d, raio_d) - r for p, r in pontas)
    entre = [b2['caixa'][1] - b1['caixa'][3] for b1, b2 in zip(barras, barras[1:])]
    return dict(anel_moldura=anel_moldura, anel_barras=anel_barras, barra_moldura=barra_moldura, entre_barras=entre)


# ---------- SVG ----------

def n(x):
    return f'{x:.2f}'.rstrip('0').rstrip('.')


def caminho_rr(caixa, r):
    x0, y0, x1, y1 = caixa
    a = f'A{n(r)} {n(r)} 0 0 1'
    return (f'M{n(x0 + r)} {n(y0)}H{n(x1 - r)}{a} {n(x1)} {n(y0 + r)}V{n(y1 - r)}{a} {n(x1 - r)} {n(y1)}'
            f'H{n(x0 + r)}{a} {n(x0)} {n(y1 - r)}V{n(y0 + r)}{a} {n(x0 + r)} {n(y0)}Z')


def svg_forma(f):
    if f['forma'] == 'c':
        (x, y), r = f['c'], f['raio']
        if f['furo'] is None:
            return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{f["cor"]}"/>'
        ri = f['furo']
        return (f'<circle cx="{n(x)}" cy="{n(y)}" r="{n((r + ri) / 2)}" fill="none" stroke="{f["cor"]}" '
                f'stroke-width="{n(r - ri)}"/>')
    if f['furo'] is None:
        x0, y0, x1, y1 = f['caixa']
        return (f'<rect x="{n(x0)}" y="{n(y0)}" width="{n(x1 - x0)}" height="{n(y1 - y0)}" rx="{n(f["raio"])}" '
                f'fill="{f["cor"]}"/>')
    return f'<path d="{caminho_rr(f["caixa"], f["raio"])}{caminho_rr(*f["furo"])}" fill="{f["cor"]}" fill-rule="evenodd"/>'


def icone_svg(formas):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
            '<defs><radialGradient id="g" cx="50%" cy="36%" r="78%">'
            f'<stop offset="0" stop-color="{FUNDO[0]}"/><stop offset=".62" stop-color="{FUNDO[1]}"/>'
            f'<stop offset="1" stop-color="{FUNDO[2]}"/></radialGradient></defs>'
            '<rect width="512" height="512" fill="url(#g)"/>' + ''.join(svg_forma(f) for f in formas) + '</svg>\n')


# ---------- PNG ----------

def _rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def degrade(px):
    """Fundo: o degradê radial do SVG (spread pad, interpolação em sRGB), no centro de cada pixel."""
    cx, cy, r = (v * px / 512 for v in LUZ)
    paradas = [(o, _rgb(c)) for o, c in zip(PARADAS, FUNDO)]

    def cor(t):
        t = min(t, 1.0)
        for (o0, c0), (o1, c1) in zip(paradas, paradas[1:]):
            if t <= o1:
                u = (t - o0) / (o1 - o0)
                return tuple(round(a + (b - a) * u) for a, b in zip(c0, c1))

    im = Image.new('RGB', (px, px))
    im.putdata([cor(math.hypot(x + .5 - cx, y + .5 - cy) / r) for y in range(px) for x in range(px)])
    return im.convert('RGBA')


def mascara(f, px):
    """Cobertura da forma em cada pixel (0–255), com SS×SS amostras."""
    e = px * SS / 512
    m = Image.new('L', (px * SS, px * SS), 0)
    d = ImageDraw.Draw(m)

    def caixa(x0, y0, x1, y1):
        return [round(x0 * e), round(y0 * e), round(x1 * e) - 1, round(y1 * e) - 1]

    if f['forma'] == 'rr':
        d.rounded_rectangle(caixa(*f['caixa']), radius=round(f['raio'] * e), fill=255)
        if f['furo']:
            cf, rf = f['furo']
            d.rounded_rectangle(caixa(*cf), radius=round(rf * e), fill=0)
    else:
        (x, y), r = f['c'], f['raio']
        d.ellipse(caixa(x - r, y - r, x + r, y + r), fill=255)
        if f['furo']:
            ri = f['furo']
            d.ellipse(caixa(x - ri, y - ri, x + ri, y + ri), fill=0)
    return m.reduce(SS)


def desenha(px, formas, arredondado):
    im = degrade(px)
    if arredondado:
        m = Image.new('L', (px * SS, px * SS), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, px * SS - 1, px * SS - 1], radius=round(px * SS * RAIO_ANY), fill=255)
        im.putalpha(m.reduce(SS))
    for f in formas:
        camada = Image.new('RGBA', (px, px), f['cor'])
        camada.putalpha(mascara(f, px))
        im.alpha_composite(camada)
    return im


# ---------- favicon ----------

def favicon(centro=CAFE):
    """A mesma folha redesenhada na grade de 32 px (1 px = 16 unidades de 512): moldura e barras com 2 px inteiros,
    cabeçalho de 5 px, anel de 7 px com 1,5 px de folga. Reduzir a folha grande deixaria traços de ~1,5 px, borrados."""
    u = 16

    def C(x0, y0, x1, y1):
        return (x0 * u, y0 * u, x1 * u, y1 * u)

    x0, y0, x1, y1 = 6, 3, 26, 29
    dentro = (x0 + 2, y0 + 5, x1 - 2, y1 - 2)
    R = 3.5
    cx, cy = dentro[0] + 1.5 + R, dentro[1] + 1.5 + R
    formas = [rr(C(x0, y0, x1, y1), 3 * u, PESSEGO, furo=(C(*dentro), 1.5 * u))]
    formas += [rr(C(cx + R + 1.5, cy - 1, dentro[2] - 1.5, cy + 1), 1 * u, PESSEGO),
               rr(C(dentro[0] + 1.5, 19, dentro[2] - 1.5, 21), 1 * u, PESSEGO),
               rr(C(dentro[0] + 1.5, 23, dentro[2] - 1.5, 25), 1 * u, PESSEGO)]
    formas += olho((cx * u, cy * u), R * u, centro)
    return formas


# ---------- saída ----------

def gerar(out, centro=CAFE):
    mask, any_, fav = folha(1, centro), folha(K_ANY, centro), favicon(centro)
    longe = mais_longe(mask)
    m_any, m_fav = margem_fundo(any_), margem_fundo(fav)
    fm, fa, ff = folgas(mask), folgas(any_), folgas(fav)
    print('maskable: ponto mais distante', round(longe, 1), '(limite 204,8) | any: margem ate o fundo', round(m_any, 1),
          '| favicon:', round(m_fav, 1))
    for nome, fg in (('maskable', fm), ('any', fa), ('favicon', ff)):
        print(nome, {ch: [round(x, 1) for x in v] if isinstance(v, list) else round(v, 1) for ch, v in fg.items()})
    assert longe <= ZONA_SEGURA, longe
    assert min(m_any, m_fav) >= 512 / 16, (m_any, m_fav)  # longe da borda do quadrado: 1/16 do ícone (2 px no favicon)
    # o anel não encosta na moldura nem nas barras: pelo menos 1 px no ícone de 48 px (e no favicon, 1 px de 32)
    um_px_48, um_px_32 = 512 / 48, 512 / 32
    for fg, lim in ((fm, um_px_48), (fa, um_px_48), (ff, um_px_32)):
        assert min([fg['anel_moldura']] + fg['anel_barras']) >= lim, fg
        assert fg['barra_moldura'] >= lim and min(fg['entre_barras'], default=lim) >= lim, fg

    (out / 'icon.svg').write_text(icone_svg(mask), encoding='utf-8', newline='\n')
    alvos = [('icon-512.png', 512, mask, False), ('icon-192.png', 192, mask, False),
             ('apple-touch-icon.png', 180, mask, False), ('icon-any-512.png', 512, any_, True),
             ('icon-any-192.png', 192, any_, True), ('icon-32.png', 32, fav, True)]
    for nome, px, formas, arredondado in alvos:
        im = desenha(px, formas, arredondado)
        assert im.size == (px, px) and im.mode == 'RGBA', (nome, im.size, im.mode)
        if not arredondado:
            assert im.getextrema()[3] == (255, 255), nome  # fundo cheio: opaco
        im.save(out / nome, optimize=True)
        print(nome, im.size, im.mode, (out / nome).stat().st_size, 'bytes')


if __name__ == '__main__':
    gerar(pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.'))
