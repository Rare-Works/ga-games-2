// Every panel, message and button. One panel is open at a time; opening one pauses the game.
import { LOOKS, LOOK_IDS } from './looks.js';

const $ = (s) => document.querySelector(s);
const make = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
};
const button = (text, onclick, extra = {}) => make('button', { type: 'button', textContent: text, onclick, ...extra });

const KEYS = [
  ['W A S D or arrows', 'Walk. The direction holds when the view changes, until you let go.'],
  ['Shift', 'Run. They hear you.'],
  ['E or Enter', 'Open, take, read, use'],
  ['Space or right mouse', 'Hold to aim at the nearest one'],
  ['F or left mouse', 'Fire or stab while you aim'],
  ['Q', 'Change between pistol and knife'],
  ['R', 'Reload'],
  ['I or Tab', 'What you carry'],
  ['1 2 3', 'Change the look, at any time'],
  ['T', 'Steer like the old games: left and right turn, up walks'],
  ['M', 'Sound on or off'],
  ['Esc', 'Pause'],
];

export class UI {
  constructor(sound) {
    this.sound = sound;
    this.panel = $('#panel');
    this.open = null;
    window.addEventListener('keydown', (e) => this.key(e));
  }

  setLook(id) {
    const { ui, render } = LOOKS[id];
    const s = document.documentElement.style;
    s.setProperty('--ink', ui.ink); s.setProperty('--accent', ui.accent); s.setProperty('--panel', ui.panel); s.setProperty('--line', ui.line);
    s.setProperty('--size', ui.size); s.setProperty('--font', `"look-${id}", Georgia, serif`);
    document.body.classList.toggle('crunchy', !!render.crunchy);
    this.look = id;
    for (const b of $('#looks').children) b.setAttribute('aria-pressed', b.dataset.look === id);
  }

  lookButtons(onPick) {
    $('#looks').replaceChildren(...LOOK_IDS.map((id, i) => {
      const b = button(`${i + 1}  ${LOOKS[id].label}`, () => { b.blur(); onPick(id); });
      b.dataset.look = id;
      return b;
    }));
  }

