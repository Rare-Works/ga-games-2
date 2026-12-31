// The first thing every saved game loads. The page at ga.rare-works.com shows the games in a frame, from another address, so what the page needs from a game has to happen in here.
(() => {
  // A browser that blocks what other sites store stops a game at its first look at localStorage. Then it gets a store that lasts until the game is closed.
  for (const name of ['localStorage', 'sessionStorage']) {
    try { window[name].getItem(''); } catch {
      const held = new Map();
      const store = { getItem: (k) => held.get(String(k)) ?? null, setItem: (k, v) => { held.set(String(k), String(v)); }, removeItem: (k) => { held.delete(String(k)); }, clear: () => held.clear(), key: (i) => [...held.keys()][i] ?? null, get length() { return held.size; } };
      try { Object.defineProperty(window, name, { value: store, configurable: true }); } catch { /* the game has to do without */ }
    }
  }
  if (window === window.parent) return;

  // The wheel zooms in some games and the arrow keys walk: the page around the game must not scroll along. Lists inside a game still scroll.
  const moves = (el, down) => {
    for (; el instanceof Element; el = el.parentElement) {
      const root = el === document.scrollingElement, y = getComputedStyle(el).overflowY;
      if (!(root ? y !== 'hidden' && y !== 'clip' : y === 'auto' || y === 'scroll')) continue;
      if (down > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  };
  addEventListener('load', () => {
    addEventListener('wheel', (e) => { if (e.ctrlKey || !moves(e.target, e.deltaY)) e.preventDefault(); }, { capture: true, passive: false });
    addEventListener('keydown', (e) => {
      const down = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: 0, ArrowRight: 0, ' ': 1, PageDown: 1, PageUp: -1, Home: -1, End: 1 }[e.key];
      if (down === undefined || e.target.closest?.('input, select, textarea, button, a, [contenteditable]')) return;
      if (!down || !moves(e.target, down)) e.preventDefault();
    }, true);
  });

  // Some games link to the artists' pages in their credits. On the kids page those are plain text.
  if (!new URLSearchParams(location.search).has('kids')) return;
  document.head.append(Object.assign(document.createElement('style'), { textContent: 'a[href] { pointer-events: none; color: inherit !important; text-decoration: none !important; }' }));
  document.addEventListener('click', (e) => { if (e.target.closest?.('a[href]')) e.preventDefault(); }, true); // Enter on a link is a click too
})();
