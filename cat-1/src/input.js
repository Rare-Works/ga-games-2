// Keys, mouse and touch in one: move() gives a direction, and action() is called for the one big button.
const KEYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const ACTION = new Set(['Space', 'KeyE', 'KeyX']);

export class Input {
  constructor(area, stick, { action, pause, playing, aim }) {
    this.held = new Set();
    this.drag = null;
    this.stick = stick; this.aim = aim;
    addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return pause();
      if (!playing()) return;
      if (KEYS[e.code]) { this.held.add(e.code); e.preventDefault(); }
      if (ACTION.has(e.code)) { e.preventDefault(); if (!e.repeat) action(); }
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.release());
    area.addEventListener('contextmenu', (e) => e.preventDefault());
    area.addEventListener('pointerdown', (e) => {
      if (!playing()) return;
      e.preventDefault();
      if (e.button === 2 || this.drag) return action();
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, nx: e.clientX, ny: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse', moved: false };
      try { area.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    });
    area.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      d.nx = e.clientX; d.ny = e.clientY;
      if (Math.hypot(d.nx - d.x, d.ny - d.y) > 14) d.moved = true;
    });
    const up = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      this.stick.hidden = true;
      if (e.type === 'pointerup' && !d.moved && performance.now() - d.t < 260 && playing()) action();
    };
    area.addEventListener('pointerup', up);
    area.addEventListener('pointercancel', up);
  }

  release() { this.held.clear(); this.drag = null; this.stick.hidden = true; }

  /** Direction on the floor, at most 1 long. */
  move() {
    let x = 0, z = 0;
    for (const k of this.held) { x += KEYS[k][0]; z += KEYS[k][1]; }
    const d = this.drag;
    if (!x && !z && d) {
      if (d.touch) {
        const dx = d.nx - d.x, dy = d.ny - d.y, len = Math.hypot(dx, dy);
        this.stick.hidden = !d.moved;
        const k = Math.min(1, 46 / (len || 1));
        this.stick.style.transform = `translate(${d.x}px, ${d.y}px)`;
        this.stick.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        if (len > 14) { const s = Math.min(1, len / 46) / len; x = dx * s; z = dy * s; }
      } else if (performance.now() - d.t > 130 || d.moved) [x, z] = this.aim(d.nx, d.ny);
    }
    const l = Math.hypot(x, z);
    return l > 1 ? [x / l, z / l] : [x, z];
  }
}
