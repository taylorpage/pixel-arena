// Every monster. First the horned beetle. It shakes, then charges in a straight line. Block it from the front, or let it hit a wall,
// and it is stunned. Until then its shell stops most damage.
import { DIRS, HH, HW, RULES, breakGuard, damage, faceOf, move, sees, type Face, type Player } from './rules.js';

// Times are in ticks, distances in pixels.
export const BEETLE = {
  hw: 7, hh: 6,         // half its size
  walk: 0.55,
  weave: 0.5,           // how far it swings from side to side on its way to you. Without any it could stay caught on a corner
  sight: 120,           // it ignores players further away, or behind a wall
  chargeFrom: 110,      // close enough to start a charge
  firstWait: 50,        // from seeing a player to the first charge
  telegraph: 38,        // shaking before a charge
  lock: 10,             // its aim is fixed for this last part of the shaking
  charge: 3.1, chargeTicks: 40,
  stunBlock: 70, stunWall: 45, rest: 32,
  slam: 0, slamTicks: 0, // only some monsters slam the ground: how far it reaches, and the warning before it
  gas: 0, gasTicks: 0,  // only Sid leaves gas behind: see BOSS
  atk: 1,               // times the usual attack for its level
  shell: 0.4,           // share of damage that gets through unless it is stunned
  xp: 4,                // times its level. Every level then takes about 25 beetles of your own level
  heal: 0.25,           // share of the player's full health that beating it gives back
};

// The other monsters of the forest. All of them, and the beetle, have health that follows from the XP they give: see healthFor.
// None has a shell. A sporeling is a walking mushroom that hops at you, a wolf is fast and lunges from further away,
// and a stumpling is a slow tree stump that slams the ground around it. A bat swerves from side to side, a spider is quick and bites
// from close by, a boar charges far and is stunned for long when it hits a tree, and a bear, the toughest, slams or charges.
export const FOREST = {
  sporeling: { ...BEETLE, name: 'sporeling', hw: 5, hh: 5, walk: 0.45, sight: 100, chargeFrom: 38, firstWait: 40, telegraph: 34, charge: 2, chargeTicks: 16, rest: 45, shell: 1, atk: 0.45, xp: 1, heal: 0.06 },
  wolf: { ...BEETLE, name: 'wolf', walk: 0.8, sight: 130, chargeFrom: 70, firstWait: 45, telegraph: 30, charge: 3.4, chargeTicks: 20, rest: 48, shell: 1, atk: 0.6, xp: 2, heal: 0.12 },
  bat: { ...BEETLE, name: 'bat', hw: 5, hh: 5, walk: 0.7, weave: 1.7, sight: 130, chargeFrom: 60, firstWait: 35, telegraph: 26, charge: 2.8, chargeTicks: 22, rest: 40, shell: 1, atk: 0.4, xp: 1, heal: 0.06 },
  spider: { ...BEETLE, name: 'spider', walk: 0.95, weave: 0.2, sight: 100, chargeFrom: 40, firstWait: 30, telegraph: 22, charge: 3, chargeTicks: 13, rest: 42, shell: 1, atk: 0.5, xp: 2, heal: 0.12 },
  boar: { ...BEETLE, name: 'boar', walk: 0.6, sight: 130, chargeFrom: 115, firstWait: 45, telegraph: 42, charge: 3.6, chargeTicks: 42, stunWall: 70, rest: 45, shell: 1, atk: 0.8, xp: 3, heal: 0.18 },
  bear: { ...BEETLE, name: 'bear', walk: 0.5, sight: 110, chargeFrom: 75, firstWait: 50, telegraph: 46, charge: 2.6, chargeTicks: 28, slam: 34, slamTicks: 50, rest: 65, shell: 1, atk: 0.95, xp: 5, heal: 0.3 },
  stumpling: { ...BEETLE, name: 'stumpling', walk: 0.35, sight: 90, chargeFrom: 0, firstWait: 40, slam: 32, slamTicks: 46, rest: 60, shell: 1, atk: 0.8, xp: 3, heal: 0.18 },
};
export type ForestKind = keyof typeof FOREST;

