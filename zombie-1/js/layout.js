// The house plan, shared by all three looks. Metres; x runs east, z runs south, every room has its own origin.
// Furniture: [id, x, z, facing (0 south, 90 east, 180 north, 270 west), width, depth, height, manor, station, ward]
const f = (id, x, z, r, w, d, h, manor, station, ward) => ({ id, x, z, r, w, d, h, slot: { manor, station, ward } });

export const ROOMS = {
  hall: {
    w: 12, d: 9, h: 4.2, floor: 'tex-floor-hall', wall: 'tex-wall-hall', carpet: [6, 5.6, 2.4, 6.4],
    doors: [
      { id: 'study', x: 0, z: 4.6, side: 'w', to: 'study', at: 'hall', lock: 'key-1' },
      { id: 'dining', x: 12, z: 4, side: 'e', to: 'dining', at: 'hall' },
      { id: 'corridor', x: 8.6, z: 0, side: 'n', to: 'corridor', at: 'hall' },
      { id: 'front', x: 6, z: 9, side: 's', shut: true },
    ],
    spots: [
      f('centre', 5.6, 4, 0, 1.5, 1.3, 1, 'table-round', 'table', 'desk'),
      f('northwest', 3, 0.5, 0, 2.2, 0.85, 2.4, 'sideboard', 'workbench', 'filing'),
      f('north', 5.9, 0.45, 0, 1.2, 0.7, 2.3, 'clock', 'battery', 'morgue-cabinet'),
      f('west1', 0.8, 1.8, 90, 1.2, 1.2, 1.9, 'statue', 'robot', 'storage'),
      f('west2', 0.7, 7.3, 90, 1, 1, 1.1, 'armchair', 'crate', 'wheelchair'),
      f('south1', 2.9, 8.4, 180, 2, 0.95, 1.1, 'sofa', 'tank', 'gurney'),
      f('south2', 9.6, 8.55, 180, 1.4, 0.7, 1.25, 'commode', 'container', 'locker'),
      f('east1', 11.4, 7, 270, 1.8, 1, 2.4, 'cabinet', 'oxygen', 'cupboard'),
      f('east2', 11.4, 1.1, 270, 0.8, 0.8, 1.1, 'chair', 'canister', 'chair'),
    ],
    pictures: [[1.2, 0, 'n'], [10.9, 0, 'n'], [0, 6.2, 'w'], [12, 2.3, 'e']],
    lights: [
      { x: 5.6, z: 4.2, kind: 'spot', c: 'a', p: 1, flick: 'lazy', fixture: true },
      { x: 9.8, z: 6.6, kind: 'spot', c: 'b', p: 0.7, flick: 'steady' },
      { on: 'northwest', dx: 0.4, y: 1.7, kind: 'point', c: 'a', p: 0.55, flick: 'candle' },
      { on: 'south2', y: 1.9, kind: 'point', c: 'a', p: 0.45, flick: 'broken' },
    ],
    cams: [
      { zone: [0, 5.3, 12, 9], pos: [0.9, 3.3, 0.9], look: [7.2, 0.4, 7.4], fov: 48 },
      { zone: [0, 0, 6.6, 5.3], pos: [11.2, 3.4, 8.2], look: [3.4, 0.7, 2.4], fov: 40 },
      { zone: [6.6, 0, 12, 5.3], pos: [4.6, 3, 8.2], look: [9.6, 0.8, 1.8], fov: 46 },
    ],
  },
  corridor: {
    w: 15, d: 3.4, h: 3.3, floor: 'tex-floor', wall: 'tex-wall-hall', carpet: [7.5, 1.8, 13.6, 1.3],
    doors: [
      { id: 'hall', x: 2.6, z: 3.4, side: 's', to: 'hall', at: 'corridor' },
      { id: 'safe', x: 7.4, z: 0, side: 'n', to: 'safe', at: 'corridor' },
      { id: 'final', x: 15, z: 1.8, side: 'e', to: 'final', at: 'corridor', lock: 'key-2' },
    ],
    spots: [
      f('c1', 0.5, 1.2, 90, 1.2, 0.7, 1.9, 'statue', 'console', 'cupboard'),
      f('c2', 4.6, 0.35, 0, 1.3, 0.55, 2, 'clock', 'battery', 'metal-shelf'),
      f('c3', 10.1, 0.35, 0, 0.7, 0.6, 1.05, 'chair', 'canister', 'chair'),
      f('c4', 12.4, 0.35, 0, 1.3, 0.6, 1, 'console', 'container', 'filing'),
      f('c5', 9, 3.1, 180, 1.4, 0.55, 1, 'commode', 'crate', 'locker'),
    ],
    pictures: [[2.6, 0, 'n'], [8.9, 0, 'n'], [11.2, 0, 'n'], [13.8, 0, 'n']],
    lights: [
      { x: 3, z: 1.8, kind: 'spot', c: 'a', p: 0.8, flick: 'broken', fixture: true },
      { x: 12, z: 1.8, kind: 'spot', c: 'b', p: 0.9, flick: 'lazy', fixture: true },
      { x: 7.4, y: 2.5, z: 0.5, kind: 'point', c: 'a', p: 0.5, flick: 'steady' },
      { on: 'c4', y: 1.7, kind: 'point', c: 'a', p: 0.4, flick: 'candle' },
    ],
    cams: [
      { zone: [0, 0, 6.2, 3.4], pos: [8.3, 2.7, 3], look: [2, 0.6, 1.3], fov: 46 },
      { zone: [6.2, 0, 10.6, 3.4], pos: [4.6, 2.75, 3.1], look: [9.6, 0.7, 1.1], fov: 48 },
      { zone: [10.6, 0, 15, 3.4], pos: [8.4, 2.7, 3], look: [14, 0.7, 1.2], fov: 48 },
    ],
  },
  dining: {
    w: 10, d: 8, h: 3.7, floor: 'tex-floor', wall: 'tex-wall-room', carpet: [5, 3.9, 5.4, 3.6],
    doors: [{ id: 'hall', x: 0, z: 5.6, side: 'w', to: 'hall', at: 'dining' }],
    spots: [
      f('table', 5, 3.8, 0, 3.2, 1.2, 0.95, 'table', 'table', 'gurney'),
      f('ch1', 3.9, 2.6, 0, 0.65, 0.65, 1.05, 'chair', 'chair', 'chair'),
      f('ch2', 6.1, 5.05, 180, 0.65, 0.65, 1.05, 'chair', 'chair', 'wheelchair'),
      f('north1', 2.6, 0.5, 0, 2, 0.8, 2.3, 'sideboard', 'workbench', 'metal-shelf'),
      f('north2', 7.2, 0.4, 0, 1.5, 0.65, 2.1, 'shelf', 'battery', 'storage'),
      f('east1', 9.4, 2, 270, 1.6, 1, 2.3, 'cabinet', 'robot', 'morgue-cabinet'),
      f('east2', 9.5, 5.4, 270, 1.3, 0.75, 1, 'console', 'container', 'filing'),
      f('south1', 7.2, 7.6, 180, 1.4, 0.65, 1.1, 'commode', 'crate', 'locker'),
      f('south2', 2.8, 7.5, 180, 1.9, 0.8, 1.05, 'sofa', 'bed', 'bed-side'),
    ],
    pictures: [[4.8, 0, 'n'], [10, 3.8, 'e'], [0, 2.4, 'w']],
    lights: [
      { x: 5, z: 3.8, kind: 'spot', c: 'a', p: 0.95, flick: 'broken', fixture: true },
      { x: 8.4, z: 6, kind: 'spot', c: 'b', p: 0.8, flick: 'steady' },
      { on: 'table', dx: -0.7, y: 1.6, kind: 'point', c: 'a', p: 0.5, flick: 'candle' },
      { on: 'east2', y: 1.8, kind: 'point', c: 'a', p: 0.4, flick: 'candle' },
    ],
    cams: [
      { zone: [0, 0, 4.6, 8], pos: [9.2, 3.1, 7.3], look: [2.4, 0.5, 3.4], fov: 46 },
      { zone: [4.6, 0, 10, 8], pos: [0.8, 3.1, 0.8], look: [7.4, 0.5, 5], fov: 46 },
    ],
  },
  study: {
    w: 9, d: 8, h: 3.7, floor: 'tex-floor', wall: 'tex-panel', carpet: [4.6, 4.2, 4.2, 3],
    doors: [{ id: 'hall', x: 9, z: 4.4, side: 'e', to: 'hall', at: 'study' }],
    spots: [
      f('desk', 5, 4, 0, 1.9, 1, 0.95, 'table', 'table', 'desk'),
      f('ch1', 5, 2.9, 0, 0.7, 0.65, 1.1, 'armchair', 'chair', 'chair'),
      f('box', 3.6, 0.45, 0, 1.2, 0.75, 1.7, 'commode', 'console', 'morgue-cabinet'),
      f('north1', 1.3, 0.4, 0, 1.4, 0.6, 2.1, 'shelf', 'battery', 'metal-shelf'),
      f('north2', 6.6, 0.4, 0, 1.4, 0.6, 2.1, 'shelf', 'workbench', 'storage'),
      f('west1', 0.45, 3.4, 90, 1.4, 0.6, 2.1, 'shelf', 'desk', 'cupboard'),
      f('west2', 0.7, 6.6, 90, 1, 1, 1.8, 'statue', 'crystal', 'wheelchair'),
      f('south1', 3.2, 7.5, 180, 1.9, 0.85, 1.05, 'sofa', 'tank', 'gurney'),
      f('south2', 6.8, 7.6, 180, 1.1, 0.6, 2.2, 'clock', 'canister', 'filing'),
    ],
    pictures: [[5, 0, 'n'], [0, 1.6, 'w'], [9, 2.4, 'e']],
    lights: [
      { x: 4.8, z: 4.4, kind: 'spot', c: 'a', p: 0.8, flick: 'lazy', fixture: true },
      { x: 1.8, z: 5.8, kind: 'spot', c: 'b', p: 0.8, flick: 'steady' },
      { x: 3.6, y: 2.2, z: 1, kind: 'point', c: 'a', p: 0.55, flick: 'candle' },
      { on: 'desk', dx: 0.6, y: 1.5, kind: 'point', c: 'a', p: 0.45, flick: 'candle' },
    ],
    cams: [
      { zone: [0, 0, 9, 2.4], pos: [7.7, 2.1, 5.2], look: [3.5, 0.9, 0.7], fov: 42 },
      { zone: [4.4, 2.4, 9, 8], pos: [0.8, 3.1, 7.2], look: [6.9, 0.5, 3.2], fov: 46 },
      { zone: [0, 2.4, 4.4, 8], pos: [8.2, 3.1, 0.8], look: [2.2, 0.4, 5.4], fov: 46 },
    ],
  },
  safe: {
    w: 6, d: 5, h: 3.1, safe: true, floor: 'tex-floor', wall: 'tex-wall-room', carpet: [3, 3, 2.6, 2],
    doors: [{ id: 'corridor', x: 3, z: 5, side: 's', to: 'corridor', at: 'safe' }],
    spots: [
      f('chest', 1, 0.5, 0, 1.3, 0.75, 1.15, 'chest', 'crate', 'locker'),
      f('lamp', 3, 0.45, 0, 1.2, 0.65, 1, 'commode', 'table', 'desk'),
      f('bed', 5.1, 1.3, 0, 1.6, 2.1, 1.5, 'bed', 'bed', 'bed'),
      f('side', 5.55, 3.4, 270, 1.2, 0.6, 0.95, 'console', 'container', 'filing'),
      f('seat', 0.7, 2.9, 90, 0.9, 0.9, 1.05, 'armchair', 'chair', 'chair'),
    ],
    pictures: [[4.2, 0, 'n'], [0, 1.6, 'w']],
    lights: [
      { x: 3, z: 2.6, kind: 'spot', c: 'a', p: 0.7, flick: 'steady', fixture: true },
      { x: 1, z: 1.4, kind: 'spot', c: 'a', p: 0.3, flick: 'steady' },
      { on: 'lamp', y: 1.7, dz: 0.35, kind: 'point', c: 'a', p: 0.8, flick: 'candle' },
      { on: 'side', y: 1.7, kind: 'point', c: 'a', p: 0.35, flick: 'candle' },
    ],
    cams: [{ zone: [0, 0, 6, 5], pos: [5.5, 2.75, 4.6], look: [2, 0.5, 1.3], fov: 54 }],
  },
  final: {
    w: 15, d: 11, h: 5, floor: 'tex-floor-end', wall: 'tex-wall-end', carpet: [7.6, 5.6, 14, 2.2],
    doors: [
      { id: 'corridor', x: 0, z: 5.6, side: 'w', to: 'corridor', at: 'final' },
      { id: 'exit', x: 15, z: 5.6, side: 'e', exit: true },
    ],
    spots: [
      f('lever', 7.5, 0.55, 0, 1.2, 0.8, 1.6, 'bust-stand', 'console', 'cupboard'),
      f('p1', 4.2, 3, 0, 1.9, 1.9, 2.1, 'statue', 'crate', 'storage'),
      f('p2', 4.2, 8.2, 0, 1.5, 1.1, 1.6, 'crate', 'tank', 'gurney'),
      f('p3', 10.8, 3, 0, 1.3, 1.2, 1.8, 'crate', 'crystal', 'metal-shelf'),
      f('p4', 10.8, 8.2, 0, 1.9, 1.9, 2.1, 'statue', 'battery', 'storage'),
      f('n1', 2, 0.5, 0, 1.8, 0.8, 2.3, 'cabinet', 'workbench', 'locker'),
      f('n2', 12.6, 0.5, 0, 1.6, 0.8, 2.1, 'shelf', 'battery', 'morgue-cabinet'),
      f('n3', 10, 0.5, 0, 1.6, 0.8, 2.1, 'shelf', 'desk', 'metal-shelf'),
      f('s3', 5, 10.35, 180, 1.9, 0.85, 1.2, 'sofa', 'tank', 'bed-side'),
      f('s4', 8.6, 10.4, 180, 1.6, 0.8, 2.2, 'clock', 'workbench', 'filing'),
      f('w1', 0.6, 2.4, 90, 1.5, 0.8, 1.3, 'commode', 'container', 'chair'),
      f('w2', 0.7, 8.6, 90, 1.2, 1.2, 1.8, 'armchair', 'canister', 'storage'),
      f('e1', 14.4, 2, 270, 1.6, 0.9, 2.3, 'cabinet', 'crate', 'cupboard'),
      f('s1', 1.7, 10.4, 180, 1.6, 0.8, 1.2, 'chest', 'container', 'wheelchair'),
      f('s2', 13.4, 10.3, 180, 1.4, 1, 1.5, 'crate', 'oxygen', 'gurney'),
    ],
    pictures: [[5, 0, 'n'], [10, 0, 'n']],
    lights: [
      { x: 3.6, z: 5.6, kind: 'spot', c: 'a', p: 1.6, flick: 'lazy', fixture: true },
      { x: 11.4, z: 5.6, kind: 'spot', c: 'b', p: 1.9, flick: 'broken', fixture: true },
      { x: 7.5, y: 2.4, z: 1.2, kind: 'point', c: 'a', p: 0.7, flick: 'candle' },
      { x: 13.8, y: 2.7, z: 5.6, kind: 'point', c: 'b', p: 0.7, flick: 'steady' },
    ],
    cams: [
      { zone: [0, 0, 5.6, 11], pos: [9.4, 4, 10.2], look: [2.4, 0.3, 4.6], fov: 46 },
      { zone: [5.6, 0, 10, 11], pos: [6.2, 4.3, 10.5], look: [8.2, 0.3, 3.4], fov: 52 },
      { zone: [10, 0, 15, 11], pos: [6.8, 4, 0.8], look: [13, 0.3, 6.8], fov: 48 },
    ],
  },
};

