import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEETLE, beetle, hitBeetle, stepBeetle, type Beetle } from '../src/shared/beetle.js';
import { IDLE, MAP, RULES, T, spawn, xpForLevel, type Player } from '../src/shared/rules.js';
import { CHEST, Run } from '../src/shared/run.js';
import { trainer } from './trainer.js';

// The arena room, with a player on the left facing a beetle on the right.
function meet() {
  const p = { ...spawn(0, { level: 1, shield: true }), x: 60, y: 92 }, b = beetle(130, 92, 1);
  return { p, b };
}
function until(b: Beetle, p: Player, done: (type?: string) => boolean, map = MAP) {
  for (let t = 1; t < 600; t++) { const e = stepBeetle(b, p, map, t, () => 0); if (done(e?.type)) return e; }
  assert.fail('it never happened');
}

test('blocking a charge from the front stuns the beetle, and costs guard', () => {
  const { p, b } = meet(); p.blocking = true;
  assert.equal(until(b, p, type => type === 'block' || type === 'hurt')!.type, 'block');
  assert.equal(b.mode, 'stun'); assert.equal(p.hp, p.max); assert.equal(p.guard, RULES.guard - RULES.guardHit);
});
test('a charge hurts without a block, or from behind one', () => {
  for (const blocking of [false, true]) {
    const { p, b } = meet(); p.blocking = blocking; p.face = 'left';
    assert.equal(until(b, p, type => type === 'block' || type === 'hurt')!.type, 'hurt');
    assert.ok(p.hp < p.max && p.safe > 0);
  }
});
test('charging into a wall stuns the beetle', () => {
  const { p, b } = meet();
  until(b, p, type => type === 'charge');
  p.y = 40; // steps aside
  until(b, p, type => type === 'wall');
  assert.equal(b.mode, 'stun');
});
test('the shell stops most damage unless the beetle is stunned', () => {
  const { p, b } = meet();
  assert.deepEqual(hitBeetle(b, p), { n: 2, big: false });
  b.mode = 'stun';
  assert.deepEqual(hitBeetle(b, p), { n: 5, big: true });
});
test('a beetle ignores players it cannot see', () => {
  const { p, b } = meet(), walled = MAP.map(row => row.slice(0, 6) + '#' + row.slice(7));
  for (let t = 0; t < 300; t++) assert.equal(stepBeetle(b, p, walled, t, () => 0), null);
  assert.deepEqual([b.x, b.y, b.mode], [130, 92, 'walk']);
});

function play(seed: number, level = 1, blocks = true, shield = true) {
  const run = new Run('a', 'Bot', { shield }, {}, xpForLevel(level), () => seed), act = trainer(blocks);
  let given = 0, seq = 0;
  run.onXp = n => { given += n; };
  while (!run.over && run.tick < 60 * 600) {
    run.input({ seq: ++seq, view: run.tick, ...act(run.dungeon, run.p, run.monsters) });
    run.step();
    for (const b of run.monsters) assert.equal(run.dungeon.map[Math.floor(b.y / T)][Math.floor(b.x / T)], '.', `seed ${seed}: a beetle left the floor`);
  }
  return { run, given };
}
test('each beetle gives its XP once, and training wins dungeons', () => {
  let won = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { run, given } = play(seed), dead = run.monsters.filter(b => b.hp <= 0).length;
    assert.ok(run.over, `seed ${seed} never ended`);
    assert.equal(run.monsters.length, run.dungeon.rooms.length - 1);
    assert.equal(given, dead * BEETLE.xp); assert.equal(run.earned, given);
    if (run.won) won++;
  }
  assert.ok(won >= 30, `a careful player won only ${won} of 40`);
});
test('beating a beetle gives back a quarter of your health, never more than full', () => {
  for (const [hp, after] of [[10, 20], [35, 40], [40, 40]]) {
    const run = new Run('a', 'Bot', { shield: true }, {}, 0, () => 1), b = run.monsters[0];
    run.p.x = b.x - 15; run.p.y = b.y; run.p.face = 'right'; run.p.hp = hp; b.hp = 1;
    for (let seq = 1; seq < 30; seq++) { run.input({ seq, view: run.tick, ...IDLE, attack: seq === 1 }); run.step(); }
    assert.equal(b.hp, 0); assert.equal(run.p.hp, after);
    assert.equal(run.snapshot().events.find(e => e.type === 'heal')?.n, after - hp || undefined);
  }
});
test('walking into a chest raises health once, until the dungeon ends', () => {
  let seed = 0;
  const run = new Run('a', 'Bot', { shield: true }, {}, 0, () => ++seed), at = run.dungeon.chests[0], events: string[] = [];
  run.monsters = []; run.p.hp = 15;
  Object.assign(run.p, { x: at.x - 24, y: at.y });
  run.step();
  assert.deepEqual([run.p.hp, run.p.max, run.opened[0]], [15, 40, false]);
  for (let seq = 1; seq < 60; seq++) {
    run.input({ seq, view: run.tick, ...IDLE, x: seq < 20 ? 1 : seq < 40 ? -1 : 1 }); // over it, back, and over it again
    run.step(); events.push(...run.snapshot().events.map(e => e.type));
  }
  assert.deepEqual([run.p.hp, run.p.max], [15 + CHEST.hp, 40 + CHEST.hp]);
  assert.equal(events.filter(e => e === 'chest').length, 1);
  assert.deepEqual(run.snapshot().dungeon!.opened, run.dungeon.chests.map((_, i) => i === 0));
  run.again();
  assert.equal(run.p.max, 40); assert.ok(run.opened.length === run.dungeon.chests.length && !run.opened.includes(true));
});
test('levels gained count from the next dungeon, which starts fresh', () => {
  let seed = 0;
  const run = new Run('a', 'Bot', { shield: true }, {}, 98, () => ++seed), b = run.monsters[0], view = () => run.tick;
  assert.equal(run.p.level, 1);
  run.p.x = b.x - 15; run.p.y = b.y; run.p.face = 'right'; b.hp = 1;
  run.again(); // too soon after the start
  assert.equal(run.dungeon.seed, 1);
  for (let seq = 1; seq < 30; seq++) { run.input({ seq, view: view(), ...IDLE, attack: seq === 1 }); run.step(); }
  const s = run.snapshot();
  assert.deepEqual(s.events.filter(e => e.type === 'level').map(e => e.n), [2]); assert.equal(s.dungeon!.total, 102);
  assert.equal(run.earned, 4); assert.equal(run.snapshot().dungeon!.level, 2); assert.equal(run.p.level, 1);
  for (let t = 0; t < 60; t++) run.step();
  run.again();
  assert.equal(run.dungeon.seed, 2); assert.equal(run.p.level, 2); assert.equal(run.p.hp, 52); assert.equal(run.earned, 0);
  assert.ok(run.monsters.every(m => m.level === 2 && m.hp === m.max));
});
export { play };
