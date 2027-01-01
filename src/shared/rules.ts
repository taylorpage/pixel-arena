// Combat rules only: no drawing, no network, no clock, no randomness.
// The server runs this to decide the fight. The browser runs stepPlayer() to hide lag.

export const W = 240, H = 176, T = 16, TPS = 60;

// Maps are rows of tiles: '.' is floor, and '#' is solid. Dungeons also have 'o', a tree stump or boulder, 't', the trunk of a tree, 'r', a piece of castle ruin,
// and half tiles, cut from corner to corner: 1 is solid at its top left, 2 top right, 3 bottom left and 4 bottom right.
// This one is the arena.
export const MAP: readonly string[] = [
  '###############',
  '#.............#',
  '#.............#',
  '#..#.......#..#',
  '#.............#',
  '#.............#',
  '#.............#',
  '#..#.......#..#',
  '#.............#',
  '#.............#',
  '###############',
];

// Everything worth tuning is here. Times are in ticks (60 = 1 second).
export const RULES = {
  walk: 1.3,
  swingWalk: 0.35,      // share of walk speed while swinging
  brushWalk: 0.45,      // share of walk speed among bushes that are not cut
  blockWalk: 0.4,       // share of walk speed while blocking
  windup: 4, active: 8, recover: 9,
  reach: 19, sweep: 15,
  hurtSafe: 30,         // no damage for this long after a hit
  blockArc: 0.55,       // 1 = dead ahead only, 0 = whole front half
  parryStagger: 32,     // attacker is stuck this long after hitting a shield
  guard: 100,
  guardDrain: 0.55,     // per tick while blocking: about 3 seconds in total
  guardHit: 18,         // extra cost of each blocked hit
  guardRegen: 0.8,
  guardWait: 25,        // delay before guard comes back
  breakStagger: 40,     // you are stuck this long when your guard breaks
  spinReach: 24,        // how far a spin attack reaches, all around you
  spinCost: 10,         // mana
  manaRegen: 1 / 60,    // per tick: 1 a second
  manaKill: 4,          // mana back for each monster beaten
  countdown: 150,
  maxRewind: 18,        // lag compensation limit: 300 ms
};

export type Face = 'up' | 'down' | 'left' | 'right';
export type Input = { x: number; y: number; attack: boolean; block: boolean; spin?: boolean; use?: boolean };
export type Loadout = { level: number; shield: boolean; hp?: number; atk?: number; def?: number; speed?: number; endless?: boolean; phase?: boolean; item?: string }; // item: the key of the one in the usable slot. hp, atk and def: added by gear. speed multiplies walking
export type Player = {
  x: number; y: number; vx: number; vy: number; face: Face;
  level: number; hp: number; max: number; atk: number; def: number; shield: boolean;
  swing: number; hit: boolean; held: boolean; safe: number;
  blocking: boolean; guard: number; wait: number; broken: boolean; stagger: number;
  mana: number; maxMana: number; spin: boolean; spinHeld: boolean; // spin: the current swing goes all around. Only dungeons give mana, so there is none of this in the arena
  speed: number; endless: boolean; phase: boolean; // from gear, in dungeons only. endless: hits land but take no health. phase: nothing on the map stops or slows you
  item: string; cool: number; useHeld: boolean; // the usable item, '' for none, and the ticks until it is ready again. See use.ts
};

export const IDLE: Input = { x: 0, y: 0, attack: false, block: false };
export const DIRS: Record<Face, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const HW = 5, HH = 5; // half the size of a player

// Level follows from total XP, so only XP is saved. Each level needs 100 more XP than the one before.
export const MAX_LEVEL = 10;
export const xpForLevel = (l: number) => 50 * l * (l - 1); // total XP at which level l starts
export function levelFor(xp: number) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}

// Stats come from training, plus whatever gear adds.
export const stats = (l: number, { hp = 0, atk = 0, def = 0 }: { hp?: number; atk?: number; def?: number } = {}) =>
  ({ hp: 40 + 12 * (l - 1) + hp, atk: 5 + 2 * (l - 1) + atk, def: 2 * (l - 1) + def, mana: 20 + 4 * (l - 1) });
export const damage = (atk: number, def: number) => Math.max(1, Math.round((atk * 12) / (12 + def)));

export function spawn(slot: number, { level, shield, speed = 1, endless = false, phase = false, item = '', ...gear }: Loadout): Player {
  const s = stats(level, gear);
  return {
    x: slot ? 184 : 56, y: 92, vx: 0, vy: 0, face: slot ? 'left' : 'right',
    level, hp: s.hp, max: s.hp, atk: s.atk, def: s.def, shield,
    swing: 0, hit: false, held: false, safe: 0,
    blocking: false, guard: RULES.guard, wait: 0, broken: false, stagger: 0,
    mana: 0, maxMana: 0, spin: false, spinHeld: false,
    speed, endless, phase,
    item, cool: 0, useHeld: false,
  };
}

