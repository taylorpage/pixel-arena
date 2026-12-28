// Random dungeons. The same seed always gives the same dungeon, so the server and browser can agree on one.
import { T } from './rules.js';

// The map is a 5 x 5 grid of places, each with space for one room, and a gap between places.
// Hallways turn only inside a gap, so they never run into another room or hallway. Sizes are in tiles.
// Rooms are close enough to the size of their place that two neighbors can always be joined by a straight hallway.
const GRID = 5, PLACE = { w: 20, h: 16 }, ROOM = { w: 15, h: 13 }, WIDE = 10, GAP = WIDE + 4, EDGE = 2; // ROOM: the smallest one
const BUSHY = 0.085; // the share of floor tiles where a group of bushes starts
const WOODED = 9; // one tree, stump or boulder for about this many floor tiles, as far as there is space
const POOLS = 150; // one pool of lava for about this many floor tiles, in a volcano
type Point = { x: number; y: number };
export type Room = Point & { w: number; h: number }; // in tiles
// Both kinds of dungeon have the same rooms and hallways. A volcano also has pools of lava, and looks different.
export const BIOMES = ['forest', 'volcano'] as const;
export type Biome = (typeof BIOMES)[number];
export type Dungeon = { seed: number; biome: Biome; map: string[]; rooms: Room[]; start: Point; exit: Point; chests: Point[]; bushes: Point[]; ruins: Room[] }; // ruins: the rooms where a castle stood. start, exit, chests and bushes are in pixels

// A small seeded generator (mulberry32). Returns numbers from 0 up to 1, like Math.random.
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 10 to 14 rooms joined by hallways. You start in one, and the stairs are in the one the most hallways away.
export function makeDungeon(seed: number, biome: Biome = 'forest'): Dungeon {
  const random = seeded(seed), int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const tiles = Array.from({ length: 2 * EDGE + GRID * PLACE.h + (GRID - 1) * GAP }, () =>
    Array<string>(2 * EDGE + GRID * PLACE.w + (GRID - 1) * GAP).fill('#'));
  const dig = (x: number, y: number, w: number, h: number) => { for (let j = y; j < y + h; j++) tiles[j].fill('.', x, x + w); };

  function room(at: Point, steps: number) {
    const w = int(ROOM.w, PLACE.w), h = int(ROOM.h, PLACE.h);
    const x = EDGE + at.x * (PLACE.w + GAP) + int(0, PLACE.w - w), y = EDGE + at.y * (PLACE.h + GAP) + int(0, PLACE.h - h);
    dig(x, y, w, h);
    return { x, y, w, h, at, steps, halls: 0 }; // steps: how many hallways it is from the start. halls: how many lead off it
  }

  // Where a hallway leaves one room and enters the next. A sideways shift of 1 or 2 tiles would only leave a snag in the wall.
  function doors(a: number, aSize: number, b: number, bSize: number) {
    for (;;) {
      const from = a + int(0, aSize - WIDE), to = b + int(0, bSize - WIDE);
      if (from === to || Math.abs(from - to) >= 3) return [from, to];
    }
  }

  // Straight to the middle of the gap, along it, then straight on.
  function join(a: Room & { at: Point }, b: Room & { at: Point }) {
    if (a.at.x > b.at.x || a.at.y > b.at.y) [a, b] = [b, a];
    if (a.at.y === b.at.y) {
      const [from, to] = doors(a.y, a.h, b.y, b.h), turn = EDGE + b.at.x * (PLACE.w + GAP) - (GAP + WIDE) / 2;
      dig(a.x + a.w, from, turn - a.x - a.w, WIDE);
      dig(turn, Math.min(from, to), WIDE, Math.abs(from - to) + WIDE);
      dig(turn + WIDE, to, b.x - turn - WIDE, WIDE);
    } else {
      const [from, to] = doors(a.x, a.w, b.x, b.w), turn = EDGE + b.at.y * (PLACE.h + GAP) - (GAP + WIDE) / 2;
      dig(from, a.y + a.h, WIDE, turn - a.y - a.h);
      dig(Math.min(from, to), turn, Math.abs(from - to) + WIDE, WIDE);
      dig(to, turn + WIDE, WIDE, b.y - turn - WIDE);
    }
  }

  const count = int(10, 14), rooms = [room({ x: int(0, GRID - 1), y: int(0, GRID - 1) }, 0)];
  while (rooms.length < count) {
    // The second room always leads off the first, and the third off the second, so the stairs are always at least two hallways away.
    const from = rooms.length < 3 ? rooms[rooms.length - 1] : rooms[int(0, rooms.length - 1)];
    const way = [[1, 0], [-1, 0], [0, 1], [0, -1]][int(0, 3)], at = { x: from.at.x + way[0], y: from.at.y + way[1] };
    if (at.x < 0 || at.y < 0 || at.x >= GRID || at.y >= GRID || rooms.some(r => r.at.x === at.x && r.at.y === at.y)) continue;
    const next = room(at, from.steps + 1);
    join(from, next);
    from.halls++; next.halls++;
    rooms.push(next);
  }
  const last = rooms.reduce((far, r) => (r.steps > far.steps ? r : far));
  const old = seeded(seed ^ 0x71c9b3d5), ruins = rooms.filter((r, i) => i && (old() < 0.35 || r === last)); // always around the stairs
  soften(tiles, rooms, ruins, seed);
  const start = middle(rooms[0]), exit = middle(last), chests = rooms.slice(1).filter(r => r.halls === 1 && r !== last).map(middle); // one at every dead end
  if (biome === 'volcano') melt(tiles, [start, exit, ...chests], seed);
  obstruct(tiles, [start, exit, ...chests], exit, seed);
  return {
    seed, biome, map: tiles.map(row => row.join('')), rooms: rooms.map(({ x, y, w, h }) => ({ x, y, w, h })), ruins: ruins.map(({ x, y, w, h }) => ({ x, y, w, h })),
    start, exit, chests, bushes: sprout(tiles, [start, exit, ...chests], seed),
  };
}