// Sid, the boss: a huge, fat man in a robe, with long black hair and a beard. He fights like a beetle without a shell,
// and he farts. A big one hits everything around him, and one more sets off each charge. The gas stays behind him for a while and
// hurts whoever stands in it. Below half health he gets angry: faster, with shorter warnings, and he leaves gas all along his charge.
export const BOSS = {
  ...BEETLE, name: 'SID', drop: 'master-sword',
  hw: 12, hh: 9, walk: 0.7, sight: 190, chargeFrom: 160,
  firstWait: 110,       // standing still once he sees you, so you can take him in
  charge: 3.3, chargeTicks: 50, shell: 0.7,
  slam: 48, slamTicks: 48, // how far it reaches, and the warning before it
  gas: 0.05, gasTicks: 150, // the share of full health it takes, about twice a second, and how long it stays
  hp: 3.5,              // times a beetle's
  angry: 0.7,           // times the length of warnings
  xp: 40, heal: 1,
};

export type Gas = { x: number; y: number; r: number; t: number }; // t: ticks left
export type Beetle = {
  gas?: Gas[];
  boss?: boolean; kind?: ForestKind; // neither: a horned beetle
  x: number; y: number; vx: number; vy: number; face: Face;
  level: number; hp: number; max: number; atk: number; def: number;
  mode: 'walk' | 'ready' | 'charge' | 'stun' | 'rest' | 'slam'; t: number; dx: number; dy: number; flash: number;
};
export type BeetleEvent = { type: 'ready' | 'charge' | 'wall' | 'slam' | 'block' | 'break' | 'hurt'; n?: number; gas?: boolean };

// 10 health for each XP at level 1, and 3 more with each level. xp: what it gives at level 1.
export const healthFor = (xp: number, level: number) => xp * (10 + 3 * (level - 1));
export const kindOf = (b: Beetle) => (b.boss ? BOSS : b.kind ? FOREST[b.kind] : BEETLE);

export function beetle(x: number, y: number, level: number): Beetle {
  const hp = healthFor(BEETLE.xp, level);
  return {
    x, y, vx: 0, vy: 0, face: 'down', level, hp, max: hp, atk: 7 + 3 * (level - 1), def: 2 * (level - 1),
    mode: 'walk', t: BEETLE.firstWait, dx: 0, dy: 1, flash: 0,
  };
}

export function forester(kind: ForestKind, x: number, y: number, level: number): Beetle {
  const b = beetle(x, y, level), K = FOREST[kind], hp = healthFor(K.xp, level);
  return { ...b, kind, hp, max: hp, atk: Math.round(b.atk * K.atk), t: K.firstWait };
}

export function boss(x: number, y: number, level: number): Beetle {
  const b = beetle(x, y, level), hp = Math.round(b.hp * BOSS.hp);
  return { ...b, boss: true, hp, max: hp, atk: b.atk + 2, mode: 'rest', t: BOSS.firstWait };
}
// He has not seen the player yet. Only his first rest is this long.
export const waiting = (b: Beetle) => !!b.boss && b.mode === 'rest' && b.t === BOSS.firstWait;
export const angry = (b: Beetle) => !!b.boss && b.hp < b.max / 2;

