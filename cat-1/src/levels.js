// Room layouts. Positions are in meters: x to the right, z towards the player. The room is 9.2 by 6.2.
export const ROOM = { x: 4.6, z: 3.1 };

// How big each thing is drawn, how wide it is on the table, and whether it breaks.
export const ITEMS = {
  vase: { scale: 1.3, r: 0.14, breaks: true, name: 'vase' },
  teapot: { scale: 1.9, r: 0.21, breaks: true, name: 'teapot' },
  teacup: { scale: 2.3, r: 0.17, breaks: true, name: 'tea' },
  cake: { scale: 1.55, r: 0.23, breaks: true, name: 'cake' },
  flowerpot: { scale: 1.4, r: 0.17, breaks: true, name: 'flowers' },
  fishbowl: { scale: 1.45, r: 0.19, breaks: true, name: 'fish bowl' },
  cookiejar: { scale: 2.3, r: 0.16, breaks: true, name: 'cookies' },
  candyjar: { scale: 2.1, r: 0.14, breaks: true, name: 'candy' },
  lamp: { scale: 1.2, r: 0.2, breaks: true, name: 'lamp' },
  clock: { scale: 2.6, r: 0.16, breaks: false, name: 'clock' },
  frame: { scale: 1.4, r: 0.2, breaks: false, name: 'picture' },
  books: { scale: 1.45, r: 0.22, breaks: false, name: 'books' },
  radio: { scale: 1.15, r: 0.18, breaks: false, name: 'radio' },
  fruit: { scale: 1.2, r: 0.22, breaks: true, name: 'fruit' },
};

// Furniture the cat can stand on: half width, half depth and height of the top; round ones have a radius.
export const TOPS = {
  'dining-table': { scale: [1.4, 1, 1.4], hw: 1.12, hd: 0.63, top: 0.755 },
  'round-table': { scale: [1.5, 1, 1.5], r: 0.785, top: 0.75 },
  'coffee-table': { scale: [1.4, 1, 1.4], hw: 0.76, hd: 0.41, top: 0.42 },
  'side-table': { scale: [1.7, 1.1, 1.7], r: 0.38, top: 0.6 },
  dresser: { scale: [1.45, 1, 1.4], hw: 0.67, hd: 0.34, top: 0.86 },
  'kitchen-counter': { scale: [1, 1, 1.1], hw: 0.41, hd: 0.36, top: 0.9 },
};

// Furniture that is only in the way.
export const SOLIDS = {
  sofa: { hw: 1.01, hd: 0.45, h: 0.9 }, armchair: { hw: 0.4, hd: 0.4, h: 0.8 }, bookshelf: { hw: 0.41, hd: 0.16, h: 1.8 },
  fireplace: { hw: 0.7, hd: 0.31, h: 1.3 }, 'floor-lamp': { hw: 0.15, hd: 0.15, h: 1.6 }, plant: { hw: 0.25, hd: 0.25, h: 1.1 },
  'cat-tree': { hw: 0.32, hd: 0.23, h: 1.02 },
};

export const LEVELS = [
  {
    name: 'Living room', wall: '#a9dcd6', trim: '#fff6e6', speed: 1.15, cat: [-2.4, 2.35], bed: [-3.75, 2.05], grandma: [3.4, -1.7],
    furniture: [
      ['bookshelf', -4.05, -2.9], ['fireplace', -2.5, -2.75], ['dresser', 0.3, -2.72], ['floor-lamp', 1.35, -2.75], ['plant', 4.0, -2.55],
      ['sofa', -1.7, -1.35], ['armchair', 4.05, 0.9, -90], ['coffee-table', -1.7, 0.45], ['dining-table', 1.7, 0.45],
    ],
    wallThings: [['cuckoo-clock', -2.5, 1.5], ['wall-art', 0.3, 1.55], ['window', 2.65, 0.85], ['curtains', 2.65, 0.18]],
    rugs: [[-1.7, 0.4, 1.35], [1.7, 0.45, 1.7]],
    items: [
      ['teacup', 7, -0.4, 0.02, 30], ['books', 7, 0.35, 0.0, 15], ['flowerpot', 2, -0.38, 0.02, 0], ['frame', 2, 0.22, 0.05, -10],
      ['teapot', 8, -0.72, 0.05, 20], ['vase', 8, 0, -0.1, 0], ['cookiejar', 8, 0.72, 0.1, 0],
    ],
  },
  {
    name: 'Kitchen', wall: '#ffd9a3', trim: '#fff9ee', speed: 1.45, cat: [-2.5, 2.4], bed: [-3.75, 2.1], grandma: [2.6, -1.7],
    furniture: [
      ['kitchen-counter', -3.9, -2.72], ['kitchen-counter', -3.08, -2.72], ['kitchen-counter', -2.26, -2.72], ['bookshelf', 0.3, -2.92],
      ['plant', 1.6, -2.6], ['cat-tree', 4.1, -2.65], ['round-table', -1.9, 0.35], ['dining-table', 1.7, 0.0], ['side-table', 3.95, 1.75],
    ],
    wallThings: [['window', -3.1, 1.25], ['cuckoo-clock', -1.0, 1.35], ['wall-art', 2.9, 1.5]],
    rugs: [[1.7, 0, 1.75], [-1.9, 0.35, 1.35]],
    items: [
      ['radio', 0, -0.12, 0.1, 10], ['candyjar', 1, -0.05, 0.12, 0], ['fruit', 2, -0.02, 0.1, 0],
      ['teapot', 6, 0, -0.38, 200], ['teacup', 6, -0.42, 0.2, 40], ['teacup', 6, 0.42, 0.2, 140],
      ['flowerpot', 7, -0.75, 0, 0], ['books', 7, 0, 0.05, 25], ['clock', 7, 0.75, 0, -10], ['lamp', 8, 0, 0, 0],
    ],
  },
  {
    name: 'Birthday party', wall: '#d9c5f3', trim: '#fff6fb', speed: 1.75, cat: [-2.4, 2.45], bed: [-3.75, 2.15], grandma: [3.0, -1.6],
    furniture: [
      ['dresser', -1.6, -2.72], ['sofa', 1.35, -2.55], ['bookshelf', -3.9, -2.92], ['plant', 3.0, -2.6], ['floor-lamp', 4.2, -2.7],
      ['round-table', -3.05, -0.45], ['dining-table', 0.1, 0.55], ['coffee-table', 3.0, 1.55], ['side-table', 3.7, -0.6],
    ],
    wallThings: [['wall-art', -1.6, 1.6], ['window', 1.35, 1.1], ['curtains', 1.35, 0.42], ['cuckoo-clock', 3.4, 1.4]],
    rugs: [[0.1, 0.55, 1.8], [3.0, 1.5, 1.2]],
    items: [
      ['cake', 6, 0, 0, 0], ['teacup', 6, -0.8, -0.2, 60], ['teacup', 6, 0.8, 0.25, 200], ['vase', 6, -0.55, 0.3, 0], ['candyjar', 6, 0.5, -0.3, 0],
      ['teapot', 5, 0.05, -0.4, 160], ['fishbowl', 5, -0.38, 0.2, 0], ['fruit', 5, 0.4, 0.22, 0],
      ['frame', 0, -0.35, 0.05, 10], ['radio', 0, 0.2, 0.05, -8], ['books', 7, -0.35, 0, 20], ['clock', 7, 0.35, 0, -15], ['flowerpot', 8, 0, 0, 0],
    ],
  },
];