// Takes the straight lines out of a finished map: corners are cut off, walls bulge outward, and things stand in the rooms.
// It has its own rolls, and never closes a way through or joins two places that were apart.
function soften(tiles: string[][], rooms: Room[], ruins: Room[], seed: number) {
  const random = seeded(seed ^ 0x2f6e2b1), int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const at = (x: number, y: number) => tiles[y]?.[x] ?? '#';
  const every = (n: number, ok: (i: number) => boolean) => { for (let i = 0; i < n; i++) if (!ok(i)) return false; return true; };
  const inRoom = (x: number, y: number) => rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const all = (visit: (x: number, y: number) => void) => tiles.forEach((row, y) => row.forEach((_, x) => visit(x, y)));
  // The half tile whose solid corner points this way. dx, dy: from the solid corner toward the floor.
  const half = (dx: number, dy: number) => (dy > 0 ? (dx > 0 ? '1' : '2') : dx > 0 ? '3' : '4');
  const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

  // Corners of rooms and hallways, filled in with a slope of up to 5 tiles.
  all((x, y) => {
    if (at(x, y) === '.') for (const [dx, dy] of corners) {
      if (at(x, y) !== '.' || at(x - dx, y) !== '#' || at(x, y - dy) !== '#') continue;
      const fits = (k: number) => every(k + 1, i => at(x + i * dx, y - dy) === '#' && at(x - dx, y + i * dy) === '#'
        && every(k + 1 - i, j => at(x + i * dx, y + j * dy) === '.'));
      let k = inRoom(x, y) ? int(2, 5) : 4;
      if (ruins.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) k = 2; // squarer, and it leaves space for the walls
      while (k && !fits(k)) k--;
      for (let i = 0; i < k; i++) for (let j = 0; i + j < k; j++) tiles[y + j * dy][x + i * dx] = i + j === k - 1 ? half(dx, dy) : '#';
    }
  });

  // Straight walls bulge outward by one tile, with a slope at each end. There must be two tiles of wall to dig into.
  for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { // the way out of the room
    const [ax, ay] = oy ? [1, 0] : [0, 1]; // along the wall
    all((x, y) => {
      if (at(x, y) !== '#' || at(x - ox, y - oy) !== '.' || random() < 0.45) return;
      const n = int(5, 10);
      if (!every(n, i => at(x + i * ax - ox, y + i * ay - oy) === '.')) return;
      if (!every(n + 4, i => at(x + (i - 2) * ax, y + (i - 2) * ay) === '#' && at(x + (i - 2) * ax + ox, y + (i - 2) * ay + oy) === '#')) return;
      if (x + ox < 1 || y + oy < 1 || x + ox >= tiles[0].length - 1 || y + oy >= tiles.length - 1) return;
      for (let i = 0; i < n; i++) tiles[y + i * ay][x + i * ax] = '.';
      tiles[y][x] = half(ax || -ox, ay || -oy);
      tiles[y + (n - 1) * ay][x + (n - 1) * ax] = half(-ax || -ox, -ay || -oy);
    });
  }

  // Corners that stick out into the floor.
  all((x, y) => {
    if (at(x, y) === '#') for (const [dx, dy] of corners) {
      if (at(x, y) === '#' && at(x + dx, y) === '.' && at(x, y + dy) === '.' && at(x + dx, y + dy) === '.' && at(x - dx, y) === '#' && at(x, y - dy) === '#') tiles[y][x] = half(dx, dy);
    }
  });

  // What is left of a castle: a corner of its wall, or only a column, at each corner of the room. Two tiles or more stay free
  // on the outside, and the middle and the ways in stay wide.
  for (const r of ruins) {
    const inset = r.w >= 17 && r.h >= 15 ? int(2, 3) : 2;
    for (const [dx, dy] of corners) {
      const x = dx > 0 ? r.x + inset : r.x + r.w - 1 - inset, y = dy > 0 ? r.y + inset : r.y + r.h - 1 - inset, across = int(1, 2), down = r.h - 2 * inset >= 11 ? int(1, 2) : 1;
      const wall = random() < 0.25 ? [[x, y]] : [[x, y], ...Array.from({ length: across }, (_, i) => [x + (i + 1) * dx, y]), ...Array.from({ length: down }, (_, i) => [x, y + (i + 1) * dy])];
      if (wall.every(([a, b]) => every(9, i => at(a - 1 + (i % 3), b - 1 + Math.floor(i / 3)) === '.'))) for (const [a, b] of wall) tiles[b][a] = 'r';
    }
  }

  // Up to five stumps or boulders in each room after the first, two among ruins, away from its middle, its doors and each other.
  for (const r of rooms.slice(1)) for (let tries = 0, left = ruins.includes(r) ? 2 : 5; tries < 10 && left; tries++) {
    const x = r.x + int(1, r.w - 2), y = r.y + int(1, r.h - 2), mx = r.x + Math.floor(r.w / 2) - 0.5, my = r.y + Math.floor(r.h / 2) - 0.5; // see middle()
    if (Math.max(Math.abs(x - mx), Math.abs(y - my)) < 3) continue;
    const near = (n: number, ok: (a: number, b: number) => boolean) => every(2 * n + 1, i => every(2 * n + 1, j => ok(x + i - n, y + j - n)));
    if (!near(1, (a, b) => at(a, b) === '.') || !near(2, (a, b) => inRoom(a, b) || at(a, b) !== '.') || !near(4, (a, b) => at(a, b) !== 'o' && at(a, b) !== 'r')) continue;
    tiles[y][x] = 'o'; left--;
  }
}