// Things to take. "on" names the furniture it lies on.
export const PICKUPS = [
  { id: 'a-hall', room: 'hall', on: 'centre', dx: 0.35, dz: 0.3, item: 'ammo', n: 4 },
  { id: 'h-corridor', room: 'corridor', on: 'c4', item: 'herb', n: 1 },
  { id: 'k1', room: 'dining', on: 'east2', item: 'key-1', n: 1 },
  { id: 'a-dining', room: 'dining', on: 'south1', item: 'ammo', n: 6 },
  { id: 'h-dining', room: 'dining', x: 8.9, z: 0.6, item: 'herb', n: 1 },
  { id: 'a-study', room: 'study', on: 'desk', dx: -0.5, dz: 0.2, item: 'ammo', n: 6 },
  { id: 'm-safe', room: 'safe', on: 'side', item: 'medicine', n: 1 },
  { id: 'a-safe', room: 'safe', x: 2, z: 0.45, item: 'ammo', n: 4 },
];
export const NOTES = [
  { id: 'note1', room: 'dining', on: 'table', dx: 0.35, dz: 0.2 },
  { id: 'note2', room: 'safe', on: 'lamp', dx: 0.38, dz: 0.12 },
  { id: 'note3', room: 'study', on: 'desk', dx: 0.2, dz: 0.25 },
];
export const ENEMIES = [
  { id: 'z1', room: 'corridor', kind: 'zombie-a', x: 11.4, z: 2, yaw: 90, hp: 4, rises: true },
  { id: 'z2', room: 'dining', kind: 'zombie-b', x: 7.8, z: 2.2, yaw: 0, hp: 4 },
  { id: 'z3', room: 'dining', kind: 'zombie-a', x: 8.2, z: 6.3, yaw: 180, hp: 4, rises: true },
  { id: 'z4', room: 'study', kind: 'zombie-b', x: 2.3, z: 5.4, yaw: 60, hp: 4, lies: true, wake: 'box' },
  { id: 'z5', room: 'hall', kind: 'zombie-a', x: 9.8, z: 2.4, yaw: 200, hp: 4, after: 'k1' },
  { id: 'boss', room: 'final', kind: 'boss', x: 12.6, z: 9.2, yaw: 270, hp: 14 },
];
