import { Game } from './game.js';
import { UI } from './ui.js';
import { LOOKS, ORDER } from './looks.js';
import { Meadow, Storybook } from './view2d.js';
import { glow } from './light.js';
import * as audio from './audio.js';

const stage = document.getElementById('stage'), curtain = document.getElementById('curtain'), wait = document.getElementById('wait');
const views = {}, input = {};
let view = null, look = null, busy = false, started = false;

const make = { meadow: async () => new Meadow(), storybook: async () => new Storybook(), blossom: async () => new (await import('./view3d.js')).Blossom() };

const game = new Game((event, data) => {
  if (event === 'talk') { const [name, words] = LOOKS[look].villagers[data.i]; ui.say(name, words[data.line++ % words.length]); }
  else if (event === 'shop') { audio.play('click'); ui.shop(); }
  else if (event === 'sleep') { audio.play('click'); ui.sleep(); }
  else if (event !== 'hint') audio.play(event);
});
const ui = new UI(game, {
  click: () => audio.play('click'), coin: () => audio.play('coin'), closed: () => {}, setLook, nextLook: () => setLook(ORDER[(ORDER.indexOf(look) + 1) % ORDER.length]),
  begin: () => { started = true; audio.startAudio(); audio.setLook(look); }, sound: audio.toggleSound, soundOn: () => audio.sound.on, restart: () => game.restart(),
  sleep: async () => { busy = true; curtain.classList.add('on'); await pause(700); game.sleep(); await pause(300); curtain.classList.remove('on'); busy = false; ui.say(`Day ${game.s.day}`, 'Good morning! The soil is dry again, so the plants would like some water.'); },
});
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function fit() {
  if (!view) return;
  const k = Math.min(2, window.devicePixelRatio || 1); view.resize(Math.round(innerWidth * k), Math.round(innerHeight * k));
}
async function setLook(next) {
  if (busy || next === look || !LOOKS[next]) return;
  busy = true;
  try {
    if (!views[next]) {
      wait.hidden = false; wait.textContent = `Getting ${LOOKS[next].label} ready`;
      const v = await make[next](); await v.load((p) => { wait.textContent = `Getting ${LOOKS[next].label} ready: ${Math.round(p * 100)}%`; }); views[next] = v;
    }
    const wear = await ui.skin(next, views[next].icons);
    view = views[next]; look = next; fit(); stage.replaceChildren(view.canvas); wear();
    localStorage.setItem('pennywhistle-look', next); if (started) audio.setLook(next);
  } catch (e) { console.error(e); wait.textContent = 'This look could not load: ' + e.message; wait.hidden = false; busy = false; return; }
  wait.hidden = true; busy = false;
}

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyL' && !e.repeat) return setLook(ORDER[(ORDER.indexOf(look) + 1) % ORDER.length]);
  if (e.code === 'Escape') { if (ui.talking) ui.hush(); else if (ui.open && ui.open !== 'title') ui.close(); else if (!ui.open) ui.menu(); return; }
  if (ui.open) return;
  if (KEYS[e.code]) { input[KEYS[e.code]] = true; e.preventDefault(); if (ui.talking) ui.hush(); }
  else if (/^Digit[1-5]$/.test(e.code)) game.s.tool = +e.code[5] - 1;
  else if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); if (ui.talking) { if (!e.repeat) ui.hush(); } else if (!e.repeat || (game.prompt() || {}).x !== undefined) press(); }
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });
addEventListener('blur', () => { for (const k in input) input[k] = false; });
addEventListener('resize', fit);
const press = () => { if (!busy && !game.player.act) game.use(); };
stage.addEventListener('pointerdown', (e) => {
  if (ui.open || busy) return; if (ui.talking) return ui.hush();
  const k = view.canvas.width / innerWidth; game.mouseTile = view.toTile(e.clientX * k, e.clientY * k); press();
});

let last = performance.now(), saveIn = 10;
function step(dt, now) {
  if (view && !busy) {
    game.update(ui.open ? 0 : dt, ui.open || busy ? {} : input);
    view.render(game, now / 1000, dt); ui.hud(); audio.setNight(glow(game.s.time));
    if ((saveIn -= dt) < 0) { saveIn = 10; if (!ui.open) game.save(); }
  }
}
function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt, now); requestAnimationFrame(frame); }

const wanted = localStorage.getItem('pennywhistle-look');
setLook(LOOKS[wanted] ? wanted : 'meadow').then(() => { if (view) ui.title(); requestAnimationFrame(frame); });
// for testing from the browser console
window.farm = { game, ui, input, setLook, step, audio, get view() { return view; } };