// Pools of lava, each a short row of round spots. Two tiles of dry floor stay around every pool, so there is always a way past.
function melt(tiles: string[][], clear: Point[], seed: number) {
  const random = seeded(seed ^ 0x19d3f0b7), floor = tiles.flatMap((row, y) => row.flatMap((ch, x) => (ch === '.' ? [[x, y]] : [])));
  for (let left = Math.round(floor.length / POOLS), tries = floor.length; left > 0 && tries > 0; tries--) {
    const [x, y] = floor[Math.floor(random() * floor.length)], way = random() * Math.PI, long = Math.floor(random() * 4), r = 0.8 + random() * 1.1, pool: number[][] = [];
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const along = Math.max(0, Math.min(long, i * Math.cos(way) + j * Math.sin(way)));
      if (Math.hypot(i - along * Math.cos(way), j - along * Math.sin(way)) <= r) pool.push([x + i, y + j]);
    }
    const free = pool.every(([a, b]) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (tiles[b + j]?.[a + i] !== '.') return false; return true; });
    if (!free || pool.some(([a, b]) => clear.some(c => Math.hypot(c.x - (a + 0.5) * T, c.y - (b + 0.5) * T) < 5 * T))) continue;
    for (const [a, b] of pool) tiles[b][a] = 'l';
    left--;
  }
}

