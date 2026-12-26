"""Pages that differ from index.html only in what a shared link shows (Messages reads that from the page itself).
  python3 tools/pages.py   (again whenever index.html changes; the tests check it)"""
# move, challenged and over are the pages links go to now. A phone that still has an older version of the app saved has never
# seen them, so it fetches them, and OLDER turns the link into the kind that version reads (see linkFor in js/msg.js).
# challenge and result stay for links already sent.
OLDER = '''  <script>
    (function (c) {
      if (c.slice(0, 4) !== '#g=9') return;
      var n = parseInt(c.slice(4, 7), 36), d = c.slice(7, 7 + n), missing = n - d.length;
      if (!missing) d = d.replace(/Q([012])/g, function (_, k) { return '-_Q'[k]; });
      history.replaceState(null, '', location.pathname + location.search + '#g=' + d + '.' + (d.length + missing).toString(36) + 'z');
    })(location.hash);
  </script>
'''
PAGES = {'challenge': ("You've been challenged to Toybox Tactics!", 'Tap to play your first move.'), 'result': ('Game over in Toybox Tactics!', 'Tap to see how it ended.')}
NOW = {'move': None, 'challenged': 'challenge', 'over': 'result'}
def page(name):
    if name in NOW:
        s = page(NOW[name]) if NOW[name] else open('index.html').read(); a = '  <script type="module"'
        assert s.count(a) == 1; return s.replace(a, OLDER + a)
    title, desc = PAGES[name]; s = open('index.html').read()
    for a, b in (('og:title" content="Toybox Tactics"', f'og:title" content="{title}"'), ('content="Your move! Tap to play your turn."', f'content="{desc}"'), ('assets/og-chest.jpg', f'assets/og-{name}.jpg')):
        assert a in s, a; s = s.replace(a, b)
    return s
if __name__ == '__main__':
    for n in [*PAGES, *NOW]: open(n + '.html', 'w').write(page(n))
