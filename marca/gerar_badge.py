"""Gera o badge dos avisos da Agenda (badge-96.png): o ícone pequeno e monocromático da notificação.

O Android usa só a transparência do badge (a barra de status e o cabeçalho da notificação o pintam): o desenho é
branco sobre transparente. O glifo é a folha de agenda do ícone (C13) simplificada para 24 dp: a moldura com a faixa de
cabeçalho cheia, o anel do dia com a barra curta ao lado e duas barras de tarefa. Tudo em coordenadas de 96 (1 dp = 4
px em xxxhdpi), desenhado a 8x e reduzido com LANCZOS para bordas limpas.
- traços de 2 dp (8 px), como os ícones de sistema; folgas internas de pelo menos 1 dp (4 px), conferidas por assert;
- dentro da área viva de 22 dp (1 dp de margem em cada lado), conferida por assert.
Uso (na pasta do app): python marca/gerar_badge.py .
"""
import sys, pathlib
from PIL import Image, ImageDraw

OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
LADO = 96
SS = 8
MARGEM = 4   # 1 dp: a área viva vai de 4 a 92
FOLGA = 4    # 1 dp entre as peças de dentro, e delas até a moldura

# A folha: (x0, y0, x1, y1, raio). O miolo é recortado dela; a faixa de cabeçalho é o que sobra em cima.
FOLHA = (18, 8, 78, 88, 10)
MIOLO = (26, 28, 70, 80, 3)
# As peças de dentro do miolo: o anel (cx, cy, raio de fora, raio de dentro) e as barras (x0, y0, x1, y1, raio).
ANEL = (38, 40, 8, 3.5)
BARRAS = [(50, 36, 66, 44, 4), (30, 52, 66, 60, 4), (30, 68, 66, 76, 4)]


def caixa_anel():
    cx, cy, r, _ = ANEL
    return (cx - r, cy - r, cx + r, cy + r)


def folga(a, b):
    """A distância entre duas caixas (x0, y0, x1, y1) que não se sobrepõem num dos eixos."""
    dx = max(b[0] - a[2], a[0] - b[2])
    dy = max(b[1] - a[3], a[1] - b[3])
    return max(dx, dy)


def conferir():
    x0, y0, x1, y1, _ = FOLHA
    assert MARGEM <= x0 and x1 <= LADO - MARGEM and MARGEM <= y0 and y1 <= LADO - MARGEM, 'a folha sai da área viva'
    m = MIOLO
    assert m[0] - x0 >= 8 and x1 - m[2] >= 8 and y1 - m[3] >= 8, 'a moldura tem de ter 2 dp'
    assert m[1] - y0 >= 16, 'a faixa de cabeçalho tem de ser bem visível'
    pecas = [caixa_anel()] + [b[:4] for b in BARRAS]
    for p in pecas:  # cada peça dentro do miolo, com folga até a borda dele
        assert p[0] - m[0] >= FOLGA and m[2] - p[2] >= FOLGA and p[1] - m[1] >= FOLGA and m[3] - p[3] >= FOLGA, ('perto da moldura', p)
    for i, a in enumerate(pecas):
        for b in pecas[i + 1:]:
            assert folga(a, b) >= FOLGA, ('peças perto demais', a, b, folga(a, b))
    assert ANEL[2] - ANEL[3] >= 4, 'o anel precisa de 1 dp de traço'
    assert all(b[3] - b[1] == 8 for b in BARRAS), 'barras de 2 dp'


def desenha():
    S = LADO * SS
    mascara = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(mascara)

    def ret(x0, y0, x1, y1, r, v):
        d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1], radius=r * SS, fill=v)

    def circ(cx, cy, r, v):
        d.ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS - 1, (cy + r) * SS - 1], fill=v)

    ret(*FOLHA, 255)
    ret(*MIOLO, 0)
    cx, cy, r_fora, r_dentro = ANEL
    circ(cx, cy, r_fora, 255)
    circ(cx, cy, r_dentro, 0)
    for b in BARRAS:
        ret(*b, 255)
    mascara = mascara.resize((LADO, LADO), Image.LANCZOS)
    im = Image.new('RGBA', (LADO, LADO), (255, 255, 255, 0))
    im.putalpha(mascara)
    return im


conferir()
im = desenha()
destino = OUT / 'badge-96.png'
im.save(destino, optimize=True)
print(destino.name, im.size, im.mode, destino.stat().st_size, 'bytes')