// Trees, and more stumps and boulders, all over the rooms and hallways. Between any two, and beside a wall, there is a free tile or more,
// so there is always a way around. Near the stairs there are two, because Sid is too wide for one.
function obstruct(tiles: string[][], clear: Point[], exit: Point, seed: number) {
  const random = seeded(seed ^ 0x5a17c3e9), floor = tiles.flatMap((row, y) => row.flatMap((ch, x) => (ch === '.' ? [[x, y]] : [])));
  const near = (x: number, y: number, n: number, bad: (ch: string) => boolean) => {
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (bad(tiles[y + j]?.[x + i] ?? '#')) return true;
    return false;
  };
  // Most stand together in groves, with clearings between them.
  const groves = Array.from({ length: Math.round(floor.length / 60) }, () => { const [x, y] = floor[Math.floor(random() * floor.length)]; return { x, y, r: 3 + random() * 3 }; });
  for (let left = Math.round(floor.length / WOODED), tries = floor.length * 4; left > 0 && tries > 0; tries--) {
    const [x, y] = floor[Math.floor(random() * floor.length)];
    if (random() > 0.04 && !groves.some(g => Math.hypot(g.x - x, g.y - y) < g.r)) continue;
    if (near(x, y, 1, ch => ch !== '.') || near(x, y, Math.hypot(exit.x / T - x, exit.y / T - y) < 15 ? 2 : 1, ch => 'ort'.includes(ch))) continue;
    if (clear.some(c => Math.hypot(c.x - (x + 0.5) * T, c.y - (y + 0.5) * T) < 4 * T)) continue;
    tiles[y][x] = random() < 0.92 ? 't' : 'o'; left--;
  }
}

// Bushes to cut, in groups all over the floor. They slow you down but do not stop you, so they never close a way.
// They keep off the walls and three tiles away from the places in clear. They have their own rolls too.
function sprout(tiles: string[][], clear: Point[], seed: number) {
  const random = seeded(seed ^ 0x3d8f7a65), found = new Map<string, Point>();
  const grow = (x: number, y: number) => {
    const at = { x: (x + 0.5) * T, y: (y + 0.5) * T };
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!'.ot'.includes(tiles[y + j]?.[x + i] ?? '#')) return;
    if (tiles[y][x] !== '.' || tiles[y + 1][x] === 't' || tiles[y + 2]?.[x] === 't') return; // it would be hidden behind the tree
    if (clear.every(c => Math.hypot(c.x - at.x, c.y - at.y) >= 3 * T)) found.set(`${x},${y}`, at);
  };
  tiles.forEach((row, y) => row.forEach((ch, x) => {
    if (ch !== '.' || random() >= BUSHY) return;
    let i = x, j = y;
    for (let n = 2 + Math.floor(random() * 7); n > 0; n--) {
      grow(i, j);
      if (random() < 0.5) i += random() < 0.5 ? 1 : -1; else j += random() < 0.5 ? 1 : -1;
    }
  }));
  return [...found.values()];
}

// For stepPlayer: is this place in a bush that still stands? The server and the browser both ask this.
export function brush({ bushes }: Dungeon, isCut: (i: number) => boolean) {
  const tile = (x: number, y: number) => Math.floor(y / T) * 1000 + Math.floor(x / T), at = new Map(bushes.map((b, i) => [tile(b.x, b.y), i]));
  return (x: number, y: number) => { const i = at.get(tile(x, y)); return i !== undefined && !isCut(i); };
}

const middle = (r: Room) => ({ x: (r.x + Math.floor(r.w / 2)) * T, y: (r.y + Math.floor(r.h / 2)) * T });
