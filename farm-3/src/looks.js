// What each look calls things. Prices and growing times are the same in all three.
export const CROPS = [
  { cost: 5, sell: 11, days: 1.1 },
  { cost: 10, sell: 24, days: 1.8 },
  { cost: 18, sell: 45, days: 2.6 },
];

const lines = {
  a: ['Good to see you out in the sun! The soil smells lovely today.', 'Water a seed once a day and it will do the rest. Plants are kind like that.', 'I left the gate open for you. Walk right in and dig wherever you like.', 'There is no hurry here. Even the clock takes long breaks.'],
  b: ['Ah, hello, neighbour. I was just listening to the birds.', 'The well never runs dry. My grandmother said it is a very polite well.', 'If your watering can is empty, the pond will do too. The fish do not mind.', 'When you are tired, go home and sleep. The crops keep growing while you dream.'],
  c: ['Hi hi! Did you see the hens? One of them winked at me!', 'The cow is my best friend. Do not tell the cat.', 'I am going to count every flower in the village. I am at eleven.', 'Your farm looks so cosy when the windows light up at night.'],
};

export const LOOKS = {
  meadow: {
    label: 'Sunny Meadow', blurb: 'Pixel art, a green summer and a guitar',
    crops: ['Carrot', 'Tomato', 'Corn'], villagers: [['Rosie', lines.a], ['Old Barnaby', lines.b], ['Nan Tilly', lines.c]],
    greeting: 'Welcome! Fresh seeds and fair prices.', shop: 'Village Shop', view: '2d', font: 'fonts/font.otf',
    border: { panel: [14, 26], button: [16, 14] },
  },
  storybook: {
    label: 'Autumn Storybook', blurb: 'Painted pictures, golden autumn and a piano',
    crops: ['Cabbage', 'Sunflower', 'Pumpkin'], villagers: [['Flora', lines.a], ['Mr. Quill', lines.b], ['Hattie', lines.c]],
    greeting: 'Come in, come in! Something smells good, doesn\'t it?', shop: 'Bakery and Seed Shop', view: '2d', font: 'fonts/font.otf',
    border: { panel: [13, 24], button: [22, 16] },
  },
  blossom: {
    label: 'Blossom Village', blurb: '3D toy village under the cherry trees',
    crops: ['Radish', 'Strawberry', 'Eggplant'], villagers: [['Granny Ume', lines.a], ['Sora', lines.b], ['Mika', lines.c]],
    greeting: 'Welcome! The petals followed you in again.', shop: 'Noren Shop', view: '3d', font: 'fonts/font.ttf',
    border: { panel: [11, 18], button: [14, 12] },
  },
};
export const ORDER = ['meadow', 'storybook', 'blossom'];
export const base = (look) => `public/assets/options/${look}/`;
