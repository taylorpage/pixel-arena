// Random dungeons. The same seed always gives the same dungeon, so the server and browser can agree on one.
import { mounds } from './biomes.js';
import { T } from './rules.js';

// The forest is a 5 x 5 grid of places, and the castle 3 x 3, each with space for one room, and a gap between places.
// Hallways turn only inside a gap, so they never run into another room or hallway. Sizes are in tiles.
// Rooms are close enough to the size of their place that two neighbors can always be joined by a straight hallway.
const PLACE = { w: 20, h: 16 }, ROOM = { w: 15, h: 13 }, WIDE = 10, GAP = WIDE + 4, EDGE = 2; // ROOM: the smallest one
const BUSHY = 0.085; // the share of floor tiles where a group of bushes starts
const TRAILS = 9, PASSAGES = 5, LEGS = 6; // side paths in a forest and in a castle, as far as there is space, and the most straight pieces in one
const COURT = { w: 14, h: 34, every: 5 }; // the courtyard, and how far apart the things along its road are
const WOODED = 9; // one tree, stump or boulder for about this many floor tiles, as far as there is space
type Point = { x: number; y: number };
export type Room = Point & { w: number; h: number }; // in tiles
export type Dungeon = { seed: number; castle: boolean; map: string[]; rooms: Room[]; start: Point; exit: Point; chests: Point[]; bushes: Point[]; ruins: Room[]; trails: Room[][]; last: Room; court: Room | null }; // ruins: the rooms where a castle stood. trails: the pieces of each narrow side path, in order, with the clearing last if it ends in one. last: the room at the end. court: the courtyard between that room and the castle's gate. start, exit, chests and bushes are in pixels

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

type Placed = Room & { at: Point; steps: number; halls: number }; // at: its place in the grid. steps: how many hallways it is from the start. halls: how many lead off it
// Rooms joined by hallways, without a loop.
function layout(random: () => number, grid: number, fewest: number, most: number) {
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const tiles = Array.from({ length: 2 * EDGE + grid * PLACE.h + (grid - 1) * GAP }, () =>
    Array<string>(2 * EDGE + grid * PLACE.w + (grid - 1) * GAP).fill('#'));
  const dig = (x: number, y: number, w: number, h: number) => { for (let j = y; j < y + h; j++) tiles[j].fill('.', x, x + w); };

  function room(at: Point, steps: number): Placed {
    const w = int(ROOM.w, PLACE.w), h = int(ROOM.h, PLACE.h);
    const x = EDGE + at.x * (PLACE.w + GAP) + int(0, PLACE.w - w), y = EDGE + at.y * (PLACE.h + GAP) + int(0, PLACE.h - h);
    dig(x, y, w, h);
    return { x, y, w, h, at, steps, halls: 0 };
  }

  // Where a hallway leaves one room and enters the next. A sideways shift of 1 or 2 tiles would only leave a snag in the wall.
  function doors(a: number, aSize: number, b: number, bSize: number) {
    for (;;) {
      const from = a + int(0, aSize - WIDE), to = b + int(0, bSize - WIDE);
      if (from === to || Math.abs(from - to) >= 3) return [from, to];
    }
  }

  const halls: Room[] = [], hall = (x: number, y: number, w: number, h: number) => { dig(x, y, w, h); halls.push({ x, y, w, h }); };
  // Straight to the middle of the gap, along it, then straight on.
  function join(a: Room & { at: Point }, b: Room & { at: Point }) {
    if (a.at.x > b.at.x || a.at.y > b.at.y) [a, b] = [b, a];
    if (a.at.y === b.at.y) {
      const [from, to] = doors(a.y, a.h, b.y, b.h), turn = EDGE + b.at.x * (PLACE.w + GAP) - (GAP + WIDE) / 2;
      hall(a.x + a.w, from, turn - a.x - a.w, WIDE);
      hall(turn, Math.min(from, to), WIDE, Math.abs(from - to) + WIDE);
      hall(turn + WIDE, to, b.x - turn - WIDE, WIDE);
    } else {
      const [from, to] = doors(a.x, a.w, b.x, b.w), turn = EDGE + b.at.y * (PLACE.h + GAP) - (GAP + WIDE) / 2;
      hall(from, a.y + a.h, WIDE, turn - a.y - a.h);
      hall(Math.min(from, to), turn, Math.abs(from - to) + WIDE, WIDE);
      hall(to, turn + WIDE, WIDE, b.y - turn - WIDE);
    }
  }

  const count = int(fewest, most), rooms = [room({ x: int(0, grid - 1), y: int(0, grid - 1) }, 0)];
  while (rooms.length < count) {
    // The second room always leads off the first, and the third off the second, so the end is always at least two hallways away.
    const from = rooms.length < 3 ? rooms[rooms.length - 1] : rooms[int(0, rooms.length - 1)];
    const way = [[1, 0], [-1, 0], [0, 1], [0, -1]][int(0, 3)], at = { x: from.at.x + way[0], y: from.at.y + way[1] };
    if (at.x < 0 || at.y < 0 || at.x >= grid || at.y >= grid || rooms.some(r => r.at.x === at.x && r.at.y === at.y)) continue;
    const next = room(at, from.steps + 1);
    join(from, next);
    from.halls++; next.halls++;
    rooms.push(next);
  }
  return { tiles, rooms, halls };
}
const size = ({ x, y, w, h }: Room) => ({ x, y, w, h });
const farthest = (rooms: Placed[]) => rooms.reduce((far, r) => (r.steps > far.steps ? r : far));
const placeAt = (rooms: Placed[], x: number, y: number) => rooms.some(r => r.at.x === x && r.at.y === y);

