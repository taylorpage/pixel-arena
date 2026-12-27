// Random dungeons. The same seed always gives the same dungeon, so the server and browser can agree on one.
import { T } from './rules.js';

// Hallways are planned on a coarse grid. Each cell is 2 tiles of floor and 2 of wall,
// so hallways that pass side by side never merge by accident.
const COLS = 11, ROWS = 8, CELL = 4, WIDE = 2, EDGE = 2;
type Cell = { x: number; y: number };
export type Dungeon = { seed: number; map: string[]; start: Cell; exit: Cell }; // start and exit are in pixels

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

// One hallway from the entrance to the exit, and a second that branches off to a dead end.
export function hallways(seed: number): Dungeon {
  const random = seeded(seed), int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));

  // Straight stretches with a left or right turn between them. Null if it runs off the grid or into a hallway.
  function hallway(from: Cell, stretches: number, taken: Cell[]): Cell[] | null {
    const cells = [from];
    let sideways = random() < 0.5;
    for (let i = 0; i < stretches; i++, sideways = !sideways) {
      const way = random() < 0.5 ? -1 : 1;
      for (let n = int(2, 4); n > 0; n--) {
        const last = cells[cells.length - 1];
        const next = sideways ? { x: last.x + way, y: last.y } : { x: last.x, y: last.y + way };
        if (next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS) return null;
        if ([...taken, ...cells].some(c => c.x === next.x && c.y === next.y)) return null;
        cells.push(next);
      }
    }
    return cells;
  }

  for (;;) { // most tries fail early and cost almost nothing
    const main = hallway({ x: int(0, COLS - 1), y: int(0, ROWS - 1) }, int(3, 5), []);
    const side = main && hallway(main[int(1, main.length - 2)], int(1, 2), main);
    if (!main || !side) continue;
    const first = main[0], last = main[main.length - 1];
    if (Math.abs(first.x - last.x) + Math.abs(first.y - last.y) < 4) continue; // it curled back to where it began
    return { seed, map: carve([main, side]), start: middle(first), exit: middle(last) };
  }
}

const corner = (c: Cell) => ({ x: EDGE + c.x * CELL, y: EDGE + c.y * CELL });
const middle = (c: Cell) => ({ x: (corner(c).x + WIDE / 2) * T, y: (corner(c).y + WIDE / 2) * T });

function carve(paths: Cell[][]) {
  const tiles = Array.from({ length: EDGE + ROWS * CELL }, () => Array<string>(EDGE + COLS * CELL).fill('#'));
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = corner(path[i - 1]), b = corner(path[i]);
    for (let y = Math.min(a.y, b.y); y < Math.max(a.y, b.y) + WIDE; y++) {
      for (let x = Math.min(a.x, b.x); x < Math.max(a.x, b.x) + WIDE; x++) tiles[y][x] = '.';
    }
  }
  return tiles.map(row => row.join(''));
}
