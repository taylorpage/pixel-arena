import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hallways, type Dungeon } from '../src/shared/dungeon.js';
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

test('the same seed gives the same hallways, and other seeds differ', () => {
  assert.deepEqual(hallways(42), hallways(42));
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => hallways(i).map.join())).size, 200);
});
test('hallways are walled in and everything can be reached', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const d = hallways(seed), { map, start, exit } = d, reached = explore(d);
    assert.equal(reached.size, map.join('').split('.').length - 1, `seed ${seed} has floor nobody can reach`);
    assert.ok(reached.has(`${Math.floor(exit.x / T)},${Math.floor(exit.y / T)}`), `seed ${seed} has no way out`);
    assert.ok(Math.abs(exit.x - start.x) + Math.abs(exit.y - start.y) >= 16 * T, `seed ${seed} starts near the exit`);
    assert.ok(!/\./.test(map[0] + map[map.length - 1]) && map.every(r => r[0] === '#' && r.endsWith('#')), `seed ${seed} is open at the edge`);
  }
});
test('a player can walk from the start to the exit', () => {
  for (let seed = 0; seed < 50; seed++) {
    const d = hallways(seed), from = explore(d), path: number[][] = [];
    for (let k: string | null = `${Math.floor(d.exit.x / T)},${Math.floor(d.exit.y / T)}`; k; k = from.get(k)!) path.unshift(k.split(',').map(n => (Number(n) + 0.5) * T));
    const p = Object.assign(spawn(0, { level: 1, shield: false }), d.start);
    for (const [x, y] of path) {
      for (let t = 0; t < 60 && Math.hypot(x - p.x, y - p.y) > 1; t++) stepPlayer(p, { ...IDLE, x: (x - p.x) / 2, y: (y - p.y) / 2 }, true, d.map);
    }
    assert.ok(Math.hypot(d.exit.x - p.x, d.exit.y - p.y) < T, `seed ${seed}: stopped at ${p.x}, ${p.y}`);
  }
});
