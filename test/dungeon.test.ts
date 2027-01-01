import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeCastle, makeDungeon, seeded, type Dungeon, type Room } from '../src/shared/dungeon.js';
import { IDLE, T, solid, spawn, stepPlayer } from '../src/shared/rules.js';

// Several tests look at the same dungeons, so each is made once.
const made: Dungeon[] = [], dungeon = (seed: number) => (made[seed] ??= makeDungeon(seed));

// Every floor tile that can be reached from the start, with the tile it was reached from. Tiles are counted row by row.
const tileOf = ({ map }: Dungeon, p: { x: number; y: number }) => Math.floor(p.y / T) * map[0].length + Math.floor(p.x / T);
function explore(d: Dungeon) {
  const all = d.map.join(''), wide = d.map[0].length, first = tileOf(d, d.start), from = new Map<number, number | null>([[first, null]]), todo = [first];
  for (const k of todo) for (const next of [k + 1, k - 1, k + wide, k - wide]) { // the edge is always wall, so this never wraps around
    if (all[next] === '.' && !from.has(next)) { from.set(next, k); todo.push(next); }
  }
  return from;
}

// The map without its side trails, which may join places that no hallway joins.
function noTrails({ map, trails }: Dungeon) {
  const tiles = map.map(row => [...row]);
  for (const r of trails.flat()) for (let y = r.y; y < r.y + r.h; y++) tiles[y].fill('#', r.x, r.x + r.w);
  return tiles.map(row => row.join(''));
}

