import { CROPS, LOOKS, ORDER, base } from './looks.js';
import { CAN_FULL } from './game.js';
import { loadImage, trim } from './paint.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pic = (src, cls = 'pic') => { const i = el('img', cls); i.src = src; i.alt = ''; return i; };

export class UI {
  constructor(game, act) {
    this.game = game; this.act = act; this.look = null; this.icons = {}; this.open = null; this.hot = '';
    $('menuBtn').onclick = () => { act.click(); this.open ? this.close() : this.menu(); };
    $('lookBtn').onclick = () => { act.click(); act.nextLook(); };
    $('dialog').onclick = () => this.hush();
    $('shade').onclick = (e) => { if (e.target === $('shade') && this.open !== 'title') this.close(); };
  }

  async skin(look, icons) {
    const L = LOOKS[look], ext = look === 'meadow' ? 'png' : 'webp', root = document.documentElement;
    const font = new FontFace('Farm-' + look, `url(${base(look)}${L.font})`);
    const [panel, button] = await Promise.all([loadImage(`${base(look)}ui/panel.${ext}`), loadImage(`${base(look)}ui/button.${ext}`), font.load().then((f) => document.fonts.add(f))]);
    return () => {
      this.look = look; this.icons = icons; root.dataset.look = look;
      for (const [n, i] of [['panel', panel], ['button', button]]) { const [cut, w] = L.border[n]; root.style.setProperty('--' + n, `url(${trim(i).toDataURL()})`); root.style.setProperty(`--${n}-cut`, cut + '%'); root.style.setProperty(`--${n}-w`, w + 'px'); }
      root.style.setProperty('--font', `'Farm-${look}'`);
      $('lookName').textContent = L.label; this.hot = ''; this.hush();
      if (this.open) this[this.open](); this.hud();
    };
  }

  hud() {
    const s = this.game.s, L = LOOKS[this.look]; if (!L) return;
    const m = Math.floor(s.time / 10) * 10, h = Math.floor(m / 60), clock = `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h % 24 < 12 ? 'am' : 'pm'}`;
    const part = s.time < 660 ? 'Morning' : s.time < 1020 ? 'Afternoon' : s.time < 1200 ? 'Evening' : 'Night';
    $('day').textContent = `Day ${s.day}`; $('clock').textContent = clock; $('part').textContent = part; $('coins').textContent = s.coins;
    const key = JSON.stringify([this.look, s.tool, s.seeds, s.crops, s.water]);
    if (key !== this.hot) {
      this.hot = key; $('coinPic').src = this.icons.coin;
      const bar = $('hotbar'); bar.replaceChildren();
      [['hoe', 'Hoe', ''], ['can', 'Watering can', `${s.water}/${CAN_FULL}`], ...L.crops.map((c, i) => ['seed' + i, c + ' seeds', s.seeds[i]])].forEach(([i, name, n], t) => {
        const b = el('button', 'slot' + (s.tool === t ? ' on' : '')); b.title = name; b.setAttribute('aria-label', name); b.append(pic(this.icons[i]), el('b', 'key', t + 1), el('span', 'count', n)); b.onclick = () => { this.act.click(); s.tool = t; b.blur(); }; bar.append(b);
      });
      $('toolName').textContent = ['Hoe', 'Watering can', ...L.crops.map((c) => c + ' seeds')][s.tool];
      const bk = $('basket'); bk.replaceChildren(...L.crops.map((c, i) => { const d = el('div', 'crop'); d.title = c; d.append(pic(this.icons['crop' + i]), el('span', '', s.crops[i])); return d; }));
    }
    const p = this.open || this.talking ? null : this.game.prompt(); $('prompt').hidden = !p;
    if (p) { $('promptKey').hidden = p.kind === 'hint'; $('promptText').textContent = p.text; }
  }

  say(who, text) { this.talking = true; $('who').textContent = who; $('words').textContent = text; $('dialog').hidden = false; this.saidAt = performance.now(); }
  hush() { this.talking = false; $('dialog').hidden = true; }

