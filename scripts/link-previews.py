"""The pictures a shared link shows (WhatsApp, Telegram, Facebook…), 1200 x 630, drawn from the site's own parts:
  python3 scripts/link-previews.py      (needs Playwright with Chrome, and Pillow)
Kaleem's (public/assets/og-default*.jpg), The Bear's landing page (public/bear-demo/og-*.jpg) and The Bear's app, whose
page names it on kaleem.dev, as it has no address of its own in the build (public/bear-demo/og-app.jpg). A changed
picture gets a new name or a new ?v= where it is named: the apps keep a preview for days."""
import io, random
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PUB = (ROOT / 'public').as_uri()
GS = (ROOT / 'src/web-ui/fonts').as_uri()
random.seed(7)
FACES = f'''
@font-face{{font-family:G;src:url({GS}/google-sans-arabic-wght-normal.woff2);font-weight:400 700;unicode-range:U+0600-06FF,U+FB50-FDFF,U+FE70-FEFF}}
@font-face{{font-family:G;src:url({GS}/google-sans-latin-wght-normal.woff2);font-weight:400 700;unicode-range:U+0000-00FF,U+2000-206F}}
@font-face{{font-family:News;src:url({PUB}/fonts/newsreader-latin-400.woff2);font-weight:200 800}}
@font-face{{font-family:Amiri;src:url({PUB}/fonts/amiri-arabic-700.woff2);font-weight:700}}
@font-face{{font-family:Plex;src:url({PUB}/fonts/ibm-plex-sans-latin-400.woff2);font-weight:400;unicode-range:U+0000-00FF}}
@font-face{{font-family:Plex;src:url({PUB}/fonts/ibm-plex-sans-arabic-arabic-400.woff2);font-weight:400;unicode-range:U+0600-06FF}}
*{{box-sizing:border-box;margin:0}} body{{width:1200px;height:630px;overflow:hidden;position:relative}}'''

def page(lang, css, body):
    return f'<!doctype html><html lang="{lang}" dir="{"rtl" if lang == "ar" else "ltr"}"><meta charset="utf-8"><style>{FACES}{css}</style><body>{body}'

MOUNTAIN = f'''body{{background:#04143c;color:#fff;font-family:G}}
.m{{position:absolute;inset:0;background:url({PUB}/bear-demo/mountain-1600.webp) center 62%/cover}}'''

def landing(lang, brand, h):
    side = 'left' if lang == 'ar' else 'right'
    away = 'right' if side == 'left' else 'left'
    return page(lang, MOUNTAIN + f'''
.m::after{{content:'';position:absolute;inset:0;background:linear-gradient(to {side},rgb(4 20 60/.72),transparent 72%)}}
.t{{position:absolute;inset-block:0;inset-inline-start:72px;width:640px;display:grid;align-content:center;gap:30px}}
.b{{display:flex;align-items:center;gap:16px;font-size:32px;font-weight:500}} .b img{{width:60px;border-radius:14px}}
h1{{font-size:{66 if lang == 'ar' else 64}px;line-height:{1.36 if lang == 'ar' else 1.14};font-weight:600;text-wrap:balance}}
.bear{{position:absolute;top:52px;{side}:96px;height:920px}}''',
    f'<div class="m"></div><img class="bear" src="{PUB}/bear-demo/fullbody/bear-own-1800.webp"><div class="t"><div class="b"><img src="{PUB}/bear/img/bear-logo-180.png">{brand}</div><h1>{h}</h1></div>')

def app():
    return page('ar', MOUNTAIN + '''.m::after{content:'';position:absolute;inset:0;background:rgb(4 20 60/.5)}
.t{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center}
.t img{width:176px;border-radius:40px;margin-bottom:30px} h1{font-size:88px;line-height:1.3;font-weight:600}
p{font-size:38px;color:#e6f4ff;margin-top:22px}''',
    f'<div class="m"></div><div class="t"><img src="{PUB}/bear/img/bear-logo-180.png"><h1>الدب الطبي</h1><p>كل العيادة، بنظام واحد</p></div>')