// The forest: 10 to 14 rooms. You start in one. In another, far away, is the gate of the castle, which is where the forest ends.
export function makeDungeon(seed: number): Dungeon {
  const random = seeded(seed);
  for (;;) {
    const { tiles, rooms } = layout(random, 5, 10, 14);
    // The courtyard leads north from a dead end, and the castle stands behind it, so nothing else may be there.
    const ends = rooms.filter(r => r.steps > 1 && r.halls === 1 && r.at.y > 1 && !placeAt(rooms, r.at.x, r.at.y - 1));
    if (!ends.length || farthest(ends).steps < farthest(rooms).steps - 1) continue;
    const last = farthest(ends), old = seeded(seed ^ 0x71c9b3d5), ruins = rooms.filter((r, i) => i && (old() < 0.35 || r === last)); // always in front of the castle
    const mx = last.x + Math.floor(last.w / 2), court = { x: mx - COURT.w / 2, y: last.y - COURT.h, w: COURT.w, h: COURT.h };
    const keep = (from: string, to: string) => { // so no trail is dug in the courtyard, beside it, or where the castle stands
      for (let y = court.y - 7; y < last.y; y++) for (let x = court.x - 3; x < court.x + court.w + 3; x++) if (tiles[y][x] === from) tiles[y][x] = to;
    };
    keep('#', 'x');
    const trails = wander(tiles, [last], TRAILS, seed);
    keep('x', '#');
    for (let y = court.y; y < last.y; y++) tiles[y].fill('.', court.x, court.x + court.w);
    soften(tiles, rooms, ruins, trails, last, court, seed);
    for (let y = court.y + 3; y < last.y - 1; y += COURT.every) tiles[y][mx - 5] = tiles[y][mx + 4] = 'r'; // on both sides of the road
    const start = middle(rooms[0]), exit = { x: middle(last).x, y: (court.y + 0.5) * T };
    const chests = rooms.slice(1).filter(r => r.halls === 1 && r !== last).map(middle); // one at every other dead end
    obstruct(tiles, [start, exit, ...chests], exit, [...trails, [court]], seed); // the courtyard stays open
    const forest: Dungeon = {
      seed, castle: false, map: tiles.map(row => row.join('')), rooms: rooms.map(size), ruins: ruins.map(size),
      trails, last: size(last), court, start, exit, chests, bushes: sprout(tiles, [start, exit, ...chests], seed).filter(b => !inside(court, b.x / T, b.y / T)),
    };
    const graves = new Set(mounds(forest).map(g => `${g.x},${g.y}`)); // nothing grows on a grave
    forest.bushes = forest.bushes.filter(b => !graves.has(`${Math.floor(b.x / T)},${Math.floor(b.y / T)}`));
    return forest;
  }
}