  box(name, title, cls) {
    this.open = name; this.hush(); $('shade').hidden = false; const b = $('box'); b.className = 'panel ' + (cls || ''); b.replaceChildren(el('h2', 'sign', title));
    if (name !== 'title') { const x = el('button', 'close', '×'); x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.act.click(); this.close(); }; b.append(x); }
    return b;
  }
  close() { this.open = null; $('shade').hidden = true; this.act.closed(); }
  button(text, fn, cls = '') { const b = el('button', 'wood ' + cls, text); b.onclick = () => { this.act.click(); fn(b); }; return b; }
  looks() { const r = el('div', 'looks'); ORDER.forEach((l) => { const b = this.button(LOOKS[l].label, () => this.act.setLook(l), l === this.look ? 'on' : ''); b.append(el('small', '', LOOKS[l].blurb)); r.append(b); }); return r; }

  title() {
    const b = this.box('title', 'Pennywhistle Patch', 'wide');
    b.append(el('p', '', 'A little farm, a tiny village, and all the time in the world.'), el('h3', '', 'Pick a look. You can switch any time with L.'), this.looks());
    const go = el('div', 'row'); go.append(this.button('Start the day', () => { this.act.begin(); this.close(); }, 'big')); b.append(go, this.keys());
  }
  keys() { const k = el('p', 'keys'); k.innerHTML = '<b>W A S D</b> walk &nbsp; <b>E</b> or <b>Space</b> use, talk &nbsp; <b>1 to 5</b> tools and seeds &nbsp; <b>L</b> look &nbsp; <b>Esc</b> menu<br>You can also click a patch of soil next to you.'; return k; }
  menu() {
    const b = this.box('menu', 'Menu', 'wide'); b.append(el('h3', '', 'Look'), this.looks());
    const r = el('div', 'row'); r.append(this.button('Back to the farm', () => this.close()), this.button(this.act.soundOn() ? 'Sound is on' : 'Sound is off', (x) => { this.act.sound(); x.textContent = this.act.soundOn() ? 'Sound is on' : 'Sound is off'; }), this.button('Credits', () => this.credits()),
      this.button('Start over', (x) => { if (x.dataset.sure) { this.act.restart(); this.close(); } else { x.dataset.sure = 1; x.textContent = 'Really start over?'; } }));
    b.append(r, this.keys());
  }
  credits() {
    const b = this.box('credits', 'Credits', 'wide'), d = el('div', 'credits');
    const line = (h) => { const p = el('p'); p.innerHTML = h; d.append(p); }, a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    line(`"Mostly 16x18 Characters and 48x48 Portraits Repack" by Jorhlok, with characters by Charles Gabriel (${a('https://opengameart.org/content/mostly-16x18-characters-and-48x48-portraits-repack', 'OpenGameArt')}), ${a('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0')}`);
    line(`"Where I Belong - Relaxing Guitar/Piano" by migfus20 (${a('https://opengameart.org/content/where-i-belong-relaxing-guitarpiano', 'OpenGameArt')}), ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}`);
    line('Free to use without a credit line, with thanks: Kenney (Tiny Town, Tiny Farm, Tiny Battle), ChikenwingJJA, shangri-la, Ant Games (OpenAssets), Grab3D, GGBotNet, Froyo Tam, and keweldog, joanaseabra, placy, ahill86 and Suvo on Freesound.');
    line('3D drawing by three.js (MIT). Every file is listed in ASSET_CREDITS.md.');
    const r = el('div', 'row'); r.append(this.button('Back', () => this.menu())); b.append(d, r);
  }
  sleep() {
    const b = this.box('sleep', 'Bedtime?'); b.append(el('p', '', 'Sleep until morning. Watered plants keep growing while you dream, and the watering can is full when you wake up.'));
    const r = el('div', 'row'); r.append(this.button('Good night', () => { this.close(); this.act.sleep(); }), this.button('Not yet', () => this.close())); b.append(r);
  }
  shop() {
    const s = this.game.s, L = LOOKS[this.look], b = this.box('shop', L.shop, 'wide'); b.append(el('p', '', L.greeting));
    const purse = el('div', 'purse'); purse.append(pic(this.icons.coin), el('span', '', `${s.coins} coins`)); b.append(purse);
    const g = el('div', 'goods'), again = (ok) => { if (ok) { this.act.coin(); this.shop(); this.hud(); } };
    L.crops.forEach((name, i) => {
      const c = CROPS[i], buy = el('div', 'good'), sell = el('div', 'good');
      const bb = this.button(`Buy: ${c.cost}`, () => again(this.game.buy(i))); bb.disabled = s.coins < c.cost;
      buy.append(pic(this.icons['seed' + i]), el('span', 'name', name + ' seeds'), el('small', '', `You have ${s.seeds[i]}. Ripe in about ${['one day', 'two days', 'three days'][i]}.`), bb);
      const one = this.button(`Sell: ${c.sell}`, () => again(this.game.sell(i, 1))), all = this.button('Sell all', () => again(this.game.sell(i, 999))); one.disabled = all.disabled = !s.crops[i];
      const two = el('div', 'two'); two.append(one, all); sell.append(pic(this.icons['crop' + i]), el('span', 'name', name), el('small', '', `In your basket: ${s.crops[i]}`), two); g.append(buy, sell);
    });
    b.append(g);
  }
}
