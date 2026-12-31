// Disc flight: lift, drag, pitching moment and gyroscopic precession, integrated in SI units.
// A spinning disc is a gyroscope. When the air pushes its nose up or down it does not pitch,
// it rolls sideways instead. That one effect gives the turn at high speed and the fade at low speed.
// World axes: x right, y up, -z forward from the tee.

const RHO = 1.225, G = 9.81;
export const DT = 1 / 240;

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// Speed / glide / turn / fade are the four numbers printed on real golf discs.
export const DISCS = [
  { id: 'toast',   type: 'driver',  name: 'Turbo Toast',    color: 0xff7a2f, rim: 0xffb03a, nums: [11, 6, -3, 1], tip: 'Easy distance. Drifts right, then glides back.' },
  { id: 'waffle',  type: 'driver',  name: 'Big Waffle',     color: 0xffc928, rim: 0xe98a15, nums: [12, 5, -1, 3], tip: 'The longest. Needs power, finishes left.' },
  { id: 'pretzel', type: 'driver',  name: 'Grumpy Pretzel', color: 0xb5562e, rim: 0x7d3519, nums: [12, 4, 0, 4], tip: 'Hooks hard left. Shrugs off wind.' },
  { id: 'noodle',  type: 'fairway', name: 'Happy Noodle',   color: 0x35c3f0, rim: 0x1c86d1, nums: [7, 6, -3, 1], tip: 'Floats a long way. Friendly to slow arms.' },
  { id: 'taco',    type: 'fairway', name: 'Zippy Taco',     color: 0x3fd47a, rim: 0x1b9a58, nums: [7, 5, -1, 2], tip: 'Mostly straight with a gentle left finish.' },
  { id: 'bagel',   type: 'fairway', name: 'Stubborn Bagel', color: 0x8f6bea, rim: 0x5d3bb8, nums: [8, 4, 0, 4], tip: 'Always bends left. Good round corners.' },
  { id: 'melon',   type: 'midrange',name: 'Mellow Melon',   color: 0xff6f9c, rim: 0x37b86b, nums: [5, 5, -2, 1], tip: 'Slow and floaty. Leans right.' },
  { id: 'biscuit', type: 'midrange',name: 'Honest Biscuit', color: 0xf3b562, rim: 0xc47c2c, nums: [5, 4, -1, 1], tip: 'Goes where you point it. Start here!' },
  { id: 'pickle',  type: 'midrange',name: 'Tough Pickle',   color: 0x7fbf3b, rim: 0x4d8a1d, nums: [4, 3, 0, 3], tip: 'Dives left at the end. Good in wind.' },
  { id: 'pancake', type: 'putter',  name: 'Soft Pancake',   color: 0xfff0c9, rim: 0xe9b04a, nums: [2, 4, -1, 0], tip: 'Floaty and dead straight for short putts.' },
  { id: 'muffin',  type: 'putter',  name: 'Lucky Muffin',   color: 0xff5a52, rim: 0xffffff, nums: [2, 3, 0, 1], tip: 'Your trusty putter. Straight, then drops.' },
  { id: 'cookie',  type: 'putter',  name: 'Brick Cookie',   color: 0xa9713f, rim: 0x5e3a1c, nums: [3, 2, 0, 3], tip: 'Drops fast with a left hook. For short shots.' },
];
export const TYPES = [
  { id: 'driver', name: 'Driver', blurb: 'Fast and far' },
  { id: 'fairway', name: 'Fairway driver', blurb: 'Far, easier to steer' },
  { id: 'midrange', name: 'Midrange', blurb: 'Slower and straight' },
  { id: 'putter', name: 'Putter', blurb: 'Short throws and putts' },
];

// Base pitching moments, fitted by test/fit.mjs so each disc flies the way its numbers say.
const CM0 = {toast:-0.00312, waffle:-0.00249, pretzel:-0.00226, noodle:-0.00497, taco:-0.00446, bagel:-0.0032, melon:-0.00586, biscuit:-0.00551, pickle:-0.005, pancake:-0.00602, muffin:-0.00536, cookie:-0.00524};