// One tick of one monster, which may hit the player.
export function stepBeetle(b: Beetle, p: Player, map: readonly string[], tick: number, random: () => number): BeetleEvent | null {
  const B = kindOf(b), mad = angry(b), hurry = mad ? BOSS.angry : 1, pace = mad ? 1.25 : 1, go = (dx: number, dy: number) => move(b, dx, dy, map, B.hw, B.hh);
  if (b.hp <= 0) return null;
  if (b.flash) b.flash--;
  // Behind him, or right where he is.
  const fart = (r: number, behind = 0) => { if (B.gas) { const [fx, fy] = DIRS[b.face]; b.gas = [...(b.gas ?? []), { x: b.x - fx * behind, y: b.y - fy * behind, r, t: B.gasTicks }].slice(-8); } };
  if (b.gas?.length) {
    b.gas = b.gas.map(g => ({ ...g, t: g.t - 1 })).filter(g => g.t > 0);
    if (!p.safe && p.hp > 0 && b.gas.some(g => Math.hypot(p.x - g.x, p.y - g.y) < g.r)) { // no shield helps against this
      const n = Math.max(1, Math.round(p.max * B.gas));
      if (!p.endless) p.hp = Math.max(0, p.hp - n);
      p.safe = RULES.hurtSafe;
      return { type: 'hurt', n, gas: true };
    }
  }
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
      const side = Math.sin(tick / (B.weave > 1 ? 14 : 40)) * B.weave; // it weaves a little
      go((x / d - (y / d) * side) * B.walk * pace, (y / d + (x / d) * side) * B.walk * pace);
    }
    if (!b.t && d < B.slam) { b.mode = 'slam'; b.t = Math.round(B.slamTicks * hurry); return { type: 'ready' }; }
    if (!b.t && d < B.chargeFrom) { b.mode = 'ready'; b.t = Math.round(B.telegraph * hurry); return { type: 'ready' }; }
    return null;
  }

  if (waiting(b) && (d > B.sight || !sees(map, b, p))) return null;
  if (b.t) b.t--;
  if (b.mode === 'slam') {
    if (b.t) return null;
    b.dx = x / d; b.dy = y / d; b.mode = 'rest'; b.t = B.rest;
    b.face = faceOf(x, y); fart(26, 32);
    return !p.safe && d < B.slam ? strike(b, p) : { type: 'slam' };
  }
  if (b.mode === 'ready') {
    if (b.t > B.lock) { b.dx = x / d; b.dy = y / d; b.face = faceOf(x, y); }
    if (!b.t) { b.mode = 'charge'; b.t = B.chargeTicks; fart(20, 14); return { type: 'charge' }; }
  } else if (b.mode === 'charge') {
    if (mad && b.t % 12 === 0) fart(15, 10);
    const wall = go(b.dx * B.charge * pace, b.dy * B.charge * pace);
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
    if (p.guard <= 0) { breakGuard(p); b.mode = 'rest'; b.t = kindOf(b).rest; return { type: 'break' }; }
    b.mode = 'stun'; b.t = BEETLE.stunBlock;
    b.vx = -b.dx * 2.4; b.vy = -b.dy * 2.4;
    return { type: 'block' };
  }
  const n = damage(b.atk, p.def);
  if (!p.endless) p.hp = Math.max(0, p.hp - n);
  p.safe = RULES.hurtSafe; p.swing = 0; p.blocking = false;
  p.vx = b.dx * 3.2; p.vy = b.dy * 3.2;
  b.mode = 'rest'; b.t = kindOf(b).rest;
  return { type: 'hurt', n };
}

// The player's sword lands on it. big: it was stunned, so the shell did not help. times: 2 for a critical hit.
// A spin attack goes through the shell and pushes outward. slay: one hit takes all the health it has left.
export function hitBeetle(b: Beetle, p: Player, times = 1, slay = false) {
  const big = b.mode === 'stun', away = Math.hypot(b.x - p.x, b.y - p.y) || 1, [dx, dy] = p.spin ? [(b.x - p.x) / away, (b.y - p.y) / away] : DIRS[p.face], push = b.boss ? 0.4 : big ? 0.5 : 2.2;
  const n = slay ? b.hp : damage(p.atk * (big || p.spin ? 1 : kindOf(b).shell), b.def) * times;
  b.hp = Math.max(0, b.hp - n); b.flash = 8;
  if (b.mode !== 'charge') { b.vx = dx * push; b.vy = dy * push; }
  return { n, big };
}
