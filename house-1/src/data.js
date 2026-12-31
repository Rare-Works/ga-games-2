// Everything the game knows by name: the plot, the catalog, the neighbours and the three looks.
export const W = 30, H = 20;                       // the plot, in squares
export const HX0 = 7, HX1 = 23, HY0 = 2, HY1 = 9;   // the house
export const ROOMS = [
  { id: 'living', name: 'Living room', x0: 7, x1: 14 },
  { id: 'kitchen', name: 'Kitchen and bath', x0: 14, x1: 18 },
  { id: 'bedroom', name: 'Bedroom', x0: 18, x1: 23 },
];
export const DOOR = { x: 10, y: 9 };                // front door: edge between (10,8) and (10,9)
export const INNER = [{ x: 14, y0: 5, y1: 7 }, { x: 18, y0: 5, y1: 7 }]; // openings, two squares wide
export const WALL_H = 2.7;
export const FRUIT_TREES = [{ x: 3, y: 12 }, { x: 25, y: 15 }];

export const CATS = [
  ['bed', 'Beds'], ['seat', 'Seats'], ['table', 'Tables'], ['store', 'Shelves'], ['light', 'Lights'], ['small', 'Small things'],
  ['plant', 'Plants'], ['rug', 'Rugs'], ['wall', 'On the wall'], ['kitchen', 'Kitchen'], ['bath', 'Bathroom'], ['hobby', 'Hobbies'],
  ['paper', 'Wallpaper'], ['floor', 'Floors'],
  ['fence', 'Fences and paths'], ['flower', 'Flowers'], ['tree', 'Trees'], ['garden', 'Garden'], ['water', 'Water'], ['glow', 'Garden lights'],
];

