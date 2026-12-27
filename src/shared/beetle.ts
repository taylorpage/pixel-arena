// The horned beetle. It shakes, then charges in a straight line. Block it from the front, or let it hit a wall,
// and it is stunned. Until then its shell stops most damage.
import { DIRS, HH, HW, RULES, breakGuard, damage, faceOf, move, sees, type Face, type Player } from './rules.js';

// Times are in ticks, distances in pixels.
export const BEETLE = {
  hw: 7, hh: 6,         // half its size
  walk: 0.55,
  sight: 120,           // it ignores players further away, or behind a wall
  chargeFrom: 110,      // close enough to start a charge
  firstWait: 50,        // from seeing a player to the first charge
  telegraph: 38,        // shaking before a charge
  lock: 10,             // its aim is fixed for this last part of the shaking
  charge: 3.1, chargeTicks: 40,
  stunBlock: 70, stunWall: 45, rest: 32,
  shell: 0.4,           // share of damage that gets through unless it is stunned
  xp: 4,                // times its level. Every level then takes about 25 beetles of your own level
  heal: 0.25,           // share of the player's full health that beating it gives back
};

export type Beetle = {
  x: number; y: number; vx: number; vy: number; face: Face;
  level: number; hp: number; max: number; atk: number; def: number;
  mode: 'walk' | 'ready' | 'charge' | 'stun' | 'rest'; t: number; dx: number; dy: number; flash: number;
};
export type BeetleEvent = { type: 'ready' | 'charge' | 'wall' | 'block' | 'break' | 'hurt'; n?: number };

export function beetle(x: number, y: number, level: number): Beetle {
  const hp = 40 + 12 * (level - 1);
  return {
    x, y, vx: 0, vy: 0, face: 'down', level, hp, max: hp, atk: 7 + 3 * (level - 1), def: 2 * (level - 1),
    mode: 'walk', t: BEETLE.firstWait, dx: 0, dy: 1, flash: 0,
  };
}

// One tick of one beetle, which may hit the player.
export function stepBeetle(b: Beetle, p: Player, map: readonly string[], tick: number, random: () => number): BeetleEvent | null {
  const B = BEETLE, go = (dx: number, dy: number) => move(b, dx, dy, map, B.hw, B.hh);
  if (b.hp <= 0) return null;
  if (b.flash) b.flash--;
  if (b.vx || b.vy) {
    go(b.vx, b.vy);
    b.vx *= 0.82; b.vy *= 0.82;
    if (Math.abs(b.vx) + Math.abs(b.vy) < 0.1) b.vx = b.vy = 0;
  }
  const x = p.x - b.x, y = p.y - b.y, d = Math.hypot(x, y) || 1;

  if (b.mode === 'walk') {
    if (d > B.sight || !sees(map, b, p)) return null;
    if (b.t) b.t--;
    b.face = faceOf(x, y);
    if (d > 26) {
      const side = Math.sin(tick / 40) * 0.5; // it weaves a little
      go((x / d - (y / d) * side) * B.walk, (y / d + (x / d) * side) * B.walk);
    }
    if (!b.t && d < B.chargeFrom) { b.mode = 'ready'; b.t = B.telegraph; return { type: 'ready' }; }
    return null;
  }

  if (b.t) b.t--;
  if (b.mode === 'ready') {
    if (b.t > B.lock) { b.dx = x / d; b.dy = y / d; b.face = faceOf(x, y); }
    if (!b.t) { b.mode = 'charge'; b.t = B.chargeTicks; return { type: 'charge' }; }
  } else if (b.mode === 'charge') {
    const wall = go(b.dx * B.charge, b.dy * B.charge);
    if (!p.safe && Math.abs(b.x - p.x) < B.hw + HW + 2 && Math.abs(b.y - p.y) < B.hh + HH + 2) return strike(b, p);
    if (wall) { b.mode = 'stun'; b.t = B.stunWall; return { type: 'wall' }; }
    if (!b.t) { b.mode = 'rest'; b.t = B.rest; }
  } else if (!b.t) { // the stun or rest is over
    b.mode = 'walk'; b.t = 30 + Math.floor(random() * 50);
  }
  return null;
}

function strike(b: Beetle, p: Player): BeetleEvent {
  const [fx, fy] = DIRS[p.face], front = -(b.dx * fx + b.dy * fy); // 1 when it comes straight at the shield
  if (p.blocking && front > RULES.blockArc) {
    p.vx = b.dx * 1.6; p.vy = b.dy * 1.6;
    p.guard -= RULES.guardHit;
    if (p.guard <= 0) { breakGuard(p); b.mode = 'rest'; b.t = BEETLE.rest; return { type: 'break' }; }
    b.mode = 'stun'; b.t = BEETLE.stunBlock;
    b.vx = -b.dx * 2.4; b.vy = -b.dy * 2.4;
    return { type: 'block' };
  }
  const n = damage(b.atk, p.def);
  if (!p.endless) p.hp = Math.max(0, p.hp - n);
  p.safe = RULES.hurtSafe; p.swing = 0; p.blocking = false;
  p.vx = b.dx * 3.2; p.vy = b.dy * 3.2;
  b.mode = 'rest'; b.t = BEETLE.rest;
  return { type: 'hurt', n };
}

// The player's sword lands on it. big: it was stunned, so the shell did not help. times: 2 for a critical hit.
export function hitBeetle(b: Beetle, p: Player, times = 1) {
  const big = b.mode === 'stun', [dx, dy] = DIRS[p.face], push = big ? 0.5 : 2.2;
  const n = damage(p.atk * (big ? 1 : BEETLE.shell), b.def) * times;
  b.hp = Math.max(0, b.hp - n); b.flash = 8;
  if (b.mode !== 'charge') { b.vx = dx * push; b.vy = dy * push; }
  return { n, big };
}