// The rooms at the ends of each hallway. Floor outside the rooms that touches only one is a bulge in its wall.
function halls(map: string[], rooms: Room[]) {
  const open = map.map(row => [...row]), found: Set<Room>[] = [];
  const roomAt = (x: number, y: number) => rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  open.forEach((row, y) => row.forEach((ch, x) => {
    if (ch !== '.' || roomAt(x, y)) return;
    const todo = [[x, y]], ends = new Set<Room>();
    for (const [i, j] of todo) {
      const r = roomAt(i, j);
      if (open[j]?.[i] !== '.') continue;
      if (r) { ends.add(r); continue; }
      open[j][i] = '#'; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    if (ends.size > 1) found.push(ends);
  }));
  return found;
}

test('the same seed gives the same dungeon, and other seeds differ', () => {
  assert.deepEqual(makeDungeon(42), makeDungeon(42));
  assert.equal(new Set(Array.from({ length: 200 }, (_, i) => makeDungeon(i).map.join())).size, 200);
});
test('dungeons are walled in and everything can be reached', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const d = dungeon(seed), { map, exit } = d, reached = explore(d);
    assert.equal(reached.size, map.join('').split('.').length - 1, `seed ${seed} has floor nobody can reach`);
    assert.ok(reached.has(tileOf(d, exit)), `seed ${seed} has no way out`);
    let steps = 0;
    for (let k = reached.get(tileOf(d, exit)); k; k = reached.get(k)) steps++;
    assert.ok(steps >= 24, `seed ${seed} is only ${steps} tiles from start to exit`);
    assert.ok(!/\./.test(map[0] + map[map.length - 1]) && map.every(r => r[0] === '#' && r.endsWith('#')), `seed ${seed} is open at the edge`);
  }
});
test('a dungeon has 10 to 14 separate rooms, starting in one and ending in another', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const { rooms, start, last } = dungeon(seed), map = noTrails(dungeon(seed));
    assert.ok(rooms.length >= 10 && rooms.length <= 14, `seed ${seed} has ${rooms.length} rooms`);
    const holding = (p: { x: number; y: number }) => rooms.findIndex(r => p.x > r.x * T && p.x < (r.x + r.w) * T && p.y > r.y * T && p.y < (r.y + r.h) * T);
    const end = rooms.findIndex(r => r.x === last.x && r.y === last.y);
    assert.ok(holding(start) >= 0 && end >= 0 && holding(start) !== end, `seed ${seed} starts or ends in the wrong place`);
    // One hallway fewer than rooms, so no hallway touches another or runs into a room it was not meant for.
    const joined = halls(map, rooms);
    assert.equal(joined.length, rooms.length - 1, `seed ${seed} has ${joined.length} hallways`);
    assert.ok(joined.every(h => h.size === 2), `seed ${seed} has a hallway to more than two rooms`);
  }
});
test('every dead end has a chest, except the start and the stairs', () => {
  for (let seed = 0; seed < 2000; seed++) {
    const { rooms, start, last, chests } = dungeon(seed), map = noTrails(dungeon(seed));
    const within = (r: (typeof rooms)[number], p: { x: number; y: number }) => p.x > r.x * T && p.x < (r.x + r.w) * T && p.y > r.y * T && p.y < (r.y + r.h) * T;
    assert.ok(chests.length > 0, `seed ${seed} has no chests`);
    const joined = halls(map, rooms);
    for (const r of rooms) {
      const doors = joined.filter(h => h.has(r)).length;
      const expected = doors === 1 && !within(r, start) && !(r.x === last.x && r.y === last.y) ? 1 : 0;
      assert.equal(chests.filter(c => within(r, c)).length, expected, `seed ${seed} has a chest missing or in the wrong room`);
    }
  }
});
test('narrow side trails wind through the forest, free of trees, and end in a clearing or somewhere else', () => {
  let all = 0, clearings = 0;
  for (let seed = 0; seed < 500; seed++) {
    const d = dungeon(seed), { map, trails, last: den, court } = d;
    all += trails.length;
    assert.ok(trails.length >= 3, `seed ${seed} has only ${trails.length} trails`);
    for (const trail of trails) {
      assert.ok(trail.length >= 2, `seed ${seed} has a trail without a turn`);
      if (trail[trail.length - 1].w === 7 && trail[trail.length - 1].h === 7) clearings++;
      for (const r of trail) {
        assert.ok(Math.min(r.w, r.h) === 3 || (r.w === 7 && r.h === 7), `seed ${seed}: a piece of ${r.w} by ${r.h}`);
        for (let y = r.y; y < r.y + r.h; y++) assert.ok(!/[ort]/.test(map[y].slice(r.x, r.x + r.w)), `seed ${seed}: something stands on a trail`);
        assert.ok(r.x > den.x + den.w || r.x + r.w < den.x || r.y > den.y + den.h || r.y + r.h < den.y, `seed ${seed}: a trail to the last room`);
        assert.ok(r.x > court!.x + court!.w || r.x + r.w < court!.x || r.y > court!.y + court!.h || r.y + r.h < court!.y, `seed ${seed}: a trail into the courtyard`);
      }
    }
  }
  assert.ok(clearings / all > 0.3 && clearings / all < 0.9, `${clearings} of ${all} end in a clearing`);
  console.log(`${(all / 500).toFixed(1)} trails in a dungeon`);
});
test('the widest monster and a player fit through every trail', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { map, start, trails } = dungeon(seed), R = 10, STEP = 8, seen = new Set([`${start.x},${start.y}`]);
    const ring = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8) * R, Math.sin((i * Math.PI) / 8) * R]), open = map.map(row => row.replaceAll(/[ort]/g, '.'));
    for (const key of seen) {
      const [x, y] = key.split(',').map(Number);
      for (const [a, b] of [[x + STEP, y], [x - STEP, y], [x, y + STEP], [x, y - STEP]]) if (!seen.has(`${a},${b}`) && ring.every(([i, j]) => !solid(open, a + i, b + j))) seen.add(`${a},${b}`);
    }
    for (const r of trails.flat()) assert.ok(seen.has(`${Math.floor(r.x + r.w / 2) * T + 8},${Math.floor(r.y + r.h / 2) * T + 8}`), `seed ${seed}: too narrow before ${r.x}, ${r.y}`);
  }
});
test('there is a wide way from the start to the exit and to every chest', () => {
  // The radius in pixels of what must fit through: nearly a whole hallway, which is 160 wide, or less where something stands in a room.
  for (let seed = 0; seed < 40; seed++) for (const [R, things] of [[76, false], [7, true]] as const) {
    const { map: full, start, exit, chests } = makeDungeon(seed), STEP = 8, map = things ? full : full.map(row => row.replaceAll(/[ort]/g, '.'));
    const ring = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8) * R, Math.sin((i * Math.PI) / 8) * R]);
    const seen = new Set([`${start.x},${start.y}`]);
    for (const key of seen) {
      const [x, y] = key.split(',').map(Number);
      for (const [a, b] of [[x + STEP, y], [x - STEP, y], [x, y + STEP], [x, y - STEP]]) {
        if (!seen.has(`${a},${b}`) && ring.every(([i, j]) => !solid(map, a + i, b + j))) seen.add(`${a},${b}`);
      }
    }
    // The gate is in a wall, so something as wide as a hallway only gets near it.
    for (const p of [things ? exit : { x: exit.x, y: exit.y + 5 * T }, ...chests]) assert.ok(seen.has(`${p.x},${p.y}`), `seed ${seed} is narrow somewhere before ${p.x}, ${p.y}`);
  }
});
test('dungeons have slopes, bulges and things to walk around, and every slope is backed by wall', () => {
  const behind: Record<string, number[][]> = { 1: [[-1, 0], [0, -1]], 2: [[1, 0], [0, -1]], 3: [[-1, 0], [0, 1]], 4: [[1, 0], [0, 1]] };
  let things = 0;
  for (let seed = 0; seed < 300; seed++) {
    const { map } = makeDungeon(seed), all = map.join('');
    assert.ok(all.replace(/[^1-4]/g, '').length > 40, `seed ${seed} has few slopes`);
    things += all.split('o').length - 1;
    map.forEach((row, y) => [...row].forEach((ch, x) => {
      for (const [i, j] of behind[ch] ?? []) assert.equal(map[y + j][x + i], '#', `seed ${seed}: a gap behind the slope at ${x}, ${y}`);
    }));
  }
  assert.ok(things > 300, `only ${things} things`);
});
test('castle ruins stand around the stairs and in some other rooms, clear of the walls and the middle', () => {
  let rooms = 0, ruined = 0;
  for (let seed = 0; seed < 500; seed++) {
    const d = dungeon(seed), has = (r: Room, p: { x: number; y: number }) => p.x >= r.x * T && p.x < (r.x + r.w) * T && p.y >= r.y * T && p.y < (r.y + r.h) * T;
    rooms += d.rooms.length; ruined += d.ruins.length;
    assert.ok(d.ruins.some(r => r.x === d.last.x && r.y === d.last.y) && !d.ruins.some(r => has(r, d.start)), `seed ${seed}`);
    for (const r of d.ruins) {
      const pieces = d.map.slice(r.y, r.y + r.h).join('').split('r').length - 1, mx = r.x + Math.floor(r.w / 2), my = r.y + Math.floor(r.h / 2);
      assert.ok(pieces > 0, `seed ${seed} has a castle without walls`);
      for (let y = my - 3; y < my + 3; y++) assert.ok(!d.map[y].slice(mx - 3, mx + 3).includes('r'), `seed ${seed}: ruins in the middle`);
    }
    d.map.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === 'r') for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) assert.ok('.r'.includes(d.map[y + j][x + i]), `seed ${seed}: no way around ${x}, ${y}`);
    }));
  }
  assert.ok(ruined / rooms > 0.3 && ruined / rooms < 0.5, `${ruined} of ${rooms} rooms`);
});
test('a long open courtyard leads from a dead end to the gate, with room for the castle behind it', () => {
  for (let seed = 0; seed < 500; seed++) {
    const { map, rooms, last, exit, court: c, bushes } = dungeon(seed), x = exit.x / T, y = Math.floor(exit.y / T);
    assert.ok(c && y === c.y && x === c.x + c.w / 2 && c.y + c.h === last.y && c.h >= 30, `seed ${seed}: the gate is not at the end of a long courtyard`);
    assert.ok(rooms.some(r => r.x === last.x && r.y === last.y) && c.x >= last.x - 1 && c.x + c.w <= last.x + last.w, `seed ${seed}: the courtyard is not behind the last room`);
    for (let j = c.y; j < last.y; j++) { // walled in, and nothing on the road
      assert.ok(map[j].slice(x - 4, x + 4) === '........' && /^[.r]+$/.test(map[j].slice(c.x, c.x + c.w)), `seed ${seed}: something is in the way at ${j}`);
      if (j < last.y - 1) assert.ok(map[j][c.x - 1] === '#' && map[j][c.x + c.w] === '#', `seed ${seed}: a hole in the wall at ${j}`);
    }
    assert.ok(!bushes.some(b => b.y < last.y * T && b.y > c.y * T && b.x > c.x * T && b.x < (c.x + c.w) * T), `seed ${seed}: plants in the courtyard`);
    for (let j = 1; j <= 6; j++) assert.equal(map[y - j].slice(x - 5, x + 5), '##########', `seed ${seed}: something is behind the gate`);
    assert.equal(map[y].slice(x - 5, x + 5), '..........', `seed ${seed}: something is in front of the gate`);
  }
});
test('castles are walled in, everything in them can be reached, and they have chests', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const d = makeCastle(seed), { map, rooms, start, exit, chests, trails } = d, reached = explore(d);
    assert.equal(reached.size, map.join('').split('.').length - 1, `seed ${seed} has floor nobody can reach`);
    assert.ok(rooms.length >= 6 && rooms.length <= 8 && chests.length > 0 && trails.length > 0, `seed ${seed}`);
    for (const p of [start, exit, ...chests]) assert.ok(reached.has(tileOf(d, p)) && !solid(map, p.x - 5, p.y - 5) && !solid(map, p.x + 4, p.y + 4), `seed ${seed}: ${p.x}, ${p.y} is blocked`);
    assert.ok(Math.hypot(start.x - exit.x, start.y - exit.y) > 20 * T, `seed ${seed} is too short`);
    assert.ok(map.every(r => r[0] === '#' && r.endsWith('#')) && !/[^#]/.test(map[0] + map[map.length - 1]), `seed ${seed} is open at the edge`);
  }
  assert.deepEqual(makeCastle(42), makeCastle(42));
});
test('slopes let you slide along them at about walking speed, and never let you in', () => {
  const map = ['########', '#1....2#', '#......#', '#......#', '#......#', '#3....4#', '########'];
  // Pushing straight left or up into the slope at the top left, from beside it.
  for (const [x, y, from] of [[-1, 0, { x: 40, y: 27 }], [0, -1, { x: 27, y: 40 }]] as const) {
    const p = Object.assign(spawn(0, { level: 1, shield: false }), from);
    let slid = 0;
    for (let t = 0; t < 40; t++) {
      const before = { x: p.x, y: p.y };
      stepPlayer(p, { ...IDLE, x, y }, true, map);
      const gone = Math.hypot(p.x - before.x, p.y - before.y);
      assert.ok(gone < 1.4, 'sliding must not be faster than walking');
      if (gone && (x ? p.y !== before.y : p.x !== before.x)) slid++;
    }
    assert.ok(slid > 3, 'it should slide');
  }
  for (let seed = 0; seed < 30; seed++) {
    const d = makeDungeon(seed), p = Object.assign(spawn(0, { level: 1, shield: false, speed: 2.5 }), d.start), random = seeded(seed);
    let way = 0;
    for (let t = 0; t < 3000; t++) {
      if (t % 25 === 0) way = random() * 7;
      stepPlayer(p, { ...IDLE, x: Math.cos(way), y: Math.sin(way) }, true, d.map);
      for (const [i, j] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) assert.ok(!solid(d.map, p.x + i, p.y + j), `seed ${seed}: inside a wall at ${p.x}, ${p.y}`);
    }
  }
});
test('walking into a boulder takes you around it', () => {
  const map = ['##########', '#........#', '#........#', '#...o....#', '#........#', '#........#', '##########'];
  const p = Object.assign(spawn(0, { level: 1, shield: false }), { x: 40, y: 60 });
  for (let t = 0; t < 100; t++) stepPlayer(p, { ...IDLE, x: 1 }, true, map);
  assert.ok(p.x > 90, `stopped at ${p.x}, ${p.y}`);
});
test('a player can walk from the start to the exit', () => {
  for (let seed = 0; seed < 50; seed++) {
    const d = makeDungeon(seed), from = explore(d), path: number[][] = [];
    for (let k: number | null = tileOf(d, d.exit), wide = d.map[0].length; k; k = from.get(k)!) path.unshift([(k % wide + 0.5) * T, (Math.floor(k / wide) + 0.5) * T]);
    const p = Object.assign(spawn(0, { level: 1, shield: false }), d.start);
    for (const [x, y] of path) {
      for (let t = 0; t < 60 && Math.hypot(x - p.x, y - p.y) > 1; t++) stepPlayer(p, { ...IDLE, x: (x - p.x) / 2, y: (y - p.y) / 2 }, true, d.map);
    }
    assert.ok(Math.hypot(d.exit.x - p.x, d.exit.y - p.y) < T, `seed ${seed}: stopped at ${p.x}, ${p.y}`);
  }
});
test('bushes grow in every dungeon, on open floor and away from the start, stairs and chests', () => {
  let all = 0;
  for (let seed = 0; seed < 500; seed++) {
    const { map, bushes, start, exit, chests } = dungeon(seed);
    all += bushes.length;
    assert.ok(bushes.length > 20, `seed ${seed} has only ${bushes.length} bushes`);
    assert.equal(new Set(bushes.map(b => `${b.x},${b.y}`)).size, bushes.length, `seed ${seed} has two bushes in one place`);
    for (const b of bushes) {
      for (const [i, j] of [[0, 0], [T, 0], [-T, 0], [0, T], [0, -T]]) assert.ok('.ot'.includes(map[(b.y + j - T / 2) / T][(b.x + i - T / 2) / T]) && !solid(map, b.x, b.y), `seed ${seed}: a bush in a wall`);
      assert.ok([start, exit, ...chests].every(p => Math.hypot(p.x - b.x, p.y - b.y) >= 3 * T), `seed ${seed}: a bush in the way`);
    }
  }
  console.log(`${Math.round(all / 500)} bushes in a dungeon`);
});
test('trees and other things stand in the way everywhere, with space around each, and more by the stairs', () => {
  let trees = 0;
  for (let seed = 0; seed < 300; seed++) {
    const { map, exit } = dungeon(seed), found = map.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === 't' ? [[x, y]] : [])));
    trees += found.length;
    assert.ok(found.length > 150, `seed ${seed} has only ${found.length} trees`);
    for (const [x, y] of found) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const by = Math.max(Math.abs(i), Math.abs(j)) === 1 || Math.hypot(exit.x / T - x, exit.y / T - y) < 12; // a tree there is never within reach of the closer ones
      if ((i || j) && by) assert.ok(!'ort'.includes(map[y + j]?.[x + i] ?? '#'), `seed ${seed}: too close at ${x}, ${y}`);
      if ((i || j) && Math.max(Math.abs(i), Math.abs(j)) === 1) assert.equal(map[y + j][x + i], '.');
    }
  }
  console.log(`${Math.round(trees / 300)} trees in a dungeon`);
});
