// The whole game without pictures or sound: the three looks draw the same state.
// Units are tiles, y points down, positions are "feet in the middle". Fixed step, no Math.random.
import { LEVELS } from './levels.js';

export const STEP = 1 / 240;
export const T = { EMPTY: 0, SOLID: 1, ONEWAY: 2, LADDER: 4, SECRET: 6 };

export const TUNE = {
  run: 7.4, accel: 95, stop: 130, airAccel: 70, airStop: 60,
  gravUp: 49, gravDown: 72, maxFall: 19,
  jump: 17.7, djump: 15.2, cut: 0.42,
  coyote: 0.11, buffer: 0.13, climb: 5.2,
  hw: 0.32, hh: 0.94,
  stomp: 11.5, stompHeld: 16.5, spring: 27,
  inv: 1.3, hearts: 3, powerTime: 12, fastRun: 9.4, highJump: 20.8,
};

export function newGame(index, carry = {}) {
  const lv = LEVELS[index].build();
  const s = {
    index, lv, t: 0, ev: [], done: false, doneT: 0, dead: 0, falls: carry.falls || 0,
    gems: 0, gemTotal: lv.gemTotal, secrets: 0, secretTotal: lv.secretTotal, beaten: 0,
    reveal: lv.rooms.map(() => 0),
    h: hero(lv.start.x, lv.start.y, carry.hp || TUNE.hearts),
    plats: lv.plats.map((p) => ({ ...p, x: p.ax, y: p.ay, dx: 0, dy: 0, st: 0, ct: 0 })),
    foes: lv.foes.map((f, i) => foe(f, i)),
    items: lv.items.map((i) => ({ ...i, got: false })),
    springs: lv.springs.map((p) => ({ ...p, t: 9 })),
    checks: lv.checks.map((c) => ({ ...c, on: false })),
    goal: lv.goal ? { ...lv.goal } : null,
    boss: lv.boss ? boss(lv.boss) : null,
    shots: [], spawn: { ...lv.start }, nextId: 1,
  };
  return s;
}

function hero(x, y, hp) {
  return { x, y, vx: 0, vy: 0, face: 1, ground: false, ride: -1, coy: 0, buf: 0, dj: true, climb: false, noLadder: 0, drop: 0,
    hp, inv: 0, hurt: 0, shield: false, swift: 0, landT: 9, airT: 0, jumping: false, jumpT: 9, anim: 'idle', animT: 0, peak: y, dj2: 9 };
}

function foe(f, i) {
  return { ...f, id: i, ox: f.x, oy: f.y, vx: f.type === 'walker' ? -1 : 0, vy: 0, face: -1, t: (i * 0.77) % 2, dead: 0, cd: 1.2 + (i % 3) * 0.3, wind: 0, fire: 9, hop: 0,
    hw: f.type === 'flyer' ? 0.42 : 0.4, hh: f.type === 'flyer' ? 0.7 : f.type === 'walker' ? 0.8 : 1.0 };
}

function boss(b) {
  return { x: b.x, y: b.y, x0: b.x0, x1: b.x1, home: b.x, floor: b.y, vx: 0, vy: 0, face: -1, hw: 1.15, hh: 2.3, hp: 6, max: 6, st: 'sleep', t: 0, n: 0, inv: 0, shots: 0 };
}

// --- tiles ---------------------------------------------------------------
export function tile(lv, x, y) {
  if (x < 0 || x >= lv.w) return T.SOLID;
  if (y < 0 || y >= lv.h) return T.EMPTY;
  return lv.grid[y * lv.w + x];
}
const solid = (lv, x, y) => tile(lv, x, y) === T.SOLID;
const E = 1e-4;

