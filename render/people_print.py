# Profile pictures for the made-up people: museum objects (Cleveland Museum of Art, CC0), cut out and redrawn as a grid of small marks.
#   uv run --with "rembg[cpu]",pillow,numpy,scikit-image render/people_print.py <folder for the photos> <out dir> [names]
# SPLIT=1 leaves the left half as the museum photo.
import sys, os, json, urllib.request, numpy as np
from PIL import Image, ImageDraw
from rembg import remove, new_session
from skimage.exposure import equalize_adapthist
src, out = sys.argv[1:3]; os.makedirs(src, exist_ok=True); os.makedirs(out, exist_ok=True)
# file: (museum id, ground, paper, how much of the width or height it fills, shift down)
PICK = {
    'tulip': (329318, '#e5341b', '#f6f4ee', 1.0, .05), 'cat': (122512, '#ff7a12', '#fff8ec', .9, .06), 'camel': (143168, '#c98a00', '#fffbea', .82, .02),
    'helmet': (96109, '#101216', '#f1f1ee', .84, .02), 'horse': (156117, '#5a2be2', '#f5f2ff', .84, .02), 'morion': (170210, '#0a7d8c', '#eefaf9', .86, 0),
    'falcon': (154223, '#0c1f4a', '#eef2fb', .86, .02), 'elephant': (150549, '#0b7a46', '#f0f7ee', .84, .02), 'youth': (108314, '#e02a86', '#fff3f8', .88, .02),
    'lion': (146722, '#a4122b', '#fdf1ec', .84, .02), 'bull': (121887, '#16622f', '#f3f8ea', .9, .02), 'rabbit': (142742, '#d8f03a', '#16181a', .9, .02),
    'marble': (125224, '#2c8fe6', '#f4f9ff', .88, .02),
}
NW, NH, CELL = 68, 86, 14; W, H = NW * CELL, NH * CELL # the photo slot on the card is upright
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, k: tuple(round(x + (y - x) * k) for x, y in zip(a, b))
ses = new_session('isnet-general-use'); only = sys.argv[3:]
for name, (mid, ground, paper, fit, down) in PICK.items():
    if only and name not in only: continue
    f = f'{src}/{mid}.jpg'
    if not os.path.exists(f):
        get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'image-fetch/1.0'}), timeout=30).read()
        d = json.loads(get(f'https://openaccess-api.clevelandart.org/api/artworks/{mid}'))['data']
        assert d['share_license_status'] == 'CC0', name
        open(f, 'wb').write(get(d['images']['web']['url']))
    im = remove(Image.open(f).convert('RGB'), session=ses); im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 128)).getbbox())
    k = min(NW * .92 / im.width, NH * fit / im.height); w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im.getchannel('A').resize((w, h), Image.BOX), float) / 255
    rgba = np.asarray(im.convert('RGB').convert('L'), float); m = np.asarray(im.getchannel('A')) > 128
    lo, hi = np.percentile(rgba[m], [2, 98]); g = np.clip((rgba - lo) / (hi - lo + 1e-6), 0, 1); g = np.where(m, g, np.median(g[m]))
    g = np.asarray(Image.fromarray((equalize_adapthist(g, clip_limit=.02) * 255).astype('uint8')).resize((w, h), Image.BOX), float) / 255
    dark = rgb(paper)[0] < 90; g = 1 - g if dark else g
    rank = np.full(g.shape, 1.); on = a > .5; v = g[on]; rank[on] = v.argsort().argsort() / v.size # equal use of every mark, light to dark
    ink, pap = rgb(ground), rgb(paper); G = mix(ink, (255, 255, 255), .16) if sum(ink) < 560 else mix(ink, (0, 0, 0), .1)
    deep = mix(ink, (0, 0, 0), .28) if not dark else ink; soft = mix(deep, pap, .35)
    pic = Image.new('RGB', (W, H), ink); d = ImageDraw.Draw(pic)
    for i in range(NW): d.line([(i * CELL, 0), (i * CELL, H)], fill=G)
    for i in range(NH): d.line([(0, i * CELL), (W, i * CELL)], fill=G)
    x0, y0 = (NW - w) // 2, round((NH - h) / 2 + down * NH); rnd = np.random.default_rng(mid)
    for y in range(h):
        for x in range(w):
            if not on[y, x]: continue
            X, Y = (x0 + x) * CELL, (y0 + y) * CELL; d.rectangle([X, Y, X + CELL, Y + CELL], fill=pap)
            t = rank[y, x] + rnd.normal(0, .035); c = CELL // 2
            if t < .2: d.rectangle([X + 1, Y + 1, X + CELL - 1, Y + CELL - 1], outline=deep, width=3)          # darkest: a box
            elif t < .3: d.rectangle([X + 2, Y + 2, X + CELL - 2, Y + CELL - 2], outline=deep, width=1); d.rectangle([X + c - 1, Y + c - 1, X + c + 1, Y + c + 1], fill=deep)
            elif t < .46: d.line([X, Y, X + CELL, Y + CELL], fill=soft, width=1); d.line([X + CELL, Y, X, Y + CELL], fill=soft, width=1) # a cross
            elif t < .6: [d.point((X + p, Y + q), fill=soft) or d.rectangle([X + p, Y + q, X + p + 1, Y + q + 1], fill=soft) for p in (2, 6, 10) for q in (2, 6, 10)] # fine dots
            elif t < .8: d.rectangle([X + c - 1, Y + c - 1, X + c + 1, Y + c + 1], fill=deep)                   # one dot
            elif t < .88: d.rectangle([X + c, Y + c, X + c + 1, Y + c + 1], fill=soft)
    if os.environ.get('SPLIT'): # left half: the museum photo, right half: the print
        big = im.resize((w * CELL, h * CELL), Image.LANCZOS); half = Image.new('RGB', (W, H), ink); half.paste(big, (x0 * CELL, y0 * CELL), big)
        pic.paste(half.crop((0, 0, W // 2, H)), (0, 0))
    pic.save(f'{out}/{name}.png', optimize=True)
