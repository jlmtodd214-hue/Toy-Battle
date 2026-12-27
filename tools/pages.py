"""Pages that differ from index.html only in what a shared link shows (Messages reads that from the page itself).
  python3 tools/pages.py   (again whenever index.html changes; the tests check it)"""
# turn, new and end are the pages links go to now. A phone that still has an older version of the app saved has never
# seen them, so it fetches them, and OLDER turns the link into the kind that version reads (js/link.js).
# The others stay for links already sent.
OLDER = '<script type="module">import { forOlder } from "./js/link.js"; forOlder(); import("./js/app.js");</script>'
PAGES = {'challenge': ("You've been challenged to Toybox Tactics!", 'Tap to play your first move.', 'new'), 'result': ('Game over in Toybox Tactics!', 'Tap to see how it ended.', 'over')}
NOW = {'turn': None, 'new': 'challenge', 'end': 'result', 'move': None, 'challenged': 'challenge', 'over': 'result'}
def page(name):
    if name in NOW:
        s = page(NOW[name]) if NOW[name] else open('index.html').read(); a = '<script type="module" src="js/app.js"></script>'
        assert s.count(a) == 1; return s.replace(a, OLDER)
    title, desc, pic = PAGES[name]; s = open('index.html').read()
    for a, b in (('og:title" content="Toybox Tactics"', f'og:title" content="{title}"'), ('content="Your move! Tap to play your turn."', f'content="{desc}"'), ('assets/og-chest.jpg', f'assets/og-{pic}.jpg')):
        assert a in s, a; s = s.replace(a, b)
    return s
if __name__ == '__main__':
    for n in [*PAGES, *NOW]: open(n + '.html', 'w').write(page(n))
