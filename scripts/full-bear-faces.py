"""The full-body bears' second faces, made only from approved art (no generation): the waving bear's calm face (the S1
layers' brows and mouth) and the clipboard bear's laugh (the waving bear's), with the eyes on their own so they can move.
    uv run --with numpy --with pillow --with scipy python scripts/full-bear-faces.py
Writes public/bear-demo/fullbody/faces-<pose>.webp: 360x280 cells side by side: calm face | laugh face | eye 0, eye 1.
A cell's place on the 1800 px picture is its ORIGIN (also in full-bear.js)."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_dilation, binary_erosion
os.chdir(os.path.dirname(__file__) + '/..')
F, L = 'public/bear-demo/fullbody/', 'src/components/bear-demo/AnimatedBear/layers/bear_s1_'
W, H = 360, 280

def cell(pose, x, y): return np.asarray(Image.open(f'{F}bear-{pose}-1800.webp').convert('RGBA').crop((x, y, x + W, y + H))).astype(float)
def box(x0, y0, x1, y1):
    m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = True; return m
FUR, GLASS = np.array([253, 241, 227.]), np.array([150, 200, 248.])
def like(im, ground, near=42): return np.abs(im[..., :3] - ground).sum(-1) < near
def drawn(im, area, ground):
    """What is drawn on the glass inside an area (darker than it), and a little round it, never the fur beside it"""
    dark = area & (im[..., :3].mean(-1) < ground.mean() - 18)
    return binary_dilation(dark, iterations=4) & area & ~like(im, FUR, 60)
def heal(im, mask, ground):
    """Fill the mask from the ground round it (flat fur or flat glass), never from the nose or a frame."""
    out, known = im.copy(), ~mask & like(im, ground)
    for s in (3, 6, 12, 24, 48):
        w = gaussian_filter(known.astype(float), s)
        fill = np.dstack([gaussian_filter(out[..., c] * known, s) / np.maximum(w, 1e-6) for c in range(3)])
        new = mask & ~known & (w > .04); out[new, :3] = fill[new]; known = known | new
    soft = np.dstack([gaussian_filter(out[..., c], 3) for c in range(3)]); out[mask, :3] = soft[mask]
    return out
def ink(im, area, base):
    """The dark drawing inside an area, as an alpha over its flat ground."""
    d = np.abs(im[..., :3] - base).sum(-1); a = np.clip((d - 110) / 160, 0, 1); a[~area] = 0; return a
def patch(im, mask):
    a = np.clip(gaussian_filter(binary_dilation(mask, iterations=3).astype(float), 1.5), 0, 1); return np.dstack([im[..., :3], a * 255])
def over(im, rgb, a): im[..., :3] = im[..., :3] * (1 - a[..., None]) + rgb * a[..., None]; return im
def moved(rgba, dx, dy, k, about):
    """rgba scaled by k about a point and moved"""
    i = Image.fromarray(np.clip(rgba, 0, 255).astype('uint8'), 'RGBA'); cx, cy = about
    return np.asarray(i.transform((W, H), Image.AFFINE, (1 / k, 0, cx - (cx + dx) / k, 0, 1 / k, cy - (cy + dy) / k), Image.BICUBIC)).astype(float)
def layer(names):
    c = Image.new('RGBA', (1024, 1024))
    at = {'body': (79, 99, 852, 925), 'open_patch': (281, 94, 448, 523), 'glasses': (354, 147, 301, 111), 'open_eye0': (439, 198, 27, 38), 'open_eye1': (543, 186, 29, 38)}
    for n in names:
        x, y, w, h = at[n]; c.alpha_composite(Image.open(f'{L}{n}.webp').convert('RGBA').resize((w, h), Image.LANCZOS), (x, y))
    return np.asarray(c.crop((329, 125, 329 + W, 125 + H))).astype(float)
def save(pose, cells):
    sheet = np.concatenate(cells, 1); Image.fromarray(np.clip(sheet, 0, 255).astype('uint8'), 'RGBA').save(f'{F}faces-{pose}.webp', quality=92, alpha_quality=100, method=6)

# ── The waving bear: his own face is the laugh; the calm one is the S1's ──
w = cell('welcome', 460, 50)
eyes = drawn(w, box(98, 48, 144, 84) | box(206, 36, 254, 70), GLASS)
mouth = box(126, 121, 146, 220) | box(146, 129, 212, 220) | box(212, 121, 236, 220)
calm = heal(heal(w, eyes, GLASS), mouth, FUR)
s1, lit = layer(['body', 'open_patch']), layer(['body', 'open_patch', 'glasses'])
fur = np.median(s1[180:200, 100:200, :3].reshape(-1, 3), 0); dx, dy = 3, -10
m = np.dstack([s1[..., :3], ink(s1, box(125, 138, 226, 178), fur) * 255]); m = moved(m, dx, dy, 1, (0, 0)); over(calm, np.array([22, 108, 190.]), m[..., 3] / 255)
b = np.dstack([s1[..., :3], ink(s1, box(104, 48, 134, 70) | box(212, 34, 246, 54), fur) * 255]); b = moved(b, dx, dy + 4, 1, (0, 0)); over(calm, np.array([42, 113, 190.]), b[..., 3] / 255)
def eye(name, x, y, place):
    e = np.asarray(Image.open(f'{L}{name}.webp').convert('RGBA')); h, wd = e.shape[:2]; big = Image.fromarray(e).resize(place, Image.LANCZOS)
    c = Image.new('RGBA', (60, H)); c.paste(big, (30 - place[0] // 2, 60 - place[1] // 2)); a = np.asarray(c).astype(float)
    # its ring of fur off, and its colours as seen through the glass on the S1: the iris, the light in it
    t = np.clip((a[..., :3].mean(-1) - 70) / 120, 0, 1)[..., None]; core = gaussian_filter(binary_erosion(a[..., 3] > 200, iterations=2).astype(float), .8)
    a[..., :3] = np.array([44, 106, 178.]) * (1 - t) + np.array([134, 180, 228.]) * t; a[..., 3] = np.clip(core * 1.15, 0, 1) * 255; return a
save('welcome', [patch(calm, eyes | mouth | binary_dilation(b[..., 3] > 20, iterations=2)), np.zeros((H, W, 4)), eye('open_eye0', 0, 0, (27, 38)), eye('open_eye1', 0, 0, (29, 38))])

# ── The clipboard bear: his own face with the pupils apart; the laugh is the waving bear's ──
c = cell('clipboard', 260, 60)
pupils = box(92, 76, 111, 93) | box(196, 66, 215, 83)
calm = heal(c, pupils, GLASS)
eyes = (box(84, 66, 111, 94) | box(190, 56, 224, 83)) & ~like(c, FUR, 45)
mouth = box(108, 122, 128, 180) | box(128, 127, 172, 180) | box(172, 117, 200, 180)
laugh = heal(heal(c, eyes, GLASS), mouth, FUR)
wm = w.copy(); lips = box(126, 121, 146, 220) | box(146, 130, 212, 220) | box(212, 121, 236, 220); furw = np.median(w[225:240, 100:200, :3].reshape(-1, 3), 0)
d = np.abs(w[..., :3] - furw).sum(-1); a = np.clip((d - 30) / 60, 0, 1); a[~lips] = 0
glass = np.median(w[80:100, 230:280, :3].reshape(-1, 3), 0)
g = np.abs(w[..., :3] - glass).sum(-1); ge = np.clip((g - 60) / 120, 0, 1); ge[~(box(116, 48, 142, 66) | box(206, 36, 232, 54))] = 0; ge[like(w, FUR, 120)] = 0
wm[..., 3] = np.maximum(a, ge) * 255; wm = moved(wm, 144 - 171, 97 - 100, .92, (171, 100)); over(laugh, wm[..., :3], wm[..., 3] / 255)
def pupil():
    y, x = np.mgrid[0:H, 0:60]; r = np.hypot(x - 29.5, y - 59.5); al = np.clip(7.6 - r, 0, 1); return np.dstack([np.full((H, 60), v) for v in (20, 38, 92)] + [al * 255])
save('clipboard', [patch(calm, pupils), patch(laugh, eyes | mouth | box(108, 122, 206, 212) | binary_dilation((wm[..., 3] > 20) & ~lips, iterations=2) & box(80, 40, 230, 70)), pupil(), pupil()])

# ── The old pose, arms crossed, with legs: his own face with the eyes apart; the laugh is the waving bear's ──
own = cell('own', 240, 20); glass = np.median(own[100:130, 260:300, :3].reshape(-1, 3), 0)
eyes = (box(109, 88, 136, 124) | box(136, 104, 141, 120) & (own[..., 2] > 150) | box(212, 76, 243, 114)) & ~like(own, FUR, 45)
calm = heal(own, eyes, glass)
brows, mouth = (box(104, 62, 138, 90) | box(206, 48, 244, 76)) & ~like(own, FUR, 45), box(122, 152, 226, 192)
laugh = heal(heal(own, eyes | brows, glass), mouth, FUR)
k = .96; ow = w.copy(); ow[..., 3] = np.maximum(a, ge) * 255; ow = moved(ow, 167 - 171, 124 - 100, k, (171, 100)); ow[128:152, :130, 3] = 0; over(laugh, ow[..., :3], ow[..., 3] / 255)
save('own', [patch(calm, eyes), patch(laugh, eyes | brows | mouth | (ow[..., 3] > 20)), eye('open_eye0', 0, 0, (27, 38)), eye('open_eye1', 0, 0, (29, 38))])

# a look at them, on their pictures
def look(base, *ps):
    o = base.copy()
    for p in ps: over(o, p[..., :3], p[..., 3] / 255)
    return o
if os.environ.get('LOOK'):
    def eyed(base, sheet, places):
        o = base.copy()
        for i, (x, y) in enumerate(places):
            e = sheet[:, 720 + 60 * i:780 + 60 * i]; full = np.zeros((H, W, 4)); full[y - 60:, x - 30:x + 30] = e[:H - y + 60]; o = look(o, full)
        return o
    A = np.asarray(Image.open(F + 'faces-welcome.webp').convert('RGBA')).astype(float); B = np.asarray(Image.open(F + 'faces-clipboard.webp').convert('RGBA')).astype(float)
    D = np.asarray(Image.open(F + 'faces-own.webp').convert('RGBA')).astype(float)
    row = np.concatenate([eyed(look(w, A[:, :W]), A, [(123, 84), (231, 71)]), eyed(look(c, B[:, :W]), B, [(102, 84), (206, 74)]), look(c, B[:, W:2 * W]), own, eyed(look(own, D[:, :W]), D, [(125, 106), (227, 95)]), look(own, D[:, W:2 * W])], 1)
    i = Image.fromarray(np.clip(row, 0, 255).astype('uint8'), 'RGBA'); bg = Image.new('RGBA', i.size, '#06215E'); bg.alpha_composite(i); bg.convert('RGB').resize((i.width * 2, i.height * 2)).save(os.environ['LOOK'])
