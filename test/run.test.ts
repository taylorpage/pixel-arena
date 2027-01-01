import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BEETLE, FOREST, KNIGHT, SKELETON, beetle, forester, healthFor, hitBeetle, kindOf, skeleton, stepBeetle, under, type Beetle, type ForestKind } from '../src/shared/beetle.js';
import { itemColors } from '../src/client/art.js';
import { bonus } from '../src/client/gear.js';
import { ITEMS, SLOTS, itemStats, loadoutOf, luckOf, newRarity, pickLoot, worthOf, slotsFor, type Item, type RunItem } from '../src/shared/items.js';
import { IDLE, MAP, RULES, T, solid, move, spawn, stepPlayer, xpForLevel, type Input, type Player } from '../src/shared/rules.js';
import { mounds } from '../src/shared/biomes.js';
import { BUSH, CHEST, GATE, GRAVES, REVIVE, Run } from '../src/shared/run.js';
import { NetGame } from '../src/client/net.js';
import { trainer } from './trainer.js';

const STARTER: Item[] = [{ id: 'sword', key: 'training-sword', rarity: 'common', slot: 'weapon' }, { id: 'shield', key: 'wooden-shield', rarity: 'common', slot: 'shield' }];
let ids = 0;
const newId = () => `found-${++ids}`;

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
  const run = new Run('a', 'Bot', shield ? STARTER : STARTER.slice(0, 1), xpForLevel(level), () => seed, () => seed + 5000, newId), act = trainer(blocks);
  let given = 0, seq = 0; const met = new Set(run.monsters);
  run.onXp = n => { given += n; };
  while (!run.over && run.tick < 60 * 1200) {
    run.input({ seq: ++seq, view: run.tick, ...act(run.dungeon, run.p, run.monsters, run.drops) });
    run.step();
    for (const b of run.monsters) met.add(b);
    for (const b of run.monsters) assert.ok(!solid(run.dungeon.map, b.x, b.y), `seed ${seed}: a beetle left the floor`);
  }
  return { run, given, met: [...met] }; // met: the monsters of the forest, and of the castle if the bot got there
}
test('each beetle gives its XP once, and training wins dungeons', () => {
  let won = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { run, given, met } = play(seed), prizes = met.filter(b => b.hp <= 0).reduce((sum, b) => sum + kindOf(b).xp, 0);
    assert.ok(run.over, `seed ${seed} never ended`);
    assert.equal(run.monsters.length, (run.dungeon.castle ? 3 : 4) * (run.dungeon.rooms.length - 1) - run.monsters.filter(b => !b.kind).length + (run.dungeon.castle ? 0 : 1));
    assert.equal(given, prizes); assert.equal(run.earned, given);
    if (run.won) won++;
  }
  assert.ok(won >= 30, `a careful player won only ${won} of 40`);
});
test('beating a beetle gives back a quarter of your health, never more than full', () => {
  for (const [hp, after] of [[10, 20], [35, 40], [40, 40]]) {
    const run = new Run('a', 'Bot', STARTER, 0, () => 1, () => 1, newId), b = run.monsters[0];
    run.p.x = b.x - 15; run.p.y = b.y; run.p.face = 'right'; run.p.hp = hp; b.hp = 1;
    for (let seq = 1; seq < 30; seq++) { run.input({ seq, view: run.tick, ...IDLE, attack: seq === 1 }); run.step(); }
    assert.equal(b.hp, 0); assert.equal(run.p.hp, after);
    assert.equal(run.snapshot().events.find(e => e.type === 'heal')?.n, after - hp || undefined);
  }
});
test('walking into a chest raises health once, until the dungeon ends', () => {
  let seed = 0;
  const run = new Run('a', 'Bot', STARTER, 0, () => ++seed, () => 7, newId), at = run.dungeon.chests[0], events: string[] = [];
  run.monsters = []; run.p.hp = 15; run.contents[0] = null; // a heart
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
// Through the gate, then to the stairs in the castle, without meeting anyone.
function leave(run: Run) {
  for (const castle of [false, true]) {
    assert.deepEqual([run.dungeon.castle, run.over], [castle, false]);
    run.key = true; run.monsters = []; Object.assign(run.p, run.dungeon.exit); run.step();
  }
}
test('the gate leads into the castle, and everything you have comes along', () => {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId); let kept = 0;
  run.onEscape = () => { kept++; };
  run.items.push({ id: 'x', key: 'iron-sword', rarity: 'common', slot: null, found: true });
  Object.assign(run.p, { hp: 17, max: 50, mana: 3 }); run.gold = 2; run.earned = 9; run.cut.add(1); run.key = true; run.monsters = [];
  Object.assign(run.p, run.dungeon.exit); run.step();
  const s = run.snapshot().dungeon!;
  assert.deepEqual([run.over, kept, s.castle, s.seed], [false, 0, true, 3], 'the castle is not the end');
  assert.deepEqual([run.p.hp, run.p.max, Math.floor(run.p.mana), s.loot, s.gold, s.xp, s.cut, s.drops], [17, 50, 3, ['iron-sword'], 2, 9, [], []]);
  assert.deepEqual([run.p.x, run.p.y], [run.dungeon.start.x, run.dungeon.start.y]);
  assert.ok(run.monsters.length > 10 && run.monsters.every(b => !solid(run.dungeon.map, b.x, b.y) && Math.hypot(b.x - run.p.x, b.y - run.p.y) > 5 * T));
  assert.ok(s.opened.length > 0 && !s.opened.includes(true) && run.contents.some(c => c));
  run.p.hp = 0; run.step();
  assert.deepEqual([run.over, run.won, kept], [true, false, 0], 'dying in the castle loses everything');
  for (let t = 0; t < 60; t++) run.step();
  run.again(); assert.equal(run.dungeon.castle, false);
});
test('the door of the castle needs the key, which only the knight has', () => {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), { p, dungeon: { exit } } = run, events: string[] = []; let seq = 0;
  const step = (input: Partial<Input> = {}) => { run.input({ seq: ++seq, view: run.tick, ...IDLE, ...input }); run.step(); events.push(...run.snapshot().events.map(e => e.type)); };
  const guard = run.monsters.find(b => b.kind === 'knight')!;
  run.monsters = []; Object.assign(p, exit);
  for (let t = 0; t < 30; t++) step();
  assert.deepEqual([run.dungeon.castle, run.snapshot().dungeon!.key, events.filter(e => e === 'locked').length], [false, false, 1], 'shut, and it says so once');
  run.monsters = [guard]; guard.hp = 1; Object.assign(p, { x: guard.x, y: guard.y + 25, face: 'up' });
  for (let t = 0; t < 12; t++) step({ attack: !t });
  assert.equal(guard.hp, 0); assert.deepEqual(run.drops.map(d => d.kind), ['key']); assert.equal(run.key, false, 'it has to be picked up');
  Object.assign(p, exit); step(); assert.equal(run.dungeon.castle, false);
  Object.assign(p, { x: guard.x, y: guard.y }); step();
  assert.deepEqual([run.key, run.drops.length, events.filter(e => e === 'key').length], [true, 0, 1]);
  Object.assign(p, exit); step(); assert.equal(run.dungeon.castle, true);
  for (let t = 0; t < 60; t++) step();
  run.again(); assert.deepEqual([run.dungeon.castle, run.key], [false, false], 'a new dungeon needs a new key');
});
test('the swift feather takes you into the castle past a living knight, without the key', () => {
  const run = new Run('a', 'Bot', [...STARTER, { id: 'f', key: 'swift-feather', rarity: 'legendary', slot: 'accessory1' }], 0, () => 3, () => 7, newId), { p, dungeon: { exit } } = run, guard = run.monsters.at(-1)!;
  assert.equal(guard.kind, 'knight');
  Object.assign(p, { x: exit.x, y: exit.y + 20 * T });
  for (let seq = 1; seq < 300 && !run.dungeon.castle; seq++) { run.input({ seq, view: run.tick, ...IDLE, y: -1 }); run.step(); }
  assert.ok(run.dungeon.castle && !run.key && !run.over && guard.hp === guard.max);
});
test('the knight stands alone before the gate, and goes back there when you get away', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { monsters, dungeon: { map, exit, court } } = new Run('a', 'Bot', STARTER, 0, () => seed, () => 7, newId), knights = monsters.filter(b => b.kind === 'knight'), [k] = knights;
    assert.equal(knights.length, 1); assert.deepEqual([k.x, k.y], [exit.x, exit.y + GATE.post]);
    assert.ok(Math.abs(k.y - exit.y) < 6 * T && monsters.every(b => b === k || b.y < exit.y || b.x < court!.x * T || b.x > (court!.x + court!.w) * T || Math.hypot(b.x - exit.x, b.y - exit.y) >= GATE.quiet), `seed ${seed}: he has company`);
    assert.ok([-KNIGHT.hw, KNIGHT.hw].every(x => [-KNIGHT.hh, KNIGHT.hh].every(y => !solid(map, k.x + x, k.y + y))));
  }
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), k = run.monsters.at(-1)!, { map } = run.dungeon, p = { ...run.p, endless: true };
  for (const side of [-4, 0, 3]) {
    Object.assign(p, { x: k.post!.x + side * T, y: k.post!.y + 7 * T });
    let far = 0;
    for (let t = 0; t < 600; t++) { stepBeetle(k, p, map, t, () => 0); far = Math.max(far, Math.hypot(k.x - k.post!.x, k.y - k.post!.y)); }
    assert.ok(far > 2 * T, 'he comes for you');
    p.y += 12 * T;
    for (let t = 0; t < 1200; t++) stepBeetle(k, p, map, t, () => 0);
    assert.ok(Math.hypot(k.x - k.post!.x, k.y - k.post!.y) <= 1 && k.face === 'down', `stopped at ${k.x - k.post!.x}, ${k.y - k.post!.y}`);
  }
});
test('the browser changes to the castle together with the server', () => {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), n = new NetGame(), net = n as unknown as { room: unknown; receive(s: unknown): void };
  net.room = { sessionId: 'a', connection: { isOpen: false } };
  net.receive(run.snapshot());
  assert.deepEqual(n.dungeon, run.dungeon);
  run.key = true; run.monsters = []; Object.assign(run.p, run.dungeon.exit); run.step(); net.receive(run.snapshot());
  assert.ok(n.dungeon!.castle); assert.deepEqual(n.dungeon, run.dungeon);
  assert.deepEqual([n.mine!.x, n.mine!.y], [run.p.x, run.p.y], 'you must appear at the door, not slide there');
  assert.equal(n.monsters.length, run.monsters.length);
  const before = n.dungeon; run.step(); net.receive(run.snapshot()); assert.equal(n.dungeon, before, 'the map is made only once');
});
// Opens the first chest, which holds a sword, then leaves by the castle or dies.
function loot(survives: boolean) {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), kept: RunItem[][] = [], { chests: [at] } = run.dungeon;
  run.onEscape = items => { kept.push(items); };
  run.monsters = []; run.contents[0] = 'iron-sword';
  const sent = JSON.stringify(run.snapshot());
  Object.assign(run.p, { x: at.x, y: at.y }); run.step();
  const carrying = run.snapshot(), before = kept.length;
  if (survives) leave(run); else run.p.hp = 0;
  for (let t = 0; t < 10; t++) run.step();
  return { run, kept, sent, carrying, before };
}
test('gear is kept once by taking the stairs, and not before', () => {
  const { run, kept, sent, carrying, before } = loot(true);
  assert.ok(!sent.includes('iron-sword') && !sent.includes('contents'), 'the browser must not learn what is in a closed chest');
  assert.deepEqual(carrying.dungeon!.loot, ['iron-sword']); assert.equal(carrying.events.find(e => e.type === 'loot')?.item, 'iron-sword');
  assert.equal(run.p.max, 40); assert.equal(before, 0);
  assert.ok(run.won); assert.deepEqual(kept.map(items => items.filter(i => i.found).map(i => i.key)), [['iron-sword']]);
});
test('gear is lost by dying, or by asking for a new dungeon', () => {
  const { run, kept } = loot(false);
  assert.ok(run.over && !run.won); assert.deepEqual(kept, []);
  run.again(); assert.deepEqual(run.loot, []);
  run.items.push({ id: 'x', key: 'iron-sword', rarity: 'common', slot: null, found: true });
  for (let t = 0; t < 60; t++) run.step();
  run.again(); assert.deepEqual([run.loot, kept], [[], []]);
});
test('the gear menu stops everything, and picks up exactly where it left off', () => {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), b = run.monsters[0];
  run.dungeon.map = run.dungeon.map.map(row => row.replaceAll(/[^#]/g, '.')); // no tree in the way
  Object.assign(run.p, { x: b.x - 60, y: b.y }); run.step();
  run.input({ seq: 1, view: run.tick, ...IDLE, x: 1 });
  const frozen = () => JSON.stringify([run.p, run.monsters]), before = frozen(), x = run.p.x;
  run.pause(true);
  for (let t = 0; t < 200; t++) run.step();
  assert.equal(frozen(), before); assert.equal(run.snapshot().ack[0], 0);
  run.pause(false); run.step();
  assert.ok(run.p.x > x, 'an input that arrived before the pause still counts'); assert.equal(run.snapshot().ack[0], 1);
});
test('gear changes stats at once, only in the menu, and never heals', () => {
  const run = new Run('a', 'Bot', [...STARTER, { id: 'cap', key: 'leather-cap', rarity: 'common', slot: null }, { id: 'steel', key: 'steel-sword', rarity: 'epic', slot: null }], 0, () => 3, () => 7, newId), { p } = run;
  run.equip('cap', 'head'); assert.equal(p.max, 40);
  run.pause(true); p.max += CHEST.hp; p.hp = 45; // opened a heart
  run.equip('cap', 'head'); assert.deepEqual([p.hp, p.max], [45, 52]);
  run.equip('steel', 'weapon'); assert.equal(p.atk, 10);
  assert.deepEqual(run.snapshot().gear[0], { head: 'leather-cap', weapon: 'steel-sword', shield: 'wooden-shield' });
  assert.deepEqual(run.snapshot().rarity[0], { head: 'common', weapon: 'epic', shield: 'common' });
  p.hp = 52; run.equip('cap', null); assert.deepEqual([p.hp, p.max], [50, 50]);
  run.equip('cap', 'head'); assert.deepEqual([p.hp, p.max], [50, 52]);
  run.equip('shield', null); assert.equal(p.shield, false);
  const before = JSON.stringify(run.items);
  for (const [id, to] of [['steel', null], ['cap', 'feet'], ['nothing', 'head'], ['cap', 'pocket']] as const) run.equip(id, to as never);
  assert.equal(JSON.stringify(run.items), before);
});
test('the crystal and the feather work in dungeons: hits still land, and speed alone does not take you through walls', () => {
  const relics: Item[] = [{ id: 'crystal', key: 'life-crystal', rarity: 'legendary', slot: null }, { id: 'feather', key: 'swift-feather', rarity: 'legendary', slot: null }];
  const run = new Run('a', 'Bot', [...STARTER, ...relics], 0, () => 3, () => 7, newId), { p } = run, b = run.monsters[0];
  run.pause(true); run.equip('crystal', 'accessory1'); run.equip('feather', 'accessory2'); run.pause(false);
  assert.deepEqual([p.endless, p.speed], [true, 2.5]);
  run.dungeon.map = run.dungeon.map.map(row => row.replaceAll(/[ort]/g, '.')); // nothing in the way
  Object.assign(p, { x: b.x - 30, y: b.y, face: 'left' });
  let hurt = 0;
  for (let t = 0; t < 1200; t++) { run.step(); hurt += run.snapshot().events.filter(e => e.type === 'hurt' && e.n).length; }
  assert.ok(hurt > 1, 'the beetle should land hits'); assert.equal(p.hp, p.max); assert.equal(run.over, false);
  const runner = { ...spawn(0, { level: 1, shield: false, speed: 2.5 }) }, walker = spawn(0, { level: 1, shield: false }), from = walker.x;
  for (const q of [runner, walker]) for (let t = 0; t < 10; t++) stepPlayer(q, { ...IDLE, x: 1 });
  assert.ok(Math.abs((runner.x - from) / (walker.x - from) - 2.5) < 0.01);
  for (let t = 0; t < 600; t++) {
    stepPlayer(runner, { ...IDLE, x: Math.sin(t / 40) * 2, y: Math.cos(t / 23) * 2 });
    assert.equal(MAP[Math.floor(runner.y / T)][Math.floor(runner.x / T)], '.');
  }
});
// A dungeon with one beetle just to the player's right, wearing these items as well as the starter gear.
function wearing(...keys: string[]) {
  const worn: Item[] = keys.map((key, i) => ({ id: key, key, rarity: newRarity(key), slot: slotsFor(ITEMS[key].type)[ITEMS[key].type === 'accessory' ? i % 2 : 0] }));
  const run = new Run('a', 'Bot', [...STARTER.filter(s => !worn.some(w => w.slot === s.slot)), ...worn], 0, () => 1, () => 1, newId), b = run.monsters[0], { p } = run;
  run.monsters = [b]; b.t = 9999;
  run.dungeon.map = run.dungeon.map.map(row => row.replaceAll(/[ort]/g, '.')); run.dungeon.bushes = []; // nothing in the way
  Object.assign(p, { x: b.x - 15, y: b.y, face: 'right' });
  let seq = 0;
  const step = (attack = false, block = false) => { run.input({ seq: ++seq, view: run.tick, ...IDLE, attack, block }); run.step(); return run.snapshot().events; };
  const swing = () => Array.from({ length: 30 }, (_, i) => step(i === 0)).flat();
  const charge = (block = false) => { Object.assign(b, { mode: 'charge', t: 20, dx: -1, dy: 0 }); return step(false, block); };
  return { run, p, b, step, swing, charge };
}
test('sword effects: health back with each hit, and double damage', () => {
  const vampire = wearing('vampire-blade', 'vampire-fang'); vampire.p.hp = 10; vampire.swing();
  assert.equal(vampire.p.hp, 15);
  vampire.p.hp = vampire.p.max; vampire.b.x = vampire.p.x + 15; vampire.swing();
  assert.equal(vampire.p.hp, vampire.p.max);
  const plain = wearing('assassin-blade'), lucky = wearing('assassin-blade');
  (plain.run as any).random = () => 0.99; (lucky.run as any).random = () => 0;
  const n = plain.swing().find(e => e.type === 'hit')!.n!;
  assert.equal(lucky.swing().find(e => e.type === 'crit')!.n, 2 * n);
});
test('thorns hurt a beetle that hits you or your shield, and can beat it, but not after you fall', () => {
  for (const block of [false, true]) {
    const { b, charge, run } = wearing('spiked-shield', 'thorn-ring'), before = b.hp;
    assert.ok(charge(block).some(e => e.type === (block ? 'block' : 'hurt')));
    assert.equal(b.hp, before - 10); assert.equal(run.earned, 0);
    b.hp = 1; Object.assign(run.p, { safe: 0, vx: 0, vy: 0 }); Object.assign(b, { x: run.p.x + 15, y: run.p.y, vx: 0, vy: 0 }); charge(block);
    assert.equal(b.hp, 0); assert.equal(run.earned, BEETLE.xp);
  }
  const last = wearing('thorn-ring'); last.p.hp = 1; last.b.hp = 1; last.charge();
  assert.deepEqual([last.run.over, last.run.won, last.b.hp], [true, false, 1]);
});
test('a second life works once per dungeon', () => {
  const { run, p, step } = wearing('phoenix-feather');
  p.hp = 0; assert.ok(step().some(e => e.type === 'revive'));
  assert.deepEqual([run.over, p.hp, p.safe], [false, p.max * REVIVE.hp, REVIVE.safe]);
  p.hp = 0; step(); assert.equal(run.over, true);
  for (let t = 0; t < 60; t++) run.step();
  run.again(); run.p.hp = 0; run.step(); assert.equal(run.over, false);
});
test('XP, healing, hearts and slow healing grow with gear', () => {
  const { run, p, b, swing, step } = wearing('wizard-hat', 'healer-gloves', 'troll-ring');
  p.hp = 10; b.hp = 1; swing();
  assert.equal(run.earned, 5); assert.equal(p.hp, 10 + Math.round(p.max * 0.36));
  p.hp = 10; for (let t = 0; t < 605; t++) step();
  assert.equal(p.hp, 14);
  run.pause(true); for (let t = 0; t < 600; t++) run.step();
  assert.equal(p.hp, 14);
  const lover = wearing('heart-locket'), [at] = lover.run.dungeon.chests; lover.run.contents[0] = null;
  Object.assign(lover.p, { x: at.x, y: at.y }); lover.step();
  assert.equal(lover.p.max, 62);
});
test('effects start and stop as gear changes', () => {
  const { run, p, step } = wearing('phoenix-feather');
  run.pause(true); run.equip('phoenix-feather', null); run.pause(false);
  p.hp = 0; step(); assert.equal(run.over, true);
});
test('a chest find has a rarity, which is kept by the stairs', () => {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), { chests: [at] } = run.dungeon, kept: RunItem[] = [];
  run.onEscape = items => { kept.push(...items.filter(i => i.found)); };
  run.monsters = []; run.contents[0] = 'dragon-armor';
  Object.assign(run.p, { x: at.x, y: at.y }); run.step();
  assert.equal(run.snapshot().events.find(e => e.type === 'loot')?.rarity, 'legendary');
  leave(run);
  assert.deepEqual(kept.map(i => [i.key, i.rarity]), [['dragon-armor', 'legendary']]);
  assert.ok(run.items.every(i => i.rarity), 'the next dungeon still knows it');
});
test('the swift feather takes you through everything but the edge of the map, and taking it off never leaves you in a wall', () => {
  const run = new Run('a', 'Bot', [...STARTER, { id: 'f', key: 'swift-feather', rarity: 'legendary', slot: 'accessory1' }], 0, () => 3, () => 7, newId), { p } = run;
  const { map } = run.dungeon, wide = map[0].length * T, high = map.length * T; let seq = 0, inWall = 0;
  const walk = (x: number, y: number) => { run.input({ seq: ++seq, view: run.tick, ...IDLE, x, y }); run.step(); };
  run.monsters = []; run.dungeon.chests = []; run.opened = [];
  for (const [x, y] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) for (let t = 0; t < 900; t++) {
    const before = { x: p.x, y: p.y }; walk(x, y);
    const gone = Math.hypot(p.x - before.x, p.y - before.y), edge = p.x <= T || p.y <= T || p.x >= wide - T || p.y >= high - T;
    assert.ok(edge || Math.abs(gone - RULES.walk * 2.5) < 0.01, `slowed to ${gone} at ${p.x}, ${p.y}`);
    if (solid(map, p.x, p.y)) inWall++;
  }
  assert.ok(inWall > 500); assert.deepEqual([p.x, p.y], [wide - T, high - T]);
  run.pause(true); run.equip('f', null);
  assert.ok(!p.phase && [[-5, -5], [4, -5], [-5, 4], [4, 4]].every(([i, j]) => !solid(map, p.x + i, p.y + j)), 'left inside a wall');
  const at = { x: p.x, y: p.y }; run.equip('f', 'accessory1'); run.equip('f', null);
  assert.deepEqual({ x: p.x, y: p.y }, at, 'on open ground nothing moves you');
});
test('ITEMS.md lists every item as it is in the game', () => {
  const page = readFileSync(new URL('../ITEMS.md', import.meta.url), 'utf8');
  for (const [key, { name, rarity, chest }] of Object.entries(ITEMS)) {
    const row = `| ${name} | \`${key}\` | ${rarity} | ${bonus(itemStats({ key, rarity })!)} | ${chest === false ? 'never' : luckOf({ key, rarity })} |`;
    assert.ok(page.includes(row), `ITEMS.md needs this row:\n${row}`);
  }
});
test('every item has art, and no outfit takes a stat too low', () => {
  for (const key of Object.keys(ITEMS)) assert.ok(itemColors(key), `${key} has no art`);
  for (const stat of ['hp', 'atk', 'def'] as const) {
    const items = SLOTS.map((slot, i): Item => {
      const [key] = Object.entries(ITEMS).filter(([, k]) => slotsFor(k.type).includes(slot)).sort(([, a], [, b]) => (a[stat] ?? 0) - (b[stat] ?? 0))[0];
      return { id: String(i), key, rarity: newRarity(key), slot };
    });
    const { p } = new Run('a', 'Bot', items, 0, () => 1, () => 1, newId);
    assert.ok(p.max > 0 && p.atk > 0 && p.def > -12, `lowest ${stat}: ${loadoutOf({ level: 1, items })[stat]}`);
  }
});
test('what you wear is kept by the stairs, and goes back to before if you fall', () => {
  for (const survives of [true, false]) {
    const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), { chests: [at] } = run.dungeon, saved: [RunItem[], boolean][] = [];
    run.onEscape = (items, moved) => { saved.push([items, moved]); };
    run.monsters = []; run.contents[0] = 'iron-sword';
    Object.assign(run.p, { x: at.x, y: at.y }); run.step();
    const found = run.items.find(i => i.found)!;
    run.pause(true); run.equip(found.id, 'weapon'); run.pause(false);
    assert.equal(run.p.atk, 7); assert.equal(saved.length, 0);
    if (survives) leave(run); else run.p.hp = 0;
    for (let t = 0; t < 60; t++) run.step();
    run.pause(true); assert.equal(run.paused, false, 'there is nothing to pause once it is over');
    assert.deepEqual(saved.map(([items, moved]) => [items.find(i => i.slot === 'weapon')!.id, moved]), survives ? [[found.id, true]] : []);
    run.again();
    assert.equal(run.p.atk, survives ? 7 : 5); assert.deepEqual(run.loot, []);
    assert.equal(run.items.length, survives ? 3 : 2);
  }
});
test('every dungeon has gear, about half the other chests do, and items with more luck are found more', () => {
  let seed = 0; const found: Record<string, number> = {}; let chests = 0, gear = 0;
  for (let i = 0; i < 1500; i++) {
    const { contents } = new Run('a', 'Bot', STARTER, 0, () => ++seed, () => seed * 31, newId);
    assert.ok(contents.some(c => c), `dungeon ${seed} has no gear`);
    chests += contents.length;
    for (const key of contents) if (key) { gear++; found[key] = (found[key] ?? 0) + 1; }
  }
  assert.deepEqual(Object.keys(found).sort(), Object.keys(ITEMS).filter(k => ITEMS[k].chest !== false).sort());
  assert.ok(gear / chests > 0.5 && gear / chests < 0.75, `${gear} of ${chests} chests`);
  assert.ok(found['leather-cap'] > 2 * found['steel-sword']);
});
test('the better the bonuses, the lower the luck, and chests follow the luck', () => {
  const all = Object.keys(ITEMS).map(key => { const i = { key, rarity: newRarity(key) }; return { key, worth: worthOf(i), luck: luckOf(i) }; });
  for (const a of all) {
    assert.ok(Number.isInteger(a.luck) && a.luck >= 1 && a.luck <= 100, `${a.key}: ${a.luck}`);
    for (const b of all) if (a.worth > b.worth) assert.ok(a.luck <= b.luck, `${a.key} is better than ${b.key} but has more luck`);
  }
  assert.ok(luckOf({ key: 'iron-sword', rarity: 'legendary' }) < luckOf({ key: 'iron-sword', rarity: 'common' }), 'a rarer copy is better, so it has less');
  const inChests = all.filter(i => ITEMS[i.key].chest !== false), total = inChests.reduce((n, i) => n + i.luck, 0), found: Record<string, number> = {};
  for (let n = 0; n < total; n++) { const key = pickLoot((n + 0.5) / total); found[key] = (found[key] ?? 0) + 1; }
  assert.deepEqual(found, Object.fromEntries(inChests.map(i => [i.key, i.luck])));
});
test('a bear slams the ground around it, which a shield can stop and distance avoids', () => {
  for (const [far, blocking, type] of [[30, false, 'hurt'], [30, true, 'block'], [60, false, 'slam']] as const) {
    const p = { ...spawn(0, { level: 1, shield: true }), x: 100, y: 92, face: 'right' as const, blocking }, b = forester('bear', 100 + far, 92, 1);
    Object.assign(b, { mode: 'slam', t: 5 });
    assert.equal(until(b, p, t => !!t)!.type, type);
  }
});
test('the master sword beats anything in one hit, and only when worn', () => {
  const beetles = wearing('master-sword'); beetles.b.max = beetles.b.hp = 5000; beetles.swing();
  assert.equal(beetles.b.hp, 0);
  const weak = wearing('iron-sword'); weak.run.items.push({ id: 'm', key: 'master-sword', rarity: 'legendary', slot: null }); weak.b.max = weak.b.hp = 5000; weak.swing();
  assert.ok(weak.b.hp > 0 && weak.b.hp < 5000);
  assert.equal(ITEMS['master-sword'].chest, false);
});
// One beetle on each side of the player, who has a full bar of mana.
function between() {
  const run = new Run('a', 'Bot', STARTER, 0, () => 3, () => 7, newId), { p } = run, sides = [-20, 20].map(x => ({ ...beetle(p.x + x, p.y, 1), t: 9999 }));
  run.monsters = sides; p.face = 'right';
  let seq = 0;
  const press = (input: Partial<Input>, ticks = 30) => { for (let i = 0; i < ticks; i++) { run.input({ seq: ++seq, view: run.tick, ...IDLE, ...(i ? {} : input) }); run.step(); } };
  return { run, p, sides, press };
}
test('a spin attack costs mana, hits all around, once each, and goes through shells', () => {
  const plain = between(); plain.press({ attack: true });
  assert.deepEqual(plain.sides.map(b => b.max - b.hp), [0, 2]); assert.equal(plain.p.mana, 20);
  const { p, sides, press } = between();
  press({ spin: true }, 1); assert.ok(p.spin); assert.ok(p.mana > 9.9 && p.mana < 10.1);
  press({}, 30);
  assert.deepEqual(sides.map(b => b.max - b.hp), [5, 5]); assert.ok(!p.spin && !p.swing);
  assert.ok(sides[0].x < p.x - 20 && sides[1].x > p.x + 20, 'it pushes them outward');
});
test('mana runs out, comes back with time and with each monster beaten, and grows with the level', () => {
  const { run, p, sides, press } = between(); run.monsters = [];
  press({ spin: true }); press({ spin: true }); press({ spin: true }, 1);
  assert.ok(!p.swing && p.mana < 10, 'too little for a third');
  const before = p.mana; press({}, 120); assert.ok(Math.abs(p.mana - before - 2) < 0.1);
  run.monsters = [sides[1]]; sides[1].hp = 1; sides[1].x = p.x + 15; sides[1].y = p.y; p.mana = 0;
  press({ attack: true }); assert.ok(p.mana > 4 && p.mana < 5);
  press({}, 60 * 30); assert.equal(p.mana, 20);
  assert.equal(new Run('a', 'Bot', STARTER, xpForLevel(10), () => 3, () => 7, newId).p.maxMana, 56);
});
test('there is no mana in the arena, so no spin attacks', () => {
  const p = spawn(0, { level: 10, shield: true });
  for (let t = 0; t < 600; t++) assert.equal(stepPlayer(p, { ...IDLE, spin: t % 2 === 0 }), false);
  assert.deepEqual([p.mana, p.maxMana, p.spin, p.swing], [0, 0, false, 0]);
});
test('levels gained count from the next dungeon, which starts fresh', () => {
  let seed = 0;
  const run = new Run('a', 'Bot', STARTER, 98, () => ++seed, () => 7, newId), b = run.monsters[0], view = () => run.tick;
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
// A player just left of a bush, facing it, with one swing.
function mow(seed = 3, roll = 7) {
  const run = new Run('a', 'Bot', STARTER, 0, () => seed, () => roll, newId), at = run.dungeon.bushes[0];
  run.monsters = []; run.dungeon.bushes = [at];
  Object.assign(run.p, { x: at.x - 15, y: at.y, face: 'right' });
  for (let seq = 1; seq < 30; seq++) { run.input({ seq, view: run.tick, ...IDLE, attack: seq === 1 }); run.step(); }
  return { run, at };
}
test('bushes fall to one swing, and leave a heart, a coin or nothing', () => {
  const left: Record<string, number> = {};
  for (let roll = 0; roll < 1000; roll++) {
    const { run } = mow(3, roll), kind = run.drops[0]?.kind ?? 'nothing';
    assert.deepEqual(run.snapshot().dungeon!.cut, [0]); assert.ok(run.drops.length <= 1);
    left[kind] = (left[kind] ?? 0) + 1;
  }
  assert.ok(Math.abs(left.heart / 1000 - BUSH.heart) < 0.015 && Math.abs(left.coin / 1000 - BUSH.coin) < 0.015, JSON.stringify(left));
});
test('a heart from a bush waits until you are hurt, and never heals past full', () => {
  for (const [hp, after] of [[40, 40], [10, 14], [38, 40]]) {
    const { run, at } = mow();
    run.drops = [{ ...at, kind: 'heart' }]; run.p.hp = hp; run.step();
    assert.equal(run.drops.length, 1, 'too far away');
    run.p.x = at.x; run.step();
    assert.deepEqual([run.p.hp, run.p.max, run.drops.length], [after, 40, hp === 40 ? 1 : 0]);
  }
});
test('gold is kept once by taking the stairs, and lost by dying or a new dungeon', () => {
  for (const survives of [true, false]) {
    const { run, at } = mow(), kept: number[] = [];
    run.onEscape = (_items, _moved, gold) => { kept.push(gold); };
    run.drops = [{ ...at, kind: 'coin' }]; run.p.x = at.x; run.step(); run.step();
    assert.deepEqual([run.gold, run.drops.length, kept.length], [1, 0, 0]);
    if (survives) leave(run); else run.p.hp = 0;
    for (let t = 0; t < 10; t++) run.step();
    assert.deepEqual(kept, survives ? [1] : []);
    run.again(); assert.deepEqual([run.gold, run.cut.size, run.drops.length], [0, 0, 0]);
  }
});
test('bushes slow you down until they are cut', () => {
  const walk = (cut: boolean) => {
    const { run, at } = mow();
    if (!cut) run.cut.clear();
    run.dungeon.map = run.dungeon.map.map(row => row.replaceAll(/[^#]/g, '.')); run.drops = [];
    Object.assign(run.p, { x: at.x - 3, y: at.y });
    for (let seq = 100; seq < 104; seq++) { run.input({ seq, view: run.tick, ...IDLE, x: 1 }); run.step(); }
    return run.p.x - at.x + 3;
  };
  const free = walk(true), slowed = walk(false);
  assert.ok(Math.abs(slowed / free - RULES.brushWalk) < 0.01, `${slowed} of ${free}`);
});
test('health follows from the XP a monster gives, and only the bear has more than a beetle', () => {
  for (const level of [1, 5, 10]) for (const kind of Object.keys(FOREST) as ForestKind[]) {
    const m = forester(kind, 0, 0, level), b = beetle(0, 0, level);
    assert.deepEqual([m.hp, m.max], [healthFor(FOREST[kind].xp, level), healthFor(FOREST[kind].xp, level)]);
    assert.equal(m.hp / FOREST[kind].xp, b.hp / BEETLE.xp); assert.ok(m.atk <= b.atk && m.hp < b.hp === (kind !== 'bear'));
  }
  assert.deepEqual([1, 10].map(level => beetle(0, 0, level).hp), [40, 148]); // as before
});
test('most monsters are forest monsters, of every kind, and beetles are few', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { monsters, dungeon: { map, start, rooms } } = new Run('a', 'Bot', STARTER, 0, () => seed, () => 7, newId), small = monsters.filter(m => m.kind && m.kind !== 'knight' && m.kind !== 'skeleton'), risen = monsters.filter(m => m.kind === 'skeleton').length;
    const beetles = monsters.filter(m => !m.kind).length;
    assert.ok(beetles >= 2 && beetles <= 3 && small.length + risen >= 10 * beetles, `seed ${seed}: ${beetles} beetles, ${small.length} others`); assert.equal(new Set(small.map(m => m.kind)).size, Object.keys(FOREST).length); assert.equal(monsters.length, 4 * (rooms.length - 1) - beetles + 1);
    for (const m of small) assert.ok(!solid(map, m.x, m.y) && Math.hypot(m.x - start.x, m.y - start.y) >= 8 * T, `seed ${seed}`);
  }
});
test('each forest monster attacks in its own way, and a shield stops it', () => {
  for (const kind of Object.keys(FOREST) as ForestKind[]) for (const blocking of [false, true]) {
    const p = { ...spawn(0, { level: 1, shield: true }), x: 100, y: 92, blocking }, m = forester(kind, 126, 92, 1), modes = new Set<string>();
    const e = until(m, p, type => { modes.add(m.mode); return type === 'block' || type === 'hurt'; })!;
    assert.equal(e.type, blocking ? 'block' : 'hurt', kind); assert.equal(modes.has('slam'), kind === 'stumpling' || kind === 'bear');
    assert.equal(p.hp, blocking ? p.max : p.max - m.atk);
  }
});
test('a skeleton waits in its grave until you come close, then climbs out, and cannot be hit before', () => {
  const p = { ...spawn(0, { level: 1, shield: true }), x: 130 - SKELETON.wake - 4, y: 92 }, s = skeleton(130, 92, 1);
  for (let t = 0; t < 300; t++) assert.equal(stepBeetle(s, p, MAP, t, () => 0), null);
  assert.equal(s.mode, 'buried'); assert.ok(under(s));
  p.x += 8;
  assert.equal(stepBeetle(s, p, MAP, 0, () => 0)?.type, 'rise');
  for (let t = 0; t < SKELETON.climb - SKELETON.out; t++) { assert.ok(under(s)); stepBeetle(s, p, MAP, t, () => 0); }
  assert.ok(!under(s)); assert.equal(s.mode, 'rise');
  for (let t = 0; t < SKELETON.out; t++) stepBeetle(s, p, MAP, t, () => 0);
  assert.equal(s.mode, 'walk'); assert.deepEqual([s.x, s.y], [130, 92]);
});
test('a skeleton swings its sword at what is in front of it, and a shield stops that', () => {
  for (const blocking of [false, true]) {
    const p = { ...spawn(0, { level: 1, shield: true }), x: 100, y: 92, blocking }, s = { ...skeleton(130, 92, 1), mode: 'walk' as const };
    assert.equal(until(s, p, type => type === 'block' || type === 'hurt')!.type, blocking ? 'block' : 'hurt');
    assert.equal(p.hp, blocking ? p.max : p.max - s.atk); assert.equal(s.mode as string, blocking ? 'stun' : 'rest');
  }
  const p = { ...spawn(0, { level: 1, shield: true }), x: 100, y: 92 }, s: Beetle = { ...skeleton(130, 92, 1), mode: 'walk' };
  until(s, p, type => type === 'charge');
  p.x = s.x + 14; // behind it
  for (let t = 0; t < SKELETON.chargeTicks; t++) assert.equal(stepBeetle(s, p, MAP, t, () => 0), null);
  assert.equal(p.hp, p.max); assert.equal(s.mode, 'rest');
});
test('skeletons lie only in graves, away from the start, and none in the castle', () => {
  let most = 0, all = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = new Run('a', 'Bot', STARTER, 0, () => seed, () => 7, newId), { dungeon: d } = run, graves = new Set(mounds(d).map(g => `${g.x},${g.y}`));
    const found = run.monsters.filter(m => m.kind === 'skeleton');
    for (const s of found) assert.ok(s.mode === 'buried' && graves.has(`${Math.floor(s.x / T)},${Math.floor(s.y / T)}`) && !solid(d.map, s.x, s.y) && Math.hypot(s.x - d.start.x, s.y - d.start.y) >= GRAVES.clear, `seed ${seed}`);
    most = Math.max(most, found.length); all += found.length;
    run.key = true; Object.assign(run.p, d.exit); run.step();
    assert.ok(run.dungeon.castle && !run.monsters.some(m => m.kind === 'skeleton'));
  }
  assert.ok(all / 60 >= 4 && most <= GRAVES.most, `${all / 60} in a dungeon, ${most} at most`);
});
test('a body wider than a tree trunk cannot walk through it', () => {
  const hw = 12, hh = 9;
  const map = Array.from({ length: 12 }, (_, y) => (y % 11 ? `#..........${y === 5 ? 't' : '.'}..........#` : '#'.repeat(23)));
  const tree = { x: 11.5 * T, y: 5.5 * T };
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, b = { x: tree.x + Math.cos(a) * 60, y: tree.y + Math.sin(a) * 45 };
    for (let t = 0; t < 400; t++) {
      move(b, Math.sign(tree.x - b.x) * 0.7, Math.sign(tree.y - b.y) * 0.7, map, hw, hh);
      assert.ok(Math.abs(b.x - tree.x) > T / 2 + hw - 1 || Math.abs(b.y - tree.y) > T / 2 + hh - 1, `it stands in the tree, coming from ${k}`);
    }
  }
});
test('a usable item works in dungeons, and swapping it does not skip the wait', () => {
  const { run, p } = wearing('healing-potion'), { heal, wait } = ITEMS['healing-potion'].use!; let seq = 1000;
  run.monsters = [];
  const press = () => { run.input({ seq: ++seq, view: 0, ...IDLE, use: true }); run.step(); run.input({ seq: ++seq, view: 0, ...IDLE }); run.step(); return run.snapshot().events.filter(e => e.type === 'use').map(e => e.n); };
  p.hp = 1; const gain = Math.round(p.max * heal!);
  assert.deepEqual(press(), [gain]); assert.equal(p.hp, 1 + gain); assert.equal(p.cool, wait - 1);
  run.pause(true); run.equip('healing-potion', null); assert.equal(p.item, '');
  run.equip('healing-potion', 'weapon'); assert.equal(p.item, '', 'it only goes in its own slot'); run.pause(false);
  assert.deepEqual(press(), []);
  run.pause(true); run.equip('healing-potion', 'usable'); run.pause(false);
  assert.deepEqual(press(), []); assert.ok(p.cool > 0 && p.cool < wait);
  p.cool = 1; p.hp = 1; assert.deepEqual(press(), [gain]);
});
test('the courtyard crystal takes you from the forest to the courtyard, out of reach of the knight, and does nothing in the castle', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const crystal: Item = { id: 'c', key: 'courtyard-crystal', rarity: 'legendary', slot: 'usable' };
    const run = new Run('a', 'Bot', [...STARTER, crystal], 0, () => seed, () => 7, newId), { p } = run, guard = run.monsters.at(-1)!;
    run.monsters = [guard]; let n = 0;
    const press = () => { run.input({ seq: ++n, view: 0, ...IDLE, use: true }); run.step(); run.input({ seq: ++n, view: 0, ...IDLE }); run.step(); return run.snapshot().events.filter(e => e.type === 'use').map(e => e.n); };
    assert.deepEqual(press(), [1]);
    const c = run.dungeon.court!, { map } = run.dungeon;
    assert.ok(p.x / T > c.x && p.x / T < c.x + c.w && p.y / T > c.y && p.y / T < c.y + c.h, `seed ${seed}: not in the courtyard`);
    assert.ok([[-5, -5], [5, -5], [-5, 5], [5, 5]].every(([x, y]) => !solid(map, p.x + x, p.y + y)), `seed ${seed}: stuck`);
    const at = { x: guard.x, y: guard.y }; for (let t = 0; t < 120; t++) run.step();
    assert.deepEqual({ x: guard.x, y: guard.y }, at, 'the knight has not noticed you'); assert.equal(run.dungeon.castle, false);
    run.key = true; Object.assign(p, run.dungeon.exit); run.step(); assert.equal(run.dungeon.castle, true);
    const before = { x: p.x, y: p.y }; p.cool = 0;
    assert.deepEqual(press(), [0]); assert.deepEqual({ x: p.x, y: p.y }, before);
  }
});
