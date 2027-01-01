# A look at what was taken, on a green ground: python look.py kinds moments direction picture.png
from PIL import Image
import sys
kinds, ms, d, to = sys.argv[1].split(','), sys.argv[2].split(','), sys.argv[3], sys.argv[4]
C = 250; S = Image.new('RGB', (C*len(ms), C*len(kinds)), (96, 128, 62))
for r, k in enumerate(kinds):
    for c, m in enumerate(ms):
        im = Image.open(f'build/{k}-{d}-{int(m):02}.png'); S.paste(im, (c*C+(C-im.width)//2, r*C+(C-im.height)//2), im)
S.save(to)