// id, kind, [names: painted, seaside, manor], price, w, d (facing south), height in squares, extras
// layer: main unless told; surf = height small things stand on; light = [height, strength, always]
const I = (id, cat, names, price, w, d, ht, x = {}) => ({ id, cat, names, price, w, d, ht, layer: 'main', where: 'any', ...x });
export const ITEMS = [
  I('bed-single', 'bed', ['Patchwork bed', 'Single bed', 'Timber bed'], 90, 1, 2, 1.15),
  I('bed-double', 'bed', ['Petal bed', 'Double bed', 'Gothic bed'], 180, 2, 2, 1.6),
  I('bed-bunk', 'bed', ['Bunk beds', 'Bunk beds', 'Bunk beds'], 160, 1, 2, 1.9),
  I('bed-canopy', 'bed', ['Canopy bed', 'Canopy bed', 'Four-poster bed'], 260, 2, 2, 2.3),
  I('sofa', 'seat', ['Blue sofa', 'Sofa', 'Old parlour sofa'], 120, 2, 1, 1.05),
  I('armchair', 'seat', ['Twig armchair', 'Reading armchair', 'Parlour armchair'], 80, 1, 1, 1.15),
  I('chair', 'seat', ['Bentwood chair', 'Dining chair', 'Green chair'], 30, 1, 1, 1.1),
  I('stool', 'seat', ['Toadstools', 'Wooden stool', 'Painted stool'], 20, 1, 1, .6),
  I('rocker', 'seat', ['Rocking chair', 'Rocking chair', 'Rocking chair'], 75, 1, 1, 1.2),
  I('pouf', 'seat', ['Leather pouf', 'Bean bag', 'Ottoman'], 40, 1, 1, .62),
  I('table-dining', 'table', ['Farmhouse table', 'Dining table', 'Long table'], 90, 2, 1, .85, { surf: true }),
  I('table-round', 'table', ['Marble table', 'Round table', 'Round table'], 70, 1, 1, .85, { surf: true }),
  I('table-coffee', 'table', ['Tea table', 'Coffee table', 'Console table'], 60, 2, 1, .95, { surf: true }),
  I('table-side', 'table', ['Bedside table with lamp', 'Side table', 'Side table'], 45, 1, 1, .62, { surf: true, a: { light: [1.25, .8], ht: 1.4 } }),
  I('desk', 'table', ['Botanist desk', 'Writing desk', 'School desk'], 95, 2, 1, .95, { surf: true }),
  I('bookshelf', 'store', ['Bookcase', 'Bookshelf', 'Worn bookshelf'], 110, 1, 1, 2.05, { tag: 'books' }),
  I('wardrobe', 'store', ['Bark wardrobe', 'Wardrobe', 'Gothic cabinet'], 130, 1, 1, 2.1),
  I('dresser', 'store', ['Chest of drawers', 'Dresser', 'Gothic commode'], 85, 1, 1, 1.05, { surf: true }),
  I('chest', 'store', ['Root chest', 'Sea chest', 'Old chest'], 70, 1, 1, .72),
  I('shelf-open', 'store', ['Pantry shelf', 'Toy shelf', 'Display shelves'], 95, 1, 1, 1.9),
  I('lamp-floor', 'light', ['Shaded floor lamp', 'Floor lamp', 'Floor lamp'], 65, 1, 1, 1.8, { light: [1.5, 1.1] }),
  I('lamp-table', 'light', ['Glowbug dome', 'Table lamp', 'Bedside lamp'], 40, 1, 1, .6, { small: true, light: [.4, .8] }),
  I('candle', 'light', ['Brass candles', 'Candles', 'Brass candleholders'], 25, 1, 1, .5, { small: true, light: [.45, .55] }),
  I('fireplace', 'light', ['Pebble hearth', 'Fireplace', 'Stone fireplace'], 190, 2, 1, 1.9, { light: [.5, 1.3] }),
  I('books', 'small', ['Pile of books', 'Book stack', 'Encyclopedia'], 18, 1, 1, .4, { small: true, tag: 'books' }),
  I('vase', 'small', ['Jug of lilies', 'Flower vase', 'Ceramic vase'], 22, 1, 1, .55, { small: true, tag: 'flower' }),
  I('clock-table', 'small', ['Glass garden', 'Alarm clock', 'Mantel clock'], 28, 1, 1, .4, { small: true }),
  I('teapot', 'small', ['Mushroom teapot', 'Teapot', 'Tea set'], 24, 1, 1, .32, { small: true, tag: 'food' }),
  I('fruit', 'small', ['Fruit bowl', 'Fruit basket', 'Fruit basket'], 20, 1, 1, .38, { small: true, tag: 'food' }),
  I('cake', 'small', ['Berry cake', 'Birthday cake', 'Strawberry cake'], 26, 1, 1, .36, { small: true, tag: 'food' }),
  I('radio', 'small', ['Record player', 'Radio', 'Old radio'], 48, 1, 1, .42, { small: true, tag: 'music' }),
  I('toy', 'small', ['Teddy bear', 'Teddy bear', 'Old bear'], 24, 1, 1, .48, { small: true, tag: 'toy' }),
  I('ornament', 'small', ['Seer crystal', 'Ship in a bottle', 'Stone cat'], 36, 1, 1, .36, { small: true }),
  I('plant-small', 'plant', ['Jade plant', 'Potted cactus', 'Little pot plant'], 18, 1, 1, .5, { small: true, tag: 'plant' }),
  I('plant-big', 'plant', ['Potted monstera', 'Monstera', 'Tall pot plant'], 45, 1, 1, 1.35, { tag: 'plant' }),
  I('plant-fern', 'plant', ['Fern on a stand', 'Snake plant', 'Silver leaf'], 38, 1, 1, 1.05, { tag: 'plant' }),
  I('rug-round', 'rug', ['Braided rug', 'Oval rug', 'Round woven rug'], 45, 2, 2, .05, { layer: 'floor' }),
  I('rug-big', 'rug', ['Parlour rug', 'Patterned rug', 'Persian carpet'], 80, 3, 2, .05, { layer: 'floor' }),
  I('rug-small', 'rug', ['Leaf rug', 'Honey rug', 'Woven runner'], 30, 2, 1, .05, { layer: 'floor' }),
  I('rug-bath', 'rug', ['Bath mat', 'Bath mat', 'Grey mat'], 18, 1, 1, .05, { layer: 'floor' }),
  I('pic-landscape', 'wall', ['Night forest painting', 'Lagoon painting', 'Framed picture'], 50, 2, 1, .8, { layer: 'wall', tag: 'art' }),
  I('pic-portrait', 'wall', ['Glade painting', 'Lighthouse painting', 'Ornate frame'], 35, 1, 1, .85, { layer: 'wall', tag: 'art' }),
  I('pic-set', 'wall', ['Three pictures', 'Boardwalk painting', 'Gilt landscape'], 60, 2, 1, .85, { layer: 'wall', tag: 'art' }),
  I('wall-clock', 'wall', ['Cuckoo clock', 'Cuckoo clock', 'Wall clock'], 45, 1, 1, .85, { layer: 'wall' }),
  I('wall-mirror', 'wall', ['Flower mirror', 'Mirror', 'Ornate mirror'], 40, 1, 1, .9, { layer: 'wall' }),
  I('wall-shelf', 'wall', ['Shelf with a cat', 'Wall shelf', 'Wall shelf'], 42, 2, 1, .8, { layer: 'wall', a: { tag: 'books' } }),
  I('wall-lamp', 'wall', ['Gas lamp', 'Candle sconce', 'Old wall lamp'], 38, 1, 1, .7, { layer: 'wall', light: [0, .8] }),
  I('window', 'wall', ['Round window', 'Round window', 'Arched window'], 55, 1, 1, 1, { layer: 'wall', glass: true }),
  I('curtains', 'wall', ['Window with curtains', 'Curtains', 'Heavy curtains'], 60, 2, 2, 1.9, { layer: 'wall', a: { glass: true } }),
  I('wall-map', 'wall', ['World map', 'Treasure map', 'Parchment map'], 44, 1, 1, .8, { layer: 'wall', tag: 'art' }),
  I('stove', 'kitchen', ['Kettle stove', 'Retro oven', 'Stove'], 120, 1, 1, 1.15, { tag: 'cook', a: { light: [.5, .5], ht: 1.5 } }),
  I('fridge', 'kitchen', ['Blue fridge', 'Fridge', 'White fridge'], 120, 1, 1, 1.85),
  I('sink-kitchen', 'kitchen', ['Farmhouse sink', 'Kitchen sink', 'Steel sink'], 90, 1, 1, 1.25, { tag: 'wash' }),
  I('counter', 'kitchen', ['Kitchen island', 'Counter', 'Sideboard'], 75, 1, 1, 1.2, { surf: true }),
  I('cupboard', 'kitchen', ['Dish cupboard', 'Cabinet', 'China cabinet'], 95, 1, 1, 1.9),
  I('bathtub', 'bath', ['Clawfoot tub', 'Bathtub', 'Clawfoot tub'], 150, 2, 1, 1.05, { tag: 'bathe' }),
  I('toilet', 'bath', ['Toilet', 'Toilet', 'Toilet'], 70, 1, 1, .95),
  I('basin', 'bath', ['Shell basin', 'Washbasin', 'Pedestal basin'], 65, 1, 1, 1.5, { tag: 'wash', a: { ht: 1.1 } }),
  I('shower', 'bath', ['Glass shower', 'Shower', 'Glass shower'], 140, 1, 1, 2.05, { tag: 'bathe' }),
  I('towel-rack', 'bath', ['Towel ladder', 'Towel rack', 'Towel ladder'], 30, 1, 1, 1.5),
  I('washer', 'bath', ['Washing machine', 'Washing machine', 'Washing machine'], 110, 1, 1, 1),
  I('piano', 'hobby', ['Upright piano', 'Piano', 'Upright piano'], 280, 2, 1, 1.45, { tag: 'music' }),
  I('instrument', 'hobby', ['Willow harp', 'Gramophone', 'Horn gramophone'], 130, 1, 1, 1.25, { tag: 'music' }),
  I('easel', 'hobby', ['Easel', 'Easel', 'Easel'], 65, 1, 1, 1.75, { tag: 'art' }),
  I('globe', 'hobby', ['Globe', 'Globe', 'Standing globe'], 55, 1, 1, 1.15, { b: { ht: .85 } }),
  I('clock-tall', 'hobby', ['Tall clock', 'Grandfather clock', 'Grandfather clock'], 140, 1, 1, 2.2),

  I('fence', 'fence', ['Twig fence', 'Picket fence', 'Iron fence'], 8, 1, 1, .95, { where: 'out', run: true }),
  I('gate', 'fence', ['Rose arch', 'Garden arbor', 'Iron arch'], 70, 2, 1, 2.3, { where: 'out', walk: true }),
  I('hedge', 'fence', ['Box hedge', 'Hedge', 'Box hedge'], 25, 2, 1, .95, { where: 'out' }),
  I('path-stone', 'fence', ['Petal stone path', 'Cobble path', 'Grey stone path'], 4, 1, 1, 0, { layer: 'floor', where: 'out', tile: true, run: true }),
  I('path-gravel', 'fence', ['Pebble path', 'Yellow brick path', 'Brick path'], 4, 1, 1, 0, { layer: 'floor', where: 'out', tile: true, run: true }),
  I('path-wood', 'fence', ['Plank path', 'Boardwalk', 'Old planks'], 4, 1, 1, 0, { layer: 'floor', where: 'out', tile: true, run: true }),
  I('flower-a', 'flower', ['Tulips', 'Tulips', 'Chrysanthemums'], 12, 1, 1, .75, { where: 'out', tag: 'flower' }),
  I('flower-b', 'flower', ['Yellow daisies', 'Sunflower', 'Sunflower'], 12, 1, 1, .8, { where: 'out', tag: 'flower', b: { ht: 1.4 }, c: { ht: 1.4 } }),
  I('flower-c', 'flower', ['Bluebells', 'Lavender', 'Bluebells'], 12, 1, 1, .75, { where: 'out', tag: 'flower' }),
  I('flower-d', 'flower', ['Foxgloves', 'Rose bush', 'Rose bush'], 15, 1, 1, 1.05, { where: 'out', tag: 'flower' }),
  I('bush-a', 'flower', ['Daisy bush', 'Round bush', 'Round bush'], 18, 1, 1, .95, { where: 'out' }),
  I('bush-b', 'flower', ['Berry bush', 'Hydrangea', 'Hydrangea'], 20, 1, 1, .95, { where: 'out', tag: 'flower' }),
  I('tree-a', 'tree', ['Golden oak', 'Palm tree', 'Oak'], 60, 2, 2, 4.2, { where: 'out', tag: 'tree' }),
  I('tree-b', 'tree', ['Forest pine', 'Cypress', 'Pine'], 45, 1, 1, 3.6, { where: 'out', tag: 'tree' }),
  I('tree-c', 'tree', ['Blossom tree', 'Blossom tree', 'Red maple'], 70, 2, 2, 3.6, { where: 'out', tag: 'tree' }),
  I('bench', 'garden', ['Birch bench', 'Garden bench', 'Garden bench'], 50, 2, 1, 1.05, { where: 'out', tag: 'gseat' }),
  I('garden-table', 'garden', ['Stump tea table', 'Café table', 'Bistro table'], 45, 1, 1, .85, { where: 'out', surf: true }),
  I('garden-chair', 'garden', ['Wicker seat', 'Beach chair', 'Iron chair'], 32, 1, 1, 1.05, { where: 'out', tag: 'gseat' }),
  I('hammock', 'garden', ['Leaf hammock', 'Hammock', 'Hammock'], 85, 2, 1, 1.3, { where: 'out', tag: 'gseat' }),
  I('mailbox', 'garden', ['Acorn postbox', 'Mailbox', 'Mailbox'], 30, 1, 1, 1.25, { where: 'out' }),
  I('statue', 'garden', ['Fairy statue', 'Garden gnome', 'Stone angel'], 90, 1, 1, 1.7, { where: 'out', b: { ht: .8 } }),
  I('birdhouse', 'garden', ['Birdhouse', 'Birdhouse', 'Nesting box'], 28, 1, 1, 1.5, { where: 'out', c: { ht: .8 } }),
  I('parasol', 'garden', ['Parasol', 'Beach parasol', 'Sundial'], 55, 1, 1, 2, { where: 'out', slots: [0, 0, 'rock'], b: { ht: 2.1, over: 1.9 }, c: { ht: 1.1 } }),
  I('rock', 'garden', ['Giant toadstool', 'Sandcastle', 'Old lantern'], 24, 1, 1, 1.1, { where: 'out', slots: [0, 0, 'lantern-ground'], b: { ht: .4 }, c: { ht: .6, light: [.4, .6] } }),
  I('pond', 'water', ['Lily pond', 'Koi pond', 'Garden pond'], 160, 3, 3, .55, { where: 'out', tag: 'water' }),
  I('fountain', 'water', ['Root spring', 'Fountain', 'Stone fountain'], 220, 2, 2, 2, { where: 'out', tag: 'water' }),
  I('well', 'water', ['Wishing well', 'Village well', 'Stone well'], 120, 2, 2, 2.2, { where: 'out', tag: 'water' }),
  I('lamp-post', 'glow', ['Bluebell lamp', 'Harbour lamp', 'Street lamp'], 60, 1, 1, 2.6, { where: 'out', light: [2.1, 1.3], a: { light: [1.55, 1.2], ht: 2.2 } }),
  I('lantern-ground', 'glow', ['Glowbug jars', 'Camping lantern', 'Garden lantern'], 28, 1, 1, .7, { where: 'out', slots: [0, 0, 'lights-row'], light: [.4, .7], a: { ht: 1 } }),
  I('firepit', 'glow', ['Campfire', 'Fire pit', 'Fire pit'], 55, 1, 1, .7, { where: 'out', light: [.5, 1.2] }),
  I('lights-row', 'glow', ['Glowing toadstools', 'String of lights', 'Pair of lanterns'], 70, 2, 1, 1.9, { where: 'out', light: [1.2, 1.2], a: { ht: 1.2, light: [.6, 1.1] }, c: { ht: .8, twin: true, light: [.5, 1.1] } }),
];
export const PAPERS = [1, 2, 3, 4, 5].map(n => ({ id: 'wall-' + n, cat: 'paper', price: n === 1 ? 0 : 60, layer: 'paper',
  names: [['Iris wallpaper', 'Moon and stars', 'Cream plaster', 'Warm fresco', 'Elven gold'], ['Blue stripes', 'Gingham', 'White planks', 'Blue planks', 'Confetti'], ['Blue damask', 'Emerald silk', 'Old plaster', 'Slate damask', 'Red velvet']].map(a => a[n - 1]) }));
