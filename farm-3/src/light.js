// Colour of the daylight for a time in minutes since midnight.
const keys = [
  [360, 255, 206, 176], [450, 255, 238, 214], [600, 255, 255, 250], [900, 255, 253, 240], [1020, 255, 232, 190],
  [1110, 255, 196, 142], [1180, 226, 150, 150], [1260, 128, 122, 186], [1350, 92, 98, 170], [1440, 84, 92, 164],
];
export function ambient(t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k);
}
// 0 by day, 1 when it is dark: how strongly windows and lamps glow.
export const glow = (t) => Math.min(1, Math.max(0, (t - 1080) / 130));
