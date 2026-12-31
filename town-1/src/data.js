// What can be built, what it costs and what it does. Looks only change the pictures and the names.
export const N = 40;            // the map is N x N cells
export const DAY = 120;         // seconds of game time in one day
export const EAT = 0.05;         // food one person eats in a second
export const TAX = 0.024;        // gold one happy person pays in a second

const c = (wood = 0, stone = 0, gold = 0) => ({ wood, stone, gold });

export const TYPES = {
  road:     { w: 1, h: 1, cost: c(0, 0, 1), unlock: 0, group: 'road', about: 'People walk on roads. Every building needs one beside it.' },

  hut:      { w: 2, h: 2, cost: c(12, 0, 5), unlock: 0, group: 'home', homes: 4, build: 5, up: 'house', about: 'Room for 4 people.' },
  house:    { w: 2, h: 2, cost: c(26, 14, 25), unlock: 16, group: 'home', homes: 8, build: 8, up: 'manor', about: 'Room for 8 people.' },
  manor:    { w: 2, h: 2, cost: c(50, 40, 80), unlock: 38, group: 'home', homes: 14, build: 12, about: 'Room for 14 people.' },

  farm:     { w: 3, h: 2, cost: c(16, 0, 10), unlock: 0, group: 'work', jobs: 3, build: 6, makes: 'food', amount: 7, every: 9, about: 'Grows food. One farm feeds about 15 people.' },
  lumber:   { w: 2, h: 2, cost: c(14, 0, 12), unlock: 0, group: 'work', jobs: 2, build: 5, makes: 'wood', amount: 4, every: 8, near: 'tree', about: 'Cuts wood. Put it close to trees.' },
  quarry:   { w: 2, h: 2, cost: c(24, 0, 18), unlock: 0, group: 'work', jobs: 2, build: 7, makes: 'stone', amount: 3, every: 9, near: 'rock', about: 'Cuts stone. Put it close to rocks.' },
  market:   { w: 2, h: 2, cost: c(28, 10, 20), unlock: 8, group: 'work', jobs: 3, build: 7, makes: 'gold', amount: 5, every: 9, joy: 12, reach: 9, about: 'Earns gold. Homes nearby are happier.' },
  mill:     { w: 3, h: 2, cost: c(40, 25, 45), unlock: 16, group: 'work', jobs: 3, build: 9, about: 'Your farms make 35% more food. Up to 2 mills help.' },
  tavern:   { w: 2, h: 2, cost: c(45, 25, 60), unlock: 26, group: 'work', jobs: 3, build: 9, makes: 'gold', amount: 7, every: 11, joy: 12, reach: 10, about: 'Earns gold and lifts the mood of homes nearby.' },
  shrine:   { w: 2, h: 2, cost: c(30, 50, 70), unlock: 38, group: 'work', jobs: 1, build: 10, joy: 12, reach: 12, about: 'A quiet place. Homes over a wide area are happier.' },
  landmark: { w: 3, h: 3, cost: c(200, 200, 350), unlock: 60, group: 'work', jobs: 6, build: 30, joy: 10, reach: 60, about: 'The pride of the town. Build it to reach your goal.' },

  well:     { w: 1, h: 1, cost: c(4, 8, 5), unlock: 0, group: 'work', build: 3, joy: 12, reach: 7, about: 'Homes within 7 steps have it, and are happier.' },
  tree:     { w: 1, h: 1, cost: c(0, 0, 3), unlock: 0, group: 'decor', deco: 2, about: 'Pretty beside homes. Counts for the lumber camp.' },
  flowers:  { w: 1, h: 1, cost: c(0, 0, 4), unlock: 0, group: 'decor', deco: 3, about: 'Homes nearby are happier.' },
  lamp:     { w: 1, h: 1, cost: c(2, 3, 6), unlock: 8, group: 'decor', deco: 4, about: 'Lights up at night. Homes nearby are happier.' },
  bench:    { w: 1, h: 1, cost: c(4, 2, 5), unlock: 8, group: 'decor', deco: 4, about: 'Homes nearby are happier.' },
  pond:     { w: 1, h: 1, cost: c(0, 12, 15), unlock: 26, group: 'decor', deco: 7, about: 'Homes nearby are much happier.' },
  gate:     { w: 1, h: 1, cost: c(15, 10, 20), unlock: 38, group: 'decor', deco: 9, about: 'Homes nearby are much happier.' },
};

export const PALETTE = ['road', 'hut', 'house', 'manor', 'farm', 'lumber', 'quarry', 'market', 'mill', 'tavern', 'shrine', 'landmark',
  'well', 'tree', 'flowers', 'lamp', 'bench', 'pond', 'gate'];

// The town's rank by the most people it ever had.
export const RANKS = [[0, 'Camp'], [8, 'Hamlet'], [16, 'Small village'], [26, 'Village'], [38, 'Big village'], [60, 'Town']];

export const GOAL = { people: 80, happy: 70 };