function moveX(lv, o, dx) {
  if (!dx) return false;
  o.x += dx;
  const y0 = Math.floor(o.y - o.hh + E), y1 = Math.floor(o.y - E);
  const edge = dx > 0 ? o.x + o.hw : o.x - o.hw;
  const cx = Math.floor(dx > 0 ? edge - E : edge + E);
  for (let y = y0; y <= y1; y++) {
    if (!solid(lv, cx, y)) continue;
    o.x = dx > 0 ? cx - o.hw : cx + 1 + o.hw;
    return true;
  }
  return false;
}

function floorUnder(lv, o, prevY, through) {
  // highest thing between prevY and o.y that holds the feet up
  const x0 = Math.floor(o.x - o.hw + E), x1 = Math.floor(o.x + o.hw - E);
  for (let y = Math.max(0, Math.floor(prevY - E)); y <= Math.floor(o.y); y++) {
    for (let x = x0; x <= x1; x++) {
      const k = tile(lv, x, y);
      if (k === T.SOLID) return y;
      if (through || prevY > y + 0.02) continue;
      if (k === T.ONEWAY) return y;
      if (k === T.LADDER && tile(lv, x, y - 1) !== T.LADDER) return y;
    }
  }
  return null;
}

// --- step ----------------------------------------------------------------
// input: { dir: -1..1, up, down, jump (held), jumpPressed (this step) }
export function step(s, input) {
  const dt = STEP;
  s.t += dt;
  if (s.done) { s.doneT += dt; }
  movePlats(s, dt);
  if (s.dead > 0) {
    s.dead -= dt;
    if (s.dead <= 0) respawn(s);
  } else stepHero(s, input, dt);
  stepFoes(s, dt);
  if (s.boss) stepBoss(s, dt);
  stepShots(s, dt);
  if (s.dead <= 0) touch(s);
  s.lv.rooms.forEach((r, i) => {
    const inside = s.h.x > r.x0 - 0.1 && s.h.x < r.x1 + 0.1 && s.h.y > r.y0 && s.h.y - s.h.hh < r.y1;
    s.reveal[i] = clamp(s.reveal[i] + (inside ? dt : -dt) * 4, 0, 1);
  });
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
const emit = (s, type, x, y, more) => s.ev.push({ type, x, y, ...more });

function movePlats(s, dt) {
  for (const p of s.plats) {
    if (p.kind === 'mover') {
      const k = 0.5 - 0.5 * Math.cos(((s.t + p.off) / p.time) * Math.PI);
      const nx = p.ax + (p.bx - p.ax) * k, ny = p.ay + (p.by - p.ay) * k;
      p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny;
    } else { // crumble: 0 whole, 1 shaking, 2 gone
      p.dx = p.dy = 0;
      if (p.st) p.ct += dt;
      if (p.st === 1 && p.ct > 0.5) { p.st = 2; p.ct = 0; emit(s, 'crumble', p.x + p.w / 2, p.y, { w: p.w }); }
      if (p.st === 2 && p.ct > 2.6) { p.st = 0; p.ct = 0; }
    }
  }
}

function stepHero(s, i, dt) {
  const h = s.h, lv = s.lv, U = TUNE;
  h.hw = U.hw; h.hh = U.hh;
  for (const k of ['inv', 'hurt', 'noLadder', 'drop', 'swift', 'buf', 'coy']) h[k] = Math.max(0, h[k] - dt);
  h.landT += dt; h.jumpT += dt; h.animT += dt; h.dj2 += dt;
  let dir = s.done ? 0 : i.dir;
  if (h.hurt > 0) dir = 0;
  if (i.jumpPressed && !s.done) h.buf = U.buffer;
  if (dir) h.face = dir;

  // carried by a moving platform
  if (h.ride >= 0) {
    const p = s.plats[h.ride];
    if (p.st === 2 || h.x + h.hw < p.x || h.x - h.hw > p.x + p.w) h.ride = -1;
    else { moveX(lv, h, p.dx); h.y = p.y; }
  }

  const speed = h.swift > 0 ? U.fastRun : U.run;
  const jumpV = h.swift > 0 ? U.highJump : U.jump;

  // ladders
  const lx = Math.floor(h.x), midY = Math.floor(h.y - h.hh * 0.5);
  const onLadder = tile(lv, lx, midY) === T.LADDER || tile(lv, lx, Math.floor(h.y - 0.05)) === T.LADDER;
  const belowLadder = tile(lv, lx, Math.floor(h.y + 0.05)) === T.LADDER;
  if (!h.climb && h.noLadder <= 0 && h.hurt <= 0 && !s.done) {
    if ((i.up && onLadder) || (i.down && belowLadder && (h.ground || onLadder))) {
      h.climb = true; h.vx = h.vy = 0; h.ride = -1;
    }
  }
  if (h.climb) {
    if (h.buf > 0) { h.climb = false; h.noLadder = 0.25; h.dj = true; doJump(s, i.down ? 0 : jumpV * 0.9); if (dir) h.vx = dir * speed; }
    else if (!onLadder && !belowLadder) h.climb = false;
    else {
      h.x = toward(h.x, lx + 0.5, 6 * dt);
      const v = ((i.down ? 1 : 0) - (i.up ? 1 : 0)) * U.climb;
      if (dir && !i.up && !i.down) {
        if (moveX(lv, h, dir * 4 * dt)) { /* wall beside it */ }
        else if (Math.abs(h.x - lx - 0.5) > 0.3) { h.climb = false; h.noLadder = 0.15; }
      }
      const prev = h.y;
      h.y += v * dt;
      h.vy = v;
      if (v > 0) { const f = floorUnder(lv, h, prev, true); if (f !== null) { h.y = f; h.climb = false; h.ground = true; } }
      if (v < 0) {
        if (solid(lv, lx, Math.floor(h.y - h.hh))) h.y = prev;
        // stepped over the top
        if (tile(lv, lx, Math.floor(h.y - 0.02)) !== T.LADDER && tile(lv, lx, Math.floor(h.y + 0.12)) === T.LADDER) {
          h.y = Math.floor(h.y + 0.12); h.climb = false; h.ground = true; h.vy = 0; h.noLadder = 0.05;
        }
      }
      h.dj = true;
      if (h.climb) { h.ground = false; h.coy = 0; setAnim(h, 'climb'); return; }
    }
  }

  // run
  const want = dir * speed;
  const rate = h.ground ? (dir ? U.accel : U.stop) : (dir ? U.airAccel : U.airStop);
  const turning = dir && Math.sign(h.vx) === -dir;
  h.vx = h.hurt > 0 ? toward(h.vx, 0, 12 * dt) : toward(h.vx, want, rate * (turning ? 1.6 : 1) * dt);

  // jump
  if (h.ground) h.coy = U.coyote;
  if (h.buf > 0 && h.hurt <= 0) {
    if (h.ground && i.down && standsOnThin(s)) { h.drop = 0.18; h.buf = 0; h.ground = false; h.ride = -1; h.coy = 0; }
    else if (h.coy > 0) doJump(s, jumpV);
    else if (h.dj) { h.dj = false; h.dj2 = 0; doJump(s, U.djump, true); }
  }
  if (h.jumping && !i.jump && h.vy < 0) { h.vy *= U.cut; h.jumping = false; }
  if (h.vy >= 0) h.jumping = false;

  moveBody(s, dt);

  if (h.y - h.hh > lv.h + 0.5) { hurt(s, 0, true); return; }

  if (h.hurt > 0) setAnim(h, 'hurt');
  else if (h.ground) setAnim(h, Math.abs(h.vx) > 0.6 && dir ? 'run' : 'idle');
  else setAnim(h, h.vy < 0 ? 'jump' : 'fall');
}

function moveBody(s, dt) {
  const h = s.h, lv = s.lv, U = TUNE;
  if (moveX(lv, h, h.vx * dt)) h.vx = 0;
  const wasGround = h.ground, prev = h.y;
  if (h.ride < 0) {
    h.vy = Math.min(U.maxFall, h.vy + (h.vy < 0 ? U.gravUp : U.gravDown) * dt);
    h.y += h.vy * dt;
  } else { h.vy = 0; }

  if (h.vy < 0) {
    // bumping the head: slide around a corner when it is only just caught
    const top = Math.floor(h.y - h.hh);
    const l = Math.floor(h.x - h.hw + E), r = Math.floor(h.x + h.hw - E);
    const hitL = solid(lv, l, top), hitR = solid(lv, r, top);
    if (hitL || hitR) {
      const nudgeR = l + 1 + h.hw - h.x, nudgeL = h.x - (r - h.hw);
      if (hitL && !hitR && nudgeR < 0.3) h.x += nudgeR + E;
      else if (hitR && !hitL && nudgeL < 0.3) h.x -= nudgeL + E;
      else { h.y = top + 1 + h.hh; h.vy = 0; h.jumping = false; }
    }
  }
  h.ground = false;
  if (h.vy >= 0) {
    const f = floorUnder(lv, h, prev, h.drop > 0);
    let y = f, ride = -1;
    if (h.drop <= 0) s.plats.forEach((p, k) => {
      if (p.st === 2 || h.x + h.hw <= p.x || h.x - h.hw >= p.x + p.w) return;
      if (h.ride === k || (prev <= p.y - p.dy + 0.12 && h.y >= p.y - 0.001)) { if (y === null || p.y <= y) { y = p.y; ride = k; } }
    });
    if (y !== null) {
      const v = h.vy;
      h.y = y; h.vy = 0; h.ground = true; h.dj = true;
      if (ride >= 0 && s.plats[ride].kind === 'crumble' && s.plats[ride].st === 0) { s.plats[ride].st = 1; s.plats[ride].ct = 0; emit(s, 'shake', s.plats[ride].x + s.plats[ride].w / 2, y); }
      if (!wasGround && v > 5) { h.landT = 0; emit(s, 'land', h.x, h.y, { v }); }
    }
    h.ride = ride;
  } else h.ride = -1;
  h.airT = h.ground ? 0 : h.airT + dt;
}

function standsOnThin(s) {
  const h = s.h, y = Math.round(h.y);
  if (h.ride >= 0) return true;
  for (let x = Math.floor(h.x - h.hw + E); x <= Math.floor(h.x + h.hw - E); x++) if (tile(s.lv, x, y) === T.SOLID) return false;
  return true;
}

function doJump(s, v, second) {
  const h = s.h;
  h.vy = -v; h.buf = 0; h.coy = 0; h.ground = false; h.ride = -1; h.jumping = true; h.jumpT = 0;
  if (v) emit(s, second ? 'djump' : 'jump', h.x, h.y);
}

function setAnim(h, a) { if (h.anim !== a) { h.anim = a; h.animT = 0; } }

function hurt(s, from, pit) {
  const h = s.h;
  if (!pit && (h.inv > 0 || s.done)) return;
  if (h.shield && !pit) {
    h.shield = false; h.inv = TUNE.inv; emit(s, 'shieldbreak', h.x, h.y - 0.5);
    h.vy = -9; h.ground = false; h.climb = false; return;
  }
  h.hp--; h.inv = TUNE.inv; h.climb = false; h.ride = -1;
  emit(s, 'hurt', h.x, Math.min(h.y - 0.5, s.lv.h - 1), { pit });
  if (h.hp <= 0 || pit) { s.dead = pit ? 0.55 : 0.9; if (h.hp <= 0) { s.falls++; s.dead = 1.1; } h.vx = h.vy = 0; setAnim(h, 'hurt'); return; }
  h.hurt = 0.28; h.vx = (from || -h.face) * 7; h.vy = -10; h.ground = false; h.jumping = false; h.dj = true;
  setAnim(h, 'hurt');
}

function respawn(s) {
  const out = s.h.hp <= 0, hp = out ? TUNE.hearts : s.h.hp;
  const keep = s.h;
  s.h = hero(s.spawn.x, s.spawn.y, hp);
  s.h.inv = 1.5; s.h.face = 1; s.h.shield = keep.shield && !out;
  s.shots = [];
  for (const p of s.plats) if (p.kind === 'crumble') { p.st = 0; p.ct = 0; }
  if (out) { // beaten enemies come back, collected things stay collected
    s.foes = s.lv.foes.map((f, i) => foe(f, i));
    if (s.boss) s.boss = boss(s.lv.boss);
    for (const it of s.items) if (it.type === 'heart' || it.type === 'shield' || it.type === 'swift') it.got = false;
  }
  emit(s, 'respawn', s.h.x, s.h.y);
}

// --- enemies -------------------------------------------------------------
function stepFoes(s, dt) {
  const lv = s.lv, h = s.h;
  for (const f of s.foes) {
    if (f.dead) { f.dead += dt; continue; }
    f.t += dt; f.fire += dt;
    if (Math.abs(f.x - h.x) > 18) continue;
    if (f.type === 'walker') {
      const d = f.vx;
      const hit = moveX(lv, f, d * 2.3 * dt);
      const ahead = tile(lv, Math.floor(f.x + d * 0.45), Math.floor(f.y + 0.1));
      if (hit || (ahead !== T.SOLID && ahead !== T.ONEWAY)) { f.vx = -d; }
      f.face = f.vx;
    } else if (f.type === 'flyer') {
      const px = f.x;
      f.x = f.ox + Math.sin(f.t * (f.sp || 1.1)) * (f.rx ?? 3);
      f.y = f.oy + Math.sin(f.t * (f.sp || 1.1) * 2) * (f.ry ?? 0.9);
      if (Math.abs(f.x - px) > 1e-5) f.face = Math.sign(f.x - px);
    } else { // shooter: hops on the spot, then fires at the hero's height
      const dx = h.x - f.x, near = Math.abs(dx) < 9.5 && Math.abs(h.y - f.y) < 5;
      if (dx) f.face = Math.sign(dx);
      f.vy += 40 * dt; f.y = Math.min(f.oy, f.y + f.vy * dt);
      if (f.y >= f.oy) f.vy = 0;
      if (near || f.wind) f.cd -= dt;
      if (!f.wind && f.cd <= 0 && near) { f.wind = 1; f.cd = 0.45; }
      else if (f.wind && f.cd <= 0) {
        f.wind = 0; f.hop++; f.cd = 1.7; f.fire = 0;
        if (f.hop % 3 === 0) f.vy = -9;
        shoot(s, f.x + f.face * 0.5, f.y - 0.55, f.face * 5.6, 0, 'shot');
      }
    }
  }
}

function shoot(s, x, y, vx, vy, kind) {
  s.shots.push({ id: s.nextId++, kind, x, y, vx, vy, t: 0 });
  emit(s, kind === 'wave' ? 'wave' : 'shoot', x, y);
}

function stepShots(s, dt) {
  const h = s.h;
  s.shots = s.shots.filter((b) => {
    b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const wave = b.kind === 'wave';
    if (b.t > 5 || solid(s.lv, Math.floor(b.x), Math.floor(b.y - (wave ? 0.3 : 0)))) { emit(s, 'fizzle', b.x, b.y); return false; }
    if (s.dead > 0) return true;
    const r = wave ? 0.34 : b.kind === 'big' ? 0.32 : 0.2, cy = wave ? b.y - 0.35 : b.y;
    if (Math.abs(b.x - h.x) < r + h.hw && cy + r > h.y - h.hh && cy - r < h.y) {
      if (h.inv > 0) return true;
      hurt(s, Math.sign(b.vx)); emit(s, 'fizzle', b.x, b.y); return wave;
    }
    return true;
  });
}

function stompOrHurt(s, f, onStomp) {
  const h = s.h;
  if (Math.abs(f.x - h.x) > f.hw + h.hw || h.y < f.y - f.hh || h.y - h.hh > f.y) return;
  const fromAbove = h.vy > 0 && h.y - f.vyRel - (f.y - f.hh) < 0.45;
  if (fromAbove && !h.climb) onStomp();
  else hurt(s, Math.sign(h.x - f.x) || 1);
}

function bounce(s, held) {
  const h = s.h;
  h.vy = -(held ? TUNE.stompHeld : TUNE.stomp); h.dj = true; h.ground = false; h.ride = -1; h.jumping = false; h.jumpT = 0; h.coy = 0;
}

// --- boss ----------------------------------------------------------------
function stepBoss(s, dt) {
  const b = s.boss, h = s.h, mad = b.hp <= 3 ? 1.25 : 1;
  b.t += dt; b.inv = Math.max(0, b.inv - dt);
  const go = (st) => { b.st = st; b.t = 0; };
  const faceHero = () => { b.face = h.x < b.x ? -1 : 1; };
  if (b.st === 'sleep') { if (h.x > b.x0 + 4.5) { go('intro'); emit(s, 'roar', b.x, b.y - 1.5); } return; }
  if (b.st === 'intro') { faceHero(); if (b.t > 1.5) go('idle'); return; }
  if (b.st === 'dying') {
    if (Math.floor(b.t * 6) !== Math.floor((b.t - dt) * 6) && b.t < 2) emit(s, 'burst', b.x + Math.sin(b.t * 31) * 1.2, b.y - 1 + Math.cos(b.t * 23) * 0.9);
    if (b.t > 2.2) { go('gone'); s.done = true; emit(s, 'bossdie', b.x, b.y - 1); }
    return;
  }
  if (b.st === 'gone') return;
  if (b.st === 'idle') {
    faceHero(); b.x = clamp(b.x + b.face * 1.6 * dt, b.x0 + b.hw, b.x1 - b.hw);
    if (b.t > 0.9 / mad) { b.move = ['charge', 'leap', 'volley'][b.n++ % 3]; go('wind'); emit(s, 'warn', b.x, b.y - b.hh); }
  } else if (b.st === 'wind') {
    if (b.t < 0.2) faceHero();
    if (b.t > 0.65 / mad) {
      if (b.move === 'leap') { b.vy = -17; b.vx = clamp(h.x - b.x, -9, 9) / 0.85; emit(s, 'bossjump', b.x, b.y); }
      if (b.move === 'volley') b.shots = 0;
      go(b.move);
    }
  } else if (b.st === 'charge') {
    b.x += b.face * 9.5 * mad * dt;
    if (b.x < b.x0 + b.hw || b.x > b.x1 - b.hw) { b.x = clamp(b.x, b.x0 + b.hw, b.x1 - b.hw); emit(s, 'slam', b.x + b.face, b.y - 1); go('tired'); }
  } else if (b.st === 'leap') {
    b.vy += 40 * dt; b.y += b.vy * dt; b.x = clamp(b.x + b.vx * dt, b.x0 + b.hw, b.x1 - b.hw);
    if (b.y >= b.floor) {
      b.y = b.floor; b.vy = 0; emit(s, 'slam', b.x, b.y);
      shoot(s, b.x - 1.2, b.y, -6.5, 0, 'wave'); shoot(s, b.x + 1.2, b.y, 6.5, 0, 'wave'); go('tired');
    }
  } else if (b.st === 'volley') {
    faceHero();
    if (b.t > b.shots * (0.62 / mad) + 0.1 && b.shots < 3) { shoot(s, b.x + b.face * 1.3, b.y - (b.shots === 1 ? 1.65 : 0.5), b.face * 7, 0, 'big'); b.shots++; b.shotT = b.t; }
    if (b.t > 2.1 / mad) go('tired');
  } else if (b.st === 'tired') { if (b.t > 1.3 / mad) go('idle'); }
  else if (b.st === 'hit') { if (b.t > 0.55) go('idle'); }
}

// --- things the hero touches ---------------------------------------------
function touch(s) {
  const h = s.h, lv = s.lv;
  const near = (o, rx, ry) => Math.abs(o.x - h.x) < rx + h.hw && Math.abs(o.y - (h.y - h.hh / 2)) < ry + h.hh / 2;

  for (const it of s.items) {
    if (it.got || !near(it, 0.38, 0.38)) continue;
    if (it.type === 'heart' && h.hp >= TUNE.hearts) continue;
    it.got = true;
    if (it.type === 'gem') { s.gems++; emit(s, 'coin', it.x, it.y); }
    else if (it.type === 'chest') { s.secrets++; s.gems += 5; emit(s, 'secret', it.x, it.y); }
    else if (it.type === 'heart') { h.hp++; emit(s, 'heart', it.x, it.y); }
    else if (it.type === 'swift') { h.swift = TUNE.powerTime; emit(s, 'power', it.x, it.y, { what: 'swift' }); }
    else if (it.type === 'shield') { h.shield = true; emit(s, 'power', it.x, it.y, { what: 'shield' }); }
  }
  for (const c of s.checks) {
    if (c.on || Math.abs(c.x - h.x) > 0.8 || h.y > c.y + 0.5 || h.y < c.y - 4) continue;
    c.on = true; s.spawn = { x: c.x, y: c.y }; emit(s, 'checkpoint', c.x, c.y);
    if (h.hp < TUNE.hearts) { h.hp++; emit(s, 'heart', h.x, h.y - 1); }
  }
  for (const p of s.springs) {
    p.t += STEP;
    if (h.vy >= 0 && Math.abs(p.x - h.x) < 0.5 + h.hw * 0.7 && h.y > p.y - 0.6 && h.y <= p.y + 0.05 && p.t > 0.12) {
      p.t = 0; h.vy = -(p.v || TUNE.spring); h.ground = false; h.ride = -1; h.jumping = false; h.dj = true; h.coy = 0; h.climb = false; h.jumpT = 0; h.y = Math.min(h.y, p.y - 0.6);
      emit(s, 'spring', p.x, p.y);
    }
  }
  if (s.dead <= 0) for (const p of lv.spikes) {
    if (h.y > p.y - 0.42 && h.y - h.hh < p.y && h.x + h.hw * 0.6 > p.x + 0.08 && h.x - h.hw * 0.6 < p.x + p.w - 0.08) {
      if (h.inv <= 0) hurt(s, 0);
      else if (h.vy >= 0) { h.vy = -10; h.ground = false; h.ride = -1; h.dj = true; }
      break;
    }
  }
  if (s.dead > 0) return;
  const held = s.held;
  for (const f of s.foes) {
    if (f.dead) continue;
    f.vyRel = Math.max(0, h.vy * STEP);
    stompOrHurt(s, f, () => { f.dead = STEP; s.beaten++; bounce(s, held); emit(s, 'stomp', f.x, f.y - f.hh / 2, { foe: f.type }); });
    if (s.dead > 0) return;
  }
  const b = s.boss;
  if (b && !['sleep', 'dying', 'gone'].includes(b.st)) {
    b.vyRel = Math.max(0, h.vy * STEP);
    if (b.inv > 0) { /* it has just been hit: a moment of peace */ }
    else stompOrHurt(s, b, () => {
      b.hp--; b.inv = 1.1; bounce(s, held); h.vx = (Math.sign(h.x - b.x) || 1) * 7; h.inv = Math.max(h.inv, 0.7);
      emit(s, 'bosshit', b.x, b.y - b.hh);
      b.y = b.floor; b.vy = 0;
      if (b.hp <= 0) { b.st = 'dying'; b.t = 0; s.shots = []; } else { b.st = 'hit'; b.t = 0; }
    });
  }
  if (s.goal && !s.done && Math.abs(s.goal.x - h.x) < 0.9 && Math.abs(s.goal.y - h.y) < 2.2) { s.done = true; emit(s, 'goal', s.goal.x, s.goal.y - 1); }
}
