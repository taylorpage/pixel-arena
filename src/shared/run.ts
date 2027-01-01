// One player's trip through a dungeon, first the forest and then the castle, as the server sees it. No network code, so tests can run it directly.
import { BEETLE, FOREST, beetle, forester, hitBeetle, kindOf, knight, skeleton, stepBeetle, under, type Beetle, type ForestKind } from './beetle.js';
import { mounds } from './biomes.js';
import { Controls } from './controls.js';
import { brush, makeCastle, makeDungeon, seeded, type Dungeon } from './dungeon.js';
import type { Drop, FightEvent, Snapshot } from './fight.js';
import { gearOf, gearRarity, loadoutOf, moveItem, newRarity, NO_PERKS, perksOf, pickLoot, type Item, type Perks, type Rarity, type RunItem, type Slot } from './items.js';
import { RULES, T, TPS, freeSpot, levelFor, reaches, spawn, stats, stepPlayer, swinging, type Player } from './rules.js';
import { useItem } from './use.js';

// A chest holds a piece of gear, or a heart: more health, and a higher limit, until the dungeon ends.
// gear: the share that hold gear. Every dungeon has at least one. Distances are in pixels.
export const CHEST = { hp: 10, reach: 12, gear: 0.5 };
// Bushes fall to one hit. Some leave a small heart, which gives back a share of full health, or one gold coin.
// heart and coin: how often. wide: half a bush. Distances are in pixels.
export const BUSH = { heart: 0.025, coin: 0.035, heal: 0.1, wide: 7, reach: 12 };
// The castle's door stays shut without the key, which the knight in front of it drops. post: how far from the door he stands.
// arrive: how far from the door a courtyard crystal puts you, which is just out of the knight's sight.
// quiet: no other monster starts closer to the door, so that he fights alone. In pixels.
export const GATE = { reach: 10, post: 5 * T, quiet: 16 * T, arrive: 18 * T };
export const GRAVES = { full: 0.4, most: 14, clear: 10 * T }; // the share of graves that hold a skeleton, the most in one dungeon, and how far from the start they begin
export const REVIVE = { hp: 0.5, safe: 90 }; // the share of full health you get up with, and ticks without damage

export class Run {
  tick = 0; over = false; won = false;
  dungeon!: Dungeon; p!: Player; monsters: Beetle[] = [];
  opened: boolean[] = []; // for each of the dungeon's chests
  contents: (string | null)[] = []; // the item in each chest, null for a heart. Never send this to the browser
  cut = new Set<number>(); // which of the dungeon's bushes
  drops: Drop[] = []; // what they left on the ground
  gold = 0; // picked up here. Like gear, kept only by taking the castle's stairs
  key = false; // to the castle's door
  items: RunItem[] = []; // everything carried and worn. Changes here are only kept by taking the stairs
  paused = false; // while the player changes gear
  earned = 0; // XP in this dungeon
  onXp = (_amount: number) => {};
  // Called once, when the player gets out with gear or gold, or wearing something else. moved: what they wear has changed.
  onEscape = (_items: RunItem[], _moved: boolean, _gold: number) => {};
  private controls = new Controls();
  private events: FightEvent[] = [];
  private random!: () => number;
  private luck!: () => number; // secret rolls, for chests and bushes
  private thick!: (x: number, y: number) => boolean; // where bushes slow the player
  private started = 0;
  private knocked = false; // at the shut door, so it says so only once each time you come
  private perks: Perks = NO_PERKS; // from what is worn now
  private revived = false; // only once per dungeon
  private mending = 0; // part of the next point of health from regen
  private struck = new Set<Beetle>(); // already hit by the current swing
  private trail: { x: number; y: number }[][] = []; // where the monsters were, for lag compensation

  // xp is the character's total. nextSeed picks each new dungeon. lootSeed must stay secret and must not follow from
  // nextSeed, which the browser knows, or a player could work out what every chest holds.
  // owned is what the character has saved. newId names each item found, and it is saved under that name.
  constructor(private id: string, private name: string, private owned: Item[], private xp: number,
    private nextSeed: () => number, private lootSeed: () => number, private newId: () => string) { this.begin(); }

  get loot() { return this.items.filter(i => i.found).map(i => i.key); }

  input(m: unknown) { this.controls.receive(m); }

  // Asks for another dungeon, at any time. The wait stops a flood of requests from keeping the server busy.
  again() { if (this.over || this.tick - this.started >= TPS) this.begin(); }

  // Everything stops, including inputs that have already arrived. Those run when the player comes back.
  pause(on: boolean) { this.paused = on && !this.over; }