export const FLOORS = [1, 2, 3, 4, 5].map(n => ({ id: 'floor-' + n, cat: 'floor', price: n === 1 ? 0 : 60, layer: 'flooring',
  names: [['Tavern planks', 'Patchwork felt', 'Mossy hexagons', 'Blue flower tiles', 'Picnic cloth'], ['Light parquet', 'Red checks', 'Star tiles', 'Oak planks', 'White hexagons'], ['Herringbone oak', 'Versailles oak', 'Marble checks', 'Stone tiles', 'Crimson carpet']].map(a => a[n - 1]) }));
export const ALL = [...ITEMS, ...PAPERS, ...FLOORS];
export const BY = Object.fromEntries(ALL.map(i => [i.id, i]));

export const LOOKS = [
  { id: 'thimblewood', k: 'a', title: 'Thimblewood', sub: 'painted storybook forest', kind: 'iso' },
  { id: 'pebble-bay', k: 'b', title: 'Pebble Bay', sub: 'sunny toy cottage by the sea', kind: '3d' },
  { id: 'ashgrove', k: 'c', title: 'Ashgrove', sub: 'old manor in autumn', kind: '3d' },
];
// One house is shared by all looks, so footprints are the same everywhere: only heights, light and surfaces may differ.
export function def(id, look = 0) { const d = BY[id], o = d && d['abc'[look]]; return o ? { ...d, ...o } : d; }
export const nameOf = (id, look) => BY[id].names[look];
export const slotOf = (id, look) => BY[id]?.slots?.[look] || id;

export const NEIGHBORS = [
  { id: 'a', names: ['Maren', 'Captain Brill', 'Mrs. Harrow'], likes: ['books', 'music'], cats: ['store', 'light', 'seat'], cheer: 'I do love a quiet corner.' },
  { id: 'b', names: ['Pippa', 'Nan Shelley', 'Mr. Vale'], likes: ['flower', 'food', 'plant'], cats: ['flower', 'plant', 'kitchen'], cheer: 'Something in bloom makes a home.' },
  { id: 'c', names: ['Old Tock', 'Dot', 'Edda'], likes: ['toy', 'art', 'water'], cats: ['small', 'garden', 'hobby'], cheer: 'It is the little things, you know.' },
];
