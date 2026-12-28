// Update an element's contents to match new HTML/SVG markup while keeping the existing nodes
// wherever possible. Re-creating images and sprite animations on every tap made all the
// characters flash as they reloaded; patching in place only touches what actually changed.

// Children are matched by key so a troop or card keeps its own element when others move.
const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-k') || n.getAttribute('data-node') || n.getAttribute('data-id') : null);

// Attributes that are recomputed from the clock on each render; rewriting them would restart animations.
function volatile(el, name, oldV, newV) {
  if (name === 'style' && /animation-delay/.test(oldV) && oldV.replace(/animation-delay:[^;]*;?/, '') === newV.replace(/animation-delay:[^;]*;?/, '')) return true;
  if (name === 'viewBox' && el.classList?.contains('board')) return true; // set by fitBoard after rendering
  return false;
}

function syncAttrs(from, to) {
  for (const { name, value } of [...to.attributes]) {
    const old = from.getAttribute(name);
    if (old !== value && !(old !== null && volatile(from, name, old, value))) from.setAttribute(name, value);
  }
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && !(name === 'viewBox' && from.classList?.contains('board')) && !(name === 'x' && from.classList?.contains('flip'))) from.removeAttribute(name);
}

function morphNode(from, to) {
  if (from.nodeType !== 1) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  syncAttrs(from, to);
  morphChildren(from, to);
}

const same = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName;

function morphChildren(parent, next) {
  const olds = [...parent.childNodes];
  const keyed = new Map();
  for (const o of olds) { const k = keyOf(o); if (k != null && !keyed.has(k)) keyed.set(k, o); }
  const used = new Set();
  let cursor = 0;
  const kids = [...next.childNodes];
  kids.forEach((n, i) => {
    const k = keyOf(n);
    let match = null;
    if (k != null) { const o = keyed.get(k); if (o && !used.has(o) && same(o, n)) match = o; }
    else {
      while (cursor < olds.length && (used.has(olds[cursor]) || keyOf(olds[cursor]) != null)) cursor++;
      if (cursor < olds.length && same(olds[cursor], n)) match = olds[cursor++];
    }
    const at = parent.childNodes[i] || null;
    if (match) {
      used.add(match);
      morphNode(match, n);
      if (match !== at) parent.insertBefore(match, at);
    } else parent.insertBefore(n, at);
  });
  for (const o of olds) if (!used.has(o) && o.parentNode === parent && !kids.includes(o)) o.remove();
  while (parent.childNodes.length > kids.length) parent.lastChild.remove();
}

// Set el's contents to `html`, reusing existing nodes. Skips the work entirely when nothing changed.
export function patch(el, html) {
  if (!el || el._html === html) return;
  el._html = html;
  for (const o of el.querySelectorAll('.leaving')) o.remove(); // on its way out and no part of what is drawn: not to be taken for what replaces it
  if (!el.firstChild) { el.innerHTML = html; return; }
  const tmp = el.cloneNode(false); // same namespace as el, so SVG fragments parse as SVG
  tmp.innerHTML = html;
  morphChildren(el, tmp);
}