  // Only while paused. Health never goes up, or swapping gear back and forth would heal.
  equip(id: string, to: Slot | null) {
    const items = this.paused && moveItem(this.items, id, to);
    if (!items) return;
    const { p } = this, before = this.stats();
    this.items = items;
    const now = this.stats();
    p.max += now.hp - before.hp; // keeps what hearts have added
    p.hp = Math.min(p.hp, p.max); p.atk = now.atk; p.def = now.def;
    const { shield, speed, endless, phase, item } = this.loadout();
    if (p.phase && !phase) Object.assign(p, freeSpot(this.dungeon.map, p)); // not left inside a wall
    Object.assign(p, { shield, speed, endless, phase, item }); p.blocking &&= shield;
    this.perks = perksOf(items); // p.cool stays, or swapping items would skip the wait
  }

  step() {
    this.tick++; // even while paused, because the browser keeps its clock by it
    if (this.paused) return;
    const { p, dungeon: { map, exit, chests, bushes } } = this;
    for (const input of this.controls.take()) {
      if (stepPlayer(p, input, !this.over, map, this.thick)) { this.struck.clear(); this.emit('swing', 0); }
      const used = useItem(p, input, !this.over, this.dungeon.castle ? null : { x: exit.x, y: exit.y + GATE.arrive });
      if (used !== null) this.emit('use', 0, used);
      if (this.over || !swinging(p)) continue;
      this.monsters.forEach((b, i) => {
        if (b.hp <= 0 || under(b) || this.struck.has(b)) return;
        const at = this.seen(i) ?? b;
        if (!reaches(p, at.x, at.y, kindOf(b).hw)) return;
        this.struck.add(b);
        const { crit, leech, slay } = this.perks, lucky = crit > 0 && this.random() < crit;
        const { n, big } = hitBeetle(b, p, lucky ? 2 : 1, slay > 0);
        this.emit(lucky || slay ? 'crit' : big ? 'crack' : 'hit', -1, n, b);
        if (b.hp <= 0) this.reward(b, leech); else this.heal(leech);
      });
      bushes.forEach((b, i) => { // they stand still, so there is no lag to make up for
        if (this.cut.has(i) || !reaches(p, b.x, b.y, BUSH.wide)) return;
        this.cut.add(i); this.emit('cut', -1, undefined, b);
        const roll = this.luck();
        if (roll < BUSH.heart + BUSH.coin) this.drops.push({ ...b, kind: roll < BUSH.heart ? 'heart' : 'coin' });
      });
    }
    if (this.over) return;
    chests.forEach((c, i) => {
      if (this.opened[i] || Math.hypot(p.x - c.x, p.y - c.y) >= CHEST.reach) return;
      this.opened[i] = true;
      const item = this.contents[i];
      if (item) {
        this.find(item, c);
        return;
      }
      const n = CHEST.hp + this.perks.hearts;
      p.max += n; p.hp += n;
      this.emit('chest', -1, n, c);
    });
    this.drops = this.drops.filter(d => {
      if (Math.hypot(p.x - d.x, p.y - d.y) >= BUSH.reach || (d.kind === 'heart' && p.hp >= p.max)) return true; // a heart waits until it is needed
      if (d.kind === 'heart') this.heal(Math.round(p.max * BUSH.heal));
      else if (d.kind === 'key') { this.key = true; this.emit('key', -1, undefined, d); } else { this.gold++; this.emit('coin', -1, 1, d); }
      return false;
    });
    this.mending = p.hp < p.max ? this.mending + this.perks.regen / (10 * TPS) : 0;
    if (this.mending >= 1) { this.mending--; this.heal(1); }
    for (const b of this.monsters) {
      const e = stepBeetle(b, p, map, this.tick, this.random);
      if (!e) continue;
      if (e.type === 'rise' || e.type === 'ready' || e.type === 'charge' || e.type === 'wall' || e.type === 'slam') this.emit(e.type, -1, undefined, b);
      else this.emit(e.type, 0, e.n);
      const { thorns } = this.perks;
      if (!thorns || p.hp <= 0 || (e.type !== 'hurt' && e.type !== 'block')) continue;
      b.hp = Math.max(0, b.hp - thorns); b.flash = 8;
      this.emit('hit', -1, thorns, b);
      if (b.hp <= 0) this.reward(b);
    }
    this.trail.push(this.monsters.map(({ x, y }) => ({ x, y })));
    if (this.trail.length > RULES.maxRewind + 1) this.trail.shift();
    if (p.hp <= 0 && this.perks.revive && !this.revived) {
      this.revived = true;
      p.hp = Math.round(p.max * REVIVE.hp); p.safe = REVIVE.safe;
      this.emit('revive', 0);
    }
    if (p.hp <= 0) this.finish(false);
    const near = Math.hypot(p.x - exit.x, p.y - exit.y);
    if (near > 2 * GATE.reach) this.knocked = false;
    if (this.over || near >= GATE.reach) return;
    if (this.dungeon.castle) this.finish(true);
    else if (this.key || p.phase) this.enterCastle(); // the feather takes you through the shut door too
    else if (!this.knocked) { this.knocked = true; this.emit('locked', -1, undefined, exit); }
  }