// The castle behind the gate: 6 to 8 rooms with straight walls, and hidden passages between them. You come in at the south side
// of the first room. The stairs are in the farthest one, and end the dungeon.
export function makeCastle(seed: number): Dungeon {
  const random = seeded(seed ^ 0x4ca57e1d);
  for (;;) {
    const { tiles, rooms, halls } = layout(random, 3, 6, 8), first = rooms[0], last = farthest(rooms);
    const chests = rooms.slice(1).filter(r => r.halls === 1 && r !== last).map(middle);
    if (!chests.length || placeAt(rooms, first.at.x, first.at.y + 1)) continue; // the way in is there
    const trails = wander(tiles, [last, first], PASSAGES, seed);
    if (!trails.length) continue;
    furnish(tiles, rooms, halls, random);
    return {
      seed, castle: true, map: tiles.map(row => row.join('')), rooms: rooms.map(size), ruins: [], trails, last: size(last), court: null,
      start: { x: middle(first).x, y: (first.y + first.h - 1.5) * T }, exit: middle(last), chests, bushes: [],
    };
  }
}

// Columns along the hallways, and columns or pieces of wall in the rooms. The middle of a room stays free, and so do two tiles along its walls.
function furnish(tiles: string[][], rooms: Room[], halls: Room[], random: () => number) {
  const put = (x: number, y: number, ch: string) => { if (tiles[y][x] === '.') tiles[y][x] = ch; };
  const column = (x: number, y: number) => { // with open floor all around
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (tiles[y + j]?.[x + i] !== '.') return;
    tiles[y][x] = 'r';
  };
  for (const r of rooms) {
    const mx = r.x + Math.floor(r.w / 2), my = r.y + Math.floor(r.h / 2), plan = Math.floor(random() * 3); // the middle is where four tiles meet
    if (plan === 0) for (let x = mx - 2; x > r.x + 1; x -= 3) for (const y of [my - 4, my + 3]) { column(x, y); column(2 * mx - 1 - x, y); } // two rows of columns
    if (plan === 1) for (const dx of [-1, 1]) for (const dy of [-1, 1]) { // a corner of wall on each side of the middle
      const x = dx < 0 ? mx - 5 : mx + 4, y = dy < 0 ? my - 4 : my + 3;
      for (let i = 0; i < 3; i++) { put(x - i * dx, y, '#'); if (i < 2) put(x, y - i * dy, '#'); }
    }
    if (plan === 2) for (let x = r.x + 3; x < r.x + r.w - 3; x++) { // two long walls with a way through in different places
      if (x < r.x + r.w - 6) put(x, my - 4, '#');
      if (x > r.x + 5) put(x, my + 3, '#');
    }
  }
  for (const h of halls) {
    const along = h.h === WIDE, long = along ? h.w : h.h;
    for (let k = 1; k < long; k += 4) for (const side of [2, WIDE - 3]) column(h.x + (along ? k : side), h.y + (along ? side : k));
  }
}

