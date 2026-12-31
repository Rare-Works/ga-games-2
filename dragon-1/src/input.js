// Steering from touch, mouse or keys: x is right, y is up, both -1 to 1.
const keys = new Set();
const MOVE = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
export const pointer = { id: null, x: 0, y: 0 };

export function listen(view) {
  addEventListener('keydown', (e) => { if (MOVE[e.code]) { keys.add(MOVE[e.code]); e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(MOVE[e.code]));
  view.addEventListener('pointerdown', (e) => { pointer.id = e.pointerId; pointer.x = e.clientX; pointer.y = e.clientY; });
  addEventListener('pointermove', (e) => { if (e.pointerId === pointer.id) { pointer.x = e.clientX; pointer.y = e.clientY; } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerId === pointer.id) pointer.id = null; });
  addEventListener('blur', letGo);
  addEventListener('contextmenu', (e) => e.preventDefault());
}
export function letGo() { keys.clear(); pointer.id = null; }

const soft = (v) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - .08) / .92);
export function steer() {
  let x = keys.has('r') - keys.has('l'), y = keys.has('u') - keys.has('d');
  if (pointer.id !== null) {
    const reach = Math.min(innerWidth, innerHeight) * .34;
    x = soft((pointer.x - innerWidth / 2) / reach);
    y = soft((innerHeight * .5 - pointer.y) / reach);
  }
  return { x, y };
}
