import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIOMES } from '../src/client/biomes.js';
import { COLD, STANDS, mounds, sections } from '../src/shared/biomes.js';
import { makeDungeon } from '../src/shared/dungeon.js';

test('every forest has each biome, always in the same places, and the way to the castle is the pine forest', () => {
  assert.equal(STANDS.length, BIOMES.length);
  for (let seed = 1; seed <= 40; seed++) {
    const d = makeDungeon(seed), parts = sections(d), again = sections(d), seen = new Set<number>();
    d.map.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '#') return;
      const weights = parts.weights(i, j), kind = parts.at(i, j);
      assert.ok(Math.abs(weights.reduce((a, b) => a + b) - 1) < 1e-9);
      assert.ok(weights[kind] > 0);
      assert.equal(again.at(i, j), kind);
      if (weights[kind] === 1) seen.add(kind);
    }));
    assert.equal(seen.size, BIOMES.length, `dungeon ${seed} has only ${[...seen]}`);
    for (const g of mounds(d)) assert.ok(parts.at(g.x, g.y - 1) === COLD, `dungeon ${seed}: a grave outside the cold wood`);
    const c = d.court!;
    for (let j = c.y; j < c.y + c.h; j++) for (let i = c.x; i < c.x + c.w; i++) assert.equal(parts.weights(i, j)[0], 1, `dungeon ${seed}, courtyard`);
    assert.equal(parts.at(Math.floor(d.last.x + d.last.w / 2), Math.floor(d.last.y + d.last.h / 2)), 0);
  }
});
