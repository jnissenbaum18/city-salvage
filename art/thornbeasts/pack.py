# Crops every picture to what's in it, packs them close together, and writes where each one is.
# Needs Python with Pillow. How to run it: docs/character-models.md.
from PIL import Image, ImageFilter
import os
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.join(HERE, '..', '..', 'src', 'client', 'pictures', '')
KINDS = {'minion': 2, 'beast': 2, 'brute': 2, 'littleBoss': 1.5, 'bigMonster': 1.5}   # pixels for each of the map's, as in model.py
D, M, W, FOOT = 8, 18, 4096, .17
cells = []
for kind, detail in KINDS.items():
    for d in range(D):
        for m in range(M):
            f = Image.open(f'{HERE}/build/{kind}-{d}-{m:02}.png').convert('RGBA')
            # the dark edge every Unit has in the game, round what's solid: the claws' pale marks have none
            solid = f.getchannel('A').point(lambda v: 255 if v > 236 else 0)
            edge = Image.new('RGBA', f.size, (27, 29, 40, 255)); edge.putalpha(solid.filter(ImageFilter.MaxFilter(3 if detail < 2 else 5)).filter(ImageFilter.GaussianBlur(.6)))
            f = Image.alpha_composite(edge, f); b = f.getbbox()
            assert b[0] > 0 and b[1] > 0 and b[2] < f.width and b[3] < f.height, ('cut off', kind, d, m, b)
            cells.append((kind, d*M+m, f.crop(b), round((b[0]-f.width/2)/detail, 1), round((b[1]-f.height*(.5+FOOT))/detail, 1)))
x, y, row, at = 0, 0, 0, {}
for kind, n, f, left, up in sorted(cells, key=lambda c: -c[2].height):
    if x+f.width > W: x, y, row = 0, y+row+2, 0
    at[kind, n] = (x, y, f.width, f.height, left, up); x += f.width+2; row = max(row, f.height)
sheet = Image.new('RGBA', (W, y+row))
for kind, n, f, *_ in cells: sheet.paste(f, at[kind, n][:2])
sheet.save(f'{GAME}monsters.webp', quality=80, method=6)
print(sheet.size, os.path.getsize(f'{GAME}monsters.webp')//1024, 'KB,', round(sheet.width*sheet.height*4/1e6), 'MB in memory')
with open(GAME+'monsters-layout.ts', 'w', newline='\n') as o:
    o.write('// Written by art/thornbeasts/pack.py. For each picture: where it is in the sheet, its size there, and where its corner goes from the\n// ground under the monster, in map pixels.\n\n')
    o.write('type Cell = readonly [number, number, number, number, number, number]\n\nexport const MONSTERS: Readonly<Record<string, { detail: number; cells: readonly Cell[] }>> = {\n')
    for kind, detail in KINDS.items():
        o.write(f'  {kind}: {{ detail: {detail}, cells: [\n')
        for n in range(D*M): o.write('    [%d, %d, %d, %d, %g, %g],\n' % at[kind, n])
        o.write('  ] },\n')
    o.write('}\n')
