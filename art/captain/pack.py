# Crops every picture to what's in it, packs them close together, and writes where each one is.
# Needs Python with Pillow. How to run it: docs/character-models.md.
from PIL import Image, ImageFilter
import os
D, M, HERE = 8, 23, os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, '..', '..', 'src', 'client', 'pictures', '')
cells = []
for d in range(D):
    for i in range(M):
        f, t = (Image.open(f'{HERE}/build/frames/{k}-{d}-{i:02}.png').convert('RGBA') for k in ('figure', 'team'))
        # the dark edge every Unit has in the game, round what's solid: the sword's pale sweep has none
        solid = f.getchannel('A').point(lambda v: 255 if v > 236 else 0)
        edge = Image.new('RGBA', f.size, (27, 29, 40, 255)); edge.putalpha(solid.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.6)))
        f = Image.alpha_composite(edge, f)
        cells.append((d*M+i, f, t, f.getbbox()))
        b = f.getbbox(); assert b[0] > 0 and b[1] > 0 and b[2] < f.width and b[3] < f.height, ('cut off', d, i, b)
W, x, y, row, at = 2048, 0, 0, 0, {}
for n, f, t, b in sorted(cells, key=lambda c: c[3][1]-c[3][3]):
    w, h = b[2]-b[0], b[3]-b[1]
    if x+w > W: x, y, row = 0, y+row+2, 0
    at[n] = (x, y, w, h, b[0], b[1]); x += w+2; row = max(row, h)
H = y+row
for k, j in (('figure', 1), ('team', 2)):
    s = Image.new('RGBA', (W, H))
    for c in cells: s.paste(c[j].crop(c[3]), at[c[0]][:2])
    s.save(f'{GAME}captain-{k}.webp', quality=92, method=6); print(k, s.size, os.path.getsize(f'{GAME}captain-{k}.webp')//1024, 'KB')
print('memory MB, cropped and not:', round(W*H*8/1e6), round(320*320*8*184/1e6))
with open(GAME+'captain-layout.ts', 'w', newline='\n') as o:
    o.write('// Written by art/captain/pack.py. For each picture: where it is in the sheet, its size, and where that goes in its box.\n\n')
    o.write('export const CAPTAIN: readonly (readonly [number, number, number, number, number, number])[] = [\n')
    for n in range(D*M): o.write('  [%d, %d, %d, %d, %d, %d],\n' % at[n])
    o.write(']\n')
