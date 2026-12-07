# Рисует логотип «VOXLIN» в блочном стиле Minecraft. Запуск: python3 scripts/gen-voxpack-art.py
from PIL import Image, ImageDraw
G = {'V':["1...1","1...1","1...1","1...1","1...1",".1.1.","..1.."],
     'O':[".111.","1...1","1...1","1...1","1...1","1...1",".111."],
     'X':["1...1","1...1",".1.1.","..1..",".1.1.","1...1","1...1"],
     'L':["1....","1....","1....","1....","1....","1....","11111"],
     'I':["11111","..1..","..1..","..1..","..1..","..1..","11111"],
     'N':["1...1","11..1","11..1","1.1.1","1..11","1..11","1...1"]}
W, H = 310, 44
CW, CH, GAP, DEP = 8, 5, 10, 6           # клетка буквы 8x5 px, зазор между буквами 10 px, глубина объёма 6 px (вправо-вниз)
def logo():
    """Объёмные («3D») буквы как в оригинальном логотипе: фронтальная грань со светлой кромкой, тёмная боковая грань, чёрный контур."""
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    text = 'VOXLIN'; lw = 5 * CW; tw = len(text) * lw + (len(text) - 1) * GAP; x0 = (W - DEP - tw) // 2 + 1; y0 = 2
    def cells(ch, ox, oy):
        for r, row in enumerate(G[ch]):
            for c, v in enumerate(row):
                if v == '1': yield r, c, ox + c * CW, oy + r * CH
    OUT, SIDE, SIDE2 = (12, 4, 26, 255), (74, 28, 132, 255), (52, 18, 98, 255)
    for i, ch in enumerate(text):                                  # 1) контур + боковая грань: копии со сдвигом, от дальней к ближней
        ox = x0 + i * (lw + GAP)
        for k in range(DEP, 0, -1):
            dx, dy = k * 2 // 3, k
            for r, c, x, y in cells(ch, ox, y0):
                d.rectangle([x + dx - 1, y + dy - 1, x + dx + CW, y + dy + CH], fill=OUT if k == DEP else (SIDE if k % 2 else SIDE2))
    for i, ch in enumerate(text):                                  # 2) фронтальная грань
        ox = x0 + i * (lw + GAP); G7 = G[ch]
        for r, c, x, y in cells(ch, ox, y0):
            d.rectangle([x - 1, y - 1, x + CW, y + CH], fill=OUT)                              # контур
        for r, c, x, y in cells(ch, ox, y0):
            d.rectangle([x, y, x + CW - 1, y + CH - 1], fill=(168, 85, 247, 255))
            up = r > 0 and G7[r - 1][c] == '1'; dn = r < 6 and G7[r + 1][c] == '1'
            lf = c > 0 and G7[r][c - 1] == '1'; rt = c < 4 and G7[r][c + 1] == '1'
            if not up: d.rectangle([x, y, x + CW - 1, y], fill=(214, 170, 255, 255))
            if not lf: d.rectangle([x, y, x, y + CH - 1], fill=(196, 140, 252, 255))
            if not dn: d.rectangle([x, y + CH - 1, x + CW - 1, y + CH - 1], fill=(122, 44, 214, 255))
            if not rt: d.rectangle([x + CW - 1, y, x + CW - 1, y + CH - 1], fill=(122, 44, 214, 255))
            d.point((x + 2, y + 2), fill=(190, 120, 250, 255)); d.point((x + 5, y + 3), fill=(150, 66, 228, 255))   # «каменная» фактура
    return im
L = logo(); out = 'src/main/assets/voxpack/'
# старый макет (до 1.21): 256x256, левая половина логотипа в (0,0), правая — в (0,45), каждая 155x44
old = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); old.paste(L.crop((0, 0, 155, 44)), (0, 0)); old.paste(L.crop((155, 0, 310, 44)), (0, 45)); old.save(out + 'logo_split.png')
# новый макет (1.21+): одна строка 256x64; логотип по ширине 256 (масштаб от 310 → 256 без сглаживания краёв)
new = Image.new('RGBA', (256, 64), (0, 0, 0, 0)); new.paste(L.resize((256, 36), Image.NEAREST), (0, 4)); new.save(out + 'logo_single.png')
# значок пака (64x64)
ic = Image.new('RGBA', (64, 64), (14, 8, 28, 255)); d = ImageDraw.Draw(ic)
for r, row in enumerate(G['V']):
    for c, v in enumerate(row):
        if v == '1': d.rectangle([8 + c * 9, 8 + r * 7, 8 + c * 9 + 8, 8 + r * 7 + 6], fill=(168, 85, 247, 255))
ic.save(out + 'pack.png')
# кнопки (1.20.2+: отдельные спрайты 200x20, девятислайсовая растяжка с рамкой 3 px). Острые углы, тёмная заливка, фиолетовая неоновая рамка
def button(fill, edge, top, bot):
    b = Image.new('RGBA', (200, 20), edge + (255,)); d = ImageDraw.Draw(b)
    d.rectangle([1, 1, 198, 18], fill=fill + (255,))
    d.rectangle([1, 1, 198, 1], fill=top + (255,)); d.rectangle([1, 18, 198, 18], fill=bot + (255,))   # светлая верхняя и тёмная нижняя грань внутри рамки
    d.rectangle([2, 2, 197, 2], fill=top + (110,)); d.rectangle([2, 17, 197, 17], fill=bot + (110,))
    return b
button((24, 14, 46), (110, 48, 190), (60, 36, 100), (12, 6, 24)).save(out + 'button.png')
button((46, 22, 84), (200, 150, 255), (110, 66, 180), (24, 10, 48)).save(out + 'button_highlighted.png')
button((20, 18, 26), (58, 52, 70), (34, 30, 44), (14, 12, 18)).save(out + 'button_disabled.png')
# анимация наведённой кнопки: 8 кадров, мягкая пульсация неона (кадры лежат друг под другом, 200x160)
import math
FR = 8; strip = Image.new('RGBA', (200, 20 * FR))
for k in range(FR):
    t = (math.sin(2 * math.pi * k / FR) + 1) / 2          # 0..1
    mix = lambda a, b: tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
    strip.paste(button(mix((40, 18, 76), (58, 28, 104)), mix((170, 118, 240), (226, 190, 255)), mix((100, 58, 170), (140, 90, 210)), (24, 10, 48)), (0, 20 * k))
strip.save(out + 'button_highlighted.png')
