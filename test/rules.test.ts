import assert from 'node:assert/strict';
import { ITEMS, POWER, RARITIES, itemStats, loadoutOf, newRarity } from '../src/shared/items.js';
import { test } from 'node:test';
import { Fight } from '../src/shared/fight.js';
import { IDLE, MAX_LEVEL, RULES, applyHit, levelFor, spawn, stepPlayer, xpForLevel, type Face } from '../src/shared/rules.js';

const pair = (face: Face) => {
  const a = spawn(0, { level: 1, shield: true }), d = spawn(1, { level: 1, shield: true });
  Object.assign(a, { x: 100, y: 90, face: 'right' }); Object.assign(d, { x: 116, y: 90, face, blocking: true });
  return { a, d };
};
test('a shield stops hits from the front and staggers the attacker', () => {
  const { a, d } = pair('left');
  assert.equal(applyHit(a, d).type, 'block');
  assert.equal(d.hp, d.max); assert.equal(a.stagger, RULES.parryStagger);
});
test('hits from the side or behind do full damage', () => {
  for (const f of ['right', 'up', 'down'] as Face[]) { const { a, d } = pair(f); assert.equal(applyHit(a, d).type, 'hurt'); assert.ok(d.hp < d.max); }
});
test('holding block breaks your guard, and it must refill before you can block again', () => {
  const p = spawn(0, { level: 1, shield: true });
  let t = 0; while (!p.broken && t < 600) { stepPlayer(p, { ...IDLE, block: true }); t++; }
  assert.ok(t > 150 && t < 240, `broke after ${t} ticks`);
  for (let i = 0; i < 60; i++) stepPlayer(p, { ...IDLE, block: true });
  assert.equal(p.blocking, false);
  for (let i = 0; i < 300; i++) stepPlayer(p, IDLE);
  stepPlayer(p, { ...IDLE, block: true }); assert.equal(p.blocking, true);
});
test('each level needs 100 more XP than the last, up to the highest level', () => {
  assert.deepEqual([0, 99, 100, 299, 300].map(levelFor), [1, 1, 2, 2, 3]);
  for (let l = 1; l < MAX_LEVEL; l++) {
    assert.equal(xpForLevel(l + 1) - xpForLevel(l), 100 * l);
    assert.equal(levelFor(xpForLevel(l + 1) - 1), l);
    assert.equal(levelFor(xpForLevel(l + 1)), l + 1);
  }
  assert.equal(xpForLevel(MAX_LEVEL), 4500);
  assert.equal(levelFor(2_000_000_000), MAX_LEVEL);
});
test('gear adds to stats, and starter gear changes nothing', () => {
  const item = (key: string, worn = true) => ({ id: key, key, rarity: newRarity(key), slot: worn ? 'weapon' as const : null }); // any slot counts as worn
  const wear = (...items: ReturnType<typeof item>[]) => spawn(0, loadoutOf({ level: 1, items }));
  const plain = spawn(0, { level: 1, shield: true });
  assert.deepEqual(wear(item('training-sword'), item('wooden-shield')), plain);
  const geared = wear(item('iron-sword'), item('iron-armor'), item('iron-helm'), item('power-ring'), item('health-charm'), item('steel-sword', false), item('gone-from-the-game'), item('toString'));
  assert.equal(geared.atk, plain.atk + 4); assert.equal(geared.def, plain.def + 4);
  assert.equal(geared.max, plain.max + 7); assert.equal(geared.hp, geared.max); assert.equal(geared.shield, false);
});
test('rarer copies have better bonuses, never worse penalties, and the saved rarity decides', () => {
  assert.ok(RARITIES.every((r, i) => !i || POWER[r] > POWER[RARITIES[i - 1]]));
  for (const key of Object.keys(ITEMS)) {
    const all = RARITIES.map(rarity => itemStats({ key, rarity })! as Record<string, unknown>);
    assert.deepEqual(all[0], ITEMS[key]);
    for (const [k, n] of Object.entries(ITEMS[key])) if (typeof n === 'number') all.forEach((kind, i) => {
      const now = kind[k] as number;
      if (n < 0 || ['speed', 'revive', 'slay'].includes(k)) assert.equal(now, n);
      else if (i) assert.ok(now > n && now >= (all[i - 1][k] as number), `${key} ${k}`);
    });
  }
  const sword = (rarity: (typeof RARITIES)[number]) => loadoutOf({ level: 1, items: [{ id: 'a', key: 'cursed-greatsword', rarity, slot: 'weapon' }] });
  assert.deepEqual(RARITIES.map(r => sword(r).atk), [8, 9, 10, 11, 12]); assert.equal(sword('legendary').hp, -10);
});
test('no shield means no blocking', () => {
  const p = spawn(0, { level: 1, shield: false }); stepPlayer(p, { ...IDLE, block: true }); assert.equal(p.blocking, false);
});
const started = () => {
  const f = new Fight();
  f.join('a', { level: 1, shield: true }, 'A');
  f.join('b', { level: 1, shield: true }, 'B');
  while (f.phase !== 'fight') f.step();
  return f;
};
test('speed hacks and bad messages do nothing useful', () => {
  const f = started(), x0 = f.slots[0]!.p.x; let seq = 0;
  for (const bad of [null, 5, {}, { seq: 'x' }, { seq: NaN }, { seq: 1, x: Infinity, y: 'up', view: {} }]) f.input('a', bad);
  seq = 1;
  for (let i = 0; i < 30; i++) { for (let k = 0; k < 5; k++) f.input('a', { seq: ++seq, view: f.tick, x: 99, y: 0 }); f.step(); }
  const moved = f.slots[0]!.p.x - x0;
  assert.ok(moved > 10 && moved <= (30 + 15) * RULES.walk + 0.01, `moved ${moved}`);
});
test('each fight reports its result once, with who fought', () => {
  const f = new Fight(), ends: [string[], number][] = [];
  f.onEnd = (fighters, winner) => ends.push([fighters, winner]);
  f.join('a', { level: 1, shield: true }, 'A'); f.join('b', { level: 1, shield: true }, 'B');
  while (f.phase === 'count') f.step();
  for (const s of f.slots) s!.p.hp = 0;
  f.step(); f.step();
  assert.deepEqual(ends, [[['a', 'b'], -1]]); // a draw
  f.rematch('a'); f.rematch('b'); f.leave('a'); f.leave('b');
  assert.deepEqual(ends.slice(1), [[['a', 'b'], 1]]); // quitting loses, and leaving afterwards changes nothing
});
test('the crystal and the feather do nothing in the arena', () => {
  const items = ['life-crystal', 'swift-feather'].map((key, i) => ({ id: key, key, rarity: 'legendary' as const, slot: i ? 'accessory2' as const : 'accessory1' as const }));
  const f = new Fight(); f.join('a', loadoutOf({ level: 1, items }), 'A');
  assert.deepEqual([f.slots[0]!.p.endless, f.slots[0]!.p.speed, f.slots[0]!.p.phase], [false, 1, false]);
});
test('leaving a fight loses it', () => {
  const f = started(); f.leave('a'); assert.equal(f.phase, 'over'); assert.equal(f.winner, 1);
  assert.equal(f.join('c', { level: 2, shield: true }, 'C'), 0); assert.equal(f.phase, 'count');
});
const POTION = { id: 'p', key: 'healing-potion', rarity: 'common' as const, slot: 'usable' as const };
test('a usable item works in the arena: one press heals once, then it has to recharge', () => {
  const f = new Fight(), { heal, wait } = ITEMS['healing-potion'].use!; let seq = 0;
  f.join('a', loadoutOf({ level: 1, items: [POTION] }), 'A'); f.join('b', { level: 1, shield: true }, 'B');
  const step = (use: boolean) => { f.input('a', { seq: ++seq, view: f.tick, ...IDLE, use }); f.input('b', { seq, view: f.tick, ...IDLE, use }); f.step(); return f.snapshot().events.filter(e => e.type === 'use').map(e => [e.who, e.n]); };
  const { p } = f.slots[0]!, foe = f.slots[1]!.p;
  step(true); assert.equal(p.cool, 0, 'not during the countdown'); step(false);
  while (f.phase === 'count') step(false);
  const me = f.slots[0]!.p, gain = Math.round(me.max * heal!);
  assert.deepEqual(step(true), [[0, 0]]); assert.equal(me.cool, 0, 'nothing is wasted at full health'); step(false);
  me.hp = 10; foe.hp = 10; me.stagger = 5;
  assert.deepEqual(step(true), [], 'not while staggered'); me.stagger = 0; step(false);
  assert.deepEqual(step(true), [[0, gain]]); assert.equal(me.hp, 10 + gain); assert.equal(foe.hp, 10, 'nobody heals without an item');
  for (let t = 0; t < wait - 1; t++) assert.deepEqual(step(t % 2 === 1), []);
  step(false); assert.equal(me.cool, 0);
  me.hp = me.max - 3; assert.deepEqual(step(true), [[0, 3]], 'never past full');
  for (let t = 0; t < wait + 60; t++) step(true);
  assert.equal(me.hp, me.max); assert.equal(me.cool, 0, 'holding the button does not repeat it');
});
