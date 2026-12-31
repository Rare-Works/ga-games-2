// Everything that differs between the three looks: art, names, words, colors.
export const base = look => `public/assets/options/${look}/`;
export const ORDER = ['saltpan', 'gloop', 'hollowmere'];
const V = {
  saltpan: {
    title: 'Saltpan Crossing', style: 'Realistic 3D', view: '3d',
    intro: 'The rains stopped nine years ago. Four squatters hold the last dry well on the salt road, and your canteen is empty.',
    names: { hero: 'Dell Marrow', gunner1: 'Toll Rider', gunner2: 'Road Agent', melee: 'Sunblind Husk', big: 'The Quarry Brute' },
    weapon: { shot: 'Revolver', melee: 'Machete', heal: 'Bandage roll', ammo: 'rounds' },
    say: { start: 'Heat shimmer. Four of them, one of you.', shot: 'fires at', melee: 'slashes at', foeMelee: 'claws at', bigMelee: 'swings both fists at', die: 'drops into the dust.', win: 'The well is yours. The water is warm and tastes of iron.', lose: 'The salt takes you. By evening there is only a hat.', heal: 'binds the wound', reload: 'thumbs in fresh rounds' },
    ink: { text: '#ffe2ae', path: '#ffd27a', foe: '#ff5a36', bad: '#ff5a36', heal: '#b7e07a', miss: '#e9d9b8' },
  },
  gloop: {
    title: 'Gloop Colony 9', style: 'Low-poly toy 3D', view: '3d',
    intro: 'Somebody parked in your landing spot. Diplomacy lasted eleven seconds. The colony will be settled by zapper.',
    names: { hero: 'Captain Ribbert', gunner1: 'Flamingo Fern', gunner2: 'Flamingo Phil', melee: 'Grumpy Gloop', big: 'Red Panda Rumbler' },
    weapon: { shot: 'Zap pistol', melee: 'Battle plunger', heal: 'First-aid box', ammo: 'zaps' },
    say: { start: 'BZZT! Four parking offenders ahead!', shot: 'zaps', melee: 'bonks', foeMelee: 'headbutts', bigMelee: 'stomps on', die: 'goes to sleep. Nap time!', win: 'Parking spot secured! Medals and jelly for everyone!', lose: 'Captain Ribbert needs a lie-down. Try again?', heal: 'slaps on a plaster', reload: 'pops in a new battery' },
    ink: { text: '#ffffff', path: '#fff27a', foe: '#ff4f9a', bad: '#ff3d7f', heal: '#7dffb0', miss: '#ffffff' },
  },
  hollowmere: {
    title: 'Hollowmere', style: 'Pre-rendered 2D sprites', view: '2d',
    intro: 'The bells of Hollowmere rang all night, though nobody was left to pull the ropes. You came back for your sister.',
    names: { hero: 'Edric Wren', gunner1: 'Bone Archer', gunner2: 'Barrow Archer', melee: 'Marsh Goblin', big: 'The Horned Warden' },
    weapon: { shot: 'Longbow', melee: 'Longsword', heal: 'Red draught', ammo: 'arrows' },
    say: { start: 'Snow falls. Something moves between the houses.', shot: 'looses an arrow at', melee: 'cuts at', foeMelee: 'stabs at', bigMelee: 'brings the axe down on', die: 'lies still in the snow.', win: 'The bells stop. A door opens, and a small voice says your name.', lose: 'The snow covers you before morning. The bells ring on.', heal: 'drinks the draught', reload: 'draws arrows from the bundle' },
    ink: { text: '#dfe7f2', path: '#a9c8ff', foe: '#e0574a', bad: '#d8483c', heal: '#8fd6a0', miss: '#c3ccda' },
  },
};
export const LOOKS = V;