def kaleem(lang, h, sub):
    # never a star over the words
    words = range(560, 1160) if lang == 'ar' else range(50, 640)
    spots = [(x, y) for x, y in ((random.randint(0, 1200), random.randint(0, 630)) for _ in range(150)) if not (x in words and 40 < y < 590)]
    stars = ''.join(f'<path transform="translate({x} {y}) scale({random.choice([.5, .7, 1, 1.3])})" d="M0-8Q.8-.8 8 0 .8.8 0 8-.8.8-8 0-.8-.8 0-8Z" fill="{random.choice(["#fff", "#f5e6ab", "#d9c9f2", "#f2c6b4"])}" opacity="{random.choice([.35, .6, .9])}"/>' for x, y in spots)
    def window(x, y, turn, inside, fill='#fbf7ef'):
        return f'''<g transform="translate({x} {y}) rotate({turn})"><rect x="7" y="7" width="400" height="330" rx="10" fill="#1e2321" stroke="#fbf7ef" stroke-width="2.5"/>
<rect width="400" height="330" rx="10" fill="{fill}" stroke="#fbf7ef" stroke-width="2.5"/><path d="M0 34V10a10 10 0 0 1 10-10h380a10 10 0 0 1 10 10v24z" fill="#1e2321"/><circle cx="20" cy="17" r="5" fill="#f2c6b4"/><circle cx="38" cy="17" r="5" fill="#f5e6ab"/>{inside}</g>'''
    bar = lambda x, y, w, c='#d8d2c4', t=12: f'<rect x="{x}" y="{y}" width="{w}" height="{t}" rx="{t / 2}" fill="{c}"/>'
    front = bar(28, 62, 130, '#1e2321', 16) + bar(28, 90, 210) + ''.join(f'<rect x="{28 + i * 118}" y="122" width="106" height="72" rx="8" fill="{c}"/>' + bar(42 + i * 118, 140, 50, '#1e2321') + bar(42 + i * 118, 162, 70, '#1e232155', 8) for i, c in enumerate(['#f5e6ab', '#d9c9f2', '#cfe3f5'])) + ''.join(bar(28, y, w) + f'<rect x="306" y="{y - 6}" width="66" height="24" rx="6" fill="{c}"/>' for y, w, c in [(226, 180, '#fbc926'), (262, 220, '#1e2321'), (298, 150, '#1e2321')])
    stack = window(30, 34, -9, '', '#d9c9f2') + window(66, 18, 7, '', '#cfe3f5') + window(44, 40, -2, front)
    # the drawing mirrors with the language; it holds no words
    place = 'translate(70 118)' if lang == 'ar' else 'translate(652 118)'
    font = 'Amiri' if lang == 'ar' else 'News'
    return page(lang, f'''body{{background:#1e2321;color:#fbf7ef}} svg.s{{position:absolute;inset:0}}
.l{{position:absolute;top:58px;inset-inline-start:72px;height:84px}}
.t{{position:absolute;top:206px;inset-inline-start:72px;width:540px}}
h1{{font:700 {100 if lang == 'ar' else 92}px/{1.4 if lang == 'ar' else 1.05} {font};letter-spacing:{0 if lang == 'ar' else '-.02em'}}}
p{{font:400 30px/1.55 Plex;margin-top:{14 if lang == 'ar' else 28}px;color:#d9d6cd}}''',
    f'<svg class="s" width="1200" height="630">{stars}<g transform="{place}">{stack}</g></svg><img class="l" src="{PUB}/assets/logo/kaleem-lockup-e{"-ar" if lang == "ar" else ""}-chalk.svg"><div class="t"><h1>{h}</h1><p>{sub}</p></div>')

PICTURES = {
    'bear-demo/og-ar.jpg': landing('ar', 'الدب الطبي', 'يصل إلى عيادتك مراجعون أكثر، ويمضي يومك فيها بهدوء أكبر'),
    'bear-demo/og-en.jpg': landing('en', 'The Bear', 'More patients come to your clinic, and your day inside it gets calmer'),
    'bear-demo/og-app.jpg': app(),
    'assets/og-default.jpg': kaleem('en', 'Liberate your data.', 'We get your data out of old, locked systems and rebuild it on modern tech that you own.'),
    'assets/og-default-ar.jpg': kaleem('ar', 'حرّر بياناتك.', 'نُخرج بياناتك من الأنظمة القديمة والمغلقة، ونعيد بناءها على تقنيات حديثة تملكها أنت.'),
}
with sync_playwright() as p:
    tab = p.chromium.launch(channel='chrome').new_page(viewport={'width': 1200, 'height': 630})
    for name, html in PICTURES.items():
        file = ROOT / '.preview.html'
        file.write_text(html)
        tab.goto(file.as_uri()); tab.evaluate('document.fonts.ready'); tab.wait_for_timeout(300)
        Image.open(io.BytesIO(tab.screenshot())).convert('RGB').save(ROOT / 'public' / name, quality=88, optimize=True, progressive=False)
        file.unlink()
        print(name, (ROOT / 'public' / name).stat().st_size // 1024, 'KB')
