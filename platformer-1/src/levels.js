// Two levels and a boss room, laid out with a few helpers. Rows count down, "top" is the row whose upper edge you walk on.
const EMPTY = 0, SOLID = 1, ONEWAY = 2, LADDER = 4, SECRET = 6;

function maker(w, h) {
  const L = { w, h, grid: new Array(w * h).fill(EMPTY), plats: [], foes: [], items: [], springs: [], checks: [], spikes: [], signs: [], props: [], rooms: [], goal: null, boss: null };
  const set = (x, y, k) => { if (x >= 0 && x < w && y >= 0 && y < h) L.grid[y * w + x] = k; };
  const box = (x0, y0, x1, y1, k = SOLID) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, k); };
  const item = (type, x, y) => L.items.push({ type, x: x + 0.5, y: y + 0.5 });
  return Object.assign(L, {
    box,
    ground: (x0, x1, top) => box(x0, top, x1, h - 1),
    thin: (x0, x1, y) => box(x0, y, x1, y, ONEWAY),
    ladder: (x, top, bottom) => box(x, top, x, bottom, LADDER),
    spike: (x0, x1, top) => L.spikes.push({ x: x0, w: x1 - x0 + 1, y: top }),
    mover: (ax, ay, bx, by, width, time, off = 0) => L.plats.push({ kind: 'mover', ax, ay, bx, by, w: width, time, off }),
    crumble: (x, y, width = 2) => L.plats.push({ kind: 'crumble', ax: x, ay: y, w: width }),
    spring: (x, top, v) => L.springs.push({ x: x + 0.5, y: top, v }),
    check: (x, top) => L.checks.push({ x: x + 0.5, y: top }),
    walker: (x, top) => L.foes.push({ type: 'walker', x: x + 0.5, y: top }),
    shooter: (x, top) => L.foes.push({ type: 'shooter', x: x + 0.5, y: top }),
    flyer: (x, y, rx = 3, ry = 0.9, sp = 1.1) => L.foes.push({ type: 'flyer', x: x + 0.5, y, rx, ry, sp }),
    item,
    gems: (x0, x1, y) => { for (let x = x0; x <= x1; x++) item('gem', x, y); },
    arc: (x0, x1, y, rise) => { for (let x = x0; x <= x1; x++) { const k = (x - x0) / (x1 - x0) * 2 - 1; L.items.push({ type: 'gem', x: x + 0.5, y: y + 0.5 - rise * (1 - k * k) }); } },
    // a hidden room: looks like solid ground until you walk in
    room: (x0, y0, x1, y1, chestX, chestTop) => {
      box(x0, y0, x1, y1, SECRET);
      L.rooms.push({ x0, y0, x1: x1 + 1, y1: y1 + 1 });
      item('chest', chestX, chestTop - 1);
    },
    sign: (x, top, text) => L.signs.push({ x: x + 0.5, y: top, text }),
    prop: (kind, x, top) => L.props.push({ kind, x: x + 0.5, y: top }),
    finish: (x, top) => { L.goal = { x: x + 0.5, y: top }; },
    done: () => {
      L.gemTotal = L.items.filter((i) => i.type === 'gem').length + 5 * L.rooms.length;
      L.secretTotal = L.items.filter((i) => i.type === 'chest').length;
      return L;
    },
  });
}