const tileAt = (map: readonly string[], x: number, y: number) => map[Math.floor(y / T)]?.[Math.floor(x / T)];
export function solid(map: readonly string[], x: number, y: number) {
  const tile = tileAt(map, x, y);
  if (tile === '.') return false;
  const u = x - Math.floor(x / T) * T, v = y - Math.floor(y / T) * T; // the place inside the tile
  return tile === '1' ? u + v < T : tile === '2' ? v < u : tile === '3' ? u < v : tile === '4' ? u + v > T : true;
}
// Where a body can touch something: its corners, and for one wider or taller than a tile also the middle of its sides and its
// center, or a tree would fit between the corners.
const edges = (hw: number, hh: number) => (Math.max(hw, hh) * 2 <= T ? [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]
  : [-hw, 0, hw].flatMap(x => [-hh, 0, hh].map(y => [x, y])));
const stuck = (map: readonly string[], x: number, y: number, hw: number, hh: number) =>
  solid(map, x - hw, y - hh) || solid(map, x + hw, y - hh) || solid(map, x - hw, y + hh) || solid(map, x + hw, y + hh)
  || (Math.max(hw, hh) * 2 > T && edges(hw, hh).some(([i, j]) => solid(map, x + i, y + j)));
const SLIDE = 0.7; // the share of a blocked step that carries on along a slope, so the speed stays about the same
// After a blocked step: along a slope, or around the nearest side of something standing in the room. Straight walls just stop you.
function slide(p: { x: number; y: number }, dx: number, dy: number, map: readonly string[], hw: number, hh: number) {
  const n = Math.abs(dx || dy) * SLIDE;
  for (const [cx, cy] of edges(hw, hh)) {
    const x = p.x + dx + cx, y = p.y + dy + cy, tile = tileAt(map, x, y);
    if (!tile || !solid(map, x, y) || tile === '#' || tile === 'r') continue;
    if (tile === 'o' || tile === 't') {
      const side = dx ? p.y - (Math.floor(y / T) + 0.5) * T : p.x - (Math.floor(x / T) + 0.5) * T, way = side < 0 ? -n : n;
      if (Math.abs(side) > 2 && !stuck(map, p.x + (dx ? 0 : way), p.y + (dx ? way : 0), hw, hh)) { if (dx) p.y += way; else p.x += way; return; }
      continue;
    }
    for (const way of [n, -n]) {
      const to = dx ? { x: p.x + dx * SLIDE, y: p.y + way } : { x: p.x + way, y: p.y + dy * SLIDE };
      if (!stuck(map, to.x, to.y, hw, hh)) { p.x = to.x; p.y = to.y; return; }
    }
  }
}
// hw and hh are half the width and height. Returns true if a wall was in the way.
export function move(p: { x: number; y: number }, dx: number, dy: number, map: readonly string[], hw = HW, hh = HH) {
  let bump = false;
  if (dx) { if (stuck(map, p.x + dx, p.y, hw, hh)) { bump = true; slide(p, dx, 0, map, hw, hh); } else p.x += dx; }
  if (dy) { if (stuck(map, p.x, p.y + dy, hw, hh)) { bump = true; slide(p, 0, dy, map, hw, hh); } else p.y += dy; }
  return bump;
}
// For a player that nothing stops, except the edge of the map.
function glide(p: { x: number; y: number }, dx: number, dy: number, map: readonly string[]) {
  p.x = Math.max(T, Math.min((map[0].length - 1) * T, p.x + dx));
  p.y = Math.max(T, Math.min((map.length - 1) * T, p.y + dy));
}
// The middle of the nearest open tile, for a player who can no longer stay inside a wall. Returns the same place if it is free.
export function freeSpot(map: readonly string[], { x, y }: { x: number; y: number }) {
  if (!stuck(map, x, y, HW, HH)) return { x, y };
  let best = { x, y }, far = Infinity;
  map.forEach((row, j) => [...row].forEach((ch, i) => {
    const at = { x: (i + 0.5) * T, y: (j + 0.5) * T }, d = Math.hypot(at.x - x, at.y - y);
    if (ch === '.' && d < far) { best = at; far = d; }
  }));
  return best;
}
// Is there only floor on the straight line between two points?
export function sees(map: readonly string[], a: { x: number; y: number }, b: { x: number; y: number }) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4) || 1;
  for (let i = 0; i <= n; i++) if (solid(map, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
  return true;
}
export const faceOf = (x: number, y: number): Face =>
  Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';

export const swinging = (p: Player) => p.swing > RULES.windup && p.swing <= RULES.windup + RULES.active;

// One tick of one player: moving, swinging, blocking. It never touches the other player,
// which is what lets the browser replay it safely. Returns true when a swing starts.
// thick: whether bushes slow you down at a place. Only walking is slowed, not being knocked back.
export function stepPlayer(p: Player, input: Input, live = true, map = MAP, thick: (x: number, y: number) => boolean = () => false): boolean {
  const R = RULES, go = p.phase ? glide : move;
  if (p.safe) p.safe--;
  if (p.vx || p.vy) {
    go(p, p.vx, p.vy, map);
    p.vx *= 0.82; p.vy *= 0.82;
    if (Math.abs(p.vx) + Math.abs(p.vy) < 0.1) p.vx = p.vy = 0;
  }
  let started = false;
  const pressed = input.attack && !p.held;
  const whirl = !!input.spin && !p.spinHeld;
  p.held = input.attack; p.spinHeld = !!input.spin; // holding a button does not repeat it
  if (!p.swing) p.spin = false; // it ended, or a hit cut it short
  p.blocking = false;
  if (!live) return false;

  if (p.stagger) {
    p.stagger--; p.swing = 0;
  } else {
    if (whirl && !p.swing && p.mana >= R.spinCost) { p.mana -= R.spinCost; p.swing = 1; p.spin = true; p.hit = false; started = true; }
    else if (pressed && !p.swing) { p.swing = 1; p.hit = false; started = true; }
    else if (p.swing) p.swing = p.swing >= R.windup + R.active + R.recover ? 0 : p.swing + 1;
    p.blocking = input.block && p.shield && !p.swing && !p.broken;

    let { x, y } = input;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    if (len > 0.2) {
      if (!p.blocking && !p.swing) {
        const [dx, dy] = DIRS[p.face];
        const diagonal = Math.abs(Math.abs(x) - Math.abs(y)) < 0.15;
        if (!diagonal || dx * x + dy * y <= 0) p.face = faceOf(x, y);
      }
      const v = R.walk * p.speed * (p.blocking ? R.blockWalk : p.swing ? R.swingWalk : 1) * (!p.phase && thick(p.x, p.y) ? R.brushWalk : 1);
      go(p, x * v, y * v, map);
    }
  }

  p.mana = Math.min(p.maxMana, p.mana + R.manaRegen);
  if (p.blocking) {
    p.guard -= R.guardDrain; p.wait = R.guardWait;
    if (p.guard <= 0) breakGuard(p);
  } else if (p.wait) p.wait--;
  else if (p.guard < R.guard) {
    p.guard = Math.min(R.guard, p.guard + R.guardRegen);
    if (p.guard >= R.guard) p.broken = false;
  }
  return started;
}

export function breakGuard(p: Player) {
  p.guard = 0; p.broken = true; p.blocking = false; p.stagger = RULES.breakStagger;
}

// Does a's sword reach a target standing at (x, y)? wide: half the target's width.
export function reaches(a: Player, x: number, y: number, wide = HW) {
  if (a.spin) return Math.hypot(x - a.x, y - a.y) < RULES.spinReach + wide;
  const [dx, dy] = DIRS[a.face];
  const ahead = (x - a.x) * dx + (y - a.y) * dy;
  const aside = Math.abs((x - a.x) * dy) + Math.abs((y - a.y) * dx);
  return ahead > -4 && ahead < RULES.reach + wide && aside < RULES.sweep;
}

export type Hit = { type: 'block' | 'break' | 'hurt'; n: number };

export function applyHit(a: Player, d: Player): Hit {
  const [ax, ay] = DIRS[a.face], [dx, dy] = DIRS[d.face];
  let x = a.x - d.x, y = a.y - d.y;
  const len = Math.hypot(x, y);
  if (len < 4) { x = -ax; y = -ay; } else { x /= len; y /= len; }
  if (d.blocking && x * dx + y * dy > RULES.blockArc) {
    a.stagger = RULES.parryStagger; a.swing = 0;
    a.vx = -ax * 1.8; a.vy = -ay * 1.8;
    d.vx = ax * 0.8; d.vy = ay * 0.8;
    d.guard -= RULES.guardHit;
    if (d.guard <= 0) { breakGuard(d); a.stagger = 0; return { type: 'break', n: 0 }; }
    return { type: 'block', n: 0 };
  }
  const n = damage(a.atk, d.def);
  d.hp = Math.max(0, d.hp - n);
  d.safe = RULES.hurtSafe; d.swing = 0; d.blocking = false;
  d.vx = ax * 2.6; d.vy = ay * 2.6;
  return { type: 'hurt', n };
}
