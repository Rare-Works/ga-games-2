// The six grannies: who they are, what they drive and what their trick does.
const SILVER = 0xdfe3ec, LILAC = 0xcbb7ee, SNOW = 0xffffff, STEEL = 0xb4c4dc, ROSE = 0xffc4dc, PEARL = 0xf1ead8;
const DEEP = { '0,2': 0xa0643c }, WARM = { '0,2': 0xd99a66 };

export const GRANNIES = [
  { id: 'dot', name: 'Dizzy Dot', file: 'granny-dot', tints: { '15,1': SNOW }, cart: 0xb48cf2, accent: 0xffd23f, mascot: ['display-flowers', 0.62],
    trick: 'Basket Twirl', text: 'Spins and bonks everyone close by', color: '#8f63dd',
    lines: ['Coming through, dearie!', 'I had a coupon for this!', 'Out of my aisle!', 'Whee-hee-hee!'] },
  { id: 'olga', name: 'Olga Knitwell', file: 'granny-olga', tints: { '3,1': LILAC }, cart: 0x3fc1a5, accent: 0xff7f6b, mascot: ['yarn', 0.6],
    trick: 'Yarn Tangle', text: 'Wraps up the three grannies ahead', color: '#1f9c83',
    lines: ['Knit one, pass two!', 'I made you a scarf!', 'Purl power!', 'Sit still, I am winning.'] },
  { id: 'pep', name: 'Peppy Pearl', file: 'granny-pep', tints: { '6,14': ROSE, ...WARM }, cart: 0xff6f7d, accent: 0xffffff, mascot: ['food-cupcake', 0.7],
    trick: 'Pep Rally', text: 'One long, loud burst of speed', color: '#e8455a',
    lines: ['Gimme a G! G is for GO!', 'Go me! Go me!', 'Still got it!', 'Captain of the squad since 1961!'] },
  { id: 'babs', name: 'Captain Babs', file: 'granny-babs', tints: { '2,3': STEEL, ...DEEP }, cart: 0x4f8df0, accent: 0xffd23f, mascot: ['toy-duck', 0.6],
    trick: 'Take-off', text: 'Flies over everything', color: '#2d6ad6',
    lines: ['Seat belts on, ladies!', 'This is your captain passing.', 'Please mind the banana.', 'Expect some turbulence!'] },
  { id: 'edna', name: 'Edna Gouda', file: 'granny-edna', tints: { '3,1': SILVER, '9,13': 0xf3c6a0 }, cart: 0xffc53d, accent: 0xff8a3d, mascot: ['food-cheese', 0.3],
    trick: 'Cheese Stampede', text: 'Rolls five big cheeses up the aisle', color: '#d98a00',
    lines: ['Say cheese!', 'You cheddar move!', 'Make way for the Gouda!', 'Aged to perfection!'] },
  { id: 'wilma', name: 'Wild Wilma', file: 'granny-wilma', tints: { '4,12': PEARL }, cart: 0x7ccb52, accent: 0xff5d5d, mascot: ['toy-bunny', 0.75],
    trick: 'Long Hook', text: 'Hooks the cart ahead and swings past it', color: '#4f9a2b',
    lines: ['Come here, you!', 'I herd you were slow!', 'Yee-haw, I need oat milk!', 'Follow me, ladies!'] },
];

export const FOODS = {
  soda: { model: 'food-soda', size: 1.25, label: 'Whoosh!' },
  banana: { model: 'food-banana', size: 0.9, label: 'Slippy!' },
  baguette: { model: 'food-baguette', size: 0.62, label: 'Poke!' },
  watermelon: { model: 'food-watermelon', size: 1.15, label: 'Roll!' },
  pie: { model: 'food-pie', size: 0.34, label: 'Splat!' },
  donut: { model: 'food-donut', size: 0.52, label: 'Bouncy!' },
};
export const FOOD_IDS = Object.keys(FOODS);

export const LEVELS = [
  { id: 'easy', name: 'Sunday Stroll', text: 'Slow and helpful', speed: 16.5, rival: 0.93, clever: 0.25, assist: 1 },
  { id: 'normal', name: 'Big Sale', text: 'Just right', speed: 20, rival: 0.985, clever: 0.5, assist: 0.35 },
  { id: 'fast', name: 'Closing Time', text: 'Fast and pushy', speed: 23, rival: 1.01, clever: 0.8, assist: 0.12 },
];
