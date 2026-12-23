"""Pages that differ from index.html only in what a shared link shows (Messages reads that from the page itself).
  python3 tools/pages.py   (again whenever index.html changes; the tests check it)"""
PAGES = {'challenge': ("You've been challenged to Toybox Tactics!", 'Tap to play your first move.'), 'result': ('Game over in Toybox Tactics!', 'Tap to see how it ended.')}
def page(name):
    title, desc = PAGES[name]; s = open('index.html').read()
    for a, b in (('og:title" content="Toybox Tactics"', f'og:title" content="{title}"'), ('content="Your move! Tap to play your turn."', f'content="{desc}"'), ('assets/og-chest.jpg', f'assets/og-{name}.jpg')):
        assert a in s, a; s = s.replace(a, b)
    return s
if __name__ == '__main__':
    for n in PAGES: open(n + '.html', 'w').write(page(n))
