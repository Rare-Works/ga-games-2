// What the game is made of: dinosaurs, robots and islands.

// kind: strong hits harder, tough has more hearts, quick runs faster
export const DINOS = {
  trex: { name: 'T-Rex', kind: 'strong', egg: '#ff9a3d', roar: 'roar-big' },
  triceratops: { name: 'Triceratops', kind: 'tough', egg: '#ffd23f', roar: 'roar-horn' },
  stegosaurus: { name: 'Stegosaurus', kind: 'tough', egg: '#ffb52e', roar: 'roar-trumpet' },
  ankylosaurus: { name: 'Ankylosaurus', kind: 'tough', egg: '#ff5fa8', roar: 'roar-horn' },
  oviraptor: { name: 'Oviraptor', kind: 'quick', egg: '#5b9fc4', roar: 'roar-trumpet' },
  pachycephalosaurus: { name: 'Pachy', kind: 'strong', egg: '#b9a4ff', roar: 'roar-horn' },
  spinosaurus: { name: 'Spinosaurus', kind: 'strong', egg: '#e0a13a', roar: 'roar-big' },
  plesiosaurus: { name: 'Plesiosaurus', kind: 'quick', egg: '#ff6a4d', roar: 'roar-trumpet' },
  carnotaurus: { name: 'Carnotaurus', kind: 'strong', egg: '#ff7d6b', roar: 'roar-big' },
  pterodactylus: { name: 'Pterodactyl', kind: 'quick', egg: '#a95cff', roar: 'roar-trumpet' },
};
export const STARTERS = ['trex', 'triceratops', 'stegosaurus'];
export const KINDS = {
  strong: { hearts: 5, speed: 7.2, power: 2 },
  tough: { hearts: 7, speed: 6.8, power: 1.5 },
  quick: { hearts: 5, speed: 8.6, power: 1.5 },
};

export const ROBOTS = {
  tintoy: { slot: 'robot-tintoy', height: 1.75, hp: 4, speed: 2.7, reach: 1.9, radius: 0.6 },
  tread: { slot: 'robot-tread', height: 1.9, hp: 4, speed: 2.4, reach: 7.5, radius: 0.55 },
  weld: { slot: 'robot-weld', height: 1.75, hp: 5, speed: 2.9, reach: 5.5, radius: 0.6 },
  big: { slot: 'robot-tintoy', height: 3, hp: 12, speed: 2.2, reach: 2.7, radius: 1.1 },
  cat: { slot: 'robot-cat', height: 1.6, hp: 1, speed: 6, reach: 0, radius: 0.55 },
  boss: { slot: 'robot-boss', height: 5.4, hp: 72, speed: 2.4, reach: 0, radius: 1.7 },
};

// eggs: who guards each one, and who drops from the sky when those are off
// props: [slot, how many, height in metres, how wide it blocks (0: walk through)]
export const ISLANDS = [
  {
    name: 'Sunny Island', ground: 'ground-meadow', sea: 'sea-water', shore: '#ffe2a0', sky: '#8fdcf7', pic: 'palm-a',
    props: [['palm-a', 16, 5.5, 0.5], ['palm-b', 12, 4.6, 0.5], ['rock-a', 7, 1, 1.05], ['flower', 60, 0.6, 0]],
    eggs: [{ dino: 'ankylosaurus', guards: ['tintoy', 'tintoy', 'tintoy'] }, { dino: 'oviraptor', guards: ['tintoy', 'tintoy', 'tintoy'], more: ['tintoy', 'tintoy'] }, { dino: 'trex', guards: ['tintoy', 'tintoy', 'tread', 'tintoy'], more: ['big'] }],
  },
  {
    name: 'Mushroom Jungle', ground: 'ground-jungle', sea: 'sea-water', shore: '#e8c98a', sky: '#9be3d0', pic: 'mushrooms',
    props: [['tree-high', 22, 7, 0.6], ['tree-low', 18, 4.4, 0.5], ['mushrooms', 26, 1.3, 0], ['rock-b', 7, 1, 1.05]],
    eggs: [{ dino: 'pachycephalosaurus', guards: ['tintoy', 'tread', 'tintoy', 'tintoy'], more: ['tintoy', 'tintoy', 'tintoy'] }, { dino: 'spinosaurus', guards: ['tread', 'tread', 'tintoy', 'tintoy'], more: ['tread', 'tintoy', 'tread'] }, { dino: 'triceratops', guards: ['big', 'tintoy', 'tintoy'], more: ['big', 'tread'] }],
  },
  {
    name: 'Snow Island', ground: 'ground-ice', sea: 'sea-water', shore: '#ffffff', sky: '#cfeeff', pic: 'snowman',
    props: [['tree-snow', 26, 4.6, 0.7], ['snowman', 9, 2, 0.6], ['rock-a', 9, 1, 1.05]],
    eggs: [{ dino: 'plesiosaurus', guards: ['weld', 'tintoy', 'tintoy', 'tintoy'], more: ['weld', 'weld'] }, { dino: 'carnotaurus', guards: ['weld', 'tread', 'tintoy', 'tread'], more: ['tread', 'tintoy', 'tintoy', 'weld'] }, { dino: 'stegosaurus', guards: ['big', 'weld', 'weld', 'tread'], more: ['big', 'weld'] }],
  },
  {
    name: 'Volcano Island', ground: 'ground-desert', sea: 'sea-lava', shore: '#b8643a', sky: '#ffcf8a', pic: 'volcano', volcano: true,
    props: [['cactus', 24, 2.8, 0.5], ['rock-b', 14, 1.3, 1.3], ['rock-a', 9, 1, 1.05]],
    eggs: [{ dino: 'pterodactylus', guards: ['tread', 'tread', 'weld', 'tintoy'], more: ['tintoy', 'tintoy', 'tread', 'tread'] }, { dino: 'ankylosaurus', guards: ['weld', 'weld', 'tintoy', 'tintoy'], more: ['weld', 'weld', 'weld'] }, { dino: 'oviraptor', guards: ['big', 'big', 'tread', 'weld'], more: ['big', 'tintoy', 'tintoy', 'big'] }],
  },
  {
    name: 'Robot Island', ground: 'ground-base', sea: 'sea-water', shore: '#8fa3bd', sky: '#a9c4ff', pic: 'robot-boss',
    props: [['dish', 9, 3, 1.4], ['generator', 9, 1.7, 1.5], ['tank', 12, 1.9, 1.1], ['rocket-top', 7, 2, 1.2]],
    eggs: [{ dino: 'trex', guards: ['tintoy', 'weld', 'tread', 'tintoy', 'weld'], more: ['weld', 'weld', 'tread'] }, { dino: 'triceratops', guards: ['big', 'weld', 'tread', 'big'], more: ['tintoy', 'tintoy', 'tintoy', 'tintoy', 'tintoy'] }],
    boss: true,
  },
];