  // Panels ---------------------------------------------------------------
  show(name, content, { low = false, dim = true, cancel = null, focus = true } = {}) {
    this.open = name;
    this.cancel = cancel;
    this.panel.className = `${low ? 'low' : ''} ${dim ? 'dim' : ''}`;
    this.panel.replaceChildren(content);
    this.panel.hidden = false;
    this.panel.scrollTop = 0;
    if (focus) this.panel.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  close() {
    this.open = null;
    this.cancel = null;
    this.panel.hidden = true;
    this.panel.replaceChildren();
  }

  key(e) {
    e.taken = !!this.open;
    if (!this.open) return;
    if (e.code === 'Escape' || ((e.code === 'KeyI' || e.code === 'Tab') && this.open === 'bag')) {
      e.preventDefault();
      if (!e.repeat && this.cancel) this.cancel();
      return;
    }
    if (e.code === 'KeyE' && !e.repeat) { document.activeElement?.closest?.('#panel') && document.activeElement.click(); return; }
    const dir = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[e.code];
    if (dir) { e.preventDefault(); this.move(dir); }
  }

  move([dx, dy]) {
    const all = [...this.panel.querySelectorAll('button:not(:disabled)')];
    const from = document.activeElement?.closest?.('#panel') ? document.activeElement.getBoundingClientRect() : null;
    if (!from) { all[0]?.focus(); return; }
    let best = null, score = Infinity;
    for (const b of all) {
      const r = b.getBoundingClientRect();
      const x = r.x + r.width / 2 - from.x - from.width / 2, y = r.y + r.height / 2 - from.y - from.height / 2;
      const along = x * dx + y * dy, across = Math.abs(x * dy) + Math.abs(y * dx);
      if (along > 4 && along + across * 2.5 < score) { score = along + across * 2.5; best = b; }
    }
    if (best) best.focus(); else this.panel.querySelector('.box')?.scrollBy(0, dy * 60);
  }

  // Shows one text after another. Resolves when the last is read.
  async say(...texts) {
    for (const text of texts) await this.ask(text, ['Go on']);
  }

  ask(text, options, heading) {
    return new Promise((done) => {
      const pick = (i) => { this.sound.play('click', { vol: 0.35 }); this.close(); done(i); };
      const box = make('div', { className: 'box say' }, heading ? make('h2', { textContent: heading }) : null, make('p', { textContent: text }),
        make('div', { className: 'row' }, ...options.map((o, i) => button(o, () => pick(i)))));
      this.show('say', box, { low: true, dim: false, cancel: () => pick(options.length - 1) });
    });
  }

  note([heading, text]) {
    return new Promise((done) => {
      const end = () => { this.sound.play('page', { vol: 0.5, rate: 1.1 }); this.close(); done(); };
      this.show('note', make('div', { className: 'box' }, make('h2', { textContent: heading }), make('p', { textContent: text }), make('div', { className: 'row' }, button('Put it down', end))), { cancel: end });
    });
  }

  title({ look, canContinue, onLook, onStart, onContinue }) {
    const again = () => this.title({ look: this.look, canContinue, onLook, onStart, onContinue });
    const cards = LOOK_IDS.map((id) => {
      const b = make('button', { type: 'button', onclick: async () => { await onLook(id); again(); } },
        make('img', { src: `assets/options/${id}/ui/sym-1.svg`, alt: '' }), make('strong', { textContent: LOOKS[id].label }), make('span', { textContent: LOOKS[id].tag }));
      b.setAttribute('aria-pressed', id === look);
      return b;
    });
    const start = button('New game', onStart);
    this.show('title', make('div', { className: 'title' },
      make('h1', { textContent: 'Last Lamp' }), make('p', { className: 'sub', textContent: 'Find the way out before the light does.' }),
      make('div', { className: 'cards' }, ...cards),
      make('div', { className: 'row' }, canContinue ? button('Continue', onContinue) : null, start, button('Controls', () => this.controls(again)), button('Credits', () => this.credits(again)))), { focus: false });
    start.focus({ preventScroll: true });
  }

  pause({ onResume, onLook, onTitle, onRetry }) {
    this.show('pause', make('div', { className: 'box' }, make('h2', { textContent: 'Paused' }),
      make('div', { className: 'row' }, button('Back to the dark', onResume), button('Controls', () => this.controls(() => this.pause({ onResume, onLook, onTitle, onRetry }))),
        button(this.sound.muted ? 'Sound on' : 'Sound off', () => { this.sound.toggleMute(); this.pause({ onResume, onLook, onTitle, onRetry }); }),
        button('Credits', () => this.credits(() => this.pause({ onResume, onLook, onTitle, onRetry }))), button('Load last save', onRetry), button('Leave to title', onTitle)),
      make('div', { className: 'row' }, ...LOOK_IDS.map((id) => { const b = button(LOOKS[id].label, () => onLook(id)); b.setAttribute('aria-pressed', id === this.look); return b; }))), { cancel: onResume });
  }

  controls(back) {
    this.show('controls', make('div', { className: 'box' }, make('h2', { textContent: 'Controls' }),
      make('dl', { className: 'keys' }, ...KEYS.flatMap(([k, v]) => [make('dt', { textContent: k }), make('dd', { textContent: v })])),
      make('div', { className: 'row' }, button('Back', back))), { cancel: back });
  }

  async credits(back) {
    const text = await (await fetch('ASSET_CREDITS.md')).text();
    const [table, must = ''] = text.split(/^## .*Credits the game must show.*$/m);
    const lines = must.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
    const rest = new Map();
    for (const row of table.split('\n').filter((l) => l.startsWith('| ') && l.includes('CC0'))) {
      const c = row.split('|').map((s) => s.trim());
      rest.set(c[4], [...(rest.get(c[4]) || []), c[3]]);
    }
    this.show('credits', make('div', { className: 'box credits' }, make('h2', { textContent: 'Credits' }),
      make('div', { className: 'row', style: 'margin:0 0 14px' }, button('Back', back)),
      make('p', { textContent: 'Art and sound under Creative Commons, found with the game-assets tool. Scaled and lit for this game.' }),
      ...lines.map((l) => make('p', { textContent: l })),
      make('p', { textContent: `Given away free of any condition (CC0), with thanks: ${[...rest].map(([who, what]) => `${who} (${[...new Set(what)].join(', ')})`).join('; ')}.` })), { cancel: back });
  }

  // What you carry. "chest" adds the storage list next to it.
  bag(game, chest) {
    const { items } = LOOKS[this.look];
    let picked = null;
    const draw = () => {
      const { inv, store, weapon, mag } = game.s;
      const grid = (list, size, where) => make('div', { className: 'slots' }, ...Array.from({ length: size }, (_, i) => {
        const it = list[i];
        const b = make('button', { type: 'button', className: `slot ${picked && picked.where === where && picked.i === i ? 'on' : ''}`, disabled: !it, onclick: () => { picked = { where, i }; draw(); } });
        if (it) {
          b.title = items[it.id][0];
          b.append(make('img', { src: game.icon(it.id), alt: items[it.id][0] }));
          if (it.id === 'ammo' || it.id === 'gun') b.append(make('em', { textContent: it.id === 'gun' ? mag : it.n }));
          if (it.id === weapon) b.append(make('small', { textContent: 'in hand' }));
        }
        return b;
      }));
      const it = picked && (picked.where === 'inv' ? inv : store)[picked.i];
      const act = (label, fn) => button(label, () => { fn(); picked = null; if (this.open === (chest ? 'chest' : 'bag')) draw(); });
      const acts = [];
      if (it && chest) acts.push(picked.where === 'inv' ? act('Put away', () => game.move(inv, store, picked.i, 6)) : act('Take', () => game.move(store, inv, picked.i, 6)));
      else if (it) {
        if (it.id === 'gun' || it.id === 'knife') acts.push(act('Take in hand', () => game.equip(it.id)));
        if (it.id === 'ammo') acts.push(act('Reload', () => { close(); game.reload(); }));
        if (it.id === 'herb' || it.id === 'medicine') acts.push(act('Use', () => game.heal(it.id)));
      }
      const [state, bad] = game.condition();
      const detail = make('div', { className: 'detail' }, ...(it ? [make('h3', { textContent: items[it.id][0] }), make('p', { textContent: items[it.id][1] }), make('div', { className: 'row' }, ...acts)]
        : [make('p', { textContent: chest ? 'Pick something to move it.' : 'Pick something to look at it.' })]));
      const left = make('div', {}, make('h2', { textContent: chest ? 'Carried' : `You feel ${state}` }), grid(inv, 6, 'inv'));
      if (bad) left.firstChild.style.color = '#e4552f';
      const right = chest ? make('div', {}, make('h2', { textContent: LOOKS[this.look].chest }), grid(store, 6, 'store')) : detail;
      this.show(chest ? 'chest' : 'bag', make('div', { className: 'box bag' }, make('div', { className: 'cols' }, left, right), chest ? detail : null, make('div', { className: 'row' }, button('Close', close))), { cancel: () => close(), focus: false });
      (this.panel.querySelector('.slot.on') || this.panel.querySelector('.slot:not(:disabled)'))?.focus({ preventScroll: true });
    };
    let finish;
    const close = () => { this.close(); finish(); };
    return new Promise((done) => { finish = done; draw(); });
  }

  puzzle(game) {
    const look = LOOKS[this.look];
    const at = [5, 4, 3];
    return new Promise((done) => {
      const end = (won) => { this.close(); done(won); };
      const turn = (i, by) => {
        at[i] = (at[i] + by + look.symbols) % look.symbols;
        this.sound.play('click', { vol: 0.6, rate: 0.8 + Math.random() * 0.2 });
        imgs[i].src = `assets/options/${this.look}/ui/sym-${at[i] + 1}.svg`;
        imgs[i].alt = `Emblem ${at[i] + 1}`;
      };
      const imgs = at.map((v) => make('img', { src: `assets/options/${this.look}/ui/sym-${v + 1}.svg`, alt: `Emblem ${v + 1}` }));
      const msg = make('p', { textContent: look.box.ask });
      const dials = imgs.map((img, i) => make('div', { className: 'dial' }, button('▲', () => turn(i, 1), { ariaLabel: `Dial ${i + 1} up` }), img, button('▼', () => turn(i, -1), { ariaLabel: `Dial ${i + 1} down` })));
      const tryIt = () => {
        if (at.every((v, i) => v === look.solution[i])) { end(true); return; }
        this.sound.play('stab', { vol: 0.25, rate: 0.6 });
        msg.textContent = look.box.wrong;
      };
      this.show('puzzle', make('div', { className: 'box puzzle' }, make('h2', { textContent: 'Three dials' }), msg, make('div', { className: 'dials' }, ...dials),
        make('div', { className: 'row' }, button('Try it', tryIt), button('Leave it', () => end(false)))), { cancel: () => end(false) });
    });
  }

  end({ heading, texts, actions }) {
    this.show('end', make('div', { className: 'box end' }, make('h2', { textContent: heading }), ...texts.map((t) => make('p', { textContent: t })),
      make('div', { className: 'row' }, ...actions.map(([label, fn]) => button(label, fn)))), {});
  }

  // Heads-up things ------------------------------------------------------
  hud(on) { $('#hud').hidden = !on; }

  place(text) {
    const n = $('#place');
    n.textContent = text;
    n.classList.add('on');
    clearTimeout(this.placeTimer);
    this.placeTimer = setTimeout(() => n.classList.remove('on'), 2600);
  }

  prompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    $('#prompt').replaceChildren(...(text ? [make('b', { textContent: 'E  ' }), text] : []));
  }

  status(health, bad, rounds) {
    const h = $('#health'), r = $('#rounds');
    if (h.textContent !== health) h.textContent = health;
    h.classList.toggle('bad', bad);
    if (r.textContent !== rounds) r.textContent = rounds;
  }

  struggle(k) {
    $('#struggle').classList.toggle('on', k !== null);
    if (k !== null) $('#struggle b').style.width = `${Math.min(100, k * 100)}%`;
  }

  cover(text) {
    $('#cover').classList.toggle('on', text !== null);
    if (text !== null) $('#cover p').textContent = text;
  }
}
