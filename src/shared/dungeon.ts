// Random dungeons. The same seed always gives the same dungeon, so the server and browser can agree on one.
import { T } from './rules.js';

// The map is a 5 x 5 grid of places, each with space for one room, and a gap between places.
// Hallways turn only inside a gap, so they never run into another room or hallway. Sizes are in tiles.
const GRID = 5, PLACE = { w: 14, h: 10 }, GAP = 7, EDGE = 2, WIDE = 3;
type Point = { x: number; y: number };
export type Room = Point & { w: number; h: number }; // in tiles
export type Dungeon = { seed: number; map: string[]; rooms: Room[]; start: Point; exit: Point; chests: Point[] }; // start, exit and chests are in pixels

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
export function makeDungeon(seed: number): Dungeon {
  const random = seeded(seed), int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const tiles = Array.from({ length: 2 * EDGE + GRID * PLACE.h + (GRID - 1) * GAP }, () =>
    Array<string>(2 * EDGE + GRID * PLACE.w + (GRID - 1) * GAP).fill('#'));
  const dig = (x: number, y: number, w: number, h: number) => { for (let j = y; j < y + h; j++) tiles[j].fill('.', x, x + w); };

  function room(at: Point, steps: number) {
    const w = int(7, 12), h = int(5, 9);
    const x = EDGE + at.x * (PLACE.w + GAP) + int(0, PLACE.w - w), y = EDGE + at.y * (PLACE.h + GAP) + int(0, PLACE.h - h);
    dig(x, y, w, h);
    return { x, y, w, h, at, steps, halls: 0 }; // steps: how many hallways it is from the start. halls: how many lead off it
  }

  // Where a hallway leaves one room and enters the next. A sideways shift of 1 or 2 tiles would only leave a snag in the wall.
  function doors(a: number, aSize: number, b: number, bSize: number) {
    for (;;) {
      const from = a + int(0, aSize - WIDE), to = b + int(0, bSize - WIDE);
      if (from === to || Math.abs(from - to) >= WIDE) return [from, to];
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
  return {
    seed, map: tiles.map(row => row.join('')), rooms: rooms.map(({ x, y, w, h }) => ({ x, y, w, h })),
    start: middle(rooms[0]), exit: middle(last),
    chests: rooms.slice(1).filter(r => r.halls === 1 && r !== last).map(middle), // one at every dead end
  };
}

const middle = (r: Room) => ({ x: (r.x + Math.floor(r.w / 2)) * T, y: (r.y + Math.floor(r.h / 2)) * T });