// ---- 3D looks: which clip plays when, how tall things are (in hexes), which weapon sits in which hand
const UAL = { idle: 'Pistol_Idle_Loop', walk: 'Jog_Fwd_Loop', shot: 'Pistol_Shoot', reload: 'Pistol_Reload', hit: 'Hit_Chest', die: 'Death01' };
const ASTRO = { idle: 'Idle_Gun', idleMelee: 'Idle', walk: 'Run_Gun', walkMelee: 'Run', shot: 'Run_Gun_Shoot', melee: 'Punch', reload: 'Yes', heal: 'Yes', hit: 'HitReact', die: 'Death' };
export const SCENE3D = {
  saltpan: {
    units: {
      hero: { slot: 'hero', h: 1.75, clips: { ...UAL, idleMelee: 'Sword_Idle', melee: 'Sword_Attack', heal: 'Interact' }, hand: 'mixamorigRightHand_47',
        guns: { shot: { slot: 'hero-ranged', len: 0.42, grip: [0.1, 0.42], flip: true }, melee: { slot: 'hero-melee', len: 0.85, dir: [-0.35, 0.8, -0.45] } } },
      gunner: { slot: 'enemy-gunner', h: 1.75, tilt: -Math.PI / 2, clips: UAL, hand: 'Bip001_R_Hand_033', guns: { shot: { slot: 'enemy-gun', len: 0.4, grip: [0.1, 0.42] } } },
      melee: { slot: 'enemy-melee', h: 1.65, clips: { idle: 'Idle', walk: 'Run_InPlace', melee: 'Attack', hit: null, die: 'FallingBack' } },
      big: { slot: 'enemy-big', h: 2.6, clips: { idle: 'Idle_Loop', walk: 'Walk_Loop', melee: 'Punch_Cross', hit: 'Hit_Chest', die: 'Death01' } },
    },
    props: {
      'building-1': { fit: 6.0, turn: Math.PI * 1.25 }, 'building-2': { fit: 3.7, turn: -Math.PI / 4, sy: 1.9 },
      'cover-1': { fit: 1.15 }, 'cover-2': { fit: 2.0 }, 'cover-3': { fit: 2.9, turn: -Math.PI / 4 },
      'deco-1': { fitH: 2.3 }, 'deco-2': { fit: 0.75, lay: true }, 'deco-3': { fit: 1.3 },
    },
    tree: ['deco-1'], scatter: [['deco-2', 7], ['deco-3', 16]],
    ground: { color: 'textures/ground/color.jpg', normal: 'textures/ground/normal.jpg', rough: 'textures/ground/roughness.jpg', size: 7, tint: '#dcbc98' },
    sky: '#c9a071', sun: ['#ffd9a0', 3.6, [-9, 11, 5]], hemi: ['#ffe6c0', '#7a4f2c', 0.6], env: 0.3, exposure: 0.8,
  },
  gloop: {
    units: {
      hero: { slot: 'hero', h: 1.75, clips: ASTRO, part: 'Pistol', hand: 'Middle1R', guns: { melee: { slot: 'hero-melee', len: 1.15, middleOnly: true, dir: [-0.15, 0.75, 0.65] } } },
      gunner: { slot: 'enemy-gunner', h: 1.95, clips: ASTRO, part: 'Pistol' },
      melee: { slot: 'enemy-melee', h: 1.15, fly: 0.35, deadY: 0.72, clips: { idle: 'Flying_Idle', walk: 'Fast_Flying', melee: 'Headbutt', hit: 'HitReact', die: 'Death' } },
      big: { slot: 'enemy-big', h: 2.7, clips: { idle: 'Idle', walk: 'Walk', melee: 'Kick', hit: 'HitRecieve_1', die: 'Death' } },
    },
    props: {
      'building-1': { fit: 5.6, turn: Math.PI / 4 }, 'building-2': { fit: 4.2, turn: Math.PI / 4 },
      'cover-1': { fit: 0.85, turn: 0.4 }, 'cover-2': { fit: 2.0 }, 'cover-3': { fit: 2.7, turn: -Math.PI * 0.75 },
      'deco-1': { fitH: 2.8 }, 'deco-2': { fitH: 2.5 }, 'deco-3': { fit: 0.9 }, 'deco-4': { fit: 0.6 },
    },
    tree: ['deco-1', 'deco-2'], scatter: [['deco-3', 9], ['deco-4', 26]],
    ground: { color: 'textures/ground.jpg', filter: 'hue-rotate(178deg) saturate(1.05) brightness(.95)', size: 6 },
    sky: '#5b3fa8', sun: ['#fff6e0', 3.0, [-7, 12, 7]], hemi: ['#d9f3ff', '#a45bd0', 1.7], env: 0.25, exposure: 1.05,
  },
};

// ---- 2D look: 128x128 frames, one row per direction
const F = (from, n, ms, o = {}) => ({ from, n, ms, ...o });
export const SCENE2D = {
  units: {
    hero: { layers: ['hero', 'hero-head'], scale: 1.75, h: 1.55, weapon: { shot: 'hero-ranged', melee: 'hero-melee' }, clips: { idle: F(0, 4, 220, { pong: true }), walk: F(4, 8, 80), melee: F(12, 4, 110), hit: F(18, 2, 130), die: F(18, 6, 130, { hold: true }), heal: F(24, 4, 180), reload: F(24, 4, 160), shot: F(28, 4, 120) } },
    gunner: { layers: ['enemy-gunner'], scale: 1.6, h: 1.6, clips: { idle: F(0, 4, 220, { pong: true }), walk: F(4, 8, 90), shot: F(28, 4, 130), reload: F(28, 2, 260), hit: F(20, 2, 140), die: F(22, 6, 140, { hold: true }) } },
    melee: { layers: ['enemy-melee'], scale: 1.9, h: 1.15, clips: { idle: F(0, 4, 200, { pong: true }), walk: F(12, 8, 70), melee: F(20, 8, 70), hit: F(36, 2, 140), die: F(40, 8, 110, { hold: true }) } },
    big: { layers: ['enemy-big'], scale: 2.0, h: 2.3, clips: { idle: F(0, 4, 260, { pong: true }), walk: F(4, 8, 100), melee: F(12, 5, 130), hit: F(17, 1, 260), die: F(18, 6, 150, { hold: true }) } },
  },
  footY: 96, // where the feet stand in a frame
  // px: picture point that belongs on the prop's spot, k: size against a 64 px hex
  props: {
    'building-1': { px: [382, 607], k: 0.8 }, 'building-2': { px: [179, 380], k: 1 },
    'cover-1': { px: [85, 84], k: 1 }, 'cover-2': { px: [69, 88], k: 1.12 }, 'cover-3': { px: [105, 150], k: 1.05 },
    'tree-1': { px: [200, 672], k: 0.62 }, 'tree-2': { px: [178, 700], k: 0.62 }, 'tree-3': { px: [172, 700], k: 0.62 }, 'tree-4': { px: [190, 690], k: 0.62 },
    'deco-1': { px: [44, 90], k: 1 }, 'deco-2': { px: [40, 82], k: 1 }, 'deco-3': { px: [58, 88], k: 1 }, 'deco-4': { px: [140, 190], k: 1 },
  },
  trees: ['tree-1', 'tree-2', 'tree-3', 'tree-4'],
  // scenery outside the battlefield
  outer: [['deco-4', -2.6, 8.6], ['deco-1', 9.6, 2.2], ['deco-3', 10.3, 1.0], ['deco-2', 9.4, 4.4], ['deco-1', 20.4, 3.2], ['deco-3', 19.9, 2.2]],
};
