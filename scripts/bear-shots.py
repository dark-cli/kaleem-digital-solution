"""The Medical Bear page's screenshots (src/pages/[locale]/medical-bear.astro), from a MOCK clinic only, never real data.

Taken the way the promo videos are recorded (/home/max/promo-studio/tools/recorder.py): Playwright driving Chrome,
signed in with Sign in's one-click mock accounts on a demo server filled with the busy working day
(`clinic-server mock-data --workday`). The window is half the recorder's 1366x768 screen (683x768): the app in its
narrow layout, so its words stay readable beside the text on a desktop and across a phone. Each screen in Arabic and
in English, saved at twice the screen's pixels (SCALE):

    public/assets/bear/screens/<name>.png      Arabic
    public/assets/bear/screens/<name>-en.png   English

    python3 scripts/bear-shots.py [--base http://localhost:5187] [--lang ar,en] [--theme dark] [--only lab,reports]

The dashboard cards (the product page's hero, the Solutions tile, the home page): the dashboard at the size of the
other projects' pictures on the site (1200x1252), light and dark, so the windows match side by side:

    python3 scripts/bear-shots.py --only dashboard --size 720x751 --fit 1200x1252 --suffix card --theme dark
    python3 scripts/bear-shots.py --only dashboard --size 720x751 --fit 1200x1252 --suffix card-light --theme light
    → screens/dashboard-card.png, dashboard-card-en.png, dashboard-card-light.png, dashboard-card-light-en.png

Needs the clinic app (~/dev/clinic_MIP/web) running against that demo server; `npm run optimize:images` afterwards
remakes the WebP variants.
"""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

SIZE = {'width': 683, 'height': 768}  # half the recorder's 1366x768
SCALE = 2  # device pixels per CSS pixel: 1366x1536 files
OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'bear' / 'screens'

# The mock clinic's people, by the name Sign in lists (clinic_MIP crates/demo cast.rs)
PEOPLE = {'reception': 'هدى جبار', 'owner': 'كريم هادي', 'accountant': 'سلام يوسف', 'pharmacy': 'رشا حميد', 'lab': 'علي كاظم'}

# The page's modules: file name → (who, the app's address)
SCREENS = {
    'dashboard': ('owner', '/dashboard'),
    'reception-queue': ('reception', '/queue'),
    'appointments': ('reception', '/appointments'),
    'call-list': ('reception', '/contacts'),
    'patients': ('reception', '/patients'),
    'orders': ('reception', '/orders'),
    'approvals': ('owner', '/approvals'),
    'pharmacy': ('pharmacy', '/pharmacy'),
    'lab': ('lab', '/lab'),
    'payments': ('reception', '/payments'),
    'shift-closing': ('reception', '/shift-closing'),
    'accounts': ('accountant', '/books'),
    'prices': ('owner', '/settings/prices'),
    'reports': ('owner', '/reports'),
}

ap = argparse.ArgumentParser()
ap.add_argument('--base', default='http://localhost:5187')
ap.add_argument('--lang', default='ar,en')
ap.add_argument('--theme', default='dark')
ap.add_argument('--only', default='')
ap.add_argument('--out', default=str(OUT))
ap.add_argument('--size', default='')  # WxH: another window than SIZE
ap.add_argument('--fit', default='')  # WxH: the saved picture resized to exactly this
ap.add_argument('--suffix', default='')  # added to the file name: dashboard-<suffix>.png
args = ap.parse_args()
BASE = args.base.rstrip('/')
OUT = Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)
if args.size:
    SIZE = dict(zip(('width', 'height'), (int(x) for x in args.size.split('x'))))


def speaking(lang):
    # The account's language, whatever the mock account keeps (the app follows it at sign-in)
    def route(r):
        response = r.fetch()
        body = response.json()
        body.get('identity', {}).get('traits', {})['language'] = lang
        r.fulfill(response=response, json=body)
    return route


def signed_in(browser, who, lang, theme):
    ctx = browser.new_context(viewport=SIZE, device_scale_factor=SCALE)
    ctx.route('**/sessions/whoami*', speaking(lang))
    ctx.add_init_script(f"localStorage.setItem('clinic-language', '{lang}')")
    ctx.add_init_script(f"localStorage.setItem('clinic-theme', '{theme}')")
    page = ctx.new_page()
    page.goto(BASE + '/login')
    page.wait_for_selector('.cds--accordion', timeout=60000)
    item = page.locator('.cds--contained-list-item', has_text=PEOPLE[who]).locator('button')
    page.wait_for_timeout(1000)
    if not item.first.is_visible():
        page.locator('.cds--accordion__heading').first.click()
    item.first.click()
    page.wait_for_url(lambda url: '/login' not in url, timeout=60000)
    page.wait_for_timeout(5000)
    return ctx, page


def main():
    only = [s for s in args.only.split(',') if s] or list(SCREENS)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        for lang in args.lang.split(','):
            for who in dict.fromkeys(SCREENS[s][0] for s in only):
                ctx, page = signed_in(browser, who, lang, args.theme)
                for name in [s for s in only if SCREENS[s][0] == who]:
                    try:
                        page.goto(BASE + SCREENS[name][1])
                        page.wait_for_selector('main', timeout=60000)
                        page.wait_for_timeout(4000)
                        page.mouse.move(0, 0)
                        stem = f'{name}-{args.suffix}' if args.suffix else name
                        file = OUT / (f'{stem}.png' if lang == 'ar' else f'{stem}-{lang}.png')
                        page.screenshot(path=str(file))
                        if args.fit:
                            from PIL import Image
                            Image.open(file).resize(tuple(int(x) for x in args.fit.split('x')), Image.LANCZOS).save(file)
                        print(file.name, flush=True)
                    except Exception as e:  # noqa: BLE001 — a screen that can't open is reported, the rest go on
                        print(name, lang, 'FAILED', str(e).splitlines()[0], flush=True)
                ctx.close()
        browser.close()


if __name__ == '__main__':
    main()