function levelOne() {
  const m = maker(152, 24);
  m.start = { x: 3.5, y: 18 };

  // A quiet start: run, jump, first gems
  m.ground(0, 17, 18); m.ground(11, 14, 17);
  m.prop('big', 1, 18); m.prop('small', 7, 18); m.prop('tall', 16, 18); m.prop('low', 13, 17);
  m.sign(6, 18, 'Run with A and D or the arrows. Space jumps.');
  m.gems(11, 14, 15);
  m.arc(17, 21, 16, 1.6);
  m.ground(21, 33, 18);
  m.walker(28, 18); m.thin(24, 27, 15); m.gems(24, 27, 14); m.prop('low', 23, 18); m.prop('big', 30, 18);
  m.sign(32, 18, 'Press space again in the air to jump twice.');

  // Spike pit
  m.ground(34, 38, 20); m.spike(34, 38, 20); m.arc(34, 38, 16, 1.2);
  m.ground(39, 51, 17);
  m.spring(43, 17); m.sign(41, 17, 'Springs throw you high.');
  m.box(46, 10, 51, 11); m.gems(43, 43, 10); m.gems(43, 43, 12); m.item('swift', 48, 8); m.gems(46, 47, 8); m.gems(49, 51, 8);
  m.walker(49, 17); m.prop('small', 47, 17); m.prop('low', 50, 10);

  // Moving platform over the gap
  m.mover(52, 17, 57, 17, 3, 2.6); m.gems(54, 57, 14);
  m.ground(61, 78, 18); m.check(62, 18); m.prop('tall', 64, 18); m.prop('low', 68, 18);
  m.shooter(71, 18); m.box(66, 17, 67, 17); m.gems(69, 70, 16); m.gems(73, 74, 16);

  // Ladder up the cliff, and a hidden room inside it
  m.ground(79, 94, 12); m.ladder(78, 12, 17);
  m.sign(76, 18, 'Up and down climb ladders. Some walls are not walls.');
  m.gems(78, 78, 10);
  m.room(79, 16, 85, 17, 84, 18);
  m.flyer(85, 9.6, 3.2, 0.7); m.walker(90, 12); m.gems(82, 84, 10); m.gems(88, 90, 10); m.prop('big', 81, 12); m.prop('small', 87, 12); m.prop('tall', 93, 12);

  // Crumbling steps
  m.crumble(96, 12); m.crumble(99, 12); m.crumble(102, 13); m.gems(96, 97, 10); m.gems(99, 100, 10); m.gems(102, 103, 11);
  m.sign(92, 12, 'Loose ground falls. Keep moving.');

  m.ground(106, 119, 14); m.check(107, 14); m.walker(112, 14); m.shooter(117, 14); m.item('heart', 110, 12); m.prop('tall', 109, 14); m.prop('low', 114, 14);
  m.thin(113, 115, 11); m.gems(113, 115, 10);
  // second hidden room: under the ledge, reached by dropping onto the low step
  m.box(120, 17, 121, 23); m.gems(120, 121, 15);
  m.room(114, 16, 119, 16, 115, 17);

  m.thin(123, 125, 13); m.flyer(126, 10.5, 2.4, 1); m.thin(128, 130, 14); m.gems(123, 125, 12); m.gems(128, 130, 13);
  m.ground(133, 151, 16); m.walker(138, 16); m.gems(135, 140, 14); m.prop('big', 136, 16); m.prop('small', 141, 16); m.prop('low', 149, 16);
  m.finish(145, 16);
  return m.done();
}