// Narrow paths, 3 tiles wide, that wind through the forest between the rooms and hallways. Each leaves from any open place, also from
// another trail, and turns after every piece. About half end in a small clearing, and the others come out somewhere else. Three tiles of forest stay
// between a trail and everything beside it. None touches the barred rooms, such as the last one, so they never lead straight to the way out. In the castle they are hidden passages.
function wander(tiles: string[][], barred: Room[], most: number, seed: number) {
  const random = seeded(seed ^ 0x1b56c4e9), int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const floor = tiles.flatMap((row, y) => row.flatMap((ch, x) => (ch === '.' ? [[x, y]] : []))), trails: Room[][] = [];
  const fill = (r: Room, ch: string) => { for (let j = r.y; j < r.y + r.h; j++) tiles[j].fill(ch, r.x, r.x + r.w); };
  for (let tries = 0; tries < 6000 && trails.length < most; tries++) {
    let [x, y] = floor[int(0, floor.length - 1)], [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][int(0, 3)];
    // The tiles from one distance to another ahead of x, y, and this many to each side.
    const strip = (from: number, to: number, side: number): Room => ({
      x: dx ? Math.min(x + dx * from, x + dx * to) : x - side, y: dy ? Math.min(y + dy * from, y + dy * to) : y - side,
      w: dx ? to - from + 1 : 2 * side + 1, h: dy ? to - from + 1 : 2 * side + 1,
    });
    const all = (r: Room, ch: string) => { for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) if (tiles[j]?.[i] !== ch) return false; return true; };
    const isBarred = () => barred.some(r => x >= r.x - 4 && x < r.x + r.w + 4 && y >= r.y - 4 && y < r.y + r.h + 4);
    if (!all(strip(0, 1, 2), '.') || !all(strip(2, 2, 3), '#') || isBarred()) continue;

    const dug: Room[] = [], [sx, sy] = [x, y], legs = int(3, LEGS);
    const dig = (r: Room) => { fill(r, '.'); dug.push(r); };
    let done = false;
    while (!done && dug.length < legs) {
      let free = 1; // how far ahead there is only forest
      while (free < 14 && all(strip(free + 1, free + 1, 4), '#')) free++;
      if (dug.length && free < 14 && free > 3 && all(strip(free + 1, free + 2, 2), '.')) { // it comes out somewhere
        const from = [x, y]; x += dx * (free + 1); y += dy * (free + 1);
        const ok = !isBarred() && Math.hypot(x - sx, y - sy) >= 16; // not right beside where it began
        [x, y] = from;
        if (ok) { dig(strip(2, free, 1)); done = true; }
        break;
      }
      const long = Math.min(int(5, 10), free - 3);
      if (long < 5) break;
      dig(strip(2, long, 1));
      x += dx * (long - 1); y += dy * (long - 1);
      const turn = random() < 0.5 ? 1 : -1; [dx, dy] = [dy * turn, -dx * turn];
    }
    if (!done && dug.length > 1 && (trails.length % 2 || tries > 4000)) for (const turn of [1, -1]) { // a clearing beside the end of the last piece
      if (all(strip(2, 11, 6), '#')) { dig(strip(2, 8, 3)); done = true; break; }
      if (turn > 0) [dx, dy] = [-dx, -dy];
    }
    if (done) trails.push(dug); else for (const r of dug) fill(r, '#');
    if (done) for (const r of dug) for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) floor.push([i, j]);
  }
  return trails;
}

// Takes the straight lines out of a finished map: corners are cut off, walls bulge outward, and things stand in the rooms.
// It has its own rolls, and never closes a way through or joins two places that were apart.
function soften(tiles: string[][], rooms: Room[], ruins: Room[], trails: Room[][], last: Room, court: Room, seed: number) {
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
      if (onTrail(trails, x, y)) k = 2; // or a turn would be too tight to walk
      if (inside(court, x, y)) k = 0; // built, not grown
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
      if (oy < 0 && y === last.y - 1 && x + n > last.x && x < last.x + last.w) return; // the courtyard's walls start there
      if (inside(court, x - ox, y - oy) || inside(court, x + (n - 1) * ax - ox, y + (n - 1) * ay - oy)) return;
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
    if (Math.max(Math.abs(x - mx), Math.abs(y - my)) < 3 || (r === last && Math.hypot(x - mx, y - r.y) < 5)) continue;
    const near = (n: number, ok: (a: number, b: number) => boolean) => every(2 * n + 1, i => every(2 * n + 1, j => ok(x + i - n, y + j - n)));
    if (!near(1, (a, b) => at(a, b) === '.') || !near(2, (a, b) => inRoom(a, b) || at(a, b) !== '.') || !near(4, (a, b) => at(a, b) !== 'o' && at(a, b) !== 'r')) continue;
    tiles[y][x] = 'o'; left--;
  }
}

const inside = (r: Room, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; // all in tiles
const onTrail = (trails: Room[][], x: number, y: number) => trails.some(t => t.some(r => inside(r, x, y)));

// Trees, and more stumps and boulders, all over the rooms and hallways. Between any two, and beside a wall, there is a free tile or more,
// so there is always a way around. Near the stairs there are two. Trails are too narrow for any, and stay free.
function obstruct(tiles: string[][], clear: Point[], exit: Point, trails: Room[][], seed: number) {
  const random = seeded(seed ^ 0x5a17c3e9), floor = tiles.flatMap((row, y) => row.flatMap((ch, x) => (ch === '.' && !onTrail(trails, x, y) ? [[x, y]] : [])));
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