for (const d of DISCS) {
  const [speed, glide, turn, fade] = d.nums;
  const thin = (speed - 2) / 10;                 // 0 putter .. 1 driver
  d.mass = 0.174;
  d.diam = 0.217 - 0.005 * thin;
  d.thick = 0.021 - 0.006 * thin;                // looks only
  d.area = Math.PI * d.diam * d.diam / 4;
  d.I = d.mass * (d.diam / 2) ** 2 * (0.62 + 0.09 * thin);   // wide rims hold weight further out
  d.vmax = 20.5 + 6.5 * thin;                    // release speed at full power, m/s
  d.CL0 = 0.075 + 0.021 * glide;
  d.CLA = 2.15 + 0.06 * glide;
  d.CD0 = 0.088 - 0.036 * thin;
  d.CDA = 1.75 - 0.25 * thin;
  // Pitching moment: slightly nose-down in flat fast flight (turn), nose-up once it slows and sinks (fade).
  d.CM0 = CM0[d.id];
  d.CMA = 0.075 + 0.032 * fade - 0.004 * turn;
}
export const discById = id => DISCS.find(d => d.id === id);

// aim: yaw in radians (0 = -z, + = right). pitch: launch angle. nose: extra nose angle over the flight line.
// tilt: + leans the disc right (anhyzer for a right-hand backhand), - leans it left (hyzer).
// spin: +1 clockwise from above (right-hand backhand), -1 for the mirror throw.
export function launch(disc, pos, { aim, pitch, tilt, power, spin = 1 }) {
  const speed = disc.vmax * (0.22 + 0.78 * power);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), ca = Math.cos(aim), sa = Math.sin(aim);
  const f = [sa * cp, sp, -ca * cp], r = [ca, 0, sa];
  const u = [-sa * sp, cp, ca * sp];
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const n = [u[0] * ct + r[0] * st, u[1] * ct + r[1] * st, u[2] * ct + r[2] * st];
  return {
    p: [...pos], v: [f[0] * speed, f[1] * speed, f[2] * speed], n,
    w: 40 + speed * 3.4,           // rad/s, real throws spin at roughly 100 to 130
    s: spin, t: 0, angle: 0, disc,
  };
}

export function airStep(st, wind, dt = DT) {
  const d = st.disc, { p, v, n } = st;
  const ax = v[0] - wind[0], ay = v[1] - wind[1], az = v[2] - wind[2];
  const V2 = ax * ax + ay * ay + az * az, V = Math.sqrt(V2) || 1e-6;
  const hx = ax / V, hy = ay / V, hz = az / V;
  const nd = n[0] * hx + n[1] * hy + n[2] * hz;
  const alpha = Math.asin(clamp(-nd, -1, 1));
  const q = 0.5 * RHO * V2 * d.area;
  // Lift grows with angle until the disc stalls.
  const stall = Math.abs(alpha) < 0.5 ? 1 : Math.max(0, 1 - (Math.abs(alpha) - 0.5) * 1.3);
  const CL = (d.CL0 + d.CLA * clamp(alpha, -0.5, 0.5)) * stall;
  const CD = d.CD0 + d.CDA * Math.min((alpha + 0.07) ** 2, 0.6);
  let lx = n[0] - nd * hx, ly = n[1] - nd * hy, lz = n[2] - nd * hz;
  const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;
  const L = q * CL / d.mass, D = q * CD / d.mass;
  v[0] += (lx * L - hx * D) * dt;
  v[1] += (ly * L - hy * D - G) * dt;
  v[2] += (lz * L - hz * D) * dt;
  // Gyroscopic precession: torque about the disc's right-hand axis swings the spin axis sideways.
  const M = q * d.diam * (d.CM0 + d.CMA * clamp(alpha, -0.6, 0.6));
  let rx = hy * n[2] - hz * n[1], ry = hz * n[0] - hx * n[2], rz = hx * n[1] - hy * n[0];
  const rl = Math.hypot(rx, ry, rz) || 1;
  const k = -st.s * M / (d.I * Math.max(st.w, 15)) * dt / rl;
  n[0] += rx * k; n[1] += ry * k; n[2] += rz * k;
  const nl = Math.hypot(n[0], n[1], n[2]); n[0] /= nl; n[1] /= nl; n[2] /= nl;
  st.w *= 1 - 0.05 * dt;
  p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
  st.t += dt; st.angle -= st.s * st.w * dt;
}

