"""The old pose (arms crossed) with legs: the approved full-body drawing (bear-brand option_B, cut out), its coat, collar
and stethoscope taken from the clean original half-body drawing (rig/sources/open.png), where option_B's lines break.
    uv run --with opencv-python-headless --with numpy --with pillow python scripts/full-bear-own.py OUTDIR"""
import sys, os, cv2, numpy as np
from PIL import Image
CHARACTER = os.path.expanduser('~/dev/bear-brand/character/')
def cut():
    """The figure off its white page: his faint outline closed first, so the page can't run in through its gaps"""
    im = np.asarray(Image.open(CHARACTER + 'fullbody/option_B.png').convert('RGB')).astype(np.float32); h, w = im.shape[:2]
    low, sat = im.min(2), im.max(2) - im.min(2); clear = (low > 244) & (sat < 9)
    blue = (im[..., 2] - im[..., 0] > 80) & (im[..., 2] > 170); floor = np.nonzero(blue.sum(1) > 120)[0].max() - 40
    clear[floor:] |= (low[floor:] > 190) & (im[floor:, :, 2] - im[floor:, :, 0] > 8) & (sat[floor:] < 45)   # the floor's shadow
    ink = cv2.morphologyEx((~clear).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(ink, connectivity=8); ink = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    pad = cv2.copyMakeBorder(1 - ink, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    n, lab = cv2.connectedComponents(pad, connectivity=4); page = (lab == lab[0, 0])[1:-1, 1:-1]
    fig = (~page).astype(np.uint8); ys, xs = np.nonzero(fig); y0, y1, x0, x1 = ys.min() - 6, ys.max() + 7, xs.min() - 6, xs.max() + 7
    fig = cv2.erode(fig, np.ones((3, 3), np.uint8)); k = 1800 / (y1 - y0); size = (round((x1 - x0) * k), 1800)
    rgb = np.asarray(Image.fromarray(im[y0:y1, x0:x1].astype(np.uint8)).resize(size, Image.LANCZOS)).astype(np.float32)
    al = np.clip((cv2.GaussianBlur(cv2.resize(fig[y0:y1, x0:x1].astype(np.float32), size, interpolation=cv2.INTER_CUBIC), (0, 0), 2.4) - .5) * 2.2 + .5, 0, 1)
    return np.dstack([rgb, al * 255]).astype(np.float32)
B = cut()
O = np.asarray(Image.open(CHARACTER + 'anim/rig/sources/open.png').convert('RGB')).astype(np.float32)
H, W = B.shape[:2]
g = lambda x: cv2.GaussianBlur(cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY), (0, 0), 1.2)
flat = B[..., :3] * B[..., 3:] / 255 + np.array([3, 110, 203.]) * (1 - B[..., 3:] / 255)
sift = cv2.SIFT_create(6000); k1, d1 = sift.detectAndCompute(g(O), None); k2, d2 = sift.detectAndCompute(g(flat), None)
m = [a for a, b in cv2.BFMatcher().knnMatch(d1, d2, k=2) if a.distance < .75 * b.distance]
M, ok = cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]), np.float32([k2[x.trainIdx].pt for x in m]), ransacReprojThreshold=3)
print('matches', len(m), 'agreeing', int(ok.sum()), 'scale', round(float(np.hypot(M[0, 0], M[1, 0])), 3), 'size', W, H)
over = cv2.warpAffine(O, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
# the last pixels: the original is bent softly onto the full-body drawing (dense flow, smoothed)
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g(flat), g(over), None)
solid = cv2.GaussianBlur((B[..., 3] > 250).astype(np.float32), (0, 0), 14) + 1e-3
flow = np.dstack([cv2.GaussianBlur(np.clip(flow[..., c], -8, 8) * (B[..., 3] > 250), (0, 0), 14) / solid for c in (0, 1)]).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); bend = lambda x: cv2.remap(x, xx + flow[..., 0], yy + flow[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
over = bend(over)
# where the original is taken: inside the figure and inside the original's own outline (its page is blue), below the chin
page = (np.abs(O - np.array([3, 110, 203.])).sum(-1) < 40).astype(np.uint8)
n, lab = cv2.connectedComponents(page); page = (lab == lab[5, 5]).astype(np.uint8)
body = bend(cv2.warpAffine((1 - page).astype(np.float32), M, (W, H), flags=cv2.INTER_LINEAR, borderValue=0))
inside = (body > .9) & (B[..., 3] > 250)
inside = cv2.erode(inside.astype(np.uint8), np.ones((13, 13), np.uint8))
to = lambda x, y: (M @ np.array([x, y, 1.])).astype(int)
area = np.zeros((H, W), np.uint8); cv2.fillPoly(area, [np.array([to(*p) for p in [(250, 380), (350, 385), (420, 560), (490, 420), (700, 345), (790, 315), (960, 400), (960, 900), (700, 960), (250, 900), (60, 900), (60, 500)]])], 1)
a = cv2.GaussianBlur((inside & area).astype(np.float32), (0, 0), 3)[..., None]; a *= (cv2.erode((B[..., 3] > 250).astype(np.uint8), np.ones((5, 5), np.uint8)))[..., None]
# the two drawings' whites meet with no step
near = (inside & area).astype(bool) & (B[..., :3].min(-1) > 235) & (over.min(-1) > 235)
over += np.median(B[..., :3][near], 0) - np.median(over[near], 0)
R = B.copy(); R[..., :3] = B[..., :3] * (1 - a) + over * a
i = Image.fromarray(np.clip(R, 0, 255).astype(np.uint8), 'RGBA')
i.save(f'{sys.argv[1]}/bear-own-1800.webp', quality=88, alpha_quality=100, method=6); i.resize((round(W / 2), 900), Image.LANCZOS).save(f'{sys.argv[1]}/bear-own-900.webp', quality=88, alpha_quality=100, method=6)
if os.environ.get('LOOK'):
    p = lambda x: (lambda c: (c.alpha_composite(x), c.convert('RGB'))[1])(Image.new('RGBA', x.size, '#06215E'))
    b, r = p(Image.fromarray(B.astype(np.uint8), 'RGBA')), p(i); s = Image.new('RGB', (2 * W + 20, 900)); s.paste(b.crop((0, 0, W, 900)), (0, 0)); s.paste(r.crop((0, 0, W, 900)), (W + 20, 0)); s.save(os.environ['LOOK'])