function levelTwo() {
  const m = maker(160, 30);
  m.start = { x: 3.5, y: 22 };
  m.ground(0, 12, 22); m.prop('tall', 1, 22); m.prop('big', 9, 22); m.gems(6, 9, 20);
  // steps up over spikes
  m.ground(13, 30, 25); m.spike(14, 29, 25); m.box(16, 22, 17, 24); m.box(21, 21, 22, 24); m.box(26, 22, 27, 24);
  m.gems(16, 17, 20); m.gems(21, 22, 19); m.gems(26, 27, 20); m.flyer(24, 18.6, 3, 0.8);
  m.ground(31, 45, 22); m.shooter(38, 22); m.box(34, 21, 35, 21); m.walker(42, 22); m.check(32, 22); m.gems(36, 37, 20); m.gems(40, 42, 20); m.prop('tall', 44, 22); m.prop('low', 33, 22);

  // The lift tower
  m.mover(47, 22, 47, 12, 3, 3.4); m.gems(48, 48, 19); m.gems(48, 48, 16); m.gems(48, 48, 13);
  m.box(51, 12, 53, 29); m.ground(54, 66, 14); m.box(51, 12, 53, 13); m.prop('small', 52, 12);
  m.walker(58, 14); m.shooter(64, 14); m.gems(56, 58, 12); m.gems(61, 62, 12); m.item('shield', 60, 11); m.thin(59, 61, 12); m.prop('big', 56, 14);
  m.sign(55, 14, 'Press down and space to drop through thin ledges.');

  // Ladder down into the hollow, hidden room beside it
  m.box(67, 14, 67, 29, EMPTY); m.ladder(67, 14, 23); m.ground(68, 72, 14); m.ground(66, 72, 24); m.box(68, 14, 72, 20); m.box(68, 21, 72, 23, EMPTY);
  m.room(58, 22, 66, 23, 59, 24);
  m.gems(67, 67, 16); m.gems(67, 67, 19); m.gems(69, 71, 22); m.prop('low', 70, 14); m.prop('small', 71, 14);
  m.box(73, 14, 76, 20); m.ground(73, 82, 24); m.check(74, 24); m.walker(79, 24); m.gems(76, 80, 22); m.prop('tall', 81, 24);
  m.gems(73, 76, 12);

  // Crossing: platforms that pass each other
  m.mover(83, 23, 88, 20, 3, 2.4); m.mover(97, 20, 92, 17, 3, 2.4, 1.2); m.flyer(91, 15, 2.6, 1); m.gems(86, 88, 17); m.gems(93, 95, 14);
  m.ground(101, 112, 19); m.item('swift', 103, 17); m.spring(110, 19); m.shooter(107, 19); m.prop('big', 105, 19); m.prop('low', 111, 19);
  // high road with crumbling ground, low road over spikes
  m.crumble(113, 12); m.crumble(116, 12); m.crumble(119, 12); m.crumble(122, 12); m.gems(113, 114, 10); m.gems(116, 117, 10); m.gems(119, 120, 10); m.gems(122, 123, 10);
  m.gems(110, 110, 12); m.gems(110, 110, 14);
  m.ground(113, 124, 21); m.spike(114, 116, 21); m.spike(119, 121, 21); m.walker(123, 21); m.item('heart', 118, 19);
  m.ground(125, 137, 16); m.ladder(124, 16, 20); m.check(127, 16); m.walker(131, 16); m.walker(135, 16); m.gems(129, 134, 14); m.prop('tall', 128, 16); m.prop('small', 133, 16);
  // secret up high: spring back to the left onto a cloud ledge
  m.spring(136, 16, 30); m.box(129, 6, 133, 7); m.room(129, 4, 130, 5, 129, 6); m.gems(131, 133, 5); m.box(127, 2, 128, 7); m.box(129, 2, 131, 3);

  m.crumble(139, 16); m.crumble(142, 15); m.flyer(145, 12, 2, 1.2, 1.3); m.thin(145, 146, 14); m.gems(139, 140, 14); m.gems(142, 143, 13);
  m.ground(149, 159, 16); m.gems(150, 152, 14); m.prop('big', 151, 16); m.prop('low', 158, 16);
  m.finish(155, 16);
  return m.done();
}

function bossRoom() {
  const m = maker(30, 16);
  m.start = { x: 3.5, y: 12 };
  m.ground(0, 29, 12); m.box(0, 0, 1, 11); m.box(28, 0, 29, 11);
  m.thin(6, 9, 9); m.thin(20, 23, 9); m.item('heart', 7, 7); m.item('shield', 22, 7);
  m.boss = { x: 23, y: 12, x0: 2, x1: 28 };
  return m.done();
}

export const LEVELS = [
  { id: 'one', build: levelOne, music: 'music-1' },
  { id: 'two', build: levelTwo, music: 'music-2' },
  { id: 'boss', build: bossRoom, music: 'music-boss' },
];
