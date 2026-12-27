import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeDungeon, type Dungeon } from '../src/shared/dungeon.js';
import { IDLE, T, spawn, stepPlayer } from '../src/shared/rules.js';

// Every floor tile that can be reached from the start, with the tile it was reached from.
function explore({ map, start }: Dungeon) {
  const first = `${Math.floor(start.x / T)},${Math.floor(start.y / T)}`, from = new Map<string, string | null>([[first, null]]);
  for (const key of from.keys()) {
    const [x, y] = key.split(',').map(Number);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (map[b]?.[a] === '.' && !from.has(`${a},${b}`)) from.set(`${a},${b}`, key);
    }
  }
  return from;
}

test('the same seed gives the same dungeon, and other seeds differ', () => {
  assert.deepEqual(makeDungeon(42), makeDungeon(42));
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => makeDungeon(i).map.join())).size, 200);
});
test('dungeons are walled in and everything can be reached', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const d = makeDungeon(seed), { map, exit } = d, reached = explore(d);
    assert.equal(reached.size, map.join('').split('.').length - 1, `seed ${seed} has floor nobody can reach`);
    assert.ok(reached.has(`${Math.floor(exit.x / T)},${Math.floor(exit.y / T)}`), `seed ${seed} has no way out`);
    let steps = 0;
    for (let k = reached.get(`${Math.floor(exit.x / T)},${Math.floor(exit.y / T)}`); k; k = reached.get(k)) steps++;
    assert.ok(steps >= 24, `seed ${seed} is only ${steps} tiles from start to exit`);
    assert.ok(!/\./.test(map[0] + map[map.length - 1]) && map.every(r => r[0] === '#' && r.endsWith('#')), `seed ${seed} is open at the edge`);
  }
});
test('a dungeon has 10 to 14 separate rooms, starting in one and ending in another', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const { map, rooms, start, exit } = makeDungeon(seed);
    assert.ok(rooms.length >= 10 && rooms.length <= 14, `seed ${seed} has ${rooms.length} rooms`);
    const holding = (p: { x: number; y: number }) => rooms.findIndex(r => p.x > r.x * T && p.x < (r.x + r.w) * T && p.y > r.y * T && p.y < (r.y + r.h) * T);
    assert.ok(holding(start) >= 0 && holding(exit) >= 0 && holding(start) !== holding(exit), `seed ${seed} starts or ends in the wrong place`);
    // One hallway fewer than rooms, so no hallway touches another or runs into a room it was not meant for.
    const open = map.map(row => [...row]);
    for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) open[y].fill('#', r.x, r.x + r.w);
    let halls = 0;
    open.forEach((row, y) => row.forEach((ch, x) => {
      if (ch !== '.') return;
      halls++;
      const todo = [[x, y]];
      for (const [i, j] of todo) if (open[j]?.[i] === '.') { open[j][i] = '#'; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    }));
    assert.equal(halls, rooms.length - 1, `seed ${seed} has ${halls} hallways`);
  }
});
test('every dead end has a chest, except the start and the stairs', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const { map, rooms, start, exit, chests } = makeDungeon(seed);
    const within = (r: (typeof rooms)[number], p: { x: number; y: number }) => p.x > r.x * T && p.x < (r.x + r.w) * T && p.y > r.y * T && p.y < (r.y + r.h) * T;
    assert.ok(chests.length > 0, `seed ${seed} has no chests`);
    for (const r of rooms) {
      let open = 0; // floor tiles just outside the room: 3 for each hallway
      for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) if (map[y][x] === '.') open++;
      for (let y = r.y; y < r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) if (map[y][x] === '.') open++;
      const expected = open === 3 && !within(r, start) && !within(r, exit) ? 1 : 0;
      assert.equal(chests.filter(c => within(r, c)).length, expected, `seed ${seed} has a chest missing or in the wrong room`);
    }
  }
});
test('hallways are never narrower than 3 tiles', () => {
  for (let seed = 0; seed < 500; seed++) {
    const { map } = makeDungeon(seed);
    const wide = (x: number, y: number) => [0, 1, 2].every(j => [0, 1, 2].every(i => map[y + j]?.[x + i] === '.'));
    map.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') assert.ok([0, 1, 2].some(j => [0, 1, 2].some(i => wide(x - i, y - j))), `seed ${seed} is narrow at ${x}, ${y}`);
    }));
  }
});
test('a player can walk from the start to the exit', () => {
  for (let seed = 0; seed < 50; seed++) {
    const d = makeDungeon(seed), from = explore(d), path: number[][] = [];
    for (let k: string | null = `${Math.floor(d.exit.x / T)},${Math.floor(d.exit.y / T)}`; k; k = from.get(k)!) path.unshift(k.split(',').map(n => (Number(n) + 0.5) * T));
    const p = Object.assign(spawn(0, { level: 1, shield: false }), d.start);
    for (const [x, y] of path) {
      for (let t = 0; t < 60 && Math.hypot(x - p.x, y - p.y) > 1; t++) stepPlayer(p, { ...IDLE, x: (x - p.x) / 2, y: (y - p.y) / 2 }, true, d.map);
    }
    assert.ok(Math.hypot(d.exit.x - p.x, d.exit.y - p.y) < T, `seed ${seed}: stopped at ${p.x}, ${p.y}`);
  }
});