// ---------- basket (metres, scaled a little over real size so it is kind to beginners) ----------
export const BASKET = { rim: 1.0, cageBottom: 0.7, cageR: 0.5, chainTop: 1.66, bandTop: 1.93, bandR: 0.48, chainR: 0.44, poleR: 0.05, scale: 1.1 };

// One full step including everything a disc can hit. env: {ground, normal, wind, trees, ponds, basket, bounds}
// Returns an event string or null: 'chains' 'metal' 'trunk' 'leaves' 'ground' 'splash' 'out' 'rest'
export function step(st, env, dt = DT) {
  const { p, v, n } = st;
  if (st.caught) {
    // Chains have taken the speed out: settle into the cage.
    const b = env.basket;
    v[0] += ((b.x + st.cx - p[0]) * 40 - v[0] * 9) * dt; v[2] += ((b.z + st.cz - p[2]) * 40 - v[2] * 9) * dt;
    v[1] -= G * 0.7 * dt; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; st.t += dt;
    n[0] *= 1 - 5 * dt; n[2] *= 1 - 5 * dt; const l = Math.hypot(...n); n[0] /= l; n[1] /= l; n[2] /= l;
    const floor = b.y + BASKET.cageBottom + 0.06;
    if (p[1] <= floor) { p[1] = floor; return 'holed'; }
    return null;
  }
  const g = env.ground(p[0], p[2]);
  if (st.sliding) {
    const sp = Math.hypot(v[0], v[2]), N = env.normal(p[0], p[2]);
    const dec = 10 * dt;
    if (sp <= dec + 0.05) { v[0] = v[1] = v[2] = 0; return 'rest'; }
    v[0] += N[0] * G * 0.5 * dt - v[0] / sp * dec; v[2] += N[2] * G * 0.5 * dt - v[2] / sp * dec;
    p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = env.ground(p[0], p[2]) + 0.03;
    for (let i = 0; i < 3; i++) n[i] += (N[i] - n[i]) * Math.min(1, 9 * dt);
    st.w *= 1 - 4 * dt; st.angle -= st.s * st.w * dt * 0.4; st.t += dt;
  } else {
    airStep(st, env.wind, dt);
  }
  // water
  for (const w of env.ponds) {
    const dx = (p[0] - w.x) / w.rx, dz = (p[2] - w.z) / w.rz;
    if (dx * dx + dz * dz < 1 && p[1] < w.y + 0.03) { p[1] = w.y; return 'splash'; }
  }
  if (p[0] < env.bounds.x0 || p[0] > env.bounds.x1 || p[2] < env.bounds.z0 || p[2] > env.bounds.z1) return 'out';
  // basket
  const b = env.basket;
  if (b) {
    const dx = p[0] - b.x, dz = p[2] - b.z, r = Math.hypot(dx, dz), y = p[1] - b.y;
    if (r < 1.2 && y > 0 && y < BASKET.bandTop + 0.1) {
      const sp = Math.hypot(v[0], v[2]), rad = 0.106;
      const inward = -(v[0] * dx + v[2] * dz) / (r * sp || 1);
      if (y > BASKET.rim && y < BASKET.chainTop && r < BASKET.chainR && !st.spat) {
        // Off-centre distance of the flight line decides whether the chains can hold it.
        const off = Math.abs(v[0] * dz - v[2] * dx) / (sp || 1) / BASKET.chainR;
        if (sp * (0.55 + 0.75 * off) < 13.5) {
          st.caught = true; st.cx = dx * 0.45; st.cz = dz * 0.45; v[0] *= 0.12; v[1] *= 0.12; v[2] *= 0.12;
        } else { st.spat = true; v[0] *= 0.3; v[1] = -0.5; v[2] *= 0.3; n[0] += 0.4; norm(n); }
        return 'chains';
      }
      const hitsCage = y > BASKET.cageBottom - 0.05 && y <= BASKET.rim && r < BASKET.cageR + rad;
      const hitsBand = y >= BASKET.chainTop && y < BASKET.bandTop && r < BASKET.bandR + rad;
      const hitsPole = y <= BASKET.cageBottom && r < BASKET.poleR + rad;
      if (hitsBand && y > BASKET.bandTop - 0.05 && v[1] < 0 && r < BASKET.bandR) { v[1] *= -0.3; v[0] += 0.6; return 'metal'; }
      if ((hitsCage || hitsBand || hitsPole) && inward > 0) {
        if (hitsCage && y > BASKET.rim - 0.07 && sp < 9) { v[1] = Math.max(v[1], 1.1); return 'metal'; } // lips over the rim
        bounce(v, dx / r, dz / r, 0.3); st.w *= 0.5; n[0] += dx / r * 0.3; n[2] += dz / r * 0.3; norm(n);
        return 'metal';
      }
    }
  }
  // trees
  const near = env.near ? env.near(p[0], p[2]) : env.trees;
  for (const t of near) {
    const dx = p[0] - t.x, dz = p[2] - t.z, r = Math.hypot(dx, dz), y = p[1] - t.y;
    if (y < t.trunkTop && r < t.trunkR + 0.1) {
      if (v[0] * dx + v[2] * dz < 0) {
        bounce(v, dx / r, dz / r, 0.35); v[1] *= 0.5; st.w *= 0.4; n[0] += dx / r * 0.5; n[2] += dz / r * 0.5; norm(n);
        return 'trunk';
      }
    } else if (y > t.crownLow && y < t.h) {
      const ey = (y - t.crownMid) / t.crownH, er = r / t.crownR;
      if (ey * ey + er * er < 1) {
        const k = 1 - 7 * dt; v[0] *= k; v[1] *= k; v[2] *= k; st.w *= 1 - 2 * dt;
        n[0] += dx / (r || 1) * 0.6 * dt; n[2] += dz / (r || 1) * 0.6 * dt; norm(n);
        if (st.inTree !== t) { st.inTree = t; return 'leaves'; }
      }
    }
  }
  // ground
  if (!st.sliding && p[1] <= g + 0.03) {
    const N = env.normal(p[0], p[2]), vn = v[0] * N[0] + v[1] * N[1] + v[2] * N[2];
    p[1] = g + 0.03;
    if (vn < 0) {
      const flat = n[0] * N[0] + n[1] * N[1] + n[2] * N[2];
      const rest = flat > 0.93 ? 0.24 : 0.16;      // flat discs skip, tilted ones dig in
      for (let i = 0; i < 3; i++) v[i] -= (1 + rest) * vn * N[i];
      const keep = flat > 0.93 ? 0.6 : 0.42;
      v[0] *= keep; v[2] *= keep; st.w *= 0.55;
      for (let i = 0; i < 3; i++) n[i] += (N[i] - n[i]) * 0.6; norm(n);
      if (-vn * rest < 0.9) st.sliding = true;
      return 'ground';
    }
  }
  if (st.t > 30) return 'rest';
  return null;
}
function norm(n) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
function bounce(v, nx, nz, e) {
  const d = v[0] * nx + v[2] * nz;
  v[0] = (v[0] - (1 + e) * d * nx) * 0.6; v[2] = (v[2] - (1 + e) * d * nz) * 0.6;
}

// Fly a copy until it first touches something. Used by the flight helper and the caddie.
export function predict(disc, pos, thr, env, every = 6, dt = DT) {
  const st = launch(disc, pos, thr), pts = [[...st.p]];
  let ev = null, i = 0;
  while (i++ < 4000) {
    ev = step(st, env, dt);
    if (i % every === 0) pts.push([...st.p]);
    if (ev && ev !== 'leaves') break;
  }
  pts.push([...st.p]);
  return { pts, end: [...st.p], event: ev, t: st.t };
}