  snapshot(): Snapshot {
    const s: Snapshot = {
      tick: this.tick, phase: this.over ? 'over' : 'fight', t: 0, winner: this.won ? 0 : -1, left: false,
      ids: [this.id], names: [this.name], gear: [gearOf(this.items)], rarity: [gearRarity(this.items)], ready: [false], ack: [this.controls.ack],
      players: [{ ...this.p }], events: this.events,
      dungeon: { seed: this.dungeon.seed, castle: this.dungeon.castle, monsters: this.monsters.map(b => ({ ...b })), opened: [...this.opened], cut: [...this.cut], drops: [...this.drops], loot: this.loot, gold: this.gold, key: this.key, xp: this.earned, total: this.xp, level: levelFor(this.xp) },
    };
    this.events = [];
    return s;
  }

  private begin() {
    const level = levelFor(this.xp); // levels gained in the last dungeon count from here
    this.dungeon = makeDungeon(this.nextSeed());
    this.items = [...this.owned]; // without anything found but not carried out, and wearing what they wore before
    this.p = { ...spawn(0, loadoutOf({ level, items: this.items })), ...this.dungeon.start, face: 'down' };
    this.p.mana = this.p.maxMana = stats(level).mana;
    this.luck = seeded(this.lootSeed());
    this.fill(4);
    this.gold = 0; this.key = this.knocked = false;
    this.over = this.won = this.paused = false; this.earned = 0; this.started = this.tick;
    this.perks = perksOf(this.items); this.revived = false; this.mending = 0;
  }
  // Through the gate. Health, mana, gear, gold and everything else about the player stay as they are.
  private enterCastle() {
    this.dungeon = makeCastle(this.dungeon.seed);
    Object.assign(this.p, { ...this.dungeon.start, face: 'up', vx: 0, vy: 0 });
    this.fill(3);
  }
  // Puts monsters and loot in a new map. each: about how many monsters for each room.
  private fill(each: number) {
    const { level } = this.p;
    this.random = seeded(this.dungeon.seed ^ (this.dungeon.castle ? 0x3c6ef372 : 0x5bd1e995)); // its own rolls, apart from the ones that made the map
    // One monster in every room except the first, at least a tile away from the walls: a beetle in each fourth room, never the
    // nearest, and a forest monster in the others.
    const within = (from: number, size: number) => (from + 1.5 + Math.floor(this.random() * (size - 2))) * T;
    const places = this.dungeon.rooms.slice(1).map(r => {
      for (;;) {
        const x = within(r.x, r.w), y = within(r.y, r.h);
        if (this.dungeon.map[Math.floor(y / T)][Math.floor(x / T)] === '.') return { x, y };
      }
    });
    const guarded = (i: number) => i % 4 === 2;
    this.monsters = places.filter((_, i) => guarded(i)).map(({ x, y }) => beetle(x, y, level));
    // Many more roam the rest of the map. The kinds take turns, so every dungeon has all of them.
    const kinds = Object.keys(FOREST) as ForestKind[], small = [...places.filter((_, i) => !guarded(i)), ...this.roam(places, (each - 1) * places.length - this.monsters.length)];
    this.monsters.push(...small.map(({ x, y }, i) => forester(kinds[i % kinds.length], x, y, level)));
    const { castle, exit } = this.dungeon;
    if (!castle) this.haunt(level);
    if (!castle) this.monsters.push(knight(exit.x, exit.y + GATE.post, level));
    this.opened = this.dungeon.chests.map(() => false);
    const roll = this.luck, sure = Math.floor(roll() * this.opened.length);
    this.contents = this.opened.map((_, i) => (roll() < CHEST.gear || i === sure ? pickLoot(roll()) : null));
    this.cut.clear(); this.thick = brush(this.dungeon, i => this.cut.has(i)); this.drops = [];
    this.trail = []; this.struck.clear();
  }
  // Puts skeletons in some of the graves, with their own rolls. Each takes the place of the old forest monster nearest to it, so there
  // are as many monsters as before, and the cold wood belongs to the skeletons. One of every kind stays.
  private haunt(level: number) {
    const { dungeon: d } = this, random = seeded(d.seed ^ 0x6b43a9b5);
    const graves = mounds(d).map(g => ({ x: (g.x + 0.5) * T, y: (g.y + 0.5) * T, roll: random() })).filter(g => Math.hypot(g.x - d.start.x, g.y - d.start.y) >= GRAVES.clear);
    for (const at of graves.sort((a, b) => a.roll - b.roll).slice(0, Math.min(GRAVES.most, Math.ceil(graves.length * GRAVES.full)))) {
      const old = this.monsters.filter(b => b.kind && b.kind !== 'skeleton' && this.monsters.some(o => o !== b && o.kind === b.kind)), away = (b: Beetle) => Math.hypot(b.x - at.x, b.y - at.y);
      const nearest = old.reduce((a, b) => (away(b) < away(a) ? b : a));
      this.monsters[this.monsters.indexOf(nearest)] = skeleton(at.x, at.y, level);
    }
  }
  // More places for monsters, anywhere on the open floor, also in the hallways. They keep away from the start,
  // the last room, the knight and each other.
  private roam(places: { x: number; y: number }[], count: number) {
    const { map, start, exit, castle, last: den } = this.dungeon, all: { x: number; y: number }[] = [];
    for (let tries = 0; all.length < count; tries++) {
      const x = Math.floor(this.random() * map[0].length), y = Math.floor(this.random() * map.length);
      if (map[y][x] !== '.' || (x >= den.x && x < den.x + den.w && y >= den.y && y < den.y + den.h)) continue;
      const at = { x: (x + 0.5) * T, y: (y + 0.5) * T }, space = tries < 5000 ? 5 * T : 0; // so it always ends
      if (!castle && Math.hypot(at.x - exit.x, at.y - exit.y) < GATE.quiet) continue;
      if (Math.hypot(at.x - start.x, at.y - start.y) < 10 * T || [...places, ...all].some(m => Math.hypot(at.x - m.x, at.y - m.y) < space)) continue;
      all.push(at);
    }
    return all;
  }
  // extra: health the same blow gives back, so that both show as one number.
  private reward(b: Beetle, extra = 0) {
    const kind = kindOf(b), n = Math.round(kind.xp * b.level * (1 + this.perks.xp)), before = levelFor(this.xp);
    this.xp += n; this.earned += n;
    this.emit('dead', -1, n, b);
    if (b.kind === 'knight') this.drops.push({ x: b.x, y: b.y, kind: 'key' });
    this.p.mana = Math.min(this.p.maxMana, this.p.mana + RULES.manaKill);
    this.heal(Math.round(this.p.max * (kind.heal + this.perks.heal * Math.min(1, kind.xp / BEETLE.xp))) + extra);
    if (levelFor(this.xp) > before) this.emit('level', 0, levelFor(this.xp));
    this.onXp(n);
  }
  // Gear from a chest. Like all of it, kept only by taking the castle's stairs.
  private find(key: string, at: { x: number; y: number }) {
    const rarity = newRarity(key);
    this.items.push({ id: this.newId(), key, rarity, slot: null, found: true });
    this.emit('loot', -1, undefined, at, key, rarity);
  }
  private heal(n: number) {
    const { p } = this, healed = Math.min(p.max - p.hp, n);
    if (healed > 0) { p.hp += healed; this.emit('heal', 0, healed); }
  }
  private finish(won: boolean) {
    this.over = true; this.won = won;
    this.emit('end', won ? 0 : -1);
    if (!won) return;
    const moved = this.items.some(i => i.slot !== (this.owned.find(o => o.id === i.id)?.slot ?? null));
    if (moved || this.gold || this.loot.length) this.onEscape(this.items, moved, this.gold);
    this.owned = this.items.map(({ id, key, rarity, slot }) => ({ id, key, rarity, slot }));
  }
  private loadout() { return loadoutOf({ level: this.p.level, items: this.items }); }
  private stats() { return stats(this.p.level, this.loadout()); }
  // Where the player saw this monster when they swung, never further back than maxRewind.
  private seen(i: number) {
    const back = Math.max(1, Math.min(this.trail.length, this.tick - Math.round(this.controls.view)));
    return this.trail[this.trail.length - back]?.[i];
  }
  private emit(type: FightEvent['type'], who: number, n?: number, at?: { x: number; y: number }, item?: string, rarity?: Rarity) {
    this.events.push({ type, who, tick: this.tick, n, x: at?.x, y: at?.y, item, rarity });
  }
}
